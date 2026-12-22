import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaveLinkedActionRuleForSourceInput } from '@/core/linked-actions/linkedActions.types';
import type { FedPlant } from '@/reboot/progression/taskConservatory';
import type { useDayFinish } from '@/reboot/screens/useDayFinish';
import { freshDatabase, type TestDatabase } from './helpers/db';
import { saveHabitRules, saveTodoRules } from './helpers/linkedActionRules';
import { mountRebootStore, type RebootStoreHost } from './helpers/rebootStoreHost';

/** What saves say and what Passport keeps, over the real store and the real database. */
const mocks = vi.hoisted(() => ({
  messages: [] as string[],
  storage: new Map<string, string>(),
  generation: 0,
  listeners: new Set<() => void>(),
}));

vi.mock('react-native', () => ({
  Platform: { OS: 'ios', select: (obj: Record<string, unknown>) => obj['ios'] ?? obj['default'] },
  AppState: { currentState: 'active', addEventListener: () => ({ remove: () => {} }) },
}));
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => mocks.storage.get(key) ?? null,
    setItem: async (key: string, value: string) => void mocks.storage.set(key, value),
    removeItem: async (key: string) => void mocks.storage.delete(key),
  },
}));
vi.mock('@/core/providers/appBootstrapContext', () => ({
  useAppBootstrapState: () => ({ authBootstrapReady: true, accountState: { hasUserData: true } }),
}));
vi.mock('@/core/providers/inAppNoticeContext', () => ({
  useInAppNotices: () => ({ showNotice: () => {} }),
}));
vi.mock('@/core/providers/dayRolloverContext', async (importActual) => {
  const { useSyncExternalStore } = await vi.importActual<typeof import('react')>('react');
  const subscribe = (listener: () => void) => {
    mocks.listeners.add(listener);
    return () => mocks.listeners.delete(listener);
  };
  return {
    ...(await importActual<object>()),
    useDayRolloverGeneration: () => useSyncExternalStore(subscribe, () => mocks.generation),
  };
});
vi.mock('@/features/gamification/gamificationContext', () => {
  const value = { snapshot: null, recordAction: () => {}, refresh: async () => {} };
  return { useGamification: () => value };
});
vi.mock('@/reboot/theme', () => ({ useWorldTheme: () => ({ palette: {} }) }));
vi.mock('@/reboot/screens/DailyList', () => ({ FinishedArt: () => null }));
vi.mock('@/reboot/rebootFxContext', () => {
  const say = (kind: string) => (message: { title: string; subtitle?: string }) =>
    mocks.messages.push(`${kind}: ${message.title} | ${message.subtitle}`);
  const value = {
    playSound: () => {},
    showError: (title: string) => mocks.messages.push(`error: ${title}`),
    triggerBurst: say('message'),
    triggerMilestone: say('full'),
  };
  return { useRebootFX: () => value };
});

const CELEBRATED_KEY = 'superhabits.v3.celebratedDay';
const HABIT_READ = /^SELECT \* FROM habits\s+WHERE deleted_at IS NULL\s+ORDER BY/;
const TODO_READ = /^SELECT \* FROM todos\s+WHERE deleted_at IS NULL\s+ORDER BY/;

let db: TestDatabase;
let store: RebootStoreHost;
let day: ReturnType<typeof useDayFinish>;
/** Matching reads wait until `release` is called. */
let heldRead: { sql: RegExp; gate: Promise<void>; release: () => void } | null;

function holdReads(sql: RegExp) {
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  heldRead = { sql, gate, release };
}

async function mount() {
  const { useDayFinish: useDay } = await import('@/reboot/screens/useDayFinish');
  store = await mountRebootStore({
    use: (data) => {
      day = useDay(data);
    },
  });
  // From here React draws in its own time, as it does in the app: a save can end before the
  // lists that show it are on screen.
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false);
}

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const todo = (title: string) => store.data().todos.find((item) => item.title === title)!;
const habit = (name: string) => store.data().habits.find((item) => item.name === name)!;
/** Focus takes a few frames to settle in the app. */
const onSaved = () => pause(20);
const check = (name: string) => day.checkIn(habit(name), onSaved);
const tick = (title: string) =>
  day.toggleTask(todo(title), {
    quiet: true,
    onSaved,
    describe: (plant: FedPlant) => ({
      moment: 'complete',
      title: `${title} done`,
      subtitle: `Step ${plant.growthStep}`,
      color: '',
      sound: 'pop',
      spark: false,
    }),
  });
