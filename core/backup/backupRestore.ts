import { notifyRewardRestore } from '@/core/backup/rewardRestoreSignal';
import { applyRewardBackupRows } from './backupRewards';
import type * as SQLite from 'expo-sqlite';
import { appMetaKeys, setAppMetaJson, setAppMetaText } from '@/core/db/appMeta';
import { getDatabase } from '@/core/db/client';
import {
  getLocalDatasetOwner,
  setLocalDatasetOwner,
  inspectLocalAccountDataState,
} from '@/core/auth/account.data';
import { RestoreAuthChangedError, watchRestoreSession } from '@/core/auth/restoreSession';
import { withSQLiteTransaction } from '@/core/db/transactions';
import { requestHabitReminderReconciliation } from '@/core/notifications/habitReminderSignals';
import { requestWorkoutReminderReconciliation } from '@/core/notifications/workoutReminderSignals';
import { reconcileTodoReminders } from '@/core/notifications/todoReminderScheduler';
import { syncDailyPlanReminder } from '@/core/notifications/dailyPlanReminderScheduler';
import { syncWeeklyReviewReminder } from '@/core/notifications/weeklyReviewReminderScheduler';
import { getSupabaseAuthUserId, isRemoteEnabled, supabase } from '@/lib/supabase';
import { syncEngine, type BlockedOutboxSummary } from '@/core/sync/sync.engine';
import { nowIso } from '@/lib/time';
import { checksumRows } from '@/lib/checksum';
import { parseManifestRow } from './legacySnapshot';
import { setVerifiedGenerationBaseHead } from './generations/capture';
import { recordVerifiedLegacyRestore } from './generations/legacyProvenance';
import {
  parseGenerationManifest,
  decodeGenerationContents,
  type RemoteGenerationMetadata,
} from './generations/generationFormat';
import {
  BACKUP_ENTITIES,
  BACKUP_REWARD_ENTITIES,
  BACKUP_SNAPSHOT_ENTITIES,
  BACKUP_SNAPSHOT_SCOPE_VERSION,
  BACKUP_SETTINGS_ENTITY,
  type BackupRewardRows,
  type BackupSnapshotEntity,
  BACKUP_SCHEMA_VERSION,
  BACKUP_SETTINGS_VERSION,
  BACKUP_SCOPE_VERSION,
  backupEntityColumnsForScope,
  resolveBackupScope,
  type BackupEntity,
  type BackupManifest,
  type RemoteBackupManifestRow,
  type RemoteUserBackupSettingsRow,
} from '@/core/backup/backup.types';
import {
  validateBackupGraph,
  validateBackupRow,
  validateBackupSnapshotRow,
  validateRewardBackupKeys,
} from '@/core/backup/backupValidators';
import { projectCertifiedBackupRows } from '@/core/backup/backupProjection';
import {
  applyRecoverableSettingsToSqlite,
  applyPendingThemeApplication,
  canonicalizeSettingsPayload,
  isValidRecoverableSettings,
  normalizeRecoverableSettings,
  projectCertifiedRecoverableSettings,
  stagePendingThemeApplication,
} from '@/core/backup/backupSettings';
import type {
  CalorieEntry,
  BodyWeightEntry,
  CustomExercise,
  DailyPlan,
  Goal,
  Habit,
  HabitCompletion,
  PomodoroSession,
  Project,
  RoutineExercise,
  RoutineExerciseSet,
  SavedMeal,
  Todo,
  TodoRecurrenceSeries,
  WorkoutLog,
  WorkoutRoutine,
  WorkoutSessionExercise,
  WorkoutSessionSet,
  WorkoutScheduleOverride,
  WorkoutWeeklyPlanEntry,
} from '@/core/db/types';
import type { LinkedActionRuleRow } from '@/core/linked-actions/linkedActions.types';
import type { WeeklyReview } from '@/features/weekly-review/weeklyReview.types';
import { applyRemoteTodos, applyRemoteTodoRecurrenceSeries } from '@/features/todos/todos.data';
import { applyRemoteHabits, applyRemoteHabitCompletions } from '@/features/habits/habits.data';
import {
  applyRemoteCalorieEntries,
  applyRemoteSavedMeals,
} from '@/features/calories/calories.data';
import { applyRemotePomodoroSessions } from '@/features/pomodoro/pomodoro.data';
import { applyRemoteProjects } from '@/features/projects/projects.data';
import { applyRemoteGoals } from '@/features/goals/goals.data';
import { applyRemoteDailyPlans } from '@/features/daily-plan/dailyPlan.data';
import {
  applyRemoteRoutineExercises,
  applyRemoteRoutineExerciseSets,
  applyRemoteWorkoutLogs,
  applyRemoteWorkoutRoutines,
  applyRemoteWorkoutSessionExercises,
  applyRemoteWorkoutSessionSets,
  applyRemoteBodyWeightEntries,
  applyRemoteCustomExercises,
  applyRemoteWorkoutScheduleOverrides,
  applyRemoteWorkoutWeeklyPlan,
} from '@/features/workout/workout.data';
import { applyRemoteLinkedActionRules } from '@/core/linked-actions/linkedActions.data';
import { applyRemoteWeeklyReviews } from '@/features/weekly-review/weeklyReview.data';

export { parseManifestRow } from './legacySnapshot';

/**
 * The complete V2 import sequence, keyed by entity in dependency order
 * (parents before children; settings are staged separately below). The table
 * is the single source of import coverage: a new BACKUP_ENTITIES member
 * cannot silently skip its importer because the exported key list is asserted
 * to equal BACKUP_ENTITIES exactly by the inventory coherence test.
 */
