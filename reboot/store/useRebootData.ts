import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type {
  CalorieEntry,
  Habit,
  HabitCategory,
  HabitIcon,
  PomodoroSession,
  RoutineExercise,
  Todo,
  TodoPriority,
  WorkoutLog,
  WorkoutRoutine,
} from '@/core/db/types';
import { addLocalDays, nowIso, toDateKey } from '@/lib/time';
import {
  addHabit,
  decrementHabit,
  deleteHabit,
  getAllHabitCompletionsForRange,
  incrementHabit,
  listHabits,
  type HabitCompletionRow,
} from '@/features/habits/habits.data';
import {
  addTodo,
  listTodos,
  removeTodo,
  toggleTodo,
  updateTodoOrder,
} from '@/features/todos/todos.data';
import { listPomodoroSessions, logPomodoroSession } from '@/features/pomodoro/pomodoro.data';
import {
  addExercise,
  addRoutine,
  deleteRoutine,
  listExercises,
  listRoutines,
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
import { useGamification } from '@/features/gamification/gamificationContext';

export type RoutineWithExercises = WorkoutRoutine & {
  exercises: RoutineExercise[];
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
  completed: boolean;
};

export type RebootDataContextValue = {
  loading: boolean;
  seeding: boolean;
  todayKey: string;
  habits: Habit[];
  habitCompletions: HabitCompletionRow[];
  todayHabitCounts: Record<string, number>;
  todos: Todo[];
  pomodoroSessions: PomodoroSession[];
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
  streakDays: number;
  mosaic28: { dateKey: string; intensity: number }[];
  isEmptyWorkspace: boolean;
  refreshAll: () => Promise<void>;
  popHabit: (habit: Habit) => Promise<{ nextCount: number; justFinished: boolean }>;
  unpopHabit: (habit: Habit) => Promise<void>;
  createHabit: (input: {
    name: string;
    targetPerDay: number;
    category: HabitCategory;
    icon: HabitIcon;
    color: string;
    unit?: string;
  }) => Promise<void>;
  removeHabitById: (habitId: string) => Promise<void>;
  createTodo: (input: { title: string; priority: TodoPriority; notes?: string }) => Promise<void>;
  flipTodo: (todo: Todo) => Promise<boolean>;
  deleteTodoById: (id: string) => Promise<void>;
  reorderTodos: (orderedIds: string[]) => Promise<void>;
  logFocusMinutes: (minutes: number, linkedTodo?: Todo | null) => Promise<void>;
  createRoutineWithExercises: (input: {
    name: string;
    description: string;
    goalTag?: string;
    exercises: string[];
  }) => Promise<void>;
  removeRoutineById: (id: string) => Promise<void>;
  completeWorkout: (input: {
    routine: RoutineWithExercises;
    durationSeconds: number;
    completedSetsByExercise: Record<string, number>;
    setsByExercise?: Record<string, LoggedArenaSet[]>;
  }) => Promise<void>;
  logMeal: (input: {
    foodName: string;
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  }) => Promise<void>;
  removeMeal: (id: string) => Promise<void>;
  updateCalorieTarget: (targetCalories: number) => Promise<void>;
  seedPlaygroundData: () => Promise<void>;
};

const RebootDataContext = createContext<RebootDataContextValue | null>(null);

export function RebootDataProvider({ children }: { children: React.ReactNode }) {
  const { authBootstrapReady } = useAppBootstrapState();
  const gamification = useGamification();
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitCompletions, setHabitCompletions] = useState<HabitCompletionRow[]>([]);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [pomodoroSessions, setPomodoroSessions] = useState<PomodoroSession[]>([]);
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

  const todayKey = toDateKey();

  const [waterCups, setWaterCups] = useState<number>(() => {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(`superhabits.water.${toDateKey()}`);
      const parsed = saved ? parseInt(saved, 10) : 0;
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    }
    return 0;
  });

  const addWaterCup = useCallback(() => {
    setWaterCups((prev) => {
      const next = Math.min(20, prev + 1);
      const storageKey = `superhabits.water.${todayKey}`;
      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(storageKey, String(next));
      } else {
        void AsyncStorage.setItem(storageKey, String(next)).catch(() => {});
      }
      return next;
    });
  }, [todayKey]);

  const removeWaterCup = useCallback(() => {
    setWaterCups((prev) => {
      const next = Math.max(0, prev - 1);
      const storageKey = `superhabits.water.${todayKey}`;
      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(storageKey, String(next));
      } else {
        void AsyncStorage.setItem(storageKey, String(next)).catch(() => {});
      }
      return next;
    });
  }, [todayKey]);

  const refreshAll = useCallback(async () => {
    try {
      const start90 = addLocalDays(todayKey, -89);
      const start28 = addLocalDays(todayKey, -27);
      const start7 = addLocalDays(todayKey, -6);
      const [
        loadedHabits,
        loadedCompletions,
        loadedTodos,
        loadedPomodoros,
        loadedRoutines,
        loadedWorkoutLogs,
        loadedCalories,
        loadedCaloriesWeek,
        loadedGoal,
      ] = await Promise.all([
        listHabits(),
        getAllHabitCompletionsForRange(start90, todayKey),
        listTodos(),
        listPomodoroSessions(40),
        listRoutines(),
        listWorkoutLogsForRange(start28, todayKey),
        listCalorieEntries(todayKey),
        listCalorieEntriesInRange(start7, todayKey),
        getCalorieGoal(),
      ]);

      const routinesWithEx: RoutineWithExercises[] = await Promise.all(
        loadedRoutines.map(async (r) => ({
          ...r,
          exercises: await listExercises(r.id),
        })),
      );

      setHabits(loadedHabits.filter((h) => (h.status ?? 'active') === 'active'));
      setHabitCompletions(loadedCompletions);
      setTodos(loadedTodos);
      setPomodoroSessions(loadedPomodoros);
      setRoutines(routinesWithEx);
      setWorkoutLogs(loadedWorkoutLogs);
      setCalorieEntries(loadedCalories);
      setCalorieEntriesWeek(loadedCaloriesWeek);
      setCalorieGoalState(loadedGoal);
      const waterStorageKey = `superhabits.water.${todayKey}`;
      const rawTodayWater =
        Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage
          ? window.localStorage.getItem(waterStorageKey)
          : await AsyncStorage.getItem(waterStorageKey).catch(() => null);
      const loadedTodayWater = parseInt(rawTodayWater ?? '0', 10);
      if (Number.isFinite(loadedTodayWater) && loadedTodayWater >= 0) {
        setWaterCups(loadedTodayWater);
      }
    } catch (err) {
      console.warn('[reboot] refreshAll error:', err);
    } finally {
      setLoading(false);
    }
  }, [todayKey]);

  useEffect(() => {
    if (!authBootstrapReady) return;
    void refreshAll();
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

  const habitsDoneToday = useMemo(
    () => habits.filter((h) => (todayHabitCounts[h.id] ?? 0) >= h.target_per_day).length,
    [habits, todayHabitCounts],
  );

  const todosDoneToday = useMemo(() => todos.filter((t) => t.completed === 1).length, [todos]);

  const focusMinutesToday = useMemo(() => {
    let sec = 0;
    for (const s of pomodoroSessions) {
      if (s.session_type !== 'focus') continue;
      if (toDateKey(new Date(s.ended_at)) === todayKey) {
        sec += s.duration_seconds;
      }
    }
    return Math.round(sec / 60);
  }, [pomodoroSessions, todayKey]);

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
    return workoutLogs.filter((l) => toDateKey(new Date(l.completed_at)) >= weekAgo).length;
  }, [workoutLogs, todayKey]);

  const energyScore = useMemo(() => {
    const habitRatio = habits.length > 0 ? habitsDoneToday / habits.length : 0;
    const todoRatio =
      todos.length > 0 ? Math.min(1, todosDoneToday / Math.min(todos.length, 4)) : 0;
    const focusRatio = Math.min(1, focusMinutesToday / 25);
    const goalKcal =
      Number.isFinite(calorieGoal?.calories) && calorieGoal.calories > 0
        ? calorieGoal.calories
        : 2150;
    const fuelRatio =
      calorieEntries.length > 0 ? Math.min(1, caloriesToday / Math.max(1200, goalKcal)) : 0;
    const workoutBonus = workoutsThisWeek > 0 ? 0.12 : 0;

    if (
      habits.length === 0 &&
      todos.length === 0 &&
      calorieEntries.length === 0 &&
      pomodoroSessions.length === 0
    ) {
      return 0;
    }
    const raw =
      habitRatio * 0.45 + todoRatio * 0.25 + focusRatio * 0.15 + fuelRatio * 0.15 + workoutBonus;
    return Number.isFinite(raw) ? Math.min(100, Math.round(raw * 100)) : 0;
  }, [
    habits.length,
    habitsDoneToday,
    todos.length,
    todosDoneToday,
    focusMinutesToday,
    calorieEntries.length,
    caloriesToday,
    calorieGoal?.calories,
    workoutsThisWeek,
    pomodoroSessions.length,
  ]);

  const mosaic28 = useMemo(() => {
    const byDate: Record<string, number> = {};
    for (const row of habitCompletions) {
      if (row.count > 0) {
        byDate[row.date_key] = (byDate[row.date_key] ?? 0) + row.count;
      }
    }
    for (const w of workoutLogs) {
      const k = toDateKey(new Date(w.completed_at));
      byDate[k] = (byDate[k] ?? 0) + 3;
    }
    for (const s of pomodoroSessions) {
      if (s.session_type === 'focus') {
        const k = toDateKey(new Date(s.ended_at));
        byDate[k] = (byDate[k] ?? 0) + 2;
      }
    }
    return Array.from({ length: 28 }, (_, idx) => {
      const dk = addLocalDays(todayKey, idx - 27);
      return { dateKey: dk, intensity: Math.min(4, byDate[dk] ?? 0) };
    });
  }, [habitCompletions, workoutLogs, pomodoroSessions, todayKey]);

  const streakDays = useMemo(() => {
    if (gamification.snapshot?.streak?.current && gamification.snapshot.streak.current > 0) {
      return gamification.snapshot.streak.current;
    }
    let streak = 0;
    for (let i = mosaic28.length - 1; i >= 0; i--) {
      if (mosaic28[i].intensity > 0) streak++;
      else if (i < mosaic28.length - 1) break;
    }
    return streak;
  }, [gamification.snapshot, mosaic28]);

  const xpTotal = useMemo(() => {
    const snapXp = gamification.snapshot?.totalXp ?? 0;
    const derived =
      habitCompletions.reduce((acc, r) => acc + r.count * 15, 0) +
      todosDoneToday * 20 +
      pomodoroSessions.length * 35 +
      workoutLogs.length * 60 +
      calorieEntries.length * 10;
    return Math.max(snapXp, derived);
  }, [
    gamification.snapshot,
    habitCompletions,
    todosDoneToday,
    pomodoroSessions.length,
    workoutLogs.length,
    calorieEntries.length,
  ]);

  const level = Math.max(1, Math.floor(xpTotal / 250) + 1);
  const levelProgress = (xpTotal % 250) / 250;

  const isEmptyWorkspace =
    !loading &&
    habits.length === 0 &&
    todos.length === 0 &&
    routines.length === 0 &&
    calorieEntries.length === 0;

  const popHabit = useCallback(
    async (habit: Habit) => {
      const prev = todayHabitCounts[habit.id] ?? 0;
      const res = await incrementHabit(habit.id, todayKey);
      gamification.recordAction('habit', habit.id);
      await refreshAll();
      return {
        nextCount: res.count,
        justFinished: prev < habit.target_per_day && res.count >= habit.target_per_day,
      };
    },
    [todayHabitCounts, todayKey, gamification, refreshAll],
  );

  const unpopHabit = useCallback(
    async (habit: Habit) => {
      await decrementHabit(habit.id, todayKey, 1);
      await refreshAll();
    },
    [todayKey, refreshAll],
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
      await refreshAll();
    },
    [refreshAll],
  );

  const removeHabitById = useCallback(
    async (habitId: string) => {
      await deleteHabit(habitId);
      await refreshAll();
    },
    [refreshAll],
  );

  const createTodo = useCallback(
    async (input: { title: string; priority: TodoPriority; notes?: string }) => {
      await addTodo({
        title: input.title.trim(),
        priority: input.priority,
        notes: input.notes?.trim() || undefined,
        dueDate: todayKey,
      });
      await refreshAll();
    },
    [todayKey, refreshAll],
  );

  const flipTodo = useCallback(
    async (todo: Todo) => {
      const becomingDone = todo.completed === 0;
      await toggleTodo(todo);
      if (becomingDone) {
        gamification.recordAction('todo', todo.id);
      }
      await refreshAll();
      return becomingDone;
    },
    [gamification, refreshAll],
  );

  const deleteTodoById = useCallback(
    async (id: string) => {
      await removeTodo(id);
      await refreshAll();
    },
    [refreshAll],
  );

  const reorderTodos = useCallback(
    async (orderedIds: string[]) => {
      if (orderedIds.length === 0) return;
      // Optimistically reorder active todos for instant tactile feedback
      setTodos((prev) => {
        const byId = new Map(prev.map((t) => [t.id, t]));
        const reorderedActive: Todo[] = [];
        for (const id of orderedIds) {
          const item = byId.get(id);
          if (item) reorderedActive.push(item);
        }
        const orderedSet = new Set(orderedIds);
        const remaining = prev.filter((t) => !orderedSet.has(t.id));
        return [...reorderedActive, ...remaining];
      });
      await updateTodoOrder(orderedIds);
      await refreshAll();
    },
    [refreshAll],
  );

  const logFocusMinutes = useCallback(
    async (minutes: number, linkedTodo?: Todo | null) => {
      const end = new Date();
      const start = new Date(end.getTime() - minutes * 60 * 1000);
      const id = await logPomodoroSession(
        start.toISOString(),
        end.toISOString(),
        minutes * 60,
        'focus',
        {
          linkedTodoId: linkedTodo?.id ?? null,
          linkedTodoTitle: linkedTodo?.title ?? null,
        },
      );
      gamification.recordAction('focus', id);
      await refreshAll();
    },
    [gamification, refreshAll],
  );

  const createRoutineWithExercises = useCallback(
    async (input: { name: string; description: string; goalTag?: string; exercises: string[] }) => {
      const routineId = await addRoutine(
        input.name.trim(),
        input.description.trim(),
        input.goalTag ?? 'Strength',
      );
      for (let i = 0; i < input.exercises.length; i++) {
        const exName = input.exercises[i].trim();
        if (!exName) continue;
        await addExercise({
          routineId,
          name: exName,
          sortOrder: i,
          modality: 'weighted_strength',
        });
      }
      await refreshAll();
    },
    [refreshAll],
  );

  const removeRoutineById = useCallback(
    async (id: string) => {
      await deleteRoutine(id);
      await refreshAll();
    },
    [refreshAll],
  );

  const completeWorkout = useCallback(
    async (input: {
      routine: RoutineWithExercises;
      durationSeconds: number;
      completedSetsByExercise: Record<string, number>;
      setsByExercise?: Record<string, LoggedArenaSet[]>;
    }) => {
      const endIso = nowIso();
      const startIso = new Date(
        Date.now() - Math.max(60, input.durationSeconds) * 1000,
      ).toISOString();
      const exercisesPayload =
        input.routine.exercises.length > 0
          ? input.routine.exercises.map((ex) => {
              const exSets = input.setsByExercise?.[ex.id];
              return {
                exerciseName: ex.name,
                setsCompleted: input.completedSetsByExercise[ex.id] ?? 3,
                modality: ex.modality ?? 'weighted_strength',
                sets: exSets
                  ? exSets.map((s) => ({
                      setNumber: s.setNumber,
                      weight: s.weight,
                      reps: s.reps,
                      completed: s.completed,
                      weightUnit: 'kg' as const,
                    }))
                  : undefined,
              };
            })
          : [{ exerciseName: input.routine.name, setsCompleted: 3 }];

      await logWorkoutSession({
        routineId: input.routine.id,
        notes: 'Logged in Energy Arena',
        exercises: exercisesPayload,
        startedAt: startIso,
        endedAt: endIso,
        activeDurationSeconds: Math.max(60, input.durationSeconds),
      });
      gamification.recordAction('workout', input.routine.id);
      await refreshAll();
    },
    [gamification, refreshAll],
  );

  const logMeal = useCallback(
    async (input: {
      foodName: string;
      calories: number;
      protein: number;
      carbs: number;
      fats: number;
      mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
    }) => {
      await addCalorieEntry({
        foodName: input.foodName.trim(),
        calories: Math.max(0, Math.round(input.calories)),
        protein: Math.max(0, Math.round(input.protein)),
        carbs: Math.max(0, Math.round(input.carbs)),
        fats: Math.max(0, Math.round(input.fats)),
        fiber: 4,
        mealType: input.mealType,
        consumedOn: todayKey,
      });
      gamification.recordAction('nutrition', input.foodName);
      await refreshAll();
    },
    [todayKey, gamification, refreshAll],
  );

  const removeMeal = useCallback(
    async (id: string) => {
      await deleteCalorieEntry(id);
      await refreshAll();
    },
    [refreshAll],
  );

  const updateCalorieTarget = useCallback(
    async (targetCalories: number) => {
      const next: CalorieGoal = {
        ...calorieGoal,
        calories: Math.max(1000, Math.min(5000, targetCalories)),
      };
      await setCalorieGoal(next);
      setCalorieGoalState(next);
    },
    [calorieGoal],
  );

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
      const h3 = await addHabit(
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
      const h5 = await addHabit(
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

      // Give a living day feel right away with partial completions + 5-day history!
      await incrementHabit(h1, todayKey);
      await incrementHabit(h2, todayKey);
      await incrementHabit(h2, todayKey);
      await incrementHabit(h2, todayKey);
      await incrementHabit(h2, todayKey);
      await incrementHabit(h2, todayKey);
      await incrementHabit(h4, todayKey);

      for (let d = 1; d <= 5; d++) {
        const dk = addLocalDays(todayKey, -d);
        await incrementHabit(h1, dk);
        await incrementHabit(h2, dk);
        if (d % 2 === 1) await incrementHabit(h3, dk);
        if (d <= 3) await incrementHabit(h5, dk);
      }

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
      const now = Date.now();
      await logPomodoroSession(
        new Date(now - 35 * 60 * 1000).toISOString(),
        new Date(now - 10 * 60 * 1000).toISOString(),
        25 * 60,
        'focus',
        { linkedTodoTitle: 'Polish hero illustrations for launch deck' },
      );

      // Routines
      const r1 = await addRoutine(
        'Upper Body Ignite',
        'Press, pull, and shoulder stability',
        'Strength',
      );
      await addExercise({ routineId: r1, name: 'Incline Dumbbell Press', sortOrder: 0 });
      await addExercise({ routineId: r1, name: 'Single-Arm Cable Row', sortOrder: 1 });
      await addExercise({ routineId: r1, name: 'Overhead Arnold Press', sortOrder: 2 });
      await addExercise({ routineId: r1, name: 'Weighted Chin-Ups', sortOrder: 3 });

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
      });
      await addExercise({
        routineId: r2,
        name: 'Hollow Body Rocks',
        sortOrder: 1,
        modality: 'bodyweight',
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

      // Historical meals across previous 3 days for a vibrant 7-day Flavor Rhythm chart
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
    } catch (err) {
      console.warn('[reboot] seedPlaygroundData error:', err);
    } finally {
      setSeeding(false);
    }
  }, [seeding, todayKey, refreshAll]);

  const value = useMemo<RebootDataContextValue>(
    () => ({
      loading,
      seeding,
      todayKey,
      habits,
      habitCompletions,
      todayHabitCounts,
      todos,
      pomodoroSessions,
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
      streakDays,
      mosaic28,
      isEmptyWorkspace,
      refreshAll,
      popHabit,
      unpopHabit,
      createHabit,
      removeHabitById,
      createTodo,
      flipTodo,
      deleteTodoById,
      reorderTodos,
      logFocusMinutes,
      createRoutineWithExercises,
      removeRoutineById,
      completeWorkout,
      logMeal,
      removeMeal,
      updateCalorieTarget,
      seedPlaygroundData,
    }),
    [
      loading,
      seeding,
      todayKey,
      habits,
      habitCompletions,
      todayHabitCounts,
      todos,
      pomodoroSessions,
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
      streakDays,
      mosaic28,
      isEmptyWorkspace,
      refreshAll,
      popHabit,
      unpopHabit,
      createHabit,
      removeHabitById,
      createTodo,
      flipTodo,
      deleteTodoById,
      reorderTodos,
      logFocusMinutes,
      createRoutineWithExercises,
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
