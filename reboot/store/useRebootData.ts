import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type {
  CalorieEntry,
  Habit,
  HabitCategory,
  HabitIcon,
  PomodoroSession,
  RoutineExercise,
  RoutineExerciseSet,
  Todo,
  TodoPriority,
  WorkoutLog,
  WorkoutModality,
  WorkoutRoutine,
} from '@/core/db/types';
import { addLocalDays, nowIso, toDateKey } from '@/lib/time';
import {
  addHabit,
  decrementHabit,
  deleteHabit,
  getAllHabitCompletions,
  getAllHabitCompletionsForRange,
  incrementHabit,
  listHabits,
  type HabitCompletionRow,
} from '@/features/habits/habits.data';
import {
  getHabitTargetForDate,
  isHabitActionableOn,
  shouldAwardHabitFastPath,
} from '@/features/habits/habits.domain';
import {
  addTodo,
  createRecurringInstances,
  getRecurringTodosByIds,
  listAllActiveTodosForRecurrence,
  listTodos,
  removeTodo,
  setTodoCompletionState,
  toggleTodo,
  updateTodoOrder,
} from '@/features/todos/todos.data';
import { findMissingRecurrenceIds } from '@/features/todos/todos.domain';
import {
  getPomodoroSettings,
  listPomodoroSessionsForDateRange,
  logPomodoroSession,
  recordStudioFocus,
} from '@/features/pomodoro/pomodoro.data';
import {
  computeFocusMinutesForDateKey,
  type StudioFocusLog,
  resolveAnchoredFocusSessionWindow,
} from '@/features/pomodoro/pomodoro.domain';
import {
  addExercise,
  addRoutine,
  addRoutinesWithExercises,
  deleteRoutine,
  listExercises,
  listRoutines,
  listSets,
  listWorkoutLogsForRange,
  logWorkoutSession,
  readTrainingWeightUnit,
} from '@/features/workout/workout.data';
import {
  addCalorieEntry,
  deleteCalorieEntry,
  getCalorieGoal,
  listCalorieEntries,
  listCalorieEntriesInRange,
  setCalorieGoal,
  type CalorieGoal,
} from '@/features/calories/calories.data';
import { useAppBootstrapState } from '@/core/providers/appBootstrapContext';
import { useDayRolloverGeneration } from '@/core/providers/dayRolloverContext';
import { subscribeToRewardRestore } from '@/core/backup/rewardRestoreSignal';
import { subscribeSectionRefresh } from '@/core/notifications/sectionRefreshBus';
import { useInAppNotices } from '@/core/providers/inAppNoticeContext';
import { useGamification } from '@/features/gamification/gamificationContext';
import { runGamificationHousekeeping } from '@/features/gamification/gamification.data';
import type { savedServing } from '@/reboot/nutrition/mealLogging';
import { levelFromXp } from '@/features/gamification/gamification.domain';
import { useForegroundRefresh } from '@/lib/useForegroundRefresh';
import {
  validateExerciseName,
  validateHabit,
  validateRoutineName,
  validateTodo,
} from '@/lib/validation';
import { inferExerciseModality } from '@/reboot/workout/exerciseLibrary';
import {
  readConservatoryPrefs,
  readSealedMonumentStamps,
  saveConservatoryPrefs,
  saveSealedMonumentStamps,
  type ConservatoryUserPrefs,
  type MonumentStampRecord,
} from '@/features/gamification/almanacLedger.data';
import type { MonumentId } from '@/reboot/progression/almanacCatalog';
import {
  buildAlmanacCollection,
  computeTodayAlmanacState,
  deriveHistoricalMonumentStamps,
  type AlmanacCollectionSummary,
  type TodayAlmanacState,
} from '@/reboot/progression/almanacEngine';
import {
  PLANT_SPECIES_BY_ID,
  getSpeciesForPlantNumber,
  type PlantSpeciesId,
} from '@/reboot/progression/botanicalCatalog';
import {
  TOTAL_SPECIES_COUNT,
  computeTaskConservatoryState,
  type TaskConservatoryState,
} from '@/reboot/progression/taskConservatory';

export type RoutineExerciseWithSets = RoutineExercise & {
  sets: RoutineExerciseSet[];
};

export type RoutineWithExercises = WorkoutRoutine & {
  exercises: RoutineExerciseWithSets[];
};

export type DailyCalorieSummary = {
  dateKey: string;
  label: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
};

export type LoggedArenaSet = {
  setNumber: number;
  weight: number | null;
  reps: number | null;
  durationSeconds?: number | null;
  weightUnit?: 'kg' | 'lb' | null;
  completed: boolean;
};

export type RebootDataContextValue = {
  loading: boolean;
  loadError: string | null;
  seeding: boolean;
  todayKey: string;
  habits: Habit[];
  dueHabits: Habit[];
  restDayHabits: Habit[];
  habitCompletions: HabitCompletionRow[];
  todayHabitCounts: Record<string, number>;
  todos: Todo[];
  pomodoroSessions: PomodoroSession[];
  pomodoroDefaultMinutes: number;
  workoutDefaultRestSeconds: number;
  workoutWeightUnit: 'kg' | 'lb';
  routines: RoutineWithExercises[];
  workoutLogs: WorkoutLog[];
  calorieEntries: CalorieEntry[];
  caloriesLast7Days: DailyCalorieSummary[];
  calorieGoal: CalorieGoal;
  energyScore: number;
  habitsDoneToday: number;
  todosDoneToday: number;
  focusMinutesToday: number;
  caloriesToday: number;
  proteinToday: number;
  carbsToday: number;
  fatsToday: number;
  waterCups: number;
  addWaterCup: () => void;
  removeWaterCup: () => void;
  workoutsThisWeek: number;
  xpTotal: number;
  level: number;
  levelProgress: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  streakDays: number;
  mosaic28: { dateKey: string; intensity: number }[];
  almanacToday: TodayAlmanacState;
  almanacCollection: AlmanacCollectionSummary;
  taskConservatory: TaskConservatoryState;
  sealedMonumentStamps: MonumentStampRecord[];
  conservatoryPrefs: ConservatoryUserPrefs;
  selectTodayMonumentOverride: (monumentId: MonumentId | null) => Promise<void>;
  selectPreferredNextSpecies: (speciesId: PlantSpeciesId | null) => Promise<void>;
  isEmptyWorkspace: boolean;
  refreshAll: () => Promise<void>;
  popHabit: (habit: Habit) => Promise<{ nextCount: number }>;
  unpopHabit: (habit: Habit) => Promise<void>;
  createHabit: (input: {
    name: string;
    targetPerDay: number;
    category: HabitCategory;
    icon: HabitIcon;
    color: string;
    unit?: string;
  }) => Promise<string>;
  createHabitsBatch: (
    inputs: {
      name: string;
      targetPerDay: number;
      category: HabitCategory;
      icon: HabitIcon;
      color: string;
      unit?: string;
    }[],
  ) => Promise<number>;
  removeHabitById: (habitId: string) => Promise<void>;
  createTodo: (input: { title: string; priority: TodoPriority; notes?: string }) => Promise<void>;
  flipTodo: (todo: Todo) => Promise<boolean>;
  deleteTodoById: (id: string) => Promise<void>;
  reorderTodos: (orderedIds: string[]) => Promise<void>;
  logFocusMinutes: (input: StudioFocusLog) => Promise<number>;
  createRoutineWithExercises: (input: {
    name: string;
    description: string;
    goalTag?: string;
    exercises: string[];
  }) => Promise<void>;
  createRoutinesBatch: (
    inputs: {
      name: string;
      description: string;
      goalTag?: string;
      exercises: string[];
    }[],
  ) => Promise<number>;
  removeRoutineById: (id: string) => Promise<void>;
  completeWorkout: (input: {
    routine: RoutineWithExercises;
    durationSeconds: number;
    startedAtIso?: string;
    completedSetsByExercise: Record<string, number>;
    setsByExercise?: Record<string, LoggedArenaSet[]>;
  }) => Promise<void>;
  logMeal: (input: {
    foodName: string;
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    fiber?: number;
    mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
    /** The meal to remember when it differs from the entry, such as one serving of several. */
    savedMeal?: ReturnType<typeof savedServing>;
  }) => Promise<void>;
  removeMeal: (id: string) => Promise<void>;
  updateCalorieTarget: (targetCalories: number) => Promise<void>;
  seedPlaygroundData: () => Promise<void>;
};

