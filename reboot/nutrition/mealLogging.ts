import type { Ionicons } from '@expo/vector-icons';
import type { MealCourseId } from '@/reboot/progression/livingWorlds';

/** One set of meal names and marks for the diary, the log sheet and the pantry. */
export const MEAL_COURSES: readonly {
  id: MealCourseId;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  tone: 'amber' | 'green' | 'violet' | 'pink';
}[] = [
  { id: 'breakfast', label: 'Breakfast', icon: 'sunny', tone: 'amber' },
  { id: 'lunch', label: 'Lunch', icon: 'restaurant', tone: 'green' },
  { id: 'dinner', label: 'Dinner', icon: 'moon', tone: 'violet' },
  { id: 'snack', label: 'Snack', icon: 'cafe', tone: 'pink' },
];

export function toMealCourse(value: string): MealCourseId {
  return MEAL_COURSES.find((course) => course.id === value)?.id ?? 'snack';
}

export function mealCourseLabel(value: string): string {
  const id = toMealCourse(value);
  return MEAL_COURSES.find((course) => course.id === id)!.label;
}

/** Starting choice for a new entry. The person can always pick another meal. */
export function suggestedCourse(hour: number): MealCourseId {
  if (hour >= 4 && hour < 11) return 'breakfast';
  if (hour >= 11 && hour < 16) return 'lunch';
  if (hour >= 17 && hour < 22) return 'dinner';
  return 'snack';
}

export type Nutrients = {
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
};

export const MIN_PORTION = 0.5;
export const MAX_PORTION = 10;
export const PORTION_STEP = 0.5;

function mapNutrients(value: Nutrients, fn: (n: number) => number): Nutrients {
  return {
    calories: fn(value.calories),
    protein: fn(value.protein),
    carbs: fn(value.carbs),
    fats: fn(value.fats),
    fiber: fn(value.fiber),
  };
}

export function scaleNutrients(perServing: Nutrients, portion: number): Nutrients {
  return mapNutrients(perServing, (n) => Math.round(n * portion));
}

/**
 * The diary has no portion column, so a portion other than one travels in the
 * name ("Ramen ×2"). That also keeps the saved one-serving meal unchanged,
 * because the saved catalog is keyed by name.
 */
export function nameWithPortion(name: string, portion: number): string {
  const clean = name.trim();
  return portion === 1 || !clean ? clean : `${clean} ×${portion}`;
}

/** Reads a stored meal back into its name, portion and one-serving nutrients. */
export function readPortion(
  storedName: string,
  nutrients: Nutrients,
): { name: string; portion: number; perServing: Nutrients } {
  const match = /^(.+?) ×(\d+(?:\.5)?)$/.exec(storedName.trim());
  const portion = match ? Number(match[2]) : 1;
  if (!match || portion < MIN_PORTION || portion > MAX_PORTION) {
    return { name: storedName.trim(), portion: 1, perServing: mapNutrients(nutrients, (n) => n) };
  }
  return { name: match[1], portion, perServing: mapNutrients(nutrients, (n) => n / portion) };
}

/** A label that never separates from its amount when the line wraps. */
export function grams(name: string, amount: number): string {
  return `${name}\u00a0${Math.round(amount)}g`;
}

/** Calorie-only entries say so instead of listing zero macros as if measured. */
export function macroSummary(meal: Pick<Nutrients, 'protein' | 'carbs' | 'fats'>): string {
  const amounts = [meal.protein, meal.carbs, meal.fats];
  if (!amounts.some((n) => Math.round(n) > 0)) return 'Calories only';
  return ['P', 'C', 'F'].map((name, i) => grams(name, amounts[i])).join(' · ');
}
