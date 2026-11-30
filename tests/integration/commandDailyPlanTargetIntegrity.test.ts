import { describe, expect, it } from 'vitest';
import { freshDatabase, type TestDatabase } from './helpers/db';
import type { DraftAddTodoToDailyPlan } from '@/features/command/types';

/**
 * `add_todo_to_daily_plan` must not report success for a write it did not make.
 *
 * The command keeps the reviewed Todo id (`resolvedEntityId`) and writes it
 * with `setDailyPlanTopTodos`, whose data layer prunes ids that are no longer
 * live (`filterExistingTodoIdsInTx`). Deleting the Todo between review and
 * confirm — the ordinary "that was the wrong one / I already did it and cleared
 * it" case, or simply another surface deleting it first — therefore produced a
 * SUCCESS card ("Todo added to the daily plan.") while the committed plan
 * contained no such Todo, and it created an empty plan row for the date as a
 * side effect. The user is told a write happened that did not, and a phantom
 * plan row lands in the backup.
 */

function planDraft(dateKey: string): DraftAddTodoToDailyPlan {
  return {
    kind: 'add_todo_to_daily_plan',
    rawText: 'add Buy groceries to my plan today',
    parserKind: 'model_proxy',
    parserVersion: 'edge-test',
    confidence: 0.9,
    status: 'ready',
    warnings: [],
    missingFields: [],
    fields: { todoTitle: 'Buy groceries', dateKey },
  };
}

async function close(db: TestDatabase): Promise<void> {
  await db.closeAsync();
}

describe('add_todo_to_daily_plan target integrity', () => {
  it('refuses a target deleted after review instead of claiming an empty plan write', async () => {
    const db = await freshDatabase();
    try {
      const review = await import('@/features/command/command.review');
      const executor = await import('@/features/command/command.executor');
      const todos = await import('@/features/todos/todos.data');
      const dailyPlan = await import('@/features/daily-plan/dailyPlan.data');
      const time = await import('@/lib/time');

      const today = time.toDateKey();
      const todoId = await todos.addTodo({ title: 'Buy groceries' });

      const prepared = await review.prepareCommandReview(planDraft(today), { now: new Date() });
      expect(prepared.status).toBe('ready');
      expect(prepared.resolvedEntityId).toBe(todoId);
      expect(prepared.preview.rows).toContainEqual({ label: 'Todo', value: 'Buy groceries' });
      expect(prepared.preview.rows).toContainEqual({ label: 'Plan date', value: today });

      // Between review and confirm the Todo is deleted (here by the user, in
      // production by any surface that owns the same row).
      await todos.removeTodo(todoId);

      const result = await executor.executeDraftAction(prepared.draft, {
        executionToken: prepared.executionToken,
        resolvedEntityId: prepared.resolvedEntityId,
      });

      // A vanished target is a visible validation error, never a success.
      expect(result).toMatchObject({ outcome: 'validation_error' });
      if (result.outcome !== 'success') {
        expect(result.message).toContain('no longer available');
      }

      // And the refused command leaves no plan row behind.
      expect(await dailyPlan.getDailyPlan(today)).toBeNull();
      const planCount = await db.getFirstAsync<{ count: number }>(
        'SELECT COUNT(*) AS count FROM daily_plans',
      );
      expect(planCount).toEqual({ count: 0 });
    } finally {
      await close(db);
    }
  });

  it('still adds a live Todo and reports the id it actually wrote', async () => {
    const db = await freshDatabase();
    try {
      const review = await import('@/features/command/command.review');
      const executor = await import('@/features/command/command.executor');
      const todos = await import('@/features/todos/todos.data');
      const dailyPlan = await import('@/features/daily-plan/dailyPlan.data');
      const time = await import('@/lib/time');

      const today = time.toDateKey();
      const todoId = await todos.addTodo({ title: 'Buy groceries' });
      const prepared = await review.prepareCommandReview(planDraft(today), { now: new Date() });
      expect(prepared.status).toBe('ready');

      const result = await executor.executeDraftAction(prepared.draft, {
        executionToken: prepared.executionToken,
        resolvedEntityId: prepared.resolvedEntityId,
      });
      expect(result).toMatchObject({
        outcome: 'success',
        kind: 'add_todo_to_daily_plan',
        entityId: todoId,
      });

      const plan = await dailyPlan.getDailyPlan(today);
      expect(dailyPlan.parseTopTodoIds(plan?.top_todo_ids)).toEqual([todoId]);
    } finally {
      await close(db);
    }
  });
});
