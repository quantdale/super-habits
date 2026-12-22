import type { Habit, HabitCategory, HabitIcon } from '@/core/db/types';
import {
  ALL_HABIT_WEEKDAYS,
  getHabitRuleForDate,
  habitCreationDateKey,
  normalizeHabitWeekdays,
  type HabitWeekday,
} from '@/features/habits/habits.domain';

/** Pure list and form rules for the Habits studio. */

/**
 * Puts unfinished habits first without disturbing the stored order inside each group.
 *
 * `settledIds` is the set that was already finished when the list was opened, not the live
 * set, so a row keeps its place (and its Undo stays under the finger) after a check-in.
 */
export function orderHabitsForToday<T extends { id: string }>(
  habits: readonly T[],
  settledIds: ReadonlySet<string>,
): T[] {
  return [
    ...habits.filter((habit) => !settledIds.has(habit.id)),
    ...habits.filter((habit) => settledIds.has(habit.id)),
  ];
}

export type HabitDraft = {
  name: string;
  targetText: string;
  unit: string;
  category: HabitCategory;
  icon: HabitIcon;
  color: string;
  weekdays: readonly HabitWeekday[];
};

export const NEW_HABIT_DRAFT: HabitDraft = {
  name: '',
  targetText: '1',
  unit: '',
  category: 'anytime',
  icon: 'check-circle',
  color: '#1F7D4E',
  weekdays: ALL_HABIT_WEEKDAYS,
};

export function draftFromHabit(habit: Habit, todayKey: string): HabitDraft {
  const rule = getHabitRuleForDate(
    habit.rule_history,
    todayKey,
    habit.target_per_day,
    habitCreationDateKey(habit.created_at),
  );
  return {
    name: habit.name,
    targetText: String(rule?.target_per_day ?? habit.target_per_day),
    unit: habit.unit ?? '',
    category: habit.category,
    icon: habit.icon,
    color: habit.color,
    weekdays: normalizeHabitWeekdays(rule?.weekdays ?? ALL_HABIT_WEEKDAYS),
  };
}

/** Digits only, capped at the 1..99 storage limit; empty stays empty while typing. */
export function sanitizeTargetText(text: string): string {
  const digits = text.replace(/[^0-9]/g, '');
  return digits ? String(Math.min(99, parseInt(digits, 10))) : '';
}

export function stepTargetText(text: string, delta: number): string {
  return String(Math.max(1, Math.min(99, (parseInt(text, 10) || 1) + delta)));
}

export function habitDraftError(draft: HabitDraft): string | null {
  const target = parseInt(draft.targetText, 10);
  if (!Number.isFinite(target) || target < 1 || target > 99) {
    return 'Daily target must be between 1 and 99.';
  }
  if (draft.weekdays.length === 0) return 'Choose at least one day for this habit.';
  return null;
}
