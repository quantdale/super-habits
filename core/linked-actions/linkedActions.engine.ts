import { createId } from '@/lib/id';
import {
  createLinkedActionEvent,
  createLinkedActionExecution,
  claimLinkedActionExecution,
  getAppliedHabitIncrementExecution,
  getAppliedProducedRowExecution,
  getLinkedActionEvent,
  getLinkedActionExecutionByChainFingerprint,
  getLinkedActionExecutionByRuleAndSourceEvent,
  isLinkedActionEventSourceLiveForDispatch,
  isSingleProducedRowEffectType,
  listAppliedExecutionsForSource,
  listMatchingLinkedActionRules,
  updateLinkedActionExecution,
} from '@/core/linked-actions/linkedActions.data';
import {
  linkedActionEffectRegistry,
  reverseLinkedActionEffect,
  type LinkedActionEffectExecutor,
} from '@/core/linked-actions/linkedActions.effects';
import { emitInAppNotice } from '@/core/notifications/inAppNoticeBus';
import { emitSectionRefresh } from '@/core/notifications/sectionRefreshBus';
import {
  buildLinkedActionsNoticePayload,
  createLinkedActionsNoticeFromPayload,
} from '@/core/linked-actions/linkedActionsNotice';
import {
  isAllowedLinkedActionSourceEntity,
  isAllowedLinkedActionTrigger,
  isSupportedLinkedActionRule,
  serializeLinkedActionEffectPayload,
  type LinkedActionEffectPlan,
  type LinkedActionEffectResult,
  type LinkedActionEventRecord,
  type LinkedActionExecutionRecord,
  type LinkedActionOriginMetadata,
  type LinkedActionProcessMode,
  type LinkedActionProcessResult,
  type LinkedActionRuleDefinition,
  type LinkedActionSupportedRuleDefinition,
  type LinkedActionSourceAction,
  type LinkedActionSourceActionInput,
} from '@/core/linked-actions/linkedActions.types';
import type {
  AppNotice,
  LinkedActionsNoticePayload,
} from '@/core/notifications/inAppNotices.types';

type LinkedActionsEngineOptions = {
  effectRegistry?: Partial<Record<string, LinkedActionEffectExecutor>>;
  onNotice?: (notice: AppNotice) => void | Promise<void>;
  /** Deterministic fault hooks used by recovery tests and diagnostics. */
  beforeEffect?: (executionId: string, plan: LinkedActionEffectPlan) => void | Promise<void>;
  afterEffectBeforeFinalize?: (
    executionId: string,
    plan: LinkedActionEffectPlan,
  ) => void | Promise<void>;
};

export class LinkedActionCrashError extends Error {
  constructor(message = 'Simulated process crash') {
    super(message);
    this.name = 'LinkedActionCrashError';
  }
}

const EXECUTION_STALE_AFTER_MS = 5 * 60 * 1000;

function getEventCancelledReason(event: LinkedActionEventRecord): string | null {
  const reason = event.payload?._cancelledReason;
  return typeof reason === 'string' && reason.length > 0 ? reason : null;
}

function isSourceCancelledExecution(execution: LinkedActionExecutionRecord): boolean {
  return (
    execution.status === 'skipped' &&
    typeof execution.errorMessage === 'string' &&
    execution.errorMessage.startsWith('source_')
  );
}

function buildSourceCancelledResult(
  plan: LinkedActionEffectPlan,
  executionId: string | null,
  reason: string,
): LinkedActionEffectResult {
  return {
    executionId,
    ruleId: plan.rule.id,
    status: 'skipped',
    effectType: plan.rule.target.effect.type,
    effectFingerprint: plan.effectFingerprint,
    targetFeature: plan.rule.target.feature,
    targetEntityType: plan.rule.target.entityType,
    targetEntityId: plan.rule.target.entityId,
    producedEntityType: null,
    producedEntityId: null,
    reason,
    errorMessage: null,
    notice: null,
    noticePreview: null,
  };
}

