import * as THREE from 'three';
import {
  makeDeclineBenchPose,
  makeSeatedBase,
  makeStandingBase,
  makeSupineBenchPose,
  positionRingsAt,
  positionSeatedMachineArms,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  clampPoseArms,
  evalSideWaves,
  makeHalfKneelingBase,
  makeInclineBenchBase,
  makeStraightPlankPose,
  makeTallKneelingBase,
  mountHeldEquipment,
  V_Z,
  type HeldEquipKind,
  type SideMode,
} from '@/reboot/workout/studio3d/animations/builders/common';

import {
  createHorizontalPushEvaluator,
  type HorizontalPushSpec,
} from '@/reboot/workout/studio3d/animations/builders/push/horizontal';
import {
  createMachinePushEvaluator,
  type MachinePushSpec,
} from '@/reboot/workout/studio3d/animations/builders/push/machines';
import {
  createLandminePushEvaluator,
  type LandminePushSpec,
} from '@/reboot/workout/studio3d/animations/builders/push/landmine';
import {
  createOverheadPushEvaluator,
  type OverheadPushSpec,
} from '@/reboot/workout/studio3d/animations/builders/push/overhead';
import {
  createPlancheLeanEvaluator,
  createPlyoPushUpEvaluator,
  createPushUpEvaluator,
  type PlancheLeanSpec,
  type PlyoPushUpSpec,
  type PushUpSpec,
} from '@/reboot/workout/studio3d/animations/builders/push/pushups';
import {
  createSupinePushEvaluator,
  type SupinePushSpec,
} from '@/reboot/workout/studio3d/animations/builders/push/supine';

export type PushPosture =
  | 'flat_bench'
  | 'incline_bench'
  | 'decline_bench'
  | 'floor_supine'
  | 'standing_overhead'
  | 'seated_overhead'
  | 'half_kneeling_overhead'
  | 'tall_kneeling_overhead'
  | 'z_press'
  | 'standing_horizontal'
  | 'split_stance_press'
  | 'pushup_floor'
  | 'pushup_incline'
  | 'pushup_decline'
  | 'pushup_parallettes'
  | 'pushup_rings'
  | 'pushup_kneeling'
  | 'pushup_plyo'
  | 'planche_lean'
  | 'dip_bars'
  | 'dip_rings'
  | 'dip_bench'
  | 'pike_pushup'
  | 'wall_hspu'
  | 'machine_chest'
  | 'machine_shoulder'
  | 'pec_deck'
  | 'standing_fly'
  | 'bench_fly'
  | 'incline_fly'
  | 'pullover'
  | 'landmine_press';

export type PushMotionSpec =
  | LegacyPushSpec
  | SupinePushSpec
  | OverheadPushSpec
  | LandminePushSpec
  | HorizontalPushSpec
  | MachinePushSpec
  | PushUpSpec
  | PlyoPushUpSpec
  | PlancheLeanSpec;

type LegacyPushSpec = {
  posture: PushPosture;
  equip: HeldEquipKind;
  sideMode?: SideMode;
  grip?: 'pronated' | 'supinated' | 'neutral';
  /** Hand half-width in metres (e.g. 0.14 close, 0.28 standard, 0.40 wide) */
  width?: number;
  /** Stroke amplitude multiplier (0.5..1.25) */
  rom?: number;
  /** Lateral shift for archer/unilateral push-ups */
  archerShift?: number;
  /** Shoulder rotation / Arnold press twist */
  rotational?: boolean;
  /** Slight leg dip drive for push-press / jerk */
  legDrive?: number;
  /** Pulley height for cable presses/flyes */
  pulleyY?: number;
  /** Isometric hold mode (subtle breathing micro-motion) */
  isHold?: boolean;
  /** Scapular-only push-up / protraction */
  scapularOnly?: boolean;
  /** Feet elevated on plyo box */
  feetElevated?: boolean;
  /** Hand stagger along Z for staggered push-ups */
  handStaggerZ?: number;
  /** Torso pitch angle adjustment */
  torsoLean?: number;
  /** Explosive med-ball / plyo push reach */
  explosive?: boolean;
};

