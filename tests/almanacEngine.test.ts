import { describe, expect, it } from 'vitest';
import type { Habit, HabitLifecycleInterval } from '@/core/db/types';
import { createHabitRule } from '@/features/habits/habits.domain';
import {
  ALL_MONUMENTS,
  CALENDAR_MONUMENTS,
  FESTIVAL_MONUMENTS,
  MONUMENTS_BY_ID,
  getCalendarMonumentForDay,
} from '@/reboot/progression/almanacCatalog';
import {
  COLLECTIBLE_THRESHOLD,
  MAX_EMBELLISHMENT_TIERS,
  MAX_STRUCTURAL_STAGES,
  buildAlmanacCollection,
  computeDailyHabitRatio,
  computeEmbellishmentTier,
  computeStructuralStage,
  computeTodayAlmanacState,
  deriveHistoricalMonumentStamps,
  resolveMonumentForDate,
  type HabitCompletionEntry,
  type MonumentStampRecord,
} from '@/reboot/progression/almanacEngine';
import { ALL_FESTIVAL_IDS } from '@/reboot/progression/festivalCalendar';

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

function makeHabit(overrides: Partial<Habit> & { id: string }): Habit {
  return {
    name: `Habit ${overrides.id}`,
    target_per_day: 1,
    reminder_time: null,
    category: 'anytime',
    icon: 'check-circle',
    color: '#2B8E68',
    project_id: null,
    goal_id: null,
    status: 'active',
    lifecycle_history: null,
    unit: null,
    created_at: '2024-01-01T08:00:00.000Z',
    updated_at: '2024-01-01T08:00:00.000Z',
    deleted_at: null,
    ...overrides,
  };
}

describe('Architectural Almanac Catalog (53 Monuments)', () => {
  it('contains 31 calendar monuments (Days 1–31) and 22 festival monuments with unique IDs and complete labels', () => {
    expect(CALENDAR_MONUMENTS).toHaveLength(31);
    expect(FESTIVAL_MONUMENTS).toHaveLength(22);
    expect(ALL_MONUMENTS).toHaveLength(53);

    const uniqueIds = new Set(ALL_MONUMENTS.map((m) => m.id));
    expect(uniqueIds.size).toBe(53);

    // Calendar monuments map 1-to-1 to Days 1..31
    CALENDAR_MONUMENTS.forEach((monument, idx) => {
      expect(monument.kind).toBe('calendar');
      expect(monument.dayOfMonth).toBe(idx + 1);
      expect(getCalendarMonumentForDay(idx + 1).id).toBe(monument.id);
    });

    // Festival monuments map 1-to-1 to ALL_FESTIVAL_IDS
    const festivalCatalogIds = new Set(FESTIVAL_MONUMENTS.map((m) => m.id));
    for (const fid of ALL_FESTIVAL_IDS) {
      expect(festivalCatalogIds.has(fid), `catalog has ${fid}`).toBe(true);
      const festMeta = MONUMENTS_BY_ID[fid];
      expect(festMeta.kind).toBe('festival');
      expect(festMeta.festivalId).toBe(fid);
      expect(festMeta.occasionName?.trim().length).toBeGreaterThan(0);
      expect(festMeta.culturalNote?.trim().length).toBeGreaterThan(20);
    }

    // Every single monument has 16 stageLabels, 4 embellishmentLabels, and valid hex colors
    for (const monument of ALL_MONUMENTS) {
      expect(MONUMENTS_BY_ID[monument.id]).toBe(monument);
      expect(monument.stageLabels, `${monument.id} stageLabels`).toHaveLength(
        MAX_STRUCTURAL_STAGES,
      );
      for (const label of monument.stageLabels) {
        expect(label.trim().length).toBeGreaterThan(0);
      }
      expect(monument.embellishmentLabels, `${monument.id} embellishmentLabels`).toHaveLength(
        MAX_EMBELLISHMENT_TIERS,
      );
      for (const label of monument.embellishmentLabels) {
        expect(label.trim().length).toBeGreaterThan(0);
      }
      expect(HEX_COLOR_RE.test(monument.accentHex), `${monument.id} accentHex`).toBe(true);
      expect(HEX_COLOR_RE.test(monument.secondaryHex), `${monument.id} secondaryHex`).toBe(true);
      expect(HEX_COLOR_RE.test(monument.skyHex), `${monument.id} skyHex`).toBe(true);
    }
  });
});

