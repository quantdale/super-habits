import type { MovementAnimId } from '@/reboot/workout/exerciseTypes';
import type { ExpandedAnimId } from '@/reboot/workout/expandedAnimIds';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { TempoArchetype } from '@/reboot/workout/studio3d/biomechanicsSolver';
import { ALL_EXPANDED_SPECS } from '@/reboot/workout/catalog/expanded';
import {
  buildMotionEvaluator4,
  defaultArchetypeFor4,
  defaultLoopSecondsFor4,
} from '@/reboot/workout/studio3d/animations/builders4';

export type ExpandedAnimTiming = {
  archetype: TempoArchetype;
  loopSec?: number;
};

const expandedAnimations = {} as Record<ExpandedAnimId, ExerciseEvaluator>;
const expandedAnimTiming: Partial<Record<MovementAnimId, ExpandedAnimTiming>> = {};

for (const spec of ALL_EXPANDED_SPECS) {
  expandedAnimations[spec.id] = buildMotionEvaluator4(spec.motion);
  const loopSec = defaultLoopSecondsFor4(spec.motion);
  expandedAnimTiming[spec.id] = {
    archetype: defaultArchetypeFor4(spec.motion),
    ...(loopSec !== undefined ? { loopSec } : {}),
  };
}

export const EXPANDED_ANIMATIONS: Record<ExpandedAnimId, ExerciseEvaluator> = expandedAnimations;

export const EXPANDED_ANIM_TIMING: Partial<Record<MovementAnimId, ExpandedAnimTiming>> =
  expandedAnimTiming;
