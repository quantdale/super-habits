import type { CalorieEntry, Habit, Todo, TodoPriority } from '@/core/db/types';
import type { HabitCompletionRow } from '@/features/habits/habits.data';
import type { CalorieGoal } from '@/features/calories/calories.data';
import {
  getHabitRuleForDate,
  getHabitTargetForDate,
  isHabitActionableOn,
} from '@/features/habits/habits.domain';
import { addLocalDays, toDateKey } from '@/lib/time';

/* ============================================================================
 * 1. HABITS — LIVING 16-STEP BOTANICAL CONSERVATORY
 * ============================================================================ */

export const MAX_GROWTH_STEPS = 16;

export type PlantCategory = 'tree' | 'flower' | 'foliage';

export type PlantSpeciesId =
  | 'maple'
  | 'sakura'
  | 'pine'
  | 'bonsai'
  | 'citrus'
  | 'olive'
  | 'sunflower'
  | 'tulip'
  | 'lotus'
  | 'orchid'
  | 'marigold'
  | 'lavender'
  | 'monstera'
  | 'cactus'
  | 'agave'
  | 'fern';

export type PlantSpeciesMeta = {
  id: PlantSpeciesId;
  name: string;
  category: PlantCategory;
  potTone: 'terracotta' | 'sandstone' | 'slate' | 'sage' | 'ochre' | 'cobalt';
  stemColor: string;
  leafPrimary: string;
  leafLight: string;
  leafShadow: string;
  bloomColor: string;
  bloomLight: string;
  tagline: string;
};

export const PLANT_SPECIES_LIST: PlantSpeciesMeta[] = [
  // TREES (6)
  {
    id: 'maple',
    name: 'Japanese Maple',
    category: 'tree',
    potTone: 'slate',
    stemColor: '#5E4438',
    leafPrimary: '#D94B38',
    leafLight: '#F0755E',
    leafShadow: '#9E2E20',
    bloomColor: '#F5B544',
    bloomLight: '#FCE09B',
    tagline: 'Sculpted crimson foliage tiers rising from a dark trunk',
  },
  {
    id: 'sakura',
    name: 'Cherry Blossom',
    category: 'tree',
    potTone: 'sandstone',
    stemColor: '#6B4C42',
    leafPrimary: '#E883A8',
    leafLight: '#F9B4CD',
    leafShadow: '#BD557C',
    bloomColor: '#FFE0EC',
    bloomLight: '#FFF5F9',
    tagline: 'Graceful forked branches bursting into folded sakura clouds',
  },
  {
    id: 'pine',
    name: 'Valley Pine',
    category: 'tree',
    potTone: 'terracotta',
    stemColor: '#694A35',
    leafPrimary: '#247A53',
    leafLight: '#43A376',
    leafShadow: '#165237',
    bloomColor: '#E8A838',
    bloomLight: '#FCE09B',
    tagline: 'Tiered alpine whorls climbing to a golden-crowned peak',
  },
  {
    id: 'bonsai',
    name: 'Stone Bonsai',
    category: 'tree',
    potTone: 'slate',
    stemColor: '#73533E',
    leafPrimary: '#368C64',
    leafLight: '#5BB58B',
    leafShadow: '#205E41',
    bloomColor: '#DF563B',
    bloomLight: '#F59680',
    tagline: 'Gnarled architectural trunk supporting calm emerald clouds',
  },
  {
    id: 'citrus',
    name: 'Citrus Tree',
    category: 'tree',
    potTone: 'terracotta',
    stemColor: '#73563D',
    leafPrimary: '#2E8F5B',
    leafLight: '#52B87F',
    leafShadow: '#1C633D',
    bloomColor: '#F29B2E',
    bloomLight: '#FFD166',
    tagline: 'Lush orchard canopy ripening with faceted golden tangerines',
  },
  {
    id: 'olive',
    name: 'Silver Olive',
    category: 'tree',
    potTone: 'sandstone',
    stemColor: '#7D6E5D',
    leafPrimary: '#638C74',
    leafLight: '#8CB59D',
    leafShadow: '#426350',
    bloomColor: '#A8C96B',
    bloomLight: '#D8ECAA',
    tagline: 'Mediterranean silvery-sage crown shaped in sunlit air',
  },

  // FLOWERS (6)
  {
    id: 'sunflower',
    name: 'Sunlit Sunflower',
    category: 'flower',
    potTone: 'ochre',
    stemColor: '#3C854E',
    leafPrimary: '#349958',
    leafLight: '#58BD7B',
    leafShadow: '#21693B',
    bloomColor: '#F0AE24',
    bloomLight: '#FFE066',
    tagline: 'Tall sturdy stalk unfolding into a radiant golden sun disc',
  },
  {
    id: 'tulip',
    name: 'Crimson Tulip',
    category: 'flower',
    potTone: 'sandstone',
    stemColor: '#388C5B',
    leafPrimary: '#3A9E68',
    leafLight: '#63C28E',
    leafShadow: '#236B44',
    bloomColor: '#DF4B4B',
    bloomLight: '#FA8989',
    tagline: 'Clean sweeping blade leaves framing a sculpted ruby chalice',
  },
  {
    id: 'lotus',
    name: 'Dew Lotus',
    category: 'flower',
    potTone: 'cobalt',
    stemColor: '#258074',
    leafPrimary: '#1F968A',
    leafLight: '#44BAA9',
    leafShadow: '#156A61',
    bloomColor: '#E56B8C',
    bloomLight: '#F9A8BF',
    tagline: 'Geometric lily pads rising into layered pink lotus petals',
  },
  {
    id: 'orchid',
    name: 'Moon Orchid',
    category: 'flower',
    potTone: 'slate',
    stemColor: '#347A59',
    leafPrimary: '#2D8A62',
    leafLight: '#52B388',
    leafShadow: '#1B5E41',
    bloomColor: '#8B68E8',
    bloomLight: '#C7B4FA',
    tagline: 'Arching spike strung with cascading lavender moth blossoms',
  },
  {
    id: 'marigold',
    name: 'Golden Marigold',
    category: 'flower',
    potTone: 'terracotta',
    stemColor: '#358554',
    leafPrimary: '#3A9E65',
    leafLight: '#60BF87',
    leafShadow: '#236F45',
    bloomColor: '#E89B23',
    bloomLight: '#FFD166',
    tagline: 'Bright saffron geometric blooms multiplying across lush stems',
  },
  {
    id: 'lavender',
    name: 'Starlight Lavender',
    category: 'flower',
    potTone: 'cobalt',
    stemColor: '#56856C',
    leafPrimary: '#5D9477',
    leafLight: '#84BA9D',
    leafShadow: '#3D6952',
    bloomColor: '#7656D6',
    bloomLight: '#B49CF5',
    tagline: 'Fragrant sage tufts sending up stacked violet flower spires',
  },

  // HOUSEPLANTS & DESERT (4)
  {
    id: 'monstera',
    name: 'Folded Monstera',
    category: 'foliage',
    potTone: 'terracotta',
    stemColor: '#24754B',
    leafPrimary: '#2B9962',
    leafLight: '#49BC80',
    leafShadow: '#1B6F46',
    bloomColor: '#F2B84B',
    bloomLight: '#FCE09B',
    tagline: 'Broad folded-paper leaves unfurling one by one in morning light',
  },
  {
    id: 'cactus',
    name: 'Desert Saguaro',
    category: 'foliage',
    potTone: 'ochre',
    stemColor: '#2E8A60',
    leafPrimary: '#389E6F',
    leafLight: '#5EC495',
    leafShadow: '#226B4A',
    bloomColor: '#EB6146',
    bloomLight: '#FCA18D',
    tagline: 'Faceted column raising sculpted arms crowned in desert blooms',
  },
  {
    id: 'agave',
    name: 'Canyon Agave',
    category: 'foliage',
    potTone: 'sage',
    stemColor: '#3B8070',
    leafPrimary: '#4B9B82',
    leafLight: '#75C2A9',
    leafShadow: '#2E6E5B',
    bloomColor: '#DF563B',
    bloomLight: '#F6967E',
    tagline: 'Crisp blue-jade rosette fanning outward blade by blade',
  },
  {
    id: 'fern',
    name: 'Emerald Fern',
    category: 'foliage',
    potTone: 'sage',
    stemColor: '#26784F',
    leafPrimary: '#2D9E63',
    leafLight: '#55C78B',
    leafShadow: '#1B6B41',
    bloomColor: '#B8DC28',
    bloomLight: '#E0F589',
    tagline: 'Arched feathered fronds radiating outward into a lush fountain',
  },
];

