import type { Goal, Habit, Todo, WorkoutRoutine } from '@/core/db/types';
import { getCompletionHistory, listHabits } from '@/features/habits/habits.data';
import {
  getHabitTargetForDate,
  isHabitScheduledOn,
  parseHabitRuleHistory,
} from '@/features/habits/habits.domain';
import { listRoutines } from '@/features/workout/workout.data';
import { listGoals } from '@/features/goals/goals.data';
import { listTodos } from '@/features/todos/todos.data';
import { isActiveHabit } from '@/features/overview/overview.domain';
import { createId } from '@/lib/id';
import { timestampToLocalDateKey, toDateKey } from '@/lib/time';
import { projectColorMissingField, resolveProjectColorLabel } from './commandProjectColor';
import {
  isImplicitDayCommand,
  isValidCommandDateKey,
  validateCommandDraftFields,
} from './command.validation';
import {
  resolutionMessage,
  resolveHabitReference,
  resolveGoalReference,
  resolveTodoReference,
  resolveWorkoutRoutineReference,
  normalizeEntityReference,
  type EntityResolution,
} from './command.resolver';
import type { DraftAiAction, DraftMissingField, DraftWarning } from './types';

export type CommandPreviewRow = {
  label: string;
  value: string;
};

export type CommandPreview = {
  title: string;
  subtitle: string;
  rows: CommandPreviewRow[];
  warnings: DraftWarning[];
  sideEffect: string | null;
};

export type CommandReviewResolution =
  | EntityResolution<Todo>
  | EntityResolution<Habit>
  | EntityResolution<Goal>
  | EntityResolution<WorkoutRoutine>
  | null;

export type CommandReview = {
  draft: DraftAiAction;
  executionToken: string;
  /**
   * The local day this review was prepared on (`toDateKey(now)`).
   *
   * Implicit-date commands (`log_habit`, `log_calorie_entry`,
   * `add_todo_to_daily_plan`) fill "today" from this stamp at REVIEW time, so
   * it is the day the preview promised. The executor compares its own clock
   * against it and refuses a review whose day has ended instead of silently
   * writing to a day the user never saw (see `reviewedOnDateKey` on the draft).
   */
  reviewedDateKey: string;
  status: DraftAiAction['status'];
  missingFields: DraftMissingField[];
  resolution: CommandReviewResolution;
  resolvedEntityId: string | null;
  preview: CommandPreview;
};

/**
 * Clear the execution token when a REVIEWED draft is actually edited.
 *
 * `prepareCommandReview` deliberately preserves a draft's token so a repeated
 * confirmation of the SAME review is refused by the executor's duplicate
 * guard. The Command Center keeps the reviewed draft (and its editable fields)
 * on screen after a save, so an edit there — the natural "that was the wrong
 * item, let me pick the other one" correction — used to inherit the
 * ALREADY-CLAIMED token and every later Confirm was refused as
 * "This command has already been submitted." with no way out of that draft.
 *
 * An edited command is a new command, so it must get a new token; a re-review of
 * an unchanged draft must keep the old one (that is what makes a double
 * confirmation harmless). Pure so both rules stay unit-testable, and the caller
 * passes the draft it is about to replace.
 */
export function dropClaimedExecutionTokenOnEdit(
  next: DraftAiAction,
  previous: DraftAiAction | null,
): DraftAiAction {
  if (!previous) return next;
  // Only a REAL field change starts a new command. Rewriting the same fields
  // (or a non-edit re-review) must not reopen the guard of a saved command.
  if (JSON.stringify(next.fields) === JSON.stringify(previous.fields)) return next;
  return { ...next, executionToken: undefined };
}

type ReviewInput = {
  now?: Date;
  /** Local UI choice used to disambiguate duplicate human-facing names. */
  selectedEntityId?: string | null;
};

function uniqueMissingFields(fields: DraftMissingField[]): DraftMissingField[] {
  const seen = new Set<string>();
  return fields.filter((field) => {
    if (seen.has(field.field)) return false;
    seen.add(field.field);
    return true;
  });
}

function withStatus(
  draft: DraftAiAction,
  status: DraftAiAction['status'],
  missingFields: DraftMissingField[],
  warnings: DraftWarning[] = draft.warnings,
): DraftAiAction {
  return {
    ...draft,
    status,
    warnings,
    missingFields,
    executionToken: undefined,
    reviewedOnDateKey: undefined,
  };
}

