import * as THREE from 'three';
import { solveTwoBoneIK } from '@/reboot/workout/studio3d/rigSolver';
import { RIG_DIMS, type RigPose } from '@/reboot/workout/studio3d/rigTypes';
import type { MovementAnimId } from '@/reboot/workout/exerciseTypes';
import { EXPANDED_ANIM_TIMING } from '@/reboot/workout/studio3d/animations/expanded';
import { EXPANDED_ANIM_TIMING_2 } from '@/reboot/workout/studio3d/animations/expanded2';
import { EXPANDED_ANIM_TIMING_3 } from '@/reboot/workout/studio3d/animations/expanded3';
import { ATHLETIC_RACKET_ANIM_TIMING } from '@/reboot/workout/studio3d/animations/athleticRacket';

/**
 * Biomechanical tempo archetypes calibrated from real human exercise videos.
 * Every archetype preserves canonical phase anchors:
 *   - cycle01 = 0.00 -> depth = 0 (start / lockout / top)
 *   - cycle01 = 0.50 -> depth = 1 (peak / bottom / turnaround)
 *   - C1 periodic continuity across 0.99 -> 0.00 (zero jerk, zero dead-stop freeze)
 */
export type TempoArchetype =
  | 'strength_controlled' // 3-1-1 controlled eccentric, brief loaded turnaround, crisp concentric
  | 'hypertrophy_stretch' // smooth slow eccentric, soft elastic turnaround, steady concentric
  | 'explosive_ballistic' // fast hip/leg drive, floaty apex, controlled catch/return
  | 'plyo_rhythmic' // elastic sinusoidal bounce, zero dead pause
  | 'mobility_flow' // slow liquid continuous wave with gentle end-range dwell
  | 'isometric_breathe'; // subtle diaphragmatic micro-motion around hold posture

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function gentleEase01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const s3 = c * c * (3 - 2 * c);
  const s5 = c * c * c * (c * (c * 6 - 15) + 10);
  return s3 * 0.72 + s5 * 0.28;
}

/**
 * Evaluates a biomechanically lifelike rep curve (`depth` in [0, 1] and `phaseIndex` 0..3)
 * for a given tempo archetype. Unlike a rigid flat-topped trapezoid, every curve uses C1/C2
 * transitions with realistic eccentric/concentric asymmetry so transitions feel fluid.
 */
export function evaluateBiomechanicalRepCurve(
  cycle01: number,
  archetype: TempoArchetype = 'strength_controlled',
): { depth: number; phaseIndex: 0 | 1 | 2 | 3 } {
  const t = ((cycle01 % 1) + 1) % 1;

  switch (archetype) {
    case 'plyo_rhythmic': {
      // Smooth elastic cosine wave: 0 at t=0, 1 at t=0.5, 0 at t=1
      const depth = 0.5 - 0.5 * Math.cos(t * Math.PI * 2);
      const phaseIndex: 0 | 1 | 2 | 3 = t < 0.35 ? 0 : t < 0.55 ? 1 : t < 0.88 ? 2 : 3;
      return { depth, phaseIndex };
    }

    case 'explosive_ballistic': {
      // Controlled load (0..0.42), elastic turnaround (0.42..0.50), crisp drive (0.50..0.84), floaty lockout (0.84..1.0)
      if (t < 0.42) {
        return { depth: gentleEase01(t / 0.42), phaseIndex: 0 };
      }
      if (t < 0.5) {
        const u = (t - 0.42) / 0.08;
        return { depth: 1 - 0.01 * Math.sin(u * Math.PI), phaseIndex: 1 };
      }
      if (t < 0.84) {
        const u = (t - 0.5) / 0.34;
        return { depth: 1 - smoothstep01(u), phaseIndex: 2 };
      }
      return { depth: 0, phaseIndex: 3 };
    }

    case 'hypertrophy_stretch': {
      // Slow eccentric (0..0.44), soft stretch dwell (0.44..0.54), steady concentric (0.54..0.88), brief breath (0.88..1.0)
      if (t < 0.44) {
        return { depth: gentleEase01(t / 0.44), phaseIndex: 0 };
      }
      if (t < 0.54) {
        return { depth: 1, phaseIndex: 1 };
      }
      if (t < 0.88) {
        return { depth: 1 - gentleEase01((t - 0.54) / 0.34), phaseIndex: 2 };
      }
      return { depth: 0, phaseIndex: 3 };
    }

    case 'mobility_flow': {
      // Continuous liquid wave with soft dwell at peak stretch (0.42..0.54)
      if (t < 0.42) {
        return { depth: gentleEase01(t / 0.42), phaseIndex: 0 };
      }
      if (t < 0.54) {
        return { depth: 1, phaseIndex: 1 };
      }
      if (t < 0.9) {
        return { depth: 1 - gentleEase01((t - 0.54) / 0.36), phaseIndex: 2 };
      }
      return { depth: 0, phaseIndex: 3 };
    }

    case 'isometric_breathe': {
      const depth = 0.5 - 0.5 * Math.cos(t * Math.PI * 2);
      const phaseIndex: 0 | 1 | 2 | 3 = t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3;
      return { depth, phaseIndex };
    }

    case 'strength_controlled':
    default: {
      // Smooth C2 eccentric (0..0.40), loaded pause (0.40..0.50), strong concentric (0.50..0.84), lockout (0.84..1.0)
      if (t < 0.4) {
        return { depth: gentleEase01(t / 0.4), phaseIndex: 0 };
      }
      if (t < 0.5) {
        return { depth: 1, phaseIndex: 1 };
      }
      if (t < 0.84) {
        return { depth: 1 - gentleEase01((t - 0.5) / 0.34), phaseIndex: 2 };
      }
      return { depth: 0, phaseIndex: 3 };
    }
  }
}