export const RESTORE_IMPORTERS: readonly [
  BackupEntity,
  (db: Parameters<typeof applyRemoteProjects>[0], rows: unknown[]) => Promise<void>,
][] = [
  ['projects', (db, rows) => applyRemoteProjects(db, rows as Project[])],
  ['goals', (db, rows) => applyRemoteGoals(db, rows as Goal[])],
  [
    'todo_recurrence_series',
    (db, rows) => applyRemoteTodoRecurrenceSeries(db, rows as TodoRecurrenceSeries[]),
  ],
  ['todos', (db, rows) => applyRemoteTodos(db, rows as Todo[])],
  ['habits', (db, rows) => applyRemoteHabits(db, rows as Habit[])],
  ['daily_plans', (db, rows) => applyRemoteDailyPlans(db, rows as DailyPlan[])],
  ['habit_completions', (db, rows) => applyRemoteHabitCompletions(db, rows as HabitCompletion[])],
  ['calorie_entries', (db, rows) => applyRemoteCalorieEntries(db, rows as CalorieEntry[])],
  ['saved_meals', (db, rows) => applyRemoteSavedMeals(db, rows as SavedMeal[])],
  ['custom_exercises', (db, rows) => applyRemoteCustomExercises(db, rows as CustomExercise[])],
  ['workout_routines', (db, rows) => applyRemoteWorkoutRoutines(db, rows as WorkoutRoutine[])],
  ['routine_exercises', (db, rows) => applyRemoteRoutineExercises(db, rows as RoutineExercise[])],
  [
    'routine_exercise_sets',
    (db, rows) => applyRemoteRoutineExerciseSets(db, rows as RoutineExerciseSet[]),
  ],
  ['workout_logs', (db, rows) => applyRemoteWorkoutLogs(db, rows as WorkoutLog[])],
  [
    'workout_session_exercises',
    (db, rows) => applyRemoteWorkoutSessionExercises(db, rows as WorkoutSessionExercise[]),
  ],
  [
    'workout_session_sets',
    (db, rows) => applyRemoteWorkoutSessionSets(db, rows as WorkoutSessionSet[]),
  ],
  [
    'workout_weekly_plan',
    (db, rows) => applyRemoteWorkoutWeeklyPlan(db, rows as WorkoutWeeklyPlanEntry[]),
  ],
  [
    'workout_schedule_overrides',
    (db, rows) => applyRemoteWorkoutScheduleOverrides(db, rows as WorkoutScheduleOverride[]),
  ],
  [
    'body_weight_entries',
    (db, rows) => applyRemoteBodyWeightEntries(db, rows as BodyWeightEntry[]),
  ],
  ['pomodoro_sessions', (db, rows) => applyRemotePomodoroSessions(db, rows as PomodoroSession[])],
  [
    'linked_action_rules',
    (db, rows) => applyRemoteLinkedActionRules(db, rows as LinkedActionRuleRow[]),
  ],
  ['weekly_reviews', (db, rows) => applyRemoteWeeklyReviews(db, rows as WeeklyReview[])],
];

export type RestoreV2Result =
  | {
      status: 'restored';
      restoredAt: string;
      generation: number;
      importedCounts: Record<BackupSnapshotEntity, number>;
    }
  | {
      /** No manifest exists for this owner — the legacy V1 path handles it. */
      status: 'legacy';
      ownerUserId: string;
    }
  | {
      status: 'blocked';
      reason: 'remote_disabled' | 'owner_mismatch' | 'local_data_present' | 'remote_unavailable';
      message: string;
    }
  | {
      status: 'invalid';
      reason:
        | 'manifest_missing'
        | 'manifest_malformed'
        | 'unsupported_version'
        | 'incomplete_manifest'
        | 'integrity_mismatch'
        | 'validation_failed'
        | 'dependency_failed'
        | 'fetch_failed'
        | 'auth_changed';
      message: string;
      diagnostics: string[];
    };

export type BackupStateSummary = {
  state:
    | 'v2_complete'
    | 'v1_legacy'
    /** We could not establish which backup generation this remote has. */
    | 'unknown'
    /**
     * At least one outbox record can never push, so this backup is permanently
     * incomplete until the cause is fixed. Distinct from `in_progress`, which
     * means the work is still moving.
     */
    | 'blocked'
    | 'in_progress'
    | 'invalid'
    | 'unavailable';
  lastCompleteAt: string | null;
  lastCompleteGeneration: number | null;
  pendingChangeCount: number;
  backfillInProgress: boolean;
  missingEntities: BackupEntity[];
  /** Entity-level diagnosis for the `blocked` state. */
  blockedEntities: BlockedOutboxSummary[];
};

const PAGE_SIZE = 1_000;

async function fetchManifestRow(ownerUserId: string): Promise<RemoteBackupManifestRow | null> {
  if (!supabase) return null;
  const result = await supabase
    .from('backup_manifest')
    .select('*')
    .eq('user_id', ownerUserId)
    .limit(1);
  if (result.error) {
    throw Object.assign(
      new Error(`[restore] Failed to fetch backup manifest: ${result.error.message}`),
      { code: result.error.code },
    );
  }
  const row = (result.data?.[0] ?? null) as RemoteBackupManifestRow | null;
  return row;
}

/**
 * Fetch exactly one owner-scoped recoverable-settings row BEFORE any local
 * write. Every Supabase `{ error }` — including `{ data: null, error: {...} }`
 * — is a restore failure, never a silent "settings absent" skip: the manifest
 * declares a settings snapshot, so its row must exist and verify.
 */
async function fetchRemoteRecoverableSettings(
  ownerUserId: string,
): Promise<RemoteUserBackupSettingsRow | null> {
  if (!supabase) {
    throw new Error('[restore] Remote backup is not configured.');
  }
  const result = await supabase
    .from('user_backup_settings')
    .select('*')
    .eq('user_id', ownerUserId)
    .limit(1);
  if (result.error) {
    throw Object.assign(
      new Error(`[restore] Failed to fetch user_backup_settings: ${result.error.message}`),
      { code: result.error.code },
    );
  }
  return (result.data?.[0] ?? null) as RemoteUserBackupSettingsRow | null;
}

/**
 * True when the manifest fetch failed because the remote does not have the V2
 * tables yet (pre-migration server or a non-Supabase stub). In that case the
 * backup can only be legacy V1 — restore must fall back instead of failing.
 *
 * An EMPTY or unrecognized message is deliberately NOT a match: a proxy that
 * swallows the body and an empty PostgREST error are indistinguishable from a
 * transient outage, and classifying either as "legacy" silently downgrades a
 * complete V2 backup to a three-entity restore that then reports success with
 * most of the dataset missing (harden-silent-failure-certification 1.2).
 */
export function isMissingV2RemoteTableError(error: unknown): boolean {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
  if (code === 'PGRST205' || code === '42P01') return true;
  const message = error instanceof Error ? error.message : String(error);
  if (message.trim().length === 0) return false;
  return (
    /PGRST205/i.test(message) ||
    /relation .*backup_manifest.* does not exist/i.test(message) ||
    /does not exist/i.test(message) ||
    /404/i.test(message) ||
    /not found/i.test(message)
  );
}

/**
 * Three-valued result of the V2 capability probe.
 *
 * The discriminating property is whether the TRANSPORT succeeded, not which URL
 * was used: two endpoints can both fail through the same proxy with the same
 * empty message, so a second identical probe cannot establish absence.
 */
export type V2CapabilityProbe =
  /** The remote answered, and the V2 tables are present. */
  | { kind: 'present' }
  /** The remote answered, and reported the V2-only table absent. */
  | { kind: 'absent'; evidence: string }
  /** The transport itself failed; nothing about V2 presence was established. */
  | { kind: 'indeterminate'; reason: string };

/**
 * Capability probe behind the legacy classification: query a V2-only table
 * BEFORE downgrading, and separate "the remote answered and says the table is
 * absent" from "the request never got an answer".
 *
 * - answered + readable -> `present` (the original error was transient)
 * - answered + missing-style -> `absent` (genuinely pre-migration)
 * - transport failure (network, timeout, 5xx, empty body, CORS) -> `indeterminate`
 */