export const PLANT_SPECIES_BY_ID: Record<PlantSpeciesId, PlantSpeciesMeta> = Object.fromEntries(
  PLANT_SPECIES_LIST.map((sp) => [sp.id, sp]),
) as Record<PlantSpeciesId, PlantSpeciesMeta>;

export function pickRandomSpecies(exclude: PlantSpeciesId[] = []): PlantSpeciesId {
  const excludeSet = new Set(exclude);
  const candidates = PLANT_SPECIES_LIST.filter((s) => !excludeSet.has(s.id));
  const pool = candidates.length > 0 ? candidates : PLANT_SPECIES_LIST;
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx]?.id ?? 'monstera';
}

export function inferDefaultSpecies(
  habit: Pick<Habit, 'id' | 'icon' | 'category'>,
): PlantSpeciesId {
  let hash = 2166136261;
  for (let i = 0; i < habit.id.length; i++) {
    hash ^= habit.id.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return PLANT_SPECIES_LIST[hash % PLANT_SPECIES_LIST.length].id;
}

/**
 * Adaptive 0..16 sequential growth step calculation:
 * - 0 progress -> Step 0 (empty pot, nothing sprouted yet)
 * - 100% progress -> Step 16 (fully grown mature plant/tree/flower)
 * - Any target N adapts cleanly:
 *     N = 8   -> +2 steps per check-in (0, 2, 4, 6, 8, 10, 12, 14, 16)
 *     N = 16  -> +1 step per check-in (0, 1, 2, ..., 16)
 *     N = 100 -> ~6-7 units per step, with immediate Step 1 sprout at 1/100
 *     N = 1   -> 0 (empty pot) -> 16 (full bloom)
 */
export function computeAdaptiveGrowthStep(todayCount: number, targetPerDay: number): number {
  const safeTarget = Math.max(1, Math.round(targetPerDay || 1));
  const safeCount = Math.max(0, todayCount);
  if (safeCount <= 0) return 0;
  if (safeCount >= safeTarget) return MAX_GROWTH_STEPS;
  const scaled = Math.round((safeCount / safeTarget) * MAX_GROWTH_STEPS);
  return Math.max(1, Math.min(MAX_GROWTH_STEPS - 1, scaled));
}

export function describeGrowthStep(
  step: number,
  category: PlantCategory,
): { label: string; shortLabel: string; note: string } {
  if (step <= 0) {
    return {
      label: 'Empty Pot',
      shortLabel: 'Empty Pot',
      note: 'Fresh soil waiting for your first check-in to sprout.',
    };
  }
  if (step <= 2) {
    return {
      label: 'Seedling Sprouted',
      shortLabel: 'Sprout',
      note: 'A tender first shoot just broke through the soil.',
    };
  }
  if (step <= 5) {
    return {
      label: 'Unfurling Leaves',
      shortLabel: 'Leaves',
      note: 'Young stems and fresh leaves are taking shape.',
    };
  }
  if (step <= 9) {
    return {
      label: category === 'tree' ? 'Branching Sapling' : 'Growing Stems',
      shortLabel: category === 'tree' ? 'Sapling' : 'Growing',
      note: 'New side branches and fuller foliage layers are building up.',
    };
  }
  if (step <= 12) {
    return {
      label: category === 'tree' ? 'Canopy Forming' : 'Budding Up',
      shortLabel: category === 'tree' ? 'Canopy' : 'Budding',
      note: 'Strong structure rising with early buds and crown clusters.',
    };
  }
  if (step <= 15) {
    return {
      label: category === 'flower' ? 'Opening Blossoms' : 'Nearly Mature',
      shortLabel: 'Blooming',
      note: 'Almost full height — just a little more care to finish.',
    };
  }
  return {
    label:
      category === 'tree'
        ? 'Full-Grown Tree'
        : category === 'flower'
          ? 'Full Bloom'
          : 'Full Specimen',
    shortLabel: category === 'tree' ? 'Full Tree' : 'Full Bloom',
    note: 'Completely grown today — radiant and thriving in sunlight.',
  };
}

export type PlantGrowthStage = 0 | 1 | 2 | 3 | 4;

export const PLANT_STAGE_META: Record<
  PlantGrowthStage,
  { name: string; shortName: string; minDays: number; nextDays: number | null; poeticNote: string }
> = {
  0: {
    name: 'Empty Pot',
    shortName: 'Empty',
    minDays: 0,
    nextDays: 1,
    poeticNote: 'Waiting in warm soil for today’s very first drop.',
  },
  1: {
    name: 'Seedling',
    shortName: 'Sprout',
    minDays: 1,
    nextDays: 3,
    poeticNote: 'A tender seedling just emerged from the soil.',
  },
  2: {
    name: 'Growing',
    shortName: 'Growing',
    minDays: 3,
    nextDays: 7,
    poeticNote: 'Stems and leaves are developing step by step.',
  },
  3: {
    name: 'Budding',
    shortName: 'Budding',
    minDays: 7,
    nextDays: 14,
    poeticNote: 'Full foliage with buds opening toward sunlight.',
  },
  4: {
    name: 'Full Bloom',
    shortName: 'Full Bloom',
    minDays: 14,
    nextDays: null,
    poeticNote: 'Completely grown and flourishing.',
  },
};

export function stageFromGrowthStep(step: number): PlantGrowthStage {
  if (step >= 16) return 4;
  if (step >= 11) return 3;
  if (step >= 5) return 2;
  if (step >= 1) return 1;
  return 0;
}

export function stageFromCompletedDays(completedDays: number): PlantGrowthStage {
  if (completedDays >= 14) return 4;
  if (completedDays >= 7) return 3;
  if (completedDays >= 3) return 2;
  if (completedDays >= 1) return 1;
  return 0;
}

export type HabitPlantState = {
  habit: Habit;
  species: PlantSpeciesMeta;
  /** Number of distinct days where count >= target_per_day (in loaded history, incl. today). */
  completedDays: number;
  /** Number of days with any partial or full check-in. */
  nurturedDays: number;
  /** Consecutive completed days ending today or yesterday. */
  streak: number;
  /** Today's count and target. */
  todayCount: number;
  todayTarget: number;
  /** Adaptive 0..16 sequential growth step for today (0 = empty pot, 16 = fully grown). */
  growthStep: number;
  /** Human-readable growth phase for the current 0..16 step. */
  growthLabel: string;
  growthShortLabel: string;
  growthNote: string;
  /** How many more increments today until the next visible growth step (0 if already 16/16). */
  unitsToNextGrowth: number;
  /** 0..1 hydration vitality for today. */
  vitalityToday: number;
  /** True when today's target is met (step 16). */
  wateredToday: boolean;
  /** True when at least one partial drop was logged today (step 1..15). */
  partiallyWateredToday: boolean;
  /** Coarse stage (0..4) mapped from today's growth step. */
  stage: PlantGrowthStage;
  stageName: string;
  stageShortName: string;
  /** Legacy-friendly fields for consistency readouts. */
  daysToNextStage: number;
  stageProgress: number;
};

export type ConservatorySkyPhase = 'mist' | 'dawn' | 'sunlit' | 'golden' | 'radiant';

export type ConservatoryState = {
  plants: HabitPlantState[];
  totalHabits: number;
  wateredHabitsToday: number;
  /** Avocation-style daily dew bottle: 1 drop per real check-in step, capped per habit at target. */
  dailyDropsCollected: number;
  dailyDropsGoal: number;
  dewBottleRatio: number;
  /** Overall daily canopy ratio (0..1). */
  dailyRatio: number;
  /** Average botanical maturity across all active habits (0..16). */
  averageGrowthStep: number;
  /** Average coarse stage (0..4). */
  averageStage: number;
  /** Count of habits fully grown today (step 16). */
  maturePlantsCount: number;
  skyPhase: ConservatorySkyPhase;
  headline: string;
  subline: string;
};

export function computeHabitPlantState(
  habit: Habit,
  completionsForHabit: Record<string, number>,
  todayKey: string,
  todayCountOverride?: number,
  speciesOverride?: PlantSpeciesId | null,
): HabitPlantState {
  const fallbackTarget = Math.max(1, habit.target_per_day || 1);
  const target = Math.max(1, getHabitTargetForDate(habit.rule_history, todayKey, fallbackTarget));
  const todayCount =
    todayCountOverride !== undefined ? todayCountOverride : (completionsForHabit[todayKey] ?? 0);

  // Combine historical map with today's live count so undo/increment updates immediately and honestly.
  const mergedDates = new Map<string, number>();
  for (const [dk, c] of Object.entries(completionsForHabit)) {
    if (dk !== todayKey && c > 0) mergedDates.set(dk, c);
  }
  if (todayCount > 0) {
    mergedDates.set(todayKey, todayCount);
  }

  // Evaluate each historical day against its effective-dated target (P19).
  let completedDays = 0;
  let nurturedDays = 0;
  for (const [dk, c] of mergedDates.entries()) {
    if (c > 0) nurturedDays += 1;
    const dayTarget = Math.max(1, getHabitTargetForDate(habit.rule_history, dk, fallbackTarget));
    if (c >= dayTarget) completedDays += 1;
  }

  // Real consecutive streak respecting effective-dated schedules, off-days,
  // and lifecycle masks (P19). Today may still be in progress.
  let streak = 0;
  for (let i = 0; i < 90; i++) {
    const dk = addLocalDays(todayKey, -i);
    const ruleForDay = getHabitRuleForDate(habit.rule_history, dk, fallbackTarget);
    if (ruleForDay === null) {
      // Reached pre-creation boundary.
      break;
    }
    const actionable = isHabitActionableOn(
      habit.rule_history,
      dk,
      fallbackTarget,
      undefined,
      habit.lifecycle_history,
    );
    if (!actionable) {
      // Off-days and paused intervals do not break an active streak.
      continue;
    }
    const dayTarget = Math.max(1, ruleForDay.target_per_day || fallbackTarget);
    const c = i === 0 ? todayCount : (completionsForHabit[dk] ?? 0);
    if (c >= dayTarget) {
      streak += 1;
    } else if (i === 0) {
      continue;
    } else {
      break;
    }
  }

  const speciesId =
    speciesOverride && speciesOverride in PLANT_SPECIES_BY_ID
      ? speciesOverride
      : inferDefaultSpecies(habit);
  const species = PLANT_SPECIES_BY_ID[speciesId];

  const growthStep = computeAdaptiveGrowthStep(todayCount, target);
  const growthDesc = describeGrowthStep(growthStep, species.category);

  // Exact increments remaining today until growthStep increases by at least 1
  let unitsToNextGrowth = 0;
  if (growthStep < MAX_GROWTH_STEPS) {
    for (let probe = todayCount + 1; probe <= target; probe++) {
      if (computeAdaptiveGrowthStep(probe, target) > growthStep) {
        unitsToNextGrowth = probe - todayCount;
        break;
      }
    }
    if (unitsToNextGrowth === 0) unitsToNextGrowth = Math.max(1, target - todayCount);
  }

  const stage = stageFromGrowthStep(growthStep);
  const vitalityToday = Math.max(0, Math.min(1, todayCount / target));

  return {
    habit,
    species,
    completedDays,
    nurturedDays,
    streak,
    todayCount,
    todayTarget: target,
    growthStep,
    growthLabel: growthDesc.label,
    growthShortLabel: growthDesc.shortLabel,
    growthNote: growthDesc.note,
    unitsToNextGrowth,
    vitalityToday,
    wateredToday: todayCount >= target,
    partiallyWateredToday: todayCount > 0 && todayCount < target,
    stage,
    stageName: growthDesc.label,
    stageShortName: growthDesc.shortLabel,
    daysToNextStage: Math.max(0, MAX_GROWTH_STEPS - growthStep),
    stageProgress: growthStep / MAX_GROWTH_STEPS,
  };
}

export function computeConservatoryState(
  habits: Habit[],
  habitCompletions: HabitCompletionRow[],
  todayHabitCounts: Record<string, number>,
  todayKey: string,
  speciesPrefs: Record<string, PlantSpeciesId> = {},
): ConservatoryState {
  const byHabit: Record<string, Record<string, number>> = {};
  for (const row of habitCompletions) {
    if (!byHabit[row.habit_id]) byHabit[row.habit_id] = {};
    byHabit[row.habit_id][row.date_key] = row.count;
  }

  const plants = habits.map((habit) =>
    computeHabitPlantState(
      habit,
      byHabit[habit.id] ?? {},
      todayKey,
      todayHabitCounts[habit.id] ?? byHabit[habit.id]?.[todayKey] ?? 0,
      speciesPrefs[habit.id] ?? null,
    ),
  );

  const totalHabits = plants.length;
  const wateredHabitsToday = plants.filter((p) => p.wateredToday).length;

  // Avocation dew carafe: each habit contributes up to its target steps (capped at 16 per habit)
  let dailyDropsCollected = 0;
  let dailyDropsGoal = 0;
  for (const p of plants) {
    const cap = Math.min(MAX_GROWTH_STEPS, p.todayTarget);
    const scaledDone = Math.min(
      cap,
      Math.round((Math.min(p.todayCount, p.todayTarget) / p.todayTarget) * cap),
    );
    dailyDropsGoal += cap;
    dailyDropsCollected += scaledDone;
  }

  const dewBottleRatio = dailyDropsGoal > 0 ? Math.min(1, dailyDropsCollected / dailyDropsGoal) : 0;
  const dailyRatio =
    totalHabits > 0
      ? plants.reduce((acc, p) => acc + p.growthStep / MAX_GROWTH_STEPS, 0) / totalHabits
      : 0;

  const averageGrowthStep =
    totalHabits > 0 ? plants.reduce((acc, p) => acc + p.growthStep, 0) / totalHabits : 0;
  const averageStage =
    totalHabits > 0 ? plants.reduce((acc, p) => acc + p.stage, 0) / totalHabits : 0;
  const maturePlantsCount = plants.filter((p) => p.growthStep >= MAX_GROWTH_STEPS).length;

  let skyPhase: ConservatorySkyPhase = 'mist';
  if (totalHabits === 0) skyPhase = 'mist';
  else if (wateredHabitsToday >= totalHabits) skyPhase = 'radiant';
  else if (dailyRatio >= 0.65) skyPhase = 'golden';
  else if (dailyRatio >= 0.25) skyPhase = 'sunlit';
  else if (dailyDropsCollected > 0) skyPhase = 'dawn';

  let headline = 'Empty terracotta pots await';
  let subline =
    'Plant your first habit — each check-in sprouts and grows a living plant across 16 steps.';
  if (totalHabits > 0) {
    if (wateredHabitsToday >= totalHabits) {
      headline = 'Conservatory in full bloom';
      subline = `All ${wateredHabitsToday} pots grew from empty soil to full maturity today.`;
    } else if (dailyDropsCollected === 0) {
      headline = 'Fresh soil, ready to sprout';
      subline = 'Every pot starts empty at sunrise — log your first check-in to wake a seedling.';
    } else if (wateredHabitsToday > 0) {
      headline = `${wateredHabitsToday} of ${totalHabits} plants fully grown`;
      subline = `${dailyDropsCollected} of ${dailyDropsGoal} dew drops poured — keep going to grow every pot to step 16.`;
    } else {
      headline = 'First seedlings emerging';
      subline = `${dailyDropsCollected} of ${dailyDropsGoal} dew drops poured — each check-in adds real new stems and leaves.`;
    }
  }

  return {
    plants,
    totalHabits,
    wateredHabitsToday,
    dailyDropsCollected,
    dailyDropsGoal,
    dewBottleRatio,
    dailyRatio,
    averageGrowthStep,
    averageStage,
    maturePlantsCount,
    skyPhase,
    headline,
    subline,
  };
}

/* ============================================================================
 * 2. TASKS — 7 DAILY 3D ARCHITECTURAL WORLDS (MONUMENT VALLEY × TOWNSCAPER)
 * ============================================================================ */

export type TaskStructureId =
  'sanctuary' | 'lighthouse' | 'windmill' | 'observatory' | 'pagoda' | 'aqueduct' | 'belfry';

export type MonumentTierKind =
  'plinth' | 'pillars' | 'archway' | 'balcony' | 'stairway' | 'crown' | 'lantern';

export type TaskStructureTierDef = {
  kind: Exclude<MonumentTierKind, 'lantern'>;
  label: string;
  shortLabel: string;
  phaseTitle: string;
  phaseSubtitle: string;
};

export type TaskStructureMeta = {
  id: TaskStructureId;
  weekday: number; // 0 = Sun .. 6 = Sat
  weekdayShort: string;
  name: string;
  subtitle: string;
  accentHex: string;
  thresholds: {
    raysLabel: string; // Task #3 threshold effect
    motionLabel: string; // Task #5 threshold effect
    crownLabel: string; // Task #6 threshold effect
  };
  tiers: [
    TaskStructureTierDef,
    TaskStructureTierDef,
    TaskStructureTierDef,
    TaskStructureTierDef,
    TaskStructureTierDef,
    TaskStructureTierDef,
  ];
};

export const TASK_STRUCTURES: TaskStructureMeta[] = [
  {
    id: 'sanctuary',
    weekday: 1,
    weekdayShort: 'Mon',
    name: 'Sunlit Sanctuary',
    subtitle: 'Terraced limestone pavilion, archway sun-rays & paper pennant',
    accentHex: '#DF563B',
    thresholds: {
      raysLabel: 'Archway Sun-Rays',
      motionLabel: 'Fluttering Pennant',
      crownLabel: 'Golden Motes & Clouds',
    },
    tiers: [
      {
        kind: 'plinth',
        label: 'Limestone Courtyard & Steps',
        shortLabel: 'Courtyard',
        phaseTitle: 'Courtyard Laid',
        phaseSubtitle: 'Carved sandstone steps anchor the sunlit plinth.',
      },
      {
        kind: 'pillars',
        label: 'Fluted Colonnade & Braziers',
        shortLabel: 'Colonnade',
        phaseTitle: 'Colonnade Rising',
        phaseSubtitle: 'Twin limestone columns rise with warm stone braziers.',
      },
      {
        kind: 'archway',
        label: 'Sanctuary Arch & Hearth Lantern',
        shortLabel: 'Archway',
        phaseTitle: 'Archway Illuminated',
        phaseSubtitle: 'Volumetric golden sun-rays spill through your central arch.',
      },
      {
        kind: 'balcony',
        label: 'Cypress Terrace & Garden Bench',
        shortLabel: 'Terrace',
        phaseTitle: 'Garden Terrace Built',
        phaseSubtitle: 'Sculpted cypress spires frame the cantilevered balcony.',
      },
      {
        kind: 'stairway',
        label: 'Wrapping Ascent Stairway',
        shortLabel: 'Stairway',
        phaseTitle: 'Upper Steps Linked',
        phaseSubtitle: 'A Monument-Valley staircase climbs cleanly toward the summit.',
      },
      {
        kind: 'crown',
        label: 'Terracotta Crown & Pennant',
        shortLabel: 'Pavilion',
        phaseTitle: 'Sanctuary Complete',
        phaseSubtitle: 'Your pennant flutters above drifting clouds and golden motes.',
      },
    ],
  },
  {
    id: 'lighthouse',
    weekday: 2,
    weekdayShort: 'Tue',
    name: 'Coastal Lighthouse',
    subtitle: 'Sea-stack harbor, keeper’s cottage & sweeping 360° beacon beam',
    accentHex: '#1F96B5',
    thresholds: {
      raysLabel: 'Warm Harbor Glow',
      motionLabel: '360° Beacon Sweep',
      crownLabel: 'Circling Sea Gulls',
    },
    tiers: [
      {
        kind: 'plinth',
        label: 'Timber Pier & Origami Sailboat',
        shortLabel: 'Harbor',
        phaseTitle: 'Harbor Pier Built',
        phaseSubtitle: 'A wooden jetty and gently bobbing sailboat claim the cove.',
      },
      {
        kind: 'pillars',
        label: 'Striped Lighthouse Base',
        shortLabel: 'Base',
        phaseTitle: 'Tower Base Raised',
        phaseSubtitle: 'Crimson-and-cream masonry anchors the cliff edge.',
      },
      {
        kind: 'archway',
        label: 'Keeper’s Cottage & Cliff Steps',
        shortLabel: 'Cottage',
        phaseTitle: 'Harbor Glows Warm',
        phaseSubtitle: 'Warm amber hearth light spills from the keeper’s cottage.',
      },
      {
        kind: 'balcony',
        label: 'Upper Shaft & Iron Catwalk',
        shortLabel: 'Gallery',
        phaseTitle: 'Tower Climbing High',
        phaseSubtitle: 'The striped shaft and observation catwalk overlook the sea.',
      },
      {
        kind: 'stairway',
        label: 'Glass Lantern & Rotating Beam',
        shortLabel: 'Beacon',
        phaseTitle: 'Beacon Sweeping 360°',
        phaseSubtitle: 'A volumetric lighthouse shaft sweeps continuously across the waves.',
      },
      {
        kind: 'crown',
        label: 'Copper Dome & Circling Gulls',
        shortLabel: 'Dome',
        phaseTitle: 'Coastal Beacon Complete',
        phaseSubtitle: 'Low-poly sea gulls wheel around the sunlit copper finial.',
      },
    ],
  },
  {
    id: 'windmill',
    weekday: 3,
    weekdayShort: 'Wed',
    name: 'Meadow Windmill',
    subtitle: 'Hilltop grain mill, golden wheat terraces & rotating linen sails',
    accentHex: '#E49B23',
    thresholds: {
      raysLabel: 'Sunlit Meadow Rays',
      motionLabel: 'Spinning Wind Sails',
      crownLabel: 'Chimney Puffs & Pollen',
    },
    tiers: [
      {
        kind: 'plinth',
        label: 'Cobblestone Path & Wheat Terrace',
        shortLabel: 'Meadow',
        phaseTitle: 'Hilltop Prepared',
        phaseSubtitle: 'Golden wheat terraces and wooden posts line the hillside.',
      },
      {
        kind: 'pillars',
        label: 'Whitewashed Plaster Mill Tower',
        shortLabel: 'Mill',
        phaseTitle: 'Mill Tower Raised',
        phaseSubtitle: 'Tapered plaster walls and timber framing stand firm.',
      },
      {
        kind: 'archway',
        label: 'Side Granary Shed & Warm Door',
        shortLabel: 'Granary',
        phaseTitle: 'Sunbeams Warm the Mill',
        phaseSubtitle: 'Golden shafts of daylight illuminate the courtyard door.',
      },
      {
        kind: 'balcony',
        label: 'Timber Turret Deck & Railings',
        shortLabel: 'Deck',
        phaseTitle: 'Turret Deck Framed',
        phaseSubtitle: 'The upper timber gallery is ready for the wind-shaft.',
      },
      {
        kind: 'stairway',
        label: 'Four Rotating Linen Wind Sails',
        shortLabel: 'Sails',
        phaseTitle: 'Windmill Sails Turning',
        phaseSubtitle: 'Giant folded-linen sails catch the hillside breeze in real time.',
      },
      {
        kind: 'crown',
        label: 'Slate Cone Roof & Orchard Trees',
        shortLabel: 'Orchard',
        phaseTitle: 'Meadow Mill Complete',
        phaseSubtitle: 'Soft chimney puffs and golden pollen drift across the hilltop.',
      },
    ],
  },
  {
    id: 'observatory',
    weekday: 4,
    weekdayShort: 'Thu',
    name: 'Celestial Observatory',
    subtitle: 'Alpine star-chart plaza, split dome & orbiting brass armillary rings',
    accentHex: '#6F52D9',
    thresholds: {
      raysLabel: 'Upward Starbeam',
      motionLabel: 'Orbiting Brass Rings',
      crownLabel: 'Crescent Moon & Stars',
    },
    tiers: [
      {
        kind: 'plinth',
        label: 'Inlaid Compass Courtyard',
        shortLabel: 'Compass',
        phaseTitle: 'Star Plaza Laid',
        phaseSubtitle: 'A golden celestial compass ring crowns the alpine crag.',
      },
      {
        kind: 'pillars',
        label: 'Buttressed Stone Drum',
        shortLabel: 'Drum',
        phaseTitle: 'Observatory Drum Built',
        phaseSubtitle: 'Sculpted stone buttresses frame the glowing portal.',
      },
      {
        kind: 'archway',
        label: 'Observation Deck & Astrolabes',
        shortLabel: 'Deck',
        phaseTitle: 'Starlight Awakens',
        phaseSubtitle: 'A crystalline vertical light beam pierces the twilight sky.',
      },
      {
        kind: 'balcony',
        label: 'Split Ivory Dome & Telescope',
        shortLabel: 'Dome',
        phaseTitle: 'Telescope Aligned',
        phaseSubtitle: 'The split dome opens to aim a brass refractor skyward.',
      },
      {
        kind: 'stairway',
        label: 'Rotating Golden Armillary Rings',
        shortLabel: 'Orrery',
        phaseTitle: 'Armillary Rings Orbiting',
        phaseSubtitle: 'Concentric golden brass rings spin smoothly around the dome.',
      },
      {
        kind: 'crown',
        label: 'Alpine Pines & Orbiting Moon',
        shortLabel: 'Summit',
        phaseTitle: 'Observatory Complete',
        phaseSubtitle: 'A faceted crescent moon and diamond stars orbit your peak.',
      },
    ],
  },
  {
    id: 'pagoda',
    weekday: 5,
    weekdayShort: 'Fri',
    name: 'Pagoda Tea Garden',
    subtitle: 'Koi pond footbridge, tiered jade eaves & falling sakura petals',
    accentHex: '#D9467C',
    thresholds: {
      raysLabel: 'Shoji Lantern Glow',
      motionLabel: 'Drifting Sakura Petals',
      crownLabel: 'Golden Spire & Mist',
    },
    tiers: [
      {
        kind: 'plinth',
        label: 'Koi Pond & Vermilion Bridge',
        shortLabel: 'Bridge',
        phaseTitle: 'Garden Bridge Arched',
        phaseSubtitle: 'A vermilion footbridge crosses shimmering turquoise koi water.',
      },
      {
        kind: 'pillars',
        label: 'Stone Plinth & Shoji Tea Hall',
        shortLabel: 'Tea Hall',
        phaseTitle: 'Tea Pavilion Built',
        phaseSubtitle: 'Timber columns enclose warm glowing paper shoji screens.',
      },
      {
        kind: 'archway',
        label: 'Sweeping First Jade Eaves',
        shortLabel: 'Eaves I',
        phaseTitle: 'Lanterns Illuminated',
        phaseSubtitle: 'Warm amber light washes over the pond and stepping stones.',
      },
      {
        kind: 'balcony',
        label: 'Second Tier & Hanging Lanterns',
        shortLabel: 'Tier II',
        phaseTitle: 'Pagoda Rising',
        phaseSubtitle: 'Corner lanterns sway softly beneath the second-story eaves.',
      },
      {
        kind: 'stairway',
        label: 'Third Crown & Blossoming Sakura',
        shortLabel: 'Sakura',
        phaseTitle: 'Cherry Petals Falling',
        phaseSubtitle: 'Low-poly pink petals drift gently down across the koi pond.',
      },
      {
        kind: 'crown',
        label: 'Golden Sorin Spire & Zen Mist',
        shortLabel: 'Spire',
        phaseTitle: 'Tea Garden Complete',
        phaseSubtitle: 'A golden finial crowns the pagoda in tranquil sanctuary light.',
      },
    ],
  },
  {
    id: 'aqueduct',
    weekday: 6,
    weekdayShort: 'Sat',
    name: 'Canyon Aqueduct',
    subtitle: 'Terracotta triple-arch viaduct, cascading waterfall & desert oasis',
    accentHex: '#DF563B',
    thresholds: {
      raysLabel: 'Canyon Sun-Shafts',
      motionLabel: 'Cascading Waterfall',
      crownLabel: 'Oasis Hearth & Mist',
    },
    tiers: [
      {
        kind: 'plinth',
        label: 'Oasis Basin & Desert Agaves',
        shortLabel: 'Oasis',
        phaseTitle: 'Oasis Basin Carved',
        phaseSubtitle: 'Cool turquoise water fills the stepped sandstone canyon pool.',
      },
      {
        kind: 'pillars',
        label: 'Triple-Arch Sandstone Piers',
        shortLabel: 'Arches',
        phaseTitle: 'Viaduct Arches Span',
        phaseSubtitle: 'Monumental sandstone arches bridge the terracotta canyon.',
      },
      {
        kind: 'archway',
        label: 'Upper Channel & Sun-Shafts',
        shortLabel: 'Channel',
        phaseTitle: 'Canyon Sun-Shafts',
        phaseSubtitle: 'Warm desert light rays cut diagonally across the viaduct.',
      },
      {
        kind: 'balcony',
        label: 'Mesa Watch-Gate & Steps',
        shortLabel: 'Gate',
        phaseTitle: 'Watch-Gate Raised',
        phaseSubtitle: 'Stepped mesa stairs ascend to the sandstone archway gate.',
      },
      {
        kind: 'stairway',
        label: 'Flowing Waterfall Cascade & Mist',
        shortLabel: 'Cascade',
        phaseTitle: 'Waterfall Flowing',
        phaseSubtitle: 'Animated turquoise water tumbles into rising mist below.',
      },
      {
        kind: 'crown',
        label: 'Sundial Pavilion & Campfire Hearth',
        shortLabel: 'Sundial',
        phaseTitle: 'Canyon Oasis Complete',
        phaseSubtitle: 'Woven banners and a warm campfire glow into golden dusk.',
      },
    ],
  },
  {
    id: 'belfry',
    weekday: 0,
    weekdayShort: 'Sun',
    name: 'Floating Sky Belfry',
    subtitle: 'Cloud-ringed spire, spiraling floating stairs & swinging brass bell',
    accentHex: '#3464DC',
    thresholds: {
      raysLabel: 'Celestial Light Pillars',
      motionLabel: 'Swinging Brass Bell',
      crownLabel: 'Orbiting Sky Islets',
    },
    tiers: [
      {
        kind: 'plinth',
        label: 'Floating Stone Plaza & Obelisks',
        shortLabel: 'Plaza',
        phaseTitle: 'Sky Island Anchored',
        phaseSubtitle: 'Four carved obelisks mark the floating cloud-top courtyard.',
      },
      {
        kind: 'pillars',
        label: 'Open Four-Arch Belfry Base',
        shortLabel: 'Arches',
        phaseTitle: 'Belfry Arches Raised',
        phaseSubtitle: 'Sunlit stone arches rise around a glowing central pedestal.',
      },
      {
        kind: 'archway',
        label: 'Spiraling Floating Stairway',
        shortLabel: 'Spiral',
        phaseTitle: 'Light Pillars Ignite',
        phaseSubtitle: 'Ascending volumetric light shafts rise through the open belfry.',
      },
      {
        kind: 'balcony',
        label: 'Upper Bell Chamber Gallery',
        shortLabel: 'Chamber',
        phaseTitle: 'Bell Chamber Framed',
        phaseSubtitle: 'Tall arched openings look out over the sea of clouds.',
      },
      {
        kind: 'stairway',
        label: 'Swinging Golden Brass Bell',
        shortLabel: 'Bell',
        phaseTitle: 'Golden Bell Swinging',
        phaseSubtitle: 'A sculpted brass bell swings gently with shimmering chime halos.',
      },
      {
        kind: 'crown',
        label: 'Cobalt Spire & Orbiting Islets',
        shortLabel: 'Spire',
        phaseTitle: 'Sky Belfry Complete',
        phaseSubtitle: 'Mini floating cypress rocklets orbit your cloud-crowned spire.',
      },
    ],
  },
];

export const TASK_STRUCTURES_BY_ID: Record<TaskStructureId, TaskStructureMeta> = Object.fromEntries(
  TASK_STRUCTURES.map((s) => [s.id, s]),
) as Record<TaskStructureId, TaskStructureMeta>;

export function getStructureForDateKey(dateKey: string): TaskStructureMeta {
  const parts = dateKey.split('-').map((n) => parseInt(n, 10));
  const weekday =
    parts.length === 3 && !parts.some(Number.isNaN)
      ? new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0).getDay()
      : new Date().getDay();
  return TASK_STRUCTURES.find((s) => s.weekday === weekday) ?? TASK_STRUCTURES[0];
}

