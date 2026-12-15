import { useCallback, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { BackHandler, Platform } from 'react-native';
import {
  NavigationContext,
  type AppDestination,
  type AppSection,
  type SupportingDestination,
} from '@/core/providers/navigationContext';
import { isHistoryMirrorAvailable } from '@/core/providers/historyMirror';

export type {
  AppDestination,
  AppSection,
  SupportingDestination,
} from '@/core/providers/navigationContext';

const CORE_SECTIONS: readonly AppSection[] = [
  'overview',
  'todos',
  'habits',
  'pomodoro',
  'workout',
  'calories',
];

const SUPPORTING_DESTINATIONS: readonly SupportingDestination[] = [
  'momentum',
  'assistant',
  'settings',
];

const ALL_DESTINATIONS: readonly AppDestination[] = [...CORE_SECTIONS, ...SUPPORTING_DESTINATIONS];

function isCoreSection(dest: AppDestination): dest is AppSection {
  return (CORE_SECTIONS as readonly string[]).includes(dest);
}

/**
 * Canonical URL hash tokens for all 9 pages plus backwards-compatible aliases
 * (`#overview`, `#pomodoro`, `#calories`, `#progress`).
 */
const HASH_TO_DESTINATION: Record<string, AppDestination> = {
  atlas: 'overview',
  home: 'overview',
  today: 'overview',
  overview: 'overview',
  tasks: 'todos',
  todos: 'todos',
  rituals: 'habits',
  habits: 'habits',
  chronograph: 'pomodoro',
  focus: 'pomodoro',
  pomodoro: 'pomodoro',
  kinetics: 'workout',
  training: 'workout',
  gym: 'workout',
  workout: 'workout',
  alchemy: 'calories',
  nutrition: 'calories',
  calories: 'calories',
  specimens: 'momentum',
  streaks: 'momentum',
  passport: 'momentum',
  archive: 'momentum',
  vault: 'momentum',
  momentum: 'momentum',
  progress: 'momentum',
  assistant: 'assistant',
  settings: 'settings',
};

const DESTINATION_TO_HASH: Record<AppDestination, string> = {
  overview: 'overview',
  todos: 'todos',
  habits: 'habits',
  pomodoro: 'pomodoro',
  workout: 'workout',
  calories: 'calories',
  momentum: 'momentum',
  assistant: 'assistant',
  settings: 'settings',
};

const POPSTATE_RECHECK_MS = [40, 120, 260, 420, 800, 1400];

let applyDestinationFromHistory: ((dest: AppDestination) => void) | null = null;
let readActiveDestinationFromHistory: (() => AppDestination) | null = null;
let popStateRecheckTimers: ReturnType<typeof setTimeout>[] = [];

function clearPopStateRechecks(): void {
  for (const timer of popStateRecheckTimers) clearTimeout(timer);
  popStateRecheckTimers = [];
}

function readHistoryDestination(): AppDestination | null {
  if (!isHistoryMirrorAvailable()) return null;
  const raw = window.location.hash.replace(/^#/, '').trim().toLowerCase();
  return HASH_TO_DESTINATION[raw] ?? null;
}

function stampHistoryDestination(dest: AppDestination): void {
  if (!isHistoryMirrorAvailable()) return;
  window.history.pushState(window.history.state, '', `#${DESTINATION_TO_HASH[dest]}`);
}

function scheduleHistoryDestinationAdoption(): void {
  clearPopStateRechecks();
  const lastIndex = POPSTATE_RECHECK_MS.length - 1;
  popStateRecheckTimers = POPSTATE_RECHECK_MS.map((delay, index) =>
    setTimeout(() => {
      const apply = applyDestinationFromHistory;
      const readActive = readActiveDestinationFromHistory;
      if (!apply || !readActive) return;
      const stamped = readHistoryDestination();
      if (stamped) {
        if (stamped !== readActive()) {
          clearPopStateRechecks();
          apply(stamped);
        } else if (index === lastIndex) {
          clearPopStateRechecks();
        }
        return;
      }
      if (index === lastIndex) {
        clearPopStateRechecks();
        apply('overview');
        if (!readHistoryDestination()) {
          window.history.replaceState(window.history.state, '', '#overview');
        }
      }
    }, delay),
  );
}

const INITIAL_MOUNTED_DESTINATIONS: Record<AppDestination, boolean> = {
  overview: true,
  todos: false,
  habits: false,
  pomodoro: false,
  workout: false,
  calories: false,
  momentum: false,
  assistant: false,
  settings: false,
};

export function NavigationProvider({ children }: PropsWithChildren) {
  const [activeDestination, setActiveDestinationState] = useState<AppDestination>('overview');
  const [lastCoreSection, setLastCoreSection] = useState<AppSection>('overview');
  const [mountedDestinations, setMountedDestinations] = useState<Record<AppDestination, boolean>>(
    INITIAL_MOUNTED_DESTINATIONS,
  );
  const [isQuickCaptureOpen, setIsQuickCaptureOpen] = useState(false);
  const [pendingHabitFocusId, setPendingHabitFocusId] = useState<string | null>(null);

  const activeDestinationRef = useRef<AppDestination>(activeDestination);
  const lastCoreSectionRef = useRef<AppSection>(lastCoreSection);
  const scrollTargetsRef = useRef<Partial<Record<AppDestination, () => void>>>({});

  const registerScrollTarget = useCallback(
    (destination: AppDestination, scrollToTop: () => void) => {
      scrollTargetsRef.current[destination] = scrollToTop;
      return () => {
        if (scrollTargetsRef.current[destination] === scrollToTop) {
          delete scrollTargetsRef.current[destination];
        }
      };
    },
    [],
  );

  const applyDestination = useCallback((dest: AppDestination) => {
    if (!ALL_DESTINATIONS.includes(dest)) return;
    activeDestinationRef.current = dest;
    if (isCoreSection(dest)) {
      lastCoreSectionRef.current = dest;
      setLastCoreSection(dest);
    }
    setMountedDestinations((current) => (current[dest] ? current : { ...current, [dest]: true }));
    setActiveDestinationState(dest);
  }, []);

  const setActiveDestination = useCallback(
    (dest: AppDestination) => {
      const changed = activeDestinationRef.current !== dest;
      if (!changed) {
        // Re-selecting the active destination returns it smoothly to the top.
        scrollTargetsRef.current[dest]?.();
        return;
      }
      applyDestination(dest);
      stampHistoryDestination(dest);
    },
    [applyDestination],
  );

  const setActiveSection = useCallback(
    (section: AppSection) => {
      setActiveDestination(section);
    },
    [setActiveDestination],
  );

  const openQuickCapture = useCallback(() => setIsQuickCaptureOpen(true), []);
  const closeQuickCapture = useCallback(() => setIsQuickCaptureOpen(false), []);

  const returnToCoreSection = useCallback(() => {
    setActiveDestination(lastCoreSectionRef.current);
  }, [setActiveDestination]);

  const openSettings = useCallback(() => {
    setIsQuickCaptureOpen(false);
    setActiveDestination('settings');
  }, [setActiveDestination]);

  const closeSettings = useCallback(() => {
    if (activeDestinationRef.current === 'settings') {
      returnToCoreSection();
    }
  }, [returnToCoreSection]);

  const openAchievements = useCallback(() => {
    setIsQuickCaptureOpen(false);
    setActiveDestination('momentum');
  }, [setActiveDestination]);

  const closeAchievements = useCallback(() => {
    if (activeDestinationRef.current === 'momentum') {
      returnToCoreSection();
    }
  }, [returnToCoreSection]);

  const openAssistant = useCallback(() => {
    setIsQuickCaptureOpen(false);
    setActiveDestination('assistant');
  }, [setActiveDestination]);

  const closeAssistant = useCallback(() => {
    if (activeDestinationRef.current === 'assistant') {
      returnToCoreSection();
    }
  }, [returnToCoreSection]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!isCoreSection(activeDestinationRef.current)) {
        returnToCoreSection();
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [returnToCoreSection]);

  useEffect(() => {
    if (!isHistoryMirrorAvailable()) return;
    const stamped = readHistoryDestination();
    if (stamped && stamped !== activeDestinationRef.current) applyDestination(stamped);
    if (!readHistoryDestination()) {
      window.history.replaceState(
        window.history.state,
        '',
        `#${DESTINATION_TO_HASH[activeDestinationRef.current]}`,
      );
      scheduleHistoryDestinationAdoption();
    }
    applyDestinationFromHistory = applyDestination;
    const readActive = () => activeDestinationRef.current;
    readActiveDestinationFromHistory = readActive;
    const handlePopState = () => scheduleHistoryDestinationAdoption();
    window.addEventListener('popstate', handlePopState);
    return () => {
      if (applyDestinationFromHistory === applyDestination) applyDestinationFromHistory = null;
      if (readActiveDestinationFromHistory === readActive) readActiveDestinationFromHistory = null;
      window.removeEventListener('popstate', handlePopState);
    };
  }, [applyDestination]);

  const openHabit = useCallback(
    (habitId: string) => {
      setPendingHabitFocusId(habitId);
      setActiveDestination('habits');
    },
    [setActiveDestination],
  );

  const consumePendingHabitFocus = useCallback(() => {
    let pending = pendingHabitFocusId;
    setPendingHabitFocusId((current) => {
      pending = current;
      return null;
    });
    return pending;
  }, [pendingHabitFocusId]);

  const activeSection: AppSection = isCoreSection(activeDestination)
    ? activeDestination
    : lastCoreSection;

  const mountedSections: Record<AppSection, boolean> = {
    overview: mountedDestinations.overview,
    todos: mountedDestinations.todos,
    habits: mountedDestinations.habits,
    pomodoro: mountedDestinations.pomodoro,
    workout: mountedDestinations.workout,
    calories: mountedDestinations.calories,
  };

  return (
    <NavigationContext.Provider
      value={{
        activeSection,
        activeDestination,
        mountedSections,
        mountedDestinations,
        setActiveSection,
        setActiveDestination,
        registerScrollTarget,
        openHabit,
        consumePendingHabitFocus,
        isSettingsOpen: activeDestination === 'settings',
        openSettings,
        closeSettings,
        isQuickCaptureOpen,
        openQuickCapture,
        closeQuickCapture,
        isAchievementsOpen: activeDestination === 'momentum',
        openAchievements,
        closeAchievements,
        isAssistantOpen: activeDestination === 'assistant',
        openAssistant,
        closeAssistant,
      }}
    >
      {children}
    </NavigationContext.Provider>
  );
}