function makeReview(
  draft: DraftAiAction,
  input: {
    reviewedDateKey: string;
    status?: DraftAiAction['status'];
    missingFields?: DraftMissingField[];
    resolution?: CommandReviewResolution;
    resolvedEntityId?: string | null;
    title: string;
    subtitle: string;
    rows: CommandPreviewRow[];
    sideEffect?: string | null;
    warnings?: DraftWarning[];
  },
): CommandReview {
  const missingFields = uniqueMissingFields(input.missingFields ?? draft.missingFields);
  const status = input.status ?? (missingFields.length > 0 ? 'needs_input' : draft.status);
  const nextDraft = withStatus(draft, status, missingFields, input.warnings ?? draft.warnings);
  const executionToken = draft.executionToken ?? createId('cmd');
  nextDraft.executionToken = executionToken;
  // Local-only review provenance. Carried on the draft so it survives the
  // round trip through the preview and the client's re-review on Confirm.
  nextDraft.reviewedOnDateKey = input.reviewedDateKey;

  return {
    draft: nextDraft,
    executionToken,
    reviewedDateKey: input.reviewedDateKey,
    status,
    missingFields,
    resolution: input.resolution ?? null,
    resolvedEntityId: input.resolvedEntityId ?? null,
    preview: {
      title: input.title,
      subtitle: input.subtitle,
      rows: input.rows,
      warnings: input.warnings ?? draft.warnings,
      sideEffect: input.sideEffect ?? null,
    },
  };
}

/**
 * Refuse a review whose local day has ended.
 *
 * A Command Center review opened at 23:59 and confirmed at 00:01 used to write
 * to the NEW day with no warning: the executor re-read `toDateKey()` at confirm
 * time while the preview had promised the reviewed day (Habit progress on a day
 * whose "Current" count was never shown, a Todo added to tomorrow's plan,
 * calories filed under another day). The review already has a staleness
 * contract — `log_habit`/`log_workout_routine` refuse a date that is not today,
 * and the entity-backed commands are re-validated on Confirm — so the fix
 * follows it: the review becomes `needs_input` with a "review again" message,
 * and the executor refuses a stale draft it is handed directly.
 *
 * The message names both days, and the draft keeps the ORIGINAL review stamp,
 * so the refusal is stable across the client's automatic re-review on Confirm.
 * The user is the one who clears it (`reReviewOnCurrentDay`, applied when they
 * edit the command or confirm again after the refusal), and that re-review
 * re-renders the preview on the new day BEFORE a write is possible.
 */
function staleDayMissingField(draft: DraftAiAction, todayDateKey: string): DraftMissingField[] {
  if (!isImplicitDayCommand(draft)) return [];
  const reviewedDateKey = draft.reviewedOnDateKey;
  if (reviewedDateKey === undefined || reviewedDateKey >= todayDateKey) return [];
  return [
    fieldMissing(
      // Not a user-editable field: this refusal is recomputed from the review
      // stamp on every review, never carried over (see draftFieldStillMissing).
      'reviewDay',
      `This command was reviewed on ${reviewedDateKey}, but it is now ${todayDateKey}. Review it again before saving.`,
    ),
  ];
}

/**
 * An explicit re-review starts from the CURRENT local day.
 *
 * Editing a command, choosing an ambiguous match, or confirming again after a
 * `reviewDay` refusal all re-prepare the preview, and the re-rendered rows are
 * what the user then confirms. Dropping the old stamp is what makes that
 * re-review possible at all; keeping it would leave the draft permanently
 * refused with no way out.
 */
export function reReviewOnCurrentDay(draft: DraftAiAction): DraftAiAction {
  if (draft.reviewedOnDateKey === undefined) return draft;
  return { ...draft, reviewedOnDateKey: undefined };
}

function fieldMissing(field: string, message: string): DraftMissingField {
  return { field, message };
}

