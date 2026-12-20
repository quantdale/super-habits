import { createContext, useContext } from 'react';

/**
 * The six core product modules. "pomodoro" and "calories" remain canonical
 * internal keys while UI labels are "Focus" and "Nutrition".
 */
export type AppSection = 'overview' | 'todos' | 'habits' | 'pomodoro' | 'workout' | 'calories';

/**
 * Supporting destinations in `RebootAppShell`: `momentum` (Passport) renders in
 * the main studio canvas, while `settings` and `assistant` open the full-screen
 * Settings modal over the last core studio.
 */
export type SupportingDestination = 'momentum' | 'assistant' | 'settings';

/** All nine navigable destinations in the V2 Living Sanctuary shell (`RebootAppShell`). */
export type AppDestination = AppSection | SupportingDestination;

export type NavigationContextValue = {
  /** Currently active core module (kept for backwards compatibility with core callers). */
  activeSection: AppSection;
  /** Currently visible page among all 9 destinations (6 core + 3 supporting). */
  activeDestination: AppDestination;
  /** Lazy-mount map for core modules. */
  mountedSections: Record<AppSection, boolean>;
  /** Lazy-mount map for all 9 destinations. */
  mountedDestinations: Record<AppDestination, boolean>;
  setActiveSection: (section: AppSection) => void;
  setActiveDestination: (destination: AppDestination) => void;
  /** Register a scroll-to-top callback for re-selecting the active destination. */
  registerScrollTarget: (destination: AppDestination, scrollToTop: () => void) => () => void;
  openHabit: (habitId: string) => void;
  consumePendingHabitFocus: () => string | null;
  isSettingsOpen: boolean;
  openSettings: () => void;
  closeSettings: () => void;
  isQuickCaptureOpen: boolean;
  openQuickCapture: () => void;
  closeQuickCapture: () => void;
  isAchievementsOpen: boolean;
  openAchievements: () => void;
  closeAchievements: () => void;
  isAssistantOpen: boolean;
  openAssistant: () => void;
  closeAssistant: () => void;
};

const NavigationContext = createContext<NavigationContextValue | null>(null);

export function useAppNavigation(): NavigationContextValue {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useAppNavigation must be used within a NavigationProvider');
  }
  return context;
}

export { NavigationContext };
