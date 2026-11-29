// NOTE ON TZ: this file exercises a local-calendar day boundary that does not
// exist as a midnight. Chile's America/Santiago zone skips 2026-09-06 00:00
// (clocks jump 23:59 -> 01:00), so that local day begins at 01:00 and the
// boundary between 09-06 and 09-07 is the ONE case where a naive
// "dateKey midnight + setDate(+1)" end bound overruns into the next day.
// Node re-reads `process.env.TZ` per Date operation (verified by
// `tests/integration/dateKeys.test.ts`), so `vi.stubEnv` works regardless of
// the CI job's TZ — and the first assertion below proves the skip really
// applied, so a Node change that caches TZ fails loud instead of passing
// vacuously in a zone without the skip.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { freshDatabase, type TestDatabase } from './helpers/db';

describe('progress windows across a skipped local midnight (America/Santiago)', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = await freshDatabase();
    vi.stubEnv('TZ', 'America/Santiago');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 8, 13, 12));
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    await db?.closeAsync();
  });

  it('really runs in the zone that skips 2026-09-06 midnight', () => {
    expect(new Date(2026, 8, 6).getHours()).toBe(1);
    expect(new Date(2026, 8, 7).getHours()).toBe(0);
  });

  it('keeps the current and prior windows adjacent at the skipped-midnight boundary', async () => {
    const { buildProgressDateRange } = await import('@/features/progress/progress.domain');
    const range = buildProgressDateRange(new Date(2026, 8, 13, 12), 7);

    // Current window: 09-07 .. 09-13; prior window: 08-31 .. 09-06.
    expect(range.currentStart).toBe('2026-09-07');
    expect(range.previousEnd).toBe('2026-09-06');

    // The prior window must end exactly where the current window starts. The
    // 09-06 local day is 23 hours long (01:00 -> 00:00), so its exclusive end
    // is the first instant of 09-07 (00:00 local), never 09-07 01:00.
    expect(range.previousEndUtcExclusiveIso).toBe(range.currentStartUtcIso);
  });

  it('counts one completed todo in exactly one comparison window', async () => {
    const todos = await import('@/features/todos/todos.data');
    const progress = await import('@/features/progress/progress.data');

    // 09-07 00:30 local: the first hour of the new local day, which the pre-fix
    // prior-window end bound (09-07 01:00) swallowed into the window before it.
    const completedAt = new Date(2026, 8, 7, 0, 30).toISOString();
    const done = await todos.addTodo({ title: 'Just after midnight' });
    await todos.completeTodo(done);
    await db.runAsync('UPDATE todos SET completed_at = ? WHERE id = ?', [completedAt, done]);

    const data = await progress.getProgressRawData(7);
    expect(data.todoCurrent).toBe(1);
    expect(data.todoPrevious).toBe(0);
  });
});
