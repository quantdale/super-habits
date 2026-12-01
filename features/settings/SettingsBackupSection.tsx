import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/core/ui/Text';
import type { AccountActionResult, AccountState } from '@/core/auth/account.types';
import { useAppTheme } from '@/core/providers/themeContext';
import { useAppBootstrapState } from '@/core/providers/appBootstrapContext';
import type {
  RemoteBackupEntityStatus,
  RestorePreview,
  SyncBackedEntity,
} from '@/core/sync/restore.types';
import { Button } from '@/core/ui/Button';
import {
  SettingsGroup,
  SettingsRow,
  SettingsSectionHeading,
  SettingsStatusPill,
} from './SettingsSharedUi';
import { ScreenSection } from '@/core/ui/ScreenSection';
import { TextField } from '@/core/ui/TextField';
import { ValidationError } from '@/core/ui/ValidationError';
import type { OutboxSummary, SettingsStatusTone } from './settingsShared';
import { describeRemoteAccountAvailability } from './settingsRemoteUnavailable';

const BACKUP_ACCENT = '#0f766e';

const RESTORE_ENTITY_ORDER: SyncBackedEntity[] = [
  'todos',
  'habits',
  'calorie_entries',
  'workout_routines',
];

const RESTORE_ENTITY_LABELS: Record<SyncBackedEntity, string> = {
  todos: 'Todos backup',
  habits: 'Habits backup',
  calorie_entries: 'Calories backup',
  workout_routines: 'Workout backup',
};

const BACKUP_STATE_LABELS: Record<RestorePreview['backupState'], string> = {
  v2_complete: 'Complete (V2)',
  v1_legacy: 'Legacy (V1)',
  unknown: 'Unknown',
  blocked: 'Blocked',
  in_progress: 'In progress',
  invalid: 'Invalid',
  unavailable: 'Unavailable',
};

/**
 * User-facing names for the entity groups a manifest can omit.
 *
 * `RESTORE_ENTITY_LABELS` covers only the four entities the restore surface
 * lists; the coverage disclosure speaks about the whole backup scope, so it
 * names the groups a user would recognize and falls back to the entity key
 * rather than dropping an unfamiliar one.
 */
const BACKUP_SCOPE_LABELS: Record<string, string> = {
  todos: 'todos',
  habits: 'habits',
  habit_completions: 'habit history',
  calorie_entries: 'calorie entries',
  saved_meals: 'saved meals',
  pomodoro_sessions: 'pomodoro sessions',
  workout_routines: 'workout routines',
  routine_exercises: 'routine exercises',
  routine_exercise_sets: 'routine sets',
  workout_session_exercises: 'session exercises',
  workout_session_sets: 'session sets',
  body_weight_entries: 'body weight',
  custom_exercises: 'custom exercises',
  workout_weekly_plan: 'weekly plan',
  workout_schedule_overrides: 'schedule overrides',
  projects: 'projects',
  goals: 'goals',
  daily_plans: 'daily plans',
  linked_action_rules: 'linked action rules',
  settings: 'settings',
};

/**
 * Name the entity groups a manifest did NOT cover.
 *
 * A partial-scope manifest used to be reported as a verified complete backup
 * with its omitted groups invisible; the disclosure belongs next to the
 * completeness claim, not in a diagnostics panel.
 */
function describeMissingEntities(entities: readonly string[] | undefined): string {
  if (!entities || entities.length === 0) return '';
  const names = entities.map((entity) => BACKUP_SCOPE_LABELS[entity] ?? entity);
  if (names.length === 1) return ` Not included in this manifest: ${names[0]}.`;
  return ` Not included in this manifest (${names.length} entity groups): ${names.join(', ')}.`;
}

