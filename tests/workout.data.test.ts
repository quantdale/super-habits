import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addSet,
  completeRoutine,
  logWorkoutFromLinkedAction,
  logWorkoutSession,
  listWorkoutSessionExerciseCounts,
  updateSet,
} from '@/features/workout/workout.data';

const { getDatabase } = vi.hoisted(() => ({
  getDatabase: vi.fn(),
}));

const { linkedActionsEngine } = vi.hoisted(() => ({
  linkedActionsEngine: {
    processSourceAction: vi.fn(),
  },
}));

// The owner-resolution path now inspects local data on the unprimed-cache path
// (harden-silent-failure-certification 4.5). This fixture owns a bare db with
// order-sensitive getFirstAsync queues, so the inspection is stubbed rather than
// shifting every queue; the pristine-check behaviour has its own coverage.
vi.mock('@/core/auth/account.data', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/core/auth/account.data')>()),
  // Ownership rechecks have their own real-SQLite coverage; do not consume
  // this feature fixture's order-sensitive routine/set query results.
  getLocalDatasetOwner: vi.fn(async () => null),
  readImportOriginFingerprint: vi.fn(async () => null),
  inspectLocalAccountDataState: vi.fn(async () => ({
    hasUserData: false,
    pendingOutboxCount: 0,
    unownedOutboxCount: 0,
    ownerBinding: null,
    ownerBindingProvisional: false,
    outboxOwnerIds: [],
    lastImportOwnerFingerprint: null,
  })),
}));
vi.mock('@/core/db/client', () => ({
  getDatabase,
}));

vi.mock('@/core/linked-actions/linkedActions.engine', () => ({
  linkedActionsEngine,
}));

