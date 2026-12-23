import Module from 'node:module';
import { webcrypto } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

if (typeof globalThis.__DEV__ === 'undefined') {
  globalThis.__DEV__ = false;
}

const cryptoImpl = globalThis.crypto ?? webcrypto;

// In-memory AsyncStorage backing store (resettable by tests).
const asyncStorageStore = new Map();

// Named in-memory SQLite registry (resettable by smoke tests).
const sqliteDatabases = new Map();

function normalizeParam(value) {
  if (value === undefined) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return value;
}

function unpackParams(args) {
  if (args.length === 0) return [];
  if (args.length === 1 && Array.isArray(args[0])) {
    return args[0].map(normalizeParam);
  }
  return args.map(normalizeParam);
}

function toPlainRow(row) {
  return row ? { ...row } : null;
}

function createExpoSqliteAdapter(rawDb, name) {
  let inTransaction = false;
  let closed = false;

  const ensureOpen = () => {
    if (closed) {
      throw new Error(`SQLite database "${name}" is closed.`);
    }
  };

  return {
    databaseName: name,
    nativeDatabase: null,
    async execAsync(sql) {
      ensureOpen();
      rawDb.exec(sql);
    },
    async runAsync(sql, ...args) {
      ensureOpen();
      const params = unpackParams(args);
      const stmt = rawDb.prepare(sql);
      const result = stmt.run(...params);
      return {
        changes: Number(result.changes ?? 0),
        lastInsertRowId: Number(result.lastInsertRowid ?? 0),
      };
    },
    async getFirstAsync(sql, ...args) {
      ensureOpen();
      const params = unpackParams(args);
      const stmt = rawDb.prepare(sql);
      return toPlainRow(stmt.get(...params));
    },
    async getAllAsync(sql, ...args) {
      ensureOpen();
      const params = unpackParams(args);
      const stmt = rawDb.prepare(sql);
      return stmt.all(...params).map((row) => ({ ...row }));
    },
    async withTransactionAsync(task) {
      ensureOpen();
      if (inTransaction) {
        throw new Error('Nested SQLite transaction attempted on test adapter.');
      }
      inTransaction = true;
      rawDb.exec('BEGIN');
      try {
        await task();
        rawDb.exec('COMMIT');
      } catch (error) {
        try {
          rawDb.exec('ROLLBACK');
        } catch {
          // Preserve the original failure.
        }
        throw error;
      } finally {
        inTransaction = false;
      }
    },
    async serializeAsync() {
      ensureOpen();
      return new Uint8Array(0);
    },
    async closeAsync() {
      if (closed) return;
      closed = true;
      sqliteDatabases.delete(name);
      rawDb.close();
    },
  };
}

const shims = {
  'react-native': {
    Platform: {
      OS: 'web',
      Version: 0,
      select(spec) {
        if (spec && typeof spec === 'object') {
          if ('web' in spec) return spec.web;
          if ('default' in spec) return spec.default;
        }
        return undefined;
      },
    },
    AppState: {
      currentState: 'active',
      addEventListener() {
        return { remove() {} };
      },
    },
    Linking: {
      openURL: async () => undefined,
      canOpenURL: async () => false,
    },
    NativeModules: {},
  },

  'expo-crypto': {
    getRandomValues(array) {
      return cryptoImpl.getRandomValues(array);
    },
  },

  'expo-constants': {
    __esModule: true,
    default: {
      expoConfig: {
        version: '1.0.0-test',
        extra: {},
      },
    },
  },

  'expo-notifications': {
    AndroidImportance: { DEFAULT: 3, HIGH: 4 },
    SchedulableTriggerInputTypes: {
      CALENDAR: 'calendar',
      DATE: 'date',
      DAILY: 'daily',
      WEEKLY: 'weekly',
      TIME_INTERVAL: 'timeInterval',
    },
    setNotificationHandler() {},
    setNotificationChannelAsync: async () => null,
    setNotificationCategoryAsync: async () => null,
    getPermissionsAsync: async () => ({ status: 'denied', granted: false }),
    requestPermissionsAsync: async () => ({ status: 'denied', granted: false }),
    scheduleNotificationAsync: async () => 'test-notif-id',
    cancelScheduledNotificationAsync: async () => undefined,
    cancelAllScheduledNotificationsAsync: async () => undefined,
    getAllScheduledNotificationsAsync: async () => [],
    addNotificationResponseReceivedListener: () => ({ remove() {} }),
  },

  '@react-native-async-storage/async-storage': {
    __esModule: true,
    default: {
      async getItem(key) {
        return asyncStorageStore.has(key) ? asyncStorageStore.get(key) : null;
      },
      async setItem(key, value) {
        asyncStorageStore.set(key, String(value));
      },
      async removeItem(key) {
        asyncStorageStore.delete(key);
      },
      async multiGet(keys) {
        return keys.map((key) => [
          key,
          asyncStorageStore.has(key) ? asyncStorageStore.get(key) : null,
        ]);
      },
      async multiSet(pairs) {
        for (const [key, value] of pairs) {
          asyncStorageStore.set(key, String(value));
        }
      },
      async multiRemove(keys) {
        for (const key of keys) {
          asyncStorageStore.delete(key);
        }
      },
      async getAllKeys() {
        return [...asyncStorageStore.keys()];
      },
      async clear() {
        asyncStorageStore.clear();
      },
    },
  },

  'expo-sqlite': {
    async openDatabaseAsync(name = 'superhabits.db') {
      const existing = sqliteDatabases.get(name);
      if (existing) return existing;
      const rawDb = new DatabaseSync(':memory:');
      const adapter = createExpoSqliteAdapter(rawDb, name);
      sqliteDatabases.set(name, adapter);
      return adapter;
    },
  },
};

// Expose deterministic reset hooks for smoke tests without polluting production code.
globalThis.__superhabitsTestHarness = {
  resetAsyncStorage() {
    asyncStorageStore.clear();
  },
  async resetSqliteDatabases() {
    for (const adapter of [...sqliteDatabases.values()]) {
      await adapter.closeAsync();
    }
    sqliteDatabases.clear();
  },
  createRawMemoryDb(name = `mem_${Date.now()}`) {
    const rawDb = new DatabaseSync(':memory:');
    return createExpoSqliteAdapter(rawDb, name);
  },
};

globalThis.__superhabitsTestShims = shims;

// Intercept React Native / Expo native packages in CJS (how tsx executes .ts files
// in this repository) without conflicting with tsx's ESM customization loader.
const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (Object.prototype.hasOwnProperty.call(shims, request)) {
    return shims[request];
  }
  return originalLoad.call(this, request, parent, isMain);
};