export type MonumentPiece = {
  index: number;
  tier: MonumentTierKind;
  tierLabel: string;
  shortLabel: string;
  todoId: string;
  todoTitle: string;
  priority: TodoPriority;
  materialTone: 'terracotta' | 'cobalt' | 'jade';
};

export type MonumentSkyPhase = 'blueprint' | 'dawn' | 'midday' | 'golden' | 'twilight';

export type HorizonSilhouette = {
  dateKey: string;
  completedCount: number;
  heightRatio: number; // 0.25 .. 1
};

export type MonumentState = {
  /** Today's active 3D architectural world (auto-rotated by weekday or user-selected). */
  structure: TaskStructureMeta;
  /** Active completed tasks that construct the live foreground Monument, ordered chronologically. */
  pieces: MonumentPiece[];
  /** Number of core structural tiers built (0..6). */
  structuralTiersBuilt: number;
  /** Number of floating twilight sky lanterns above the completed monument (tasks #7+). */
  skyLanternsCount: number;
  /** Milestone visual effect thresholds currently unlocked. */
  thresholds: {
    raysUnlocked: boolean; // >= 3
    motionUnlocked: boolean; // >= 5
    crownUnlocked: boolean; // >= 6
  };
  /** Open tasks waiting to become future stones. */
  remainingOpenCount: number;
  /** Total completed tasks powering this monument. */
  completedCount: number;
  /** Architectural phase label. */
  phaseTitle: string;
  phaseSubtitle: string;
  nextBlueprintLabel: string;
  skyPhase: MonumentSkyPhase;
  /** Past days' completed task counts rendered as subtle Alto's Odyssey horizon peaks. */
  horizonPeaks: HorizonSilhouette[];
};

