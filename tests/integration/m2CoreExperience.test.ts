import { describe, expect, it, vi } from 'vitest';
import { freshDatabase } from './helpers/db';

vi.mock('expo-constants', () => ({
  default: { expoConfig: { version: '1.0.0' } },
}));

describe('M2 Core Experience integration invariants (real SQLite)', () => {
  it('Migration 28 creates habits.unit, pomodoro_sessions.linked_habit_*, and performance indexes', async () => {
    const db = await freshDatabase();
    const versionRow = await db.getFirstAsync<{ value: string }>(
      `SELECT value FROM app_meta WHERE key = 'db_schema_version'`,
    );
    expect(versionRow?.value).toBe('29');

    const habitCols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(habits)');
    expect(habitCols.map((c) => c.name)).toContain('unit');

    const pomCols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(pomodoro_sessions)');
    expect(pomCols.map((c) => c.name)).toContain('linked_habit_id');
    expect(pomCols.map((c) => c.name)).toContain('linked_habit_name');

    const indexes = await db.getAllAsync<{ name: string }>(
      `SELECT name FROM sqlite_master WHERE type = 'index'`,
    );
    const indexNames = new Set(indexes.map((i) => i.name));
    expect(indexNames.has('idx_workout_session_exercises_log_id')).toBe(true);
    expect(indexNames.has('idx_linked_action_events_occurred_at')).toBe(true);
  });

  it('Focus Option A boot reconciliation logs expired running focus exactly once and never false-completes paused or malformed intents (RA-FOC-01)', async () => {
    const db = await freshDatabase();
    const { savePomodoroActiveTimer, reconcilePomodoroActiveTimerAtBoot, getPomodoroActiveTimer } =
      await import('@/features/pomodoro/pomodoro.data');

    // 1. Running session past deadline -> logs exactly once, clears intent
    await savePomodoroActiveTimer({
      startedAtIso: '2026-10-17T10:00:00.000Z',
      mode: 'focus',
      totalSeconds: 1500,
      completedFocus: 0,
      notificationId: null,
      state: 'running',
      runningDeadlineIso: '2026-10-17T10:25:00.000Z',
    });

    const r1 = await reconcilePomodoroActiveTimerAtBoot(Date.parse('2026-10-17T10:30:00.000Z'));
    expect(r1).toEqual({ status: 'completed', logged: true, completedFocus: 1 });
    expect(await getPomodoroActiveTimer()).toBeNull();

    const rowsAfter1 = await db.getAllAsync<{ id: string }>('SELECT id FROM pomodoro_sessions');
    expect(rowsAfter1).toHaveLength(1);

    // Calling again is a no-op (exactly once)
    const r1Again = await reconcilePomodoroActiveTimerAtBoot(
      Date.parse('2026-10-17T10:31:00.000Z'),
    );
    expect(r1Again.status).toBe('none');
    expect(await db.getAllAsync<{ id: string }>('SELECT id FROM pomodoro_sessions')).toHaveLength(
      1,
    );

    // 2. Paused session past original deadline -> NEVER auto-completes, preserves paused intent
    await savePomodoroActiveTimer({
      startedAtIso: '2026-10-17T11:00:00.000Z',
      mode: 'focus',
      totalSeconds: 1500,
      completedFocus: 1,
      notificationId: null,
      state: 'paused',
      pausedRemainingSeconds: 900,
    });
    const r2 = await reconcilePomodoroActiveTimerAtBoot(Date.parse('2026-10-17T15:00:00.000Z'));
    expect(r2).toEqual({ status: 'restored_paused', remainingSeconds: 900 });
    expect(await getPomodoroActiveTimer()).not.toBeNull();
    expect(await db.getAllAsync<{ id: string }>('SELECT id FROM pomodoro_sessions')).toHaveLength(
      1,
    );

    // 3. Running session whose deadline is still in the future -> preserved for live countdown
    await savePomodoroActiveTimer({
      startedAtIso: '2026-10-17T16:00:00.000Z',
      mode: 'focus',
      totalSeconds: 1500,
      completedFocus: 1,
      notificationId: null,
      state: 'running',
      runningDeadlineIso: '2026-10-17T16:25:00.000Z',
    });
    const r3 = await reconcilePomodoroActiveTimerAtBoot(Date.parse('2026-10-17T16:10:00.000Z'));
    expect(r3).toEqual({ status: 'still_running', remainingSeconds: 900 });
    expect(await db.getAllAsync<{ id: string }>('SELECT id FROM pomodoro_sessions')).toHaveLength(
      1,
    );

    // 4. Malformed/corrupt intent -> cleared safely with zero rows logged
    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('pomodoro.active_timer', '{"broken":true}')`,
    );
    const r4 = await reconcilePomodoroActiveTimerAtBoot(Date.parse('2026-10-17T17:00:00.000Z'));
    expect(r4.status).toBe('cleared_invalid');
    expect(await getPomodoroActiveTimer()).toBeNull();
    expect(await db.getAllAsync<{ id: string }>('SELECT id FROM pomodoro_sessions')).toHaveLength(
      1,
    );
  });

  it('Workout validates logged sets (RA-WRK-07), creates starter templates, queries all-time PRs (RA-WRK-04), and supports post-hoc set edits', async () => {
    const db = await freshDatabase();
    const {
      createStarterTemplatePack,
      listRoutines,
      logWorkoutSession,
      getExerciseAllTimePersonalRecords,
      updateWorkoutSessionSet,
    } = await import('@/features/workout/workout.data');

    const { STARTER_WORKOUT_TEMPLATES } = await import('@/features/workout/starterTemplates');
    const createdIds = await createStarterTemplatePack(STARTER_WORKOUT_TEMPLATES[0]);
    expect(createdIds).toHaveLength(1);
    const routines = await listRoutines();
    expect(routines).toHaveLength(1);
    const routineId = routines[0].id;

    // Invalid set payload is rejected at the data layer (RA-WRK-07)
    await expect(
      logWorkoutSession({
        routineId,
        exercises: [
          {
            exerciseName: 'Back Squat',
            catalogExerciseId: 'builtin_back_squat',
            modality: 'weighted_strength',
            setsCompleted: 1,
            sets: [{ setNumber: 1, weight: -20, reps: 5, completed: true }],
          },
        ],
      }),
    ).rejects.toThrow();

    // Valid workout log succeeds
    await logWorkoutSession({
      routineId,
      exercises: [
        {
          exerciseName: 'Back Squat',
          catalogExerciseId: 'builtin_back_squat',
          modality: 'weighted_strength',
          setsCompleted: 1,
          sets: [{ setNumber: 1, weight: 100, reps: 5, completed: true, weightUnit: 'kg' }],
        },
      ],
    });

    const prsBefore = await getExerciseAllTimePersonalRecords({
      catalogExerciseId: 'builtin_back_squat',
      exerciseName: 'Back Squat',
    });
    expect(prsBefore.bestWeight).toBe(100);
    expect(prsBefore.totalSessions).toBe(1);

    // Post-hoc edit of logged set updates SQLite & all-time PR
    const setRow = await db.getFirstAsync<{ id: string }>(
      `SELECT id FROM workout_session_sets LIMIT 1`,
    );
    expect(setRow?.id).toBeTruthy();
    const updated = await updateWorkoutSessionSet({
      setId: setRow!.id,
      exerciseName: 'Back Squat',
      weight: 110,
      reps: 5,
    });
    expect(updated).toBe(true);

    const prsAfter = await getExerciseAllTimePersonalRecords({
      catalogExerciseId: 'builtin_back_squat',
      exerciseName: 'Back Squat',
    });
    expect(prsAfter.bestWeight).toBe(110);
  });

  it('preserves recovered Focus cycle count through boot reconciliation handoff', async () => {
    await freshDatabase();
    const {
      consumeRecoveredFocusCycleCount,
      reconcilePomodoroActiveTimerAtBoot,
      savePomodoroActiveTimer,
    } = await import('@/features/pomodoro/pomodoro.data');

    const startedMs = Date.now() - 30 * 60 * 1000;
    const totalSeconds = 25 * 60;
    await savePomodoroActiveTimer({
      mode: 'focus',
      state: 'running',
      startedAtIso: new Date(startedMs).toISOString(),
      runningDeadlineIso: new Date(startedMs + totalSeconds * 1000).toISOString(),
      totalSeconds,
      completedFocus: 2,
      notificationId: null,
    });

    const result = await reconcilePomodoroActiveTimerAtBoot(Date.now());
    expect(result).toEqual({ status: 'completed', logged: true, completedFocus: 3 });
    expect(consumeRecoveredFocusCycleCount()).toBe(3);
    expect(consumeRecoveredFocusCycleCount()).toBeNull();
  });

  it('rejects malformed non-null runningDeadlineIso on boot and dedupes expired completions atomically with metadata (real SQLite)', async () => {
    const db = await freshDatabase();
    const {
      getPomodoroActiveTimer,
      normalizeActiveTimerIntent,
      reconcilePomodoroActiveTimerAtBoot,
      savePomodoroActiveTimer,
    } = await import('@/features/pomodoro/pomodoro.data');

    // Malformed runningDeadlineIso is rejected by normalizeActiveTimerIntent directly.
    expect(
      normalizeActiveTimerIntent({
        startedAtIso: '2026-10-17T10:00:00.000Z',
        mode: 'focus',
        totalSeconds: 1500,
        completedFocus: 0,
        notificationId: null,
        state: 'running',
        runningDeadlineIso: 'not-a-date',
      }),
    ).toBeNull();

    // And a corrupt active timer persisted in app_meta is cleared cleanly with
    // zero rows logged even when nowMs is well past startedAt + totalSeconds.
    await db.runAsync(
      `INSERT OR REPLACE INTO app_meta (key, value) VALUES ('pomodoro.active_timer', ?)`,
      [
        JSON.stringify({
          startedAtIso: '2026-10-17T10:00:00.000Z',
          mode: 'focus',
          totalSeconds: 1500,
          completedFocus: 0,
          notificationId: null,
          state: 'running',
          runningDeadlineIso: 'not-a-date',
        }),
      ],
    );
    const badResult = await reconcilePomodoroActiveTimerAtBoot(
      Date.parse('2026-10-17T15:00:00.000Z'),
    );
    expect(badResult).toEqual({ status: 'cleared_invalid' });
    expect(await getPomodoroActiveTimer()).toBeNull();
    expect(await db.getAllAsync<{ id: string }>('SELECT id FROM pomodoro_sessions')).toHaveLength(
      0,
    );

    // Valid expired resumed running timer logs once with exact duration timestamps
    // (ended_at - started_at === totalSeconds) and preserved task/habit metadata.
    const validIntent = {
      startedAtIso: '2026-10-17T11:00:00.000Z',
      mode: 'focus' as const,
      totalSeconds: 1500,
      completedFocus: 1,
      notificationId: null,
      state: 'running' as const,
      runningDeadlineIso: '2026-10-17T11:40:00.000Z',
      linkedTodoId: 'todo_m2',
      linkedTodoTitle: 'Verify boot recovery',
      linkedHabitId: 'habit_m2',
      linkedHabitName: 'Deep Work',
    };
    await savePomodoroActiveTimer(validIntent);
    const firstBoot = await reconcilePomodoroActiveTimerAtBoot(
      Date.parse('2026-10-17T11:45:00.000Z'),
    );
    expect(firstBoot).toEqual({ status: 'completed', logged: true, completedFocus: 2 });

    // Re-seeding the same intent dedupes atomically inside recordCompletedPomodoroSession.
    await savePomodoroActiveTimer(validIntent);
    const secondBoot = await reconcilePomodoroActiveTimerAtBoot(
      Date.parse('2026-10-17T11:46:00.000Z'),
    );
    expect(secondBoot).toEqual({ status: 'completed', logged: false, completedFocus: 2 });

    const rows = await db.getAllAsync<{
      started_at: string;
      ended_at: string;
      duration_seconds: number;
      linked_todo_id: string | null;
      linked_todo_title: string | null;
      linked_habit_id: string | null;
      linked_habit_name: string | null;
    }>(
      `SELECT started_at, ended_at, duration_seconds,
              linked_todo_id, linked_todo_title, linked_habit_id, linked_habit_name
       FROM pomodoro_sessions`,
    );
    expect(rows).toEqual([
      {
        started_at: '2026-10-17T11:00:00.000Z',
        ended_at: '2026-10-17T11:25:00.000Z',
        duration_seconds: 1500,
        linked_todo_id: 'todo_m2',
        linked_todo_title: 'Verify boot recovery',
        linked_habit_id: 'habit_m2',
        linked_habit_name: 'Deep Work',
      },
    ]);
  });
});
