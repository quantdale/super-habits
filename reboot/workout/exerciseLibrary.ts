import type { WorkoutModality } from '@/core/db/types';
import {
  BODY_PART_FILTERS,
  DIFFICULTY_FILTERS,
  EQUIPMENT_FILTER_GROUPS,
  MUSCLE_LABELS,
  STYLE_FILTERS,
  type BodyPartCategory,
  type EquipmentCategory,
  type ExerciseCameraPreset,
  type ExerciseDemoEntry,
  type ExerciseDifficulty,
  type MovementAnimId,
  type MovementPattern,
  type MuscleZoneId,
  type TrainingStyle,
} from '@/reboot/workout/exerciseTypes';
import { CHEST_EXERCISES } from '@/reboot/workout/catalog/chest';
import { BACK_EXERCISES } from '@/reboot/workout/catalog/back';
import { SHOULDER_EXERCISES } from '@/reboot/workout/catalog/shoulders';
import { ARM_EXERCISES } from '@/reboot/workout/catalog/arms';
import { LEG_EXERCISES } from '@/reboot/workout/catalog/legs';
import { CORE_EXERCISES } from '@/reboot/workout/catalog/core';
import { CARDIO_EXERCISES } from '@/reboot/workout/catalog/cardio';
import { MOBILITY_EXERCISES } from '@/reboot/workout/catalog/mobility';
import { EXPANDED_EXERCISES } from '@/reboot/workout/catalog/expanded';
import { EXPANDED_EXERCISES_2 } from '@/reboot/workout/catalog/expanded2';
import { EXPANDED_EXERCISES_3 } from '@/reboot/workout/catalog/expanded3';
import { ATHLETIC_RACKET_EXERCISES } from '@/reboot/workout/catalog/athleticRacket';

export {
  BODY_PART_FILTERS,
  DIFFICULTY_FILTERS,
  EQUIPMENT_FILTER_GROUPS,
  MUSCLE_LABELS,
  STYLE_FILTERS,
  type BodyPartCategory,
  type EquipmentCategory,
  type ExerciseCameraPreset,
  type ExerciseDemoEntry,
  type ExerciseDifficulty,
  type MovementAnimId,
  type MovementPattern,
  type MuscleZoneId,
  type TrainingStyle,
};

/**
 * Every exercise, from the lists in `catalog/`.
 */
export const EXERCISE_LIBRARY: readonly ExerciseDemoEntry[] = [
  ...CHEST_EXERCISES,
  ...BACK_EXERCISES,
  ...SHOULDER_EXERCISES,
  ...ARM_EXERCISES,
  ...LEG_EXERCISES,
  ...CORE_EXERCISES,
  ...CARDIO_EXERCISES,
  ...MOBILITY_EXERCISES,
  ...EXPANDED_EXERCISES,
  ...EXPANDED_EXERCISES_2,
  ...EXPANDED_EXERCISES_3,
  ...ATHLETIC_RACKET_EXERCISES,
];

const BY_ID = new Map(EXERCISE_LIBRARY.map((e) => [e.id, e]));

