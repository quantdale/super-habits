import AsyncStorage from '@react-native-async-storage/async-storage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { freshDatabase, type TestDatabase } from './helpers/db';
import { saveHabitRules, saveTodoRules } from './helpers/linkedActionRules';
import { mountRebootStore, type RebootStoreHost } from './helpers/rebootStoreHost';

const mocks = vi.hoisted(() => ({
  recordAction: vi.fn(),
  showNotice: vi.fn(),
  water: new Map<string, string>(),
}));

vi.mock('react-native', () => ({
  Platform: { OS: 'ios', select: (obj: Record<string, unknown>) => obj['ios'] ?? obj['default'] },
  AppState: { currentState: 'active', addEventListener: () => ({ remove: () => {} }) },
}));
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => mocks.water.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => void mocks.water.set(key, value)),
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
const MEAL_READ = /FROM calorie_entries[\s\S]*ORDER BY/;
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
  mocks.water.clear();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  store = null;
  failRead = null;
  failWrite = null;
  heldRead = null;
  db = await freshDatabase();
  const getAll = db.getAllAsync.bind(db);
  const beforeRead = async (sql: string) => {
    if (failRead && failRead.times > 0 && failRead.sql.test(sql)) {
      failRead.times -= 1;
      throw new Error('injected read failure');
    }
    if (heldRead?.sql.test(sql)) await heldRead.gate;
  };
  db.getAllAsync = async <T>(sql: string, params?: readonly unknown[]) => {
    await beforeRead(sql.trim());
    return getAll<T>(sql, params);
  };
  const getFirst = db.getFirstAsync.bind(db);
  db.getFirstAsync = async <T>(sql: string, params?: readonly unknown[]) => {
    await beforeRead(`${sql.trim()} ${String(params)}`);
    return getFirst<T>(sql, params);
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
  vi.useRealTimers();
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

describe('a change made while something else is loading', () => {
  const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

  it('saves finishing after midnight do not bring yesterday back', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 6, 1, 23, 59, 59) });
    const { addHabit } = await import('@/features/habits/habits.data');
    const habitId = await addHabit('Read', 3);
    mocks.water.set('superhabits.water.2026-07-01', '5');
    const { data, run, newDay } = await mount();
    expect(data().waterCups).toBe(5);
    const refreshYesterday = data().refreshAll;
    const meal = { foodName: 'Soup', calories: 200, protein: 5, carbs: 20, fats: 4 };

    holdReads(/^INSERT INTO saved_meals/);
    let saves: Promise<unknown> = Promise.resolve();
    await run(async () => {
      saves = Promise.all([
        data().logMeal({ ...meal, mealType: 'snack' }),
        data().popHabit(data().habits[0]),
      ]);
      await settle();
    });
    vi.setSystemTime(new Date(2026, 6, 2, 0, 0, 1));
    await newDay();
    expect(data().todayKey).toBe('2026-07-02');
    heldRead!.release();
    await run(() => saves);
    expect(await count(`calorie_entries WHERE consumed_on = '2026-07-01'`)).toBe(1);
    expect(await count(`habit_completions WHERE date_key = '2026-07-01'`)).toBe(1);
    expect(data().caloriesToday).toBe(0);
    expect(data().todayHabitCounts[habitId]).toBeUndefined();

    // Nor does a full reload that was handed out before midnight.
    await run(() => refreshYesterday());
    expect(data().caloriesToday).toBe(0);
    expect(data().waterCups).toBe(0);
  });

  it('a monument chosen during a refresh survives the next choice', async () => {
    const { addHabit } = await import('@/features/habits/habits.data');
    const { readConservatoryPrefs } = await import('@/features/gamification/almanacLedger.data');
    await addHabit('Read', 1);
    const { data, run } = await mount();
    const chosen = { [data().todayKey]: 'eiffel' };
    holdReads(/FROM habit_completions/);
    let refresh: Promise<unknown> = Promise.resolve();
    await run(async () => {
      refresh = data().refreshAll();
      await settle();
      await data().selectTodayMonumentOverride('eiffel' as never);
    });
    heldRead!.release();
    await run(() => refresh);
    expect(data().conservatoryPrefs.festivalOverrideByDate).toEqual(chosen);
    await run(() => data().selectPreferredNextSpecies('sunflower'));
    expect((await readConservatoryPrefs()).festivalOverrideByDate).toEqual(chosen);
  });

  it('a failed read does not erase monument and seed choices or sealed monuments', async () => {
    const ledger = await import('@/features/gamification/almanacLedger.data');
    const chosen = { '2026-01-02': 'eiffel' };
    await ledger.saveConservatoryPrefs({ festivalOverrideByDate: chosen });
    await ledger.saveSealedMonumentStamps([
      {
        monumentId: 'eiffel',
        dateKey: '2026-01-02',
        year: 2026,
        isFestival: false,
        completionRatio: 1,
        embellishmentTier: 0,
        earnedAt: '2026-01-02T20:00:00.000Z',
      },
    ]);
    const { data, run } = await mount();
    failReads(/^SELECT value FROM app_meta .*(conservatory|almanac)/i);
    await run(() => data().refreshAll());
    expect(data().conservatoryPrefs.festivalOverrideByDate).toEqual(chosen);
    expect(data().sealedMonumentStamps).toHaveLength(1);
    failRead = null;
    await run(() => data().selectPreferredNextSpecies('sunflower'));
    expect((await ledger.readConservatoryPrefs()).festivalOverrideByDate).toEqual(chosen);
    expect(await ledger.readSealedMonumentStamps()).toHaveLength(1);
  });

  describe('when the first read of the conservatory choices fails', () => {
    const PREFS_READ = /^SELECT value FROM app_meta .*conservatory/i;
    const chosen = { festivalOverrideByDate: { '2026-01-02': 'eiffel' } };

    it.each([
      {
        choice: 'seed',
        choose: () => store!.data().selectPreferredNextSpecies('sunflower'),
        saved: () => ({ ...chosen, preferredNextSpeciesId: 'sunflower' }),
      },
      {
        choice: 'monument',
        choose: () => store!.data().selectTodayMonumentOverride('clock_tower'),
        saved: () => ({
          festivalOverrideByDate: {
            ...chosen.festivalOverrideByDate,
            [store!.data().todayKey]: 'clock_tower',
          },
        }),
      },
    ])('choosing a $choice keeps the stored ones', async ({ choose, saved }) => {
      const ledger = await import('@/features/gamification/almanacLedger.data');
      await ledger.saveConservatoryPrefs(chosen);
      failReads(PREFS_READ);
      const { run } = await mount();
      await expect(run(choose)).rejects.toThrow('injected read failure');
      failRead = null;
      expect(await ledger.readConservatoryPrefs()).toEqual(chosen);
      await run(choose);
      expect(await ledger.readConservatoryPrefs()).toEqual(saved());
    });

    it('the species of a plant past the first 24 is recorded only after a later read', async () => {
      const ledger = await import('@/features/gamification/almanacLedger.data');
      const stored = { ...chosen, preferredNextSpeciesId: 'sakura' };
      await ledger.saveConservatoryPrefs(stored);
      await db.runAsync(
        `WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < 479)
         INSERT INTO todos (id, title, completed, completed_at, created_at, updated_at)
         SELECT 'todo_' || i, 'Old', 1, '2026-01-01T00:00:00.000Z',
                '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z' FROM n`,
      );
      failReads(PREFS_READ);
      const { data, run, waitFor } = await mount();
      await run(() => data().refreshAll());
      expect(data().taskConservatory.activePlant.plantNumber).toBe(25);
      failRead = null;
      expect(await ledger.readConservatoryPrefs()).toEqual(stored);

      await run(() => data().refreshAll());
      await waitFor(() => data().conservatoryPrefs.speciesByPlantNumber !== undefined);
      expect(await ledger.readConservatoryPrefs()).toEqual({
        ...stored,
        speciesByPlantNumber: { 25: 'sakura' },
      });
    });
  });

  describe('conservatory choices made at the same moment', () => {
    const stored = async () =>
      (await import('@/features/gamification/almanacLedger.data')).readConservatoryPrefs();

    it('a seed and a monument are both kept', async () => {
      const { data, run } = await mount();
      await run(() =>
        Promise.all([
          data().selectPreferredNextSpecies('sunflower'),
          data().selectTodayMonumentOverride('clock_tower'),
        ]),
      );
      const expected = {
        preferredNextSpeciesId: 'sunflower',
        festivalOverrideByDate: { [data().todayKey]: 'clock_tower' },
      };
      expect(await stored()).toEqual(expected);
      expect(data().conservatoryPrefs).toEqual(expected);
    });

    it('a seed is what a new plant grows as when its first task follows at once', async () => {
      const { addTodo } = await import('@/features/todos/todos.data');
      await db.runAsync(
        `WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i + 1 FROM n WHERE i < 499)
         INSERT INTO todos (id, title, completed, completed_at, created_at, updated_at)
         SELECT 'todo_' || i, 'Old', 1, '2026-01-01T00:00:00.000Z',
                '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z' FROM n`,
      );
      const todoId = await addTodo({ title: 'First one' });
      const { data, run, waitFor } = await mount();
      await waitFor(() => data().conservatoryPrefs.speciesByPlantNumber?.[26] !== undefined);
      const plant = () => data().taskConservatory.activePlant;
      expect(plant().speciesId).not.toBe('baobab');
      await run(() =>
        Promise.all([
          data().selectPreferredNextSpecies('baobab'),
          data().flipTodo(data().todos.find((todo) => todo.id === todoId)!),
        ]),
      );
      await run(() => new Promise((resolve) => setTimeout(resolve, 50)));
      expect(plant()).toMatchObject({ plantNumber: 26, growthStep: 1, speciesId: 'baobab' });
      expect((await stored()).speciesByPlantNumber?.[26]).toBe('baobab');
    });

    it('one that cannot be saved is reported, and the next is saved without it', async () => {
      const { data, run } = await mount();
      vi.spyOn(db, 'runAsync').mockRejectedValueOnce(new Error('injected write failure'));
      const [seed, monument] = await run(() =>
        Promise.allSettled([
          data().selectPreferredNextSpecies('sunflower'),
          data().selectTodayMonumentOverride('clock_tower'),
        ]),
      );
      expect([seed.status, monument.status]).toEqual(['rejected', 'fulfilled']);
      const expected = { festivalOverrideByDate: { [data().todayKey]: 'clock_tower' } };
      expect(await stored()).toEqual(expected);
      expect(data().conservatoryPrefs).toEqual(expected);
    });
  });

  it('monuments of past days are sealed only once the stored ones have been read', async () => {
    const ledger = await import('@/features/gamification/almanacLedger.data');
    const { addHabit, incrementHabit } = await import('@/features/habits/habits.data');
    const stamp = {
      monumentId: 'eiffel',
      dateKey: '2026-01-02',
      year: 2026,
      isFestival: false,
      completionRatio: 1,
      embellishmentTier: 0,
      earnedAt: '2026-01-02T20:00:00.000Z',
    } as const;
    await ledger.saveSealedMonumentStamps([stamp]);
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 6, 1, 12) });
    await incrementHabit(await addHabit('Read', 1));
    vi.setSystemTime(new Date(2026, 6, 2, 12));
    failReads(/^SELECT value FROM app_meta .*almanac/i);
    const { data, run, waitFor } = await mount();
    // The day is worth sealing: only the unread stamps hold it back.
    await waitFor(() =>
      Object.values(data().almanacCollection.byMonumentId).some((entry) => entry.unlocked),
    );
    await run(() => data().refreshAll());
    failRead = null;
    expect(await ledger.readSealedMonumentStamps()).toEqual([stamp]);

    await run(() => data().refreshAll());
    await waitFor(() => data().sealedMonumentStamps.length > 1);
    const days = (await ledger.readSealedMonumentStamps()).map((sealed) => sealed.dateKey);
    expect(days).toEqual(expect.arrayContaining(['2026-01-02', '2026-07-01']));
  });

  it('a cup of water added during a refresh is kept, and a new day starts at zero', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 6, 1, 23, 59, 59) });
    mocks.water.set('superhabits.water.2026-07-01', '3');
    const { data, run, newDay } = await mount();
    /** Holds the next stored count on its way back, as slow native storage does. */
    const holdWater = () => {
      let release = () => {};
      vi.mocked(AsyncStorage.getItem).mockImplementationOnce(async (key) => {
        const value = mocks.water.get(key) ?? null;
        await new Promise<void>((resolve) => {
          release = resolve;
        });
        return value;
      });
      return () => release();
    };

    let release = holdWater();
    let refresh = Promise.resolve();
    await run(async () => {
      refresh = data().refreshAll();
      await settle();
      data().addWaterCup();
    });
    release();
    await run(() => refresh);
    expect(data().waterCups).toBe(4);

    release = holdWater();
    vi.setSystemTime(new Date(2026, 6, 2, 0, 0, 1));
    await newDay();
    await run(() => data().addWaterCup());
    release();
    await run(settle);
    expect(data().waterCups).toBe(1);
    expect(Object.fromEntries(mocks.water)).toEqual({
      'superhabits.water.2026-07-01': '4',
      'superhabits.water.2026-07-02': '1',
    });
  });

  it('an undo pressed while the list refreshes is saved, and one press counts once', async () => {
    const { addTodo } = await import('@/features/todos/todos.data');
    const id = await addTodo({ title: 'Post letter' });
    const { data, run } = await mount();
    const drawn = data().todos[0];
    const stored = () =>
      db.getFirstAsync<{ completed: number }>('SELECT completed FROM todos WHERE id = ?', [id]);
    holdReads(TODO_READ);
    let first: Promise<unknown> = Promise.resolve();
    await run(async () => {
      first = data().flipTodo(drawn);
      // A second event before the write commits.
      expect(await data().flipTodo(drawn)).toBe(true);
      await settle();
    });
    expect(data().todos[0].completed).toBe(1);
    // A press on the row as it was drawn before the save does not undo or reward it again.
    expect(await run(() => data().flipTodo(drawn))).toBe(true);
    expect(await stored()).toEqual({ completed: 1 });
    expect(mocks.recordAction.mock.calls).toEqual([['todo', id]]);

    let undo: Promise<unknown> = Promise.resolve();
    await run(async () => {
      undo = data().flipTodo(data().todos[0]);
      await settle();
    });
    expect(data().todos[0].completed).toBe(0);
    expect(await stored()).toEqual({ completed: 0 });
    heldRead!.release();
    expect(await run(() => first)).toBe(true);
    expect(await run(() => undo)).toBe(false);
    expect(data().todos[0].completed).toBe(0);
    expect(mocks.recordAction).toHaveBeenCalledTimes(1);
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
    expect(result).toEqual({ nextCount: 1 });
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

describe('workout sessions', () => {
  const addRoutine = async ({ data, run }: RebootStoreHost) => {
    await run(() =>
      data().createRoutineWithExercises({
        name: 'Push',
        description: '',
        exercises: ['Bench Press'],
      }),
    );
    return data().routines[0];
  };

  it('a workout that was not saved is reported, and its session stays open', async () => {
    const host = await mount();
    const { data, session, run } = host;
    const routine = await addRoutine(host);
    const exerciseId = routine.exercises[0].id;
    await run(() => session().startWorkoutSession(routine));
    const { deleteRoutine } = await import('@/features/workout/workout.data');
    await deleteRoutine(routine.id);
    const failure = await run(() =>
      data()
        .completeWorkout({
          routine,
          durationSeconds: 60,
          completedSetsByExercise: { [exerciseId]: 1 },
          setsByExercise: session().workoutLiveSets,
        })
        .then(
          () => null,
          (err: unknown) => err,
        ),
    );
    const { getSaveFailureMessage } = await import('@/core/storage/storageSafety');
    expect(getSaveFailureMessage(failure, 'fallback')).toBe(
      'This routine no longer exists, so the workout was not saved.',
    );
    expect(await count('workout_logs')).toBe(0);
    expect(mocks.recordAction).not.toHaveBeenCalled();
    expect(session().activeRoutine?.id).toBe(routine.id);
    expect(session().workoutLiveSets[exerciseId]).toHaveLength(3);
  });

  it('says so when the weight unit cannot be read, instead of assuming kg', async () => {
    const { getWorkoutPreferences, saveWorkoutPreferences } =
      await import('@/features/workout/workout.data');
    await saveWorkoutPreferences({ ...(await getWorkoutPreferences()), trainingWeightUnit: 'lb' });
    failReads(/^SELECT value FROM app_meta .*workout_preferences/i);
    const { data, run } = await mount();
    expect(data().loadError).toMatch(/could not be loaded \(workout settings\)/);
    failRead = null;
    await run(() => data().refreshAll());
    expect(data().loadError).toBeNull();
    expect(data().workoutWeightUnit).toBe('lb');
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
