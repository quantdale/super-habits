import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { freshDatabase, type TestDatabase } from './helpers/db';

/**
 * Evidence probe (data-integrity hunt, To Do): lead 4 — "reorder/sort after
 * edits loses or duplicates items".
 *
 * Manual order is persisted as absolute `sort_order` 1..N by `updateTodoOrder`
 * (one transaction, one durable intent per changed row), and `listTodos`
 * renders `completed ASC, sort_order ASC, created_at DESC`. Any edit path that
 * forgets to keep those values distinct turns the pending list order
 * non-deterministic, and any path that re-creates a row on edit would duplicate
 * it. This probe drives create → reorder → edit → complete → add → delete →
 * reorder-again through the shipped data layer and asserts:
 *
 *   - the live row set is never duplicated or lost,
 *   - pending ordering is a strict total order (no `sort_order` ties),
 *   - a reorder is idempotent (retrying the same list persists the same values),
 *   - reorder after an edit/complete/add still yields distinct 1..N values.
 */
describe('manual order survives edits, completion and insertion', () => {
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

  async function live() {
    const todos = await import('@/features/todos/todos.data');
    return todos.listTodos();
  }

  function assertNoDuplicates(rows: { id: string }[]) {
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
  }

  it('keeps a strict total order through reorder/edit/complete/add/delete cycles', async () => {
    const todos = await import('@/features/todos/todos.data');
    const a = await todos.addTodo({ title: 'A' });
    const b = await todos.addTodo({ title: 'B' });
    const c = await todos.addTodo({ title: 'C' });

    await todos.updateTodoOrder([c, a, b]);
    let rows = await live();
    assertNoDuplicates(rows);
    expect(rows.map((row) => [row.title, row.sort_order])).toEqual([
      ['C', 1],
      ['A', 2],
      ['B', 3],
    ]);

    // Edit a row: it must keep its identity and slot.
    await todos.updateTodo(a, { title: 'A (edited)' });
    rows = await live();
    expect(rows.map((row) => [row.title, row.sort_order])).toEqual([
      ['C', 1],
      ['A (edited)', 2],
      ['B', 3],
    ]);

    // Complete the first row, then add a new task: the new row must not tie.
    await todos.completeTodo(c);
    const d = await todos.addTodo({ title: 'D' });
    rows = await live();
    assertNoDuplicates(rows);
    const pending = rows.filter((row) => row.completed === 0);
    expect(rows).toHaveLength(4);
    expect(new Set(pending.map((row) => row.sort_order)).size).toBe(pending.length);

    // Delete a pending row: survivors keep identity, no row is lost or cloned.
    await todos.removeTodo(b);
    rows = await live();
    assertNoDuplicates(rows);
    expect(rows.map((row) => row.title).sort()).toEqual(['A (edited)', 'C', 'D']);

    // Reordering the remaining pending set is idempotent and stays distinct.
    const pendingIds = rows.filter((row) => row.completed === 0).map((row) => row.id);
    await todos.updateTodoOrder([d, ...pendingIds.filter((id) => id !== d)]);
    const firstPass = (await live()).filter((row) => row.completed === 0);
    await todos.updateTodoOrder(firstPass.map((row) => row.id));
    const secondPass = (await live()).filter((row) => row.completed === 0);
    expect(secondPass.map((row) => [row.id, row.sort_order])).toEqual(
      firstPass.map((row) => [row.id, row.sort_order]),
    );
    expect(secondPass.map((row) => row.sort_order)).toEqual(
      Array.from({ length: secondPass.length }, (_, index) => index + 1),
    );
  });

  it('sorted views never duplicate or drop a row', async () => {
    const todos = await import('@/features/todos/todos.data');
    const domain = await import('@/features/todos/todos.domain');
    const ids = await Promise.all(
      ['Zebra', 'Apple', 'Mango', 'Kiwi'].map((title, index) =>
        todos.addTodo({
          title,
          dueDate: index === 0 ? null : `2026-11-${String(15 + index).padStart(2, '0')}`,
          priority: index === 1 ? 'urgent' : 'normal',
        }),
      ),
    );
    await todos.updateTodoOrder(ids);

    const rows = await live();
    for (const sort of ['manual', 'due_date', 'priority', 'created'] as const) {
      const sorted = domain.applyTodoListQuery(rows, { sort });
      expect(sorted).toHaveLength(rows.length);
      expect(new Set(sorted.map((row) => row.id)).size).toBe(rows.length);
    }
    const grouped = domain.groupTodosByDueWindow(rows, '2026-11-15');
    expect(
      grouped.overdue.length +
        grouped.today.length +
        grouped.upcoming.length +
        grouped.noDue.length,
    ).toBe(rows.length);
  });
});
