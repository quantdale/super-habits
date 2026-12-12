/**
 * Momentum Mosaic module color families and semantic reward accents.
 *
 * Canonical palette (pinned Momentum Mosaic HTML reference):
 * - Today:     #FFE096 (warm butter yellow)
 * - To Do:     #C6DBFF (sky mosaic blue)
 * - Habits:    #D1ED9A (fresh mosaic lime)
 * - Focus:     #DED0FA (soft mosaic lavender; stage #2E2842 dark / #EFE9FC light)
 * - Workout:   #FFC9AF (warm mosaic peach)
 * - Nutrition: #BCE9DB (crisp mosaic mint)
 *
 * Naming boundary:
 * - "pomodoro" remains the canonical internal feature/module key ("focus" accent key)
 * - "calories" remains the canonical internal feature/module key ("Nutrition" UI label)
 */

import { readableAccentOnFaces } from '@/core/theme/contrast';

export type SectionHue = {
  /** Vivid Momentum Mosaic tile/shape fill — carries dark ink, never white text. */
  bright: string;
  /** High-contrast solid accent (AA >= 4.5:1 on light surfaces, white-label face). */
  solid: string;
  /** Deeper shade for pressed states / subtle elevation lips. */
  lip: string;
  /** Soft wash for light mode tinted pills/rows. */
  tintLight: string;
  /** Deep warm-blended wash for dark mode tinted pills/rows. */
  tintDark: string;
};

export type ModuleTilePalette = {
  /** Primary Momentum Mosaic pastel tile fill. */
  tile: string;
  /** High-contrast dark ink (>= 7:1) on the pastel tile. */
  ink: string;
  /** Subtle dark track inside a colored hero/tile progress bar. */
  onTileTrack: string;
  /** High-contrast progress fill inside a colored hero/tile (fixes prototype accent-on-accent). */
  onTileFill: string;
  /** Emphasized dark-mode stage/hero surface when distinct from tile. */
  stageDark?: string;
  /** Emphasized light-mode stage/hero surface when distinct from tile. */
  stageLight?: string;
};

/** Momentum Mosaic section hues. */
export const SECTION_HUES = {
  todos: {
    bright: '#C6DBFF',
    solid: '#25589C',
    lip: '#1B4277',
    tintLight: '#EBF3FF',
    tintDark: '#233042',
  },
  habits: {
    bright: '#D1ED9A',
    solid: '#3F6A20',
    lip: '#2F5117',
    tintLight: '#EFF8DC',
    tintDark: '#2A3623',
  },
  focus: {
    bright: '#DED0FA',
    solid: '#5E43A6',
    lip: '#442F7E',
    tintLight: '#F3EEFD',
    tintDark: '#322B45',
  },
  workout: {
    bright: '#FFC9AF',
    solid: '#A64624',
    lip: '#7D3319',
    tintLight: '#FFF0E8',
    tintDark: '#402C25',
  },
  calories: {
    bright: '#BCE9DB',
    solid: '#1F6E57',
    lip: '#165241',
    tintLight: '#E8F7F2',
    tintDark: '#203630',
  },
  health: {
    bright: '#BCE9DB',
    solid: '#1F6E57',
    lip: '#165241',
    tintLight: '#E8F7F2',
    tintDark: '#203630',
  },
} as const satisfies Record<string, SectionHue>;

/** Momentum Mosaic full-color tile palettes by destination/module. */
export const MODULE_TILES = {
  today: {
    tile: '#FFE096',
    ink: '#302B22',
    onTileTrack: 'rgba(0, 0, 0, 0.16)',
    onTileFill: '#644A18',
    stageDark: '#343D2D',
    stageLight: '#E9CE8A',
  },
  todos: {
    tile: '#C6DBFF',
    ink: '#1E2E4A',
    onTileTrack: 'rgba(0, 0, 0, 0.14)',
    onTileFill: '#284A7A',
  },
  habits: {
    tile: '#D1ED9A',
    ink: '#24331C',
    onTileTrack: 'rgba(0, 0, 0, 0.14)',
    onTileFill: '#355422',
  },
  focus: {
    tile: '#DED0FA',
    ink: '#2A223D',
    onTileTrack: 'rgba(0, 0, 0, 0.16)',
    onTileFill: '#4B3582',
    stageDark: '#2E2842',
    stageLight: '#EFE9FC',
  },
  workout: {
    tile: '#FFC9AF',
    ink: '#463028',
    onTileTrack: 'rgba(0, 0, 0, 0.14)',
    onTileFill: '#7D3B22',
  },
  nutrition: {
    tile: '#BCE9DB',
    ink: '#1D3831',
    onTileTrack: 'rgba(0, 0, 0, 0.14)',
    onTileFill: '#225E4C',
  },
  momentum: {
    tile: '#FFE096',
    ink: '#302B22',
    onTileTrack: 'rgba(0, 0, 0, 0.16)',
    onTileFill: '#644A18',
  },
  assistant: {
    tile: '#DED0FA',
    ink: '#2A223D',
    onTileTrack: 'rgba(0, 0, 0, 0.14)',
    onTileFill: '#4B3582',
  },
} as const satisfies Record<string, ModuleTilePalette>;

/** Danger hue — write failures and destructive confirms only. */
export const DANGER_HUE: SectionHue = {
  bright: '#FF8A80',
  solid: '#C4342D',
  lip: '#91231E',
  tintLight: '#FDECEB',
  tintDark: '#422829',
};