const EXPLOSIVE_ANIMS = new Set<MovementAnimId>([
  'kettlebell_swing',
  'kettlebell_snatch',
  'kettlebell_clean_and_press',
  'power_clean',
  'medicine_ball_slam',
  'box_jump',
  'broad_jump',
  'jump_squat',
  'plyo_clap_push_up',
  'barbell_thruster',
  'dumbbell_thruster',
  'bar_muscle_up',
  'burpee',
  'split_jump_lunge',
  'alternating_step_up_jumps',
  'kneeling_squat_jump',
  'surrender_squat_jump',
  'half_kneeling_lunge_jump',
  'rotational_med_ball_slam',
  'agility_jump_squat',
]);

const PLYO_RHYTHMIC_ANIMS = new Set<MovementAnimId>([
  'jump_rope',
  'high_knees',
  'cardio_run',
  'battle_rope_waves',
  'jumping_jack',
  'cardio_bike',
  'assault_air_bike',
  'incline_treadmill_walk',
  'backward_treadmill_walk',
  'heel_to_toe_walk',
  'sumo_squat_pulse',
  'mountain_climber',
  'bicycle_crunch',
  'flutter_kicks',
  'l_sit_flutter_kicks',
  'skater_hop',
  'farmer_carry',
  'suitcase_carry',
  'sled_push',
  'cardio_row',
  'ski_erg',
  'a_skip',
  'pogo_jumps',
  'single_leg_pogo_hops',
  'double_leg_lateral_hops',
  'rapid_split_stance_switches',
  'plate_toe_taps',
  'agility_in_in_out_out',
  'agility_icky_shuffle',
  'plate_halo_rotational_lunge',
]);

const ISOMETRIC_ANIMS = new Set<MovementAnimId>([
  'plank',
  'side_plank',
  'hollow_body',
  'l_sit_hold',
  'wall_sit',
  'dead_hang',
  'copenhagen_plank',
  'bear_plank_hold',
  'plate_pinch_hold',
  'elevated_side_plank_leg_lift',
  'weighted_diaphragmatic_breathing',
  'isometric_split_squat_hold',
  'single_leg_ball_bridge_hold',
  'floating_heel_isometric_hold',
  'couch_stretch',
  'supine_butterfly_stretch',
  'seated_figure_four_stretch',
  'single_leg_balance_hold',
  'behind_back_chest_opener',
  'bar_assisted_ql_stretch',
  'kneeling_tibialis_toe_stretch',
  'stair_calf_stretch',
  'lateral_dead_hang',
]);

