import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { HeldEquipKind } from '@/reboot/workout/studio3d/animations/builders/common';
import {
  evaluateForearmWristTendon,
  type ForearmWristKind,
} from '@/reboot/workout/studio3d/animations/builders4/tendon/forearmWrist';
import {
  evaluateShoulderCuffTendon,
  type ShoulderCuffKind,
} from '@/reboot/workout/studio3d/animations/builders4/tendon/shoulderCuff';
import {
  evaluateLowerTendon,
  type LowerTendonKind,
} from '@/reboot/workout/studio3d/animations/builders4/tendon/lowerTendon';
import {
  evaluateKneelingAndFloor,
  type KneelingFloorKind,
} from '@/reboot/workout/studio3d/animations/builders4/tendon/kneelingAndFloor';
import type { TendonEvalContext } from '@/reboot/workout/studio3d/animations/builders4/tendon/shared';

export type TendonJointLongevityKind =
  ForearmWristKind | ShoulderCuffKind | LowerTendonKind | KneelingFloorKind;

export type TendonJointLongevitySpec = {
  kind: TendonJointLongevityKind;
  equip?: HeldEquipKind;
  rom?: number;
  isHold?: boolean;
  variant?: number;
};

const FOREARM_WRIST_KINDS = new Set<string>([
  'tendon_tyler_twist_eccentric',
  'tendon_offset_hammer_pronation_supination',
  'tendon_radial_ulnar_deviation_lever',
  'tendon_wrist_extensor_iso_eccentric',
  'tendon_nerve_glide_floss',
]);

const SHOULDER_CUFF_KINDS = new Set<string>([
  'tendon_90_90_cuff_er_catch',
  'tendon_side_lying_sleeper_stretch',
  'tendon_side_lying_powell_er',
  'tendon_serratus_foam_wall_slide',
  'tendon_prone_incline_ytwl_cuff',
]);

const LOWER_TENDON_KINDS = new Set<string>([
  'tendon_spanish_squat_iso',
  'tendon_slant_board_decline_single_leg',
  'tendon_bent_knee_soleus_achilles',
  'tendon_rathleff_plantar_calf_raise',
  'tendon_ankle_4way_eversion_band',
  'tendon_short_foot_big_toe_iso',
  'tendon_copenhagen_adductor_plank',
  'tendon_single_leg_wall_sit_iso',
  'tendon_single_leg_hip_thrust_bridge',
]);

export function createTendonJointLongevityEvaluator(
  spec: TendonJointLongevitySpec,
): ExerciseEvaluator {
  const { kind, equip = 'none', rom = 1, isHold = false, variant = 0 } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const t = ((cycle01 % 1) + 1) % 1;
    const rad = t * Math.PI * 2;
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);
    const wave = 0.5 - 0.5 * cos;
    const br = sin * 0.01;
    const d = (isHold ? 0.82 + sin * 0.04 : depth) * rom;
    const drive = (isHold ? 0.84 + sin * 0.04 : 1 - depth) * rom;

    const ctx: TendonEvalContext = {
      depth,
      phaseIndex,
      cycle01,
      eq,
      equip,
      rom,
      isHold,
      variant,
      t,
      sin,
      cos,
      wave,
      br,
      d,
      drive,
    };

    if (FOREARM_WRIST_KINDS.has(kind)) {
      return evaluateForearmWristTendon(kind as ForearmWristKind, ctx);
    }
    if (SHOULDER_CUFF_KINDS.has(kind)) {
      return evaluateShoulderCuffTendon(kind as ShoulderCuffKind, ctx);
    }
    if (LOWER_TENDON_KINDS.has(kind)) {
      return evaluateLowerTendon(kind as LowerTendonKind, ctx);
    }
    return evaluateKneelingAndFloor(kind as KneelingFloorKind, ctx);
  };
}
