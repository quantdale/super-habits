import { getDatabase } from '@/core/db/client';
import { resolveProjectGoalAssociation } from '@/features/shared/associations';
import {
  Habit,
  HabitCategory,
  HabitCompletion,
  HabitIcon,
  HabitLifecycleStatus,
} from '@/core/db/types';
import type {
  LinkedActionEffectAdapterResult,
  LinkedActionProcessResult,
  LinkedActionReversalAdapterResult,
  LinkedActionRuleDefinition,
  LinkedActionSourceActionInput,
  SaveLinkedActionRuleForSourceInput,
} from '@/core/linked-actions/linkedActions.types';
import { createId } from '@/lib/id';
import { assertHabitWrite } from '@/lib/validation';
import {
  addLocalDays,
  DATE_KEY_PATTERN,
  nowIso,
  timestampToLocalDateKey,
  toDateKey,
} from '@/lib/time';
import { runBackupMutation, runSyncedMutation } from '@/core/sync/syncedMutation';
import { linkedActionsEngine } from '@/core/linked-actions/linkedActions.engine';
import {
  claimLinkedActionExecutionReversalInTransaction,
  deleteLinkedActionRulesForTargetEntity,
  listLinkedActionRulesForSourceEntity,
  markLinkedActionExecutionAppliedInTransaction,
  persistLinkedActionEventIfRuleMatchesInTransaction,
  replaceLinkedActionRulesForSourceEntity,
  settlePendingLinkedActionEventsForSourceInTransaction,
  updateLinkedActionExecutionInTransaction,
} from '@/core/linked-actions/linkedActions.data';
import { DEFAULT_HABIT_COLOR, DEFAULT_HABIT_ICON } from '@/features/habits/habitPresets';
import { requestHabitReminderReconciliation } from '@/core/notifications/habitReminderSignals';
import { requestHabitDataRefresh } from '@/core/notifications/habitDataSignals';
import {
  claimNotificationActionInTransaction,
  setNotificationActionLinkedRequiredInTransaction,
} from '@/features/habits/notificationActions.data';
import {
  ALL_HABIT_WEEKDAYS,
  applyHabitLifecycleTransition,
  buildInitialHabitRule,
  createHabitRule,
  getHabitRuleForDate,
  getHabitTargetForDate,
  isHabitActionableOn,
  isHabitScheduledOn,
  parseHabitRuleHistory,
  serializeHabitLifecycleHistory,
  serializeHabitRuleHistory,
  upsertHabitRule,
  type HabitRule,
  type HabitWeekday,
} from '@/features/habits/habits.domain';
import {
  formatHabitReminderTime,
  parseHabitReminderTime,
} from '@/features/habits/habitReminders.domain';

const CATEGORY_ORDER =
  "CASE category WHEN 'anytime' THEN 0 WHEN 'morning' THEN 1 WHEN 'afternoon' THEN 2 WHEN 'evening' THEN 3 ELSE 4 END";

function safeTimestampToLocalDateKey(timestamp: string, fallback = toDateKey()): string {
  const parsed = new Date(timestamp);
  return Number.isNaN(parsed.getTime()) ? fallback : timestampToLocalDateKey(timestamp);
}

export type LinkedActionsDispatchResult = Pick<
  LinkedActionProcessResult,
  'matchedRuleCount' | 'notices'
>;

const EMPTY_LINKED_ACTIONS_RESULT: LinkedActionsDispatchResult = {
  matchedRuleCount: 0,
  notices: [],
};

export async function listHabits(): Promise<Habit[]> {
  const db = await getDatabase();
  return db.getAllAsync<Habit>(
    `SELECT * FROM habits WHERE deleted_at IS NULL ORDER BY ${CATEGORY_ORDER}, created_at DESC`,
  );
}

export async function addHabit(
  name: string,
  targetPerDay: number,
  category: HabitCategory = 'anytime',
  icon: HabitIcon = DEFAULT_HABIT_ICON,
  color: string = DEFAULT_HABIT_COLOR,
  weekdays: readonly HabitWeekday[] = ALL_HABIT_WEEKDAYS,
  reminderTime: string | null = null,
  projectId?: string | null,
  goalId?: string | null,
  unit?: string | null,
): Promise<string> {
  // Data-layer hard reject (same contract as the UI validateHabit path +
  // non-empty weekdays): non-UI writers must never land an invalid row.
  assertHabitWrite({ name, targetPerDay, weekdays });
  const normalizedUnit =
    typeof unit === 'string' && unit.trim().length > 0 ? unit.trim().slice(0, 24) : null;
  const parsedReminderTime = reminderTime === null ? null : parseHabitReminderTime(reminderTime);
  if (reminderTime !== null && !parsedReminderTime) {
    throw new Error('Reminder time must use HH:MM local time.');
  }
  const canonicalReminderTime = parsedReminderTime
    ? formatHabitReminderTime(parsedReminderTime)
    : null;
  const id = createId('habit');
  const now = nowIso();
  const ruleHistory = buildInitialHabitRule(timestampToLocalDateKey(now), targetPerDay, weekdays);
  const db = await getDatabase();
  await runSyncedMutation({
    db,
    record: { entity: 'habits', id, updatedAt: now, operation: 'create' },
    mutate: async (transactionDb, enqueue) => {
      // `AUD-SH12-A`: creation uses the SAME association contract as every other
      // path. Writing `projectId`/`goalId` verbatim accepted nonexistent parents
      // and persisted a Project-backed Goal with `project_id = null`.
      const resolution = await resolveHabitAssociation(transactionDb, { projectId, goalId });
      await transactionDb.runAsync(
        'INSERT INTO habits (id, name, target_per_day, reminder_time, category, icon, color, rule_history, project_id, goal_id, unit, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)',
        [
          id,
          name,
          targetPerDay,
          canonicalReminderTime,
          category,
          icon,
          color,
          serializeHabitRuleHistory(ruleHistory),
          resolution.nextProjectId,
          resolution.nextGoalId,
          normalizedUnit,
          now,
          now,
        ],
      );
      return { changed: true, value: undefined };
    },
  });
  requestHabitReminderReconciliation();
  return id;
}

/**
 * Resolve a Habit's Project/Goal pair through the shared association contract
 * (`AUD-SH12-A`), inside the caller's transaction.
 *
 * @param transactionDb the open mutation transaction
 * @param association the requested pair
 */
async function resolveHabitAssociation(
  transactionDb: Awaited<ReturnType<typeof getDatabase>>,
  association: { projectId?: string | null; goalId?: string | null },
): Promise<{ nextProjectId: string | null; nextGoalId: string | null }> {
  return resolveProjectGoalAssociation({ project_id: null, goal_id: null }, association, {
    projectExists: async (id) => {
      const row = await transactionDb.getFirstAsync<{ id: string }>(
        `SELECT id FROM projects WHERE id = ? AND deleted_at IS NULL`,
        [id],
      );
      return row !== null && row !== undefined;
    },
    goalProjectId: async (id) => {
      const row = await transactionDb.getFirstAsync<{ project_id: string | null }>(
        `SELECT project_id FROM goals WHERE id = ? AND deleted_at IS NULL`,
        [id],
      );
      return row === null || row === undefined ? undefined : row.project_id;
    },
  });
}

export type IncrementHabitResult = {
  count: number;
  linkedActions: LinkedActionsDispatchResult;
  /** Set when the check-in committed to SQLite but post-commit linked actions threw. */
  linkedActionsError?: string | null;
};