function draftFieldStillMissing(
  draft: DraftAiAction,
  field: string,
  validationMessage: string | null,
): boolean {
  if (field === 'fields') return validationMessage !== null;
  // A project color is only "still missing" while the CURRENT draft color is
  // uncommittable: the reviewed draft keeps this entry after the user picks a
  // real color, and the stale copy must not keep confirm disabled forever.
  if (field === 'color' && draft.kind === 'create_project') {
    return projectColorMissingField(draft.fields.color) !== null;
  }
  // A `reviewDay` refusal is a property of the review, not of the draft's
  // fields: it is recomputed from (and cleared by) the next review's stamp, so
  // carrying it here would keep the command refused forever.
  if (field === 'reviewDay') return false;

  let value: string | number | null | undefined;
  switch (draft.kind) {
    case 'create_todo':
      value = field === 'title' ? draft.fields.title : undefined;
      break;
    case 'create_habit':
      value = field === 'name' ? draft.fields.name : undefined;
      break;
    case 'complete_todo':
      value = field === 'todoTitle' ? draft.fields.todoTitle : undefined;
      break;
    case 'log_habit':
      value = field === 'habitName' ? draft.fields.habitName : undefined;
      break;
    case 'log_calorie_entry':
      value =
        field === 'foodName'
          ? draft.fields.foodName
          : field === 'calories'
            ? draft.fields.calories
            : undefined;
      break;
    case 'log_workout_routine':
      value = field === 'routineName' ? draft.fields.routineName : undefined;
      break;
    case 'start_focus_session':
      value = field === 'durationMinutes' ? draft.fields.durationMinutes : undefined;
      break;
    case 'create_project':
      value = field === 'name' ? draft.fields.name : undefined;
      break;
    case 'update_goal_progress':
      value =
        field === 'goalTitle'
          ? draft.fields.goalTitle
          : field === 'percent'
            ? draft.fields.percent
            : undefined;
      break;
    case 'add_todo_to_daily_plan':
      value = field === 'todoTitle' ? draft.fields.todoTitle : undefined;
      break;
  }
  if (value === undefined) return true;
  return value === null || (typeof value === 'string' && value.trim().length === 0);
}

