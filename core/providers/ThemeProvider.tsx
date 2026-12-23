import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';
import { type PropsWithChildren, useCallback, useEffect, useMemo, useState } from 'react';
import { getRewardAccents, getSectionAccents } from '@/constants/sectionColors';
import {
  DEFAULT_DARK_THEME_ID,
  DEFAULT_LIGHT_THEME_ID,
  THEME_REGISTRY,
  getTheme,
  isThemeId,
  type ThemeId,
} from '@/core/theme';
import { enqueueBackupSettingsRecord } from '@/core/sync/syncedMutation';
import { subscribeToRestoredTheme } from '@/core/backup/backupSettings';
import {
  ThemeContext,
  resolveTheme,
  type ResolvedTheme,
  type SystemTheme,
  type ThemeMode,
} from '@/core/providers/themeContext';

export type { ResolvedTheme, ThemeMode } from '@/core/providers/themeContext';

const THEME_MODE_STORAGE_KEY = 'superhabits.theme.mode';
const THEME_SLOTS_STORAGE_KEY = 'superhabits.theme.slots.v2';

type ThemeSlots = {
  lightThemeId: ThemeId;
  darkThemeId: ThemeId;
};

const DEFAULT_SLOTS: ThemeSlots = {
  lightThemeId: DEFAULT_LIGHT_THEME_ID,
  darkThemeId: DEFAULT_DARK_THEME_ID,
};

function resolveSlots(slots: Partial<Record<keyof ThemeSlots, unknown>>): ThemeSlots {
  return {
    lightThemeId: isThemeId(slots.lightThemeId) ? slots.lightThemeId : DEFAULT_LIGHT_THEME_ID,
    darkThemeId: isThemeId(slots.darkThemeId) ? slots.darkThemeId : DEFAULT_DARK_THEME_ID,
  };
}

function parseStoredSlots(raw: string | null): ThemeSlots {
  if (!raw) return DEFAULT_SLOTS;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? resolveSlots(parsed) : DEFAULT_SLOTS;
  } catch {
    return DEFAULT_SLOTS;
  }
}

function kebabToCamelCssVar(key: string): string {
  return `--sh-${key.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}`;
}

