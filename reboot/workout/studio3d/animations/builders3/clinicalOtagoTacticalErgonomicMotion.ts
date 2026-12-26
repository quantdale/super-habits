import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import {
  evalOtagoAndNeuro,
  type OtagoNeuroKind,
  type OtagoNeuroStyle,
} from '@/reboot/workout/studio3d/animations/builders3/clinical/otagoAndNeuro';
import {
  evalRehabPosture,
  type RehabPostureKind,
  type RehabPostureStyle,
} from '@/reboot/workout/studio3d/animations/builders3/clinical/rehabPosture';
import {
  evalTacticalAndHighland,
  type TacticalHighlandKind,
  type TacticalHighlandStyle,
} from '@/reboot/workout/studio3d/animations/builders3/clinical/tacticalAndHighland';
import {
  evalErgoAndTravel,
  type ErgoTravelKind,
  type ErgoTravelStyle,
} from '@/reboot/workout/studio3d/animations/builders3/clinical/ergonomicAndTravel';
import type { ClinicalEquipKind } from '@/reboot/workout/studio3d/animations/builders3/clinical/shared';

export type ClinicalTacticalKind =
  OtagoNeuroKind | RehabPostureKind | TacticalHighlandKind | ErgoTravelKind;

export type ClinicalTacticalStyle =
  OtagoNeuroStyle | RehabPostureStyle | TacticalHighlandStyle | ErgoTravelStyle;

export type ClinicalTacticalSpec = {
  kind: ClinicalTacticalKind;
  style?: ClinicalTacticalStyle;
  equip?: ClinicalEquipKind;
  rom?: number;
  isHold?: boolean;
  variant?: number;
};

/**
 * Dispatcher for Otago falls-prevention/balance, clinical neuro/posture, tactical athlete,
 * armlifting grip, Highland games, and ergonomic/travel drills.
 * Modular evaluators live in `builders3/clinical/`.
 */
export function createClinicalTacticalEvaluator(spec: ClinicalTacticalSpec): ExerciseEvaluator {
  const { kind, style, equip = 'none', rom = 1, isHold = false, variant = 0 } = spec;

  return (ctx) => {
    switch (kind) {
      case 'otago_tandem_walk':
      case 'otago_heel_toe_walk':
      case 'otago_side_step_turn':
      case 'lsvt_big_floor_to_sky':
      case 'lsvt_big_step_and_reach':
      case 'osteogenic_heel_drop':
        return evalOtagoAndNeuro(ctx, {
          kind,
          style: style as OtagoNeuroStyle | undefined,
          equip,
          rom,
          isHold,
          variant,
        });

      case 'postpartum_knee_fallout':
      case 'postpartum_supine_heel_slide':
      case 'schroth_axial_wall_traction':
      case 'frozen_shoulder_pendulum':
      case 'band_joint_distraction':
        return evalRehabPosture(ctx, {
          kind,
          style: style as RehabPostureStyle | undefined,
          equip,
          rom,
          isHold,
          variant,
        });

      case 'tactical_hand_release_pushup':
      case 'tactical_overhead_yeet_throw':
      case 'tactical_low_crawl':
      case 'tactical_casualty_drag':
      case 'tactical_ruck_step_march':
      case 'armlifting_hub_pinch_lift':
      case 'armlifting_thick_bar_hold':
      case 'highland_weight_over_bar':
      case 'highland_sheaf_fork_toss':
        return evalTacticalAndHighland(ctx, {
          kind,
          style: style as TacticalHighlandStyle | undefined,
          equip,
          rom,
          isHold,
          variant,
        });

      case 'ergo_desk_wrist_tendon_glide':
      case 'ergo_desk_thoracic_extension':
      case 'ergo_standing_hip_shift':
      case 'travel_seated_dvt_pump':
        return evalErgoAndTravel(ctx, {
          kind,
          style: style as ErgoTravelStyle | undefined,
          equip,
          rom,
          isHold,
          variant,
        });

      default: {
        const _exhaustive: never = kind;
        return _exhaustive;
      }
    }
  };
}