export async function incrementHabit(
  habitId: string,
  dateKey = toDateKey(),
): Promise<IncrementHabitResult> {
  const db = await getDatabase();
  const now = nowIso();
  type ThresholdEvent = LinkedActionSourceActionInput & { eventId: string };
  type IncrementOutcome = {
    sourceEvent: ThresholdEvent | null;
    count: number;
  };
  const refused = { changed: false, value: { sourceEvent: null, count: 0 } };
  const outcome = await runBackupMutation<IncrementOutcome>({
    db,
    mutate: async (transactionDb, enqueue) => {
      // Resolve the lifecycle and target under the same writer lock as the
      // count, so an edit or archive that commits first governs this tap.
      const habit = await transactionDb.getFirstAsync<{
        name: string;
        target_per_day: number;
        created_at: string;
        rule_history: string | null;
        status: string | null;
        lifecycle_history: string | null;
      }>(
        `SELECT name, target_per_day, created_at, rule_history, status, lifecycle_history
         FROM habits
         WHERE id = ?
           AND deleted_at IS NULL`,
        [habitId],
      );
      if (!habit || (habit.status ?? 'active') !== 'active') return refused;
      const creationDateKey = safeTimestampToLocalDateKey(habit.created_at);
      if (
        !isHabitActionableOn(
          habit.rule_history,
          dateKey,
          habit.target_per_day,
          creationDateKey,
          habit.lifecycle_history,
        )
      ) {
        return refused;
      }
      const targetPerDay = getHabitTargetForDate(
        habit.rule_history,
        dateKey,
        habit.target_per_day,
        creationDateKey,
      );
      // RA-HAB-01: enforce binary (target_per_day = 1) cap inside the write
      // transaction so rapid taps or linked/command calls cannot push count > 1.
      if (targetPerDay === 1) {
        const existing = await transactionDb.getFirstAsync<{ count: number }>(
          `SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?`,
          [habitId, dateKey],
        );
        if ((existing?.count ?? 0) >= 1) {
          return { changed: false, value: { sourceEvent: null, count: existing!.count } };
        }
      }
      const row = await transactionDb.getFirstAsync<{ id: string; count: number }>(
        `INSERT INTO habit_completions (id, habit_id, date_key, count, created_at, updated_at)
         VALUES (?, ?, ?, 1, ?, ?)
         ON CONFLICT(habit_id, date_key) DO UPDATE SET
           count = count + 1,
           updated_at = excluded.updated_at
         RETURNING id, count`,
        [createId('hcmp'), habitId, dateKey, now, now],
      );
      if (!row) return refused;
      enqueue({
        entity: 'habit_completions',
        id: row.id,
        updatedAt: now,
        operation: 'create',
      });
      // Durable dispatch handoff: when this increment crosses the day's
      // target AND an active matching rule exists, persist the event with the
      // completion (RA-HAB-03 zero-event guard). Dispatch the same event after
      // commit, or recover it from the ledger on startup.
      let sourceEvent: ThresholdEvent | null = null;
      if (row.count >= targetPerDay && row.count - 1 < targetPerDay) {
        const persistedEventId = await persistLinkedActionEventIfRuleMatchesInTransaction(
          transactionDb,
          {
            occurredAt: now,
            feature: 'habits',
            entityType: 'habit',
            entityId: habitId,
            triggerType: 'habit.completed_for_day',
            label: habit.name,
            sourceDateKey: dateKey,
            sourceRecordId: row.id,
            payload: {
              previousCount: row.count - 1,
              currentCount: row.count,
              targetPerDay,
            },
          },
        );
        if (persistedEventId) {
          sourceEvent = {
            eventId: persistedEventId,
            occurredAt: now,
            feature: 'habits',
            entityType: 'habit',
            entityId: habitId,
            triggerType: 'habit.completed_for_day',
            label: habit.name,
            sourceDateKey: dateKey,
            sourceRecordId: row.id,
            origin: {
              originKind: 'user',
              originRuleId: null,
              originEventId: null,
            },
            payload: {
              previousCount: row.count - 1,
              currentCount: row.count,
              targetPerDay,
            },
          };
        }
      }
      return { changed: true, value: { sourceEvent, count: row.count } };
    },
  });
  if (outcome.changed) {
    requestHabitReminderReconciliation();
    requestHabitDataRefresh();
  }
  const { count, sourceEvent } = outcome.value;
  if (!sourceEvent) {
    return {
      count,
      linkedActions: EMPTY_LINKED_ACTIONS_RESULT,
    };
  }

  // RA-HAB-02: the habit check-in has already committed to SQLite. A failure
  // in post-commit linked-action dispatch must not throw and misreport that
  // the check-in failed to save.
  try {
    const processResult = await linkedActionsEngine.processSourceAction(sourceEvent);
    return {
      count,
      linkedActions: {
        matchedRuleCount: processResult.matchedRuleCount,
        notices: processResult.notices,
      },
    };
  } catch (error) {
    console.error('[habits] post-commit linked actions failed after incrementHabit', error);
    return {
      count,
      linkedActions: EMPTY_LINKED_ACTIONS_RESULT,
      linkedActionsError: 'Check-in saved, but linked actions could not run.',
    };
  }
}

export type NotificationHabitCompletionResult = {
  status: 'applied' | 'duplicate' | 'noop';
  count: number;
  linkedActions: LinkedActionsDispatchResult;
  /** Set when the check-in committed to SQLite but post-commit linked actions threw. */
  linkedActionsError?: string | null;
};

/**
 * Apply one notification completion with a durable claim and the same
 * threshold/Linked Actions semantics as a normal user increment. The marker
 * and completion row share one SQLite transaction; Linked Actions run after
 * commit with the marker's stable event ID so a replay can safely finish a
 * crash between the two durable boundaries.
 */
let notificationCompletionQueue: Promise<void> = Promise.resolve();

