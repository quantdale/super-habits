import { afterEach, describe, expect, it } from 'vitest';
import { freshDatabase, type TestDatabase } from './helpers/db';
import { saveTodoRules } from './helpers/linkedActionRules';

/**
 * Evidence probe (data-integrity hunt, To Do + Linked Actions).
 *
 * Leads 2 and 3 of the campaign brief, exercised through shipped write paths
 * against real SQLite:
 *
 *   (2) completing/un-completing a todo with a linked action twice (double
 *       tap, undo) must not create duplicate or orphan linked rows;
 *   (3) deleting a todo or its linked target must not leave a dangling link
 *       that crashes or silently re-creates on completion.
 */
describe('todo linked-action double-fire and dangling-target probes', () => {
  let db: TestDatabase;

  afterEach(async () => {
    await db?.closeAsync();
  });

  async function counts() {
    return {
      calories: (await db.getFirstAsync<{ n: number }>(
        'SELECT COUNT(*) AS n FROM calorie_entries WHERE deleted_at IS NULL',
      ))!.n,
      sessions: (await db.getFirstAsync<{ n: number }>(
        'SELECT COUNT(*) AS n FROM pomodoro_sessions',
      ))!.n,
      events: (await db.getFirstAsync<{ n: number }>(
        'SELECT COUNT(*) AS n FROM linked_action_events',
      ))!.n,
      executions: (await db.getFirstAsync<{ n: number }>(
        'SELECT COUNT(*) AS n FROM linked_action_executions',
      ))!.n,
    };
  }

  async function authorLogRules(todoId: string) {
    await saveTodoRules(todoId, [
      {
        triggerType: 'todo.completed',
        target: {
          feature: 'calories',
          entityType: 'calorie_log',
          entityId: null,
          effect: {
            kind: 'log',
            type: 'calorie.log',
            dateStrategy: 'today',
            templateSource: 'inline',
            savedMealId: null,
            foodName: 'Post-workout shake',
            calories: 300,
            protein: 0,
            carbs: 0,
            fats: 0,
            fiber: 0,
            mealType: 'snack',
          },
        },
      },
      {
        triggerType: 'todo.completed',
        target: {
          feature: 'pomodoro',
          entityType: 'pomodoro_session',
          entityId: null,
          effect: {
            kind: 'log',
            type: 'pomodoro.log',
            sessionType: 'focus',
            durationSeconds: 1500,
          },
        },
      },
    ]);
  }

  it('a same-tick double completion applies each linked effect exactly once', async () => {
    db = await freshDatabase();
    const todos = await import('@/features/todos/todos.data');
    const sourceId = await todos.addTodo({ title: 'Weather the double tap' });
    await authorLogRules(sourceId);

    const results = await Promise.all([todos.completeTodo(sourceId), todos.completeTodo(sourceId)]);
    // Both report the persisted state; the second is the documented idempotent
    // no-op (never a toggle back to pending) and writes no second source event.
    expect(results.map((result) => result.completed)).toEqual([1, 1]);

    expect(await counts()).toMatchObject({ calories: 1, sessions: 1 });
    expect(
      await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM linked_action_events'),
    ).toMatchObject({ n: 1 });
    expect(
      await db.getAllAsync<{ status: string }>(
        'SELECT status FROM linked_action_executions ORDER BY id',
      ),
    ).toEqual([{ status: 'applied' }, { status: 'applied' }]);
  });

  it('completing a source whose linked target was deleted skips instead of crashing', async () => {
    db = await freshDatabase();
    const todos = await import('@/features/todos/todos.data');
    const sourceId = await todos.addTodo({ title: 'Source with a dead target' });
    const targetId = await todos.addTodo({ title: 'Target to be deleted' });
    await saveTodoRules(sourceId, [
      {
        triggerType: 'todo.completed',
        target: {
          feature: 'todos',
          entityType: 'todo',
          entityId: targetId,
          effect: { kind: 'binary', type: 'todo.complete' },
        },
      },
    ]);

    // Deleting the TARGET soft-deletes the inbound rule (deleteLinkedActionRulesForTargetEntity).
    await todos.removeTodo(targetId);
    const liveRules = await db.getAllAsync<{ deleted_at: string | null }>(
      'SELECT deleted_at FROM linked_action_rules',
    );
    expect(liveRules.every((row) => row.deleted_at !== null)).toBe(true);

    const result = await todos.completeTodo(sourceId);
    expect(result.completed).toBe(1);
    // The rule was retired with its target, so nothing fires — and nothing
    // recreates the deleted target.
    expect(
      await db.getFirstAsync<{ completed: number; deleted_at: string | null }>(
        'SELECT completed, deleted_at FROM todos WHERE id = ?',
        [targetId],
      ),
    ).toMatchObject({ completed: 0 });
    expect(result.linkedActions.matchedRuleCount).toBe(0);
  });

  it('completing a source whose own row was deleted is a reported no-op (no orphan rows)', async () => {
    db = await freshDatabase();
    const todos = await import('@/features/todos/todos.data');
    const sourceId = await todos.addTodo({ title: 'Deleted source' });
    await authorLogRules(sourceId);
    const rulesBefore = await db.getAllAsync<{ deleted_at: string | null }>(
      'SELECT deleted_at FROM linked_action_rules',
    );
    expect(rulesBefore.every((row) => row.deleted_at === null)).toBe(true);

    await todos.removeTodo(sourceId);
    const afterDelete = await counts();
    expect(afterDelete).toMatchObject({ calories: 0, sessions: 0, executions: 0 });

    const result = await todos.completeTodo(sourceId);
    expect(result).toMatchObject({ completed: 0, noop: true });
    expect(await counts()).toMatchObject({ calories: 0, sessions: 0 });
    // The source's own rules were retired with it, so nothing can fire later.
    expect(
      await db.getAllAsync<{ deleted_at: string | null }>(
        'SELECT deleted_at FROM linked_action_rules',
      ),
    ).toEqual([{ deleted_at: expect.any(String) }, { deleted_at: expect.any(String) }]);
  });
});
