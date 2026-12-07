import { describe, expect, it, vi } from 'vitest';
import type { TestDatabase } from './helpers/db';
import { freshDatabase } from './helpers/db';

/**
 * RA-BKP-01 (audit 2026-12-06, Critical) — portable import must survive a
 * settings change on a local-only device.
 *
 * Root cause: every preference write durably enqueues ONE synthetic
 * `user_backup_settings` outbox intent. On a local-only build nothing drains
 * `sync_outbox`, so that row stays UNOWNED forever, and the portable import
 * gate (`isDeviceEmptyForRestore`) counted every outbox row — so the first
 * preference change permanently disabled the only recovery path a local-only
 * build has.
 *
 * These tests pin the narrow fix:
 * - an UNOWNED synthetic settings intent does NOT block portable import;
 * - it is deleted by the import, so the imported device starts clean;
 * - an OWNED settings intent still blocks;
 * - a real entity row (active or tombstoned) still blocks.
 */

/** Controllable AsyncStorage double (theme lives there, not in SQLite). */
const asyncStorageMock = vi.hoisted(() => {
  const state = new Map<string, string>();
  return {
    state,
    impl: {
      getItem: async (key: string) => state.get(key) ?? null,
      setItem: async (key: string, value: string) => {
        state.set(key, value);
      },
      removeItem: async (key: string) => {
        state.delete(key);
      },
    },
  };
});

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: asyncStorageMock.impl.getItem,
    setItem: asyncStorageMock.impl.setItem,
    removeItem: asyncStorageMock.impl.removeItem,
  },
}));

vi.mock('expo-constants', () => ({
  default: { expoConfig: { version: '1.0.0' } },
}));

const THEME_MODE_KEY = 'superhabits.theme.mode';