export function completeHabitFromNotification(input: {
  habitId: string;
  dateKey: string;
  actionKey: string;
  occurrenceId: string;
  now?: Date;
}): Promise<NotificationHabitCompletionResult> {
  const result = notificationCompletionQueue.then(() => runCompleteHabitFromNotification(input));
  notificationCompletionQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

async function runCompleteHabitFromNotification(input: {
  habitId: string;
  dateKey: string;
  actionKey: string;
  occurrenceId: string;
  now?: Date;
}): Promise<NotificationHabitCompletionResult> {
  const db = await getDatabase();
  const now = input.now ?? new Date();
  const processedAt = now.toISOString();
  let claim: Awaited<ReturnType<typeof claimNotificationActionInTransaction>> = {
    claimed: false,
    linkedEventId: '',
    linkedActionRequired: false,
  };
  let habitName: string | null = null;
  let completionId: string | null = null;
  let shouldDispatchLinkedActions = false;
  let mutationApplied = false;
  let nextCount = 0;

  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      claim = await claimNotificationActionInTransaction(transactionDb, {
        actionKey: input.actionKey,
        kind: 'habit-reminder',
        actionName: 'mark_complete',
        occurrenceId: input.occurrenceId,
        processedAt,
      });

      const habit = await transactionDb.getFirstAsync<{
        id: string;
        name: string;
        target_per_day: number;
        created_at: string;
        rule_history: string | null;
        status: string | null;
      }>(
        `SELECT id, name, target_per_day, created_at, rule_history, status
         FROM habits
         WHERE id = ?
           AND deleted_at IS NULL`,
        [input.habitId],
      );
      habitName = habit?.name ?? null;

      const existingCompletion = await transactionDb.getFirstAsync<{ id: string; count: number }>(
        `SELECT id, count
         FROM habit_completions
         WHERE habit_id = ?
           AND date_key = ?`,
        [input.habitId, input.dateKey],
      );
      nextCount = existingCompletion?.count ?? 0;
      completionId = existingCompletion?.id ?? null;

      if (!claim.claimed) {
        shouldDispatchLinkedActions = claim.linkedActionRequired && habit !== null;
        return { changed: false, value: undefined };
      }

      const todayKey = toDateKey(now);
      // A paused/archived habit must not be completed from a stale reminder:
      // consume the claim as a no-op and clear the linked-action requirement.
      if (!habit || input.dateKey !== todayKey || (habit.status ?? 'active') !== 'active') {
        await setNotificationActionLinkedRequiredInTransaction(
          transactionDb,
          input.actionKey,
          false,
        );
        return { changed: false, value: undefined };
      }

      const creationDateKey = safeTimestampToLocalDateKey(habit.created_at);
      const history = parseHabitRuleHistory(habit.rule_history);
      const targetPerDay = getHabitTargetForDate(
        history,
        input.dateKey,
        habit.target_per_day,
        creationDateKey,
      );
      if (
        !isHabitScheduledOn(history, input.dateKey, habit.target_per_day, creationDateKey) ||
        nextCount >= targetPerDay
      ) {
        await setNotificationActionLinkedRequiredInTransaction(
          transactionDb,
          input.actionKey,
          false,
        );
        return { changed: false, value: undefined };
      }

      const updatedAt = processedAt;
      const updatedCompletion = await transactionDb.getFirstAsync<{ id: string; count: number }>(
        `INSERT INTO habit_completions (id, habit_id, date_key, count, created_at, updated_at)
         VALUES (?, ?, ?, 1, ?, ?)
         ON CONFLICT(habit_id, date_key) DO UPDATE SET
           count = count + 1,
           updated_at = excluded.updated_at
         RETURNING id, count`,
        [createId('hcmp'), input.habitId, input.dateKey, updatedAt, updatedAt],
      );
      if (updatedCompletion) {
        // Owner-stamped durable intent in the same transaction as the row it
        // describes; the in-memory flush queue is updated after commit.
        enqueue({
          entity: 'habit_completions',
          id: updatedCompletion.id,
          updatedAt,
          operation: 'create',
        });
      }
      nextCount = updatedCompletion?.count ?? nextCount + 1;
      completionId = updatedCompletion?.id ?? completionId;
      mutationApplied = true;
      if (nextCount >= targetPerDay) {
        // Durable dispatch handoff: persist the source event in this same
        // transaction ONLY when an active rule matches (RA-HAB-03), keeping
        // the notification marker's stable linkedEventId so a crash after this
        // boundary is recoverable by the startup event-ledger sweep.
        const persistedEventId = await persistLinkedActionEventIfRuleMatchesInTransaction(
          transactionDb,
          {
            eventId: claim.linkedEventId,
            occurredAt: processedAt,
            feature: 'habits',
            entityType: 'habit',
            entityId: input.habitId,
            triggerType: 'habit.completed_for_day',
            label: habit.name,
            sourceDateKey: input.dateKey,
            sourceRecordId: completionId,
            payload: {
              source: 'habit-reminder',
              actionKey: input.actionKey,
              currentCount: nextCount,
            },
          },
        );
        shouldDispatchLinkedActions = Boolean(persistedEventId);
      } else {
        shouldDispatchLinkedActions = false;
      }
      await setNotificationActionLinkedRequiredInTransaction(
        transactionDb,
        input.actionKey,
        shouldDispatchLinkedActions,
      );
      return { changed: true, value: undefined };
    },
  });

  const status: NotificationHabitCompletionResult['status'] = claim.claimed
    ? mutationApplied
      ? 'applied'
      : 'noop'
    : 'duplicate';
  if (claim.claimed) requestHabitDataRefresh();
  if (claim.claimed && habitName) requestHabitReminderReconciliation();

  if (!shouldDispatchLinkedActions || !habitName || !claim.linkedEventId) {
    return {
      status,
      count: nextCount,
      linkedActions: EMPTY_LINKED_ACTIONS_RESULT,
    };
  }

  try {
    const processResult = await linkedActionsEngine.processSourceAction({
      eventId: claim.linkedEventId,
      occurredAt: processedAt,
      feature: 'habits',
      entityType: 'habit',
      entityId: input.habitId,
      triggerType: 'habit.completed_for_day',
      label: habitName,
      sourceDateKey: input.dateKey,
      sourceRecordId: completionId,
      origin: {
        originKind: 'user',
        originRuleId: null,
        originEventId: null,
      },
      payload: {
        source: 'habit-reminder',
        actionKey: input.actionKey,
        currentCount: nextCount,
      },
    });

    return {
      status,
      count: nextCount,
      linkedActions: {
        matchedRuleCount: processResult.matchedRuleCount,
        notices: processResult.notices,
      },
    };
  } catch (error) {
    console.error(
      '[habits] post-commit linked actions failed after completeHabitFromNotification',
      error,
    );
    return {
      status,
      count: nextCount,
      linkedActions: EMPTY_LINKED_ACTIONS_RESULT,
      linkedActionsError: 'Check-in saved, but linked actions could not run.',
    };
  }
}

/**
 * Removes one check-in for `habitId` on `dateKey` and resolves to the count the
 * write transaction left behind (0 when the row was removed or never existed),
 * so the screen can show the committed value without a full history reload.
 */
