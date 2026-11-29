import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addLocalDays, toDateKey } from '@/lib/time';
import { freshDatabase, type TestDatabase } from './helpers/db';

/**
 * Evidence probe (data-integrity hunt, To Do): lead 5 — "editing a recurring
 * series vs one instance leaks into the wrong instances".
 *
 * The editor offers two explicit scopes ("This task" / "This & future tasks"),
 * and the data layer implements them with two different writers:
 * `updateTodo` (instance) versus `updateRecurringSeriesTemplate` (series, which
 * also rewrites the canonical `todo_recurrence_series` template).
 *
 * Pinned here, against real SQLite: an INSTANCE edit touches exactly one row;
 * a SERIES edit touches the template plus every LIVE instance and never
 * rewrites completed history; and the scope a user picks on a pending occurrence
 * cannot leak into a copy that is already complete.
 */
describe('recurring series vs instance edit scope', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    vi.setSystemTime(new Date(2026, 10, 15, 10));
    db = await freshDatabase();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    await db.closeAsync();
  });

  async function seed() {
    const todos = await import('@/features/todos/todos.data');
    const id = await todos.addTodo({
      title: 'Series task',
      notes: 'Series notes',
      priority: 'normal',
      recurrence: 'daily',
    });
    const recurrenceId = (await db.getFirstAsync<{ recurrence_id: string }>(
      'SELECT recurrence_id FROM todos WHERE id = ?',
      [id],
    ))!.recurrence_id;
    return { todos, id, recurrenceId };
  }

  async function snapshot() {
    return db.getAllAsync<{
      id: string;
      title: string;
      notes: string | null;
      priority: string;
      completed: 0 | 1;
      due_date: string | null;
      deleted_at: string | null;
      recurrence_touched: number;
    }>(
      `SELECT id, title, notes, priority, completed, due_date, deleted_at, recurrence_touched
       FROM todos ORDER BY due_date ASC, id ASC`,
    );
  }

  it('an instance edit changes exactly one row and leaves the series template alone', async () => {
    const { todos, id, recurrenceId } = await seed();
    await todos.completeTodo(id);
    const spawnedId = (await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM todos WHERE recurrence_id = ? AND completed = 0 AND deleted_at IS NULL',
      [recurrenceId],
    ))!.id;

    const before = await snapshot();
    await todos.updateTodo(spawnedId, { title: 'Just tomorrow', notes: 'Only this copy' });

    const after = await snapshot();
    expect(after).toHaveLength(before.length);
    expect(after.filter((row) => row.title === 'Just tomorrow')).toEqual([
      expect.objectContaining({ id: spawnedId, notes: 'Only this copy' }),
    ]);
    expect(after.filter((row) => row.id !== spawnedId).map((row) => row.title)).toEqual([
      'Series task',
    ]);
    // The canonical template still describes the series, not the override.
    expect(
      await db.getFirstAsync<{ title: string; notes: string | null }>(
        'SELECT title, notes FROM todo_recurrence_series WHERE id = ?',
        [recurrenceId],
      ),
    ).toEqual({ title: 'Series task', notes: 'Series notes' });
  });

  it('a series edit rewrites live copies and history, but never completed rows', async () => {
    const { todos, id, recurrenceId } = await seed();
    await todos.completeTodo(id);
    const completedBefore = (await snapshot()).find((row) => row.id === id)!;
    const spawnedId = (await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM todos WHERE recurrence_id = ? AND completed = 0 AND deleted_at IS NULL',
      [recurrenceId],
    ))!.id;

    await todos.updateRecurringSeriesTemplate(recurrenceId, {
      title: 'Renamed series',
      notes: 'New series notes',
      priority: 'urgent',
    });

    expect(
      await db.getFirstAsync(
        'SELECT title, notes, priority FROM todo_recurrence_series WHERE id = ?',
        [recurrenceId],
      ),
    ).toEqual({ title: 'Renamed series', notes: 'New series notes', priority: 'urgent' });

    const after = await snapshot();
    // Completed history is byte-identical (no rewrite, no timestamp churn).
    expect(after.find((row) => row.id === id)).toEqual(completedBefore);
    // The single live copy carries the new template.
    expect(after.find((row) => row.id === spawnedId)).toMatchObject({
      title: 'Renamed series',
      notes: 'New series notes',
      priority: 'urgent',
    });

    // A later completion of that live copy uses the SERIES template for the
    // next spawn — not the override that completed row once carried.
    await todos.completeTodo(spawnedId);
    vi.setSystemTime(new Date(2026, 10, 16, 10));
    const next = await db.getAllAsync<{ title: string; due_date: string | null }>(
      `SELECT title, due_date FROM todos
       WHERE recurrence_id = ? AND completed = 0 AND deleted_at IS NULL`,
      [recurrenceId],
    );
    expect(next).toEqual([{ title: 'Renamed series', due_date: addLocalDays(toDateKey(), 1) }]);
    // Exactly three rows exist: two completed history rows and one pending copy.
    expect(
      await db.getFirstAsync<{ n: number }>(
        'SELECT COUNT(*) AS n FROM todos WHERE recurrence_id = ? AND deleted_at IS NULL',
        [recurrenceId],
      ),
    ).toEqual({ n: 3 });
  });

  it('a series edit started from a completed history row cannot resurrect a stopped series', async () => {
    const { todos, id, recurrenceId } = await seed();
    await todos.completeTodo(id);
    await todos.stopRecurringSeries(recurrenceId);

    // Editing the template after the stop must be a no-op: the series entity is
    // a tombstone and the completed row keeps its text.
    const before = await snapshot();
    await todos.updateRecurringSeriesTemplate(recurrenceId, { title: 'Too late' });
    expect(await snapshot()).toEqual(before);
    expect(
      await db.getFirstAsync('SELECT title, deleted_at FROM todo_recurrence_series WHERE id = ?', [
        recurrenceId,
      ]),
    ).toMatchObject({ title: 'Series task' });
    expect(await db.getAllAsync('SELECT id FROM todos WHERE recurrence = ?', ['daily'])).toEqual(
      [],
    );
  });
});
