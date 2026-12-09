import type {
  LinkedActionCalorieLogEffectDefinition,
  LinkedActionEffectAdapterResult,
  LinkedActionEffectPlan,
  LinkedActionHabitEnsureTargetEffectDefinition,
  LinkedActionHabitIncrementEffectDefinition,
  LinkedActionPomodoroLogEffectDefinition,
  LinkedActionReversalAdapterResult,
  LinkedActionWorkoutLogEffectDefinition,
  LinkedActionEventRecord,
  LinkedActionExecutionRecord,
} from '@/core/linked-actions/linkedActions.types';
import { toDateKey } from '@/lib/time';
import { addCalorieEntryFromLinkedAction } from '@/features/calories/calories.data';
import {
  ensureHabitDailyTargetFromLinkedAction,
  incrementHabitFromLinkedAction,
  reverseHabitFromLinkedAction,
} from '@/features/habits/habits.data';
import { logPomodoroSessionFromLinkedAction } from '@/features/pomodoro/pomodoro.data';
import { completeTodoFromLinkedAction } from '@/features/todos/todos.data';
import { logWorkoutFromLinkedAction } from '@/features/workout/workout.data';

export type LinkedActionEffectExecutor = (
  plan: LinkedActionEffectPlan,
) => Promise<LinkedActionEffectAdapterResult>;

/**
 * Local day an effect belongs to, derived from the SOURCE ACTION's instant.
 *
 * `today` means "the day the user acted", not "the day this code happens to
 * run": the startup recovery sweep replays a crashed dispatch at the next
 * launch, which can be a later local day. Resolving `today` against the replay
 * clock would land yesterday's calorie entry, focus session or workout log —
 * and the XP each earns — on tomorrow. `source_date` prefers the persisted day
 * key and falls back to the source instant.
 */
function resolveDateKey(plan: LinkedActionEffectPlan, strategy: 'today' | 'source_date') {
  if (strategy === 'source_date' && plan.sourceEvent.sourceDateKey) {
    return plan.sourceEvent.sourceDateKey;
  }
  const occurredAt = new Date(plan.sourceEvent.occurredAt);
  if (Number.isNaN(occurredAt.getTime())) {
    return toDateKey();
  }
  return toDateKey(occurredAt);
}

/** The source action's instant, used to timestamp produced log rows. */
function sourceOccurredAt(plan: LinkedActionEffectPlan): string {
  const occurredAt = new Date(plan.sourceEvent.occurredAt);
  return Number.isNaN(occurredAt.getTime()) ? new Date().toISOString() : occurredAt.toISOString();
}

