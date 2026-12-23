import { useSyncExternalStore } from 'react';
import { Platform, useWindowDimensions } from 'react-native';

/** The smallest common label size, so that a browser's minimum font size counts as enlarged. */
const PROBE_SIZE = 12;

let webScale = 1;
let probe: HTMLElement | null = null;
const listeners = new Set<() => void>();

/**
 * Browsers do not report how much larger they draw text than the page asked for, and React Native
 * Web always answers 1, so measure one hidden line. It is exactly as tall as its drawn font.
 */
function startProbe(): void {
  if (probe || typeof ResizeObserver === 'undefined') return;
  probe = document.createElement('span');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = `position:absolute;top:0;left:0;display:block;visibility:hidden;pointer-events:none;font-size:${PROBE_SIZE}px;line-height:1`;
  probe.textContent = '0';
  document.body.appendChild(probe);
  new ResizeObserver(() => {
    const next = Math.round((probe!.getBoundingClientRect().height / PROBE_SIZE) * 20) / 20;
    if (next <= 0 || next === webScale) return;
    webScale = next;
    listeners.forEach((notify) => notify());
  }).observe(probe);
}

function subscribe(notify: () => void): () => void {
  if (Platform.OS === 'web') startProbe();
  listeners.add(notify);
  return () => listeners.delete(notify);
}

/** How much larger than designed text is drawn: 1 normally, 2 at 200%. Reflow by it, never clip. */
export function useTextScale(): number {
  const { fontScale } = useWindowDimensions();
  const measured = useSyncExternalStore(
    subscribe,
    () => webScale,
    () => 1,
  );
  return Platform.OS === 'web' ? measured : fontScale;
}

/** Below this many text-scaled pixels, two pieces of text no longer fit side by side. */
const TIGHT_WIDTH = 300;

/** True on a phone with enlarged text. Never at the ordinary size, down to 320px. */
export function useTightText(): boolean {
  const { width } = useWindowDimensions();
  return width / useTextScale() < TIGHT_WIDTH;
}