function prepareCreateReview(draft: DraftAiAction, todayDateKey: string): CommandReview {
  const validationMessage = validateCommandDraftFields(draft);
  const missingFields = [
    ...draft.missingFields.filter((missing) =>
      draftFieldStillMissing(draft, missing.field, validationMessage),
    ),
    ...(validationMessage ? [fieldMissing('fields', validationMessage)] : []),
  ];

  if (draft.kind === 'create_todo') {
    return makeReview(draft, {
      reviewedDateKey: todayDateKey,
      status: missingFields.length > 0 ? 'needs_input' : 'ready',
      missingFields,
      title: 'Create Todo',
      subtitle: 'Nothing has been saved yet.',
      rows: [
        { label: 'Todo', value: draft.fields.title?.trim() || 'Needs a title' },
        { label: 'Due date', value: draft.fields.dueDate ?? 'No due date' },
        { label: 'Priority', value: draft.fields.priority },
      ],
      sideEffect: draft.fields.recurrence
        ? 'Recurring Todo behavior will use the normal Todo path.'
        : null,
    });
  }

  if (draft.kind === 'create_habit') {
    return makeReview(draft, {
      reviewedDateKey: todayDateKey,
      status: missingFields.length > 0 ? 'needs_input' : 'ready',
      missingFields,
      title: 'Create Habit',
      subtitle: 'Nothing has been saved yet.',
      rows: [
        { label: 'Habit', value: draft.fields.name?.trim() || 'Needs a name' },
        { label: 'Target per day', value: String(draft.fields.targetPerDay) },
        { label: 'Category', value: draft.fields.category },
      ],
      sideEffect: 'The normal Habit schedule and reminder defaults will be used.',
    });
  }

  if (draft.kind === 'log_calorie_entry') {
    const consumedOn = draft.fields.consumedOn ?? todayDateKey;
    const mealType = draft.fields.mealType ?? 'breakfast';
    const dateError =
      !isValidCommandDateKey(consumedOn) || consumedOn > todayDateKey
        ? fieldMissing('consumedOn', 'Use today or a valid past local date.')
        : null;
    // An implicitly-dated entry (no `consumedOn` typed) previewed "today" on
    // the reviewed day; committing it on a later day would file it elsewhere.
    const staleDay = staleDayMissingField(draft, todayDateKey);
    const blockingFields = [...(dateError ? [dateError] : []), ...staleDay];
    return makeReview(draft, {
      reviewedDateKey: todayDateKey,
      status: missingFields.length > 0 || blockingFields.length > 0 ? 'needs_input' : 'ready',
      missingFields:
        blockingFields.length > 0 ? [...missingFields, ...blockingFields] : missingFields,
      title: 'Log Calories',
      subtitle: 'Only the nutrition values shown here will be recorded.',
      rows: [
        { label: 'Food', value: draft.fields.foodName?.trim() || 'Needs a food name' },
        {
          label: 'Calories',
          value: draft.fields.calories == null ? 'Needs calories' : `${draft.fields.calories} kcal`,
        },
        {
          label: 'Protein',
          value: draft.fields.protein == null ? '0 g (default)' : `${draft.fields.protein} g`,
        },
        {
          label: 'Carbs',
          value: draft.fields.carbs == null ? '0 g (default)' : `${draft.fields.carbs} g`,
        },
        {
          label: 'Fats',
          value: draft.fields.fats == null ? '0 g (default)' : `${draft.fields.fats} g`,
        },
        {
          label: 'Fiber',
          value: draft.fields.fiber == null ? '0 g (default)' : `${draft.fields.fiber} g`,
        },
        { label: 'Meal', value: mealType },
        { label: 'Consumed on', value: consumedOn },
      ],
      sideEffect:
        'The normal calorie ledger and saved-meal maintenance will run after confirmation.',
    });
  }

  if (draft.kind === 'start_focus_session') {
    return makeReview(draft, {
      reviewedDateKey: todayDateKey,
      status: missingFields.length > 0 ? 'needs_input' : 'ready',
      missingFields,
      title: 'Start Focus Session',
      subtitle: 'The live timer has not started yet.',
      rows: [
        {
          label: 'Duration',
          value:
            draft.fields.durationMinutes == null
              ? 'Needs a duration'
              : `${draft.fields.durationMinutes} minutes`,
        },
      ],
      sideEffect: 'The existing Focus timer and notification lifecycle will be used.',
    });
  }

  if (draft.kind === 'create_project') {
    // Preview/commit divergence guard: the executor resolves the color through
    // `COMMAND_PROJECT_COLOR_HEX` and `normalizeProjectColor` then writes the
    // palette default for anything it cannot map. Previewing the raw draft
    // word ("navy") therefore promised a color the row never received. An
    // unmappable color is a needs_input correction, not a silent substitution.
    const colorMissing = projectColorMissingField(draft.fields.color);
    const projectMissing = colorMissing
      ? [...missingFields.filter((missing) => missing.field !== 'color'), colorMissing]
      : missingFields;
    return makeReview(draft, {
      reviewedDateKey: todayDateKey,
      status: projectMissing.length > 0 ? 'needs_input' : 'ready',
      missingFields: projectMissing,
      title: 'Create Project',
      subtitle: 'Nothing has been saved yet.',
      rows: [
        { label: 'Project', value: draft.fields.name?.trim() || 'Needs a name' },
        {
          label: 'Color',
          value: colorMissing
            ? 'Needs a supported color'
            : resolveProjectColorLabel(draft.fields.color),
        },
        { label: 'Target date', value: draft.fields.targetDate ?? 'No target date' },
      ],
      sideEffect: null,
    });
  }

  // Entity-backed drafts are prepared in the async path below. This branch is
  // unreachable for the current union, but keeps the function exhaustive if a
  // future create-like action is added.
  return makeReview(draft, {
    reviewedDateKey: todayDateKey,
    status: 'unsupported',
    missingFields: [],
    title: 'Unsupported command',
    subtitle: 'This action is not available in Command Center V2.',
    rows: [],
  });
}

