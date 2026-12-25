import type { MovementAnimId } from '@/reboot/workout/exerciseTypes';
import type { ExpandedAnimId3 } from '@/reboot/workout/expandedAnimIds3';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { ExpandedAnimTiming } from '@/reboot/workout/studio3d/animations/expanded';
import { ALL_EXPANDED_SPECS_3 } from '@/reboot/workout/catalog/expanded3';
import {
  buildMotionEvaluator3,
  defaultArchetypeFor3,
  defaultLoopSecondsFor3,
} from '@/reboot/workout/studio3d/animations/builders3';

const expandedAnimations3 = {} as Record<ExpandedAnimId3, ExerciseEvaluator>;
const expandedAnimTiming3: Partial<Record<MovementAnimId, ExpandedAnimTiming>> = {};

for (const spec of ALL_EXPANDED_SPECS_3) {
  expandedAnimations3[spec.id] = buildMotionEvaluator3(spec.motion);
  const loopSec = defaultLoopSecondsFor3(spec.motion);
  expandedAnimTiming3[spec.id] = {
    archetype: defaultArchetypeFor3(spec.motion),
    ...(loopSec !== undefined ? { loopSec } : {}),
  };
}

export const EXPANDED_ANIMATIONS_3: Record<ExpandedAnimId3, ExerciseEvaluator> =
  expandedAnimations3;

export const EXPANDED_ANIM_TIMING_3: Partial<Record<MovementAnimId, ExpandedAnimTiming>> =
  expandedAnimTiming3;
