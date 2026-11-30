import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addLocalDays, toDateKey } from '@/lib/time';
import { freshDatabase, type TestDatabase } from './helpers/db';

/**
 * Evidence probe (data-integrity hunt, To Do): lead 1, the notification
 * completion path.
 *
 * "Mark done" from a delivered reminder completes a recurring occurrence
 * through `features/todos/todoNotificationActions.data.ts`, a separate writer
 * from the in-app checkbox. Both must obey the same calendar contract: the
 * spawned copy lands on the NEXT local day, and the notification's own claim
 * marker must not be able to re-fire the linked action.
 *
 * This pins the notification path across a DST transition day (the 23-hour
 * local day) using the real data layer plus real SQLite.
 */
describe('notification completion advances a daily series across DST', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    vi.stubEnv('TZ', 'America/New_York');
    db = await freshDatabase();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.unstubAllEnvs();
    await db.closeAsync();
  });

  it('spawns exactly one copy dated the next local day on the spring-forward day', async () => {
    // 2028-03-12 is the US spring-forward day: 23 local hours long.
    const now = new Date(2028, 2, 12, 9, 0, 0);
    expect(toDateKey(now)).toBe('2028-03-12');

    const todos = await import('@/features/todos/todos.data');
    const id = await todos.addTodo({
      title: 'Morning meds',
      recurrence: 'daily',
      dueDate: toDateKey(now),
    });
    const recurrenceId = (await db.getFirstAsync<{ recurrence_id: string }>(
      'SELECT recurrence_id FROM todos WHERE id=?',
      [id],
    ))!.recurrence_id;

    const { completeTodoFromNotification } =
      await import('@/features/todos/todoNotificationActions.data');
    const result = completeTodoFromNotification({
      todoId: id,
      actionKey: 'todo-reminder:daily:mark_done',
      occurrenceId: 'todo-reminder:daily:1',
      now,
    });
    expect((await result).status).toBe('applied');

    expect(await db.getFirstAsync('SELECT completed FROM todos WHERE id = ?', [id])).toEqual({
      completed: 1,
    });
    const pending = await db.getAllAsync<{ due_date: string; recurrence_date_key: string }>(
      'SELECT due_date, recurrence_date_key FROM todos WHERE recurrence_id = ? AND completed = 0',
      [recurrenceId],
    );
    expect(pending).toEqual([
      {
        due_date: addLocalDays('2028-03-12', 1),
        recurrence_date_key: addLocalDays('2028-03-12', 1),
      },
    ]);

    // The delivered notification is actionable exactly once: a second tap on
    // the same occurrence is a duplicate and mutates nothing.
    const replay = await completeTodoFromNotification({
      todoId: id,
      actionKey: 'todo-reminder:daily:mark_done',
      occurrenceId: 'todo-reminder:daily:1',
      now,
    });
    expect(replay.status).toBe('duplicate');
    expect(
      await db.getFirstAsync<{ n: number }>(
        'SELECT COUNT(*) AS n FROM todos WHERE recurrence_id = ? AND deleted_at IS NULL',
        [recurrenceId],
      ),
    ).toEqual({ n: 2 });
  });
});
