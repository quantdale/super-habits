import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export type WorldThemeId = 'atelier' | 'obsidian' | 'terrarium' | 'sunset';

export type AccentScale = {
  base: string;
  deep: string;
  soft: string;
  border: string;
  onColor: string;
};

export type WorldPalette = {
  id: WorldThemeId;
  name: string;
  subtitle: string;
  badge: string;
  isDark: boolean;

  // Surfaces & Atmospheric Canvas
  bg: string;
  bgWash: string;
  dotColor: string;
  railBg: string;
  dockBg: string;
  surface: string;
  surfaceRaised: string;
  surfaceSubtle: string;
  surfaceWarm: string;
  darkStage: string;
  darkStageCard: string;
  darkStageBorder: string;

  // Borders & Physical Lips
  border: string;
  borderStrong: string;
  lipNeutral: string;

  // Typography Ink
  ink: string;
  inkSoft: string;
  inkMuted: string;
  inkInverse: string;

  // Rich Joyful Accent Scales (calibrated base / 3D lip deep / soft wash)
  coral: string;
  coralDeep: string;
  coralSoft: string;
  green: string;
  greenDeep: string;
  greenSoft: string;
  blue: string;
  blueDeep: string;
  blueSoft: string;
  amber: string;
  amberDeep: string;
  amberSoft: string;
  violet: string;
  violetDeep: string;
  violetSoft: string;
  pink: string;
  pinkDeep: string;
  pinkSoft: string;
  volt: string;
  voltDeep: string;
  voltSoft: string;
  cyan: string;
  cyanDeep: string;
  cyanSoft: string;

  swatch: [string, string, string, string];
};

