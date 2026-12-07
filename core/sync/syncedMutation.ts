import type * as SQLite from 'expo-sqlite';
import {
  getCachedLocalDatasetOwner,
  getLocalDatasetOwner,
  inspectLocalAccountDataState,
  readImportOriginFingerprint,
  primeLocalDatasetOwner,
  promoteLocalDatasetOwnerIfProvisional,
  setLocalDatasetOwner,
} from '@/core/auth/account.data';
import { appMetaKeys, setAppMetaJson, setAppMetaText } from '@/core/db/appMeta';
import { getDatabase } from '@/core/db/client';
import { trackPendingLocalWork } from '@/lib/pendingLocalWork';
import { withSQLiteTransaction } from '@/core/db/transactions';
import { upsertSyncOutboxRecord } from '@/core/sync/syncPersistence';
import { syncEngine, type PreparedSyncRecord, type SyncRecord } from '@/core/sync/sync.engine';
import { getSupabaseSessionUserId } from '@/lib/supabase';
import { rethrowDurableWriteError } from '@/core/storage/storageSafety';
import { nowIso } from '@/lib/time';
import { BACKUP_SETTINGS_RECORD_ID } from '@/core/backup/backup.types';
import { readRecoverableSettings } from '@/core/backup/backupSettings';

export type SyncedMutationOutcome<T> = {
  value: T;
  changed: boolean;
};

/**
 * Resolve the durable owner for new backup intents: the cached dataset owner
 * when known, otherwise the current session user when the dataset is still
 * pristine. A missing/expired session must never block a SQLite write, so
 * `null` is a valid result (the outbox row stays unowned until the owner is
 * established, mirroring `runSyncedMutation`).
 *
 * SAFETY: an UNPRIMED cache (`undefined` — the process has not read the owner
 * yet) is treated exactly like a known-empty one, so the pristine-dataset check
 * runs on every path that does not already have a confirmed owner. The old
 * check only ran for the explicit `null` case, so a device holding real user
 * data with an unprimed cache skipped the check entirely and stamped its new
 * intents with whichever account happened to be current — silently rebinding
 * local data to a wrong account, which is the exact outcome this check exists
 * to prevent.
 */
async function readSessionOwnerCandidate(): Promise<string | null> {
  // getSession can wait for Auth initialization/refresh. An established local
  // owner needs no session evidence to keep writing offline; the transaction
  // still rechecks durable ownership before assigning any intent.
  const owner = getCachedLocalDatasetOwner();
  if (typeof owner === 'string' && owner.length > 0) return owner;
  try {
    return await getSupabaseSessionUserId();
  } catch {
    return null;
  }
}

export async function resolveSyncOwnerUserId(db: SQLite.SQLiteDatabase): Promise<string | null> {
  return resolveLocalSyncOwner(db, await readSessionOwnerCandidate());
}

/** No auth calls: safe to recheck against the committing transaction. */
async function resolveLocalSyncOwner(
  db: SQLite.SQLiteDatabase,
  sessionUserId: string | null,
  knownOwner?: string | null,
): Promise<string | null> {
  const existingOwnerUserId =
    knownOwner === undefined ? await getLocalDatasetOwner(db) : knownOwner;
  if (typeof existingOwnerUserId === 'string' && existingOwnerUserId.length > 0) {
    return existingOwnerUserId;
  }
  // With no candidate (including all unbound local-only devices), nothing
  // can be adopted. Preserve the durable intent without scanning user tables
  // or the outbox just to arrive at the same null owner.
  if (!sessionUserId) return null;
  // Either explicitly empty (`null`) or never primed (`undefined`): the dataset
  // may not be pristine, so it must be proven before a session owner is adopted.
  try {
    const local = await inspectLocalAccountDataState(db);
    if (local.ownerBinding) return local.ownerBinding;
    if (local.hasUserData || local.pendingOutboxCount > 0) {
      return null;
    }
    // A settings-only import has no entity rows, but its protected origin is
    // still ownership evidence. A cached session is not verified recovery:
    // leave intents unowned until the coordinator binds the source account.
    // The unreadable-origin sentinel also fails closed here.
    if ((await readImportOriginFingerprint(db)) !== null) return null;
  } catch {
    return null;
  }
  return sessionUserId;
}

