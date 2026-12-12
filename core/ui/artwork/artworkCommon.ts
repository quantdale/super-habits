import type { SvgProps } from 'react-native-svg';

export type DecorativeArtworkSvgProps = Pick<
  SvgProps,
  'accessibilityElementsHidden' | 'importantForAccessibility' | 'aria-hidden'
>;

/**
 * Decorative-only accessibility props shared by every Momentum Mosaic SVG
 * artwork component so surrounding labels remain the sole accessible name.
 */
export const decorativeArtworkProps: DecorativeArtworkSvgProps = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
  'aria-hidden': true,
};

export type ModuleArtKind =
  'todo' | 'habits' | 'focus' | 'workout' | 'nutrition' | 'momentum' | 'assistant';

export const MODULE_ART_KINDS: readonly ModuleArtKind[] = [
  'todo',
  'habits',
  'focus',
  'workout',
  'nutrition',
  'momentum',
  'assistant',
];

export type HabitObjectKind =
  'book' | 'water' | 'pill' | 'leaf' | 'bolt' | 'sun' | 'flame' | 'dumbbell';

export const HABIT_OBJECT_KINDS: readonly HabitObjectKind[] = [
  'book',
  'water',
  'pill',
  'leaf',
  'bolt',
  'sun',
  'flame',
  'dumbbell',
];
