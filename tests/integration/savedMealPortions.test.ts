import { describe, expect, it } from 'vitest';
import {
  nameWithPortion,
  readPortion,
  savedServing,
  scaleNutrients,
} from '@/reboot/nutrition/mealLogging';
import { addLocalDays, toDateKey } from '@/lib/time';
import { freshDatabase, type TestDatabase } from './helpers/db';

/**
 * A portion belongs to one diary entry. Logging Ramen at x1, x1.5 and x2 used to
 * leave three permanent saved meals with one use each.
 */

const ramen = { calories: 437, protein: 19, carbs: 55, fats: 15, fiber: 3 };

/** The write the Log food sheet makes for a picked food. */
async function logPortion(name: string, perServing: typeof ramen, portion: number) {
  const { addCalorieEntry } = await import('@/features/calories/calories.data');
  return addCalorieEntry(
    {
      foodName: nameWithPortion(name, portion),
      ...scaleNutrients(perServing, portion),
      mealType: 'dinner',
    },
    portion === 1 ? undefined : { savedMeal: savedServing(name, perServing) },
  );
}

type SavedRow = typeof ramen & { id: string; food_name: string; use_count: number };

const savedRows = (db: TestDatabase) =>
  db.getAllAsync<SavedRow>('SELECT * FROM saved_meals ORDER BY created_at, food_name');

const diaryRows = (db: TestDatabase) =>
  db.getAllAsync<{ food_name: string; calories: number }>(
    'SELECT food_name, calories FROM calorie_entries WHERE deleted_at IS NULL ORDER BY calories',
  );

describe('saved meals and portions', () => {
  it('adds up uses on one saved serving while the diary keeps each portion', async () => {
    const db = await freshDatabase();
    for (const portion of [1.5, 1, 2, 0.5]) await logPortion('Ramen', ramen, portion);

    const saved = await savedRows(db);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ food_name: 'Ramen', ...ramen, use_count: 4 });
    expect(await diaryRows(db)).toEqual([
      { food_name: 'Ramen ×0.5', calories: 219 },
      { food_name: 'Ramen', calories: 437 },
      { food_name: 'Ramen ×1.5', calories: 656 },
      { food_name: 'Ramen ×2', calories: 874 },
    ]);
  });

  it('leaves rows saved by earlier versions exactly as they were', async () => {
    const db = await freshDatabase();
    const { upsertSavedMeal } = await import('@/features/calories/calories.data');
    await upsertSavedMeal({
      foodName: 'Ramen ×2',
      ...scaleNutrients(ramen, 2),
      mealType: 'dinner',
    });
    const [old] = await savedRows(db);

    // Repeating the old row reads back one serving, and does not double it again.
    const read = readPortion(old.food_name, old);
    await logPortion(read.name, read.perServing, read.portion);

    const rows = await savedRows(db);
    expect(rows).toHaveLength(2);
    expect(rows.find((row) => row.id === old.id)).toEqual(old);
    expect(rows.find((row) => row.id !== old.id)).toMatchObject({
      food_name: 'Ramen',
      ...ramen,
      use_count: 1,
    });
    expect(await diaryRows(db)).toEqual([{ food_name: 'Ramen ×2', calories: 874 }]);
  });

  it('keeps a typed name that ends in "×2" as typed', async () => {
    const db = await freshDatabase();
    await logPortion('Espresso ×2', ramen, 1);
    const saved = await savedRows(db);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ food_name: 'Espresso ×2', ...ramen });
  });

  it('copies a portioned entry without scaling it or touching saved meals', async () => {
    const db = await freshDatabase();
    const { addCalorieEntry, copyCalorieEntriesFromDay } =
      await import('@/features/calories/calories.data');
    const today = toDateKey();
    const yesterday = addLocalDays(today, -1);
    await addCalorieEntry(
      {
        foodName: 'Ramen ×2',
        ...scaleNutrients(ramen, 2),
        mealType: 'dinner',
        consumedOn: yesterday,
      },
      { savedMeal: savedServing('Ramen', ramen) },
    );
    const before = await savedRows(db);
    await copyCalorieEntriesFromDay(yesterday, today);
    expect(await diaryRows(db)).toEqual([
      { food_name: 'Ramen ×2', calories: 874 },
      { food_name: 'Ramen ×2', calories: 874 },
    ]);
    expect(await savedRows(db)).toEqual(before);
  });

  it('queues one diary write and one saved meal, and runs a linked action once', async () => {
    const db = await freshDatabase();
    const { replaceLinkedActionRulesForSourceEntity } =
      await import('@/core/linked-actions/linkedActions.data');
    const { addHabit } = await import('@/features/habits/habits.data');
    const habitId = await addHabit('Eat dinner', 5);
    await replaceLinkedActionRulesForSourceEntity({
      feature: 'calories',
      entityType: 'calorie_log',
      entityId: 'dinner',
      rules: [
        {
          triggerType: 'calorie.entry_logged',
          target: {
            feature: 'habits',
            entityType: 'habit',
            entityId: habitId,
            effect: {
              kind: 'progress',
              type: 'habit.increment',
              amount: 1,
              dateStrategy: 'source_date',
            },
          },
        },
      ],
    });

    await logPortion('Ramen', ramen, 2);

    const queued = await db.getAllAsync<{ entity: string; n: number }>(
      "SELECT entity, COUNT(*) AS n FROM sync_outbox WHERE entity IN ('calorie_entries', 'saved_meals') GROUP BY entity ORDER BY entity",
    );
    expect(queued).toEqual([
      { entity: 'calorie_entries', n: 1 },
      { entity: 'saved_meals', n: 1 },
    ]);
    expect(
      await db.getAllAsync('SELECT count FROM habit_completions WHERE habit_id = ?', [habitId]),
    ).toEqual([{ count: 1 }]);
  });
});