function executionIsTerminal(execution: LinkedActionExecutionRecord): boolean {
  return (
    execution.status === 'applied' ||
    execution.status === 'skipped' ||
    execution.status === 'reversed'
  );
}

function staleExecutionCutoff(): string {
  return new Date(Date.now() - EXECUTION_STALE_AFTER_MS).toISOString();
}

function inferProducedEntityPlan(
  rule: LinkedActionSupportedRuleDefinition,
): Pick<LinkedActionEffectPlan, 'plannedProducedEntityType' | 'plannedProducedEntityId'> {
  switch (rule.target.effect.type) {
    case 'calorie.log':
      return {
        plannedProducedEntityType: 'calorie_log',
        plannedProducedEntityId: createId('cal'),
      };
    case 'workout.log':
      return {
        plannedProducedEntityType: 'workout_log',
        plannedProducedEntityId: createId('wrk'),
      };
    case 'pomodoro.log':
      return {
        plannedProducedEntityType: 'pomodoro_session',
        plannedProducedEntityId: createId('pom'),
      };
    default:
      return {
        plannedProducedEntityType: null,
        plannedProducedEntityId: null,
      };
  }
}

function buildEffectFingerprint(rule: LinkedActionSupportedRuleDefinition) {
  return [
    rule.id,
    rule.target.feature,
    rule.target.entityType,
    rule.target.entityId ?? 'none',
    rule.target.effect.type,
    serializeLinkedActionEffectPayload(rule.target.effect),
  ].join('|');
}

function normalizeOrigin(
  origin: LinkedActionSourceActionInput['origin'],
): LinkedActionOriginMetadata {
  return {
    originKind: origin?.originKind ?? 'user',
    originRuleId: origin?.originRuleId ?? null,
    originEventId: origin?.originEventId ?? null,
  };
}

function normalizeSourceAction(input: LinkedActionSourceActionInput): LinkedActionSourceAction {
  if (!isAllowedLinkedActionSourceEntity(input.feature, input.entityType)) {
    throw new Error(
      `Source entity type ${input.entityType} is not allowed for feature ${input.feature}`,
    );
  }
  if (!isAllowedLinkedActionTrigger(input.entityType, input.triggerType)) {
    throw new Error(
      `Trigger ${input.triggerType} is not allowed for source entity ${input.entityType}`,
    );
  }

  const eventId = input.eventId ?? createId('levt');
  const origin = normalizeOrigin(input.origin);
  const chainId = input.chain?.chainId ?? createId('lchain');
  const rootEventId = input.chain?.rootEventId ?? eventId;
  const parentEventId = input.chain?.parentEventId ?? origin.originEventId ?? null;
  const depth = input.chain?.depth ?? (origin.originKind === 'linked_action' ? 1 : 0);
  const occurredAt = input.occurredAt ?? new Date().toISOString();

  return {
    eventId,
    feature: input.feature,
    entityType: input.entityType,
    entityId: input.entityId,
    triggerType: input.triggerType,
    sourceRecordId: input.sourceRecordId ?? null,
    sourceDateKey: input.sourceDateKey ?? null,
    occurredAt,
    recordedAt: input.recordedAt ?? new Date().toISOString(),
    label: input.label ?? null,
    payload: input.payload ?? {},
    origin,
    chain: {
      chainId,
      rootEventId,
      parentEventId,
      depth,
    },
  };
}

async function findPriorAppliedExecutionForProducedRowEffect(
  plan: LinkedActionEffectPlan,
): Promise<LinkedActionExecutionRecord | null> {
  const effectType = plan.rule.target.effect.type;
  // Only effects that mint a fresh row per application are re-entry-guarded
  // here; binary/target-state effects are idempotent by target and a prior
  // produced-row receipt for this rule must never satisfy them (a rule can be
  // edited in place, keeping its id while its effect type changes).
  if (!isSingleProducedRowEffectType(effectType)) {
    return null;
  }

  const sourceEvent = plan.sourceEvent;
  if (!sourceEvent.entityId || !sourceEvent.sourceDateKey) {
    return null;
  }

  return getAppliedProducedRowExecution(
    plan.rule.id,
    effectType,
    sourceEvent.feature,
    sourceEvent.entityType,
    sourceEvent.entityId,
    sourceEvent.triggerType,
    sourceEvent.sourceDateKey,
  );
}

