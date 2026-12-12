import { createContext, useContext } from 'react';
import type { ActiveTimerIntent } from '@/features/pomodoro/pomodoro.domain';
import type { WorkoutSessionDraft } from '@/features/workout/workout.data';
import { buildSessionExerciseInputs, buildTimerSequence } from '@/features/workout/workout.domain';

export type ActiveFocusSummary = {
  mode: ActiveTimerIntent['mode'];
  paused: boolean;
  remainingSeconds: number;
  label: string;
};

export type ActiveWorkoutSummary = {
  routineName: string;
  completedSets: number;
  totalSets: number;
};

export type ActiveSessionContextValue = {
  activeFocus: ActiveFocusSummary | null;
  activeWorkout: ActiveWorkoutSummary | null;
  refreshActiveSessions: () => Promise<void>;
  toggleFocusPause: () => Promise<void>;
  registerFocusToggleHandler: (handler: () => void | Promise<void>) => () => void;
};

export const ActiveSessionContext = createContext<ActiveSessionContextValue>({
  activeFocus: null,
  activeWorkout: null,
  refreshActiveSessions: () => Promise.resolve(),
  toggleFocusPause: () => Promise.resolve(),
  registerFocusToggleHandler: () => () => {},
});

export function summarizeActiveWorkoutDraft(
  draft: WorkoutSessionDraft | null,
): ActiveWorkoutSummary | null {
  if (!draft?.routineSnapshot) return null;
  const phases = buildTimerSequence(buildSessionExerciseInputs(draft.routineSnapshot));
  const dispositions = draft.dispositions ?? {};
  let totalSets = 0;
  let completedSets = 0;
  for (let i = 0; i < phases.length; i++) {
    if (phases[i].phase !== 'active') continue;
    totalSets += 1;
    if (dispositions[i] === 'completed') {
      completedSets += 1;
    }
  }
  const routineName = draft.routineSnapshot.name?.trim() || 'Active workout';
  return {
    routineName,
    completedSets,
    totalSets,
  };
}

export function useActiveSessions(): ActiveSessionContextValue {
  return useContext(ActiveSessionContext);
}
