import { describe, expect, it } from 'vitest';
import { freshDatabase, type TestDatabase } from './helpers/db';
import type { DraftLogWorkoutRoutine } from '@/features/command/types';

/**
 * A corrected workout command must become confirmable.
 *
 * A first review with no routine name stores a `fields` error on the draft.
 * After the user types the name, the re-review resolves the routine exactly
 * and passes validation, so that stale error must not survive into the new
 * review and keep Confirm disabled.
 */

function unnamedWorkoutDraft(): DraftLogWorkoutRoutine {
  return {
    kind: 'log_workout_routine',
    rawText: 'log workout',
    parserKind: 'mock_rules',
    parserVersion: 'v2',
    confidence: 0.9,
    status: 'ready',
    warnings: [],
    missingFields: [],
    fields: { routineName: null, completedOn: null },
  };
}

describe('command workout review after a fixed field error', () => {
  it('drops the resolved fields error once the routine name resolves', async () => {
    const db: TestDatabase = await freshDatabase();
    try {
      const { prepareCommandReview } = await import('@/features/command/command.review');
      const { updateV2DraftField } = await import('@/features/command/commandDraftEditor');
      const workout = await import('@/features/workout/workout.data');
      await workout.addRoutine('Push Day', '');

      const first = await prepareCommandReview(unnamedWorkoutDraft());
      expect(first.status).toBe('needs_input');
      expect(first.draft.missingFields.map((m) => m.field)).toContain('fields');

      const corrected = updateV2DraftField(first.draft, 'routineName', 'Push Day');
      const second = await prepareCommandReview(corrected);
      expect(second.missingFields).toEqual([]);
      expect(second.status).toBe('ready');
    } finally {
      await db.closeAsync();
    }
  });
});
