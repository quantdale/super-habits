import { readRewardBackupRows } from '@/core/backup/backupRewards';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { getLocalDatasetOwner, readImportOriginFingerprint } from '@/core/auth/account.data';
import { BACKUP_ENTITIES, BACKUP_REWARD_ENTITIES } from '@/core/backup/backup.types';
import {
  canonicalSettingsPayloadText,
  readRecoverableSettings,
} from '@/core/backup/backupSettings';
import { getDatabase } from '@/core/db/client';
import { withSQLiteTransaction } from '@/core/db/transactions';
import {
  isPortableOwnerFingerprint,
  portableOwnerFingerprint,
} from '@/lib/portableOwnerFingerprint';
import { nowIso } from '@/lib/time';
import {
  assertNoAiCredentialsInSerializedPayload,
  buildPortableBackupFile,
  portableExportFileName,
  formatBytes,
  validatePortableBackupFile,
} from '@/core/portable/portableFormat';
import {
  PORTABLE_V1_MAX_BYTES,
  type PortableAiConversationsBundle,
} from '@/core/portable/portable.types';
import { collectKnownSecretValuesForLeakCheck } from '@/features/assistant/aiProfiles';
import type { BackupSnapshotEntity, RecoverableSettingsV2 } from '@/core/backup/backup.types';

/**
 * Portable backup export — user-controlled, offline, read-only.
 *
 * The snapshot is captured inside ONE serialized SQLite read transaction
 * (all recoverable entities for the current scope + SQLite-backed recoverable
 * settings + AsyncStorage theme), then re-verified after commit: if the
 * settings/theme canonical text changed
 * during capture, the capture runs once more. Export performs NO writes — no
 * sync records, no linked-action events, no saved-meal use-count changes, no
 * `app_meta` mutations.
 *
 * The owner fingerprint comes from the durable binding or, before account
 * recovery, the protected import origin. It never comes from the current
 * session: a file describes data, it does not authenticate anyone.
 */

export type PortableSnapshot = {
  rowsByEntity: Partial<Record<BackupSnapshotEntity, Record<string, unknown>[]>>;
  settings: RecoverableSettingsV2;
  ownerFingerprint: string | null;
  aiConversations?: PortableAiConversationsBundle;
};

export type PortableExportResult =
  | { ok: true; fileName: string; json: string; byteLength: number }
  | {
      ok: false;
      /** The dataset exceeds the V1 size contract; NO file was produced. */
      reason: 'too_large';
      error: string;
      byteLength: number;
      maxBytes: number;
    }
  | { ok: false; error: string };

async function capturePortableSnapshot(
  db: Awaited<ReturnType<typeof getDatabase>>,
  includeAiConversations: boolean,
): Promise<PortableSnapshot> {
  return withSQLiteTransaction(db, async (transactionDb) => {
    const rowsByEntity: Partial<Record<BackupSnapshotEntity, Record<string, unknown>[]>> = {};
    for (const entity of BACKUP_ENTITIES) {
      // Entity names are compile-time constants; no file input reaches SQL.
      rowsByEntity[entity] = await transactionDb.getAllAsync<Record<string, unknown>>(
        `SELECT * FROM ${entity} ORDER BY id ASC`,
      );
    }
    for (const entity of BACKUP_REWARD_ENTITIES) {
      rowsByEntity[entity] = await readRewardBackupRows(transactionDb, entity);
    }
    let aiConversations: PortableAiConversationsBundle | undefined;
    if (includeAiConversations) {
      const conversations = await transactionDb.getAllAsync<Record<string, unknown>>(
        'SELECT id, title, created_at, updated_at FROM ai_conversations ORDER BY id ASC',
      );
      const messages = await transactionDb.getAllAsync<Record<string, unknown>>(
        'SELECT id, conversation_id, role, content, cards_json, created_at FROM ai_messages ORDER BY id ASC',
      );
      aiConversations = { conversations, messages };
    }
    // Theme lives in AsyncStorage and is read close to the SQLite snapshot;
    // the caller re-verifies the combined canonical settings text after the
    // transaction and retries once if it changed.
    const settings = await readRecoverableSettings(transactionDb, { failOnSqliteReadError: true });
    const ownerUserId = await getLocalDatasetOwner(transactionDb);
    const ownerFingerprint = ownerUserId
      ? portableOwnerFingerprint(ownerUserId)
      : await readImportOriginFingerprint(transactionDb);
    if (ownerFingerprint !== null && !isPortableOwnerFingerprint(ownerFingerprint)) {
      throw new Error('The imported dataset origin could not be verified for export.');
    }
    return {
      rowsByEntity,
      settings,
      ownerFingerprint,
      ...(aiConversations !== undefined ? { aiConversations } : {}),
    };
  });
}

function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    let code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        i += 1;
      }
    }
    if (code <= 0x7f) bytes += 1;
    else if (code <= 0x7ff) bytes += 2;
    else if (code <= 0xffff) bytes += 3;
    else bytes += 4;
  }
  return bytes;
}

/**
 * Conservative lower-bound UTF-8 byte estimate across captured rows so an
 * obviously oversized dataset fails BEFORE allocating canonical checksum
 * inputs, a pretty-printed JSON copy, and a UTF-8 buffer (S16).
 */
