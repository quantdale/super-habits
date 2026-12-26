import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { TempoArchetype } from '@/reboot/workout/studio3d/biomechanicsSolver';
import {
  buildMotionEvaluator2,
  defaultArchetypeFor2,
  defaultLoopSecondsFor2,
  type MotionBuilderSpec2,
} from '@/reboot/workout/studio3d/animations/builders2';
import {
  createBarreDanceTaiChiEvaluator,
  type BarreDanceTaiChiSpec,
} from '@/reboot/workout/studio3d/animations/builders3/barreDanceTaiChiMotion';
import {
  createPilatesSuspensionEvaluator,
  type PilatesSuspensionSpec,
} from '@/reboot/workout/studio3d/animations/builders3/pilatesSuspensionSliderBallMotion';
import {
  createTrackCourtMartialEvaluator,
  isTrackCourtMartialHold,
  trackCourtMartialSeconds,
  type TrackCourtMartialSpec,
} from '@/reboot/workout/studio3d/animations/builders3/trackFieldCourtIceMartialMotion';
import {
  createClinicalTacticalEvaluator,
  type ClinicalTacticalSpec,
} from '@/reboot/workout/studio3d/animations/builders3/clinicalOtagoTacticalErgonomicMotion';

export type MotionBuilderSpec3 =
  | MotionBuilderSpec2
  | ({
      family: 'barre_taichi';
      archetype?: TempoArchetype;
      loopSec?: number;
    } & BarreDanceTaiChiSpec)
  | ({
      family: 'pilates_suspension';
      archetype?: TempoArchetype;
      loopSec?: number;
    } & PilatesSuspensionSpec)
  | ({
      family: 'track_court_martial';
      archetype?: TempoArchetype;
      loopSec?: number;
    } & TrackCourtMartialSpec)
  | ({
      family: 'clinical_tactical';
      archetype?: TempoArchetype;
      loopSec?: number;
    } & ClinicalTacticalSpec);

export function buildMotionEvaluator3(spec: MotionBuilderSpec3): ExerciseEvaluator {
  switch (spec.family) {
    case 'barre_taichi':
      return createBarreDanceTaiChiEvaluator(spec);
    case 'pilates_suspension':
      return createPilatesSuspensionEvaluator(spec);
    case 'track_court_martial':
      return createTrackCourtMartialEvaluator(spec);
    case 'clinical_tactical':
      return createClinicalTacticalEvaluator(spec);
    default:
      return buildMotionEvaluator2(spec);
  }
}

export function defaultArchetypeFor3(spec: MotionBuilderSpec3): TempoArchetype {
  if (spec.archetype) return spec.archetype;
  switch (spec.family) {
    case 'barre_taichi':
      return spec.isHold
        ? 'isometric_breathe'
        : spec.kind === 'dance_grapevine_step'
          ? 'plyo_rhythmic'
          : 'mobility_flow';
    case 'pilates_suspension':
      return spec.isHold ? 'isometric_breathe' : 'strength_controlled';
    case 'track_court_martial':
      return isTrackCourtMartialHold(spec) ? 'isometric_breathe' : 'plyo_rhythmic';
    case 'clinical_tactical':
      return spec.isHold ? 'isometric_breathe' : 'mobility_flow';
    default:
      return defaultArchetypeFor2(spec);
  }
}

export function defaultLoopSecondsFor3(spec: MotionBuilderSpec3): number | undefined {
  if (spec.loopSec !== undefined) return spec.loopSec;
  switch (spec.family) {
    case 'barre_taichi':
      return spec.isHold ? 4.4 : spec.kind.startsWith('taichi_') ? 4.2 : 3.0;
    case 'pilates_suspension':
      return spec.isHold ? 4.2 : 3.4;
    case 'track_court_martial':
      return trackCourtMartialSeconds(spec);
    case 'clinical_tactical':
      return spec.isHold ? 4.2 : 3.2;
    default:
      return defaultLoopSecondsFor2(spec);
  }
}