export async function probeV2TablesPresent(ownerUserId: string): Promise<V2CapabilityProbe> {
  try {
    await fetchRemoteRecoverableSettings(ownerUserId);
    return { kind: 'present' };
  } catch (probeError) {
    const probeMessage = probeError instanceof Error ? probeError.message : String(probeError);
    if (probeMessage.trim().length === 0) {
      return {
        kind: 'indeterminate',
        reason:
          'the V2 capability probe failed with an empty error message, so absence cannot be established',
      };
    }
    if (isMissingV2RemoteTableError(probeError)) {
      return { kind: 'absent', evidence: probeMessage };
    }
    return {
      kind: 'indeterminate',
      reason: `the V2 capability probe failed without a missing-table answer: ${probeMessage}`,
    };
  }
}

/**
 * Resolve and read the owner's PUBLISHED generation, when one exists
 * (`AUD-SH02-A`/`D`).
 *
 * Restore must read immutable published content, not the mutable current-row
 * store: that store is exactly what the audited transport overwrote, so a
 * generation-1 manifest could certify bytes that no longer existed. This resolves
 * ONE head generation up front and reads only that snapshot's chunks, so a
 * concurrent publication cannot mix content and an interrupted upload can never
 * be mistaken for a complete recovery point.
 *
 * Returns `null` when the remote has no generation capability or no published
 * head — the caller then falls back to the supported legacy/scope-2 path, which
 * remains readable.
 *
 * @param ownerUserId the restoring owner
 */
async function fetchPublishedGenerationRows(ownerUserId: string): Promise<{
  snapshotId: string;
  rowsByEntity: Map<string, Record<string, unknown>[]>;
  manifest: BackupManifest;
  rewards: BackupRewardRows | null;
  settingsRow: RemoteUserBackupSettingsRow;
} | null> {
  if (!supabase) return null;
  const head = await supabase
    .from('backup_generation_head')
    .select('snapshot_id, sequence')
    .eq('user_id', ownerUserId)
    .limit(1);
  if (!head) throw new Error('[restore] Published-head inspection returned no response.');
  if (head.error) {
    // PostgREST reports a missing table with a structured code. A generic
    // proxy 404 leaves the published head unknown, so mutable rows are unsafe.
    if (
      head.error.code === 'PGRST205' ||
      (head.error.code === '42P01' &&
        /relation "(?:public\.)?backup_generation_head" does not exist/i.test(head.error.message))
    ) {
      return null;
    }
    throw new Error(`[restore] Published-head inspection failed: ${head.error.message}`);
  }
  const headRow = head.data?.[0] as { snapshot_id: string; sequence: number } | undefined;
  if (!headRow) return null;
  // Once a head exists every later error is fatal. No legacy fallback can hide
  // a corrupt/missing published snapshot or mix mutable rows with its content.
  const metadataResult = await supabase
    .from('backup_generation')
    .select('*')
    .eq('user_id', ownerUserId)
    .eq('snapshot_id', headRow.snapshot_id)
    .limit(1);
  if (metadataResult.error || !metadataResult.data?.[0])
    throw new Error(
      `[restore] Published generation metadata unavailable: ${metadataResult.error?.message ?? 'missing snapshot'}`,
    );
  const metadata = metadataResult.data[0] as RemoteGenerationMetadata;
  const parsedManifest = parseGenerationManifest(metadata, headRow, ownerUserId);
  const chunks = [];
  for (let from = 0; ; from += 250) {
    const result = await supabase
      .from('backup_generation_chunk')
      .select('entity, ordinal, payload, checksum')
      .eq('user_id', ownerUserId)
      .eq('snapshot_id', headRow.snapshot_id)
      .order('entity', { ascending: true })
      .order('ordinal', { ascending: true })
      .range(from, from + 249);
    if (result.error)
      throw new Error(`[restore] Published generation chunks unavailable: ${result.error.message}`);
    const page = (result.data ?? []) as {
      entity: string;
      ordinal: number;
      payload: string;
      checksum: string;
    }[];
    chunks.push(...page.map((entry) => ({ ...entry, snapshotId: headRow.snapshot_id })));
    if (page.length < 250) break;
  }
  const decoded = decodeGenerationContents(parsedManifest, chunks);
  if (!isValidRecoverableSettings(decoded.settingsPayload))
    throw new Error('[restore] Published settings payload is malformed.');
  const settingsPayload = normalizeRecoverableSettings(decoded.settingsPayload);
  // The new protocol was verified above against its own frozen byte contract.
  // Adapt its verified content to the common row/graph/import pipeline; legacy
  // manifests continue using their original checksums, unchanged.
  const generationEntities = BACKUP_ENTITIES.filter((entity) => entity in parsedManifest.entities);
  const includesRewards = parsedManifest.scopeVersion === BACKUP_SNAPSHOT_SCOPE_VERSION;
  // Adapt the feature rows to the existing mutable-scope pipeline. Reward
  // chunks have already been checksummed against the immutable manifest.
  const featureScope = includesRewards ? BACKUP_SCOPE_VERSION : parsedManifest.scopeVersion;
  const generationColumns = backupEntityColumnsForScope(featureScope);
  const manifest: BackupManifest = {
    backupSchemaVersion: parsedManifest.backupSchemaVersion,
    backupScopeVersion: featureScope,
    generation: parsedManifest.sequence,
    completedAt: parsedManifest.capturedAt,
    entityMetadata: Object.fromEntries(
      generationEntities.map((entity) => [
        entity,
        checksumRows(decoded.rowsByEntity.get(entity) ?? [], generationColumns[entity]),
      ]),
    ),
    settingsVersion: parsedManifest.settingsVersion,
    settingsMetadata: {
      version: parsedManifest.settingsVersion,
      checksum: canonicalizeSettingsPayload(settingsPayload),
    },
  };
  return {
    snapshotId: headRow.snapshot_id,
    rowsByEntity: decoded.rowsByEntity,
    manifest,
    rewards: includesRewards
      ? Object.fromEntries(
          BACKUP_REWARD_ENTITIES.map((entity) => [entity, decoded.rowsByEntity.get(entity) ?? []]),
        )
      : null,
    settingsRow: {
      user_id: ownerUserId,
      settings_version: parsedManifest.settingsVersion,
      payload: settingsPayload,
      updated_at: parsedManifest.capturedAt,
    },
  };
}

async function fetchRemoteRows(
  entity: BackupEntity,
  ownerUserId: string,
): Promise<Record<string, unknown>[]> {
  if (!supabase) {
    throw new Error('[restore] Remote backup is not configured.');
  }
  const rows: Record<string, unknown>[] = [];
  let from = 0;
  while (true) {
    const to = from + PAGE_SIZE - 1;
    const result = await supabase
      .from(entity)
      .select('*')
      .eq('user_id', ownerUserId)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to);
    if (result.error) {
      throw new Error(`[restore] Failed to fetch ${entity}: ${result.error.message}`);
    }
    const batch = (result.data ?? []) as Record<string, unknown>[];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }
  return rows;
}

