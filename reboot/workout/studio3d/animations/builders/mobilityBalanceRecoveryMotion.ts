import * as THREE from 'three';
import {
  makeQuadrupedPose,
  makeSeatedBase,
  makeStandingBase,
  positionBarBetween,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  makeHalfKneelingBase,
  makeTallKneelingBase,
  mountHeldEquipment,
  showTurfTrack,
  transformPoseWorld,
  type HeldEquipKind,
} from '@/reboot/workout/studio3d/animations/builders/common';
import { JOINTS } from '@/reboot/workout/studio3d/animations/builders/mobility/joints';
import { DYNAMIC } from '@/reboot/workout/studio3d/animations/builders/mobility/dynamic';
import { SUPINE } from '@/reboot/workout/studio3d/animations/builders/mobility/supine';
import { WALK } from '@/reboot/workout/studio3d/animations/builders/mobility/walk';
import { KNEEL } from '@/reboot/workout/studio3d/animations/builders/mobility/kneel';
import { RELEASE } from '@/reboot/workout/studio3d/animations/builders/mobility/release';
import { BALANCE } from '@/reboot/workout/studio3d/animations/builders/mobility/balance';
import type {
  MobilityOptions,
  Motion,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';

const MOTIONS = {
  ...BALANCE,
  ...JOINTS,
  ...RELEASE,
  ...DYNAMIC,
  ...WALK,
  ...KNEEL,
  ...SUPINE,
} satisfies Record<string, Motion>;

export type MobilityBalanceKind =
  | keyof typeof MOTIONS
  // Static & PNF Stretching
  | 'stretch_standing_hamstring'
  | 'stretch_standing_quad'
  | 'stretch_standing_calf_wall'
  | 'stretch_standing_chest_wall'
  | 'stretch_standing_lat_side'
  | 'stretch_standing_tricep'
  | 'stretch_standing_neck'
  | 'stretch_standing_cross_arm'
  | 'stretch_seated_hamstring'
  | 'stretch_seated_butterfly'
  | 'stretch_seated_pancake'
  | 'stretch_seated_twist'
  | 'stretch_seated_figure_four'
  | 'stretch_kneeling_hip_flexor'
  | 'stretch_kneeling_couch'
  | 'stretch_kneeling_adductor'
  | 'stretch_kneeling_wrist'
  | 'stretch_supine_hamstring_band'
  | 'stretch_supine_figure_four'
  | 'stretch_supine_twist'
  | 'stretch_supine_knee_to_chest'
  | 'stretch_supine_happy_baby'
  | 'stretch_prone_cobra'
  | 'stretch_prone_quad'
  | 'stretch_prone_pec'
  | 'stretch_childs_pose'
  | 'stretch_pigeon'
  | 'stretch_frog'
  | 'stretch_downward_dog'
  // Dynamic Mobility & Joint CARs
  | 'car_neck'
  | 'car_shoulder'
  | 'car_scapula'
  | 'car_thoracic'
  | 'car_hip_standing'
  | 'car_hip_quadruped'
  | 'car_ankle'
  | 'car_wrist'
  | 'mob_worlds_greatest'
  | 'mob_cat_cow'
  | 'mob_thread_needle'
  | 'mob_open_book'
  | 'mob_ninety_ninety'
  | 'mob_deep_squat_pry'
  | 'mob_cossack_shift'
  | 'mob_leg_swings_sagittal'
  | 'mob_leg_swings_frontal'
  | 'mob_arm_circles'
  | 'mob_trunk_twist'
  | 'mob_dowel_pass_through'
  | 'mob_walking_warmup_turf'
  | 'mob_knee_to_wall_ankle'
  // Balance, Proprioception & Vestibular Coordination
  | 'bal_single_leg_stance'
  | 'bal_vestibular_head_turn'
  | 'bal_star_excursion'
  | 'bal_clock_taps'
  | 'bal_hip_airplane'
  | 'bal_tandem_walk_turf'
  | 'bal_pad_squat_reach'
  | 'bal_contralateral_march'
  // Myofascial Release (Foam Roller & Lacrosse Ball) & Recovery Breathing
  | 'mfr_foam_thoracic'
  | 'mfr_foam_quad'
  | 'mfr_foam_hamstring_calf'
  | 'mfr_foam_glute_it'
  | 'mfr_foam_lat'
  | 'mfr_lacrosse_plantar'
  | 'mfr_lacrosse_glute_pec'
  | 'rec_breathing_supine_90_90'
  | 'rec_breathing_crocodile'
  | 'rec_breathing_seated_box';

export type MobilityBalanceSpec = Omit<MobilityOptions, 'variant'> & {
  kind: MobilityBalanceKind;
  equip?: HeldEquipKind;
  isHold?: boolean;
  onBalancePad?: boolean;
  useSlantBoard?: boolean;
  useYogaBlock?: boolean;
  /** Direction/variant selector (0..3) */
  variant?: number | string;
};

export function createMobilityBalanceEvaluator(spec: MobilityBalanceSpec): ExerciseEvaluator {
  if (spec.kind in MOTIONS) {
    const motion = MOTIONS[spec.kind as keyof typeof MOTIONS];
    return (ctx) => motion(ctx, spec as MobilityOptions);
  }
  const {
    kind,
    equip = 'none',
    rom = 1,
    isHold = false,
    onBalancePad = false,
    useSlantBoard = false,
    useYogaBlock = false,
    variant = 0,
  } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const t = ((cycle01 % 1) + 1) % 1;
    const rad = t * Math.PI * 2;
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);
    const wave = 0.5 - 0.5 * cos;
    const d = isHold ? 0.84 + sin * 0.06 : depth * rom;

    if (onBalancePad) eq.use('balancePad');
    if (useSlantBoard) eq.use('slantBoard');
    if (useYogaBlock) {
      const yb = eq.use('yogaBlock');
      yb.root.position.set(0, 0, 0.34);
    }

    // -----------------------------------------------------------------------
    // 1. BALANCE, PROPRIOCEPTION & VESTIBULAR COORDINATION
    // -----------------------------------------------------------------------
    if (kind.startsWith('bal_')) {
      const footY = useSlantBoard ? 0.12 : onBalancePad ? 0.054 : 0.002;
      if (kind === 'bal_tandem_walk_turf') {
        showTurfTrack(eq, { scrollCycle: t * 1.5, scrollDir: -1, showGrid: true });
        const pose = makeStandingBase(0.88, 0.02, 0.04);
        pose.footL.set(0.02, 0.004 + Math.max(0, cos) * 0.08, sin * 0.34);
        pose.footR.set(-0.02, 0.004 + Math.max(0, -cos) * 0.08, -sin * 0.34);
        pose.handL.set(0.56, 1.24 + sin * 0.04, 0.02);
        pose.handR.set(-0.56, 1.24 - sin * 0.04, 0.02);
        return { pose, phaseIndex, contraction01: 0.65, cycle01 };
      }

      if (kind === 'bal_star_excursion' || kind === 'bal_clock_taps') {
        eq.use('dotMat');
        const dirs: [number, number][] = [
          [0, 0.58],
          [-0.44, -0.44],
          [0.44, -0.44],
          [-0.58, 0],
        ];
        const seg = Math.floor(t * dirs.length) % dirs.length;
        const local = t * dirs.length - Math.floor(t * dirs.length);
        const reach = Math.sin(local * Math.PI) * rom;
        const [tx, tz] = dirs[seg];
        const pose = makeStandingBase(0.86 - reach * 0.24, 0.08 + reach * 0.2, 0.1);
        pose.footL.set(0.06, footY, 0);
        pose.footR.set(-0.08 + tx * reach, 0.04 + (1 - reach) * 0.08, tz * reach);
        pose.handL.set(0.36, pose.pelvis.y + 0.16, 0.12);
        pose.handR.set(-0.36, pose.pelvis.y + 0.16, 0.12);
        return { pose, phaseIndex, contraction01: reach, cycle01 };
      }

      if (kind === 'bal_hip_airplane') {
        const open = sin * 0.58;
        const pose = makeStandingBase(0.84, 1.02, 0.1);
        pose.pelvis.z = -0.18;
        pose.ribcage.set(0, 1.04, 0.22);
        pose.head.set(0, 1.14, 0.4);
        pose.torsoForward.set(Math.sin(open), -0.82, Math.cos(open) * 0.55).normalize();
        pose.footL.set(0.06, footY, 0.02);
        pose.footR.set(-0.06, 0.72, -0.78);
        pose.handL.set(0.54, 1.08 + open * 0.24, 0.22);
        pose.handR.set(-0.54, 1.08 - open * 0.24, 0.22);
        return { pose, phaseIndex, contraction01: Math.abs(sin), cycle01 };
      }

      if (kind === 'bal_contralateral_march') {
        showTurfTrack(eq, { showGrid: true, showLane: false });
        const liftL = Math.max(0, sin);
        const liftR = Math.max(0, -sin);
        const pose = makeStandingBase(0.88, 0.02, 0.14);
        pose.footL.set(0.13, footY + liftL * 0.42, liftL * 0.22);
        pose.footR.set(-0.13, footY + liftR * 0.42, liftR * 0.22);
        pose.handL.set(0.24, 0.92 + liftR * 0.76, 0.16 + liftR * 0.12);
        pose.handR.set(-0.24, 0.92 + liftL * 0.76, 0.16 + liftL * 0.12);
        return { pose, phaseIndex, contraction01: Math.abs(sin), cycle01 };
      }

      // Single-leg stance, vestibular head turns, pad squat/reach
      const drop = kind === 'bal_pad_squat_reach' ? d * 0.28 : sin * 0.015;
      const pose = makeStandingBase(0.88 + footY - drop, 0.04 + drop * 0.6, 0.12);
      pose.footL.set(0.06, footY, 0.02);
      pose.footR.set(-0.14, footY + 0.34, 0.16);
      pose.handL.set(0.42, pose.pelvis.y + 0.22, 0.14 + drop * 0.5);
      pose.handR.set(-0.42, pose.pelvis.y + 0.22, 0.14 + drop * 0.5);
      if (kind === 'bal_vestibular_head_turn') {
        pose.headForward = new THREE.Vector3(
          sin * 0.72,
          variant === 1 ? cos * 0.45 : 0,
          0.7,
        ).normalize();
      }
      if (equip !== 'none') mountHeldEquipment(eq, pose, equip);
      return { pose, phaseIndex, contraction01: 0.68, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 2. MYOFASCIAL RELEASE (FOAM ROLLER & LACROSSE BALL) + BREATHING RECOVERY
    // -----------------------------------------------------------------------
    if (kind.startsWith('mfr_') || kind.startsWith('rec_')) {
      eq.floorMat.visible = true;
      if (kind.startsWith('rec_')) {
        const br = sin * 0.02;
        if (kind === 'rec_breathing_seated_box') {
          const pose = makeSeatedBase(0.16, 0, 0, 0.48, 0.32);
          pose.footL.set(0.32, 0.04, 0.48);
          pose.footR.set(-0.32, 0.04, 0.48);
          pose.kneePoleL.set(0.55, 0.78, 0.28).normalize();
          pose.kneePoleR.set(-0.55, 0.78, 0.28).normalize();
          pose.handL.set(0.28, 0.36 + br, 0.24);
          pose.handR.set(-0.28, 0.36 + br, 0.24);
          return { pose, phaseIndex, contraction01: 0.35 + wave * 0.3, cycle01 };
        }
        if (kind === 'rec_breathing_crocodile') {
          const pose = {
            pelvis: new THREE.Vector3(0, 0.19 + br, -0.04),
            ribcage: new THREE.Vector3(0, 0.21 + br, 0.38),
            head: new THREE.Vector3(0, 0.22, 0.58),
            torsoForward: new THREE.Vector3(0, -1, 0),
            torsoRight: new THREE.Vector3(-1, 0, 0),
            handL: new THREE.Vector3(0.12, 0.06, 0.62),
            handR: new THREE.Vector3(-0.12, 0.06, 0.62),
            footL: new THREE.Vector3(0.16, 0.14, -0.84),
            footR: new THREE.Vector3(-0.16, 0.14, -0.84),
            elbowPoleL: new THREE.Vector3(0.85, 0.15, 0.45).normalize(),
            elbowPoleR: new THREE.Vector3(-0.85, 0.15, 0.45).normalize(),
            kneePoleL: new THREE.Vector3(0, 1, 0),
            kneePoleR: new THREE.Vector3(0, 1, 0),
          };
          return { pose, phaseIndex, contraction01: 0.35 + wave * 0.3, cycle01 };
        }
        // Supine 90-90 breathing (feet resting on plyo box)
        const box = eq.use('plyoBox');
        box.root.position.set(0, 0, 0.72);
        const pose = {
          pelvis: new THREE.Vector3(0, 0.12, 0.04),
          ribcage: new THREE.Vector3(0, 0.13 + br, -0.4),
          head: new THREE.Vector3(0, 0.14, -0.6),
          torsoForward: new THREE.Vector3(0, 1, 0),
          torsoRight: new THREE.Vector3(-1, 0, 0),
          handL: new THREE.Vector3(0.14, 0.24 + br, -0.18),
          handR: new THREE.Vector3(-0.14, 0.24 + br, -0.18),
          footL: new THREE.Vector3(0.16, 0.59, 0.68),
          footR: new THREE.Vector3(-0.16, 0.59, 0.68),
          elbowPoleL: new THREE.Vector3(0.8, -0.4, 0.2).normalize(),
          elbowPoleR: new THREE.Vector3(-0.8, -0.4, 0.2).normalize(),
          kneePoleL: new THREE.Vector3(0.1, 0.92, 0.36).normalize(),
          kneePoleR: new THREE.Vector3(-0.1, 0.92, 0.36).normalize(),
        };
        return { pose, phaseIndex, contraction01: 0.3 + wave * 0.35, cycle01 };
      }

      if (kind === 'mfr_lacrosse_plantar') {
        const ball = eq.use('lacrosseBall');
        ball.root.position.set(0.12, 0, 0.14 + sin * 0.06);
        const pose = makeStandingBase(0.88, 0.04, 0.16);
        pose.footL.set(0.12, 0.072, 0.14 + sin * 0.06);
        pose.footR.set(-0.16, 0.002, -0.04);
        return { pose, phaseIndex, contraction01: 0.5, cycle01 };
      }

      if (kind === 'mfr_lacrosse_glute_pec') {
        const ball = eq.use('lacrosseBall');
        const roll = sin * 0.08;
        ball.root.position.set(0.08, 0, 0.02);
        const pose = makeSeatedBase(0.18, roll, -0.24, 0.58, 0.22);
        pose.handL.set(0.28, 0.04, -0.28);
        pose.handR.set(-0.28, 0.04, -0.28);
        return { pose, phaseIndex, contraction01: 0.55, cycle01 };
      }

      const roller = eq.use('foamRoller');
      const roll = sin * 0.14;
      if (kind === 'mfr_foam_quad') {
        roller.root.position.set(0, 0.075, -0.36);
        const pose = makeQuadrupedPose(0);
        pose.pelvis.set(0, 0.36, -0.14 + roll);
        pose.spineMid = new THREE.Vector3(0, 0.37, 0.08 + roll);
        pose.ribcage.set(0, 0.38, 0.3 + roll);
        pose.head.set(0, 0.4, 0.5 + roll);
        pose.handL.set(0.18, 0.04, 0.52);
        pose.handR.set(-0.18, 0.04, 0.52);
        pose.footL.set(0.14, 0.32, -0.94 + roll);
        pose.footR.set(-0.14, 0.32, -0.94 + roll);
        pose.kneePoleL.set(0, 1, 0).normalize();
        pose.kneePoleR.set(0, 1, 0).normalize();
        return { pose, phaseIndex, contraction01: 0.55, cycle01 };
      }

      if (kind === 'mfr_foam_hamstring_calf' || kind === 'mfr_foam_glute_it') {
        roller.root.position.set(0, 0.075, kind === 'mfr_foam_glute_it' ? 0.02 : 0.38);
        const pose = makeSeatedBase(0.24, roll, -0.28, 0.72 + roll, 0.18);
        pose.handL.set(0.28, 0.04, -0.28);
        pose.handR.set(-0.28, 0.04, -0.28);
        pose.footL.set(0.14, 0.18, 0.76 + roll);
        pose.footR.set(-0.14, 0.18, 0.76 + roll);
        return { pose, phaseIndex, contraction01: 0.55, cycle01 };
      }

      // Thoracic & Lat foam roll
      roller.root.position.set(0, 0.075, -0.24);
      const pose = {
        pelvis: new THREE.Vector3(0, 0.22, 0.18 + roll),
        ribcage: new THREE.Vector3(0, 0.26, -0.24 + roll),
        head: new THREE.Vector3(0, 0.24 - wave * 0.08, -0.44 + roll),
        torsoForward: new THREE.Vector3(kind === 'mfr_foam_lat' ? 0.8 : 0, 0.96, 0.24).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.18, 0.34, -0.42 + roll),
        handR: new THREE.Vector3(-0.18, 0.34, -0.42 + roll),
        footL: new THREE.Vector3(0.18, 0.004, 0.64),
        footR: new THREE.Vector3(-0.18, 0.004, 0.64),
        elbowPoleL: new THREE.Vector3(0.7, 0.5, 0.4).normalize(),
        elbowPoleR: new THREE.Vector3(-0.7, 0.5, 0.4).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.9, 0.4).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.9, 0.4).normalize(),
      };
      return { pose, phaseIndex, contraction01: 0.55, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 3. JOINT CARs & DYNAMIC MOBILITY FLOWS
    // -----------------------------------------------------------------------
    if (kind.startsWith('car_') || kind.startsWith('mob_')) {
      if (kind === 'mob_walking_warmup_turf') {
        showTurfTrack(eq, { scrollCycle: t * 1.5, scrollDir: -1 });
        const step = Math.sin(rad);
        const pose = makeStandingBase(0.86, 0.06, 0.16);
        const high = Math.max(0, cos) * 0.44;
        pose.footL.set(0.14, 0.004 + high, step * 0.38);
        pose.footR.set(-0.14, 0.004 + Math.max(0, -cos) * 0.44, -step * 0.38);
        pose.handL.set(0.24, 1.12 + high * 0.5, 0.24);
        pose.handR.set(-0.24, 1.12 + high * 0.5, 0.24);
        return { pose, phaseIndex, contraction01: 0.6, cycle01 };
      }

      if (kind === 'mob_cat_cow' || kind === 'mob_thread_needle' || kind === 'car_hip_quadruped') {
        eq.floorMat.visible = true;
        const pose = makeQuadrupedPose(kind === 'mob_cat_cow' ? sin * 0.06 : 0);
        pose.pelvis.y += 0.06;
        pose.ribcage.y += 0.06;
        pose.head.y += 0.06;
        pose.footL.y += 0.06;
        pose.footR.y += 0.06;
        if (kind === 'mob_thread_needle') {
          const ang = THREE.MathUtils.lerp(-0.35, 2.25, 0.5 + 0.5 * sin);
          pose.handR.set(-0.18 - Math.cos(ang) * 0.46, 0.53 - Math.sin(ang) * 0.35, 0.24);
          pose.elbowPoleR.set(-0.2, 0.1, -0.97).normalize();
        } else if (kind === 'car_hip_quadruped') {
          pose.footR.set(-0.24 - Math.max(0, sin) * 0.24, 0.38 + cos * 0.2, -0.52 + sin * 0.24);
        }
        return { pose, phaseIndex, contraction01: Math.abs(sin), cycle01 };
      }

      if (kind === 'mob_worlds_greatest' || kind === 'mob_knee_to_wall_ankle') {
        eq.floorMat.visible = true;
        if (kind === 'mob_knee_to_wall_ankle') eq.use('studioWall');
        const pose = makeHalfKneelingBase(0.32);
        if (kind === 'mob_worlds_greatest') {
          const open = wave;
          pose.handL.set(0.14 + open * 0.34, 0.14 + open * 1.12, 0.34);
          pose.handR.set(-0.18, 0.04, 0.36);
        } else {
          const rock = wave * 0.14;
          pose.pelvis.z = 0.06 + rock;
          pose.ribcage.z = 0.18 + rock;
          pose.head.z = 0.24 + rock;
          pose.footL.set(0.16, 0.004, 0.24);
          transformPoseWorld(pose, 0, 0, 0.26, 0);
        }
        return { pose, phaseIndex, contraction01: wave, cycle01 };
      }

      if (kind === 'mob_open_book') {
        eq.floorMat.visible = true;
        const open = wave * 1.4;
        const pose = {
          pelvis: new THREE.Vector3(0, 0.22, 0.04),
          ribcage: new THREE.Vector3(0, 0.3, -0.34),
          head: new THREE.Vector3(0, 0.32, -0.54),
          torsoForward: new THREE.Vector3(Math.cos(open), Math.sin(open), 0).normalize(),
          torsoRight: new THREE.Vector3(0, -1, 0),
          handL: new THREE.Vector3(
            0.42 - Math.sin(open) * 0.84,
            0.26 + Math.sin(open * 0.5) * 0.32,
            -0.34,
          ),
          handR: new THREE.Vector3(0.42, 0.22, -0.34),
          footL: new THREE.Vector3(0.34, 0.18, 0.44),
          footR: new THREE.Vector3(0.28, 0.12, 0.44),
          elbowPoleL: new THREE.Vector3(0.3, 0.6, -0.6).normalize(),
          elbowPoleR: new THREE.Vector3(0.3, -0.5, -0.6).normalize(),
          kneePoleL: new THREE.Vector3(0.95, 0.2, 0.2).normalize(),
          kneePoleR: new THREE.Vector3(0.95, 0.1, 0.2).normalize(),
        };
        return { pose, phaseIndex, contraction01: wave, cycle01 };
      }

      if (kind === 'mob_ninety_ninety') {
        eq.floorMat.visible = true;
        const sw = sin;
        const pose = makeSeatedBase(0.16, 0, -0.06, 0.48, 0.32);
        pose.footL.set(0.28 * sw + 0.22, 0.06, 0.48);
        pose.footR.set(0.28 * sw - 0.22, 0.06, 0.28);
        pose.kneePoleL.set(0.55, 0.78, 0.28).normalize();
        pose.kneePoleR.set(-0.55, 0.78, 0.28).normalize();
        pose.handL.set(0.28, 0.5, 0.2);
        pose.handR.set(-0.28, 0.5, 0.2);
        return { pose, phaseIndex, contraction01: Math.abs(sw), cycle01 };
      }

      if (kind === 'mob_deep_squat_pry' || kind === 'mob_cossack_shift') {
        const shiftX = kind === 'mob_cossack_shift' ? sin * 0.32 : sin * 0.06;
        const stance = kind === 'mob_cossack_shift' ? 0.42 : 0.24;
        const pose = makeStandingBase(0.44, 0.34, stance);
        pose.pelvis.x = shiftX;
        pose.ribcage.x = shiftX;
        pose.head.x = shiftX;
        pose.handL.set(shiftX + 0.14, 0.62, 0.28);
        pose.handR.set(shiftX - 0.14, 0.62, 0.28);
        return { pose, phaseIndex, contraction01: 0.72, cycle01 };
      }

      if (kind === 'mob_dowel_pass_through') {
        const pose = makeStandingBase(0.88, 0.02, 0.18);
        const arc = 0.22 + wave * Math.PI * 0.72;
        pose.handL.set(0.48, 1.32 - Math.cos(arc) * 0.42, 0.2 + Math.sin(arc) * 0.36);
        pose.handR.set(-0.48, 1.32 - Math.cos(arc) * 0.42, 0.2 + Math.sin(arc) * 0.36);
        positionBarBetween(eq.use('mobilityDowel').root, pose.handR, pose.handL);
        return { pose, phaseIndex, contraction01: wave, cycle01 };
      }

      // Standing CARs & dynamic swings (neck, shoulder, scapula, thoracic, hip, ankle, wrist, arm circles, trunk twist, leg swings)
      const pose = makeStandingBase(0.88, 0.02, 0.17);
      if (kind === 'car_neck') {
        pose.headForward = new THREE.Vector3(sin * 0.48, cos * 0.38, 0.82).normalize();
      } else if (kind === 'car_shoulder' || kind === 'mob_arm_circles') {
        pose.handL.set(0.32 + Math.abs(sin) * 0.16, 1.32 + cos * 0.44, sin * 0.44);
        pose.handR.set(-0.32 - Math.abs(sin) * 0.16, 1.32 + cos * 0.44, sin * 0.44);
      } else if (kind === 'car_scapula') {
        pose.shoulderLiftL = sin * 0.048;
        pose.shoulderLiftR = sin * 0.048;
        pose.shoulderProtractL = cos * 0.04;
        pose.shoulderProtractR = cos * 0.04;
      } else if (kind === 'car_thoracic' || kind === 'mob_trunk_twist') {
        const tw = sin * 0.65;
        pose.torsoForward.set(Math.sin(tw), 0, Math.cos(tw)).normalize();
        pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();
        pose.handL.set(Math.cos(tw) * 0.46, 1.24, Math.sin(tw) * 0.46);
        pose.handR.set(-Math.cos(tw) * 0.46, 1.24, -Math.sin(tw) * 0.46);
      } else if (
        kind === 'car_hip_standing' ||
        kind === 'mob_leg_swings_sagittal' ||
        kind === 'mob_leg_swings_frontal'
      ) {
        pose.footL.set(0.12, 0.002, 0);
        if (kind === 'mob_leg_swings_frontal') {
          pose.footR.set(-0.16 + sin * 0.56, 0.16 + Math.abs(sin) * 0.28, 0.08);
        } else {
          pose.footR.set(-0.18 - Math.max(0, cos) * 0.2, 0.18 + Math.abs(sin) * 0.36, sin * 0.62);
        }
      } else if (kind === 'car_ankle') {
        pose.footL.set(0.12, 0.002, 0);
        pose.footR.set(-0.16, 0.22, 0.24);
        pose.footForwardR = new THREE.Vector3(sin * 0.45, cos * 0.4, 0.82).normalize();
      } else if (kind === 'car_wrist') {
        pose.handL.set(0.24, 1.12, 0.36);
        pose.handR.set(-0.24, 1.12, 0.36);
        pose.handRollL = sin * 0.9;
        pose.handRollR = -sin * 0.9;
      }
      return { pose, phaseIndex, contraction01: 0.5 + Math.abs(sin) * 0.35, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 4. STATIC & PNF STRETCHING (STANDING, SEATED, KNEELING, SUPINE, PRONE, FLOOR)
    // -----------------------------------------------------------------------
    if (kind === 'stretch_standing_calf_wall' || kind === 'stretch_standing_chest_wall') {
      eq.use('studioWall');
      const pose = makeStandingBase(
        0.86,
        kind === 'stretch_standing_calf_wall' ? 0.32 : 0.06,
        0.16,
      );
      if (kind === 'stretch_standing_calf_wall') {
        const fy = useSlantBoard ? 0.12 : 0.004;
        if (useSlantBoard) {
          pose.pelvis.y += 0.1;
          pose.ribcage.y += 0.1;
          pose.head.y += 0.1;
        }
        pose.handL.set(0.22, 1.32 + (useSlantBoard ? 0.1 : 0), -0.36);
        pose.handR.set(-0.22, 1.32 + (useSlantBoard ? 0.1 : 0), -0.36);
        pose.footL.set(0.14, fy, 0.08);
        pose.footR.set(-0.14, useSlantBoard ? 0.12 : 0.004, useSlantBoard ? 0.08 : 0.52);
      } else {
        pose.handR.set(-0.46, 1.34, -0.34);
        pose.torsoForward.set(0.35, 0, 0.94).normalize();
      }
      return { pose, phaseIndex, contraction01: d, cycle01 };
    }

    if (kind.startsWith('stretch_standing_')) {
      const pose = makeStandingBase(0.88, 0.02, 0.17);
      if (kind === 'stretch_standing_hamstring') {
        pose.pelvis.z = -0.18;
        pose.ribcage.set(0, 1.04, 0.22);
        pose.head.set(0, 1.14, 0.38);
        pose.torsoForward.set(0, -0.82, 0.57).normalize();
        pose.footL.set(0.14, 0.004, 0.36);
        pose.handL.set(0.16, 0.44, 0.32);
        pose.handR.set(-0.16, 0.44, 0.32);
      } else if (kind === 'stretch_standing_quad') {
        pose.footL.set(0.1, 0.002, 0.02);
        pose.footR.set(-0.12, 0.66, -0.22);
        pose.handR.set(-0.14, 0.68, -0.2);
      } else if (kind === 'stretch_standing_lat_side') {
        pose.ribcage.x = 0.12 * d;
        pose.head.x = 0.2 * d;
        pose.handR.set(0.22 * d, 1.76, 0.04);
      } else if (kind === 'stretch_standing_tricep') {
        pose.handR.set(-0.08, 1.44, -0.12);
        pose.handL.set(-0.12, 1.62, 0.02);
      } else if (kind === 'stretch_standing_cross_arm') {
        pose.handR.set(0.28, 1.24, 0.22);
        pose.handL.set(0.08, 1.2, 0.26);
      } else if (kind === 'stretch_standing_neck') {
        pose.head.x = 0.06 * d;
        pose.headForward = new THREE.Vector3(0.28 * d, -0.12, 0.95).normalize();
      }
      return { pose, phaseIndex, contraction01: d, cycle01 };
    }

    if (kind.startsWith('stretch_seated_')) {
      eq.floorMat.visible = true;
      const lean = kind === 'stretch_seated_twist' ? 0.04 : 0.45 * d;
      const pose = makeSeatedBase(
        0.11,
        -0.08,
        lean,
        0.62,
        kind === 'stretch_seated_pancake' ? 0.48 : 0.18,
      );
      if (kind === 'stretch_seated_butterfly') {
        pose.footL.set(0.06, 0.04, 0.36);
        pose.footR.set(-0.06, 0.04, 0.36);
        pose.kneePoleL.set(0.95, 0.2, 0.2).normalize();
        pose.kneePoleR.set(-0.95, 0.2, 0.2).normalize();
      } else if (kind === 'stretch_seated_twist') {
        pose.torsoForward.set(0.62 * d, 0, 0.78).normalize();
        pose.torsoRight.set(-0.78, 0, 0.62 * d).normalize();
      } else if (kind === 'stretch_seated_figure_four') {
        pose.footL.set(0.16, 0.04, 0.48);
        pose.footR.set(0.14, 0.28, 0.32);
      } else {
        pose.footL.set(kind === 'stretch_seated_pancake' ? 0.48 : 0.14, 0.04, 0.68);
        pose.footR.set(kind === 'stretch_seated_pancake' ? -0.48 : -0.14, 0.04, 0.68);
        pose.handL.set(0.18, 0.24, 0.44 + d * 0.16);
        pose.handR.set(-0.18, 0.24, 0.44 + d * 0.16);
      }
      return { pose, phaseIndex, contraction01: d, cycle01 };
    }

    if (kind.startsWith('stretch_kneeling_')) {
      eq.floorMat.visible = true;
      if (kind === 'stretch_kneeling_wrist') {
        const pose = makeQuadrupedPose(0);
        pose.pelvis.y += 0.06;
        pose.ribcage.y += 0.06;
        pose.head.y += 0.06;
        pose.footL.y += 0.06;
        pose.footR.y += 0.06;
        pose.pelvis.z = -0.34 - d * 0.12;
        pose.ribcage.z = 0.08 - d * 0.12;
        pose.head.z = 0.28 - d * 0.12;
        return { pose, phaseIndex, contraction01: d, cycle01 };
      }
      const pose =
        kind === 'stretch_kneeling_adductor'
          ? makeTallKneelingBase(0.32)
          : makeHalfKneelingBase(0.06);
      if (kind === 'stretch_kneeling_couch') {
        eq.use('studioWall');
        pose.footR.set(-0.14, 0.36, -0.42);
        transformPoseWorld(pose, 0, 0, 0.26, 0);
      } else if (kind === 'stretch_kneeling_adductor') {
        pose.footL.set(0.62, 0.04, 0.02);
        pose.handL.set(0.18, 0.04, 0.32);
        pose.handR.set(-0.18, 0.04, 0.32);
      } else {
        pose.pelvis.z = 0.14 * d;
        pose.ribcage.z = 0.14 * d;
        pose.head.z = 0.14 * d;
        pose.handR.set(-0.22, 1.48, 0.12);
      }
      return { pose, phaseIndex, contraction01: d, cycle01 };
    }

    if (kind.startsWith('stretch_supine_')) {
      eq.floorMat.visible = true;
      const pose = {
        pelvis: new THREE.Vector3(0, 0.19, 0.08),
        ribcage: new THREE.Vector3(0, 0.21, -0.36),
        head: new THREE.Vector3(0, 0.22, -0.56),
        torsoForward: new THREE.Vector3(0, 1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.26, 0.42, 0.08),
        handR: new THREE.Vector3(-0.26, 0.42, 0.08),
        footL: new THREE.Vector3(0.16, 0.16, 0.86),
        footR: new THREE.Vector3(-0.16, 0.16, 0.86),
        elbowPoleL: new THREE.Vector3(0.8, 0.2, 0.4).normalize(),
        elbowPoleR: new THREE.Vector3(-0.8, 0.2, 0.4).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.95, 0.2).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, 0.95, 0.2).normalize(),
      };
      if (kind === 'stretch_supine_hamstring_band') {
        pose.footL.set(0.12, 0.82 * d + 0.12, 0.16);
        pose.handL.set(0.14, 0.56, -0.02);
        pose.handR.set(-0.14, 0.56, -0.02);
        mountHeldEquipment(eq, pose, 'band_mid', {
          bandAnchor: pose.footL.clone().add(new THREE.Vector3(0, 0.06, -0.06)),
        });
      } else if (kind === 'stretch_supine_figure_four') {
        pose.footL.set(0.14, 0.42, 0.44);
        pose.footR.set(0.12, 0.46, 0.36);
      } else if (kind === 'stretch_supine_twist') {
        pose.footL.set(-0.38 * d, 0.28, 0.36);
        pose.handL.set(0.64, 0.18, -0.34);
      } else if (kind === 'stretch_supine_happy_baby') {
        pose.footL.set(0.36, 0.54, 0.08);
        pose.footR.set(-0.36, 0.54, 0.08);
        pose.handL.set(0.36, 0.52, 0.08);
        pose.handR.set(-0.36, 0.52, 0.08);
        pose.kneePoleL.set(0.85, 0.45, 0.2).normalize();
        pose.kneePoleR.set(-0.85, 0.45, 0.2).normalize();
      } else {
        pose.footL.set(0.12, 0.42, 0.04);
      }
      return { pose, phaseIndex, contraction01: d, cycle01 };
    }

    // Prone stretches, Child's pose, Pigeon, Frog, Downward dog
    eq.floorMat.visible = true;
    if (kind === 'stretch_downward_dog') {
      const pedal = sin * 0.06;
      const pose = {
        pelvis: new THREE.Vector3(0, 0.86, -0.06),
        ribcage: new THREE.Vector3(0, 0.52, 0.24),
        head: new THREE.Vector3(0, 0.38, 0.38),
        torsoForward: new THREE.Vector3(0, -0.7, -0.71).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, 0.034, 0.62),
        handR: new THREE.Vector3(-0.24, 0.034, 0.62),
        footL: new THREE.Vector3(0.16, 0.004 + Math.max(0, pedal), -0.58),
        footR: new THREE.Vector3(-0.16, 0.004 + Math.max(0, -pedal), -0.58),
        elbowPoleL: new THREE.Vector3(0.4, 0.6, -0.6).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, 0.6, -0.6).normalize(),
        kneePoleL: new THREE.Vector3(0, 0.3, 0.95).normalize(),
        kneePoleR: new THREE.Vector3(0, 0.3, 0.95).normalize(),
        handPostureL: 'flat' as const,
        handPostureR: 'flat' as const,
      };
      return { pose, phaseIndex, contraction01: 0.72, cycle01 };
    }

    if (kind === 'stretch_childs_pose' || kind === 'stretch_frog') {
      const wide = kind === 'stretch_frog' ? 0.38 : 0.22;
      const pose = {
        pelvis: new THREE.Vector3(0, 0.34, -0.44),
        ribcage: new THREE.Vector3(0, 0.32, -0.02),
        head: new THREE.Vector3(0, 0.28, 0.18),
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, 0.05, 0.56),
        handR: new THREE.Vector3(-0.24, 0.05, 0.56),
        footL: new THREE.Vector3(wide, 0.14, -0.72),
        footR: new THREE.Vector3(-wide, 0.14, -0.72),
        elbowPoleL: new THREE.Vector3(0.4, 0.4, -0.8).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, 0.4, -0.8).normalize(),
        kneePoleL: new THREE.Vector3(wide * 2, 0.2, 0.3).normalize(),
        kneePoleR: new THREE.Vector3(-wide * 2, 0.2, 0.3).normalize(),
        handPostureL: 'flat' as const,
        handPostureR: 'flat' as const,
      };
      return { pose, phaseIndex, contraction01: d, cycle01 };
    }

    if (kind === 'stretch_pigeon') {
      const pose = {
        pelvis: new THREE.Vector3(0, 0.32, 0),
        ribcage: new THREE.Vector3(0, 0.62 - d * 0.16, 0.24),
        head: new THREE.Vector3(0, 0.78 - d * 0.2, 0.36),
        torsoForward: new THREE.Vector3(0, -0.5, 0.86).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.36, 0.04, 0.58),
        handR: new THREE.Vector3(-0.36, 0.04, 0.58),
        footL: new THREE.Vector3(-0.1, 0.08, 0.24),
        footR: new THREE.Vector3(-0.14, 0.24, -0.8),
        elbowPoleL: new THREE.Vector3(0.75, 0.5, -0.4).normalize(),
        elbowPoleR: new THREE.Vector3(-0.75, 0.5, -0.4).normalize(),
        kneePoleL: new THREE.Vector3(0.9, 0.1, 0.4).normalize(),
        kneePoleR: new THREE.Vector3(0, -1, 0).normalize(),
        handPostureL: 'flat' as const,
        handPostureR: 'flat' as const,
      };
      return { pose, phaseIndex, contraction01: d, cycle01 };
    }

    // Prone cobra / quad / pec
    const arch = kind === 'stretch_prone_cobra' ? 0.36 * d : 0.08;
    const pose = {
      pelvis: new THREE.Vector3(0, 0.19, -0.06),
      ribcage: new THREE.Vector3(0, 0.23 + arch, 0.32),
      head: new THREE.Vector3(0, 0.33 + arch * 1.4, 0.46),
      torsoForward: new THREE.Vector3(0, -0.7 + arch, 0.7).normalize(),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL: new THREE.Vector3(0.24, 0.06, 0.36),
      handR: new THREE.Vector3(kind === 'stretch_prone_pec' ? -0.68 : -0.24, 0.06, 0.36),
      footL: new THREE.Vector3(0.14, 0.14, -0.86),
      footR: new THREE.Vector3(
        -0.14,
        kind === 'stretch_prone_quad' ? 0.48 : 0.14,
        kind === 'stretch_prone_quad' ? -0.46 : -0.86,
      ),
      elbowPoleL: new THREE.Vector3(0.4, 0.4, -0.8).normalize(),
      elbowPoleR: new THREE.Vector3(-0.4, 0.4, -0.8).normalize(),
      kneePoleL: new THREE.Vector3(0, 1, 0),
      kneePoleR: new THREE.Vector3(0, 1, 0),
      handPostureL: 'flat' as const,
      handPostureR: 'flat' as const,
    };
    return { pose, phaseIndex, contraction01: d, cycle01 };
  };
}
