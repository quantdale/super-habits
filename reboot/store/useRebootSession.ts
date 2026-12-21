import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Platform } from 'react-native';
import { useUnsavedDraft } from '@/core/ui/unsavedDrafts';
import { useRebootFX } from '@/reboot/rebootFxContext';
import {
  useRebootData,
  type RoutineExerciseWithSets,
  type RoutineWithExercises,
} from '@/reboot/store/useRebootData';

export type FocusSoundscapeId = 'silent' | 'rain' | 'hum' | 'vinyl';

export type LiveArenaSet = {
  setNumber: number;
  weight: number;
  reps: number;
  durationSeconds: number;
  weightUnit: 'kg' | 'lb';
  completed: boolean;
};

export type RebootSessionContextValue = {
  // Focus session (survives tab switches, wall-clock accurate — P02, P11, S08)
  focusDurationMin: number;
  focusRunning: boolean;
  focusStartedAtMs: number | null;
  focusElapsedTotalSec: number;
  focusSecondsLeft: number;
  focusOvershootSec: number;
  focusSoundscape: FocusSoundscapeId;
  focusLinkedTodoId: string | null;
  selectFocusPreset: (mins: number) => void;
  adjustFocusMinutes: (delta: number) => void;
  toggleFocusRunning: () => void;
  resetFocusSession: () => void;
  setFocusSoundscape: (sc: FocusSoundscapeId) => void;
  setFocusLinkedTodoId: (id: string | null) => void;

  // Live workout session (survives tab switches, wall-clock accurate — P02, P11, P14, S08)
  activeRoutine: RoutineWithExercises | null;
  workoutStartedAtMs: number | null;
  workoutElapsedSec: number;
  workoutRestSec: number;
  workoutLiveSets: Record<string, LiveArenaSet[]>;
  expandedDemoExId: string | null;
  setExpandedDemoExId: React.Dispatch<React.SetStateAction<string | null>>;
  startWorkoutSession: (routine: RoutineWithExercises) => void;
  cancelWorkoutSession: () => void;
  toggleWorkoutSet: (exId: string, idx: number) => void;
  updateWorkoutSetField: (
    exId: string,
    idx: number,
    field: 'weight' | 'reps' | 'durationSeconds',
    delta: number,
  ) => void;
  addWorkoutSetRow: (exId: string) => void;
  adjustWorkoutRest: (deltaSec: number) => void;
  skipWorkoutRest: () => void;
};

const RebootSessionContext = createContext<RebootSessionContextValue | null>(null);

export function buildInitialLiveSetsForExercise(
  ex: RoutineExerciseWithSets,
  defaultWeightUnit: 'kg' | 'lb',
): LiveArenaSet[] {
  const modality = ex.modality ?? 'weighted_strength';
  if (ex.sets && ex.sets.length > 0) {
    return ex.sets.map((s, idx) => ({
      setNumber: s.set_number ?? idx + 1,
      weight:
        modality === 'weighted_strength'
          ? typeof s.target_load === 'number' && Number.isFinite(s.target_load)
            ? s.target_load
            : 20
          : 0,
      reps:
        modality === 'timed'
          ? 0
          : typeof s.target_reps_min === 'number' && Number.isFinite(s.target_reps_min)
            ? s.target_reps_min
            : 10,
      durationSeconds:
        modality === 'timed'
          ? typeof s.target_duration_seconds === 'number' &&
            Number.isFinite(s.target_duration_seconds)
            ? s.target_duration_seconds
            : typeof s.active_seconds === 'number' && s.active_seconds > 0
              ? s.active_seconds
              : 45
          : 0,
      weightUnit: defaultWeightUnit,
      completed: false,
    }));
  }
  const defaultWeight = modality === 'weighted_strength' ? 20 : 0;
  const defaultReps = modality === 'timed' ? 0 : 10;
  const defaultDur = modality === 'timed' ? 45 : 0;
  return [1, 2, 3].map((setNumber) => ({
    setNumber,
    weight: defaultWeight,
    reps: defaultReps,
    durationSeconds: defaultDur,
    weightUnit: defaultWeightUnit,
    completed: false,
  }));
}

