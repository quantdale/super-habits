import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFrequentFoods,
  DEFAULT_CALORIE_GOAL,
  kcalFromMacros,
  normalizeCalorieGoal,
  normalizeMacroTargets,
  parseMealCategory,
  prefillDraftFromMeal,
  resolveCalorieSurfaceDay,
  resolveEntryKcal,
  sortSavedMealsForSearch,
} from '@/features/calories/calories.domain';
import { scaleNutritionByQuantity } from '@/features/calories/portionScaler';
import type { CalorieEntry, SavedMeal } from '@/features/calories/types';

describe('features/calories/calories.domain macro math and surface invariants', () => {
  it('calculates kcal with 4/4/2/9 weights and clamps digestible carbs when fiber exceeds carbs', () => {
    // 30*4 + (50-10)*4 + 10*2 + 10*9 = 120 + 160 + 20 + 90 = 390
    assert.equal(kcalFromMacros(30, 50, 10, 10), 390);
    // fiber > carbs: digestible carbs clamped to 0 -> 0 + 0 + 10*2 + 0 = 20
    assert.equal(kcalFromMacros(0, 4, 0, 10), 20);
  });

  it('preserves explicit/quick-add kcal until macros are edited and rounds fractional prefill drafts cleanly', () => {
    const source = { calories: 500, protein: 20, carbs: 0, fats: 0, fiber: 0 };
    assert.equal(resolveEntryKcal(source, { protein: 20, carbs: 0, fats: 0, fiber: 0 }), 500);
    assert.equal(resolveEntryKcal(source, { protein: 25, carbs: 0, fats: 0, fiber: 0 }), 100);

    const draft = prefillDraftFromMeal({
      food_name: 'Greek Yogurt',
      calories: 185,
      protein: 12.6,
      carbs: 8.2,
      fats: 4.5,
      fiber: 0.4,
    });
    assert.equal(draft.protein, '13');
    assert.equal(draft.carbs, '8');
    assert.equal(draft.fats, '5');
    assert.equal(draft.fiber, '0');
    assert.equal(
      resolveEntryKcal(draft.kcalSource, { protein: 13, carbs: 8, fats: 5, fiber: 0 }),
      185,
    );
  });

  it('clamps future or invalid selected surface dates onto todayKey', () => {
    assert.equal(resolveCalorieSurfaceDay('2026-04-08', '2026-04-10'), '2026-04-08');
    assert.equal(resolveCalorieSurfaceDay('2026-04-10', '2026-04-10'), '2026-04-10');
    assert.equal(resolveCalorieSurfaceDay('2026-04-12', '2026-04-10'), '2026-04-10');
    assert.equal(resolveCalorieSurfaceDay('2026-02-30', '2026-04-10'), '2026-04-10');
    assert.equal(resolveCalorieSurfaceDay(null, '2026-04-10'), '2026-04-10');
  });

  it('normalizes malformed calorie goals and macro targets safely', () => {
    assert.deepEqual(normalizeCalorieGoal({ calories: 100, protein: -5, carbs: 180, fats: 70 }), {
      calories: DEFAULT_CALORIE_GOAL.calories,
      protein: DEFAULT_CALORIE_GOAL.protein,
      carbs: 180,
      fats: 70,
    });
    assert.equal(normalizeMacroTargets({}), null);
    assert.equal(normalizeMacroTargets(null), null);
    assert.deepEqual(normalizeMacroTargets({ protein: 160 }), {
      ...DEFAULT_CALORIE_GOAL,
      protein: 160,
    });
  });

  it('parses meal categories, ranks saved meal search hits, and groups frequent foods case-insensitively', () => {
    assert.deepEqual(parseMealCategory('Breakfast: Overnight Oats'), {
      category: 'Breakfast',
      name: 'Overnight Oats',
    });
    assert.deepEqual(parseMealCategory('Plain Chicken'), {
      category: null,
      name: 'Plain Chicken',
    });

    const meals: SavedMeal[] = [
      {
        id: 'smeal_1',
        food_name: 'Chicken Bowl',
        calories: 500,
        protein: 40,
        carbs: 50,
        fats: 12,
        fiber: 4,
        meal_type: 'lunch',
        use_count: 10,
        last_used_at: '2026-04-09T12:00:00Z',
        created_at: '2026-04-01T12:00:00Z',
      },
      {
        id: 'smeal_2',
        food_name: 'Oatmeal',
        calories: 320,
        protein: 12,
        carbs: 54,
        fats: 6,
        fiber: 8,
        meal_type: 'breakfast',
        use_count: 2,
        last_used_at: '2026-04-08T08:00:00Z',
        created_at: '2026-04-01T08:00:00Z',
      },
      {
        id: 'smeal_3',
        food_name: 'Protein Oats',
        calories: 410,
        protein: 32,
        carbs: 50,
        fats: 8,
        fiber: 7,
        meal_type: 'breakfast',
        use_count: 8,
        last_used_at: '2026-04-09T08:00:00Z',
        created_at: '2026-04-01T08:00:00Z',
      },
    ];
    // Starts-with query ("oat") ranks ahead of substring hit even with lower use_count.
    assert.deepEqual(
      sortSavedMealsForSearch(meals, 'oat').map((m) => m.id),
      ['smeal_2', 'smeal_1', 'smeal_3'],
    );

    const entries: CalorieEntry[] = [
      {
        id: 'cal_1',
        food_name: 'Oatmeal',
        calories: 320,
        protein: 12,
        carbs: 54,
        fats: 6,
        fiber: 8,
        meal_type: 'breakfast',
        consumed_on: '2026-04-10',
        created_at: '2026-04-10T08:00:00Z',
        updated_at: '2026-04-10T08:00:00Z',
        deleted_at: null,
      },
      {
        id: 'cal_2',
        food_name: 'oatmeal',
        calories: 300,
        protein: 10,
        carbs: 50,
        fats: 5,
        fiber: 7,
        meal_type: 'breakfast',
        consumed_on: '2026-04-09',
        created_at: '2026-04-09T08:00:00Z',
        updated_at: '2026-04-09T08:00:00Z',
        deleted_at: null,
      },
    ];
    const frequent = buildFrequentFoods(entries, 5);
    assert.equal(frequent.length, 1);
    assert.equal(frequent[0].foodName, 'Oatmeal');
    assert.equal(frequent[0].logCount, 2);
    assert.equal(frequent[0].latestEntry.calories, 320);
  });
});

describe('features/calories/portionScaler', () => {
  it('scales nutrition proportionally with rounding, upper bounds, and null-calorie preservation', () => {
    const scaled = scaleNutritionByQuantity(
      { baseQuantity: 100, protein: 25, carbs: 10, fats: 5, fiber: 2, calories: 185 },
      150,
      true,
    );
    assert.deepEqual(scaled, {
      protein: '37.5',
      carbs: '15',
      fats: '7.5',
      fiber: '3',
      calories: 278,
    });

    const capped = scaleNutritionByQuantity(
      { baseQuantity: 1, protein: 200, carbs: 300, fats: 150, fiber: 50, calories: 3000 },
      10,
      false,
    );
    assert.equal(capped.protein, '999');
    assert.equal(capped.calories, 9999);

    const nullCal = scaleNutritionByQuantity(
      { baseQuantity: 1, protein: 10, carbs: 20, fats: 5, fiber: 2, calories: null },
      0,
      false,
    );
    assert.equal(nullCal.calories, null);
    assert.equal(nullCal.protein, '0');
  });
});
