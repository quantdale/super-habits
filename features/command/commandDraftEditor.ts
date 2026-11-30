import type { DraftAiAction, DraftMissingField } from './types';
import {
  applyProjectColorEdit,
  isProjectColorFieldStillMissing,
  projectColorMissingField,
} from './commandProjectColor';

/**
 * The Command Center's draft-editing rules, as pure functions.
 *
 * They used to be module-private to `CommandScreen.tsx`, which meant the
 * `create_project` color gap was invisible to tests: `getInlineRequiredMissingFields`
 * and `isFieldStillMissing` had no `color` branch (so the review's "needs a
 * supported color" guidance was FILTERED OUT of the on-screen needs-input list,
 * leaving confirm disabled with no visible reason), and `updateV2DraftField`
 * had no `color` case (so no edit could ever clear it). Every one of those is a
 * pure field decision, so it belongs here where a unit test can pin it.
 */

/** The blocking fields of the draft as currently edited (not as parsed). */
export function getInlineRequiredMissingFields(draft: DraftAiAction): DraftMissingField[] {
  switch (draft.kind) {
    case 'create_todo':
      return draft.fields.title?.trim()
        ? []
        : [{ field: 'title', message: 'Add the task title before saving.' }];
    case 'create_habit':
      return draft.fields.name?.trim()
        ? []
        : [{ field: 'name', message: 'Add the habit name before saving.' }];
    case 'complete_todo':
      return draft.fields.todoTitle?.trim()
        ? []
        : [{ field: 'todoTitle', message: 'Add the Todo title before completing.' }];
    case 'log_habit':
      return draft.fields.habitName?.trim()
        ? []
        : [{ field: 'habitName', message: 'Add the Habit name before logging.' }];
    case 'log_calorie_entry':
      return [
        ...(draft.fields.foodName?.trim()
          ? []
          : [{ field: 'foodName', message: 'Add the food name before logging.' }]),
        ...(draft.fields.calories == null
          ? [{ field: 'calories', message: 'Add calories before logging.' }]
          : []),
      ];
    case 'log_workout_routine':
      return draft.fields.routineName?.trim()
        ? []
        : [{ field: 'routineName', message: 'Add the routine name before logging.' }];
    case 'start_focus_session':
      return draft.fields.durationMinutes != null
        ? []
        : [{ field: 'durationMinutes', message: 'Add the focus duration before starting.' }];
    case 'create_project': {
      // An uncommittable color blocks confirm with the same guidance the
      // review shows; the color picker is how the user clears it.
      const colorMissing = projectColorMissingField(draft.fields.color);
      return [
        ...(draft.fields.name?.trim()
          ? []
          : [{ field: 'name', message: 'Add the project name before saving.' }]),
        ...(colorMissing ? [colorMissing] : []),
      ];
    }
    case 'update_goal_progress':
      return [
        ...(draft.fields.goalTitle?.trim()
          ? []
          : [{ field: 'goalTitle', message: 'Add the goal title before saving.' }]),
        ...(draft.fields.percent == null
          ? [{ field: 'percent', message: 'Add the progress percent before saving.' }]
          : []),
      ];
    case 'add_todo_to_daily_plan':
      return draft.fields.todoTitle?.trim()
        ? []
        : [{ field: 'todoTitle', message: 'Add the Todo title before saving.' }];
  }
}

/**
 * Whether a reviewed draft's field is STILL missing after edits. This is what
 * keeps the on-screen needs-input list honest: the reviewed draft keeps
 * `missingFields` entries from the review that produced it, so a stale entry
 * must disappear when the user has already corrected that field.
 */
export function isFieldStillMissing(draft: DraftAiAction, field: string): boolean {
  switch (draft.kind) {
    case 'create_todo':
      return field === 'title' && !draft.fields.title?.trim();
    case 'create_habit':
      return field === 'name' && !draft.fields.name?.trim();
    case 'complete_todo':
      return field === 'todoTitle' && !draft.fields.todoTitle?.trim();
    case 'log_habit':
      return field === 'habitName' && !draft.fields.habitName?.trim();
    case 'log_calorie_entry':
      return (
        (field === 'foodName' && !draft.fields.foodName?.trim()) ||
        (field === 'calories' && draft.fields.calories == null)
      );
    case 'log_workout_routine':
      return field === 'routineName' && !draft.fields.routineName?.trim();
    case 'start_focus_session':
      return field === 'durationMinutes' && draft.fields.durationMinutes == null;
    case 'create_project':
      return (
        (field === 'name' && !draft.fields.name?.trim()) ||
        (field === 'color' && isProjectColorFieldStillMissing(draft.fields.color))
      );
    case 'update_goal_progress':
      return (
        (field === 'goalTitle' && !draft.fields.goalTitle?.trim()) ||
        (field === 'percent' && draft.fields.percent == null)
      );
    case 'add_todo_to_daily_plan':
      return field === 'todoTitle' && !draft.fields.todoTitle?.trim();
  }
}

export function parseOptionalNumber(value: string): number | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? Number(trimmed) : null;
}

/** Apply one editor field write to the draft, leaving other kinds untouched. */
export function updateV2DraftField(
  draft: DraftAiAction,
  field: string,
  value: string,
): DraftAiAction {
  switch (draft.kind) {
    case 'complete_todo':
      return field === 'todoTitle'
        ? { ...draft, fields: { ...draft.fields, todoTitle: value } }
        : draft;
    case 'log_habit':
      return field === 'habitName'
        ? { ...draft, fields: { ...draft.fields, habitName: value } }
        : draft;
    case 'log_calorie_entry':
      if (field === 'foodName') {
        return { ...draft, fields: { ...draft.fields, foodName: value } };
      }
      if (field === 'consumedOn') {
        return {
          ...draft,
          fields: { ...draft.fields, consumedOn: value.trim().length > 0 ? value.trim() : null },
        };
      }
      if (['calories', 'protein', 'carbs', 'fats', 'fiber'].includes(field)) {
        return {
          ...draft,
          fields: { ...draft.fields, [field]: parseOptionalNumber(value) },
        };
      }
      return field === 'mealType'
        ? {
            ...draft,
            fields: {
              ...draft.fields,
              mealType: value as typeof draft.fields.mealType,
            },
          }
        : draft;
    case 'log_workout_routine':
      return field === 'routineName'
        ? { ...draft, fields: { ...draft.fields, routineName: value } }
        : draft;
    case 'start_focus_session':
      return field === 'durationMinutes'
        ? { ...draft, fields: { ...draft.fields, durationMinutes: parseOptionalNumber(value) } }
        : draft;
    case 'create_project':
      if (field === 'name') {
        return { ...draft, fields: { ...draft.fields, name: value } };
      }
      if (field === 'color') {
        return {
          ...draft,
          fields: { ...draft.fields, color: applyProjectColorEdit(value) },
        };
      }
      if (field === 'targetDate') {
        return {
          ...draft,
          fields: { ...draft.fields, targetDate: value.trim().length > 0 ? value.trim() : null },
        };
      }
      return draft;
    case 'update_goal_progress':
      if (field === 'goalTitle') {
        return { ...draft, fields: { ...draft.fields, goalTitle: value } };
      }
      return field === 'percent'
        ? { ...draft, fields: { ...draft.fields, percent: parseOptionalNumber(value) } }
        : draft;
    case 'add_todo_to_daily_plan':
      return field === 'todoTitle'
        ? { ...draft, fields: { ...draft.fields, todoTitle: value } }
        : draft;
    case 'create_todo':
    case 'create_habit':
      return draft;
  }
}