function priorityToMaterial(priority: TodoPriority): 'terracotta' | 'cobalt' | 'jade' {
  if (priority === 'urgent') return 'terracotta';
  if (priority === 'low') return 'jade';
  return 'cobalt';
}

function todoCompletionDateKey(todo: Todo): string | null {
  if (!todo.completed) return null;
  if (todo.completed_at) {
    const parsed = new Date(todo.completed_at);
    if (!Number.isNaN(parsed.getTime())) {
      return toDateKey(parsed);
    }
  }
  return todo.due_date ?? null;
}

export function computeMonumentState(
  todos: Todo[],
  todayKey: string,
  structureOverride?: TaskStructureId | null,
): MonumentState {
  const structure =
    structureOverride && structureOverride in TASK_STRUCTURES_BY_ID
      ? TASK_STRUCTURES_BY_ID[structureOverride]
      : getStructureForDateKey(todayKey);

  const openCount = todos.filter((t) => !t.completed).length;

  // Partition today's completed tasks vs past days BEFORE sorting so we only
  // sort today's completions rather than the entire lifetime archive (S12).
  const todayCompleted: Todo[] = [];
  const pastByDate = new Map<string, number>();

  for (const t of todos) {
    if (!t.completed) continue;
    const dk = todoCompletionDateKey(t);
    if (!dk || dk >= todayKey) {
      todayCompleted.push(t);
    } else {
      pastByDate.set(dk, (pastByDate.get(dk) ?? 0) + 1);
    }
  }

  todayCompleted.sort((a, b) => {
    const ta = a.completed_at ?? a.updated_at ?? a.created_at;
    const tb = b.completed_at ?? b.updated_at ?? b.created_at;
    return ta.localeCompare(tb);
  });

  const tierDefs = structure.tiers;
  const pieces: MonumentPiece[] = todayCompleted.map((todo, idx) => {
    const blueprint = tierDefs[idx];
    return {
      index: idx,
      tier: blueprint ? blueprint.kind : 'lantern',
      tierLabel: blueprint ? blueprint.label : `Sky Lantern #${idx - tierDefs.length + 1}`,
      shortLabel: blueprint ? blueprint.shortLabel : `Lantern ${idx - tierDefs.length + 1}`,
      todoId: todo.id,
      todoTitle: todo.title,
      priority: todo.priority,
      materialTone: priorityToMaterial(todo.priority),
    };
  });

  const completedCount = pieces.length;
  const structuralTiersBuilt = Math.min(tierDefs.length, completedCount);
  const skyLanternsCount = Math.max(0, completedCount - tierDefs.length);

  let skyPhase: MonumentSkyPhase = 'blueprint';
  if (completedCount >= 6) skyPhase = 'twilight';
  else if (completedCount >= 4) skyPhase = 'golden';
  else if (completedCount >= 2) skyPhase = 'midday';
  else if (completedCount >= 1) skyPhase = 'dawn';

  let phaseTitle = `${structure.name} Blueprint`;
  let phaseSubtitle = `Complete your first task to build ${tierDefs[0].label.toLowerCase()}.`;
  if (completedCount >= 1 && completedCount <= tierDefs.length) {
    const currentDef = tierDefs[completedCount - 1];
    phaseTitle = currentDef.phaseTitle;
    phaseSubtitle = currentDef.phaseSubtitle;
  } else if (completedCount > tierDefs.length) {
    phaseTitle = `${structure.name} & ${skyLanternsCount} Sky ${skyLanternsCount === 1 ? 'Lantern' : 'Lanterns'}`;
    phaseSubtitle =
      'All 6 architectural tiers complete — extra accomplishments launch glowing sky lanterns.';
  }

  const nextBlueprint = tierDefs[completedCount];
  const nextBlueprintLabel = nextBlueprint
    ? `Next: ${nextBlueprint.label}`
    : `Next: Floating Sky Lantern #${skyLanternsCount + 1}`;

  const horizonPeaks: HorizonSilhouette[] = Array.from(pastByDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-5)
    .map(([dateKey, count]) => ({
      dateKey,
      completedCount: count,
      heightRatio: Math.max(0.28, Math.min(1, count / 6)),
    }));

  return {
    structure,
    pieces,
    structuralTiersBuilt,
    skyLanternsCount,
    thresholds: {
      raysUnlocked: completedCount >= 3,
      motionUnlocked: completedCount >= 5,
      crownUnlocked: completedCount >= 6,
    },
    remainingOpenCount: openCount,
    completedCount,
    phaseTitle,
    phaseSubtitle,
    nextBlueprintLabel,
    skyPhase,
    horizonPeaks,
  };
}