describe('Structural Stage & Embellishment Tier Math', () => {
  it('maps completion ratio onto 16 structural stages with 75% mastery threshold', () => {
    expect(COLLECTIBLE_THRESHOLD).toBe(0.75);
    expect(computeStructuralStage(-0.2)).toBe(0);
    expect(computeStructuralStage(Number.NaN)).toBe(0);
    expect(computeStructuralStage(0)).toBe(0);
    expect(computeStructuralStage(0.01)).toBe(1);
    expect(computeStructuralStage(0.375)).toBe(8);
    expect(computeStructuralStage(0.749)).toBe(15);
    expect(computeStructuralStage(0.75)).toBe(16);
    expect(computeStructuralStage(0.9)).toBe(16);
    expect(computeStructuralStage(1.0)).toBe(16);
  });

  it('maps post-75% mastery onto 4 embellishment tiers', () => {
    expect(computeEmbellishmentTier(0)).toEqual({ tier: 0, ratio: 0 });
    expect(computeEmbellishmentTier(0.5)).toEqual({ tier: 0, ratio: 0 });
    expect(computeEmbellishmentTier(0.75)).toEqual({ tier: 0, ratio: 0 });
    expect(computeEmbellishmentTier(Number.NaN)).toEqual({ tier: 0, ratio: 0 });

    const t1 = computeEmbellishmentTier(0.76);
    expect(t1.tier).toBe(1);
    expect(t1.ratio).toBeCloseTo(0.04, 5);

    const t2 = computeEmbellishmentTier(0.85);
    expect(t2.tier).toBe(2);
    expect(t2.ratio).toBeCloseTo(0.4, 5);

    const t3 = computeEmbellishmentTier(0.94);
    expect(t3.tier).toBe(3);
    expect(t3.ratio).toBeCloseTo(0.76, 5);

    expect(computeEmbellishmentTier(1.0)).toEqual({ tier: 4, ratio: 1 });
    expect(computeEmbellishmentTier(1.2)).toEqual({ tier: 4, ratio: 1 });
  });
});

