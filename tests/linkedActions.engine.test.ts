import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkedActionsEngine } from '@/core/linked-actions/linkedActions.engine';
import type {
  LinkedActionExecutionRecord,
  LinkedActionSupportedRuleDefinition,
} from '@/core/linked-actions/linkedActions.types';

const dataMocks = vi.hoisted(() => ({
  createLinkedActionEvent: vi.fn(),
  createLinkedActionExecution: vi.fn(),
  claimLinkedActionExecution: vi.fn(),
  getAppliedHabitIncrementExecution: vi.fn(),
  getAppliedProducedRowExecution: vi.fn(),
  isLinkedActionEventSourceLiveForDispatch: vi.fn(),
  // Mirrors the shipped predicate: produced-row guards never run for
  // target-state effects.
  isSingleProducedRowEffectType: (effectType: string) =>
    ['calorie.log', 'pomodoro.log', 'workout.log'].includes(effectType),
  getLinkedActionEvent: vi.fn(),
  getLinkedActionExecutionByChainFingerprint: vi.fn(),
  getLinkedActionExecutionByRuleAndSourceEvent: vi.fn(),
  listMatchingLinkedActionRules: vi.fn(),
  updateLinkedActionExecution: vi.fn(),
}));

vi.mock('@/core/linked-actions/linkedActions.data', () => dataMocks);

function buildRule(
  overrides: Partial<LinkedActionSupportedRuleDefinition> = {},
): LinkedActionSupportedRuleDefinition {
  return {
    id: 'link_1',
    status: 'active',
    directionPolicy: 'one_way',
    bidirectionalGroupId: null,
    source: {
      feature: 'todos',
      entityType: 'todo',
      entityId: 'todo_1',
      triggerType: 'todo.completed',
    },
    target: {
      feature: 'todos',
      entityType: 'todo',
      entityId: 'todo_2',
      effect: {
        kind: 'binary',
        type: 'todo.complete',
      },
    },
    isUnsupported: false,
    unsupportedReason: null,
    rawTargetFeature: 'todos',
    rawTargetEntityType: 'todo',
    rawEffectType: 'todo.complete',
    createdAt: '2026-04-14T00:00:00.000Z',
    updatedAt: '2026-04-14T00:00:00.000Z',
    deletedAt: null,
    ...overrides,
  };
}

