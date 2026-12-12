import { useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { getPomodoroActiveTimer } from '@/features/pomodoro/pomodoro.data';
import type { ActiveTimerIntent } from '@/features/pomodoro/pomodoro.domain';
import { getWorkoutSessionDraft, type WorkoutSessionDraft } from '@/features/workout/workout.data';
import { subscribeActiveSessionChanged } from '@/core/events/activeSessionBus';
import {
  ActiveSessionContext,
  type ActiveFocusSummary,
  type ActiveWorkoutSummary,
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

function summarizeWorkout(draft: WorkoutSessionDraft | null): ActiveWorkoutSummary | null {
  if (!draft) return null;
  const exercises = draft.routineSnapshot?.exercises ?? [];
  let totalSets = 0;
  for (const ex of exercises) {
    totalSets += ex.sets?.length ?? 0;
  }
  const completedSets = Object.values(draft.dispositions ?? {}).filter(
    (status) => status === 'completed',
  ).length;
  const routineName = draft.routineSnapshot?.name?.trim() || 'Active workout';
  return {
    routineName,
    completedSets,
    totalSets: Math.max(totalSets, completedSets),
  };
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

  const value = useMemo(
    () => ({ activeFocus, activeWorkout, refreshActiveSessions }),
    [activeFocus, activeWorkout, refreshActiveSessions],
  );

  return <ActiveSessionContext.Provider value={value}>{children}</ActiveSessionContext.Provider>;
}