describe('computeDailyHabitRatio', () => {
  it('awards partial multi-unit credit capped at 1.0 per habit', () => {
    const water = makeHabit({ id: 'h-water', name: 'Drink Water', target_per_day: 8 });
    const halfDay = computeDailyHabitRatio([water], { 'h-water': 4 }, '2026-04-10');
    expect(halfDay).toEqual({
      scheduledCount: 1,
      completedUnits: 0.5,
      ratio: 0.5,
      isRestDay: false,
    });

    const overTarget = computeDailyHabitRatio([water], { 'h-water': 12 }, '2026-04-10');
    expect(overTarget.completedUnits).toBe(1);
    expect(overTarget.ratio).toBe(1);
  });

  it('scales cleanly across 1, 3, 4, and 7 scheduled habits', () => {
    const dateKey = '2026-04-10';
    for (const total of [1, 3, 4, 7]) {
      const habits = Array.from({ length: total }, (_, idx) => makeHabit({ id: `h-${idx + 1}` }));
      const completedCount = Math.ceil(total * 0.75);
      const counts: Record<string, number> = {};
      for (let i = 0; i < completedCount; i++) {
        counts[habits[i].id] = 1;
      }

      const result = computeDailyHabitRatio(habits, counts, dateKey);
      expect(result.scheduledCount).toBe(total);
      expect(result.completedUnits).toBe(completedCount);
      expect(result.ratio).toBeCloseTo(completedCount / total, 6);
      expect(result.isRestDay).toBe(false);
    }
  });

  it('detects scheduled rest days when active habits exist but none are scheduled for that weekday', () => {
    // 2026-04-11 is Saturday (weekday 6); habit only runs Mon–Fri [1..5]
    const weekdayRule = JSON.stringify([createHabitRule('2026-01-01', [1, 2, 3, 4, 5], 1)]);
    const weekdayHabit = makeHabit({
      id: 'h-weekday',
      rule_history: weekdayRule,
      created_at: '2026-01-01T08:00:00.000Z',
    });

    const saturday = computeDailyHabitRatio([weekdayHabit], {}, '2026-04-11');
    expect(saturday).toEqual({
      scheduledCount: 0,
      completedUnits: 0,
      ratio: 0,
      isRestDay: true,
    });

    const friday = computeDailyHabitRatio([weekdayHabit], { 'h-weekday': 1 }, '2026-04-10');
    expect(friday).toEqual({
      scheduledCount: 1,
      completedUnits: 1,
      ratio: 1,
      isRestDay: false,
    });

    // Zero active habits is NOT a rest day
    const empty = computeDailyHabitRatio([], {}, '2026-04-11');
    expect(empty.isRestDay).toBe(false);
  });

  it('masks paused and archived habits via lifecycle_history and excludes soft-deleted habits', () => {
    const intervals: HabitLifecycleInterval[] = [
      { status: 'paused', from_date_key: '2026-03-10', to_date_key: '2026-03-15' },
      { status: 'archived', from_date_key: '2026-04-01', to_date_key: null },
    ];
    const activeHabit = makeHabit({ id: 'h-active' });
    const maskedHabit = makeHabit({
      id: 'h-masked',
      status: 'archived',
      lifecycle_history: JSON.stringify(intervals),
    });
    const statusOnlyPaused = makeHabit({
      id: 'h-status-paused',
      status: 'paused',
      lifecycle_history: null,
    });
    const deletedHabit = makeHabit({
      id: 'h-deleted',
      deleted_at: '2026-02-01T00:00:00.000Z',
    });

    const all = [activeHabit, maskedHabit, statusOnlyPaused, deletedHabit];

    // Before pause interval (2026-03-05): h-active + h-masked are actionable (2 habits)
    const beforePause = computeDailyHabitRatio(all, { 'h-active': 1 }, '2026-03-05');
    expect(beforePause.scheduledCount).toBe(2);
    expect(beforePause.ratio).toBe(0.5);

    // Inside pause interval (2026-03-12): h-masked is paused -> only h-active counts (1 habit)
    const duringPause = computeDailyHabitRatio(all, { 'h-active': 1 }, '2026-03-12');
    expect(duringPause.scheduledCount).toBe(1);
    expect(duringPause.ratio).toBe(1);

    // Between pause and archive (2026-03-20): h-masked active again (2 habits)
    const resumed = computeDailyHabitRatio(all, { 'h-active': 1, 'h-masked': 1 }, '2026-03-20');
    expect(resumed.scheduledCount).toBe(2);
    expect(resumed.ratio).toBe(1);

    // After archive start (2026-04-05): h-masked is archived -> only h-active counts (1 habit)
    const archived = computeDailyHabitRatio(all, { 'h-active': 1 }, '2026-04-05');
    expect(archived.scheduledCount).toBe(1);
    expect(archived.ratio).toBe(1);
  });
});

