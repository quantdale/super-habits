import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Device-local "when did I last export?" hint for the portable backup section.
 *
 * In local-only mode the exported file is the user's only copy outside this
 * device, so Settings shows how old the last export is. This is a UI hint, not
 * user data: it lives in AsyncStorage (never SQLite), so the export itself
 * stays read-only on the database, and it is neither exported nor restored.
 */

/** AsyncStorage keys follow the app-wide `superhabits.<area>.<name>` convention. */
export const PORTABLE_LAST_EXPORT_STORAGE_KEY = 'superhabits.portable.lastExportAt';

/** After this many whole days the hint asks for a fresh export. */
export const PORTABLE_EXPORT_STALE_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

function parseIso(value: unknown): Date | null {
  if (typeof value !== 'string' || value.length === 0) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function readLastPortableExportAt(): Promise<string | null> {
  try {
    const raw = await AsyncStorage.getItem(PORTABLE_LAST_EXPORT_STORAGE_KEY);
    return parseIso(raw) ? raw : null;
  } catch {
    return null;
  }
}

/** Best effort: a failed write only loses the hint, never the export. */
export async function recordPortableExport(atIso: string): Promise<void> {
  try {
    await AsyncStorage.setItem(PORTABLE_LAST_EXPORT_STORAGE_KEY, atIso);
  } catch {
    // The file was already produced; the hint is optional.
  }
}

export type LastPortableExportDescription = {
  /** e.g. "Last export from this device: today." */
  text: string;
  /** True once the export is old enough that the user should make a new one. */
  stale: boolean;
};

/**
 * Describe the last export relative to `now`, by local calendar day so
 * "yesterday" means the previous date on this device's clock. A timestamp in
 * the future (clock moved back) reads as "today" rather than a negative age.
 */
export function describeLastPortableExport(
  lastExportAt: string | null,
  now: Date,
): LastPortableExportDescription | null {
  const at = parseIso(lastExportAt);
  if (!at) return null;
  const startOfDay = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.max(0, Math.round((startOfDay(now) - startOfDay(at)) / DAY_MS));
  const age = days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
  const stale = days >= PORTABLE_EXPORT_STALE_DAYS;
  return {
    text: stale
      ? `Last export from this device: ${age}. Export a fresh copy so recent changes are not lost.`
      : `Last export from this device: ${age}.`,
    stale,
  };
}
