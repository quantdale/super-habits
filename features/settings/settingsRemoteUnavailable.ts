import type { AccountState } from '@/core/auth/account.types';

/**
 * Settings degraded mode for an unreachable cloud backend.
 *
 * The audited prod state: a fresh profile whose Supabase backend is paused
 * showed the "Remote unavailable" badge while the card body still promised
 * "Remote backup is ready when you choose anonymous use or recover an existing
 * account", and "Recover existing backup" stayed enabled against a backend that
 * cannot answer. The portable (file) backup — the path that does work offline —
 * was never named.
 *
 * Keyed to `remote_unavailable` PLUS `remoteUnreachable`, which the account
 * coordinator sets only when this boot's anonymous sign-in attempt failed. A
 * healthy backend with anonymous sign-in disabled is also `remote_unavailable`
 * but email recovery works there, so actions stay enabled. No network probe here.
 */
export type RemoteAccountAvailability = {
  unavailable: boolean;
  /** What works instead, named in the account card. */
  portableBackupHint: string | null;
  /** Why the account actions are inert, shown next to them. */
  disabledReason: string | null;
};

const AVAILABLE: RemoteAccountAvailability = {
  unavailable: false,
  portableBackupHint: null,
  disabledReason: null,
};

export function describeRemoteAccountAvailability(
  state: Pick<AccountState, 'status' | 'remoteUnreachable'>,
): RemoteAccountAvailability {
  if (state.status !== 'remote_unavailable' || state.remoteUnreachable !== true) return AVAILABLE;
  return {
    unavailable: true,
    portableBackupHint:
      'Portable file backup still works: Export data in Portable data below needs no cloud account. Import replaces an empty device only.',
    disabledReason:
      'Account actions are disabled while cloud backup is unavailable, because recovery and sign-in cannot reach the backup service. Your local data was not changed.',
  };
}