describe('computeTodayAlmanacState & Festival Resolution', () => {
  const habits = [
    makeHabit({ id: 'h1' }),
    makeHabit({ id: 'h2' }),
    makeHabit({ id: 'h3' }),
    makeHabit({ id: 'h4' }),
  ];

  it('gives festival monuments precedence over regular calendar monuments', () => {
    // 2026-02-17 is Lunar New Year Day 1 (calendar Day 17 is hanok_pavilion)
    const state = computeTodayAlmanacState(habits, { h1: 1, h2: 1, h3: 1 }, '2026-02-17', []);
    expect(state.activeMonument.id).toBe('fest_lunar_new_year');
    expect(state.calendarMonument.id).toBe('hanok_pavilion');
    expect(state.overlappingChoices.map((m) => m.id)).toEqual([
      'fest_lunar_new_year',
      'hanok_pavilion',
    ]);
    expect(state.structuralStage).toBe(16);
    expect(state.embellishmentTier).toBe(0);
    expect(state.isCollectedToday).toBe(true);
    expect(state.skyPhase).toBe('golden');
  });

  it('surfaces all overlapping festival choices + calendar option and honors valid overrides', () => {
    // 2029-02-14 has Valentine's Day, Eid al-Fitr, Lunar New Year + Day 14 watermill
    const base = computeTodayAlmanacState(habits, { h1: 1, h2: 1, h3: 1, h4: 1 }, '2029-02-14', []);
    expect(base.activeMonument.id).toBe('fest_valentines_day');
    expect(base.overlappingChoices.map((m) => m.id)).toEqual([
      'fest_valentines_day',
      'fest_eid_al_fitr',
      'fest_lunar_new_year',
      'watermill',
    ]);
    expect(base.skyPhase).toBe('radiant');
    expect(base.embellishmentTier).toBe(4);

    // Override to another overlapping festival
    const eidChoice = computeTodayAlmanacState(
      habits,
      { h1: 1, h2: 1, h3: 1, h4: 1 },
      '2029-02-14',
      [],
      'fest_eid_al_fitr',
    );
    expect(eidChoice.activeMonument.id).toBe('fest_eid_al_fitr');

    // Override to regular calendar monument
    const calChoice = computeTodayAlmanacState(
      habits,
      { h1: 1, h2: 1, h3: 1, h4: 1 },
      '2029-02-14',
      [],
      'watermill',
    );
    expect(calChoice.activeMonument.id).toBe('watermill');

    // Unrelated monument override is ignored safely
    const ignored = resolveMonumentForDate('2029-02-14', undefined, 'lighthouse');
    expect(ignored.defaultMonument.id).toBe('fest_valentines_day');
  });

  it('suggests switching to the calendar monument when a multi-day festival was already earned earlier', () => {
    // Christmas Day 2026 runs Dec 24–26. User already sealed it on Dec 24.
    const sealedEarlier: MonumentStampRecord[] = [
      {
        monumentId: 'fest_christmas_day',
        dateKey: '2026-12-24',
        year: 2026,
        isFestival: true,
        completionRatio: 1,
        embellishmentTier: 4,
        earnedAt: '2026-12-24T20:00:00.000Z',
      },
    ];

    const dec25 = computeTodayAlmanacState(habits, { h1: 1, h2: 1 }, '2026-12-25', sealedEarlier);
    expect(dec25.activeMonument.id).toBe('fest_christmas_day');
    expect(dec25.suggestCalendarSwitch).toBe(true);
    expect(dec25.calendarMonument.id).toBe('highland_keep');

    // Once the user switches to Day 25's calendar monument, suggestCalendarSwitch clears
    const switched = computeTodayAlmanacState(
      habits,
      { h1: 1, h2: 1 },
      '2026-12-25',
      sealedEarlier,
      'highland_keep',
    );
    expect(switched.activeMonument.id).toBe('highland_keep');
    expect(switched.suggestCalendarSwitch).toBe(false);
  });

  it('presents a calm mist rest-day state when no habits are scheduled today', () => {
    const weekdayHabit = makeHabit({
      id: 'h-mon-fri',
      rule_history: JSON.stringify([createHabitRule('2026-01-01', [1, 2, 3, 4, 5], 1)]),
      created_at: '2026-01-01T08:00:00.000Z',
    });

    // 2026-04-12 is Sunday
    const state = computeTodayAlmanacState([weekdayHabit], {}, '2026-04-12', []);
    expect(state.isRestDay).toBe(true);
    expect(state.scheduledCount).toBe(0);
    expect(state.completionRatio).toBe(0);
    expect(state.structuralStage).toBe(0);
    expect(state.embellishmentTier).toBe(0);
    expect(state.isCollectedToday).toBe(false);
    expect(state.skyPhase).toBe('mist');
    expect(state.headline.toLowerCase()).toContain('rest day');
  });
});

