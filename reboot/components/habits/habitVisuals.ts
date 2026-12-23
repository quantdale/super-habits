import type { Ionicons } from '@expo/vector-icons';
import type { Habit, HabitCategory, HabitIcon } from '@/core/db/types';

export const SWATCHES: readonly { hex: string; name: string }[] = [
  { hex: '#1F7D4E', name: 'Emerald' },
  { hex: '#3464DC', name: 'Cobalt' },
  { hex: '#C6442B', name: 'Terracotta' },
  { hex: '#B5760D', name: 'Ochre' },
  { hex: '#6F52D9', name: 'Amethyst' },
  { hex: '#BE3468', name: 'Crimson' },
];

/** One choice per distinct glyph, named for what it draws; `local-drink` draws the water drop. */
export const ICON_OPTIONS: readonly { id: HabitIcon; label: string }[] = [
  { id: 'check-circle', label: 'Check' },
  { id: 'wb-sunny', label: 'Sun' },
  { id: 'water-drop', label: 'Water' },
  { id: 'menu-book', label: 'Book' },
  { id: 'self-improvement', label: 'Person' },
  { id: 'fitness-center', label: 'Dumbbell' },
  { id: 'bedtime', label: 'Moon' },
  { id: 'favorite', label: 'Heart' },
  { id: 'coffee', label: 'Cup' },
  { id: 'psychology', label: 'Light bulb' },
  { id: 'spa', label: 'Leaf' },
];

const HABIT_ICON_GLYPH: Record<HabitIcon, keyof typeof Ionicons.glyphMap> = {
  'check-circle': 'checkmark-circle',
  favorite: 'heart',
  'local-drink': 'water',
  'menu-book': 'book',
  'fitness-center': 'barbell',
  'wb-sunny': 'sunny',
  bedtime: 'moon',
  'self-improvement': 'body',
  'water-drop': 'water',
  coffee: 'cafe',
  psychology: 'bulb',
  spa: 'leaf',
};

export const STARTER_HABITS: readonly {
  name: string;
  target: number;
  unit: string;
  icon: HabitIcon;
  color: string;
  category: HabitCategory;
}[] = [
  {
    name: 'Morning Sunlight Walk',
    target: 1,
    unit: 'walk',
    icon: 'wb-sunny',
    color: '#B5760D',
    category: 'morning',
  },
  {
    name: 'Hydrate 8 Glasses',
    target: 8,
    unit: 'glasses',
    icon: 'water-drop',
    color: '#3464DC',
    category: 'anytime',
  },
  {
    name: 'Read 16 Pages',
    target: 16,
    unit: 'pages',
    icon: 'menu-book',
    color: '#6F52D9',
    category: 'evening',
  },
  {
    name: '10m Mobility Stretch',
    target: 1,
    unit: 'flow',
    icon: 'self-improvement',
    color: '#1F7D4E',
    category: 'afternoon',
  },
];

export const CATEGORIES: readonly { id: HabitCategory; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
  { id: 'anytime', label: 'Anytime' },
];

export function resolveHabitIconGlyph(icon: HabitIcon | undefined): keyof typeof Ionicons.glyphMap {
  if (!icon) return 'checkmark-circle';
  return HABIT_ICON_GLYPH[icon] ?? 'checkmark-circle';
}

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return 0.35;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(lumA: number, lumB: number): number {
  const hi = Math.max(lumA, lumB);
  const lo = Math.min(lumA, lumB);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Keeps a habit accent only where it clears the WCAG minimum on `surfaceHex`: 4.5:1 for text,
 * 3 for icons.
 */
export function resolveAccessibleAccentText(
  accentHex: string,
  surfaceHex: string,
  fallbackInk: string,
  minimum = 4.5,
): string {
  const ratio = contrastRatio(hexLuminance(accentHex), hexLuminance(surfaceHex));
  return ratio >= minimum ? accentHex : fallbackInk;
}

/**
 * Ensures foreground glyph contrast >= 4.5:1 inside a solid accent fill.
 */
export function resolveOnAccentFg(accentHex: string): string {
  const lum = hexLuminance(accentHex);
  return contrastRatio(1, lum) >= contrastRatio(lum, hexLuminance('#16141F'))
    ? '#FFFFFF'
    : '#16141F';
}

export type HabitMetricSummary = {
  habit: Habit;
  todayCount: number;
  todayTarget: number;
  isRestDay: boolean;
  done: boolean;
  progressRatio: number;
  streak: number;
  scheduleLabel: string;
  categoryLabel: string;
  ratios21: number[];
  hits21: number;
};
