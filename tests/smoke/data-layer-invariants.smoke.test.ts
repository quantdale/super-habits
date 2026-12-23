import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getDatabase, initializeDatabase } from '@/core/db/client';
import { addTodo, listTodos, removeTodo, updateTodo } from '@/features/todos/todos.data';
import {
  addHabit,
  decrementHabit,
  getHabitCountByDate,
  incrementHabit,
} from '@/features/habits/habits.data';
import {
  addCalorieEntry,
  deleteSavedMeal,
  listCalorieEntries,
  listRecentSavedMeals,
} from '@/features/calories/calories.data';
import { addLocalDays, toDateKey } from '@/lib/time';

describe('Tier 2 Smoke: Data-layer soft-delete, hard-delete exceptions, and durable outbox invariants', () => {
  it('persists todos with soft-delete tombstones and atomic sync_outbox intents', async () => {
    await initializeDatabase();
    const db = await getDatabase();
    const today = toDateKey();

    const todoId = await addTodo({ title: 'Verify outbox', dueDate: today, priority: 'urgent' });
    assert.match(todoId, /^todo_\d+_[0-9a-z]{8}$/);

    await updateTodo(todoId, { title: 'Verify outbox updated' });
    const active = await listTodos();
    assert.equal(
      active.some((t) => t.id === todoId && t.title === 'Verify outbox updated'),
      true,
    );

    await removeTodo(todoId);
    const activeAfterDelete = await listTodos();
    assert.equal(
      activeAfterDelete.some((t) => t.id === todoId),
      false,
    );

    // Row must remain soft-deleted in SQLite (never hard-deleted).
    const rawRow = await db.getFirstAsync<{ id: string; deleted_at: string | null }>(
      'SELECT id, deleted_at FROM todos WHERE id = ?',
      [todoId],
    );
    assert.ok(rawRow);
    if (!rawRow) throw new Error('expected rawRow');
    assert.notEqual(rawRow.deleted_at, null);

    // Durable outbox must carry the delete intent.
    const outboxRow = await db.getFirstAsync<{ entity: string; id: string; operation: string }>(
      'SELECT entity, id, operation FROM sync_outbox WHERE entity = ? AND id = ?',
      ['todos', todoId],
    );
    assert.deepEqual(outboxRow, { entity: 'todos', id: todoId, operation: 'delete' });
  });

  it('upserts single habit_completions row per day and hard-deletes on 1 -> 0 with durable delete intent', async () => {
    await initializeDatabase();
    const db = await getDatabase();
    const today = toDateKey();

    const habitId = await addHabit('Stretch', 2);
    assert.match(habitId, /^habit_\d+_[0-9a-z]{8}$/);

    await incrementHabit(habitId, today);
    await incrementHabit(habitId, today);
    assert.equal(await getHabitCountByDate(habitId, today), 2);

    const completionRows = await db.getAllAsync<{ id: string; count: number }>(
      'SELECT id, count FROM habit_completions WHERE habit_id = ? AND date_key = ?',
      [habitId, today],
    );
    assert.equal(completionRows.length, 1);
    assert.equal(completionRows[0].count, 2);
    const completionId = completionRows[0].id;
    assert.match(completionId, /^hcmp_\d+_[0-9a-z]{8}$/);

    await decrementHabit(habitId, today);
    assert.equal(await getHabitCountByDate(habitId, today), 1);

    // Decrement 1 -> 0 triggers the documented hard-delete exception + durable remote delete intent.
    await decrementHabit(habitId, today);
    assert.equal(await getHabitCountByDate(habitId, today), 0);

    const remaining = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM habit_completions WHERE id = ?',
      [completionId],
    );
    assert.equal(remaining, null);

    const outboxDelete = await db.getFirstAsync<{ entity: string; id: string; operation: string }>(
      'SELECT entity, id, operation FROM sync_outbox WHERE entity = ? AND id = ?',
      ['habit_completions', completionId],
    );
    assert.deepEqual(outboxDelete, {
      entity: 'habit_completions',
      id: completionId,
      operation: 'delete',
    });
  });

  it('rejects future-dated calorie entries and hard-deletes saved_meals with durable outbox intent', async () => {
    await initializeDatabase();
    const db = await getDatabase();
    const today = toDateKey();
    const tomorrow = addLocalDays(today, 1);

    await assert.rejects(
      () =>
        addCalorieEntry({
          foodName: 'Future Oats',
          calories: 300,
          protein: 10,
          carbs: 50,
          fats: 5,
          fiber: 6,
          mealType: 'breakfast',
          consumedOn: tomorrow,
        }),
      /today or a past local date/i,
    );

    const entryId = await addCalorieEntry(
      {
        foodName: 'Greek Yogurt Bowl',
        calories: 260,
        protein: 20,
        carbs: 28,
        fats: 7,
        fiber: 4,
        mealType: 'breakfast',
        consumedOn: today,
      },
      { maintainSavedMeal: true },
    );
    assert.match(entryId, /^cal_\d+_[0-9a-z]{8}$/);

    const entries = await listCalorieEntries(today);
    assert.equal(
      entries.some((e) => e.id === entryId),
      true,
    );

    const meals = await listRecentSavedMeals(10);
    const saved = meals.find((m) => m.food_name === 'Greek Yogurt Bowl');
    assert.ok(saved);
    if (!saved) throw new Error('expected saved meal');

    await deleteSavedMeal(saved.id);
    const afterDelete = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM saved_meals WHERE id = ?',
      [saved.id],
    );
    assert.equal(afterDelete, null);

    const outboxDelete = await db.getFirstAsync<{ entity: string; id: string; operation: string }>(
      'SELECT entity, id, operation FROM sync_outbox WHERE entity = ? AND id = ?',
      ['saved_meals', saved.id],
    );
    assert.deepEqual(outboxDelete, { entity: 'saved_meals', id: saved.id, operation: 'delete' });
  });
});
