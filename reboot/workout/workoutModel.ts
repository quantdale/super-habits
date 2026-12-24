import type { WorkoutModality } from '@/core/db/types';
import type { BodyPartCategory } from '@/reboot/workout/exerciseTypes';

/** One set of a routine or a live session, in the unit it is shown in. */
export type SetNumbers = {
  weight: number;
  reps: number;
  durationSeconds: number;
  completed?: boolean;
};

export type SessionExercise = { id: string; modality?: WorkoutModality };

export const STARTER_ROUTINES = [
  {
    name: 'Upper Body Ignite',
    description: 'Press, pull and shoulder stability in about 35 minutes',
    goalTag: 'Strength',
    exercises: [
      'Incline Dumbbell Press',
      'Single-Arm Cable Row',
      'Overhead Arnold Press',
      'Weighted Chin-Ups',
    ],
  },
  {
    name: 'Full Body Kinetic',
    description: 'Four compound movements for total power',
    goalTag: 'Power',
    exercises: [
      'Barbell Back Squat',
      'Romanian Deadlift',
      'Dumbbell Bench Press',
      'Hanging Leg Raises',
    ],
  },
  {
    name: 'Sunlit Mobility Flow',
    description: 'Unlock hips, upper back and deep core control',
    goalTag: 'Mobility',
    exercises: [
      'World’s Greatest Stretch',
      'Kettlebell Swings',
      'Hollow Body Hold',
      'Glute Bridge March',
    ],
  },
];

export const LIBRARY_HEADING_ID = 'exercise-library-heading';

export const BODY_PART_NAMES: Record<'all' | BodyPartCategory, string> = {
  all: 'All',
  legs: 'Legs',
  back: 'Back',
  chest: 'Chest',
  shoulders: 'Shoulders',
  arms: 'Arms',
  core: 'Core',
  cardio: 'Cardio',
  mobility: 'Mobility',
};

/** `DRIVE UP` or `drive up` to `Drive up`. */
export function sentenceCase(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** `2:15`, or `1:04:09` from an hour. */
export function clock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const pad = (value: number) => String(value).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds % 60)}`
    : `${minutes}:${pad(seconds % 60)}`;
}

const isWeighted = (modality?: WorkoutModality) =>
  (modality ?? 'weighted_strength') === 'weighted_strength';

/** What one set asks for: `60 × 8`, `8 reps` or `45 s`. */
export function setAmount(set: SetNumbers, modality?: WorkoutModality): string {
  if (modality === 'timed') return `${set.durationSeconds} s`;
  return isWeighted(modality) ? `${set.weight} × ${set.reps}` : plural(set.reps, 'rep');
}

/** A whole exercise in one line: `3 sets of 8, 60 kg`. Numbers that change are given as a range. */
export function describeSets(
  sets: readonly SetNumbers[],
  modality: WorkoutModality | undefined,
  unit: 'kg' | 'lb',
): string {
  if (sets.length === 0) return 'No sets';
  const range = (values: number[]) => {
    const low = Math.min(...values);
    const high = Math.max(...values);
    return low === high ? `${low}` : `${low} to ${high}`;
  };
  const count = plural(sets.length, 'set');
  if (modality === 'timed') return `${count} of ${range(sets.map((s) => s.durationSeconds))} s`;
  const reps = `${count} of ${range(sets.map((s) => s.reps))}`;
  return isWeighted(modality) ? `${reps}, ${range(sets.map((s) => s.weight))} ${unit}` : reps;
}

/** Done and planned sets, weight moved, and how many exercises were touched. */
export function sessionTotals(
  exercises: readonly SessionExercise[],
  sets: Readonly<Record<string, readonly SetNumbers[]>>,
) {
  const totals = { done: 0, total: 0, volume: 0, exercises: 0 };
  for (const exercise of exercises) {
    const rows = sets[exercise.id] ?? [];
    const done = rows.filter((row) => row.completed);
    totals.total += rows.length;
    totals.done += done.length;
    if (done.length > 0) totals.exercises += 1;
    if (isWeighted(exercise.modality)) {
      totals.volume += done.reduce((sum, row) => sum + row.weight * row.reps, 0);
    }
  }
  return totals;
}

/** The next exercise with sets left, looking after `fromId` first and then from the start. */
export function nextOpenExercise(
  exercises: readonly SessionExercise[],
  sets: Readonly<Record<string, readonly SetNumbers[]>>,
  fromId: string,
): string | null {
  const from = exercises.findIndex((exercise) => exercise.id === fromId);
  const order = [...exercises.slice(from + 1), ...exercises.slice(0, from + 1)];
  return order.find((ex) => (sets[ex.id] ?? []).some((row) => !row.completed))?.id ?? null;
}

/**
 * Changes one number of a set. Later sets still to do follow it while they were planned the same,
 * so a pyramid of different weights keeps its shape.
 */
export function changeSet<T extends SetNumbers>(
  sets: readonly T[],
  index: number,
  field: 'weight' | 'reps' | 'durationSeconds',
  delta: number,
): T[] {
  const before = sets[index]?.[field];
  if (before === undefined) return [...sets];
  const after = Math.max(0, before + delta);
  return sets.map((set, at) =>
    at === index || (at > index && !set.completed && set[field] === before)
      ? { ...set, [field]: after }
      : set,
  );
}
