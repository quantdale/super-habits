import { describe, expect, it } from 'vitest';
import { describeStorageFailure, getSaveFailureMessage } from '@/core/storage/storageSafety';
import { workoutWriteFailureCopy } from '@/features/workout/workoutWriteFailure';

/**
 * The Workout write-failure copy helper is the one branch every fixed site
 * shares: a storage-classified rejection must surface the actionable,
 * data-safe sentence from `core/storage/storageSafety`, while every other
 * rejection gets the site's own fixed sentence (never a raw engine message).
 */
describe('workoutWriteFailureCopy', () => {
  const FALLBACK = 'Could not save that day. Try again.';

  it('returns the site sentence for an ordinary rejection', () => {
    expect(workoutWriteFailureCopy(new Error('Error finalizing statement'), FALLBACK)).toBe(
      FALLBACK,
    );
    expect(workoutWriteFailureCopy('a string rejection', FALLBACK)).toBe(FALLBACK);
    expect(workoutWriteFailureCopy(undefined, FALLBACK)).toBe(FALLBACK);
  });

  it('classifies a storage rejection by name and surfaces the storage copy', () => {
    const quota = Object.assign(new Error('nope'), { name: 'QuotaExceededError' });
    expect(workoutWriteFailureCopy(quota, FALLBACK)).toBe(describeStorageFailure('quota'));
    // The copy says the change was NOT saved and points at the export path.
    expect(workoutWriteFailureCopy(quota, FALLBACK)).toContain('was not saved');
    expect(workoutWriteFailureCopy(quota, FALLBACK)).toContain('Portable data');
  });

  it('classifies a blocked-storage rejection by message text', () => {
    const blocked = Object.assign(new Error('blocked'), { name: 'SecurityError' });
    expect(workoutWriteFailureCopy(blocked, FALLBACK)).toBe(
      describeStorageFailure('storage-access'),
    );
  });

  it('deliberately differs from the shared helper on ordinary errors', () => {
    // `getSaveFailureMessage` keeps a sentence the app wrote for people (the
    // behaviour other features rely on). Workout fixes ONE sentence per site
    // instead. Neither ever shows an engine message.
    const ordinary = new Error('Routine name is required.');
    expect(getSaveFailureMessage(ordinary, FALLBACK)).toBe('Routine name is required.');
    expect(workoutWriteFailureCopy(ordinary, FALLBACK)).toBe(FALLBACK);
    const engine = new Error('Error finalizing statement');
    expect(getSaveFailureMessage(engine, FALLBACK)).toBe(describeStorageFailure('unknown'));
    expect(workoutWriteFailureCopy(engine, FALLBACK)).toBe(FALLBACK);
    // Storage failures agree, since both delegate to the same classifier.
    const quota = Object.assign(new Error('nope'), { name: 'QuotaExceededError' });
    expect(workoutWriteFailureCopy(quota, FALLBACK)).toBe(getSaveFailureMessage(quota, FALLBACK));
  });
});
