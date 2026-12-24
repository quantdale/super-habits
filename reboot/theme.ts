import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, type TextStyle } from 'react-native';
import { ThemeContext } from '@/core/providers/themeContext';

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

  /** Quiet fill: fields, selected filters and icon wells. */
  fill: string;
  /** The one primary action on a screen. */
  cta: string;
  onCta: string;
  /** Text for something overdue, urgent or destructive. */
  alert: string;

  // One coloured block per studio, holding that studio's own art.
  sky: string;
  skyInk: string;
  skySoft: string;
  plant: string;
  plantInk: string;
  plantSoft: string;
  clay: string;
  clayInk: string;
  claySoft: string;
  lilac: string;
  lilacInk: string;
  lilacSoft: string;
  honey: string;
  honeyInk: string;
  honeySoft: string;
  rose: string;
  roseInk: string;
  roseSoft: string;

  swatch: [string, string, string, string];
};

export const WORLD_PALETTES: Record<WorldThemeId, WorldPalette> = {
  atelier: {
    id: 'atelier',
    name: 'Sunlit Valley',
    subtitle: 'Warm alabaster cardstock, terracotta accents & pine facets',
    badge: 'DEFAULT',
    isDark: false,
    bg: '#FBF8F2',
    bgWash: '#F4EFE5',
    dotColor: 'rgba(27, 25, 36, 0.04)',
    railBg: '#FBF8F2',
    dockBg: '#FFFFFF',
    surface: '#F6F2E9',
    surfaceRaised: '#FFFFFF',
    surfaceSubtle: '#EFE9DD',
    surfaceWarm: '#F9F0E0',
    darkStage: '#151829',
    darkStageCard: '#1E233A',
    darkStageBorder: 'rgba(255, 255, 255, 0.1)',
    border: 'rgba(28, 26, 36, 0.08)',
    borderStrong: 'rgba(28, 26, 36, 0.16)',
    lipNeutral: '#E4DCCD',
    ink: '#1C1A24',
    inkSoft: '#4E4A5E',
    inkMuted: '#635E74',
    inkInverse: '#FBF8F2',
    coral: '#B53820',
    coralDeep: '#8E2814',
    coralSoft: '#FCEBE7',
    green: '#1B7347',
    greenDeep: '#125433',
    greenSoft: '#E4F5EC',
    blue: '#2D5BCF',
    blueDeep: '#1E42A0',
    blueSoft: '#E8EEFC',
    amber: '#925B00',
    amberDeep: '#744700',
    amberSoft: '#FBF1DB',
    violet: '#6347CB',
    violetDeep: '#492FA6',
    violetSoft: '#EFEBFD',
    pink: '#BA3367',
    pinkDeep: '#93214D',
    pinkSoft: '#FCE9F0',
    volt: '#B8DC28',
    voltDeep: '#8CAB12',
    voltSoft: '#F2F9D6',
    cyan: '#14728A',
    cyanDeep: '#0D5568',
    cyanSoft: '#E3F4F8',
    fill: '#F1ECE2',
    cta: '#1C1A24',
    onCta: '#FBF8F2',
    sky: '#E3EEF9',
    skyInk: '#1C2A3A',
    skySoft: '#4C5D70',
    clay: '#F8E0D3',
    clayInk: '#38201A',
    claySoft: '#74503F',
    lilac: '#E8E2F7',
    lilacInk: '#271F42',
    lilacSoft: '#5D5480',
    honey: '#F9E9C8',
    honeyInk: '#33260E',
    honeySoft: '#6E5729',
    rose: '#F9E1E6',
    roseInk: '#3B1B26',
    roseSoft: '#7A4B5A',
    alert: '#B23A24',
    plant: '#DCEBD3',
    plantInk: '#1D2A1C',
    plantSoft: '#4B5F4A',
    swatch: ['#FBF8F2', '#B53820', '#1B7347', '#925B00'],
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
    railBg: '#101322',
    dockBg: '#1C213A',
    surface: '#191E34',
    surfaceRaised: '#252B49',
    surfaceSubtle: '#1E2440',
    surfaceWarm: '#262439',
    darkStage: '#0C0F1C',
    darkStageCard: '#171C32',
    darkStageBorder: 'rgba(243, 233, 210, 0.1)',
    border: 'rgba(245, 240, 230, 0.09)',
    borderStrong: 'rgba(245, 240, 230, 0.18)',
    lipNeutral: '#2B3254',
    ink: '#F5F0E6',
    inkSoft: '#C3C8DC',
    inkMuted: '#9BA3C2',
    inkInverse: '#121526',
    coral: '#F5856B',
    coralDeep: '#C45339',
    coralSoft: 'rgba(245, 133, 107, 0.14)',
    green: '#38C47E',
    greenDeep: '#1E945A',
    greenSoft: 'rgba(56, 196, 126, 0.14)',
    blue: '#7DA9FF',
    blueDeep: '#4876D6',
    blueSoft: 'rgba(125, 169, 255, 0.14)',
    amber: '#F5B544',
    amberDeep: '#E2A02B',
    amberSoft: 'rgba(245, 181, 68, 0.14)',
    violet: '#B49EFF',
    violetDeep: '#8267DB',
    violetSoft: 'rgba(180, 158, 255, 0.14)',
    pink: '#F482B0',
    pinkDeep: '#C54E80',
    pinkSoft: 'rgba(244, 130, 176, 0.14)',
    volt: '#CBEB48',
    voltDeep: '#9BB81E',
    voltSoft: 'rgba(203, 235, 72, 0.14)',
    cyan: '#48C2E0',
    cyanDeep: '#2194B0',
    cyanSoft: 'rgba(72, 194, 224, 0.14)',
    fill: '#1E2440',
    cta: '#F5F0E6',
    onCta: '#121526',
    sky: '#1C2745',
    skyInk: '#F5F0E6',
    skySoft: '#B4C0DC',
    plant: '#1D3B33',
    plantInk: '#EEF6EE',
    plantSoft: '#A9C7B8',
    clay: '#402A33',
    clayInk: '#FBF1EA',
    claySoft: '#DDBDB2',
    lilac: '#2C2750',
    lilacInk: '#F4F0FF',
    lilacSoft: '#C2B8E8',
    honey: '#3B3022',
    honeyInk: '#FCF3E0',
    honeySoft: '#DCC59C',
    rose: '#432839',
    roseInk: '#FDEFF3',
    roseSoft: '#E2B7C6',
    alert: '#FF9C86',
    swatch: ['#101322', '#F5B544', '#F5856B', '#38C47E'],
  },
  terrarium: {
    id: 'terrarium',
    name: 'Moss Pavilion',
    subtitle: 'Misty sage limestone, eucalyptus jade & quiet stone arches',
    badge: 'CALM',
    isDark: false,
    bg: '#F6FAF5',
    bgWash: '#EAF2E9',
    dotColor: 'rgba(22, 38, 30, 0.04)',
    railBg: '#F6FAF5',
    dockBg: '#FFFFFF',
    surface: '#EEF5ED',
    surfaceRaised: '#FFFFFF',
    surfaceSubtle: '#E2ECE1',
    surfaceWarm: '#F2F7EB',
    darkStage: '#15251E',
    darkStageCard: '#1E332A',
    darkStageBorder: 'rgba(255, 255, 255, 0.11)',
    border: 'rgba(22, 38, 30, 0.09)',
    borderStrong: 'rgba(22, 38, 30, 0.17)',
    lipNeutral: '#D2DFD1',
    ink: '#16261E',
    inkSoft: '#435A4E',
    inkMuted: '#526A5D',
    inkInverse: '#F6FAF5',
    coral: '#B43A20',
    coralDeep: '#8C2914',
    coralSoft: '#FBECE8',
    green: '#197045',
    greenDeep: '#115131',
    greenSoft: '#DFF3E9',
    blue: '#265EC7',
    blueDeep: '#1A4598',
    blueSoft: '#E7EFFC',
    amber: '#8E5800',
    amberDeep: '#704400',
    amberSoft: '#FAF0D9',
    violet: '#6246C8',
    violetDeep: '#472FA0',
    violetSoft: '#EFEBFD',
    pink: '#B53364',
    pinkDeep: '#8E224B',
    pinkSoft: '#FBE9F0',
    volt: '#B3D929',
    voltDeep: '#87A813',
    voltSoft: '#EFF8D5',
    cyan: '#136F84',
    cyanDeep: '#0D5363',
    cyanSoft: '#E1F3F7',
    fill: '#E6EFE5',
    cta: '#16261E',
    onCta: '#F6FAF5',
    sky: '#E3EEF9',
    skyInk: '#1C2A3A',
    skySoft: '#4C5D70',
    clay: '#F8E0D3',
    clayInk: '#38201A',
    claySoft: '#74503F',
    lilac: '#E8E2F7',
    lilacInk: '#271F42',
    lilacSoft: '#5D5480',
    honey: '#F9E9C8',
    honeyInk: '#33260E',
    honeySoft: '#6E5729',
    rose: '#F9E1E6',
    roseInk: '#3B1B26',
    roseSoft: '#7A4B5A',
    alert: '#B23A24',
    plant: '#D2E7D2',
    plantInk: '#1D2A1C',
    plantSoft: '#455A45',
    swatch: ['#F6FAF5', '#197045', '#B43A20', '#8E5800'],
  },
  sunset: {
    id: 'sunset',
    name: 'Canyon Dusk',
    subtitle: 'Golden sandstone mesas, warm apricot paper & desert terracotta',
    badge: 'WARM',
    isDark: false,
    bg: '#FFFAF3',
    bgWash: '#FAEEDF',
    dotColor: 'rgba(35, 23, 32, 0.04)',
    railBg: '#FFFAF3',
    dockBg: '#FFFFFF',
    surface: '#FCF2E6',
    surfaceRaised: '#FFFFFF',
    surfaceSubtle: '#F6E7D6',
    surfaceWarm: '#FDF3E5',
    darkStage: '#221723',
    darkStageCard: '#302131',
    darkStageBorder: 'rgba(255, 255, 255, 0.11)',
    border: 'rgba(35, 23, 32, 0.09)',
    borderStrong: 'rgba(35, 23, 32, 0.17)',
    lipNeutral: '#EBDCCB',
    ink: '#231720',
    inkSoft: '#594454',
    inkMuted: '#6F5969',
    inkInverse: '#FFFAF3',
    coral: '#B33619',
    coralDeep: '#8C2610',
    coralSoft: '#FDECE6',
    green: '#167052',
    greenDeep: '#0E523B',
    greenSoft: '#E1F4EC',
    blue: '#2F59CA',
    blueDeep: '#20419E',
    blueSoft: '#EAEFFD',
    amber: '#915A00',
    amberDeep: '#734600',
    amberSoft: '#FCF0D6',
    violet: '#6444CA',
    violetDeep: '#4A2EA3',
    violetSoft: '#EFEBFD',
    pink: '#B83164',
    pinkDeep: '#91214C',
    pinkSoft: '#FBE8EF',
    volt: '#B9DC28',
    voltDeep: '#8CAB12',
    voltSoft: '#F2F9D6',
    cyan: '#126D83',
    cyanDeep: '#0C5162',
    cyanSoft: '#E1F3F7',
    fill: '#F9ECDD',
    cta: '#231720',
    onCta: '#FFFAF3',
    sky: '#E3EEF9',
    skyInk: '#1C2A3A',
    skySoft: '#4C5D70',
    clay: '#F8E0D3',
    clayInk: '#38201A',
    claySoft: '#74503F',
    lilac: '#E8E2F7',
    lilacInk: '#271F42',
    lilacSoft: '#5D5480',
    honey: '#F9E9C8',
    honeyInk: '#33260E',
    honeySoft: '#6E5729',
    rose: '#F9E1E6',
    roseInk: '#3B1B26',
    roseSoft: '#7A4B5A',
    alert: '#B23A24',
    plant: '#DFEBD1',
    plantInk: '#1D2A1C',
    plantSoft: '#4B5F4A',
    swatch: ['#FFFAF3', '#B33619', '#915A00', '#167052'],
  },
};