/**
 * Single definition of "the device is empty for a destructive restore":
 * no user data (active or deleted) in ANY user-owned table, and no pending
 * or unowned outbox work. Both the V1 and V2 restore paths use this.
 */
export function isDeviceEmptyForRestore(
  local: Awaited<ReturnType<typeof inspectLocalAccountDataState>>,
): boolean {
  return (
    !local.hasUserData &&
    local.pendingOutboxCount === 0 &&
    local.unownedOutboxCount === 0 &&
    local.outboxOwnerIds.length === 0
  );
}

/**
 * Device emptiness for the PORTABLE (file) import path only.
 *
 * RA-BKP-01 (Critical, reproduced at runtime): on a local-only build nothing
 * drains `sync_outbox`, so changing any preference leaves one unowned
 * synthetic `user_backup_settings` intent behind. `isDeviceEmptyForRestore`
 * counts every outbox row, so that single row permanently blocked portable
 * import — the only backup/restore path a local-only build has.
 *
 * This predicate therefore ignores outbox rows that are BOTH synthetic
 * settings intents AND unowned. It is deliberately narrow:
 * - an OWNED settings row still blocks (a real account has pending backup work);
 * - every real entity row still blocks (active or tombstoned);
 * - any owned outbox row still blocks.
 *
 * Cloud restore keeps using `isDeviceEmptyForRestore` unchanged.
 */
export function isDeviceEmptyForPortableImport(
  local: Awaited<ReturnType<typeof inspectLocalAccountDataState>>,
): boolean {
  const ignoredSettingsRows = local.unownedSettingsOutboxCount ?? 0;
  return (
    !local.hasUserData &&
    local.pendingOutboxCount - ignoredSettingsRows === 0 &&
    local.unownedOutboxCount - ignoredSettingsRows === 0 &&
    local.outboxOwnerIds.length === 0
  );
}

/**
 * Delete the unowned synthetic settings intents inside the CALLER's transaction.
 *
 * Called by portable import so an imported device does not carry the
 * pre-import device's stale preference intents. The import itself sets
 * `backupDirty = '1'` and clears the backfill markers, so `ensureBackupBackfill`
 * re-captures settings if cloud is ever enabled. Owned rows are never touched.
 * Returns the number of rows removed.
 */
export async function deleteUnownedBackupSettingsOutboxRows(
  db: SQLite.SQLiteDatabase,
): Promise<number> {
  const result = await db.runAsync(
    `DELETE FROM sync_outbox
     WHERE entity = ?
       AND (owner_user_id IS NULL OR owner_user_id = '')`,
    [BACKUP_SETTINGS_ENTITY],
  );
  return Number(result.changes ?? 0);
}

/**
 * Restore V2: fetch manifest → prefetch + validate EVERYTHING → verify
 * integrity + dependency graph → complete emptiness guard → ONE SQLite
 * transaction import with no historical side effects. Any failure leaves the
 * local database untouched.
 */
export async function restoreFromRemoteBackupV2(): Promise<RestoreV2Result> {
  if (!isRemoteEnabled()) {
    return {
      status: 'blocked',
      reason: 'remote_disabled',
      message: 'Remote backup is disabled in local-only mode.',
    };
  }
  const ownerUserId = await getSupabaseAuthUserId();
  if (!ownerUserId) {
    return {
      status: 'blocked',
      reason: 'remote_unavailable',
      message: 'Remote backup authentication is unavailable for the current account.',
    };
  }

  const session = watchRestoreSession(ownerUserId);
  try {
    const result = await restoreBackupForOwner(ownerUserId, session.assertCurrent);
    if (result.status === 'legacy') session.assertCurrent();
    return result;
  } catch (error) {
    if (!(error instanceof RestoreAuthChangedError)) throw error;
    return { status: 'invalid', reason: 'auth_changed', message: error.message, diagnostics: [] };
  } finally {
    session.close();
  }
}

