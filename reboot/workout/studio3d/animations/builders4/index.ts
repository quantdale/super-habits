import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { TempoArchetype } from '@/reboot/workout/studio3d/biomechanicsSolver';
import {
  buildMotionEvaluator3,
  defaultArchetypeFor3,
  defaultLoopSecondsFor3,
  type MotionBuilderSpec3,
} from '@/reboot/workout/studio3d/animations/builders3';
import {
  createTennisPickleballProEvaluator,
  isRacketHold,
  tennisPickleballSeconds,
  type TennisPickleballProSpec,
} from '@/reboot/workout/studio3d/animations/builders4/tennisPickleballProMotion';
import {
  createTendonJointLongevityEvaluator,
  type TendonJointLongevitySpec,
} from '@/reboot/workout/studio3d/animations/builders4/tendonJointLongevityMotion';
import {
  createKineticMobilityFasciaEvaluator,
  type KineticMobilityFasciaSpec,
} from '@/reboot/workout/studio3d/animations/builders4/kineticMobilityFasciaMotion';

export type MotionBuilderSpec4 =
  | MotionBuilderSpec3
  | ({
      family: 'racket_athletic_pro';
      archetype?: TempoArchetype;
      loopSec?: number;
    } & TennisPickleballProSpec)
  | ({
      family: 'tendon_joint_longevity';
      archetype?: TempoArchetype;
      loopSec?: number;
    } & TendonJointLongevitySpec)
  | ({
      family: 'kinetic_mobility_fascia';
      archetype?: TempoArchetype;
      loopSec?: number;
    } & KineticMobilityFasciaSpec);

export function buildMotionEvaluator4(spec: MotionBuilderSpec4): ExerciseEvaluator {
  switch (spec.family) {
    case 'racket_athletic_pro':
      return createTennisPickleballProEvaluator(spec);
    case 'tendon_joint_longevity':
      return createTendonJointLongevityEvaluator(spec);
    case 'kinetic_mobility_fascia':
      return createKineticMobilityFasciaEvaluator(spec);
    default:
      return buildMotionEvaluator3(spec);
  }
}

export function defaultArchetypeFor4(spec: MotionBuilderSpec4): TempoArchetype {
  if (spec.archetype) return spec.archetype;
  switch (spec.family) {
    case 'racket_athletic_pro':
      return isRacketHold(spec) ? 'isometric_breathe' : 'plyo_rhythmic';
    case 'tendon_joint_longevity':
      return spec.isHold ? 'isometric_breathe' : 'hypertrophy_stretch';
    case 'kinetic_mobility_fascia':
      return spec.isHold
        ? 'isometric_breathe'
        : spec.kind === 'mob_fascial_elastic_pogo_hops'
          ? 'plyo_rhythmic'
          : 'mobility_flow';
    default:
      return defaultArchetypeFor3(spec);
  }
}

export function defaultLoopSecondsFor4(spec: MotionBuilderSpec4): number | undefined {
  if (spec.loopSec !== undefined) return spec.loopSec;
  switch (spec.family) {
    case 'racket_athletic_pro':
      return tennisPickleballSeconds(spec);
    case 'tendon_joint_longevity':
      return spec.isHold ? 4.5 : 4.2;
    case 'kinetic_mobility_fascia':
      return spec.kind === 'mob_fascial_elastic_pogo_hops' ? 1.2 : 4.2;
    default:
      return defaultLoopSecondsFor3(spec);
  }
}