const said = (text: RegExp) => mocks.messages.filter((message) => text.test(message));

const addHabit = async (name: string) =>
  (await import('@/features/habits/habits.data')).addHabit(name, 1);
const addTodo = async (title: string) =>
  (await import('@/features/todos/todos.data')).addTodo({ title });
async function addFinishedTasks(count: number) {
  for (let i = 0; i < count; i += 1) {
    await db.runAsync(
      `UPDATE todos SET completed = 1, completed_at = '2026-01-01T00:00:00.000Z' WHERE id = ?`,
      [await addTodo(`Old ${i}`)],
    );
  }
}

const completes = (
  triggerType: 'todo.completed' | 'habit.completed_for_day',
  entityId: string,
): SaveLinkedActionRuleForSourceInput[] => [
  {
    triggerType,
    target: {
      feature: 'todos',
      entityType: 'todo',
      entityId,
      effect: { kind: 'binary', type: 'todo.complete' },
    },
  },
];
const checksIn = (entityId: string): SaveLinkedActionRuleForSourceInput[] => [
  {
    triggerType: 'todo.completed',
    target: {
      feature: 'habits',
      entityType: 'habit',
      entityId,
      effect: {
        kind: 'progress',
        type: 'habit.increment',
        amount: 1,
        dateStrategy: 'source_date',
      },
    },
  },
];

beforeEach(async () => {
  mocks.messages.length = 0;
  mocks.storage.clear();
  mocks.generation = 0;
  heldRead = null;
  db = await freshDatabase();
  const getAll = db.getAllAsync.bind(db);
  db.getAllAsync = async <T>(sql: string, params?: readonly unknown[]) => {
    if (heldRead?.sql.test(sql.trim())) await heldRead.gate;
    return getAll<T>(sql, params);
  };
});

afterEach(async () => {
  heldRead?.release();
  await pause(20);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  await store.unmount();
  await db.closeAsync();
  vi.useRealTimers();
});

describe('a save that finishes another item through a link', () => {
  it('announces the plant when the linked task takes the total past 20', async () => {
    await addFinishedTasks(19);
    const linked = await addTodo('Linked');
    await saveTodoRules(await addTodo('Pressed'), completes('todo.completed', linked));
    await addTodo('Open');
    await addTodo('Later');
    await mount();
    await tick('Pressed');
    expect(said(/Matured!/)).toEqual([expect.stringContaining('Plant #1 reached 20/20')]);
    await tick('Later');
    expect(said(/Matured!/)).toHaveLength(1);
  });

  it('announces the plant when a habit finishes the 20th task', async () => {
    await addFinishedTasks(19);
    const linked = await addTodo('Linked');
    await addTodo('Open');
    await saveHabitRules(await addHabit('Read'), completes('habit.completed_for_day', linked));
    await mount();
    await check('Read');
    expect(said(/Matured!/)).toEqual([expect.stringContaining('added to your Passport')]);
    await tick('Open');
    expect(said(/Matured!/)).toHaveLength(1);
  });

  it.each([
    ['habit', TODO_READ],
    ['task', HABIT_READ],
  ])('counts nothing as left when the last %s finishes the other', async (last, slowRead) => {
    const habitId = await addHabit('Read');
    const todoId = await addTodo('Return the book');
    if (last === 'habit') {
      await saveHabitRules(habitId, completes('habit.completed_for_day', todoId));
    } else {
      await saveTodoRules(todoId, checksIn(habitId));
    }
    await mount();
    holdReads(slowRead);
    const save = last === 'habit' ? check('Read') : tick('Return the book');
    await pause(100);
    heldRead!.release();
    await save;
    expect(said(/left/)).toEqual([]);
    expect(said(/All done today!/)).toHaveLength(1);
  });
});

