import { useCallback, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { BackHandler, Platform } from 'react-native';
import { usePathname } from 'expo-router';
import {
  NavigationContext,
  toSettingsTarget,
  type AppDestination,
  type AppSection,
  type SettingsTarget,
  type SupportingDestination,
  type ShellSheet,
} from '@/core/providers/navigationContext';
import { isHistoryMirrorAvailable, keepMarksOnRewrite } from '@/core/providers/historyMirror';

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

const SHELL_SHEETS: readonly ShellSheet[] = ['capture', 'themes', 'demo'];

const ALL_DESTINATIONS: readonly AppDestination[] = [...CORE_SECTIONS, ...SUPPORTING_DESTINATIONS];

function isCoreSection(dest: AppDestination): dest is AppSection {
  return (CORE_SECTIONS as readonly string[]).includes(dest);
}

/** Settings and Assistant open over a studio instead of replacing it. */
function isModal(dest: AppDestination): dest is 'settings' | 'assistant' {
  return dest === 'settings' || dest === 'assistant';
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

function readHistoryState(): Record<string, unknown> {
  return (window.history.state as Record<string, unknown> | null) ?? {};
}

function readShellSheet(): ShellSheet | null {
  if (!isHistoryMirrorAvailable()) return null;
  const { shellSheet } = readHistoryState();
  return SHELL_SHEETS.find((sheet) => sheet === shellSheet) ?? null;
}

// Browsers without a capture phase on window (Chromium) call popstate listeners
// in the order they were added. Expo Router adds its own once it mounts, long
// before the SQLite-gated provider, so ours has to be added at module load. It
// is added once and does nothing while no provider is mounted.
let handlePopState: ((event: PopStateEvent) => void) | null = null;
if (isHistoryMirrorAvailable()) {
  // Also at module load: the router first rewrites the entry before we mount.
  keepMarksOnRewrite(window.history, window.location);
  window.addEventListener('popstate', (event) => handlePopState?.(event), true);
}

function initialNavigation() {
  const destination = readHistoryDestination() ?? 'overview';
  const modal = isModal(destination);
  const opener = modal ? readHistoryState().studioBeforeSettings : null;
  const studio = modal
    ? opener === 'momentum'
      ? opener
      : (CORE_SECTIONS.find((section) => section === opener) ?? 'overview')
    : destination;
  return { destination, studio } as const;
}

function stampHistoryDestination(dest: AppDestination, from: AppDestination): void {
  if (!isHistoryMirrorAvailable()) return;
  const previous = readHistoryState();
  const state = {
    ...previous,
    shellSheet: null,
    studioBeforeSettings: isModal(dest) ? from : null,
  };
  const hash = `#${DESTINATION_TO_HASH[dest]}`;
  // Themes -> Settings replaces the picker, so Back restores the studio directly.
  if (previous.shellSheet) window.history.replaceState(state, '', hash);
  else window.history.pushState(state, '', hash);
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
  const [initial] = useState(initialNavigation);
  const [activeDestination, setActiveDestinationState] = useState<AppDestination>(
    initial.destination,
  );
  const [activeStudio, setActiveStudio] = useState<AppSection | 'momentum'>(initial.studio);
  const [lastCoreSection, setLastCoreSection] = useState<AppSection>(
    initial.studio === 'momentum' ? 'overview' : initial.studio,
  );
  const [mountedDestinations, setMountedDestinations] = useState<Record<AppDestination, boolean>>(
    () => ({
      ...INITIAL_MOUNTED_DESTINATIONS,
      [initial.studio]: true,
      [initial.destination]: true,
    }),
  );
  const [shellSheet, setShellSheet] = useState<ShellSheet | null>(readShellSheet);
  const [settingsTarget, setSettingsTarget] = useState<SettingsTarget | null>(null);
  const [pendingHabitFocusId, setPendingHabitFocusId] = useState<string | null>(null);

  const activeDestinationRef = useRef<AppDestination>(activeDestination);
  const lastCoreSectionRef = useRef<AppSection>(lastCoreSection);
  // history.back() is asynchronous: a second Close or Escape before it lands would
  // also go back over the studio behind the overlay, or leave the app.
  const goingBackRef = useRef(false);
  const goBackOnce = useCallback(() => {
    if (goingBackRef.current) return;
    goingBackRef.current = true;
    window.history.back();
    // With nothing behind the entry no popstate follows; do not block the next Close.
    setTimeout(() => {
      goingBackRef.current = false;
    }, 500);
  }, []);
  const scrollTargetsRef = useRef<Partial<Record<AppDestination, () => void>>>({});
  // The route Expo Router is showing. Hashes and sheets are ours, not routes.
  const routerPathname = usePathname();
  const routerPathnameRef = useRef(routerPathname);
  useEffect(() => {
    routerPathnameRef.current = routerPathname;
  }, [routerPathname]);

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
    setShellSheet(null);
    setSettingsTarget(null);
    if (isCoreSection(dest) || dest === 'momentum') setActiveStudio(dest);
    if (isCoreSection(dest)) {
      lastCoreSectionRef.current = dest;
      setLastCoreSection(dest);
    }
    setMountedDestinations((current) => (current[dest] ? current : { ...current, [dest]: true }));
    setActiveDestinationState(dest);
  }, []);

  const setActiveDestination = useCallback(
    (dest: AppDestination) => {
      const from = activeDestinationRef.current;
      if (from === dest) {
        // Re-selecting the active destination returns it smoothly to the top.
        scrollTargetsRef.current[dest]?.();
        return;
      }
      applyDestination(dest);
      stampHistoryDestination(dest, from);
    },
    [applyDestination],
  );

  const setActiveSection = useCallback(
    (section: AppSection) => {
      setActiveDestination(section);
    },
    [setActiveDestination],
  );

  const openShellSheet = useCallback((sheet: ShellSheet) => {
    if (isHistoryMirrorAvailable()) {
      // A same-URL entry lets browser Back dismiss the overlay before leaving
      // the current studio. Never store the draft itself in browser history.
      const previous = readHistoryState();
      const state = { ...previous, shellSheet: sheet };
      if (previous.shellSheet) window.history.replaceState(state, '');
      else window.history.pushState(state, '');
    }
    setShellSheet(sheet);
  }, []);

  const closeShellSheet = useCallback(() => {
    if (isHistoryMirrorAvailable() && readHistoryState().shellSheet) goBackOnce();
    setShellSheet(null);
  }, [goBackOnce]);

  const openQuickCapture = useCallback(() => openShellSheet('capture'), [openShellSheet]);
  const closeQuickCapture = useCallback(() => {
    // A save can resolve after browser Back has already dismissed the sheet.
    if (isHistoryMirrorAvailable() && readHistoryState().shellSheet !== 'capture') return;
    closeShellSheet();
  }, [closeShellSheet]);

  const returnToCoreSection = useCallback(() => {
    setActiveDestination(lastCoreSectionRef.current);
  }, [setActiveDestination]);

  const openSettings = useCallback(
    (target?: unknown) => {
      setActiveDestination('settings');
      setSettingsTarget(toSettingsTarget(target));
    },
    [setActiveDestination],
  );

  const closeSettings = useCallback(() => {
    if (!isModal(activeDestinationRef.current)) return;
    if (isHistoryMirrorAvailable()) {
      // Consume the entry we pushed. Direct links have no in-app opener to pop.
      if (readHistoryState().studioBeforeSettings === activeStudio) {
        goBackOnce();
        return;
      }
      window.history.replaceState(
        window.history.state,
        '',
        `#${DESTINATION_TO_HASH[activeStudio]}`,
      );
    }
    applyDestination(activeStudio);
  }, [activeStudio, applyDestination, goBackOnce]);

  const openAchievements = useCallback(() => {
    setActiveDestination('momentum');
  }, [setActiveDestination]);

  const closeAchievements = useCallback(() => {
    if (activeDestinationRef.current === 'momentum') {
      returnToCoreSection();
    }
  }, [returnToCoreSection]);

  const openAssistant = useCallback(() => {
    setActiveDestination('assistant');
  }, [setActiveDestination]);

  const closeAssistant = useCallback(() => {
    if (activeDestinationRef.current === 'assistant') closeSettings();
  }, [closeSettings]);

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
    const onPopState = (event: PopStateEvent) => {
      goingBackRef.current = false;
      if (window.location.pathname !== routerPathnameRef.current) {
        // A real route change belongs to Expo Router, which rewrites the URL.
        setShellSheet(null);
        scheduleHistoryDestinationAdoption();
        return;
      }
      // Our entries only change the hash or state of the current route. Expo
      // Router keeps one record for all of them, so a hash that differs from it
      // looks like a deep link: it resets its root to a keyless state (remounting
      // the app and losing every draft) and replaces our history.state.
      event.stopImmediatePropagation();
      clearPopStateRechecks();
      const destination = readHistoryDestination() ?? 'overview';
      const from = activeDestinationRef.current;
      if (event.state === null && isModal(destination) && !isModal(from)) {
        // Someone typed or followed `#settings`: the studio's own entry is behind it.
        window.history.replaceState({ studioBeforeSettings: from }, '');
      }
      if (destination !== activeDestinationRef.current) applyDestination(destination);
      setShellSheet(readShellSheet());
    };
    handlePopState = onPopState;
    return () => {
      if (applyDestinationFromHistory === applyDestination) applyDestinationFromHistory = null;
      if (readActiveDestinationFromHistory === readActive) readActiveDestinationFromHistory = null;
      if (handlePopState === onPopState) handlePopState = null;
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
        activeStudio,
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
        settingsTarget,
        closeSettings,
        shellSheet,
        openShellSheet,
        closeShellSheet,
        isQuickCaptureOpen: shellSheet === 'capture',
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
