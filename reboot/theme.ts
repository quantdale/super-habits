import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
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
    name: 'Sunlit Atelier',
    subtitle: 'Warm tactile paper, crisp porcelain plaques & vivid studio ink',
    badge: 'DEFAULT',
    isDark: false,
    bg: '#F6F2EA',
    bgWash: '#EFE9DC',
    dotColor: 'rgba(24, 22, 32, 0.055)',
    railBg: '#FCFBF8',
    dockBg: 'rgba(255, 255, 255, 0.94)',
    surface: '#FFFFFF',
    surfaceRaised: '#FFFFFF',
    surfaceSubtle: '#EFEAE0',
    surfaceWarm: '#FFF7EC',
    darkStage: '#151420',
    darkStageCard: '#1F1D2E',
    darkStageBorder: 'rgba(255, 255, 255, 0.11)',
    border: 'rgba(24, 22, 32, 0.09)',
    borderStrong: 'rgba(24, 22, 32, 0.16)',
    lipNeutral: '#DDD6C7',
    ink: '#171520',
    inkSoft: '#4E4B60',
    inkMuted: '#88849A',
    inkInverse: '#FAF8F4',
    coral: '#FF4F38',
    coralDeep: '#CE311C',
    coralSoft: '#FFECE8',
    green: '#16C364',
    greenDeep: '#0D944A',
    greenSoft: '#E3FAEC',
    blue: '#2764FF',
    blueDeep: '#1844C7',
    blueSoft: '#E8F0FF',
    amber: '#F59E0B',
    amberDeep: '#C47700',
    amberSoft: '#FEF3D7',
    violet: '#7A4BFF',
    violetDeep: '#582AD6',
    violetSoft: '#EFEAFF',
    pink: '#EC3E85',
    pinkDeep: '#BF2262',
    pinkSoft: '#FDE8F1',
    volt: '#C5EE19',
    voltDeep: '#95B807',
    voltSoft: '#F3FBD0',
    cyan: '#0EA5E9',
    cyanDeep: '#047EB8',
    cyanSoft: '#E4F5FE',
    swatch: ['#F6F2EA', '#FF4F38', '#16C364', '#2764FF'],
  },
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Arcade',
    subtitle: 'Velvet midnight studio with electric volt, coral & iris glow',
    badge: 'DARK',
    isDark: true,
    bg: '#0E0D15',
    bgWash: '#141221',
    dotColor: 'rgba(255, 255, 255, 0.045)',
    railBg: '#141320',
    dockBg: 'rgba(22, 21, 34, 0.95)',
    surface: '#191826',
    surfaceRaised: '#211F32',
    surfaceSubtle: '#232136',
    surfaceWarm: '#241E2B',
    darkStage: '#0B0A12',
    darkStageCard: '#171625',
    darkStageBorder: 'rgba(255, 255, 255, 0.1)',
    border: 'rgba(255, 255, 255, 0.085)',
    borderStrong: 'rgba(255, 255, 255, 0.16)',
    lipNeutral: '#09080F',
    ink: '#F8F6F2',
    inkSoft: '#B9B6CE',
    inkMuted: '#7E7B96',
    inkInverse: '#12111B',
    coral: '#FF5B45',
    coralDeep: '#C73421',
    coralSoft: 'rgba(255, 91, 69, 0.17)',
    green: '#22DC74',
    greenDeep: '#109E4E',
    greenSoft: 'rgba(34, 220, 116, 0.16)',
    blue: '#4B8EFF',
    blueDeep: '#2462D4',
    blueSoft: 'rgba(75, 142, 255, 0.16)',
    amber: '#FFB224',
    amberDeep: '#CC8200',
    amberSoft: 'rgba(255, 178, 36, 0.17)',
    violet: '#9F75FF',
    violetDeep: '#7143DB',
    violetSoft: 'rgba(159, 117, 255, 0.18)',
    pink: '#F55FA0',
    pinkDeep: '#C43272',
    pinkSoft: 'rgba(245, 95, 160, 0.17)',
    volt: '#CAF63A',
    voltDeep: '#98BE16',
    voltSoft: 'rgba(202, 246, 58, 0.16)',
    cyan: '#2AD4FF',
    cyanDeep: '#099AC2',
    cyanSoft: 'rgba(42, 212, 255, 0.16)',
    swatch: ['#0E0D15', '#CAF63A', '#FF5B45', '#9F75FF'],
  },
  terrarium: {
    id: 'terrarium',
    name: 'Botanical Terrarium',
    subtitle: 'Serene sage mist, porcelain cards & sunlit moss emerald',
    badge: 'CALM',
    isDark: false,
    bg: '#EDF3EC',
    bgWash: '#E1ECE0',
    dotColor: 'rgba(19, 35, 26, 0.055)',
    railBg: '#F8FBF7',
    dockBg: 'rgba(252, 254, 251, 0.94)',
    surface: '#FCFDFB',
    surfaceRaised: '#FFFFFF',
    surfaceSubtle: '#E2ECE0',
    surfaceWarm: '#F4F9EC',
    darkStage: '#122119',
    darkStageCard: '#1A3024',
    darkStageBorder: 'rgba(255, 255, 255, 0.11)',
    border: 'rgba(19, 35, 26, 0.09)',
    borderStrong: 'rgba(19, 35, 26, 0.17)',
    lipNeutral: '#CBDAC8',
    ink: '#13231A',
    inkSoft: '#455D4F',
    inkMuted: '#7E9587',
    inkInverse: '#F8FBF7',
    coral: '#F05B3B',
    coralDeep: '#C23C1F',
    coralSoft: '#FDECE7',
    green: '#15B865',
    greenDeep: '#0C8A49',
    greenSoft: '#DFF8EA',
    blue: '#2778F5',
    blueDeep: '#1854BC',
    blueSoft: '#E6F1FF',
    amber: '#EC9D17',
    amberDeep: '#BC7500',
    amberSoft: '#FDF3D7',
    violet: '#7E52EB',
    violetDeep: '#5C31C7',
    violetSoft: '#EFEAFF',
    pink: '#E5447E',
    pinkDeep: '#B8255A',
    pinkSoft: '#FCE8F0',
    volt: '#BBE61C',
    voltDeep: '#8EB309',
    voltSoft: '#EFFAD0',
    cyan: '#0FA6C9',
    cyanDeep: '#077D99',
    cyanSoft: '#E1F6FB',
    swatch: ['#EDF3EC', '#15B865', '#F05B3B', '#EC9D17'],
  },
  sunset: {
    id: 'sunset',
    name: 'Sunset Pop',
    subtitle: 'Sun-drenched apricot cream, tangerine coral & berry bounce',
    badge: 'WARM',
    isDark: false,
    bg: '#FFF3E9',
    bgWash: '#FCE6D4',
    dotColor: 'rgba(35, 20, 32, 0.055)',
    railBg: '#FFFBF7',
    dockBg: 'rgba(255, 252, 249, 0.95)',
    surface: '#FFFFFF',
    surfaceRaised: '#FFFFFF',
    surfaceSubtle: '#F9E6D8',
    surfaceWarm: '#FFF6EB',
    darkStage: '#20131F',
    darkStageCard: '#2E1C2D',
    darkStageBorder: 'rgba(255, 255, 255, 0.12)',
    border: 'rgba(35, 20, 32, 0.09)',
    borderStrong: 'rgba(35, 20, 32, 0.16)',
    lipNeutral: '#ECD2BE',
    ink: '#221420',
    inkSoft: '#5F485B',
    inkMuted: '#998294',
    inkInverse: '#FFFBF7',
    coral: '#FF5A2A',
    coralDeep: '#D13B0F',
    coralSoft: '#FFEDE6',
    green: '#12BA7B',
    greenDeep: '#0A8E5C',
    greenSoft: '#E0F9EF',
    blue: '#3A66FF',
    blueDeep: '#2245C9',
    blueSoft: '#E9EEFF',
    amber: '#F5A514',
    amberDeep: '#C47E00',
    amberSoft: '#FEF4D8',
    violet: '#7C4DFF',
    violetDeep: '#582BD6',
    violetSoft: '#F0EBFF',
    pink: '#E8337B',
    pinkDeep: '#BC1C5C',
    pinkSoft: '#FDE7F0',
    volt: '#C5EE19',
    voltDeep: '#95B807',
    voltSoft: '#F4FCD4',
    cyan: '#0FA6C9',
    cyanDeep: '#077D99',
    cyanSoft: '#E2F6FB',
    swatch: ['#FFF3E9', '#FF5A2A', '#E8337B', '#12BA7B'],
  },
};

export const WORLD_ORDER: WorldThemeId[] = ['atelier', 'obsidian', 'terrarium', 'sunset'];

export const DISPLAY_FONT =
  Platform.OS === 'web'
    ? '"Bricolage Grotesque", "Plus Jakarta Sans", -apple-system, sans-serif'
    : 'Nunito_900Black';
export const SERIF_FONT =
  Platform.OS === 'web'
    ? '"Fraunces", Georgia, serif'
    : 'Nunito_700Bold';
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

export function RebootThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeIdState] = useState<WorldThemeId>(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      return normalizeStoredTheme(window.localStorage.getItem(STORAGE_KEY));
    }
    return 'atelier';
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
      document.documentElement.style.setProperty('--sh-reboot-dot', palette.dotColor);
      document.body.style.backgroundColor = palette.bg;
    }
  }, [palette.bg, palette.dotColor]);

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
