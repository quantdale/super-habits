import { describe, expect, it } from 'vitest';

import {
  SECTION_CRASH_BODY_TEXT,
  describeSectionCrash,
  normalizeSectionError,
  sectionBoundaryCaptureState,
  sectionBoundaryDismissState,
  sectionBoundaryRetryState,
} from '@/core/ui/sectionErrorBoundary.model';

/**
 * Section-level crash isolation contracts (production-readiness item 2).
 *
 * The recovery card replaced a whole-app "Something went wrong" surface, so the
 * behaviour that matters is small and precisely assertable:
 *
 * 1. Capture normalizes anything a component can throw (Error, string, object,
 *    undefined) — a non-Error must never leave the card with no message.
 * 2. Capture keeps the attempt counter untouched: `getDerivedStateFromError`
 *    receives no previous state, and resetting the remount key to 0 would
 *    collide with the identity of the tree that just crashed.
 * 3. Retry bumps the attempt (a NEW element identity remounts only the crashed
 *    subtree) and clears the error; dismiss clears the error and keeps the key.
 * 4. The heading names the surface the user actually lost.
 *
 * The React shell (`core/ui/SectionErrorBoundary.tsx`) delegates every decision
 * to these helpers, so this file pins the logic the shell cannot re-derive.
 */
describe('section crash isolation — error normalization', () => {
  it('passes a real Error through with its message intact', () => {
    const original = new RangeError('invalid local date key');
    expect(normalizeSectionError(original)).toBe(original);
  });

  it('wraps a thrown string so the card has a message to show', () => {
    const normalized = normalizeSectionError('boom');
    expect(normalized).toBeInstanceOf(Error);
    expect(normalized.message).toBe('boom');
  });

  it('falls back to a fixed message for opaque throwables', () => {
    for (const thrown of [undefined, null, 42, {}, { message: 'not an Error' }, '   ']) {
      const normalized = normalizeSectionError(thrown);
      expect(normalized).toBeInstanceOf(Error);
      expect(normalized.message).toBe('Unknown rendering error');
    }
  });
});

describe('section crash isolation — capture/retry/dismiss state', () => {
  it('capture normalizes the error without touching the remount key', () => {
    const state = sectionBoundaryCaptureState('thrown while rendering');
    expect(Object.keys(state)).toEqual(['error']);
    expect(state.error.message).toBe('thrown while rendering');
  });

  it('retry clears the error and bumps the remount key (discards the crashed tree)', () => {
    expect(sectionBoundaryRetryState(0)).toEqual({ error: null, attempt: 1 });
    expect(sectionBoundaryRetryState(7)).toEqual({ error: null, attempt: 8 });
  });

  it('dismiss clears the error and keeps the key (contained overlay close)', () => {
    expect(sectionBoundaryDismissState(3)).toEqual({ error: null, attempt: 3 });
  });
});

describe('section crash isolation — recovery copy', () => {
  it('names the surface the user lost', () => {
    expect(describeSectionCrash('Calories')).toBe('Calories could not be shown');
    expect(describeSectionCrash(' Settings ')).toBe('Settings could not be shown');
  });

  it('keeps the neutral form when no label is supplied', () => {
    expect(describeSectionCrash(undefined)).toBe('This screen could not be shown');
    expect(describeSectionCrash('')).toBe('This screen could not be shown');
  });

  it('tells the user the rest of the app still works', () => {
    // A user who loses one surface assumes the whole app — and their data — is
    // gone. The card must say otherwise, or the lock-out is only half fixed.
    expect(SECTION_CRASH_BODY_TEXT).toContain('other sections still work');
    expect(SECTION_CRASH_BODY_TEXT).toContain('Settings');
  });
});
