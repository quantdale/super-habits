import { Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';

const LOST_LOOKUP = ['ERR_USING_RELEASED_SHARED_OBJECT', 'ERR_INVALID_SHARED_OBJECT_ID'];
const ATTEMPTS = 3;
const DATABASE_CALLS = ['execAsync', 'closeAsync'];
const STATEMENT_CALLS = ['runAsync', 'stepAsync', 'getAllAsync', 'resetAsync', 'finalizeAsync'];

type NativeCall = (...args: unknown[]) => Promise<unknown>;

function retrying<A extends unknown[], R>(call: (...args: A) => Promise<R>) {
  return async (...args: A): Promise<R> => {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await call(...args);
      } catch (error) {
        const code = (error as { code?: string } | null)?.code ?? '';
        if (!LOST_LOOKUP.includes(code) || attempt >= ATTEMPTS) throw error;
      }
    }
  };
}

function retryCalls(native: unknown, names: string[]): void {
  if (!native) return;
  const target = native as Record<string, NativeCall | undefined>;
  for (const name of names) {
    const call = target[name];
    if (call) target[name] = retrying(call.bind(target));
  }
}

/**
 * Android can report a live database or statement as released or invalid when another thread
 * registers a native object at the same moment (expo/expo#50939, not in expo-modules-core
 * 55.0.27). Only the lookup of the call's arguments raises these codes, before any of its SQL
 * runs, so asking again cannot write twice. Apply it to every handle: a native transaction
 * gets a handle of its own.
 */
export function retryReleasedCalls<
  T extends Pick<SQLiteDatabase, 'prepareAsync' | 'nativeDatabase'>,
>(database: T): T {
  if (Platform.OS !== 'android') return database;
  retryCalls(database.nativeDatabase, DATABASE_CALLS);
  // Each attempt prepares a new native statement.
  const prepare = retrying(database.prepareAsync.bind(database));
  database.prepareAsync = async (source) => {
    const statement = await prepare(source);
    retryCalls(
      (statement as unknown as { nativeStatement?: unknown }).nativeStatement,
      STATEMENT_CALLS,
    );
    return statement;
  };
  return database;
}
