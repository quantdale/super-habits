import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { TempoArchetype } from '@/reboot/workout/studio3d/biomechanicsSolver';
import {
  buildMotionEvaluator,
  defaultArchetypeFor,
  defaultLoopSecondsFor,
  type MotionBuilderSpec,
} from '@/reboot/workout/studio3d/animations/builders';
import {
  buildOldMotionEvaluator,
  oldArchetypeFor,
  oldLoopSecondsFor,
  type OldMotionSpec,
} from '@/reboot/workout/studio3d/animations/buildersOld';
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

const isOld = (spec: MotionBuilderSpec2): spec is OldMotionSpec => spec.family.startsWith('old_');

export type MotionBuilderSpec2 =
  | MotionBuilderSpec
  | OldMotionSpec
  | ({ family: 'yoga_pilates'; archetype?: TempoArchetype; loopSec?: number } & YogaPilatesSpec)
  | ({ family: 'combat_sports'; archetype?: TempoArchetype; loopSec?: number } & CombatSportsSpec)
  | ({
      family: 'kb_strongman_gym';
      archetype?: TempoArchetype;
      loopSec?: number;
    } & KbStrongmanGymSpec)
  | ({ family: 'rehab_primal'; archetype?: TempoArchetype; loopSec?: number } & RehabPrimalSpec);

export function buildMotionEvaluator2(spec: MotionBuilderSpec2): ExerciseEvaluator {
  if (isOld(spec)) return buildOldMotionEvaluator(spec);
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
  if (isOld(spec)) return oldArchetypeFor(spec);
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
  if (isOld(spec)) return oldLoopSecondsFor(spec);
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
