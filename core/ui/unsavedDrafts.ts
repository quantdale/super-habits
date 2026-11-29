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
/** Bumps on every registration, i.e. every new dirty state or draft content. */
let draftRevision = 0;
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
  draftRevision += 1;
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
 * Identifies the unsaved input present right now. A confirmation to discard
 * drafts applies only while this value is unchanged: any edit made after the
 * user confirmed (or a draft that turned dirty again) bumps it.
 */
export function getUnsavedDraftRevision(): number {
  return draftRevision;
}

/**
 * The user already confirmed discarding unsaved input (e.g. "Update anyway"):
 * let the imminent app-initiated reload through without a second browser
 * prompt. Call immediately before the reload.
 */
export function allowUnloadWithUnsavedDrafts(): void {
  unloadAllowed = true;
}

/**
 * Report this form's dirty state to the app-wide unsaved-draft signal.
 * `contentKey` must change whenever the draft's content changes, so a
 * discard confirmation never covers input typed after it was given.
 */
export function useUnsavedDraft(isDirty: boolean, contentKey: string): void {
  useEffect(() => {
    if (!isDirty) return undefined;
    return registerUnsavedDraft();
  }, [isDirty, contentKey]);
}
