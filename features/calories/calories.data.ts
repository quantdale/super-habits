import { appMetaKeys, getAppMetaJsonOrDefault, setAppMetaJson } from '@/core/db/appMeta';
import { trackPendingLocalWork } from '@/lib/pendingLocalWork';
import { getDatabase } from '@/core/db/client';
import { CalorieEntry, SavedMeal } from '@/core/db/types';
import type { LinkedActionEffectAdapterResult } from '@/core/linked-actions/linkedActions.types';
import { linkedActionsEngine } from '@/core/linked-actions/linkedActions.engine';
import {
  markLinkedActionExecutionAppliedInTransaction,
  persistLinkedActionEventIfRuleMatchesInTransaction,
  settlePendingLinkedActionEventsForSourceInTransaction,
} from '@/core/linked-actions/linkedActions.data';
import { emitSectionRefresh } from '@/core/notifications/sectionRefreshBus';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createId } from '@/lib/id';
import { isValidDateKey, nowIso, toDateKey } from '@/lib/time';
import { assertCalorieEntryWrite } from '@/lib/validation';
import {
  runBackupMutation,
  runSyncedMutation,
  runRecoverableSettingsMutation,
} from '@/core/sync/syncedMutation';

import {
  DEFAULT_CALORIE_GOAL,
  kcalFromMacros,
  normalizeCalorieGoal,
  normalizeMacroTargets,
} from '@/features/calories/calories.domain';
import { CALORIES_TARGETS_STORAGE_KEY } from '@/features/calories/caloriesTargets';
import type { MacroTargets } from '@/features/calories/calories.domain';
import type { CalorieGoal, DailySummary } from '@/features/calories/types';

export type { CalorieGoal, DailySummary } from '@/features/calories/types';

/**
 * Past-only consumed-date contract (mirrors the command path
 * `executeLogCalories`): entries reference today or a past local date.
 * Future rows would be orphaned — the diary navigator caps at today and
 * every aggregate range ends at today — so writers fail closed with a
 * clear error instead of persisting an entry no surface can display.
 */
function assertConsumableDateKey(consumedOn: string, maxAllowedDateKey?: string): void {
  if (!isValidDateKey(consumedOn)) {
    throw new Error('Consumed date must be a valid calendar date (YYYY-MM-DD).');
  }
  const today = toDateKey();
  const upperBound =
    maxAllowedDateKey && isValidDateKey(maxAllowedDateKey) && maxAllowedDateKey > today
      ? maxAllowedDateKey
      : today;
  if (consumedOn > upperBound) {
    throw new Error('Calorie logging is limited to today or a past local date.');
  }
}

export async function getCalorieSummaryByRange(
  startDateKey: string,
  endDateKey: string,
): Promise<DailySummary[]> {
  const db = await getDatabase();
  return db.getAllAsync<DailySummary>(
    `SELECT
       consumed_on            AS dateKey,
       SUM(calories)          AS totalCalories,
       SUM(protein)           AS totalProtein,
       SUM(carbs)             AS totalCarbs,
       SUM(fats)              AS totalFats,
       SUM(fiber)             AS totalFiber
     FROM calorie_entries
     WHERE deleted_at IS NULL
       AND consumed_on >= ?
       AND consumed_on <= ?
     GROUP BY consumed_on
     ORDER BY consumed_on ASC`,
    [startDateKey, endDateKey],
  );
}