/* ============================================================================
 * 3. NUTRITION — LIVING BENTO PLATTER & TACTILE MACRO VESSELS
 * ============================================================================ */

export type MealCourseId = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type PlatedCourseState = {
  id: MealCourseId;
  label: string;
  entries: CalorieEntry[];
  count: number;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFats: number;
  plated: boolean;
  headlineFood: string | null;
};

export type MacroVesselStatus = 'empty' | 'building' | 'balanced' | 'over';

export type MacroVesselState = {
  id: 'protein' | 'carbs' | 'fats';
  label: string;
  vesselName: string;
  currentGrams: number;
  goalGrams: number;
  remainingGrams: number;
  /** Unclamped ratio (e.g. 1.15 means 115%). */
  rawRatio: number;
  /** Visual fill clamped 0..1. */
  fillRatio: number;
  status: MacroVesselStatus;
};

export type CulinaryTableState = {
  courses: Record<MealCourseId, PlatedCourseState>;
  platedCourseCount: number;
  totalMealsLogged: number;
  caloriesToday: number;
  calorieGoal: number;
  caloriesRemaining: number;
  calorieRatio: number;
  calorieOverBy: number;
  vessels: {
    protein: MacroVesselState;
    carbs: MacroVesselState;
    fats: MacroVesselState;
  };
  balancedVesselCount: number;
  waterCups: number;
  waterGoal: number;
  hydrated: boolean;
  tableMoodLabel: string;
  tableMoodNote: string;
};

