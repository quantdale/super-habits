import { createContext, useContext } from 'react';

/**
 * The six core product modules. "pomodoro" and "calories" remain canonical
 * internal keys while UI labels are "Focus" and "Nutrition".
 */
export type AppSection = 'overview' | 'todos' | 'habits' | 'pomodoro' | 'workout' | 'calories';

/**
 * Supporting destinations in `RebootAppShell`: `momentum` (Passport) renders in
 * the main studio canvas, while `settings` and `assistant` open the full-screen
 * Settings modal over the current studio, including Passport.
 */
export type SupportingDestination = 'momentum' | 'assistant' | 'settings';

/** All nine navigable destinations in the V2 Living Sanctuary shell (`RebootAppShell`). */
export type AppDestination = AppSection | SupportingDestination;

/** Transient dialog, never a route or hash destination. */
export type ShellSheet = 'capture' | 'themes' | 'demo';

/** Settings groups another screen may link straight to. */
const SETTINGS_TARGETS = ['reminders', 'focus', 'workout', 'nutrition'] as const;
export type SettingsTarget = (typeof SETTINGS_TARGETS)[number];

/**
 * `openSettings` is also passed straight to `onPress`, so its argument can be a
 * press event. Anything that is not a known group opens Settings at the top.
 */
export function toSettingsTarget(value: unknown): SettingsTarget | null {
  return SETTINGS_TARGETS.find((target) => target === value) ?? null;
}

export type NavigationContextValue = {
  /** Currently active core module (kept for backwards compatibility with core callers). */
  activeSection: AppSection;
  /** Studio under Settings/Assistant, including Passport. */
  activeStudio: AppSection | 'momentum';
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
  /** Opens Settings, at one group's section when given. */
  openSettings: (target?: SettingsTarget) => void;
  /** The section this visit to Settings should land on. */
  settingsTarget: SettingsTarget | null;
  closeSettings: () => void;
  shellSheet: ShellSheet | null;
  openShellSheet: (sheet: ShellSheet) => void;
  closeShellSheet: () => void;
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
