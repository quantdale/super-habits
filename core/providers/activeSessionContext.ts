import { createContext, useContext } from 'react';
import type { ActiveTimerIntent } from '@/features/pomodoro/pomodoro.domain';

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
};

export const ActiveSessionContext = createContext<ActiveSessionContextValue>({
  activeFocus: null,
  activeWorkout: null,
  refreshActiveSessions: () => Promise.resolve(),
});

export function useActiveSessions(): ActiveSessionContextValue {
  return useContext(ActiveSessionContext);
}
