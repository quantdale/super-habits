import { emitSectionRefresh } from '@/core/notifications/sectionRefreshBus';
import {
  listLinkedActionRulesForSourceEntity,
  replaceLinkedActionRulesForSourceEntity,
} from '@/core/linked-actions/linkedActions.data';
import type {
  LinkedActionFeature,
  LinkedActionSourceEntityType,
  LinkedActionTriggerType,
} from '@/core/linked-actions/linkedActions.types';
import { addCalorieEntry, deleteCalorieEntry } from '@/features/calories/calories.data';
import type { MealType } from '@/features/calories/types';
import {
  addHabit,
  decrementHabit,
  incrementHabit,
  listHabits,
  updateHabit,
} from '@/features/habits/habits.data';
import { DEFAULT_HABIT_COLOR, DEFAULT_HABIT_ICON } from '@/features/habits/habitPresets';
import type { HabitCategory, HabitIcon, HabitWeekday } from '@/features/habits/types';
import {
  addTodo,
  completeTodo,
  listTodos,
  removeTodo,
  setTodoCompletionState,
  updateTodo,
} from '@/features/todos/todos.data';
import type { TodoPriority } from '@/features/todos/types';
import {
  addExercise,
  addRoutine,
  addSet,
  listExercises,
  listRoutines,
  listSets,
  updateSetPrescription,
} from '@/features/workout/workout.data';
import type { FocusStartResult } from '@/features/command/command.executor';
import { createId } from '@/lib/id';
import { toDateKey } from '@/lib/time';
import type { ProposedActionItem, UndoDescriptor } from './cardSchemas';
import type { AppSection } from '@/core/providers/navigationContext';

/**
 * App-owned hybrid permission, confirmation, batch-safety & undo engine (M4 Amendment B).
 *
 * Guarantees:
 * - Client-generated `executionToken` (never model-controlled) prevents duplicate
 *   execution on double-tap or retry.
 * - Revalidates target record state (`expectedStateHash`) at confirmation time
 *   and rejects stale confirmations cleanly without mutating.
 * - Multi-action batches track per-item completion; on partial failure, retrying
 *   the batch executes ONLY previously failed/pending items and never duplicates
 *   already-succeeded items.
 * - Emits `emitSectionRefresh(...)` so Today and mounted sections update immediately.
 */

export type BatchExecutionContext = {
  startFocusSession?: (durationMinutes: number) => Promise<FocusStartResult>;
};

export type ExecutedItemOutcome = {
  itemId: string;
  status: 'succeeded' | 'failed' | 'skipped';
  summary: string;
  section?: AppSection;
  undo?: UndoDescriptor;
  errorMessage?: string;
};

export type BatchExecutionResult =
  | {
      status: 'completed';
      outcomes: ExecutedItemOutcome[];
      summary: string;
    }
  | {
      status: 'partial_failure';
      outcomes: ExecutedItemOutcome[];
      summary: string;
    }
  | {
      status: 'already_executed';
      summary: string;
    }
  | {
      status: 'stale';
      summary: string;
    };

type TokenLedgerEntry = {
  inFlight: boolean;
  fullyCompleted: boolean;
  completedItemIds: Set<string>;
};

const tokenLedger = new Map<string, TokenLedgerEntry>();

/** Test-only reset for in-memory token ledger. */
export function resetAssistantExecutionLedgerForTest(): void {
  tokenLedger.clear();
}

export function createExecutionToken(): string {
  return createId('aitok');
}

