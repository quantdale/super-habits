import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { freshDatabase, type TestDatabase } from './helpers/db';
import { saveHabitRules, saveTodoRules } from './helpers/linkedActionRules';
import { mountRebootStore, type RebootStoreHost } from './helpers/rebootStoreHost';

const mocks = vi.hoisted(() => ({
  recordAction: vi.fn(),
  showNotice: vi.fn(),
}));

vi.mock('react-native', () => ({
  Platform: { OS: 'ios', select: (obj: Record<string, unknown>) => obj['ios'] ?? obj['default'] },
  AppState: { currentState: 'active', addEventListener: () => ({ remove: () => {} }) },
}));
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async () => null),
    setItem: vi.fn(async () => undefined),
    removeItem: vi.fn(async () => undefined),
  },
}));
vi.mock('@/core/providers/appBootstrapContext', () => ({
  useAppBootstrapState: () => ({ authBootstrapReady: true, accountState: { hasUserData: true } }),
}));
vi.mock('@/core/providers/inAppNoticeContext', () => ({
  useInAppNotices: () => ({ showNotice: mocks.showNotice }),
}));
vi.mock('@/features/gamification/gamificationContext', () => {
  const value = { snapshot: null, recordAction: mocks.recordAction, refresh: async () => {} };
  return { useGamification: () => value };
});
vi.mock('@/reboot/rebootFxContext', () => {
  const value = { playSound: () => {}, showError: () => {}, triggerMilestone: () => {} };
  return { useRebootFX: () => value };
});

let db: TestDatabase;
let store: RebootStoreHost | null;
let failRead: { sql: RegExp; times: number } | null;
let failWrite: { sql: RegExp; skip: number } | null;
/** Matching reads wait until `release` is called. */
let heldRead: { sql: RegExp; gate: Promise<void>; release: () => void } | null;

const HABIT_READ = /^SELECT \* FROM habits\s+WHERE deleted_at IS NULL\s+ORDER BY/;
const TODO_READ = /^SELECT \* FROM todos\s+WHERE deleted_at IS NULL\s+ORDER BY/;
const ROUTINE_READ = /^SELECT \* FROM workout_routines\s+WHERE deleted_at IS NULL/;
const MEAL_READ = /FROM calorie_entries/;
const SAVED = /^Your change was saved, but the list could not be refreshed \(.+\)\. Tap Retry/;

/** Every matching read fails from now on, unless `times` limits it. */
function failReads(sql: RegExp, times = Number.POSITIVE_INFINITY) {
  failRead = { sql, times };
}

function holdReads(sql: RegExp) {
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  heldRead = { sql, gate, release };
}