function resolutionReview(
  draft: DraftAiAction,
  resolution: CommandReviewResolution,
  input: {
    reviewedDateKey: string;
    title: string;
    subtitle: string;
    rows: CommandPreviewRow[];
    sideEffect?: string | null;
    warnings?: DraftWarning[];
    missingFields?: DraftMissingField[];
  },
): CommandReview {
  // A branch that recomputes its blocking fields REPLACES the draft's carried
  // ones (a workout review must drop a `fields` error the user already fixed).
  // `reviewDay` is recomputed by every review from its own stamp; carrying a
  // previous review's refusal would keep the command refused forever.
  const baseMissing =
    input.missingFields ?? draft.missingFields.filter((missing) => missing.field !== 'reviewDay');
  if (!resolution) {
    return makeReview(draft, { ...input, status: 'needs_input', missingFields: baseMissing });
  }

  if (resolution.status === 'exact') {
    const resolvedMissing = baseMissing.filter((field) => field.field !== 'reference');
    return makeReview(draft, {
      ...input,
      status: resolvedMissing.length > 0 ? 'needs_input' : 'ready',
      missingFields: resolvedMissing,
      resolution,
      resolvedEntityId: resolution.entity.id,
    });
  }

  if (resolution.status === 'already_satisfied') {
    const resolvedMissing = baseMissing.filter((field) => field.field !== 'reference');
    return makeReview(draft, {
      ...input,
      status: resolvedMissing.length > 0 ? 'needs_input' : 'ready',
      missingFields: resolvedMissing,
      resolution,
      resolvedEntityId: resolution.entity.id,
      warnings: [
        ...(input.warnings ?? draft.warnings),
        { code: 'already_satisfied', message: resolutionMessage(resolution, 'item') },
      ],
    });
  }

  const message = resolutionMessage(resolution, 'item');
  const ambiguousMissing = [fieldMissing('reference', message)];
  return makeReview(draft, {
    ...input,
    status: 'needs_input',
    missingFields: [...baseMissing, ...ambiguousMissing],
    resolution,
  });
}

function selectTodoResolution(
  resolution: EntityResolution<Todo>,
  todos: Todo[],
  reference: string | null,
  selectedEntityId: string | null | undefined,
): EntityResolution<Todo> {
  if (!selectedEntityId || !reference) return resolution;
  const selected = todos.find((todo) => todo.id === selectedEntityId);
  if (
    !selected ||
    normalizeEntityReference(selected.title) !== normalizeEntityReference(reference)
  ) {
    return resolution;
  }
  return selected.completed === 1
    ? { status: 'already_satisfied', entity: selected }
    : { status: 'exact', entity: selected };
}

function selectHabitResolution(
  resolution: EntityResolution<Habit>,
  habits: Habit[],
  reference: string | null,
  selectedEntityId: string | null | undefined,
): EntityResolution<Habit> {
  if (!selectedEntityId || !reference) return resolution;
  const selected = habits.find((habit) => habit.id === selectedEntityId);
  if (
    !selected ||
    normalizeEntityReference(selected.name) !== normalizeEntityReference(reference)
  ) {
    return resolution;
  }
  return { status: 'exact', entity: selected };
}

function selectRoutineResolution(
  resolution: EntityResolution<WorkoutRoutine>,
  routines: WorkoutRoutine[],
  reference: string | null,
  selectedEntityId: string | null | undefined,
): EntityResolution<WorkoutRoutine> {
  if (!selectedEntityId || !reference) return resolution;
  const selected = routines.find((routine) => routine.id === selectedEntityId);
  if (
    !selected ||
    normalizeEntityReference(selected.name) !== normalizeEntityReference(reference)
  ) {
    return resolution;
  }
  return { status: 'exact', entity: selected };
}

function selectGoalResolution(
  resolution: EntityResolution<Goal>,
  goals: Goal[],
  reference: string | null,
  selectedEntityId: string | null | undefined,
): EntityResolution<Goal> {
  if (!selectedEntityId || !reference) return resolution;
  const selected = goals.find((goal) => goal.id === selectedEntityId);
  if (
    !selected ||
    normalizeEntityReference(selected.title) !== normalizeEntityReference(reference)
  ) {
    return resolution;
  }
  return { status: 'exact', entity: selected };
}

