/**
 * Pure helpers for section-level crash isolation (`core/ui/SectionErrorBoundary`).
 *
 * Kept in a sibling module for two reasons:
 *  - `react-refresh/only-export-components` forbids mixing a component export
 *    with plain functions in one TSX file;
 *  - the decision logic must be unit-testable in the node-environment Vitest
 *    project, which has no renderer.
 *
 * Nothing here may import React, a theme provider, or a browser API: the
 * fallback renders inside a tree whose providers may be exactly what threw.
 */

/**
 * A thrown value is not guaranteed to be an `Error` — a component can
 * `throw 'boom'`, and a re-render can throw a frozen object. The card needs a
 * message to show and the log line needs something readable.
 */
export function normalizeSectionError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof error === 'string' && error.trim().length > 0) return new Error(error);
  return new Error('Unknown rendering error');
}

/**
 * Recovery-card heading. A named surface reads as a destination ("Calories
 * could not be shown"), so the user is told WHICH surface failed while the
 * rest of the app keeps working; an unlabeled call keeps the neutral form.
 */
export function describeSectionCrash(label: string | undefined): string {
  const trimmed = label?.trim();
  if (!trimmed) return 'This screen could not be shown';
  return `${trimmed} could not be shown`;
}

/**
 * The line that turns a contained crash into a recoverable one: a user who
 * loses one surface assumes the whole app (and their data) is gone, so the card
 * states the opposite instead of leaving them to discover it.
 */
export const SECTION_CRASH_BODY_TEXT =
  'Your other sections still work. Open Settings to back up your data.';

/**
 * State patch for `getDerivedStateFromError`.
 *
 * Deliberately does NOT touch `attempt`: React does not pass the previous state
 * to that static lifecycle, and the remount key must keep its value so the next
 * retry still produces a NEW element identity (a reset to 0 would collide with
 * the identity of the crashed tree).
 */
export function sectionBoundaryCaptureState(error: unknown): { error: Error } {
  return { error: normalizeSectionError(error) };
}

/**
 * State after "Try again". The attempt counter is the remount key: the crashed
 * subtree must be discarded, not reconciled, or the retry resumes from the
 * React tree that just threw.
 */
export function sectionBoundaryRetryState(attempt: number): {
  error: null;
  attempt: number;
} {
  return { error: null, attempt: attempt + 1 };
}

/** State after dismissing a crashed overlay: contained, and left clean. */
export function sectionBoundaryDismissState(attempt: number): {
  error: null;
  attempt: number;
} {
  return { error: null, attempt };
}