export function createPushEvaluator(spec: PushMotionSpec): ExerciseEvaluator {
  if ('kind' in spec) {
    switch (spec.kind) {
      case 'supine':
        return createSupinePushEvaluator(spec);
      case 'overhead':
        return createOverheadPushEvaluator(spec);
      case 'landmine':
        return createLandminePushEvaluator(spec);
      case 'horizontal':
        return createHorizontalPushEvaluator(spec);
      case 'machine':
        return createMachinePushEvaluator(spec);
      case 'pushup':
        return createPushUpEvaluator(spec);
      case 'plyo_pushup':
        return createPlyoPushUpEvaluator(spec);
      case 'planche_lean':
        return createPlancheLeanEvaluator(spec);
    }
  }
  const {
    posture,
    equip,
    sideMode = 'bilateral',
    grip = 'pronated',
    width = 0.3,
    rom = 1,
    archerShift = 0,
    rotational = false,
    legDrive = 0,
    pulleyY = 1.25,
    isHold = false,
    scapularOnly = false,
    feetElevated = false,
    handStaggerZ = 0,
    torsoLean = 0,
    explosive = false,
  } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const wave = evalSideWaves(cycle01, isHold ? 0.5 : depth, sideMode);
    const pL = isHold ? 0.5 + Math.sin(cycle01 * Math.PI * 2) * 0.04 : wave.l;
    const pR = isHold ? 0.5 + Math.sin(cycle01 * Math.PI * 2) * 0.04 : wave.r;
    const pAvg = (pL + pR) * 0.5;
    const activeSide = sideMode === 'left' ? 'L' : sideMode === 'right' ? 'R' : 'both';

    // -----------------------------------------------------------------------
    // 1. SUPINE BENCH / FLOOR / DECLINE / INCLINE PRESSES & FLYES & PULLOVER
    // -----------------------------------------------------------------------
    if (
      posture === 'flat_bench' ||
      posture === 'floor_supine' ||
      posture === 'decline_bench' ||
      posture === 'incline_bench' ||
      posture === 'bench_fly' ||
      posture === 'incline_fly' ||
      posture === 'pullover'
    ) {
      let pose;
      if (posture === 'incline_bench' || posture === 'incline_fly') {
        eq.inclineBench.visible = true;
        pose = makeInclineBenchBase();
        const isFly = posture === 'incline_fly';
        if (isFly) {
          const angL = 0.25 + (1 - pL) * 1.08 * rom;
          const angR = 0.25 + (1 - pR) * 1.08 * rom;
          pose.handL.set(
            0.16 + Math.sin(angL) * 0.44,
            0.84 + Math.cos(angL) * 0.38,
            0.14 + Math.cos(angL) * 0.14,
          );
          pose.handR.set(
            -0.16 - Math.sin(angR) * 0.44,
            0.84 + Math.cos(angR) * 0.38,
            0.14 + Math.cos(angR) * 0.14,
          );
          pose.elbowPoleL.set(0.85, -0.35, -0.35).normalize();
          pose.elbowPoleR.set(-0.85, -0.35, -0.35).normalize();
        } else {
          const stroke = 0.34 * rom;
          const wInc = equip === 'dumbbells' ? Math.max(width, 0.35) : width;
          pose.handL.set(wInc - pL * 0.05, 0.96 + pL * stroke, 0.09 + pL * 0.08);
          pose.handR.set(-wInc + pR * 0.05, 0.96 + pR * stroke, 0.09 + pR * 0.08);
          pose.elbowPoleL.set(0.65, -0.52, -0.5).normalize();
          pose.elbowPoleR.set(-0.65, -0.52, -0.5).normalize();
        }
      } else if (posture === 'decline_bench') {
        const db = eq.use('declineBench');
        db.root.visible = true;
        pose = makeDeclineBenchPose();
        const stroke = 0.34 * rom;
        pose.handL.set(Math.max(width, 0.32) - pL * 0.04, 0.8 + pL * stroke, -0.18 + pL * 0.04);
        pose.handR.set(-Math.max(width, 0.32) + pR * 0.04, 0.8 + pR * stroke, -0.18 + pR * 0.04);
      } else {
        const isFloor = posture === 'floor_supine';
        if (isFloor) {
          eq.floorMat.visible = true;
          pose = makeSupineBenchPose(0.08);
          pose.footL.set(0.2, 0.004, 0.56);
          pose.footR.set(-0.2, 0.004, 0.56);
        } else {
          eq.flatBench.visible = true;
          pose = makeSupineBenchPose(0.48);
        }
        const baseY = isFloor ? 0.36 : 0.76;
        if (posture === 'bench_fly') {
          const angL = 0.22 + (1 - pL) * 1.1 * rom;
          const angR = 0.22 + (1 - pR) * 1.1 * rom;
          pose.handL.set(0.14 + Math.sin(angL) * 0.45, baseY + 0.02 + Math.cos(angL) * 0.34, -0.22);
          pose.handR.set(
            -0.14 - Math.sin(angR) * 0.45,
            baseY + 0.02 + Math.cos(angR) * 0.34,
            -0.22,
          );
          pose.elbowPoleL.set(0.88, -0.42, 0.16).normalize();
          pose.elbowPoleR.set(-0.88, -0.42, 0.16).normalize();
        } else if (posture === 'pullover') {
          const arc = (1 - pAvg) * 1.05 * rom;
          const hy = baseY + 0.3 - Math.sin(arc) * 0.24;
          const hz = -0.22 - Math.sin(arc) * 0.26;
          pose.handL.set(Math.min(width, 0.16), hy, hz);
          pose.handR.set(-Math.min(width, 0.16), hy, hz);
          pose.elbowPoleL.set(0.65, -0.35, -0.65).normalize();
          pose.elbowPoleR.set(-0.65, -0.35, -0.65).normalize();
        } else {
          const stroke = (isFloor ? 0.24 : 0.32) * rom;
          const w = equip === 'dumbbells' ? Math.max(width, 0.35) : width;
          pose.handL.set(w - pL * 0.04, baseY + pL * stroke, -0.22 + pL * 0.02);
          pose.handR.set(-w + pR * 0.04, baseY + pR * stroke, -0.22 + pR * 0.02);
        }
      }

      if (equip === 'barbell' && posture === 'flat_bench') {
        eq.benchRack.visible = true;
      }
      if (equip === 'smith') {
        const sm = eq.use('smithRack');
        sm.root.position.set(0, 0, -0.24);
      }
      mountHeldEquipment(eq, pose, equip, { grip, activeSide, pulleyY, stackLift: pAvg });
      return { pose, phaseIndex, contraction01: pAvg, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 2. OVERHEAD & LANDMINE PRESSES (STANDING, SEATED, KNEELING, Z-PRESS)
    // -----------------------------------------------------------------------
    if (
      posture === 'standing_overhead' ||
      posture === 'seated_overhead' ||
      posture === 'half_kneeling_overhead' ||
      posture === 'tall_kneeling_overhead' ||
      posture === 'z_press' ||
      posture === 'landmine_press'
    ) {
      const dip =
        legDrive > 0 ? Math.sin(Math.min(1, cycle01 * 2.5) * Math.PI) * 0.14 * legDrive : 0;
      let pose;
      if (posture === 'seated_overhead') {
        eq.flatBench.visible = true;
        pose = makeSeatedBase(0.56, 0.04, -0.06, 0.54, 0.28);
      } else if (posture === 'half_kneeling_overhead') {
        eq.floorMat.visible = true;
        pose = makeHalfKneelingBase(torsoLean);
      } else if (posture === 'tall_kneeling_overhead') {
        eq.floorMat.visible = true;
        pose = makeTallKneelingBase(torsoLean);
      } else if (posture === 'z_press') {
        eq.floorMat.visible = true;
        pose = makeSeatedBase(0.11, -0.1, 0.04, 0.66, 0.26);
        pose.footL.set(0.32, 0.045, 0.68);
        pose.footR.set(-0.32, 0.045, 0.68);
        pose.kneePoleL.set(0.12, 0.95, 0.28).normalize();
        pose.kneePoleR.set(-0.12, 0.95, 0.28).normalize();
      } else {
        pose = makeStandingBase(0.88 - dip, torsoLean, 0.18);
      }

      const isBulkHand =
        equip === 'dumbbells' ||
        equip === 'dumbbell_single' ||
        equip === 'kettlebell_dual' ||
        equip === 'kettlebell_single';
      const shY = pose.ribcage.y + (isBulkHand ? 0.08 : 0.04);
      const shZ = pose.ribcage.z;
      const strokeY = (posture === 'landmine_press' ? 0.36 : 0.42) * rom;
      const strokeZ = posture === 'landmine_press' ? 0.26 * rom : -0.09 * rom;
      const baseZ = posture === 'landmine_press' ? shZ + 0.2 : shZ + (isBulkHand ? 0.2 : 0.15);
      const ohW = isBulkHand ? Math.max(width, 0.31) : width;

      const xL = rotational ? 0.22 + Math.sin(pL * Math.PI) * 0.14 : ohW - pL * 0.05;
      const xR = rotational ? 0.22 + Math.sin(pR * Math.PI) * 0.14 : ohW - pR * 0.05;

      pose.handL.set(xL, shY + pL * strokeY, baseZ + pL * strokeZ);
      pose.handR.set(-xR, shY + pR * strokeY, baseZ + pR * strokeZ);
      pose.shoulderLiftL = pL * 0.036;
      pose.shoulderLiftR = pR * 0.036;
      pose.elbowPoleL.set(0.45, -0.7, 0.55).normalize();
      pose.elbowPoleR.set(-0.45, -0.7, 0.55).normalize();

      mountHeldEquipment(eq, pose, equip, {
        grip,
        activeSide,
        pulleyY: 0.35,
        kbMode: 'rack',
        stackLift: pAvg,
      });
      return { pose, phaseIndex, contraction01: pAvg, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 3. STANDING / SPLIT-STANCE HORIZONTAL PRESS & CABLE/BAND FLY
    // -----------------------------------------------------------------------
    if (
      posture === 'standing_horizontal' ||
      posture === 'split_stance_press' ||
      posture === 'standing_fly'
    ) {
      const pose = makeStandingBase(0.87, 0.08 + torsoLean, 0.18);
      if (posture === 'split_stance_press' || posture === 'standing_fly') {
        pose.footL.set(0.16, 0.002, 0.24);
        pose.footR.set(-0.18, 0.002, -0.24);
      }
      if (posture === 'standing_fly') {
        const angL = 0.18 + (1 - pL) * 1.05 * rom;
        const angR = 0.18 + (1 - pR) * 1.05 * rom;
        const flyY = 1.24 + (pulleyY - 1.25) * 0.15;
        pose.handL.set(0.08 + Math.sin(angL) * 0.48, flyY, 0.12 + Math.cos(angL) * 0.36);
        pose.handR.set(-0.08 - Math.sin(angR) * 0.48, flyY, 0.12 + Math.cos(angR) * 0.36);
        pose.elbowPoleL.set(0.85, -0.15, -0.5).normalize();
        pose.elbowPoleR.set(-0.85, -0.15, -0.5).normalize();
      } else {
        const reach = (explosive ? 0.42 : 0.34) * rom;
        const twist = rotational ? (pL - 0.5) * 0.45 : 0;
        if (rotational) {
          pose.torsoForward.set(Math.sin(twist), 0, Math.cos(twist)).normalize();
          pose.torsoRight.set(-Math.cos(twist), 0, Math.sin(twist)).normalize();
        }
        const isMedBall = equip === 'medicine_ball';
        const baseY = isMedBall ? 1.14 : 1.24;
        const baseZ = isMedBall ? 0.32 : 0.18;
        pose.handL.set(width * 0.85 - pL * 0.06, baseY, baseZ + pL * reach);
        pose.handR.set(-width * 0.85 + pR * 0.06, baseY, baseZ + pR * reach);
        pose.elbowPoleL.set(0.55, -0.45, -0.7).normalize();
        pose.elbowPoleR.set(-0.55, -0.45, -0.7).normalize();
      }
      mountHeldEquipment(eq, pose, equip, {
        grip,
        activeSide,
        pulleyY,
        pulleyZ: -0.96,
        bandAnchor: new THREE.Vector3(0, 1.22, -0.82),
        stackLift: pAvg,
      });
      return { pose, phaseIndex, contraction01: pAvg, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 4. PUSH-UPS (FLOOR, INCLINE, DECLINE, PARALLETTES, RINGS, KNEELING, PLYO, PLANCHE)
    // -----------------------------------------------------------------------
    if (
      posture === 'pushup_floor' ||
      posture === 'pushup_incline' ||
      posture === 'pushup_decline' ||
      posture === 'pushup_parallettes' ||
      posture === 'pushup_rings' ||
      posture === 'pushup_kneeling' ||
      posture === 'pushup_plyo' ||
      posture === 'planche_lean'
    ) {
      eq.floorMat.visible = true;
      const isIncline = posture === 'pushup_incline';
      const isDecline = posture === 'pushup_decline' || feetElevated;
      const isPar = posture === 'pushup_parallettes';
      const isRings = posture === 'pushup_rings';
      const isPlyo = posture === 'pushup_plyo';
      const isPlanche = posture === 'planche_lean';

      if (isIncline) {
        const box = eq.use('plyoBox');
        box.root.position.set(0, 0, 0.64);
      } else if (isDecline) {
        const box = eq.use('plyoBox');
        box.root.position.set(0, 0, -0.86);
      } else if (isPar) {
        const par = eq.use('parallettes');
        par.root.position.set(0, 0, 0.44);
      }

      const handY = isIncline ? 0.515 : isPar ? 0.18 : isRings ? 0.28 : 0.036;
      const surfaceY = isDecline ? 0.55 : 0.024;
      const d = isHold ? 0.35 : depth * rom;

      if (posture === 'pushup_kneeling') {
        const down = d * 0.14;
        const pelvis = new THREE.Vector3(0, 0.54 - down * 0.35, -0.18);
        const ribcage = new THREE.Vector3(0, 0.56 - down, 0.26);
        const head = new THREE.Vector3(0, 0.59 - down, 0.46);
        const pose = {
          pelvis,
          ribcage,
          head,
          torsoForward: new THREE.Vector3(0, -0.96, 0.28).normalize(),
          torsoRight: new THREE.Vector3(-1, 0, 0),
          handL: new THREE.Vector3(width, 0.034, 0.28 + handStaggerZ),
          handR: new THREE.Vector3(-width, 0.034, 0.28 - handStaggerZ),
          footL: new THREE.Vector3(0.14, 0.26, -0.62),
          footR: new THREE.Vector3(-0.14, 0.26, -0.62),
          elbowPoleL: new THREE.Vector3(0.62, 0.52, -0.58).normalize(),
          elbowPoleR: new THREE.Vector3(-0.62, 0.52, -0.58).normalize(),
          kneePoleL: new THREE.Vector3(0, -1, 0.15).normalize(),
          kneePoleR: new THREE.Vector3(0, -1, 0.15).normalize(),
          headForward: new THREE.Vector3(0, -0.85, 0.52).normalize(),
          handPostureL: 'flat' as const,
          handPostureR: 'flat' as const,
        };
        return { pose, phaseIndex, contraction01: 1 - depth, cycle01 };
      }

      const baseAng = isIncline ? 0.54 : isDecline ? -0.06 : isPar ? 0.31 : isRings ? 0.36 : 0.24;
      const dropAng = scapularOnly ? 0.035 : isPlanche ? 0.04 : isIncline ? 0.13 * rom : 0.18 * rom;
      const plyoPop = isPlyo && pAvg > 0.72 ? Math.sin(((pAvg - 0.72) / 0.28) * Math.PI) * 0.12 : 0;
      const ang = baseAng - d * dropAng + plyoPop * 0.65;
      const shiftX = archerShift * Math.sin(cycle01 * Math.PI * 2);
      const leanForwardZ = isPlanche ? 0.16 * (1 - depth) : 0;
      const effW = isPar ? 0.24 : isRings ? Math.max(width, 0.42) : width;

      const handL = new THREE.Vector3(effW, handY + plyoPop, 0.44 + handStaggerZ - leanForwardZ);
      const handR = new THREE.Vector3(-effW, handY + plyoPop, 0.44 - handStaggerZ - leanForwardZ);

      const pose = makeStraightPlankPose({
        ang,
        surfaceY,
        footZ: -0.82 + leanForwardZ * 0.4,
        stanceHalf: 0.14,
        handL,
        handR,
        shiftX,
        handPosture: isPar || isRings ? 'grip' : 'flat',
      });
      if (scapularOnly) {
        pose.shoulderProtractL = (1 - depth) * 0.045 - depth * 0.03;
        pose.shoulderProtractR = (1 - depth) * 0.045 - depth * 0.03;
      }
      if (isRings) {
        const rings = eq.use('gymRings');
        positionRingsAt(rings, pose.handL, pose.handR);
      }
      return { pose, phaseIndex, contraction01: 1 - depth, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 5. DIPS (PARALLEL BARS, RINGS, BENCH DIPS)
    // -----------------------------------------------------------------------
    if (posture === 'dip_bars' || posture === 'dip_rings' || posture === 'dip_bench') {
      if (posture === 'dip_bench') {
        eq.flatBench.visible = true;
        eq.flatBench.position.set(0, 0, -0.26);
        const drop = depth * 0.24 * rom;
        const pelvis = new THREE.Vector3(0, 0.48 - drop, 0.52);
        const ribcage = new THREE.Vector3(0, 0.9 - drop, 0.46);
        const head = new THREE.Vector3(0, 1.1 - drop, 0.46);
        const pose = {
          pelvis,
          ribcage,
          head,
          torsoForward: V_Z.clone(),
          torsoRight: new THREE.Vector3(-1, 0, 0),
          handL: new THREE.Vector3(0.24, 0.495, 0.22),
          handR: new THREE.Vector3(-0.24, 0.495, 0.22),
          footL: new THREE.Vector3(0.15, 0.03, 1.12),
          footR: new THREE.Vector3(-0.15, 0.03, 1.12),
          elbowPoleL: new THREE.Vector3(0.2, 0.15, -0.96).normalize(),
          elbowPoleR: new THREE.Vector3(-0.2, 0.15, -0.96).normalize(),
          kneePoleL: new THREE.Vector3(0.05, 0.85, 0.52).normalize(),
          kneePoleR: new THREE.Vector3(-0.05, 0.85, 0.52).normalize(),
          handPostureL: 'flat' as const,
          handPostureR: 'flat' as const,
        };
        return { pose, phaseIndex, contraction01: 1 - depth, cycle01 };
      }

      const isRings = posture === 'dip_rings';
      if (!isRings) eq.dipBars.visible = true;
      const drop = (isHold ? 0 : depth * 0.28) * rom;
      const lean = 0.22 + torsoLean;
      const pelvisY = 1.08 - drop;
      const pelvis = new THREE.Vector3(0, pelvisY, -0.02);
      const ribcage = new THREE.Vector3(
        0,
        pelvisY + 0.44 * Math.cos(lean),
        -0.02 + 0.44 * Math.sin(lean),
      );
      const head = new THREE.Vector3(
        0,
        pelvisY + 0.64 * Math.cos(lean),
        -0.02 + 0.64 * Math.sin(lean),
      );
      const pose = {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(isRings ? 0.42 : 0.3, 1.24, 0.02),
        handR: new THREE.Vector3(isRings ? -0.42 : -0.3, 1.24, 0.02),
        footL: new THREE.Vector3(0.11, pelvisY - 0.52, -0.18),
        footR: new THREE.Vector3(-0.11, pelvisY - 0.52, -0.18),
        elbowPoleL: new THREE.Vector3(0.28, 0.2, -0.94).normalize(),
        elbowPoleR: new THREE.Vector3(-0.28, 0.2, -0.94).normalize(),
        kneePoleL: new THREE.Vector3(0.08, -0.35, 0.93).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, -0.35, 0.93).normalize(),
        handPostureL: 'grip' as const,
        handPostureR: 'grip' as const,
      };
      if (isRings) {
        const rings = eq.use('gymRings');
        positionRingsAt(rings, pose.handL, pose.handR);
      }
      return { pose, phaseIndex, contraction01: 1 - depth, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 6. PIKE PUSH-UP & WALL HANDSTAND PUSH-UP
    // -----------------------------------------------------------------------
    if (posture === 'pike_pushup' || posture === 'wall_hspu') {
      eq.floorMat.visible = true;
      if (posture === 'wall_hspu') {
        eq.use('studioWall');
        const drop = Math.min(0.28, (isHold ? 0 : depth * 0.24) * rom);
        const headY = 0.52 - drop;
        const ribY = headY + 0.2;
        const pelY = ribY + 0.44;
        const pose = {
          pelvis: new THREE.Vector3(0, pelY, -0.18),
          ribcage: new THREE.Vector3(0, ribY, -0.16),
          head: new THREE.Vector3(0, headY, -0.14),
          torsoForward: new THREE.Vector3(0, 0, 1),
          torsoRight: new THREE.Vector3(-1, 0, 0),
          handL: new THREE.Vector3(0.28, 0.035, -0.06),
          handR: new THREE.Vector3(-0.28, 0.035, -0.06),
          footL: new THREE.Vector3(0.14, pelY + 0.81, -0.28),
          footR: new THREE.Vector3(-0.14, pelY + 0.81, -0.28),
          elbowPoleL: new THREE.Vector3(0.62, 0.32, 0.7).normalize(),
          elbowPoleR: new THREE.Vector3(-0.62, 0.32, 0.7).normalize(),
          kneePoleL: new THREE.Vector3(0.05, 0, 1).normalize(),
          kneePoleR: new THREE.Vector3(-0.05, 0, 1).normalize(),
          handPostureL: 'flat' as const,
          handPostureR: 'flat' as const,
        };
        return { pose, phaseIndex, contraction01: 1 - depth, cycle01 };
      }

      if (feetElevated) {
        const box = eq.use('plyoBox');
        box.root.position.set(0, 0, -0.58);
      }
      const drop = depth * 0.16 * rom;
      const pelvis = new THREE.Vector3(0, (feetElevated ? 0.94 : 0.82) - drop * 0.25, -0.14);
      const ribcage = new THREE.Vector3(0, 0.52 - drop * 0.68, 0.18);
      const head = new THREE.Vector3(0, 0.38 - drop * 0.8, 0.32);
      const pose = {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.7, -0.71).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.28, 0.035, 0.38),
        handR: new THREE.Vector3(-0.28, 0.035, 0.38),
        footL: new THREE.Vector3(0.18, feetElevated ? 0.565 : 0.004, -0.58),
        footR: new THREE.Vector3(-0.18, feetElevated ? 0.565 : 0.004, -0.58),
        elbowPoleL: new THREE.Vector3(0.6, 0.6, -0.52).normalize(),
        elbowPoleR: new THREE.Vector3(-0.6, 0.6, -0.52).normalize(),
        kneePoleL: new THREE.Vector3(0.05, 0.2, 0.98).normalize(),
        kneePoleR: new THREE.Vector3(-0.05, 0.2, 0.98).normalize(),
        handPostureL: 'flat' as const,
        handPostureR: 'flat' as const,
      };
      return { pose, phaseIndex, contraction01: 1 - depth, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 7. SEATED COMMERCIAL MACHINES (CHEST PRESS, SHOULDER PRESS, PEC DECK)
    // -----------------------------------------------------------------------
    if (posture === 'pec_deck') {
      const pec = eq.use('pecDeck');
      const pose = makeSeatedBase(0.58, 0.16, -0.02, 0.56, 0.22);
      pose.footL.y = 0.042;
      pose.footR.y = 0.042;
      const angL = 0.22 + (1 - pL) * 1.05 * rom;
      const angR = 0.22 + (1 - pR) * 1.05 * rom;
      pose.handL.set(0.12 + Math.sin(angL) * 0.44, 1.02, 0.24 + Math.cos(angL) * 0.38);
      pose.handR.set(-0.12 - Math.sin(angR) * 0.44, 1.02, 0.24 + Math.cos(angR) * 0.38);
      pose.elbowPoleL.set(0.88, -0.2, -0.4).normalize();
      pose.elbowPoleR.set(-0.88, -0.2, -0.4).normalize();
      clampPoseArms(pose);
      pec.armL.rotation.y = -(1 - pL) * 1.05;
      pec.armR.rotation.y = (1 - pR) * 1.05;
      return { pose, phaseIndex, contraction01: pAvg, cycle01 };
    }

    const mach = eq.use('seatedMachine');
    const isShoulder = posture === 'machine_shoulder';
    const pose = makeSeatedBase(0.58, 0.08, -0.05, 0.54, 0.22);
    pose.footL.y = 0.042;
    pose.footR.y = 0.042;
    if (isShoulder) {
      pose.handL.set(0.3 - pL * 0.08, 1.06 + pL * 0.42 * rom, 0.12);
      pose.handR.set(-0.3 + pR * 0.08, 1.06 + pR * 0.42 * rom, 0.12);
      pose.elbowPoleL.set(0.55, -0.7, 0.45).normalize();
      pose.elbowPoleR.set(-0.55, -0.7, 0.45).normalize();
    } else {
      pose.handL.set(0.32 - pL * 0.08, 0.95, 0.12 + pL * 0.36 * rom);
      pose.handR.set(-0.32 + pR * 0.08, 0.95, 0.12 + pR * 0.36 * rom);
      pose.elbowPoleL.set(0.65, -0.35, -0.66).normalize();
      pose.elbowPoleR.set(-0.65, -0.35, -0.66).normalize();
    }
    clampPoseArms(pose);
    positionSeatedMachineArms(
      mach,
      pose.handL,
      pose.handR,
      isShoulder ? 'shoulder_press' : 'chest_press',
    );
    return { pose, phaseIndex, contraction01: pAvg, cycle01 };
  };
}