export type SectionKey = keyof typeof SECTION_HUES;

/** User-facing section token used by the pomodoro feature/tab. */
export const POMODORO_SECTION_KEY = 'focus' as const satisfies SectionKey;

export const SECTION_COLORS = {
  todos: SECTION_HUES.todos.bright,
  habits: SECTION_HUES.habits.bright,
  focus: SECTION_HUES.focus.bright,
  workout: SECTION_HUES.workout.bright,
  calories: SECTION_HUES.calories.bright,
  health: SECTION_HUES.health.bright,
} as const;

export const SECTION_COLORS_LIGHT = {
  todos: SECTION_HUES.todos.tintLight,
  habits: SECTION_HUES.habits.tintLight,
  focus: SECTION_HUES.focus.tintLight,
  workout: SECTION_HUES.workout.tintLight,
  calories: SECTION_HUES.calories.tintLight,
  health: SECTION_HUES.health.tintLight,
} as const;

export const SECTION_TEXT_COLORS = {
  todos: SECTION_HUES.todos.solid,
  habits: SECTION_HUES.habits.solid,
  focus: SECTION_HUES.focus.solid,
  workout: SECTION_HUES.workout.solid,
  calories: SECTION_HUES.calories.solid,
  health: SECTION_HUES.health.solid,
} as const;

export const SECTION_TEXT_COLORS_DARK = {
  todos: SECTION_HUES.todos.bright,
  habits: SECTION_HUES.habits.bright,
  focus: SECTION_HUES.focus.bright,
  workout: SECTION_HUES.workout.bright,
  calories: SECTION_HUES.calories.bright,
  health: SECTION_HUES.health.bright,
} as const;

export type SectionAccent = { fill: string; text: string; tint: string };
export type SectionTextSurfaces = readonly string[];

export type RewardHue = {
  bright: string;
  lip: string;
  tintLight: string;
  tintDark: string;
  text: string;
};

/** Momentum reward hues aligned with Momentum Mosaic butter-yellow & lime palette. */
export const REWARD_HUES = {
  accent: {
    bright: '#FFE096',
    lip: '#D6AE52',
    tintLight: '#FFF6DE',
    tintDark: '#3D3624',
    text: '#5E4412',
  },
  streak: {
    bright: '#FFC9AF',
    lip: '#D98E6A',
    tintLight: '#FFF0E8',
    tintDark: '#402C25',
    text: '#9C4221',
  },
  frozen: {
    bright: '#C6DBFF',
    lip: '#8BAEE8',
    tintLight: '#EBF3FF',
    tintDark: '#233042',
    text: '#25589C',
  },
  badge: {
    bright: '#FFE096',
    lip: '#D6AE52',
    tintLight: '#FFF6DE',
    tintDark: '#3D3624',
    text: '#7A5615',
  },
  day: { ...SECTION_HUES.habits, text: SECTION_HUES.habits.solid },
  quest: { ...SECTION_HUES.focus, text: SECTION_HUES.focus.solid },
} as const satisfies Record<string, RewardHue>;

export const REWARD_COLORS = {
  accent: REWARD_HUES.accent.bright,
  streak: REWARD_HUES.streak.bright,
  badge: REWARD_HUES.badge.bright,
  frozen: REWARD_HUES.frozen.bright,
  day: REWARD_HUES.day.bright,
  quest: REWARD_HUES.quest.bright,
} as const;

export const REWARD_TEXT_COLORS = {
  accent: REWARD_HUES.accent.text,
  streak: REWARD_HUES.streak.text,
  badge: REWARD_HUES.badge.text,
  frozen: REWARD_HUES.frozen.text,
  day: REWARD_HUES.day.text,
  quest: REWARD_HUES.quest.text,
} as const;

export type RewardKey = keyof typeof REWARD_COLORS;
export type RewardAccent = { fill: string; text: string };

export function getRewardAccents(appearance: 'light' | 'dark'): Record<RewardKey, RewardAccent> {
  const keys = Object.keys(REWARD_COLORS) as RewardKey[];
  const result = {} as Record<RewardKey, RewardAccent>;
  for (const key of keys) {
    const fill = REWARD_COLORS[key];
    result[key] =
      appearance === 'dark' ? { fill, text: fill } : { fill, text: REWARD_TEXT_COLORS[key] };
  }
  return result;
}

export function getSectionAccents(
  appearance: 'light' | 'dark',
  overrides?: Partial<Record<SectionKey, SectionAccent>>,
  surfaces?: SectionTextSurfaces,
): Record<SectionKey, SectionAccent> {
  const keys = Object.keys(SECTION_COLORS) as SectionKey[];
  const result = {} as Record<SectionKey, SectionAccent>;
  for (const key of keys) {
    const hue = SECTION_HUES[key];
    const tint = appearance === 'dark' ? hue.tintDark : hue.tintLight;
    const override = overrides?.[key];
    const shipped =
      override?.text ?? (appearance === 'dark' ? SECTION_TEXT_COLORS_DARK[key] : hue.solid);
    const faces = surfaces ? [...surfaces, override?.tint ?? tint] : undefined;
    result[key] = {
      fill: override?.fill ?? hue.bright,
      text: faces ? readableAccentOnFaces(shipped, faces) : shipped,
      tint: override?.tint ?? tint,
    };
  }
  return result;
}

/** High-contrast dark ink painted over Momentum Mosaic pastel fills. */
export const SECTION_ON_BRIGHT_INK = '#20231F';