export const WORLD_PALETTES: Record<WorldThemeId, WorldPalette> = {
  atelier: {
    id: 'atelier',
    name: 'Sunlit Valley',
    subtitle: 'Warm alabaster cardstock, terracotta accents & pine facets',
    badge: 'DEFAULT',
    isDark: false,
    bg: '#F5F0E6',
    bgWash: '#EDE5D7',
    dotColor: 'rgba(27, 25, 36, 0.04)',
    railBg: '#FAF7F1',
    dockBg: 'rgba(252, 249, 243, 0.94)',
    surface: '#FDFBF7',
    surfaceRaised: '#FFFFFF',
    surfaceSubtle: '#EFE8DA',
    surfaceWarm: '#FBF3E5',
    darkStage: '#151829',
    darkStageCard: '#1E233A',
    darkStageBorder: 'rgba(255, 255, 255, 0.1)',
    border: 'rgba(27, 25, 36, 0.085)',
    borderStrong: 'rgba(27, 25, 36, 0.15)',
    lipNeutral: '#D9D0BF',
    ink: '#1C1A24',
    inkSoft: '#4E4A5E',
    inkMuted: '#635E74',
    inkInverse: '#FAF7F1',
    coral: '#BD3D24',
    coralDeep: '#962B16',
    coralSoft: '#FCEBE7',
    green: '#1F7D4E',
    greenDeep: '#155C38',
    greenSoft: '#E4F5EC',
    blue: '#3464DC',
    blueDeep: '#2248AD',
    blueSoft: '#E8EEFC',
    amber: '#E49B23',
    amberDeep: '#B5760D',
    amberSoft: '#FBF1DB',
    violet: '#6F52D9',
    violetDeep: '#5036B0',
    violetSoft: '#EFEBFD',
    pink: '#D9467C',
    pinkDeep: '#AD2B5B',
    pinkSoft: '#FCE9F0',
    volt: '#B8DC28',
    voltDeep: '#8CAB12',
    voltSoft: '#F2F9D6',
    cyan: '#1F96B5',
    cyanDeep: '#14718A',
    cyanSoft: '#E3F4F8',
    swatch: ['#F5F0E6', '#DF563B', '#2B9962', '#E49B23'],
  },
  obsidian: {
    id: 'obsidian',
    name: 'Twilight Ridge',
    subtitle: 'Matte midnight indigo, lantern amber & alpine slate facets',
    badge: 'NIGHT',
    isDark: true,
    bg: '#101322',
    bgWash: '#171C32',
    dotColor: 'rgba(243, 233, 210, 0.04)',
    railBg: '#14182B',
    dockBg: 'rgba(20, 24, 43, 0.95)',
    surface: '#1A1F36',
    surfaceRaised: '#222844',
    surfaceSubtle: '#232946',
    surfaceWarm: '#262439',
    darkStage: '#0C0F1C',
    darkStageCard: '#171C32',
    darkStageBorder: 'rgba(243, 233, 210, 0.1)',
    border: 'rgba(243, 233, 210, 0.09)',
    borderStrong: 'rgba(243, 233, 210, 0.17)',
    lipNeutral: '#0B0D18',
    ink: '#F5F0E6',
    inkSoft: '#C3C8DC',
    inkMuted: '#9BA3C2',
    inkInverse: '#121526',
    coral: '#EB684C',
    coralDeep: '#BE452B',
    coralSoft: 'rgba(235, 104, 76, 0.18)',
    green: '#38C47E',
    greenDeep: '#1E945A',
    greenSoft: 'rgba(56, 196, 126, 0.16)',
    blue: '#5B8EF5',
    blueDeep: '#3362C7',
    blueSoft: 'rgba(91, 142, 245, 0.17)',
    amber: '#F5B544',
    amberDeep: '#C7881A',
    amberSoft: 'rgba(245, 181, 68, 0.18)',
    violet: '#9A80F5',
    violetDeep: '#6E52CC',
    violetSoft: 'rgba(154, 128, 245, 0.18)',
    pink: '#EA6598',
    pinkDeep: '#BC3B6E',
    pinkSoft: 'rgba(234, 101, 152, 0.17)',
    volt: '#CBEB48',
    voltDeep: '#9BB81E',
    voltSoft: 'rgba(203, 235, 72, 0.16)',
    cyan: '#48C2E0',
    cyanDeep: '#2194B0',
    cyanSoft: 'rgba(72, 194, 224, 0.16)',
    swatch: ['#101322', '#F5B544', '#EB684C', '#38C47E'],
  },
  terrarium: {
    id: 'terrarium',
    name: 'Moss Pavilion',
    subtitle: 'Misty sage limestone, eucalyptus jade & quiet stone arches',
    badge: 'CALM',
    isDark: false,
    bg: '#EBF2EA',
    bgWash: '#DFEADF',
    dotColor: 'rgba(22, 38, 30, 0.04)',
    railBg: '#F6FAF5',
    dockBg: 'rgba(248, 252, 247, 0.94)',
    surface: '#FAFDF9',
    surfaceRaised: '#FFFFFF',
    surfaceSubtle: '#E1ECE0',
    surfaceWarm: '#F2F7EB',
    darkStage: '#15251E',
    darkStageCard: '#1E332A',
    darkStageBorder: 'rgba(255, 255, 255, 0.11)',
    border: 'rgba(22, 38, 30, 0.085)',
    borderStrong: 'rgba(22, 38, 30, 0.15)',
    lipNeutral: '#C7D7C6',
    ink: '#16261E',
    inkSoft: '#435A4E',
    inkMuted: '#526A5D',
    inkInverse: '#F6FAF5',
    coral: '#B93D23',
    coralDeep: '#912C17',
    coralSoft: '#FBECE8',
    green: '#1D7A4D',
    greenDeep: '#135936',
    greenSoft: '#DFF3E9',
    blue: '#3474DF',
    blueDeep: '#2053AE',
    blueSoft: '#E7EFFC',
    amber: '#E09924',
    amberDeep: '#B0730E',
    amberSoft: '#FAF0D9',
    violet: '#7256D6',
    violetDeep: '#5238AD',
    violetSoft: '#EFEBFD',
    pink: '#D44B7C',
    pinkDeep: '#A82E5A',
    pinkSoft: '#FBE9F0',
    volt: '#B3D929',
    voltDeep: '#87A813',
    voltSoft: '#EFF8D5',
    cyan: '#2095B0',
    cyanDeep: '#147085',
    cyanSoft: '#E1F3F7',
    swatch: ['#EBF2EA', '#258F5C', '#DC5B3F', '#E09924'],
  },
  sunset: {
    id: 'sunset',
    name: 'Canyon Dusk',
    subtitle: 'Golden sandstone mesas, warm apricot paper & desert terracotta',
    badge: 'WARM',
    isDark: false,
    bg: '#FAF0E4',
    bgWash: '#F4E2D0',
    dotColor: 'rgba(35, 23, 32, 0.04)',
    railBg: '#FDF8F2',
    dockBg: 'rgba(254, 249, 244, 0.95)',
    surface: '#FFFDF9',
    surfaceRaised: '#FFFFFF',
    surfaceSubtle: '#F3E3D3',
    surfaceWarm: '#FDF3E5',
    darkStage: '#221723',
    darkStageCard: '#302131',
    darkStageBorder: 'rgba(255, 255, 255, 0.11)',
    border: 'rgba(35, 23, 32, 0.085)',
    borderStrong: 'rgba(35, 23, 32, 0.15)',
    lipNeutral: '#E4CBB6',
    ink: '#231720',
    inkSoft: '#594454',
    inkMuted: '#6F5969',
    inkInverse: '#FDF8F2',
    coral: '#BD3B1D',
    coralDeep: '#942A12',
    coralSoft: '#FDECE6',
    green: '#1A7A5B',
    greenDeep: '#115A42',
    greenSoft: '#E1F4EC',
    blue: '#3F69DC',
    blueDeep: '#284BB0',
    blueSoft: '#EAEFFD',
    amber: '#E89B20',
    amberDeep: '#B8760B',
    amberSoft: '#FCF0D6',
    violet: '#7653DB',
    violetDeep: '#5536B2',
    violetSoft: '#EFEBFD',
    pink: '#D64279',
    pinkDeep: '#AA2657',
    pinkSoft: '#FBE8EF',
    volt: '#B9DC28',
    voltDeep: '#8CAB12',
    voltSoft: '#F2F9D6',
    cyan: '#2095B0',
    cyanDeep: '#147085',
    cyanSoft: '#E1F3F7',
    swatch: ['#FAF0E4', '#DF5534', '#E89B20', '#23946F'],
  },
};