export async function computeTargetStateHash(item: ProposedActionItem): Promise<string> {
  const payload = item.payload;
  switch (item.kind) {
    case 'complete_todo':
    case 'edit_todo':
    case 'reschedule_todo': {
      const todoId = typeof payload.todoId === 'string' ? payload.todoId : '';
      if (!todoId) return 'todo:none';
      const todos = await listTodos();
      const target = todos.find((t) => t.id === todoId && !t.deleted_at);
      if (!target) return `todo:${todoId}:missing`;
      return `todo:${target.id}:${target.completed}:${target.title}:${target.due_date ?? ''}:${target.priority}:${target.updated_at}`;
    }
    case 'log_habit_progress':
    case 'edit_habit_schedule': {
      const habitId = typeof payload.habitId === 'string' ? payload.habitId : '';
      if (!habitId) return 'habit:none';
      const habits = await listHabits();
      const target = habits.find((h) => h.id === habitId && !h.deleted_at);
      if (!target) return `habit:${habitId}:missing`;
      return `habit:${target.id}:${target.name}:${target.target_per_day}:${target.reminder_time ?? ''}:${target.updated_at}`;
    }
    case 'add_workout_exercises': {
      const routineId = typeof payload.routineId === 'string' ? payload.routineId : '';
      if (!routineId) return 'routine:none';
      const routines = await listRoutines();
      const target = routines.find((r) => r.id === routineId && !r.deleted_at);
      if (!target) return `routine:${routineId}:missing`;
      return `routine:${target.id}:${target.updated_at}`;
    }
    case 'modify_workout_sets': {
      const exerciseId = typeof payload.exerciseId === 'string' ? payload.exerciseId : '';
      if (!exerciseId) return 'exercise:none';
      const sets = await listSets(exerciseId);
      return `exercise:${exerciseId}:sets:${sets.length}:${sets.map((s) => `${s.id}:${s.updated_at}`).join(',')}`;
    }
    default:
      return `${item.kind}:stateless`;
  }
}

