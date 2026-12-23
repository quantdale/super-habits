import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/** Taller than most windows at 400% zoom, shorter than a phone held upright. */
const SHORT_HEIGHT = 360;
/** Phones held sideways are wider than this and keep their layout. */
const SHORT_WIDTH = 600;

let seen: { width: number; height: number } | null = null;
let short = false;

function measure(): void {
  const { innerWidth: width, innerHeight: height } = window;
  // An opening keyboard takes height only. The page must not rearrange under what is being typed.
  const keyboard =
    seen?.width === width &&
    height < seen.height &&
    !!document.activeElement?.matches('input, textarea, [contenteditable="true"]');
  if (keyboard) return;
  seen = { width, height };
  short = height < SHORT_HEIGHT && width < SHORT_WIDTH;
}

function subscribe(notify: () => void): () => void {
  if (Platform.OS !== 'web') return () => undefined;
  const onResize = () => {
    measure();
    notify();
  };
  window.addEventListener('resize', onResize);
  return () => window.removeEventListener('resize', onResize);
}

function isShort(): boolean {
  if (Platform.OS === 'web' && !seen) measure();
  return short;
}

/** True when a zoomed browser window is too short for a fixed header and tab bar. Web only. */
export function useShortWindow(): boolean {
  return useSyncExternalStore(subscribe, isShort, () => false);
}
