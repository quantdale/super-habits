import { describe, expect, it } from 'vitest';
import {
  nameWithPortion,
  readPortion,
  savedServing,
  scaleNutrients,
  servingOf,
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
      { food_name: nameWithPortion('Ramen', 0.5), calories: 219 },
      { food_name: 'Ramen', calories: 437 },
      { food_name: nameWithPortion('Ramen', 1.5), calories: 656 },
      { food_name: nameWithPortion('Ramen', 2), calories: 874 },
    ]);
  });

  it('repeats a row saved without the portion mark at its full amounts', async () => {
    const db = await freshDatabase();
    const { upsertSavedMeal } = await import('@/features/calories/calories.data');
    await upsertSavedMeal({
      foodName: 'Ramen ×2',
      ...scaleNutrients(ramen, 2),
      mealType: 'dinner',
    });
    const [old] = await savedRows(db);

    // Nothing says the app wrote this suffix, so the row is one serving of what it names.
    const read = readPortion(old.food_name, old);
    await logPortion(read.name, read.perServing, read.portion);

    expect(await savedRows(db)).toEqual([
      expect.objectContaining({
        id: old.id,
        food_name: 'Ramen ×2',
        ...scaleNutrients(ramen, 2),
        use_count: 2,
      }),
    ]);
    expect(await diaryRows(db)).toEqual([{ food_name: 'Ramen ×2', calories: 874 }]);
  });

  it('keeps a typed name that ends in "×2" whole when it is reused', async () => {
    const db = await freshDatabase();
    const { loadRepeatMeals } = await import('@/reboot/store/repeatMeals');
    const today = toDateKey();
    const bar = { calories: 201, protein: 9, carbs: 25, fats: 7, fiber: 3 };
    const reuse = async (query: string, group: 'Last 7 days' | 'Saved meals', portion: number) => {
      const known = (await loadRepeatMeals(today, '')).flatMap(({ meals }) => meals);
      const from = group === 'Saved meals' ? await savedRows(db) : known;
      const meal = from.find((row) => row.food_name === query)!;
      const read = servingOf(meal, known);
      expect(read).toEqual({ name: query, portion: 1, perServing: bar });
      await logPortion(read.name, read.perServing, portion);
    };

    // The single bar has exactly half the amounts, as if the pair were a portion of it.
    await logPortion('Protein bar', scaleNutrients(bar, 0.5), 1);
    await logPortion('Protein bar ×2', bar, 1);
    await reuse('Protein bar ×2', 'Last 7 days', 1);
    await reuse('Protein bar ×2', 'Saved meals', 2);
    await reuse('Protein bar ×2', 'Saved meals', 0.5);

    expect(await diaryRows(db)).toEqual([
      { food_name: 'Protein bar', calories: 101 },
      { food_name: nameWithPortion('Protein bar ×2', 0.5), calories: 101 },
      { food_name: 'Protein bar ×2', calories: 201 },
      { food_name: 'Protein bar ×2', calories: 201 },
      { food_name: nameWithPortion('Protein bar ×2', 2), calories: 402 },
    ]);
    expect(await savedRows(db)).toEqual([
      expect.objectContaining({ food_name: 'Protein bar', calories: 101, use_count: 1 }),
      expect.objectContaining({ food_name: 'Protein bar ×2', ...bar, use_count: 4 }),
    ]);

    // The portion reads back as two of the typed food, with its odd amounts exact.
    const groups = await loadRepeatMeals(today, 'protein bar ×2 ×2');
    const [pair] = groups[0].meals;
    const known = (await loadRepeatMeals(today, '')).flatMap(({ meals }) => meals);
    expect(servingOf(pair, known)).toEqual({ name: 'Protein bar ×2', portion: 2, perServing: bar });
    expect((await loadRepeatMeals(today, ''))[1].meals).toEqual([]);
  });

  it('keeps "x2", spaces and case from turning one food into two saved meals', async () => {
    const db = await freshDatabase();
    await logPortion('Protein bar x2', ramen, 1);
    await logPortion('  protein BAR x2 ', ramen, 2);
    await logPortion('Protein bar ×2', ramen, 1);
    await logPortion('PROTEIN BAR ×2  ', ramen, 0.5);
    expect(
      (await savedRows(db)).map((row) => [row.food_name, row.calories, row.use_count]),
    ).toEqual([
      ['Protein bar x2', 437, 2],
      ['Protein bar ×2', 437, 2],
    ]);
  });

  it('copies a portioned entry without scaling it or touching saved meals', async () => {
    const db = await freshDatabase();
    const { addCalorieEntry, copyCalorieEntriesFromDay } =
      await import('@/features/calories/calories.data');
    const today = toDateKey();
    const yesterday = addLocalDays(today, -1);
    await addCalorieEntry(
      {
        foodName: nameWithPortion('Ramen', 2),
        ...scaleNutrients(ramen, 2),
        mealType: 'dinner',
        consumedOn: yesterday,
      },
      { savedMeal: savedServing('Ramen', ramen) },
    );
    const before = await savedRows(db);
    await copyCalorieEntriesFromDay(yesterday, today);
    expect(await diaryRows(db)).toEqual([
      { food_name: nameWithPortion('Ramen', 2), calories: 874 },
      { food_name: nameWithPortion('Ramen', 2), calories: 874 },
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
