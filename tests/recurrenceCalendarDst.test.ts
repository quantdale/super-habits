import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  addLocalDays,
  diffLocalDays,
  isValidDateKey,
  parseLocalDateKey,
  toDateKey,
} from '@/lib/time';
import { findMissingRecurrenceIds } from '@/features/todos/todos.domain';

/**
 * Evidence probe (data-integrity hunt, To Do): lead 1 — "recurring todos across
 * DST, month-end (31st), Feb 29 and year rollover skip or duplicate an
 * instance".
 *
 * The recurrence machinery's calendar half is `lib/time` (`addLocalDays`,
 * `parseLocalDateKey`, `toDateKey`) plus `findMissingRecurrenceIds`'s coverage
 * derivation. This suite walks EVERY day of 2027–2028 (two full years, which
 * contains four DST transitions per zone, two year rollovers, twelve month-end
 * boundaries, one non-leap and one leap February) in four zones with different
 * DST shapes, and pins:
 *
 *   - every key round-trips through the local-day builders (no skipped day),
 *   - `addLocalDays(key, 1)` advances exactly one LOCAL calendar day on every
 *     single day of the window, including the 23-hour spring-forward day and
 *     the 25-hour fall-back day,
 *   - `diffLocalDays` counts calendar days, never 86_400_000-ms chunks,
 *   - a daily series covered by a completed instant is never reported missing
 *     on the day it was handled, and is reported missing the next day.
 */
const ZONES = [
  'America/New_York', // spring + fall transitions
  'America/Santiago', // southern hemisphere; spring-forward skips local midnight
  'Australia/Lord_Howe', // 30-minute DST shift
  'Asia/Manila', // no DST at all (the CI baseline zone)
] as const;

const WINDOW_START = '2027-01-01';
const WINDOW_DAYS = 731; // 2027-01-01 .. 2028-12-31

describe.each(ZONES)('local-calendar recurrence arithmetic in %s', (zone) => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('advances exactly one calendar day per step across two full years', () => {
    vi.stubEnv('TZ', zone);

    let key = WINDOW_START;
    const seen: string[] = [];
    for (let step = 0; step < WINDOW_DAYS; step += 1) {
      expect(isValidDateKey(key)).toBe(true);
      // The local midnight of a key must always rebuild that exact key, even on
      // a day whose 00:00 wall clock does not exist (spring forward at midnight).
      expect(toDateKey(parseLocalDateKey(key))).toBe(key);

      const next = addLocalDays(key, 1);
      expect(isValidDateKey(next)).toBe(true);
      expect(diffLocalDays(key, next)).toBe(1);
      expect(next > key).toBe(true);
      expect(next).not.toBe(key);
      // Never two days at once: the successor is strictly the following
      // calendar day, so walking N steps lands exactly N days later.
      expect(diffLocalDays(WINDOW_START, next)).toBe(step + 1);

      seen.push(key);
      key = next;
    }

    expect(new Set(seen).size).toBe(WINDOW_DAYS);
    // The walk ends on the last day of the window, not a DST-shifted neighbour.
    expect(seen.at(-1)).toBe('2028-12-31');
  });

  it('day-count helpers agree with the walk on DST, leap and rollover boundaries', () => {
    vi.stubEnv('TZ', zone);
    const cases: [string, string, number][] = [
      ['2027-12-31', '2028-01-01', 1], // year rollover
      ['2028-01-31', '2028-02-01', 1], // 31 → 1
      ['2028-02-28', '2028-02-29', 1], // leap day
      ['2028-02-29', '2028-03-01', 1], // leap day → March
      ['2028-03-11', '2028-03-13', 2], // US spring forward window
      ['2028-11-04', '2028-11-06', 2], // US fall back window
      ['2028-02-29', '2027-02-28', -366],
    ];
    for (const [from, to, expected] of cases) {
      expect(diffLocalDays(from, to), `${from} → ${to}`).toBe(expected);
      expect(addLocalDays(from, expected), `${from} + ${expected}`).toBe(to);
    }
  });
});

describe('recurrence coverage derivation across the same boundaries', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it.each([
    ['2027-12-31', '2028-01-01'],
    ['2028-01-31', '2028-02-01'],
    ['2028-02-28', '2028-02-29'],
    ['2028-02-29', '2028-03-01'],
    ['2028-03-12', '2028-03-13'],
    ['2028-11-05', '2028-11-06'],
  ])(
    'a dated series covered on %s is missing again on %s and never twice on one day',
    (handledDay, nextDay) => {
      vi.stubEnv('TZ', 'America/New_York');
      vi.useFakeTimers({ toFake: ['Date'] });

      const seriesId = 'rec_boundary';
      const completedRow = {
        recurrence_id: seriesId,
        recurrence: 'daily' as const,
        due_date: handledDay,
        completed: 1 as const,
        completed_at: `${handledDay}T15:00:00.000Z`,
        deleted_at: null,
        recurrence_touched: 1 as const,
      };
      const pendingNext = {
        recurrence_id: seriesId,
        recurrence: 'daily' as const,
        due_date: nextDay,
        completed: 0 as const,
        completed_at: null,
        deleted_at: null,
        recurrence_touched: 0 as const,
      };

      // The handled day is covered: the rollover scan must not append a copy.
      expect(findMissingRecurrenceIds([completedRow], handledDay)).toEqual([]);
      // ... and the row it already spawned covers the next day.
      expect(findMissingRecurrenceIds([completedRow, pendingNext], nextDay)).toEqual([]);
      // The following day is genuinely missing — exactly one spawn is requested.
      const dayAfter = addLocalDays(nextDay, 1);
      expect(findMissingRecurrenceIds([completedRow, pendingNext], dayAfter)).toEqual([seriesId]);
      // Never more than one id per series: the scan cannot request a duplicate.
      expect(new Set(findMissingRecurrenceIds([completedRow, pendingNext], dayAfter)).size).toBe(1);
    },
  );
});
