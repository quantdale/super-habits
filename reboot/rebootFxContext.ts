import { createContext, useContext, type ReactNode } from 'react';

/** How long an error message stays on screen. */
export const ERROR_MESSAGE_MS = 3800;

export type SoundKind =
  'pop' | 'complete' | 'celebrate' | 'tap' | 'chime' | 'splash' | 'combo' | 'tick' | 'fanfare';

export type MilestonePayload = {
  title: string;
  subtitle: string;
  xp?: number;
  /** Finished artwork to show instead of the stock badge. */
  art?: ReactNode;
  badgeKind?: 'flame' | 'focus' | 'mover' | 'star' | 'bloom' | 'hydration';
  accentColor?: string;
  ctaLabel?: string;
};

export type RebootFXContextValue = {
  soundEnabled: boolean;
  setSoundEnabled: (v: boolean) => void;
  reduceMotion: boolean;
  playSound: (kind: SoundKind) => void;
  triggerBurst: (opts: {
    title: string;
    subtitle?: string;
    xp?: number;
    color?: string;
    celebratePip?: boolean;
  }) => void;
  showError: (title: string, subtitle?: string) => void;
  triggerMilestone: (opts: MilestonePayload) => void;
};

export const RebootFXContext = createContext<RebootFXContextValue | null>(null);

export function useRebootFX(): RebootFXContextValue {
  const ctx = useContext(RebootFXContext);
  if (!ctx) throw new Error('useRebootFX must be inside RebootFXProvider');
  return ctx;
}
