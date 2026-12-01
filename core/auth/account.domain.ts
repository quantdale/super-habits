import type {
  AccountAuthEvidence,
  AccountStatus,
  LocalAccountDataState,
} from '@/core/auth/account.types';
import { decideImportOriginClaim, importOriginRefusalMessage } from '@/lib/importOrigin';
import {
  isPortableOwnerFingerprint,
  portableOwnerFingerprint,
} from '@/lib/portableOwnerFingerprint';

/** remote_unavailable without a session: the backend may be healthy (e.g. anonymous sign-in disabled). */
export const REMOTE_NO_SESSION_MESSAGE =
  'Cloud backup has no session on this device yet. Recover an existing protected backup with its email, or use portable file backup.';

/** remote_unavailable after this boot's sign-in attempt failed to reach the service. */
export const REMOTE_UNREACHABLE_MESSAGE =
  'Cloud backup is unavailable right now because the backup service cannot be reached. Your local data is safe and keeps working; portable file backup still works.';

export type AccountDecisionInput = {
  configured: boolean;
  remoteEnabled: boolean;
  local: LocalAccountDataState;
  auth: AccountAuthEvidence;
  /**
   * Durable import-origin owner fingerprint recorded by Portable Import V1
   * (`app_meta portable.last_import_owner_fingerprint`), or `null` when the
   * dataset was never imported from a portable file (or the file had no
   * source owner). A populated dataset carrying a fingerprint can only be
   * bound by the account whose fingerprint matches; unrelated accounts fail
   * closed so an imported dataset is never silently claimed.
   */
  importOriginOwnerFingerprint?: string | null;
};

export type AccountDecision = {
  status: AccountStatus;
  bindCurrentUserId: string | null;
  /** Bind a pristine empty dataset to a temporary anonymous session as
   * replaceable (provisional) until first meaningful content exists. */
  bindProvisionalUserId: string | null;
  seedOwnerUserId: string | null;
  shouldCreateAnonymous: boolean;
  canRecoverExisting: boolean;
  canRecoverOwner: boolean;
  canRecoverImportedOwner: boolean;
  canProtect: boolean;
  message: string;
};

const IMPORTED_OWNER_RECOVERY_MESSAGE =
  'This device’s dataset was imported from another device’s backup. Sign in with the account that created it to resume remote backup.';

const hasLocalContent = (local: LocalAccountDataState): boolean =>
  local.hasUserData || local.pendingOutboxCount > 0 || local.ownerBinding !== null;

/** True when the device has no committed user content and no pending sync work
 * of its own, so a provisional anonymous binding may still be replaced. */
const isPristineForReplacement = (local: LocalAccountDataState): boolean =>
  !local.hasUserData &&
  local.pendingOutboxCount === 0 &&
  local.unownedOutboxCount === 0 &&
  local.outboxOwnerIds.length === 0;

