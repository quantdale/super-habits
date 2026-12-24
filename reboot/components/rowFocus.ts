import { Platform } from 'react-native';

/** `nativeID` of one item's row, wherever the list currently draws it. */
export const rowNativeId = (itemId: string): string => `row-${itemId}`;

/** The studio's own title in the shell, which can receive focus from code. */
export const STUDIO_HEADING_ID = 'studio-heading';

/** Where focus goes when `itemId` leaves the list: the rows after it, then the ones before. */
export function rowNeighbours(ids: readonly string[], itemId: string): string[] {
  const index = ids.indexOf(itemId);
  if (index < 0) return [...ids];
  return [...ids.slice(index + 1), ...ids.slice(0, index).reverse()];
}

/**
 * Returns focus to a field after its Add button was pressed, since that button then leaves the
 * page. Not on touch screens, where it would open the keyboard. Web only.
 */
export function focusFieldAfterPress(field: { focus: () => void } | null): void {
  if (Platform.OS !== 'web' || window.matchMedia('(pointer: coarse)').matches) return;
  field?.focus();
}

/** Selects a focused field's text, so that typing replaces it. Web only. */
export function selectFieldText(field: unknown): void {
  if (Platform.OS !== 'web' || !field || document.activeElement !== field) return;
  (field as HTMLInputElement).select();
}

/** A section heading below the page title that can also receive focus from code. */
export function sectionHeadingProps(nativeID: string) {
  return {
    nativeID,
    accessibilityRole: 'header' as const,
    ...(Platform.OS === 'web' ? ({ tabIndex: -1, 'aria-level': 2 } as object) : null),
  };
}

/** Frames focus must stay lost before it is moved, so a closing dialog can restore it first. */
const SETTLED_FRAMES = 3;
const MAX_FRAMES = 90;

/**
 * Remembers the control being used now. Call the result once the change is saved: only if that
 * control has left the page and nothing else took focus does focus move, to the first item in
 * `itemIds` that has a row, otherwise to the heading. Web only.
 */
export function followFocus(): (itemIds: readonly string[], headingId: string) => Promise<void> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return () => Promise.resolve();
  const origin = document.activeElement;
  const isLost = () => {
    const active = document.activeElement;
    return !origin?.isConnected && (!active || active === document.body);
  };
  return (itemIds, headingId) =>
    new Promise((resolve) => {
      if (!origin || origin === document.body) {
        resolve();
        return;
      }
      let frames = 0;
      let lostFrames = 0;
      const check = () => {
        frames += 1;
        lostFrames = isLost() ? lostFrames + 1 : 0;
        if (lostFrames < SETTLED_FRAMES && frames < MAX_FRAMES) {
          // Focus is safe elsewhere once the old control is gone and something else holds it.
          if (!origin.isConnected && lostFrames === 0) resolve();
          else requestAnimationFrame(check);
          return;
        }
        if (lostFrames >= SETTLED_FRAMES) {
          const row = itemIds
            .map((id) => document.getElementById(rowNativeId(id)))
            .find((el) => el !== null);
          const buttons = row?.querySelectorAll<HTMLElement>('button, [role="button"]');
          const target =
            row?.querySelector<HTMLElement>('[role="checkbox"]') ??
            buttons?.[buttons.length - 1] ??
            document.getElementById(headingId);
          target?.focus();
        }
        resolve();
      };
      requestAnimationFrame(check);
    });
}

/**
 * Focuses the control named `label` in an item's row once it can be used, if the control
 * that had focus was disabled by the same change. Web only.
 */
export function focusRowControl(itemId: string, label: string): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  let frames = 0;
  const check = () => {
    const active = document.activeElement;
    const lost = !active || active === document.body || active.matches(':disabled');
    const target = document
      .getElementById(rowNativeId(itemId))
      ?.querySelector<HTMLElement>(`[aria-label="${label}"]:not(:disabled)`);
    if (lost && target) target.focus();
    else if ((frames += 1) < MAX_FRAMES / 3) requestAnimationFrame(check);
  };
  requestAnimationFrame(check);
}