describe('deriveHistoricalMonumentStamps & buildAlmanacCollection', () => {
  it('backfills historical stamps across past dates, skipping <75% days and todayKey', () => {
    const habits = [
      makeHabit({ id: 'h1' }),
      makeHabit({ id: 'h2' }),
      makeHabit({ id: 'h3' }),
      makeHabit({ id: 'h4' }),
    ];

    const completions: HabitCompletionEntry[] = [
      // 2026-03-01 (Day 1 sanctuary): 3/4 = 75% -> earned (tier 0)
      { habit_id: 'h1', date_key: '2026-03-01', count: 1 },
      { habit_id: 'h2', date_key: '2026-03-01', count: 1 },
      { habit_id: 'h3', date_key: '2026-03-01', count: 1 },
      // 2026-03-02 (Day 2 stave_chapel): 2/4 = 50% -> NOT earned
      { habit_id: 'h1', date_key: '2026-03-02', count: 1 },
      { habit_id: 'h2', date_key: '2026-03-02', count: 1 },
      // 2026-03-17 (St. Patrick's Day festival): 4/4 = 100% -> earned (tier 4)
      { habit_id: 'h1', date_key: '2026-03-17', count: 1 },
      { habit_id: 'h2', date_key: '2026-03-17', count: 1 },
      { habit_id: 'h3', date_key: '2026-03-17', count: 1 },
      { habit_id: 'h4', date_key: '2026-03-17', count: 1 },
      // 2026-04-13 & 2026-04-14 (Songkran multi-day): Day 1 credits festival; Day 2 credits festival + Day 14 watermill
      { habit_id: 'h1', date_key: '2026-04-13', count: 1 },
      { habit_id: 'h2', date_key: '2026-04-13', count: 1 },
      { habit_id: 'h3', date_key: '2026-04-13', count: 1 },
      { habit_id: 'h1', date_key: '2026-04-14', count: 1 },
      { habit_id: 'h2', date_key: '2026-04-14', count: 1 },
      { habit_id: 'h3', date_key: '2026-04-14', count: 1 },
      { habit_id: 'h4', date_key: '2026-04-14', count: 1 },
      // Today (2026-04-20): must be excluded by deriveHistoricalMonumentStamps
      { habit_id: 'h1', date_key: '2026-04-20', count: 1 },
      { habit_id: 'h2', date_key: '2026-04-20', count: 1 },
      { habit_id: 'h3', date_key: '2026-04-20', count: 1 },
      { habit_id: 'h4', date_key: '2026-04-20', count: 1 },
    ];

    const derived = deriveHistoricalMonumentStamps(habits, completions, '2026-04-20');
    const summaryKeys = derived.map((s) => `${s.monumentId}@${s.dateKey}`);
    expect(summaryKeys).toEqual([
      'sanctuary@2026-03-01',
      'fest_st_patricks_day@2026-03-17',
      'fest_songkran@2026-04-13',
      'fest_songkran@2026-04-14',
      'watermill@2026-04-14',
    ]);

    const todayState = computeTodayAlmanacState(habits, {}, '2026-04-20', []);
    const collection = buildAlmanacCollection(derived, [], todayState, '2026-04-20');

    expect(collection.totalMonumentsCount).toBe(53);
    expect(collection.calendarEarnedCount).toBe(2); // sanctuary + watermill
    expect(collection.festivalEarnedCount).toBe(2); // st_patricks + songkran
    expect(collection.totalEarnedCount).toBe(4);
    // Songkran earned on Apr 13 + Apr 14 (within 15 days) counts as 1 festival commemoration, with best tier 4
    expect(collection.byMonumentId.fest_songkran).toMatchObject({
      unlocked: true,
      timesEarned: 1,
      bestEmbellishmentTier: 4,
      earnedYears: [2026],
      firstEarnedDate: '2026-04-13',
      lastEarnedDate: '2026-04-14',
    });
  });

  it('adds the monument chosen for a festival day to the festival stamps', () => {
    const habits = [makeHabit({ id: 'h1' })];
    const done = (date_key: string) => ({ habit_id: 'h1', date_key, count: 1 });
    const completions = [done('2026-03-02'), done('2026-03-17')];
    const derive = (chosen?: Record<string, string>) =>
      deriveHistoricalMonumentStamps(habits, completions, '2026-04-20', chosen).map(
        (s) => `${s.monumentId}@${s.dateKey}`,
      );
    const unchosen = derive();
    const calendarMonument = getCalendarMonumentForDay(17).id;
    expect(derive({ '2026-03-17': calendarMonument })).toEqual([
      ...unchosen,
      `${calendarMonument}@2026-03-17`,
    ]);
    // Neither the festival itself nor another day's monument adds or removes anything.
    expect(derive({ '2026-03-17': 'fest_st_patricks_day' })).toEqual(unchosen);
    expect(derive({ '2026-03-17': getCalendarMonumentForDay(3).id })).toEqual(unchosen);
    expect(derive({ '2026-03-02': calendarMonument })).toEqual(unchosen);
  });

  it('losslessly preserves sealed past stamps even after all habits are deleted or inactive', () => {
    const deletedHabit = makeHabit({
      id: 'h-deleted',
      deleted_at: '2026-04-01T00:00:00.000Z',
    });

    const derived = deriveHistoricalMonumentStamps(
      [deletedHabit],
      [{ habit_id: 'h-deleted', date_key: '2026-02-06', count: 1 }],
      '2026-04-15',
    );
    expect(derived).toHaveLength(0);

    const sealedPast: MonumentStampRecord[] = [
      {
        monumentId: 'lighthouse',
        dateKey: '2026-02-06',
        year: 2026,
        isFestival: false,
        completionRatio: 1,
        embellishmentTier: 4,
        earnedAt: '2026-02-06T22:15:00.000Z',
      },
    ];

    const todayState = computeTodayAlmanacState([deletedHabit], {}, '2026-04-15', sealedPast);
    const collection = buildAlmanacCollection(derived, sealedPast, todayState, '2026-04-15');

    expect(collection.byMonumentId.lighthouse).toMatchObject({
      unlocked: true,
      timesEarned: 1,
      bestEmbellishmentTier: 4,
      firstEarnedDate: '2026-02-06',
      lastEarnedDate: '2026-02-06',
      earnedYears: [2026],
      earnedToday: false,
    });
  });

  it('accumulates multi-year festival commemorations across 2024, 2025, and 2026', () => {
    const sealedMultiYear: MonumentStampRecord[] = [
      {
        monumentId: 'fest_diwali',
        dateKey: '2024-10-31',
        year: 2024,
        isFestival: true,
        completionRatio: 0.85,
        embellishmentTier: 2,
        earnedAt: '2024-10-31T21:00:00.000Z',
      },
      {
        monumentId: 'fest_diwali',
        dateKey: '2025-10-20',
        year: 2025,
        isFestival: true,
        completionRatio: 1.0,
        embellishmentTier: 4,
        earnedAt: '2025-10-20T21:00:00.000Z',
      },
      {
        monumentId: 'fest_diwali',
        dateKey: '2026-11-08',
        year: 2026,
        isFestival: true,
        completionRatio: 0.75,
        embellishmentTier: 0,
        earnedAt: '2026-11-08T21:00:00.000Z',
      },
    ];

    const todayState = computeTodayAlmanacState([], {}, '2026-12-01', sealedMultiYear);
    const collection = buildAlmanacCollection([], sealedMultiYear, todayState, '2026-12-01');

    expect(collection.byMonumentId.fest_diwali).toMatchObject({
      unlocked: true,
      timesEarned: 3,
      earnedYears: [2024, 2025, 2026],
      firstEarnedDate: '2024-10-31',
      lastEarnedDate: '2026-11-08',
      bestEmbellishmentTier: 4,
    });
  });

  it('honestly retracts same-day unlock when today completion drops back below 75%', () => {
    const habits = [
      makeHabit({ id: 'h1' }),
      makeHabit({ id: 'h2' }),
      makeHabit({ id: 'h3' }),
      makeHabit({ id: 'h4' }),
    ];
    const todayKey = '2026-05-05'; // Day 5: conservatory

    // Suppose a stamp was temporarily sealed earlier today when 3/4 habits were checked
    const staleTodayStamp: MonumentStampRecord[] = [
      {
        monumentId: 'conservatory',
        dateKey: todayKey,
        year: 2026,
        isFestival: false,
        completionRatio: 0.75,
        embellishmentTier: 0,
        earnedAt: `${todayKey}T10:00:00.000Z`,
      },
    ];

    // At 3/4 (75%), conservatory is earned today
    const earnedState = computeTodayAlmanacState(
      habits,
      { h1: 1, h2: 1, h3: 1 },
      todayKey,
      staleTodayStamp,
    );
    const earnedCollection = buildAlmanacCollection([], staleTodayStamp, earnedState, todayKey);
    expect(earnedCollection.byMonumentId.conservatory).toMatchObject({
      unlocked: true,
      earnedToday: true,
      timesEarned: 1,
    });

    // User unchecks h3 -> drops to 2/4 (50% < 75%) -> live retraction clears today's unlock!
    const retractedState = computeTodayAlmanacState(
      habits,
      { h1: 1, h2: 1 },
      todayKey,
      staleTodayStamp,
    );
    expect(retractedState.isCollectedToday).toBe(false);

    const retractedCollection = buildAlmanacCollection(
      [],
      staleTodayStamp,
      retractedState,
      todayKey,
    );
    expect(retractedCollection.byMonumentId.conservatory).toMatchObject({
      unlocked: false,
      earnedToday: false,
      timesEarned: 0,
      firstEarnedDate: null,
      lastEarnedDate: null,
    });
  });
});