function computeMacroVessel(
  id: 'protein' | 'carbs' | 'fats',
  label: string,
  vesselName: string,
  current: number,
  goal: number,
): MacroVesselState {
  const safeGoal = Math.max(0, Math.round(goal));
  const safeCurrent = Math.max(0, Math.round(current));
  if (safeGoal === 0) {
    return {
      id,
      label,
      vesselName,
      currentGrams: safeCurrent,
      goalGrams: 0,
      remainingGrams: 0,
      rawRatio: 0,
      fillRatio: 0,
      status: safeCurrent === 0 ? 'empty' : 'building',
    };
  }
  const rawRatio = safeCurrent / safeGoal;
  const fillRatio = Math.max(0, Math.min(1, rawRatio));
  let status: MacroVesselStatus = 'empty';
  if (safeCurrent === 0) status = 'empty';
  else if (rawRatio > 1.15) status = 'over';
  else if (rawRatio >= 0.8) status = 'balanced';
  else status = 'building';

  return {
    id,
    label,
    vesselName,
    currentGrams: safeCurrent,
    goalGrams: safeGoal,
    remainingGrams: Math.max(0, safeGoal - safeCurrent),
    rawRatio,
    fillRatio,
    status,
  };
}

export function computeCulinaryTableState(
  entries: CalorieEntry[],
  goal: CalorieGoal | null | undefined,
  waterCups: number,
  waterGoal = 8,
): CulinaryTableState {
  // Respect valid stored goals from calories.domain (500..6000 kcal, macro >= 0)
  // without silently flooring to 1200 or substituting 0 with defaults (P25).
  const goalCal =
    goal && Number.isFinite(goal.calories) && goal.calories > 0 ? Math.round(goal.calories) : 2150;
  const goalProtein =
    goal && Number.isFinite(goal.protein) && goal.protein >= 0 ? Math.round(goal.protein) : 140;
  const goalCarbs =
    goal && Number.isFinite(goal.carbs) && goal.carbs >= 0 ? Math.round(goal.carbs) : 220;
  const goalFats =
    goal && Number.isFinite(goal.fats) && goal.fats >= 0 ? Math.round(goal.fats) : 70;

  const buckets: Record<MealCourseId, CalorieEntry[]> = {
    breakfast: [],
    lunch: [],
    dinner: [],
    snack: [],
  };

  let caloriesToday = 0;
  let proteinToday = 0;
  let carbsToday = 0;
  let fatsToday = 0;

  for (const e of entries) {
    const key: MealCourseId = e.meal_type in buckets ? e.meal_type : 'snack';
    buckets[key].push(e);
    caloriesToday += e.calories;
    proteinToday += e.protein;
    carbsToday += e.carbs;
    fatsToday += e.fats;
  }

  caloriesToday = Math.round(caloriesToday);
  proteinToday = Math.round(proteinToday);
  carbsToday = Math.round(carbsToday);
  fatsToday = Math.round(fatsToday);

  const buildCourse = (id: MealCourseId, label: string): PlatedCourseState => {
    const list = buckets[id];
    return {
      id,
      label,
      entries: list,
      count: list.length,
      totalCalories: Math.round(list.reduce((s, r) => s + r.calories, 0)),
      totalProtein: Math.round(list.reduce((s, r) => s + r.protein, 0)),
      totalCarbs: Math.round(list.reduce((s, r) => s + r.carbs, 0)),
      totalFats: Math.round(list.reduce((s, r) => s + r.fats, 0)),
      plated: list.length > 0,
      headlineFood: list[0]?.food_name ?? null,
    };
  };

  const courses: Record<MealCourseId, PlatedCourseState> = {
    breakfast: buildCourse('breakfast', 'Breakfast'),
    lunch: buildCourse('lunch', 'Lunch'),
    dinner: buildCourse('dinner', 'Dinner'),
    snack: buildCourse('snack', 'Snacks'),
  };

  const platedCourseCount = Object.values(courses).filter((c) => c.plated).length;
  const vessels = {
    protein: computeMacroVessel(
      'protein',
      'Protein',
      'Terracotta Amphora',
      proteinToday,
      goalProtein,
    ),
    carbs: computeMacroVessel('carbs', 'Carbs', 'Golden Grain Jar', carbsToday, goalCarbs),
    fats: computeMacroVessel('fats', 'Healthy Fats', 'Cobalt Oil Cruet', fatsToday, goalFats),
  };

  const balancedVesselCount = Object.values(vessels).filter((v) => v.status === 'balanced').length;
  const hydrated = waterCups >= waterGoal;
  const calorieRatio = Math.max(0, Math.min(1, caloriesToday / goalCal));
  const caloriesRemaining = Math.max(0, goalCal - caloriesToday);
  const calorieOverBy = Math.max(0, caloriesToday - goalCal);

  let tableMoodLabel = 'FRESH TABLE SET';
  let tableMoodNote =
    'Tap an empty stoneware dish or preset below — every meal plates onto your bento and fills your macro vessels.';
  if (entries.length > 0 || waterCups > 0) {
    if (balancedVesselCount === 3 && hydrated) {
      tableMoodLabel = 'HARMONIOUS FEAST';
      tableMoodNote =
        'Every macro vessel is balanced and your hydration carafe is full. Pure culinary equilibrium.';
    } else if (balancedVesselCount >= 2) {
      tableMoodLabel = 'BALANCED NOURISHMENT';
      tableMoodNote = `${balancedVesselCount}/3 macro vessels in the sweet spot across ${platedCourseCount} plated ${platedCourseCount === 1 ? 'course' : 'courses'}.`;
    } else if (entries.length > 0) {
      tableMoodLabel = `${platedCourseCount} OF 4 COURSES PLATED`;
      tableMoodNote = `${caloriesRemaining > 0 ? `${caloriesRemaining} kcal remaining` : `${calorieOverBy} kcal above target`} — watch the three vessels rise with every meal.`;
    } else {
      tableMoodLabel = 'FRESHLY HYDRATED';
      tableMoodNote = `${waterCups * 250} ml poured so far — log your first meal to plate the bento tray.`;
    }
  }

  return {
    courses,
    platedCourseCount,
    totalMealsLogged: entries.length,
    caloriesToday,
    calorieGoal: goalCal,
    caloriesRemaining,
    calorieRatio,
    calorieOverBy,
    vessels,
    balancedVesselCount,
    waterCups,
    waterGoal,
    hydrated,
    tableMoodLabel,
    tableMoodNote,
  };
}

