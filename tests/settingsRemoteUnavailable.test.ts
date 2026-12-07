import { describe, expect, it } from 'vitest';
import { decideAccountState } from '@/core/auth/account.domain';
import type {
  AccountAuthEvidence,
  AccountStatus,
  LocalAccountDataState,
} from '@/core/auth/account.types';
import { describeRemoteAccountAvailability } from '@/features/settings/settingsRemoteUnavailable';

/**
 * Prod-readiness item 4: Settings remote-unreachable degraded mode.
 *
 * The audited defect: on a fresh profile whose Supabase backend is unreachable,
 * the "Backup identity" badge said "Remote unavailable" while the body copy
 * still promised "Remote backup is ready when you choose anonymous use or
 * recover an existing account", and "Recover existing backup" stayed enabled
 * against a backend that cannot answer. Nothing pointed at the portable (file)
 * backup, which is the path that does work.
 *
 * The degraded mode is keyed to the SAME account state that already drives the
 * badge — no new detection — so this suite covers:
 *   1. the copy for that state (plainly: cloud backup is unavailable now),
 *   2. the degraded-mode view model (portable pointer + disabled actions),
 *   3. available statuses staying unchanged.
 */

const emptyCounts = Object.fromEntries(
  [
    'todos',
    'habits',
    'habit_completions',
    'pomodoro_sessions',
    'workout_routines',
    'routine_exercises',
    'routine_exercise_sets',
    'workout_logs',
    'workout_session_exercises',
    'calorie_entries',
    'saved_meals',
    'linked_action_rules',
    'linked_action_events',
    'linked_action_executions',
  ].map((entity) => [entity, { total: 0, active: 0, deleted: 0 }]),
) as LocalAccountDataState['counts'];

/** A pristine device: no content, no binding, no pending work. */
function pristineDevice(overrides: Partial<LocalAccountDataState> = {}): LocalAccountDataState {
  return {
    counts: emptyCounts,
    activeUserDataCount: 0,
    deletedUserDataCount: 0,
    hasUserData: false,
    pendingOutboxCount: 0,
    unownedOutboxCount: 0,
    unownedSettingsOutboxCount: 0,
    outboxOwnerIds: [],
    ownerBinding: null,
    ownerBindingProvisional: false,
    ...overrides,
  };
}

function auth(overrides: Partial<AccountAuthEvidence> = {}): AccountAuthEvidence {
  return {
    sessionUserId: null,
    sessionIsAnonymous: null,
    verifiedUserId: null,
    verifiedIsAnonymous: null,
    verifiedEmail: null,
    ...overrides,
  };
}

describe('Settings remote-unreachable copy', () => {
  it('says cloud backup is unavailable instead of promising remote backup is ready', () => {
    // Fresh profile, backend unreachable: a pristine device with no verified
    // remote session lands on `remote_unavailable` — the state the badge reads.
    const decision = decideAccountState({
      configured: true,
      remoteEnabled: true,
      local: pristineDevice(),
      auth: auth(),
    });

    expect(decision.status).toBe('remote_unavailable');
    // The audited sentence must not survive: it promised a working remote.
    expect(decision.message).not.toMatch(/ready when you choose/i);
    // The domain alone cannot tell unreachable from "anonymous sign-in
    // disabled", so it must not claim the service is down.
    expect(decision.message).not.toMatch(/cannot be reached/i);
    expect(decision.message).toMatch(/portable file backup/i);
    expect(
      describeRemoteAccountAvailability({ status: decision.status, remoteUnreachable: true })
        .unavailable,
    ).toBe(true);
  });
});

describe('describeRemoteAccountAvailability', () => {
  it('keeps account actions enabled for remote_unavailable when the service was not shown unreachable', () => {
    // Healthy backend with anonymous sign-in disabled: email recovery works.
    for (const remoteUnreachable of [false, undefined]) {
      expect(
        describeRemoteAccountAvailability({ status: 'remote_unavailable', remoteUnreachable }),
      ).toEqual({ unavailable: false, portableBackupHint: null, disabledReason: null });
    }
  });

  it('points at the portable file backup and disables account actions when the remote is unreachable', () => {
    const availability = describeRemoteAccountAvailability({
      status: 'remote_unavailable',
      remoteUnreachable: true,
    });

    expect(availability).toEqual({
      unavailable: true,
      portableBackupHint:
        'Portable file backup still works: Export data in Portable data below needs no cloud account. Import replaces an empty device only.',
      disabledReason:
        'Account actions are disabled while cloud backup is unavailable, because recovery and sign-in cannot reach the backup service. Your local data was not changed.',
    });
    expect(availability.portableBackupHint).toMatch(/Export data/);
    expect(availability.disabledReason).toMatch(/disabled/);
  });

  it('leaves working remote states exactly as they were', () => {
    const working: AccountStatus[] = [
      'anonymous_ready',
      'protected',
      'protection_pending',
      'sign_in_pending',
      'recovery_required',
      'legacy_owner_unknown',
      'owner_mismatch',
      'account_conflict',
      // A local "cloud off" preference is not unreachability.
      'remote_disabled',
      'not_configured',
      'error',
    ];

    for (const candidate of working) {
      expect(
        describeRemoteAccountAvailability({ status: candidate, remoteUnreachable: true }),
      ).toEqual({
        unavailable: false,
        portableBackupHint: null,
        disabledReason: null,
      });
    }
  });
});