function asStr(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

async function executeSingleItem(
  item: ProposedActionItem,
  ctx: BatchExecutionContext,
  createdRefs: Map<string, string>,
): Promise<ExecutedItemOutcome> {
  const p = item.payload;
  try {
    switch (item.kind) {
      case 'create_todo': {
        const title = asStr(p.title).trim();
        if (!title) throw new Error('Task title is required.');
        const notes = typeof p.notes === 'string' ? p.notes.trim() : '';
        const dueDate =
          typeof p.dueDate === 'string' && p.dueDate.trim().length > 0 ? p.dueDate.trim() : null;
        const priority =
          p.priority === 'low' || p.priority === 'high' || p.priority === 'normal'
            ? (p.priority as TodoPriority)
            : 'normal';
        const todoId = await addTodo({ title, notes, dueDate, priority });
        if (typeof p.refKey === 'string') createdRefs.set(p.refKey, todoId);
        emitSectionRefresh(['todos']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          summary: `Created task "${title}"${dueDate ? ` (due ${dueDate})` : ''}.`,
          section: 'todos',
          undo: { kind: 'delete_todo', todoId },
        };
      }
      case 'complete_todo': {
        const todoId = asStr(p.todoId).trim();
        if (!todoId) throw new Error('Task ID is required.');
        await completeTodo(todoId);
        emitSectionRefresh(['todos']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          summary: `Completed task "${asStr(p.title, todoId)}".`,
          section: 'todos',
          undo: { kind: 'uncomplete_todo', todoId },
        };
      }
      case 'edit_todo':
      case 'reschedule_todo': {
        const todoId = asStr(p.todoId).trim();
        if (!todoId) throw new Error('Task ID is required.');
        await updateTodo(todoId, {
          ...(typeof p.title === 'string' && p.title.trim() ? { title: p.title.trim() } : {}),
          ...(typeof p.notes === 'string' ? { notes: p.notes } : {}),
          ...(p.dueDate !== undefined
            ? {
                dueDate:
                  typeof p.dueDate === 'string' && p.dueDate.trim() ? p.dueDate.trim() : null,
              }
            : {}),
          ...(p.priority === 'low' || p.priority === 'normal' || p.priority === 'high'
            ? { priority: p.priority as TodoPriority }
            : {}),
        });
        emitSectionRefresh(['todos']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          summary:
            item.kind === 'reschedule_todo'
              ? `Rescheduled task to ${asStr(p.dueDate, 'no due date')}.`
              : `Updated task "${asStr(p.title, todoId)}".`,
          section: 'todos',
        };
      }
      case 'create_habit': {
        const name = asStr(p.name).trim();
        if (!name) throw new Error('Habit name is required.');
        const targetPerDay =
          typeof p.targetPerDay === 'number' &&
          Number.isFinite(p.targetPerDay) &&
          p.targetPerDay >= 1
            ? Math.round(p.targetPerDay)
            : 1;
        const category: HabitCategory =
          p.category === 'morning' || p.category === 'evening' ? p.category : 'anytime';
        const unit = typeof p.unit === 'string' && p.unit.trim() ? p.unit.trim() : null;
        const weekdays = Array.isArray(p.weekdays)
          ? p.weekdays.filter((d): d is HabitWeekday => typeof d === 'number')
          : undefined;
        const habitId = await addHabit(
          name,
          targetPerDay,
          category,
          typeof p.icon === 'string' ? (p.icon as HabitIcon) : DEFAULT_HABIT_ICON,
          typeof p.color === 'string' ? p.color : DEFAULT_HABIT_COLOR,
          weekdays,
          undefined,
          undefined,
          unit,
        );
        if (typeof p.refKey === 'string') createdRefs.set(p.refKey, habitId);
        emitSectionRefresh(['habits']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          summary: `Created habit "${name}" (${targetPerDay}${unit ? ` ${unit}` : ''}/day).`,
          section: 'habits',
        };
      }
      case 'log_habit_progress': {
        const habitId = asStr(p.habitId).trim();
        if (!habitId) throw new Error('Habit ID is required.');
        const dateKey =
          typeof p.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.dateKey)
            ? p.dateKey
            : toDateKey();
        const count =
          typeof p.delta === 'number' && Number.isFinite(p.delta) && p.delta >= 1
            ? Math.min(20, Math.round(p.delta))
            : 1;
        for (let i = 0; i < count; i += 1) {
          await incrementHabit(habitId, dateKey);
        }
        emitSectionRefresh(['habits']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          summary: `Logged +${count} for habit "${asStr(p.habitName, habitId)}".`,
          section: 'habits',
          undo: { kind: 'reverse_habit_increment', habitId, dateKey, delta: count },
        };
      }
      case 'edit_habit_schedule': {
        const habitId = asStr(p.habitId).trim();
        if (!habitId) throw new Error('Habit ID is required.');
        const habits = await listHabits();
        const existing = habits.find((h) => h.id === habitId && !h.deleted_at);
        if (!existing) throw new Error('Habit no longer exists.');
        const nextName =
          typeof p.name === 'string' && p.name.trim() ? p.name.trim() : existing.name;
        const nextTarget =
          typeof p.targetPerDay === 'number' && p.targetPerDay >= 1
            ? Math.round(p.targetPerDay)
            : existing.target_per_day;
        const nextCategory: HabitCategory =
          p.category === 'morning' || p.category === 'evening' || p.category === 'anytime'
            ? p.category
            : existing.category;
        const nextWeekdays = Array.isArray(p.weekdays)
          ? p.weekdays.filter((d): d is HabitWeekday => typeof d === 'number')
          : undefined;
        await updateHabit(habitId, {
          name: nextName,
          targetPerDay: nextTarget,
          category: nextCategory,
          weekdays: nextWeekdays,
          reminderTime:
            p.reminderTime !== undefined
              ? typeof p.reminderTime === 'string'
                ? p.reminderTime
                : null
              : existing.reminder_time,
        });
        emitSectionRefresh(['habits']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          summary: `Updated schedule for "${nextName}".`,
          section: 'habits',
        };
      }
      case 'create_workout_routine': {
        const name = asStr(p.name).trim();
        if (!name) throw new Error('Routine name is required.');
        const description = typeof p.description === 'string' ? p.description.trim() : '';
        const beforeIds = new Set((await listRoutines()).map((r) => r.id));
        await addRoutine(name, description);
        const createdRoutine = (await listRoutines()).find((r) => !beforeIds.has(r.id));
        if (!createdRoutine) throw new Error('Failed to locate newly created routine.');
        const routineId = createdRoutine.id;
        if (typeof p.refKey === 'string') createdRefs.set(p.refKey, routineId);
        const exercises = Array.isArray(p.exercises)
          ? (p.exercises as Record<string, unknown>[])
          : [];
        for (let i = 0; i < exercises.length; i += 1) {
          const ex = exercises[i];
          const exName = asStr(ex.name).trim();
          if (!exName) continue;
          const exerciseId = await addExercise({
            routineId,
            name: exName,
            sortOrder: i + 1,
          });
          const setsCount =
            typeof ex.sets === 'number' && ex.sets >= 1 ? Math.min(10, Math.round(ex.sets)) : 3;
          const reps = typeof ex.reps === 'number' && ex.reps >= 1 ? Math.round(ex.reps) : 10;
          const load = typeof ex.load === 'number' && ex.load >= 0 ? ex.load : 0;
          for (let s = 0; s < setsCount; s += 1) {
            await addSet({
              exerciseId,
              activeSeconds: 45,
              restSeconds: 60,
              targetRepsMin: reps,
              targetRepsMax: reps,
              targetLoad: load,
            });
          }
        }
        emitSectionRefresh(['workout']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          summary: `Created workout routine "${name}"${exercises.length > 0 ? ` with ${exercises.length} exercises` : ''}.`,
          section: 'workout',
        };
      }
      case 'add_workout_exercises': {
        const rawRoutineId = asStr(p.routineId).trim();
        const routineId = createdRefs.get(rawRoutineId) ?? rawRoutineId;
        if (!routineId) throw new Error('Routine ID is required.');
        const existingExercises = await listExercises(routineId);
        const exercises = Array.isArray(p.exercises)
          ? (p.exercises as Record<string, unknown>[])
          : [];
        if (exercises.length === 0) throw new Error('At least one exercise is required.');
        let added = 0;
        for (let i = 0; i < exercises.length; i += 1) {
          const ex = exercises[i];
          const exName = asStr(ex.name).trim();
          if (!exName) continue;
          const exerciseId = await addExercise({
            routineId,
            name: exName,
            sortOrder: existingExercises.length + i + 1,
          });
          const setsCount =
            typeof ex.sets === 'number' && ex.sets >= 1 ? Math.min(10, Math.round(ex.sets)) : 3;
          const reps = typeof ex.reps === 'number' && ex.reps >= 1 ? Math.round(ex.reps) : 10;
          const load = typeof ex.load === 'number' && ex.load >= 0 ? ex.load : 0;
          for (let s = 0; s < setsCount; s += 1) {
            await addSet({
              exerciseId,
              activeSeconds: 45,
              restSeconds: 60,
              targetRepsMin: reps,
              targetRepsMax: reps,
              targetLoad: load,
            });
          }
          added += 1;
        }
        emitSectionRefresh(['workout']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          summary: `Added ${added} exercise${added === 1 ? '' : 's'} to routine.`,
          section: 'workout',
        };
      }
      case 'modify_workout_sets': {
        const exerciseId = asStr(p.exerciseId).trim();
        if (!exerciseId) throw new Error('Exercise ID is required.');
        const sets = await listSets(exerciseId);
        if (sets.length === 0) throw new Error('No sets found for this exercise.');
        const targetReps =
          typeof p.reps === 'number' && p.reps >= 1 ? Math.round(p.reps) : undefined;
        const targetLoad = typeof p.load === 'number' && p.load >= 0 ? p.load : undefined;
        const restSeconds =
          typeof p.restSeconds === 'number' && p.restSeconds >= 0
            ? Math.round(p.restSeconds)
            : undefined;
        for (const setRow of sets) {
          await updateSetPrescription(setRow.id, {
            ...(targetReps !== undefined
              ? { targetRepsMin: targetReps, targetRepsMax: targetReps }
              : {}),
            ...(targetLoad !== undefined ? { targetLoad } : {}),
            ...(restSeconds !== undefined ? { restSeconds } : {}),
          });
        }
        emitSectionRefresh(['workout']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          summary: `Updated ${sets.length} set${sets.length === 1 ? '' : 's'}.`,
          section: 'workout',
        };
      }
      case 'start_focus_session': {
        const durationMinutes =
          typeof p.durationMinutes === 'number' &&
          p.durationMinutes >= 1 &&
          p.durationMinutes <= 180
            ? Math.round(p.durationMinutes)
            : 25;
        if (!ctx.startFocusSession) {
          throw new Error('Open the Focus timer to start a live focus session.');
        }
        const res = await ctx.startFocusSession(durationMinutes);
        if (res.outcome === 'conflict' || res.outcome === 'failed') {
          throw new Error(res.message);
        }
        emitSectionRefresh(['pomodoro']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          summary: `Started a ${durationMinutes}-minute focus session.`,
          section: 'pomodoro',
        };
      }
      case 'log_nutrition_entry': {
        const foodName = asStr(p.foodName).trim();
        if (!foodName) throw new Error('Food name is required.');
        const calories =
          typeof p.calories === 'number' && Number.isFinite(p.calories) && p.calories >= 0
            ? Math.round(p.calories)
            : 0;
        const protein = typeof p.protein === 'number' && Number.isFinite(p.protein) ? p.protein : 0;
        const carbs = typeof p.carbs === 'number' && Number.isFinite(p.carbs) ? p.carbs : 0;
        const fats = typeof p.fats === 'number' && Number.isFinite(p.fats) ? p.fats : 0;
        const fiber = typeof p.fiber === 'number' && Number.isFinite(p.fiber) ? p.fiber : 0;
        const mealType: MealType =
          p.mealType === 'breakfast' ||
          p.mealType === 'lunch' ||
          p.mealType === 'dinner' ||
          p.mealType === 'snack'
            ? p.mealType
            : 'snack';
        const consumedOn =
          typeof p.consumedOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.consumedOn)
            ? p.consumedOn
            : toDateKey();
        const entryId = await addCalorieEntry({
          foodName,
          calories,
          protein,
          carbs,
          fats,
          fiber,
          mealType,
          consumedOn,
        });
        emitSectionRefresh(['calories']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          summary: `Logged ${foodName} (${calories} kcal, ${mealType}).`,
          section: 'calories',
          undo: { kind: 'delete_calorie_entry', entryId },
        };
      }
      case 'create_linked_action': {
        const sourceFeature = p.sourceFeature as LinkedActionFeature;
        const sourceEntityType = p.sourceEntityType as LinkedActionSourceEntityType;
        const rawSourceId = asStr(p.sourceEntityId).trim();
        const sourceEntityId = createdRefs.get(rawSourceId) ?? rawSourceId;
        const triggerType = p.triggerType as LinkedActionTriggerType;
        const targetFeature = p.targetFeature as LinkedActionFeature;
        const rawTargetId = asStr(p.targetEntityId).trim();
        const targetEntityId = createdRefs.get(rawTargetId) ?? rawTargetId;
        if (!sourceEntityId || !targetEntityId) {
          throw new Error('Both source and target items must exist before creating a link.');
        }
        const existingRules = await listLinkedActionRulesForSourceEntity({
          feature: sourceFeature,
          entityType: sourceEntityType,
          entityId: sourceEntityId,
        });
        const existingSupported = existingRules.filter(
          (r): r is Extract<typeof r, { isUnsupported: false }> => !r.isUnsupported,
        );
        const isHabitTarget = targetFeature === 'habits';
        await replaceLinkedActionRulesForSourceEntity({
          feature: sourceFeature,
          entityType: sourceEntityType,
          entityId: sourceEntityId,
          rules: [
            ...existingSupported.map((r) => ({
              id: r.id,
              triggerType: r.source.triggerType,
              target: r.target,
              status: r.status,
            })),
            {
              triggerType,
              target: isHabitTarget
                ? {
                    feature: 'habits',
                    entityType: 'habit',
                    entityId: targetEntityId,
                    effect: {
                      kind: 'progress',
                      type: 'habit.increment',
                      amount: 1,
                      dateStrategy: 'source_date',
                    },
                  }
                : {
                    feature: 'todos',
                    entityType: 'todo',
                    entityId: targetEntityId,
                    effect: {
                      kind: 'binary',
                      type: 'todo.complete',
                    },
                  },
              status: 'active',
            },
          ],
        });
        emitSectionRefresh(['overview']);
        return {
          itemId: item.itemId,
          status: 'succeeded',
          summary: `Created link: ${item.summary}`,
          section: 'overview',
        };
      }
      default:
        throw new Error(`Unsupported action kind: ${String(item.kind)}`);
    }
  } catch (err) {
    return {
      itemId: item.itemId,
      status: 'failed',
      summary: item.title,
      errorMessage: err instanceof Error ? err.message : 'Action failed.',
    };
  }
}