async function restoreBackupForOwner(
  ownerUserId: string,
  assertCurrentSession: () => void,
): Promise<RestoreV2Result> {
  const db = await getDatabase();
  const localOwner = await getLocalDatasetOwner(db);
  if (localOwner && localOwner !== ownerUserId) {
    return {
      status: 'blocked',
      reason: 'owner_mismatch',
      message: 'Restore is paused because this device is signed into a different backup account.',
    };
  }

  // Complete emptiness guard (all user tables + outbox), matching Recoverable
  // Account V1's inventory. A device with only pomodoro history is NOT empty.
  const localState = await inspectLocalAccountDataState(db);
  if (!isDeviceEmptyForRestore(localState)) {
    return {
      status: 'blocked',
      reason: 'local_data_present',
      message: 'Restore is only available on an empty device; existing local data blocks import.',
    };
  }

  let published: Awaited<ReturnType<typeof fetchPublishedGenerationRows>>;
  try {
    published = await fetchPublishedGenerationRows(ownerUserId);
  } catch (error) {
    return {
      status: 'invalid',
      reason: 'fetch_failed',
      message: error instanceof Error ? error.message : String(error),
      diagnostics: ['Published generation could not be verified; legacy fallback refused.'],
    };
  }
  let manifestRow: RemoteBackupManifestRow | null = null;
  try {
    if (!published) manifestRow = await fetchManifestRow(ownerUserId);
  } catch (error) {
    // A server without the V2 tables yet (pre-migration) has no manifest
    // endpoint: treat that as a legacy-only backup instead of failing the
    // whole restore. Genuine network errors stay invalid.
    if (isMissingV2RemoteTableError(error)) {
      // The matcher is broad on purpose (proxies/stubs phrase 404s many
      // ways), so confirm with a second V2-only probe before downgrading:
      // a transient error that merely LOOKS like a missing table must not
      // send a V2 backup down the 3-entity legacy path that reports success
      // with most of the dataset silently missing.
      const probe = await probeV2TablesPresent(ownerUserId);
      if (probe.kind === 'absent') {
        return { status: 'legacy', ownerUserId };
      }
      if (probe.kind === 'present') {
        return {
          status: 'invalid',
          reason: 'fetch_failed',
          message: error instanceof Error ? error.message : String(error),
          diagnostics: [
            'manifest fetch looked like a missing V2 table, but the user_backup_settings probe found V2 tables — treated as a transient failure, not a legacy server',
          ],
        };
      }
      // No evidence either way: refuse to claim legacy, because a legacy
      // classification is a promise that most of the dataset is absent.
      return {
        status: 'invalid',
        reason: 'fetch_failed',
        message: error instanceof Error ? error.message : String(error),
        diagnostics: [
          `manifest fetch looked like a missing V2 table, but V2 presence is UNKNOWN: ${probe.reason}`,
        ],
      };
    }
    const rawMessage = error instanceof Error ? error.message : String(error);
    // An empty or unrecognized message is NOT evidence that the V2 tables are
    // missing, so it can never become a legacy classification. Say so in the
    // record: "invalid" with no stated reason is the same unverified outcome one
    // level up.
    let notDowngraded: string;
    if (rawMessage.trim().length === 0) {
      notDowngraded =
        'The manifest fetch failed with an EMPTY error message, so V2 capability is UNKNOWN. An empty message is not evidence of a pre-migration remote, and this backup was NOT downgraded to the legacy 3-entity path.';
    } else {
      notDowngraded =
        'The manifest fetch failed without a missing-table answer, so V2 capability is UNKNOWN. This backup was NOT downgraded to the legacy 3-entity path.';
    }
    return {
      status: 'invalid',
      reason: 'fetch_failed',
      message: rawMessage,
      diagnostics: [notDowngraded],
    };
  }
  if (!published && !manifestRow) {
    // Legacy V1 backup (or no backup): the V1 coordinator path handles it.
    return { status: 'legacy', ownerUserId };
  }

  const manifest = published?.manifest ?? parseManifestRow(manifestRow);
  if (!manifest) {
    return {
      status: 'invalid',
      reason: 'manifest_malformed',
      message: 'The remote backup manifest is malformed.',
      diagnostics: ['manifest row failed structural validation'],
    };
  }
  if (manifest.backupSchemaVersion > BACKUP_SCHEMA_VERSION) {
    return {
      status: 'invalid',
      reason: 'unsupported_version',
      message: `This backup uses schema version ${manifest.backupSchemaVersion}, which this app cannot restore.`,
      diagnostics: [`backup_schema_version=${manifest.backupSchemaVersion}`],
    };
  }
  if (manifest.backupSchemaVersion < BACKUP_SCHEMA_VERSION) {
    return {
      status: 'invalid',
      reason: 'unsupported_version',
      message: `This backup uses legacy schema version ${manifest.backupSchemaVersion}; restore it through the legacy path.`,
      diagnostics: [`backup_schema_version=${manifest.backupSchemaVersion}`],
    };
  }
  // Resolve the exact recoverable scope this manifest certifies. Historical
  // manifests (no explicit scope version) are matched by their EXACT entity
  // set; an unknown/partial set is rejected rather than permissively treated
  // as a subset. A resolved scope guarantees the manifest's entityMetadata
  // covers precisely that scope's entity set.
  const scope = resolveBackupScope({
    backupScopeVersion: manifest.backupScopeVersion,
    entityMetadata: manifest.entityMetadata,
  });
  if (!scope) {
    return {
      status: 'invalid',
      reason: 'unsupported_version',
      message: 'The remote backup uses an unrecognized or partial recoverable scope.',
      diagnostics: ['recoverable scope does not match any known epoch'],
    };
  }

  // Prefetch ONLY the scope's entities before any local write; validate and
  // verify everything. Limiting to the resolved scope also keeps historical
  // restores from querying planning tables that did not exist when the backup
  // was taken. Entities are independent remote reads for the same owner and
  // the device is guaranteed empty, so they fetch concurrently instead of
  // paying ~21 sequential round-trip chains (each paginated).
  const rowsByEntity: Partial<Record<BackupEntity, Record<string, unknown>[]>> = {};
  /** Supplied by a published generation, when one exists (review finding 6). */
  const generationSettingsRow = published?.settingsRow ?? null;
  try {
    if (published) {
      for (const entity of scope.entitySet)
        rowsByEntity[entity] = published.rowsByEntity.get(entity) ?? [];
    } else {
      const fetched = await Promise.all(
        scope.entitySet.map((entity) => fetchRemoteRows(entity, ownerUserId)),
      );
      scope.entitySet.forEach((entity, index) => {
        rowsByEntity[entity] = fetched[index];
      });
    }
  } catch (error) {
    return {
      status: 'invalid',
      reason: 'fetch_failed',
      message: error instanceof Error ? error.message : String(error),
      diagnostics: [],
    };
  }

  const diagnostics: string[] = [];
  for (const entity of scope.entitySet) {
    for (const row of rowsByEntity[entity] ?? []) {
      const validation = validateBackupRow(entity, row);
      if (!validation.ok) {
        diagnostics.push(`${entity}: ${validation.errors.join('; ')}`);
      }
    }
  }
  const rewards = published?.rewards ?? {};
  for (const entity of BACKUP_REWARD_ENTITIES) {
    for (const row of rewards[entity] ?? []) {
      const validation = validateBackupSnapshotRow(entity, row);
      if (!validation.ok) diagnostics.push(`${entity}: ${validation.errors.join('; ')}`);
    }
  }
  diagnostics.push(...validateRewardBackupKeys(rewards));
  if (diagnostics.length > 0) {
    return {
      status: 'invalid',
      reason: 'validation_failed',
      message: 'The remote backup contains malformed rows and was not imported.',
      diagnostics: diagnostics.slice(0, 50),
    };
  }

  const scopeColumns = backupEntityColumnsForScope(scope.scope);
  for (const entity of scope.entitySet) {
    const rows = rowsByEntity[entity] ?? [];
    const expected = manifest.entityMetadata[entity];
    const actual = checksumRows(rows, scopeColumns[entity]);
    if (!expected || expected.count !== actual.count || expected.checksum !== actual.checksum) {
      return {
        status: 'invalid',
        reason: 'integrity_mismatch',
        message: `The remote backup failed integrity verification for ${entity}.`,
        diagnostics: [
          `${entity}: expected count=${expected?.count ?? '?'} checksum=${expected?.checksum ?? '?'}; ` +
            `actual count=${actual.count} checksum=${actual.checksum}`,
        ],
      };
    }
  }

  const certifiedRows = projectCertifiedBackupRows(rowsByEntity, scope.entitySet, scopeColumns);
  const graphErrors = validateBackupGraph(certifiedRows);
  if (graphErrors.length > 0) {
    return {
      status: 'invalid',
      reason: 'dependency_failed',
      message: 'The remote backup has broken relationships and was not imported.',
      diagnostics: graphErrors.slice(0, 50),
    };
  }

  // Settings are part of the coherent recovery point. The manifest certifies
  // a settings snapshot (closure contract): the row must exist, carry the
  // supported contract version, survive runtime normalization, and hash to
  // the certified checksum — ALL before any local write. Every Supabase
  // `{ error }` here is a restore failure.
  if (!manifest.settingsMetadata) {
    return {
      status: 'invalid',
      reason: 'incomplete_manifest',
      message: 'The remote backup manifest does not certify settings integrity.',
      diagnostics: ['missing settings_metadata (settings integrity) in backup_manifest'],
    };
  }
  // When a published generation exists it supplies BOTH the settings row and the
  // manifest, so nothing below can mix generations.
  let settingsRow: RemoteUserBackupSettingsRow | null = generationSettingsRow;
  if (!settingsRow) {
    // Only when no published generation supplied it (review finding 6): the
    // mutable settings row must never be paired with a generation's entities.
    try {
      settingsRow = await fetchRemoteRecoverableSettings(ownerUserId);
    } catch (error) {
      return {
        status: 'invalid',
        reason: 'fetch_failed',
        message: error instanceof Error ? error.message : String(error),
        diagnostics: [],
      };
    }
  }
  if (!settingsRow) {
    return {
      status: 'invalid',
      reason: 'incomplete_manifest',
      message: 'The remote backup declares a settings snapshot but has no settings row.',
      diagnostics: ['missing user_backup_settings row for the declared settings snapshot'],
    };
  }
  if (settingsRow.user_id !== ownerUserId) {
    return {
      status: 'invalid',
      reason: 'validation_failed',
      message: 'The remote backup settings row does not belong to the verified owner.',
      diagnostics: ['user_backup_settings.user_id does not match the restore owner'],
    };
  }
  // Settings version gate (epoch-aware): the row, the manifest, and the
  // manifest's settings metadata must agree on ONE supported contract version.
  // The current version canonicalizes with the live field set; a historical V2
  // payload verifies against the frozen V2 canonical text, a historical V3
  // payload against the frozen V3 text. Anything else fails closed as
  // unsupported_version.
  const settingsVersion = settingsRow.settings_version;
  const isCurrentSettingsVersion = settingsVersion === BACKUP_SETTINGS_VERSION;
  const isHistoricalSettingsV2 = settingsVersion === 2;
  const isHistoricalSettingsV3 = settingsVersion === 3;
  const isHistoricalSettingsV4 = settingsVersion === 4;
  if (
    (!isCurrentSettingsVersion &&
      !isHistoricalSettingsV2 &&
      !isHistoricalSettingsV3 &&
      !isHistoricalSettingsV4) ||
    settingsRow.settings_version !== manifest.settingsVersion ||
    settingsRow.settings_version !== manifest.settingsMetadata.version
  ) {
    return {
      status: 'invalid',
      reason: 'unsupported_version',
      message: `The remote backup carries an unsupported settings version ${settingsRow.settings_version}.`,
      diagnostics: [
        `user_backup_settings.settings_version=${settingsRow.settings_version}; ` +
          `manifest settings_version=${manifest.settingsVersion}; ` +
          `settings_metadata.version=${manifest.settingsMetadata.version}`,
      ],
    };
  }
  if (!isValidRecoverableSettings(settingsRow.payload)) {
    return {
      status: 'invalid',
      reason: 'validation_failed',
      message: 'The remote backup settings payload is malformed and was not imported.',
      diagnostics: ['user_backup_settings payload failed runtime validation'],
    };
  }
  const normalizedSettings = projectCertifiedRecoverableSettings(
    settingsRow.payload,
    settingsVersion,
  );
  const historicalSettingsVersion = isHistoricalSettingsV2
    ? 2
    : isHistoricalSettingsV3
      ? 3
      : isHistoricalSettingsV4
        ? 4
        : undefined;
  const settingsChecksum = canonicalizeSettingsPayload(normalizedSettings, {
    settingsVersion: historicalSettingsVersion ?? BACKUP_SETTINGS_VERSION,
  });
  if (settingsChecksum !== manifest.settingsMetadata.checksum) {
    return {
      status: 'invalid',
      reason: 'integrity_mismatch',
      message: 'The remote backup settings failed integrity verification.',
      diagnostics: [
        `settings: expected checksum=${manifest.settingsMetadata.checksum}; actual=${settingsChecksum}`,
      ],
    };
  }

  // Re-verify identity immediately before the import transaction.
  assertCurrentSession();
  const refreshedOwnerUserId = await getSupabaseAuthUserId();
  if (refreshedOwnerUserId !== ownerUserId) throw new RestoreAuthChangedError();

  const restoredAt = nowIso();
  let localRowsAppeared = false;
  let ownerChanged = false;
  await withSQLiteTransaction(db, async (transactionDb) => {
    assertCurrentSession();
    // Re-verify complete emptiness and owner INSIDE the transaction: local
    // rows written between the preview and this point must abort the import.
    const transactionState = await inspectLocalAccountDataState(transactionDb);
    if (!isDeviceEmptyForRestore(transactionState)) {
      localRowsAppeared = true;
      return;
    }
    const transactionOwner = await getLocalDatasetOwner(transactionDb);
    if (transactionOwner && transactionOwner !== ownerUserId) {
      ownerChanged = true;
      return;
    }

    // Dependency order: parents before children (Projects → Goals →
    // Todos/Habits → Daily Plans; workout_session_sets after its session
    // exercises); settings staged and applied after full validation (already
    // done above). Rows were runtime-validated and integrity-verified above;
    // the ordered importer table applies every scope entity exactly once.
    for (const [entity, apply] of RESTORE_IMPORTERS) {
      await apply(transactionDb, certifiedRows[entity] ?? []);
    }

    await applyRewardBackupRows(transactionDb, rewards, restoredAt);
    if (published?.rewards) {
      await setAppMetaText(
        transactionDb,
        appMetaKeys.backupRewardSnapshotScope,
        String(BACKUP_SNAPSHOT_SCOPE_VERSION),
      );
    }

    // Settings: the payload was fetched and integrity-verified ABOVE, before
    // this transaction began. SQLite-backed settings join the transaction
    // directly; theme (AsyncStorage) is staged durably here and applied after
    // commit with restart reconciliation. NO network call happens inside this
    // transaction.
    await applyRecoverableSettingsToSqlite(transactionDb, normalizedSettings);
    await stagePendingThemeApplication(transactionDb, normalizedSettings, restoredAt);

    await setAppMetaText(
      transactionDb,
      appMetaKeys.lastRestoreSignature,
      String(manifest.generation),
    );
    await setAppMetaText(transactionDb, appMetaKeys.lastRestoreAt, restoredAt);
    // The restored dataset came FROM the remote backup: the local backup
    // scope is already complete for it. Mark the V2 backfill done so a
    // subsequent bootstrap never re-enqueues restored rows as if they were
    // unbacked-up existing data.
    await setAppMetaText(
      transactionDb,
      appMetaKeys.backupScopeVersion,
      String(BACKUP_SCOPE_VERSION),
    );
    await setAppMetaText(transactionDb, appMetaKeys.backupBackfillStatus, 'complete');
    await setAppMetaJson(transactionDb, appMetaKeys.backupBackfillDoneEntities, [
      ...BACKUP_ENTITIES,
    ]);
    // The restored local dataset IS the published generation. Record that
    // provenance so later local edits may publish above this exact head; without
    // it, a restored device would be forced into an unnecessary conflict.
    if (published) {
      await setVerifiedGenerationBaseHead(transactionDb, {
        ownerUserId,
        snapshotId: published.snapshotId,
        sequence: manifest.generation,
      });
      await setAppMetaJson(transactionDb, appMetaKeys.backupVerifiedLegacyRestore, null);
    } else {
      await setVerifiedGenerationBaseHead(transactionDb, null);
      await recordVerifiedLegacyRestore(transactionDb, ownerUserId, {
        // Provenance must bind the same certified bytes that were imported,
        // not unsigned future columns present in the raw legacy response.
        rowsByEntity: certifiedRows,
        settingsPayload: normalizedSettings,
      });
    }
    // A verified restore owns its settings as well as its entity rows. Even
    // a settings-only backup makes the owner permanent on this device.
    if (!transactionOwner || transactionState.ownerBindingProvisional) {
      await setLocalDatasetOwner(transactionDb, ownerUserId);
    }
    assertCurrentSession();
  });

  if (localRowsAppeared) {
    return {
      status: 'blocked',
      reason: 'local_data_present',
      message:
        'Local data appeared while restoring; the import was aborted and local data is unchanged.',
    };
  }
  if (ownerChanged) {
    return {
      status: 'invalid',
      reason: 'auth_changed',
      message: 'The local dataset owner changed during restore; the import was aborted.',
      diagnostics: [],
    };
  }

  notifyRewardRestore();

  // Post-restore reconciliation: apply the staged theme settings to
  // AsyncStorage (durable marker; retried on bootstrap until it succeeds),
  // then ONLY current/future reminder scheduling.
  await applyPendingThemeApplication({ fromImport: true });
  requestHabitReminderReconciliation();
  requestWorkoutReminderReconciliation();
  // Older backups did not include notification preferences. Reconcile their
  // imported rows using the device's existing preferences.
  if (!normalizedSettings.notificationPreferences) {
    void reconcileTodoReminders();
    void syncDailyPlanReminder().catch(() => undefined);
    void syncWeeklyReviewReminder().catch(() => undefined);
  }

  const importedRows = { ...rowsByEntity, ...rewards };
  const importedCounts = Object.fromEntries(
    BACKUP_SNAPSHOT_ENTITIES.map((entity) => [entity, (importedRows[entity] ?? []).length]),
  ) as Record<BackupSnapshotEntity, number>;

  return { status: 'restored', restoredAt, generation: manifest.generation, importedCounts };
}