async function findPriorAppliedExecutionForStableSourceIdentity(
  plan: LinkedActionEffectPlan,
): Promise<LinkedActionExecutionRecord | null> {
  if (plan.rule.target.effect.type !== 'habit.increment') {
    return null;
  }

  const sourceEvent = plan.sourceEvent;
  if (!sourceEvent.entityId || !sourceEvent.sourceDateKey) {
    return null;
  }

  return getAppliedHabitIncrementExecution(
    plan.rule.id,
    sourceEvent.feature,
    sourceEvent.entityType,
    sourceEvent.entityId,
    sourceEvent.triggerType,
    sourceEvent.sourceDateKey,
    sourceEvent.sourceRecordId,
  );
}

function isSelfTargetNoop(plan: LinkedActionEffectPlan): boolean {
  if (plan.rule.target.effect.type !== 'todo.complete') {
    return false;
  }

  return (
    plan.sourceEvent.feature === 'todos' &&
    plan.sourceEvent.entityType === 'todo' &&
    Boolean(plan.sourceEvent.entityId) &&
    plan.sourceEvent.entityId === plan.rule.target.entityId
  );
}

function buildPlan(
  sourceEvent: LinkedActionSourceAction,
  rule: LinkedActionSupportedRuleDefinition,
): LinkedActionEffectPlan {
  const produced = inferProducedEntityPlan(rule);
  const plan: LinkedActionEffectPlan = {
    sourceEvent,
    rule,
    chain: sourceEvent.chain,
    origin: sourceEvent.origin,
    effectFingerprint: buildEffectFingerprint(rule),
    plannedProducedEntityType: produced.plannedProducedEntityType,
    plannedProducedEntityId: produced.plannedProducedEntityId,
    noticePreview: null,
  };

  return {
    ...plan,
    noticePreview: buildLinkedActionsNoticePayload(plan, 'planned'),
  };
}

function buildUnsupportedRuleEffectFingerprint(rule: LinkedActionRuleDefinition) {
  return [
    rule.id,
    rule.rawTargetFeature,
    rule.rawTargetEntityType,
    rule.target.entityId ?? 'none',
    rule.rawEffectType,
  ].join('|');
}

function buildUnsupportedRuleResult(rule: LinkedActionRuleDefinition): LinkedActionEffectResult {
  console.warn('Skipping unsupported linked action rule', {
    ruleId: rule.id,
    targetFeature: rule.rawTargetFeature,
    targetEntityType: rule.rawTargetEntityType,
    effectType: rule.rawEffectType,
  });

  return {
    executionId: null,
    ruleId: rule.id,
    status: 'skipped',
    effectType: rule.rawEffectType,
    effectFingerprint: buildUnsupportedRuleEffectFingerprint(rule),
    targetFeature: rule.rawTargetFeature,
    targetEntityType: rule.rawTargetEntityType,
    targetEntityId: rule.target.entityId,
    producedEntityType: null,
    producedEntityId: null,
    reason: 'unsupported_rule',
    errorMessage: rule.unsupportedReason,
    notice: null,
    noticePreview: null,
  };
}

function isCompleteNoticePayload(
  payload: LinkedActionExecutionRecord['noticePayload'],
): payload is LinkedActionsNoticePayload {
  return Boolean(
    payload &&
    payload.kind === 'linked-actions' &&
    typeof payload.message === 'string' &&
    typeof payload.reason === 'string' &&
    payload.source &&
    payload.target,
  );
}