/**
 * Executes a confirmed single action or multi-action batch with:
 * - Duplicate-execution guard (`executionToken`)
 * - Stale-confirmation state revalidation (`expectedStateHash`)
 * - Partial-failure & safe retry (skips already-succeeded items on retry)
 */
export async function executeConfirmedBatch(input: {
  executionToken: string;
  items: (ProposedActionItem & { status?: 'pending' | 'succeeded' | 'failed' | 'skipped' })[];
  isRetryOfPartialFailure?: boolean;
  context?: BatchExecutionContext;
}): Promise<BatchExecutionResult> {
  const existing = tokenLedger.get(input.executionToken);
  if (existing?.inFlight) {
    return {
      status: 'already_executed',
      summary: 'This confirmation is already running.',
    };
  }
  if (existing?.fullyCompleted) {
    return {
      status: 'already_executed',
      summary: 'This confirmation was already applied.',
    };
  }
  if (existing && !input.isRetryOfPartialFailure) {
    return {
      status: 'already_executed',
      summary: 'This confirmation was already processed. Use Retry failed items if needed.',
    };
  }

  // Reconstruct already-completed item IDs from durable card state so retrying
  // a persisted partial-failure batch after a page reload never re-executes
  // previously succeeded items even when the in-memory token ledger is empty.
  const persistedCompletedIds = new Set<string>(
    input.items
      .filter((item) => item.status === 'succeeded' || item.status === 'skipped')
      .map((item) => item.itemId),
  );
  if (!existing && input.items.length > 0 && persistedCompletedIds.size === input.items.length) {
    return {
      status: 'already_executed',
      summary: 'This confirmation was already applied.',
    };
  }

  const entry: TokenLedgerEntry = existing ?? {
    inFlight: false,
    fullyCompleted: false,
    completedItemIds: persistedCompletedIds,
  };
  for (const completedId of persistedCompletedIds) {
    entry.completedItemIds.add(completedId);
  }

  // Revalidate target state hashes before mutating (reject stale confirmations).
  for (const item of input.items) {
    if (entry.completedItemIds.has(item.itemId)) continue;
    if (item.expectedStateHash) {
      const currentHash = await computeTargetStateHash(item);
      if (currentHash !== item.expectedStateHash) {
        return {
          status: 'stale',
          summary: `"${item.title}" changed since this preview was created. Ask the assistant to refresh the preview before confirming.`,
        };
      }
    }
  }

  entry.inFlight = true;
  tokenLedger.set(input.executionToken, entry);

  const outcomes: ExecutedItemOutcome[] = [];
  const createdRefs = new Map<string, string>();
  const ctx = input.context ?? {};

  try {
    for (const item of input.items) {
      if (entry.completedItemIds.has(item.itemId)) {
        outcomes.push({
          itemId: item.itemId,
          status: 'skipped',
          summary: `Already applied: ${item.title}`,
        });
        continue;
      }
      const outcome = await executeSingleItem(item, ctx, createdRefs);
      outcomes.push(outcome);
      if (outcome.status === 'succeeded') {
        entry.completedItemIds.add(item.itemId);
      }
    }

    const failed = outcomes.filter((o) => o.status === 'failed');
    if (failed.length === 0) {
      entry.fullyCompleted = true;
      const summary = outcomes
        .filter((o) => o.status === 'succeeded')
        .map((o) => o.summary)
        .join(' ');
      return {
        status: 'completed',
        outcomes,
        summary: summary || 'Completed.',
      };
    }

    const succeededCount = outcomes.filter((o) => o.status === 'succeeded').length;
    return {
      status: 'partial_failure',
      outcomes,
      summary: `${succeededCount} of ${input.items.length} actions succeeded; ${failed.length} failed. You can retry only the failed items safely.`,
    };
  } finally {
    entry.inFlight = false;
  }
}

export async function executeAssistantUndo(
  undo: UndoDescriptor,
): Promise<{ ok: true; message: string } | { ok: false; message: string }> {
  try {
    switch (undo.kind) {
      case 'delete_todo':
        await removeTodo(undo.todoId);
        emitSectionRefresh(['todos']);
        return { ok: true, message: 'Undid task creation.' };
      case 'uncomplete_todo':
        await setTodoCompletionState(undo.todoId, 0);
        emitSectionRefresh(['todos']);
        return { ok: true, message: 'Marked task incomplete again.' };
      case 'reverse_habit_increment':
        for (let i = 0; i < undo.delta; i += 1) {
          await decrementHabit(undo.habitId, undo.dateKey);
        }
        emitSectionRefresh(['habits']);
        return { ok: true, message: 'Reverted habit progress.' };
      case 'delete_calorie_entry':
        await deleteCalorieEntry(undo.entryId);
        emitSectionRefresh(['calories']);
        return { ok: true, message: 'Removed logged nutrition entry.' };
      default:
        return { ok: false, message: 'Undo is not available for this action.' };
    }
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Unable to undo this action.',
    };
  }
}