/**
 * Commit an authoritative local mutation and its remote-backup intents
 * together. `runBackupMutation` is the low-level primitive: every durable
 * sync intent must be created through the `enqueue` callback inside `mutate`,
 * so the outbox row lands in the SAME SQLite transaction as the row it
 * describes (including ids discovered mid-transaction, e.g. upsert RETURNING).
 * The in-memory engine is updated only after SQLite commits successfully.
 */
export function runBackupMutation<T>(
  input: BackupMutationInput<T>,
): Promise<SyncedMutationOutcome<T>> {
  // Tracked from the CALL, not from the transaction: the session-owner read
  // below can wait on Supabase auth init/refresh before any SQLite work
  // exists, and a PWA update applied in that window must still wait for this
  // write (lib/pendingLocalWork.ts).
  return trackPendingLocalWork(runBackupMutationNow(input));
}

type BackupMutationInput<T> = {
  db: SQLite.SQLiteDatabase;
  mutate: (
    transactionDb: SQLite.SQLiteDatabase,
    enqueue: (record: SyncRecord) => void,
  ) => Promise<SyncedMutationOutcome<T>>;
};

async function runBackupMutationNow<T>(
  input: BackupMutationInput<T>,
): Promise<SyncedMutationOutcome<T>> {
  const sessionOwnerCandidate = await readSessionOwnerCandidate();
  let ownerUserId: string | null = null;
  let existingOwnerUserId: string | null = null;
  const preparedRecords: PreparedSyncRecord[] = [];
  const outcome = await withSQLiteTransaction(input.db, async (transactionDb) => {
    // The writer may have queued behind an import or account reconciliation.
    // Refresh from durable state and resolve BEFORE the mutation, on the same
    // transaction that commits its rows and intents; never trust a stale cache.
    existingOwnerUserId = await getLocalDatasetOwner(transactionDb);
    ownerUserId = await resolveLocalSyncOwner(
      transactionDb,
      sessionOwnerCandidate,
      existingOwnerUserId,
    );
    const enqueue = (record: SyncRecord): void => {
      const { ownerUserId: _ignored, ...bare } = record;
      const prepared = syncEngine.prepare(ownerUserId ? { ...bare, ownerUserId } : bare);
      preparedRecords.push(prepared);
    };
    const result = await input.mutate(transactionDb, enqueue);
    if (!result.changed && preparedRecords.length > 0) {
      // Fail closed: a mutation that queued backup intents must report the
      // change. The converse (row writes under changed:false with NO intents)
      // stays legal for local-only tables this wrapper does not see — what is
      // enforced here is "never commit a row change whose sync intents would be
      // silently dropped", so backup completeness is structural, not merely
      // conventional. Throwing rolls the whole transaction back.
      throw new Error(
        'runBackupMutation: mutation queued sync intents but reported changed=false; refusing to commit row changes without their intents.',
      );
    }
    if (result.changed) {
      if (!existingOwnerUserId && ownerUserId) {
        await setLocalDatasetOwner(transactionDb, ownerUserId);
      }
      // First meaningful content durably claims the dataset: a provisional
      // anonymous binding becomes permanent in the same transaction as the
      // write, so later activity can never re-open account replacement.
      await promoteLocalDatasetOwnerIfProvisional(transactionDb);
      for (const prepared of preparedRecords) {
        await upsertSyncOutboxRecord(transactionDb, prepared, prepared.revision);
      }
      await setAppMetaText(transactionDb, appMetaKeys.backupDirty, '1');
    }
    return result;
  }).catch((error: unknown): Promise<never> => {
    // Central durable-write failure classification (CORR-A-02): every backup
    // entity's authoritative write commits through this seam, so a
    // storage-caused rejection (quota, blocked storage access) is classified
    // ONCE here and surfaces as actionable copy at any UI catch site that
    // reads `error.message`. Non-storage errors are rethrown UNWRAPPED — the
    // exact original error — so ordinary error handling is unchanged.
    rethrowDurableWriteError(error, 'durable write');
  });

  if (outcome.changed) {
    if (!existingOwnerUserId && ownerUserId) {
      primeLocalDatasetOwner(ownerUserId);
    }
    for (const prepared of preparedRecords) {
      syncEngine.enqueuePrepared(prepared, { durablyPersisted: true });
    }
  }
  return outcome;
}