export async function prepareCommandReview(
  draft: DraftAiAction,
  input: ReviewInput = {},
): Promise<CommandReview> {
  const now = input.now ?? new Date();
  const todayDateKey = toDateKey(now);
  const fieldError = validateCommandDraftFields(draft);
  if (fieldError && draft.kind !== 'log_calorie_entry') {
    return makeReview(draft, {
      reviewedDateKey: todayDateKey,
      status: 'needs_input',
      missingFields: [fieldMissing('fields', fieldError)],
      title: 'Needs input',
      subtitle: 'Correct the highlighted command details before confirming.',
      rows: [],
    });
  }

  if (
    draft.kind === 'create_todo' ||
    draft.kind === 'create_habit' ||
    draft.kind === 'log_calorie_entry' ||
    draft.kind === 'start_focus_session' ||
    draft.kind === 'create_project'
  ) {
    return prepareCreateReview(draft, todayDateKey);
  }

  if (draft.kind === 'complete_todo') {
    const todos = await listTodos();
    const resolution = selectTodoResolution(
      resolveTodoReference(draft.fields.todoTitle, todos, todos),
      todos,
      draft.fields.todoTitle,
      input.selectedEntityId,
    );
    const entity =
      resolution.status === 'exact' || resolution.status === 'already_satisfied'
        ? resolution.entity
        : null;
    return resolutionReview(draft, resolution, {
      reviewedDateKey: todayDateKey,
      title: 'Complete Todo',
      subtitle: 'The Todo remains unchanged until confirmation.',
      rows: [
        { label: 'Todo', value: entity?.title ?? draft.fields.todoTitle ?? 'Needs a title' },
        { label: 'Current state', value: entity?.completed === 1 ? 'Complete' : 'Incomplete' },
        { label: 'Result', value: entity?.completed === 1 ? 'No change needed' : 'Complete' },
      ],
      sideEffect:
        entity?.recurrence === 'daily'
          ? 'Completing this recurring Todo may create its next occurrence.'
          : 'Normal Todo Linked Actions will run if configured.',
    });
  }

  if (draft.kind === 'log_habit') {
    const habits = await listHabits();
    const resolution = selectHabitResolution(
      resolveHabitReference(draft.fields.habitName, habits, habits),
      habits,
      draft.fields.habitName,
      input.selectedEntityId,
    );
    if (resolution.status !== 'exact') {
      return resolutionReview(draft, resolution, {
        reviewedDateKey: todayDateKey,
        title: 'Log Habit Progress',
        subtitle: 'The Habit remains unchanged until confirmation.',
        rows: [
          { label: 'Habit', value: draft.fields.habitName ?? 'Needs a Habit name' },
          { label: 'Date', value: todayDateKey },
        ],
      });
    }

    const habit = resolution.entity;
    const requestedDate = draft.fields.dateKey ?? todayDateKey;
    const dateMissing =
      requestedDate !== todayDateKey
        ? fieldMissing('dateKey', 'Habit logging is limited to the current local day.')
        : null;
    const staleDay = staleDayMissingField(draft, todayDateKey);
    const creationDateKey = timestampToLocalDateKey(habit.created_at);
    const target = getHabitTargetForDate(
      parseHabitRuleHistory(habit.rule_history),
      todayDateKey,
      habit.target_per_day,
      creationDateKey,
    );
    const scheduled = isHabitScheduledOn(
      parseHabitRuleHistory(habit.rule_history),
      todayDateKey,
      habit.target_per_day,
      creationDateKey,
    );
    const history = await getCompletionHistory(habit.id, 1);
    const currentCount = history.find((row) => row.date_key === todayDateKey)?.count ?? 0;
    const warnings: DraftWarning[] = [];
    if (!scheduled) {
      warnings.push({ code: 'off_day', message: 'This Habit is not scheduled for today.' });
    }
    // Paused/archived habits are not actionable (Area 1 F3): the executor
    // refuses them at confirm time, so the review must refuse readiness here
    // with the same resume-first message instead of promising `ready`.
    const lifecycleMissing = !isActiveHabit(habit)
      ? [
          fieldMissing(
            'lifecycle',
            `"${habit.name}" is ${habit.status === 'archived' ? 'archived' : 'paused'} — resume it before logging.`,
          ),
        ]
      : [];
    const missingFields = [
      ...(dateMissing ? [dateMissing] : []),
      ...staleDay,
      ...(!scheduled
        ? [
            fieldMissing(
              'schedule',
              'This Habit is not scheduled today. The normal UI treats this as a rest day.',
            ),
          ]
        : []),
      ...lifecycleMissing,
    ];
    const blocked =
      !scheduled || dateMissing !== null || lifecycleMissing.length > 0 || staleDay.length > 0;
    return makeReview(draft, {
      reviewedDateKey: todayDateKey,
      status: blocked ? 'needs_input' : 'ready',
      missingFields,
      resolution,
      resolvedEntityId: habit.id,
      title: 'Log Habit Progress',
      subtitle: 'The Habit remains unchanged until confirmation.',
      rows: [
        { label: 'Habit', value: habit.name },
        { label: 'Date', value: todayDateKey },
        { label: 'Current', value: `${currentCount} / ${target}` },
        { label: 'After', value: `${currentCount + 1} / ${target}` },
      ],
      warnings,
      sideEffect:
        currentCount < target && currentCount + 1 >= target
          ? 'Completing today’s target may trigger normal Linked Actions and reminder reconciliation.'
          : 'Normal reminder reconciliation will run after confirmation.',
    });
  }

  if (draft.kind === 'log_workout_routine') {
    const routines = await listRoutines();
    const resolution = selectRoutineResolution(
      resolveWorkoutRoutineReference(draft.fields.routineName, routines, routines),
      routines,
      draft.fields.routineName,
      input.selectedEntityId,
    );
    const completedDate = draft.fields.completedOn ?? todayDateKey;
    const dateMissing =
      completedDate !== todayDateKey
        ? [fieldMissing('completedOn', 'Workout logging uses the current local context.')]
        : [];
    const entity = resolution.status === 'exact' ? resolution.entity : null;
    return resolutionReview(draft, resolution, {
      reviewedDateKey: todayDateKey,
      title: 'Log Workout',
      subtitle: 'The routine log is created only after confirmation.',
      rows: [
        {
          label: 'Routine',
          value: entity?.name ?? draft.fields.routineName ?? 'Needs a routine name',
        },
        { label: 'Date/time', value: 'Current local context' },
      ],
      missingFields: dateMissing,
      sideEffect: 'No exercise, set, weight, or rep details will be invented.',
    });
  }

  if (draft.kind === 'update_goal_progress') {
    const goals = await listGoals();
    const resolution = selectGoalResolution(
      resolveGoalReference(draft.fields.goalTitle, goals, goals),
      goals,
      draft.fields.goalTitle,
      input.selectedEntityId,
    );
    const entity = resolution.status === 'exact' ? resolution.entity : null;
    return resolutionReview(draft, resolution, {
      reviewedDateKey: todayDateKey,
      title: 'Update Goal Progress',
      subtitle: 'The Goal remains unchanged until confirmation.',
      rows: [
        { label: 'Goal', value: entity?.title ?? draft.fields.goalTitle ?? 'Needs a goal title' },
        {
          label: 'Progress',
          value:
            entity === null
              ? `${draft.fields.percent ?? '?'}%`
              : `${entity.progress_percent}% → ${draft.fields.percent}%`,
        },
      ],
      sideEffect: 'Normal Goal completion status reconciliation will run after confirmation.',
    });
  }

  if (draft.kind === 'add_todo_to_daily_plan') {
    const todos = await listTodos();
    const resolution = selectTodoResolution(
      resolveTodoReference(draft.fields.todoTitle, todos, todos),
      todos,
      draft.fields.todoTitle,
      input.selectedEntityId,
    );
    const entity =
      resolution.status === 'exact' || resolution.status === 'already_satisfied'
        ? resolution.entity
        : null;
    const plannedDate = draft.fields.dateKey ?? todayDateKey;
    return resolutionReview(draft, resolution, {
      reviewedDateKey: todayDateKey,
      // A plan add with no `dateKey` typed targeted "today" as previewed; the
      // same click after midnight would land on tomorrow's plan.
      missingFields: [
        ...draft.missingFields.filter((missing) => missing.field !== 'reviewDay'),
        ...staleDayMissingField(draft, todayDateKey),
      ],
      title: 'Add Todo to Daily Plan',
      subtitle: 'The plan remains unchanged until confirmation.',
      rows: [
        { label: 'Todo', value: entity?.title ?? draft.fields.todoTitle ?? 'Needs a Todo title' },
        { label: 'Plan date', value: plannedDate },
      ],
      sideEffect: 'The plan keeps at most three top priorities; existing entries are preserved.',
    });
  }

  return makeReview(draft, {
    reviewedDateKey: todayDateKey,
    status: 'unsupported',
    missingFields: [],
    title: 'Unsupported command',
    subtitle: 'This action is not available in Command Center V2.',
    rows: [],
  });
}
