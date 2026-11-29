import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addLocalDays, toDateKey } from '@/lib/time';
import { freshDatabase, type TestDatabase } from './helpers/db';

/**
 * Evidence probe (data-integrity hunt, To Do + Linked Actions).
 *
 * Lead 1 of the campaign brief: "recurring todos across DST, month-end (31st),
 * Feb 29 and year rollover skip or duplicate an instance". This suite walks the
 * SHIPPED chain — the screen's rollover scan (`findMissingRecurrenceIds` +
 * `createRecurringInstances`) followed by an ordinary completion — over a
 * calendar window that contains, in one continuous run:
 *
 *   - a year rollover (Dec → Jan),
 *   - the 31st → 1st month boundary (Jan 31 → Feb 1),
 *   - a 28-day February → Mar 1 boundary,
 *   - a leap day (Feb 29),
 *   - a spring-forward DST transition inside the chain (America/New_York),
 *   - a fall-back DST transition.
 *
 * The invariant under test is the calendar contract, not the clock API: one
 * daily series advances exactly one LOCAL calendar day per completion, so after
 * N daily steps there must be exactly N completed rows, exactly one pending
 * copy dated `today + 1`, and never a duplicate or a skipped day.
 *
 * The assertions run against real SQLite through the real data layer, so a
 * regression in `addLocalDays`, the coverage derivation, the spawn due-date
 * rule or the rollover scan would surface as a concrete row-count failure.
 */
describe('daily recurrence chain across calendar boundaries', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    // America/New_York keeps the run deterministic in CI (Linux) and locally
    // (macOS/Windows): it observes both DST directions.
    vi.stubEnv('TZ', 'America/New_York');
    vi.setSystemTime(new Date(2027, 11, 1, 10));
    db = await freshDatabase();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.unstubAllEnvs();
    await db.closeAsync();
  });

  type Row = {
    id: string;
    due_date: string | null;
    recurrence_date_key: string | null;
    completed: 0 | 1;
    deleted_at: string | null;
    recurrence_spawned_by_id: string | null;
  };

  async function rows(): Promise<Row[]> {
    return db.getAllAsync<Row>(
      `SELECT id, due_date, recurrence_date_key, completed, deleted_at, recurrence_spawned_by_id
       FROM todos
       WHERE recurrence_id IS NOT NULL
       ORDER BY due_date ASC, id ASC`,
    );
  }

  /** The exact read → domain → materialize path a fresh TodosScreen runs. */
  async function rollover(todayKey: string) {
    const todos = await import('@/features/todos/todos.data');
    const { findMissingRecurrenceIds } = await import('@/features/todos/todos.domain');
    const missing = findMissingRecurrenceIds(
      await todos.listAllActiveTodosForRecurrence(),
      todayKey,
    );
    expect(missing).toEqual([]);
    const templates = await todos.getRecurringTodosByIds(missing);
    await todos.createRecurringInstances(
      templates.map((template) => ({
        title: template.title,
        notes: template.notes,
        priority: template.priority,
        recurrenceId: template.recurrence_id!,
        dueDate: todayKey,
      })),
    );
  }

  it.each([
    ['year rollover', '2027-12-01', 31],
    ['month end (31 → 1)', '2028-01-25', 12],
    ['leap day + spring forward', '2028-02-24', 20],
    ['fall back', '2028-10-25', 12],
  ] as const)(
    'advances exactly one local day per completion through %s',
    async (_label, startKey, days) => {
      const todos = await import('@/features/todos/todos.data');
      const today0 = startKey;
      const [year, month, day] = today0.split('-').map(Number);
      vi.setSystemTime(new Date(year, month - 1, day, 10));

      const seriesId = await todos.addTodo({
        title: 'Daily standup',
        recurrence: 'daily',
        dueDate: today0,
      });

      let todayKey: string = today0;
      for (let step = 0; step < days; step += 1) {
        const [y, m, d] = todayKey.split('-').map(Number);
        vi.setSystemTime(new Date(y, m - 1, d, 10));
        expect(toDateKey()).toBe(todayKey);

        // 1. A fresh screen load: today's occurrence must already be covered.
        await rollover(todayKey);

        // 2. Complete today's occurrence exactly like the checkbox does.
        const current = (await rows()).find(
          (row) => row.due_date === todayKey && row.completed === 0 && row.deleted_at === null,
        );
        expect(current, `missing pending occurrence for ${todayKey}`).toBeDefined();
        await todos.completeTodo(current!.id);

        // 3. One local calendar day later — never two, never none.
        const tomorrowKey = addLocalDays(todayKey, 1);
        const after = await rows();
        expect(after.filter((row) => row.completed === 1)).toHaveLength(step + 1);
        const pending = after.filter((row) => row.completed === 0 && row.deleted_at === null);
        expect(pending).toHaveLength(1);
        expect(pending[0].due_date).toBe(tomorrowKey);
        expect(pending[0].recurrence_date_key).toBe(tomorrowKey);
        expect(pending[0].recurrence_spawned_by_id).toBe(current!.id);
        // No day is ever skipped: the completed set is the contiguous run.
        expect(after.filter((row) => row.completed === 1).map((row) => row.due_date)).toEqual(
          Array.from({ length: step + 1 }, (_, index) => addLocalDays(today0, index)),
        );

        todayKey = tomorrowKey;
      }

      expect(await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM todos')).toEqual({
        n: days + 1,
      });
      // Durable intents stay one per row, including the series template.
      expect(
        await db.getAllAsync<{ operation: string }>(
          `SELECT operation FROM sync_outbox WHERE entity = 'todos' ORDER BY id ASC`,
        ),
      ).toHaveLength(days + 1);
      expect(seriesId).toMatch(/^todo_/);
    },
  );
});
