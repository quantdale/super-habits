import type { MovementAnimId } from '@/reboot/workout/exerciseTypes';
import type { ExpandedAnimId2 } from '@/reboot/workout/expandedAnimIds2';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { ExpandedAnimTiming } from '@/reboot/workout/studio3d/animations/expanded';
import { ALL_EXPANDED_SPECS_2 } from '@/reboot/workout/catalog/expanded2';
import {
  buildMotionEvaluator4,
  defaultArchetypeFor4,
  defaultLoopSecondsFor4,
} from '@/reboot/workout/studio3d/animations/builders4';

const expandedAnimations2 = {} as Record<ExpandedAnimId2, ExerciseEvaluator>;
const expandedAnimTiming2: Partial<Record<MovementAnimId, ExpandedAnimTiming>> = {};

for (const spec of ALL_EXPANDED_SPECS_2) {
  expandedAnimations2[spec.id] = buildMotionEvaluator4(spec.motion);
  const loopSec = defaultLoopSecondsFor4(spec.motion);
  expandedAnimTiming2[spec.id] = {
    archetype: defaultArchetypeFor4(spec.motion),
    ...(loopSec !== undefined ? { loopSec } : {}),
  };
}

export const EXPANDED_ANIMATIONS_2: Record<ExpandedAnimId2, ExerciseEvaluator> =
  expandedAnimations2;

export const EXPANDED_ANIM_TIMING_2: Partial<Record<MovementAnimId, ExpandedAnimTiming>> =
  expandedAnimTiming2;