export const WORLD_ORDER: WorldThemeId[] = ['atelier', 'obsidian', 'terrarium', 'sunset'];

export const DISPLAY_FONT =
  Platform.OS === 'web'
    ? '"Bricolage Grotesque", "Plus Jakarta Sans", -apple-system, sans-serif'
    : 'Nunito_900Black';
export const SERIF_FONT = Platform.OS === 'web' ? '"Fraunces", Georgia, serif' : 'Nunito_700Bold';
export const SANS_FONT =
  Platform.OS === 'web'
    ? '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif'
    : 'Nunito_600SemiBold';
export const MONO_FONT =
  Platform.OS === 'web'
    ? '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace'
    : 'Nunito_800ExtraBold';
export const BODY_FONT = SANS_FONT;

type RebootThemeContextValue = {
  themeId: WorldThemeId;
  palette: WorldPalette;
  setThemeId: (id: WorldThemeId) => void;
  cycleTheme: () => void;
};

const RebootThemeContext = createContext<RebootThemeContextValue | null>(null);
const STORAGE_KEY = 'superhabits.v3.worldTheme';

function normalizeStoredTheme(raw: string | null): WorldThemeId {
  if (!raw) return 'atelier';
  if (raw in WORLD_PALETTES) return raw as WorldThemeId;
  if (raw === 'nightplum' || raw === 'obsidian') return 'obsidian';
  if (raw === 'citrus' || raw === 'terrarium') return 'terrarium';
  if (raw === 'berryvolt' || raw === 'sunset') return 'sunset';
  return 'atelier';
}

function safeReadWebTheme(): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function RebootThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeIdState] = useState<WorldThemeId>(() =>
    normalizeStoredTheme(safeReadWebTheme()),
  );

  // Hydrate persisted world theme on native (S07).
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    let active = true;
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (active && stored) {
          setThemeIdState(normalizeStoredTheme(stored));
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const setThemeId = useCallback((next: WorldThemeId) => {
    setThemeIdState(next);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage quota or denied-storage errors (S07).
      }
      return;
    }
    void AsyncStorage.setItem(STORAGE_KEY, next).catch(() => undefined);
  }, []);

  const cycleTheme = useCallback(() => {
    setThemeIdState((current) => {
      const idx = WORLD_ORDER.indexOf(current);
      const next = WORLD_ORDER[(idx + 1) % WORLD_ORDER.length];
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(STORAGE_KEY, next);
        } catch {
          // Ignore storage quota or denied-storage errors (S07).
        }
      } else {
        void AsyncStorage.setItem(STORAGE_KEY, next).catch(() => undefined);
      }
      return next;
    });
  }, []);

  const palette = WORLD_PALETTES[themeId];

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--sh-reboot-bg', palette.bg);
      document.documentElement.style.setProperty('--sh-reboot-dot', palette.dotColor);
      document.body.style.backgroundColor = palette.bg;
    }
  }, [palette.bg, palette.dotColor]);

  const value = useMemo(
    () => ({ themeId, palette, setThemeId, cycleTheme }),
    [themeId, palette, setThemeId, cycleTheme],
  );

  return React.createElement(RebootThemeContext.Provider, { value }, children);
}

export function useWorldTheme(): RebootThemeContextValue {
  const ctx = useContext(RebootThemeContext);
  if (!ctx) throw new Error('useWorldTheme must be inside RebootThemeProvider');
  return ctx;
}