it('a last check-in saved across midnight leaves the new day its own celebration', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 23, 23, 59, 59) });
  await addHabit('Read');
  await mount();
  holdReads(HABIT_READ);
  const save = check('Read');
  await pause(50);
  vi.setSystemTime(new Date(2026, 11, 24, 0, 0, 1));
  mocks.generation = 1;
  mocks.listeners.forEach((listener) => listener());
  await pause(50);
  heldRead!.release();
  await save;
  await pause(50);
  expect(store.data().todayKey).toBe('2026-12-24');
  expect(mocks.storage.get(CELEBRATED_KEY)).toBe('2026-12-23');
  expect(said(/^full/)).toHaveLength(1);

  await check('Read');
  expect(mocks.storage.get(CELEBRATED_KEY)).toBe('2026-12-24');
  expect(said(/^full/)).toHaveLength(2);
});

describe('what Passport keeps', () => {
  it('a monument chosen during a festival, once the day has ended', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 24, 12) });
    await addHabit('Read');
    await mount();
    await store.data().selectTodayMonumentOverride('clock_tower');
    await pause(20);
    await check('Read');
    const collected = () => store.data().almanacCollection.byMonumentId;
    expect(collected().clock_tower.unlocked).toBe(true);

    vi.setSystemTime(new Date(2026, 11, 25, 12));
    mocks.generation = 1;
    mocks.listeners.forEach((listener) => listener());
    await pause(100);
    expect(store.data().todayKey).toBe('2026-12-25');
    expect(collected().clock_tower.lastEarnedDate).toBe('2026-12-24');
    expect(collected().fest_christmas_day.unlocked).toBe(true);
    const { readSealedMonumentStamps } = await import('@/features/gamification/almanacLedger.data');
    const sealed = await readSealedMonumentStamps();
    expect(sealed.map((stamp) => `${stamp.monumentId}@${stamp.dateKey}`).sort()).toEqual([
      'clock_tower@2026-12-24',
      'fest_christmas_day@2026-12-24',
    ]);
  });

  it('the species each plant was grown as, whatever seed is chosen later', async () => {
    const add = (from: number, count: number) =>
      db.runAsync(
        `WITH RECURSIVE n(i) AS (SELECT ? UNION ALL SELECT i + 1 FROM n WHERE i < ?)
         INSERT INTO todos (id, title, completed, completed_at, created_at, updated_at)
         SELECT 'todo_' || i, 'Old', 1, printf('2026-01-01T00:%02d:%02d.000Z', i / 60, i % 60),
                '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z' FROM n`,
        [from, from + count - 1],
      );
    await add(0, 480);
    await addTodo('First');
    await addTodo('Second');
    await mount();
    const plants = () => store.data().taskConservatory;
    const grown = () => plants().matureSpecimens.slice(24);
    await store.data().selectPreferredNextSpecies('sakura');
    await pause(20);
    await tick('First');
    await add(480, 19);
    await store.data().refreshAll();
    await pause(50);
    expect(grown().map((plant) => plant.speciesId)).toEqual(['sakura']);

    await store.data().selectPreferredNextSpecies('baobab');
    await pause(20);
    await tick('Second');
    await add(499, 19);
    await store.data().refreshAll();
    await pause(50);
    expect(grown().map((plant) => plant.speciesId)).toEqual(['sakura', 'baobab']);
  });

  it('days with only a meal for four weeks, with nutrition still showing seven', async () => {
    const { addCalorieEntry } = await import('@/features/calories/calories.data');
    const { addLocalDays, toDateKey } = await import('@/lib/time');
    for (const daysAgo of [0, 6, 7, 27, 28]) {
      await addCalorieEntry({
        foodName: 'Rice',
        calories: 200,
        protein: 4,
        carbs: 44,
        fats: 1,
        fiber: 1,
        mealType: 'lunch',
        consumedOn: addLocalDays(toDateKey(), -daysAgo),
      });
    }
    await mount();
    const { mosaic28, caloriesLast7Days } = store.data();
    const active = mosaic28.flatMap((cell, index) => (cell.intensity > 0 ? [27 - index] : []));
    expect(active).toEqual([27, 7, 6, 0]);
    expect(caloriesLast7Days.map((cell) => cell.calories)).toEqual([200, 0, 0, 0, 0, 0, 200]);
  });
});