export async function countCalorieEntriesByRange(
  startDateKey: string,
  endDateKey: string,
): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count
     FROM calorie_entries
     WHERE deleted_at IS NULL
       AND consumed_on >= ?
       AND consumed_on <= ?`,
    [startDateKey, endDateKey],
  );
  return row?.count ?? 0;
}

export const DEFAULT_GOAL: CalorieGoal = DEFAULT_CALORIE_GOAL;

export async function getCalorieGoal(): Promise<CalorieGoal> {
  const db = await getDatabase();
  return getAppMetaJsonOrDefault<CalorieGoal>(
    db,
    appMetaKeys.calorieGoal,
    DEFAULT_GOAL,
    normalizeCalorieGoal,
  );
}

export async function setCalorieGoal(goal: CalorieGoal): Promise<void> {
  const db = await getDatabase();
  const result = await runRecoverableSettingsMutation({
    db,
    mutate: (transactionDb) =>
      setAppMetaJson(transactionDb, appMetaKeys.calorieGoal, normalizeCalorieGoal(goal)),
  });
  if (!result.backupEnqueued) {
    console.warn('[backup] calorie goal saved locally; settings intent not recorded');
  }
}

export async function listCalorieEntries(dateKey = toDateKey()): Promise<CalorieEntry[]> {
  const db = await getDatabase();
  return db.getAllAsync<CalorieEntry>(
    'SELECT * FROM calorie_entries WHERE deleted_at IS NULL AND consumed_on = ? ORDER BY created_at DESC',
    [dateKey],
  );
}

/**
 * All non-deleted entries logged between two date keys (inclusive), newest
 * first. Feeds frequency rollups (e.g. the Frequent quick-log chips) that
 * need food names across many days, which the per-day reader cannot provide.
 */
export async function listCalorieEntriesInRange(
  startDateKey: string,
  endDateKey: string,
): Promise<CalorieEntry[]> {
  const db = await getDatabase();
  return db.getAllAsync<CalorieEntry>(
    'SELECT * FROM calorie_entries WHERE deleted_at IS NULL AND consumed_on >= ? AND consumed_on <= ? ORDER BY created_at DESC',
    [startDateKey, endDateKey],
  );
}

/**
 * Existence check for the same filter as `listCalorieEntriesInRange`, without
 * materializing rows — callers that only need a boolean (e.g. the Overview
 * "calories in use" signal) stop at the first matching row instead of
 * loading a week of entries into memory.
 */
export async function hasCalorieEntriesInRange(
  startDateKey: string,
  endDateKey: string,
): Promise<boolean> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ id: string }>(
    `SELECT id
     FROM calorie_entries
     WHERE deleted_at IS NULL
       AND consumed_on >= ?
       AND consumed_on <= ?
     LIMIT 1`,
    [startDateKey, endDateKey],
  );
  return Boolean(row);
}

/**
 * Tracked as pending local work from the call (lib/pendingLocalWork.ts): the
 * Calories form reports its draft clean as soon as the save starts, so a PWA
 * update applied before the SQLite transaction begins must still wait.
 */
export function addCalorieEntry(
  ...args: Parameters<typeof addCalorieEntryNow>
): ReturnType<typeof addCalorieEntryNow> {
  return trackPendingLocalWork(addCalorieEntryNow(...args));
}

async function addCalorieEntryNow(
  input: {
    foodName: string;
    calories: number;
    protein?: number;
    carbs?: number;
    fats?: number;
    fiber?: number;
    mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
    consumedOn?: string;
  },
  opts?: {
    maintainSavedMeal?: boolean;
    /** The meal to remember when it differs from the entry, such as one serving of several. */
    savedMeal?: Omit<Parameters<typeof upsertSavedMeal>[0], 'mealType'>;
  },
): Promise<string> {
  const id = createId('cal');
  const now = nowIso();
  const consumedOn = input.consumedOn ?? toDateKey();
  assertConsumableDateKey(consumedOn);
  // Data-layer hard reject (same contract as the UI validateCalorieEntry +
  // computed-kcal path): non-UI writers must never land an invalid ledger row.
  assertCalorieEntryWrite({
    foodName: input.foodName,
    protein: input.protein ?? 0,
    carbs: input.carbs ?? 0,
    fats: input.fats ?? 0,
    fiber: input.fiber ?? 0,
    calories: input.calories,
    mealType: input.mealType,
  });
  const db = await getDatabase();
  const mutationResult = await runSyncedMutation<string | null>({
    db,
    record: { entity: 'calorie_entries', id, updatedAt: now, operation: 'create' },
    mutate: async (transactionDb) => {
      await transactionDb.runAsync(
        'INSERT INTO calorie_entries (id, food_name, calories, protein, carbs, fats, fiber, meal_type, consumed_on, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)',
        [
          id,
          input.foodName.trim(),
          input.calories,
          input.protein ?? 0,
          input.carbs ?? 0,
          input.fats ?? 0,
          input.fiber ?? 0,
          input.mealType,
          consumedOn,
          now,
          now,
        ],
      );
      const persistedEventId = await persistLinkedActionEventIfRuleMatchesInTransaction(
        transactionDb,
        {
          feature: 'calories',
          entityType: 'calorie_log',
          entityId: input.mealType,
          triggerType: 'calorie.entry_logged',
          sourceRecordId: id,
          sourceDateKey: consumedOn,
          occurredAt: now,
          label: input.foodName.trim(),
          payload: {
            calories: input.calories,
            mealType: input.mealType,
          },
        },
      );
      return { changed: true, value: persistedEventId };
    },
  });
  // Default TRUE: the interactive form path keeps its implicit saved-meal
  // catalog maintenance. One-off quick logs (kcal-only quick add, automated
  // logging) pass FALSE so they never create/update a saved_meals row or
  // inflate use_count / recent-frequent chips.
  if (opts?.maintainSavedMeal ?? true) {
    try {
      await upsertSavedMeal({
        foodName: input.foodName,
        calories: input.calories,
        protein: input.protein ?? 0,
        carbs: input.carbs ?? 0,
        fats: input.fats ?? 0,
        fiber: input.fiber ?? 0,
        ...opts?.savedMeal,
        mealType: input.mealType,
      });
    } catch (error) {
      // The calorie ledger is authoritative. Saved meals are a local convenience
      // index; a cache failure must not turn a committed ledger write into a
      // reported failure that encourages a duplicate retry.
      console.error('[calories] saved-meal maintenance failed after add', error);
    }
  }
  emitSectionRefresh(['calories']);
  try {
    await linkedActionsEngine.processSourceAction({
      ...(mutationResult.value ? { eventId: mutationResult.value } : {}),
      feature: 'calories',
      entityType: 'calorie_log',
      entityId: input.mealType,
      triggerType: 'calorie.entry_logged',
      sourceRecordId: id,
      sourceDateKey: consumedOn,
      occurredAt: now,
      label: input.foodName.trim(),
      payload: {
        calories: input.calories,
        mealType: input.mealType,
      },
    });
  } catch (error) {
    console.warn('[linked-actions] calorie.entry_logged dispatch failed after commit', error);
  }
  // The created row's id: a caller that offers an undo of this write must
  // resolve the exact row it captured rather than re-matching by value (two
  // identical captures in one session are indistinguishable by content).
  return id;
}

/**
 * Edit an existing ledger entry. Saved-meal maintenance is deliberately
 * skipped here: editing an existing entry is not a "use" of a meal, so it
 * must never create a catalog row, bump use_count, or refresh last_used_at
 * (same policy as copy-day). The catalog keeps the state from the original
 * form-path add.
 */
/** Tracked as pending local work from the call; see {@link addCalorieEntry}. */
export function updateCalorieEntry(
  ...args: Parameters<typeof updateCalorieEntryNow>
): ReturnType<typeof updateCalorieEntryNow> {
  return trackPendingLocalWork(updateCalorieEntryNow(...args));
}

async function updateCalorieEntryNow(
  id: string,
  updates: {
    foodName: string;
    protein: number;
    carbs: number;
    fats: number;
    fiber: number;
    mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
    /**
     * Moves the entry to another local-calendar day IN PLACE: the row id,
     * created_at, and the single update outbox intent are preserved (never
     * delete+create), so diary aggregates on BOTH the source and destination
     * days self-correct from `consumed_on` at query time.
     */
    consumedOn?: string;
    /**
     * Explicit kcal the caller resolved for this edit: rows whose kcal no
     * macro sum can derive ("Quick add" rows with every macro 0, explicit-kcal
     * rows the command path / linked actions create) must keep it while the
     * macros are unchanged. Any macro change recomputes kcal as usual and
     * ignores this value.
     */
    calories?: number;
  },
): Promise<'updated' | 'not_found'> {
  const db = await getDatabase();
  if (updates.consumedOn !== undefined) {
    // WP-40: Allow editing existing entries dated max(localToday, existing.consumed_on)
    // across westward timezone travel without rejecting same-day corrections.
    const existingRow = await db.getFirstAsync<Pick<CalorieEntry, 'consumed_on'>>(
      'SELECT consumed_on FROM calorie_entries WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    assertConsumableDateKey(updates.consumedOn, existingRow?.consumed_on ?? undefined);
  }
  const macrosAllZero =
    updates.protein === 0 && updates.carbs === 0 && updates.fats === 0 && updates.fiber === 0;
  const now = nowIso();
  const dayMove = updates.consumedOn !== undefined ? ', consumed_on = ?' : '';
  const result = await runSyncedMutation<{
    status: 'updated' | 'not_found';
    dateChanged: boolean;
    mealTypeChanged: boolean;
    targetConsumedOn: string | null;
    newEventId: string | null;
    calories: number;
  }>({
    db,
    record: { entity: 'calorie_entries', id, updatedAt: now, operation: 'update' },
    mutate: async (transactionDb) => {
      const stored = await transactionDb.getFirstAsync<
        Pick<CalorieEntry, 'protein' | 'carbs' | 'fats' | 'fiber' | 'consumed_on' | 'meal_type'>
      >(
        'SELECT protein, carbs, fats, fiber, consumed_on, meal_type FROM calorie_entries WHERE id = ? AND deleted_at IS NULL',
        [id],
      );
      // Check the macros inside the write transaction so a queued edit
      // compares against the preceding committed row.
      // Explicit kcal is a fallback, never an override: it stands in exactly when
      // the macros cannot derive it (all-zero "Quick add" rows) or when the edit
      // leaves the stored row's macros untouched (explicit-kcal rows like
      // "500 calories … 20g protein"). A macro change recomputes kcal as usual.
      let keepExplicitKcal = macrosAllZero && updates.calories !== undefined;
      if (updates.calories !== undefined && !keepExplicitKcal) {
        keepExplicitKcal =
          stored !== null &&
          stored.protein === updates.protein &&
          stored.carbs === updates.carbs &&
          stored.fats === updates.fats &&
          stored.fiber === updates.fiber;
      }
      const calories =
        keepExplicitKcal && updates.calories !== undefined
          ? updates.calories
          : kcalFromMacros(updates.protein, updates.carbs, updates.fats, updates.fiber);
      // Same write contract as the add path (kcal is recomputed from macros,
      // except when the explicit value above stands in for the untouched macros).
      assertCalorieEntryWrite({
        foodName: updates.foodName,
        protein: updates.protein,
        carbs: updates.carbs,
        fats: updates.fats,
        fiber: updates.fiber,
        calories,
        mealType: updates.mealType,
      });
      const update = await transactionDb.runAsync(
        `UPDATE calorie_entries SET
        food_name = ?,
        calories = ?,
        protein = ?,
        carbs = ?,
        fats = ?,
        fiber = ?,
        meal_type = ?,
        updated_at = ?${dayMove}
      WHERE id = ?
        AND deleted_at IS NULL`,
        [
          updates.foodName.trim(),
          calories,
          updates.protein,
          updates.carbs,
          updates.fats,
          updates.fiber,
          updates.mealType,
          now,
          ...(updates.consumedOn !== undefined ? [updates.consumedOn] : []),
          id,
        ],
      );
      const dateChanged =
        update.changes === 1 &&
        updates.consumedOn !== undefined &&
        stored !== null &&
        stored.consumed_on !== updates.consumedOn;
      const mealTypeChanged =
        update.changes === 1 && stored !== null && stored.meal_type !== updates.mealType;
      const targetConsumedOn = updates.consumedOn ?? stored?.consumed_on ?? null;
      let newEventId: string | null = null;
      if ((dateChanged || mealTypeChanged) && targetConsumedOn !== null) {
        await settlePendingLinkedActionEventsForSourceInTransaction(transactionDb, {
          feature: 'calories',
          entityType: 'calorie_log',
          sourceRecordId: id,
          reason: 'source_updated',
          updatedAt: now,
        });
        newEventId = await persistLinkedActionEventIfRuleMatchesInTransaction(transactionDb, {
          feature: 'calories',
          entityType: 'calorie_log',
          entityId: updates.mealType,
          triggerType: 'calorie.entry_logged',
          sourceRecordId: id,
          sourceDateKey: targetConsumedOn,
          occurredAt: now,
          label: updates.foodName.trim(),
          payload: {
            calories,
            mealType: updates.mealType,
          },
        });
      }
      return {
        changed: update.changes === 1,
        value: {
          status: update.changes === 1 ? 'updated' : 'not_found',
          dateChanged,
          mealTypeChanged,
          targetConsumedOn,
          newEventId,
          calories,
        },
      };
    },
  });
  if (
    (result.value.dateChanged || result.value.mealTypeChanged) &&
    result.value.targetConsumedOn !== null
  ) {
    try {
      await linkedActionsEngine.reconcileReversedSourceAction({
        feature: 'calories',
        entityType: 'calorie_log',
        sourceRecordId: id,
        excludeEventId: result.value.newEventId,
      });
      if (result.value.newEventId) {
        await linkedActionsEngine.processSourceAction({
          eventId: result.value.newEventId,
          feature: 'calories',
          entityType: 'calorie_log',
          entityId: updates.mealType,
          triggerType: 'calorie.entry_logged',
          sourceRecordId: id,
          sourceDateKey: result.value.targetConsumedOn,
          occurredAt: now,
          label: updates.foodName.trim(),
          payload: {
            calories: result.value.calories,
            mealType: updates.mealType,
          },
        });
      }
    } catch (error) {
      console.warn('[linked-actions] calorie edit reconciliation failed', error);
    }
  }
  return result.value.status;
}

export async function upsertSavedMeal(input: {
  foodName: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  mealType: string;
}): Promise<void> {
  // Data-layer hard reject (same contract as the ledger UI
  // validateCalorieEntry + computed-kcal path): direct callers must never
  // land an invalid catalog row, and invalid payloads must throw with the
  // exact UI messages instead of being silently dropped. Reuses the shared
  // ledger assert — the catalog columns mirror the ledger 1:1.
  assertCalorieEntryWrite({
    foodName: input.foodName,
    protein: input.protein,
    carbs: input.carbs,
    fats: input.fats,
    fiber: input.fiber,
    calories: input.calories,
    mealType: input.mealType,
  });

  const db = await getDatabase();
  const now = nowIso();

  // Atomic upsert keyed on the case-insensitive unique index
  // (idx_saved_meals_food_name); the previous read-then-insert raced it and
  // threw on concurrent duplicates. On conflict the original id, created_at,
  // and food_name casing are kept, matching the old UPDATE branch. The backup
  // intent is created in the same transaction with the actual row id.
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      const saved = await transactionDb.getFirstAsync<{ id: string }>(
        `INSERT INTO saved_meals
           (id, food_name, calories, protein, carbs, fats, fiber,
            meal_type, use_count, last_used_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
         ON CONFLICT(food_name COLLATE NOCASE) DO UPDATE SET
           calories     = excluded.calories,
           protein      = excluded.protein,
           carbs        = excluded.carbs,
           fats         = excluded.fats,
           fiber        = excluded.fiber,
           meal_type    = excluded.meal_type,
           use_count    = use_count + 1,
           last_used_at = excluded.last_used_at
         RETURNING id`,
        [
          createId('smeal'),
          input.foodName.trim(),
          input.calories,
          input.protein,
          input.carbs,
          input.fats,
          input.fiber,
          input.mealType,
          now,
          now,
        ],
      );
      if (!saved) return { changed: false, value: undefined };
      enqueue({
        entity: 'saved_meals',
        id: saved.id,
        updatedAt: now,
        operation: 'create',
      });
      return { changed: true, value: undefined };
    },
  });
  // A saved meal is meaningful user content: it durably claims the dataset
  // for the current anonymous owner (handled by runBackupMutation).
}

export async function listRecentSavedMeals(limit: number = 5): Promise<SavedMeal[]> {
  const db = await getDatabase();
  return db.getAllAsync<SavedMeal>(
    `SELECT * FROM saved_meals
     ORDER BY last_used_at DESC
     LIMIT ?`,
    [limit],
  );
}

/** Escape `\`, `%`, `_` for SQLite `LIKE ... ESCAPE '\\'`. */
function escapeSqliteLikePattern(fragment: string): string {
  return fragment.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

/** Cap for the unfiltered saved-meal catalog load (`searchSavedMeals('')`). */
const SAVED_MEAL_CATALOG_LIMIT = 500;

export async function searchSavedMeals(query: string): Promise<SavedMeal[]> {
  const db = await getDatabase();
  if (!query.trim()) {
    // Unfiltered catalog load: capped so years of saved meals cannot grow the
    // per-refresh payload without bound. Specific searches stay uncapped.
    return db.getAllAsync<SavedMeal>(
      `SELECT * FROM saved_meals
       ORDER BY use_count DESC, last_used_at DESC
       LIMIT ?`,
      [SAVED_MEAL_CATALOG_LIMIT],
    );
  }
  const trimmed = query.trim();
  const escaped = escapeSqliteLikePattern(trimmed);
  return db.getAllAsync<SavedMeal>(
    `SELECT * FROM saved_meals
     WHERE food_name LIKE ? ESCAPE '\\' COLLATE NOCASE
     ORDER BY use_count DESC, last_used_at DESC`,
    [`%${escaped}%`],
  );
}

export async function deleteSavedMeal(id: string): Promise<void> {
  const db = await getDatabase();
  const now = nowIso();
  // Saved meals hard-delete locally (documented exception), so the backup
  // intent is an owner-scoped remote DELETE carried by the same outbox.
  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      const result = await transactionDb.runAsync('DELETE FROM saved_meals WHERE id = ?', [id]);
      if (result.changes !== 1) return { changed: false, value: undefined };
      enqueue({ entity: 'saved_meals', id, updatedAt: now, operation: 'delete' });
      return { changed: true, value: undefined };
    },
  });
}

/**
 * Structured copy-day outcome. `invalid-range` carries the reason so callers
 * can give precise feedback: a malformed date key, copying a day onto itself,
 * a source day later than the target day, or a target day after today (rows
 * written there would be orphaned — see `assertConsumableDateKey`).
 */
export type CopyDayResult =
  | { status: 'copied'; copiedCount: number }
  | { status: 'source-empty' }
  | {
      status: 'invalid-range';
      reason: 'malformed-date-key' | 'same-day' | 'source-after-target' | 'target-after-today';
    };

/**
 * Copy-day: duplicate every entry logged on `sourceDateKey` into
 * `targetDateKey` (default today). Each copy gets a fresh id and its own
 * synced create record. Saved-meal maintenance is deliberately skipped so
 * copying does not inflate use_count.
 *
 * The whole batch is ONE transaction (`runBackupMutation`): the source read,
 * every insert, and every outbox intent happen inside the same SQLite
 * transaction, so a mid-batch failure rolls back all copies and their backup
 * intents — never a silent partial copy. The result is returned only on
 * commit.
 */
export async function copyCalorieEntriesFromDay(
  sourceDateKey: string,
  targetDateKey: string = toDateKey(),
): Promise<CopyDayResult> {
  if (!isValidDateKey(sourceDateKey) || !isValidDateKey(targetDateKey)) {
    return { status: 'invalid-range', reason: 'malformed-date-key' };
  }
  if (sourceDateKey === targetDateKey) {
    return { status: 'invalid-range', reason: 'same-day' };
  }
  if (sourceDateKey > targetDateKey) {
    return { status: 'invalid-range', reason: 'source-after-target' };
  }
  // Same past-only contract as every other calorie create path: copying into
  // a day after today would write rows the diary navigator, the summaries, and
  // the frequent-food window can never reach (fail closed instead of orphaning
  // them silently).
  if (targetDateKey > toDateKey()) {
    return { status: 'invalid-range', reason: 'target-after-today' };
  }

  const db = await getDatabase();
  const now = nowIso();
  const outcome = await runBackupMutation<CopyDayResult>({
    db,
    mutate: async (transactionDb, enqueue) => {
      // Read the source inside the transaction so the batch is a consistent
      // read-modify-write against concurrent edits.
      const sourceEntries = await transactionDb.getAllAsync<CalorieEntry>(
        `SELECT * FROM calorie_entries
         WHERE deleted_at IS NULL AND consumed_on = ?
         ORDER BY created_at ASC`,
        [sourceDateKey],
      );
      if (sourceEntries.length === 0) {
        return { changed: false, value: { status: 'source-empty' } };
      }

      let copiedCount = 0;
      for (const entry of sourceEntries) {
        const id = createId('cal');
        await transactionDb.runAsync(
          'INSERT INTO calorie_entries (id, food_name, calories, protein, carbs, fats, fiber, meal_type, consumed_on, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)',
          [
            id,
            entry.food_name,
            entry.calories,
            entry.protein,
            entry.carbs,
            entry.fats,
            entry.fiber,
            entry.meal_type,
            targetDateKey,
            now,
            now,
          ],
        );
        enqueue({ entity: 'calorie_entries', id, updatedAt: now, operation: 'create' });
        copiedCount += 1;
      }
      return { changed: true, value: { status: 'copied', copiedCount } };
    },
  });
  return outcome.value;
}

export async function deleteCalorieEntry(id: string): Promise<'deleted' | 'not_found'> {
  const now = nowIso();
  const db = await getDatabase();
  const result = await runSyncedMutation<'deleted' | 'not_found'>({
    db,
    record: { entity: 'calorie_entries', id, updatedAt: now, operation: 'delete' },
    mutate: async (transactionDb) => {
      const deleted = await transactionDb.runAsync(
        'UPDATE calorie_entries SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
        [now, now, id],
      );
      if (deleted.changes === 1) {
        await settlePendingLinkedActionEventsForSourceInTransaction(transactionDb, {
          feature: 'calories',
          entityType: 'calorie_log',
          sourceRecordId: id,
          reason: 'source_deleted',
          updatedAt: now,
        });
      }
      return {
        changed: deleted.changes === 1,
        value: deleted.changes === 1 ? 'deleted' : 'not_found',
      };
    },
  });
  if (result.value === 'deleted') {
    emitSectionRefresh(['calories']);
    try {
      await linkedActionsEngine.reconcileReversedSourceAction({
        feature: 'calories',
        entityType: 'calorie_log',
        sourceRecordId: id,
      });
    } catch (error) {
      console.warn('[linked-actions] calorie reversal failed after deleteCalorieEntry', error);
    }
  }
  return result.value;
}

export async function addCalorieEntryFromLinkedAction(input: {
  id: string;
  foodName: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  consumedOn: string;
  executionId?: string;
}): Promise<LinkedActionEffectAdapterResult> {
  assertConsumableDateKey(input.consumedOn);
  // Fail closed with the exact UI messages (the engine records the throw as a
  // failed execution) instead of persisting an invalid automated log.
  assertCalorieEntryWrite({
    foodName: input.foodName,
    protein: input.protein,
    carbs: input.carbs,
    fats: input.fats,
    fiber: input.fiber,
    calories: input.calories,
    mealType: input.mealType,
  });
  const db = await getDatabase();
  const existing = await db.getFirstAsync<Pick<CalorieEntry, 'id' | 'food_name'>>(
    `SELECT id, food_name FROM calorie_entries WHERE id = ? AND deleted_at IS NULL`,
    [input.id],
  );
  if (existing) {
    return {
      status: 'applied',
      targetLabel: existing.food_name,
      producedEntityType: 'calorie_log',
      producedEntityId: existing.id,
    };
  }

  const foodName = input.foodName.trim();
  const now = nowIso();
  const outcome = await runSyncedMutation<{
    id: string;
    food_name: string;
    cancelled?: boolean;
    executionFinalized?: boolean;
  }>({
    db,
    record: { entity: 'calorie_entries', id: input.id, updatedAt: now, operation: 'create' },
    mutate: async (transactionDb) => {
      const concurrent = await transactionDb.getFirstAsync<Pick<CalorieEntry, 'id' | 'food_name'>>(
        `SELECT id, food_name FROM calorie_entries WHERE id = ? AND deleted_at IS NULL`,
        [input.id],
      );
      if (concurrent) return { changed: false, value: concurrent };
      if (input.executionId) {
        const finalized = await markLinkedActionExecutionAppliedInTransaction(
          transactionDb,
          input.executionId,
        );
        if (!finalized) {
          return {
            changed: false,
            value: {
              id: input.id,
              food_name: foodName,
              cancelled: true,
              executionFinalized: true,
            },
          };
        }
      }
      await transactionDb.runAsync(
        `INSERT INTO calorie_entries (
       id,
       food_name,
       calories,
       protein,
       carbs,
       fats,
       fiber,
       meal_type,
       consumed_on,
       created_at,
       updated_at,
       deleted_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [
          input.id,
          foodName,
          input.calories,
          input.protein,
          input.carbs,
          input.fats,
          input.fiber,
          input.mealType,
          input.consumedOn,
          now,
          now,
        ],
      );
      return {
        changed: true,
        value: {
          id: input.id,
          food_name: foodName,
          ...(input.executionId ? { executionFinalized: true } : {}),
        },
      };
    },
  });
  if (outcome.value.cancelled) {
    return {
      status: 'skipped',
      reason: 'source_cancelled',
      targetLabel: outcome.value.food_name,
      executionFinalized: true,
    };
  }
  // Automated one-off logging never maintains the saved-meal catalog: a
  // linked-action log is not an explicit "save this meal" choice, so it must
  // not create/update a saved_meals row or inflate use_count. Replay
  // idempotency above is unaffected.

  return {
    status: 'applied',
    targetLabel: outcome.value.food_name,
    producedEntityType: 'calorie_log',
    producedEntityId: outcome.value.id,
    ...(outcome.value.executionFinalized ? { executionFinalized: true } : {}),
  };
}