export const linkedActionEffectRegistry: Record<string, LinkedActionEffectExecutor> = {
  'todo.complete': async (plan) => {
    const targetId = plan.rule.target.entityId;
    if (!targetId) {
      return { status: 'skipped', reason: 'missing_target_entity' };
    }
    return completeTodoFromLinkedAction(targetId, { executionId: plan.executionId });
  },
  'habit.increment': async (plan) => {
    const targetId = plan.rule.target.entityId;
    if (!targetId) {
      return { status: 'skipped', reason: 'missing_target_entity' };
    }
    const effect = plan.rule.target.effect as LinkedActionHabitIncrementEffectDefinition;
    const rawFocusMinutes =
      plan.sourceEvent.triggerType === 'pomodoro.focus_completed'
        ? plan.sourceEvent.payload?.focusMinutes
        : undefined;
    const focusMinutes =
      typeof rawFocusMinutes === 'number' && Number.isFinite(rawFocusMinutes) && rawFocusMinutes > 0
        ? rawFocusMinutes
        : null;
    const dateKey = resolveDateKey(plan, effect.dateStrategy);
    const result = await incrementHabitFromLinkedAction({
      habitId: targetId,
      amount: effect.amount,
      dateKey,
      executionId: plan.executionId,
      focusMinutes,
    });
    if (result.applied === false) return result;
    return { ...result, creditedDateKey: dateKey };
  },
  'habit.ensure_daily_target': async (plan) => {
    const targetId = plan.rule.target.entityId;
    if (!targetId) {
      return { status: 'skipped', reason: 'missing_target_entity' };
    }
    const effect = plan.rule.target.effect as LinkedActionHabitEnsureTargetEffectDefinition;
    const dateKey = resolveDateKey(plan, effect.dateStrategy);
    const result = await ensureHabitDailyTargetFromLinkedAction({
      habitId: targetId,
      minimumCount: effect.minimumCount,
      dateKey,
      executionId: plan.executionId,
    });
    if (result.applied === false) return result;
    return { ...result, creditedDateKey: dateKey };
  },
  'calorie.log': async (plan) => {
    const effect = plan.rule.target.effect as LinkedActionCalorieLogEffectDefinition;
    if (!plan.plannedProducedEntityId) {
      return { status: 'skipped', reason: 'missing_planned_entity_id' };
    }
    return addCalorieEntryFromLinkedAction({
      id: plan.plannedProducedEntityId,
      foodName: effect.foodName,
      calories: effect.calories,
      protein: effect.protein,
      carbs: effect.carbs,
      fats: effect.fats,
      fiber: effect.fiber,
      mealType: effect.mealType,
      consumedOn: resolveDateKey(plan, effect.dateStrategy),
      executionId: plan.executionId,
    });
  },
  'workout.log': async (plan) => {
    const targetId = plan.rule.target.entityId;
    if (!targetId) {
      return { status: 'skipped', reason: 'missing_target_entity' };
    }
    if (!plan.plannedProducedEntityId) {
      return { status: 'skipped', reason: 'missing_planned_entity_id' };
    }
    const effect = plan.rule.target.effect as LinkedActionWorkoutLogEffectDefinition;
    return logWorkoutFromLinkedAction({
      id: plan.plannedProducedEntityId,
      routineId: targetId,
      notes: effect.notes,
      completedAtIso: sourceOccurredAt(plan),
      executionId: plan.executionId,
    });
  },
  'pomodoro.log': async (plan) => {
    if (!plan.plannedProducedEntityId) {
      return { status: 'skipped', reason: 'missing_planned_entity_id' };
    }
    const effect = plan.rule.target.effect as LinkedActionPomodoroLogEffectDefinition;
    return logPomodoroSessionFromLinkedAction({
      id: plan.plannedProducedEntityId,
      durationSeconds: effect.durationSeconds,
      type: effect.sessionType,
      endedAtIso: sourceOccurredAt(plan),
      executionId: plan.executionId,
    });
  },
};

/**
 * Reconcile a previously applied linked-action execution when its originating
 * source record is undone, reopened, or deleted (M3 Task 3.1).
 *
 * Reverses reversible habit progress (`habit.increment` / `habit.ensure_daily_target`)
 * by subtracting the exact recorded delta (floor 0, hard-delete at 0). Once-per-day
 * produced log rows (`calorie.log`, `workout.log`, `pomodoro.log`) and idempotent
 * `todo.complete` effects stay intact across source untick/retick per the
 * produced-row durability contract.
 */
export async function reverseLinkedActionEffect(
  execution: LinkedActionExecutionRecord,
  sourceEvent: LinkedActionEventRecord,
): Promise<LinkedActionReversalAdapterResult> {
  const creditedDateKey = (execution.noticePayload as { creditedDateKey?: string } | null)
    ?.creditedDateKey;
  const dateKey =
    (typeof creditedDateKey === 'string' && creditedDateKey.length > 0 ? creditedDateKey : null) ??
    sourceEvent.sourceDateKey ??
    (() => {
      const occurred = new Date(sourceEvent.occurredAt);
      return Number.isNaN(occurred.getTime()) ? toDateKey() : toDateKey(occurred);
    })();

  switch (execution.effectType) {
    case 'habit.increment':
    case 'habit.ensure_daily_target': {
      if (!execution.targetEntityId) return { reversed: false };
      const rawFocusMinutes =
        sourceEvent.triggerType === 'pomodoro.focus_completed'
          ? sourceEvent.payload?.focusMinutes
          : undefined;
      const recordedDelta =
        (execution.noticePayload as { appliedDelta?: number } | null)?.appliedDelta ??
        (typeof rawFocusMinutes === 'number' && rawFocusMinutes > 0
          ? Math.round(rawFocusMinutes)
          : 1);
      return reverseHabitFromLinkedAction({
        habitId: execution.targetEntityId,
        delta: Math.max(1, recordedDelta),
        dateKey,
        executionId: execution.id,
      });
    }
    default:
      return { reversed: false };
  }
}