function estimateSnapshotMinBytes(snapshot: PortableSnapshot): number {
  let bytes = 0;
  const countRow = (row: Record<string, unknown>) => {
    for (const [k, v] of Object.entries(row)) {
      bytes += k.length + 4;
      if (typeof v === 'string') bytes += utf8ByteLength(v) + 2;
      else if (typeof v === 'number' || typeof v === 'boolean') bytes += String(v).length;
      else if (v !== null && v !== undefined) bytes += 8;
      else bytes += 4;
    }
  };
  for (const rows of Object.values(snapshot.rowsByEntity)) {
    if (!rows) continue;
    for (const row of rows) {
      countRow(row);
      if (bytes > PORTABLE_V1_MAX_BYTES) return bytes;
    }
  }
  if (snapshot.aiConversations) {
    for (const row of snapshot.aiConversations.conversations) {
      countRow(row);
      if (bytes > PORTABLE_V1_MAX_BYTES) return bytes;
    }
    for (const row of snapshot.aiConversations.messages) {
      countRow(row);
      if (bytes > PORTABLE_V1_MAX_BYTES) return bytes;
    }
  }
  return bytes;
}

/**
 * Export the complete recoverable dataset as ONE self-contained portable
 * file. Never mutates user data. Returns the serialized JSON + a
 * deterministic filename.
 */
export async function exportPortableBackup(options?: {
  /** Opt-in inclusion of local AI conversation history (Decision 3: default false; credentials always excluded). */
  includeAiConversations?: boolean;
  /** Test-only escape hatch for sealing intentionally corrupted DB fixtures to test importer rejection. */
  skipSelfValidation?: boolean;
}): Promise<PortableExportResult> {
  try {
    const db = await getDatabase();
    const includeAiConversations = options?.includeAiConversations === true;
    let snapshot: PortableSnapshot | null = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      snapshot = await capturePortableSnapshot(db, includeAiConversations);
      // Cross-store coherence: the theme (AsyncStorage) is captured close to
      // the SQLite snapshot; if the canonical settings text changed while we
      // were reading, recapture once. The second capture is accepted
      // (documented best-effort — export is read-only and never blocks
      // writers).
      const after = await readRecoverableSettings(db, { failOnSqliteReadError: true });
      if (
        canonicalSettingsPayloadText(after) === canonicalSettingsPayloadText(snapshot.settings) ||
        attempt === 1
      ) {
        break;
      }
    }

    const estimatedMinBytes = estimateSnapshotMinBytes(snapshot!);
    if (estimatedMinBytes > PORTABLE_V1_MAX_BYTES) {
      return {
        ok: false,
        reason: 'too_large',
        byteLength: estimatedMinBytes,
        maxBytes: PORTABLE_V1_MAX_BYTES,
        error: `Your dataset is larger than Portable Backup V1 can safely package (estimated at least ${formatBytes(
          estimatedMinBytes,
        )}; supported maximum ${formatBytes(PORTABLE_V1_MAX_BYTES)}). No portable file was created. Your local data was not changed.`,
      };
    }

    const exportedAt = nowIso();
    const file = buildPortableBackupFile({
      exportedAt,
      appVersion: Constants.expoConfig?.version ?? 'unknown',
      platform: Platform.OS,
      ownerFingerprint: snapshot!.ownerFingerprint,
      rowsByEntity: snapshot!.rowsByEntity,
      settings: snapshot!.settings,
      ...(snapshot!.aiConversations !== undefined
        ? { aiConversations: snapshot!.aiConversations }
        : {}),
    });
    const json = JSON.stringify(file, null, 2);
    const credentialGuard = assertNoAiCredentialsInSerializedPayload(
      json,
      collectKnownSecretValuesForLeakCheck(),
    );
    if (!credentialGuard.ok) {
      return { ok: false, error: credentialGuard.reason };
    }
    const byteLength = utf8ByteLength(json);
    // Round-trip contract: every SUCCESSFUL V1 export must fit within the V1
    // import size bound. An oversized dataset fails here — before any file is
    // presented — instead of producing a backup that the V1 importer would
    // reject later. Cloud backup is unaffected; nothing is truncated.
    if (byteLength > PORTABLE_V1_MAX_BYTES) {
      return {
        ok: false,
        reason: 'too_large',
        byteLength,
        maxBytes: PORTABLE_V1_MAX_BYTES,
        error: `Your dataset is larger than Portable Backup V1 can safely package (current size ${formatBytes(
          byteLength,
        )}; supported maximum ${formatBytes(PORTABLE_V1_MAX_BYTES)}). No portable file was created. Your local data was not changed.`,
      };
    }
    // WP-06 / RA-BKP-03: Self-validate the generated portable backup BEFORE
    // returning it to the UI/download path so a malformed export fails closed.
    if (!options?.skipSelfValidation) {
      const selfCheck = validatePortableBackupFile(file);
      if (!selfCheck.ok) {
        return {
          ok: false,
          error: `Export self-validation failed: ${selfCheck.errors[0] ?? 'Backup integrity check failed.'}`,
        };
      }
    }

    return {
      ok: true,
      fileName: portableExportFileName(exportedAt),
      json,
      byteLength,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `Export failed: ${message}` };
  }
}