export function computeWallClockFocus(input: {
  durationMin: number;
  accumulatedSec: number;
  resumedAtMs: number | null;
  running: boolean;
  nowMs: number;
}): { elapsedTotalSec: number; secondsLeft: number; overshootSec: number } {
  const liveDelta =
    input.running && input.resumedAtMs !== null
      ? Math.max(0, (input.nowMs - input.resumedAtMs) / 1000)
      : 0;
  const elapsedTotalSec = Math.floor(Math.max(0, input.accumulatedSec + liveDelta));
  const totalSec = Math.max(60, input.durationMin * 60);
  const secondsLeft = Math.max(0, totalSec - elapsedTotalSec);
  const overshootSec = Math.max(0, elapsedTotalSec - totalSec);
  return { elapsedTotalSec, secondsLeft, overshootSec };
}

export function RebootSessionProvider({ children }: { children: React.ReactNode }) {
  const data = useRebootData();
  const { playSound } = useRebootFX();

  // ---- Focus state (wall-clock anchored) --------------------------------
  const [focusDurationMin, setFocusDurationMin] = useState(() =>
    Math.max(5, Math.min(90, data.pomodoroDefaultMinutes || 25)),
  );
  const [focusRunning, setFocusRunning] = useState(false);
  const [focusStartedAtMs, setFocusStartedAtMs] = useState<number | null>(null);
  const [focusResumedAtMs, setFocusResumedAtMs] = useState<number | null>(null);
  const [focusAccumulatedSec, setFocusAccumulatedSec] = useState(0);
  const [focusSoundscape, setFocusSoundscape] = useState<FocusSoundscapeId>('silent');
  const [focusLinkedTodoId, setFocusLinkedTodoId] = useState<string | null>(null);
  const focusChimedRef = useRef(false);
  const userTouchedDurationRef = useRef(false);

  // Sync restored/saved Pomodoro default duration while idle and untouched (S08).
  const prevDefaultMinRef = useRef(Math.max(5, Math.min(90, data.pomodoroDefaultMinutes || 25)));
  useEffect(() => {
    const nextDefault = Math.max(5, Math.min(90, data.pomodoroDefaultMinutes || 25));
    if (
      prevDefaultMinRef.current !== nextDefault &&
      !focusRunning &&
      focusAccumulatedSec === 0 &&
      !userTouchedDurationRef.current
    ) {
      prevDefaultMinRef.current = nextDefault;
      const timer = setTimeout(() => setFocusDurationMin(nextDefault), 0);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [data.pomodoroDefaultMinutes, focusRunning, focusAccumulatedSec]);

  // ---- Workout state (wall-clock anchored) ------------------------------
  const [activeRoutine, setActiveRoutine] = useState<RoutineWithExercises | null>(null);
  const [workoutStartedAtMs, setWorkoutStartedAtMs] = useState<number | null>(null);
  const [workoutRestEndMs, setWorkoutRestEndMs] = useState<number | null>(null);
  const [workoutLiveSets, setWorkoutLiveSets] = useState<Record<string, LiveArenaSet[]>>({});
  const [expandedDemoExId, setExpandedDemoExId] = useState<string | null>(null);
  const restChimedRef = useRef(false);

  // Shared wall-clock ticker while either Focus or Workout is active (P11).
  const [nowMs, setNowMs] = useState(() => Date.now());
  const needsTick = focusRunning || activeRoutine !== null || workoutRestEndMs !== null;

  useEffect(() => {
    if (!needsTick) return undefined;
    const syncNow = () => setNowMs(Date.now());
    const id = setInterval(syncNow, 500);
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncNow();
    });
    const onVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) syncNow();
    };
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
    }
    return () => {
      clearInterval(id);
      appSub.remove();
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
    };
  }, [needsTick]);

  const focusClock = useMemo(
    () =>
      computeWallClockFocus({
        durationMin: focusDurationMin,
        accumulatedSec: focusAccumulatedSec,
        resumedAtMs: focusResumedAtMs,
        running: focusRunning,
        nowMs,
      }),
    [focusDurationMin, focusAccumulatedSec, focusResumedAtMs, focusRunning, nowMs],
  );

  // Fire completion chime once when countdown hits 0.
  useEffect(() => {
    if (focusRunning && focusClock.secondsLeft === 0 && !focusChimedRef.current) {
      focusChimedRef.current = true;
      playSound('chime');
    }
  }, [focusRunning, focusClock.secondsLeft, playSound]);

  const workoutElapsedSec =
    activeRoutine && workoutStartedAtMs !== null
      ? Math.max(0, Math.floor((nowMs - workoutStartedAtMs) / 1000))
      : 0;

  const workoutRestSec =
    workoutRestEndMs !== null ? Math.max(0, Math.ceil((workoutRestEndMs - nowMs) / 1000)) : 0;

  useEffect(() => {
    if (workoutRestEndMs !== null && workoutRestSec === 0 && !restChimedRef.current) {
      restChimedRef.current = true;
      playSound('chime');
      const timer = setTimeout(() => setWorkoutRestEndMs(null), 0);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [workoutRestEndMs, workoutRestSec, playSound]);

  // Register active Focus / Workout sessions with the unsaved-draft guard so
  // PWA UpdateAvailableBanner warns before discarding live work (P02).
  const hasLiveSession = focusRunning || focusClock.elapsedTotalSec > 0 || activeRoutine !== null;
  useUnsavedDraft(
    hasLiveSession,
    `session:${focusStartedAtMs ?? 0}:${activeRoutine?.id ?? ''}:${workoutStartedAtMs ?? 0}`,
  );

  const selectFocusPreset = useCallback(
    (mins: number) => {
      userTouchedDurationRef.current = true;
      focusChimedRef.current = false;
      playSound('tick');
      setFocusRunning(false);
      setFocusStartedAtMs(null);
      setFocusResumedAtMs(null);
      setFocusAccumulatedSec(0);
      setFocusDurationMin(Math.max(5, Math.min(90, mins)));
    },
    [playSound],
  );

  const adjustFocusMinutes = useCallback(
    (delta: number) => {
      selectFocusPreset(focusDurationMin + delta);
    },
    [focusDurationMin, selectFocusPreset],
  );

  const toggleFocusRunning = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    if (focusRunning) {
      playSound('tap');
      const delta = focusResumedAtMs !== null ? Math.max(0, (now - focusResumedAtMs) / 1000) : 0;
      setFocusAccumulatedSec((prev) => prev + delta);
      setFocusResumedAtMs(null);
      setFocusRunning(false);
    } else {
      playSound('chime');
      if (focusStartedAtMs === null) {
        setFocusStartedAtMs(now);
      }
      setFocusResumedAtMs(now);
      setFocusRunning(true);
    }
  }, [focusRunning, focusResumedAtMs, focusStartedAtMs, playSound]);

  const resetFocusSession = useCallback(() => {
    const clampedDefault = Math.max(5, Math.min(90, data.pomodoroDefaultMinutes || 25));
    focusChimedRef.current = false;
    userTouchedDurationRef.current = false;
    setFocusRunning(false);
    setFocusStartedAtMs(null);
    setFocusResumedAtMs(null);
    setFocusAccumulatedSec(0);
    // Only apply the Settings default on reset if it actually changed while the
    // session was active/paused; otherwise preserve the user's selected preset.
    if (prevDefaultMinRef.current !== clampedDefault) {
      prevDefaultMinRef.current = clampedDefault;
      setFocusDurationMin(clampedDefault);
    }
  }, [data.pomodoroDefaultMinutes]);

  const startWorkoutSession = useCallback(
    (routine: RoutineWithExercises) => {
      playSound('chime');
      const init: Record<string, LiveArenaSet[]> = {};
      for (const ex of routine.exercises) {
        init[ex.id] = buildInitialLiveSetsForExercise(ex, data.workoutWeightUnit);
      }
      const now = Date.now();
      restChimedRef.current = false;
      setWorkoutLiveSets(init);
      setWorkoutStartedAtMs(now);
      setNowMs(now);
      setWorkoutRestEndMs(null);
      setExpandedDemoExId(routine.exercises[0]?.id ?? null);
      setActiveRoutine(routine);
    },
    [playSound, data.workoutWeightUnit],
  );

  const cancelWorkoutSession = useCallback(() => {
    restChimedRef.current = false;
    setActiveRoutine(null);
    setWorkoutStartedAtMs(null);
    setWorkoutRestEndMs(null);
    setWorkoutLiveSets({});
    setExpandedDemoExId(null);
  }, []);

  const toggleWorkoutSet = useCallback(
    (exId: string, idx: number) => {
      let triggeredRest = false;
      let toggled = false;
      setWorkoutLiveSets((prev) => {
        const rows = [...(prev[exId] ?? [])];
        const cur = rows[idx];
        if (!cur) return prev;
        toggled = true;
        const nextDone = !cur.completed;
        rows[idx] = { ...cur, completed: nextDone };
        triggeredRest = nextDone;
        return { ...prev, [exId]: rows };
      });
      if (!toggled) return;
      if (triggeredRest) {
        playSound('combo');
        const ex = activeRoutine?.exercises.find((e) => e.id === exId);
        const setRest = ex?.sets?.[idx]?.rest_seconds;
        const restSeconds =
          typeof setRest === 'number' && setRest > 0
            ? setRest
            : Math.max(15, data.workoutDefaultRestSeconds || 60);
        const now = Date.now();
        restChimedRef.current = false;
        setNowMs(now);
        setWorkoutRestEndMs(now + restSeconds * 1000);
      } else {
        playSound('tap');
      }
    },
    [activeRoutine, data.workoutDefaultRestSeconds, playSound],
  );

  const updateWorkoutSetField = useCallback(
    (exId: string, idx: number, field: 'weight' | 'reps' | 'durationSeconds', delta: number) => {
      playSound('tick');
      setWorkoutLiveSets((prev) => {
        const rows = [...(prev[exId] ?? [])];
        const cur = rows[idx];
        if (!cur) return prev;
        rows[idx] = { ...cur, [field]: Math.max(0, cur[field] + delta) };
        return { ...prev, [exId]: rows };
      });
    },
    [playSound],
  );

  const addWorkoutSetRow = useCallback(
    (exId: string) => {
      playSound('tap');
      setWorkoutLiveSets((prev) => {
        const rows = prev[exId] ?? [];
        const last = rows[rows.length - 1] ?? {
          weight: 20,
          reps: 10,
          durationSeconds: 45,
          weightUnit: data.workoutWeightUnit,
        };
        return {
          ...prev,
          [exId]: [
            ...rows,
            {
              setNumber: rows.length + 1,
              weight: last.weight,
              reps: last.reps,
              durationSeconds: last.durationSeconds,
              weightUnit: last.weightUnit,
              completed: false,
            },
          ],
        };
      });
    },
    [playSound, data.workoutWeightUnit],
  );

  const adjustWorkoutRest = useCallback(
    (deltaSec: number) => {
      playSound('tick');
      const now = Date.now();
      setNowMs(now);
      setWorkoutRestEndMs((prev) => {
        const base = prev !== null && prev > now ? prev : now;
        const next = base + deltaSec * 1000;
        return next > now ? next : null;
      });
    },
    [playSound],
  );

  const skipWorkoutRest = useCallback(() => {
    restChimedRef.current = true;
    setWorkoutRestEndMs(null);
  }, []);

  const value = useMemo<RebootSessionContextValue>(
    () => ({
      focusDurationMin,
      focusRunning,
      focusStartedAtMs,
      focusElapsedTotalSec: focusClock.elapsedTotalSec,
      focusSecondsLeft: focusClock.secondsLeft,
      focusOvershootSec: focusClock.overshootSec,
      focusSoundscape,
      focusLinkedTodoId,
      selectFocusPreset,
      adjustFocusMinutes,
      toggleFocusRunning,
      resetFocusSession,
      setFocusSoundscape,
      setFocusLinkedTodoId,
      activeRoutine,
      workoutStartedAtMs,
      workoutElapsedSec,
      workoutRestSec,
      workoutLiveSets,
      expandedDemoExId,
      setExpandedDemoExId,
      startWorkoutSession,
      cancelWorkoutSession,
      toggleWorkoutSet,
      updateWorkoutSetField,
      addWorkoutSetRow,
      adjustWorkoutRest,
      skipWorkoutRest,
    }),
    [
      focusDurationMin,
      focusRunning,
      focusStartedAtMs,
      focusClock.elapsedTotalSec,
      focusClock.secondsLeft,
      focusClock.overshootSec,
      focusSoundscape,
      focusLinkedTodoId,
      selectFocusPreset,
      adjustFocusMinutes,
      toggleFocusRunning,
      resetFocusSession,
      activeRoutine,
      workoutStartedAtMs,
      workoutElapsedSec,
      workoutRestSec,
      workoutLiveSets,
      expandedDemoExId,
      startWorkoutSession,
      cancelWorkoutSession,
      toggleWorkoutSet,
      updateWorkoutSetField,
      addWorkoutSetRow,
      adjustWorkoutRest,
      skipWorkoutRest,
    ],
  );

  return React.createElement(RebootSessionContext.Provider, { value }, children);
}

export function useRebootSession(): RebootSessionContextValue {
  const ctx = useContext(RebootSessionContext);
  if (!ctx) throw new Error('useRebootSession must be inside RebootSessionProvider');
  return ctx;
}