/**
 * Per-entity labels for the restore success report. The restore surface cares
 * about the whole backup scope, so every recoverable entity is named; an
 * unfamiliar key falls back to itself rather than being dropped.
 */
const RESTORED_ENTITY_LABELS: Partial<Record<BackupSnapshotEntity, string>> = {
  gamification_events: 'Reward history',
  gamification_streak_freezes: 'Streak freezes used',
  gamification_quests: 'Completed quests',
  gamification_badges: 'Unlocked badges',
  todos: 'Todos',
  habits: 'Habits',
  habit_completions: 'Habit history',
  calorie_entries: 'Calorie entries',
  saved_meals: 'Saved meals',
  pomodoro_sessions: 'Pomodoro sessions',
  workout_routines: 'Workout routines',
  routine_exercises: 'Routine exercises',
  routine_exercise_sets: 'Routine sets',
  workout_session_exercises: 'Session exercises',
  workout_session_sets: 'Session sets',
  body_weight_entries: 'Body weight',
  custom_exercises: 'Custom exercises',
  workout_weekly_plan: 'Weekly plan',
  workout_schedule_overrides: 'Schedule overrides',
  projects: 'Projects',
  goals: 'Goals',
  daily_plans: 'Daily plans',
  weekly_reviews: 'Weekly reviews',
  linked_action_rules: 'Linked action rules',
};

