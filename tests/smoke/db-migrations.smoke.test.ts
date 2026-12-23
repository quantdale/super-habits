import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getDatabase, initializeDatabase } from '@/core/db/client';
import { appMetaKeys, getAppMetaText } from '@/core/db/appMeta';
import { BACKUP_SNAPSHOT_ENTITIES } from '@/core/backup/backup.types';

describe('Tier 2 Smoke: SQLite v0 -> v29 migration bootstrap & schema constraints', () => {
  it('migrates a fresh SQLite database to schema v29 with all recoverable and operational tables', async () => {
    await initializeDatabase();
    const db = await getDatabase();

    const version = await getAppMetaText(db, appMetaKeys.dbSchemaVersion);
    assert.equal(version, '29');

    const dateKeyFormat = await getAppMetaText(db, appMetaKeys.dateKeyFormat);
    assert.equal(dateKeyFormat, 'local');

    const tableRows = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table'",
    );
    const tables = new Set(tableRows.map((row) => row.name));

    for (const entity of BACKUP_SNAPSHOT_ENTITIES) {
      assert.equal(tables.has(entity), true, `missing recoverable table "${entity}"`);
    }
    for (const operational of [
      'app_meta',
      'sync_outbox',
      'linked_action_events',
      'linked_action_executions',
      'processed_notification_actions',
      'ai_conversations',
      'ai_messages',
    ]) {
      assert.equal(tables.has(operational), true, `missing operational table "${operational}"`);
    }

    // Re-running initializeDatabase() is idempotent.
    await initializeDatabase();
    assert.equal(await getAppMetaText(db, appMetaKeys.dbSchemaVersion), '29');
  });

  it('enforces UNIQUE(habit_id, date_key) on habit_completions at the SQLite layer', async () => {
    const db = await getDatabase();
    const now = '2026-04-10T10:00:00.000Z';

    await db.runAsync(
      'INSERT INTO habit_completions (id, habit_id, date_key, count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      ['hcmp_1700000000000_aaaa1111', 'habit_1700000000000_test0001', '2026-04-10', 1, now, now],
    );

    await assert.rejects(
      () =>
        db.runAsync(
          'INSERT INTO habit_completions (id, habit_id, date_key, count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
          [
            'hcmp_1700000000000_bbbb2222',
            'habit_1700000000000_test0001',
            '2026-04-10',
            2,
            now,
            now,
          ],
        ),
      /UNIQUE constraint failed/i,
    );
  });
});
