import { REWARD_DAY, readRewardHistory, seedRewardHistory } from './helpers/rewardBackupFixture';
import { describe, expect, it, vi } from 'vitest';
import type { TestDatabase } from './helpers/db';
import { freshDatabase } from './helpers/db';
import {
  BACKUP_SCOPE_VERSION,
  BACKUP_SNAPSHOT_SCOPE_VERSION,
  type BackupEntity,
} from '@/core/backup/backup.types';
import { PORTABLE_BACKUP_FORMAT_VERSION } from '@/core/portable/portable.types';
import type { HabitReminderPlanItem } from '@/features/habits/habitReminders.domain';

/**
 * Portable Data Export & Import V1 — real-SQLite source→export→import
 * equivalence.
 *
 * Phase 1 builds a real "source device": rows across every recoverable table
 * through the actual feature data layers, recoverable settings (calorie goal,
 * pomodoro defaults) in app_meta, and theme in (mocked) AsyncStorage. The
 * export is proven read-only (outbox, app_meta, saved-meal use counts, and
 * every updated_at are byte-identical after export) and produces a valid
 * portable envelope.
 *
 * Phase 2 replays the exported FILE onto a fresh empty device:
 * prepare → preview (nothing written yet) → confirm → ONE atomic import.
 * Assertions: row-level equality across all 22 Scope-8 tables, habit progress
 * insights (current/longest streak, 7/30/90-day rates, consistency,
 * scheduled occurrences, progress) equal, calorie daily totals + macros
 * equal, saved meals + usage metadata equal, focus minutes + session counts
 * equal, workout structure/history/summaries equal, linked-action rules
 * restored with empty event/execution ledgers and no side effects, settings
 * equal (calorie goal, pomodoro defaults, theme mode + slots), import-origin
 * metadata recorded, and the excluded state (outbox, auth, notification
 * processing) proven absent.
 */

/** Controllable AsyncStorage double shared by every test in this file. */
const asyncStorageMock = vi.hoisted(() => {
  const state = new Map<string, string>();
  const failWrites = { value: false };
  return {
    state,
    failWrites,
    impl: {
      getItem: async (key: string) => state.get(key) ?? null,
      setItem: async (key: string, value: string) => {
        if (failWrites.value) throw new Error('simulated AsyncStorage write failure');
        state.set(key, value);
      },
      removeItem: async (key: string) => {
        state.delete(key);
      },
    },
  };
});

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: asyncStorageMock.impl.getItem,
    setItem: asyncStorageMock.impl.setItem,
    removeItem: asyncStorageMock.impl.removeItem,
  },
}));

// `expo-constants` pulls expo-modules-core, which has no node/vitest runtime;
// the app version is informational metadata in the portable envelope.
vi.mock('expo-constants', () => ({
  default: { expoConfig: { version: '1.0.0' } },
}));

// Post-import reminder reconciliation spies: a portable import must reconcile
// the todo-reminder family (todo due-date reminders + the daily-plan and
// weekly-review nudges) exactly like Restore V2. Only the reconcile entry
// points are stubbed; the rest of each module stays real.
const reminderReconcileSpies = vi.hoisted(() => ({
  reconcileTodoReminders: vi.fn(),
}));

vi.mock('@/core/notifications/todoReminderScheduler', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/core/notifications/todoReminderScheduler')>();
  return {
    ...actual,
    reconcileTodoReminders: reminderReconcileSpies.reconcileTodoReminders,
  };
});

// The call sites treat these as promise-returning (fire-and-forget with
// `.catch(...)`), so the spies must resolve like the real schedulers.
reminderReconcileSpies.reconcileTodoReminders.mockResolvedValue({
  status: 'reconciled',
  scheduled: 0,
  cancelled: 0,
});

const THEME_MODE_KEY = 'superhabits.theme.mode';
const THEME_SLOTS_KEY = 'superhabits.theme.slots.v2';

const ALL_TABLES = [
  'todos',
  'habits',
  'habit_completions',
  'calorie_entries',
  'saved_meals',
  'workout_routines',
  'routine_exercises',
  'routine_exercise_sets',
  'workout_logs',
  'workout_session_exercises',
  'workout_session_sets',
  'custom_exercises',
  'workout_weekly_plan',
  'workout_schedule_overrides',
  'body_weight_entries',
  'todo_recurrence_series',
  'pomodoro_sessions',
  'linked_action_rules',
  'weekly_reviews',
  'projects',
  'goals',
  'daily_plans',
] as const;