function describeBackupCoverage(preview: RestorePreview | null): string {
  if (!preview) return 'Backup status is not available yet.';
  switch (preview.backupState) {
    case 'v2_complete': {
      const lastComplete = preview.lastCompleteBackupAt
        ? ` Last complete backup: ${new Date(preview.lastCompleteBackupAt).toLocaleString()}.`
        : '';
      const pending =
        preview.pendingChangeCount > 0
          ? ` ${preview.pendingChangeCount} change(s) pending since the checkpoint.`
          : '';
      // A complete-scope manifest may still be missing entity groups; say so
      // rather than letting "verified complete" cover the omission.
      const missing = describeMissingEntities(preview.missingEntities);
      return `A verified complete V2 backup exists.${lastComplete}${pending}${missing}`;
    }
    case 'v1_legacy':
      return 'Only the legacy V1 backup exists (todos, habits, calorie entries). History and settings are not yet backed up.';
    case 'unknown':
      return 'Backup coverage could not be verified: the remote backup did not answer, so this is not known to be complete, legacy, or absent. Nothing has been changed.';
    case 'blocked':
      // A terminal state, not progress: name the entity and the reason so the
      // user can act instead of watching a backup that will never finish.
      return 'Backup is blocked: some data can never be uploaded, so this backup is permanently incomplete until the cause is fixed. The affected data is listed below and is NOT in the remote backup.';
    case 'in_progress':
      return preview.backfillInProgress
        ? 'Backup upgrade in progress: existing history is being added to the remote backup.'
        : 'Backup in progress: pending changes have not yet reached a complete checkpoint.';
    case 'invalid':
      return 'The remote backup failed verification and cannot be restored as-is.';
    case 'unavailable':
      return 'Remote backup status is unavailable for this account.';
  }
}

function backupCoverageTone(state: RestorePreview['backupState'] | null): SettingsStatusTone {
  switch (state) {
    case 'v2_complete':
      return 'accent';
    case 'in_progress':
    case 'v1_legacy':
    case 'unknown':
      return 'warning';
    case 'blocked':
    case 'invalid':
      return 'danger';
    default:
      return 'neutral';
  }
}

function formatBackupTime(value: string | null) {
  if (!value) return 'No restorable backup timestamp is available yet.';
  return new Date(value).toLocaleString();
}

function describeBackupEntity(status: RemoteBackupEntityStatus) {
  if (status.phaseOneStatus === 'excluded_in_phase_one') {
    const countLabel =
      status.remoteRowCount === null
        ? 'Remote status unavailable.'
        : `${status.remoteRowCount} remote rows.`;
    return `${countLabel} ${status.reason}`;
  }

  if (status.remoteState === 'available') {
    return `${status.remoteRowCount ?? 0} rows backed up.${status.latestUpdatedAt ? ` Latest change: ${formatBackupTime(status.latestUpdatedAt)}` : ''}`;
  }

  if (status.remoteState === 'empty') {
    return 'No remote rows are backed up for this entity yet.';
  }

  if (status.remoteState === 'unavailable') {
    return 'Remote backup is not configured.';
  }

  return status.errorMessage
    ? `Backup status failed to load: ${status.errorMessage}`
    : 'Backup status failed to load.';
}

type SettingsBackupSectionProps = {
  outboxSummary: OutboxSummary;
  restorePreview: RestorePreview | null;
  restoreLoading: boolean;
  restoreRunning: boolean;
  restoreError: string | null;
  /** Per-entity counts from the last successful restore, or null. */
  restoredCounts: { entity: string; count: number }[] | null;
  onRestore: () => void;
  onResolveBackupConflict: () => void;
  resolvingBackupConflict: boolean;
  backupConflictError: string | null;
  accountState: AccountState;
  onProtectAccount: (email: string) => Promise<AccountActionResult>;
  onVerifyAccountProtection: (token: string) => Promise<AccountActionResult>;
  onResendAccountProtection: () => Promise<AccountActionResult>;
  onRequestAccountRecovery: (email: string) => Promise<AccountActionResult>;
  onVerifyAccountRecovery: (token: string) => Promise<AccountActionResult>;
  onResendAccountRecovery: () => Promise<AccountActionResult>;
};