/**
 * Per-entity restored counts, for the success report a restore shows.
 *
 * A restore that reports "done" without saying WHAT came back is the same class
 * of unverified success this change exists to remove: a user cannot tell a
 * complete dataset from a three-entity one. Mirrors
 * `describePortableCounts` so both import surfaces speak the same shape, and is
 * pure so the copy is unit-testable.
 *
 * @param counts per-entity counts from the restore result
 * @returns rows for entities that actually restored anything, plus the total
 */
export function describeRestoredCounts(
  counts: Partial<Record<BackupSnapshotEntity, number>> | Record<string, number> | null | undefined,
): { entity: BackupSnapshotEntity; label: string; count: number }[] {
  if (!counts) return [];
  return BACKUP_SNAPSHOT_ENTITIES.filter((entity) => (counts[entity] ?? 0) > 0).map((entity) => ({
    entity,
    label: RESTORED_ENTITY_LABELS[entity] ?? entity,
    count: counts[entity] ?? 0,
  }));
}

/** Total records restored across every entity, for the summary line. */
export function totalRestoredCount(
  counts: Partial<Record<BackupSnapshotEntity, number>> | Record<string, number> | null | undefined,
): number {
  if (!counts) return 0;
  return Object.values(counts).reduce<number>((sum, count) => sum + (Number(count) || 0), 0);
}

/**
 * UI-facing backup completeness state. Reads the owner's manifest (if any)
 * and local backfill/queue signals. Precedence: valid complete manifest →
 * `v2_complete` (with pending change count); manifest present but broken →
 * `invalid`; no manifest with V1 data or backfill in progress →
 * `in_progress`/`v1_legacy`; manifest unreachable with no capability evidence →
 * `unknown`; no remote → `unavailable`.
 */
