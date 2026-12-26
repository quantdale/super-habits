import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { TempoArchetype } from '@/reboot/workout/studio3d/biomechanicsSolver';
import {
  createPushEvaluator,
  type PushMotionSpec,
} from '@/reboot/workout/studio3d/animations/builders/pushMotion';
import {
  createPullEvaluator,
  type PullSpec,
} from '@/reboot/workout/studio3d/animations/builders/pullMotion';
import {
  createLowerEvaluator,
  type LowerMotionSpec,
} from '@/reboot/workout/studio3d/animations/builders/lowerMotion';
import {
  createArmShoulderIsoEvaluator,
  type ArmShoulderMotionSpec,
} from '@/reboot/workout/studio3d/animations/builders/armShoulderIsoMotion';
import {
  createCoreCarryEvaluator,
  type CoreCarrySpec,
} from '@/reboot/workout/studio3d/animations/builders/coreCarryMotion';
import {
  createSpatialAthleticEvaluator,
  isSpatialAthleticHold,
  spatialAthleticLoopSeconds,
  type SpatialAthleticSpec,
} from '@/reboot/workout/studio3d/animations/builders/spatialAthleticMotion';
import {
  createMobilityBalanceEvaluator,
  type MobilityBalanceSpec,
} from '@/reboot/workout/studio3d/animations/builders/mobilityBalanceRecoveryMotion';

export type MotionBuilderSpec =
  | ({ family: 'push'; archetype?: TempoArchetype; loopSec?: number } & PushMotionSpec)
  | ({ family: 'pull'; archetype?: TempoArchetype; loopSec?: number } & PullSpec)
  | ({ family: 'lower'; archetype?: TempoArchetype; loopSec?: number } & LowerMotionSpec)
  | ({ family: 'arm_iso'; archetype?: TempoArchetype; loopSec?: number } & ArmShoulderMotionSpec)
  | ({ family: 'core_carry'; archetype?: TempoArchetype; loopSec?: number } & CoreCarrySpec)
  | ({
      family: 'spatial_athletic';
      archetype?: TempoArchetype;
      loopSec?: number;
    } & SpatialAthleticSpec)
  | ({
      family: 'mobility_balance';
      archetype?: TempoArchetype;
      loopSec?: number;
    } & MobilityBalanceSpec);

export function buildMotionEvaluator(spec: MotionBuilderSpec): ExerciseEvaluator {
  switch (spec.family) {
    case 'push':
      return createPushEvaluator(spec);
    case 'pull':
      return createPullEvaluator(spec);
    case 'lower':
      return createLowerEvaluator(spec);
    case 'arm_iso':
      return createArmShoulderIsoEvaluator(spec);
    case 'core_carry':
      return createCoreCarryEvaluator(spec);
    case 'spatial_athletic':
      return createSpatialAthleticEvaluator(spec);
    case 'mobility_balance':
      return createMobilityBalanceEvaluator(spec);
  }
}

export function defaultArchetypeFor(spec: MotionBuilderSpec): TempoArchetype {
  if (spec.archetype) return spec.archetype;
  if ('isHold' in spec && spec.isHold) return 'isometric_breathe';
  switch (spec.family) {
    case 'spatial_athletic':
      return isSpatialAthleticHold(spec.kind) ? 'isometric_breathe' : 'plyo_rhythmic';
    case 'mobility_balance':
      return 'mobility_flow';
    case 'core_carry':
      return spec.posture.startsWith('carry_') || spec.posture.startsWith('crawl_')
        ? 'plyo_rhythmic'
        : 'strength_controlled';
    case 'push':
      return 'explosive' in spec && spec.explosive ? 'explosive_ballistic' : 'strength_controlled';
    default:
      return 'strength_controlled';
  }
}

export function defaultLoopSecondsFor(spec: MotionBuilderSpec): number | undefined {
  if (spec.loopSec !== undefined) return spec.loopSec;
  if (spec.family === 'spatial_athletic') {
    const trackSec = spatialAthleticLoopSeconds(spec.kind);
    if (trackSec !== undefined) return trackSec;
    if (spec.kind.startsWith('cone_')) return 4.6;
    if (spec.kind.startsWith('ladder_')) return 1.8;
    if (spec.kind.startsWith('dot_')) return 3.2;
    if (spec.kind.startsWith('hurdle_')) return 1.8;
    if (spec.kind.startsWith('plyo_')) return 2.4;
    if (spec.kind.startsWith('sprint_')) return 1.2;
    if (spec.kind.startsWith('sport_')) return 2.4;
    return 2.0;
  }
  if (spec.family === 'core_carry') {
    if (spec.posture.startsWith('carry_') || spec.posture.startsWith('crawl_')) return 1.8;
  }
  return undefined;
}
