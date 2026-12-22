import type { SQLiteDatabase } from 'expo-sqlite';

const RELEASED_SHARED_OBJECT = 'ERR_USING_RELEASED_SHARED_OBJECT';
const ATTEMPTS = 3;

/**
 * Android can reject a new statement as "already released" when another thread registers a
 * native object at the same moment (expo/expo#50939, not in expo-modules-core 55.0.27). The call is refused
 * before any SQL is compiled, and preparing never runs SQL, so asking again is safe.
 *
 * `runAsync`, `getFirstAsync` and `getAllAsync` all prepare through this method.
 */
export function retryReleasedPrepare<T extends Pick<SQLiteDatabase, 'prepareAsync'>>(
  database: T,
): T {
  const prepare = database.prepareAsync.bind(database);
  database.prepareAsync = async (source) => {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await prepare(source);
      } catch (error) {
        const code = (error as { code?: unknown } | null)?.code;
        if (code !== RELEASED_SHARED_OBJECT || attempt >= ATTEMPTS) throw error;
      }
    }
  };
  return database;
}