/* ============================================================================
 * 4. ARCHITECTURAL ALMANAC (HABITS) & BOTANICAL CONSERVATORY (TASKS) RE-EXPORTS
 * ============================================================================ */

export {
  ALL_MONUMENTS,
  CALENDAR_MONUMENTS,
  FESTIVAL_MONUMENTS,
  MONUMENTS_BY_ID,
  getCalendarMonumentForDay,
  type CalendarMonumentId,
  type MonumentId,
  type MonumentMeta,
  type MonumentSilhouetteKind,
} from './almanacCatalog';

export {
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
  type AlmanacCollectionEntry,
  type AlmanacCollectionSummary,
  type AlmanacSkyPhase,
  type DailyHabitRatioResult,
  type EarnedFestivalYearsInput,
  type EmbellishmentResult,
  type HabitCompletionEntry,
  type MonumentStampRecord,
  type ResolvedMonumentForDate,
  type TodayAlmanacState,
} from './almanacEngine';

export {
  ALL_FESTIVAL_IDS,
  getActiveFestivalsForDate,
  getUpcomingFestivals,
  type ActiveFestivalMatch,
  type FestivalId,
  type FestivalOccurrence,
  type UpcomingFestival,
} from './festivalCalendar';

export {
  CULTIVAR_META,
  CYCLE_1_DISCOVERY_ORDER,
  PLANT_SPECIES_BY_ID as BOTANICAL_SPECIES_BY_ID,
  PLANT_SPECIES_LIST as BOTANICAL_SPECIES_LIST,
  getCultivarTierForCycle,
  getSpeciesForPlantNumber,
  resolveCultivarPalette,
  type CultivarMeta,
  type CultivarPalette,
  type CultivarTier,
  type PlantSpeciesId as BotanicalSpeciesId,
  type PlantSpeciesMeta as BotanicalSpeciesMeta,
  type PlantWing,
  type PotTone,
  type VesselShape,
} from './botanicalCatalog';

export {
  TASKS_PER_PLANT,
  TOTAL_SPECIES_COUNT,
  computeTaskConservatoryState,
  describeBotanicalStage,
  type ActivePlantProgress,
  type BotanicalStageDescription,
  type CompletedSpecimenRecord,
  type TaskConservatoryState,
} from './taskConservatory';