/**
 * Convenience wrapper: enqueues `input.record` when the mutation changed, and
 * passes the in-transaction `enqueue` through to `mutate` so callers can add
 * extra durable intents (e.g. linked-action rule tombstones) in the same
 * transaction. Equivalent to `runBackupMutation` with
 * `enqueue(input.record)` added when `changed`.
 */
export async function runSyncedMutation<T>(input: {
  db: SQLite.SQLiteDatabase;
  record: SyncRecord;
  mutate: (
    transactionDb: SQLite.SQLiteDatabase,
    enqueue: (record: SyncRecord) => void,
  ) => Promise<SyncedMutationOutcome<T>>;
}): Promise<SyncedMutationOutcome<T>> {
  return runBackupMutation({
    db: input.db,
    mutate: async (transactionDb, enqueue) => {
      const result = await input.mutate(transactionDb, enqueue);
      if (result.changed) enqueue(input.record);
      return result;
    },
  });
}

/**
 * Durably enqueue the settings snapshot as a synthetic outbox record so it
 * rides the same hardened owner-scoped queue as every other backup entity.
 * The allowlisted snapshot is captured NOW (SQLite app_meta + AsyncStorage
 * theme) and stored in app_meta `backup.pending_settings` in the same
 * transaction as the outbox record — the adapter pushes that captured
 * snapshot, never a fresh read, so the settings payload is generation-bound
 * and the manifest can certify it. Call after a settings save; outbox
 * coalescing keeps at most one record.
 */
export async function enqueueBackupSettingsRecord(db?: SQLite.SQLiteDatabase): Promise<void> {
  const database = db ?? (await getDatabase());
  // The caller's AsyncStorage value is already saved. Keep retry evidence
  // even if capture or the later outbox transaction fails and rolls back.
  await setAppMetaText(database, appMetaKeys.backupDirty, '1');
  const capture = await captureSettingsOutbox(database);
  let prepared: PreparedSyncRecord | null = null;
  await withSQLiteTransaction(database, async (transactionDb) => {
    prepared = await persistSettingsOutboxInTransaction(
      transactionDb,
      capture.ownerUserId,
      capture.snapshot,
    );
  });
  if (prepared === null) {
    throw new Error('enqueueBackupSettingsRecord: transaction did not run.');
  }
  syncEngine.enqueuePrepared(prepared, { durablyPersisted: true });
}

/**
 * Capture (owner resolution + snapshot read) is done against the base handle;
 * the enqueued outbox row, pending-snapshot and dirty markers commit together.
 */
type SettingsCaptureSnapshot = Awaited<ReturnType<typeof readRecoverableSettings>>;

type SettingsOutboxCapture = {
  snapshot: SettingsCaptureSnapshot;
  ownerUserId: string | null;
};

async function captureSettingsOutbox(
  database: SQLite.SQLiteDatabase,
): Promise<SettingsOutboxCapture> {
  const ownerUserId = await resolveSyncOwnerUserId(database);
  const settingsSnapshot = await readRecoverableSettings(database);
  return { snapshot: settingsSnapshot, ownerUserId };
}

