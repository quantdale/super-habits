/**
 * Pure TypeScript Architectural Almanac Progression & Collection Engine.
 *
 * Zero database, zero React, zero `*.data.ts` imports.
 * Drives:
 * - Daily habit completion ratio with partial credit & rest-day detection
 * - 16-stage structural build progression (0..75% -> stages 0..16)
 * - 4-tier post-75% embellishment flourishes (Landscape, Light, Motion, Radiance)
 * - Festival-aware monument resolution with multi-festival overlap & override support
 * - Historical stamp derivation from habit completions
 * - Lossless Almanac collection aggregation across all 53 monuments (31 + 22)
 */

import type { Habit } from '@/core/db/types';
import {
  getHabitTargetForDate,
  habitCreationDateKey,
  isHabitActionableOn,
  parseHabitLifecycleHistory,
  parseHabitRuleHistory,
} from '@/features/habits/habits.domain';
import {
  ALL_MONUMENTS,
  CALENDAR_MONUMENTS,
  FESTIVAL_MONUMENTS,
  MONUMENTS_BY_ID,
  getCalendarMonumentForDay,
  type MonumentId,
  type MonumentMeta,
} from './almanacCatalog';
import {
  getActiveFestivalsForDate,
  getUpcomingFestivals,
  type ActiveFestivalMatch,
  type UpcomingFestival,
} from './festivalCalendar';

export const COLLECTIBLE_THRESHOLD = 0.75;
export const MAX_STRUCTURAL_STAGES = 16;
export const MAX_EMBELLISHMENT_TIERS = 4;

export type AlmanacSkyPhase = 'mist' | 'dawn' | 'sunlit' | 'golden' | 'radiant';

export type MonumentStampRecord = {
  monumentId: string;
  dateKey: string;
  year: number;
  isFestival: boolean;
  completionRatio: number;
  embellishmentTier: number;
  earnedAt: string;
};

export type HabitCompletionEntry = {
  habit_id: string;
  date_key: string;
  count: number;
};

export type DailyHabitRatioResult = {
  scheduledCount: number;
  completedUnits: number;
  ratio: number;
  isRestDay: boolean;
};

export type EmbellishmentResult = {
  tier: 0 | 1 | 2 | 3 | 4;
  ratio: number;
};

export type EarnedFestivalYearsInput =
  | ReadonlyMap<string, ReadonlySet<number> | readonly number[]>
  | Readonly<Record<string, ReadonlySet<number> | readonly number[] | undefined>>;

export type ResolvedMonumentForDate = {
  calendarMonument: MonumentMeta;
  activeFestivals: ActiveFestivalMatch[];
  defaultMonument: MonumentMeta;
  /** All valid monument choices for this date (active festivals + calendar monument when festivals are active). */
  overlappingChoices: MonumentMeta[];
  primaryFestivalMatch: ActiveFestivalMatch | null;
  alreadyEarnedActiveFestival: boolean;
  /** True when all active festivals today were already earned earlier in their window/year. */
  suggestCalendarSwitch: boolean;
};

export type TodayAlmanacState = {
  dateKey: string;
  scheduledCount: number;
  completedUnits: number;
  completionRatio: number;
  structuralStage: number;
  embellishmentTier: 0 | 1 | 2 | 3 | 4;
  embellishmentRatio: number;
  isCollectedToday: boolean;
  isRestDay: boolean;
  skyPhase: AlmanacSkyPhase;
  activeMonument: MonumentMeta;
  calendarMonument: MonumentMeta;
  activeFestivals: ActiveFestivalMatch[];
  overlappingChoices: MonumentMeta[];
  suggestCalendarSwitch: boolean;
  upcomingFestivals: UpcomingFestival[];
  headline: string;
  subline: string;
  nextMilestoneLabel: string;
};

export type AlmanacCollectionEntry = {
  monument: MonumentMeta;
  unlocked: boolean;
  timesEarned: number;
  firstEarnedDate: string | null;
  lastEarnedDate: string | null;
  bestEmbellishmentTier: number;
  earnedYears: number[];
  earnedToday: boolean;
};

