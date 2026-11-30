import { afterEach, describe, expect, it, vi } from 'vitest';
import { freshDatabase } from './helpers/db';

describe('project habit check-in window', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('excludes check-ins ahead of the local date from both project rollups', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 2, 8, 23, 55));
    const db = await freshDatabase();
    try {
      const projects = await import('@/features/projects/projects.data');
      const habits = await import('@/features/habits/habits.data');
      const projectId = await projects.addProject({ name: 'Window project' });
      const habitId = await habits.addHabit('Check in', 1);
      await habits.setHabitProjectGoal(habitId, { projectId });

      // A check-in can have a later date key after travel to an earlier time zone.
      for (const dateKey of ['2026-02-06', '2026-03-08', '2026-03-09']) {
        await db.runAsync(
          `INSERT INTO habit_completions (id, habit_id, date_key, count, created_at, updated_at)
           VALUES (?, ?, ?, 1, ?, ?)`,
          [`hcmp_${dateKey}`, habitId, dateKey, new Date().toISOString(), new Date().toISOString()],
        );
      }

      const single = await projects.getProjectRollup(projectId);
      const all = await projects.listProjectRollups();
      expect(single.habits.completedOccurrences).toBe(1);
      expect([single.habits.recentCompletions, all[projectId].habits.recentCompletions]).toEqual([
        1, 1,
      ]);

      vi.setSystemTime(new Date(2026, 2, 9, 0, 5));
      expect((await projects.getProjectRollup(projectId)).habits.recentCompletions).toBe(2);
      expect((await projects.listProjectRollups())[projectId].habits.recentCompletions).toBe(2);
    } finally {
      await db.closeAsync();
    }
  });

  it('excludes deleted work from both project rollups and the detail lists', async () => {
    const db = await freshDatabase();
    try {
      const projects = await import('@/features/projects/projects.data');
      const todos = await import('@/features/todos/todos.data');
      const goals = await import('@/features/goals/goals.data');
      const habits = await import('@/features/habits/habits.data');
      const { toDateKey } = await import('@/lib/time');
      const projectId = await projects.addProject({ name: 'Retained work' });

      const liveTodo = await todos.addTodo({ title: 'Keep task', projectId });
      const deletedTodo = await todos.addTodo({ title: 'Remove task', projectId });
      await todos.completeTodo(deletedTodo);
      await todos.removeTodo(deletedTodo);
      const liveGoal = await goals.addGoal({ title: 'Keep goal', projectId, progressPercent: 25 });
      const deletedGoal = await goals.addGoal({
        title: 'Remove goal',
        projectId,
        progressPercent: 99,
      });
      await goals.softDeleteGoal(deletedGoal);
      const deletedHabit = await habits.addHabit('Remove habit', 1);
      await habits.setHabitProjectGoal(deletedHabit, { projectId });
      await habits.incrementHabit(deletedHabit, toDateKey());
      await habits.deleteHabit(deletedHabit);

      const rollup = await projects.getProjectRollup(projectId);
      expect(rollup.todos).toEqual({ total: 1, done: 0 });
      expect(rollup.goals).toMatchObject({ count: 1, averageProgressPercent: 25 });
      expect(rollup.habits).toMatchObject({ habitCount: 0, recentCompletions: 0 });
      expect((await projects.listProjectRollups())[projectId]).toEqual(rollup);
      expect((await projects.listTodosForProject(projectId)).map(({ id }) => id)).toEqual([
        liveTodo,
      ]);
      expect((await projects.listGoalsForProject(projectId)).map(({ id }) => id)).toEqual([
        liveGoal,
      ]);
      expect(await projects.listHabitsForProject(projectId)).toEqual([]);
    } finally {
      await db.closeAsync();
    }
  });
});
