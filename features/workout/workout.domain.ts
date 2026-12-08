import { parseNumericInput } from '@/lib/numericInput';
import type { RoutineWithExercises, WorkoutLog } from './types';
import type { ActivityDay, HeatmapDay } from '@/features/shared/activityTypes';
import type {
  BodyWeightEntry,
  WorkoutEffortScale,
  WorkoutModality,
  WorkoutPlanKind,
  WorkoutProgressionMode,
  WorkoutWeightUnit,
} from '@/core/db/types';
import {
  buildDateRangeOldestFirst,
  buildDateRangeTodayFirst,
  dateKeyToLocalDate,
  diffLocalDays,
  timestampToLocalDateKey,
  toDateKey,
} from '@/lib/time';

/**
 * Build ActivityDay array from workout logs.
 * A day is "active" if at least one session was logged.
 */
export function buildWorkoutActivityDays(logs: WorkoutLog[], days: number = 364): ActivityDay[] {
  const set = new Set<string>();
  for (const log of logs) {
    set.add(timestampToLocalDateKey(log.completed_at));
  }
  return buildDateRangeTodayFirst(days).map((dateKey) => ({
    dateKey,
    active: set.has(dateKey),
  }));
}

export function buildWorkoutHeatmapDays(logs: WorkoutLog[], days: number = 364): HeatmapDay[] {
  const map = new Map<string, number>();
  for (const log of logs) {
    const key = timestampToLocalDateKey(log.completed_at);
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return buildDateRangeOldestFirst(days).map((dateKey) => ({
    dateKey,
    value: Math.min(3, map.get(dateKey) ?? 0),
  }));
}

/** Consecutive days with a workout, counting backward from today (heatmap days oldest → newest). */
export function computeWorkoutStreakFromHeatmapDays(heatmapDays: HeatmapDay[]): number {
  if (heatmapDays.length === 0) return 0;
  let streak = 0;
  for (let i = heatmapDays.length - 1; i >= 0; i--) {
    if (heatmapDays[i].value > 0) streak++;
    else break;
  }
  return streak;
}

/**
 * Format seconds into MM:SS display string.
 * e.g. 90 → "1:30", 45 → "0:45"
 */
export function formatWorkoutTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Compact relative label for a routine's last performance:
 * Today / Yesterday / "N days ago" / short date (year added once it is stale
 * enough to be ambiguous). Returns null for unparseable input.
 */
export function formatLastPerformedLabel(iso: string, now: Date = new Date()): string | null {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return null;
  // Calendar-day gap via `lib/time`, not fixed-millisecond subtraction: the two
  // endpoints are local midnights that can be 23/25 hours apart.
  const dayGap = diffLocalDays(toDateKey(then), toDateKey(now));
  if (dayGap <= 0) return 'Today';
  if (dayGap === 1) return 'Yesterday';
  if (dayGap < 30) return `${dayGap} days ago`;
  const options: Intl.DateTimeFormatOptions =
    then.getFullYear() === now.getFullYear()
      ? { month: 'short', day: 'numeric' }
      : { month: 'short', day: 'numeric', year: 'numeric' };
  return then.toLocaleDateString('en', options);
}

/**
 * Build the flat sequence of timer phases for a session.
 * Returns an ordered array that the session screen steps through.
 * Rest policy (Option A): `rest_seconds === 0` is intentional zero rest —
 * no rest phase is emitted, so the sets run back-to-back. Per-set values are
 * authoritative; no default is inherited here.
 */
export type TimerPhase = {
  exerciseName: string;
  exerciseIndex: number;
  setNumber: number;
  totalSets: number;
  phase: 'active' | 'rest';
  durationSeconds: number;
  catalogExerciseId?: string | null;
  modality?: WorkoutModality;
  unilateral?: boolean;
  supportsExternalLoad?: boolean;
  supersetGroup?: string | null;
  targetRepsMin?: number | null;
  targetRepsMax?: number | null;
  targetLoad?: number | null;
  targetDurationSeconds?: number | null;
  targetDistance?: number | null;
  targetPace?: number | null;
};

/**
 * Deep-clone a stored routine snapshot so recovery never hands out the live
 * template object. The snapshot came from our own serializer, so a failure here
 * means the stored payload is corrupt; report that as a recovery error rather
 * than leaking a raw `SyntaxError` out of the caller's render path.
 */
function cloneRoutineSnapshot(snapshot: RoutineWithExercises): RoutineWithExercises {
  try {
    return JSON.parse(JSON.stringify(snapshot)) as RoutineWithExercises;
  } catch {
    throw new Error(
      'This workout stored an unreadable exercise structure. Keep this record or explicitly discard it.',
    );
  }
}

/** Recover from performed identity, never the current editable template. */
export function getPendingWorkoutRoutine(state: {
  routineSnapshot?: RoutineWithExercises;
}): RoutineWithExercises {
  if (!state.routineSnapshot) {
    throw new Error(
      'This older finished workout did not store its exercise structure. Your entered values are kept, but recovery cannot safely assign them to the current routine. Keep this record or explicitly discard it.',
    );
  }
  return cloneRoutineSnapshot(state.routineSnapshot);
}

/** Active drafts also retain positional measurements against performed identity. */
export function getDraftWorkoutRoutine(state: {
  routineSnapshot?: RoutineWithExercises;
}): RoutineWithExercises {
  if (!state.routineSnapshot) {
    throw new Error(
      'This older workout draft did not store its exercise structure. Your entered values are kept, but cannot safely be assigned to the current routine. Keep this draft or explicitly discard it.',
    );
  }
  return cloneRoutineSnapshot(state.routineSnapshot);
}

/** One mapping shared by live entry and immutable pending-save recovery. */
export function buildSessionExerciseInputs(
  routine: RoutineWithExercises,
): Parameters<typeof buildTimerSequence>[0] {
  return routine.exercises.map((exercise) => {
    const legacy = !exercise.catalog_exercise_id;
    return {
      name: exercise.name,
      ...(legacy
        ? {}
        : {
            catalog_exercise_id: exercise.catalog_exercise_id,
            modality: exercise.modality ?? 'timed',
            unilateral: exercise.unilateral === 1,
            supports_external_load:
              exercise.supports_external_load === undefined
                ? exercise.modality === 'weighted_strength'
                : exercise.supports_external_load === 1,
          }),
      ...(exercise.superset_group !== undefined ? { superset_group: exercise.superset_group } : {}),
      sets: exercise.sets.map((set) => ({
        set_number: set.set_number,
        active_seconds: set.active_seconds,
        rest_seconds: set.rest_seconds,
        target_reps_min: set.target_reps_min,
        target_reps_max: set.target_reps_max,
        target_load: set.target_load,
        target_duration_seconds: set.target_duration_seconds,
        target_distance: set.target_distance,
        target_pace: set.target_pace,
      })),
    };
  });
}

export function buildTimerSequence(
  exercises: {
    name: string;
    modality?: WorkoutModality;
    catalog_exercise_id?: string | null;
    unilateral?: boolean;
    supports_external_load?: boolean;
    superset_group?: string | null;
    sets: {
      set_number: number;
      active_seconds: number;
      rest_seconds: number;
      target_reps_min?: number | null;
      target_reps_max?: number | null;
      target_load?: number | null;
      target_duration_seconds?: number | null;
      target_distance?: number | null;
      target_pace?: number | null;
    }[];
  }[],
): TimerPhase[] {
  const sequence: TimerPhase[] = [];

  exercises.forEach((exercise, exIndex) => {
    exercise.sets.forEach((set, setIndex) => {
      const isFinalSetOfExercise = setIndex === exercise.sets.length - 1;
      sequence.push({
        exerciseName: exercise.name,
        exerciseIndex: exIndex,
        setNumber: set.set_number,
        totalSets: exercise.sets.length,
        phase: 'active',
        durationSeconds:
          (exercise.modality === 'timed' || exercise.modality === 'cardio') &&
          set.target_duration_seconds != null
            ? set.target_duration_seconds
            : set.active_seconds,
        ...(exercise.catalog_exercise_id !== undefined
          ? { catalogExerciseId: exercise.catalog_exercise_id }
          : {}),
        ...(exercise.modality ? { modality: exercise.modality } : {}),
        ...(exercise.unilateral !== undefined ? { unilateral: exercise.unilateral } : {}),
        ...(exercise.supports_external_load !== undefined
          ? { supportsExternalLoad: exercise.supports_external_load }
          : {}),
        ...(exercise.superset_group !== undefined
          ? { supersetGroup: exercise.superset_group }
          : {}),
        ...(set.target_reps_min !== undefined ? { targetRepsMin: set.target_reps_min } : {}),
        ...(set.target_reps_max !== undefined ? { targetRepsMax: set.target_reps_max } : {}),
        ...(set.target_load !== undefined ? { targetLoad: set.target_load } : {}),
        ...(set.target_duration_seconds !== undefined
          ? { targetDurationSeconds: set.target_duration_seconds }
          : {}),
        ...(set.target_distance !== undefined ? { targetDistance: set.target_distance } : {}),
        ...(set.target_pace !== undefined ? { targetPace: set.target_pace } : {}),
      });
      const nextExercise = exercises[exIndex + 1];
      // Last-set detection is positional: `deleteSet` soft-deletes without
      // renumbering, so set numbers can be non-contiguous (e.g. [1, 3]) and
      // `set_number === sets.length` wrongly reports "not the last set",
      // appending a trailing rest at session end and breaking superset flow.
      const staysInsideSuperset =
        isFinalSetOfExercise &&
        Boolean(exercise.superset_group) &&
        nextExercise?.superset_group === exercise.superset_group;
      const isLastSet = exIndex === exercises.length - 1 && isFinalSetOfExercise;
      // Zero rest is intentional no-rest: emit no phase so sets run back-to-back.
      if (!isLastSet && !staysInsideSuperset && set.rest_seconds > 0) {
        sequence.push({
          exerciseName: exercise.name,
          exerciseIndex: exIndex,
          setNumber: set.set_number,
          totalSets: exercise.sets.length,
          phase: 'rest',
          durationSeconds: set.rest_seconds,
          ...(exercise.catalog_exercise_id !== undefined
            ? { catalogExerciseId: exercise.catalog_exercise_id }
            : {}),
          ...(exercise.modality ? { modality: exercise.modality } : {}),
          ...(exercise.unilateral !== undefined ? { unilateral: exercise.unilateral } : {}),
          ...(exercise.supports_external_load !== undefined
            ? { supportsExternalLoad: exercise.supports_external_load }
            : {}),
          ...(exercise.superset_group !== undefined
            ? { supersetGroup: exercise.superset_group }
            : {}),
        });
      }
    });
  });

  return sequence;
}

// --- Personal records ---

/** A single weighted set performed in a session (weight in the user's unit).
 * weight/reps are null when they were not recorded — unknown, never zero. */
export type LoggedSet = {
  exerciseName: string;
  /** Durable identity when the set came from a catalog-backed exercise. */
  catalogExerciseId?: string | null;
  modality?: WorkoutModality;
  weight: number | null;
  /** Unit the weight was recorded in. Null/absent = legacy kg rows (and
   * weightless sets, which keep no unit — unknown, never fabricated). */
  weightUnit?: WorkoutWeightUnit | null;
  reps: number | null;
  durationSeconds?: number | null;
  distance?: number | null;
};

/** Per-set weights predate per-set units: a null/absent unit is the legacy
 * kg world (#182 stamps real units going forward). */
export function resolveWeightUnit(unit: WorkoutWeightUnit | null | undefined): WorkoutWeightUnit {
  return unit ?? 'kg';
}

/** Resolve the user's training weight display unit from preferences, falling back
 * to a configured body-weight goal unit and finally kg for legacy payloads. */
export function resolveTrainingWeightUnit(
  preferences?: {
    trainingWeightUnit?: WorkoutWeightUnit | null;
    goalWeight?: { unit: WorkoutWeightUnit } | null;
  } | null,
): WorkoutWeightUnit {
  return resolveWeightUnit(preferences?.trainingWeightUnit ?? preferences?.goalWeight?.unit);
}

/** Convert a recorded set weight into one comparison/display unit so mixed
 * kg/lb history is never compared or summed raw. */
function setWeightInUnit(
  set: { weight: number; weightUnit?: WorkoutWeightUnit | null },
  unit: WorkoutWeightUnit,
): number {
  return convertWeight(set.weight, resolveWeightUnit(set.weightUnit), unit);
}

/** Epley is intentionally limited to ordinary strength-set rep counts. */
export const E1RM_MAX_REPS = 12;

/** A positive weighted/bodyweight-added-load set, whether or not it is
 * eligible for estimated 1RM math. */
export type ValidPerformanceSet = LoggedSet & { weight: number; reps: number };

/** Best lifts found for one exercise across a set history. */
export type PersonalRecord = {
  /** Stable catalog identity when present, otherwise normalized legacy name. */
  exerciseKey: string;
  exerciseName: string;
  /** Best Epley estimated 1RM across all sets. */
  bestEstimated1RM: number;
  /** The set that produced bestEstimated1RM. */
  best1RMSet: LoggedSet | null;
  /** Heaviest single set (top set) regardless of reps. */
  bestTopSetWeight: number;
  bestTopSet: ValidPerformanceSet | null;
  /** Highest-rep set at the heaviest matching load. */
  bestRepSet: ValidPerformanceSet | null;
  /** Timed-performance records are kept separate from load records. */
  bestTimedDurationSeconds: number;
  bestTimedSet: LoggedSet | null;
  /** Cardio distance is a separate unit from duration and load. */
  bestCardioDistance: number;
  bestCardioSet: LoggedSet | null;
};

/**
 * Epley estimated one-rep max: weight * (1 + reps / 30).
 * A single rep estimates to the weight itself; invalid input returns 0.
 */
export function estimate1RM(weight: number, reps: number): number {
  if (!Number.isFinite(weight) || !Number.isFinite(reps)) return 0;
  if (weight <= 0 || reps <= 0) return 0;
  // Epley becomes noisy and deceptive at very high reps; keep PRs useful for
  // normal strength work and leave endurance/timed metrics to their own views.
  if (reps > E1RM_MAX_REPS) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

/** A LoggedSet whose weight/reps are recorded and valid for 1RM math. */
export type ValidLoggedSet = LoggedSet & { weight: number; reps: number };

/** True when both values are recorded, finite, and positive — null means
 * "not recorded" and is never treated as a zero measurement. */
export function isValidLoggedSet(set: LoggedSet): set is ValidLoggedSet {
  return (
    set.weight !== null &&
    set.reps !== null &&
    Number.isFinite(set.weight) &&
    Number.isFinite(set.reps) &&
    set.weight > 0 &&
    set.reps > 0 &&
    set.reps <= E1RM_MAX_REPS
  );
}

function isValidPerformanceSet(set: LoggedSet): set is ValidPerformanceSet {
  return (
    set.weight !== null &&
    set.reps !== null &&
    Number.isFinite(set.weight) &&
    Number.isFinite(set.reps) &&
    set.weight > 0 &&
    set.reps > 0
  );
}

export function exerciseHistoryKey(
  set: Pick<LoggedSet, 'exerciseName' | 'catalogExerciseId'>,
): string {
  return set.catalogExerciseId
    ? `catalog:${set.catalogExerciseId}`
    : `name:${set.exerciseName.trim().toLocaleLowerCase()}`;
}

/** Prefer higher estimated 1RM; break ties by heavier weight, then more reps. */
function isFirstSetBetter(a: ValidLoggedSet, b: ValidLoggedSet): boolean {
  const a1rm = estimate1RM(a.weight, a.reps);
  const b1rm = estimate1RM(b.weight, b.reps);
  if (a1rm !== b1rm) return a1rm > b1rm;
  if (a.weight !== b.weight) return a.weight > b.weight;
  return a.reps > b.reps;
}

/**
 * Compute personal records per exercise from a flat set history.
 * Sets without recorded weight/reps (null) are skipped; exercises with no
 * valid weighted sets are omitted.
 */
export function computePersonalRecords(
  sets: LoggedSet[],
  unit: WorkoutWeightUnit = 'kg',
): PersonalRecord[] {
  const byExercise = new Map<string, LoggedSet[]>();
  for (const set of sets) {
    const isTimed = set.modality === 'timed' || set.modality === 'cardio';
    if (!isTimed && !isValidPerformanceSet(set)) continue;
    if (isTimed && (!Number.isFinite(set.durationSeconds) || (set.durationSeconds ?? 0) <= 0)) {
      continue;
    }
    const key = exerciseHistoryKey(set);
    const list = byExercise.get(key) ?? [];
    list.push(set);
    byExercise.set(key, list);
  }

  const records: PersonalRecord[] = [];
  for (const [exerciseKey, exerciseSets] of byExercise) {
    const displayName = exerciseSets[exerciseSets.length - 1]?.exerciseName ?? '';
    const weightedSets = exerciseSets.filter(isValidPerformanceSet);
    const timedSets = exerciseSets.filter(
      (set) =>
        (set.modality === 'timed' || set.modality === 'cardio') &&
        Number.isFinite(set.durationSeconds) &&
        (set.durationSeconds ?? 0) > 0,
    );
    const cardioSets = exerciseSets.filter(
      (set) =>
        set.modality === 'cardio' && Number.isFinite(set.distance) && (set.distance ?? 0) > 0,
    );
    let best1RMSet: ValidLoggedSet | null = null;
    let best1RMNorm: ValidLoggedSet | null = null;
    let bestTopSet: ValidPerformanceSet | null = null;
    let bestTopNorm: ValidPerformanceSet | null = null;
    let bestRepSet: ValidPerformanceSet | null = null;
    let bestRepNorm: ValidPerformanceSet | null = null;
    for (const set of weightedSets) {
      // Load comparisons run in ONE display unit: raw kg/lb numbers never
      // race each other (a 100 lb set is not heavier than an 80 kg PR).
      const norm: ValidPerformanceSet = { ...set, weight: setWeightInUnit(set, unit) };
      if (isValidLoggedSet(norm) && (!best1RMNorm || isFirstSetBetter(norm, best1RMNorm))) {
        best1RMSet = set;
        best1RMNorm = norm;
      }
      if (!bestTopNorm || norm.weight > bestTopNorm.weight) {
        bestTopSet = set;
        bestTopNorm = norm;
      }
      if (
        !bestRepNorm ||
        norm.reps > bestRepNorm.reps ||
        (norm.reps === bestRepNorm.reps && norm.weight > bestRepNorm.weight)
      ) {
        bestRepSet = set;
        bestRepNorm = norm;
      }
    }
    const bestTimedSet = timedSets.reduce<LoggedSet | null>(
      (best, set) =>
        !best || (set.durationSeconds ?? 0) > (best.durationSeconds ?? 0) ? set : best,
      null,
    );
    const bestCardioSet = cardioSets.reduce<LoggedSet | null>(
      (best, set) => (!best || (set.distance ?? 0) > (best.distance ?? 0) ? set : best),
      null,
    );
    records.push({
      exerciseKey,
      exerciseName: displayName,
      bestEstimated1RM: best1RMNorm ? estimate1RM(best1RMNorm.weight, best1RMNorm.reps) : 0,
      best1RMSet,
      bestTopSetWeight: bestTopNorm?.weight ?? 0,
      bestTopSet,
      bestRepSet,
      bestTimedDurationSeconds: bestTimedSet?.durationSeconds ?? 0,
      bestTimedSet,
      bestCardioDistance: bestCardioSet?.distance ?? 0,
      bestCardioSet,
    });
  }
  records.sort((a, b) => a.exerciseName.localeCompare(b.exerciseName));
  return records;
}

/**
 * Return exercise names where the current session beats the historical best
 * estimated 1RM (strictly). Exercises with no history count as new records
 * when the session has at least one valid weighted set.
 */
export function findNewPersonalRecords(
  sessionSets: LoggedSet[],
  historySets: LoggedSet[],
  unit: WorkoutWeightUnit = 'kg',
): string[] {
  const historyBest = new Map<string, number>();
  const historyBestByName = new Map<string, number>();
  for (const record of computePersonalRecords(historySets, unit)) {
    historyBest.set(record.exerciseKey, record.bestEstimated1RM);
    historyBestByName.set(record.exerciseName.trim().toLocaleLowerCase(), record.bestEstimated1RM);
  }

  const names: string[] = [];
  for (const record of computePersonalRecords(sessionSets, unit)) {
    const prior =
      historyBest.get(record.exerciseKey) ??
      historyBestByName.get(record.exerciseName.trim().toLocaleLowerCase());
    if (prior === undefined || record.bestEstimated1RM > prior) {
      names.push(record.exerciseName);
    }
  }
  return names.sort((a, b) => a.localeCompare(b));
}

export type ExerciseHistoryEntry = LoggedSet & {
  logId: string;
  completedAt: string;
  completed: boolean;
  setNumber: number;
};

export type ExerciseHistoryPoint = {
  logId: string;
  completedAt: string;
  performedSets: number;
  measurableVolume: number;
  bestEstimated1RM: number;
  bestTimedDurationSeconds: number;
  bestCardioDistance: number;
};

export type ExerciseHistorySummary = {
  exerciseKey: string | null;
  exerciseName: string;
  sessions: number;
  performedSets: number;
  measurableVolume: number;
  bestEstimated1RM: number;
  bestTopSetWeight: number;
  bestRepSet: ValidPerformanceSet | null;
  bestTimedDurationSeconds: number;
  bestCardioDistance: number;
  points: ExerciseHistoryPoint[];
};

/**
 * Build a truthful exercise-level history read model from immutable set rows.
 * Skipped rows keep the session visible but never contribute to performed
 * sets, PRs, volume, or timed bests.
 */
export function buildExerciseHistory(
  entries: readonly ExerciseHistoryEntry[],
  unit: WorkoutWeightUnit = 'kg',
): ExerciseHistorySummary | null {
  if (entries.length === 0) return null;
  const ordered = [...entries].sort(
    (a, b) => a.completedAt.localeCompare(b.completedAt) || a.setNumber - b.setNumber,
  );
  const records = computePersonalRecords(
    ordered.filter((entry) => entry.completed).map(({ completed: _completed, ...entry }) => entry),
    unit,
  );
  const record = records[0] ?? null;
  const sessions = new Map<string, ExerciseHistoryEntry[]>();
  for (const entry of ordered) {
    const bucket = sessions.get(entry.logId) ?? [];
    bucket.push(entry);
    sessions.set(entry.logId, bucket);
  }
  const points = [...sessions.entries()].map(([logId, sessionEntries]) => {
    const completedEntries = sessionEntries.filter((entry) => entry.completed);
    const sessionRecord = computePersonalRecords(
      completedEntries.map(({ completed: _completed, ...entry }) => entry),
      unit,
    )[0];
    let measurableVolume = 0;
    for (const entry of completedEntries) {
      measurableVolume +=
        computeModalityVolume({
          modality: entry.modality ?? 'weighted_strength',
          weight: entry.weight,
          weightUnit: entry.weightUnit,
          unit,
          reps: entry.reps,
          completed: true,
        }) ?? 0;
    }
    return {
      logId,
      completedAt: sessionEntries[0]?.completedAt ?? '',
      performedSets: completedEntries.length,
      measurableVolume,
      bestEstimated1RM: sessionRecord?.bestEstimated1RM ?? 0,
      bestTimedDurationSeconds: sessionRecord?.bestTimedDurationSeconds ?? 0,
      bestCardioDistance: sessionRecord?.bestCardioDistance ?? 0,
    };
  });
  points.sort((a, b) => a.completedAt.localeCompare(b.completedAt));
  return {
    exerciseKey: record?.exerciseKey ?? (ordered[0] ? exerciseHistoryKey(ordered[0]) : null),
    exerciseName: ordered[ordered.length - 1]?.exerciseName ?? '',
    sessions: sessions.size,
    performedSets: ordered.filter((entry) => entry.completed).length,
    measurableVolume: points.reduce((total, point) => total + point.measurableVolume, 0),
    bestEstimated1RM: record?.bestEstimated1RM ?? 0,
    bestTopSetWeight: record?.bestTopSetWeight ?? 0,
    bestRepSet: record?.bestRepSet ?? null,
    bestTimedDurationSeconds: record?.bestTimedDurationSeconds ?? 0,
    bestCardioDistance: record?.bestCardioDistance ?? 0,
    points,
  };
}

// --- Volume ---

/** Total completed sets across a session's logged exercises. */
export function computeSessionTotalSets(sessionExercises: { setsCompleted: number }[]): number {
  return sessionExercises.reduce((total, ex) => total + ex.setsCompleted, 0);
}

/**
 * True when a logged session carries no recorded exercises — the quick-log
 * contract: `completeRoutine` writes the log row only, while guided sessions
 * always write session-exercise rows. Both history surfaces (list badge and
 * detail copy) use this single predicate so they can never disagree.
 */
export function isQuickLoggedSession(exerciseCount: number): boolean {
  return !(exerciseCount > 0);
}

/**
 * Σ weight×reps across completed sets. Sets without recorded weight/reps are
 * skipped — unknown contributes nothing rather than fabricating volume.
 */
export function computeSessionTotalVolume(
  sets: {
    weight: number | null;
    weightUnit?: WorkoutWeightUnit | null;
    reps: number | null;
    completed: boolean;
    modality?: WorkoutModality;
  }[],
  unit: WorkoutWeightUnit = 'kg',
): number {
  let total = 0;
  for (const set of sets) {
    if (
      !set.completed ||
      set.weight === null ||
      set.reps === null ||
      (set.modality !== undefined &&
        set.modality !== 'weighted_strength' &&
        set.modality !== 'bodyweight')
    )
      continue;
    if (!Number.isFinite(set.weight) || !Number.isFinite(set.reps)) continue;
    total += setWeightInUnit({ weight: set.weight, weightUnit: set.weightUnit }, unit) * set.reps;
  }
  return total;
}

/** Modality-aware volume: only known load × reps is measurable. */
export function computeModalityVolume(input: {
  modality: WorkoutModality;
  weight: number | null;
  weightUnit?: WorkoutWeightUnit | null;
  /** Target unit for the returned volume (legacy callers: kg). */
  unit?: WorkoutWeightUnit;
  reps: number | null;
  completed: boolean;
}): number | null {
  if (
    !input.completed ||
    input.weight === null ||
    input.reps === null ||
    !Number.isFinite(input.weight) ||
    !Number.isFinite(input.reps) ||
    input.weight < 0 ||
    input.reps < 0 ||
    (input.modality !== 'weighted_strength' && input.modality !== 'bodyweight')
  ) {
    return null;
  }
  // For bodyweight this is additional external load only; the app never
  // pretends to know the user's body mass.
  return (
    convertWeight(input.weight, resolveWeightUnit(input.weightUnit), input.unit ?? 'kg') *
    input.reps
  );
}

export type NormalizedEffort = {
  scale: Exclude<WorkoutEffortScale, 'off'>;
  value: number;
} | null;

export function normalizeEffort(
  scale: string | null | undefined,
  value: number | string | null | undefined,
): NormalizedEffort {
  if (scale !== 'rir' && scale !== 'rpe') return null;
  const parsed = typeof value === 'string' ? Number(value.trim()) : value;
  if (typeof parsed !== 'number' || !Number.isFinite(parsed)) return null;
  if (scale === 'rir' && (parsed < 0 || parsed > 10)) return null;
  if (scale === 'rpe' && (parsed < 1 || parsed > 10)) return null;
  return { scale, value: Math.round(parsed * 10) / 10 };
}

export type WeeklyVolumePoint = {
  /** Local date key of the week's Monday. */
  weekStartKey: string;
  label: string;
  totalSets: number;
  sessions: number;
};

function mondayDateKeyFor(timestampIso: string): string {
  const d = dateKeyToLocalDate(timestampToLocalDateKey(timestampIso));
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toDateKey(d);
}

/**
 * Aggregate sessions into weekly volume buckets (Monday-start, oldest first)
 * for the last N weeks including the current one. Weeks with no sessions
 * still appear with zero volume so charts stay aligned.
 */
export function buildVolumePerWeek(
  sessions: { completedAt: string; totalSets: number }[],
  weeks: number = 8,
  asOf: Date = new Date(),
): WeeklyVolumePoint[] {
  const buckets = new Map<string, { totalSets: number; sessions: number }>();
  const today = new Date(asOf);
  today.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const orderedWeekKeys: string[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const weekStart = new Date(today);
    weekStart.setDate(weekStart.getDate() - i * 7);
    const key = toDateKey(weekStart);
    orderedWeekKeys.push(key);
    buckets.set(key, { totalSets: 0, sessions: 0 });
  }

  for (const session of sessions) {
    const key = mondayDateKeyFor(session.completedAt);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.totalSets += session.totalSets;
    bucket.sessions += 1;
  }

  return orderedWeekKeys.map((weekStartKey) => {
    const bucket = buckets.get(weekStartKey) ?? { totalSets: 0, sessions: 0 };
    const d = dateKeyToLocalDate(weekStartKey);
    return {
      weekStartKey,
      label: d.toLocaleDateString('en', { month: 'short', day: 'numeric' }),
      totalSets: bucket.totalSets,
      sessions: bucket.sessions,
    };
  });
}

/**
 * Rest policy (Option A): `rest_seconds === 0` is intentional zero rest (no
 * rest / skip rest). There is no inherit-default coercion: `addDefaultSet`
 * seeds new sets from the stored preference and per-set values are
 * authoritative thereafter. This helper was removed so a stored 0 can never
 * silently run as the default.
 */

/**
 * Whether a timer phase was performed to its natural end ('completed') or
 * advanced past via Skip ('skipped'). Skipped active phases are not counted
 * as completed work when the session is logged.
 */
export type PhaseDisposition = 'completed' | 'skipped';

/** Free-text values captured per active phase (raw input strings). */
export type EnteredSetValues = {
  weight: string;
  reps: string;
  duration?: string;
  distance?: string;
  pace?: string;
  effort?: string;
};

/** One recorded active phase, ready to persist as a workout_session_sets row. */
export type SessionSetRecord = {
  /**
   * Stable routine-exercise INSTANCE position (`AUD-SH09-A`). Grouping, payload
   * assembly and history keep same-named exercises apart by this value, while
   * `exerciseName` remains the immutable display/legacy snapshot.
   */
  exerciseIndex: number;
  exerciseName: string;
  setNumber: number;
  catalogExerciseId?: string | null;
  modality?: WorkoutModality;
  /** null = not recorded (unknown), never a measured zero. */
  weight: number | null;
  /** null = not recorded (unknown). */
  reps: number | null;
  completed: boolean;
  durationSeconds?: number | null;
  distance?: number | null;
  pace?: number | null;
  effortValue?: number | null;
  effortScale?: Exclude<WorkoutEffortScale, 'off'> | null;
};

/**
 * Summarize which exercises were completed and how many sets each had — used
 * when logging the session. Active phases marked 'skipped' in `dispositions`
 * do not count toward setsCompleted; phases without a disposition count as
 * completed (natural timeout).
 */
export function summarizeCompletedSets(
  sequence: TimerPhase[],
  completedUpToIndex: number,
  dispositions?: Readonly<Record<number, PhaseDisposition>>,
): CompletedExerciseSummary[] {
  // `AUD-SH09-A`: identity is the routine-exercise INSTANCE (`exerciseIndex`),
  // never the display name. Two custom exercises may share a name while being
  // different catalog identities (weighted vs timed), and one routine may
  // contain the same catalog exercise twice; a name-keyed map merged all of
  // them into one summary row with colliding set numbers.
  const map = new Map<number, { exerciseName: string; setsCompleted: number }>();
  for (let i = 0; i <= completedUpToIndex; i++) {
    const phase = sequence[i];
    if (!phase || phase.phase !== 'active') continue;
    if (dispositions?.[i] === 'skipped') continue;
    const existing = map.get(phase.exerciseIndex);
    if (existing) existing.setsCompleted += 1;
    else map.set(phase.exerciseIndex, { exerciseName: phase.exerciseName, setsCompleted: 1 });
  }
  // Order follows the sequence's first appearance so history stays readable.
  return [...map.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([exerciseIndex, entry]) => ({ exerciseIndex, ...entry }));
}

/**
 * One completed exercise instance in a finished session (`AUD-SH09-A`).
 *
 * `exerciseIndex` is the stable ROUTINE-EXERCISE INSTANCE position. It is what
 * keeps two same-named exercises, and two occurrences of one catalog exercise,
 * distinct through grouping, persistence and history. `exerciseName` stays as
 * the immutable display snapshot for legacy free-text exercises.
 */
export type CompletedExerciseSummary = {
  exerciseIndex: number;
  exerciseName: string;
  setsCompleted: number;
};

/** Parse optional free-text numeric entry; empty/invalid/negative → null. */
export function parseOptionalMeasurement(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
}

/**
 * Collect one record per active phase up to `completedUpToIndex`, pairing the
 * phase's disposition with whatever weight/reps the user entered for it.
 * This is the provenance source for workout_session_sets rows.
 */
export function collectSessionSetRecords(
  sequence: TimerPhase[],
  completedUpToIndex: number,
  dispositions: Readonly<Record<number, PhaseDisposition>>,
  enteredValues: Readonly<Record<number, EnteredSetValues>>,
  effortScale: WorkoutEffortScale = 'off',
): SessionSetRecord[] {
  const records: SessionSetRecord[] = [];
  for (let i = 0; i <= completedUpToIndex; i++) {
    const phase = sequence[i];
    if (!phase || phase.phase !== 'active') continue;
    const entered = enteredValues[i];
    const isExplicitTimed = phase.modality === 'timed' || phase.modality === 'cardio';
    const record: SessionSetRecord = {
      exerciseIndex: phase.exerciseIndex,
      exerciseName: phase.exerciseName,
      setNumber: phase.setNumber,
      ...(phase.catalogExerciseId !== undefined
        ? { catalogExerciseId: phase.catalogExerciseId }
        : {}),
      ...(phase.modality ? { modality: phase.modality } : {}),
      // A missing modality is the legacy free-text compatibility path and is
      // intentionally treated like the historic weighted entry flow. Known
      // timed/cardio catalog exercises never get fabricated weight × reps.
      weight: isExplicitTimed ? null : parseOptionalMeasurement(entered?.weight),
      reps: isExplicitTimed ? null : parseOptionalMeasurement(entered?.reps),
      completed: dispositions[i] !== 'skipped',
    };
    if (isExplicitTimed) {
      record.durationSeconds =
        parseOptionalMeasurement(entered?.duration) ??
        (record.completed ? Math.max(0, Math.round(phase.durationSeconds)) : null);
    }
    if (phase.modality === 'cardio') {
      record.distance = parseOptionalMeasurement(entered?.distance);
      record.pace = parseOptionalMeasurement(entered?.pace);
    }
    if (effortScale !== 'off') {
      const effort = parseOptionalMeasurement(entered?.effort);
      const normalized = normalizeEffort(effortScale, effort);
      if (normalized !== null) {
        record.effortValue = normalized.value;
        record.effortScale = normalized.scale;
      }
    }
    records.push(record);
  }
  return records;
}

/** One exercise's persisted payload: truthful completed count plus its per-set rows. */
export type SessionExerciseGroup = {
  /** Instance position that identifies this group (`AUD-SH09-A`). */
  exerciseIndex: number;
  exerciseName: string;
  setsCompleted: number;
  sets: SessionSetRecord[];
};

/**
 * Group per-set records by exercise for `logWorkoutSession`, keyed off the
 * completed-count summary. Exercises whose every active phase was skipped
 * have no summary entry but must still persist with `setsCompleted: 0` plus
 * their `completed: false` rows — otherwise the skip vanishes from history
 * and progression falls back to an older completed session instead of
 * holding. Order follows first appearance in `records` (sequence order).
 */
export function groupSessionExercises(
  summary: readonly CompletedExerciseSummary[],
  records: readonly SessionSetRecord[],
): SessionExerciseGroup[] {
  // `AUD-SH09-A`: group by the instance position. A name-keyed map merged two
  // custom exercises that happen to share a name (different catalog identities
  // and modalities) into one group with two `setNumber = 1` rows, and the same
  // happened for two occurrences of one catalog exercise in a routine.
  const completedByInstance = new Map<number, number>();
  for (const entry of summary) {
    completedByInstance.set(entry.exerciseIndex, entry.setsCompleted);
  }
  const groups = new Map<number, SessionExerciseGroup>();
  for (const record of records) {
    const existing = groups.get(record.exerciseIndex);
    if (existing) {
      existing.sets.push(record);
    } else {
      groups.set(record.exerciseIndex, {
        exerciseIndex: record.exerciseIndex,
        exerciseName: record.exerciseName,
        setsCompleted: completedByInstance.get(record.exerciseIndex) ?? 0,
        sets: [record],
      });
    }
  }
  // A fully-skipped exercise has no summary entry but must still persist, so
  // any summary instance without records is added with its own name snapshot.
  const nameByInstance = new Map<number, string>();
  for (const entry of summary) {
    if (!nameByInstance.has(entry.exerciseIndex)) {
      nameByInstance.set(entry.exerciseIndex, entry.exerciseName);
    }
  }
  for (const entry of summary) {
    if (!groups.has(entry.exerciseIndex)) {
      groups.set(entry.exerciseIndex, {
        exerciseIndex: entry.exerciseIndex,
        exerciseName: entry.exerciseName,
        setsCompleted: entry.setsCompleted,
        sets: [],
      });
    }
  }
  return [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([, group]) => group);
}

/** Resolve logging metadata from the performed instance, including on recovery. */
export function buildSessionLogExercises(
  routine: RoutineWithExercises,
  summary: readonly CompletedExerciseSummary[],
  records: readonly SessionSetRecord[],
  weightUnit: WorkoutWeightUnit,
) {
  return groupSessionExercises(summary, records).map((group) => {
    const exercise = routine.exercises[group.exerciseIndex];
    const legacy = !exercise?.catalog_exercise_id;
    return {
      exerciseName: group.exerciseName,
      setsCompleted: group.setsCompleted,
      ...(legacy
        ? {}
        : {
            catalogExerciseId: exercise.catalog_exercise_id ?? null,
            modality: exercise.modality ?? 'timed',
            unilateral: exercise.unilateral === 1,
            supportsExternalLoad:
              exercise.supports_external_load === undefined
                ? exercise.modality === 'weighted_strength'
                : exercise.supports_external_load === 1,
          }),
      sets: group.sets.map((set) => ({
        setNumber: set.setNumber,
        weight: set.weight,
        reps: set.reps,
        completed: set.completed,
        // The unit the values were entered in — the caller passes the user's
        // workout weight unit; it is never fabricated. A missing measurement
        // stays unknown (null), never a labeled zero.
        weightUnit: set.weight !== null ? weightUnit : null,
        durationSeconds: set.durationSeconds,
        distance: set.distance,
        pace: set.pace,
        effortValue: set.effortValue,
        effortScale: set.effortScale,
      })),
    };
  });
}

// --- Previous-session set lookup (per-set entry defaults) ---

/** A recorded weighted set from an earlier session (newest-first ordering). */
export type PreviousSetRow = {
  exerciseName: string;
  catalogExerciseId?: string | null;
  setNumber: number;
  weight: number;
  weightUnit?: WorkoutWeightUnit | null;
  reps: number;
};

export type PreviousSetLookup = {
  /** Most recent value for a durable catalog identity + set number. */
  byCatalogExerciseSet: Map<string, PreviousSetRow>;
  /** Most recent value for a durable catalog identity at any set number. */
  byCatalogExercise: Map<string, PreviousSetRow>;
  /** Most recent value for an exact exercise name + set number. */
  byExerciseSet: Map<string, PreviousSetRow>;
  /** Most recent value for the exercise name at any set number. */
  byExercise: Map<string, PreviousSetRow>;
  /** Name-only history used as a safe fallback for a catalog-backed exercise. */
  byLegacyExerciseSet: Map<string, PreviousSetRow>;
  /** Name-only history at any set number used as a safe fallback. */
  byLegacyExercise: Map<string, PreviousSetRow>;
};

/**
 * Index previous-session rows for default seeding. Rows must be ordered
 * newest-first; the first occurrence of each key wins.
 */
export function buildPreviousSetLookup(
  rows: PreviousSetRow[],
  unit: WorkoutWeightUnit = 'kg',
): PreviousSetLookup {
  const byCatalogExerciseSet = new Map<string, PreviousSetRow>();
  const byCatalogExercise = new Map<string, PreviousSetRow>();
  const byExerciseSet = new Map<string, PreviousSetRow>();
  const byExercise = new Map<string, PreviousSetRow>();
  const byLegacyExerciseSet = new Map<string, PreviousSetRow>();
  const byLegacyExercise = new Map<string, PreviousSetRow>();
  for (const raw of rows) {
    // Seeded defaults and progression loads must land in the display unit:
    // a raw 100 lb previous set may not seed a 100 kg next target.
    const row: PreviousSetRow = { ...raw, weight: setWeightInUnit(raw, unit) };
    if (row.catalogExerciseId) {
      const exactCatalogKey = `${row.catalogExerciseId}::${row.setNumber}`;
      if (!byCatalogExerciseSet.has(exactCatalogKey)) {
        byCatalogExerciseSet.set(exactCatalogKey, row);
      }
      if (!byCatalogExercise.has(row.catalogExerciseId)) {
        byCatalogExercise.set(row.catalogExerciseId, row);
      }
    }
    const exactKey = `${row.exerciseName}::${row.setNumber}`;
    if (!byExerciseSet.has(exactKey)) byExerciseSet.set(exactKey, row);
    if (!byExercise.has(row.exerciseName)) byExercise.set(row.exerciseName, row);
    if (!row.catalogExerciseId) {
      if (!byLegacyExerciseSet.has(exactKey)) byLegacyExerciseSet.set(exactKey, row);
      if (!byLegacyExercise.has(row.exerciseName)) byLegacyExercise.set(row.exerciseName, row);
    }
  }
  return {
    byCatalogExerciseSet,
    byCatalogExercise,
    byExerciseSet,
    byExercise,
    byLegacyExerciseSet,
    byLegacyExercise,
  };
}

/** Previous-session values for a set, falling back from exact set number to
 * the exercise's most recent set of any number. Returns null when unknown. */
export function lookupPreviousSet(
  lookup: PreviousSetLookup | null,
  exerciseName: string,
  setNumber: number,
  catalogExerciseId?: string | null,
): PreviousSetRow | null {
  if (!lookup) return null;
  if (catalogExerciseId) {
    const durableMatch =
      lookup.byCatalogExerciseSet.get(`${catalogExerciseId}::${setNumber}`) ??
      lookup.byCatalogExercise.get(catalogExerciseId);
    if (durableMatch) return durableMatch;
    return (
      lookup.byLegacyExerciseSet.get(`${exerciseName}::${setNumber}`) ??
      lookup.byLegacyExercise.get(exerciseName) ??
      null
    );
  }
  return (
    lookup.byExerciseSet.get(`${exerciseName}::${setNumber}`) ??
    lookup.byExercise.get(exerciseName) ??
    null
  );
}

// ---------------------------------------------------------------------------
// Gym V2 pure training domain
// ---------------------------------------------------------------------------

export type ScheduleResolution = {
  dateKey: string;
  source: 'override' | 'weekly' | 'rest';
  planKind: WorkoutPlanKind;
  routineId: string | null;
  movedFromDateKey: string | null;
  note: string | null;
};

export type ProgressionSet = {
  completed: boolean;
  weight: number | null;
  weightUnit?: WorkoutWeightUnit | null;
  reps: number | null;
  durationSeconds?: number | null;
  distance?: number | null;
};

export type ProgressionInput = {
  mode: WorkoutProgressionMode;
  modality?: WorkoutModality;
  supportsExternalLoad?: boolean;
  currentLoad: number | null;
  increment: number | null;
  minReps: number | null;
  maxReps: number | null;
  currentDurationSeconds?: number | null;
  durationIncrementSeconds?: number | null;
  latestSets: readonly ProgressionSet[];
};

export type ProgressionRecommendation = {
  mode: WorkoutProgressionMode;
  action: 'hold' | 'increase_load' | 'increase_reps' | 'increase_duration';
  nextLoad: number | null;
  nextRepsMin: number | null;
  nextRepsMax: number | null;
  nextDurationSeconds: number | null;
  reasonCode:
    | 'manual'
    | 'insufficient_history'
    | 'unknown_or_skipped'
    | 'invalid_measurement'
    | 'completed_prescription'
    | 'missed_prescription'
    | 'range_not_capped';
  explanation: string;
};

const holdRecommendation = (
  input: ProgressionInput,
  reasonCode: ProgressionRecommendation['reasonCode'],
  explanation: string,
): ProgressionRecommendation => ({
  mode: input.mode,
  action: 'hold',
  nextLoad: input.currentLoad,
  nextRepsMin: input.minReps,
  nextRepsMax: input.maxReps,
  nextDurationSeconds: input.currentDurationSeconds ?? null,
  reasonCode,
  explanation,
});

function roundProgressionValue(value: number): number {
  return Math.round(value * 100) / 100;
}

function hasPositiveNumber(value: number | null | undefined): value is number {
  return value !== null && value !== undefined && Number.isFinite(value) && value > 0;
}

function hasValidRepRange(minReps: number | null, maxReps: number | null): boolean {
  return hasPositiveNumber(minReps) && hasPositiveNumber(maxReps) && maxReps >= minReps;
}

/**
 * Deterministic progression V1. `latestSets` is one completed session only;
 * callers choose the latest immutable history before invoking this reducer.
 */
export function recommendProgression(input: ProgressionInput): ProgressionRecommendation {
  if (input.mode === 'none') {
    return holdRecommendation(
      input,
      'manual',
      'Manual mode records history but proposes no change.',
    );
  }
  if (input.latestSets.length === 0) {
    return holdRecommendation(
      input,
      'insufficient_history',
      'There is not enough completed history to recommend a change.',
    );
  }
  const modality = input.modality ?? 'weighted_strength';
  const isTimed = modality === 'timed' || modality === 'cardio';
  const isBodyweight = modality === 'bodyweight';
  const hasInvalidSet = input.latestSets.some((set) => {
    if (!set.completed) return true;
    if (isTimed) {
      return !hasPositiveNumber(set.durationSeconds);
    }
    if (!hasPositiveNumber(set.reps)) return true;
    if (isBodyweight) {
      return set.weight !== null && (!Number.isFinite(set.weight) || set.weight < 0);
    }
    return !hasPositiveNumber(set.weight);
  });
  if (hasInvalidSet) {
    return holdRecommendation(
      input,
      'unknown_or_skipped',
      'Progression is held because a set was skipped, incomplete, or missing a required measurement.',
    );
  }

  if (isTimed) {
    const currentDuration = input.currentDurationSeconds;
    const durationIncrement = input.durationIncrementSeconds ?? input.increment;
    if (!hasPositiveNumber(currentDuration) || !hasPositiveNumber(durationIncrement)) {
      return holdRecommendation(
        input,
        'range_not_capped',
        'Timed progression needs a positive target duration and duration increment.',
      );
    }
    const nextDurationSeconds = Math.round(currentDuration + durationIncrement);
    if (!Number.isFinite(nextDurationSeconds) || nextDurationSeconds <= currentDuration) {
      return holdRecommendation(
        input,
        'invalid_measurement',
        'The duration target or increment is outside the supported range.',
      );
    }
    return {
      ...holdRecommendation(
        input,
        'completed_prescription',
        `Every timed set was completed; next target adds ${Math.round(durationIncrement)} seconds.`,
      ),
      action: 'increase_duration',
      nextDurationSeconds,
    };
  }

  if (!hasValidRepRange(input.minReps, input.maxReps)) {
    return holdRecommendation(
      input,
      'insufficient_history',
      'Progression needs a valid positive rep range before it can suggest a target.',
    );
  }

  if (input.mode === 'linear') {
    const increment = input.increment;
    const targetReps = input.minReps as number;
    const allMeetTarget = input.latestSets.every((set) => (set.reps ?? 0) >= targetReps);
    if (!allMeetTarget) {
      return holdRecommendation(
        input,
        'range_not_capped',
        `Not every set reached the ${targetReps}-rep target, so the next target holds.`,
      );
    }
    if (isBodyweight) {
      const repIncrement = hasPositiveNumber(increment) ? increment : 1;
      const nextMinReps = Math.round((input.minReps as number) + repIncrement);
      const nextMaxReps = Math.round((input.maxReps as number) + repIncrement);
      return {
        ...holdRecommendation(
          input,
          'completed_prescription',
          `All bodyweight sets reached the target; add ${repIncrement} rep${repIncrement === 1 ? '' : 's'} without inventing external load.`,
        ),
        action: 'increase_reps',
        nextRepsMin: nextMinReps,
        nextRepsMax: nextMaxReps,
      };
    }
    if (!hasPositiveNumber(input.currentLoad) || !hasPositiveNumber(increment)) {
      return holdRecommendation(
        input,
        'range_not_capped',
        'The prescribed work was recorded, but the load increment or current load is not configured yet.',
      );
    }
    const nextLoad = roundProgressionValue(input.currentLoad + increment);
    return {
      ...holdRecommendation(
        input,
        'completed_prescription',
        `All prescribed work was completed; next load increases by ${increment}.`,
      ),
      action: 'increase_load',
      nextLoad,
    };
  }

  const minReps = input.minReps as number;
  const maxReps = input.maxReps as number;
  // RA-WRK-06: double progression must hold when any working set misses the
  // rep-range floor instead of prematurely recommending an increase.
  const allMetFloor = input.latestSets.every((set) => (set.reps ?? 0) >= minReps);
  if (!allMetFloor) {
    return holdRecommendation(
      input,
      'missed_prescription',
      `At least one working set fell below ${minReps} reps; hold load and build to ${minReps}–${maxReps} reps.`,
    );
  }
  const allAtCeiling = input.latestSets.every((set) => (set.reps ?? 0) >= maxReps);
  if (!allAtCeiling) {
    const nextMin = Math.min(maxReps, minReps + 1);
    const nextMax = Math.min(maxReps, maxReps + 1);
    return {
      ...holdRecommendation(
        input,
        'range_not_capped',
        `The rep range is still building toward ${maxReps}; add one rep before adding load.`,
      ),
      action: 'increase_reps',
      nextRepsMin: nextMin,
      nextRepsMax: nextMax,
    };
  }
  if (isBodyweight && (!input.supportsExternalLoad || input.currentLoad === null)) {
    const repIncrement = hasPositiveNumber(input.increment) ? input.increment : 1;
    return {
      ...holdRecommendation(
        input,
        'completed_prescription',
        `Every bodyweight set reached ${maxReps} reps; expand the rep range because no external load is being advanced.`,
      ),
      action: 'increase_reps',
      nextRepsMin: minReps + repIncrement,
      nextRepsMax: maxReps + repIncrement,
    };
  }
  if (!hasPositiveNumber(input.currentLoad) || !hasPositiveNumber(input.increment)) {
    return holdRecommendation(
      input,
      'range_not_capped',
      'The rep ceiling was reached, but no load increment is configured.',
    );
  }
  return {
    ...holdRecommendation(
      input,
      'completed_prescription',
      `Every qualifying set reached ${maxReps} reps; load increases by ${input.increment}.`,
    ),
    action: 'increase_load',
    nextLoad: roundProgressionValue(input.currentLoad + input.increment),
    nextRepsMin: minReps,
    nextRepsMax: maxReps,
  };
}

export type BodyWeightTrend = {
  first: BodyWeightEntry | null;
  latest: BodyWeightEntry | null;
  change: number | null;
  direction: 'up' | 'down' | 'steady' | 'insufficient_data';
};

export function convertWeight(
  value: number,
  from: WorkoutWeightUnit,
  to: WorkoutWeightUnit,
): number {
  if (from === to) return value;
  return from === 'kg' ? value * 2.2046226218 : value / 2.2046226218;
}

export function computeBodyWeightTrend(entries: readonly BodyWeightEntry[]): BodyWeightTrend {
  const ordered = [...entries]
    .filter((entry) => Number.isFinite(entry.weight) && entry.weight > 0)
    .sort((a, b) => a.measured_at.localeCompare(b.measured_at));
  const first = ordered[0] ?? null;
  const latest = ordered[ordered.length - 1] ?? null;
  if (!first || !latest || first.id === latest.id) {
    return { first, latest, change: null, direction: 'insufficient_data' };
  }
  const latestInFirstUnit = convertWeight(latest.weight, latest.unit, first.unit);
  const change = latestInFirstUnit - first.weight;
  const epsilon = 0.01;
  return {
    first,
    latest,
    change,
    direction: change > epsilon ? 'up' : change < -epsilon ? 'down' : 'steady',
  };
}

export type TrainingTotals = {
  sessions: number;
  completedSets: number;
  durationSeconds: number;
  measurableVolume: number;
  trainingDays: number;
  recentPrs: number;
};

export function computeTrainingTotals(
  sessions: readonly {
    completedAt: string;
    durationSeconds?: number | null;
    sets: readonly {
      completed: boolean;
      weight: number | null;
      weightUnit?: WorkoutWeightUnit | null;
      reps: number | null;
      modality?: WorkoutModality;
    }[];
    isPr?: boolean;
  }[],
  unit: WorkoutWeightUnit = 'kg',
): TrainingTotals {
  const days = new Set<string>();
  let completedSets = 0;
  let durationSeconds = 0;
  let measurableVolume = 0;
  let recentPrs = 0;
  for (const session of sessions) {
    days.add(timestampToLocalDateKey(session.completedAt));
    if (typeof session.durationSeconds === 'number' && Number.isFinite(session.durationSeconds)) {
      durationSeconds += Math.max(0, session.durationSeconds);
    }
    for (const set of session.sets) {
      if (set.completed) completedSets += 1;
      measurableVolume +=
        computeModalityVolume({
          modality: set.modality ?? 'weighted_strength',
          weight: set.weight,
          weightUnit: set.weightUnit,
          unit,
          reps: set.reps,
          completed: set.completed,
        }) ?? 0;
    }
    if (session.isPr) recentPrs += 1;
  }
  return {
    sessions: sessions.length,
    completedSets,
    durationSeconds,
    measurableVolume,
    trainingDays: days.size,
    recentPrs,
  };
}

export type HistoricalSetEditValidation =
  { ok: true; weight: number | null; reps: number | null } | { ok: false; error: string };

/**
 * Validate historical set editor inputs before writing to SQLite.
 * Distinguishes intentionally blank fields (which clear to `null`) from
 * malformed or fractional inputs (which must reject instead of silently
 * erasing recorded measurements).
 */
export function parseHistoricalSetEditInputs(
  weightInput: string,
  repsInput: string,
): HistoricalSetEditValidation {
  const trimmedWeight = weightInput.trim();
  const parsedWeight =
    trimmedWeight === '' ? null : parseNumericInput(trimmedWeight, { allowDecimal: true });
  if (trimmedWeight !== '' && (parsedWeight === null || parsedWeight < 0)) {
    return { ok: false, error: 'Enter a valid non-negative weight or leave blank.' };
  }

  const trimmedReps = repsInput.trim();
  const parsedReps =
    trimmedReps === '' ? null : parseNumericInput(trimmedReps, { allowDecimal: false });
  if (trimmedReps !== '' && (parsedReps === null || parsedReps < 0)) {
    return { ok: false, error: 'Enter a whole number for reps or leave blank.' };
  }

  return { ok: true, weight: parsedWeight, reps: parsedReps };
}

export type ExerciseProgressChartPoint = {
  logId: string;
  completedAt: string;
  value: number;
};

export type ExerciseProgressChartSeries = {
  metricLabel: string;
  points: ExerciseProgressChartPoint[];
};

/**
 * Select ONE consistent metric across an exercise's progress chart so sessions
 * without a recorded measurement are omitted instead of plotting different
 * units (such as `performedSets`) on the same scale as `bestEstimated1RM`.
 */
export function selectExerciseProgressChartSeries(
  points: readonly ExerciseHistoryPoint[],
  maxPoints = 8,
): ExerciseProgressChartSeries {
  const specs: {
    label: string;
    pick: (pt: ExerciseHistoryPoint) => number;
  }[] = [
    { label: 'Est. 1RM trend', pick: (pt) => pt.bestEstimated1RM },
    { label: 'Session volume trend', pick: (pt) => pt.measurableVolume },
    { label: 'Timed hold trend', pick: (pt) => pt.bestTimedDurationSeconds },
    { label: 'Distance trend', pick: (pt) => pt.bestCardioDistance },
    { label: 'Performed sets trend', pick: (pt) => pt.performedSets },
  ];

  const chosen =
    specs.find((spec) => points.some((pt) => spec.pick(pt) > 0)) ?? specs[specs.length - 1];
  const seriesPoints = points
    .map((pt) => ({
      logId: pt.logId,
      completedAt: pt.completedAt,
      value: chosen.pick(pt),
    }))
    .filter((pt) => pt.value > 0)
    .slice(-maxPoints);

  return {
    metricLabel: chosen.label,
    points: seriesPoints,
  };
}

export function computeBodyAreaDistribution(
  exercises: readonly { primaryArea: string; setsCompleted: number }[],
): { area: string; sets: number }[] {
  const totals = new Map<string, number>();
  for (const exercise of exercises) {
    if (!exercise.primaryArea || exercise.setsCompleted <= 0) continue;
    totals.set(
      exercise.primaryArea,
      (totals.get(exercise.primaryArea) ?? 0) + exercise.setsCompleted,
    );
  }
  return [...totals.entries()]
    .map(([area, sets]) => ({ area, sets }))
    .sort((a, b) => b.sets - a.sets || a.area.localeCompare(b.area));
}
