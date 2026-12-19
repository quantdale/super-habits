import type { MovementAnimId } from '@/reboot/workout/exerciseTypes';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  type AnimationFrameOutput,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  evaluateBiomechanicalRepCurve,
  getTempoArchetype,
  refinePoseBiomechanics,
} from '@/reboot/workout/studio3d/biomechanicsSolver';
import { REFERENCE_REP_DURATION_SEC } from '@/reboot/workout/studio3d/referenceTempoData';
import { CHEST_ANIMS } from '@/reboot/workout/studio3d/animations/chestAnims';
import { BACK_ANIMS } from '@/reboot/workout/studio3d/animations/backAnims';
import { SHOULDER_ANIMS } from '@/reboot/workout/studio3d/animations/shoulderAnims';
import { ARM_ANIMS } from '@/reboot/workout/studio3d/animations/armAnims';
import { LEG_ANIMS } from '@/reboot/workout/studio3d/animations/legAnims';
import { CORE_ANIMS } from '@/reboot/workout/studio3d/animations/coreAnims';
import { CARDIO_ANIMATIONS } from '@/reboot/workout/studio3d/animations/cardioAnims';
import { MOBILITY_ANIMATIONS } from '@/reboot/workout/studio3d/animations/mobilityAnims';

/**
 * Complete registry mapping every single one of the 256 `MovementAnimId`s
 * to its bespoke 3D biomechanical evaluator.
 */
export const EXERCISE_ANIMATION_REGISTRY: Record<MovementAnimId, ExerciseEvaluator> = {
  ...CHEST_ANIMS,
  ...BACK_ANIMS,
  ...SHOULDER_ANIMS,
  ...ARM_ANIMS,
  ...LEG_ANIMS,
  ...CORE_ANIMS,
  ...CARDIO_ANIMATIONS,
  ...MOBILITY_ANIMATIONS,
} as Record<MovementAnimId, ExerciseEvaluator>;

/**
 * Exercise-specific cycle duration (seconds per rep/stride) calibrated for
 * natural instructional clarity across fast cardio, compound lifts, and slow mobility flows.
 */
export function getRepDurationSec(animId: MovementAnimId): number {
  return REFERENCE_REP_DURATION_SEC[animId] ?? 3.0;
}

/**
 * Evaluates a single frame of any of the 256 exercises, updating equipment
 * visibility/transforms and returning Forma 4.0's full target RigPose.
 *
 * Optionally accepts `overrideCycle01` (0..1) for deterministic phase scrubbing
 * and headless visual audit snapshots.
 */
export function evaluateExerciseAnimation(
  animId: MovementAnimId,
  elapsedSec: number,
  eq: EquipmentSet,
  overrideCycle01?: number,
): AnimationFrameOutput {
  eq.hideAll();
  const repDuration = getRepDurationSec(animId);
  const rawCycle =
    overrideCycle01 !== undefined
      ? ((overrideCycle01 % 1) + 1) % 1
      : (((elapsedSec / repDuration) % 1) + 1) % 1;

  const archetype = getTempoArchetype(animId);
  const { depth, phaseIndex } = evaluateBiomechanicalRepCurve(rawCycle, archetype);
  const sine = Math.sin(rawCycle * Math.PI * 2) * 0.5 + 0.5;

  const evaluator = EXERCISE_ANIMATION_REGISTRY[animId];
  const out = evaluator({
    cycle01: rawCycle,
    depth,
    phaseIndex,
    sine,
    eq,
  });
  refinePoseBiomechanics(out.pose);
  return out;
}

export type { AnimationFrameOutput, ExerciseEvaluator };
