import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  decideAccountState,
  isValidAccountEmail,
  isValidAccountOtp,
} from '@/core/auth/account.domain';
import {
  ACCOUNT_USER_TABLES,
  type AccountAuthEvidence,
  type AccountUserTable,
  type LocalAccountDataState,
  type LocalTableCount,
} from '@/core/auth/account.types';
import { portableOwnerFingerprint } from '@/lib/portableOwnerFingerprint';
import {
  getLinkedActionEffectPolicy,
  getLinkedActionTriggerPolicy,
  isLinkedActionTriggerAuthoringSupported,
  isLinkedActionTriggerEngineSupported,
  LINKED_ACTION_SUPPORTED_EFFECT_TYPES_BY_TARGET_ENTITY as POLICY_EFFECTS,
  LINKED_ACTION_SUPPORTED_TARGET_ENTITY_TYPES_BY_FEATURE as POLICY_TARGET_ENTITIES,
  LINKED_ACTION_SUPPORTED_TARGET_FEATURES as POLICY_TARGET_FEATURES,
  LINKED_ACTION_SUPPORTED_TRIGGER_TYPES as POLICY_TRIGGERS,
  supportsLinkedActionDirectionPolicy,
} from '@/core/linked-actions/linkedActions.policy';
import {
  LINKED_ACTION_SUPPORTED_EFFECT_TYPES_BY_TARGET_ENTITY as PATH_EFFECTS,
  LINKED_ACTION_SUPPORTED_RULE_PATHS,
  LINKED_ACTION_SUPPORTED_TARGET_ENTITY_TYPES_BY_FEATURE as PATH_TARGET_ENTITIES,
  LINKED_ACTION_SUPPORTED_TARGET_FEATURES as PATH_TARGET_FEATURES,
  LINKED_ACTION_SUPPORTED_TRIGGER_TYPES as PATH_TRIGGERS,
  isSupportedLinkedActionRulePath,
} from '@/core/linked-actions/linkedActions.supportedPaths';
import {
  isAllowedLinkedActionEffect,
  isAllowedLinkedActionSourceEntity,
  isAllowedLinkedActionTargetEntity,
  isAllowedLinkedActionTrigger,
} from '@/core/linked-actions/linkedActions.guards';

const EMPTY_COUNTS = Object.fromEntries(
  ACCOUNT_USER_TABLES.map((table) => [table, { total: 0, active: 0, deleted: 0 }]),
) as Record<AccountUserTable, LocalTableCount>;

const EMPTY_LOCAL: LocalAccountDataState = {
  counts: EMPTY_COUNTS,
  activeUserDataCount: 0,
  deletedUserDataCount: 0,
  ownerBinding: null,
  ownerBindingProvisional: false,
  hasUserData: false,
  pendingOutboxCount: 0,
  unownedOutboxCount: 0,
  unownedSettingsOutboxCount: 0,
  outboxOwnerIds: [],
};

const NO_AUTH: AccountAuthEvidence = {
  sessionUserId: null,
  sessionIsAnonymous: null,
  verifiedUserId: null,
  verifiedIsAnonymous: null,
  verifiedEmail: null,
};

describe('core/auth/account.domain ownership and recovery safety invariants', () => {
  it('fails closed on local-only, conflicting outbox owners, lost session, and owner mismatch', () => {
    assert.equal(
      decideAccountState({
        configured: false,
        remoteEnabled: false,
        local: EMPTY_LOCAL,
        auth: NO_AUTH,
      }).status,
      'not_configured',
    );
    assert.equal(
      decideAccountState({
        configured: true,
        remoteEnabled: false,
        local: EMPTY_LOCAL,
        auth: NO_AUTH,
      }).status,
      'remote_disabled',
    );

    const conflict = decideAccountState({
      configured: true,
      remoteEnabled: true,
      local: { ...EMPTY_LOCAL, outboxOwnerIds: ['u1', 'u2'], pendingOutboxCount: 2 },
      auth: NO_AUTH,
    });
    assert.equal(conflict.status, 'account_conflict');
    assert.equal(conflict.shouldCreateAnonymous, false);

    // Lost auth on a bound dataset MUST enter recovery_required and never mint a new anonymous owner.
    const lostSession = decideAccountState({
      configured: true,
      remoteEnabled: true,
      local: { ...EMPTY_LOCAL, ownerBinding: 'u1', hasUserData: true },
      auth: NO_AUTH,
    });
    assert.equal(lostSession.status, 'recovery_required');
    assert.equal(lostSession.shouldCreateAnonymous, false);
    assert.equal(lostSession.canRecoverOwner, true);
    assert.equal(lostSession.canRecoverExisting, false);

    // Different authenticated user against bound dataset -> owner_mismatch.
    const mismatch = decideAccountState({
      configured: true,
      remoteEnabled: true,
      local: { ...EMPTY_LOCAL, ownerBinding: 'u1', hasUserData: true },
      auth: { ...NO_AUTH, sessionUserId: 'u2', verifiedUserId: 'u2', verifiedIsAnonymous: false },
    });
    assert.equal(mismatch.status, 'owner_mismatch');
    assert.equal(mismatch.bindCurrentUserId, null);
  });

  it('enforces imported-origin owner fingerprint fail-closed gate even with pending unowned outbox rows', () => {
    const originUid = 'owner-original-1111';
    const wrongUid = 'owner-other-2222';
    const originFp = portableOwnerFingerprint(originUid);

    const importedWithUnownedEdit: LocalAccountDataState = {
      ...EMPTY_LOCAL,
      hasUserData: true,
      pendingOutboxCount: 1,
      unownedOutboxCount: 1,
    };

    // Unrelated anonymous session must NOT adopt the dataset (AUD-SH01-B).
    const blockedAnon = decideAccountState({
      configured: true,
      remoteEnabled: true,
      local: importedWithUnownedEdit,
      auth: {
        ...NO_AUTH,
        sessionUserId: wrongUid,
        sessionIsAnonymous: true,
        verifiedUserId: wrongUid,
        verifiedIsAnonymous: true,
      },
      importOriginOwnerFingerprint: originFp,
    });
    assert.equal(blockedAnon.status, 'owner_mismatch');
    assert.equal(blockedAnon.bindCurrentUserId, null);
    assert.equal(blockedAnon.canRecoverImportedOwner, true);

    // Matching verified owner IS allowed to bind.
    const matched = decideAccountState({
      configured: true,
      remoteEnabled: true,
      local: importedWithUnownedEdit,
      auth: {
        ...NO_AUTH,
        sessionUserId: originUid,
        sessionIsAnonymous: false,
        verifiedUserId: originUid,
        verifiedIsAnonymous: false,
      },
      importOriginOwnerFingerprint: originFp,
    });
    assert.equal(matched.status, 'protected');
    assert.equal(matched.bindCurrentUserId, originUid);
  });

  it('validates account email and 6-digit OTP formats', () => {
    assert.equal(isValidAccountEmail('user@example.com'), true);
    assert.equal(isValidAccountEmail('not-an-email'), false);
    assert.equal(isValidAccountOtp('123456'), true);
    assert.equal(isValidAccountOtp('12345'), false);
    assert.equal(isValidAccountOtp('12a456'), false);
  });
});

