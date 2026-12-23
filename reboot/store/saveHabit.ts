import { emitSectionRefresh } from '@/core/notifications/sectionRefreshBus';
import { addHabit, updateHabit } from '@/features/habits/habits.data';
import { validateHabit } from '@/lib/validation';
import type { HabitDraft } from '@/reboot/habits/habitGarden';

/**
 * Creates a habit, or updates `habitId` in place. An update keeps history, reminder and
 * links: the data layer dates target and schedule changes from today.
 */
export async function saveHabit(draft: HabitDraft, habitId?: string): Promise<void> {
  const name = draft.name.trim();
  const targetPerDay = parseInt(draft.targetText, 10);
  const invalid = validateHabit(name, targetPerDay);
  if (invalid) throw new Error(invalid);
  const unit = draft.unit.trim() || null;
  if (habitId) {
    await updateHabit(habitId, {
      name,
      targetPerDay,
      category: draft.category,
      icon: draft.icon,
      color: draft.color,
      weekdays: draft.weekdays,
      unit,
    });
  } else {
    await addHabit(
      name,
      targetPerDay,
      draft.category,
      draft.icon,
      draft.color,
      draft.weekdays,
      null,
      null,
      null,
      unit,
    );
  }
  emitSectionRefresh(['habits']);
}
