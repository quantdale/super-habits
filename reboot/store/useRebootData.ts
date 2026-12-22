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
  deleteRoutine,
  getWorkoutPreferences,
  listExercises,
  listRoutines,
  listSets,
  listWorkoutLogsForRange,
  logWorkoutSession,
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
import { PLANT_SPECIES_BY_ID, type PlantSpeciesId } from '@/reboot/progression/botanicalCatalog';
import {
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
  popHabit: (
    habit: Habit,
  ) => Promise<{ nextCount: number; justFinished: boolean; applied: boolean }>;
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
  const [loadError, setLoadError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const [allHabits, setAllHabits] = useState<Habit[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitCompletions, setHabitCompletions] = useState<HabitCompletionRow[]>([]);
  const [allHabitCompletions, setAllHabitCompletions] = useState<HabitCompletionRow[]>([]);
  const [sealedMonumentStamps, setSealedMonumentStamps] = useState<MonumentStampRecord[]>([]);
  const [sealedStampsLoaded, setSealedStampsLoaded] = useState(false);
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
  useEffect(() => {
    waterCupsRef.current = waterCups;
  }, [waterCups]);

  const refreshSeqRef = useRef(0);
  const habitsSeqRef = useRef(0);
  const todosSeqRef = useRef(0);
  const workoutsSeqRef = useRef(0);
  const lastRecurrenceDateRef = useRef<string | null>(null);
  const flipTodoInFlightRef = useRef(new Set<string>());
  const reorderTodosQueueRef = useRef<Promise<void>>(Promise.resolve());
  const reorderTodosSeqRef = useRef(0);
  const reorderTodosPendingRef = useRef(0);
  const conservatoryPrefsRef = useRef<ConservatoryUserPrefs>(conservatoryPrefs);
  const lastSealedSignatureRef = useRef<string | null>(null);

  useEffect(() => {
    conservatoryPrefsRef.current = conservatoryPrefs;
  }, [conservatoryPrefs]);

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

  // Targeted slice refresh helpers (S11) so single-domain mutations do not pay
  // for a full workspace + N-routine query sweep.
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

  const refreshHabitsSlice = useCallback(async () => {
    const seq = ++habitsSeqRef.current;
    refreshSeqRef.current += 1;
    const start90 = addLocalDays(todayKey, -89);
    const allCompletionsPromise = getAllHabitCompletions();
    const [loadedHabits, loadedCompletions, loadedSealedStamps, loadedConservatoryPrefs] =
      await Promise.all([
        listHabits(),
        getAllHabitCompletionsForRange(start90, todayKey),
        readSealedMonumentStamps(),
        readConservatoryPrefs(),
      ]);
    if (seq !== habitsSeqRef.current) return;
    setAllHabits(loadedHabits);
    setHabits(loadedHabits.filter((h) => (h.status ?? 'active') === 'active'));
    setHabitCompletions(loadedCompletions);
    setSealedMonumentStamps(loadedSealedStamps);
    setSealedStampsLoaded(true);
    conservatoryPrefsRef.current = loadedConservatoryPrefs;
    setConservatoryPrefs(loadedConservatoryPrefs);

    // Apply full-history completions once ready without blocking today's check-in / undo controls.
    void allCompletionsPromise
      .then((loadedAllCompletions) => {
        if (seq !== habitsSeqRef.current) return;
        setAllHabitCompletions(loadedAllCompletions);
      })
      .catch((err) => {
        console.warn('[reboot] background full habit history refresh failed:', err);
      });
  }, [todayKey]);

  const refreshTodosSlice = useCallback(async () => {
    const seq = ++todosSeqRef.current;
    refreshSeqRef.current += 1;
    await ensureDailyTodoRollover(todayKey);
    const loadedTodos = await listTodos();
    if (seq !== todosSeqRef.current) return;
    setTodos(loadedTodos);
  }, [todayKey, ensureDailyTodoRollover]);

  const refreshFocusSlice = useCallback(async () => {
    const start28 = addLocalDays(todayKey, -27);
    const [loadedPomodoros, pomSettings] = await Promise.all([
      listPomodoroSessionsForDateRange(start28, todayKey),
      getPomodoroSettings(),
    ]);
    setPomodoroSessions(loadedPomodoros);
    setPomodoroDefaultMinutes(pomSettings.focusMinutes);
  }, [todayKey]);

  const refreshWorkoutsSlice = useCallback(async () => {
    const workoutSeq = ++workoutsSeqRef.current;
    refreshSeqRef.current += 1;
    const start28 = addLocalDays(todayKey, -27);
    const [routinesRes, loadedWorkoutLogs, workoutPrefs] = await Promise.all([
      loadRoutinesWithExercisesAndSets(),
      listWorkoutLogsForRange(start28, todayKey),
      getWorkoutPreferences(),
    ]);
    if (workoutSeq !== workoutsSeqRef.current) return;
    setRoutines(routinesRes.routines);
    setWorkoutLogs(loadedWorkoutLogs);
    setWorkoutWeightUnit(workoutPrefs.trainingWeightUnit ?? 'kg');
  }, [todayKey, loadRoutinesWithExercisesAndSets]);

  const refreshNutritionSlice = useCallback(async () => {
    const start7 = addLocalDays(todayKey, -6);
    const [loadedCalories, loadedCaloriesWeek, loadedGoal] = await Promise.all([
      listCalorieEntries(todayKey),
      listCalorieEntriesInRange(start7, todayKey),
      getCalorieGoal(),
    ]);
    setCalorieEntries(loadedCalories);
    setCalorieEntriesWeek(loadedCaloriesWeek);
    setCalorieGoalState(loadedGoal);
  }, [todayKey]);

  const refreshAll = useCallback(async () => {
    const seq = ++refreshSeqRef.current;
    habitsSeqRef.current += 1;
    todosSeqRef.current += 1;
    workoutsSeqRef.current += 1;
    try {
      await ensureDailyTodoRollover(todayKey);
      const start90 = addLocalDays(todayKey, -89);
      const start28 = addLocalDays(todayKey, -27);
      const start7 = addLocalDays(todayKey, -6);
      const waterStorageKey = `superhabits.water.${todayKey}`;

      const results = await Promise.allSettled([
        listHabits(),
        getAllHabitCompletionsForRange(start90, todayKey),
        getAllHabitCompletions(),
        listTodos(),
        listPomodoroSessionsForDateRange(start28, todayKey),
        loadRoutinesWithExercisesAndSets(),
        listWorkoutLogsForRange(start28, todayKey),
        listCalorieEntries(todayKey),
        listCalorieEntriesInRange(start7, todayKey),
        getCalorieGoal(),
        getPomodoroSettings(),
        getWorkoutPreferences(),
        Platform.OS === 'web'
          ? Promise.resolve(safeReadWebStorage(waterStorageKey))
          : AsyncStorage.getItem(waterStorageKey).catch(() => null),
        readSealedMonumentStamps(),
        readConservatoryPrefs(),
      ]);

      // Discard stale overlapping refreshes (P08).
      if (seq !== refreshSeqRef.current) return;

      const failedNames: string[] = [];
      const [
        habitsRes,
        completionsRes,
        allCompletionsRes,
        todosRes,
        pomodorosRes,
        routinesRes,
        workoutLogsRes,
        caloriesRes,
        caloriesWeekRes,
        goalRes,
        pomSettingsRes,
        workoutPrefsRes,
        waterRes,
        sealedStampsRes,
        conservatoryPrefsRes,
      ] = results;

      if (habitsRes.status === 'fulfilled') {
        setAllHabits(habitsRes.value);
        setHabits(habitsRes.value.filter((h) => (h.status ?? 'active') === 'active'));
      } else {
        failedNames.push('habits');
      }
      if (completionsRes.status === 'fulfilled') {
        setHabitCompletions(completionsRes.value);
      } else {
        failedNames.push('habit history');
      }
      if (allCompletionsRes.status === 'fulfilled') {
        setAllHabitCompletions(allCompletionsRes.value);
      } else {
        console.warn(
          '[reboot] failed to load full habit completions for almanac:',
          allCompletionsRes.reason,
        );
      }
      if (todosRes.status === 'fulfilled') {
        setTodos(todosRes.value);
      } else {
        failedNames.push('tasks');
      }
      if (pomodorosRes.status === 'fulfilled') {
        setPomodoroSessions(pomodorosRes.value);
      } else {
        failedNames.push('focus sessions');
      }
      if (routinesRes.status === 'fulfilled') {
        setRoutines(routinesRes.value.routines);
        if (routinesRes.value.hadError) failedNames.push('some routine exercises');
      } else {
        failedNames.push('routines');
      }
      if (workoutLogsRes.status === 'fulfilled') {
        setWorkoutLogs(workoutLogsRes.value);
      } else {
        failedNames.push('workout history');
      }
      if (caloriesRes.status === 'fulfilled') {
        setCalorieEntries(caloriesRes.value);
      } else {
        failedNames.push('meals');
      }
      if (caloriesWeekRes.status === 'fulfilled') {
        setCalorieEntriesWeek(caloriesWeekRes.value);
      } else {
        failedNames.push('7-day nutrition');
      }
      if (goalRes.status === 'fulfilled') {
        setCalorieGoalState(goalRes.value);
      } else {
        failedNames.push('nutrition goals');
      }
      if (pomSettingsRes.status === 'fulfilled') {
        setPomodoroDefaultMinutes(pomSettingsRes.value.focusMinutes);
      }
      if (workoutPrefsRes.status === 'fulfilled') {
        setWorkoutWeightUnit(workoutPrefsRes.value.trainingWeightUnit ?? 'kg');
      }
      if (waterRes.status === 'fulfilled') {
        const parsedWater = parseInt(waterRes.value ?? '0', 10);
        if (Number.isFinite(parsedWater) && parsedWater >= 0) {
          waterCupsRef.current = parsedWater;
          setWaterCups(parsedWater);
        }
      }
      if (sealedStampsRes.status === 'fulfilled') {
        setSealedMonumentStamps(sealedStampsRes.value);
        setSealedStampsLoaded(true);
      } else {
        console.warn('[reboot] failed to load sealed monument stamps:', sealedStampsRes.reason);
      }
      if (conservatoryPrefsRes.status === 'fulfilled') {
        conservatoryPrefsRef.current = conservatoryPrefsRes.value;
        setConservatoryPrefs(conservatoryPrefsRes.value);
      } else {
        console.warn('[reboot] failed to load conservatory prefs:', conservatoryPrefsRes.reason);
      }

      if (failedNames.length > 0) {
        const msg = `Some local data could not be loaded (${failedNames.join(', ')}). Tap Retry to refresh.`;
        console.warn('[reboot] refreshAll partial failure:', failedNames);
        setLoadError(msg);
      } else {
        setLoadError(null);
      }
    } catch (err) {
      if (seq !== refreshSeqRef.current) return;
      console.warn('[reboot] refreshAll error:', err);
      setLoadError('Unable to load your local workspace right now. Tap Retry to try again.');
    } finally {
      if (seq === refreshSeqRef.current) {
        setLoading(false);
      }
    }
  }, [todayKey, ensureDailyTodoRollover, loadRoutinesWithExercisesAndSets]);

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
  }, [authBootstrapReady, refreshAll]);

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
    return subscribeSectionRefresh((sections) => {
      if (sections.length === 0 || sections.includes('overview')) {
        void refreshAll();
        return;
      }
      if (sections.includes('habits')) {
        void refreshHabitsSlice().catch(() => void refreshAll());
      }
      if (sections.includes('todos')) {
        void refreshTodosSlice().catch(() => void refreshAll());
      }
      if (sections.includes('pomodoro')) {
        void refreshFocusSlice().catch(() => void refreshAll());
      }
      if (sections.includes('workout')) {
        void refreshWorkoutsSlice().catch(() => void refreshAll());
      }
      if (sections.includes('calories')) {
        void refreshNutritionSlice().catch(() => void refreshAll());
      }
    });
  }, [
    authBootstrapReady,
    refreshAll,
    refreshHabitsSlice,
    refreshTodosSlice,
    refreshFocusSlice,
    refreshWorkoutsSlice,
    refreshNutritionSlice,
  ]);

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
    () => deriveHistoricalMonumentStamps(allHabits, allHabitCompletions, todayKey),
    [allHabits, allHabitCompletions, todayKey],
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
    () => computeTaskConservatoryState(todos, todayKey, preferredNextSpeciesId),
    [todos, todayKey, preferredNextSpeciesId],
  );

  const selectTodayMonumentOverride = useCallback(
    async (monumentId: MonumentId | null) => {
      const current = conservatoryPrefsRef.current;
      const nextOverrides: Record<string, string> = {
        ...(current.festivalOverrideByDate ?? {}),
      };
      if (monumentId === null) {
        delete nextOverrides[todayKey];
      } else {
        nextOverrides[todayKey] = monumentId;
      }
      const nextPrefs: ConservatoryUserPrefs = { ...current };
      if (Object.keys(nextOverrides).length > 0) {
        nextPrefs.festivalOverrideByDate = nextOverrides;
      } else {
        delete nextPrefs.festivalOverrideByDate;
      }
      await saveConservatoryPrefs(nextPrefs);
      conservatoryPrefsRef.current = nextPrefs;
      setConservatoryPrefs(nextPrefs);
    },
    [todayKey],
  );

  const selectPreferredNextSpecies = useCallback(async (speciesId: PlantSpeciesId | null) => {
    const current = conservatoryPrefsRef.current;
    const nextPrefs: ConservatoryUserPrefs = {
      ...current,
      preferredNextSpeciesId: speciesId,
    };
    await saveConservatoryPrefs(nextPrefs);
    conservatoryPrefsRef.current = nextPrefs;
    setConservatoryPrefs(nextPrefs);
  }, []);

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
      const target = Math.max(
        1,
        getHabitTargetForDate(habit.rule_history, todayKey, habit.target_per_day),
      );
      const res = await incrementHabit(habit.id, todayKey);
      const applied = res.count > prev;
      for (const notice of res.linkedActions.notices) showNotice(notice);
      if (applied && shouldAwardHabitFastPath(todayKey, res.count, todayKey)) {
        gamification.recordAction('habit', habit.id);
      }
      // Reflect the committed count in today's state immediately so Completed / Undo
      // controls appear at once even if full-history queries are still in flight.
      habitsSeqRef.current += 1;
      refreshSeqRef.current += 1;
      patchHabitCompletionCount(habit.id, todayKey, res.count);
      await refreshHabitsSlice();
      return {
        nextCount: res.count,
        justFinished: applied && prev < target && res.count >= target,
        applied,
      };
    },
    [
      todayHabitCounts,
      todayKey,
      gamification,
      patchHabitCompletionCount,
      refreshHabitsSlice,
      showNotice,
    ],
  );

  const unpopHabit = useCallback(
    async (habit: Habit) => {
      const nextCount = await decrementHabit(habit.id, todayKey, 1);
      habitsSeqRef.current += 1;
      refreshSeqRef.current += 1;
      patchHabitCompletionCount(habit.id, todayKey, nextCount);
      await refreshHabitsSlice();
    },
    [todayKey, patchHabitCompletionCount, refreshHabitsSlice],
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
      await refreshHabitsSlice();
      return id;
    },
    [refreshHabitsSlice],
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
      let created = 0;
      for (const input of inputs) {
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
        );
        created += 1;
      }
      await refreshHabitsSlice();
      return created;
    },
    [refreshHabitsSlice],
  );

  const removeHabitById = useCallback(
    async (habitId: string) => {
      await deleteHabit(habitId);
      await refreshHabitsSlice();
    },
    [refreshHabitsSlice],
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
      await refreshTodosSlice();
    },
    [todayKey, refreshTodosSlice],
  );

  const flipTodo = useCallback(
    async (todo: Todo) => {
      // Guard rapid double-taps AND use explicit target state so duplicate
      // clicks are idempotent instead of silently undoing completion (P05).
      if (flipTodoInFlightRef.current.has(todo.id)) {
        return todo.completed === 0;
      }
      flipTodoInFlightRef.current.add(todo.id);
      try {
        const targetCompleted: 0 | 1 = todo.completed === 0 ? 1 : 0;
        const result = await setTodoCompletionState(todo.id, targetCompleted);
        for (const notice of result.linkedActions.notices) showNotice(notice);
        const becameDone = result.completed === 1 && todo.completed === 0;
        if (becameDone) {
          gamification.recordAction('todo', todo.id);
        }
        await refreshTodosSlice();
        return result.completed === 1;
      } finally {
        flipTodoInFlightRef.current.delete(todo.id);
      }
    },
    [gamification, refreshTodosSlice, showNotice],
  );

  const deleteTodoById = useCallback(
    async (id: string) => {
      await removeTodo(id);
      await refreshTodosSlice();
    },
    [refreshTodosSlice],
  );

  const reorderTodos = useCallback(
    async (orderedIds: string[]) => {
      if (orderedIds.length === 0) return;
      const reorderSeq = ++reorderTodosSeqRef.current;
      todosSeqRef.current += 1;
      refreshSeqRef.current += 1;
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
            await refreshTodosSlice();
          }
        } catch (err) {
          // Roll back optimistic order on persistence rejection only if no newer
          // reorder has superseded this call (P06).
          if (reorderSeq === reorderTodosSeqRef.current) {
            if (previousSnapshot) {
              setTodos(previousSnapshot);
            }
            await refreshTodosSlice().catch(() => undefined);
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
    [refreshTodosSlice],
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

  const insertValidatedRoutine = useCallback(
    async (input: { name: string; description: string; goalTag?: string; exercises: string[] }) => {
      const cleanName = input.name.trim();
      const nameErr = validateRoutineName(cleanName);
      if (nameErr) throw new Error(nameErr);

      const cleanExercises = input.exercises.map((e) => e.trim()).filter(Boolean);
      for (const exName of cleanExercises) {
        const exErr = validateExerciseName(exName);
        if (exErr) throw new Error(exErr);
      }

      const routineId = await addRoutine(
        cleanName,
        input.description.trim(),
        input.goalTag ?? 'Strength',
      );
      try {
        for (let i = 0; i < cleanExercises.length; i++) {
          const exName = cleanExercises[i];
          const modality: WorkoutModality = inferExerciseModality(exName);
          await addExercise({
            routineId,
            name: exName,
            sortOrder: i,
            modality,
            supportsExternalLoad: modality === 'weighted_strength',
          });
        }
      } catch (err) {
        // Avoid leaving a half-created routine behind on exercise write failure (P12).
        await deleteRoutine(routineId).catch(() => undefined);
        throw err;
      }
      return routineId;
    },
    [],
  );

  const createRoutineWithExercises = useCallback(
    async (input: { name: string; description: string; goalTag?: string; exercises: string[] }) => {
      await insertValidatedRoutine(input);
      await refreshWorkoutsSlice();
    },
    [insertValidatedRoutine, refreshWorkoutsSlice],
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
      for (const input of inputs) {
        const nameErr = validateRoutineName(input.name.trim());
        if (nameErr) throw new Error(nameErr);
        for (const ex of input.exercises) {
          const exName = ex.trim();
          if (!exName) continue;
          const exErr = validateExerciseName(exName);
          if (exErr) throw new Error(exErr);
        }
      }
      let created = 0;
      for (const input of inputs) {
        await insertValidatedRoutine(input);
        created += 1;
      }
      await refreshWorkoutsSlice();
      return created;
    },
    [insertValidatedRoutine, refreshWorkoutsSlice],
  );

  const removeRoutineById = useCallback(
    async (id: string) => {
      await deleteRoutine(id);
      await refreshWorkoutsSlice();
    },
    [refreshWorkoutsSlice],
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
      // Report the newly logged workout's ID (not routine ID!) to the reward ledger (P26).
      if (result.status === 'applied' && result.logId) {
        gamification.recordAction('workout', result.logId);
      }
      await refreshWorkoutsSlice();
    },
    [gamification, refreshWorkoutsSlice, workoutWeightUnit],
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
      await refreshNutritionSlice();
    },
    [todayKey, gamification, refreshNutritionSlice],
  );

  const removeMeal = useCallback(
    async (id: string) => {
      await deleteCalorieEntry(id);
      await refreshNutritionSlice();
    },
    [refreshNutritionSlice],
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
      setLoadError('Could not finish loading the demo workspace. Partial sample items may exist.');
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
