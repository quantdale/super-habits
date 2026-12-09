import { getDatabase } from '@/core/db/client';
import type { TodoPriority, TodoRecurrence } from '@/core/db/types';
import { runBackupMutation } from '@/core/sync/syncedMutation';
import { linkedActionsEngine } from '@/core/linked-actions/linkedActions.engine';
import { persistLinkedActionEventIfRuleMatchesInTransaction } from '@/core/linked-actions/linkedActions.data';
import {
  claimNotificationActionInTransaction,
  setNotificationActionLinkedRequiredInTransaction,
} from '@/features/habits/notificationActions.data';
import { TODO_REMINDER_DATA_KIND } from '@/lib/notificationConstants';
import { toDateKey } from '@/lib/time';
import {
  cancelTodoReminderSafely,
  type TodoReminderSnapshot,
} from '@/core/notifications/todoReminderScheduler';
import {
  spawnNextRecurringTodoWithinTransaction,
  syncReminderSafely,
  type TodoLinkedActionsDispatchResult,
} from './todos.data';

/**
 * Notification-side completion for todo due-date reminders. Mirrors
 * `completeHabitFromNotification`: the durable claim marker and the completion
 * share ONE SQLite transaction, Linked Actions run after commit with the
 * marker's stable event ID so a replay can safely finish a crash between the
 * two durable boundaries, and replays are exact duplicates (no double
 * mutation, no double dispatch).
 *
 * This variant also commits recurring children through the same spawn helper
 * as in-app completion. It is exclusively desired-completion=1: a notification
 * tap must never reopen a task.
 */

export type NotificationTodoCompletionResult = {
  status: 'applied' | 'duplicate' | 'noop';
  linkedActions: TodoLinkedActionsDispatchResult;
  /** Set when the completion committed to SQLite but post-commit linked actions threw. */
  linkedActionsError?: string | null;
};

const EMPTY_LINKED_ACTIONS_RESULT: TodoLinkedActionsDispatchResult = {
  matchedRuleCount: 0,
  notices: [],
};

let notificationCompletionQueue: Promise<void> = Promise.resolve();

