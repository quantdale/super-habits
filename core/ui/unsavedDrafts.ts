import { useEffect } from 'react';

/**
 * App-wide "a form holds unsaved input" signal.
 *
 * A form calls `useUnsavedDraft(isDirty)`; while any registered draft is
 * dirty, the web page installs a `beforeunload` guard (browser refresh, tab
 * close) and `hasUnsavedDrafts()` lets app-initiated reloads, such as applying
 * a PWA update, ask before discarding the input. Native has no unload event;
 * the registry still answers `hasUnsavedDrafts()` there.
 *
 * A form must report clean while its input is already being saved: the write
 * queue owns that data from then on, and the update flow waits for it.
 */

const dirtyDrafts = new Set<symbol>();
let unloadListenerInstalled = false;
let unloadAllowed = false;

function canListenForUnload(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.addEventListener === 'function' &&
    typeof window.removeEventListener === 'function'
  );
}

function handleBeforeUnload(event: BeforeUnloadEvent): void {
  if (unloadAllowed || dirtyDrafts.size === 0) return;
  event.preventDefault();
  // Older Chromium builds only prompt when returnValue is set.
  event.returnValue = '';
}

function syncUnloadListener(): void {
  if (!canListenForUnload()) return;
  if (dirtyDrafts.size > 0 && !unloadListenerInstalled) {
    window.addEventListener('beforeunload', handleBeforeUnload);
    unloadListenerInstalled = true;
  } else if (dirtyDrafts.size === 0 && unloadListenerInstalled) {
    window.removeEventListener('beforeunload', handleBeforeUnload);
    unloadListenerInstalled = false;
  }
}

/** Register a dirty draft. Returns the release function. */
export function registerUnsavedDraft(): () => void {
  const token = Symbol('unsaved-draft');
  dirtyDrafts.add(token);
  syncUnloadListener();
  return () => {
    dirtyDrafts.delete(token);
    syncUnloadListener();
  };
}

/** True while at least one form holds unsaved input. */
export function hasUnsavedDrafts(): boolean {
  return dirtyDrafts.size > 0;
}

/**
 * The user already confirmed discarding unsaved input (e.g. "Update anyway"):
 * let the imminent app-initiated reload through without a second browser
 * prompt. Call immediately before the reload.
 */
export function allowUnloadWithUnsavedDrafts(): void {
  unloadAllowed = true;
}

/** Report this form's dirty state to the app-wide unsaved-draft signal. */
export function useUnsavedDraft(isDirty: boolean): void {
  useEffect(() => {
    if (!isDirty) return undefined;
    return registerUnsavedDraft();
  }, [isDirty]);
}