export async function applyRemoteCalorieEntries(
  db: Awaited<ReturnType<typeof getDatabase>>,
  rows: CalorieEntry[],
): Promise<void> {
  for (const row of rows) {
    await db.runAsync(
      `INSERT OR REPLACE INTO calorie_entries (
         id,
         food_name,
         calories,
         protein,
         carbs,
         fats,
         fiber,
         meal_type,
         consumed_on,
         created_at,
         updated_at,
         deleted_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id,
        row.food_name,
        row.calories,
        row.protein,
        row.carbs,
        row.fats,
        row.fiber,
        row.meal_type,
        row.consumed_on,
        row.created_at,
        row.updated_at,
        row.deleted_at,
      ],
    );
  }
}

/**
 * Restore-only import for saved meals. Plain INSERT OR REPLACE preserving
 * use_count and last_used_at — importing must never look like usage.
 */
export async function applyRemoteSavedMeals(
  db: Awaited<ReturnType<typeof getDatabase>>,
  rows: SavedMeal[],
): Promise<void> {
  for (const row of rows) {
    await db.runAsync(
      `INSERT OR REPLACE INTO saved_meals (
         id,
         food_name,
         calories,
         protein,
         carbs,
         fats,
         fiber,
         meal_type,
         use_count,
         last_used_at,
         created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id,
        row.food_name,
        row.calories,
        row.protein,
        row.carbs,
        row.fats,
        row.fiber,
        row.meal_type,
        row.use_count,
        row.last_used_at,
        row.created_at,
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// Macro targets (recoverable Settings V3 source: app_meta `calorie_targets`).
// Lives in the data layer because it touches SQLite directly; the thin
// re-export in caloriesTargets.ts keeps consumer import sites stable.
// ---------------------------------------------------------------------------

/**
 * Load the stored macro targets, or null when unset/malformed (the UI then
 * falls back to the calorie goal). Same normalize-on-read contract as the
 * other app_meta-backed preference stores.
 */
export async function loadMacroTargetsData(): Promise<MacroTargets | null> {
  const db = await getDatabase();
  const stored = await getAppMetaJsonOrDefault<MacroTargets | null>(
    db,
    appMetaKeys.calorieTargets,
    null,
    normalizeMacroTargets,
  );
  if (stored) return stored;
  return importLegacyAsyncStorageTargets(db);
}

/**
 * One-time idempotent legacy import: devices that saved targets under the old
 * AsyncStorage key keep them. Runs only while app_meta has no value; app_meta
 * is written BEFORE the legacy key is removed, so a failed removal at worst
 * re-imports the same value on the next load.
 */
async function importLegacyAsyncStorageTargets(
  db: Awaited<ReturnType<typeof getDatabase>>,
): Promise<MacroTargets | null> {
  let raw: string | null = null;
  try {
    raw = await AsyncStorage.getItem(CALORIES_TARGETS_STORAGE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;

  let parsed: unknown = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = null;
  }
  const normalized = normalizeMacroTargets(parsed);
  if (!normalized) {
    // Malformed legacy value: drop the key so we stop re-parsing it each load.
    try {
      await AsyncStorage.removeItem(CALORIES_TARGETS_STORAGE_KEY);
    } catch {
      // Best-effort cleanup.
    }
    return null;
  }

  try {
    await setAppMetaJson(db, appMetaKeys.calorieTargets, normalized);
  } catch {
    // Keep the legacy key: the value is not durably imported yet.
    return null;
  }
  // Best-effort cleanup; app_meta already wins on every later load.
  try {
    await AsyncStorage.removeItem(CALORIES_TARGETS_STORAGE_KEY);
  } catch {
    // Ignore removal failures.
  }
  return normalized;
}

/**
 * Persist normalized targets to app_meta `calorie_targets` and re-capture the
 * recoverable-settings snapshot so the new value rides the backup outbox.
 */
export type MacroTargetsSaveResult = {
  /** False when the local value committed but the backup intent did not. */
  backupEnqueued: boolean;
};

export async function saveMacroTargetsData(targets: MacroTargets): Promise<MacroTargetsSaveResult> {
  const normalized = normalizeMacroTargets(targets);
  if (!normalized) {
    throw new Error('Invalid macro targets payload.');
  }
  const db = await getDatabase();
  const result = await runRecoverableSettingsMutation({
    db,
    mutate: (transactionDb) =>
      setAppMetaJson(transactionDb, appMetaKeys.calorieTargets, normalized),
  });
  return { backupEnqueued: result.backupEnqueued };
}