describe('features/workout/workout.data', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('writes a workout log for manual quick completion', async () => {
    const db = {
      withTransactionAsync: async (task: () => Promise<void>) => {
        await task();
      },
      getFirstAsync: vi
        .fn()
        .mockResolvedValueOnce({
          id: 'routine_1',
          name: 'Push day',
          deleted_at: null,
        })
        .mockResolvedValueOnce(null),
      runAsync: vi.fn().mockResolvedValue(undefined),
    };
    getDatabase.mockResolvedValue(db);

    await completeRoutine('routine_1', 'Solid session');

    // Quick-complete records no timed session: started/ended/duration stay NULL
    // (unknown), never a fabricated zero-length workout.
    expect(db.runAsync).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO workout_logs'), [
      expect.stringMatching(/^wrk_/),
      'routine_1',
      'Solid session',
      expect.any(String),
      expect.any(String),
      null,
      null,
      null,
    ]);
    expect(linkedActionsEngine.processSourceAction).toHaveBeenCalledWith(
      expect.objectContaining({
        feature: 'workout',
        entityType: 'workout_routine',
        entityId: 'routine_1',
        triggerType: 'workout.completed',
      }),
    );
    // Quick-complete writes the log row only — no session-exercise rows, so
    // history provenance reads the session as a quick log.
    expect(db.runAsync).not.toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO workout_session_exercises'),
      expect.anything(),
    );
  });

  it('reads per-log session-exercise counts for history provenance', async () => {
    const db = {
      getAllAsync: vi.fn().mockResolvedValue([
        { logId: 'wrk_guided', exerciseCount: 3 },
        { logId: 'wrk_single', exerciseCount: 1 },
      ]),
    };
    getDatabase.mockResolvedValue(db);

    await expect(listWorkoutSessionExerciseCounts()).resolves.toEqual([
      { logId: 'wrk_guided', exerciseCount: 3 },
      { logId: 'wrk_single', exerciseCount: 1 },
    ]);
    expect(db.getAllAsync).toHaveBeenCalledWith(expect.stringContaining('GROUP BY log_id'));
  });

  it('writes workout session exercise rows for session flow completion', async () => {
    const db = {
      withTransactionAsync: async (task: () => Promise<void>) => {
        await task();
      },
      getFirstAsync: vi
        .fn()
        .mockResolvedValueOnce({
          id: 'routine_2',
          name: 'Leg day',
          deleted_at: null,
        })
        .mockResolvedValueOnce(null),
      runAsync: vi.fn().mockResolvedValue(undefined),
    };
    getDatabase.mockResolvedValue(db);

    await logWorkoutSession({
      routineId: 'routine_2',
      notes: 'Felt strong',
      exercises: [
        { exerciseName: 'Squat', setsCompleted: 3 },
        { exerciseName: 'Lunge', setsCompleted: 2 },
      ],
    });

    expect(db.runAsync).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO workout_logs'), [
      expect.stringMatching(/^wrk_/),
      'routine_2',
      'Felt strong',
      expect.any(String),
      expect.any(String),
      null,
      null,
      null,
    ]);
    expect(db.runAsync).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO workout_session_exercises'),
      [
        expect.stringMatching(/^wsex_/),
        expect.stringMatching(/^wrk_/),
        'Squat',
        3,
        expect.any(String),
      ],
    );
    expect(linkedActionsEngine.processSourceAction).toHaveBeenCalledWith(
      expect.objectContaining({
        feature: 'workout',
        entityType: 'workout_routine',
        entityId: 'routine_2',
        triggerType: 'workout.completed',
      }),
    );
  });

  it('persists wall-clock timing and per-set rows for a timed session', async () => {
    const db = {
      withTransactionAsync: async (task: () => Promise<void>) => {
        await task();
      },
      getFirstAsync: vi.fn(async (sql: string) =>
        sql.includes('FROM workout_routines')
          ? { id: 'routine_4', name: 'Push day', deleted_at: null }
          : null,
      ),
      runAsync: vi.fn().mockResolvedValue(undefined),
    };
    getDatabase.mockResolvedValue(db);

    const startedAt = '2026-08-20T10:00:00.000Z';
    const endedAt = '2026-08-20T10:05:30.000Z';
    await logWorkoutSession({
      routineId: 'routine_4',
      exercises: [
        {
          exerciseName: 'Bench Press',
          setsCompleted: 2,
          sets: [
            { setNumber: 1, weight: 80, reps: 8, completed: true },
            { setNumber: 2, weight: 82.5, reps: 6, completed: false },
          ],
        },
        {
          exerciseName: 'Row',
          setsCompleted: 1,
          sets: [{ setNumber: 1, weight: null, reps: null, completed: true }],
        },
      ],
      startedAt,
      endedAt,
    });

    // duration_seconds is derived from the wall-clock delta (330s), not ticks.
    expect(db.runAsync).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO workout_logs'), [
      expect.stringMatching(/^wrk_/),
      'routine_4',
      null,
      expect.any(String),
      expect.any(String),
      startedAt,
      endedAt,
      330,
    ]);
    // One workout_session_sets row per active phase, parented to its
    // workout_session_exercises row, with unknown values as NULL.
    const setCalls = db.runAsync.mock.calls.filter(([sql]) =>
      String(sql).includes('INSERT INTO workout_session_sets'),
    );
    expect(setCalls).toHaveLength(3);
    expect(setCalls[0][1]).toEqual([
      expect.stringMatching(/^sset_/),
      expect.stringMatching(/^wsex_/),
      1,
      80,
      8,
      1,
      expect.any(String),
    ]);
    expect(setCalls[1][1]).toEqual([
      expect.stringMatching(/^sset_/),
      expect.stringMatching(/^wsex_/),
      2,
      82.5,
      6,
      0,
      expect.any(String),
    ]);
    expect(setCalls[2][1]).toEqual([
      expect.stringMatching(/^sset_/),
      expect.stringMatching(/^wsex_/),
      1,
      null,
      null,
      1,
      expect.any(String),
    ]);
  });

  it('applies linked-action workout log writes without source re-dispatch', async () => {
    const db = {
      withTransactionAsync: async (task: () => Promise<void>) => {
        await task();
      },
      getFirstAsync: vi
        .fn()
        .mockResolvedValueOnce({
          id: 'routine_3',
          name: 'Core day',
          deleted_at: null,
        })
        .mockResolvedValueOnce(null),
      runAsync: vi.fn().mockResolvedValue(undefined),
    };
    getDatabase.mockResolvedValue(db);

    await expect(
      logWorkoutFromLinkedAction({
        id: 'wrk_123',
        routineId: 'routine_3',
        notes: null,
      }),
    ).resolves.toMatchObject({
      status: 'applied',
      producedEntityId: 'wrk_123',
    });
    expect(linkedActionsEngine.processSourceAction).not.toHaveBeenCalled();
  });

  // COR-003: the data layer used to swallow timing-validation failures
  // (addSet returned "" as the id; updateSet silently no-oped), so callers
  // could not distinguish success from rejection.

  it('addSet throws on invalid timing and writes nothing', async () => {
    const db = {
      withTransactionAsync: async (task: () => Promise<void>) => {
        await task();
      },
      getFirstAsync: vi.fn(),
      runAsync: vi.fn().mockResolvedValue(undefined),
    };
    getDatabase.mockResolvedValue(db);

    await expect(
      addSet({ exerciseId: 'ex_1', setNumber: 1, activeSeconds: 2, restSeconds: 20 }),
    ).rejects.toThrow('Active time must be at least 5 seconds.');
    expect(db.runAsync).not.toHaveBeenCalled();
  });

  it('addSet returns a real id for valid timing', async () => {
    const db = {
      withTransactionAsync: async (task: () => Promise<void>) => {
        await task();
      },
      getFirstAsync: vi.fn().mockResolvedValue({ routine_id: 'routine_1' }),
      runAsync: vi.fn().mockResolvedValue({ changes: 1 }),
    };
    getDatabase.mockResolvedValue(db);

    const id = await addSet({
      exerciseId: 'ex_1',
      setNumber: 1,
      activeSeconds: 40,
      restSeconds: 20,
    });

    expect(id).toMatch(/^eset_/);
    expect(db.runAsync).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO routine_exercise_sets'),
      [id, 'ex_1', 1, 40, 20, expect.any(String), expect.any(String)],
    );
  });

  it('updateSet throws on invalid resulting timing and does not update', async () => {
    const db = {
      withTransactionAsync: async (task: () => Promise<void>) => {
        await task();
      },
      getFirstAsync: vi.fn().mockResolvedValueOnce({ active_seconds: 40, rest_seconds: 20 }),
      runAsync: vi.fn().mockResolvedValue(undefined),
    };
    getDatabase.mockResolvedValue(db);

    await expect(updateSet('eset_1', { restSeconds: 5000 })).rejects.toThrow(
      'Rest time cannot exceed 30 minutes.',
    );
    expect(db.runAsync).not.toHaveBeenCalled();
  });

  it('updateSet stays a silent no-op for a missing set (different semantic: target vanished)', async () => {
    const db = {
      withTransactionAsync: async (task: () => Promise<void>) => {
        await task();
      },
      getFirstAsync: vi.fn().mockResolvedValueOnce(null),
      runAsync: vi.fn().mockResolvedValue(undefined),
    };
    getDatabase.mockResolvedValue(db);

    await expect(updateSet('eset_missing', { activeSeconds: 30 })).resolves.toBeUndefined();
    expect(db.runAsync).not.toHaveBeenCalled();
  });
});