const MOBILITY_FLOW_ANIMS = new Set<MovementAnimId>([
  'worlds_greatest_stretch',
  'cat_cow',
  'thread_the_needle',
  'open_book_rotation',
  'thoracic_foam_roll',
  'cobra_stretch',
  'childs_pose_lat_stretch',
  'jefferson_curl',
  'ninety_ninety_hip_switch',
  'pigeon_stretch',
  'half_kneeling_hip_flexor',
  'deep_squat_pry',
  'cossack_squat_shift',
  'frog_groin_stretch',
  'downward_dog_pedal',
  'hamstring_inchworm',
  'figure_four_glute_stretch',
  'wall_angels',
  'band_pull_apart',
  'band_dislocate',
  'cable_external_rotation',
  'prone_ytwl_raises',
  'knee_to_wall_ankle',
  'scorpion_twist',
  'crab_reach',
  'wrist_mobility_rock',
  'standing_hip_cars',
  'quadruped_hip_circles',
  'kneeling_adductor_rockback',
  'seated_hip_flexor_lifts',
  'seated_pancake_side_bend',
  'ninety_ninety_good_morning',
  'half_kneeling_hamstring_rock',
  'reverse_tabletop_bridge',
  'back_bridge_arch',
  'kneeling_camel_backbend',
  'prone_hip_windshield_wipers',
  'duck_walk',
  'standing_leg_swings',
  'wide_forward_fold_sway',
  'quadruped_rock_back',
  'seated_cat_cow',
  'wall_t_spine_rotation',
  'ankle_circles_rocks',
  'plantar_foot_rolling',
  'half_kneeling_tibial_rotation',
  'scapular_push_up',
  'prone_shoulder_swimmers',
  'prone_90_90_shoulder_rotation',
  'prone_handcuff_retraction',
  'prone_serrano_press',
  'seated_db_external_rotation',
  'supine_db_internal_rotation',
  'cable_90_90_external_rotation',
  'cable_face_pull_to_y_raise',
  'cable_diagonal_flexion',
  'banded_serratus_hug',
  'prone_dowel_pass_through',
]);

export function getTempoArchetype(animId: MovementAnimId): TempoArchetype {
  const expanded =
    EXPANDED_ANIM_TIMING[animId] ??
    EXPANDED_ANIM_TIMING_2[animId] ??
    EXPANDED_ANIM_TIMING_3[animId] ??
    ATHLETIC_RACKET_ANIM_TIMING[animId];
  if (expanded) return expanded.archetype;
  if (ISOMETRIC_ANIMS.has(animId)) return 'isometric_breathe';
  if (EXPLOSIVE_ANIMS.has(animId)) return 'explosive_ballistic';
  if (PLYO_RHYTHMIC_ANIMS.has(animId)) return 'plyo_rhythmic';
  if (MOBILITY_FLOW_ANIMS.has(animId)) return 'mobility_flow';
  return 'strength_controlled';
}

// ---------------------------------------------------------------------------
// Capsule geometry helpers for smooth, zero-pop anti-clipping
// ---------------------------------------------------------------------------
const _ab = new THREE.Vector3();
const _ap = new THREE.Vector3();
const _closest = new THREE.Vector3();
const _delta = new THREE.Vector3();
const _spineU = new THREE.Vector3();
const _torsoRight = new THREE.Vector3();
const _torsoFwd = new THREE.Vector3();
const _shL = new THREE.Vector3();
const _shR = new THREE.Vector3();
const _elL = new THREE.Vector3();
const _elR = new THREE.Vector3();
const _torsoBot = new THREE.Vector3();
const _torsoTop = new THREE.Vector3();

function closestPointOnSegment(
  p: THREE.Vector3,
  a: THREE.Vector3,
  b: THREE.Vector3,
  out: THREE.Vector3,
): THREE.Vector3 {
  _ab.subVectors(b, a);
  const lenSq = _ab.lengthSq();
  if (lenSq < 1e-8) return out.copy(a);
  _ap.subVectors(p, a);
  const t = THREE.MathUtils.clamp(_ap.dot(_ab) / lenSq, 0, 1);
  return out.copy(a).addScaledVector(_ab, t);
}

