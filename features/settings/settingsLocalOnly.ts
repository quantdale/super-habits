/**
 * Local-only backup copy (production default).
 *
 * Keyed to ONE fact — this build has cloud accounts turned off
 * (`lib/cloudAccount.ts` `isCloudAccountEnabled()` false) — and states what
 * replaces the cloud surfaces rather than pretending a paused backend is
 * temporarily "unavailable". Pure strings so the view model stays unit-testable
 * and the Settings surface cannot drift between the account card and the
 * portable pointer.
 */

/** Status pill/label for the local-only backup path. */
export const LOCAL_ONLY_STATUS_LABEL = 'Local-only on this device';

/**
 * What the backup path IS in a local-only build, naming the portable file
 * export as the concrete action.
 */
export const LOCAL_ONLY_BACKUP_HINT =
  'Cloud accounts are off in this build, so no account is created and nothing is uploaded. Export data in Portable data to move a copy to another device.';

/** Why cloud account actions are absent (not "disabled because unreachable"). */
export const LOCAL_ONLY_ACTION_REASON =
  'This build does not create backup accounts, so there is nothing to protect, recover, or sign in to.';
