import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { Side } from '@/reboot/workout/studio3d/rigTypes';
import type { LowerLoad } from '@/reboot/workout/studio3d/animations/builders/lower/loads';
import {
  createLegacyEvaluator,
  type LegacySpec,
} from '@/reboot/workout/studio3d/animations/builders/lower/legacy';
import {
  evalCableBeltSquat,
  evalLandmineHang,
  evalSpanishSquat,
  evalSquat,
  evalWallSit,
} from '@/reboot/workout/studio3d/animations/builders/lower/squats';

const EVALUATORS = {
  squat: evalSquat,
  landmine_sumo_squat: evalLandmineHang,
  landmine_sumo_deadlift: evalLandmineHang,
  cable_belt_squat: evalCableBeltSquat,
  wall_sit: evalWallSit,
  spanish_squat: evalSpanishSquat,
};

export type LowerPosture = keyof typeof EVALUATORS;

/** Options shared by the lower-body postures; each posture reads the ones that apply to it. */
export type LowerSpec = {
  posture: LowerPosture;
  load?: LowerLoad;
  /** The side that works, or that holds a single weight. */
  side?: Side;
  /** Range of motion relative to a full rep. */
  rom?: number;
  /** Half the distance between the feet, in metres. */
  stanceHalf?: number;
  /** Trunk lean at the bottom, in radians, when it differs from what the load calls for. */
  torsoLean?: number;
  isHold?: boolean;
  /** Down, half up, down, up. */
  halfRep?: boolean;
  /** What the feet stand on: a wedge board, a low block under the heels, or a foam pad. */
  heels?: 'slant' | 'block' | 'pad';
  box?: boolean;
  /** Rack pins catch the bar at the bottom. */
  pins?: boolean;
  kneeBand?: boolean;
  /** Bands from the bar ends to the floor. */
  barBands?: boolean;
};

export type LowerMotionSpec = LowerSpec | LegacySpec;

export function createLowerEvaluator(spec: LowerMotionSpec): ExerciseEvaluator {
  const evaluate = EVALUATORS[spec.posture as LowerPosture];
  if (!evaluate) return createLegacyEvaluator(spec as LegacySpec);
  return (ctx) => evaluate(spec as LowerSpec, ctx);
}
