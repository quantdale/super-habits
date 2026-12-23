import {
  CYCLE_1_DISCOVERY_ORDER,
  type CultivarTier,
  type PlantSpeciesId,
  type PlantWing,
} from '@/reboot/progression/botanicalCatalog';
import { getFestivalOccurrencesForYear } from '@/reboot/progression/festivalCalendar';
import type { CompletedSpecimenRecord } from '@/reboot/progression/taskConservatory';
import { tintOver } from '@/core/theme/contrast';
import type { WorldPalette } from '@/reboot/theme';

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

export const CULTIVAR_ORDER: readonly CultivarTier[] = ['classic', 'golden', 'moonlit', 'royal'];

export const WING_LABELS: Record<PlantWing, string> = {
  tree: 'Trees',
  flower: 'Flowers',
  tropical: 'Tropicals',
  sculptural: 'Sculptural',
};

export const DISCOVERY_ORDER_BY_ID = Object.fromEntries(
  CYCLE_1_DISCOVERY_ORDER.map((speciesId, index) => [speciesId, index + 1]),
) as Record<PlantSpeciesId, number>;

function dateParts(dateKey: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  const month = match ? MONTHS[Number(match[2]) - 1] : undefined;
  return match && month ? { year: match[1], month, day: Number(match[3]) } : null;
}

/** `2026-12-05` → `Dec 5`, without timezone drift. */
export function formatMonthDay(dateKey: string | null | undefined): string {
  if (!dateKey) return '—';
  const parts = dateParts(dateKey);
  return parts ? `${parts.month} ${parts.day}` : dateKey;
}

/** Date key or timestamp → `Dec 5, 2026` in the local calendar. */
export function formatIsoDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parts = dateParts(iso);
  if (parts) return `${parts.month} ${parts.day}, ${parts.year}`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return `${MONTHS[parsed.getMonth()]} ${parsed.getDate()}, ${parsed.getFullYear()}`;
}

export function weekdayLetter(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  if (!year || !month || !day) return '';
  return 'SMTWTFS'[new Date(year, month - 1, day).getDay()] ?? '';
}

/** First celebration day from today for each festival; today when one is under way. */
export function nextFestivalDates(todayKey: string): Record<string, string> {
  const startYear = Number(todayKey.slice(0, 4));
  const next: Record<string, string> = {};
  for (let year = startYear; year <= startYear + 2; year++) {
    for (const occurrence of getFestivalOccurrencesForYear(year)) {
      if (occurrence.endDate < todayKey) continue;
      const candidate = occurrence.startDate >= todayKey ? occurrence.startDate : todayKey;
      const existing = next[occurrence.festivalId];
      if (!existing || candidate < existing) next[occurrence.festivalId] = candidate;
    }
  }
  return next;
}

export function groupSpecimens(specimens: readonly CompletedSpecimenRecord[]) {
  const groups: Partial<Record<PlantSpeciesId, CompletedSpecimenRecord[]>> = {};
  for (const specimen of specimens) (groups[specimen.speciesId] ??= []).push(specimen);
  return groups;
}

export function highestCultivar(specimens: readonly CompletedSpecimenRecord[]): CultivarTier {
  const ranks = specimens.map((specimen) => CULTIVAR_ORDER.indexOf(specimen.cultivarTier));
  return CULTIVAR_ORDER[Math.max(0, ...ranks)];
}

/** Splits the 28 activity days into calendar-aligned weeks, oldest first. */
export function weeksOf<T>(days: readonly T[]): T[][] {
  const weeks: T[][] = [];
  for (let index = 0; index < days.length; index += 7) weeks.push(days.slice(index, index + 7));
  return weeks;
}

const ACTIVITY_LEVELS = ['no activity', 'light', 'steady', 'busy', 'very busy'] as const;

/** Mosaic intensity is a weighted activity score, never a share of a checklist. */
export function describeActivity(intensity: number): (typeof ACTIVITY_LEVELS)[number] {
  return ACTIVITY_LEVELS[Math.max(0, Math.min(4, Math.round(intensity)))];
}

/** One green, deeper with each activity level. Index 0 is a quiet day, drawn as an outline. */
export function mosaicRamp({ surface, green }: Pick<WorldPalette, 'surface' | 'green'>): string[] {
  return ['transparent', ...[0.2, 0.42, 0.7, 1].map((alpha) => tintOver(surface, green, alpha))];
}

/**
 * Unbroken days with activity up to today; a quiet today does not end the run.
 * The reward streak counts days that earned XP instead, so this can be longer.
 */
export function activeRun(days: readonly { intensity: number }[]): number {
  const past = days.at(-1)?.intensity ? days : days.slice(0, -1);
  return past.length - 1 - past.findLastIndex((day) => day.intensity <= 0);
}

export function getCultivarPillStyle(tier: CultivarTier, isDark: boolean) {
  switch (tier) {
    case 'golden':
      return isDark
        ? { bg: 'rgba(217, 155, 38, 0.22)', fg: '#FCE08B', border: 'rgba(245, 198, 86, 0.45)' }
        : { bg: '#FDF0D1', fg: '#6E4800', border: '#E4C068' };
    case 'moonlit':
      return isDark
        ? { bg: 'rgba(126, 156, 216, 0.22)', fg: '#C7DCFF', border: 'rgba(160, 192, 248, 0.42)' }
        : { bg: '#E5EEFA', fg: '#234680', border: '#A7C2EB' };
    case 'royal':
      return isDark
        ? { bg: 'rgba(156, 92, 230, 0.24)', fg: '#E1C2FF', border: 'rgba(196, 148, 252, 0.45)' }
        : { bg: '#EFE7FA', fg: '#542694', border: '#C7A9F0' };
    default:
      return isDark
        ? { bg: 'rgba(200, 122, 86, 0.22)', fg: '#F5C4A8', border: 'rgba(222, 152, 118, 0.42)' }
        : { bg: '#F2E7DF', fg: '#6B3E26', border: '#D7B9A4' };
  }
}