export function SettingsBackupSection({
  outboxSummary,
  restorePreview,
  restoreLoading,
  restoreRunning,
  restoreError,
  restoredCounts,
  onRestore,
  onResolveBackupConflict,
  resolvingBackupConflict,
  backupConflictError,
  accountState,
  onProtectAccount,
  onVerifyAccountProtection,
  onResendAccountProtection,
  onRequestAccountRecovery,
  onVerifyAccountRecovery,
  onResendAccountRecovery,
}: SettingsBackupSectionProps) {
  const { tokens } = useAppTheme();

  const restoreButtonDisabled =
    restoreLoading ||
    restoreRunning ||
    !restorePreview ||
    restorePreview.eligibility.kind !== 'empty_device';
  const restoreButtonLabel = restoreRunning ? 'Restoring...' : 'Restore backup';

  const latestBackupStatusLabel = restoreLoading
    ? 'Loading'
    : restorePreview?.remoteAvailable
      ? 'Available'
      : restorePreview?.eligibility.kind === 'blocked' &&
          restorePreview.eligibility.reason === 'remote_disabled'
        ? 'Local only'
        : 'Not ready';

  const latestBackupStatusTone: SettingsStatusTone =
    latestBackupStatusLabel === 'Available'
      ? 'accent'
      : latestBackupStatusLabel === 'Loading'
        ? 'neutral'
        : latestBackupStatusLabel === 'Local only'
          ? 'warning'
          : 'neutral';

  const restoreEligibilityLabel = restoreLoading
    ? 'Loading'
    : restorePreview?.eligibility.kind === 'empty_device'
      ? 'Allowed'
      : 'Blocked';

  return (
    <ScreenSection>
      <SettingsSectionHeading
        eyebrow="Backup / Sync / Restore"
        title="Backup status and restore"
        accentColor={BACKUP_ACCENT}
      />
      <View className="gap-3">
        <SettingsAccountCard
          accountState={accountState}
          onProtectAccount={onProtectAccount}
          onVerifyAccountProtection={onVerifyAccountProtection}
          onResendAccountProtection={onResendAccountProtection}
          onRequestAccountRecovery={onRequestAccountRecovery}
          onVerifyAccountRecovery={onVerifyAccountRecovery}
          onResendAccountRecovery={onResendAccountRecovery}
        />
        <SettingsGroup accentColor={BACKUP_ACCENT}>
          <SettingsRow
            first
            label="Outbox sync"
            value={outboxSummary.description}
            statusLabel={outboxSummary.statusLabel}
            statusTone={outboxSummary.statusTone}
            accentColor={BACKUP_ACCENT}
          />
          <SettingsRow
            label="Latest restorable backup"
            value={
              restoreLoading
                ? 'Checking remote backup status...'
                : formatBackupTime(restorePreview?.latestRestorableBackupAt ?? null)
            }
            statusLabel={latestBackupStatusLabel}
            statusTone={latestBackupStatusTone}
            accentColor={BACKUP_ACCENT}
          />
          <SettingsRow
            label="Backup coverage"
            value={
              restoreLoading
                ? 'Checking backup completeness...'
                : describeBackupCoverage(restorePreview)
            }
            statusLabel={
              restoreLoading
                ? 'Loading'
                : BACKUP_STATE_LABELS[restorePreview?.backupState ?? 'unavailable']
            }
            statusTone={
              restoreLoading ? 'neutral' : backupCoverageTone(restorePreview?.backupState ?? null)
            }
            accentColor={BACKUP_ACCENT}
          />
          {!restoreLoading && (restorePreview?.recoverableAreas.length ?? 0) > 0 ? (
            <SettingsRow
              label="Recoverable areas"
              value={(restorePreview?.recoverableAreas ?? []).join(' · ')}
              statusLabel="V2 scope"
              statusTone="neutral"
              accentColor={BACKUP_ACCENT}
            />
          ) : null}
          <SettingsRow
            label="Restore rule"
            value={
              restoreLoading
                ? 'Checking whether this device is still eligible for restore.'
                : (restorePreview?.eligibility.message ?? 'Backup status is not available yet.')
            }
            statusLabel={restoreEligibilityLabel}
            statusTone={
              restoreEligibilityLabel === 'Allowed'
                ? 'accent'
                : restoreEligibilityLabel === 'Blocked'
                  ? 'warning'
                  : 'neutral'
            }
            accentColor={BACKUP_ACCENT}
          />
          {restorePreview?.backupConflict ? (
            <View
              className="mt-3 rounded-2xl border px-4 py-3"
              style={{
                borderColor: tokens.warningBorder,
                backgroundColor: tokens.warningBackground,
              }}
            >
              <Text variant="bodyMd" className="font-bold" style={{ color: tokens.warningText }}>
                Backup conflict needs review
              </Text>
              <Text variant="caption" style={{ color: tokens.warningText }}>
                This device has a pending recovery point{' '}
                {restorePreview.backupConflict.localSnapshotId} that predates the newer remote
                recovery point {restorePreview.backupConflict.remoteSnapshotId} (sequence{' '}
                {restorePreview.backupConflict.remoteSequence}). Publication is paused so neither
                recovery point is overwritten silently.
              </Text>
              <Text variant="caption" style={{ color: tokens.warningText }}>
                Keeping this device&apos;s data replaces the remote recovery point with a fresh
                snapshot of this device. The previous remote generation stays retained. To use the
                remote backup instead, export this device&apos;s data and restore on an empty
                device; restore does not merge into non-empty local data.
              </Text>
              <Button
                label={
                  resolvingBackupConflict ? 'Keeping local data...' : "Keep this device's data"
                }
                onPress={onResolveBackupConflict}
                disabled={resolvingBackupConflict || restoreLoading || restoreRunning}
                color={tokens.warningText}
              />
              <ValidationError message={backupConflictError} />
            </View>
          ) : null}
          <SettingsRow
            label="Current backup model"
            value="Backups push synced rows to the remote account."
            explanation="Restore is cautious and empty-device only in this phase, so this page should not be read as full sync or merge support."
            statusLabel="Backup"
            last
          />

          <ValidationError message={restoreError} />
          {/* A successful restore reports WHAT came back, not just "done": a
              three-entity restore and a complete one must not look alike. */}
          {restoredCounts && restoredCounts.length > 0 ? (
            <View className="mt-2 gap-1">
              <Text variant="bodyMd" className="font-bold">
                Restore complete. Records restored:
              </Text>
              {restoredCounts.map(({ entity, count }) => (
                <Text key={entity} variant="caption" tone="muted">
                  {BACKUP_SCOPE_LABELS[entity] ?? entity}: {count.toLocaleString()}
                </Text>
              ))}
            </View>
          ) : null}
          <Button
            label={restoreButtonLabel}
            onPress={onRestore}
            disabled={restoreButtonDisabled}
            color={BACKUP_ACCENT}
          />
        </SettingsGroup>

        <SettingsGroup accentColor={BACKUP_ACCENT}>
          <Text variant="bodyMd" className="font-bold">
            Phase-one coverage
          </Text>

          <View className="mt-4">
            {RESTORE_ENTITY_ORDER.map((entity, index) => (
              <SettingsRow
                key={entity}
                first={index === 0}
                last={index === RESTORE_ENTITY_ORDER.length - 1}
                label={RESTORE_ENTITY_LABELS[entity]}
                value={
                  restoreLoading || !restorePreview
                    ? 'Checking backup coverage...'
                    : describeBackupEntity(restorePreview.entityStatuses[entity])
                }
                statusLabel={
                  restoreLoading || !restorePreview
                    ? 'Loading'
                    : restorePreview.entityStatuses[entity].phaseOneStatus ===
                        'excluded_in_phase_one'
                      ? 'Excluded'
                      : restorePreview.entityStatuses[entity].remoteState === 'available'
                        ? 'Backed up'
                        : restorePreview.entityStatuses[entity].remoteState === 'empty'
                          ? 'Empty'
                          : 'Unavailable'
                }
                statusTone={
                  restoreLoading || !restorePreview
                    ? 'neutral'
                    : restorePreview.entityStatuses[entity].phaseOneStatus ===
                        'excluded_in_phase_one'
                      ? 'warning'
                      : restorePreview.entityStatuses[entity].remoteState === 'available'
                        ? 'accent'
                        : 'neutral'
                }
                accentColor={BACKUP_ACCENT}
              />
            ))}
          </View>

          {restorePreview ? (
            <View
              className="mt-4 rounded-2xl border px-4 py-3"
              style={{ borderColor: tokens.border, backgroundColor: tokens.surfaceElevated }}
            >
              <Text variant="bodyMd" className="font-bold">
                Current restore disclosures
              </Text>
              {restorePreview.disclosures.map((item) => (
                <Text key={item} variant="caption" tone="muted" className="mt-2">
                  {item}
                </Text>
              ))}
            </View>
          ) : null}

          {restorePreview?.warnings.length ? (
            <View
              className="mt-3 rounded-2xl border px-4 py-3"
              style={{
                borderColor: tokens.warningBorder,
                backgroundColor: tokens.warningBackground,
              }}
            >
              <Text variant="bodyMd" className="font-bold" style={{ color: tokens.warningText }}>
                Warnings
              </Text>
              {restorePreview.warnings.map((warning) => (
                <Text
                  key={warning}
                  variant="caption"
                  className="mt-2"
                  style={{ color: tokens.warningText }}
                >
                  {warning}
                </Text>
              ))}
            </View>
          ) : null}
        </SettingsGroup>
      </View>
    </ScreenSection>
  );
}

