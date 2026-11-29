import { afterEach, describe, expect, it } from 'vitest';
import { freshDatabase, type TestDatabase } from './helpers/db';
import { saveTodoRules } from './helpers/linkedActionRules';

/**
 * Evidence probe (data-integrity hunt, To Do + Linked Actions): lead 3 —
 * "deleting a todo or its linked target leaves a dangling link that crashes or
 * silently re-creates on completion".
 *
 * `todo.complete` targets are ordinary todos, and a linked-action rule is stored
 * user configuration (a synced entity), so a target can disappear AFTER the
 * rule was authored: deleted on this device, deleted on another device and
 * pulled down, or never restored. The engine must treat that as a SKIPPED
 * execution — never a throw out of the completion path, never a re-created
 * target row, and never a retryable `failed` execution that would re-fire on
 * the next startup recovery sweep.
 */
describe('a linked target deleted outside the rule editor', () => {
  let db: TestDatabase;

  afterEach(async () => {
    await db?.closeAsync();
  });

  async function rowsFor(todoId: string) {
    return db.getFirstAsync<{ completed: 0 | 1; deleted_at: string | null }>(
      'SELECT completed, deleted_at FROM todos WHERE id = ?',
      [todoId],
    );
  }

  it('skips (never fails) when the target todo is tombstoned behind the rule', async () => {
    db = await freshDatabase();
    const todos = await import('@/features/todos/todos.data');
    const sourceId = await todos.addTodo({ title: 'Source task' });
    const targetId = await todos.addTodo({ title: 'Target task' });
    const [ruleId] = await saveTodoRules(sourceId, [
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

    // The target row disappears while the (still active) rule remains — the
    // cross-device / "target deleted before the rule was loaded" case.
    await db.runAsync('UPDATE todos SET deleted_at = ?, updated_at = ? WHERE id = ?', [
      '2026-11-29T12:00:00.000Z',
      '2026-11-29T12:00:00.000Z',
      targetId,
    ]);

    const result = await todos.completeTodo(sourceId);
    expect(result.completed).toBe(1);
    expect(result.linkedActions.matchedRuleCount).toBe(1);

    const execution = await db.getFirstAsync<{
      status: string;
      error_message: string | null;
      produced_entity_id: string | null;
    }>(
      `SELECT status, error_message, produced_entity_id
       FROM linked_action_executions WHERE rule_id = ?`,
      [ruleId],
    );
    expect(execution?.status).toBe('skipped');
    expect(execution?.produced_entity_id).toBeNull();

    // The tombstoned target stays tombstoned and uncompleted: a dangling link
    // must never resurrect or mutate the deleted row.
    expect(await rowsFor(targetId)).toEqual({
      completed: 0,
      deleted_at: '2026-11-29T12:00:00.000Z',
    });

    // A settled (skipped) execution means the startup recovery sweep has
    // nothing left to retry for this event.
    const pending = await import('@/core/linked-actions/linkedActions.data').then((module) =>
      module.listPendingRecoveryLinkedActionEvents(new Date(0).toISOString()),
    );
    expect(pending).toEqual([]);
  });

  it('leaves the skip durable across a re-completion of the source', async () => {
    db = await freshDatabase();
    const todos = await import('@/features/todos/todos.data');
    const sourceId = await todos.addTodo({ title: 'Retried source' });
    const targetId = await todos.addTodo({ title: 'Vanishing target' });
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
    await db.runAsync('DELETE FROM todos WHERE id = ?', [targetId]);

    await todos.completeTodo(sourceId);
    await todos.setTodoCompletionState(sourceId, 0);
    await todos.completeTodo(sourceId);

    // Each genuine 0→1 completion is its own source event (untick → retick is
    // not an undo of the first event), so each settles with its OWN terminal
    // receipt. What must never happen is a retryable `failed`/`running` row —
    // that is what the startup sweep would replay — or a re-created target.
    expect(
      await db.getAllAsync<{ status: string }>(
        'SELECT status FROM linked_action_executions ORDER BY created_at ASC, id ASC',
      ),
    ).toEqual([{ status: 'skipped' }, { status: 'skipped' }]);
    expect(await db.getFirstAsync('SELECT id FROM todos WHERE id = ?', [targetId])).toBeNull();
    expect(
      await db.getFirstAsync<{ n: number }>(
        "SELECT COUNT(*) AS n FROM linked_action_executions WHERE status IN ('failed', 'running', 'planned')",
      ),
    ).toEqual({ n: 0 });
  });
});
