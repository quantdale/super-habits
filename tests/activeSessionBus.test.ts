import { describe, expect, it, vi } from 'vitest';
import {
  notifyActiveSessionChanged,
  subscribeActiveSessionChanged,
} from '@/core/events/activeSessionBus';
import { summarizeActiveWorkoutDraft } from '@/core/providers/activeSessionContext';
import type { WorkoutSessionDraft } from '@/features/workout/workout.data';

describe('activeSessionBus', () => {
  it('notifies subscribers and unsubscribes cleanly', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeActiveSessionChanged(listener);

    notifyActiveSessionChanged();
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    notifyActiveSessionChanged();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('isolates subscriber errors so other listeners still receive notifications', () => {
    const bad = vi.fn(() => {
      throw new Error('boom');
    });
    const good = vi.fn();
    const unsubBad = subscribeActiveSessionChanged(bad);
    const unsubGood = subscribeActiveSessionChanged(good);

    try {
      expect(() => notifyActiveSessionChanged()).not.toThrow();
      expect(bad).toHaveBeenCalledTimes(1);
      expect(good).toHaveBeenCalledTimes(1);
    } finally {
      unsubBad();
      unsubGood();
    }
  });
});

describe('summarizeActiveWorkoutDraft', () => {
  it('excludes completed rest phases from completedSets and totalSets', () => {
    const draft = {
      routineSnapshot: {
        id: 'r1',
        name: 'Pull Day',
        created_at: 1,
        updated_at: 1,
        exercises: [
          {
            id: 'e1',
            routine_id: 'r1',
            name: 'Pull-Ups',
            sort_order: 0,
            created_at: 1,
            updated_at: 1,
            sets: [
              {
                id: 's1',
                exercise_id: 'e1',
                set_number: 1,
                active_seconds: 45,
                rest_seconds: 60,
                created_at: 1,
                updated_at: 1,
              },
              {
                id: 's2',
                exercise_id: 'e1',
                set_number: 2,
                active_seconds: 45,
                rest_seconds: 60,
                created_at: 1,
                updated_at: 1,
              },
              {
                id: 's3',
                exercise_id: 'e1',
                set_number: 3,
                active_seconds: 45,
                rest_seconds: 0,
                created_at: 1,
                updated_at: 1,
              },
            ],
          },
        ],
      },
      // Phases: [0: active set 1, 1: rest, 2: active set 2, 3: rest, 4: active set 3]
      dispositions: {
        0: 'completed',
        1: 'completed',
      },
    } as unknown as WorkoutSessionDraft;

    expect(summarizeActiveWorkoutDraft(draft)).toEqual({
      routineName: 'Pull Day',
      completedSets: 1,
      totalSets: 3,
    });
  });
});