export async function decrementHabit(
  habitId: string,
  dateKey = toDateKey(),
  delta = 1,
): Promise<number> {
  const amount = Number.isFinite(delta) ? Math.max(1, Math.round(delta)) : 1;
  const db = await getDatabase();
  const now = nowIso();
  // Atomic decrement inside a transaction with a durable backup intent:
  // two rapid taps previously either SELECTed the same count and both wrote
  // count-1, losing a decrement (the same race incrementHabit was fixed
  // for). The row is hard-deleted locally when the count reaches 0 (the
  // documented hard-delete exception), and the durable outbox intent follows
  // the actual row state (update vs remote delete).
  const outcome = await runBackupMutation<{
    count: number;
    droppedBelowTarget: boolean;
  }>({
    db,
    mutate: async (transactionDb, enqueue) => {
      const existing = await transactionDb.getFirstAsync<{ id: string; count: number }>(
        `SELECT id, count FROM habit_completions WHERE habit_id = ? AND date_key = ?`,
        [habitId, dateKey],
      );
      if (!existing) {
        return { changed: false, value: { count: 0, droppedBelowTarget: false } };
      }
      const habit = await transactionDb.getFirstAsync<{
        target_per_day: number;
        created_at: string;
        rule_history: string | null;
      }>(
        `SELECT target_per_day, created_at, rule_history
         FROM habits
         WHERE id = ?`,
        [habitId],
      );
      await transactionDb.runAsync(
        'UPDATE habit_completions SET count = MAX(0, count - ?), updated_at = ? WHERE habit_id = ? AND date_key = ? AND count > 0',
        [amount, now, habitId, dateKey],
      );
      const remaining = await transactionDb.getFirstAsync<{ count: number }>(
        `SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?`,
        [habitId, dateKey],
      );
      const nextCount = Math.max(0, remaining?.count ?? 0);
      if (nextCount === 0) {
        await transactionDb.runAsync(
          'DELETE FROM habit_completions WHERE habit_id = ? AND date_key = ? AND count = 0',
          [habitId, dateKey],
        );
        enqueue({
          entity: 'habit_completions',
          id: existing.id,
          updatedAt: now,
          operation: 'delete',
        });
      } else {
        enqueue({
          entity: 'habit_completions',
          id: existing.id,
          updatedAt: now,
          operation: 'update',
        });
      }
      const targetPerDay = habit
        ? getHabitTargetForDate(
            habit.rule_history,
            dateKey,
            habit.target_per_day,
            safeTimestampToLocalDateKey(habit.created_at),
          )
        : 0;
      const droppedBelowTarget =
        Boolean(habit) &&
        targetPerDay > 0 &&
        existing.count >= targetPerDay &&
        nextCount < targetPerDay;
      if (droppedBelowTarget) {
        await settlePendingLinkedActionEventsForSourceInTransaction(transactionDb, {
          feature: 'habits',
          entityType: 'habit',
          entityId: habitId,
          sourceDateKey: dateKey,
          reason: 'source_reopened',
          updatedAt: now,
        });
      }
      return { changed: true, value: { count: nextCount, droppedBelowTarget } };
    },
  });
  requestHabitReminderReconciliation();
  if (outcome.changed && outcome.value.droppedBelowTarget) {
    try {
      await linkedActionsEngine.reconcileReversedSourceAction({
        feature: 'habits',
        entityType: 'habit',
        entityId: habitId,
        sourceDateKey: dateKey,
      });
    } catch (error) {
      console.warn('[linked-actions] habit decrement reversal failed', error);
    }
  }
  return outcome.value.count;
}

export async function getHabitCountByDate(habitId: string, dateKey = toDateKey()): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
    [habitId, dateKey],
  );
  return row?.count ?? 0;
}

export type HabitCompletionRow = {
  habit_id: string;
  date_key: string;
  count: number;
};

export async function getAllHabitCompletionsForRange(
  startDateKey: string,
  endDateKey: string,
): Promise<HabitCompletionRow[]> {
  const db = await getDatabase();
  return db.getAllAsync<HabitCompletionRow>(
    `SELECT habit_id, date_key, count
     FROM habit_completions
     WHERE date_key >= ?
       AND date_key <= ?
     ORDER BY date_key ASC`,
    [startDateKey, endDateKey],
  );
}

/** Read all completion rows for active habits in one ordered query. */
export async function getAllHabitCompletions(): Promise<HabitCompletionRow[]> {
  const db = await getDatabase();
  return db.getAllAsync<HabitCompletionRow>(
    `SELECT completions.habit_id, completions.date_key, completions.count
     FROM habit_completions AS completions
     INNER JOIN habits ON habits.id = completions.habit_id
     WHERE habits.deleted_at IS NULL
     ORDER BY completions.habit_id ASC, completions.date_key ASC`,
  );
}

export async function getCompletionHistory(
  habitId: string,
  days?: number,
): Promise<HabitCompletion[]> {
  const db = await getDatabase();

  if (days === undefined) {
    return db.getAllAsync<HabitCompletion>(
      `SELECT * FROM habit_completions
       WHERE habit_id = ?
       ORDER BY date_key ASC`,
      [habitId],
    );
  }

  // Local-calendar window walk (never a fixed millisecond offset), so a DST
  // boundary inside the window cannot shift the inclusive lower bound onto the
  // wrong day (audit C #9).
  const endKey = toDateKey();
  const startKey = addLocalDays(endKey, -(days - 1));

  return db.getAllAsync<HabitCompletion>(
    `SELECT * FROM habit_completions
     WHERE habit_id = ?
       AND date_key >= ?
       AND date_key <= ?
     ORDER BY date_key ASC`,
    [habitId, startKey, endKey],
  );
}

export async function updateHabit(
  habitId: string,
  updates: {
    name: string;
    targetPerDay: number;
    category: HabitCategory;
    icon?: HabitIcon;
    color?: string;
    weekdays?: readonly HabitWeekday[];
    effectiveFromDate?: string;
    reminderTime?: string | null;
    unit?: string | null;
  },
): Promise<void> {
  // Data-layer hard reject on the full edited shape (same messages as UI).
  assertHabitWrite({
    name: updates.name,
    targetPerDay: updates.targetPerDay,
    weekdays: updates.weekdays,
  });
  const now = nowIso();
  const db = await getDatabase();
  const result = await runSyncedMutation({
    db,
    record: { entity: 'habits', id: habitId, updatedAt: now, operation: 'update' },
    mutate: async (transactionDb) => {
      const changed = await applyHabitUpdateWithinTransaction(transactionDb, habitId, updates, now);
      return { changed, value: undefined };
    },
  });
  if (result.changed) requestHabitReminderReconciliation();
}

/**
 * Associate (or clear, with null) a Habit with a Project and/or Goal.
 *
 * H9 association invariants:
 * - A non-null projectId/goalId MUST reference an existing, non-deleted parent;
 *   otherwise the setter throws a clear error (no dangling references).
 * - Assigning a Goal auto-aligns project_id to that Goal's project_id when the
 *   Goal belongs to a Project. If the Goal has no Project, an explicitly
 *   provided projectId is respected and otherwise the current project_id is
 *   preserved.
 * - The whole change runs inside the synced-mutation transaction so it is atomic
 *   and the outbox intent stays coherent with the final row.
 */
export async function setHabitProjectGoal(
  habitId: string,
  association: { projectId?: string | null; goalId?: string | null },
): Promise<void> {
  if (association.projectId === undefined && association.goalId === undefined) return;
  const db = await getDatabase();
  const now = nowIso();
  await runSyncedMutation({
    db,
    record: { entity: 'habits', id: habitId, updatedAt: now, operation: 'update' },
    mutate: async (transactionDb) => {
      const current = await transactionDb.getFirstAsync<Pick<Habit, 'project_id' | 'goal_id'>>(
        `SELECT project_id, goal_id FROM habits WHERE id = ? AND deleted_at IS NULL`,
        [habitId],
      );
      if (!current) {
        return { changed: false, value: undefined };
      }

      // `AUD-SH12-B`: the SAME shared contract the Todo path uses. The previous
      // hand-rolled version never cleared a Project-backed Goal when the Project
      // was cleared or moved, so a Habit could keep a Goal that pinned a
      // different Project.
      const resolution = await resolveProjectGoalAssociation(
        { project_id: current.project_id, goal_id: current.goal_id },
        association,
        {
          projectExists: async (id) => {
            const row = await transactionDb.getFirstAsync<{ id: string }>(
              `SELECT id FROM projects WHERE id = ? AND deleted_at IS NULL`,
              [id],
            );
            return row !== null && row !== undefined;
          },
          goalProjectId: async (id) => {
            const row = await transactionDb.getFirstAsync<{ project_id: string | null }>(
              `SELECT project_id FROM goals WHERE id = ? AND deleted_at IS NULL`,
              [id],
            );
            return row === null || row === undefined ? undefined : row.project_id;
          },
        },
      );

      const result = await transactionDb.runAsync(
        `UPDATE habits SET project_id = ?, goal_id = ?, updated_at = ?
         WHERE id = ? AND deleted_at IS NULL`,
        [resolution.nextProjectId, resolution.nextGoalId, now, habitId],
      );
      return { changed: result.changes === 1, value: undefined };
    },
  });
}