export function decideAccountState(input: AccountDecisionInput): AccountDecision {
  const { configured, remoteEnabled, local, auth } = input;
  const importOriginOwnerFingerprint = input.importOriginOwnerFingerprint ?? null;
  const canRecoverExisting =
    isPristineForReplacement(local) &&
    (local.ownerBinding === null || local.ownerBindingProvisional);
  const canRecoverOwner =
    !local.ownerBindingProvisional &&
    local.ownerBinding !== null &&
    local.outboxOwnerIds.every((ownerUserId) => ownerUserId === local.ownerBinding) &&
    auth.verifiedUserId !== local.ownerBinding;
  /**
   * Narrow imported-owner recovery capability. This is NOT generic
   * populated-device account switching: it exists only when a validated
   * Portable Import V1 recorded a source-owner fingerprint on an otherwise
   * UNBOUND populated dataset with no other account's pending backup work.
   * The recorded fingerprint is compatibility metadata; authentication still
   * happens through Supabase, and only the account whose verified UID hashes
   * to the fingerprint may bind the dataset.
   */
  const canRecoverImportedOwner =
    !local.ownerBinding &&
    local.hasUserData &&
    local.outboxOwnerIds.length === 0 &&
    isPortableOwnerFingerprint(importOriginOwnerFingerprint);

  if (!configured) {
    return {
      status: 'not_configured',
      bindCurrentUserId: null,
      bindProvisionalUserId: null,
      seedOwnerUserId: null,
      shouldCreateAnonymous: false,
      canRecoverExisting: false,
      canRecoverOwner: false,
      canRecoverImportedOwner: false,
      canProtect: false,
      message: 'Remote backup is not configured. Super Habits remains local-only.',
    };
  }

  if (!remoteEnabled) {
    return {
      status: 'remote_disabled',
      bindCurrentUserId: null,
      bindProvisionalUserId: null,
      seedOwnerUserId: null,
      shouldCreateAnonymous: false,
      canRecoverExisting: false,
      canRecoverOwner: false,
      canRecoverImportedOwner: false,
      canProtect: false,
      message: 'Remote backup is disabled. Local Super Habits data remains available.',
    };
  }

  if (local.outboxOwnerIds.length > 1) {
    return {
      status: 'account_conflict',
      bindCurrentUserId: null,
      bindProvisionalUserId: null,
      seedOwnerUserId: null,
      shouldCreateAnonymous: false,
      canRecoverExisting: false,
      canRecoverOwner: false,
      canRecoverImportedOwner: false,
      canProtect: false,
      message: 'Backup ownership is conflicting, so remote work is paused until it is recovered.',
    };
  }

  if (
    local.ownerBinding &&
    local.outboxOwnerIds.some((ownerUserId) => ownerUserId !== local.ownerBinding)
  ) {
    return {
      status: 'owner_mismatch',
      bindCurrentUserId: null,
      bindProvisionalUserId: null,
      seedOwnerUserId: null,
      shouldCreateAnonymous: false,
      canRecoverExisting: false,
      canRecoverOwner: false,
      canRecoverImportedOwner: false,
      canProtect: false,
      message:
        'This device has pending backup work for another account. Sign back into the account that owns it.',
    };
  }

  if (local.ownerBinding) {
    // A pristine device with a provisional anonymous binding may still choose
    // Recover Existing; the temporary owner is replaceable until content is
    // committed. A lost session on a pristine device simply starts a fresh
    // temporary anonymous session (pristine implies no remote rows under it).
    const pristineProvisional = local.ownerBindingProvisional && isPristineForReplacement(local);

    if (!auth.verifiedUserId) {
      return {
        status: 'recovery_required',
        bindCurrentUserId: null,
        bindProvisionalUserId: null,
        seedOwnerUserId: null,
        shouldCreateAnonymous: pristineProvisional && auth.sessionUserId === null,
        canRecoverExisting: pristineProvisional,
        canRecoverOwner: canRecoverOwner,
        canRecoverImportedOwner: false,
        canProtect: false,
        message:
          'This device has local data for a previous backup account. Sign in to that account to resume backup.',
      };
    }

    if (auth.verifiedUserId !== local.ownerBinding) {
      return {
        status: 'owner_mismatch',
        bindCurrentUserId: null,
        bindProvisionalUserId: null,
        seedOwnerUserId: null,
        shouldCreateAnonymous: false,
        canRecoverExisting: pristineProvisional,
        canRecoverOwner: canRecoverOwner,
        canRecoverImportedOwner: false,
        canProtect: false,
        message:
          'This device belongs to another backup account. Sign back into the account that owns its backup.',
      };
    }

    const anonymous = auth.verifiedIsAnonymous === true;
    return {
      status: anonymous ? 'anonymous_ready' : 'protected',
      bindCurrentUserId: null,
      bindProvisionalUserId: null,
      seedOwnerUserId: null,
      shouldCreateAnonymous: false,
      canRecoverExisting: pristineProvisional,
      canRecoverOwner: false,
      canRecoverImportedOwner: false,
      canProtect: anonymous,
      message: anonymous
        ? 'Your backup is anonymous. Protect it with a verified email to recover it elsewhere.'
        : 'Your backup is protected and ready to recover on another device.',
    };
  }

  if (local.outboxOwnerIds.length === 1 && !auth.verifiedUserId) {
    return {
      status: 'recovery_required',
      bindCurrentUserId: null,
      bindProvisionalUserId: null,
      seedOwnerUserId: local.outboxOwnerIds[0],
      shouldCreateAnonymous: false,
      canRecoverExisting: false,
      canRecoverOwner: canRecoverOwner,
      canRecoverImportedOwner: false,
      canProtect: false,
      message:
        'Pending backup work identifies a previous account. Sign in to recover remote backup.',
    };
  }

  if (local.outboxOwnerIds.length === 1 && auth.verifiedUserId !== local.outboxOwnerIds[0]) {
    return {
      status: 'owner_mismatch',
      bindCurrentUserId: null,
      bindProvisionalUserId: null,
      seedOwnerUserId: null,
      shouldCreateAnonymous: false,
      canRecoverExisting: false,
      canRecoverOwner: false,
      canRecoverImportedOwner: false,
      canProtect: false,
      message:
        'This device has pending backup work for another account. Sign back into that account.',
    };
  }

  if (!local.ownerBinding && local.unownedOutboxCount > 0) {
    // AUD-SH01-B: the imported-origin restriction is a PRECONDITION on adoption,
    // not a rule of the populated-dataset branch. Before this guard, one pending
    // unowned outbox row (produced by any local edit while remote work was
    // paused) moved execution here and an unrelated temporary account was
    // adopted as the dataset owner.
    const pendingClaim = decideImportOriginClaim({
      importOrigin: importOriginOwnerFingerprint,
      candidateUserId: auth.verifiedUserId,
      candidateIsAnonymous: auth.verifiedIsAnonymous === true,
    });
    if (!pendingClaim.allowed) {
      return {
        status: 'owner_mismatch',
        bindCurrentUserId: null,
        bindProvisionalUserId: null,
        seedOwnerUserId: null,
        shouldCreateAnonymous: false,
        canRecoverExisting: false,
        canRecoverOwner: false,
        // Only the source account may ever claim it, so offer that recovery
        // form to a wrong ANONYMOUS session; a verified non-anonymous account is
        // an outright mismatch (verify signs it out).
        canRecoverImportedOwner:
          pendingClaim.reason === 'temporary_session' && auth.verifiedIsAnonymous === true,
        canProtect: false,
        message: importOriginRefusalMessage(pendingClaim.reason),
      };
    }
    if (
      auth.verifiedUserId &&
      local.outboxOwnerIds.every((ownerUserId) => ownerUserId === auth.verifiedUserId)
    ) {
      return {
        status: auth.verifiedIsAnonymous === true ? 'anonymous_ready' : 'protected',
        bindCurrentUserId: auth.verifiedUserId,
        bindProvisionalUserId: null,
        seedOwnerUserId: null,
        shouldCreateAnonymous: false,
        canRecoverExisting: false,
        canRecoverOwner: false,
        canRecoverImportedOwner: false,
        canProtect: auth.verifiedIsAnonymous === true,
        message:
          auth.verifiedIsAnonymous === true
            ? 'Your backup is anonymous. Protect it with a verified email to recover it elsewhere.'
            : 'Your backup is protected and ready to recover on another device.',
      };
    }
    return {
      status: 'legacy_owner_unknown',
      bindCurrentUserId: null,
      bindProvisionalUserId: null,
      seedOwnerUserId: null,
      shouldCreateAnonymous: false,
      canRecoverExisting: false,
      canRecoverOwner: false,
      canRecoverImportedOwner,
      canProtect: false,
      message: canRecoverImportedOwner
        ? IMPORTED_OWNER_RECOVERY_MESSAGE
        : 'Pending local backup work has no owner evidence. Remote backup is paused until the original account is identified.',
    };
  }

  if (auth.verifiedUserId) {
    const shouldBindLegacy = hasLocalContent(local);
    // Portable Import V1 fail-closed gate: a dataset that was imported from
    // another device's backup records the source owner fingerprint. Only the
    // matching account may bind it; an unrelated verified account must never
    // silently claim imported data.
    const importOriginBlocksBind =
      importOriginOwnerFingerprint !== null &&
      portableOwnerFingerprint(auth.verifiedUserId) !== importOriginOwnerFingerprint;
    if (shouldBindLegacy && importOriginBlocksBind) {
      return {
        status: 'owner_mismatch',
        bindCurrentUserId: null,
        bindProvisionalUserId: null,
        seedOwnerUserId: null,
        shouldCreateAnonymous: false,
        canRecoverExisting: false,
        canRecoverOwner: false,
        // A wrong ANONYMOUS session (temporary T) must still surface the
        // source-account recovery form; a verified non-anonymous account is
        // an owner mismatch and gets no form (verify signs it out).
        canRecoverImportedOwner: canRecoverImportedOwner && auth.verifiedIsAnonymous === true,
        canProtect: false,
        message:
          'This device’s dataset was imported from another backup account. Sign in with the account that created it.',
      };
    }
    const pristineAnonymous = !shouldBindLegacy && auth.verifiedIsAnonymous === true;
    return {
      status: auth.verifiedIsAnonymous === true ? 'anonymous_ready' : 'protected',
      bindCurrentUserId: shouldBindLegacy ? auth.verifiedUserId : null,
      bindProvisionalUserId: pristineAnonymous ? auth.verifiedUserId : null,
      seedOwnerUserId: null,
      shouldCreateAnonymous: false,
      canRecoverExisting: canRecoverExisting && auth.sessionIsAnonymous === true,
      canRecoverOwner: false,
      canRecoverImportedOwner: false,
      canProtect: auth.verifiedIsAnonymous === true,
      message:
        auth.verifiedIsAnonymous === true
          ? 'Your backup is anonymous. Protect it with a verified email to recover it elsewhere.'
          : 'Your backup is protected and ready to recover on another device.',
    };
  }

  if (hasLocalContent(local)) {
    const importedDataset = importOriginOwnerFingerprint !== null;
    return {
      status: local.hasUserData ? 'legacy_owner_unknown' : 'recovery_required',
      bindCurrentUserId: null,
      bindProvisionalUserId: null,
      seedOwnerUserId: null,
      shouldCreateAnonymous: false,
      canRecoverExisting: false,
      canRecoverOwner: false,
      canRecoverImportedOwner: importedDataset && canRecoverImportedOwner,
      canProtect: false,
      message: local.hasUserData
        ? importedDataset
          ? IMPORTED_OWNER_RECOVERY_MESSAGE
          : 'This local dataset has no recoverable owner evidence. Remote backup is paused.'
        : 'Pending backup work needs the account that created it before remote backup can resume.',
    };
  }

  return {
    status: 'remote_unavailable',
    bindCurrentUserId: null,
    bindProvisionalUserId: null,
    seedOwnerUserId: null,
    shouldCreateAnonymous: auth.sessionUserId === null,
    canRecoverExisting: canRecoverExisting,
    canRecoverOwner: false,
    canRecoverImportedOwner: false,
    canProtect: false,
    message: REMOTE_NO_SESSION_MESSAGE,
  };
}

export function isValidAccountEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidAccountOtp(token: string): boolean {
  return /^\d{6}$/.test(token.trim());
}
