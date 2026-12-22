import { Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';

const LOST_LOOKUP = ['ERR_USING_RELEASED_SHARED_OBJECT', 'ERR_INVALID_SHARED_OBJECT_ID'];
const ATTEMPTS = 3;

/**
 * Android can reject a new statement as released or invalid when another thread registers a
 * native object at the same moment (expo/expo#50939, not in expo-modules-core 55.0.27). The
 * call is refused before any SQL is compiled, and preparing never runs SQL, so asking again
 * is safe. Apply it to every handle: a native transaction gets a handle of its own.
 *
 * `runAsync`, `getFirstAsync` and `getAllAsync` all prepare through this method.
 */
export function retryReleasedPrepare<T extends Pick<SQLiteDatabase, 'prepareAsync'>>(
  database: T,
): T {
  if (Platform.OS !== 'android') return database;
  const prepare = database.prepareAsync.bind(database);
  database.prepareAsync = async (source) => {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await prepare(source);
      } catch (error) {
        const code = (error as { code?: string } | null)?.code ?? '';
        if (!LOST_LOOKUP.includes(code) || attempt >= ATTEMPTS) throw error;
      }
    }
  };
  return database;
}
