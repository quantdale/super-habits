import { Platform } from 'react-native';

/**
 * Whether the browser history mirror may run at all.
 *
 * `typeof window === 'undefined'` is NOT a sufficient guard: React Native
 * defines `window` (it aliases the global object) but gives it no `location`,
 * no `history`, and no `addEventListener`. A window-only check therefore
 * passes on iOS/Android and the very next property access throws — at mount
 * and on every section change. The mirror is web-only, and even on web it
 * needs a usable `history.pushState`.
 *
 * Exported for the regression test: the arguments are injectable so the
 * React-Native-shaped window can be exercised without a native runtime.
 */
export function isHistoryMirrorAvailable(
  platformOs: string = Platform.OS,
  win: unknown = typeof window === 'undefined' ? undefined : window,
): boolean {
  if (platformOs !== 'web' || !win || typeof win !== 'object') return false;
  const history = (win as { history?: { pushState?: unknown } }).history;
  return typeof history?.pushState === 'function';
}

/** Our marks on a history entry: which sheet it shows, and which studio opened Settings. */
const ENTRY_MARKS = ['shellSheet', 'studioBeforeSettings'] as const;

/**
 * Keeps our marks when Expo Router rewrites the current entry.
 *
 * The router replaces `history.state` with only its own id every time its root state changes,
 * which after a reload happens again once the provider has mounted. Without the marks an open
 * Settings no longer knows it has an entry to go back over, so closing it left a second copy of
 * the studio in history. A rewrite to another URL is a real navigation and carries nothing over.
 */
export function keepMarksOnRewrite(history: History, location: Location): void {
  const replaceState = history.replaceState.bind(history);
  history.replaceState = (state: unknown, unused: string, url?: string | URL | null) => {
    const current = history.state as Record<string, unknown> | null;
    const sameUrl = url == null || new URL(url, location.href).href === location.href;
    if (!current || !sameUrl || typeof state !== 'object') {
      replaceState(state, unused, url);
      return;
    }
    const marks = Object.fromEntries(
      ENTRY_MARKS.filter((mark) => mark in current).map((mark) => [mark, current[mark]]),
    );
    replaceState({ ...marks, ...state }, unused, url);
  };
}
