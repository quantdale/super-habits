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
 * name ("Ramen ×2"). An invisible mark after it says the app wrote it: a name
 * typed as "Protein bar ×2" never has the mark and stays a food of its own. The
 * saved catalog is keyed by name, so it gets the plain name and one serving
 * instead (see `savedServing`).
 */
const PORTION_MARK = '\u200B';
const PORTIONED_NAME = new RegExp(`^(.+) ×(\\d+(?:\\.5)?)${PORTION_MARK}$`);

/** A name copied from the diary may end in the mark, which would make it a portion. */
export function plainName(name: string): string {
  return name.trim().replace(/[\s\u200B]+$/, '');
}

export function nameWithPortion(name: string, portion: number): string {
  const clean = plainName(name);
  return portion === 1 || !clean ? clean : `${clean} ×${portion}${PORTION_MARK}`;
}

/** Reads a stored meal back into its name, portion and one-serving nutrients. */
export function readPortion(
  storedName: string,
  nutrients: Nutrients,
): { name: string; portion: number; perServing: Nutrients } {
  const match = PORTIONED_NAME.exec(storedName);
  const portion = match ? Number(match[2]) : 1;
  if (!match || portion < MIN_PORTION || portion > MAX_PORTION) {
    return {
      name: plainName(storedName),
      portion: 1,
      perServing: mapNutrients(nutrients, (n) => n),
    };
  }
  return { name: match[1], portion, perServing: mapNutrients(nutrients, (n) => n / portion) };
}

/** One serving in the whole amounts the saved catalog keeps. A logged food is never 0 kcal. */
export function savedServing(name: string, perServing: Nutrients) {
  const serving = scaleNutrients(perServing, 1);
  return { foodName: plainName(name), ...serving, calories: Math.max(1, serving.calories) };
}

type StoredMeal = Nutrients & { food_name: string };

/**
 * What picking a stored meal starts from. Dividing a rounded amount can miss the
 * real serving by one ("×0.5" of 295 kcal is stored as 148), so prefer the known
 * one-serving meal whenever it explains the stored amounts exactly.
 */
export function servingOf(meal: StoredMeal, known: readonly StoredMeal[]) {
  const read = readPortion(meal.food_name, meal);
  if (read.portion === 1) return read;
  const base = known.find((other) => {
    if (other.food_name.trim().toLowerCase() !== read.name.toLowerCase()) return false;
    const scaled = scaleNutrients(other, read.portion);
    return (Object.keys(scaled) as (keyof Nutrients)[]).every((key) => scaled[key] === meal[key]);
  });
  return base ? { ...read, perServing: scaleNutrients(base, 1) } : read;
}

/** One entry a food, whatever portions it was stored in; its single serving when there is one. */
export function oncePerFood<T extends StoredMeal>(meals: readonly T[]): T[] {
  const foods = new Map<string, T>();
  for (const meal of meals) {
    const { name, portion } = readPortion(meal.food_name, meal);
    const key = name.toLowerCase();
    const shown = foods.get(key);
    if (!shown || (portion === 1 && readPortion(shown.food_name, shown).portion !== 1)) {
      foods.set(key, meal);
    }
  }
  return [...foods.values()];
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
