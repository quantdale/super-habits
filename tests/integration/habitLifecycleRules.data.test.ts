import { afterEach, describe, expect, it, vi } from 'vitest';
import { addLocalDays, toDateKey } from '@/lib/time';
import { freshDatabase, type TestDatabase } from './helpers/db';

/**
 * Habit lifecycle and linked-rule persistence against real SQLite. Archive and
 * unarchive were previously exercised only through mocked DBs, and the habit
 * linked-action rule save/list path had no real-SQL proof.
 */
describe('habit lifecycle and linked rules (real SQLite)', () => {
  let db: TestDatabase;

  afterEach(async () => {
    vi.useRealTimers();
    await db?.closeAsync();
  });

  it('archives and restores a habit through exclusive lifecycle states', async () => {
    db = await freshDatabase();
    const habits = await import('@/features/habits/habits.data');

    const habitId = await habits.addHabit('Read 20 pages', 1);

    expect(await habits.archiveHabit(habitId)).toBe(true);
    let habit = (await habits.listHabits()).find((row) => row.id === habitId);
    expect(habit?.status).toBe('archived');

    expect(await habits.unarchiveHabit(habitId)).toBe(true);
    habit = (await habits.listHabits()).find((row) => row.id === habitId);
    expect(habit?.status).toBe('active');

    // The status column is the lifecycle truth, and restoring must not
    // destroy the persisted scheduling rule.
    expect(habit?.rule_history).toContain('"target_per_day":1');
    const intents = await db.getAllAsync<{ operation: string }>(
      `SELECT operation FROM sync_outbox WHERE entity = 'habits' AND id = ?`,
      [habitId],
    );
    expect(intents.map((row) => row.operation)).toEqual(['update']);

    // Unarchiving an already-active habit is a no-op.
    expect(await habits.unarchiveHabit(habitId)).toBe(false);
  });

  it('reopens the habit on the day it is resumed', async () => {
    db = await freshDatabase();
    const habits = await import('@/features/habits/habits.data');
    const todayKey = toDateKey();

    // Use a counted habit (target=2) so a second check-in on todayKey after
    // resuming tests reopen-day writability without hitting RA-HAB-01's binary cap.
    const habitId = await habits.addHabit('Read 20 pages', 2);

    // Pausing only to change your mind must not cost the rest of the day.
    expect(await habits.pauseHabit(habitId, todayKey)).toBe(true);
    expect(await habits.resumeHabit(habitId, todayKey)).toBe(true);
    await expect(habits.incrementHabit(habitId, todayKey)).resolves.toMatchObject({ count: 1 });

    // A pause that spans a day still masks the paused day but not the resume day.
    const yesterdayKey = addLocalDays(todayKey, -1);
    expect(await habits.pauseHabit(habitId, yesterdayKey)).toBe(true);
    expect(await habits.resumeHabit(habitId, todayKey)).toBe(true);
    await expect(habits.incrementHabit(habitId, todayKey)).resolves.toMatchObject({ count: 2 });
    await expect(habits.incrementHabit(habitId, yesterdayKey)).resolves.toMatchObject({
      count: 0,
    });
  });

  it('reopens today when a paused habit is archived and restored on the same day', async () => {
    db = await freshDatabase();
    const habits = await import('@/features/habits/habits.data');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 7, 1, 12));
    // Use a counted habit (target=2) so a second check-in on todayKey after
    // resuming tests reopen-day writability without hitting RA-HAB-01's binary cap.
    const habitId = await habits.addHabit('Read 20 pages', 2);
    expect(await habits.pauseHabit(habitId)).toBe(true);

    vi.setSystemTime(new Date(2026, 7, 3, 12));
    expect(await habits.archiveHabit(habitId)).toBe(true);
    expect(await habits.unarchiveHabit(habitId)).toBe(true);

    expect(await habits.listHabits()).toMatchObject([{ id: habitId, status: 'active' }]);
    await expect(habits.incrementHabit(habitId)).resolves.toMatchObject({ count: 1 });
    await expect(habits.incrementHabit(habitId, '2026-08-02')).resolves.toMatchObject({ count: 0 });
    expect(await habits.getCompletionHistory(habitId)).toMatchObject([
      { date_key: '2026-08-03', count: 1 },
    ]);
  });

  it('saves, lists, and clears habit linked-action rules durably', async () => {
    db = await freshDatabase();
    const habits = await import('@/features/habits/habits.data');
    const todos = await import('@/features/todos/todos.data');

    const habitId = await habits.addHabit('Meditate', 1);
    const todoId = await todos.addTodo({ title: 'Log the session' });

    expect(await habits.listHabitLinkedActionRules(habitId)).toEqual([]);

    await habits.saveHabitLinkedActionRules(habitId, [
      {
        triggerType: 'habit.completed_for_day',
        target: {
          feature: 'todos',
          entityType: 'todo',
          entityId: todoId,
          effect: { kind: 'binary', type: 'todo.complete' },
        },
      },
    ]);

    const rules = await habits.listHabitLinkedActionRules(habitId);
    expect(rules).toHaveLength(1);
    expect(rules[0]?.isUnsupported).toBe(false);
    expect(rules[0]?.source).toMatchObject({
      feature: 'habits',
      entityType: 'habit',
      entityId: habitId,
      triggerType: 'habit.completed_for_day',
    });
    expect(rules[0]?.target).toMatchObject({
      feature: 'todos',
      entityType: 'todo',
      entityId: todoId,
    });

    const savedRuleId = rules[0]?.id;
    await habits.saveHabitLinkedActionRules(habitId, []);
    expect(await habits.listHabitLinkedActionRules(habitId)).toEqual([]);
    const deleted = await db.getFirstAsync<{ deleted_at: string | null }>(
      `SELECT deleted_at FROM linked_action_rules WHERE id = ?`,
      [savedRuleId],
    );
    expect(deleted?.deleted_at).not.toBeNull();
  });
});
