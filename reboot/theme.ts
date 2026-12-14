import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

export type WorldThemeId = 'sunlit' | 'starlight' | 'matcha' | 'berry';

export type WorldPalette = {
  id: WorldThemeId;
  name: string;
  tagline: string;
  isDark: boolean;
  bg: string;
  bgAmbientA: string;
  bgAmbientB: string;
  surface: string;
  surfaceAlt: string;
  surfaceBevel: string;
  surfaceBorder: string;
  dockBg: string;
  dockBorder: string;
  ink: string;
  inkSoft: string;
  inkMuted: string;
  coral: string;
  coralDark: string;
  coralSoft: string;
  mint: string;
  mintDark: string;
  mintSoft: string;
  sky: string;
  skyDark: string;
  skySoft: string;
  gold: string;
  goldDark: string;
  goldSoft: string;
  violet: string;
  violetDark: string;
  violetSoft: string;
  pink: string;
  pinkDark: string;
  pinkSoft: string;
  shadowColor: string;
};

export const WORLD_PALETTES: Record<WorldThemeId, WorldPalette> = {
  sunlit: {
    id: 'sunlit',
    name: 'Sunlit Atelier',
    tagline: 'Warm cream clay & sunlit citrus',
    isDark: false,
    bg: '#FFF8EE',
    bgAmbientA: '#FFE9D2',
    bgAmbientB: '#DFF8EE',
    surface: '#FFFFFF',
    surfaceAlt: '#FFF3E2',
    surfaceBevel: '#E7D8C3',
    surfaceBorder: '#F0E4D2',
    dockBg: 'rgba(255, 253, 249, 0.94)',
    dockBorder: '#E9DBC7',
    ink: '#1F1830',
    inkSoft: '#4E4466',
    inkMuted: '#867B9E',
    coral: '#FF613C',
    coralDark: '#D94321',
    coralSoft: '#FFE8E0',
    mint: '#00C288',
    mintDark: '#00996A',
    mintSoft: '#DDFBF0',
    sky: '#3282F6',
    skyDark: '#1E61C9',
    skySoft: '#E2EEFF',
    gold: '#FFB700',
    goldDark: '#D89200',
    goldSoft: '#FFF3CC',
    violet: '#8B5CF6',
    violetDark: '#6A3AD9',
    violetSoft: '#EFE8FF',
    pink: '#FF4582',
    pinkDark: '#D62460',
    pinkSoft: '#FFE4EE',
    shadowColor: '#8A6B4A',
  },
  starlight: {
    id: 'starlight',
    name: 'Starlight Toybox',
    tagline: 'Velvet indigo & glowing clay',
    isDark: true,
    bg: '#131024',
    bgAmbientA: '#241B47',
    bgAmbientB: '#122E38',
    surface: '#1F1A38',
    surfaceAlt: '#292249',
    surfaceBevel: '#0E0B1C',
    surfaceBorder: '#342C59',
    dockBg: 'rgba(29, 24, 52, 0.94)',
    dockBorder: '#3B3166',
    ink: '#FAF8FF',
    inkSoft: '#CCC4E4',
    inkMuted: '#9288B5',
    coral: '#FF6E4A',
    coralDark: '#CC4322',
    coralSoft: 'rgba(255, 110, 74, 0.18)',
    mint: '#22DDA1',
    mintDark: '#0FA675',
    mintSoft: 'rgba(34, 221, 161, 0.17)',
    sky: '#4E9BFF',
    skyDark: '#2672D8',
    skySoft: 'rgba(78, 155, 255, 0.18)',
    gold: '#FFC72C',
    goldDark: '#CC9400',
    goldSoft: 'rgba(255, 199, 44, 0.18)',
    violet: '#A87DFF',
    violetDark: '#7C4CE8',
    violetSoft: 'rgba(168, 125, 255, 0.2)',
    pink: '#FF5C93',
    pinkDark: '#CE2E66',
    pinkSoft: 'rgba(255, 92, 147, 0.18)',
    shadowColor: '#04020C',
  },
  matcha: {
    id: 'matcha',
    name: 'Matcha Garden',
    tagline: 'Botanical milk & pistachio dew',
    isDark: false,
    bg: '#F3FAF1',
    bgAmbientA: '#DCF4D7',
    bgAmbientB: '#FFF2CE',
    surface: '#FFFFFF',
    surfaceAlt: '#EAF6E7',
    surfaceBevel: '#CBE0C6',
    surfaceBorder: '#DCECD8',
    dockBg: 'rgba(252, 255, 251, 0.94)',
    dockBorder: '#CEE3C9',
    ink: '#152A1D',
    inkSoft: '#415D4B',
    inkMuted: '#72907C',
    coral: '#FF6B47',
    coralDark: '#D84B2A',
    coralSoft: '#FFE8E2',
    mint: '#1BBF76',
    mintDark: '#129459',
    mintSoft: '#DDF9EB',
    sky: '#2A95E5',
    skyDark: '#1771B8',
    skySoft: '#DFF1FF',
    gold: '#F5B300',
    goldDark: '#C99000',
    goldSoft: '#FFF5CC',
    violet: '#8D63F2',
    violetDark: '#683FD1',
    violetSoft: '#F0E9FF',
    pink: '#F55388',
    pinkDark: '#CB2F64',
    pinkSoft: '#FFE5EE',
    shadowColor: '#4E7358',
  },
  berry: {
    id: 'berry',
    name: 'Berry Fizz',
    tagline: 'Blush cream & sparkling raspberry',
    isDark: false,
    bg: '#FFF4F7',
    bgAmbientA: '#FFDCE9',
    bgAmbientB: '#EAE0FF',
    surface: '#FFFFFF',
    surfaceAlt: '#FFEBF2',
    surfaceBevel: '#E9C9D7',
    surfaceBorder: '#F4DAE6',
    dockBg: 'rgba(255, 251, 253, 0.94)',
    dockBorder: '#EED0DD',
    ink: '#29152E',
    inkSoft: '#5F4167',
    inkMuted: '#997AA1',
    coral: '#FF5E45',
    coralDark: '#D63D26',
    coralSoft: '#FFE7E2',
    mint: '#00C493',
    mintDark: '#009972',
    mintSoft: '#DCFBF2',
    sky: '#4083F7',
    skyDark: '#2361CE',
    skySoft: '#E3EEFF',
    gold: '#FFAE00',
    goldDark: '#D48B00',
    goldSoft: '#FFF2CC',
    violet: '#9356F7',
    violetDark: '#6F34D4',
    violetSoft: '#F1E6FF',
    pink: '#F7367B',
    pinkDark: '#C9195A',
    pinkSoft: '#FFE1EC',
    shadowColor: '#8B5470',
  },
};

