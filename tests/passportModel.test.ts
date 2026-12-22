import { describe, expect, it } from 'vitest';
import {
  DISCOVERY_ORDER_BY_ID,
  activeRun,
  describeActivity,
  formatIsoDate,
  formatMonthDay,
  groupSpecimens,
  highestCultivar,
  mosaicRamp,
  nextFestivalDates,
  weekdayLetter,
  weeksOf,
} from '@/reboot/components/passport/passportModel';
import { contrastRatio } from '@/core/theme/contrast';
import { getFestivalOccurrencesForYear } from '@/reboot/progression/festivalCalendar';
import { WORLD_PALETTES, pickOnFillInk } from '@/reboot/theme';
import { CYCLE_1_DISCOVERY_ORDER } from '@/reboot/progression/botanicalCatalog';
import type { CompletedSpecimenRecord } from '@/reboot/progression/taskConservatory';

describe('activity history', () => {
  it('counts the unbroken active days up to today, forgiving a quiet today', () => {
    const run = (...levels: number[]) => activeRun(levels.map((intensity) => ({ intensity })));
    expect(run()).toBe(0);
    expect(run(0, 0)).toBe(0);
    expect(run(1, 0, 2, 4, 1)).toBe(3);
    expect(run(1, 0, 2, 4, 0)).toBe(2);
    expect(run(1, 0, 0)).toBe(0);
    expect(run(1, 1, 1)).toBe(3);
  });

  it.each(Object.entries(WORLD_PALETTES))(
    'darkens or brightens one green steadily in %s, with readable dates',
    (_, palette) => {
      const [quiet, ...levels] = mosaicRamp(palette);
      expect(quiet).toBe('transparent');
      expect(levels.at(-1)!.toLowerCase()).toBe(palette.green.toLowerCase());
      const steps = levels.map((fill) => contrastRatio(fill, palette.surface));
      expect(steps).toEqual([...steps].sort((a, b) => a - b));
      expect(steps[0]).toBeGreaterThan(1.1);
      for (const fill of levels) {
        expect(contrastRatio(pickOnFillInk(fill), fill)).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});

const specimen = (
  plantNumber: number,
  speciesId: CompletedSpecimenRecord['speciesId'],
  cultivarTier: CompletedSpecimenRecord['cultivarTier'],
): CompletedSpecimenRecord => ({
  plantNumber,
  speciesId,
  cultivarTier,
  cycle: 1,
  startedAt: null,
  maturedAt: null,
  nourishingTaskTitles: [],
});

describe('passport dates', () => {
  it('formats date keys without timezone drift and tolerates missing values', () => {
    expect(formatMonthDay('2026-01-01')).toBe('Jan 1');
    expect(formatMonthDay(null)).toBe('—');
    expect(formatMonthDay('soon')).toBe('soon');
    expect(formatIsoDate('2026-12-05')).toBe('Dec 5, 2026');
    expect(formatIsoDate('not a date')).toBe('—');
    expect(formatIsoDate(undefined)).toBe('—');
  });

  it('names the local weekday of a date key', () => {
    expect(weekdayLetter('2026-12-22')).toBe('T');
    expect(weekdayLetter('')).toBe('');
  });

  it('never points a festival at a date that has passed', () => {
    const today = '2026-12-31';
    const next = nextFestivalDates(today);
    expect(Object.keys(next).length).toBeGreaterThan(20);
    expect(Object.values(next).every((date) => date >= today)).toBe(true);
  });

  it('returns today for a multi-day festival already under way', () => {
    const running = getFestivalOccurrencesForYear(2026).find(
      (occurrence) => occurrence.endDate > occurrence.startDate,
    );
    expect(running).toBeDefined();
    expect(nextFestivalDates(running!.endDate)[running!.festivalId]).toBe(running!.endDate);
  });
});

describe('passport collections', () => {
  it('groups specimens by species and shows the rarest cultivar', () => {
    const [first, second] = CYCLE_1_DISCOVERY_ORDER;
    const grown = groupSpecimens([
      specimen(1, first, 'classic'),
      specimen(2, second, 'classic'),
      specimen(25, first, 'golden'),
    ]);
    expect(grown[first]).toHaveLength(2);
    expect(highestCultivar(grown[first]!)).toBe('golden');
    expect(highestCultivar([])).toBe('classic');
  });

  it('numbers all 24 species once', () => {
    const order = Object.values(DISCOVERY_ORDER_BY_ID).sort((a, b) => a - b);
    expect(order).toEqual(Array.from({ length: 24 }, (_, index) => index + 1));
  });

  it('splits 28 days into whole weeks, oldest first', () => {
    const weeks = weeksOf(Array.from({ length: 28 }, (_, index) => index));
    expect(weeks.map((week) => week.length)).toEqual([7, 7, 7, 7]);
    expect(weeks[3][6]).toBe(27);
  });

  it('describes activity in words and clamps out-of-range scores', () => {
    expect(describeActivity(0)).toBe('no activity');
    expect(describeActivity(3)).toBe('busy');
    expect(describeActivity(9)).toBe('very busy');
  });
});