// ---------------------------------------------------------------------------
// Durable lifecycle transitions (migration 20: habits.status + lifecycle_history)
// ---------------------------------------------------------------------------

/**
 * Shared write path for pause/resume/archive/unarchive. The status column is
 * authoritative; every transition also appends/closes intervals in the
 * lifecycle_history JSON so historical paused/archived dates can be masked in
 * streak/consistency math. The row update and its backup outbox intent land in
 * one transaction via runBackupMutation.
 */
async function setHabitLifecycleStatus(
  habitId: string,
  nextStatus: HabitLifecycleStatus,
  dateKey: string,
): Promise<boolean> {
  const db = await getDatabase();
  const now = nowIso();
  const result = await runBackupMutation<boolean>({
    db,
    mutate: async (transactionDb, enqueue) => {
      const current = await transactionDb.getFirstAsync<{
        status: string | null;
        lifecycle_history: string | null;
      }>('SELECT status, lifecycle_history FROM habits WHERE id = ? AND deleted_at IS NULL', [
        habitId,
      ]);
      if (!current) return { changed: false, value: false };

      const currentStatus = (current.status ?? 'active') as HabitLifecycleStatus;
      if (currentStatus === nextStatus) return { changed: false, value: false };

      const nextHistory = applyHabitLifecycleTransition(
        current.lifecycle_history,
        nextStatus,
        dateKey,
      );
      const mutation = await transactionDb.runAsync(
        'UPDATE habits SET status = ?, lifecycle_history = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
        [nextStatus, serializeHabitLifecycleHistory(nextHistory), now, habitId],
      );
      if (mutation.changes !== 1) return { changed: false, value: false };
      enqueue({ entity: 'habits', id: habitId, updatedAt: now, operation: 'update' });
      return { changed: true, value: true };
    },
  });
  if (result.value) requestHabitReminderReconciliation();
  return result.value;
}

/** Pause from today (inclusive): the habit owes nothing until resumed. */
export async function pauseHabit(habitId: string, dateKey = toDateKey()): Promise<boolean> {
  return setHabitLifecycleStatus(habitId, 'paused', dateKey);
}

/** Resume a paused habit from today (inclusive); closes the open pause interval. */
export async function resumeHabit(habitId: string, dateKey = toDateKey()): Promise<boolean> {
  return setHabitLifecycleStatus(habitId, 'active', dateKey);
}

/**
 * Archive from today (inclusive). Any open pause interval is closed first so
 * paused/archived states stay exclusive.
 */
export async function archiveHabit(habitId: string, dateKey = toDateKey()): Promise<boolean> {
  return setHabitLifecycleStatus(habitId, 'archived', dateKey);
}

/** Restore an archived habit to active; closes the open archive interval. */
export async function unarchiveHabit(habitId: string, dateKey = toDateKey()): Promise<boolean> {
  return setHabitLifecycleStatus(habitId, 'active', dateKey);
}

export async function listHabitLinkedActionRules(
  habitId: string,
): Promise<LinkedActionRuleDefinition[]> {
  return listLinkedActionRulesForSourceEntity({
    feature: 'habits',
    entityType: 'habit',
    entityId: habitId,
  });
}

export async function saveHabitLinkedActionRules(
  habitId: string,
  rules: SaveLinkedActionRuleForSourceInput[],
): Promise<void> {
  await replaceLinkedActionRulesForSourceEntity({
    feature: 'habits',
    entityType: 'habit',
    entityId: habitId,
    rules,
  });
}

/**
 * Create a Habit AND its linked-action rules in ONE transaction
 * (`AUD-SH14-A`).
 *
 * Same audited defect as the Todo editor: `addHabit` committed, then a separate
 * rule save could throw, so a retry created a duplicate habit while the first
 * attempt's identity was discarded.
 *
 * @param input the editor's full submit payload
 * @returns the committed Habit id
 */
export async function addHabitWithLinkedActionRules(input: {
  name: string;
  targetPerDay: number;
  category?: HabitCategory;
  icon?: HabitIcon;
  color?: string;
  weekdays?: readonly HabitWeekday[];
  reminderTime?: string | null;
  projectId?: string | null;
  goalId?: string | null;
  unit?: string | null;
  rules: SaveLinkedActionRuleForSourceInput[];
}): Promise<string> {
  // Prevalidate the row before any write exists (same contract as addHabit).
  assertHabitWrite({
    name: input.name,
    targetPerDay: input.targetPerDay,
    weekdays: input.weekdays,
  });
  const parsedReminderTime =
    input.reminderTime == null ? null : parseHabitReminderTime(input.reminderTime);
  if (input.reminderTime != null && !parsedReminderTime) {
    throw new Error('Reminder time must use HH:MM local time.');
  }
  const canonicalReminderTime = parsedReminderTime
    ? formatHabitReminderTime(parsedReminderTime)
    : null;
  const weekdays = input.weekdays ?? ALL_HABIT_WEEKDAYS;
  const id = createId('habit');
  const now = nowIso();
  const ruleHistory = buildInitialHabitRule(
    timestampToLocalDateKey(now),
    input.targetPerDay,
    weekdays,
  );
  const db = await getDatabase();
  await runSyncedMutation({
    db,
    record: { entity: 'habits', id, updatedAt: now, operation: 'create' },
    mutate: async (transactionDb, enqueue) => {
      // `AUD-SH12-A`: the composed creation path uses the same resolver.
      const resolution = await resolveHabitAssociation(transactionDb, {
        projectId: input.projectId,
        goalId: input.goalId,
      });
      const normalizedUnit =
        typeof input.unit === 'string' && input.unit.trim().length > 0
          ? input.unit.trim().slice(0, 24)
          : null;
      await transactionDb.runAsync(
        'INSERT INTO habits (id, name, target_per_day, reminder_time, category, icon, color, rule_history, project_id, goal_id, unit, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)',
        [
          id,
          input.name,
          input.targetPerDay,
          canonicalReminderTime,
          input.category ?? 'anytime',
          input.icon ?? DEFAULT_HABIT_ICON,
          input.color ?? DEFAULT_HABIT_COLOR,
          serializeHabitRuleHistory(ruleHistory),
          resolution.nextProjectId,
          resolution.nextGoalId,
          normalizedUnit,
          now,
          now,
        ],
      );
      await replaceLinkedActionRulesForSourceEntity({
        feature: 'habits',
        entityType: 'habit',
        entityId: id,
        rules: input.rules,
        db: transactionDb,
        enqueue,
      });
      return { changed: true, value: undefined };
    },
  });
  requestHabitReminderReconciliation();
  return id;
}

/**
 * Update a Habit AND replace its linked-action rules atomically
 * (`AUD-SH14-B`): either both commit or neither does.
 *
 * @param habitId the existing habit
 * @param updates the row changes (same shape `updateHabit` accepts)
 * @param rules the complete replacement rule set
 */
