import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import { CONE_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/coneDrills';
import { DOT_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/dotDrills';
import { JUMP_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/jumpDrills';
import { BOX_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/boxDrills';
import { SPRINT_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/sprintDrills';
import {
  BATTLE_ROPE_DRILLS,
  JUMP_ROPE_DRILLS,
} from '@/reboot/workout/studio3d/animations/builders/athletic/ropeDrills';
import { BURPEE_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/burpeeDrills';
import { SLED_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/sledDrills';
import { ERG_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/ergDrills';
import { LIFT_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/liftDrills';
import { THROW_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/throwDrills';
import { COURT_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/courtDrills';
import { COMBAT_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/combatDrills';
import { PULL_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/pullDrills';
import { LADDER_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/ladderDrills';
import { TRACK_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/track';

/** Field sports, sprints, jumps, throws, lifts and conditioning: every exercise has its own drill. */
const DRILLS: Record<string, () => ExerciseEvaluator> = {
  ...CONE_DRILLS,
  ...DOT_DRILLS,
  ...JUMP_DRILLS,
  ...BOX_DRILLS,
  ...SPRINT_DRILLS,
  ...BATTLE_ROPE_DRILLS,
  ...JUMP_ROPE_DRILLS,
  ...BURPEE_DRILLS,
  ...SLED_DRILLS,
  ...ERG_DRILLS,
  ...LIFT_DRILLS,
  ...THROW_DRILLS,
  ...COURT_DRILLS,
  ...COMBAT_DRILLS,
  ...PULL_DRILLS,
  ...LADDER_DRILLS,
};

export type SpatialAthleticSpec = {
  /** Id of the exercise. */
  kind: string;
};

export function createSpatialAthleticEvaluator({ kind }: SpatialAthleticSpec): ExerciseEvaluator {
  const track = TRACK_DRILLS[kind];
  if (track) return track.make();
  const make = DRILLS[kind];
  if (!make) throw new Error(`No athletic drill for "${kind}"`);
  return make();
}

export const spatialAthleticLoopSeconds = (kind: string): number | undefined =>
  TRACK_DRILLS[kind]?.seconds;

export const isSpatialAthleticHold = (kind: string): boolean => Boolean(TRACK_DRILLS[kind]?.hold);