const RebootDataContext = createContext<RebootDataContextValue | null>(null);

const DATA_SLICES = ['habits', 'todos', 'focus', 'workouts', 'nutrition'] as const;
type DataSlice = (typeof DATA_SLICES)[number];
/** What a slice could not read, in the user's words, and whether a save was waiting on it. */
type SliceFailure = { names: string[]; afterSave: boolean };
type SliceFailures = Partial<Record<DataSlice, SliceFailure>>;

function describeSliceFailures(failures: SliceFailures): string | null {
  const found = Object.values(failures);
  if (found.length === 0) return null;
  const names = found.flatMap((failure) => failure.names).join(', ');
  return found.some((failure) => failure.afterSave)
    ? `Your change was saved, but the list could not be refreshed (${names}). Tap Retry to refresh.`
    : `Some local data could not be loaded (${names}). Tap Retry to refresh.`;
}

/** Applies a finished read, or adds its name to `failed`. */
function applyRead<T>(
  result: PromiseSettledResult<T>,
  name: string,
  failed: string[],
  apply: (value: T) => void,
): void {
  if (result.status === 'fulfilled') {
    apply(result.value);
    return;
  }
  console.warn(`[reboot] failed to load ${name}:`, result.reason);
  failed.push(name);
}

function safeReadWebStorage(key: string): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeWriteWaterStorage(key: string, value: number): void {
  const raw = String(value);
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(key, raw);
    } catch {
      // Ignore storage quota or private-mode errors (S07).
    }
    return;
  }
  void AsyncStorage.setItem(key, raw).catch(() => undefined);
}

function setWebTodosReorderPending(pending: boolean): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  if (pending) {
    document.documentElement.dataset.todosReorderPending = 'true';
  } else {
    delete document.documentElement.dataset.todosReorderPending;
  }
}

function todoCompletionLocalDateKey(todo: Todo): string | null {
  if (todo.completed !== 1) return null;
  if (todo.completed_at) {
    const parsed = new Date(todo.completed_at);
    if (!Number.isNaN(parsed.getTime())) {
      return toDateKey(parsed);
    }
  }
  return todo.due_date ?? null;
}

function safeTimestampDateKey(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return toDateKey(parsed);
}

function mergePastDayMonumentStamps(
  existingSealed: readonly MonumentStampRecord[],
  derivedHistorical: readonly MonumentStampRecord[],
  todayKey: string,
): { merged: MonumentStampRecord[]; changed: boolean; signature: string } {
  const byKey = new Map<string, MonumentStampRecord>();
  for (const stamp of existingSealed) {
    const key = `${stamp.monumentId}::${stamp.dateKey}`;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, stamp);
    } else if (
      stamp.embellishmentTier > prev.embellishmentTier ||
      stamp.completionRatio > prev.completionRatio
    ) {
      byKey.set(key, {
        ...prev,
        completionRatio: Math.max(prev.completionRatio, stamp.completionRatio),
        embellishmentTier: Math.max(prev.embellishmentTier, stamp.embellishmentTier),
      });
    }
  }

  let changed = false;
  for (const stamp of derivedHistorical) {
    // Never seal todayKey — today stays live in almanacToday so undos retract cleanly.
    if (stamp.dateKey >= todayKey) continue;
    const key = `${stamp.monumentId}::${stamp.dateKey}`;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, stamp);
      changed = true;
    } else if (stamp.embellishmentTier > prev.embellishmentTier) {
      byKey.set(key, {
        ...prev,
        completionRatio: Math.max(prev.completionRatio, stamp.completionRatio),
        embellishmentTier: Math.max(prev.embellishmentTier, stamp.embellishmentTier),
      });
      changed = true;
    }
  }

  if (!changed) {
    return { merged: existingSealed as MonumentStampRecord[], changed: false, signature: '' };
  }

  const merged = [...byKey.values()].sort((a, b) => {
    if (a.dateKey !== b.dateKey) return a.dateKey < b.dateKey ? -1 : 1;
    if (a.monumentId !== b.monumentId) return a.monumentId < b.monumentId ? -1 : 1;
    return 0;
  });

  const signature = merged
    .map((s) => `${s.monumentId}:${s.dateKey}:${s.embellishmentTier}`)
    .join('|');

  return { merged, changed: true, signature };
}