export async function updateHabitWithLinkedActionRules(
  habitId: string,
  updates: Parameters<typeof updateHabit>[1],
  rules: SaveLinkedActionRuleForSourceInput[],
): Promise<void> {
  const db = await getDatabase();
  const now = nowIso();
  let changed = false;
  await runSyncedMutation({
    db,
    record: { entity: 'habits', id: habitId, updatedAt: now, operation: 'update' },
    mutate: async (transactionDb, enqueue) => {
      // The row update and the rule replacement share this transaction. Any
      // failure (an invalid rule, a soft-deleted parent) rolls both back.
      const applied = await applyHabitUpdateWithinTransaction(transactionDb, habitId, updates, now);
      if (!applied) return { changed: false, value: undefined };
      changed = true;
      await replaceLinkedActionRulesForSourceEntity({
        feature: 'habits',
        entityType: 'habit',
        entityId: habitId,
        rules,
        db: transactionDb,
        enqueue,
      });
      return { changed: true, value: undefined };
    },
  });
  if (changed) requestHabitReminderReconciliation();
}

/**
 * Transaction-aware body of `updateHabit`.
 *
 * Extracted so a composed save can run the row edit and the rule replacement in
 * ONE transaction without nesting `runSyncedMutation` (which would open a second
 * transaction on the single SQLite connection).
 *
 * @returns whether a row actually changed
 */
async function applyHabitUpdateWithinTransaction(
  transactionDb: Awaited<ReturnType<typeof getDatabase>>,
  habitId: string,
  updates: {
    name: string;
    targetPerDay: number;
    category: HabitCategory;
    icon?: HabitIcon;
    color?: string;
    weekdays?: readonly HabitWeekday[];
    effectiveFromDate?: string;
    reminderTime?: string | null;
    unit?: string | null;
  },
  now: string,
): Promise<boolean> {
  assertHabitWrite({
    name: updates.name,
    targetPerDay: updates.targetPerDay,
    weekdays: updates.weekdays,
  });
  const existing = await transactionDb.getFirstAsync<{
    target_per_day: number;
    reminder_time: string | null;
    created_at: string;
    rule_history: string | null;
    unit: string | null;
  }>(
    `SELECT target_per_day, reminder_time, created_at, rule_history, unit
     FROM habits
     WHERE id = ?
       AND deleted_at IS NULL`,
    [habitId],
  );
  if (!existing) return false;

  const requestedDate = updates.effectiveFromDate ?? timestampToLocalDateKey(now);
  if (!DATE_KEY_PATTERN.test(requestedDate)) {
    throw new Error(`Invalid habit rule effective date: ${requestedDate}`);
  }
  const fallbackCreationDate = safeTimestampToLocalDateKey(existing.created_at);
  const history = parseHabitRuleHistory(existing.rule_history);
  const normalizedHistory =
    history.length > 0
      ? history
      : buildInitialHabitRule(fallbackCreationDate, existing.target_per_day);
  // A clock rewind must not extend the history before its first occurrence.
  const firstEffectiveDate = normalizedHistory[0].effective_from_date;
  const effectiveFromDate = requestedDate < firstEffectiveDate ? firstEffectiveDate : requestedDate;
  const currentRule = getHabitRuleForDate(
    normalizedHistory,
    effectiveFromDate,
    existing.target_per_day,
    fallbackCreationDate,
  );
  const nextRule: HabitRule = createHabitRule(
    effectiveFromDate,
    updates.weekdays ?? currentRule?.weekdays ?? ALL_HABIT_WEEKDAYS,
    updates.targetPerDay,
  );
  const nextHistory = upsertHabitRule(normalizedHistory, nextRule);
  const nextReminderTime =
    updates.reminderTime === undefined ? existing.reminder_time : updates.reminderTime;
  const parsedReminderTime =
    nextReminderTime === null ? null : parseHabitReminderTime(nextReminderTime);
  if (nextReminderTime !== null && !parsedReminderTime) {
    throw new Error('Reminder time must use HH:MM local time.');
  }
  const canonicalReminderTime = parsedReminderTime
    ? formatHabitReminderTime(parsedReminderTime)
    : null;

  const nextUnit =
    updates.unit === undefined
      ? (existing.unit ?? null)
      : typeof updates.unit === 'string' && updates.unit.trim().length > 0
        ? updates.unit.trim().slice(0, 24)
        : null;

  const mutation = await transactionDb.runAsync(
    'UPDATE habits SET name = ?, target_per_day = ?, reminder_time = ?, category = ?, icon = ?, color = ?, rule_history = ?, unit = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
    [
      updates.name,
      updates.targetPerDay,
      canonicalReminderTime,
      updates.category,
      updates.icon ?? DEFAULT_HABIT_ICON,
      updates.color ?? DEFAULT_HABIT_COLOR,
      serializeHabitRuleHistory(nextHistory),
      nextUnit,
      now,
      habitId,
    ],
  );
  return mutation.changes === 1;
}

export async function deleteHabit(habitId: string): Promise<void> {
  const now = nowIso();
  const db = await getDatabase();
  // A repeated delete is an idempotent no-op. Avoid rewriting the tombstone,
  // enqueueing another backup mutation, or re-running linked-action cleanup.
  const result = await runSyncedMutation({
    db,
    record: { entity: 'habits', id: habitId, updatedAt: now, operation: 'delete' },
    mutate: async (transactionDb, enqueue) => {
      const result = await transactionDb.runAsync(
        'UPDATE habits SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
        [now, now, habitId],
      );
      if (result.changes === 0) return { changed: false, value: undefined };

      await replaceLinkedActionRulesForSourceEntity({
        feature: 'habits',
        entityType: 'habit',
        entityId: habitId,
        rules: [],
        db: transactionDb,
        enqueue,
      });
      await deleteLinkedActionRulesForTargetEntity({
        feature: 'habits',
        entityType: 'habit',
        entityId: habitId,
        deletedAt: now,
        db: transactionDb,
        enqueue,
      });
      await settlePendingLinkedActionEventsForSourceInTransaction(transactionDb, {
        feature: 'habits',
        entityType: 'habit',
        entityId: habitId,
        reason: 'source_deleted',
        updatedAt: now,
      });
      return { changed: true, value: undefined };
    },
  });
  if (result.changed) {
    requestHabitReminderReconciliation();
    try {
      await linkedActionsEngine.reconcileReversedSourceAction({
        feature: 'habits',
        entityType: 'habit',
        entityId: habitId,
      });
    } catch (error) {
      console.warn('[linked-actions] habit delete reversal failed', error);
    }
  }
}

