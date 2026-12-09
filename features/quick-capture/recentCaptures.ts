/**
 * Recent-capture list state for the Quick Capture overlay: newest-first,
 * capped, and strictly session-only in memory with a 60-second expiry
 * (`RA-PLAN-06`). Pure list helpers so the cap/ordering/expiry/undo contract
 * is unit-testable without rendering the overlay.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

export type RecentCapture = {
  /** Stable identity for the entry, e.g. `todo:<id>`. */
  key: string;
  label: string;
  /** Epoch milliseconds when this capture was created (for 60s expiry). */
  createdAtMs: number;
  /** Calorie-only identity of the row this capture created. */
  calorieEntryId?: string;
  /** Canonical data-API undo; may resolve to a status value, which is ignored. */
  undo: () => Promise<unknown>;
};

export const MAX_RECENT_CAPTURES = 5;
/** Undo expires 60 seconds after capture and never survives a reload (RA-PLAN-06). */
export const RECENT_CAPTURE_UNDO_TTL_MS = 60_000;

export const LAST_CAPTURE_MODE_STORAGE_KEY = 'superhabits.quickCapture.lastMode';

/** True when a recent capture is still within its 60-second session undo window. */
export function isRecentCaptureActive(entry: RecentCapture, nowMs = Date.now()): boolean {
  return nowMs - entry.createdAtMs < RECENT_CAPTURE_UNDO_TTL_MS;
}

/** Drop expired entries outside the 60-second undo window. */
export function pruneExpiredRecentCaptures(
  list: RecentCapture[],
  nowMs = Date.now(),
): RecentCapture[] {
  return list.filter((entry) => isRecentCaptureActive(entry, nowMs));
}

/** Prepend a capture, pruning expired items and capping to `MAX_RECENT_CAPTURES`. */
export function pushRecentCapture(
  list: RecentCapture[],
  entry: RecentCapture,
  nowMs = entry.createdAtMs,
): RecentCapture[] {
  return [entry, ...pruneExpiredRecentCaptures(list, nowMs)].slice(0, MAX_RECENT_CAPTURES);
}

/** Drop the entry with the given key; unknown keys leave the list unchanged. */
export function removeRecentCapture(list: RecentCapture[], key: string): RecentCapture[] {
  return list.filter((entry) => entry.key !== key);
}

/**
 * Run one entry's undo if it has not expired. Returns whether the entry should
 * be removed from the list afterwards: `expired: true` removes stale rows
 * without mutating the database; rejecting undo propagates so the caller keeps
 * the entry and surfaces the failure.
 */
export async function undoRecentCapture(
  list: RecentCapture[],
  key: string,
  nowMs = Date.now(),
): Promise<{ removed: boolean; expired?: boolean }> {
  const entry = list.find((candidate) => candidate.key === key);
  if (!entry) return { removed: false };
  if (!isRecentCaptureActive(entry, nowMs)) {
    return { removed: true, expired: true };
  }
  await entry.undo();
  return { removed: true, expired: false };
}

/** Remember the last-used destination mode for the next open. */
export function persistLastCaptureMode(mode: string): void {
  AsyncStorage.setItem(LAST_CAPTURE_MODE_STORAGE_KEY, mode).catch(() => {
    // Best-effort; the choice still applies for this session.
  });
}

let calorieCaptureSequence = 0;

/** Unique key for a calorie capture. */
export function nextCalorieCaptureKey(entryId?: string): string {
  calorieCaptureSequence += 1;
  return `calorie:${entryId ?? Date.now()}_${calorieCaptureSequence}`;
}

/** Restore the last-used destination mode; null when unset or unreadable. */
export async function loadLastCaptureMode(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(LAST_CAPTURE_MODE_STORAGE_KEY);
  } catch {
    return null;
  }
}
