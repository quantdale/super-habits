import { useCallback, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { getPomodoroActiveTimer, savePomodoroActiveTimer } from '@/features/pomodoro/pomodoro.data';
import {
  computeResumeDeadlineIso,
  timerEndNotificationCopy,
  type ActiveTimerIntent,
} from '@/features/pomodoro/pomodoro.domain';
import { cancelScheduledNotification, scheduleTimerEndNotification } from '@/lib/notifications';
import { getWorkoutSessionDraft, type WorkoutSessionDraft } from '@/features/workout/workout.data';
import { subscribeActiveSessionChanged } from '@/core/events/activeSessionBus';
import {
  ActiveSessionContext,
  summarizeActiveWorkoutDraft,
  type ActiveFocusSummary,
} from '@/core/providers/activeSessionContext';

function summarizeFocus(
  intent: ActiveTimerIntent | null,
  nowMs: number,
): ActiveFocusSummary | null {
  if (!intent) return null;
  const paused = intent.state === 'paused' || intent.pausedRemainingSeconds != null;
  let remainingSeconds = intent.totalSeconds;
  if (paused && typeof intent.pausedRemainingSeconds === 'number') {
    remainingSeconds = Math.max(0, Math.round(intent.pausedRemainingSeconds));
  } else if (intent.runningDeadlineIso) {
    const endMs = Date.parse(intent.runningDeadlineIso);
    if (Number.isFinite(endMs)) {
      remainingSeconds = Math.max(0, Math.ceil((endMs - nowMs) / 1000));
    }
  }
  const label =
    intent.mode === 'focus'
      ? 'Focus session'
      : intent.mode === 'short_break'
        ? 'Short break'
        : 'Long break';
  return {
    mode: intent.mode,
    paused,
    remainingSeconds,
    label,
  };
}

function summarizeWorkout(draft: WorkoutSessionDraft | null) {
  return summarizeActiveWorkoutDraft(draft);
}

export function ActiveSessionProvider({ children }: PropsWithChildren) {
  const [focusIntent, setFocusIntent] = useState<ActiveTimerIntent | null>(null);
  const [workoutDraft, setWorkoutDraft] = useState<WorkoutSessionDraft | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const refreshActiveSessions = useCallback(async () => {
    try {
      const [intent, draft] = await Promise.all([
        getPomodoroActiveTimer().catch(() => null),
        getWorkoutSessionDraft().catch(() => null),
      ]);
      setFocusIntent(intent);
      setWorkoutDraft(draft);
      setNowMs(Date.now());
    } catch {
      // Best-effort read from canonical SQLite app_meta.
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => refreshActiveSessions());
    const unsubscribe = subscribeActiveSessionChanged(() => {
      void refreshActiveSessions();
    });
    const poll = setInterval(() => {
      void refreshActiveSessions();
    }, 5_000);
    return () => {
      unsubscribe();
      clearInterval(poll);
    };
  }, [refreshActiveSessions]);

  const isFocusRunning =
    focusIntent != null &&
    focusIntent.state !== 'paused' &&
    focusIntent.pausedRemainingSeconds == null;

  useEffect(() => {
    if (!isFocusRunning) return;
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [isFocusRunning]);

  const activeFocus = useMemo(() => summarizeFocus(focusIntent, nowMs), [focusIntent, nowMs]);
  const activeWorkout = useMemo(() => summarizeWorkout(workoutDraft), [workoutDraft]);

  const focusToggleHandlerRef = useRef<(() => void | Promise<void>) | null>(null);
  const focusToggleInFlightRef = useRef(false);

  const registerFocusToggleHandler = useCallback((handler: () => void | Promise<void>) => {
    focusToggleHandlerRef.current = handler;
    return () => {
      if (focusToggleHandlerRef.current === handler) {
        focusToggleHandlerRef.current = null;
      }
    };
  }, []);

  const toggleFocusPause = useCallback(async () => {
    if (focusToggleInFlightRef.current) return;
    focusToggleInFlightRef.current = true;
    try {
      if (focusToggleHandlerRef.current) {
        await focusToggleHandlerRef.current();
        await refreshActiveSessions();
        return;
      }
      const current = await getPomodoroActiveTimer();
      if (!current) return;
      const now = Date.now();
      const isPaused = current.state === 'paused' || current.pausedRemainingSeconds != null;
      await cancelScheduledNotification(current.notificationId ?? null).catch(() => undefined);
      let nextIntent: ActiveTimerIntent;
      if (isPaused) {
        const remainingSeconds = Math.max(
          1,
          Math.round(current.pausedRemainingSeconds ?? current.totalSeconds),
        );
        const { title, body } = timerEndNotificationCopy(current.mode);
        const nextNotificationId = await scheduleTimerEndNotification(
          remainingSeconds,
          title,
          body,
        ).catch(() => null);
        nextIntent = {
          ...current,
          state: 'running',
          notificationId: nextNotificationId,
          runningDeadlineIso: computeResumeDeadlineIso(now, remainingSeconds),
          pausedRemainingSeconds: null,
        };
      } else {
        nextIntent = {
          ...current,
          state: 'paused',
          notificationId: null,
          runningDeadlineIso: null,
          pausedRemainingSeconds:
            current.runningDeadlineIso && Number.isFinite(Date.parse(current.runningDeadlineIso))
              ? Math.max(1, Math.ceil((Date.parse(current.runningDeadlineIso) - now) / 1000))
              : current.totalSeconds,
        };
      }
      await savePomodoroActiveTimer(nextIntent);
      setFocusIntent(nextIntent);
      setNowMs(now);
    } catch {
      // Best-effort toggle against canonical SQLite app_meta.
    } finally {
      focusToggleInFlightRef.current = false;
    }
  }, [refreshActiveSessions]);

  const value = useMemo(
    () => ({
      activeFocus,
      activeWorkout,
      refreshActiveSessions,
      toggleFocusPause,
      registerFocusToggleHandler,
    }),
    [
      activeFocus,
      activeWorkout,
      refreshActiveSessions,
      toggleFocusPause,
      registerFocusToggleHandler,
    ],
  );

  return <ActiveSessionContext.Provider value={value}>{children}</ActiveSessionContext.Provider>;
}
