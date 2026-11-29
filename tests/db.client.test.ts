import { describe, expect, it, vi } from 'vitest';

type MockDatabase = {
  execAsync: ReturnType<typeof vi.fn>;
  runAsync: ReturnType<typeof vi.fn<(sql: string, args?: unknown[]) => Promise<void>>>;
  getAllAsync: ReturnType<typeof vi.fn<(sql: string) => Promise<Record<string, unknown>[]>>>;
  getFirstAsync: ReturnType<typeof vi.fn>;
  closeAsync: ReturnType<typeof vi.fn>;
  withTransactionAsync: ReturnType<typeof vi.fn>;
};

type LoadClientOptions = {
  platform?: 'ios' | 'web';
  schemaVersion?: string | null;
  openDatabaseAsync?: ReturnType<typeof vi.fn>;
};

function buildDb(version: string | null = '13'): MockDatabase {
  // `db_schema_version` is STATEFUL in this mock: `runMigrations` writes it as
  // each block applies, and the head assertion reads it back afterwards. A spy
  // that never updated the value would report the starting version and fail the
  // real chain assertion (harden-silent-failure-certification 5.3).
  let storedVersion = version;
  return {
    execAsync: vi.fn().mockResolvedValue(undefined),
    runAsync: vi.fn(async (sql: string, args?: unknown[]) => {
      if (String(sql).includes('INSERT OR REPLACE INTO app_meta')) {
        const params = Array.isArray(args) ? args : [];
        if (params[0] === 'db_schema_version' && typeof params[1] === 'string') {
          storedVersion = params[1];
        }
      }
      return undefined;
    }),
    getAllAsync: vi.fn().mockResolvedValue([]),
    getFirstAsync: vi.fn(async (sql: string, args?: unknown[]) => {
      // `getAppMetaText` passes the KEY as a bind arg, not in the SQL text, so
      // both the statement and the args have to be inspected.
      const params = Array.isArray(args) ? args : [];
      const isSchemaVersionRead =
        String(sql).includes('db_schema_version') || params[0] === 'db_schema_version';
      if (isSchemaVersionRead) {
        return storedVersion ? { value: storedVersion } : null;
      }
      return version ? { value: version } : null;
    }),
    closeAsync: vi.fn().mockResolvedValue(undefined),
    // Pass-through that awaits the callback so rejections propagate exactly
    // like a rolled-back real transaction would (abort-on-failure paths in
    // runMigrations must not be stubbed into a no-op).
    withTransactionAsync: vi.fn(async (fn: () => Promise<void>) => {
      await fn();
    }),
  };
}

async function loadDbClient(options: LoadClientOptions = {}) {
  vi.resetModules();
  const platform = options.platform ?? 'ios';
  const schemaVersion = options.schemaVersion === undefined ? '13' : options.schemaVersion;
  const db = buildDb(schemaVersion);
  const openDatabaseAsync = options.openDatabaseAsync ?? vi.fn().mockResolvedValue(db);

  vi.doMock('react-native', () => ({
    Platform: {
      OS: platform,
      select: (obj: Record<string, unknown>) => obj[platform] ?? obj.default,
    },
  }));

  vi.doMock('expo-sqlite', () => ({
    openDatabaseAsync,
  }));

  const client = await import('@/core/db/client');
  return { client, db, openDatabaseAsync };
}