/** Serialized so duplicate foreground/cold-start responses cannot interleave. */
export function completeTodoFromNotification(input: {
  todoId: string;
  actionKey: string;
  occurrenceId: string;
  now?: Date;
}): Promise<NotificationTodoCompletionResult> {
  const result = notificationCompletionQueue.then(() => runCompleteTodoFromNotification(input));
  notificationCompletionQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

async function runCompleteTodoFromNotification(input: {
  todoId: string;
  actionKey: string;
  occurrenceId: string;
  now?: Date;
}): Promise<NotificationTodoCompletionResult> {
  const db = await getDatabase();
  const now = input.now ?? new Date();
  const processedAt = now.toISOString();
  let claim: Awaited<ReturnType<typeof claimNotificationActionInTransaction>> = {
    claimed: false,
    linkedEventId: '',
    linkedActionRequired: false,
  };
  let todoTitle: string | null = null;
  let shouldDispatchLinkedActions = false;
  let mutationApplied = false;
  let spawnedCopy: TodoReminderSnapshot | null = null;

  await runBackupMutation({
    db,
    mutate: async (transactionDb, enqueue) => {
      claim = await claimNotificationActionInTransaction(transactionDb, {
        actionKey: input.actionKey,
        kind: TODO_REMINDER_DATA_KIND,
        actionName: 'mark_done',
        occurrenceId: input.occurrenceId,
        processedAt,
      });

      const todo = await transactionDb.getFirstAsync<{
        id: string;
        title: string;
        completed: 0 | 1;
        notes: string | null;
        priority: TodoPriority;
        recurrence: TodoRecurrence;
        recurrence_id: string | null;
        due_date: string | null;
        recurrence_date_key: string | null;
      }>(
        `SELECT id, title, completed, notes, priority, recurrence, recurrence_id, due_date, recurrence_date_key
         FROM todos
         WHERE id = ?
           AND deleted_at IS NULL`,
        [input.todoId],
      );
      todoTitle = todo?.title ?? null;

      if (!claim.claimed) {
        // Replay/crash recovery: finish a pending Linked Action dispatch from
        // the marker without re-applying the completion.
        shouldDispatchLinkedActions = claim.linkedActionRequired && todo?.completed === 1;
        return { changed: false, value: undefined };
      }

      // Missing/deleted/already-completed todos are a safe no-op; the claim is
      // still consumed so repeated taps cannot mutate later state changes.
      if (!todo || todo.completed === 1) {
        await setNotificationActionLinkedRequiredInTransaction(
          transactionDb,
          input.actionKey,
          false,
        );
        return { changed: false, value: undefined };
      }

      // Same occurrence-date contract as the in-app and bulk completions:
      // `recurrence_date_key` only ever holds the ORIGINAL occurrence date
      // assigned at creation, so neither a cleared nor a later re-scheduled
      // visible due date rewrites it; an undated copy stays keyless and
      // rollover derives the handled day from `completed_at`.
      const result = await transactionDb.runAsync(
        `UPDATE todos
         SET completed = 1, completed_at = ?, updated_at = ?, recurrence_touched = 1
         WHERE id = ?
           AND completed = 0
           AND deleted_at IS NULL`,
        [processedAt, processedAt, input.todoId],
      );
      if (result.changes !== 1) {
        await setNotificationActionLinkedRequiredInTransaction(
          transactionDb,
          input.actionKey,
          false,
        );
        return { changed: false, value: undefined };
      }

      // Processed completion actions are user-driven content as well: the
      // owner-stamped durable intent shares the transaction and the in-memory
      // flush queue is updated after commit.
      enqueue({
        entity: 'todos',
        id: input.todoId,
        updatedAt: processedAt,
        operation: 'update',
      });
      mutationApplied = true;

      // Daily recurring todos spawn their next instance instead of dispatching
      // Linked Actions — identical to the in-app completion contract.
      if (todo.recurrence === 'daily' && todo.recurrence_id) {
        spawnedCopy = await spawnNextRecurringTodoWithinTransaction(
          transactionDb,
          todo,
          processedAt,
          enqueue,
        );
      } else {
        // Durable dispatch handoff: persist the source event in this same
        // transaction ONLY when at least one active rule matches (RA-HAB-03),
        // preserving the notification marker's stable linkedEventId so a crash
        // after this boundary is recoverable by the startup event-ledger sweep.
        const persistedEventId = await persistLinkedActionEventIfRuleMatchesInTransaction(
          transactionDb,
          {
            eventId: claim.linkedEventId,
            occurredAt: processedAt,
            feature: 'todos',
            entityType: 'todo',
            entityId: input.todoId,
            triggerType: 'todo.completed',
            label: todo.title,
            sourceDateKey: toDateKey(now),
            sourceRecordId: input.todoId,
            payload: {
              source: 'todo-reminder',
              actionKey: input.actionKey,
            },
          },
        );
        shouldDispatchLinkedActions = Boolean(persistedEventId);
      }
      await setNotificationActionLinkedRequiredInTransaction(
        transactionDb,
        input.actionKey,
        shouldDispatchLinkedActions,
      );
      return { changed: mutationApplied, value: undefined };
    },
  });

  const status: NotificationTodoCompletionResult['status'] = claim.claimed
    ? mutationApplied
      ? 'applied'
      : 'noop'
    : 'duplicate';

  if (mutationApplied) await cancelTodoReminderSafely(input.todoId);
  if (spawnedCopy) await syncReminderSafely(spawnedCopy);

  if (!shouldDispatchLinkedActions || !todoTitle || !claim.linkedEventId) {
    return {
      status,
      linkedActions: EMPTY_LINKED_ACTIONS_RESULT,
    };
  }

  try {
    const processResult = await linkedActionsEngine.processSourceAction({
      eventId: claim.linkedEventId,
      occurredAt: processedAt,
      feature: 'todos',
      entityType: 'todo',
      entityId: input.todoId,
      triggerType: 'todo.completed',
      label: todoTitle,
      sourceDateKey: toDateKey(now),
      sourceRecordId: input.todoId,
      origin: {
        originKind: 'user',
        originRuleId: null,
        originEventId: null,
      },
      payload: {
        source: 'todo-reminder',
        actionKey: input.actionKey,
      },
    });

    return {
      status,
      linkedActions: {
        matchedRuleCount: processResult.matchedRuleCount,
        notices: processResult.notices,
      },
    };
  } catch (error) {
    console.error(
      '[todos] post-commit linked actions failed after completeTodoFromNotification',
      error,
    );
    return {
      status,
      linkedActions: EMPTY_LINKED_ACTIONS_RESULT,
      linkedActionsError: 'Task saved, but linked actions could not run.',
    };
  }
}