function mapExecutionToDuplicateResult(
  execution: LinkedActionExecutionRecord,
  plan: LinkedActionEffectPlan,
  reason: string,
): LinkedActionEffectResult {
  const completeNoticePayload = isCompleteNoticePayload(execution.noticePayload)
    ? execution.noticePayload
    : null;
  const notice = completeNoticePayload
    ? createLinkedActionsNoticeFromPayload(completeNoticePayload)
    : null;

  return {
    executionId: execution.id,
    ruleId: plan.rule.id,
    status: 'duplicate',
    effectType: plan.rule.target.effect.type,
    effectFingerprint: plan.effectFingerprint,
    targetFeature: plan.rule.target.feature,
    targetEntityType: plan.rule.target.entityType,
    targetEntityId: plan.rule.target.entityId,
    producedEntityType: execution.producedEntityType,
    producedEntityId: execution.producedEntityId,
    reason,
    errorMessage: null,
    notice,
    noticePreview: completeNoticePayload ?? plan.noticePreview,
  };
}

/**
 * Build the fully normalized source event for the transactional dispatch
 * handoff. Data layers pre-mint the `eventId`, persist this record inside the
 * source mutation's SQLite transaction (via
 * `insertLinkedActionEventInTransaction`), and dispatch
 * `processSourceAction` after commit with the same id — the engine then reads
 * the persisted event instead of minting a fresh one, so a crash between the
 * two durable boundaries is recoverable from the event row alone.
 */
export function buildTransactionalSourceEvent(
  input: Omit<LinkedActionSourceActionInput, 'eventId'> & { eventId: string },
): LinkedActionEventRecord {
  return normalizeSourceAction(input);
}

export class LinkedActionsEngine {
  private readonly effectRegistry: Record<string, LinkedActionEffectExecutor>;

  constructor(private readonly options: LinkedActionsEngineOptions = {}) {
    this.effectRegistry = {
      ...linkedActionEffectRegistry,
      ...(options.effectRegistry ?? {}),
    } as Record<string, LinkedActionEffectExecutor>;
  }