/** Write the captured snapshot + durable outbox row inside the CALLER's transaction. */
async function persistSettingsOutboxInTransaction(
  transactionDb: SQLite.SQLiteDatabase,
  ownerUserId: string | null,
  settingsSnapshot: SettingsCaptureSnapshot,
): Promise<PreparedSyncRecord> {
  // Snapshot capture may have preceded an import. Resolve the owner again
  // against durable state at the write boundary, just like entity mutations.
  const committedOwnerUserId = await resolveLocalSyncOwner(transactionDb, ownerUserId);
  const record = {
    entity: 'user_backup_settings',
    id: BACKUP_SETTINGS_RECORD_ID,
    updatedAt: nowIso(),
    operation: 'update' as const,
    ...(committedOwnerUserId ? { ownerUserId: committedOwnerUserId } : {}),
  };
  const prepared = syncEngine.prepare(record);
  await setAppMetaJson(transactionDb, appMetaKeys.backupPendingSettings, {
    generation: null,
    payload: settingsSnapshot,
  });
  // Dirty flag BEFORE the outbox row: if the row insert fails after the marker
  // and snapshot committed (the caller may swallow that failure to keep the
  // local value), the next maintenance cycle sees dirt and re-captures instead
  // of leaving a durable row with no in-memory queue entry.
  await setAppMetaText(transactionDb, appMetaKeys.backupDirty, '1');
  await upsertSyncOutboxRecord(transactionDb, prepared, prepared.revision);
  return prepared;
}

/**
 * Apply a SQLite-backed settings mutation and durably enqueue the
 * recoverable-settings snapshot in the SAME transaction: the app_meta write,
 * the snapshot capture and the `user_backup_settings` outbox row commit
 * atomically (the snapshot is read INSIDE the transaction, AFTER the
 * mutation, so the pending payload always includes the just-written value —
 * the manifest-staleness check depends on that guarantee).
 *
 * Local-first contract: a failure to record the BACKUP intent must never
 * discard the user's value. If the snapshot/outbox step fails, the setting
 * still commits (same transaction) and the result reports
 * `backupEnqueued: false` so the caller can tell the user the value is saved
 * locally but the backup confirmation is pending. Only a failure of the
 * mutation itself throws.
 *
 * AsyncStorage-backed settings (theme, live notification prefs) cannot join
 * the SQLite transaction; write them first, then re-capture via
 * `enqueueBackupSettingsRecord()`.
 */
export type RecoverableSettingsWriteResult<T> = {
  value: T;
  /** False when the setting committed but its backup intent could not be recorded. */
  backupEnqueued: boolean;
};

export async function runRecoverableSettingsMutation<T>(input: {
  db: SQLite.SQLiteDatabase;
  mutate: (transactionDb: SQLite.SQLiteDatabase) => Promise<T> | T;
}): Promise<RecoverableSettingsWriteResult<T>> {
  const ownerUserId = await readSessionOwnerCandidate();
  let prepared: PreparedSyncRecord | null = null;
  const value = await withSQLiteTransaction(input.db, async (transactionDb) => {
    const result = await input.mutate(transactionDb);
    try {
      // The local value survives backup bookkeeping failures. Mark it dirty
      // before any snapshot read/write so maintenance can recapture it later.
      await setAppMetaText(transactionDb, appMetaKeys.backupDirty, '1');
      const settingsSnapshot = await readRecoverableSettings(transactionDb);
      prepared = await persistSettingsOutboxInTransaction(
        transactionDb,
        ownerUserId,
        settingsSnapshot,
      );
    } catch (error) {
      // Backup bookkeeping failed; keep the committed local value and report
      // the unconfirmed intent instead of rolling the user's setting back.
      prepared = null;
      console.warn('[backup] settings intent could not be recorded; local value kept', error);
    }
    return result;
  });
  if (prepared !== null) {
    syncEngine.enqueuePrepared(prepared, { durablyPersisted: true });
  }
  return { value, backupEnqueued: prepared !== null };
}