describe('core/linked-actions/linkedActions.engine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dataMocks.getAppliedHabitIncrementExecution.mockResolvedValue(null);
    dataMocks.getAppliedProducedRowExecution.mockResolvedValue(null);
    dataMocks.isLinkedActionEventSourceLiveForDispatch.mockResolvedValue(true);
    dataMocks.getLinkedActionEvent.mockResolvedValue(null);
    dataMocks.getLinkedActionExecutionByRuleAndSourceEvent.mockResolvedValue(null);
    dataMocks.getLinkedActionExecutionByChainFingerprint.mockResolvedValue(null);
    dataMocks.updateLinkedActionExecution.mockResolvedValue(undefined);
    dataMocks.claimLinkedActionExecution.mockResolvedValue(true);
    dataMocks.listMatchingLinkedActionRules.mockResolvedValue([]);
    dataMocks.createLinkedActionEvent.mockImplementation(async (event) => event);
    dataMocks.createLinkedActionExecution.mockImplementation(async (execution) => ({
      id: execution.id ?? 'lexec_1',
      createdAt: '2026-04-14T00:00:00.000Z',
      updatedAt: '2026-04-14T00:00:00.000Z',
      ...execution,
    }));
  });

  it('creates a new root chain and applies a matching effect', async () => {
    dataMocks.listMatchingLinkedActionRules.mockResolvedValue([buildRule()]);

    const executor = vi.fn().mockResolvedValue({
      status: 'applied',
      targetLabel: 'Hydrate',
    });
    const engine = new LinkedActionsEngine({
      effectRegistry: { 'todo.complete': executor },
    });

    const result = await engine.processSourceAction({
      feature: 'todos',
      entityType: 'todo',
      entityId: 'todo_1',
      triggerType: 'todo.completed',
      label: 'Morning todo',
      sourceDateKey: '2026-04-14',
    });

    expect(dataMocks.createLinkedActionEvent).toHaveBeenCalledTimes(1);
    const persistedEvent = dataMocks.createLinkedActionEvent.mock.calls[0][0];
    expect(persistedEvent.chain.chainId).toMatch(/^lchain_/);
    expect(persistedEvent.chain.rootEventId).toBe(persistedEvent.eventId);
    expect(persistedEvent.chain.depth).toBe(0);

    expect(dataMocks.createLinkedActionExecution).toHaveBeenCalledWith(
      expect.objectContaining({
        ruleId: 'link_1',
        sourceEventId: persistedEvent.eventId,
        chainId: persistedEvent.chain.chainId,
        status: 'planned',
      }),
    );
    expect(executor).toHaveBeenCalledTimes(1);
    expect(result.matchedRuleCount).toBe(1);
    expect(result.effects[0]).toMatchObject({
      status: 'applied',
      ruleId: 'link_1',
      effectType: 'todo.complete',
    });
    expect(result.notices[0]?.payload.message).toContain('Completed Hydrate.');
  });

  it('applies todo.completed -> habit.increment using the same execution and dedupe flow', async () => {
    dataMocks.listMatchingLinkedActionRules.mockResolvedValue([
      buildRule({
        id: 'link_todo_habit_increment',
        source: {
          feature: 'todos',
          entityType: 'todo',
          entityId: 'todo_1',
          triggerType: 'todo.completed',
        },
        target: {
          feature: 'habits',
          entityType: 'habit',
          entityId: 'habit_2',
          effect: {
            kind: 'progress',
            type: 'habit.increment',
            amount: 1,
            dateStrategy: 'source_date',
          },
        },
        rawTargetFeature: 'habits',
        rawTargetEntityType: 'habit',
        rawEffectType: 'habit.increment',
      }),
    ]);

    const executor = vi.fn().mockResolvedValue({
      status: 'applied',
      targetLabel: 'Hydrate',
    });
    const engine = new LinkedActionsEngine({
      effectRegistry: { 'habit.increment': executor },
    });

    const result = await engine.processSourceAction({
      feature: 'todos',
      entityType: 'todo',
      entityId: 'todo_1',
      triggerType: 'todo.completed',
      label: 'Morning todo',
      sourceDateKey: '2026-04-14',
    });

    expect(executor).toHaveBeenCalledTimes(1);
    expect(dataMocks.createLinkedActionExecution).toHaveBeenCalledWith(
      expect.objectContaining({
        ruleId: 'link_todo_habit_increment',
        effectType: 'habit.increment',
        targetFeature: 'habits',
        targetEntityType: 'habit',
        targetEntityId: 'habit_2',
      }),
    );
    expect(result.effects[0]).toMatchObject({
      status: 'applied',
      effectType: 'habit.increment',
      targetFeature: 'habits',
      targetEntityType: 'habit',
      targetEntityId: 'habit_2',
    });
  });

  it('does not consult the produced-row guard for target-state effects', async () => {
    dataMocks.listMatchingLinkedActionRules.mockResolvedValue([buildRule()]);
    const staleProducedReceipt: LinkedActionExecutionRecord = {
      id: 'lexec_pomodoro',
      ruleId: 'link_1',
      sourceEventId: 'levt_first',
      chainId: 'lchain_first',
      rootEventId: 'levt_first',
      originRuleId: null,
      effectType: 'pomodoro.log',
      effectFingerprint: 'fingerprint',
      status: 'applied',
      targetFeature: 'pomodoro',
      targetEntityType: 'pomodoro_session',
      targetEntityId: null,
      producedEntityType: 'pomodoro_session',
      producedEntityId: 'pom_1',
      noticePayload: null,
      errorMessage: null,
      createdAt: '2026-04-14T00:00:00.000Z',
      updatedAt: '2026-04-14T00:00:00.000Z',
    };
    dataMocks.getAppliedProducedRowExecution.mockResolvedValue(staleProducedReceipt);

    const executor = vi.fn().mockResolvedValue({ status: 'applied', targetLabel: 'Write' });
    const engine = new LinkedActionsEngine({ effectRegistry: { 'todo.complete': executor } });

    const result = await engine.processSourceAction({
      eventId: 'levt_second',
      feature: 'todos',
      entityType: 'todo',
      entityId: 'todo_1',
      triggerType: 'todo.completed',
      sourceDateKey: '2026-04-14',
    });

    // The rule was edited in place from pomodoro.log to todo.complete. Its old
    // produced-row receipt is not a duplicate of the current effect, so the
    // completion must actually run.
    expect(dataMocks.getAppliedProducedRowExecution).not.toHaveBeenCalled();
    expect(executor).toHaveBeenCalledTimes(1);
    expect(result.effects[0]?.status).toBe('applied');
  });

  it('still deduplicates a repeated produced-row effect on the same source day', async () => {
    const producedRule = buildRule({
      id: 'link_pomodoro',
      target: {
        feature: 'pomodoro',
        entityType: 'pomodoro_session',
        entityId: null,
        effect: {
          kind: 'log',
          type: 'pomodoro.log',
          sessionType: 'focus',
          durationSeconds: 1500,
        },
      },
      rawTargetFeature: 'pomodoro',
      rawTargetEntityType: 'pomodoro_session',
      rawEffectType: 'pomodoro.log',
    });
    dataMocks.listMatchingLinkedActionRules.mockResolvedValue([producedRule]);
    const priorReceipt: LinkedActionExecutionRecord = {
      id: 'lexec_pomodoro',
      ruleId: 'link_pomodoro',
      sourceEventId: 'levt_first',
      chainId: 'lchain_first',
      rootEventId: 'levt_first',
      originRuleId: null,
      effectType: 'pomodoro.log',
      effectFingerprint: 'fingerprint',
      status: 'applied',
      targetFeature: 'pomodoro',
      targetEntityType: 'pomodoro_session',
      targetEntityId: null,
      producedEntityType: 'pomodoro_session',
      producedEntityId: 'pom_1',
      noticePayload: null,
      errorMessage: null,
      createdAt: '2026-04-14T00:00:00.000Z',
      updatedAt: '2026-04-14T00:00:00.000Z',
    };
    dataMocks.getAppliedProducedRowExecution.mockResolvedValue(priorReceipt);

    const executor = vi.fn();
    const engine = new LinkedActionsEngine({ effectRegistry: { 'pomodoro.log': executor } });

    const result = await engine.processSourceAction({
      eventId: 'levt_second',
      feature: 'todos',
      entityType: 'todo',
      entityId: 'todo_1',
      triggerType: 'todo.completed',
      sourceDateKey: '2026-04-14',
    });

    expect(dataMocks.getAppliedProducedRowExecution).toHaveBeenCalledWith(
      'link_pomodoro',
      'pomodoro.log',
      'todos',
      'todo',
      'todo_1',
      'todo.completed',
      '2026-04-14',
    );
    expect(executor).not.toHaveBeenCalled();
    expect(result.effects[0]).toMatchObject({
      status: 'duplicate',
      reason: 'source_identity_already_executed',
      executionId: 'lexec_pomodoro',
    });
  });

  it('deduplicates fresh source events for the same habit increment day', async () => {
    const priorExecution: LinkedActionExecutionRecord = {
      id: 'lexec_habit_increment',
      ruleId: 'link_todo_habit_increment',
      sourceEventId: 'levt_first',
      chainId: 'lchain_first',
      rootEventId: 'levt_first',
      originRuleId: null,
      effectType: 'habit.increment',
      effectFingerprint: 'fingerprint',
      status: 'applied',
      targetFeature: 'habits',
      targetEntityType: 'habit',
      targetEntityId: 'habit_2',
      producedEntityType: null,
      producedEntityId: null,
      noticePayload: null,
      errorMessage: null,
      createdAt: '2026-04-14T00:00:00.000Z',
      updatedAt: '2026-04-14T00:00:00.000Z',
    };
    dataMocks.listMatchingLinkedActionRules.mockResolvedValue([
      buildRule({
        id: 'link_todo_habit_increment',
        target: {
          feature: 'habits',
          entityType: 'habit',
          entityId: 'habit_2',
          effect: {
            kind: 'progress',
            type: 'habit.increment',
            amount: 1,
            dateStrategy: 'source_date',
          },
        },
        rawTargetFeature: 'habits',
        rawTargetEntityType: 'habit',
        rawEffectType: 'habit.increment',
      }),
    ]);
    dataMocks.getAppliedHabitIncrementExecution
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(priorExecution);

    const executor = vi.fn().mockResolvedValue({ status: 'applied', targetLabel: 'Hydrate' });
    const engine = new LinkedActionsEngine({ effectRegistry: { 'habit.increment': executor } });
    const source = {
      feature: 'todos' as const,
      entityType: 'todo' as const,
      entityId: 'todo_1',
      triggerType: 'todo.completed' as const,
      sourceDateKey: '2026-04-14',
    };

    const first = await engine.processSourceAction({ ...source, eventId: 'levt_first' });
    const second = await engine.processSourceAction({ ...source, eventId: 'levt_second' });

    expect(first.effects[0]?.status).toBe('applied');
    expect(second.effects[0]).toMatchObject({
      status: 'duplicate',
      reason: 'source_identity_already_executed',
      executionId: 'lexec_habit_increment',
    });
    expect(executor).toHaveBeenCalledTimes(1);

    const nextDay = await engine.processSourceAction({
      ...source,
      eventId: 'levt_next_day',
      sourceDateKey: '2026-04-15',
    });

    expect(nextDay.effects[0]?.status).toBe('applied');
    expect(executor).toHaveBeenCalledTimes(2);
  });

  it('returns duplicate results when the same source event already executed a rule', async () => {
    dataMocks.listMatchingLinkedActionRules.mockResolvedValue([buildRule()]);
    const priorExecution: LinkedActionExecutionRecord = {
      id: 'lexec_existing',
      ruleId: 'link_1',
      sourceEventId: 'levt_existing',
      chainId: 'lchain_existing',
      rootEventId: 'levt_existing',
      originRuleId: null,
      effectType: 'todo.complete',
      effectFingerprint: 'fingerprint',
      status: 'applied',
      targetFeature: 'todos',
      targetEntityType: 'todo',
      targetEntityId: 'todo_2',
      producedEntityType: null,
      producedEntityId: null,
      noticePayload: null,
      errorMessage: null,
      createdAt: '2026-04-14T00:00:00.000Z',
      updatedAt: '2026-04-14T00:00:00.000Z',
    };
    dataMocks.getLinkedActionExecutionByRuleAndSourceEvent.mockResolvedValue(priorExecution);

    const executor = vi.fn();
    const engine = new LinkedActionsEngine({
      effectRegistry: { 'todo.complete': executor },
    });

    const result = await engine.processSourceAction({
      eventId: 'levt_existing',
      feature: 'todos',
      entityType: 'todo',
      entityId: 'todo_1',
      triggerType: 'todo.completed',
    });

    expect(dataMocks.createLinkedActionExecution).not.toHaveBeenCalled();
    expect(executor).not.toHaveBeenCalled();
    expect(result.effects[0]).toMatchObject({
      status: 'duplicate',
      reason: 'source_event_already_executed',
      executionId: 'lexec_existing',
    });
    expect(result.notices).toEqual([]);
  });

  it('returns duplicate results when the chain fingerprint already executed under rapid interaction', async () => {
    dataMocks.listMatchingLinkedActionRules.mockResolvedValue([buildRule()]);
    const chainDuplicate: LinkedActionExecutionRecord = {
      id: 'lexec_chain',
      ruleId: 'link_1',
      sourceEventId: 'levt_prior',
      chainId: 'lchain_shared',
      rootEventId: 'levt_prior',
      originRuleId: null,
      effectType: 'habit.increment',
      effectFingerprint: 'fingerprint',
      status: 'applied',
      targetFeature: 'habits',
      targetEntityType: 'habit',
      targetEntityId: 'habit_1',
      producedEntityType: null,
      producedEntityId: null,
      noticePayload: null,
      errorMessage: null,
      createdAt: '2026-04-14T00:00:00.000Z',
      updatedAt: '2026-04-14T00:00:00.000Z',
    };
    dataMocks.getLinkedActionExecutionByChainFingerprint.mockResolvedValue(chainDuplicate);

    const executor = vi.fn();
    const engine = new LinkedActionsEngine({
      effectRegistry: { 'habit.increment': executor },
    });

    const result = await engine.processSourceAction({
      eventId: 'levt_new',
      feature: 'todos',
      entityType: 'todo',
      entityId: 'todo_1',
      triggerType: 'todo.completed',
      chain: {
        chainId: 'lchain_shared',
      },
    });

    expect(executor).not.toHaveBeenCalled();
    expect(dataMocks.createLinkedActionExecution).not.toHaveBeenCalled();
    expect(result.effects[0]).toMatchObject({
      status: 'duplicate',
      reason: 'chain_guard_duplicate',
      executionId: 'lexec_chain',
    });
    expect(result.notices).toEqual([]);
  });

  it('skips self-target todo rules without creating executions or notices', async () => {
    dataMocks.listMatchingLinkedActionRules.mockResolvedValue([
      buildRule({
        source: {
          feature: 'todos',
          entityType: 'todo',
          entityId: 'todo_1',
          triggerType: 'todo.completed',
        },
        target: {
          feature: 'todos',
          entityType: 'todo',
          entityId: 'todo_1',
          effect: {
            kind: 'binary',
            type: 'todo.complete',
          },
        },
        rawTargetFeature: 'todos',
        rawTargetEntityType: 'todo',
        rawEffectType: 'todo.complete',
      }),
    ]);

    const executor = vi.fn();
    const engine = new LinkedActionsEngine({ effectRegistry: { 'todo.complete': executor } });

    const result = await engine.processSourceAction({
      feature: 'todos',
      entityType: 'todo',
      entityId: 'todo_1',
      triggerType: 'todo.completed',
    });

    expect(executor).not.toHaveBeenCalled();
    expect(dataMocks.createLinkedActionExecution).not.toHaveBeenCalled();
    expect(result.effects[0]).toMatchObject({
      status: 'skipped',
      reason: 'self_target_noop',
      executionId: null,
      notice: null,
    });
    expect(result.notices).toEqual([]);
  });

  it('returns planned effect metadata for supported rules without persisting events or executions', async () => {
    dataMocks.listMatchingLinkedActionRules.mockResolvedValue([
      buildRule({
        id: 'link_workout',
        source: {
          feature: 'workout',
          entityType: 'workout_routine',
          entityId: 'wrk_1',
          triggerType: 'workout.completed',
        },
        target: {
          feature: 'workout',
          entityType: 'workout_routine',
          entityId: 'wrk_target',
          effect: {
            kind: 'log',
            type: 'workout.log',
            notes: null,
          },
        },
        rawTargetFeature: 'workout',
        rawTargetEntityType: 'workout_routine',
        rawEffectType: 'workout.log',
      }),
    ]);

    const engine = new LinkedActionsEngine();
    const result = await engine.processSourceAction(
      {
        feature: 'workout',
        entityType: 'workout_routine',
        entityId: 'wrk_1',
        triggerType: 'workout.completed',
        label: 'Full body',
        sourceDateKey: '2026-04-14',
      },
      'plan',
    );

    expect(dataMocks.createLinkedActionEvent).not.toHaveBeenCalled();
    expect(dataMocks.createLinkedActionExecution).not.toHaveBeenCalled();
    expect(result.mode).toBe('plan');
    expect(result.effects[0]).toMatchObject({
      status: 'planned',
      effectType: 'workout.log',
      producedEntityType: 'workout_log',
    });
    expect(result.effects[0].producedEntityId).toMatch(/^wrk_/);
    expect(result.effects[0].noticePreview).toMatchObject({
      kind: 'linked-actions',
      target: {
        feature: 'workout',
      },
    });
  });

  it('skips unsupported legacy target rules without executing effects', async () => {
    dataMocks.listMatchingLinkedActionRules.mockResolvedValue([
      {
        id: 'link_legacy',
        status: 'active',
        directionPolicy: 'one_way',
        bidirectionalGroupId: null,
        source: {
          feature: 'habits',
          entityType: 'habit',
          entityId: 'habit_1',
          triggerType: 'habit.completed_for_day',
        },
        target: {
          feature: 'pomodoro',
          entityType: 'pomodoro_session',
          entityId: null,
          effect: {
            kind: 'unsupported',
            type: 'pomodoro.log',
            rawPayload: '{"sessionType":"focus","durationSeconds":1500}',
          },
        },
        isUnsupported: true,
        unsupportedReason:
          'This linked action uses an unsupported target and must be removed or replaced.',
        rawTargetFeature: 'pomodoro',
        rawTargetEntityType: 'pomodoro_session',
        rawEffectType: 'pomodoro.log',
        createdAt: '2026-04-14T00:00:00.000Z',
        updatedAt: '2026-04-14T00:00:00.000Z',
        deletedAt: null,
      },
    ]);

    const executor = vi.fn();
    const engine = new LinkedActionsEngine({ effectRegistry: { 'pomodoro.log': executor } });

    const result = await engine.processSourceAction({
      feature: 'habits',
      entityType: 'habit',
      entityId: 'habit_1',
      triggerType: 'habit.completed_for_day',
      label: 'Hydrate',
      sourceDateKey: '2026-04-14',
    });

    expect(dataMocks.createLinkedActionExecution).not.toHaveBeenCalled();
    expect(executor).not.toHaveBeenCalled();
    expect(result.effects[0]).toMatchObject({
      status: 'skipped',
      ruleId: 'link_legacy',
      effectType: 'pomodoro.log',
      targetFeature: 'pomodoro',
      reason: 'unsupported_rule',
      errorMessage:
        'This linked action uses an unsupported target and must be removed or replaced.',
    });
    expect(result.notices).toEqual([]);
  });

  it('reports unsupported rules during plan mode too', async () => {
    dataMocks.listMatchingLinkedActionRules.mockResolvedValue([
      {
        id: 'link_legacy',
        status: 'active',
        directionPolicy: 'one_way',
        bidirectionalGroupId: null,
        source: {
          feature: 'habits',
          entityType: 'habit',
          entityId: 'habit_1',
          triggerType: 'habit.completed_for_day',
        },
        target: {
          feature: 'pomodoro',
          entityType: 'pomodoro_session',
          entityId: null,
          effect: {
            kind: 'unsupported',
            type: 'pomodoro.log',
            rawPayload: '{}',
          },
        },
        isUnsupported: true,
        unsupportedReason:
          'This linked action uses an unsupported target and must be removed or replaced.',
        rawTargetFeature: 'pomodoro',
        rawTargetEntityType: 'pomodoro_session',
        rawEffectType: 'pomodoro.log',
        createdAt: '2026-04-14T00:00:00.000Z',
        updatedAt: '2026-04-14T00:00:00.000Z',
        deletedAt: null,
      },
    ]);

    const engine = new LinkedActionsEngine();
    const result = await engine.processSourceAction(
      {
        feature: 'habits',
        entityType: 'habit',
        entityId: 'habit_1',
        triggerType: 'habit.completed_for_day',
      },
      'plan',
    );

    expect(result.effects[0]).toMatchObject({
      status: 'skipped',
      reason: 'unsupported_rule',
      targetFeature: 'pomodoro',
    });
    expect(dataMocks.createLinkedActionEvent).not.toHaveBeenCalled();
  });

  it('handles { applied: false } when execution was cancelled without overwriting skipped status or emitting a notice', async () => {
    dataMocks.listMatchingLinkedActionRules.mockResolvedValue([
      buildRule({
        id: 'link_habit_inc',
        target: {
          feature: 'habits',
          entityType: 'habit',
          entityId: 'habit_2',
          effect: {
            kind: 'progress',
            type: 'habit.increment',
            amount: 1,
            dateStrategy: 'source_date',
          },
        },
        rawTargetFeature: 'habits',
        rawTargetEntityType: 'habit',
        rawEffectType: 'habit.increment',
      }),
    ]);

    const onNotice = vi.fn();
    const executor = vi.fn().mockResolvedValue({
      status: 'skipped',
      applied: false,
      reason: 'source_cancelled',
      executionFinalized: true,
    });
    const engine = new LinkedActionsEngine({
      effectRegistry: { 'habit.increment': executor },
      onNotice,
    });

    const result = await engine.processSourceAction({
      feature: 'calories',
      entityType: 'calorie_log',
      entityId: 'breakfast',
      triggerType: 'calorie.entry_logged',
      sourceRecordId: 'cal_1',
      sourceDateKey: '2026-04-14',
    });

    expect(executor).toHaveBeenCalledTimes(1);
    expect(dataMocks.updateLinkedActionExecution).not.toHaveBeenCalled();
    expect(onNotice).not.toHaveBeenCalled();
    expect(result.notices).toEqual([]);
    expect(result.effects[0]).toMatchObject({
      status: 'skipped',
      reason: 'source_cancelled',
      notice: null,
    });
  });
});