  async processSourceAction(
    input: LinkedActionSourceActionInput,
    mode: LinkedActionProcessMode = 'apply',
  ): Promise<LinkedActionProcessResult> {
    const normalizedEvent = normalizeSourceAction(input);
    // Cycle prevention: engine-originated writes never re-emit triggers.
    if (normalizedEvent.origin.originKind === 'linked_action') {
      return {
        mode,
        sourceEvent: normalizedEvent,
        matchedRuleCount: 0,
        effects: [],
        notices: [],
      };
    }

    const existingEvent =
      mode === 'apply' ? await getLinkedActionEvent(normalizedEvent.eventId) : null;
    const precheckEvent = existingEvent ?? normalizedEvent;

    const rules = await listMatchingLinkedActionRules(precheckEvent, {
      // Historical eligibility: only rules that existed when the event was
      // recorded may act on it. Rules authored after the event never gain
      // retroactive effects, on the dispatch path or during recovery replay.
      createdNotAfter: precheckEvent.recordedAt,
    });

    // RA-HAB-03: Skip writing `linked_action_events` when no active rule matches.
    if (rules.length === 0) {
      return {
        mode,
        sourceEvent: precheckEvent,
        matchedRuleCount: 0,
        effects: [],
        notices: [],
      };
    }

    if (mode === 'apply' && !existingEvent) {
      const sourceLive = await isLinkedActionEventSourceLiveForDispatch(normalizedEvent);
      if (!sourceLive) {
        const cancelledEffects: LinkedActionEffectResult[] = rules.map((rule) => {
          if (!isSupportedLinkedActionRule(rule)) {
            return buildUnsupportedRuleResult(rule);
          }
          const plan = buildPlan(normalizedEvent, rule);
          return buildSourceCancelledResult(plan, null, 'source_cancelled');
        });
        return {
          mode,
          sourceEvent: normalizedEvent,
          matchedRuleCount: rules.length,
          effects: cancelledEffects,
          notices: [],
        };
      }
    }

    const sourceEvent =
      mode === 'apply'
        ? (existingEvent ?? (await createLinkedActionEvent(normalizedEvent)))
        : normalizedEvent;
    const sourceEventCancelledReason =
      mode === 'apply' ? getEventCancelledReason(sourceEvent) : null;
    const effects: LinkedActionEffectResult[] = [];
    const notices: AppNotice[] = [];

    for (const rule of rules) {
      if (!isSupportedLinkedActionRule(rule)) {
        effects.push(buildUnsupportedRuleResult(rule));
        continue;
      }

      const plan = buildPlan(sourceEvent, rule);

      if (mode === 'plan') {
        effects.push({
          executionId: null,
          ruleId: plan.rule.id,
          status: 'planned',
          effectType: plan.rule.target.effect.type,
          effectFingerprint: plan.effectFingerprint,
          targetFeature: plan.rule.target.feature,
          targetEntityType: plan.rule.target.entityType,
          targetEntityId: plan.rule.target.entityId,
          producedEntityType: plan.plannedProducedEntityType,
          producedEntityId: plan.plannedProducedEntityId,
          reason: null,
          errorMessage: null,
          notice: null,
          noticePreview: plan.noticePreview,
        });
        continue;
      }

      let execution: LinkedActionExecutionRecord | null = null;
      let executionPlan = plan;

      const recoverOrDedupe = (candidate: LinkedActionExecutionRecord, reason: string): boolean => {
        if (executionIsTerminal(candidate)) {
          effects.push(mapExecutionToDuplicateResult(candidate, executionPlan, reason));
          return true;
        }
        if (
          candidate.status === 'running' &&
          new Date(candidate.updatedAt).getTime() > Date.now() - EXECUTION_STALE_AFTER_MS
        ) {
          effects.push(
            mapExecutionToDuplicateResult(candidate, executionPlan, 'execution_in_progress'),
          );
          return true;
        }
        execution = candidate;
        executionPlan = {
          ...executionPlan,
          executionId: candidate.id,
          plannedProducedEntityId:
            candidate.producedEntityId ?? executionPlan.plannedProducedEntityId,
          plannedProducedEntityType:
            candidate.producedEntityType ?? executionPlan.plannedProducedEntityType,
        };
        return false;
      };

      const priorExecution = await getLinkedActionExecutionByRuleAndSourceEvent(
        plan.rule.id,
        sourceEvent.eventId,
      );
      if (priorExecution) {
        if (isSourceCancelledExecution(priorExecution)) {
          effects.push(
            buildSourceCancelledResult(
              executionPlan,
              priorExecution.id,
              priorExecution.errorMessage ?? 'source_cancelled',
            ),
          );
          continue;
        }
        if (recoverOrDedupe(priorExecution, 'source_event_already_executed')) {
          continue;
        }
      }

      if (sourceEventCancelledReason) {
        effects.push(buildSourceCancelledResult(executionPlan, null, sourceEventCancelledReason));
        continue;
      }

      if (!execution && !(await isLinkedActionEventSourceLiveForDispatch(sourceEvent))) {
        effects.push(buildSourceCancelledResult(executionPlan, null, 'source_cancelled'));
        continue;
      }

      if (!execution) {
        const chainGuardHit = await getLinkedActionExecutionByChainFingerprint(
          sourceEvent.chain.chainId,
          plan.rule.id,
          plan.effectFingerprint,
        );
        if (chainGuardHit && recoverOrDedupe(chainGuardHit, 'chain_guard_duplicate')) continue;
      }

      if (!execution) {
        const priorStableSourceExecution =
          await findPriorAppliedExecutionForStableSourceIdentity(plan);
        if (
          priorStableSourceExecution &&
          recoverOrDedupe(priorStableSourceExecution, 'source_identity_already_executed')
        ) {
          continue;
        }
      }

      if (!execution) {
        const priorAppliedExecution = await findPriorAppliedExecutionForProducedRowEffect(plan);
        if (
          priorAppliedExecution &&
          recoverOrDedupe(priorAppliedExecution, 'source_identity_already_executed')
        ) {
          continue;
        }
      }

      if (isSelfTargetNoop(plan)) {
        effects.push({
          executionId: null,
          ruleId: plan.rule.id,
          status: 'skipped',
          effectType: plan.rule.target.effect.type,
          effectFingerprint: plan.effectFingerprint,
          targetFeature: plan.rule.target.feature,
          targetEntityType: plan.rule.target.entityType,
          targetEntityId: plan.rule.target.entityId,
          producedEntityType: null,
          producedEntityId: null,
          reason: 'self_target_noop',
          errorMessage: null,
          notice: null,
          noticePreview: null,
        });
        continue;
      }

      if (!execution) {
        execution = await createLinkedActionExecution({
          ruleId: executionPlan.rule.id,
          sourceEventId: sourceEvent.eventId,
          chainId: sourceEvent.chain.chainId,
          rootEventId: sourceEvent.chain.rootEventId,
          originRuleId: sourceEvent.origin.originRuleId,
          effectType: executionPlan.rule.target.effect.type,
          effectFingerprint: executionPlan.effectFingerprint,
          status: 'planned',
          targetFeature: executionPlan.rule.target.feature,
          targetEntityType: executionPlan.rule.target.entityType,
          targetEntityId: executionPlan.rule.target.entityId,
          producedEntityType: executionPlan.plannedProducedEntityType,
          producedEntityId: executionPlan.plannedProducedEntityId,
          noticePayload: null,
          errorMessage: null,
        });
        if (execution.status === 'skipped') {
          effects.push(
            buildSourceCancelledResult(
              executionPlan,
              isSourceCancelledExecution(execution) ? execution.id : null,
              execution.errorMessage ?? 'source_cancelled',
            ),
          );
          continue;
        }
        executionPlan = {
          ...executionPlan,
          executionId: execution.id,
        };
      }

      const claimed = await claimLinkedActionExecution(execution.id, staleExecutionCutoff());
      if (!claimed) {
        const current = await getLinkedActionExecutionByRuleAndSourceEvent(
          executionPlan.rule.id,
          sourceEvent.eventId,
        );
        if (!current) {
          effects.push(buildSourceCancelledResult(executionPlan, null, 'source_cancelled'));
        } else if (isSourceCancelledExecution(current)) {
          effects.push(
            buildSourceCancelledResult(
              executionPlan,
              current.id,
              current.errorMessage ?? 'source_cancelled',
            ),
          );
        } else {
          effects.push(
            mapExecutionToDuplicateResult(current, executionPlan, 'execution_in_progress'),
          );
        }
        continue;
      }

      try {
        await Promise.resolve(this.options.beforeEffect?.(execution.id, executionPlan));
        const executor = this.effectRegistry[executionPlan.rule.target.effect.type];
        if (!executor) {
          throw new Error(
            `No linked action executor registered for ${executionPlan.rule.target.effect.type}`,
          );
        }

        const outcome = await executor(executionPlan);
        if (outcome.applied === false) {
          effects.push({
            executionId: execution.id,
            ruleId: executionPlan.rule.id,
            status: 'skipped',
            effectType: executionPlan.rule.target.effect.type,
            effectFingerprint: executionPlan.effectFingerprint,
            targetFeature: executionPlan.rule.target.feature,
            targetEntityType: executionPlan.rule.target.entityType,
            targetEntityId: executionPlan.rule.target.entityId,
            producedEntityType: null,
            producedEntityId: null,
            reason: outcome.reason ?? 'source_cancelled',
            errorMessage: null,
            notice: null,
            noticePreview: null,
          });
          continue;
        }
        await Promise.resolve(
          this.options.afterEffectBeforeFinalize?.(execution.id, executionPlan),
        );
        const producedEntityType =
          outcome.producedEntityType ?? executionPlan.plannedProducedEntityType;
        const producedEntityId = outcome.producedEntityId ?? executionPlan.plannedProducedEntityId;
        const baseNoticePayload =
          outcome.status === 'applied'
            ? buildLinkedActionsNoticePayload(executionPlan, 'applied', outcome.targetLabel)
            : null;
        const priorMetadata = execution.noticePayload as {
          appliedDelta?: unknown;
          creditedDateKey?: unknown;
        } | null;
        let appliedDelta =
          outcome.appliedDelta ??
          (typeof priorMetadata?.appliedDelta === 'number'
            ? priorMetadata.appliedDelta
            : undefined);
        let creditedDateKey =
          outcome.creditedDateKey ??
          (typeof priorMetadata?.creditedDateKey === 'string'
            ? priorMetadata.creditedDateKey
            : undefined);
        if (
          outcome.executionFinalized &&
          outcome.status === 'applied' &&
          (appliedDelta === undefined || creditedDateKey === undefined)
        ) {
          const persistedExecution = await getLinkedActionExecutionByRuleAndSourceEvent(
            executionPlan.rule.id,
            sourceEvent.eventId,
          );
          const persistedMetadata = persistedExecution?.noticePayload as {
            appliedDelta?: unknown;
            creditedDateKey?: unknown;
          } | null;
          if (appliedDelta === undefined && typeof persistedMetadata?.appliedDelta === 'number') {
            appliedDelta = persistedMetadata.appliedDelta;
          }
          if (
            creditedDateKey === undefined &&
            typeof persistedMetadata?.creditedDateKey === 'string'
          ) {
            creditedDateKey = persistedMetadata.creditedDateKey;
          }
        }
        const noticePayload = baseNoticePayload
          ? ({
              ...baseNoticePayload,
              ...(typeof appliedDelta === 'number' && appliedDelta > 0 ? { appliedDelta } : {}),
              ...(typeof creditedDateKey === 'string' && creditedDateKey.length > 0
                ? { creditedDateKey }
                : {}),
            } as typeof baseNoticePayload)
          : null;

        if (
          outcome.executionFinalized &&
          outcome.status === 'skipped' &&
          outcome.reason === 'source_cancelled'
        ) {
          effects.push({
            executionId: execution.id,
            ruleId: executionPlan.rule.id,
            status: 'skipped',
            effectType: executionPlan.rule.target.effect.type,
            effectFingerprint: executionPlan.effectFingerprint,
            targetFeature: executionPlan.rule.target.feature,
            targetEntityType: executionPlan.rule.target.entityType,
            targetEntityId: executionPlan.rule.target.entityId,
            producedEntityType: null,
            producedEntityId: null,
            reason: outcome.reason,
            errorMessage: null,
            notice: null,
            noticePreview: null,
          });
          continue;
        }

        await updateLinkedActionExecution(execution.id, {
          ...(outcome.executionFinalized ? {} : { status: outcome.status }),
          producedEntityType,
          producedEntityId,
          noticePayload,
          errorMessage: null,
        });

        if (outcome.status === 'applied') {
          emitSectionRefresh([executionPlan.rule.target.feature]);
        }

        const notice = noticePayload ? createLinkedActionsNoticeFromPayload(noticePayload) : null;
        if (notice) {
          notices.push(notice);
          await Promise.resolve(this.options.onNotice?.(notice));
        }

        effects.push({
          executionId: execution.id,
          ruleId: executionPlan.rule.id,
          status: outcome.status,
          effectType: executionPlan.rule.target.effect.type,
          effectFingerprint: executionPlan.effectFingerprint,
          targetFeature: executionPlan.rule.target.feature,
          targetEntityType: executionPlan.rule.target.entityType,
          targetEntityId: executionPlan.rule.target.entityId,
          producedEntityType,
          producedEntityId,
          reason: outcome.reason ?? null,
          errorMessage: null,
          notice,
          noticePreview: noticePayload ?? executionPlan.noticePreview,
        });
      } catch (error) {
        if (error instanceof LinkedActionCrashError) throw error;
        const message = error instanceof Error ? error.message : 'Unknown execution failure';
        // Some adapters commit the terminal receipt atomically with the effect;
        // a notice can also fail after ordinary finalization has succeeded.
        // Never turn either committed success into a retryable failure: replay
        // would otherwise apply a non-idempotent habit increment a second time.
        const committed = await getLinkedActionExecutionByRuleAndSourceEvent(
          executionPlan.rule.id,
          sourceEvent.eventId,
        );
        if (committed && executionIsTerminal(committed)) {
          console.warn('[linked-actions] post-effect bookkeeping failed', {
            executionId: committed.id,
            message,
          });
          effects.push({
            ...mapExecutionToDuplicateResult(
              committed,
              executionPlan,
              'post_effect_bookkeeping_failed',
            ),
            status:
              committed.status === 'applied'
                ? 'applied'
                : committed.status === 'reversed'
                  ? 'reversed'
                  : 'skipped',
          });
          continue;
        }
        if (!committed) {
          // Source cancellation/settlement deleted the pending execution row
          // while this adapter was in flight; never throw a secondary error.
          effects.push({
            executionId: execution.id,
            ruleId: executionPlan.rule.id,
            status: 'skipped',
            effectType: executionPlan.rule.target.effect.type,
            effectFingerprint: executionPlan.effectFingerprint,
            targetFeature: executionPlan.rule.target.feature,
            targetEntityType: executionPlan.rule.target.entityType,
            targetEntityId: executionPlan.rule.target.entityId,
            producedEntityType: null,
            producedEntityId: null,
            reason: 'source_cancelled',
            errorMessage: null,
            notice: null,
            noticePreview: null,
          });
          continue;
        }
        await updateLinkedActionExecution(execution.id, {
          status: 'failed',
          errorMessage: message,
        });

        effects.push({
          executionId: execution.id,
          ruleId: executionPlan.rule.id,
          status: 'failed',
          effectType: executionPlan.rule.target.effect.type,
          effectFingerprint: executionPlan.effectFingerprint,
          targetFeature: executionPlan.rule.target.feature,
          targetEntityType: executionPlan.rule.target.entityType,
          targetEntityId: executionPlan.rule.target.entityId,
          producedEntityType: executionPlan.plannedProducedEntityType,
          producedEntityId: executionPlan.plannedProducedEntityId,
          reason: null,
          errorMessage: message,
          notice: null,
          noticePreview: executionPlan.noticePreview,
        });
      }
    }

    return {
      mode,
      sourceEvent,
      matchedRuleCount: rules.length,
      effects,
      notices,
    };
  }