function maskAccountEmail(email: string | null): string | null {
  if (!email) return null;
  const [local, domain] = email.split('@');
  if (!local || !domain) return null;
  const visible = local.slice(0, 1);
  return `${visible}${'*'.repeat(Math.max(1, Math.min(local.length - 1, 5)))}@${domain}`;
}

function accountStatusLabel(accountState: AccountState): string {
  switch (accountState.status) {
    case 'not_configured':
      return 'Unavailable';
    case 'remote_disabled':
      return 'Local only';
    case 'anonymous_ready':
      return 'Anonymous / unprotected';
    case 'protection_pending':
      return 'Verification pending';
    case 'protected':
      return 'Protected';
    case 'sign_in_pending':
      return 'Sign-in pending';
    case 'recovery_required':
    case 'legacy_owner_unknown':
      return 'Recovery required';
    case 'owner_mismatch':
      return 'Account mismatch';
    case 'account_conflict':
      return 'Account conflict';
    case 'remote_unavailable':
      return 'Remote unavailable';
    case 'error':
      return 'Unavailable';
  }
}

function accountStatusTone(accountState: AccountState): SettingsStatusTone {
  if (accountState.status === 'protected') return 'accent';
  if (accountState.status === 'anonymous_ready') return 'warning';
  if (
    accountState.status === 'owner_mismatch' ||
    accountState.status === 'account_conflict' ||
    accountState.status === 'recovery_required' ||
    accountState.status === 'legacy_owner_unknown'
  ) {
    return 'danger';
  }
  return 'neutral';
}