export const WORLD_ORDER: WorldThemeId[] = ['atelier', 'obsidian', 'terrarium', 'sunset'];

const ON_FILL_DARK_INK = '#171520';
const ON_FILL_LIGHT_INK = '#FFFFFF';
const ON_FILL_DARK_LUMINANCE = 0.00865;

function relativeLuminanceHex(hex: string): number | null {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/**
 * Picks whichever of `#FFFFFF` or `#171520` achieves the higher WCAG 2.1
 * contrast ratio against `fillColor`. Falls back to `#FFFFFF` for non-hex values.
 */
export function pickOnFillInk(fillColor: string): '#171520' | '#FFFFFF' {
  const bgLum = relativeLuminanceHex(fillColor);
  if (bgLum === null) return ON_FILL_LIGHT_INK;
  const whiteContrast = (1.0 + 0.05) / (bgLum + 0.05);
  const darkContrast = (bgLum + 0.05) / (ON_FILL_DARK_LUMINANCE + 0.05);
  return darkContrast >= whiteContrast ? ON_FILL_DARK_INK : ON_FILL_LIGHT_INK;
}

const WEB_FONT =
  '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
/** One family everywhere. The names say what the text is for, not a different typeface. */
export const DISPLAY_FONT = Platform.OS === 'web' ? WEB_FONT : 'PlusJakartaSans_700Bold';
export const SANS_FONT = Platform.OS === 'web' ? WEB_FONT : 'PlusJakartaSans_600SemiBold';
export const MONO_FONT = Platform.OS === 'web' ? WEB_FONT : 'PlusJakartaSans_700Bold';
export const BODY_FONT = Platform.OS === 'web' ? WEB_FONT : 'PlusJakartaSans_500Medium';
export const SERIF_FONT = BODY_FONT;

/** Shared studio proportions, in logical pixels before safe-area insets. */
export const STUDIO_LAYOUT = {
  railBreakpoint: 980,
  railWidth: 262,
  maxWidth: 1180,
  gutter: 16,
  wideGutter: 28,
  gap: 12,
  target: 44,
} as const;

/** Corners, from small controls to the coloured block on each screen. */
export const STUDIO_RADIUS = { control: 16, card: 24, block: 28, sheet: 32, pill: 999 } as const;

export const STUDIO_TYPE = {
  title: {
    fontFamily: DISPLAY_FONT,
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 34,
    letterSpacing: -0.8,
  },
  section: {
    fontFamily: DISPLAY_FONT,
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 26,
    letterSpacing: -0.4,
  },
  name: {
    fontFamily: SANS_FONT,
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 21,
    letterSpacing: -0.15,
  },
  body: { fontFamily: BODY_FONT, fontSize: 16, lineHeight: 23 },
  label: { fontFamily: SANS_FONT, fontSize: 14, fontWeight: '600', lineHeight: 19 },
} as const;

/** The one large number a screen is about. A `running` clock keeps its digits in place. */
export function bigNumber(size: number, running = false): TextStyle {
  return {
    fontFamily: DISPLAY_FONT,
    fontWeight: '700',
    fontSize: size,
    lineHeight: Math.round(size * 1.08),
    letterSpacing: -size * 0.045,
    ...(running ? { fontVariant: ['tabular-nums'] as const } : null),
  };
}

const HEX = /^#[0-9a-f]{6}$/i;

/** Lays `amount` (0–1) of one hex colour over another. Other formats keep the lower colour. */
export function mixHex(top: string, under: string, amount: number): string {
  if (!HEX.test(top) || !HEX.test(under)) return under;
  const channel = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);
  return `#${[1, 3, 5]
    .map((at) =>
      Math.round(channel(top, at) * amount + channel(under, at) * (1 - amount))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** Icon well and icon colour for one accent, readable in every world. */
export function iconWell(color: string, palette: WorldPalette): { bg: string; fg: string } {
  return {
    bg: mixHex(color, palette.bg, palette.isDark ? 0.24 : 0.16),
    fg: mixHex(color, palette.ink, 0.6),
  };
}

export type BlockTone = 'sky' | 'plant' | 'clay' | 'lilac' | 'honey' | 'rose';

/** Fill, strong text and quiet text of one coloured block. */
export function blockColors(palette: WorldPalette, tone: BlockTone) {
  return { bg: palette[tone], ink: palette[`${tone}Ink`], soft: palette[`${tone}Soft`] };
}

/** Fill of a control that sits on the clay block. */
export function clayControl(palette: WorldPalette): string {
  return mixHex('#FFFFFF', palette.clay, palette.isDark ? 0.1 : 0.5);
}

/** Text field look shared by every form. */
export function fieldStyle(palette: WorldPalette): TextStyle {
  return {
    ...STUDIO_TYPE.body,
    lineHeight: undefined,
    color: palette.ink,
    backgroundColor: palette.fill,
    borderRadius: STUDIO_RADIUS.control,
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 0,
  };
}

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

  // Settings follows the world's light/dark until the user picks its own mode.
  const setStudioAppearance = useContext(ThemeContext)?.setStudioAppearance;
  useEffect(() => {
    setStudioAppearance?.(palette.isDark ? 'dark' : 'light');
  }, [palette.isDark, setStudioAppearance]);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--sh-reboot-bg', palette.bg);
      document.documentElement.style.setProperty('--sh-reboot-dot', palette.dotColor);
      document.documentElement.style.setProperty('--sh-focus-ring', palette.blue);
      document.body.style.backgroundColor = palette.bg;
    }
  }, [palette.bg, palette.dotColor, palette.blue]);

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
