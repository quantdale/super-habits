import type { AthleticRacketAnimId } from '@/reboot/workout/athleticRacketAnimIds';
import { ALL_ATHLETIC_RACKET_SPECS } from '@/reboot/workout/catalog/athleticRacket';
import type { MovementAnimId } from '@/reboot/workout/exerciseTypes';
import type { ExpandedAnimTiming } from '@/reboot/workout/studio3d/animations/expanded';
import {
  buildMotionEvaluator4,
  defaultArchetypeFor4,
  defaultLoopSecondsFor4,
} from '@/reboot/workout/studio3d/animations/builders4';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';

const athleticRacketAnimations = {} as Record<AthleticRacketAnimId, ExerciseEvaluator>;
const athleticRacketAnimTiming: Partial<Record<MovementAnimId, ExpandedAnimTiming>> = {};

for (const spec of ALL_ATHLETIC_RACKET_SPECS) {
  athleticRacketAnimations[spec.id] = buildMotionEvaluator4(spec.motion);
  const loopSec = defaultLoopSecondsFor4(spec.motion);
  athleticRacketAnimTiming[spec.id] = {
    archetype: defaultArchetypeFor4(spec.motion),
    ...(loopSec !== undefined ? { loopSec } : {}),
  };
}

export const ATHLETIC_RACKET_ANIMATIONS: Record<AthleticRacketAnimId, ExerciseEvaluator> =
  athleticRacketAnimations;

export const ATHLETIC_RACKET_ANIM_TIMING: Partial<Record<MovementAnimId, ExpandedAnimTiming>> =
  athleticRacketAnimTiming;