export async function incrementHabitFromLinkedAction(input: {
  habitId: string;
  amount: number;
  dateKey: string;
  executionId?: string;
  /** Optional completed focus session minutes; credited explicitly ONLY when target habit has unit === 'min'. */
  focusMinutes?: number | null;
}): Promise<LinkedActionEffectAdapterResult & { appliedDelta?: number }> {
  const db = await getDatabase();
  const outcome = await runBackupMutation<
    LinkedActionEffectAdapterResult & { appliedDelta?: number }
  >({
    db,
    mutate: async (transactionDb, enqueue) => {
      const habit = await transactionDb.getFirstAsync<
        Pick<
          Habit,
          | 'id'
          | 'name'
          | 'target_per_day'
          | 'created_at'
          | 'rule_history'
          | 'deleted_at'
          | 'status'
          | 'lifecycle_history'
          | 'unit'
        >
      >(
        `SELECT id, name, target_per_day, created_at, rule_history, deleted_at, status, lifecycle_history, unit
         FROM habits
         WHERE id = ?`,
        [input.habitId],
      );

      if (!habit || habit.deleted_at !== null) {
        if (input.executionId) {
          await updateLinkedActionExecutionInTransaction(transactionDb, input.executionId, {
            status: 'skipped',
            errorMessage: 'target_missing',
          });
        }
        return {
          changed: false,
          value: {
            status: 'skipped' as const,
            reason: 'target_missing' as const,
            ...(input.executionId ? { executionFinalized: true } : {}),
          },
        };
      }

      // ONE write gate (audit C #6): the same `isHabitActionableOn` predicate the
      // UI checkbox uses. A linked-action writer used to skip the schedule half,
      // so it could write a completion onto an unscheduled off-day that the UI
      // path refuses — contradicting the gate's own docstring.
      const creationDateKey = safeTimestampToLocalDateKey(habit.created_at);
      if (
        (habit.status ?? 'active') !== 'active' ||
        !isHabitActionableOn(
          habit.rule_history,
          input.dateKey,
          habit.target_per_day,
          creationDateKey,
          habit.lifecycle_history,
        )
      ) {
        if (input.executionId) {
          await updateLinkedActionExecutionInTransaction(transactionDb, input.executionId, {
            status: 'skipped',
            errorMessage: 'target_inactive',
          });
        }
        return {
          changed: false,
          value: {
            status: 'skipped' as const,
            reason: 'target_inactive' as const,
            targetLabel: habit.name,
            ...(input.executionId ? { executionFinalized: true } : {}),
          },
        };
      }

      const isMinuteHabit = habit.unit?.trim().toLowerCase() === 'min';
      const resolvedAmount =
        isMinuteHabit &&
        typeof input.focusMinutes === 'number' &&
        Number.isFinite(input.focusMinutes) &&
        input.focusMinutes > 0
          ? Math.max(1, Math.round(input.focusMinutes))
          : input.amount;

      if (resolvedAmount <= 0) {
        if (input.executionId) {
          await updateLinkedActionExecutionInTransaction(transactionDb, input.executionId, {
            status: 'skipped',
            errorMessage: 'invalid_amount',
          });
        }
        return {
          changed: false,
          value: {
            status: 'skipped' as const,
            reason: 'invalid_amount' as const,
            targetLabel: habit.name,
            ...(input.executionId ? { executionFinalized: true } : {}),
          },
        };
      }

      const existingRow = await transactionDb.getFirstAsync<{ id: string; count: number }>(
        `SELECT id, count FROM habit_completions WHERE habit_id = ? AND date_key = ?`,
        [input.habitId, input.dateKey],
      );
      const prevCount = existingRow?.count ?? 0;
      const effectiveTarget = getHabitTargetForDate(
        habit.rule_history,
        input.dateKey,
        habit.target_per_day,
        creationDateKey,
      );
      const isBinaryHabit = effectiveTarget <= 1 && !habit.unit;
      const nextCount = isBinaryHabit ? 1 : prevCount + resolvedAmount;
      const actualDelta = Math.max(0, nextCount - prevCount);

      if (actualDelta === 0) {
        if (input.executionId) {
          await updateLinkedActionExecutionInTransaction(transactionDb, input.executionId, {
            status: 'skipped',
            errorMessage: 'already_at_target',
          });
        }
        return {
          changed: false,
          value: {
            status: 'skipped' as const,
            reason: 'already_at_target' as const,
            targetLabel: habit.name,
            ...(input.executionId ? { executionFinalized: true } : {}),
          },
        };
      }

      if (input.executionId) {
        const finalized = await markLinkedActionExecutionAppliedInTransaction(
          transactionDb,
          input.executionId,
          {
            appliedDelta: actualDelta,
            creditedDateKey: input.dateKey,
          },
        );
        if (!finalized) {
          return {
            changed: false,
            value: {
              status: 'skipped' as const,
              applied: false as const,
              reason: 'source_cancelled' as const,
              targetLabel: habit.name,
              executionFinalized: true,
            },
          };
        }
      }

      const updatedAt = nowIso();
      const updatedCompletion = await transactionDb.getFirstAsync<{ id: string; count: number }>(
        `INSERT INTO habit_completions (id, habit_id, date_key, count, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(habit_id, date_key) DO UPDATE SET
           count = ?,
           updated_at = excluded.updated_at
         RETURNING id, count`,
        [
          createId('hcmp'),
          input.habitId,
          input.dateKey,
          nextCount,
          updatedAt,
          updatedAt,
          nextCount,
        ],
      );

      if (updatedCompletion) {
        // Owner-stamped durable intent in the same transaction as the row it
        // describes; the in-memory flush queue is updated after commit.
        enqueue({
          entity: 'habit_completions',
          id: updatedCompletion.id,
          updatedAt,
          operation: existingRow ? 'update' : 'create',
        });
      }

      return {
        changed: true,
        value: {
          status: 'applied' as const,
          targetLabel: habit.name,
          appliedDelta: actualDelta,
          ...(input.executionId ? { executionFinalized: true } : {}),
        },
      };
    },
  });

  if (outcome.changed) requestHabitReminderReconciliation();
  return outcome.value;
}

