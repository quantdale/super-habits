import { describe, expect, it } from 'vitest';
import {
  MEAL_COURSES,
  macroSummary,
  mealCourseLabel,
  nameWithPortion,
  oncePerFood,
  readPortion,
  savedServing,
  scaleNutrients,
  servingOf,
  suggestedCourse,
  toMealCourse,
} from '@/reboot/nutrition/mealLogging';
import { matchFoodIconForMealName } from '@/reboot/nutrition/foodAtlas';

const oats = { calories: 295, protein: 11, carbs: 54, fats: 6, fiber: 8 };

describe('meal logging', () => {
  it('names each stored meal type once and treats unknown types as Snack', () => {
    expect(MEAL_COURSES.map((course) => course.label)).toEqual([
      'Breakfast',
      'Lunch',
      'Dinner',
      'Snack',
    ]);
    expect(mealCourseLabel('dinner')).toBe('Dinner');
    expect(toMealCourse('brunch')).toBe('snack');
    expect(mealCourseLabel('')).toBe('Snack');
  });

  it('suggests a meal for every hour', () => {
    expect([3, 4, 10, 11, 15, 16, 17, 21, 22].map(suggestedCourse)).toEqual([
      'snack',
      'breakfast',
      'breakfast',
      'lunch',
      'lunch',
      'snack',
      'dinner',
      'dinner',
      'snack',
    ]);
  });

  it('scales every nutrient, keeping blanks at zero', () => {
    expect(scaleNutrients(oats, 1.5)).toEqual({
      calories: 443,
      protein: 17,
      carbs: 81,
      fats: 9,
      fiber: 12,
    });
    expect(
      scaleNutrients({ calories: 200, protein: 0, carbs: 0, fats: 0, fiber: 0 }, 2),
    ).toMatchObject({ calories: 400, protein: 0, carbs: 0, fats: 0 });
  });

  it('round-trips a portion through the stored name without stacking suffixes', () => {
    const stored = nameWithPortion(' Oatmeal ', 2);
    expect(stored).toBe('Oatmeal ×2');
    const read = readPortion(stored, scaleNutrients(oats, 2));
    expect(read).toEqual({ name: 'Oatmeal', portion: 2, perServing: oats });
    expect(nameWithPortion(read.name, read.portion)).toBe(stored);
    expect(nameWithPortion('Oatmeal', 1)).toBe('Oatmeal');
    expect(nameWithPortion('  ', 2)).toBe('');
  });

  it('leaves names that only look like portions alone', () => {
    for (const name of ['Oatmeal', 'Pizza x2', 'Cookies ×0', 'Cookies ×12', '×2']) {
      expect(readPortion(name, oats)).toEqual({ name, portion: 1, perServing: oats });
    }
  });

  it('saves one whole serving, whatever portion was logged', () => {
    expect(savedServing(' Oatmeal ', { ...oats, calories: 295.4, fats: 5.5 })).toEqual({
      foodName: 'Oatmeal',
      ...oats,
    });
    expect(savedServing('Mint', { ...oats, calories: 0.4 }).calories).toBe(1);
  });

  it('recovers the exact serving behind a rounded portion', () => {
    const base = { food_name: 'oatmeal', ...oats };
    const half = { food_name: 'Oatmeal ×0.5', ...scaleNutrients(oats, 0.5) };
    // 148 / 0.5 would be 296, one more than the food really has.
    expect(servingOf(half, [half]).perServing.calories).toBe(296);
    expect(servingOf(half, [half, base])).toEqual({
      name: 'Oatmeal',
      portion: 0.5,
      perServing: oats,
    });
    // A different amount was typed for this one, so the saved serving does not apply.
    const corrected = { ...half, calories: 200 };
    expect(servingOf(corrected, [base]).perServing.calories).toBe(400);
  });

  it('offers a food once and prefers its single serving', () => {
    const meal = (food_name: string) => ({ food_name, ...oats });
    expect(
      oncePerFood(['Ramen ×2', 'Soup ×1.5', 'ramen', 'Ramen ×1.5', 'Pizza x2'].map(meal)).map(
        (entry) => entry.food_name,
      ),
    ).toEqual(['ramen', 'Soup ×1.5', 'Pizza x2']);
  });

  it('keeps the food picture for a portioned name', () => {
    expect(matchFoodIconForMealName('Buttermilk Pancakes ×2')?.name).toBe('Buttermilk Pancakes');
  });

  it('does not present missing macros as measured zeros', () => {
    expect(macroSummary({ protein: 0, carbs: 0, fats: 0 })).toBe('Calories only');
    expect(macroSummary({ protein: 30, carbs: 0, fats: 3.4 })).toBe(
      'P\u00a030g · C\u00a00g · F\u00a03g',
    );
  });
});
