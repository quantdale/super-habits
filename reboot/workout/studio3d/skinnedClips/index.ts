import type { MovementAnimId } from '@/reboot/workout/exerciseTypes';
import type { SkinnedSkeletalClip } from '@/reboot/workout/studio3d/skinnedClips/types';
import { TREADMILL_RUN_SKINNED_CLIP } from '@/reboot/workout/studio3d/skinnedClips/treadmillRunSkinnedClip';
import { MOUNTAIN_CLIMBER_SKINNED_CLIP } from '@/reboot/workout/studio3d/skinnedClips/mountainClimberSkinnedClip';
import { BURPEE_SKINNED_CLIP } from '@/reboot/workout/studio3d/skinnedClips/burpeeSkinnedClip';
import { WORLDS_GREATEST_STRETCH_SKINNED_CLIP } from '@/reboot/workout/studio3d/skinnedClips/worldsGreatestStretchSkinnedClip';

/**
 * Isolated experimental registry containing ONLY the 4 target exercises
 * authorized for biomechanical Skinned v2 evaluation.
 * All remaining 252 exercises stay untouched on `FormaRig`.
 */
export const SKINNED_CLIP_REGISTRY: Partial<Record<MovementAnimId, SkinnedSkeletalClip>> = {
  cardio_run: TREADMILL_RUN_SKINNED_CLIP,
  mountain_climber: MOUNTAIN_CLIMBER_SKINNED_CLIP,
  burpee: BURPEE_SKINNED_CLIP,
  worlds_greatest_stretch: WORLDS_GREATEST_STRETCH_SKINNED_CLIP,
};

export const EXPERIMENTAL_SKINNED_ANIM_IDS: readonly MovementAnimId[] = [
  'cardio_run',
  'mountain_climber',
  'burpee',
  'worlds_greatest_stretch',
] as const;

export function getSkinnedClip(animId: MovementAnimId): SkinnedSkeletalClip | null {
  return SKINNED_CLIP_REGISTRY[animId] ?? null;
}

export function hasSkinnedClip(animId: MovementAnimId): boolean {
  return animId in SKINNED_CLIP_REGISTRY;
}