export async function ensureHabitDailyTargetFromLinkedAction(input: {
  habitId: string;
  minimumCount: number | 'target_per_day';
  dateKey: string;
  executionId?: string;
}): Promise<LinkedActionEffectAdapterResult> {
  const db = await getDatabase();
  const outcome = await runBackupMutation<LinkedActionEffectAdapterResult>({
    db,
    mutate: async (transactionDb, enqueue) => {
      const habit = await transactionDb.getFirstAsync<
        Pick<
          Habit,
          | 'id'
          | 'name'
          | 'target_per_day'
          | 'created_at'
          | 'rule_history'
          | 'deleted_at'
          | 'status'
          | 'lifecycle_history'
        >
      >(
        `SELECT id, name, target_per_day, created_at, rule_history, deleted_at, status, lifecycle_history
         FROM habits
         WHERE id = ?`,
        [input.habitId],
      );
      if (!habit || habit.deleted_at !== null) {
        if (input.executionId) {
          await updateLinkedActionExecutionInTransaction(transactionDb, input.executionId, {
            status: 'skipped',
            errorMessage: 'target_missing',
          });
        }
        return {
          changed: false,
          value: {
            status: 'skipped' as const,
            reason: 'target_missing' as const,
            ...(input.executionId ? { executionFinalized: true } : {}),
          },
        };
      }

      // ONE write gate (audit C #6): the same `isHabitActionableOn` predicate
      // the UI checkbox uses, so a linked action can never land a completion on
      // an off-schedule, pre-creation, or paused/archived day.
      const creationDateKey = safeTimestampToLocalDateKey(habit.created_at);
      if (
        (habit.status ?? 'active') !== 'active' ||
        !isHabitActionableOn(
          habit.rule_history,
          input.dateKey,
          habit.target_per_day,
          creationDateKey,
          habit.lifecycle_history,
        )
      ) {
        if (input.executionId) {
          await updateLinkedActionExecutionInTransaction(transactionDb, input.executionId, {
            status: 'skipped',
            errorMessage: 'target_inactive',
          });
        }
        return {
          changed: false,
          value: {
            status: 'skipped' as const,
            reason: 'target_inactive' as const,
            targetLabel: habit.name,
            ...(input.executionId ? { executionFinalized: true } : {}),
          },
        };
      }

      const targetPerDay = getHabitTargetForDate(
        parseHabitRuleHistory(habit.rule_history),
        input.dateKey,
        habit.target_per_day,
        safeTimestampToLocalDateKey(habit.created_at),
      );
      const desiredCount = Math.max(
        0,
        input.minimumCount === 'target_per_day' ? targetPerDay : input.minimumCount,
      );
      const existing = await transactionDb.getFirstAsync<{ count: number }>(
        `SELECT count FROM habit_completions WHERE habit_id = ? AND date_key = ?`,
        [input.habitId, input.dateKey],
      );
      if (desiredCount === 0 || (existing && existing.count >= desiredCount)) {
        if (input.executionId) {
          await updateLinkedActionExecutionInTransaction(transactionDb, input.executionId, {
            status: 'skipped',
            errorMessage: 'already_satisfied',
          });
        }
        return {
          changed: false,
          value: {
            status: 'skipped' as const,
            reason: 'already_satisfied' as const,
            targetLabel: habit.name,
            ...(input.executionId ? { executionFinalized: true } : {}),
          },
        };
      }

      const previousCount = existing?.count ?? 0;
      const appliedDelta = Math.max(0, desiredCount - previousCount);
      if (input.executionId) {
        const finalized = await markLinkedActionExecutionAppliedInTransaction(
          transactionDb,
          input.executionId,
          {
            appliedDelta,
            creditedDateKey: input.dateKey,
          },
        );
        if (!finalized) {
          return {
            changed: false,
            value: {
              status: 'skipped' as const,
              applied: false as const,
              reason: 'source_cancelled' as const,
              targetLabel: habit.name,
              executionFinalized: true,
            },
          };
        }
      }

      const updatedAt = nowIso();
      const updatedCompletion = await transactionDb.getFirstAsync<{ id: string; count: number }>(
        `INSERT INTO habit_completions (id, habit_id, date_key, count, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(habit_id, date_key) DO UPDATE SET
           count = MAX(habit_completions.count, excluded.count),
           updated_at = excluded.updated_at
         RETURNING id, count`,
        [createId('hcmp'), input.habitId, input.dateKey, desiredCount, updatedAt, updatedAt],
      );
      if (updatedCompletion) {
        // Owner-stamped durable intent in the same transaction as the row it
        // describes; the in-memory flush queue is updated after commit.
        enqueue({
          entity: 'habit_completions',
          id: updatedCompletion.id,
          updatedAt,
          operation: 'create',
        });
      }
      return {
        changed: true,
        value: {
          status: 'applied' as const,
          targetLabel: habit.name,
          appliedDelta,
          ...(input.executionId ? { executionFinalized: true } : {}),
        },
      };
    },
  });

  if (outcome.changed) requestHabitReminderReconciliation();
  return outcome.value;
}

/**
 * Reconcile a reversed linked action (undo, reopen, or deleted source):
 * subtract the exact recorded delta from `habit_completions` (floor 0,
 * hard-delete at 0) without re-emitting any linked-action triggers.
 */
export async function reverseHabitFromLinkedAction(input: {
  habitId: string;
  delta: number;
  dateKey: string;
  executionId?: string;
}): Promise<LinkedActionReversalAdapterResult> {
  if (input.delta <= 0) return { reversed: false };
  const db = await getDatabase();
  const outcome = await runBackupMutation<LinkedActionReversalAdapterResult>({
    db,
    mutate: async (transactionDb, enqueue) => {
      if (input.executionId) {
        const claimed = await claimLinkedActionExecutionReversalInTransaction(
          transactionDb,
          input.executionId,
        );
        if (!claimed) {
          return { changed: false, value: { reversed: false } };
        }
      }

      const existing = await transactionDb.getFirstAsync<{ id: string; count: number }>(
        `SELECT id, count FROM habit_completions WHERE habit_id = ? AND date_key = ?`,
        [input.habitId, input.dateKey],
      );
      // If the completion row was already manually removed/zeroed, treat the
      // contribution as cleanly settled so the execution stays `reversed`
      // and a later re-completion can re-apply cleanly.
      if (!existing) {
        return {
          changed: false,
          value: {
            reversed: true,
            ...(input.executionId ? { executionFinalized: true } : {}),
          },
        };
      }
      const nextCount = Math.max(0, existing.count - input.delta);
      const updatedAt = nowIso();
      if (nextCount === 0) {
        await transactionDb.runAsync(`DELETE FROM habit_completions WHERE id = ?`, [existing.id]);
        enqueue({
          entity: 'habit_completions',
          id: existing.id,
          updatedAt,
          operation: 'delete',
        });
      } else {
        await transactionDb.runAsync(
          `UPDATE habit_completions SET count = ?, updated_at = ? WHERE id = ?`,
          [nextCount, updatedAt, existing.id],
        );
        enqueue({
          entity: 'habit_completions',
          id: existing.id,
          updatedAt,
          operation: 'update',
        });
      }
      return {
        changed: true,
        value: {
          reversed: true,
          ...(input.executionId ? { executionFinalized: true } : {}),
        },
      };
    },
  });
  if (outcome.changed) requestHabitReminderReconciliation();
  return outcome.value;
}

export async function applyRemoteHabits(
  db: Awaited<ReturnType<typeof getDatabase>>,
  rows: Habit[],
): Promise<void> {
  for (const row of rows) {
    // An invalid legacy time restores as a disabled reminder.
    const reminderTime = parseHabitReminderTime(row.reminder_time) ? row.reminder_time : null;
    const fallbackCreationDate = safeTimestampToLocalDateKey(row.created_at);
    const history = parseHabitRuleHistory(row.rule_history);
    const ruleHistory =
      history.length > 0
        ? history
        : buildInitialHabitRule(fallbackCreationDate, row.target_per_day);
    await db.runAsync(
      `INSERT OR REPLACE INTO habits (
         id,
         name,
         target_per_day,
         reminder_time,
         category,
         icon,
         color,
         rule_history,
         created_at,
         updated_at,
         deleted_at,
         project_id,
         goal_id,
         status,
         lifecycle_history,
         unit
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id,
        row.name,
        row.target_per_day,
        reminderTime,
        row.category,
        row.icon,
        row.color,
        serializeHabitRuleHistory(ruleHistory),
        row.created_at,
        row.updated_at,
        row.deleted_at,
        row.project_id,
        row.goal_id,
        // Legacy rows predate the lifecycle columns; absent status = 'active'.
        row.status ?? 'active',
        row.lifecycle_history ?? null,
        row.unit ?? null,
      ],
    );
  }
}

/**
 * Restore-only import for habit completion history. Plain INSERT OR REPLACE
 * preserving ids, date keys, counts, and timestamps — this is data
 * reconstruction, not a mutation: no threshold events, no linked actions, no
 * reminder actions, no use-count semantics.
 */
export async function applyRemoteHabitCompletions(
  db: Awaited<ReturnType<typeof getDatabase>>,
  rows: HabitCompletion[],
): Promise<void> {
  for (const row of rows) {
    await db.runAsync(
      `INSERT OR REPLACE INTO habit_completions (
         id,
         habit_id,
         date_key,
         count,
         created_at,
         updated_at
       ) VALUES (?, ?, ?, ?, ?, ?)`,
      [row.id, row.habit_id, row.date_key, row.count, row.created_at, row.updated_at],
    );
  }
}