function normalizeQuery(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildSearchIndex() {
  const byName = new Map<string, ExerciseDemoEntry>();
  const byAlias = new Map<string, ExerciseDemoEntry>();
  const addOnce = (map: Map<string, ExerciseDemoEntry>, key: string, item: ExerciseDemoEntry) => {
    if (!map.has(key)) map.set(key, item);
  };
  const rows = EXERCISE_LIBRARY.map((item) => {
    const names = [item.name, ...item.aliases].map(normalizeQuery);
    addOnce(byName, normalizeQuery(item.id), item);
    addOnce(byName, names[0], item);
    for (const alias of names.slice(1)) addOnce(byAlias, alias, item);
    const muscles = [...item.primaryMuscles, ...item.secondaryMuscles];
    return {
      item,
      names,
      tokens: new Set(names.flatMap((n) => n.split(' ')).filter((w) => w.length > 1)),
      haystack: normalizeQuery(
        `${item.name} ${item.aliases.join(' ')} ${(item.tags ?? []).join(' ')} ${item.bodyPart} ${item.equipment} ${item.trainingStyle} ${item.movementPattern} ${muscles.map((m) => `${m} ${MUSCLE_LABELS[m]}`).join(' ')}`,
      ),
    };
  });
  return { byName, byAlias, rows };
}

let searchIndex: ReturnType<typeof buildSearchIndex> | undefined;

/** Names and search text of the whole library, prepared once on first use. */
function getSearchIndex() {
  return (searchIndex ??= buildSearchIndex());
}

export function getExerciseDemoById(id: string): ExerciseDemoEntry | null {
  return BY_ID.get(id) ?? null;
}

/** Generic movement/anatomy words that should not match an unrelated exercise alone. */
const GENERIC_EXERCISE_TOKENS = new Set([
  'left',
  'right',
  'single',
  'double',
  'arm',
  'leg',
  'body',
  'full',
  'upper',
  'lower',
  'weighted',
  'machine',
  'cable',
  'dumbbell',
  'barbell',
  'kettlebell',
  'band',
  'stretch',
  'rotation',
  'hold',
  'raise',
  'raises',
  'press',
  'curl',
  'row',
  'march',
  'walk',
  'flow',
  'seated',
  'standing',
  'floor',
  'bench',
  'wall',
  'incline',
  'decline',
]);

/**
 * Resolves a recognized exercise name (e.g. "Flat Chest Press", "Incline Dumbbell Press",
 * "Weighted Chin-Ups", "Barbell Back Squat", "DB Row") to its matching ExerciseDemoEntry,
 * or returns `null` when the name is unrecognized (P15: never show Barbell Bench Press
 * for "Swimming" or "CustomXYZ").
 */
export function findExerciseDemoByName(name: string): ExerciseDemoEntry | null {
  const q = normalizeQuery(name);
  if (!q) return null;

  // 1. Exact id or name anywhere in the library, then exact alias
  const index = getSearchIndex();
  const exact = index.byName.get(q) ?? index.byAlias.get(q);
  if (exact) return exact;

  // 2. Substring match on canonical name or alias (prefer longest match)
  let bestSub: { item: ExerciseDemoEntry; score: number } | null = null;
  for (const { item, names } of index.rows) {
    for (const cand of names) {
      if (cand.length >= 4 && (q.includes(cand) || cand.includes(q))) {
        const score = Math.min(q.length, cand.length) * 2 - Math.abs(q.length - cand.length) * 0.2;
        if (!bestSub || score > bestSub.score) {
          bestSub = { item, score };
        }
      }
    }
  }
  if (bestSub && bestSub.score >= 5) {
    return bestSub.item;
  }

  // 3. Token overlap scoring against canonical name + aliases only.
  // Require >= 1 distinctive non-generic movement token.
  const qTokens = q.split(' ').filter((w) => w.length > 1);
  if (qTokens.length === 0) return null;
  const qTokenSet = new Set(qTokens);
  let bestToken: {
    item: ExerciseDemoEntry;
    score: number;
    matchedCount: number;
    distinctive: boolean;
  } | null = null;

  for (const { item, tokens: nameTokens } of index.rows) {
    let score = 0;
    let matchedCount = 0;
    let distinctive = false;
    for (const t of qTokenSet) {
      const singular = t.endsWith('s') && t.length > 3 ? t.slice(0, -1) : null;
      if (nameTokens.has(t) || (singular && nameTokens.has(singular))) {
        const isGeneric =
          GENERIC_EXERCISE_TOKENS.has(t) ||
          (singular ? GENERIC_EXERCISE_TOKENS.has(singular) : false);
        score += isGeneric ? 2 : 4;
        matchedCount += 1;
        if (!isGeneric) distinctive = true;
      }
    }
    const qualifies =
      distinctive &&
      matchedCount >= 1 &&
      (qTokenSet.size === 1 || matchedCount >= 2 || score >= 4) &&
      matchedCount / qTokenSet.size >= 0.4;
    if (qualifies && (!bestToken || score > bestToken.score)) {
      bestToken = { item, score, matchedCount, distinctive };
    }
  }

  return bestToken?.item ?? null;
}

/**
 * Backwards-compatible resolver that returns the closest library entry (or
 * the default first entry when unmatched). UI surfaces that display form cues
 * should prefer `findExerciseDemoByName` so unrecognized custom movements do
 * not receive unrelated coaching instructions.
 */
export function resolveExerciseDemoByName(name: string): ExerciseDemoEntry {
  return findExerciseDemoByName(name) ?? EXERCISE_LIBRARY[0];
}

/** Infer a sensible default workout modality from an exercise name (P14). */
export function inferExerciseModality(name: string): WorkoutModality {
  const q = normalizeQuery(name);
  if (
    /\b(plank|hold|stretch|mobility|yoga|hang|wall sit|jump rope|run|running|jog|sprint|row erg|bike|cycling|swim|swimming|walk|walking|skierg)\b/.test(
      q,
    )
  ) {
    return 'timed';
  }
  const matched = findExerciseDemoByName(name);
  if (matched) {
    if (matched.isHold || matched.bodyPart === 'cardio' || matched.bodyPart === 'mobility') {
      return 'timed';
    }
    if (
      matched.equipment === 'bodyweight' ||
      matched.equipment === 'pull-up bar' ||
      matched.equipment === 'dip bars' ||
      matched.equipment === 'rings'
    ) {
      return 'bodyweight';
    }
  }
  if (
    /\b(push ups?|pushups?|pull ups?|pullups?|chin ups?|chinups?|burpees?|crunch(?:es)?|sit ups?|situps?|dips?|glute bridges?|mountain climbers?|bodyweight)\b/.test(
      q,
    )
  ) {
    return 'bodyweight';
  }
  return 'weighted_strength';
}

export type ExerciseFilterOptions = {
  query?: string;
  bodyPart?: 'all' | BodyPartCategory;
  equipmentGroup?: 'all' | EquipmentCategory | 'bars' | 'functional';
  difficulty?: 'All' | ExerciseDifficulty;
  trainingStyle?: 'All' | TrainingStyle;
};

export function filterExerciseLibrary(options: ExerciseFilterOptions): ExerciseDemoEntry[] {
  const q = normalizeQuery(options.query ?? '');
  const bp = options.bodyPart ?? 'all';
  const eqGroup = options.equipmentGroup ?? 'all';
  const diff = options.difficulty ?? 'All';
  const style = options.trainingStyle ?? 'All';

  const groupDef =
    eqGroup !== 'all' ? EQUIPMENT_FILTER_GROUPS.find((g) => g.id === eqGroup) : undefined;
  const eqAllowed = groupDef?.matches ? new Set(groupDef.matches) : null;

  const words = q.split(' ');
  const matches = getSearchIndex().rows.filter(({ item, haystack }) => {
    if (bp !== 'all' && item.bodyPart !== bp) return false;
    if (eqGroup !== 'all') {
      if (eqAllowed) {
        if (!eqAllowed.has(item.equipment)) return false;
      } else if (item.equipment !== eqGroup) {
        return false;
      }
    }
    if (diff !== 'All' && item.difficulty !== diff) return false;
    if (style !== 'All' && item.trainingStyle !== style) return false;
    if (!q) return true;
    return words.every((token) => haystack.includes(token));
  });
  return matches.map(({ item }) => item);
}

/**
 * Returns biomechanically related exercises (same primary muscle / movement pattern)
 * for instant progression, regression, or equipment-swap exploration.
 */
export function getRelatedExercises(exercise: ExerciseDemoEntry, limit = 4): ExerciseDemoEntry[] {
  const primarySet = new Set(exercise.primaryMuscles);
  const scored: { item: ExerciseDemoEntry; score: number }[] = [];

  for (const item of EXERCISE_LIBRARY) {
    if (item.id === exercise.id) continue;
    let score = 0;
    if (item.bodyPart === exercise.bodyPart) score += 3;
    if (item.movementPattern === exercise.movementPattern) score += 4;
    for (const m of item.primaryMuscles) {
      if (primarySet.has(m)) score += 3;
    }
    // Slight diversity bonus for different equipment so swaps are immediately useful
    if (item.equipment !== exercise.equipment) score += 1.5;
    if (score > 0) scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.item);
}