export function RebootDataProvider({ children }: { children: React.ReactNode }) {
  const { authBootstrapReady, accountState } = useAppBootstrapState();
  const dayGeneration = useDayRolloverGeneration();
  const gamification = useGamification();
  const { showNotice } = useInAppNotices();

  const [loading, setLoading] = useState(true);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [sliceFailures, setSliceFailures] = useState<SliceFailures>({});
  const loadError = generalError ?? describeSliceFailures(sliceFailures);
  const [seeding, setSeeding] = useState(false);

  const [allHabits, setAllHabits] = useState<Habit[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitCompletions, setHabitCompletions] = useState<HabitCompletionRow[]>([]);
  const [allHabitCompletions, setAllHabitCompletions] = useState<HabitCompletionRow[]>([]);
  const [sealedMonumentStamps, setSealedMonumentStamps] = useState<MonumentStampRecord[]>([]);
  const [sealedStampsLoaded, setSealedStampsLoaded] = useState(false);
  const [conservatoryPrefsLoaded, setConservatoryPrefsLoaded] = useState(false);
  const [conservatoryPrefs, setConservatoryPrefs] = useState<ConservatoryUserPrefs>({});
  const [todos, setTodos] = useState<Todo[]>([]);
  const [pomodoroSessions, setPomodoroSessions] = useState<PomodoroSession[]>([]);
  const [pomodoroDefaultMinutes, setPomodoroDefaultMinutes] = useState(25);
  const workoutDefaultRestSeconds = 60;
  const [workoutWeightUnit, setWorkoutWeightUnit] = useState<'kg' | 'lb'>('kg');
  const [routines, setRoutines] = useState<RoutineWithExercises[]>([]);
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLog[]>([]);
  const [calorieEntries, setCalorieEntries] = useState<CalorieEntry[]>([]);
  const [calorieEntriesWeek, setCalorieEntriesWeek] = useState<CalorieEntry[]>([]);
  const [calorieGoal, setCalorieGoalState] = useState<CalorieGoal>({
    calories: 2150,
    protein: 140,
    carbs: 220,
    fats: 70,
  });

  // eslint-disable-next-line react-hooks/exhaustive-deps -- dayGeneration intentionally re-anchors todayKey at local midnight (P07).
  const todayKey = useMemo(() => toDateKey(), [dayGeneration]);

  const [waterCups, setWaterCups] = useState<number>(() => {
    const saved = safeReadWebStorage(`superhabits.water.${toDateKey()}`);
    const parsed = saved ? parseInt(saved, 10) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  });

  const waterCupsRef = useRef(waterCups);
  const waterKeyRef = useRef(`superhabits.water.${todayKey}`);
  useEffect(() => {
    waterCupsRef.current = waterCups;
  }, [waterCups]);

  const refreshSeqRef = useRef(0);
  // One counter per slice: only a newer read of the same slice may discard a result.
  const sliceSeqRef = useRef<Record<DataSlice, number>>({
    habits: 0,
    todos: 0,
    focus: 0,
    workouts: 0,
    nutrition: 0,
  });
  const habitHistoryReadRef = useRef<Promise<void>>(Promise.resolve());
  const lastRecurrenceDateRef = useRef<string | null>(null);
  const flipTodoInFlightRef = useRef(new Set<string>());
  const flippedTodosRef = useRef(new WeakSet<Todo>());
  const reorderTodosQueueRef = useRef<Promise<void>>(Promise.resolve());
  const reorderTodosSeqRef = useRef(0);
  const reorderTodosPendingRef = useRef(0);
  const conservatoryPrefsQueueRef = useRef<Promise<void>>(Promise.resolve());
  const conservatoryPrefsSavesRef = useRef(0);
  const lastSealedSignatureRef = useRef<string | null>(null);

  const addWaterCup = useCallback(() => {
    const next = Math.min(20, waterCupsRef.current + 1);
    waterCupsRef.current = next;
    setWaterCups(next);
    safeWriteWaterStorage(`superhabits.water.${todayKey}`, next);
  }, [todayKey]);

  const removeWaterCup = useCallback(() => {
    const next = Math.max(0, waterCupsRef.current - 1);
    waterCupsRef.current = next;
    setWaterCups(next);
    safeWriteWaterStorage(`superhabits.water.${todayKey}`, next);
  }, [todayKey]);

  const ensureDailyTodoRollover = useCallback(async (currentTodayKey: string) => {
    if (lastRecurrenceDateRef.current === currentTodayKey) return;
    try {
      const allTodos = await listAllActiveTodosForRecurrence();
      const missingIds = findMissingRecurrenceIds(allTodos, currentTodayKey);
      if (missingIds.length > 0) {
        const templates = await getRecurringTodosByIds(missingIds);
        await createRecurringInstances(
          templates.flatMap((template) => {
            const recurrenceId = template.recurrence_id;
            if (!recurrenceId) return [];
            return [
              {
                title: template.title,
                notes: template.notes,
                priority: template.priority,
                recurrenceId,
                dueDate: currentTodayKey,
              },
            ];
          }),
        );
      }
      lastRecurrenceDateRef.current = currentTodayKey;
    } catch (err) {
      console.warn('[reboot] daily todo recurrence rollover failed:', err);
    }
  }, []);

  const loadRoutinesWithExercisesAndSets = useCallback(async (): Promise<{
    routines: RoutineWithExercises[];
    hadError: boolean;
  }> => {
    const loadedRoutines = await listRoutines();
    let hadError = false;
    const settledRoutines = await Promise.allSettled(
      loadedRoutines.map(async (routine) => {
        const exercises = await listExercises(routine.id);
        const settledExercises = await Promise.allSettled(
          exercises.map(async (ex) => ({
            ...ex,
            sets: await listSets(ex.id),
          })),
        );
        const exercisesWithSets: RoutineExerciseWithSets[] = settledExercises.map((res, idx) => {
          if (res.status === 'fulfilled') return res.value;
          hadError = true;
          return { ...exercises[idx], sets: [] };
        });
        return { ...routine, exercises: exercisesWithSets };
      }),
    );
    const out: RoutineWithExercises[] = [];
    settledRoutines.forEach((res, idx) => {
      if (res.status === 'fulfilled') {
        out.push(res.value);
      } else {
        hadError = true;
        out.push({ ...loadedRoutines[idx], exercises: [] });
      }
    });
    return { routines: out, hadError };
  }, []);

  const patchHabitCompletionCount = useCallback(
    (habitId: string, dateKey: string, nextCount: number) => {
      const apply = (prevRows: HabitCompletionRow[]): HabitCompletionRow[] => {
        const filtered = prevRows.filter(
          (row) => !(row.habit_id === habitId && row.date_key === dateKey),
        );
        if (nextCount <= 0) return filtered;
        return [...filtered, { habit_id: habitId, date_key: dateKey, count: nextCount }];
      };
      setHabitCompletions(apply);
      setAllHabitCompletions(apply);
    },
    [],
  );

  // Slice loaders (S11): a single-domain change reads only its own slice. Each
  // resolves to the names it could not read, or null when a newer read of the
  // same slice has taken over. They never reject.
  const loadHabits = useCallback(async (): Promise<string[] | null> => {
    const seq = ++sliceSeqRef.current.habits;
    const isCurrent = () => seq === sliceSeqRef.current.habits;
    const prefsSaves = conservatoryPrefsSavesRef.current;
    const historyRead = getAllHabitCompletions();
    // Handled below, once the rows it belongs to have been applied.
    historyRead.catch(() => undefined);
    const [habitsRes, completionsRes, stampsRes, prefsRes] = await Promise.allSettled([
      listHabits(),
      getAllHabitCompletionsForRange(addLocalDays(todayKey, -89), todayKey),
      readSealedMonumentStamps(),
      readConservatoryPrefs(),
    ]);
    if (!isCurrent()) return null;
    const failed: string[] = [];
    applyRead(habitsRes, 'habits', failed, (rows) => {
      setAllHabits(rows);
      setHabits(rows.filter((h) => (h.status ?? 'active') === 'active'));
    });
    applyRead(completionsRes, 'habit history', failed, setHabitCompletions);
    // Almanac extras are not reported: the lists above are complete without them.
    applyRead(stampsRes, 'monument stamps', [], (stamps) => {
      setSealedMonumentStamps(stamps);
      setSealedStampsLoaded(true);
    });
    applyRead(prefsRes, 'conservatory prefs', [], (prefs) => {
      // A choice saved since this read started is newer, and the next choice builds on it.
      if (prefsSaves !== conservatoryPrefsSavesRef.current) return;
      setConservatoryPrefs(prefs);
      setConservatoryPrefsLoaded(true);
    });
    // Apply full-history completions once ready without blocking today's check-in / undo controls.
    habitHistoryReadRef.current = historyRead.then(
      (rows) => {
        if (isCurrent()) setAllHabitCompletions(rows);
      },
      (err) => console.warn('[reboot] full habit history refresh failed:', err),
    );
    return failed;
  }, [todayKey]);

  const loadTodos = useCallback(async (): Promise<string[] | null> => {
    const seq = ++sliceSeqRef.current.todos;
    await ensureDailyTodoRollover(todayKey);
    const [todosRes] = await Promise.allSettled([listTodos()]);
    if (seq !== sliceSeqRef.current.todos) return null;
    const failed: string[] = [];
    applyRead(todosRes, 'tasks', failed, setTodos);
    return failed;
  }, [todayKey, ensureDailyTodoRollover]);

  const loadFocus = useCallback(async (): Promise<string[] | null> => {
    const seq = ++sliceSeqRef.current.focus;
    const [sessionsRes, settingsRes] = await Promise.allSettled([
      listPomodoroSessionsForDateRange(addLocalDays(todayKey, -27), todayKey),
      getPomodoroSettings(),
    ]);
    if (seq !== sliceSeqRef.current.focus) return null;
    const failed: string[] = [];
    applyRead(sessionsRes, 'focus sessions', failed, setPomodoroSessions);
    applyRead(settingsRes, 'focus settings', [], (settings) =>
      setPomodoroDefaultMinutes(settings.focusMinutes),
    );
    return failed;
  }, [todayKey]);

  const loadWorkouts = useCallback(async (): Promise<string[] | null> => {
    const seq = ++sliceSeqRef.current.workouts;
    const [routinesRes, logsRes, unitRes] = await Promise.allSettled([
      loadRoutinesWithExercisesAndSets(),
      listWorkoutLogsForRange(addLocalDays(todayKey, -27), todayKey),
      readTrainingWeightUnit(),
    ]);
    if (seq !== sliceSeqRef.current.workouts) return null;
    const failed: string[] = [];
    applyRead(routinesRes, 'routines', failed, (loaded) => {
      setRoutines(loaded.routines);
      if (loaded.hadError) failed.push('some routine exercises');
    });
    applyRead(logsRes, 'workout history', failed, setWorkoutLogs);
    // Reported, because a session started now would record weights in the wrong unit.
    applyRead(unitRes, 'workout settings', failed, setWorkoutWeightUnit);
    return failed;
  }, [todayKey, loadRoutinesWithExercisesAndSets]);

  const loadNutrition = useCallback(async (): Promise<string[] | null> => {
    const seq = ++sliceSeqRef.current.nutrition;
    const [entriesRes, weekRes, goalRes] = await Promise.allSettled([
      listCalorieEntries(todayKey),
      // Four weeks for the rhythm map; the nutrition week picks its own seven days.
      listCalorieEntriesInRange(addLocalDays(todayKey, -27), todayKey),
      getCalorieGoal(),
    ]);
    if (seq !== sliceSeqRef.current.nutrition) return null;
    const failed: string[] = [];
    applyRead(entriesRes, 'meals', failed, setCalorieEntries);
    applyRead(weekRes, '7-day nutrition', failed, setCalorieEntriesWeek);
    applyRead(goalRes, 'nutrition goals', failed, setCalorieGoalState);
    return failed;
  }, [todayKey]);

  const loaders = useMemo<Record<DataSlice, () => Promise<string[] | null>>>(
    () => ({
      habits: loadHabits,
      todos: loadTodos,
      focus: loadFocus,
      workouts: loadWorkouts,
      nutrition: loadNutrition,
    }),
    [loadHabits, loadTodos, loadFocus, loadWorkouts, loadNutrition],
  );
  // A save can finish after midnight, so refreshes always read the day on screen
  // and not the day the caller started in.
  const currentRef = useRef({ todayKey, loaders });
  useEffect(() => {
    currentRef.current = { todayKey, loaders };
  }, [todayKey, loaders]);

  const reportSlice = useCallback((slice: DataSlice, names: string[], afterSave: boolean) => {
    setSliceFailures((prev) => {
      if (names.length > 0) return { ...prev, [slice]: { names, afterSave } };
      if (!prev[slice]) return prev;
      const next = { ...prev };
      delete next[slice];
      return next;
    });
  }, []);

  const refreshSlice = useCallback(
    async (slice: DataSlice) => {
      const failed = await currentRef.current.loaders[slice]();
      if (failed) reportSlice(slice, failed, false);
    },
    [reportSlice],
  );

  /**
   * Refreshes a slice whose change is already in SQLite. It never rejects: the save
   * succeeded, and reporting a failed read as a failed save invites a duplicate retry.
   */
  const refreshAfterSave = useCallback(
    async (slice: DataSlice) => {
      let failed = await currentRef.current.loaders[slice]();
      if (failed?.length) failed = await currentRef.current.loaders[slice]();
      if (failed) reportSlice(slice, failed, true);
    },
    [reportSlice],
  );

  const refreshAll = useCallback(async () => {
    const seq = ++refreshSeqRef.current;
    const loadWater = async () => {
      const key = `superhabits.water.${currentRef.current.todayKey}`;
      if (waterKeyRef.current !== key) {
        // Cups added before a new day's count arrives must not build on yesterday's.
        waterKeyRef.current = key;
        waterCupsRef.current = 0;
      }
      const before = waterCupsRef.current;
      const saved =
        Platform.OS === 'web'
          ? safeReadWebStorage(key)
          : await AsyncStorage.getItem(key).catch(() => null);
      // A cup changed since this read started is newer than its result.
      if (seq !== refreshSeqRef.current || before !== waterCupsRef.current) return;
      const cups = parseInt(saved ?? '0', 10);
      if (Number.isFinite(cups) && cups >= 0) {
        waterCupsRef.current = cups;
        setWaterCups(cups);
      }
    };
    let error: string | null = null;
    try {
      await Promise.all([...DATA_SLICES.map(refreshSlice), loadWater()]);
      await habitHistoryReadRef.current;
    } catch (err) {
      console.warn('[reboot] refreshAll error:', err);
      error = 'Unable to load your local workspace right now. Tap Retry to try again.';
    }
    // A newer full refresh settles these instead (P08).
    if (seq !== refreshSeqRef.current) return;
    setGeneralError(error);
    setLoading(false);
  }, [refreshSlice]);

  // Initial load + day rollover load
  useEffect(() => {
    if (!authBootstrapReady) return undefined;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void refreshAll();
    });
    return () => {
      cancelled = true;
    };
  }, [authBootstrapReady, refreshAll, todayKey]);

  // Refresh on foreground return (P07)
  useForegroundRefresh(
    useCallback(() => {
      if (!authBootstrapReady) return;
      void refreshAll();
    }, [authBootstrapReady, refreshAll]),
  );

  // Refresh immediately when portable or cloud restore completes (P07)
  useEffect(() => {
    if (!authBootstrapReady) return undefined;
    return subscribeToRewardRestore(() => {
      lastRecurrenceDateRef.current = null;
      lastSealedSignatureRef.current = null;
      void refreshAll();
    });
  }, [authBootstrapReady, refreshAll]);

  // Refresh when external flows (notifications, linked actions, Settings, assistant)
  // mutate underlying SQLite tables (P07).
  useEffect(() => {
    if (!authBootstrapReady) return undefined;
    // Today shows every section, so each broadcast includes it and reloads everything.
    return subscribeSectionRefresh(() => void refreshAll());
  }, [authBootstrapReady, refreshAll]);

  const todayHabitCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const row of habitCompletions) {
      if (row.date_key === todayKey) {
        map[row.habit_id] = row.count;
      }
    }
    return map;
  }, [habitCompletions, todayKey]);

  // Separate actionable (due today) habits from off-day habits (P18).
  const { dueHabits, restDayHabits } = useMemo(() => {
    const due: Habit[] = [];
    const rest: Habit[] = [];
    for (const h of habits) {
      const creationDateKey = safeTimestampDateKey(h.created_at) ?? undefined;
      if (
        isHabitActionableOn(
          h.rule_history,
          todayKey,
          h.target_per_day,
          creationDateKey,
          h.lifecycle_history,
        )
      ) {
        due.push(h);
      } else {
        rest.push(h);
      }
    }
    return { dueHabits: due, restDayHabits: rest };
  }, [habits, todayKey]);

  const habitsDoneToday = useMemo(
    () =>
      dueHabits.filter((h) => {
        const target = Math.max(
          1,
          getHabitTargetForDate(h.rule_history, todayKey, h.target_per_day),
        );
        return (todayHabitCounts[h.id] ?? 0) >= target;
      }).length,
    [dueHabits, todayHabitCounts, todayKey],
  );

  // Count only tasks actually completed today (P21), matching the 3D Monument.
  const todosDoneToday = useMemo(() => {
    let count = 0;
    for (const t of todos) {
      if (t.completed !== 1) continue;
      const dk = todoCompletionLocalDateKey(t);
      if (dk === todayKey) count += 1;
    }
    return count;
  }, [todos, todayKey]);

  const dueOpenTodosCount = useMemo(
    () => todos.filter((t) => t.completed === 0 && (!t.due_date || t.due_date <= todayKey)).length,
    [todos, todayKey],
  );

  // Bucket focus sessions by `started_at` (matching gamification.data.ts — P16).
  const focusMinutesToday = useMemo(
    () => computeFocusMinutesForDateKey(pomodoroSessions, todayKey),
    [pomodoroSessions, todayKey],
  );

  const { caloriesToday, proteinToday, carbsToday, fatsToday } = useMemo(() => {
    let cal = 0;
    let p = 0;
    let c = 0;
    let f = 0;
    for (const e of calorieEntries) {
      cal += e.calories;
      p += e.protein;
      c += e.carbs;
      f += e.fats;
    }
    return {
      caloriesToday: Math.round(cal),
      proteinToday: Math.round(p),
      carbsToday: Math.round(c),
      fatsToday: Math.round(f),
    };
  }, [calorieEntries]);

  const caloriesLast7Days = useMemo<DailyCalorieSummary[]>(() => {
    const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const byDate: Record<
      string,
      { calories: number; protein: number; carbs: number; fats: number }
    > = {};
    for (const e of calorieEntriesWeek) {
      const dk = e.consumed_on;
      if (!byDate[dk]) byDate[dk] = { calories: 0, protein: 0, carbs: 0, fats: 0 };
      byDate[dk].calories += e.calories;
      byDate[dk].protein += e.protein;
      byDate[dk].carbs += e.carbs;
      byDate[dk].fats += e.fats;
    }
    return Array.from({ length: 7 }, (_, i) => {
      const dk = addLocalDays(todayKey, i - 6);
      const dayIdx = new Date(`${dk}T12:00:00`).getDay();
      const row = byDate[dk];
      return {
        dateKey: dk,
        label: weekdays[dayIdx] ?? dk.slice(-2),
        calories: Math.round(row?.calories ?? 0),
        protein: Math.round(row?.protein ?? 0),
        carbs: Math.round(row?.carbs ?? 0),
        fats: Math.round(row?.fats ?? 0),
      };
    });
  }, [calorieEntriesWeek, todayKey]);

  const workoutsThisWeek = useMemo(() => {
    const weekAgo = addLocalDays(todayKey, -6);
    return workoutLogs.filter((l) => {
      const dk = safeTimestampDateKey(l.completed_at);
      return dk !== null && dk >= weekAgo;
    }).length;
  }, [workoutLogs, todayKey]);

  const energyScore = useMemo(() => {
    const habitRatio = dueHabits.length > 0 ? habitsDoneToday / dueHabits.length : 0;
    const dueTotalToday = dueOpenTodosCount + todosDoneToday;
    const todoRatio =
      dueTotalToday > 0 ? Math.min(1, todosDoneToday / Math.min(dueTotalToday, 4)) : 0;
    const focusRatio = Math.min(1, focusMinutesToday / Math.max(1, pomodoroDefaultMinutes));
    const goalKcal =
      Number.isFinite(calorieGoal?.calories) && calorieGoal.calories > 0
        ? calorieGoal.calories
        : 2150;
    // Respect valid stored calorie goals (500..6000) without flooring to 1200 (P25).
    const fuelRatio = calorieEntries.length > 0 ? Math.min(1, caloriesToday / goalKcal) : 0;
    const workoutBonus = workoutsThisWeek > 0 ? 0.12 : 0;

    // Include workoutsThisWeek in the empty check so workout-only days earn credit (P21).
    if (
      dueHabits.length === 0 &&
      dueTotalToday === 0 &&
      calorieEntries.length === 0 &&
      focusMinutesToday === 0 &&
      workoutsThisWeek === 0
    ) {
      return 0;
    }
    const raw =
      habitRatio * 0.45 + todoRatio * 0.25 + focusRatio * 0.15 + fuelRatio * 0.15 + workoutBonus;
    return Number.isFinite(raw) ? Math.min(100, Math.round(raw * 100)) : 0;
  }, [
    dueHabits.length,
    habitsDoneToday,
    dueOpenTodosCount,
    todosDoneToday,
    focusMinutesToday,
    pomodoroDefaultMinutes,
    calorieEntries.length,
    caloriesToday,
    calorieGoal?.calories,
    workoutsThisWeek,
  ]);

  // Include habits, workouts, focus sessions, completed tasks, and logged meals in mosaic28 (P28).
  const mosaic28 = useMemo(() => {
    const byDate: Record<string, number> = {};
    for (const row of habitCompletions) {
      if (row.count > 0) {
        byDate[row.date_key] = (byDate[row.date_key] ?? 0) + row.count;
      }
    }
    for (const w of workoutLogs) {
      const k = safeTimestampDateKey(w.completed_at);
      if (k) byDate[k] = (byDate[k] ?? 0) + 3;
    }
    for (const s of pomodoroSessions) {
      if (s.session_type === 'focus') {
        const k = safeTimestampDateKey(s.started_at);
        if (k) byDate[k] = (byDate[k] ?? 0) + 2;
      }
    }
    for (const t of todos) {
      const k = todoCompletionLocalDateKey(t);
      if (k) byDate[k] = (byDate[k] ?? 0) + 1;
    }
    for (const m of calorieEntriesWeek) {
      if (m.consumed_on) {
        byDate[m.consumed_on] = (byDate[m.consumed_on] ?? 0) + 1;
      }
    }
    return Array.from({ length: 28 }, (_, idx) => {
      const dk = addLocalDays(todayKey, idx - 27);
      return { dateKey: dk, intensity: Math.min(4, byDate[dk] ?? 0) };
    });
  }, [habitCompletions, workoutLogs, pomodoroSessions, todos, calorieEntriesWeek, todayKey]);

  // Durable ledger is the single source of truth for streak, XP, and level (P27, P28).
  const streakDays = gamification.snapshot?.streak?.current ?? 0;
  const xpTotal = gamification.snapshot?.totalXp ?? 0;
  const levelInfo = useMemo(() => levelFromXp(xpTotal), [xpTotal]);
  const level = levelInfo.level;
  const levelProgress = levelInfo.ratio;
  const xpIntoLevel = levelInfo.xpIntoLevel;
  const xpForNextLevel = levelInfo.xpForNextLevel;

  // Architectural Almanac (Habits) — live today state + lossless historical collection
  const todayMonumentOverride = conservatoryPrefs.festivalOverrideByDate?.[todayKey] ?? null;

  const almanacToday = useMemo(
    () =>
      computeTodayAlmanacState(
        allHabits,
        todayHabitCounts,
        todayKey,
        sealedMonumentStamps,
        todayMonumentOverride,
      ),
    [allHabits, todayHabitCounts, todayKey, sealedMonumentStamps, todayMonumentOverride],
  );

  const derivedHistoricalStamps = useMemo(
    () =>
      deriveHistoricalMonumentStamps(
        allHabits,
        allHabitCompletions,
        todayKey,
        conservatoryPrefs.festivalOverrideByDate,
      ),
    [allHabits, allHabitCompletions, todayKey, conservatoryPrefs.festivalOverrideByDate],
  );

  const almanacCollection = useMemo(
    () =>
      buildAlmanacCollection(derivedHistoricalStamps, sealedMonumentStamps, almanacToday, todayKey),
    [derivedHistoricalStamps, sealedMonumentStamps, almanacToday, todayKey],
  );

  // Automatic past-day stamp sealing (strictly dateKey < todayKey) for lossless durability.
  useEffect(() => {
    if (!authBootstrapReady || !sealedStampsLoaded) return undefined;
    const { merged, changed, signature } = mergePastDayMonumentStamps(
      sealedMonumentStamps,
      derivedHistoricalStamps,
      todayKey,
    );
    if (!changed || signature === lastSealedSignatureRef.current) return undefined;
    lastSealedSignatureRef.current = signature;

    let cancelled = false;
    void saveSealedMonumentStamps(merged)
      .then(() => {
        if (!cancelled) {
          setSealedMonumentStamps(merged);
        }
      })
      .catch((err) => {
        if (lastSealedSignatureRef.current === signature) {
          lastSealedSignatureRef.current = null;
        }
        console.warn('[reboot] failed to seal historical monument stamps:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [
    authBootstrapReady,
    sealedStampsLoaded,
    sealedMonumentStamps,
    derivedHistoricalStamps,
    todayKey,
  ]);

  // Living Botanical Conservatory (Tasks) — 20-task specimen progression
  const preferredNextSpeciesId: PlantSpeciesId | null =
    conservatoryPrefs.preferredNextSpeciesId &&
    conservatoryPrefs.preferredNextSpeciesId in PLANT_SPECIES_BY_ID
      ? (conservatoryPrefs.preferredNextSpeciesId as PlantSpeciesId)
      : null;

  const taskConservatory = useMemo(
    () =>
      computeTaskConservatoryState(
        todos,
        todayKey,
        preferredNextSpeciesId,
        conservatoryPrefs.speciesByPlantNumber,
      ),
    [todos, todayKey, preferredNextSpeciesId, conservatoryPrefs.speciesByPlantNumber],
  );

  // One at a time, each adding to what is stored, so no choice replaces another. A read or
  // save that fails rejects, writes nothing and lets the next one run.
  const changeConservatoryPrefs = useCallback(
    (change: (stored: ConservatoryUserPrefs) => ConservatoryUserPrefs) => {
      const save = conservatoryPrefsQueueRef.current.then(async () => {
        const nextPrefs = change(await readConservatoryPrefs());
        await saveConservatoryPrefs(nextPrefs);
        conservatoryPrefsSavesRef.current += 1;
        setConservatoryPrefs(nextPrefs);
        setConservatoryPrefsLoaded(true);
      });
      conservatoryPrefsQueueRef.current = save.catch(() => undefined);
      return save;
    },
    [],
  );

  // Records what each plant after the first 24 grows as, so a later choice cannot rename it.
  const { plantNumber, speciesId: plantSpeciesId, growthStep } = taskConservatory.activePlant;
  useEffect(() => {
    if (!conservatoryPrefsLoaded || plantNumber <= TOTAL_SPECIES_COUNT) return;
    if (conservatoryPrefs.speciesByPlantNumber?.[plantNumber] === plantSpeciesId) return;
    changeConservatoryPrefs((stored) => ({
      ...stored,
      speciesByPlantNumber: { ...stored.speciesByPlantNumber, [plantNumber]: plantSpeciesId },
    })).catch((err) => console.warn('[reboot] failed to record the plant species:', err));
  }, [
    changeConservatoryPrefs,
    conservatoryPrefs,
    conservatoryPrefsLoaded,
    plantNumber,
    plantSpeciesId,
  ]);

  const selectTodayMonumentOverride = useCallback(
    (monumentId: MonumentId | null) =>
      changeConservatoryPrefs((stored) => {
        const nextOverrides: Record<string, string> = {
          ...(stored.festivalOverrideByDate ?? {}),
        };
        if (monumentId === null) {
          delete nextOverrides[todayKey];
        } else {
          nextOverrides[todayKey] = monumentId;
        }
        const nextPrefs: ConservatoryUserPrefs = { ...stored };
        if (Object.keys(nextOverrides).length > 0) {
          nextPrefs.festivalOverrideByDate = nextOverrides;
        } else {
          delete nextPrefs.festivalOverrideByDate;
        }
        return nextPrefs;
      }),
    [changeConservatoryPrefs, todayKey],
  );

  const selectPreferredNextSpecies = useCallback(
    (speciesId: PlantSpeciesId | null) =>
      changeConservatoryPrefs((stored) => {
        const nextPrefs: ConservatoryUserPrefs = { ...stored, preferredNextSpeciesId: speciesId };
        // The plant now waiting takes the seed, even if its first task lands before this save.
        if (growthStep === 0 && plantNumber > TOTAL_SPECIES_COUNT) {
          nextPrefs.speciesByPlantNumber = {
            ...stored.speciesByPlantNumber,
            [plantNumber]: getSpeciesForPlantNumber(plantNumber, speciesId),
          };
        }
        return nextPrefs;
      }),
    [changeConservatoryPrefs, growthStep, plantNumber],
  );

  // Never report empty while loading, on read error, or when any durable records exist (P03, P04).
  const isEmptyWorkspace =
    !loading &&
    loadError === null &&
    !accountState.hasUserData &&
    habits.length === 0 &&
    todos.length === 0 &&
    routines.length === 0 &&
    workoutLogs.length === 0 &&
    pomodoroSessions.length === 0 &&
    calorieEntries.length === 0 &&
    calorieEntriesWeek.length === 0;

  const popHabit = useCallback(
    async (habit: Habit) => {
      const prev = todayHabitCounts[habit.id] ?? 0;
      const res = await incrementHabit(habit.id, todayKey);
      const applied = res.count > prev;
      for (const notice of res.linkedActions.notices) showNotice(notice);
      if (applied && shouldAwardHabitFastPath(todayKey, res.count, todayKey)) {
        gamification.recordAction('habit', habit.id);
      }
      // Reflect the committed count in today's state immediately so Completed / Undo
      // controls appear at once even if full-history queries are still in flight.
      patchHabitCompletionCount(habit.id, todayKey, res.count);
      await refreshAfterSave('habits');
      // The caller reports what is left, and a link may have finished a task.
      if (res.linkedActions.matchedRuleCount > 0) await refreshAfterSave('todos');
      return { nextCount: res.count };
    },
    [
      todayHabitCounts,
      todayKey,
      gamification,
      patchHabitCompletionCount,
      refreshAfterSave,
      showNotice,
    ],
  );

  const unpopHabit = useCallback(
    async (habit: Habit) => {
      const nextCount = await decrementHabit(habit.id, todayKey, 1);
      patchHabitCompletionCount(habit.id, todayKey, nextCount);
      await refreshAfterSave('habits');
    },
    [todayKey, patchHabitCompletionCount, refreshAfterSave],
  );

  const createHabit = useCallback(
    async (input: {
      name: string;
      targetPerDay: number;
      category: HabitCategory;
      icon: HabitIcon;
      color: string;
      unit?: string;
    }) => {
      const trimmed = input.name.trim();
      const validationError = validateHabit(trimmed, input.targetPerDay);
      if (validationError) throw new Error(validationError);
      const id = await addHabit(
        trimmed,
        input.targetPerDay,
        input.category,
        input.icon,
        input.color,
        undefined,
        null,
        null,
        null,
        input.unit ?? null,
      );
      await refreshAfterSave('habits');
      return id;
    },
    [refreshAfterSave],
  );

  const createHabitsBatch = useCallback(
    async (
      inputs: {
        name: string;
        targetPerDay: number;
        category: HabitCategory;
        icon: HabitIcon;
        color: string;
        unit?: string;
      }[],
    ) => {
      for (const input of inputs) {
        const err = validateHabit(input.name.trim(), input.targetPerDay);
        if (err) throw new Error(err);
      }
      const created: string[] = [];
      try {
        for (const input of inputs) {
          created.push(
            await addHabit(
              input.name.trim(),
              input.targetPerDay,
              input.category,
              input.icon,
              input.color,
              undefined,
              null,
              null,
              null,
              input.unit ?? null,
            ),
          );
        }
      } catch (err) {
        if (created.length === 0) throw err;
        // Take back the ones already written, so trying again cannot add them twice.
        const undone = await Promise.allSettled(created.map((id) => deleteHabit(id)));
        const kept = undone.filter((result) => result.status === 'rejected').length;
        await refreshSlice('habits');
        if (kept === 0) throw err;
        console.warn('[reboot] habit batch was only partly undone:', err);
        throw new Error(`Only ${kept} of ${inputs.length} habits were added.`);
      }
      await refreshAfterSave('habits');
      return created.length;
    },
    [refreshAfterSave, refreshSlice],
  );

  const removeHabitById = useCallback(
    async (habitId: string) => {
      await deleteHabit(habitId);
      setAllHabits((prev) => prev.filter((habit) => habit.id !== habitId));
      setHabits((prev) => prev.filter((habit) => habit.id !== habitId));
      await refreshAfterSave('habits');
    },
    [refreshAfterSave],
  );

  const createTodo = useCallback(
    async (input: { title: string; priority: TodoPriority; notes?: string }) => {
      const trimmed = input.title.trim();
      const cleanNotes = input.notes?.trim() || '';
      const validationError = validateTodo(trimmed, cleanNotes, todayKey);
      if (validationError) throw new Error(validationError);
      await addTodo({
        title: trimmed,
        priority: input.priority,
        notes: cleanNotes || undefined,
        dueDate: todayKey,
      });
      await refreshAfterSave('todos');
    },
    [todayKey, refreshAfterSave],
  );

  const flipTodo = useCallback(
    async (todo: Todo) => {
      // Guard rapid double-taps AND use explicit target state so duplicate
      // clicks are idempotent instead of silently undoing completion (P05).
      // A row object that was already flipped is one the list has not redrawn yet.
      if (flipTodoInFlightRef.current.has(todo.id) || flippedTodosRef.current.has(todo)) {
        return todo.completed === 0;
      }
      flipTodoInFlightRef.current.add(todo.id);
      const targetCompleted: 0 | 1 = todo.completed === 0 ? 1 : 0;
      const result = await setTodoCompletionState(todo.id, targetCompleted).finally(() =>
        // Only the write is guarded, so an undo pressed during the refresh still counts.
        flipTodoInFlightRef.current.delete(todo.id),
      );
      if (result.completed === targetCompleted && !result.noop) flippedTodosRef.current.add(todo);
      for (const notice of result.linkedActions.notices) showNotice(notice);
      const becameDone = result.completed === 1 && todo.completed === 0;
      if (becameDone) {
        gamification.recordAction('todo', todo.id);
      }
      const completedAt = result.completed === 1 ? nowIso() : null;
      setTodos((prev) =>
        prev.map((item) =>
          item.id === todo.id && item.completed !== result.completed
            ? { ...item, completed: result.completed, completed_at: completedAt }
            : item,
        ),
      );
      await refreshAfterSave('todos');
      // As in `popHabit`: a link may have checked in a habit.
      if (result.linkedActions.matchedRuleCount > 0) await refreshAfterSave('habits');
      return result.completed === 1;
    },
    [gamification, refreshAfterSave, showNotice],
  );

  const deleteTodoById = useCallback(
    async (id: string) => {
      await removeTodo(id);
      setTodos((prev) => prev.filter((todo) => todo.id !== id));
      await refreshAfterSave('todos');
    },
    [refreshAfterSave],
  );

  const reorderTodos = useCallback(
    async (orderedIds: string[]) => {
      if (orderedIds.length === 0) return;
      const reorderSeq = ++reorderTodosSeqRef.current;
      // A read that started before this move must not put the old order back.
      sliceSeqRef.current.todos += 1;
      reorderTodosPendingRef.current += 1;
      setWebTodosReorderPending(true);

      const snapshotIds = [...orderedIds];
      let previousSnapshot: Todo[] | null = null;
      setTodos((prev) => {
        previousSnapshot = prev;
        const byId = new Map(prev.map((t) => [t.id, t]));
        const reorderedActive: Todo[] = [];
        for (const id of snapshotIds) {
          const item = byId.get(id);
          if (item) reorderedActive.push(item);
        }
        const orderedSet = new Set(snapshotIds);
        const remaining = prev.filter((t) => !orderedSet.has(t.id));
        return [...reorderedActive, ...remaining];
      });

      const run = reorderTodosQueueRef.current.then(async () => {
        try {
          // If a newer reorder superseded this call while waiting in the queue,
          // skip the obsolete intermediate SQLite write and let the latest win.
          if (reorderSeq !== reorderTodosSeqRef.current) {
            return;
          }
          await updateTodoOrder(snapshotIds);
          if (reorderSeq === reorderTodosSeqRef.current) {
            await refreshAfterSave('todos');
          }
        } catch (err) {
          // Roll back optimistic order on persistence rejection only if no newer
          // reorder has superseded this call (P06).
          if (reorderSeq === reorderTodosSeqRef.current) {
            if (previousSnapshot) {
              setTodos(previousSnapshot);
            }
            await refreshSlice('todos');
          }
          throw err;
        } finally {
          reorderTodosPendingRef.current = Math.max(0, reorderTodosPendingRef.current - 1);
          if (reorderTodosPendingRef.current === 0) {
            setWebTodosReorderPending(false);
          }
        }
      });

      // Keep the shared queue alive even if an individual write rejects.
      reorderTodosQueueRef.current = run.catch(() => undefined);
      await run;
    },
    [refreshAfterSave, refreshSlice],
  );

  const logFocusMinutes = useCallback(
    async (input: StudioFocusLog) => {
      const { id, durationSeconds } = await recordStudioFocus(input);
      // The committed insert emits the normal section refresh (including
      // overview). Its load error and Retry must never become a second log.
      gamification.recordAction('focus', id);
      return durationSeconds;
    },
    [gamification],
  );

  const createRoutinesBatch = useCallback(
    async (
      inputs: {
        name: string;
        description: string;
        goalTag?: string;
        exercises: string[];
      }[],
    ) => {
      const routines = inputs.map((input) => {
        const name = input.name.trim();
        const nameErr = validateRoutineName(name);
        if (nameErr) throw new Error(nameErr);
        const exercises = input.exercises.map((e) => e.trim()).filter(Boolean);
        for (const exName of exercises) {
          const exErr = validateExerciseName(exName);
          if (exErr) throw new Error(exErr);
        }
        return {
          name,
          description: input.description.trim(),
          goalTag: input.goalTag ?? 'Strength',
          exercises: exercises.map((exName) => {
            const modality: WorkoutModality = inferExerciseModality(exName);
            return {
              name: exName,
              modality,
              supportsExternalLoad: modality === 'weighted_strength',
            };
          }),
        };
      });
      // One transaction, so a failure leaves nothing for a retry to duplicate (P12).
      await addRoutinesWithExercises(routines);
      await refreshAfterSave('workouts');
      return routines.length;
    },
    [refreshAfterSave],
  );

  const createRoutineWithExercises = useCallback(
    async (input: { name: string; description: string; goalTag?: string; exercises: string[] }) => {
      await createRoutinesBatch([input]);
    },
    [createRoutinesBatch],
  );

  const removeRoutineById = useCallback(
    async (id: string) => {
      await deleteRoutine(id);
      setRoutines((prev) => prev.filter((routine) => routine.id !== id));
      await refreshAfterSave('workouts');
    },
    [refreshAfterSave],
  );

  const completeWorkout = useCallback(
    async (input: {
      routine: RoutineWithExercises;
      durationSeconds: number;
      startedAtIso?: string;
      completedSetsByExercise: Record<string, number>;
      setsByExercise?: Record<string, LoggedArenaSet[]>;
    }) => {
      const totalCompletedSets = Object.values(input.completedSetsByExercise).reduce(
        (sum, n) => sum + Math.max(0, n),
        0,
      );
      if (totalCompletedSets <= 0) {
        throw new Error('Complete at least one set before finishing the workout.');
      }

      const safeDurationSec = Math.max(1, Math.round(input.durationSeconds));
      const endIso = nowIso();
      const startIso =
        input.startedAtIso && Number.isFinite(Date.parse(input.startedAtIso))
          ? input.startedAtIso
          : new Date(Date.now() - safeDurationSec * 1000).toISOString();

      // Forward real exercise identity, modality, and modality-accurate set rows
      // without fabricating 3 completed sets on empty routines (P13, P14).
      const exercisesPayload = input.routine.exercises
        .map((ex) => {
          const exSets = input.setsByExercise?.[ex.id];
          const modality = ex.modality ?? 'weighted_strength';
          const completedCount =
            input.completedSetsByExercise[ex.id] ??
            (exSets ? exSets.filter((s) => s.completed).length : 0);
          return {
            exerciseName: ex.name,
            setsCompleted: completedCount,
            catalogExerciseId: ex.catalog_exercise_id ?? null,
            modality,
            unilateral: ex.unilateral === 1,
            supportsExternalLoad:
              ex.supports_external_load === 1 || modality === 'weighted_strength',
            sets: exSets
              ? exSets.map((s) => ({
                  setNumber: s.setNumber,
                  weight: modality === 'weighted_strength' ? s.weight : null,
                  reps: modality === 'timed' ? null : s.reps,
                  durationSeconds: modality === 'timed' ? (s.durationSeconds ?? null) : null,
                  completed: s.completed,
                  weightUnit:
                    modality === 'weighted_strength' ? (s.weightUnit ?? workoutWeightUnit) : null,
                }))
              : undefined,
          };
        })
        .filter((ex) => ex.setsCompleted > 0 || (ex.sets && ex.sets.length > 0));

      const result = await logWorkoutSession({
        routineId: input.routine.id,
        notes: 'Logged in Energy Arena',
        exercises: exercisesPayload,
        startedAt: startIso,
        endedAt: endIso,
        activeDurationSeconds: safeDurationSec,
      });
      if (result.status !== 'applied') {
        throw new Error('This routine no longer exists, so the workout was not saved.');
      }
      // Report the newly logged workout's ID (not routine ID!) to the reward ledger (P26).
      if (result.logId) {
        gamification.recordAction('workout', result.logId);
      }
      await refreshAfterSave('workouts');
    },
    [gamification, refreshAfterSave, workoutWeightUnit],
  );

  const logMeal = useCallback(
    async (input: {
      foodName: string;
      calories: number;
      protein: number;
      carbs: number;
      fats: number;
      fiber?: number;
      mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
      savedMeal?: ReturnType<typeof savedServing>;
    }) => {
      await addCalorieEntry(
        {
          foodName: input.foodName.trim(),
          calories: Math.max(0, Math.round(input.calories)),
          protein: Math.max(0, Math.round(input.protein)),
          carbs: Math.max(0, Math.round(input.carbs)),
          fats: Math.max(0, Math.round(input.fats)),
          // Do not fabricate 4g of fiber for every meal (P23).
          fiber: Math.max(0, Math.round(input.fiber ?? 0)),
          mealType: input.mealType,
          consumedOn: todayKey,
        },
        { savedMeal: input.savedMeal },
      );
      // Report consumed_on date key (not food name!) to the reward ledger (P26).
      gamification.recordAction('nutrition', todayKey);
      await refreshAfterSave('nutrition');
    },
    [todayKey, gamification, refreshAfterSave],
  );

  const removeMeal = useCallback(
    async (id: string) => {
      await deleteCalorieEntry(id);
      setCalorieEntries((prev) => prev.filter((entry) => entry.id !== id));
      setCalorieEntriesWeek((prev) => prev.filter((entry) => entry.id !== id));
      await refreshAfterSave('nutrition');
    },
    [refreshAfterSave],
  );

  const updateCalorieTarget = useCallback(
    async (targetCalories: number) => {
      const next: CalorieGoal = {
        ...calorieGoal,
        calories: Math.max(500, Math.min(6000, Math.round(targetCalories))),
      };
      await setCalorieGoal(next);
      setCalorieGoalState(next);
    },
    [calorieGoal],
  );

  const { refresh: refreshRewards } = gamification;
  const seedPlaygroundData = useCallback(async () => {
    if (seeding) return;
    setSeeding(true);
    try {
      const h1 = await addHabit(
        'Morning Sunlight Walk',
        1,
        'morning',
        'wb-sunny',
        '#FFB700',
        undefined,
        null,
        null,
        null,
        'walk',
      );
      const h2 = await addHabit(
        'Hydrate 8 Glasses',
        8,
        'anytime',
        'water-drop',
        '#3282F6',
        undefined,
        null,
        null,
        null,
        'glasses',
      );
      await addHabit(
        'Deep Creative Reading',
        1,
        'evening',
        'menu-book',
        '#8B5CF6',
        undefined,
        null,
        null,
        null,
        'session',
      );
      const h4 = await addHabit(
        'Mindful Breath Reset',
        2,
        'afternoon',
        'spa',
        '#00C288',
        undefined,
        null,
        null,
        null,
        'breaks',
      );
      await addHabit(
        'Mobility & Stretch Flow',
        1,
        'morning',
        'self-improvement',
        '#FF613C',
        undefined,
        null,
        null,
        null,
        'min',
      );

      // Seed honest today check-ins only (no impossible pre-creation backdated writes — P20).
      await incrementHabit(h1, todayKey);
      for (let i = 0; i < 5; i += 1) {
        await incrementHabit(h2, todayKey);
      }
      await incrementHabit(h4, todayKey);

      await addTodo({
        title: 'Polish hero illustrations for launch deck',
        priority: 'urgent',
        dueDate: todayKey,
      });
      await addTodo({
        title: 'Book weekend coastal trail cabin',
        priority: 'normal',
        dueDate: todayKey,
      });
      await addTodo({
        title: 'Pick up fresh berries & matcha oat milk',
        priority: 'low',
        dueDate: todayKey,
      });
      const doneTodoId = await addTodo({
        title: 'Clear morning inbox to zero',
        priority: 'normal',
        dueDate: todayKey,
      });
      const allTodosAfter = await listTodos();
      const doneRow = allTodosAfter.find((t) => t.id === doneTodoId);
      if (doneRow) await toggleTodo(doneRow);

      // Focus orbit
      const seededFocus = resolveAnchoredFocusSessionWindow(new Date(), 25 * 60);
      await logPomodoroSession(seededFocus.startedAtIso, seededFocus.endedAtIso, 25 * 60, 'focus', {
        linkedTodoTitle: 'Polish hero illustrations for launch deck',
      });

      // Routines with accurate modalities
      const r1 = await addRoutine(
        'Upper Body Ignite',
        'Press, pull, and shoulder stability',
        'Strength',
      );
      await addExercise({
        routineId: r1,
        name: 'Incline Dumbbell Press',
        sortOrder: 0,
        modality: 'weighted_strength',
      });
      await addExercise({
        routineId: r1,
        name: 'Single-Arm Cable Row',
        sortOrder: 1,
        modality: 'weighted_strength',
      });
      await addExercise({
        routineId: r1,
        name: 'Overhead Arnold Press',
        sortOrder: 2,
        modality: 'weighted_strength',
      });
      await addExercise({
        routineId: r1,
        name: 'Weighted Chin-Ups',
        sortOrder: 3,
        modality: 'weighted_strength',
      });

      const r2 = await addRoutine(
        'Sunlit Mobility & Core',
        '20-minute kinetic flow and core stability',
        'Mobility',
      );
      await addExercise({
        routineId: r2,
        name: 'World’s Greatest Stretch',
        sortOrder: 0,
        modality: 'timed',
        supportsExternalLoad: false,
      });
      await addExercise({
        routineId: r2,
        name: 'Hollow Body Rocks',
        sortOrder: 1,
        modality: 'bodyweight',
        supportsExternalLoad: false,
      });
      await addExercise({
        routineId: r2,
        name: 'Kettlebell Swings',
        sortOrder: 2,
        modality: 'weighted_strength',
      });

      // Tasty meals
      await addCalorieEntry({
        foodName: 'Avocado Sourdough & Poached Eggs',
        calories: 460,
        protein: 24,
        carbs: 38,
        fats: 22,
        fiber: 8,
        mealType: 'breakfast',
        consumedOn: todayKey,
      });
      await addCalorieEntry({
        foodName: 'Honey Miso Salmon Bento Bowl',
        calories: 640,
        protein: 42,
        carbs: 58,
        fats: 24,
        fiber: 7,
        mealType: 'lunch',
        consumedOn: todayKey,
      });
      await addCalorieEntry({
        foodName: 'Iced Pistachio Matcha Latte',
        calories: 175,
        protein: 6,
        carbs: 22,
        fats: 7,
        fiber: 2,
        mealType: 'snack',
        consumedOn: todayKey,
      });

      const historicalMeals = [
        {
          offset: -1,
          foodName: 'Mediterranean Harvest Plate',
          calories: 1940,
          protein: 126,
          carbs: 205,
          fats: 64,
        },
        {
          offset: -2,
          foodName: 'Citrus Grilled Chicken & Quinoa',
          calories: 2110,
          protein: 138,
          carbs: 218,
          fats: 68,
        },
        {
          offset: -3,
          foodName: 'Miso Ramen & Crispy Tofu Day',
          calories: 1760,
          protein: 108,
          carbs: 196,
          fats: 58,
        },
      ];
      for (const hm of historicalMeals) {
        await addCalorieEntry({
          foodName: hm.foodName,
          calories: hm.calories,
          protein: hm.protein,
          carbs: hm.carbs,
          fats: hm.fats,
          fiber: 14,
          mealType: 'lunch',
          consumedOn: addLocalDays(todayKey, hm.offset),
        });
      }

      await refreshAll();
      // Samples are written straight to the tables, so nothing has reported them for
      // XP. Run the pass a restart would, then show its streak, level and XP.
      await runGamificationHousekeeping().catch((err: unknown) =>
        console.warn('[reboot] demo rewards failed:', err),
      );
      await refreshRewards();
    } catch (err) {
      console.warn('[reboot] seedPlaygroundData error:', err);
      setGeneralError(
        'Could not finish loading the demo workspace. Partial sample items may exist.',
      );
    } finally {
      setSeeding(false);
    }
  }, [seeding, todayKey, refreshAll, refreshRewards]);

  const value = useMemo<RebootDataContextValue>(
    () => ({
      loading,
      loadError,
      seeding,
      todayKey,
      habits,
      dueHabits,
      restDayHabits,
      habitCompletions,
      todayHabitCounts,
      todos,
      pomodoroSessions,
      pomodoroDefaultMinutes,
      workoutDefaultRestSeconds,
      workoutWeightUnit,
      routines,
      workoutLogs,
      calorieEntries,
      caloriesLast7Days,
      calorieGoal,
      energyScore,
      habitsDoneToday,
      todosDoneToday,
      focusMinutesToday,
      caloriesToday,
      proteinToday,
      carbsToday,
      fatsToday,
      waterCups,
      addWaterCup,
      removeWaterCup,
      workoutsThisWeek,
      xpTotal,
      level,
      levelProgress,
      xpIntoLevel,
      xpForNextLevel,
      streakDays,
      mosaic28,
      almanacToday,
      almanacCollection,
      taskConservatory,
      sealedMonumentStamps,
      conservatoryPrefs,
      selectTodayMonumentOverride,
      selectPreferredNextSpecies,
      isEmptyWorkspace,
      refreshAll,
      popHabit,
      unpopHabit,
      createHabit,
      createHabitsBatch,
      removeHabitById,
      createTodo,
      flipTodo,
      deleteTodoById,
      reorderTodos,
      logFocusMinutes,
      createRoutineWithExercises,
      createRoutinesBatch,
      removeRoutineById,
      completeWorkout,
      logMeal,
      removeMeal,
      updateCalorieTarget,
      seedPlaygroundData,
    }),
    [
      loading,
      loadError,
      seeding,
      todayKey,
      habits,
      dueHabits,
      restDayHabits,
      habitCompletions,
      todayHabitCounts,
      todos,
      pomodoroSessions,
      pomodoroDefaultMinutes,
      workoutDefaultRestSeconds,
      workoutWeightUnit,
      routines,
      workoutLogs,
      calorieEntries,
      caloriesLast7Days,
      calorieGoal,
      energyScore,
      habitsDoneToday,
      todosDoneToday,
      focusMinutesToday,
      caloriesToday,
      proteinToday,
      carbsToday,
      fatsToday,
      waterCups,
      addWaterCup,
      removeWaterCup,
      workoutsThisWeek,
      xpTotal,
      level,
      levelProgress,
      xpIntoLevel,
      xpForNextLevel,
      streakDays,
      mosaic28,
      almanacToday,
      almanacCollection,
      taskConservatory,
      sealedMonumentStamps,
      conservatoryPrefs,
      selectTodayMonumentOverride,
      selectPreferredNextSpecies,
      isEmptyWorkspace,
      refreshAll,
      popHabit,
      unpopHabit,
      createHabit,
      createHabitsBatch,
      removeHabitById,
      createTodo,
      flipTodo,
      deleteTodoById,
      reorderTodos,
      logFocusMinutes,
      createRoutineWithExercises,
      createRoutinesBatch,
      removeRoutineById,
      completeWorkout,
      logMeal,
      removeMeal,
      updateCalorieTarget,
      seedPlaygroundData,
    ],
  );

  return React.createElement(RebootDataContext.Provider, { value }, children);
}

export function useRebootData(): RebootDataContextValue {
  const ctx = useContext(RebootDataContext);
  if (!ctx) throw new Error('useRebootData must be inside RebootDataProvider');
  return ctx;
}
