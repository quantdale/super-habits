import { MODULE_TILES, type ModuleTilePalette } from '@/constants/sectionColors';
import { HABIT_OBJECT_KINDS, type HabitObjectKind } from '@/core/ui/artwork/artworkCommon';
import type { Habit, HabitCategory, HabitIcon } from './types';

/**
 * Ordered Momentum Mosaic pastel palettes used for illustrated habit tiles.
 * Every palette carries >= 7:1 ink contrast and explicit progress track/fill.
 */
const TILE_PALETTE_RING: readonly ModuleTilePalette[] = [
  MODULE_TILES.habits, // lime
  MODULE_TILES.todos, // sky blue
  MODULE_TILES.workout, // warm peach
  MODULE_TILES.focus, // soft lavender
  MODULE_TILES.nutrition, // crisp mint
  MODULE_TILES.today, // warm butter
];

const COLOR_TO_PALETTE: Readonly<Record<string, ModuleTilePalette>> = {
  '#10b981': MODULE_TILES.habits,
  '#14b8a6': MODULE_TILES.nutrition,
  '#3b82f6': MODULE_TILES.todos,
  '#6366f1': MODULE_TILES.focus,
  '#8b5cf6': MODULE_TILES.focus,
  '#f97316': MODULE_TILES.workout,
  '#ef4444': MODULE_TILES.workout,
  '#ec4899': MODULE_TILES.workout,
  '#f59e0b': MODULE_TILES.today,
};

const ICON_TO_OBJECT: Partial<Record<HabitIcon, HabitObjectKind>> = {
  'menu-book': 'book',
  'local-drink': 'water',
  'water-drop': 'water',
  'fitness-center': 'dumbbell',
  'wb-sunny': 'sun',
  'self-improvement': 'leaf',
  spa: 'leaf',
  psychology: 'bolt',
  coffee: 'bolt',
  favorite: 'flame',
  bedtime: 'leaf',
};

const OBJECT_TO_PALETTE: Record<HabitObjectKind, ModuleTilePalette> = {
  book: MODULE_TILES.habits,
  water: MODULE_TILES.todos,
  pill: MODULE_TILES.workout,
  leaf: MODULE_TILES.nutrition,
  bolt: MODULE_TILES.today,
  sun: MODULE_TILES.today,
  flame: MODULE_TILES.workout,
  dumbbell: MODULE_TILES.focus,
};

function stableHash(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Matches a habit's title, icon, and time-of-day category to a geometric
 * `HabitObjectArt` illustration kind.
 */
export function resolveHabitObjectKind(
  habit: Pick<Habit, 'id' | 'name' | 'icon' | 'category'>,
): HabitObjectKind {
  const lower = habit.name.toLowerCase();

  if (/\b(read|book|page|pages|journal|study|write|chapter)\b/.test(lower)) return 'book';
  if (/\b(water|drink|hydrat\w*|ml|oz|glass|glasses|fluid)\b/.test(lower)) return 'water';
  if (
    /\b(creatine|vitamin|vitamins|pill|pills|med|meds|medication|supplement|capsule|omega|magnesium|zinc)\b/.test(
      lower,
    )
  ) {
    return 'pill';
  }
  if (
    /\b(gym|workout|lift|train|pushup|pullup|squat|weights|strength|exercise|stretch|run|walk|steps)\b/.test(
      lower,
    )
  ) {
    return 'dumbbell';
  }
  if (/\b(sun|sunlight|morning|wake|outside|daylight)\b/.test(lower)) return 'sun';
  if (
    /\b(meditat\w*|breath\w*|mindful|yoga|calm|salad|veg\w*|fruit|plant|green|sleep|rest)\b/.test(
      lower,
    )
  ) {
    return 'leaf';
  }
  if (/\b(focus|deep|code|sprint|energy|fast|caffeine|coffee)\b/.test(lower)) return 'bolt';
  if (/\b(cardio|burn|heat|sauna|streak|hiit)\b/.test(lower)) return 'flame';

  const byIcon = ICON_TO_OBJECT[habit.icon];
  if (byIcon) return byIcon;

  const categoryFallback: Record<HabitCategory, HabitObjectKind> = {
    morning: 'sun',
    afternoon: 'bolt',
    evening: 'leaf',
    anytime: HABIT_OBJECT_KINDS[stableHash(habit.id || habit.name) % HABIT_OBJECT_KINDS.length],
  };
  return categoryFallback[habit.category ?? 'anytime'];
}

/**
 * Resolves a harmonious Momentum Mosaic pastel tile palette for a habit.
 * Explicitly chosen habit colors map to their closest Mosaic family; default
 * neutral slate adapts to the habit's object kind / stable index so the grid
 * always feels varied and intentional.
 */
export function resolveHabitTilePalette(
  habit: Pick<Habit, 'id' | 'name' | 'color' | 'icon' | 'category'>,
  index: number,
): ModuleTilePalette {
  const normalizedColor = habit.color?.toLowerCase() ?? '';
  if (normalizedColor && COLOR_TO_PALETTE[normalizedColor]) {
    return COLOR_TO_PALETTE[normalizedColor];
  }
  const objectKind = resolveHabitObjectKind(habit);
  return OBJECT_TO_PALETTE[objectKind] ?? TILE_PALETTE_RING[index % TILE_PALETTE_RING.length];
}

function formatNumber(value: number): string {
  return value.toLocaleString('en-US');
}

/**
 * Formats quantitative progress for a tile: e.g. `1,500 / 2,500 mL`,
 * `20 / 20 pages`, or `0 / 1`.
 */
export function formatHabitProgressRatio(
  count: number,
  target: number,
  unit?: string | null,
): string {
  const trimmedUnit = unit?.trim();
  const base = `${formatNumber(count)} / ${formatNumber(target)}`;
  return trimmedUnit ? `${base} ${trimmedUnit}` : base;
}

/**
 * Formats a concise daily target caption for the Habit Details aside list:
 * e.g. `20 pages per day`, `2,500 mL per day`, `1 time per day`.
 */
export function formatHabitTargetSummary(target: number, unit?: string | null): string {
  const trimmedUnit = unit?.trim();
  if (trimmedUnit) {
    return `${formatNumber(target)} ${trimmedUnit} per day`;
  }
  return `${formatNumber(target)} ${target === 1 ? 'time' : 'times'} per day`;
}

/**
 * Formats the primary increment CTA label inside a habit tile.
 */
export function formatHabitIncrementLabel(unit?: string | null): string {
  const trimmedUnit = unit?.trim();
  if (!trimmedUnit) return '+1';
  if (trimmedUnit.length <= 10) return `+1 ${trimmedUnit}`;
  return '+1';
}
