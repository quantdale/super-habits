import type { CalorieEntry, SavedMeal } from '@/core/db/types';
import { listCalorieEntriesInRange, searchSavedMeals } from '@/features/calories/calories.data';
import { addLocalDays } from '@/lib/time';
import { oncePerFood } from '@/reboot/nutrition/mealLogging';

export type RepeatMeal = SavedMeal | CalorieEntry;

function servingKey(meal: RepeatMeal) {
  return JSON.stringify([
    meal.food_name.toLowerCase(),
    meal.calories,
    meal.protein,
    meal.carbs,
    meal.fats,
    meal.fiber,
  ]);
}

/** The same name may have different amounts in the diary. Hide only exact repeats. */
export async function loadRepeatMeals(
  todayKey: string,
  query: string,
): Promise<{ title: string; meals: RepeatMeal[] }[]> {
  const [entries, saved] = await Promise.all([
    listCalorieEntriesInRange(addLocalDays(todayKey, -6), todayKey),
    searchSavedMeals(query),
  ]);
  const recent: CalorieEntry[] = [];
  const keys = new Set<string>();
  for (const entry of entries) {
    if (!entry.food_name.toLowerCase().includes(query.toLowerCase())) continue;
    const key = servingKey(entry);
    if (keys.has(key)) continue;
    keys.add(key);
    recent.push(entry);
  }
  return [
    { title: 'Last 7 days', meals: recent },
    {
      title: 'Saved meals',
      meals: oncePerFood(saved).filter((meal) => !keys.has(servingKey(meal))),
    },
  ];
}
