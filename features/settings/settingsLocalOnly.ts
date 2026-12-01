/**
 * Local-only backup copy (production default).
 *
 * Keyed to ONE fact: this build has cloud accounts turned off
 * (`lib/cloudAccount.ts` `isCloudAccountEnabled()` is false). The copy says what
 * replaces the cloud surfaces instead of describing a paused backend as
 * temporarily "unavailable". Pure strings so e2e and unit checks can share them.
 */

/** Headline for the local-only backup section. */
export const LOCAL_ONLY_STATUS_LABEL = 'Local-only on this device';

/** What the backup path is in a local-only build. */
export const LOCAL_ONLY_BACKUP_HINT =
  'Your data stays on this device. To keep a copy or move to another device, use Export data in Portable data below.';