export async function getBackupStateSummary(
  ownerUserId: string | null,
): Promise<BackupStateSummary> {
  const db = await getDatabase();
  const [outboxCount, backfill, dirty] = await Promise.all([
    // Scope the count to rows THIS owner can push. Counting every row inflated
    // the number with intents belonging to another account (a record stamped
    // before the owner binding, or a leftover from a different session), so a
    // user could see "N changes pending" that could never leave their device.
    // An unowned row is still counted: it has not been refused, and refusing to
    // count it would hide a stuck intent.
    ownerUserId
      ? db.getFirstAsync<{ count: number }>(
          'SELECT COUNT(*) AS count FROM sync_outbox WHERE owner_user_id IS NULL OR owner_user_id = ?',
          [ownerUserId],
        )
      : db.getFirstAsync<{ count: number }>(
          'SELECT COUNT(*) AS count FROM sync_outbox WHERE owner_user_id IS NULL',
        ),
    getBackfillStatusForSummary(db),
    db.getFirstAsync<{ value: string }>('SELECT value FROM app_meta WHERE key = ?', [
      appMetaKeys.backupDirty.key,
    ]),
  ]);

  const pendingChangeCount = (outboxCount?.count ?? 0) + (dirty?.value === '1' ? 1 : 0);
  // A terminally-blocked outbox record is a permanent condition, not progress.
  // It must be visible as its own state: `in_progress` promises the work is
  // still moving, and a frozen checkpoint is exactly what the user cannot
  // diagnose.
  const blockedEntities = syncEngine.getStatus().blockedEntities;
  const blockedBackupEntities = new Set<BackupEntity>();
  for (const entry of blockedEntities) {
    if (BACKUP_ENTITIES.includes(entry.entity as BackupEntity)) {
      blockedBackupEntities.add(entry.entity as BackupEntity);
    }
  }
  const blockedDiagnosis = (missing: BackupEntity[]): BackupStateSummary => ({
    state: 'blocked',
    lastCompleteAt: null,
    lastCompleteGeneration: null,
    pendingChangeCount,
    backfillInProgress: backfill === 'running',
    missingEntities: missing,
    blockedEntities,
  });

  if (!ownerUserId || !supabase || !isRemoteEnabled()) {
    return {
      state: 'unavailable',
      lastCompleteAt: null,
      lastCompleteGeneration: null,
      pendingChangeCount,
      backfillInProgress: backfill === 'running',
      missingEntities: [...BACKUP_ENTITIES],
      blockedEntities,
    };
  }

  let manifestRow: RemoteBackupManifestRow | null = null;
  let published: Awaited<ReturnType<typeof fetchPublishedGenerationRows>> = null;
  let manifestError = false;
  try {
    published = await fetchPublishedGenerationRows(ownerUserId);
    if (!published) manifestRow = await fetchManifestRow(ownerUserId);
  } catch {
    manifestError = true;
  }

  if (manifestError) {
    // A failed manifest fetch is NOT evidence that this remote is legacy-only.
    // Under a transient outage the previous code answered `v1_legacy`, which
    // told the user their backup had three entities when a complete V2 backup
    // was unreachable. Ask the capability probe instead: only a remote that
    // ANSWERS and reports the V2 tables absent may be called legacy.
    const probe = ownerUserId ? await probeV2TablesPresent(ownerUserId) : null;
    if (probe?.kind === 'absent') {
      return {
        state: 'v1_legacy',
        lastCompleteAt: null,
        lastCompleteGeneration: null,
        pendingChangeCount,
        backfillInProgress: backfill === 'running',
        missingEntities: [...BACKUP_ENTITIES],
        blockedEntities,
      };
    }
    return {
      state: 'unknown',
      lastCompleteAt: null,
      lastCompleteGeneration: null,
      pendingChangeCount,
      backfillInProgress: backfill === 'running',
      missingEntities: [...BACKUP_ENTITIES],
      blockedEntities,
    };
  }

  if (!published && !manifestRow) {
    if (backfill === 'running' || pendingChangeCount > 0) {
      return {
        state: 'in_progress',
        lastCompleteAt: null,
        lastCompleteGeneration: null,
        pendingChangeCount,
        backfillInProgress: backfill === 'running',
        missingEntities: [...BACKUP_ENTITIES],
        blockedEntities,
      };
    }
    return {
      state: 'v1_legacy',
      lastCompleteAt: null,
      lastCompleteGeneration: null,
      pendingChangeCount,
      backfillInProgress: false,
      missingEntities: [...BACKUP_ENTITIES],
      blockedEntities,
    };
  }

  const manifest = published?.manifest ?? parseManifestRow(manifestRow);
  if (
    !manifest ||
    manifest.backupSchemaVersion !== BACKUP_SCHEMA_VERSION ||
    // The v2 contract certifies settings integrity (closure): a manifest
    // without settings metadata cannot be called a known-good recovery point.
    !manifest.settingsMetadata
  ) {
    return {
      state: 'invalid',
      lastCompleteAt: null,
      lastCompleteGeneration: null,
      pendingChangeCount,
      backfillInProgress: false,
      missingEntities: [],
      blockedEntities,
    };
  }
  // Recognize both the current hardened scope and known historical scope
  // epochs (e.g. a pre-planning scope-3 backup). A manifest whose entity set
  // exactly matches a known scope is a complete V2 backup for that scope; it is
  // not invalid merely because the current recoverable scope has since grown.
  const resolvedScope = resolveBackupScope({
    backupScopeVersion: manifest.backupScopeVersion,
    entityMetadata: manifest.entityMetadata,
  });
  if (!resolvedScope) {
    return {
      state: 'invalid',
      lastCompleteAt: null,
      lastCompleteGeneration: null,
      pendingChangeCount,
      backfillInProgress: false,
      missingEntities: [...BACKUP_ENTITIES],
      blockedEntities,
    };
  }
  const missingInScope = resolvedScope.entitySet.filter(
    (entity) => !manifest.entityMetadata[entity],
  );
  if (missingInScope.length > 0) {
    return {
      state: 'invalid',
      lastCompleteAt: null,
      lastCompleteGeneration: null,
      pendingChangeCount,
      backfillInProgress: false,
      missingEntities: [...BACKUP_ENTITIES],
      blockedEntities,
    };
  }

  // `missingEntities` reports only what the certified scope omits relative to
  // the *current* recoverable set, so the UI can disclose the gap without
  // flipping a complete historical backup to "invalid".
  const missingEntities = BACKUP_ENTITIES.filter((entity) => !manifest.entityMetadata[entity]);

  // A manifest can be internally valid and still not be a COMPLETE backup: a
  // terminally-blocked record is omitted from the certified scope, so
  // `missingEntities` is non-empty. Reporting `v2_complete` here is the exact
  // unverified-success claim this change removes, so blocked wins.
  if (blockedBackupEntities.size > 0) {
    return blockedDiagnosis([...new Set([...missingEntities, ...blockedBackupEntities])]);
  }

  return {
    state: 'v2_complete',
    lastCompleteAt: manifest.completedAt,
    lastCompleteGeneration: manifest.generation,
    pendingChangeCount,
    backfillInProgress: backfill === 'running',
    missingEntities,
    blockedEntities,
  };
}

async function getBackfillStatusForSummary(
  db: Awaited<ReturnType<typeof getDatabase>>,
): Promise<'idle' | 'running' | 'complete'> {
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    [appMetaKeys.backupBackfillStatus.key],
  );
  const value = row?.value ?? null;
  if (value === 'complete') return 'complete';
  if (value === 'running') return 'running';
  const scope = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    [appMetaKeys.backupScopeVersion.key],
  );
  // The marker stores the recoverable SCOPE version (the writer gates on
  // BACKUP_SCOPE_VERSION), so compare against that — comparing against the
  // schema version would report "complete" from a stale low scope value after
  // any scope bump.
  if (scope && scope.value !== null && parseInt(scope.value, 10) >= BACKUP_SCOPE_VERSION) {
    return 'complete';
  }
  return 'idle';
}
