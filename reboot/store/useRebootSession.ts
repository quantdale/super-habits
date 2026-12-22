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
import {
  changeStudioFocus,
  chooseStudioFocusTodo,
  recoverStudioFocus,
} from '@/features/pomodoro/pomodoro.data';
import {
  studioFocusElapsedMs,
  toggleStudioFocus,
  type FocusTarget,
  type StudioFocusSession,
} from '@/features/pomodoro/pomodoro.domain';
import { createId } from '@/lib/id';
import { getSaveFailureMessage } from '@/core/storage/storageSafety';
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

type FocusIntent =
  | { kind: 'start'; minutes: number }
  | { kind: 'task'; todo: NonNullable<FocusTarget> }
  | { kind: 'assign'; todo: FocusTarget }
  | { kind: 'preset'; minutes: number }
  | { kind: 'engage' | 'pause' | 'resume' | 'finish' | 'manual' | 'discard' };

export type RebootSessionContextValue = {
  focusPhase: 'loading' | 'error' | 'idle' | 'running' | 'paused';
  /** A Finish or manual log is being written. */
  focusSaving: boolean;
  focusDurationMin: number;
  focusElapsedTotalSec: number;
  focusSoundscape: FocusSoundscapeId;
  focusTarget: FocusTarget;
  /** The clock ran while the app was hidden, or a session outlived a competing launch. */
  focusNotice: 'background' | 'kept' | null;
  retryFocusRecovery: () => void;
  dispatchFocus: (intent: FocusIntent) => Promise<void>;
  setFocusSoundscape: (sc: FocusSoundscapeId) => void;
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

export function RebootSessionProvider({ children }: { children: React.ReactNode }) {
  const data = useRebootData();
  const { playSound, showError, triggerMilestone } = useRebootFX();
  const [focusSoundscape, setFocusSoundscape] = useState<FocusSoundscapeId>('silent');
  const [focusNotice, setFocusNotice] = useState<RebootSessionContextValue['focusNotice']>(null);
  const [focusSaving, setFocusSaving] = useState(false);
  const focusLock = useRef(false);
  const focusChimedRef = useRef(false);
  /** Reused after a failed manual log, so an uncertain commit cannot be logged twice. */
  const manualId = useRef<string | null>(null);
  const [idleTarget, setIdleTarget] = useState<FocusTarget>(null);
  const [preset, setPreset] = useState<{ minutes: number; defaultMinutes: number } | null>(null);
  const [recovery, setRecovery] = useState<'loading' | 'ready' | 'error'>('loading');
  const recoveryRead = useRef<Promise<void> | null>(null);
  const currentFocus = useRef<StudioFocusSession | null>(null);
  const [live, setLive] = useState<StudioFocusSession | null>(null);
  const defaultMinutes = data.pomodoroDefaultMinutes;
  const focusDurationMin =
    live?.durationMin ??
    (preset?.defaultMinutes === defaultMinutes ? preset.minutes : defaultMinutes);
  const focusTarget = useMemo<FocusTarget>(() => {
    if (live) return live.target;
    // An idle choice follows its task: renamed, or gone once completed or deleted.
    const todo = idleTarget && data.todos.find((t) => t.id === idleTarget.id && !t.completed);
    return todo ? { id: todo.id, title: todo.title } : null;
  }, [live, idleTarget, data.todos]);
  const focusPhase =
    recovery !== 'ready'
      ? recovery
      : !live
        ? 'idle'
        : live.resumedAtMs === null
          ? 'paused'
          : 'running';
  const focusRunning = focusPhase === 'running';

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
    let wasHidden = false;
    const onVisibility = () => {
      if (document.hidden) {
        wasHidden = focusRunning;
      } else {
        syncNow();
        if (wasHidden) setFocusNotice('background');
        wasHidden = false;
      }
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
  }, [needsTick, focusRunning]);

  const focusElapsedTotalSec = live ? Math.floor(studioFocusElapsedMs(live, nowMs) / 1000) : 0;
  useEffect(() => {
    if (focusRunning && focusElapsedTotalSec >= focusDurationMin * 60 && !focusChimedRef.current) {
      focusChimedRef.current = true;
      playSound('chime');
    }
  }, [focusRunning, focusElapsedTotalSec, focusDurationMin, playSound]);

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
  const hasLiveSession = live !== null || activeRoutine !== null;
  useUnsavedDraft(
    hasLiveSession,
    `session:${live?.startedAtMs ?? 0}:${activeRoutine?.id ?? ''}:${workoutStartedAtMs ?? 0}`,
  );

  const publishFocus = useCallback((next: StudioFocusSession | null) => {
    currentFocus.current = next;
    setLive(next);
    setNowMs(Date.now());
    setFocusNotice(null);
  }, []);

  // A launch can arrive before the first Focus visit. Share one read and
  // resolve it before accepting the launch, never replay from screen props.
  const recover = useCallback(() => {
    recoveryRead.current ??= recoverStudioFocus()
      .then((saved) => {
        const { session } = saved;
        focusChimedRef.current =
          session !== null &&
          studioFocusElapsedMs(session, Date.now()) >= session.durationMin * 60_000;
        publishFocus(session);
        setIdleTarget(saved.target);
        setRecovery('ready');
      })
      .catch((error: unknown) => {
        recoveryRead.current = null;
        setRecovery('error');
        throw error;
      });
    return recoveryRead.current;
  }, [publishFocus]);
  const retryFocusRecovery = useCallback(() => {
    void recover().catch(() => {
      /* The error state exposes Retry. */
    });
  }, [recover]);
  useEffect(() => {
    if (!data.loading) retryFocusRecovery();
  }, [data.loading, retryFocusRecovery]);

  const dispatchFocus = useCallback(
    async (intent: FocusIntent) => {
      // One change at a time: a second press while the first is being written is dropped.
      if (focusLock.current) return;
      if (intent.kind === 'preset') {
        if (currentFocus.current) return;
        manualId.current = null;
        setPreset({ minutes: intent.minutes, defaultMinutes });
        return;
      }
      const logging = intent.kind === 'finish' || intent.kind === 'manual';
      const now = Date.now();
      focusLock.current = true;
      if (logging) setFocusSaving(true);
      try {
        await recover();
        const session = currentFocus.current;
        const change = async (next: StudioFocusSession | null) => {
          await changeStudioFocus(session, next);
          publishFocus(next);
        };
        switch (intent.kind) {
          case 'task':
          case 'assign': {
            if (intent.kind === 'task' && session) {
              if (session.target?.id !== intent.todo.id) setFocusNotice('kept');
              return;
            }
            const target = intent.todo && { id: intent.todo.id, title: intent.todo.title };
            if (session) {
              await change({ ...session, target });
            } else {
              manualId.current = null;
              await chooseStudioFocusTodo(target);
              setIdleTarget(target);
            }
            return;
          }
          case 'start':
          case 'engage':
            if (session) {
              setFocusNotice('kept');
              return;
            }
            await change({
              id: createId('pom'),
              target: intent.kind === 'start' ? null : focusTarget,
              durationMin: intent.kind === 'start' ? intent.minutes : focusDurationMin,
              startedAtMs: now,
              accumulatedMs: 0,
              resumedAtMs: now,
            });
            focusChimedRef.current = false;
            manualId.current = null;
            setIdleTarget(null);
            playSound('chime');
            return;
          case 'pause':
          case 'resume':
            if (session && (intent.kind === 'resume') === (session.resumedAtMs === null)) {
              await change(toggleStudioFocus(session, now));
            }
            return;
          case 'discard':
            if (session) await change(null);
            return;
          case 'manual':
          case 'finish': {
            if ((intent.kind === 'manual') !== (session === null)) return;
            // Persist the exact active interval first so a failed insert can be
            // retried after reload without billing time spent fixing storage.
            let frozen = session;
            if (session && session.resumedAtMs !== null) {
              frozen = toggleStudioFocus(session, now);
              await change(frozen);
            }
            const target = frozen ? frozen.target : focusTarget;
            const seconds = await data.logFocusMinutes(
              frozen
                ? { kind: 'finish', session: frozen }
                : {
                    kind: 'manual',
                    id: (manualId.current ??= createId('pom')),
                    target,
                    durationMin: focusDurationMin,
                    anchorMs: now,
                  },
            );
            manualId.current = null;
            publishFocus(null);
            setIdleTarget(null);
            const minutes = Math.round(seconds / 60);
            triggerMilestone({
              title: `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} logged`,
              subtitle: target ? `Saved to “${target.title}”.` : 'Saved to your focus time.',
              xp: 0,
              badgeKind: 'focus',
              accentColor: '#9F75FF',
              ctaLabel: 'Continue',
            });
            return;
          }
        }
      } catch (error) {
        showError(
          logging ? 'Focus log failed' : 'Focus change failed',
          getSaveFailureMessage(error, 'Could not save your focus session. Try again.'),
        );
        // What was stored, not what this press hoped for, is what a retry must build on.
        recoveryRead.current = null;
        await recover().catch(() => undefined);
      } finally {
        focusLock.current = false;
        setFocusSaving(false);
      }
    },
    [
      recover,
      publishFocus,
      defaultMinutes,
      focusTarget,
      focusDurationMin,
      data,
      playSound,
      triggerMilestone,
      showError,
    ],
  );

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
      focusPhase,
      focusSaving,
      focusElapsedTotalSec,
      focusTarget,
      focusSoundscape,
      focusNotice,
      retryFocusRecovery,
      dispatchFocus,
      setFocusSoundscape,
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
      focusPhase,
      focusSaving,
      focusElapsedTotalSec,
      focusTarget,
      focusSoundscape,
      focusNotice,
      retryFocusRecovery,
      dispatchFocus,
      setFocusSoundscape,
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