async function count(sql: string): Promise<number> {
  return (await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${sql}`))!.n;
}

async function mount(): Promise<RebootStoreHost> {
  store = await mountRebootStore();
  return store;
}

beforeEach(async () => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  store = null;
  failRead = null;
  failWrite = null;
  heldRead = null;
  db = await freshDatabase();
  const getAll = db.getAllAsync.bind(db);
  db.getAllAsync = async <T>(sql: string, params?: readonly unknown[]) => {
    if (failRead && failRead.times > 0 && failRead.sql.test(sql.trim())) {
      failRead.times -= 1;
      throw new Error('injected read failure');
    }
    if (heldRead?.sql.test(sql.trim())) await heldRead.gate;
    return getAll<T>(sql, params);
  };
  const run = db.runAsync.bind(db);
  db.runAsync = async (sql, params) => {
    if (failWrite?.sql.test(sql.trim())) {
      if (failWrite.skip === 0) throw new Error('injected write failure');
      failWrite.skip -= 1;
    }
    return run(sql, params);
  };
});

afterEach(async () => {
  failRead = null;
  failWrite = null;
  heldRead?.release();
  await store?.unmount();
  await db.closeAsync();
  vi.restoreAllMocks();
});

const habitInput = {
  name: 'Read',
  targetPerDay: 1,
  category: 'anytime',
  icon: 'menu-book',
  color: '#3282F6',
} as const;

describe('linked changes reach every list', () => {
  it('ticking a linked task updates the habit count, and un-ticking takes it back', async () => {
    const { addHabit } = await import('@/features/habits/habits.data');
    const { addTodo } = await import('@/features/todos/todos.data');
    const habitId = await addHabit('Read', 3);
    const todoId = await addTodo({ title: 'Chapter one' });
    await saveTodoRules(todoId, [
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
    const { data, run, waitFor } = await mount();
    const todo = () => data().todos.find((item) => item.id === todoId)!;

    await run(() => data().flipTodo(todo()));
    await waitFor(() => data().todayHabitCounts[habitId] === 1);
    expect(todo().completed).toBe(1);
    expect(mocks.recordAction.mock.calls).toEqual([['todo', todoId]]);
    expect(await count(`linked_action_executions WHERE status = 'applied'`)).toBe(1);

    await run(() => data().flipTodo(todo()));
    await waitFor(() => !data().todayHabitCounts[habitId]);
    expect(todo().completed).toBe(0);
    expect(await count('habit_completions')).toBe(0);
    expect(data().loadError).toBeNull();
    expect(data().loading).toBe(false);
  });

  it('checking in a linked habit ticks the task', async () => {
    const { addHabit } = await import('@/features/habits/habits.data');
    const { addTodo } = await import('@/features/todos/todos.data');
    const habitId = await addHabit('Read', 1);
    const todoId = await addTodo({ title: 'Return the book' });
    await saveHabitRules(habitId, [
      {
        triggerType: 'habit.completed_for_day',
        target: {
          feature: 'todos',
          entityType: 'todo',
          entityId: todoId,
          effect: { kind: 'binary', type: 'todo.complete' },
        },
      },
    ]);
    const { data, run, waitFor } = await mount();

    await run(() => data().popHabit(data().habits[0]));
    await waitFor(() => data().todos[0]?.completed === 1);
    expect(data().todayHabitCounts[habitId]).toBe(1);
  });

  it('a change saved while everything reloads does not cancel the rest of the reload', async () => {
    const { data, run } = await mount();
    const { addHabit } = await import('@/features/habits/habits.data');
    await addHabit('Added elsewhere', 1);
    holdReads(HABIT_READ);
    let refresh = Promise.resolve();
    await run(async () => {
      refresh = data().refreshAll();
      await data().createTodo({ title: 'Quick', priority: 'normal' });
    });
    heldRead!.release();
    await run(() => refresh);
    expect(data().todos).toHaveLength(1);
    expect(data().habits).toHaveLength(1);
  });

  it('a change saved during the first load does not leave the app loading', async () => {
    holdReads(HABIT_READ);
    store = await mountRebootStore({ untilLoaded: false });
    const { data, run, waitFor } = store;
    await run(() => data().createTodo({ title: 'Quick', priority: 'normal' }));
    expect(data().loading).toBe(true);
    heldRead!.release();
    await waitFor(() => !data().loading);
    expect(data().todos).toHaveLength(1);
  });

  it('a list that failed to load keeps its error when another list refreshes', async () => {
    const { data, run } = await mount();
    failReads(HABIT_READ);
    await run(() => data().refreshAll());
    expect(data().loadError).toMatch(/could not be loaded \(habits\)/);
    await run(() => data().createTodo({ title: 'Still works', priority: 'normal' }));
    expect(data().loadError).toMatch(/could not be loaded \(habits\)/);
    failRead = null;
    await run(() => data().refreshAll());
    expect(data().loadError).toBeNull();
  });
});

describe('a saved change whose list cannot refresh', () => {
  it('creates a task once and says it was saved', async () => {
    const { data, run } = await mount();
    failReads(TODO_READ);
    await run(() => data().createTodo({ title: 'Once', priority: 'normal' }));
    expect(await count('todos')).toBe(1);
    expect(data().loadError).toMatch(SAVED);

    failRead = null;
    await run(() => data().refreshAll());
    expect(data().loadError).toBeNull();
    expect(data().todos.map((todo) => todo.title)).toEqual(['Once']);
  });

  it('recovers quietly when the second read works', async () => {
    const { data, run } = await mount();
    failReads(TODO_READ, 1);
    await run(() => data().createTodo({ title: 'Once', priority: 'normal' }));
    expect(data().todos).toHaveLength(1);
    expect(data().loadError).toBeNull();
  });

  it('shows ticking, un-ticking and deleting a task, with one reward', async () => {
    const { addTodo } = await import('@/features/todos/todos.data');
    const id = await addTodo({ title: 'Post letter' });
    const { data, run } = await mount();
    failReads(TODO_READ);
    expect(await run(() => data().flipTodo(data().todos[0]))).toBe(true);
    expect(data().todos[0].completed).toBe(1);
    expect(data().todosDoneToday).toBe(1);
    expect(mocks.recordAction.mock.calls).toEqual([['todo', id]]);
    expect(await run(() => data().flipTodo(data().todos[0]))).toBe(false);
    expect(data().todos[0]).toMatchObject({ completed: 0, completed_at: null });
    await run(() => data().deleteTodoById(id));
    expect(data().todos).toEqual([]);
    expect(data().loadError).toMatch(SAVED);
  });

  it('keeps a saved task order', async () => {
    const { addTodo } = await import('@/features/todos/todos.data');
    const first = await addTodo({ title: 'First' });
    const second = await addTodo({ title: 'Second' });
    const { data, run } = await mount();
    failReads(TODO_READ);
    await run(() => data().reorderTodos([second, first]));
    expect(data().todos.map((todo) => todo.id)).toEqual([second, first]);
    expect(data().loadError).toMatch(SAVED);
  });

  it('shows habit check-in, undo and removal, and creates each habit once', async () => {
    const { data, run } = await mount();
    const id = await run(() => data().createHabit(habitInput));
    const habit = data().habits[0];
    failReads(HABIT_READ);
    const result = await run(() => data().popHabit(habit));
    expect(result).toEqual({ nextCount: 1, justFinished: true, applied: true });
    expect(data().todayHabitCounts[id]).toBe(1);
    expect(mocks.recordAction.mock.calls).toEqual([['habit', id]]);
    await run(() => data().unpopHabit(habit));
    expect(data().todayHabitCounts[id]).toBeUndefined();
    await run(() => data().removeHabitById(id));
    expect(data().habits).toEqual([]);

    await run(() => data().createHabit(habitInput));
    await run(() => data().createHabitsBatch([habitInput, habitInput]));
    expect(await count('habits WHERE deleted_at IS NULL')).toBe(3);
    expect(data().loadError).toMatch(SAVED);
  });

  it('logs and removes a meal once', async () => {
    const { data, run } = await mount();
    const meal = { foodName: 'Soup', calories: 200, protein: 5, carbs: 20, fats: 4 };
    failReads(MEAL_READ);
    await run(() => data().logMeal({ ...meal, mealType: 'lunch' }));
    expect(await count('calorie_entries')).toBe(1);
    expect(mocks.recordAction.mock.calls).toEqual([['nutrition', data().todayKey]]);
    expect(data().loadError).toMatch(SAVED);

    failRead = null;
    await run(() => data().refreshAll());
    expect(data().caloriesToday).toBe(200);
    failReads(MEAL_READ);
    await run(() => data().removeMeal(data().calorieEntries[0].id));
    expect(data().calorieEntries).toEqual([]);
    expect(data().caloriesLast7Days[6].calories).toBe(0);
    expect(data().loadError).toMatch(SAVED);
  });

  it('creates, removes and finishes a routine once', async () => {
    const { data, run } = await mount();
    const input = { name: 'Push', description: '', exercises: ['Barbell Bench Press'] };
    await run(() => data().createRoutineWithExercises(input));
    const routine = data().routines[0];
    failReads(ROUTINE_READ);
    await run(() =>
      data().completeWorkout({
        routine,
        durationSeconds: 60,
        startedAtIso: new Date(Date.now() - 60_000).toISOString(),
        completedSetsByExercise: { [routine.exercises[0].id]: 1 },
      }),
    );
    expect(await count('workout_logs')).toBe(1);
    expect(mocks.recordAction).toHaveBeenCalledTimes(1);
    await run(() => data().removeRoutineById(routine.id));
    expect(data().routines).toEqual([]);
    await run(() => data().createRoutineWithExercises(input));
    expect(await count('workout_routines WHERE deleted_at IS NULL')).toBe(1);
    expect(data().loadError).toMatch(SAVED);
  });
});

describe('a write that fails still rejects', () => {
  const habits = ['One', 'Two', 'Three'].map((name) => ({ ...habitInput, name }));

  it('takes back a habit batch that failed part way, so a retry adds each once', async () => {
    const { data, run } = await mount();
    failWrite = { sql: /^INSERT INTO habits/, skip: 2 };
    await expect(run(() => data().createHabitsBatch(habits))).rejects.toThrow('injected write');
    expect(data().habits).toEqual([]);
    failWrite = null;
    await run(() => data().createHabitsBatch(habits));
    expect(await count('habits WHERE deleted_at IS NULL')).toBe(3);
    expect(data().habits).toHaveLength(3);
  });

  it('says so when part of a failed batch could not be taken back', async () => {
    const { data, run } = await mount();
    failWrite = { sql: /^(INSERT INTO habits|UPDATE habits SET deleted_at)/, skip: 2 };
    await expect(run(() => data().createHabitsBatch(habits))).rejects.toThrow(
      'Only 2 of 3 habits were added.',
    );
    expect(data().habits).toHaveLength(2);
  });

  it('writes a routine whole or not at all', async () => {
    const { data, run } = await mount();
    const input = { name: 'Push', description: '', exercises: ['Bench Press', 'Push-Ups'] };
    failWrite = {
      sql: /^(INSERT INTO routine_exercises|UPDATE workout_routines SET deleted_at)/,
      skip: 1,
    };
    await expect(run(() => data().createRoutineWithExercises(input))).rejects.toThrow();
    expect(await count('workout_routines WHERE deleted_at IS NULL')).toBe(0);
    expect(await count('routine_exercises WHERE deleted_at IS NULL')).toBe(0);
    failWrite = null;
    await run(() => data().createRoutineWithExercises(input));
    expect(data().routines).toHaveLength(1);
    expect(data().routines[0].exercises.map((ex) => [ex.name, ex.modality])).toEqual([
      ['Bench Press', 'weighted_strength'],
      ['Push-Ups', 'bodyweight'],
    ]);
  });

  it('installs a set of routines whole or not at all', async () => {
    const { data, run } = await mount();
    const inputs = ['A', 'B'].map((name) => ({ name, description: '', exercises: ['Squat'] }));
    failWrite = { sql: /^INSERT INTO workout_routines/, skip: 1 };
    await expect(run(() => data().createRoutinesBatch(inputs))).rejects.toThrow();
    expect(await count('workout_routines WHERE deleted_at IS NULL')).toBe(0);
    failWrite = null;
    expect(await run(() => data().createRoutinesBatch(inputs))).toBe(2);
    expect(data().routines).toHaveLength(2);
  });

  it('rejects a task, a tick and a reorder, and keeps the list as it was', async () => {
    const { addTodo } = await import('@/features/todos/todos.data');
    const first = await addTodo({ title: 'First' });
    const second = await addTodo({ title: 'Second' });
    const { data, run } = await mount();
    const before = data().todos;
    failWrite = { sql: /^(INSERT INTO|UPDATE) todos/, skip: 0 };
    await expect(
      run(() => data().createTodo({ title: 'No', priority: 'normal' })),
    ).rejects.toThrow();
    await expect(run(() => data().flipTodo(data().todos[0]))).rejects.toThrow();
    await expect(run(() => data().reorderTodos([second, first]))).rejects.toThrow();
    expect(data().todos).toEqual(before);
    expect(mocks.recordAction).not.toHaveBeenCalled();
    expect(data().loadError).toBeNull();
  });
});

describe('workout weight unit', () => {
  it.each([
    ['kg', 'lb'],
    ['lb', 'kg'],
  ] as const)(
    'a session started in %s stays in it after Settings changes to %s',
    async (from, to) => {
      const { getWorkoutPreferences, saveWorkoutPreferences } =
        await import('@/features/workout/workout.data');
      const { emitSectionRefresh } = await import('@/core/notifications/sectionRefreshBus');
      const setUnit = async (unit: 'kg' | 'lb') => {
        await saveWorkoutPreferences({
          ...(await getWorkoutPreferences()),
          trainingWeightUnit: unit,
        });
        emitSectionRefresh(['workout']);
      };
      await setUnit(from);
      const { data, session, run, waitFor } = await mount();
      await run(() =>
        data().createRoutineWithExercises({
          name: 'Mixed',
          description: '',
          exercises: ['Barbell Bench Press', 'Push-Ups', 'Forearm Plank'],
        }),
      );
      const finish = async () => {
        const routine = session().activeRoutine!;
        await run(() =>
          data().completeWorkout({
            routine,
            durationSeconds: 60,
            startedAtIso: new Date(session().workoutStartedAtMs!).toISOString(),
            completedSetsByExercise: Object.fromEntries(
              routine.exercises.map((ex) => [ex.id, session().workoutLiveSets[ex.id].length]),
            ),
            setsByExercise: session().workoutLiveSets,
          }),
        );
        await run(() => session().cancelWorkoutSession());
      };

      await run(() => session().startWorkoutSession(data().routines[0]));
      const bench = data().routines[0].exercises[0].id;
      await run(() => session().updateWorkoutSetField(bench, 2, 'weight', 2.5));
      await run(() => setUnit(to));
      await waitFor(() => data().workoutWeightUnit === to);
      expect(session().workoutSessionUnit).toBe(from);
      await run(() => session().addWorkoutSetRow(bench));
      await finish();
      expect(session().workoutSessionUnit).toBe(to);

      const rows = (exercise: string) =>
        db.getAllAsync(
          `SELECT s.weight, s.weight_unit FROM workout_session_sets s
           JOIN workout_session_exercises e ON e.id = s.session_exercise_id
           WHERE e.exercise_name = ? ORDER BY s.rowid`,
          [exercise],
        );
      const saved = [20, 20, 22.5, 22.5].map((weight) => ({ weight, weight_unit: from }));
      expect(await rows('Barbell Bench Press')).toEqual(saved);
      // Sets without a load store neither a weight nor a unit.
      for (const name of ['Push-Ups', 'Forearm Plank']) {
        expect(await rows(name)).toEqual(Array(3).fill({ weight: null, weight_unit: null }));
      }

      // The next session uses the new setting, and the earlier rows are untouched.
      await new Promise((resolve) => setTimeout(resolve, 5));
      await run(() => session().startWorkoutSession(data().routines[0]));
      await finish();
      expect(await rows('Barbell Bench Press')).toEqual([
        ...saved,
        ...Array(3).fill({ weight: 20, weight_unit: to }),
      ]);
    },
  );
});
