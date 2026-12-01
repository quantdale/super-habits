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
 * This is keyed to the SAME account state that drives the badge
 * (`remote_unavailable`) and adds no detection of its own: no network probe, no
 * timeout, no backend call.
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
  status: AccountState['status'],
): RemoteAccountAvailability {
  if (status !== 'remote_unavailable') return AVAILABLE;
  return {
    unavailable: true,
    portableBackupHint:
      'Portable file backup still works: Export data in Portable data below needs no cloud account. Import replaces an empty device only.',
    disabledReason:
      'Account actions are disabled while cloud backup is unavailable, because recovery and sign-in cannot reach the backup service. Your local data was not changed.',
  };
}
