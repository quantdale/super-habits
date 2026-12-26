import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { TempoArchetype } from '@/reboot/workout/studio3d/biomechanicsSolver';
import {
  buildMotionEvaluator,
  defaultArchetypeFor,
  defaultLoopSecondsFor,
  type MotionBuilderSpec,
} from '@/reboot/workout/studio3d/animations/builders';
import {
  createYogaPilatesEvaluator,
  type YogaPilatesSpec,
} from '@/reboot/workout/studio3d/animations/builders2/yogaPilatesMotion';
import {
  combatSportsSeconds,
  createCombatSportsEvaluator,
  type CombatSportsSpec,
} from '@/reboot/workout/studio3d/animations/builders2/combatMartialSportsMotion';
import {
  createKbStrongmanGymEvaluator,
  kbStrongmanGymLoopSeconds,
  type KbStrongmanGymSpec,
} from '@/reboot/workout/studio3d/animations/builders2/kettlebellStrongmanGymnasticsMotion';
import {
  createRehabPrimalEvaluator,
  type RehabPrimalSpec,
} from '@/reboot/workout/studio3d/animations/builders2/rehabPrimalAccessibleMotion';

export type MotionBuilderSpec2 =
  | MotionBuilderSpec
  | ({ family: 'yoga_pilates'; archetype?: TempoArchetype; loopSec?: number } & YogaPilatesSpec)
  | ({ family: 'combat_sports'; archetype?: TempoArchetype; loopSec?: number } & CombatSportsSpec)
  | ({
      family: 'kb_strongman_gym';
      archetype?: TempoArchetype;
      loopSec?: number;
    } & KbStrongmanGymSpec)
  | ({ family: 'rehab_primal'; archetype?: TempoArchetype; loopSec?: number } & RehabPrimalSpec);

export function buildMotionEvaluator2(spec: MotionBuilderSpec2): ExerciseEvaluator {
  switch (spec.family) {
    case 'yoga_pilates':
      return createYogaPilatesEvaluator(spec);
    case 'combat_sports':
      return createCombatSportsEvaluator(spec);
    case 'kb_strongman_gym':
      return createKbStrongmanGymEvaluator(spec);
    case 'rehab_primal':
      return createRehabPrimalEvaluator(spec);
    default:
      return buildMotionEvaluator(spec);
  }
}

export function defaultArchetypeFor2(spec: MotionBuilderSpec2): TempoArchetype {
  if (spec.archetype) return spec.archetype;
  switch (spec.family) {
    case 'yoga_pilates':
      return spec.isHold ? 'isometric_breathe' : 'mobility_flow';
    case 'combat_sports':
      return 'plyo_rhythmic';
    case 'kb_strongman_gym':
      return spec.isHold ? 'isometric_breathe' : 'strength_controlled';
    case 'rehab_primal':
      return spec.isHold ? 'isometric_breathe' : 'mobility_flow';
    default:
      return defaultArchetypeFor(spec);
  }
}

export function defaultLoopSecondsFor2(spec: MotionBuilderSpec2): number | undefined {
  if (spec.loopSec !== undefined) return spec.loopSec;
  switch (spec.family) {
    case 'yoga_pilates':
      return spec.isHold ? 4.4 : 3.6;
    case 'combat_sports':
      return combatSportsSeconds(spec);
    case 'kb_strongman_gym':
      return kbStrongmanGymLoopSeconds(spec);
    case 'rehab_primal':
      return spec.kind.startsWith('animal_') ? 3.0 : 3.4;
    default:
      return defaultLoopSecondsFor(spec);
  }
}