export function ThemeProvider({ children }: PropsWithChildren) {
  // Without a stored choice, Settings matches the active world so opening it
  // never flips light to dark. Saved AsyncStorage / backup choices win on mount.
  const [mode, setModeState] = useState<ThemeMode>('studio');
  const [studioAppearance, setStudioAppearance] = useState<ResolvedTheme>('dark');
  const [systemTheme, setSystemTheme] = useState<SystemTheme>(Appearance.getColorScheme() ?? null);
  const [slots, setSlots] = useState<ThemeSlots>(DEFAULT_SLOTS);

  useEffect(() => {
    let active = true;
    let modeRestored = false;
    let slotsRestored = false;
    const unsubscribe = subscribeToRestoredTheme(({ mode: restoredMode, slots: restoredSlots }) => {
      if (restoredMode === 'light' || restoredMode === 'dark' || restoredMode === 'system') {
        modeRestored = true;
        setModeState(restoredMode);
      }
      if (restoredSlots) {
        slotsRestored = true;
        setSlots(resolveSlots(restoredSlots));
      }
    });

    AsyncStorage.getItem(THEME_MODE_STORAGE_KEY)
      .then((storedValue) => {
        if (!active || modeRestored) return;
        if (storedValue === 'light' || storedValue === 'dark' || storedValue === 'system') {
          setModeState(storedValue);
        }
      })
      .catch(() => undefined);

    AsyncStorage.getItem(THEME_SLOTS_STORAGE_KEY)
      .then((storedValue) => {
        if (active && !slotsRestored) setSlots(parseStoredSlots(storedValue));
      })
      .catch(() => undefined);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const subscription = Appearance.addChangeListener(({ colorScheme }) => {
      setSystemTheme(colorScheme);
    });
    return () => subscription.remove();
  }, []);

  const setMode = useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
    // `studio` is the absence of an explicit choice, so backups and older
    // builds never meet an unknown mode.
    void (
      nextMode === 'studio'
        ? AsyncStorage.removeItem(THEME_MODE_STORAGE_KEY)
        : AsyncStorage.setItem(THEME_MODE_STORAGE_KEY, nextMode)
    ).catch(() => undefined);
    // Theme preference is recoverable user state; keep the backup snapshot
    // in the durable queue (best-effort, never blocks the UI) — failures log
    // instead of vanishing.
    void enqueueBackupSettingsRecord().catch((error: unknown) =>
      console.warn('[backup] settings enqueue after theme change failed', error),
    );
  }, []);

  const resolvedTheme = useMemo(
    () => resolveTheme(mode, systemTheme, studioAppearance),
    [mode, systemTheme, studioAppearance],
  );
  const themeId = resolvedTheme === 'dark' ? slots.darkThemeId : slots.lightThemeId;
  const theme = useMemo(() => getTheme(themeId), [themeId]);
  const tokens = theme.tokens;

  const setTheme = useCallback(
    (id: ThemeId) => {
      const nextAppearance = THEME_REGISTRY[id].appearance;
      setSlots((current) => {
        const next: ThemeSlots =
          nextAppearance === 'dark'
            ? { ...current, darkThemeId: id }
            : { ...current, lightThemeId: id };
        void AsyncStorage.setItem(THEME_SLOTS_STORAGE_KEY, JSON.stringify(next)).catch(
          () => undefined,
        );
        // Theme preference is recoverable user state; failures log.
        void enqueueBackupSettingsRecord().catch((error: unknown) =>
          console.warn('[backup] settings enqueue after theme change failed', error),
        );
        return next;
      });
      // A fixed mode must flip appearance so the chosen theme becomes visible
      // immediately; in `system` mode the slot fills in for whichever
      // appearance is next active, with no visible change right now.
      // `studio` keeps following the world unless the pick could not be seen.
      if (mode === 'system' || nextAppearance === resolvedTheme) return;
      setMode(nextAppearance);
    },
    [mode, resolvedTheme, setMode],
  );

  // The §5.1 coloured-TEXT tier is appearance-resolved, but it is PAINTED on a
  // theme's own neutral faces — and the §5.1 table was measured on the default
  // dark canvas (#1A1F2B). Handing the resolver this theme's faces makes the
  // ink surface-aware: unchanged wherever the shipped hue already clears 4.5:1
  // on every face (light, dark and every theme whose neutral ladder is that
  // deep, so those renders stay byte-identical), lifted in lightness only where
  // a mid-tone canvas (Nord Arctic) would otherwise miss the text floor.
  const sectionAccents = useMemo(
    () =>
      getSectionAccents(resolvedTheme, theme.sectionOverrides, [
        tokens.surface,
        tokens.surfaceElevated,
        tokens.surfaceSunken,
      ]),
    [resolvedTheme, theme.sectionOverrides, tokens],
  );

  const rewardAccents = useMemo(() => getRewardAccents(resolvedTheme), [resolvedTheme]);

  useEffect(() => {
    if (typeof document === 'undefined') return;

    document.documentElement.setAttribute('data-theme', resolvedTheme);
    document.documentElement.setAttribute('data-theme-id', themeId);
    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    metaThemeColor?.setAttribute('content', tokens.webThemeColor);

    for (const [key, value] of Object.entries(tokens)) {
      if (typeof value !== 'string') continue;
      document.documentElement.style.setProperty(kebabToCamelCssVar(key), value);
    }
  }, [resolvedTheme, themeId, tokens]);

  const value = useMemo(
    () => ({
      mode,
      resolvedTheme,
      themeId,
      slots,
      theme,
      tokens,
      sectionAccents,
      rewardAccents,
      setMode,
      setTheme,
      setStudioAppearance,
    }),
    [
      mode,
      resolvedTheme,
      themeId,
      slots,
      theme,
      tokens,
      sectionAccents,
      rewardAccents,
      setMode,
      setTheme,
    ],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