/**
 * Smoothly refines a RigPose after evaluation to guarantee:
 * 1. Natural scapulohumeral elevation when arms reach overhead (prevents robotic frozen shoulders).
 * 2. Smooth elbow-pole deflection away from torso & head capsules (prevents elbow/forearm clipping
 *    without ever detaching gripped hands from bars, dumbbells, kettlebells, or cables).
 * 3. Smooth bilateral symmetry preservation (identical left/right logic).
 */
export function refinePoseBiomechanics(pose: RigPose): RigPose {
  // Compute orthonormal torso basis
  _spineU.subVectors(pose.ribcage, pose.pelvis);
  const spineLen = _spineU.length();
  if (spineLen < 1e-4) return pose;
  _spineU.divideScalar(spineLen);

  _torsoFwd.copy(pose.torsoForward);
  if (_torsoFwd.lengthSq() < 1e-6) _torsoFwd.set(0, 0, 1);
  else _torsoFwd.normalize();

  _torsoRight.crossVectors(_torsoFwd, _spineU);
  if (_torsoRight.lengthSq() < 1e-5) {
    _torsoRight.copy(pose.torsoRight);
    if (_torsoRight.lengthSq() < 1e-6) _torsoRight.set(-1, 0, 0);
    else _torsoRight.normalize();
  } else {
    _torsoRight.normalize();
  }

  // 1. Natural scapulohumeral rhythm: subtle clavicular lift when hands rise overhead
  const shBaseL = _shL.copy(pose.ribcage).addScaledVector(_torsoRight, -RIG_DIMS.shoulderHalfWidth);
  const shBaseR = _shR.copy(pose.ribcage).addScaledVector(_torsoRight, RIG_DIMS.shoulderHalfWidth);

  if (pose.shoulderLiftL === undefined) {
    const relL = _delta.subVectors(pose.handL, shBaseL).dot(_spineU);
    if (relL > 0.22) {
      pose.shoulderLiftL = Math.min(0.032, (relL - 0.22) * 0.085);
    }
  }
  if (pose.shoulderLiftR === undefined) {
    const relR = _delta.subVectors(pose.handR, shBaseR).dot(_spineU);
    if (relR > 0.22) {
      pose.shoulderLiftR = Math.min(0.032, (relR - 0.22) * 0.085);
    }
  }

  // 2. Solve current elbows and smoothly bias elbow poles away from torso & head capsules
  //    (Never moves gripped hands; only refines the pole vector smoothly when an elbow gets too close!)
  solveTwoBoneIK(shBaseL, pose.handL, RIG_DIMS.upperArm, RIG_DIMS.forearm, pose.elbowPoleL, _elL);
  solveTwoBoneIK(shBaseR, pose.handR, RIG_DIMS.upperArm, RIG_DIMS.forearm, pose.elbowPoleR, _elR);

  _torsoBot.lerpVectors(pose.pelvis, pose.ribcage, 0.15);
  _torsoTop.lerpVectors(pose.pelvis, pose.ribcage, 0.85);

  const nudgeElbowPole = (
    elbow: THREE.Vector3,
    pole: THREE.Vector3,
    outwardSign: number, // -1 for Left (-torsoRight), +1 for Right (+torsoRight)
  ) => {
    // Torso capsule clearance (minimum 13.5cm from centerline)
    closestPointOnSegment(elbow, _torsoBot, _torsoTop, _closest);
    _delta.subVectors(elbow, _closest);
    const distTorso = _delta.length();
    if (distTorso < 0.135) {
      const weight = smoothstep01((0.135 - distTorso) / 0.055) * 0.55;
      // Push pole smoothly outward along anatomical lateral side
      pole.addScaledVector(_torsoRight, outwardSign * weight).normalize();
    }

    // Head sphere clearance (minimum 12cm from head center)
    _delta.subVectors(elbow, pose.head);
    const distHead = _delta.length();
    if (distHead < 0.12 && distHead > 1e-4) {
      const weight = smoothstep01((0.12 - distHead) / 0.05) * 0.65;
      _delta.divideScalar(distHead);
      pole.addScaledVector(_delta, weight).normalize();
    }
  };

  nudgeElbowPole(_elL, pose.elbowPoleL, -1);
  nudgeElbowPole(_elR, pose.elbowPoleR, 1);

  return pose;
}
