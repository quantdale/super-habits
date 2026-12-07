import type * as SQLite from 'expo-sqlite';
import { appMetaKeys, getAppMetaText, setAppMetaText } from '@/core/db/appMeta';
import { getDatabase } from '@/core/db/client';
import { withSQLiteTransaction } from '@/core/db/transactions';
import {
  afterSQLiteCommit,
  isSQLiteTransactionScope,
  withSQLiteWriter,
} from '@/core/db/sqliteWriter';
import {
  ACCOUNT_USER_TABLES,
  type AccountUserTable,
  type LocalAccountDataState,
  type LocalTableCount,
} from '@/core/auth/account.types';
import {
  decideImportOriginClaim,
  UNREADABLE_IMPORT_ORIGIN,
  type ImportOriginFingerprint,
} from '@/lib/importOrigin';
import { BACKUP_SETTINGS_ENTITY } from '@/core/backup/backup.types';

const TABLES_WITH_DELETED_AT = new Set<AccountUserTable>([
  'todos',
  'todo_recurrence_series',
  'habits',
  'workout_routines',
  'routine_exercises',
  'routine_exercise_sets',
  'custom_exercises',
  'workout_weekly_plan',
  'workout_schedule_overrides',
  'body_weight_entries',
  'calorie_entries',
  'linked_action_rules',
  'weekly_reviews',
  'projects',
  'goals',
  'daily_plans',
]);

// The coordinator primes this cache after SQLite bootstrap. Keeping mutation
// code on the cache avoids adding an app_meta read to every feature write and
// keeps local feature transactions independent of auth/network availability.
let cachedLocalDatasetOwner: string | null | undefined;
// undefined = not primed; a missing binding-state key means permanent.
let cachedOwnerBindingProvisional: boolean | undefined;