function SettingsAccountCard({
  accountState,
  onProtectAccount,
  onVerifyAccountProtection,
  onResendAccountProtection,
  onRequestAccountRecovery,
  onVerifyAccountRecovery,
  onResendAccountRecovery,
}: Omit<
  SettingsBackupSectionProps,
  | 'outboxSummary'
  | 'restorePreview'
  | 'restoreLoading'
  | 'restoreRunning'
  | 'restoreError'
  | 'restoredCounts'
  | 'onRestore'
  | 'onResolveBackupConflict'
  | 'resolvingBackupConflict'
  | 'backupConflictError'
>) {
  const { tokens } = useAppTheme();
  const [protectEmail, setProtectEmail] = useState('');
  const [protectCode, setProtectCode] = useState('');
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // Same state that paints the "Remote unavailable" badge: an unreachable
  // backend must not present account actions that cannot reach it.
  const remoteAvailability = describeRemoteAccountAvailability(accountState);
  const actionsDisabled = busy || remoteAvailability.unavailable;
  // Retries the sign-in that failed at boot, so recovery can come back once
  // the service answers again without restarting the app.
  const { refreshAccountState } = useAppBootstrapState();
  const [rechecking, setRechecking] = useState(false);
  const recheckRemote = async () => {
    if (rechecking) return;
    setRechecking(true);
    try {
      await refreshAccountState();
    } catch {
      // State stays as it was; the disabled reason remains visible.
    } finally {
      setRechecking(false);
    }
  };

  useEffect(() => {
    if (!accountState.resendAvailableAt) return undefined;
    const intervalId = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(intervalId);
  }, [accountState.resendAvailableAt]);

  const protectionPending = accountState.status === 'protection_pending';
  const recoveryPending = accountState.status === 'sign_in_pending';
  const ownerRecovery = accountState.canRecoverOwner;
  const importedOwnerRecovery = accountState.canRecoverImportedOwner;
  const canRequestRecovery =
    accountState.canRecoverExisting ||
    accountState.canRecoverOwner ||
    accountState.canRecoverImportedOwner;
  const resendRemaining = accountState.resendAvailableAt
    ? Math.max(0, Math.ceil((accountState.resendAvailableAt - now) / 1_000))
    : 0;
  const resendDisabled = busy || resendRemaining > 0;

  const runAction = async (action: () => Promise<AccountActionResult>) => {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    setActionMessage(null);
    try {
      const result = await action();
      if (result.ok) setActionMessage(result.message);
      else setActionError(result.message);
    } catch {
      setActionError('We could not complete that account action. Your local data was not changed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SettingsGroup accentColor={BACKUP_ACCENT}>
      <Text variant="titleMd">Backup identity</Text>
      <View className="mt-2 self-start">
        <SettingsStatusPill
          label={accountStatusLabel(accountState)}
          tone={accountStatusTone(accountState)}
          accentColor={BACKUP_ACCENT}
        />
      </View>
      <Text variant="caption" tone="muted">
        {accountState.message}
      </Text>

      {remoteAvailability.portableBackupHint ? (
        <View
          className="mt-3 rounded-2xl border px-4 py-3"
          style={{ borderColor: tokens.warningBorder, backgroundColor: tokens.warningBackground }}
        >
          <Text variant="bodyMd" className="font-bold" style={{ color: tokens.warningText }}>
            Cloud backup unavailable
          </Text>
          <Text variant="caption" style={{ color: tokens.warningText }}>
            {remoteAvailability.portableBackupHint}
          </Text>
        </View>
      ) : null}

      {accountState.status === 'protected' && accountState.email ? (
        <Text variant="caption">
          Email: {maskAccountEmail(accountState.email) ?? 'Protected email'}
        </Text>
      ) : null}

      <ValidationError message={actionError} />
      {actionMessage ? (
        <Text variant="caption" tone="muted">
          {actionMessage}
        </Text>
      ) : null}

      {accountState.canProtect && !protectionPending ? (
        <View className="mt-4">
          <TextField
            label="Email for backup recovery"
            value={protectEmail}
            onChangeText={setProtectEmail}
            placeholder="you@example.com"
            keyboardType="default"
            accessibilityLabel="Email for backup recovery"
          />
          <Button
            label={busy ? 'Sending...' : 'Protect backup with email'}
            onPress={() => runAction(() => onProtectAccount(protectEmail))}
            disabled={actionsDisabled}
            color={BACKUP_ACCENT}
          />
        </View>
      ) : null}

      {protectionPending ? (
        <View className="mt-4">
          <TextField
            label="Six-digit verification code"
            value={protectCode}
            onChangeText={setProtectCode}
            placeholder="123456"
            unsignedInteger
            accessibilityLabel="Backup protection verification code"
          />
          <View className="gap-2">
            <Button
              label={busy ? 'Verifying...' : 'Verify email'}
              onPress={() => runAction(() => onVerifyAccountProtection(protectCode))}
              disabled={actionsDisabled}
              color={BACKUP_ACCENT}
            />
            <Button
              label={resendRemaining > 0 ? `Resend code in ${resendRemaining}s` : 'Resend code'}
              onPress={() => runAction(onResendAccountProtection)}
              disabled={resendDisabled}
              variant="ghost"
            />
          </View>
        </View>
      ) : null}

      {canRequestRecovery && !recoveryPending ? (
        <View className="mt-5 border-t pt-4" style={{ borderColor: tokens.border }}>
          <Text variant="bodyMd" className="font-bold">
            {ownerRecovery
              ? 'Sign back into this device account'
              : importedOwnerRecovery
                ? 'Imported backup account required'
                : 'Recover existing backup'}
          </Text>
          <Text variant="caption" tone="muted">
            {ownerRecovery
              ? 'Use the email that protects this device’s backup. Local data stays available while remote backup is paused.'
              : importedOwnerRecovery
                ? 'This dataset was imported from another device and belongs to a protected Super Habits backup account. Sign in with the account that created the portable backup to enable cloud backup.'
                : 'On a new or empty device, sign in to an existing protected account. Account merging is not supported.'}
          </Text>
          {remoteAvailability.disabledReason ? (
            <View className="mt-1">
              <Text variant="caption" style={{ color: tokens.warningText }}>
                {remoteAvailability.disabledReason}
              </Text>
              <View className="mt-2 self-start">
                <Button
                  label={rechecking ? 'Checking...' : 'Check again'}
                  variant="ghost"
                  disabled={busy || rechecking}
                  onPress={() => void recheckRemote()}
                  accessibilityLabel="Check cloud backup connection again"
                />
              </View>
            </View>
          ) : null}
          <View className="mt-3">
            <TextField
              label="Protected account email"
              value={recoveryEmail}
              onChangeText={setRecoveryEmail}
              placeholder="you@example.com"
              accessibilityLabel="Protected account email"
            />
            <Button
              label={
                busy
                  ? 'Sending...'
                  : ownerRecovery || importedOwnerRecovery
                    ? 'Send sign-in code'
                    : 'Recover existing backup'
              }
              onPress={() => runAction(() => onRequestAccountRecovery(recoveryEmail))}
              disabled={actionsDisabled}
              color={BACKUP_ACCENT}
            />
          </View>
        </View>
      ) : null}

      {recoveryPending ? (
        <View className="mt-4">
          <TextField
            label="Six-digit sign-in code"
            value={recoveryCode}
            onChangeText={setRecoveryCode}
            placeholder="123456"
            unsignedInteger
            accessibilityLabel="Account recovery verification code"
          />
          <View className="gap-2">
            <Button
              label={busy ? 'Signing in...' : 'Sign in and continue'}
              onPress={() => runAction(() => onVerifyAccountRecovery(recoveryCode))}
              disabled={actionsDisabled}
              color={BACKUP_ACCENT}
            />
            <Button
              label={resendRemaining > 0 ? `Resend code in ${resendRemaining}s` : 'Resend code'}
              onPress={() => runAction(onResendAccountRecovery)}
              disabled={resendDisabled}
              variant="ghost"
            />
          </View>
        </View>
      ) : null}
    </SettingsGroup>
  );
}
