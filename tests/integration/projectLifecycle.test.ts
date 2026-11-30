import { describe, expect, it } from 'vitest';
import { freshDatabase } from './helpers/db';

describe('project lifecycle and linked work', () => {
  it('preserves children on completion and archive, then unlinks only its own children on delete', async () => {
    const db = await freshDatabase();
    try {
      const projects = await import('@/features/projects/projects.data');
      const goals = await import('@/features/goals/goals.data');
      const todos = await import('@/features/todos/todos.data');
      const habits = await import('@/features/habits/habits.data');

      async function createProjectWithChildren(name: string) {
        const projectId = await projects.addProject({ name });
        const goalId = await goals.addGoal({ title: `${name} goal`, projectId });
        const todoId = await todos.addTodo({ title: `${name} task`, goalId });
        const habitId = await habits.addHabit(`${name} habit`, 1);
        await habits.setHabitProjectGoal(habitId, { goalId });
        return { projectId, goalId, todoId, habitId };
      }

      const subject = await createProjectWithChildren('Subject');
      const other = await createProjectWithChildren('Other');
      type Child = { id: string; project_id: string | null; deleted_at: string | null };
      type TaskOrHabit = Child & { goal_id: string | null };
      async function readChildren(ids: typeof subject) {
        return {
          goal: await db.getFirstAsync<Child>(
            'SELECT id, project_id, deleted_at FROM goals WHERE id = ?',
            [ids.goalId],
          ),
          todo: await db.getFirstAsync<TaskOrHabit>(
            'SELECT id, project_id, goal_id, deleted_at FROM todos WHERE id = ?',
            [ids.todoId],
          ),
          habit: await db.getFirstAsync<TaskOrHabit>(
            'SELECT id, project_id, goal_id, deleted_at FROM habits WHERE id = ?',
            [ids.habitId],
          ),
        };
      }

      const before = await readChildren(subject);
      const otherBefore = await readChildren(other);
      expect(Object.values(before).map((child) => child?.project_id)).toEqual(
        Array(3).fill(subject.projectId),
      );
      await projects.setProjectStatus(subject.projectId, 'completed');
      expect(await readChildren(subject)).toEqual(before);
      await projects.setProjectStatus(subject.projectId, 'archived');
      expect(await readChildren(subject)).toEqual(before);

      await projects.softDeleteProject(subject.projectId);

      expect((await projects.getProject(subject.projectId))?.deleted_at).toBeTruthy();
      expect(await readChildren(subject)).toEqual({
        goal: { id: subject.goalId, project_id: null, deleted_at: null },
        todo: { id: subject.todoId, project_id: null, goal_id: subject.goalId, deleted_at: null },
        habit: { id: subject.habitId, project_id: null, goal_id: subject.goalId, deleted_at: null },
      });
      expect(await readChildren(other)).toEqual(otherBefore);
      expect(
        await db.getAllAsync(
          `SELECT entity, operation FROM sync_outbox WHERE id IN (?, ?, ?, ?) ORDER BY entity`,
          [subject.projectId, subject.goalId, subject.todoId, subject.habitId],
        ),
      ).toEqual([
        { entity: 'goals', operation: 'update' },
        { entity: 'habits', operation: 'update' },
        { entity: 'projects', operation: 'delete' },
        { entity: 'todos', operation: 'update' },
      ]);
    } finally {
      await db.closeAsync();
    }
  });
});
