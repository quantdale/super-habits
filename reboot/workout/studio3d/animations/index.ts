import type { ExerciseDemoEntry, MovementAnimId } from '@/reboot/workout/exerciseTypes';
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
import { applyExerciseFit, type ExerciseFit } from '@/reboot/workout/studio3d/exerciseFit';
import { EXERCISE_FITS } from '@/reboot/workout/studio3d/exerciseFits';
import { settleEquipment } from '@/reboot/workout/studio3d/settleEquipment';
import { getCycle01 } from '@/reboot/workout/studio3d/repTiming';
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
 * Evaluates one frame of an exercise: places its equipment and returns the pose for the mannequin.
 * `overrideCycle01` (0..1) shows a fixed point of the rep instead of the playback position.
 */
export function evaluateExerciseAnimation(
  exercise: Pick<ExerciseDemoEntry, 'animId' | 'tempo'>,
  elapsedSec: number,
  eq: EquipmentSet,
  overrideCycle01?: number,
  fit: ExerciseFit | undefined = EXERCISE_FITS[exercise.animId],
): AnimationFrameOutput {
  eq.hideAll();
  const { animId } = exercise;
  const rawCycle =
    overrideCycle01 !== undefined
      ? ((overrideCycle01 % 1) + 1) % 1
      : getCycle01(exercise, elapsedSec);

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
  if (fit) applyExerciseFit(out.pose, eq, fit);
  settleEquipment(eq, out.pose);
  return out;
}

export type { AnimationFrameOutput, ExerciseEvaluator };
