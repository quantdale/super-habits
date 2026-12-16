import type { MovementAnimId } from '@/reboot/workout/exerciseTypes';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  athleticRepCurve,
  type AnimationFrameOutput,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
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
function getRepDurationSec(animId: MovementAnimId): number {
  switch (animId) {
    case 'jump_rope':
    case 'high_knees':
      return 0.72;
    case 'cardio_run':
      return 0.74;
    case 'battle_rope_waves':
    case 'jumping_jack':
      return 0.92;
    case 'cardio_bike':
    case 'assault_air_bike':
    case 'incline_treadmill_walk':
    case 'mountain_climber':
      return 1.15;
    case 'bicycle_crunch':
    case 'flutter_kicks':
    case 'sled_push':
      return 1.45;
    case 'farmer_carry':
    case 'suitcase_carry':
    case 'split_jump_lunge':
    case 'skater_hop':
    case 'jump_squat':
      return 1.85;
    case 'cardio_row':
    case 'ski_erg':
    case 'kettlebell_swing':
    case 'kettlebell_snatch':
    case 'medicine_ball_slam':
      return 2.4;
    case 'burpee':
    case 'box_jump':
    case 'broad_jump':
    case 'power_clean':
    case 'kettlebell_clean_and_press':
    case 'barbell_thruster':
      return 3.6;
    case 'turkish_get_up':
    case 'hamstring_inchworm':
    case 'prone_ytwl_raises':
    case 'jefferson_curl':
    case 'worlds_greatest_stretch':
    case 'ninety_ninety_hip_switch':
    case 'scorpion_twist':
      return 4.4;
    case 'plank':
    case 'side_plank':
    case 'hollow_body':
    case 'l_sit_hold':
    case 'wall_sit':
    case 'dead_hang':
    case 'copenhagen_plank':
    case 'bear_plank_hold':
    case 'childs_pose_lat_stretch':
    case 'pigeon_stretch':
    case 'deep_squat_pry':
      return 4.0;
    default:
      return 3.0;
  }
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

  const { depth, phaseIndex } = athleticRepCurve(rawCycle);
  const sine = Math.sin(rawCycle * Math.PI * 2) * 0.5 + 0.5;

  const evaluator = EXERCISE_ANIMATION_REGISTRY[animId];
  return evaluator({
    cycle01: rawCycle,
    depth,
    phaseIndex,
    sine,
    eq,
  });
}

export type { AnimationFrameOutput, ExerciseEvaluator };