describe('core/linked-actions policy and supported-path coherence', () => {
  it('keeps policy capability tables synchronized with executable supported rule paths', () => {
    assert.deepEqual([...POLICY_TRIGGERS].sort(), [...PATH_TRIGGERS].sort());
    assert.deepEqual([...POLICY_TARGET_FEATURES].sort(), [...PATH_TARGET_FEATURES].sort());
    for (const feature of PATH_TARGET_FEATURES) {
      assert.deepEqual(
        [...(POLICY_TARGET_ENTITIES[feature] ?? [])].sort(),
        [...(PATH_TARGET_ENTITIES[feature] ?? [])].sort(),
      );
    }
    for (const entity of Object.keys(PATH_EFFECTS) as (keyof typeof PATH_EFFECTS)[]) {
      assert.deepEqual(
        [...(POLICY_EFFECTS[entity] ?? [])].sort(),
        [...(PATH_EFFECTS[entity] ?? [])].sort(),
      );
    }

    // Every executable rule path must satisfy enum guards and engine support.
    for (const path of LINKED_ACTION_SUPPORTED_RULE_PATHS) {
      assert.equal(
        isAllowedLinkedActionSourceEntity(path.sourceFeature, path.sourceEntityType),
        true,
      );
      assert.equal(isAllowedLinkedActionTrigger(path.sourceEntityType, path.triggerType), true);
      assert.equal(
        isAllowedLinkedActionTargetEntity(path.targetFeature, path.targetEntityType),
        true,
      );
      assert.equal(isAllowedLinkedActionEffect(path.targetEntityType, path.effectType), true);
      assert.equal(isLinkedActionTriggerEngineSupported(path.triggerType), true);
      assert.equal(getLinkedActionEffectPolicy(path.effectType).engineSupport, 'implemented');
    }
  });

  it('keeps partial habit increments deferred/hidden and enforces bidirectional retrigger suppression', () => {
    assert.equal(isLinkedActionTriggerEngineSupported('habit.progress_incremented'), false);
    assert.equal(isLinkedActionTriggerAuthoringSupported('habit.progress_incremented'), false);
    assert.equal(
      isSupportedLinkedActionRulePath(
        {
          feature: 'habits',
          entityType: 'habit',
          entityId: 'habit_1',
          triggerType: 'habit.progress_incremented',
        },
        {
          feature: 'todos',
          entityType: 'todo',
          entityId: 'todo_1',
          effect: { kind: 'binary', type: 'todo.complete' },
        },
      ),
      false,
    );

    assert.equal(
      supportsLinkedActionDirectionPolicy({
        directionPolicy: 'bidirectional_peer',
        triggerType: 'habit.completed_for_day',
        effectType: 'workout.log',
      }),
      true,
    );
    assert.equal(
      supportsLinkedActionDirectionPolicy({
        directionPolicy: 'bidirectional_peer',
        triggerType: 'calorie.entry_logged',
        effectType: 'habit.increment',
      }),
      false,
    );
    assert.equal(
      getLinkedActionTriggerPolicy('habit.completed_for_day').retriggerPolicy,
      'suppress_linked_action_origin',
    );
  });
});
