import { describe, expect, it } from 'vitest';
import {
  MEAL_COURSES,
  macroSummary,
  mealCourseLabel,
  nameWithPortion,
  readPortion,
  scaleNutrients,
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