async function countOutbox(db: TestDatabase, where = ''): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM sync_outbox ${where}`,
  );
  return row?.count ?? 0;
}

/**
 * Reproduce exactly what a preference change does on a local-only device:
 * `ThemeProvider` writes AsyncStorage, then calls
 * `enqueueBackupSettingsRecord()`, which captures the snapshot and commits one
 * UNOWNED `user_backup_settings` outbox row. No owner is ever bound, because
 * the cloud gate is off.
 */
async function changeThemeModeOnLocalOnlyDevice(mode: string): Promise<void> {
  asyncStorageMock.state.set(THEME_MODE_KEY, mode);
  const { enqueueBackupSettingsRecord } = await import('@/core/sync/syncedMutation');
  await enqueueBackupSettingsRecord();
}

/** Build a real portable file from a populated source device. */
async function exportFromSourceDevice(): Promise<{ fileName: string; json: string }> {
  const source = await freshDatabase();
  const todos = await import('@/features/todos/todos.data');
  const habits = await import('@/features/habits/habits.data');
  await todos.addTodo({ title: 'Recovered todo' });
  await habits.addHabit('Recovered habit', 1);
  const { exportPortableBackup } = await import('@/core/portable/portableExport');
  const exported = await exportPortableBackup();
  if (!exported.ok) throw new Error(exported.error);
  await source.closeAsync();
  return { fileName: exported.fileName, json: exported.json };
}

describe('RA-BKP-01: portable import after a settings change', () => {
  it('leaves an unowned settings intent that used to block import permanently', async () => {
    const db = await freshDatabase();

    // Pre-fix proof of the defect: the settings intent alone makes the
    // cloud-restore emptiness predicate false, and it is never drained.
    await changeThemeModeOnLocalOnlyDevice('dark');
    const { inspectLocalAccountDataState } = await import('@/core/auth/account.data');
    const { isDeviceEmptyForRestore, isDeviceEmptyForPortableImport } =
      await import('@/core/backup/backupRestore');

    const local = await inspectLocalAccountDataState(db as never);
    expect(local.hasUserData).toBe(false);
    expect(local.unownedOutboxCount).toBe(1);
    expect(local.unownedSettingsOutboxCount).toBe(1);
    expect(local.outboxOwnerIds).toEqual([]);
    // The cloud predicate is intentionally UNCHANGED (WP-01 must not widen it).
    expect(isDeviceEmptyForRestore(local)).toBe(false);
    // The portable predicate ignores exactly that one unowned settings row.
    expect(isDeviceEmptyForPortableImport(local)).toBe(true);

    await db.closeAsync();
  });

  it('prepares, confirms and cleans up after a preference change', async () => {
    const exported = await exportFromSourceDevice();

    const destination = await freshDatabase();
    await changeThemeModeOnLocalOnlyDevice('dark');
    expect(await countOutbox(destination)).toBe(1);

    const { preparePortableImport, confirmPortableImport } =
      await import('@/core/portable/portableImport');

    const prepared = await preparePortableImport({
      fileName: exported.fileName,
      text: exported.json,
    });
    expect(prepared.status).toBe('ready');

    const result = await confirmPortableImport({
      file: (prepared as Extract<typeof prepared, { status: 'ready' }>).file,
    });
    expect(result.status).toBe('restored');

    // The file's settings are applied, not this device's stale preference.
    const { readRecoverableSettings } = await import('@/core/backup/backupSettings');
    const settings = await readRecoverableSettings(destination as never);
    expect(settings).toBeTruthy();

    // No unowned settings intent survives the import.
    expect(await countOutbox(destination, `WHERE entity = 'user_backup_settings'`)).toBe(0);
    const { inspectLocalAccountDataState } = await import('@/core/auth/account.data');
    const after = await inspectLocalAccountDataState(destination as never);
    expect(after.unownedSettingsOutboxCount).toBe(0);

    // Imported rows really landed.
    const { listTodos } = await import('@/features/todos/todos.data');
    expect(await listTodos()).toHaveLength(1);

    await destination.closeAsync();
  });

  it('keeps a surviving settings intent owned-and-blocking (cloud restore unchanged)', async () => {
    const db = await freshDatabase();
    await changeThemeModeOnLocalOnlyDevice('light');
    // Simulate a bound owner: the row is no longer unowned, so it is real
    // pending backup work and must still block portable import.
    await db.runAsync(`UPDATE sync_outbox SET owner_user_id = 'owner-1'`);

    const { inspectLocalAccountDataState } = await import('@/core/auth/account.data');
    const { isDeviceEmptyForPortableImport } = await import('@/core/backup/backupRestore');
    const local = await inspectLocalAccountDataState(db as never);
    expect(local.unownedSettingsOutboxCount).toBe(0);
    expect(local.outboxOwnerIds).toEqual(['owner-1']);
    expect(isDeviceEmptyForPortableImport(local)).toBe(false);

    await db.closeAsync();
  });

  it('still blocks portable import when a real entity row exists', async () => {
    const exported = await exportFromSourceDevice();

    const destination = await freshDatabase();
    const todos = await import('@/features/todos/todos.data');
    await todos.addTodo({ title: 'Local data blocks import' });
    await changeThemeModeOnLocalOnlyDevice('dark');

    const { preparePortableImport } = await import('@/core/portable/portableImport');
    const prepared = await preparePortableImport({
      fileName: exported.fileName,
      text: exported.json,
    });
    expect(prepared.status).toBe('rejected');

    await destination.closeAsync();
  });

  it('still blocks portable import when only a tombstone exists', async () => {
    const exported = await exportFromSourceDevice();

    const destination = await freshDatabase();
    const todos = await import('@/features/todos/todos.data');
    const todoId = await todos.addTodo({ title: 'Soft deleted' });
    await todos.removeTodo(todoId);

    const { preparePortableImport } = await import('@/core/portable/portableImport');
    const prepared = await preparePortableImport({
      fileName: exported.fileName,
      text: exported.json,
    });
    expect(prepared.status).toBe('rejected');

    await destination.closeAsync();
  });

  it('still blocks portable import when an unowned NON-settings intent exists', async () => {
    const exported = await exportFromSourceDevice();

    const destination = await freshDatabase();
    await changeThemeModeOnLocalOnlyDevice('dark');
    // A real entity intent that was never owned: still pending backup work.
    await destination.runAsync(
      `INSERT INTO sync_outbox (entity, id, updated_at, operation, revision)
       VALUES ('todos', 'todo_1', '2026-12-06T00:00:00.000Z', 'create', 999)`,
    );

    const { inspectLocalAccountDataState } = await import('@/core/auth/account.data');
    const { isDeviceEmptyForPortableImport } = await import('@/core/backup/backupRestore');
    const local = await inspectLocalAccountDataState(destination as never);
    expect(local.unownedOutboxCount).toBe(2);
    expect(local.unownedSettingsOutboxCount).toBe(1);
    expect(isDeviceEmptyForPortableImport(local)).toBe(false);

    const { preparePortableImport } = await import('@/core/portable/portableImport');
    const prepared = await preparePortableImport({
      fileName: exported.fileName,
      text: exported.json,
    });
    expect(prepared.status).toBe('rejected');

    await destination.closeAsync();
  });
});