export type AlmanacCollectionSummary = {
  calendarEntries: AlmanacCollectionEntry[];
  festivalEntries: AlmanacCollectionEntry[];
  allEntries: AlmanacCollectionEntry[];
  byMonumentId: Record<MonumentId, AlmanacCollectionEntry>;
  calendarEarnedCount: number;
  festivalEarnedCount: number;
  totalEarnedCount: number;
  totalMonumentsCount: number;
  totalCommemorations: number;
};

/* ============================================================================
 * INTERNAL HELPERS
 * ============================================================================ */

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseYearAndDay(dateKey: string): { year: number; dayOfMonth: number } {
  const match = DATE_KEY_RE.exec(dateKey);
  if (!match) {
    return { year: 2026, dayOfMonth: 1 };
  }
  const year = Number(match[1]);
  const dayOfMonth = Number(match[3]);
  return {
    year: Number.isFinite(year) ? year : 2026,
    dayOfMonth: Number.isFinite(dayOfMonth) ? Math.max(1, Math.min(31, dayOfMonth)) : 1,
  };
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function isKnownMonumentId(id: string): id is MonumentId {
  return Object.prototype.hasOwnProperty.call(MONUMENTS_BY_ID, id);
}

function hasEarnedFestivalInYear(
  earnedFestivalYears: EarnedFestivalYearsInput | undefined,
  festivalId: string,
  year: number,
): boolean {
  if (!earnedFestivalYears) return false;
  let entry: ReadonlySet<number> | readonly number[] | undefined;
  if (earnedFestivalYears instanceof Map) {
    const map = earnedFestivalYears as ReadonlyMap<string, ReadonlySet<number> | readonly number[]>;
    entry = map.get(festivalId);
  } else {
    entry = (
      earnedFestivalYears as Readonly<
        Record<string, ReadonlySet<number> | readonly number[] | undefined>
      >
    )[festivalId];
  }
  if (!entry) return false;
  if (entry instanceof Set) return entry.has(year);
  return Array.isArray(entry) && entry.includes(year);
}

function dateKeyToEpochDays(dateKey: string): number {
  const match = DATE_KEY_RE.exec(dateKey);
  if (!match) return 0;
  return Math.floor(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86_400_000,
  );
}

/**
 * Counts distinct commemoration occurrences for a monument's sorted stamps.
 * - Calendar monuments: each distinct `dateKey` is one commemoration.
 * - Festival monuments: stamps within 15 days of each other belong to the same
 *   multi-day festival window (e.g. Day 1 + Day 2 of Diwali = 1 commemoration),
 *   while separate occurrences (e.g. Eid al-Fitr Jan 3 & Dec 23, 2033) count as 2.
 */
function countDistinctCommemorations(
  stamps: readonly MonumentStampRecord[],
  isFestival: boolean,
): number {
  if (stamps.length === 0) return 0;
  if (!isFestival) {
    return new Set(stamps.map((s) => s.dateKey)).size;
  }
  const sortedDates = [...new Set(stamps.map((s) => s.dateKey))].sort();
  let count = 1;
  let prevDays = dateKeyToEpochDays(sortedDates[0]);
  for (let i = 1; i < sortedDates.length; i++) {
    const currDays = dateKeyToEpochDays(sortedDates[i]);
    if (currDays - prevDays > 15) {
      count += 1;
    }
    prevDays = currDays;
  }
  return count;
}

/* ============================================================================
 * 1. DAILY HABIT RATIO, STRUCTURAL STAGE & EMBELLISHMENT TIER
 * ============================================================================ */

/**
 * Evaluates all scheduled, actionable habits on `dateKey` with partial credit.
 * - Each scheduled habit contributes `min(1, count / max(1, targetPerDay))`.
 * - If no habits are scheduled on `dateKey`, `isRestDay` is true whenever the
 *   user has at least one non-deleted active habit.
 */
export function computeDailyHabitRatio(
  habits: readonly Habit[],
  completionCountByHabitId: Readonly<Record<string, number>>,
  dateKey: string,
): DailyHabitRatioResult {
  let scheduledCount = 0;
  let completedUnits = 0;

  for (const habit of habits) {
    if (habit.deleted_at) continue;
    const fallbackTarget = Math.max(1, habit.target_per_day || 1);
    const rules = parseHabitRuleHistory(habit.rule_history);
    const lifecycleIntervals = parseHabitLifecycleHistory(habit.lifecycle_history);
    const creationDateKey = habitCreationDateKey(habit.created_at);

    // If a habit has no recorded lifecycle intervals yet but is explicitly
    // paused/archived in status, respect that status.
    if (lifecycleIntervals.length === 0 && habit.status && habit.status !== 'active') {
      continue;
    }

    const actionable = isHabitActionableOn(
      rules,
      dateKey,
      fallbackTarget,
      creationDateKey,
      lifecycleIntervals,
    );
    if (!actionable) continue;

    scheduledCount += 1;
    const targetPerDay = Math.max(
      1,
      getHabitTargetForDate(rules, dateKey, fallbackTarget, creationDateKey),
    );
    const count = Math.max(0, completionCountByHabitId[habit.id] ?? 0);
    completedUnits += Math.min(1, count / targetPerDay);
  }

  if (scheduledCount === 0) {
    const isRestDay = habits.some((h) => !h.deleted_at && (h.status ?? 'active') === 'active');
    return {
      scheduledCount: 0,
      completedUnits: 0,
      ratio: 0,
      isRestDay,
    };
  }

  return {
    scheduledCount,
    completedUnits,
    ratio: clamp01(completedUnits / scheduledCount),
    isRestDay: false,
  };
}

/**
 * Maps daily habit ratio (`0..1`) onto 16 structural build stages (`0..16`).
 * - `<= 0` -> `0`
 * - `>= 0.75` -> `16` (fully built & collectible)
 * - `(0, 0.75)` -> `1..15` proportionally
 */
export function computeStructuralStage(ratio: number): number {
  if (!Number.isFinite(ratio) || ratio <= 0) return 0;
  if (ratio >= COLLECTIBLE_THRESHOLD) return MAX_STRUCTURAL_STAGES;
  return Math.max(
    1,
    Math.min(
      MAX_STRUCTURAL_STAGES - 1,
      Math.round((ratio / COLLECTIBLE_THRESHOLD) * MAX_STRUCTURAL_STAGES),
    ),
  );
}

/**
 * Maps post-75% mastery (`0.75..1.0`) onto 4 visual flourish tiers:
 * - `<= 0.75` -> `{ tier: 0, ratio: 0 }`
 * - `> 0.75` immediately grants Tier 1 (Landscape)
 * - `>= 1.0` -> `{ tier: 4, ratio: 1 }` (Radiance)
 */
export function computeEmbellishmentTier(ratio: number): EmbellishmentResult {
  if (!Number.isFinite(ratio) || ratio <= COLLECTIBLE_THRESHOLD) {
    return { tier: 0, ratio: 0 };
  }
  if (ratio >= 1) {
    return { tier: 4, ratio: 1 };
  }
  const eRatio = clamp01((ratio - COLLECTIBLE_THRESHOLD) / (1 - COLLECTIBLE_THRESHOLD));
  const tier: 1 | 2 | 3 = eRatio < 0.3 ? 1 : eRatio < 0.62 ? 2 : 3;
  return { tier, ratio: eRatio };
}

/* ============================================================================
 * 2. FESTIVAL-AWARE MONUMENT RESOLUTION
 * ============================================================================ */

/**
 * Resolves the regular calendar monument, all overlapping active festivals,
 * and the selected monument for `dateKey`.
 *
 * If active festivals exist, defaults to the highest-priority active festival
 * UNLESS `preferredOverrideId` explicitly selects another active festival on
 * `dateKey` or switches to `dateKey`'s regular calendar monument.
 */
export function resolveMonumentForDate(
  dateKey: string,
  earnedFestivalYears?: EarnedFestivalYearsInput,
  preferredOverrideId?: string | null,
): ResolvedMonumentForDate {
  const { dayOfMonth } = parseYearAndDay(dateKey);
  const calendarMonument = getCalendarMonumentForDay(dayOfMonth);
  const activeFestivals = getActiveFestivalsForDate(dateKey);
  const primaryFestivalMatch = activeFestivals[0] ?? null;

  const activeFestivalMonuments: MonumentMeta[] = activeFestivals.map(
    (match) => MONUMENTS_BY_ID[match.festivalId],
  );

  const overlappingChoices: MonumentMeta[] =
    activeFestivalMonuments.length > 0
      ? [...activeFestivalMonuments, calendarMonument]
      : [calendarMonument];

  const validChoiceIds = new Set<string>(overlappingChoices.map((m) => m.id));

  let defaultMonument: MonumentMeta =
    activeFestivalMonuments.length > 0 ? activeFestivalMonuments[0] : calendarMonument;

  if (
    preferredOverrideId &&
    validChoiceIds.has(preferredOverrideId) &&
    isKnownMonumentId(preferredOverrideId)
  ) {
    defaultMonument = MONUMENTS_BY_ID[preferredOverrideId];
  }

  const alreadyEarnedActiveFestival =
    primaryFestivalMatch !== null &&
    hasEarnedFestivalInYear(
      earnedFestivalYears,
      primaryFestivalMatch.festivalId,
      primaryFestivalMatch.occurrence.year,
    );

  const allActiveFestivalsAlreadyEarned =
    activeFestivals.length > 0 &&
    activeFestivals.every((match) =>
      hasEarnedFestivalInYear(earnedFestivalYears, match.festivalId, match.occurrence.year),
    );

  const suggestCalendarSwitch =
    allActiveFestivalsAlreadyEarned && defaultMonument.kind === 'festival';

  return {
    calendarMonument,
    activeFestivals,
    defaultMonument,
    overlappingChoices,
    primaryFestivalMatch,
    alreadyEarnedActiveFestival,
    suggestCalendarSwitch,
  };
}

/* ============================================================================
 * 3. LIVE TODAY ALMANAC STATE
 * ============================================================================ */

function computeSkyPhase(
  ratio: number,
  scheduledCount: number,
  isRestDay: boolean,
): AlmanacSkyPhase {
  if (isRestDay || scheduledCount === 0 || ratio <= 0) return 'mist';
  if (ratio >= 1) return 'radiant';
  if (ratio >= COLLECTIBLE_THRESHOLD) return 'golden';
  if (ratio >= 0.35) return 'sunlit';
  return 'dawn';
}

function buildEarnedFestivalYearsMap(
  sealedStamps: readonly MonumentStampRecord[],
  excludeDateKey?: string,
): Map<string, Set<number>> {
  const map = new Map<string, Set<number>>();
  for (const stamp of sealedStamps) {
    if (!stamp.isFestival) continue;
    if (excludeDateKey && stamp.dateKey === excludeDateKey) continue;
    let years = map.get(stamp.monumentId);
    if (!years) {
      years = new Set<number>();
      map.set(stamp.monumentId, years);
    }
    years.add(stamp.year);
  }
  return map;
}

export function computeTodayAlmanacState(
  habits: readonly Habit[],
  todayCounts: Readonly<Record<string, number>>,
  todayKey: string,
  sealedStamps: readonly MonumentStampRecord[],
  preferredOverrideId?: string | null,
): TodayAlmanacState {
  const ratioResult = computeDailyHabitRatio(habits, todayCounts, todayKey);
  const structuralStage = computeStructuralStage(ratioResult.ratio);
  const { tier: embellishmentTier, ratio: embellishmentRatio } = computeEmbellishmentTier(
    ratioResult.ratio,
  );
  const isCollectedToday =
    !ratioResult.isRestDay &&
    ratioResult.scheduledCount > 0 &&
    ratioResult.ratio >= COLLECTIBLE_THRESHOLD;

  const earnedFestivalYears = buildEarnedFestivalYearsMap(sealedStamps, todayKey);
  const resolved = resolveMonumentForDate(todayKey, earnedFestivalYears, preferredOverrideId);
  const activeMonument = resolved.defaultMonument;
  const skyPhase = computeSkyPhase(
    ratioResult.ratio,
    ratioResult.scheduledCount,
    ratioResult.isRestDay,
  );
  const upcomingFestivals = getUpcomingFestivals(todayKey, 3);

  let headline: string;
  let subline: string;
  let nextMilestoneLabel: string;

  if (ratioResult.scheduledCount === 0 && !ratioResult.isRestDay) {
    headline = 'Blueprints ready on the drafting table';
    subline = 'Create your first habit to begin raising today’s monument stone by stone.';
    nextMilestoneLabel = 'Add a habit to lay Stage 1';
  } else if (ratioResult.isRestDay) {
    headline = 'Quiet courtyard rest day';
    subline = `No habits scheduled today — ${activeMonument.name} rests calmly in morning mist.`;
    nextMilestoneLabel = 'Rest day — resume tomorrow';
  } else if (ratioResult.ratio <= 0) {
    headline = `Foundation set for ${activeMonument.name}`;
    subline = 'Log your first habit check-in to raise Stage 1 and wake the drafting site.';
    nextMilestoneLabel = `Next: ${activeMonument.stageLabels[0]} (Stage 1/16)`;
  } else if (ratioResult.ratio < COLLECTIBLE_THRESHOLD) {
    const pct = Math.round(ratioResult.ratio * 100);
    const remainingPct = Math.max(1, Math.ceil((COLLECTIBLE_THRESHOLD - ratioResult.ratio) * 100));
    const currentStageLabel =
      activeMonument.stageLabels[Math.max(0, structuralStage - 1)] ?? 'Rising Stonework';
    headline = `${activeMonument.name} · Stage ${structuralStage} of ${MAX_STRUCTURAL_STAGES}`;
    subline = `${currentStageLabel} — reach 75% to seal this monument in your Almanac.`;
    nextMilestoneLabel = `${remainingPct}% more to seal (${pct}% / 75%)`;
  } else if (ratioResult.ratio < 1) {
    const activeFlourish =
      embellishmentTier > 0
        ? activeMonument.embellishmentLabels[embellishmentTier - 1]
        : 'Structure Sealed';
    const nextFlourish =
      activeMonument.embellishmentLabels[Math.min(MAX_EMBELLISHMENT_TIERS - 1, embellishmentTier)];
    headline = `${activeMonument.name} sealed!`;
    subline = `Collected in your Almanac · ${activeFlourish}. Finish today’s habits for full Radiance.`;
    nextMilestoneLabel = `Next flourish: ${nextFlourish}`;
  } else {
    headline = `${activeMonument.name} in full radiance`;
    subline = `100% of today’s habits complete — ${activeMonument.embellishmentLabels[3]} shines overhead.`;
    nextMilestoneLabel = 'All 16 stages + 4 flourishes complete';
  }

  return {
    dateKey: todayKey,
    scheduledCount: ratioResult.scheduledCount,
    completedUnits: ratioResult.completedUnits,
    completionRatio: ratioResult.ratio,
    structuralStage,
    embellishmentTier,
    embellishmentRatio,
    isCollectedToday,
    isRestDay: ratioResult.isRestDay,
    skyPhase,
    activeMonument,
    calendarMonument: resolved.calendarMonument,
    activeFestivals: resolved.activeFestivals,
    overlappingChoices: resolved.overlappingChoices,
    suggestCalendarSwitch: resolved.suggestCalendarSwitch,
    upcomingFestivals,
    headline,
    subline,
    nextMilestoneLabel,
  };
}

/* ============================================================================
 * 4. HISTORICAL STAMP DERIVATION
 * ============================================================================ */

/**
 * Derives historical `MonumentStampRecord`s from `allCompletions` strictly
 * before `todayKey`.
 *
 * For every historical date reaching `ratio >= 0.75`:
 * - If one or more festivals are active on that date, ALL overlapping active
 *   festivals are credited (using each occurrence's anchor `year`).
 * - If every active festival on that date had ALREADY been credited on an
 *   earlier day of its occurrence year (e.g. Day 2+ of a multi-day festival),
 *   the regular calendar monument for that day-of-month is ALSO credited.
 * - If the regular calendar monument was chosen on a festival day
 *   (`chosenByDate`), it is credited as well, because it was the one shown.
 * - If no festival is active, the regular calendar monument is credited.
 */
export function deriveHistoricalMonumentStamps(
  habits: readonly Habit[],
  allCompletions: readonly HabitCompletionEntry[],
  todayKey: string,
  chosenByDate: Readonly<Record<string, string>> = {},
): MonumentStampRecord[] {
  const countsByDate = new Map<string, Record<string, number>>();
  for (const row of allCompletions) {
    if (!DATE_KEY_RE.test(row.date_key)) continue;
    if (row.date_key >= todayKey) continue;
    if (!Number.isFinite(row.count) || row.count <= 0) continue;
    let map = countsByDate.get(row.date_key);
    if (!map) {
      map = {};
      countsByDate.set(row.date_key, map);
    }
    map[row.habit_id] = (map[row.habit_id] ?? 0) + row.count;
  }

  const sortedDateKeys = [...countsByDate.keys()].sort();
  const creditedFestivalYears = new Map<string, Set<number>>();
  const stamps: MonumentStampRecord[] = [];

  for (const dateKey of sortedDateKeys) {
    const counts = countsByDate.get(dateKey);
    if (!counts) continue;

    const ratioResult = computeDailyHabitRatio(habits, counts, dateKey);
    if (ratioResult.scheduledCount === 0 || ratioResult.ratio < COLLECTIBLE_THRESHOLD) {
      continue;
    }

    const { tier: embellishmentTier } = computeEmbellishmentTier(ratioResult.ratio);
    const { year, dayOfMonth } = parseYearAndDay(dateKey);
    const activeFestivals = getActiveFestivalsForDate(dateKey);
    const calendarMonument = getCalendarMonumentForDay(dayOfMonth);
    const earnedAt = `${dateKey}T23:59:59.000Z`;

    if (activeFestivals.length > 0) {
      let allAlreadyCreditedEarlier = true;

      for (const match of activeFestivals) {
        const occYear = match.occurrence.year;
        let seenYears = creditedFestivalYears.get(match.festivalId);
        if (!seenYears) {
          seenYears = new Set<number>();
          creditedFestivalYears.set(match.festivalId, seenYears);
        }
        if (!seenYears.has(occYear)) {
          allAlreadyCreditedEarlier = false;
        }
        seenYears.add(occYear);

        stamps.push({
          monumentId: match.festivalId,
          dateKey,
          year: occYear,
          isFestival: true,
          completionRatio: ratioResult.ratio,
          embellishmentTier,
          earnedAt,
        });
      }

      if (allAlreadyCreditedEarlier || chosenByDate[dateKey] === calendarMonument.id) {
        stamps.push({
          monumentId: calendarMonument.id,
          dateKey,
          year,
          isFestival: false,
          completionRatio: ratioResult.ratio,
          embellishmentTier,
          earnedAt,
        });
      }
    } else {
      stamps.push({
        monumentId: calendarMonument.id,
        dateKey,
        year,
        isFestival: false,
        completionRatio: ratioResult.ratio,
        embellishmentTier,
        earnedAt,
      });
    }
  }

  return stamps;
}

/* ============================================================================
 * 5. LOSSLESS ALMANAC COLLECTION BUILDER (ALL 53 MONUMENTS)
 * ============================================================================ */

function mergeStampRecord(
  existing: MonumentStampRecord | undefined,
  incoming: MonumentStampRecord,
  preferIncomingEarnedAt: boolean,
): MonumentStampRecord {
  if (!existing) return incoming;
  return {
    monumentId: existing.monumentId,
    dateKey: existing.dateKey,
    year: existing.year,
    isFestival: existing.isFestival,
    completionRatio: Math.max(existing.completionRatio, incoming.completionRatio),
    embellishmentTier: Math.max(existing.embellishmentTier, incoming.embellishmentTier),
    earnedAt: preferIncomingEarnedAt ? incoming.earnedAt : existing.earnedAt,
  };
}

/**
 * Builds the complete 53-monument Almanac collection:
 * - Unions `derivedStamps` and `sealedStamps` for all past dates (never loses
 *   a previously sealed stamp even if habits were later edited or deleted).
 * - Applies `todayState` authoritatively for `todayKey` (retracting today's
 *   stamp cleanly if the user undoes check-ins below 75%).
 */
export function buildAlmanacCollection(
  derivedStamps: readonly MonumentStampRecord[],
  sealedStamps: readonly MonumentStampRecord[],
  todayState: TodayAlmanacState,
  todayKey: string,
): AlmanacCollectionSummary {
  // Keyed by `${monumentId}::${dateKey}` for clean deduplication
  const merged = new Map<string, MonumentStampRecord>();

  // 1. Add derived historical stamps (excluding todayKey)
  for (const stamp of derivedStamps) {
    if (stamp.dateKey === todayKey) continue;
    if (!isKnownMonumentId(stamp.monumentId)) continue;
    const key = `${stamp.monumentId}::${stamp.dateKey}`;
    merged.set(key, mergeStampRecord(merged.get(key), stamp, false));
  }

  // 2. Union sealed historical stamps (excluding todayKey; preserve sealed earnedAt)
  for (const stamp of sealedStamps) {
    if (stamp.dateKey === todayKey) continue;
    if (!isKnownMonumentId(stamp.monumentId)) continue;
    const key = `${stamp.monumentId}::${stamp.dateKey}`;
    merged.set(key, mergeStampRecord(merged.get(key), stamp, true));
  }

  // 3. Apply authoritative live today state
  const earnedTodayIds = new Set<string>();
  if (todayState.isCollectedToday) {
    const { year: todayYear } = parseYearAndDay(todayKey);
    const earnedAt = `${todayKey}T12:00:00.000Z`;

    if (todayState.activeMonument.kind === 'festival' && todayState.activeFestivals.length > 0) {
      // Credit all overlapping active festivals on todayKey
      for (const match of todayState.activeFestivals) {
        const liveStamp: MonumentStampRecord = {
          monumentId: match.festivalId,
          dateKey: todayKey,
          year: match.occurrence.year,
          isFestival: true,
          completionRatio: todayState.completionRatio,
          embellishmentTier: todayState.embellishmentTier,
          earnedAt,
        };
        merged.set(`${liveStamp.monumentId}::${todayKey}`, liveStamp);
        earnedTodayIds.add(match.festivalId);
      }
    } else {
      const liveStamp: MonumentStampRecord = {
        monumentId: todayState.activeMonument.id,
        dateKey: todayKey,
        year: todayYear,
        isFestival: todayState.activeMonument.kind === 'festival',
        completionRatio: todayState.completionRatio,
        embellishmentTier: todayState.embellishmentTier,
        earnedAt,
      };
      merged.set(`${liveStamp.monumentId}::${todayKey}`, liveStamp);
      earnedTodayIds.add(todayState.activeMonument.id);
    }
  }

  // 4. Group merged stamps by monumentId
  const stampsByMonument = new Map<string, MonumentStampRecord[]>();
  for (const stamp of merged.values()) {
    let list = stampsByMonument.get(stamp.monumentId);
    if (!list) {
      list = [];
      stampsByMonument.set(stamp.monumentId, list);
    }
    list.push(stamp);
  }

  // 5. Build entries for all 31 calendar + 22 festival monuments
  const buildEntry = (monument: MonumentMeta): AlmanacCollectionEntry => {
    const stamps = stampsByMonument.get(monument.id) ?? [];
    if (stamps.length === 0) {
      return {
        monument,
        unlocked: false,
        timesEarned: 0,
        firstEarnedDate: null,
        lastEarnedDate: null,
        bestEmbellishmentTier: 0,
        earnedYears: [],
        earnedToday: false,
      };
    }

    const sortedDates = stamps.map((s) => s.dateKey).sort();
    const earnedYears = [...new Set(stamps.map((s) => s.year))].sort((a, b) => a - b);
    let bestEmbellishmentTier = 0;
    for (const s of stamps) {
      if (s.embellishmentTier > bestEmbellishmentTier) {
        bestEmbellishmentTier = s.embellishmentTier;
      }
    }

    return {
      monument,
      unlocked: true,
      timesEarned: countDistinctCommemorations(stamps, monument.kind === 'festival'),
      firstEarnedDate: sortedDates[0] ?? null,
      lastEarnedDate: sortedDates[sortedDates.length - 1] ?? null,
      bestEmbellishmentTier,
      earnedYears,
      earnedToday: earnedTodayIds.has(monument.id),
    };
  };

  const calendarEntries = CALENDAR_MONUMENTS.map(buildEntry);
  const festivalEntries = FESTIVAL_MONUMENTS.map(buildEntry);
  const allEntries = [...calendarEntries, ...festivalEntries];

  const byMonumentId = Object.fromEntries(
    allEntries.map((entry) => [entry.monument.id, entry]),
  ) as Record<MonumentId, AlmanacCollectionEntry>;

  const calendarEarnedCount = calendarEntries.filter((e) => e.unlocked).length;
  const festivalEarnedCount = festivalEntries.filter((e) => e.unlocked).length;
  const totalEarnedCount = calendarEarnedCount + festivalEarnedCount;
  const totalCommemorations = allEntries.reduce((sum, e) => sum + e.timesEarned, 0);

  return {
    calendarEntries,
    festivalEntries,
    allEntries,
    byMonumentId,
    calendarEarnedCount,
    festivalEarnedCount,
    totalEarnedCount,
    totalMonumentsCount: ALL_MONUMENTS.length,
    totalCommemorations,
  };
}
