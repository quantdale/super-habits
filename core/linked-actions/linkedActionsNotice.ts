import type {
  AppNotice,
  LinkedActionsNoticePayload,
} from '@/core/notifications/inAppNotices.types';
import type {
  LinkedActionEffectPlan,
  LinkedActionFeature,
} from '@/core/linked-actions/linkedActions.types';

type CreateLinkedActionsNoticeInput = {
  message: string;
  reason: string;
  source: LinkedActionsNoticePayload['source'];
  target: LinkedActionsNoticePayload['target'];
  destination?: LinkedActionsNoticePayload['destination'];
  onPress?: () => void;
};

function createInAppNoticeId() {
  return `notice_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

const TAB_SECTION_BY_FEATURE = {
  todos: 'todos',
  habits: 'habits',
  calories: 'calories',
  workout: 'workout',
  pomodoro: 'pomodoro',
} as const;

function getLinkedActionFeatureSingularLabel(feature: LinkedActionFeature) {
  switch (feature) {
    case 'todos':
      return 'Task';
    case 'habits':
      return 'Habit';
    case 'calories':
      return 'Nutrition';
    case 'workout':
      return 'Workout';
    case 'pomodoro':
      return 'Focus';
  }
}

function describeLinkedEffectHuman(
  effectType: LinkedActionEffectPlan['rule']['target']['effect']['type'],
  status: 'planned' | 'applied',
  targetLabel: string,
): { headline: string; detail: string } {
  const future = status === 'planned';
  switch (effectType) {
    case 'habit.increment':
      return {
        headline: future
          ? `Will add progress to ${targetLabel}.`
          : `Added progress to ${targetLabel}.`,
        detail: future ? 'will add habit progress' : 'added habit progress',
      };
    case 'habit.ensure_daily_target':
      return {
        headline: future ? `Will check off ${targetLabel}.` : `Checked off ${targetLabel}.`,
        detail: future ? 'will check off your habit for today' : 'checked off your habit for today',
      };
    case 'todo.complete':
      return {
        headline: future ? `Will complete ${targetLabel}.` : `Completed ${targetLabel}.`,
        detail: future ? 'will mark your linked task complete' : 'marked your linked task complete',
      };
    case 'workout.log':
      return {
        headline: future ? `Will log workout ${targetLabel}.` : `Logged workout ${targetLabel}.`,
        detail: future ? 'will record a workout session' : 'recorded a workout session',
      };
    case 'pomodoro.log':
      return {
        headline: future ? `Will log focus session.` : `Logged focus session.`,
        detail: future ? 'will record a focus session' : 'recorded a focus session',
      };
    case 'calorie.log':
      return {
        headline: future ? `Will log ${targetLabel}.` : `Logged ${targetLabel}.`,
        detail: future ? 'will add a nutrition entry' : 'added a nutrition entry',
      };
  }
}

export function createLinkedActionsNotice({
  message,
  reason,
  source,
  target,
  destination,
  onPress,
}: CreateLinkedActionsNoticeInput): AppNotice {
  return {
    id: createInAppNoticeId(),
    createdAt: new Date().toISOString(),
    onPress,
    payload: {
      kind: 'linked-actions',
      message,
      reason,
      source,
      target,
      destination,
    },
  };
}

export function createLinkedActionsNoticeFromPayload(
  payload: LinkedActionsNoticePayload,
  onPress?: () => void,
): AppNotice {
  return {
    id: createInAppNoticeId(),
    createdAt: new Date().toISOString(),
    onPress,
    payload,
  };
}

export function buildLinkedActionsNoticePayload(
  plan: LinkedActionEffectPlan,
  status: 'planned' | 'applied',
  targetLabel?: string | null,
): LinkedActionsNoticePayload {
  const sourceLabel =
    plan.sourceEvent.label ??
    plan.sourceEvent.entityId ??
    getLinkedActionFeatureSingularLabel(plan.rule.source.feature);
  const resolvedTargetLabel =
    targetLabel ??
    plan.rule.target.entityId ??
    plan.plannedProducedEntityId ??
    getLinkedActionFeatureSingularLabel(plan.rule.target.feature);

  if (plan.rule.target.effect.type === 'calorie.log') {
    return {
      kind: 'linked-actions',
      message:
        status === 'planned'
          ? `Linked Actions will log ${resolvedTargetLabel}.`
          : `Linked Actions logged ${resolvedTargetLabel}.`,
      reason:
        status === 'planned'
          ? `${sourceLabel} will add a calorie entry when it completes for the day.`
          : `${sourceLabel} completed for the day and added a calorie entry.`,
      source: {
        feature: plan.rule.source.feature,
        entityType: plan.rule.source.entityType,
        entityId: plan.sourceEvent.entityId ?? undefined,
        label: sourceLabel,
      },
      target: {
        feature: plan.rule.target.feature,
        entityType: plan.rule.target.entityType,
        entityId: plan.rule.target.entityId ?? plan.plannedProducedEntityId ?? undefined,
        label: resolvedTargetLabel,
      },
      destination: {
        kind: 'linked-actions-target',
        section: TAB_SECTION_BY_FEATURE[plan.rule.target.feature],
        feature: plan.rule.target.feature,
        entityType: plan.rule.target.entityType,
        entityId: plan.rule.target.entityId ?? plan.plannedProducedEntityId ?? undefined,
        label: resolvedTargetLabel,
      },
    };
  }

  const human = describeLinkedEffectHuman(
    plan.rule.target.effect.type,
    status,
    resolvedTargetLabel,
  );

  return {
    kind: 'linked-actions',
    message: human.headline,
    reason: `${sourceLabel} ${human.detail}.`,
    source: {
      feature: plan.rule.source.feature,
      entityType: plan.rule.source.entityType,
      entityId: plan.sourceEvent.entityId ?? undefined,
      label: sourceLabel,
    },
    target: {
      feature: plan.rule.target.feature,
      entityType: plan.rule.target.entityType,
      entityId: plan.rule.target.entityId ?? plan.plannedProducedEntityId ?? undefined,
      label: resolvedTargetLabel,
    },
    destination: {
      kind: 'linked-actions-target',
      section: TAB_SECTION_BY_FEATURE[plan.rule.target.feature],
      feature: plan.rule.target.feature,
      entityType: plan.rule.target.entityType,
      entityId: plan.rule.target.entityId ?? plan.plannedProducedEntityId ?? undefined,
      label: resolvedTargetLabel,
    },
  };
}