  /**
   * Reconcile linked-action effects when an originating source record is undone,
   * reopened, corrected, or deleted (M3 Task 3.1). Marks each reversed execution
   * `reversed` so a later genuine re-completion can re-apply cleanly once.
   */
  async reconcileReversedSourceAction(input: {
    feature: LinkedActionSourceAction['feature'];
    entityType: LinkedActionSourceAction['entityType'];
    entityId?: string | null;
    sourceRecordId?: string | null;
    sourceDateKey?: string | null;
    sourceEventId?: string | null;
    excludeEventId?: string | null;
  }): Promise<{ reversedCount: number }> {
    const applied = await listAppliedExecutionsForSource(input);
    if (applied.length === 0) return { reversedCount: 0 };

    let reversedCount = 0;
    let failedCount = 0;
    let firstError: unknown = null;
    const touchedFeatures = new Set<LinkedActionSourceAction['feature']>();
    for (const { execution, event } of applied) {
      try {
        const outcome = await reverseLinkedActionEffect(execution, event);
        const reversed = typeof outcome === 'boolean' ? outcome : outcome.reversed;
        const executionFinalized =
          typeof outcome === 'boolean' ? false : Boolean(outcome.executionFinalized);
        if (reversed) {
          if (!executionFinalized) {
            await updateLinkedActionExecution(execution.id, {
              status: 'reversed',
              errorMessage: null,
            });
          }
          reversedCount += 1;
          touchedFeatures.add(execution.targetFeature);
        }
      } catch (error) {
        failedCount += 1;
        if (firstError === null) firstError = error;
        console.warn('[linked-actions] reversal failed for execution', execution.id, error);
      }
    }
    if (touchedFeatures.size > 0) {
      emitSectionRefresh([...touchedFeatures]);
    }
    if (failedCount > 0) {
      throw firstError instanceof Error
        ? firstError
        : new Error(`Failed to reverse ${failedCount} linked action execution(s)`);
    }
    return { reversedCount };
  }
}

export const linkedActionsEngine = new LinkedActionsEngine({
  onNotice: emitInAppNotice,
});