async function dumpTable(db: TestDatabase, table: string): Promise<Record<string, unknown>[]> {
  // `app_meta` is keyed by `key` (no `id` column); everything else orders by id.
  const orderBy = table === 'app_meta' ? 'key' : 'id';
  return db.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${table} ORDER BY ${orderBy} ASC`);
}

async function dumpAll(db: TestDatabase): Promise<Record<string, Record<string, unknown>[]>> {
  const out: Record<string, Record<string, unknown>[]> = {};
  for (const table of ALL_TABLES) out[table] = await dumpTable(db, table);
  return out;
}

async function countRows(db: TestDatabase, table: string): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(`SELECT COUNT(*) AS count FROM ${table}`);
  return row?.count ?? 0;
}

async function seedSourceDevice(db: TestDatabase): Promise<{ todoId: string; habitId: string }> {
  const todos = await import('@/features/todos/todos.data');
  const calories = await import('@/features/calories/calories.data');
  const pomodoro = await import('@/features/pomodoro/pomodoro.data');
  const workout = await import('@/features/workout/workout.data');

  const projectId = 'proj_1785715200000_bbbbbbbb';
  const goalId = 'goal_1785715200000_bbbbbbbb';
  await db.runAsync(
    `INSERT INTO projects (id, name, description, color, status, target_date, sort_order, created_at, updated_at, deleted_at, completed_at)
     VALUES (?, 'Launch plan', 'Portable wave', '#2563eb', 'active', NULL, 1, '2026-08-03T08:00:00.000Z', '2026-08-03T08:00:00.000Z', NULL, NULL)`,
    [projectId],
  );
  await db.runAsync(
    `INSERT INTO goals (id, project_id, title, description, horizon, target_date, status, progress_percent, created_at, updated_at, deleted_at, completed_at)
     VALUES (?, ?, 'Ship portable v2', '', 'quarter', NULL, 'active', 0, '2026-08-03T08:00:00.000Z', '2026-08-03T08:00:00.000Z', NULL, NULL)`,
    [goalId, projectId],
  );

  const todoId = await todos.addTodo({
    title: 'Ship portable backup',
    priority: 'urgent',
    projectId,
    goalId,
  });
  await todos.addTodo({
    title: 'Morning pages',
    notes: 'Journal every day',
    recurrence: 'daily',
    priority: 'normal',
  });
  const completedTodoId = await todos.addTodo({ title: 'Stale completed task' });
  await todos.completeTodo(completedTodoId);

  // Habit predates its completion history so streaks compute over the window.
  const habitId = 'habit_1';
  await db.runAsync(
    `INSERT INTO habits (id, name, target_per_day, category, icon, color, rule_history, created_at, updated_at, deleted_at)
     VALUES (?, 'Drink water', 2, 'anytime', 'water-drop', '#0ea5e9', ?, '2026-08-01T00:00:00.000Z', '2026-08-01T00:00:00.000Z', NULL)`,
    [
      habitId,
      JSON.stringify([
        { effective_from_date: '2026-08-01', weekdays: [1, 2, 3, 4, 5, 6, 7], target_per_day: 2 },
      ]),
    ],
  );
  await db.runAsync(
    `INSERT INTO habit_completions (id, habit_id, date_key, count, created_at, updated_at)
     VALUES ('hcmp_1', ?, '2026-08-01', 2, '2026-08-01T08:00:00.000Z', '2026-08-01T08:00:00.000Z'),
            ('hcmp_2', ?, '2026-08-02', 2, '2026-08-02T08:00:00.000Z', '2026-08-02T08:00:00.000Z'),
            ('hcmp_3', ?, '2026-08-03', 1, '2026-08-03T08:00:00.000Z', '2026-08-03T08:00:00.000Z')`,
    [habitId, habitId, habitId],
  );

  await todos.saveTodoLinkedActionRules(todoId, [
    {
      triggerType: 'todo.completed',
      target: {
        feature: 'habits',
        entityType: 'habit',
        entityId: habitId,
        effect: {
          kind: 'progress',
          type: 'habit.increment',
          amount: 1,
          dateStrategy: 'source_date',
        },
      },
    },
  ]);

  await calories.addCalorieEntry({
    foodName: 'Oatmeal',
    calories: 300,
    protein: 10,
    carbs: 50,
    fats: 5,
    fiber: 4,
    mealType: 'breakfast',
    consumedOn: '2026-08-03',
  });
  await calories.addCalorieEntry({
    foodName: 'Chicken salad',
    calories: 450,
    protein: 40,
    carbs: 15,
    fats: 22,
    fiber: 6,
    mealType: 'lunch',
    consumedOn: '2026-08-03',
  });
  await calories.addCalorieEntry({
    foodName: 'Greek yogurt',
    calories: 150,
    protein: 15,
    carbs: 8,
    fats: 5,
    fiber: 0,
    mealType: 'snack',
    consumedOn: '2026-08-02',
  });
  await calories.upsertSavedMeal({
    foodName: 'Oatmeal',
    calories: 300,
    protein: 10,
    carbs: 50,
    fats: 5,
    fiber: 4,
    mealType: 'breakfast',
  });
  await calories.setCalorieGoal({ calories: 2000, protein: 150, carbs: 200, fats: 70 });

  await pomodoro.savePomodoroSettings({
    focusMinutes: 50,
    shortBreakMinutes: 10,
    longBreakMinutes: 30,
    sessionsBeforeLongBreak: 3,
  });
  await pomodoro.logPomodoroSession(
    '2026-08-03T09:00:00.000Z',
    '2026-08-03T09:50:00.000Z',
    3000,
    'focus',
  );
  await pomodoro.logPomodoroSession(
    '2026-08-02T20:00:00.000Z',
    '2026-08-02T20:25:00.000Z',
    1500,
    'focus',
  );
  await pomodoro.logPomodoroSession(
    '2026-08-02T20:25:00.000Z',
    '2026-08-02T20:30:00.000Z',
    300,
    'short_break',
  );

  await workout.addRoutine('Push day', 'Chest, shoulders, triceps');
  const routineRow = await db.getFirstAsync<{ id: string }>(
    "SELECT id FROM workout_routines WHERE name = 'Push day'",
  );
  const routineId = routineRow?.id ?? '';
  const exerciseId = await workout.addExercise({
    routineId,
    name: 'Bench press',
    catalogExerciseId: 'builtin_barbell_bench_press',
    modality: 'weighted_strength',
    unilateral: true,
    supportsExternalLoad: true,
    notes: 'Controlled eccentric.',
    progressionMode: 'linear',
    progressionIncrement: 2.5,
    progressionMinReps: 8,
    progressionMaxReps: 10,
  });
  await workout.addSet({
    exerciseId,
    setNumber: 1,
    activeSeconds: 40,
    restSeconds: 20,
    targetRepsMin: 8,
    targetRepsMax: 10,
    targetLoad: 60,
  });
  await workout.addSet({ exerciseId, setNumber: 2, activeSeconds: 40, restSeconds: 20 });
  await workout.addSet({ exerciseId, setNumber: 3, activeSeconds: 35, restSeconds: 25 });
  const secondExerciseId = await workout.addExercise({ routineId, name: 'Overhead press' });
  await workout.addSet({
    exerciseId: secondExerciseId,
    setNumber: 1,
    activeSeconds: 30,
    restSeconds: 15,
  });
  await workout.logWorkoutSession({
    routineId,
    notes: 'Felt strong',
    exercises: [
      {
        exerciseName: 'Bench press',
        setsCompleted: 3,
        catalogExerciseId: 'builtin_barbell_bench_press',
        modality: 'weighted_strength',
        unilateral: true,
        supportsExternalLoad: true,
      },
      { exerciseName: 'Overhead press', setsCompleted: 1 },
    ],
  });
  // Per-set session data (scope V5+) attached to the logged session exercises.
  const sessionExercises = await db.getAllAsync<{ id: string; exercise_name: string }>(
    'SELECT id, exercise_name FROM workout_session_exercises ORDER BY id ASC',
  );
  const benchSessionExercise = sessionExercises.find((row) => row.exercise_name === 'Bench press');
  const overheadSessionExercise = sessionExercises.find(
    (row) => row.exercise_name === 'Overhead press',
  );
  await db.runAsync(
    `INSERT INTO workout_session_sets (id, session_exercise_id, set_number, weight, reps, weight_unit, completed, created_at)
     VALUES ('wset_1', ?, 1, 60, 8, 'kg', 1, '2026-08-03T10:00:00.000Z'),
            ('wset_2', ?, 2, 62.5, 6, 'kg', 1, '2026-08-03T10:05:00.000Z'),
            ('wset_3', ?, 1, NULL, NULL, NULL, 0, '2026-08-03T10:10:00.000Z')`,
    [
      benchSessionExercise?.id ?? '',
      benchSessionExercise?.id ?? '',
      overheadSessionExercise?.id ?? '',
    ],
  );
  await workout.createCustomExercise({
    name: 'Cable Y Raise',
    primaryArea: 'shoulders',
    secondaryAreas: ['upper back'],
    equipment: 'cable',
    modality: 'weighted_strength',
    aliases: ['cable y'],
    instructions: 'Pull toward the shoulders.',
    supportsExternalLoad: true,
    unilateral: false,
  });
  await workout.upsertWeeklyPlanEntry({
    weekday: 1,
    routineId,
    planKind: 'workout',
    note: 'Push focus',
  });
  await workout.setWorkoutScheduleOverride({
    dateKey: '2026-08-04',
    overrideKind: 'rest',
    note: 'Recovery day',
  });
  await workout.addBodyWeightEntry({
    weight: 80,
    unit: 'kg',
    measuredAt: '2026-08-03T07:00:00.000Z',
    note: 'Morning',
  });
  await workout.saveWorkoutPreferences({
    effortScale: 'rpe',
    goalWeight: { value: 78, unit: 'kg' },
    workoutReminder: { enabled: false, time: { hour: 7, minute: 30 } },
  });
  await db.runAsync(
    `INSERT INTO daily_plans (id, date_key, intention, top_todo_ids, top_todo_titles, focus_target_minutes, notes, reflection, energy_score, status, created_at, updated_at, deleted_at, completed_at)
     VALUES ('dplan_1785715200000_bbbbbbbb', '2026-08-03', 'Deep work', ?, '["Ship portable backup"]', 0, '', '', NULL, 'draft', '2026-08-03T08:00:00.000Z', '2026-08-03T08:00:00.000Z', NULL, NULL)`,
    [JSON.stringify([todoId])],
  );
  await db.runAsync(
    `INSERT INTO weekly_reviews (id, week_key, week_start_date, week_end_date, next_week_start_date, completed_at, status, summary_payload, plan_payload, reflection, created_at, updated_at, deleted_at)
     VALUES ('wrev_1785715200000_bbbbbbbb', '2026-W31', '2026-07-27', '2026-08-02', '2026-08-03', '2026-08-03T08:00:00.000Z', 'completed', '{"highlights":["portable"]}', '{"focus":"round-trip"}', 'Solid week', '2026-08-03T08:00:00.000Z', '2026-08-03T08:00:00.000Z', NULL)`,
  );

  return { todoId, habitId };
}

async function exportSourceDevice(_db: TestDatabase) {
  const { exportPortableBackup } = await import('@/core/portable/portableExport');
  const result = await exportPortableBackup();
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error);
  return result;
}

describe('portable export', () => {
  it('exports the complete recoverable scope read-only with a valid envelope', async () => {
    asyncStorageMock.state.set(THEME_MODE_KEY, 'dark');
    asyncStorageMock.state.set(THEME_SLOTS_KEY, JSON.stringify({ lightThemeId: 'ocean' }));
    const sourceDb = await freshDatabase();
    await seedSourceDevice(sourceDb);

    // Read-only proof snapshot.
    const beforeOutbox = await countRows(sourceDb, 'sync_outbox');
    const beforeMeta = await dumpTable(sourceDb, 'app_meta');
    const beforeMeals = await dumpTable(sourceDb, 'saved_meals');
    const beforeTodos = await dumpTable(sourceDb, 'todos');

    const result = await exportSourceDevice(sourceDb);

    // Read-only: nothing changed anywhere.
    expect(await countRows(sourceDb, 'sync_outbox')).toBe(beforeOutbox);
    expect(await dumpTable(sourceDb, 'app_meta')).toEqual(beforeMeta);
    expect(await dumpTable(sourceDb, 'saved_meals')).toEqual(beforeMeals);
    expect(await dumpTable(sourceDb, 'todos')).toEqual(beforeTodos);

    // Envelope contract.
    const parsed = JSON.parse(result.json) as Record<string, unknown>;
    expect(parsed.format).toBe('superhabits-portable-backup');
    expect(parsed.formatVersion).toBe(PORTABLE_BACKUP_FORMAT_VERSION);
    expect(parsed.backupSchemaVersion).toBe(2);
    expect(parsed.backupScopeVersion).toBe(BACKUP_SNAPSHOT_SCOPE_VERSION);
    expect(typeof parsed.exportedAt).toBe('string');
    expect(result.fileName).toMatch(/^superhabits-backup-.*\.json$/);
    expect(result.byteLength).toBeGreaterThan(1000);
    // No owner binding on the source → no fingerprint.
    expect((parsed.source as Record<string, unknown>).ownerFingerprint).toBeNull();
    const entities = parsed.entities as Record<string, unknown[]>;
    for (const table of ALL_TABLES) {
      expect(Array.isArray(entities[table])).toBe(true);
      expect(entities[table].length).toBe(await countRows(sourceDb, table));
    }
    expect((entities.routine_exercises[0] as Record<string, unknown>).unilateral).toBe(1);
    expect((entities.routine_exercises[0] as Record<string, unknown>).supports_external_load).toBe(
      1,
    );
    expect((entities.custom_exercises[0] as Record<string, unknown>).aliases).toBe(
      JSON.stringify(['cable y']),
    );
    // Excluded state must not appear in the file.
    expect((parsed.entities as Record<string, unknown>).sync_outbox).toBeUndefined();
    expect((parsed.entities as Record<string, unknown>).app_meta).toBeUndefined();
    expect((parsed.entities as Record<string, unknown>).linked_action_events).toBeUndefined();
    expect((parsed.entities as Record<string, unknown>).linked_action_executions).toBeUndefined();
    expect(JSON.stringify(parsed)).not.toContain('sync_outbox');
    expect(JSON.stringify(parsed)).not.toContain('access_token');

    // Re-validating the exported text yields a ready import.
    const { validatePortableBackupFile } = await import('@/core/portable/portableFormat');
    expect(validatePortableBackupFile(parsed).ok).toBe(true);

    await sourceDb.closeAsync();
  }, 60000);

  it('refuses to export a default in place of an unreadable stored calorie goal', async () => {
    const sourceDb = await freshDatabase();
    try {
      const goal = { calories: 2375, protein: 150, carbs: 200, fats: 70 };
      const { setCalorieGoal } = await import('@/features/calories/calories.data');
      await setCalorieGoal(goal);
      const { exportPortableBackup } = await import('@/core/portable/portableExport');
      const getFirstAsync = sourceDb.getFirstAsync.bind(sourceDb);
      const fault = vi.spyOn(sourceDb, 'getFirstAsync').mockImplementation((sql, params) => {
        if (params?.[0] === 'calorie_goal') {
          return Promise.reject(new Error('simulated settings read failure'));
        }
        return getFirstAsync(sql, params);
      });
      try {
        expect(await exportPortableBackup()).toMatchObject({
          ok: false,
          error: expect.stringContaining('simulated settings read failure'),
        });
      } finally {
        fault.mockRestore();
      }

      const retry = await exportSourceDevice(sourceDb);
      expect(JSON.parse(retry.json)).toMatchObject({ settings: { calorieGoal: goal } });
    } finally {
      await sourceDb.closeAsync();
    }
  });

  it('records a one-way owner fingerprint when a durable owner binding exists', async () => {
    const sourceDb = await freshDatabase();
    const { setLocalDatasetOwner } = await import('@/core/auth/account.data');
    await setLocalDatasetOwner(sourceDb as never, 'owner-user-id-1');
    await seedSourceDevice(sourceDb);
    const result = await exportSourceDevice(sourceDb);
    const parsed = JSON.parse(result.json) as Record<string, unknown>;
    const fingerprint = (parsed.source as Record<string, unknown>).ownerFingerprint as string;
    expect(fingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect(fingerprint).not.toContain('owner-user-id-1');
    expect(JSON.stringify(parsed)).not.toContain('owner-user-id-1');
    await sourceDb.closeAsync();
  }, 60000);
});

describe('portable import — source→import semantic equivalence', () => {
  it.each(['25:00', '24:00', '12:60', 'not a time'])(
    'restores a habit with legacy reminder %s without scheduling it',
    async (invalidTime) => {
      const sourceDb = await freshDatabase();
      const { addHabit } = await import('@/features/habits/habits.data');
      const validId = await addHabit(
        'Read',
        1,
        undefined,
        undefined,
        undefined,
        undefined,
        '07:30',
      );
      const legacyId = await addHabit('Stretch', 1);
      // Simulate an older writer before the backup is checksummed.
      await sourceDb.runAsync('UPDATE habits SET reminder_time = ? WHERE id = ?', [
        invalidTime,
        legacyId,
      ]);
      const result = await exportSourceDevice(sourceDb);
      await sourceDb.closeAsync();

      const targetDb = await freshDatabase();
      const { preparePortableImport, confirmPortableImport } =
        await import('@/core/portable/portableImport');
      const { reconcileHabitReminders, setHabitReminderReconciliationHandler } =
        await import('@/features/habits/habitReminders.service');
      const { listHabits } = await import('@/features/habits/habits.data');
      const now = new Date();
      now.setDate(now.getDate() + 1);
      now.setHours(0, 0, 0, 0);
      const schedule = vi.fn(async (item: HabitReminderPlanItem) => item.identifier);
      const reconcile = vi.fn(() =>
        reconcileHabitReminders({
          now,
          windowDays: 1,
          adapter: {
            getPermissionState: async () => 'granted',
            ensureChannel: async () => undefined,
            listScheduled: async () => [],
            schedule,
            cancel: vi.fn(),
          },
        }),
      );
      setHabitReminderReconciliationHandler(async () => {
        await reconcile();
      });
      try {
        const outcome = await preparePortableImport({
          fileName: result.fileName,
          text: result.json,
        });
        if (outcome.status !== 'ready') throw new Error(`Import preview was ${outcome.status}`);
        expect(await confirmPortableImport({ file: outcome.file })).toMatchObject({
          status: 'restored',
          importedCounts: { habits: 2 },
        });
        expect(reconcile).toHaveBeenCalledTimes(1);
        await expect(reconcile.mock.results[0].value).resolves.toMatchObject({
          status: 'reconciled',
        });
        expect(schedule.mock.calls.map(([item]) => item.data)).toEqual([
          expect.objectContaining({ habitId: validId, time: '07:30' }),
        ]);
        expect(
          new Map((await listHabits()).map((habit) => [habit.id, habit.reminder_time])),
        ).toEqual(
          new Map([
            [validId, '07:30'],
            [legacyId, null],
          ]),
        );
      } finally {
        setHabitReminderReconciliationHandler(null);
        await targetDb.closeAsync();
      }
    },
  );
  it('accepts the body-weight writer ceiling and refuses a backup above it', async () => {
    const sourceDb = await freshDatabase();
    const workout = await import('@/features/workout/workout.data');
    const { exportPortableBackup } = await import('@/core/portable/portableExport');
    const id = await workout.addBodyWeightEntry({ weight: 1_000, unit: 'lb' });
    const valid = await exportPortableBackup();
    if (!valid.ok) throw new Error(valid.error);
    await expect(workout.updateBodyWeightEntry(id, { weight: 1_001 })).rejects.toThrow(
      'Invalid body weight.',
    );
    // Seal both files through the real exporter so checksum errors cannot mask
    // a missing validation rule.
    await sourceDb.runAsync('UPDATE body_weight_entries SET weight = 1001 WHERE id = ?', [id]);
    // WP-06 / RA-BKP-03: Default export self-validates and refuses the corrupt row.
    const defaultExport = await exportPortableBackup();
    expect(defaultExport.ok).toBe(false);
    // Seal raw file to verify the importer ALSO rejects it independently.
    const invalid = await exportPortableBackup({ skipSelfValidation: true });
    if (!invalid.ok) throw new Error(invalid.error);
    await sourceDb.closeAsync();

    const targetDb = await freshDatabase();
    try {
      const { preparePortableImport } = await import('@/core/portable/portableImport');
      expect(
        await preparePortableImport({ fileName: 'valid.json', text: valid.json }),
      ).toMatchObject({ status: 'ready' });
      const result = await preparePortableImport({ fileName: 'invalid.json', text: invalid.json });
      expect(result.status).toBe('rejected');
      if (result.status === 'rejected') {
        expect(result.diagnostics.join('\n')).toContain('weight is invalid');
      }
      expect(await countRows(targetDb, 'body_weight_entries')).toBe(0);
    } finally {
      await targetDb.closeAsync();
    }
  });

  it('restores the complete scope atomically, without side effects', async () => {
    asyncStorageMock.state.set(THEME_MODE_KEY, 'dark');
    asyncStorageMock.state.set(THEME_SLOTS_KEY, JSON.stringify({ lightThemeId: 'ocean' }));
    const sourceDb = await freshDatabase();
    const seeded = await seedSourceDevice(sourceDb);
    const result = await exportSourceDevice(sourceDb);
    const sourceDump = await dumpAll(sourceDb);
    await sourceDb.closeAsync();

    // Fresh empty destination (no owner, no data, no outbox).
    const targetDb = await freshDatabase();
    const { preparePortableImport, confirmPortableImport } =
      await import('@/core/portable/portableImport');
    const { inspectLocalAccountDataState } = await import('@/core/auth/account.data');
    const bootstrapMeta = await dumpTable(targetDb, 'app_meta');

    const outcome = await preparePortableImport({
      fileName: result.fileName,
      text: result.json,
    });
    expect(outcome.status).toBe('ready');
    if (outcome.status !== 'ready') return;

    // Preview content.
    expect(outcome.preview.integrityVerified).toBe(true);
    expect(outcome.preview.settingsIncluded).toBe(true);
    expect(outcome.preview.eligibility.kind).toBe('eligible');
    expect(outcome.preview.counts.todos).toBe(3);
    expect(outcome.preview.counts.habits).toBe(1);
    expect(outcome.preview.counts.habit_completions).toBe(3);
    expect(outcome.preview.counts.calorie_entries).toBe(3);
    // Adding calorie entries records the foods as saved meals automatically.
    expect(outcome.preview.counts.saved_meals).toBe(3);
    expect(outcome.preview.counts.pomodoro_sessions).toBe(3);
    expect(outcome.preview.counts.workout_routines).toBe(1);
    expect(outcome.preview.counts.routine_exercises).toBe(2);
    expect(outcome.preview.counts.routine_exercise_sets).toBe(4);
    expect(outcome.preview.counts.workout_logs).toBe(1);
    expect(outcome.preview.counts.workout_session_exercises).toBe(2);
    expect(outcome.preview.counts.linked_action_rules).toBe(1);
    // Planning scope + weekly reviews + per-set session data.
    expect(outcome.preview.counts.projects).toBe(1);
    expect(outcome.preview.counts.goals).toBe(1);
    expect(outcome.preview.counts.daily_plans).toBe(1);
    expect(outcome.preview.counts.weekly_reviews).toBe(1);
    expect(outcome.preview.counts.workout_session_sets).toBe(3);
    expect(outcome.preview.counts.custom_exercises).toBe(1);
    expect(outcome.preview.counts.workout_weekly_plan).toBe(1);
    expect(outcome.preview.counts.workout_schedule_overrides).toBe(1);
    expect(outcome.preview.counts.body_weight_entries).toBe(1);
    expect(outcome.preview.ownerVerdict).toBe('local_only_source');

    // NO-WRITE-BEFORE-CONFIRM: the destination is still completely empty —
    // only the bootstrap app_meta keys exist, identical to before selection.
    const untouched = await inspectLocalAccountDataState(targetDb as never);
    expect(untouched.hasUserData).toBe(false);
    expect(untouched.pendingOutboxCount).toBe(0);
    expect(await countRows(targetDb, 'sync_outbox')).toBe(0);
    expect(await dumpTable(targetDb, 'app_meta')).toEqual(bootstrapMeta);

    // Import.
    const imported = await confirmPortableImport({ file: outcome.file });
    expect(imported.status).toBe('restored');
    if (imported.status !== 'restored') return;
    expect(imported.importedCounts.todos).toBe(3);
    expect(imported.importedCounts.linked_action_rules).toBe(1);

    // importedCounts must equal the preview counts for EVERY entity — the
    // import imports everything the preview listed (F1 contract).
    for (const entity of Object.keys(outcome.preview.counts) as BackupEntity[]) {
      expect(imported.importedCounts[entity], entity).toBe(outcome.preview.counts[entity]);
    }

    // Row-level equivalence across every recoverable table.
    const targetDump = await dumpAll(targetDb);
    for (const table of ALL_TABLES) {
      expect(targetDump[table]).toEqual(sourceDump[table]);
    }

    // Planning references resolve to imported rows on the destination.
    const restoredTodo = await targetDb.getFirstAsync<{
      project_id: string | null;
      goal_id: string | null;
    }>('SELECT project_id, goal_id FROM todos WHERE title = ? AND deleted_at IS NULL', [
      'Ship portable backup',
    ]);
    const restoredProject = await targetDb.getFirstAsync<{ name: string }>(
      'SELECT name FROM projects WHERE id = ?',
      [restoredTodo?.project_id ?? ''],
    );
    expect(restoredProject?.name).toBe('Launch plan');
    const restoredGoal = await targetDb.getFirstAsync<{ title: string; project_id: string | null }>(
      'SELECT title, project_id FROM goals WHERE id = ?',
      [restoredTodo?.goal_id ?? ''],
    );
    expect(restoredGoal?.title).toBe('Ship portable v2');
    expect(restoredGoal?.project_id).toBe(restoredTodo?.project_id);
    const restoredPlanTopIds = await targetDb.getFirstAsync<{ top_todo_ids: string }>(
      'SELECT top_todo_ids FROM daily_plans',
    );
    const planTopId = (JSON.parse(restoredPlanTopIds?.top_todo_ids ?? '[]') as string[])[0];
    const planTodoCount = await targetDb.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM todos WHERE id = ? AND deleted_at IS NULL',
      [planTopId],
    );
    expect(Number(planTodoCount?.count)).toBe(1);

    // Habit progress insights: streaks, windows, consistency, occurrences.
    const habits = await import('@/features/habits/habits.data');
    const insights = await import('@/features/habits/habitInsights.domain');
    const habit = (await habits.listHabits())[0];
    const history = await habits.getCompletionHistory(habit.id);
    const sourceHabit = (await import('@/features/habits/habits.data')).listHabits;
    void sourceHabit;
    const metrics = insights.calculateHabitProgressInsights(habit, history, '2026-08-03');
    expect(metrics).not.toBeNull();
    expect(metrics?.currentStreak).toBe(2);
    expect(metrics?.longestStreak).toBe(2);
    // Days that reached the daily target of 2: Aug 1 and Aug 2 (Aug 3 reached 1).
    expect(metrics?.totalCompletedOccurrences).toBe(2);
    expect(metrics?.totalActual).toBe(5);
    expect(metrics?.last7.windowDays).toBe(7);
    expect(metrics?.last30.windowDays).toBe(30);
    expect(metrics?.last90.windowDays).toBe(90);

    // Calorie equivalence: daily totals + macros.
    const calories = await import('@/features/calories/calories.data');
    const daySummary = await calories.getCalorieSummaryByRange('2026-08-03', '2026-08-03');
    expect(daySummary[0]?.totalCalories ?? 0).toBe(750);
    const entries = await calories.listCalorieEntries('2026-08-03');
    expect(entries).toHaveLength(2);
    expect(entries.reduce((sum, entry) => sum + entry.calories, 0)).toBe(750);
    expect((await calories.getCalorieGoal()).calories).toBe(2000);
    const savedMeals = await calories.searchSavedMeals('Oatmeal');
    expect(savedMeals[0]?.food_name).toBe('Oatmeal');
    expect(savedMeals[0]?.use_count).toBeGreaterThanOrEqual(1);
    expect(savedMeals[0]?.last_used_at).toBeTruthy();

    // Focus equivalence: session history + focus minutes.
    const pomodoro = await import('@/features/pomodoro/pomodoro.data');
    const sessions = await pomodoro.listPomodoroSessionsForDateRange('2026-08-02', '2026-08-03');
    expect(sessions).toHaveLength(3);
    const focusSeconds = sessions
      .filter((session) => session.session_type === 'focus')
      .reduce((sum, session) => sum + session.duration_seconds, 0);
    expect(focusSeconds).toBe(4500);

    // Workout equivalence: structure, logs, session exercises, last workout.
    const workout = await import('@/features/workout/workout.data');
    const routines = await workout.listRoutines();
    expect(routines).toHaveLength(1);
    const exercises = await workout.listExercises(routines[0].id);
    expect(exercises).toHaveLength(2);
    expect(exercises.map((exercise) => exercise.name)).toEqual(['Bench press', 'Overhead press']);
    expect(exercises[0].catalog_exercise_id).toBe('builtin_barbell_bench_press');
    expect(exercises[0].unilateral).toBe(1);
    expect(exercises[0].supports_external_load).toBe(1);
    expect(exercises[0].progression_mode).toBe('linear');
    const sets = await workout.listSets(exercises[0].id);
    expect(sets).toHaveLength(3);
    // `completed_at` is wall-clock at log time, so read a deliberately wide range
    // (the range read is the live equivalent of the deleted convenience listing).
    const logs = await workout.listWorkoutLogsForRange('2000-01-01', '2100-01-01');
    expect(logs).toHaveLength(1);
    expect(logs[0].notes).toBe('Felt strong');
    const sessionExercises = await targetDb.getAllAsync<Record<string, unknown>>(
      'SELECT * FROM workout_session_exercises ORDER BY id ASC',
    );
    expect(sessionExercises).toHaveLength(2);
    expect(sessionExercises.find((row) => row.exercise_name === 'Bench press')).toMatchObject({
      unilateral: 1,
      supports_external_load: 1,
    });
    expect((await workout.listCustomExercises())[0]).toMatchObject({
      name: 'Cable Y Raise',
      aliases: JSON.stringify(['cable y']),
      instructions: 'Pull toward the shoulders.',
      supports_external_load: 1,
    });
    expect((await workout.listWeeklyPlan())[0].routine_id).toBe(routines[0].id);
    expect((await workout.resolveWorkoutScheduleForDate('2026-08-04')).planKind).toBe('rest');
    expect((await workout.listBodyWeightEntries())[0]).toMatchObject({ weight: 80, unit: 'kg' });
    expect((await workout.getWorkoutPreferences()).effortScale).toBe('rpe');

    // Linked actions: rules restored; ledgers NOT restored; no side effects.
    const todos = await import('@/features/todos/todos.data');
    const rules = await todos.listTodoLinkedActionRules(seeded.todoId);
    expect(rules).toHaveLength(1);
    expect(rules[0].source.entityId).toBe(seeded.todoId);
    expect(await countRows(targetDb, 'linked_action_events')).toBe(0);
    expect(await countRows(targetDb, 'linked_action_executions')).toBe(0);
    expect(await countRows(targetDb, 'processed_notification_actions')).toBe(0);

    // Settings equivalence: pomodoro defaults + theme applied to AsyncStorage.
    const savedPomodoro = await pomodoro.getPomodoroSettings();
    expect(savedPomodoro.focusMinutes).toBe(50);
    expect(savedPomodoro.sessionsBeforeLongBreak).toBe(3);
    expect(asyncStorageMock.state.get(THEME_MODE_KEY)).toBe('dark');
    expect(asyncStorageMock.state.get(THEME_SLOTS_KEY)).toBe(
      JSON.stringify({ lightThemeId: 'ocean' }),
    );

    // Import-origin metadata + no owner binding + empty outbox.
    const origin = await targetDb.getFirstAsync<{ value: string }>(
      "SELECT value FROM app_meta WHERE key = 'portable.last_import_owner_fingerprint'",
    );
    expect(origin?.value).toBe('null');
    const importedAt = await targetDb.getFirstAsync<{ value: string }>(
      "SELECT value FROM app_meta WHERE key = 'portable.last_import_at'",
    );
    expect(importedAt?.value).toBeTruthy();
    const localState = await inspectLocalAccountDataState(targetDb as never);
    expect(localState.ownerBinding).toBeNull();
    expect(localState.pendingOutboxCount).toBe(0);
    expect(localState.hasUserData).toBe(true);

    await targetDb.closeAsync();
  }, 120000);

  it('blocks a second confirm (double-confirm cannot import twice)', async () => {
    const sourceDb = await freshDatabase();
    await seedSourceDevice(sourceDb);
    const result = await exportSourceDevice(sourceDb);
    await sourceDb.closeAsync();

    const targetDb = await freshDatabase();
    const { preparePortableImport, confirmPortableImport } =
      await import('@/core/portable/portableImport');
    const outcome = await preparePortableImport({ fileName: result.fileName, text: result.json });
    expect(outcome.status).toBe('ready');
    if (outcome.status !== 'ready') return;

    expect((await confirmPortableImport({ file: outcome.file })).status).toBe('restored');
    // Second activation: the device is now populated → blocked, no duplicate.
    const second = await confirmPortableImport({ file: outcome.file });
    expect(second.status).toBe('blocked');
    if (second.status !== 'blocked') return;
    expect(second.reason).toBe('local_data_present');
    await targetDb.closeAsync();
  }, 60000);

  it('keeps a durable pending theme marker when AsyncStorage fails after commit, and retries on restart', async () => {
    asyncStorageMock.state.set(THEME_MODE_KEY, 'dark');
    const sourceDb = await freshDatabase();
    await seedSourceDevice(sourceDb);
    const result = await exportSourceDevice(sourceDb);
    await sourceDb.closeAsync();

    const targetDb = await freshDatabase();
    const { preparePortableImport, confirmPortableImport } =
      await import('@/core/portable/portableImport');
    const outcome = await preparePortableImport({ fileName: result.fileName, text: result.json });
    expect(outcome.status).toBe('ready');
    if (outcome.status !== 'ready') return;

    // Import commits, but the AsyncStorage theme application fails.
    asyncStorageMock.failWrites.value = true;
    expect((await confirmPortableImport({ file: outcome.file })).status).toBe('restored');

    // The durable marker survives and records the staged theme.
    const marker = await targetDb.getFirstAsync<{ value: string }>(
      "SELECT value FROM app_meta WHERE key = 'backup.pending_theme_apply'",
    );
    expect(marker).not.toBeNull();
    expect(JSON.parse(marker?.value ?? '{}')).toMatchObject({ mode: 'dark' });

    // Restart: the bootstrap retry applies the theme and clears the marker
    // only on success.
    asyncStorageMock.failWrites.value = false;
    const { applyPendingThemeApplication } = await import('@/core/backup/backupSettings');
    expect(await applyPendingThemeApplication()).toBe(true);
    const after = await targetDb.getFirstAsync<{ value: string }>(
      "SELECT value FROM app_meta WHERE key = 'backup.pending_theme_apply'",
    );
    expect(after?.value).toBe('null');
    expect(asyncStorageMock.state.get(THEME_MODE_KEY)).toBe('dark');
    await targetDb.closeAsync();
  }, 60000);

  it('reconciles the todo-reminder family after a portable import', async () => {
    reminderReconcileSpies.reconcileTodoReminders.mockClear();

    const sourceDb = await freshDatabase();
    await seedSourceDevice(sourceDb);
    const result = await exportSourceDevice(sourceDb);
    await sourceDb.closeAsync();

    await freshDatabase();
    const { preparePortableImport, confirmPortableImport } =
      await import('@/core/portable/portableImport');
    const outcome = await preparePortableImport({ fileName: result.fileName, text: result.json });
    expect(outcome.status).toBe('ready');
    if (outcome.status !== 'ready') return;
    expect((await confirmPortableImport({ file: outcome.file })).status).toBe('restored');

    // Post-commit, the import must reconcile the todo-reminder family just
    // like Restore V2: restored due-dated todos get their reminders, and the
    // restored daily-plan / weekly-review nudges reschedule — without any of
    // these the restored reminders stay silent for the whole session.
    expect(reminderReconcileSpies.reconcileTodoReminders).toHaveBeenCalled();
  }, 60000);
});

describe('portable import — cloud backup interaction', () => {
  it('never claims cloud completeness and enqueues imported state for a compatible owner', async () => {
    const sourceDb = await freshDatabase();
    // The source dataset has a durable owner so the file carries a
    // fingerprint; the destination is bound to the SAME owner.
    const { setLocalDatasetOwner } = await import('@/core/auth/account.data');
    const ownerId = 'owner-user-id-1';
    await setLocalDatasetOwner(sourceDb as never, ownerId);
    await seedSourceDevice(sourceDb);
    const result = await exportSourceDevice(sourceDb);
    const sourceDump = await dumpAll(sourceDb);
    await sourceDb.closeAsync();

    const targetDb = await freshDatabase();
    await setLocalDatasetOwner(targetDb as never, ownerId);

    const { preparePortableImport, confirmPortableImport } =
      await import('@/core/portable/portableImport');
    const outcome = await preparePortableImport({ fileName: result.fileName, text: result.json });
    expect(outcome.status).toBe('ready');
    if (outcome.status !== 'ready') return;
    expect(outcome.preview.ownerVerdict).toBe('same_owner');

    // Simulate a previously completed backfill (done markers present) so we
    // can prove the import invalidates them.
    const { setAppMetaText, setAppMetaJson, appMetaKeys } = await import('@/core/db/appMeta');
    await setAppMetaText(targetDb as never, appMetaKeys.backupScopeVersion, '2');
    await setAppMetaText(targetDb as never, appMetaKeys.backupBackfillStatus, 'complete');
    await setAppMetaJson(targetDb as never, appMetaKeys.backupBackfillDoneEntities, ['todos']);
    // Empty-device imports replace the dataset, not its lineage. Provenance
    // from an earlier dataset on this same owner/device cannot authorize the
    // imported file to replace a current remote generation without review.
    const provenanceKeys = [
      appMetaKeys.backupVerifiedGenerationBaseHead,
      appMetaKeys.backupVerifiedLegacyRestore,
      appMetaKeys.backupObservedGenerationHead,
    ];
    for (const key of provenanceKeys) {
      await setAppMetaJson(targetDb as never, key, {
        ownerUserId: ownerId,
        snapshotId: 'older_device_dataset',
        sequence: 8,
        contentChecksum: 'a'.repeat(64),
      });
    }

    expect((await confirmPortableImport({ file: outcome.file })).status).toBe('restored');
    const { getAppMetaJson } = await import('@/core/db/appMeta');
    for (const key of provenanceKeys) {
      expect(await getAppMetaJson(targetDb as never, key)).toBeNull();
    }

    // Imported rows were durably enqueued for the owner (backfill reset +
    // re-run) — outbox covers every imported row + the settings record.
    const totalRows = Object.values(sourceDump).reduce((sum, rows) => sum + rows.length, 0);
    const outbox = await targetDb.getAllAsync<{ entity: string; id: string }>(
      'SELECT entity, id FROM sync_outbox',
    );
    expect(outbox.length).toBe(totalRows + 1);
    const settingsRecord = outbox.filter((row) => row.entity === 'user_backup_settings');
    expect(settingsRecord).toHaveLength(1);

    // Backup is DIRTY — cloud completeness was NOT claimed.
    const dirty = await targetDb.getFirstAsync<{ value: string }>(
      "SELECT value FROM app_meta WHERE key = 'backup.dirty'",
    );
    expect(dirty?.value).toBe('1');
    // Backfill markers were reset and re-completed by the re-run.
    const scope = await targetDb.getFirstAsync<{ value: string }>(
      "SELECT value FROM app_meta WHERE key = 'backup.scope_version'",
    );
    expect(scope?.value).toBe(String(BACKUP_SCOPE_VERSION));
    const status = await targetDb.getFirstAsync<{ value: string }>(
      "SELECT value FROM app_meta WHERE key = 'backup.backfill_status'",
    );
    expect(status?.value).toBe('complete');
    // No checkpoint generation was recorded for the import.
    const lastComplete = await targetDb.getFirstAsync<{ value: string }>(
      "SELECT value FROM app_meta WHERE key = 'backup.last_complete_generation'",
    );
    expect(lastComplete).toBeNull();

    await targetDb.closeAsync();
  }, 60000);
});

it('preserves the reward ledger through a portable export and import', async () => {
  const source = await freshDatabase();
  await seedRewardHistory(source);
  const { readGamificationSnapshot } = await import('@/features/gamification/gamification.data');
  const snapshot = await readGamificationSnapshot({ todayKey: REWARD_DAY });
  expect(snapshot.totalXp).toBe(181);
  const history = await readRewardHistory(source);
  expect(history[1]).toHaveLength(1);
  const { exportPortableBackup } = await import('@/core/portable/portableExport');
  const exported = await exportPortableBackup();
  if (!exported.ok) throw new Error(exported.error);
  await source.closeAsync();

  const destination = await freshDatabase();
  const { preparePortableImport, confirmPortableImport } =
    await import('@/core/portable/portableImport');
  const preview = await preparePortableImport({ fileName: exported.fileName, text: exported.json });
  if (preview.status !== 'ready') throw new Error(JSON.stringify(preview));
  expect((await confirmPortableImport({ file: preview.file })).status).toBe('restored');
  expect(await readRewardHistory(destination)).toEqual(history);
  const restored = await import('@/features/gamification/gamification.data');
  expect(await restored.readGamificationSnapshot({ todayKey: REWARD_DAY })).toEqual(snapshot);
  expect(
    await restored.awardGamificationAction({
      kind: 'focus',
      entityId: 'pom_1792195200000_00000017',
      todayKey: '2026-10-17',
    }),
  ).toBeNull();
  expect(await readRewardHistory(destination)).toEqual(history);
  await destination.closeAsync();
});

it('restores the previous portable format with an empty ledger and does not replay its activity', async () => {
  const db = await freshDatabase();
  const { BACKUP_ENTITIES } = await import('@/core/backup/backup.types');
  const { buildPortableBackupFile, computePortablePayloadChecksum } =
    await import('@/core/portable/portableFormat');
  const { nowIso, toDateKey } = await import('@/lib/time');
  const timestamp = nowIso();
  const todo = {
    id: 'todo_1792195200000_abcdefgh',
    title: 'Completed before backup',
    completed: 1,
    priority: 'normal',
    sort_order: 0,
    created_at: timestamp,
    updated_at: timestamp,
    completed_at: timestamp,
    notes: null,
    due_date: null,
    recurrence: null,
    recurrence_id: null,
    deleted_at: null,
  };
  const file = buildPortableBackupFile({
    exportedAt: timestamp,
    appVersion: '1.0.0',
    platform: 'web',
    ownerFingerprint: null,
    rowsByEntity: { todos: [todo] },
    settings: {},
  });
  file.formatVersion = 2;
  file.backupScopeVersion = BACKUP_SCOPE_VERSION;
  file.entities = Object.fromEntries(
    BACKUP_ENTITIES.map((entity) => [entity, file.entities[entity]]),
  );
  file.integrity.entities = Object.fromEntries(
    BACKUP_ENTITIES.map((entity) => [entity, file.integrity.entities[entity]]),
  );
  file.integrity.payloadChecksum = computePortablePayloadChecksum(file, {
    entities: BACKUP_ENTITIES,
  });

  const { preparePortableImport, confirmPortableImport } =
    await import('@/core/portable/portableImport');
  const input = { fileName: 'scope-9.json', text: JSON.stringify(file) };
  const prepared = await preparePortableImport(input);
  if (prepared.status !== 'ready') throw new Error(JSON.stringify(prepared));
  expect((await confirmPortableImport({ file: prepared.file })).status).toBe('restored');
  expect(await db.getFirstAsync('SELECT completed FROM todos')).toEqual({ completed: 1 });
  const { readGamificationSnapshot, runGamificationHousekeeping } =
    await import('@/features/gamification/gamification.data');
  const todayKey = toDateKey(new Date(timestamp));
  await runGamificationHousekeeping({ todayKey });
  expect(await readRewardHistory(db)).toEqual([[], [], [], []]);
  expect(await readGamificationSnapshot({ todayKey })).toMatchObject({
    totalXp: 0,
    level: { level: 1 },
    freezes: { earned: 0, used: 0, banked: 0 },
  });
  await db.closeAsync();
});

it('rejects a checksummed malformed reward row without importing feature rows', async () => {
  const db = await freshDatabase();
  const { buildPortableBackupFile } = await import('@/core/portable/portableFormat');
  const timestamp = '2026-10-17T12:00:00.000Z';
  const file = buildPortableBackupFile({
    exportedAt: timestamp,
    appVersion: '1.0.0',
    platform: 'web',
    ownerFingerprint: null,
    rowsByEntity: {
      todos: [
        {
          id: 'todo_1792195200000_abcdefgh',
          title: 'Untouched',
          completed: 0,
          priority: 'normal',
          sort_order: 0,
          created_at: timestamp,
          updated_at: timestamp,
          notes: null,
          due_date: null,
          recurrence: null,
          recurrence_id: null,
          deleted_at: null,
        },
      ],
      gamification_streak_freezes: [
        { id: '2026-10-17', date_key: '2026-10-18', saved_at: timestamp },
      ],
    },
    settings: {},
  });
  const { confirmPortableImport } = await import('@/core/portable/portableImport');
  expect(await confirmPortableImport({ file })).toMatchObject({
    status: 'blocked',
    reason: 'invalid',
    diagnostics: [expect.stringContaining('gamification_streak_freezes')],
  });
  expect(await countRows(db, 'todos')).toBe(0);
  expect(await readRewardHistory(db)).toEqual([[], [], [], []]);
  await db.closeAsync();
});

it('preserves reward-only local data when a portable import is blocked as nonempty', async () => {
  const db = await freshDatabase();
  await seedRewardHistory(db);
  const history = await readRewardHistory(db);
  const { buildPortableBackupFile } = await import('@/core/portable/portableFormat');
  const file = buildPortableBackupFile({
    exportedAt: '2026-10-17T12:00:00.000Z',
    appVersion: '1.0.0',
    platform: 'web',
    ownerFingerprint: null,
    rowsByEntity: {},
    settings: {},
  });
  const { confirmPortableImport } = await import('@/core/portable/portableImport');
  expect(await confirmPortableImport({ file })).toMatchObject({
    status: 'blocked',
    reason: 'local_data_present',
  });
  expect(await readRewardHistory(db)).toEqual(history);
  await db.closeAsync();
});

it('preserves trainingWeightUnit: lb across portable export and import even without a body-weight goal', async () => {
  const sourceDb = await freshDatabase();
  const sourceWorkout = await import('@/features/workout/workout.data');
  await sourceWorkout.saveWorkoutPreferences({
    effortScale: 'rir',
    goalWeight: null,
    workoutReminder: null,
    trainingWeightUnit: 'lb',
  });
  const exported = await exportSourceDevice(sourceDb);
  await sourceDb.closeAsync();

  const targetDb = await freshDatabase();
  try {
    const { preparePortableImport, confirmPortableImport } =
      await import('@/core/portable/portableImport');
    const outcome = await preparePortableImport({
      fileName: exported.fileName,
      text: exported.json,
    });
    expect(outcome.status).toBe('ready');
    if (outcome.status !== 'ready') return;
    expect((await confirmPortableImport({ file: outcome.file })).status).toBe('restored');
    const targetWorkout = await import('@/features/workout/workout.data');
    expect(await targetWorkout.getWorkoutPreferences()).toEqual({
      effortScale: 'rir',
      goalWeight: null,
      workoutReminder: null,
      trainingWeightUnit: 'lb',
    });
  } finally {
    await targetDb.closeAsync();
  }
});

it('imports a historical V5 portable backup with a frozen V5 settings checksum cleanly', async () => {
  const db = await freshDatabase();
  try {
    const { buildPortableBackupFile, computePortablePayloadChecksum } =
      await import('@/core/portable/portableFormat');
    const { canonicalizeSettingsPayload } = await import('@/core/backup/backupSettings');
    const v5Settings = {
      calorieGoal: { calories: 2100, protein: 140, carbs: 220, fats: 70 },
      pomodoroSettings: null,
      theme: { mode: 'dark', slots: null },
      macroTargets: null,
      pomodoroPresets: null,
      workoutRestSeconds: null,
      notificationPreferences: null,
      workoutPreferences: {
        effortScale: 'rpe' as const,
        goalWeight: { value: 78, unit: 'kg' as const },
        workoutReminder: null,
      },
    };
    const file = buildPortableBackupFile({
      exportedAt: '2026-10-17T12:00:00.000Z',
      appVersion: '1.0.0',
      platform: 'web',
      ownerFingerprint: null,
      rowsByEntity: {},
      settings: v5Settings,
    });
    file.integrity.settings = {
      version: 5,
      checksum: canonicalizeSettingsPayload(v5Settings, { settingsVersion: 5 }),
    };
    file.integrity.payloadChecksum = computePortablePayloadChecksum(file, { settingsVersion: 5 });

    const { preparePortableImport, confirmPortableImport } =
      await import('@/core/portable/portableImport');
    const prepared = await preparePortableImport({
      fileName: 'legacy-v5.json',
      text: JSON.stringify(file),
    });
    expect(prepared.status).toBe('ready');
    if (prepared.status !== 'ready') return;
    expect((await confirmPortableImport({ file: prepared.file })).status).toBe('restored');
    const workout = await import('@/features/workout/workout.data');
    expect(await workout.getWorkoutPreferences()).toEqual({
      effortScale: 'rpe',
      goalWeight: { value: 78, unit: 'kg' },
      workoutReminder: null,
      trainingWeightUnit: 'kg',
    });
  } finally {
    await db.closeAsync();
  }
});