export const WORLD_ORDER: WorldThemeId[] = ['sunlit', 'starlight', 'matcha', 'berry'];

export const DISPLAY_FONT = Platform.OS === 'web' ? 'Fredoka, Nunito, sans-serif' : 'Nunito_900Black';
export const BODY_FONT = Platform.OS === 'web' ? 'Nunito, sans-serif' : 'Nunito_700Bold';

type RebootThemeContextValue = {
  themeId: WorldThemeId;
  palette: WorldPalette;
  setThemeId: (id: WorldThemeId) => void;
  cycleTheme: () => void;
};

const RebootThemeContext = createContext<RebootThemeContextValue | null>(null);

const STORAGE_KEY = 'superhabits.reboot.worldTheme';

export function RebootThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeIdState] = useState<WorldThemeId>(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(STORAGE_KEY) as WorldThemeId | null;
      if (saved && saved in WORLD_PALETTES) return saved;
    }
    return 'sunlit';
  });

  const setThemeId = (next: WorldThemeId) => {
    setThemeIdState(next);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, next);
    }
  };

  const cycleTheme = () => {
    const idx = WORLD_ORDER.indexOf(themeId);
    setThemeId(WORLD_ORDER[(idx + 1) % WORLD_ORDER.length]);
  };

  const palette = WORLD_PALETTES[themeId];

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--sh-reboot-bg', palette.bg);
      document.body.style.backgroundColor = palette.bg;
    }
  }, [palette.bg]);

  const value = useMemo(
    () => ({ themeId, palette, setThemeId, cycleTheme }),
    [themeId, palette],
  );

  return React.createElement(RebootThemeContext.Provider, { value }, children);
}

export function useWorldTheme(): RebootThemeContextValue {
  const ctx = useContext(RebootThemeContext);
  if (!ctx) throw new Error('useWorldTheme must be inside RebootThemeProvider');
  return ctx;
}
