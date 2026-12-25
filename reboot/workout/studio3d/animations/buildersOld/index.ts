/** Unrepaired motions, reached by `old_*` families. Delete each one when no catalog entry uses it. */
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { TempoArchetype } from '@/reboot/workout/studio3d/biomechanicsSolver';
import {
  createPushEvaluator,
  type PushMotionSpec,
} from '@/reboot/workout/studio3d/animations/buildersOld/pushMotion';
import {
  createPullEvaluator,
  type PullMotionSpec,
} from '@/reboot/workout/studio3d/animations/buildersOld/pullMotion';
import {
  createLowerEvaluator,
  type LowerMotionSpec,
} from '@/reboot/workout/studio3d/animations/buildersOld/lowerMotion';
import {
  createArmShoulderIsoEvaluator,
  type ArmShoulderMotionSpec,
} from '@/reboot/workout/studio3d/animations/buildersOld/armShoulderIsoMotion';
import {
  createCoreCarryEvaluator,
  type CoreCarrySpec,
} from '@/reboot/workout/studio3d/animations/buildersOld/coreCarryMotion';
import {
  createSpatialAthleticEvaluator,
  type SpatialAthleticSpec,
} from '@/reboot/workout/studio3d/animations/buildersOld/spatialAthleticMotion';
import {
  createMobilityBalanceEvaluator,
  type MobilityBalanceSpec,
} from '@/reboot/workout/studio3d/animations/buildersOld/mobilityBalanceRecoveryMotion';

export type OldMotionSpec =
  | ({ family: 'old_push'; archetype?: TempoArchetype; loopSec?: number } & PushMotionSpec)
  | ({ family: 'old_pull'; archetype?: TempoArchetype; loopSec?: number } & PullMotionSpec)
  | ({ family: 'old_lower'; archetype?: TempoArchetype; loopSec?: number } & LowerMotionSpec)
  | ({
      family: 'old_arm_iso';
      archetype?: TempoArchetype;
      loopSec?: number;
    } & ArmShoulderMotionSpec)
  | ({ family: 'old_core_carry'; archetype?: TempoArchetype; loopSec?: number } & CoreCarrySpec)
  | ({
      family: 'old_spatial_athletic';
      archetype?: TempoArchetype;
      loopSec?: number;
    } & SpatialAthleticSpec)
  | ({
      family: 'old_mobility_balance';
      archetype?: TempoArchetype;
      loopSec?: number;
    } & MobilityBalanceSpec);

export function buildOldMotionEvaluator(spec: OldMotionSpec): ExerciseEvaluator {
  switch (spec.family) {
    case 'old_push':
      return createPushEvaluator(spec);
    case 'old_pull':
      return createPullEvaluator(spec);
    case 'old_lower':
      return createLowerEvaluator(spec);
    case 'old_arm_iso':
      return createArmShoulderIsoEvaluator(spec);
    case 'old_core_carry':
      return createCoreCarryEvaluator(spec);
    case 'old_spatial_athletic':
      return createSpatialAthleticEvaluator(spec);
    case 'old_mobility_balance':
      return createMobilityBalanceEvaluator(spec);
  }
}

export function oldArchetypeFor(spec: OldMotionSpec): TempoArchetype {
  if (spec.archetype) return spec.archetype;
  if ('isHold' in spec && spec.isHold) return 'isometric_breathe';
  switch (spec.family) {
    case 'old_spatial_athletic':
      return 'plyo_rhythmic';
    case 'old_mobility_balance':
      return 'mobility_flow';
    case 'old_core_carry':
      return spec.posture.startsWith('carry_') || spec.posture.startsWith('crawl_')
        ? 'plyo_rhythmic'
        : 'strength_controlled';
    case 'old_push':
      return spec.explosive ? 'explosive_ballistic' : 'strength_controlled';
    default:
      return 'strength_controlled';
  }
}

export function oldLoopSecondsFor(spec: OldMotionSpec): number | undefined {
  if (spec.loopSec !== undefined) return spec.loopSec;
  if (spec.family === 'old_spatial_athletic') {
    if (spec.kind.startsWith('cone_')) return 4.6;
    if (spec.kind.startsWith('ladder_')) return 1.8;
    if (spec.kind.startsWith('dot_')) return 3.2;
    if (spec.kind.startsWith('hurdle_')) return 1.8;
    if (spec.kind.startsWith('plyo_')) return 2.4;
    if (spec.kind.startsWith('sprint_')) return 1.2;
    if (spec.kind.startsWith('sport_')) return 2.4;
    return 2.0;
  }
  if (spec.family === 'old_core_carry') {
    if (spec.posture.startsWith('carry_') || spec.posture.startsWith('crawl_')) return 1.8;
  }
  if (
    spec.family === 'old_lower' &&
    (spec.posture === 'lunge_walking_turf' || spec.posture === 'monster_walk_turf')
  ) {
    return 2.4;
  }
  return undefined;
}