describe('core/db/client', () => {
  it('returns the same database instance for repeated getDatabase calls', async () => {
    const { client, openDatabaseAsync } = await loadDbClient();

    const [a, b] = await Promise.all([client.getDatabase(), client.getDatabase()]);

    expect(openDatabaseAsync).toHaveBeenCalledTimes(1);
    expect(a).toBe(b);
  });

  it('initializeDatabase delegates to getDatabase bootstrap', async () => {
    const { client, openDatabaseAsync } = await loadDbClient();

    await client.initializeDatabase();

    expect(openDatabaseAsync).toHaveBeenCalledTimes(1);
  });

  it('resets cached promise after openDatabaseAsync fails so next call can retry', async () => {
    vi.resetModules();
    const db = buildDb('9');
    const openDatabaseAsync = vi
      .fn()
      .mockRejectedValueOnce(new Error('open failed'))
      .mockResolvedValueOnce(db);

    vi.doMock('react-native', () => ({
      Platform: {
        OS: 'ios',
        select: (obj: Record<string, unknown>) => obj.ios ?? obj.default,
      },
    }));

    vi.doMock('expo-sqlite', () => ({
      openDatabaseAsync,
    }));

    const client = await import('@/core/db/client');
    await expect(client.getDatabase()).rejects.toThrow('open failed');
    const { unwrapTrackedDatabase } = await import('@/core/db/databaseActivity');
    // getDatabase() returns the opened handle behind the activity tracker.
    expect(unwrapTrackedDatabase(await client.getDatabase())).toBe(db);
    expect(openDatabaseAsync).toHaveBeenCalledTimes(2);
  });

  it('mandatory 4: a storage-classified init failure surfaces actionable copy and a retry succeeds', async () => {
    vi.resetModules();
    const db = buildDb('13');
    const quotaError = Object.assign(new Error('The quota has been exceeded.'), {
      name: 'QuotaExceededError',
    });
    const openDatabaseAsync = vi.fn().mockRejectedValueOnce(quotaError).mockResolvedValueOnce(db);

    vi.doMock('react-native', () => ({
      Platform: {
        OS: 'web',
        select: (obj: Record<string, unknown>) => obj.web ?? obj.default,
      },
    }));
    vi.doMock('expo-sqlite', () => ({ openDatabaseAsync }));

    const client = await import('@/core/db/client');
    const { describeStorageBootstrapFailure } = await import('@/core/storage/storageSafety');

    const failure = await client.getDatabase().then(
      () => null,
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(Error);
    // The bootstrap failure copy classifies it honestly (quota → storage full,
    // no "clear site data" advice).
    const message = describeStorageBootstrapFailure(failure);
    expect(message).toMatch(/storage is full/i);
    // The copy must PROHIBIT the destructive action, never advise it.
    expect(message).toMatch(/do not clear site data/i);
    expect(message).not.toMatch(/(try|please|consider) clear(ing)? (site|browser) data/i);

    // Retry after space is freed: the memoized promise was reset, so the
    // second call re-opens and succeeds — no wedged state.
    const { unwrapTrackedDatabase } = await import('@/core/db/databaseActivity');
    // getDatabase() returns the opened handle behind the activity tracker.
    expect(unwrapTrackedDatabase(await client.getDatabase())).toBe(db);
    expect(openDatabaseAsync).toHaveBeenCalledTimes(2);
  });

  it('a failed bootstrap releases the opened handle so retries cannot stack connections', async () => {
    vi.resetModules();
    const db = buildDb('13');
    // The open SUCCEEDS but the very first bootstrap statement dies — the
    // handle must be closed before the failure propagates (OPFS holds one
    // access handle per origin; a stacked handle wedges every later attempt).
    db.execAsync.mockRejectedValueOnce(new Error('disk I/O error'));
    const openDatabaseAsync = vi.fn().mockResolvedValue(db);

    vi.doMock('react-native', () => ({
      Platform: {
        OS: 'web',
        select: (obj: Record<string, unknown>) => obj.web ?? obj.default,
      },
    }));
    vi.doMock('expo-sqlite', () => ({ openDatabaseAsync }));

    const client = await import('@/core/db/client');
    await expect(client.getDatabase()).rejects.toThrow('disk I/O error');
    expect(db.closeAsync).toHaveBeenCalledTimes(1);

    // The retry opens again (fresh handle) instead of stacking on the dead one.
    const { unwrapTrackedDatabase } = await import('@/core/db/databaseActivity');
    // getDatabase() returns the opened handle behind the activity tracker.
    expect(unwrapTrackedDatabase(await client.getDatabase())).toBe(db);
    expect(openDatabaseAsync).toHaveBeenCalledTimes(2);
  });

  it('enables WAL on native platforms', async () => {
    const { client, db } = await loadDbClient({ platform: 'ios' });

    await client.getDatabase();

    expect(db.execAsync).toHaveBeenCalledWith('PRAGMA journal_mode = WAL;');
  });

  it('skips WAL pragma on web', async () => {
    const { client, db } = await loadDbClient({ platform: 'web' });

    await client.getDatabase();

    const allSql = db.execAsync.mock.calls.map(([sql]) => String(sql));
    expect(allSql.some((sql) => sql.includes('PRAGMA journal_mode = WAL;'))).toBe(false);
  });

  it('runs soft-delete-safe todo ordering SQL in migration 6', async () => {
    const { client, db } = await loadDbClient({ schemaVersion: '5' });

    await client.getDatabase();

    const sqlCalls = db.runAsync.mock.calls.map(([sql]) => String(sql));
    const sortOrderMigration = sqlCalls.find((sql) =>
      sql.includes('UPDATE todos SET sort_order = ('),
    );

    expect(sortOrderMigration).toBeDefined();
    expect(sortOrderMigration).toContain('t2.deleted_at IS NULL');
    expect(sortOrderMigration).toContain(') WHERE deleted_at IS NULL');
  });

  it('records date key cutover metadata during migration 5', async () => {
    const { client, db } = await loadDbClient({ schemaVersion: '4' });

    await client.getDatabase();

    const dateFormatCall = db.runAsync.mock.calls.find(
      ([sql, args]) =>
        String(sql).includes('INSERT OR REPLACE INTO app_meta') &&
        Array.isArray(args) &&
        args[0] === 'date_key_format' &&
        args[1] === 'local',
    );
    const cutoverCall = db.runAsync.mock.calls.find(
      ([sql, args]) =>
        String(sql).includes('INSERT OR REPLACE INTO app_meta') &&
        Array.isArray(args) &&
        args[0] === 'date_key_cutover',
    );

    expect(dateFormatCall).toBeDefined();
    expect(cutoverCall).toBeDefined();
    expect(cutoverCall?.[1]).toEqual(['date_key_cutover', expect.any(String)]);
  });

  it('applies migrations from version 0 and records the v15 owner-binding write (final version is 24)', async () => {
    const { client, db } = await loadDbClient({ schemaVersion: null });

    await client.getDatabase();

    const hasSchemaV10Write = db.runAsync.mock.calls.some(
      ([sql, args]) =>
        String(sql).includes('INSERT OR REPLACE INTO app_meta') &&
        Array.isArray(args) &&
        args[0] === 'db_schema_version' &&
        args[1] === '15',
    );
    expect(hasSchemaV10Write).toBe(true);
  });

  it('adds linked action execution storage in migration 11', async () => {
    const { client, db } = await loadDbClient({ schemaVersion: '10' });

    await client.getDatabase();

    const sqlCalls = db.execAsync.mock.calls.map(([sql]) => String(sql));
    expect(
      sqlCalls.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS linked_action_events')),
    ).toBe(true);
    expect(sqlCalls.some((sql) => sql.includes('idx_linked_action_rules_source_lookup'))).toBe(
      false,
    );
    expect(
      sqlCalls.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS linked_action_executions')),
    ).toBe(true);
    expect(sqlCalls.some((sql) => sql.includes('idx_linked_action_executions_chain_guard'))).toBe(
      true,
    );
    expect(
      db.runAsync.mock.calls.some(
        ([sql, args]) =>
          String(sql).includes('INSERT OR REPLACE INTO app_meta') &&
          Array.isArray(args) &&
          args[0] === 'db_schema_version' &&
          args[1] === '11',
      ),
    ).toBe(true);
  });

  it('does not rerun linked action execution migration when database is already at v11', async () => {
    const { client, db } = await loadDbClient({ schemaVersion: '11' });

    await client.getDatabase();

    const sqlCalls = db.execAsync.mock.calls.map(([sql]) => String(sql));
    expect(
      sqlCalls.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS linked_action_events')),
    ).toBe(false);
  });

  it('adds habit rule history in migration 12', async () => {
    const { client, db } = await loadDbClient({ schemaVersion: '11' });

    await client.getDatabase();

    expect(
      db.runAsync.mock.calls.some(([sql]) =>
        String(sql).includes('ALTER TABLE habits ADD COLUMN rule_history'),
      ),
    ).toBe(true);
    expect(
      db.runAsync.mock.calls.some(
        ([sql, args]) =>
          String(sql).includes('INSERT OR REPLACE INTO app_meta') &&
          Array.isArray(args) &&
          args[0] === 'db_schema_version' &&
          args[1] === '12',
      ),
    ).toBe(true);
  });

  it('adds notification action idempotency storage in migration 13', async () => {
    const { client, db } = await loadDbClient({ schemaVersion: '12' });

    await client.getDatabase();

    const sqlCalls = db.execAsync.mock.calls.map(([sql]) => String(sql));
    expect(
      sqlCalls.some((sql) =>
        sql.includes('CREATE TABLE IF NOT EXISTS processed_notification_actions'),
      ),
    ).toBe(true);
    expect(
      sqlCalls.some((sql) => sql.includes('idx_processed_notification_actions_processed_at')),
    ).toBe(true);
    expect(
      db.runAsync.mock.calls.some(
        ([sql, args]) =>
          String(sql).includes('INSERT OR REPLACE INTO app_meta') &&
          Array.isArray(args) &&
          args[0] === 'db_schema_version' &&
          args[1] === '13',
      ),
    ).toBe(true);
  });

  it('adds the durable sync outbox in migration 14', async () => {
    const { client, db } = await loadDbClient({ schemaVersion: '13' });

    await client.getDatabase();

    const sqlCalls = db.execAsync.mock.calls.map(([sql]) => String(sql));
    expect(sqlCalls.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS sync_outbox'))).toBe(
      true,
    );
    expect(sqlCalls.some((sql) => sql.includes('idx_sync_outbox_revision'))).toBe(true);
    expect(
      db.runAsync.mock.calls.some(
        ([sql, args]) =>
          String(sql).includes('INSERT OR REPLACE INTO app_meta') &&
          Array.isArray(args) &&
          args[0] === 'db_schema_version' &&
          args[1] === '14',
      ),
    ).toBe(true);
  });

  it('adds the durable outbox owner binding in migration 15', async () => {
    const { client, db } = await loadDbClient({ schemaVersion: '14' });

    await client.getDatabase();

    expect(
      db.runAsync.mock.calls.some(([sql]) =>
        String(sql).includes('ALTER TABLE sync_outbox ADD COLUMN owner_user_id TEXT'),
      ),
    ).toBe(true);
    expect(
      db.runAsync.mock.calls.some(
        ([sql, args]) =>
          String(sql).includes('INSERT OR REPLACE INTO app_meta') &&
          Array.isArray(args) &&
          args[0] === 'db_schema_version' &&
          args[1] === '15',
      ),
    ).toBe(true);
  });

  it('adds Gym V2 workout columns and owner-scoped tables in migration 22', async () => {
    const { client, db } = await loadDbClient({ schemaVersion: '21' });

    await client.getDatabase();

    const sqlCalls = db.execAsync.mock.calls.map(([sql]) => String(sql));
    expect(
      sqlCalls.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS custom_exercises')),
    ).toBe(true);
    expect(
      sqlCalls.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS workout_weekly_plan')),
    ).toBe(true);
    expect(
      sqlCalls.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS workout_schedule_overrides')),
    ).toBe(true);
    expect(
      sqlCalls.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS body_weight_entries')),
    ).toBe(true);
    expect(
      db.runAsync.mock.calls.some(
        ([sql, args]) =>
          String(sql).includes('INSERT OR REPLACE INTO app_meta') &&
          Array.isArray(args) &&
          args[0] === 'db_schema_version' &&
          args[1] === '22',
      ),
    ).toBe(true);
  });

  it('adds deep Gym V2 exercise semantics in migration 23', async () => {
    const { client, db } = await loadDbClient({ schemaVersion: '22' });

    await client.getDatabase();

    const alterCalls = db.runAsync.mock.calls.map(([sql]) => String(sql));
    expect(alterCalls.some((sql) => sql.includes('ALTER TABLE routine_exercises'))).toBe(true);
    expect(alterCalls.some((sql) => sql.includes('ALTER TABLE workout_session_exercises'))).toBe(
      true,
    );
    expect(alterCalls.some((sql) => sql.includes('ALTER TABLE custom_exercises'))).toBe(true);
    expect(
      db.runAsync.mock.calls.some(
        ([sql, args]) =>
          String(sql).includes('INSERT OR REPLACE INTO app_meta') &&
          Array.isArray(args) &&
          args[0] === 'db_schema_version' &&
          args[1] === '23',
      ),
    ).toBe(true);
  });

  it('adds history-table range indexes in migration 24', async () => {
    const { client, db } = await loadDbClient({ schemaVersion: '23' });

    await client.getDatabase();

    const sqlCalls = db.execAsync.mock.calls.map(([sql]) => String(sql));
    expect(sqlCalls.some((sql) => sql.includes('idx_pomodoro_sessions_started_at'))).toBe(true);
    expect(sqlCalls.some((sql) => sql.includes('idx_workout_logs_completed_at'))).toBe(true);
    expect(sqlCalls.some((sql) => sql.includes('idx_habit_completions_date_key'))).toBe(true);
    expect(sqlCalls.some((sql) => sql.includes('idx_todos_pending_sort'))).toBe(true);
    expect(
      db.runAsync.mock.calls.some(
        ([sql, args]) =>
          String(sql).includes('INSERT OR REPLACE INTO app_meta') &&
          Array.isArray(args) &&
          args[0] === 'db_schema_version' &&
          args[1] === '24',
      ),
    ).toBe(true);
  });

  it('wraps each pending migration in a transaction and none when up to date', async () => {
    const pending = await loadDbClient({ schemaVersion: '9' });
    await pending.client.getDatabase();
    // v10 through v27 are outstanding -> one transaction per version block.
    expect(pending.db.withTransactionAsync).toHaveBeenCalledTimes(18);

    const upToDate = await loadDbClient({ schemaVersion: '27' });
    await upToDate.client.getDatabase();
    expect(upToDate.db.withTransactionAsync).not.toHaveBeenCalled();
  });

  it('aborts bootstrap and does not bump the schema version when a migration statement fails', async () => {
    vi.resetModules();
    const db = buildDb('8');
    db.runAsync.mockImplementation(async (sql: string) => {
      if (String(sql).includes('ADD COLUMN recurrence')) {
        throw new Error('disk I/O error');
      }
      return undefined;
    });
    const openDatabaseAsync = vi.fn().mockResolvedValue(db);

    vi.doMock('react-native', () => ({
      Platform: {
        OS: 'ios',
        select: (obj: Record<string, unknown>) => obj.ios ?? obj.default,
      },
    }));
    vi.doMock('expo-sqlite', () => ({ openDatabaseAsync }));

    const client = await import('@/core/db/client');
    await expect(client.getDatabase()).rejects.toThrow('disk I/O error');

    const versionBump = db.runAsync.mock.calls.find(
      ([sql, args]) =>
        String(sql).includes('INSERT OR REPLACE INTO app_meta') &&
        Array.isArray(args) &&
        args[0] === 'db_schema_version' &&
        args[1] === '9',
    );
    expect(versionBump).toBeUndefined();
  });

  it('closes the opened handle when bootstrap fails so retries cannot stack connections', async () => {
    vi.resetModules();
    const db = buildDb('8');
    db.runAsync.mockImplementation(async (sql: string) => {
      if (String(sql).includes('ADD COLUMN recurrence')) {
        throw new Error('disk I/O error');
      }
      return undefined;
    });
    const openDatabaseAsync = vi.fn().mockResolvedValue(db);

    vi.doMock('react-native', () => ({
      Platform: {
        OS: 'ios',
        select: (obj: Record<string, unknown>) => obj.ios ?? obj.default,
      },
    }));
    vi.doMock('expo-sqlite', () => ({ openDatabaseAsync }));

    const client = await import('@/core/db/client');
    await expect(client.getDatabase()).rejects.toThrow('disk I/O error');
    expect(db.closeAsync).toHaveBeenCalledTimes(1);
  });

  it('treats an unparsable stored schema version as 0 instead of silently skipping every migration', async () => {
    const { client, db } = await loadDbClient({ schemaVersion: 'garbage' });

    await client.getDatabase();

    // Every block re-ran from the safe default, ending with the current head.
    const versionBump = db.runAsync.mock.calls.find(
      ([sql, args]) =>
        String(sql).includes('INSERT OR REPLACE INTO app_meta') &&
        Array.isArray(args) &&
        args[0] === 'db_schema_version' &&
        args[1] === '27',
    );
    expect(versionBump).toBeDefined();
  });

  it('skips ALTER when the column already exists instead of swallowing errors', async () => {
    vi.resetModules();
    const db = buildDb('8');
    db.getAllAsync.mockImplementation(async (sql: string) => {
      if (String(sql).includes('PRAGMA table_info(todos)')) {
        return [
          { name: 'recurrence' },
          { name: 'recurrence_id' },
          { name: 'recurrence_date_key' },
          { name: 'recurrence_touched' },
          { name: 'recurrence_spawned_by_id' },
        ];
      }
      return [];
    });
    const openDatabaseAsync = vi.fn().mockResolvedValue(db);

    vi.doMock('react-native', () => ({
      Platform: {
        OS: 'ios',
        select: (obj: Record<string, unknown>) => obj.ios ?? obj.default,
      },
    }));
    vi.doMock('expo-sqlite', () => ({ openDatabaseAsync }));

    const client = await import('@/core/db/client');
    await client.getDatabase();

    const alterCalls = db.runAsync.mock.calls.filter(([sql]) =>
      String(sql).includes('ALTER TABLE todos ADD COLUMN recurrence'),
    );
    expect(alterCalls).toHaveLength(0);

    const versionBump = db.runAsync.mock.calls.find(
      ([sql, args]) =>
        String(sql).includes('INSERT OR REPLACE INTO app_meta') &&
        Array.isArray(args) &&
        args[0] === 'db_schema_version' &&
        args[1] === '9',
    );
    expect(versionBump).toBeDefined();
  });
});