async function countTable(
  db: SQLite.SQLiteDatabase,
  table: AccountUserTable,
): Promise<LocalTableCount> {
  if (TABLES_WITH_DELETED_AT.has(table)) {
    const row = await db.getFirstAsync<{ total: number; active: number; deleted: number }>(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(CASE WHEN deleted_at IS NULL THEN 1 ELSE 0 END), 0) AS active,
              COALESCE(SUM(CASE WHEN deleted_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS deleted
       FROM ${table}`,
    );
    return {
      total: Number(row?.total ?? 0),
      active: Number(row?.active ?? 0),
      deleted: Number(row?.deleted ?? 0),
    };
  }

  const row = await db.getFirstAsync<{ total: number }>(`SELECT COUNT(*) AS total FROM ${table}`);
  const total = Number(row?.total ?? 0);
  return { total, active: total, deleted: 0 };
}

export async function getLocalDatasetOwner(db: SQLite.SQLiteDatabase): Promise<string | null> {
  return withSQLiteWriter(db, async () => {
    const value = await getAppMetaText(db, appMetaKeys.accountOwnerUserId);
    const owner = typeof value === 'string' ? value : null;
    const provisional = await getLocalDatasetOwnerProvisional(db);
    afterSQLiteCommit(db, () => primeLocalDatasetOwner(owner, provisional));
    return owner;
  });
}

export function getCachedLocalDatasetOwner(): string | null | undefined {
  return cachedLocalDatasetOwner;
}

/** Reads the durable binding state; a missing key means permanent. */
export async function getLocalDatasetOwnerProvisional(db: SQLite.SQLiteDatabase): Promise<boolean> {
  const value = await getAppMetaText(db, appMetaKeys.accountOwnerBindingState);
  return value === 'provisional';
}

export function getCachedOwnerBindingProvisional(): boolean | undefined {
  return cachedOwnerBindingProvisional;
}

export function primeLocalDatasetOwner(owner: string | null, provisional = false): void {
  cachedLocalDatasetOwner = owner;
  cachedOwnerBindingProvisional = provisional;
}

export async function setLocalDatasetOwner(
  db: SQLite.SQLiteDatabase,
  userId: string,
): Promise<void> {
  // Restore and first-content adoption also use this low-level setter. Every
  // binding path must honor a protected origin, including settings-only imports.
  await assertImportOriginAllowsBinding(db, userId);
  const current = await getLocalDatasetOwner(db);
  if (current && current !== userId) {
    throw new Error('LOCAL_DATASET_OWNER_CONFLICT');
  }
  await setAppMetaText(db, appMetaKeys.accountOwnerUserId, userId);
  await setAppMetaText(db, appMetaKeys.accountOwnerBindingState, 'permanent');
  afterSQLiteCommit(db, () => primeLocalDatasetOwner(userId, false));
}

/**
 * Removes the local dataset-owner binding entirely (both the owner key and
 * the binding-state key) and resets the cache. Used by portable import on a
 * pristine device whose only binding is a replaceable PROVISIONAL anonymous
 * session: the device is unclaimed, and the imported dataset must not be
 * attached to a throwaway temporary account. Never called on a permanent
 * binding or a populated dataset.
 */
export async function clearLocalDatasetOwner(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.runAsync('DELETE FROM app_meta WHERE key = ? OR key = ?', [
    appMetaKeys.accountOwnerUserId.key,
    appMetaKeys.accountOwnerBindingState.key,
  ]);
  afterSQLiteCommit(db, () => primeLocalDatasetOwner(null, false));
}

/**
 * Initializes owner IDs that were NULL before outbox ownership was added.
 * This is allowed only after the coordinator has established compatible legacy
 * ownership evidence; it never changes a non-NULL owner.
 */
export async function adoptUnownedOutboxRows(
  db: SQLite.SQLiteDatabase,
  userId: string,
): Promise<void> {
  const conflicting = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count
     FROM sync_outbox
     WHERE owner_user_id IS NOT NULL AND owner_user_id <> ?`,
    [userId],
  );
  if (Number(conflicting?.count ?? 0) > 0) {
    throw new Error('SYNC_OUTBOX_OWNER_CONFLICT');
  }
  await db.runAsync('UPDATE sync_outbox SET owner_user_id = ? WHERE owner_user_id IS NULL', [
    userId,
  ]);
}

/**
 * Read the dataset's recorded portable-import origin fingerprint.
 *
 * Read INSIDE the committing transaction so the guard sees the same value the
 * decision would have, even if a portable import landed while an async decision
 * was in flight (`AUD-SH01-B`). A storage failure is reported as an unreadable
 * origin, never as "no origin".
 */
export async function readImportOriginFingerprint(
  db: SQLite.SQLiteDatabase,
): Promise<ImportOriginFingerprint> {
  try {
    const value = await getAppMetaText(db, appMetaKeys.portableLastImportOwnerFingerprint);
    return value && value !== 'null' ? value : null;
  } catch {
    // `AUD-SH01-C`: a FAILED read is not "no origin". Returning null here made
    // adoption permitted, so one injected storage error let an unrelated account
    // commit a binding over a protected imported dataset. The distinction is
    // carried by a sentinel rather than a bare null.
    return UNREADABLE_IMPORT_ORIGIN;
  }
}

/**
 * Throw when binding `userId` would let an unrelated account claim a dataset
 * with a recorded protected origin.
 *
 * This is the durable-commit recheck: `decideAccountState` already refuses such
 * a claim, but a decision computed before another writer changed the device must
 * not be committable. Callers translate the throw into their own conflict result.
 */
async function assertImportOriginAllowsBinding(
  db: SQLite.SQLiteDatabase,
  userId: string,
  options: { candidateIsAnonymous?: boolean } = {},
): Promise<void> {
  const importOrigin = await readImportOriginFingerprint(db);
  const claim = decideImportOriginClaim({
    importOrigin,
    candidateUserId: userId,
    candidateIsAnonymous: options.candidateIsAnonymous === true,
  });
  if (!claim.allowed) {
    throw new Error('IMPORT_ORIGIN_OWNER_CONFLICT');
  }
}

export async function bindLocalDatasetOwner(
  db: SQLite.SQLiteDatabase,
  userId: string,
  options: { adoptUnownedOutbox?: boolean; candidateIsAnonymous?: boolean } = {},
): Promise<void> {
  try {
    // OTP sign-in also triggers account reconciliation. Serialize this bind so
    // the auth-state refresh and the explicit recovery action cannot start two
    // transactions on the same SQLite connection for the same verified owner.
    await withSQLiteTransaction(db, async (transactionDb) => {
      // AUD-SH01-B: the imported-origin precondition is enforced at the
      // committing boundary too, so a stale decision cannot adopt a protected
      // dataset for an unrelated account.
      await assertImportOriginAllowsBinding(transactionDb, userId, options);
      await setLocalDatasetOwner(transactionDb, userId);
      if (options.adoptUnownedOutbox) {
        await adoptUnownedOutboxRows(transactionDb, userId);
      }
    });
  } catch (error) {
    // Web SQLite WASM: withTransactionAsync may throw "cannot rollback - no
    // transaction is active" AFTER a successful commit. The error is cosmetic
    // — the writes are durable. Distinguish it from genuine failures.
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes('no transaction is active')) {
      throw error;
    }
    // The message alone cannot distinguish a post-commit driver error from
    // a real rollback. Only accept the cosmetic case when durable state proves
    // the complete binding/adoption landed.
    const local = await inspectLocalAccountDataState(db);
    if (
      local.ownerBinding !== userId ||
      local.ownerBindingProvisional ||
      (options.adoptUnownedOutbox &&
        (local.unownedOutboxCount > 0 || local.outboxOwnerIds.some((owner) => owner !== userId)))
    ) {
      throw error;
    }
  }
  primeLocalDatasetOwner(userId, false);
}

/**
 * Binds a pristine empty dataset to a temporary anonymous session. The binding
 * stays replaceable (provisional) until the first meaningful local content
 * promotes it, so Recover Existing on a fresh device keeps working.
 */
export async function bindProvisionalLocalDatasetOwner(
  db: SQLite.SQLiteDatabase,
  userId: string,
): Promise<void> {
  // AUD-SH01-B: a provisional binding is still a binding, so a protected
  // imported dataset can never be seeded with a temporary session.
  await assertImportOriginAllowsBinding(db, userId, { candidateIsAnonymous: true });
  const current = await getLocalDatasetOwner(db);
  if (current && current !== userId) {
    throw new Error('LOCAL_DATASET_OWNER_CONFLICT');
  }
  await setAppMetaText(db, appMetaKeys.accountOwnerUserId, userId);
  await setAppMetaText(db, appMetaKeys.accountOwnerBindingState, 'provisional');
  afterSQLiteCommit(db, () => primeLocalDatasetOwner(userId, true));
}

/**
 * Promotes a provisional binding to permanent. Safe to call on every
 * meaningful first write: no-op unless the binding is currently provisional.
 */
export async function promoteLocalDatasetOwnerIfProvisional(
  db: SQLite.SQLiteDatabase,
): Promise<void> {
  const owner = await getLocalDatasetOwner(db);
  if (!owner) {
    return;
  }
  if ((await getLocalDatasetOwnerProvisional(db)) === true) {
    await setAppMetaText(db, appMetaKeys.accountOwnerBindingState, 'permanent');
  }
  afterSQLiteCommit(db, () => primeLocalDatasetOwner(owner, false));
}

/**
 * Fast-path hook for local-only first writes (pomodoro sessions, workout
 * history, habit completions, saved meals, linked-action rules). It performs
 * one durable state update only when the cached binding is provisional.
 */
export async function claimOwnerBindingOnFirstContent(db: SQLite.SQLiteDatabase): Promise<void> {
  if (cachedOwnerBindingProvisional === true) {
    await promoteLocalDatasetOwnerIfProvisional(db);
  }
}

/**
 * Replaces a PROVISIONAL owner binding with another account. Never applies to
 * permanent bindings or populated datasets. Rechecks emptiness inside the
 * transaction, since the caller may have waited for remote auth. Pass
 * `keepProvisional` for a new temporary anonymous session. Recovery uses the
 * default permanent binding.
 */
export async function replaceProvisionalLocalDatasetOwner(
  db: SQLite.SQLiteDatabase,
  userId: string,
  options: { keepProvisional?: boolean } = {},
): Promise<void> {
  const replace = async (transactionDb: SQLite.SQLiteDatabase) => {
    await assertImportOriginAllowsBinding(transactionDb, userId, {
      candidateIsAnonymous: options.keepProvisional === true,
    });

    const local = await inspectLocalAccountDataState(transactionDb);
    if (local.ownerBinding === userId && !local.ownerBindingProvisional) return;
    // A restore or a first local write may have committed while Auth was in
    // flight. Decide on the same SQLite transaction that changes the binding.
    if (!isEmptyForAccountReplacement(local)) {
      throw new Error('LOCAL_DATASET_OWNER_CONFLICT');
    }

    await setAppMetaText(transactionDb, appMetaKeys.accountOwnerUserId, userId);
    await setAppMetaText(
      transactionDb,
      appMetaKeys.accountOwnerBindingState,
      options.keepProvisional ? 'provisional' : 'permanent',
    );
    afterSQLiteCommit(transactionDb, () =>
      primeLocalDatasetOwner(userId, options.keepProvisional === true),
    );
  };

  if (isSQLiteTransactionScope(db)) {
    await replace(db);
  } else {
    await withSQLiteTransaction(db, replace);
  }
}

export async function inspectLocalAccountDataState(
  providedDb?: SQLite.SQLiteDatabase,
): Promise<LocalAccountDataState> {
  const db = providedDb ?? (await getDatabase());
  const counts = Object.fromEntries(
    await Promise.all(
      ACCOUNT_USER_TABLES.map(async (table) => [table, await countTable(db, table)] as const),
    ),
  ) as Record<AccountUserTable, LocalTableCount>;

  const activeUserDataCount = ACCOUNT_USER_TABLES.reduce(
    (sum, table) => sum + counts[table].active,
    0,
  );
  const deletedUserDataCount = ACCOUNT_USER_TABLES.reduce(
    (sum, table) => sum + counts[table].deleted,
    0,
  );
  const pending = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM sync_outbox',
  );
  const unowned = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count
     FROM sync_outbox
     WHERE owner_user_id IS NULL OR owner_user_id = ''`,
  );
  // RA-BKP-01: a synthetic settings intent that belongs to NO owner is not
  // user data. Local-only builds never drain the outbox, so an unowned
  // settings row left behind by a preference change would otherwise block
  // portable import forever (the only recovery path in a local-only build).
  // Portable import therefore ignores exactly this class of row — never an
  // owned settings row, and never any real entity row. See
  // `isDeviceEmptyForPortableImport` in core/backup/backupRestore.ts.
  const unownedSettings = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count
     FROM sync_outbox
     WHERE entity = ?
       AND (owner_user_id IS NULL OR owner_user_id = '')`,
    [BACKUP_SETTINGS_ENTITY],
  );
  const ownerRows = await db.getAllAsync<{ owner_user_id: string }>(
    `SELECT DISTINCT owner_user_id
     FROM sync_outbox
     WHERE owner_user_id IS NOT NULL AND owner_user_id <> ''
     ORDER BY owner_user_id`,
  );

  const ownerBinding = await getLocalDatasetOwner(db);
  return {
    counts,
    activeUserDataCount,
    deletedUserDataCount,
    hasUserData: activeUserDataCount + deletedUserDataCount > 0,
    pendingOutboxCount: Number(pending?.count ?? 0),
    unownedOutboxCount: Number(unowned?.count ?? 0),
    unownedSettingsOutboxCount: Number(unownedSettings?.count ?? 0),
    outboxOwnerIds: ownerRows.map((row) => row.owner_user_id),
    ownerBinding,
    ownerBindingProvisional: await getLocalDatasetOwnerProvisional(db),
  };
}

export function isEmptyForAccountReplacement(local: LocalAccountDataState): boolean {
  return (
    !local.hasUserData &&
    local.pendingOutboxCount === 0 &&
    local.unownedOutboxCount === 0 &&
    local.outboxOwnerIds.length === 0 &&
    (local.ownerBinding === null || local.ownerBindingProvisional)
  );
}
