import * as THREE from 'three';
import {
  makeSeatedBase,
  makeStandingBase,
  makeSupineBenchPose,
  positionRingsAt,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  evalSideWaves,
  makeInclineBenchBase,
  mountHeldEquipment,
  type HeldEquipKind,
  type SideMode,
} from '@/reboot/workout/studio3d/animations/builders/common';

export type ArmShoulderPosture =
  | 'curl_standing'
  | 'curl_seated'
  | 'curl_incline'
  | 'curl_preacher'
  | 'curl_spider'
  | 'curl_concentration'
  | 'curl_bayesian'
  | 'curl_high_cable'
  | 'curl_drag'
  | 'curl_rings'
  | 'tricep_pushdown'
  | 'tricep_overhead_standing'
  | 'tricep_overhead_seated'
  | 'tricep_skull_crusher'
  | 'tricep_incline_ext'
  | 'tricep_kickback'
  | 'tricep_tate_press'
  | 'tricep_ring_ext'
  | 'delt_lateral_raise'
  | 'delt_front_raise'
  | 'delt_rear_fly_bent'
  | 'delt_rear_fly_incline'
  | 'delt_reverse_pec_deck'
  | 'delt_lu_raise'
  | 'delt_scaption'
  | 'delt_leaning_lateral'
  | 'delt_prone_ytwi'
  | 'rotator_ext_standing'
  | 'rotator_int_standing'
  | 'rotator_90_90'
  | 'rotator_side_lying'
  | 'rotator_wall_iso'
  | 'wrist_curl_seated'
  | 'wrist_reverse_curl'
  | 'wrist_deviation'
  | 'wrist_pronation_supination'
  | 'grip_pinch_hold'
  | 'wall_slides';

export type ArmShoulderMotionSpec = {
  posture: ArmShoulderPosture;
  equip: HeldEquipKind;
  sideMode?: SideMode;
  grip?: 'pronated' | 'supinated' | 'neutral';
  width?: number;
  rom?: number;
  isHold?: boolean;
  /** Cross-body curl/raise bias */
  crossBody?: boolean;
  /** Raise angle offset (e.g. Y/T/W/I) */
  raisePlane?: 'Y' | 'T' | 'W' | 'I';
  /** Pulley height for cable work */
  pulleyY?: number;
};

export function createArmShoulderIsoEvaluator(spec: ArmShoulderMotionSpec): ExerciseEvaluator {
  const {
    posture,
    equip,
    sideMode = 'bilateral',
    grip = 'supinated',
    width = 0.26,
    rom = 1,
    isHold = false,
    crossBody = false,
    raisePlane = 'Y',
  } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const wave = evalSideWaves(cycle01, isHold ? 0.5 : depth, sideMode);
    const pL = isHold ? 0.5 + Math.sin(cycle01 * Math.PI * 2) * 0.04 : wave.l;
    const pR = isHold ? 0.5 + Math.sin(cycle01 * Math.PI * 2) * 0.04 : wave.r;
    const pAvg = (pL + pR) * 0.5;
    const activeSide = sideMode === 'left' ? 'L' : sideMode === 'right' ? 'R' : 'both';

    // -----------------------------------------------------------------------
    // 1. BICEPS / FOREARM CURLS
    // -----------------------------------------------------------------------
    if (posture.startsWith('curl_')) {
      if (posture === 'curl_incline') {
        eq.inclineBench.visible = true;
        const pose = makeInclineBenchBase();
        const aL = pL * 1.95 * rom;
        const aR = pR * 1.95 * rom;
        const wInc = Math.max(width, 0.34);
        const zBase = equip === 'cable_bar' ? 0.34 : -0.06;
        const yBase = equip === 'cable_bar' ? 0.66 : 0.48;
        pose.handL.set(wInc, yBase + Math.sin(aL * 0.7) * 0.38, zBase + Math.sin(aL * 0.65) * 0.24);
        pose.handR.set(
          -wInc,
          yBase + Math.sin(aR * 0.7) * 0.38,
          zBase + Math.sin(aR * 0.65) * 0.24,
        );
        pose.elbowPoleL.set(0.32, -0.8, -0.5).normalize();
        pose.elbowPoleR.set(-0.32, -0.8, -0.5).normalize();
        mountHeldEquipment(eq, pose, equip, { grip, activeSide, pulleyY: 0.34, pulleyZ: 0.98 });
        return { pose, phaseIndex, contraction01: pAvg, cycle01 };
      }

      if (posture === 'curl_spider') {
        eq.inclineBench.visible = true;
        const wSp = Math.max(width, 0.24);
        const pose = {
          pelvis: new THREE.Vector3(0, 0.78, 0.18),
          ribcage: new THREE.Vector3(0, 1.06, 0.48),
          head: new THREE.Vector3(0, 1.2, 0.62),
          torsoForward: new THREE.Vector3(0, -0.74, 0.67).normalize(),
          torsoRight: new THREE.Vector3(-1, 0, 0),
          handL: new THREE.Vector3(wSp, 0.56 + pL * 0.36 * rom, 0.52 + pL * 0.12),
          handR: new THREE.Vector3(-wSp, 0.56 + pR * 0.36 * rom, 0.52 + pR * 0.12),
          footL: new THREE.Vector3(0.44, 0.002, -0.32),
          footR: new THREE.Vector3(-0.44, 0.002, -0.32),
          elbowPoleL: new THREE.Vector3(0.25, -0.75, -0.6).normalize(),
          elbowPoleR: new THREE.Vector3(-0.25, -0.75, -0.6).normalize(),
          kneePoleL: new THREE.Vector3(0.45, -0.4, 0.8).normalize(),
          kneePoleR: new THREE.Vector3(-0.45, -0.4, 0.8).normalize(),
        };
        mountHeldEquipment(eq, pose, equip, { grip, activeSide, pulleyY: 0.34, pulleyZ: 1.08 });
        return { pose, phaseIndex, contraction01: pAvg, cycle01 };
      }

      if (posture === 'curl_preacher') {
        eq.use('preacherBench');
        const pose = makeSeatedBase(0.66, -0.24, 0.14, 0.24, 0.32);
        pose.handL.set(width * 0.85, 0.99 + pL * 0.28 * rom, 0.48 - pL * 0.16);
        pose.handR.set(-width * 0.85, 0.99 + pR * 0.28 * rom, 0.48 - pR * 0.16);
        pose.elbowPoleL.set(0.22, -0.12, 0.96).normalize();
        pose.elbowPoleR.set(-0.22, -0.12, 0.96).normalize();
        mountHeldEquipment(eq, pose, equip, { grip, activeSide });
        return { pose, phaseIndex, contraction01: pAvg, cycle01 };
      }

      if (posture === 'curl_concentration') {
        eq.flatBench.visible = true;
        const pose = makeSeatedBase(0.54, 0.02, 0.3, 0.56, 0.36);
        pose.handL.set(0.28, 0.72, 0.34);
        pose.handR.set(-0.4, 0.5 + pR * 0.32 * rom, 0.52 - pR * 0.08);
        pose.elbowPoleR.set(-0.38, -0.82, 0.42).normalize();
        mountHeldEquipment(eq, pose, equip === 'none' ? 'dumbbell_single' : equip, {
          grip,
          activeSide: 'R',
        });
        return { pose, phaseIndex, contraction01: pR, cycle01 };
      }

      if (posture === 'curl_rings') {
        const lean = 0.46 - pAvg * 0.22 * rom;
        const pose = makeStandingBase(0.84, -lean, 0.18);
        pose.handL.set(0.24, 1.38, 0.42 - pAvg * 0.14);
        pose.handR.set(-0.24, 1.38, 0.42 - pAvg * 0.14);
        pose.elbowPoleL.set(0.35, -0.6, 0.72).normalize();
        pose.elbowPoleR.set(-0.35, -0.6, 0.72).normalize();
        positionRingsAt(eq.use('gymRings'), pose.handL, pose.handR);
        return { pose, phaseIndex, contraction01: pAvg, cycle01 };
      }

      if (posture === 'curl_high_cable') {
        const pose = makeStandingBase(0.88, 0, 0.18);
        pose.handL.set(0.64 - pL * 0.34 * rom, 1.38 + pL * 0.08, 0.04);
        pose.handR.set(-0.64 + pR * 0.34 * rom, 1.38 + pR * 0.08, 0.04);
        pose.elbowPoleL.set(0.92, -0.32, -0.2).normalize();
        pose.elbowPoleR.set(-0.92, -0.32, -0.2).normalize();
        mountHeldEquipment(eq, pose, equip === 'none' ? 'crossover' : equip, {
          grip,
          activeSide,
          pulleyY: 1.56,
        });
        return { pose, phaseIndex, contraction01: pAvg, cycle01 };
      }

      const isSeated = posture === 'curl_seated';
      const isBayesian = posture === 'curl_bayesian';
      const isDrag = posture === 'curl_drag';
      if (isSeated) eq.flatBench.visible = true;
      const pose = isSeated
        ? makeSeatedBase(0.56, 0, 0.02, 0.56, 0.26)
        : makeStandingBase(0.88, isBayesian ? 0.08 : 0.02, 0.17);
      const baseY = pose.pelvis.y - 0.04;
      const zOff = isBayesian ? -0.05 : isDrag ? 0.08 : 0.14;
      const wCurl = equip === 'dumbbells' ? Math.max(width, 0.38) : width;
      const xL = crossBody ? wCurl - pL * 0.16 : wCurl;
      const xR = crossBody ? -wCurl + pR * 0.16 : -wCurl;
      pose.handL.set(
        xL,
        baseY + pL * 0.4 * rom,
        zOff + Math.sin(pL * Math.PI) * (isDrag ? 0.06 : 0.18),
      );
      pose.handR.set(
        xR,
        baseY + pR * 0.4 * rom,
        zOff + Math.sin(pR * Math.PI) * (isDrag ? 0.06 : 0.18),
      );
      pose.elbowPoleL.set(0.42, -0.24, -0.87).normalize();
      pose.elbowPoleR.set(-0.42, -0.24, -0.87).normalize();
      mountHeldEquipment(eq, pose, equip, {
        grip,
        activeSide,
        pulleyY: 0.34,
        pulleyZ: isBayesian ? -0.96 : 0.98,
        stackLift: pAvg,
      });
      return { pose, phaseIndex, contraction01: pAvg, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 2. TRICEPS EXTENSIONS & PUSHDOWNS
    // -----------------------------------------------------------------------
    if (posture.startsWith('tricep_')) {
      if (
        posture === 'tricep_skull_crusher' ||
        posture === 'tricep_incline_ext' ||
        posture === 'tricep_tate_press'
      ) {
        const isIncline = posture === 'tricep_incline_ext';
        if (isIncline) eq.inclineBench.visible = true;
        else eq.flatBench.visible = true;
        const pose = isIncline ? makeInclineBenchBase() : makeSupineBenchPose(0.48);
        const ext = pAvg * rom;
        if (posture === 'tricep_tate_press') {
          pose.handL.set(0.08 + ext * 0.12, 0.72 + ext * 0.34, -0.22);
          pose.handR.set(-0.08 - ext * 0.12, 0.72 + ext * 0.34, -0.22);
          pose.elbowPoleL.set(0.9, -0.35, 0.22).normalize();
          pose.elbowPoleR.set(-0.9, -0.35, 0.22).normalize();
        } else {
          const baseY = isIncline ? 1.05 : 0.72;
          pose.handL.set(width * 0.75, baseY + pL * 0.34 * rom, -0.44 + pL * 0.24);
          pose.handR.set(-width * 0.75, baseY + pR * 0.34 * rom, -0.44 + pR * 0.24);
          pose.elbowPoleL.set(0.28, 0.85, -0.42).normalize();
          pose.elbowPoleR.set(-0.28, 0.85, -0.42).normalize();
        }
        mountHeldEquipment(eq, pose, equip, { grip, activeSide });
        return { pose, phaseIndex, contraction01: pAvg, cycle01 };
      }

      if (posture === 'tricep_kickback') {
        const pose = makeStandingBase(0.84, 0.82, 0.17);
        pose.pelvis.z = -0.14;
        pose.ribcage.set(0, 1.12, 0.18);
        pose.head.set(0, 1.26, 0.34);
        pose.torsoForward.set(0, -0.72, 0.69).normalize();
        pose.handL.set(0.24, 0.76 + pL * 0.24 * rom, 0.18 - pL * 0.42 * rom);
        pose.handR.set(-0.24, 0.76 + pR * 0.24 * rom, 0.18 - pR * 0.42 * rom);
        pose.elbowPoleL.set(0.22, 0.7, -0.68).normalize();
        pose.elbowPoleR.set(-0.22, 0.7, -0.68).normalize();
        mountHeldEquipment(eq, pose, equip, {
          grip: 'neutral',
          activeSide,
          pulleyY: 0.74,
          pulleyZ: 0.98,
        });
        return { pose, phaseIndex, contraction01: pAvg, cycle01 };
      }

      if (posture === 'tricep_overhead_standing' || posture === 'tricep_overhead_seated') {
        const isSeated = posture === 'tricep_overhead_seated';
        if (isSeated) eq.flatBench.visible = true;
        const pose = isSeated
          ? makeSeatedBase(0.56, 0, 0.04, 0.56, 0.26)
          : makeStandingBase(0.88, 0.06, 0.17);
        const topY = pose.head.y;
        const isBulk =
          equip === 'kettlebell_goblet' || equip === 'plate' || equip === 'medicine_ball';
        const ohW = Math.max(width * 0.72, 0.18);
        pose.handL.set(
          ohW,
          topY + (isBulk ? 0.14 : 0.06) + pL * 0.28 * rom,
          pose.head.z - (isBulk ? 0.24 : 0.18) + pL * 0.12,
        );
        pose.handR.set(
          -ohW,
          topY + (isBulk ? 0.14 : 0.06) + pR * 0.28 * rom,
          pose.head.z - (isBulk ? 0.24 : 0.18) + pR * 0.12,
        );
        pose.elbowPoleL.set(0.24, 0.84, 0.48).normalize();
        pose.elbowPoleR.set(-0.24, 0.84, 0.48).normalize();
        mountHeldEquipment(eq, pose, equip, {
          grip,
          activeSide,
          pulleyY: 0.5,
          pulleyZ: -0.96,
          stackLift: pAvg,
        });
        return { pose, phaseIndex, contraction01: pAvg, cycle01 };
      }

      if (posture === 'tricep_ring_ext') {
        const pose = makeStandingBase(0.86, 0.42, 0.18);
        pose.handL.set(0.22, 1.38 + pAvg * 0.24 * rom, 0.42 + pAvg * 0.18);
        pose.handR.set(-0.22, 1.38 + pAvg * 0.24 * rom, 0.42 + pAvg * 0.18);
        positionRingsAt(eq.use('gymRings'), pose.handL, pose.handR);
        return { pose, phaseIndex, contraction01: pAvg, cycle01 };
      }

      // Tricep pushdown
      const pose = makeStandingBase(0.88, 0.1, 0.17);
      pose.handL.set(width * 0.65, 1.18 - pL * 0.4 * rom, 0.26 - pL * 0.06);
      pose.handR.set(-width * 0.65, 1.18 - pR * 0.4 * rom, 0.26 - pR * 0.06);
      pose.elbowPoleL.set(0.22, -0.78, -0.58).normalize();
      pose.elbowPoleR.set(-0.22, -0.78, -0.58).normalize();
      mountHeldEquipment(eq, pose, equip === 'none' ? 'cable_rope' : equip, {
        grip,
        activeSide,
        pulleyY: 2.02,
        pulleyZ: 0.92,
        stackLift: pAvg,
      });
      return { pose, phaseIndex, contraction01: pAvg, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 3. DELTOID RAISES, REAR DELTS, Y-T-W-I & SCAPTION
    // -----------------------------------------------------------------------
    if (posture.startsWith('delt_')) {
      if (posture === 'delt_reverse_pec_deck') {
        const pec = eq.use('pecDeck');
        const pose = makeSeatedBase(0.58, 0.18, 0.02, 0.58, 0.22);
        pose.footL.y = 0.042;
        pose.footR.y = 0.042;
        const openL = 0.25 + pL * 1.15 * rom;
        const openR = 0.25 + pR * 1.15 * rom;
        pose.handL.set(0.18 + Math.sin(openL) * 0.44, 1.02, 0.3 + Math.cos(openL) * 0.36);
        pose.handR.set(-0.18 - Math.sin(openR) * 0.44, 1.02, 0.3 + Math.cos(openR) * 0.36);
        pec.armL.rotation.y = -0.35 - openL * 0.2;
        pec.armR.rotation.y = 0.35 + openR * 0.2;
        return { pose, phaseIndex, contraction01: pAvg, cycle01 };
      }

      if (posture === 'delt_prone_ytwi') {
        eq.floorMat.visible = true;
        const lift = pAvg * 0.24 * rom;
        const spreadX =
          raisePlane === 'T' ? 0.62 : raisePlane === 'W' ? 0.38 : raisePlane === 'I' ? 0.18 : 0.42;
        const reachZ =
          raisePlane === 'T' ? 0.4 : raisePlane === 'W' ? 0.54 : raisePlane === 'I' ? 0.84 : 0.74;
        const pose = {
          pelvis: new THREE.Vector3(0, 0.23, -0.06),
          ribcage: new THREE.Vector3(0, 0.25 + lift * 0.3, 0.36),
          head: new THREE.Vector3(0, 0.27 + lift * 0.35, 0.56),
          torsoForward: new THREE.Vector3(0, -1, 0),
          torsoRight: new THREE.Vector3(-1, 0, 0),
          handL: new THREE.Vector3(spreadX, 0.22 + lift, reachZ),
          handR: new THREE.Vector3(-spreadX, 0.22 + lift, reachZ),
          footL: new THREE.Vector3(0.14, 0.22, -0.84),
          footR: new THREE.Vector3(-0.14, 0.22, -0.84),
          elbowPoleL: new THREE.Vector3(0.65, 0.45, -0.6).normalize(),
          elbowPoleR: new THREE.Vector3(-0.65, 0.45, -0.6).normalize(),
          kneePoleL: new THREE.Vector3(0, 1, 0).normalize(),
          kneePoleR: new THREE.Vector3(0, 1, 0).normalize(),
        };
        mountHeldEquipment(eq, pose, equip, { grip: 'neutral', activeSide });
        return { pose, phaseIndex, contraction01: pAvg, cycle01 };
      }

      if (posture === 'delt_rear_fly_bent' || posture === 'delt_rear_fly_incline') {
        const isInc = posture === 'delt_rear_fly_incline';
        if (isInc) eq.inclineBench.visible = true;
        const pose = isInc
          ? {
              pelvis: new THREE.Vector3(0, 0.78, 0.18),
              ribcage: new THREE.Vector3(0, 1.06, 0.48),
              head: new THREE.Vector3(0, 1.2, 0.62),
              torsoForward: new THREE.Vector3(0, -0.74, 0.67).normalize(),
              torsoRight: new THREE.Vector3(-1, 0, 0),
              handL: new THREE.Vector3(0.32 + pL * 0.38 * rom, 0.6 + pL * 0.32 * rom, 0.46),
              handR: new THREE.Vector3(-0.32 - pR * 0.38 * rom, 0.6 + pR * 0.32 * rom, 0.46),
              footL: new THREE.Vector3(0.44, 0.002, -0.32),
              footR: new THREE.Vector3(-0.44, 0.002, -0.32),
              elbowPoleL: new THREE.Vector3(0.65, 0.55, -0.52).normalize(),
              elbowPoleR: new THREE.Vector3(-0.65, 0.55, -0.52).normalize(),
              kneePoleL: new THREE.Vector3(0.45, -0.4, 0.8).normalize(),
              kneePoleR: new THREE.Vector3(-0.45, -0.4, 0.8).normalize(),
            }
          : makeStandingBase(0.84, 0.92, 0.18);
        if (!isInc) {
          pose.pelvis.z = -0.16;
          pose.ribcage.set(0, 1.1, 0.2);
          pose.head.set(0, 1.24, 0.36);
          pose.torsoForward.set(0, -0.68, 0.73).normalize();
          pose.handL.set(0.18 + pL * 0.46 * rom, 0.66 + pL * 0.4 * rom, 0.2);
          pose.handR.set(-0.18 - pR * 0.46 * rom, 0.66 + pR * 0.4 * rom, 0.2);
          pose.elbowPoleL.set(0.68, 0.52, -0.5).normalize();
          pose.elbowPoleR.set(-0.68, 0.52, -0.5).normalize();
        }
        mountHeldEquipment(eq, pose, equip, { grip: 'neutral', activeSide });
        return { pose, phaseIndex, contraction01: pAvg, cycle01 };
      }

      // Lateral, Front, Scaption, Lu, Leaning Lateral
      const pose = makeStandingBase(0.88, 0.03, 0.17);
      const maxAng = posture === 'delt_lu_raise' ? 2.75 : 1.52;
      const aL = 0.08 + pL * maxAng * rom;
      const aR = 0.08 + pR * maxAng * rom;
      const reach = 0.48;
      if (posture === 'delt_front_raise') {
        const zOff = equip === 'plate' ? 0.24 : 0.14;
        pose.handL.set(0.3, 1.3 - Math.cos(aL) * reach, zOff + Math.sin(aL) * reach);
        pose.handR.set(-0.3, 1.3 - Math.cos(aR) * reach, zOff + Math.sin(aR) * reach);
      } else {
        const fwdBias = posture === 'delt_scaption' ? 0.32 : 0.12;
        const zBase = equip === 'plate' ? 0.24 : 0.06;
        pose.handL.set(
          0.2 + Math.sin(aL) * reach,
          1.3 - Math.cos(aL) * reach,
          zBase + pL * fwdBias,
        );
        pose.handR.set(
          -0.2 - Math.sin(aR) * reach,
          1.3 - Math.cos(aR) * reach,
          zBase + pR * fwdBias,
        );
      }
      pose.elbowPoleL.set(0.25, 0.2, -0.94).normalize();
      pose.elbowPoleR.set(-0.25, 0.2, -0.94).normalize();
      mountHeldEquipment(eq, pose, equip, {
        grip: posture === 'delt_front_raise' ? 'pronated' : 'neutral',
        activeSide,
        pulleyY: 0.34,
        pulleyZ: 0.98,
        stackLift: pAvg,
      });
      return { pose, phaseIndex, contraction01: pAvg, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 4. ROTATOR CUFF, SCAPULAR REHAB & WALL SLIDES
    // -----------------------------------------------------------------------
    if (posture.startsWith('rotator_') || posture === 'wall_slides') {
      if (posture === 'wall_slides' || posture === 'rotator_wall_iso') {
        eq.use('studioWall');
        const pose = makeStandingBase(0.86, 0, 0.17);
        pose.pelvis.z = -0.14;
        pose.ribcage.z = -0.14;
        pose.head.z = -0.14;
        pose.footL.z = 0.02;
        pose.footR.z = 0.02;
        if (posture === 'wall_slides') {
          const slide = pAvg * 0.42 * rom;
          pose.handL.set(0.36 - slide * 0.06, 1.36 + slide, -0.28);
          pose.handR.set(-0.36 + slide * 0.06, 1.36 + slide, -0.28);
          pose.elbowPoleL.set(0.9, -0.4, -0.15).normalize();
          pose.elbowPoleR.set(-0.9, -0.4, -0.15).normalize();
        } else {
          pose.handL.set(0.34, 1.15, -0.06);
          pose.handR.set(-0.34, 1.15, -0.06);
        }
        return { pose, phaseIndex, contraction01: pAvg, cycle01 };
      }

      if (posture === 'rotator_side_lying') {
        eq.floorMat.visible = true;
        const rot = pAvg * 1.25 * rom;
        const pose = {
          pelvis: new THREE.Vector3(0, 0.22, -0.06),
          ribcage: new THREE.Vector3(0, 0.3, 0.36),
          head: new THREE.Vector3(0, 0.32, 0.56),
          torsoForward: new THREE.Vector3(1, 0, 0),
          torsoRight: new THREE.Vector3(0, -1, 0),
          handL: new THREE.Vector3(0.32 - Math.sin(rot) * 0.26, 0.2 + Math.sin(rot) * 0.32, 0.18),
          handR: new THREE.Vector3(0.14, 0.14, 0.58),
          footL: new THREE.Vector3(0.14, 0.12, -0.78),
          footR: new THREE.Vector3(0.02, 0.05, -0.78),
          elbowPoleL: new THREE.Vector3(0.1, 0.35, -0.92).normalize(),
          elbowPoleR: new THREE.Vector3(0.25, 0.4, 0.88).normalize(),
          kneePoleL: new THREE.Vector3(0.95, 0.2, 0.2).normalize(),
          kneePoleR: new THREE.Vector3(0.95, -0.1, 0.2).normalize(),
        };
        mountHeldEquipment(eq, pose, equip === 'none' ? 'dumbbell_single' : equip, {
          grip: 'neutral',
          activeSide: 'L',
        });
        return { pose, phaseIndex, contraction01: pAvg, cycle01 };
      }

      const pose = makeStandingBase(0.88, 0, 0.17);
      if (posture === 'rotator_90_90') {
        const ext = pAvg * 1.35 * rom;
        pose.handL.set(0.46, 1.3 + Math.sin(ext) * 0.25, 0.24 - Math.sin(ext) * 0.22);
        pose.handR.set(-0.46, 1.3 + Math.sin(ext) * 0.25, 0.24 - Math.sin(ext) * 0.22);
        pose.elbowPoleL.set(0.95, 0, -0.3).normalize();
        pose.elbowPoleR.set(-0.95, 0, -0.3).normalize();
      } else {
        const dir = posture === 'rotator_int_standing' ? -1 : 1;
        const sweep = (pAvg - 0.5) * 0.36 * dir * rom;
        pose.handL.set(0.24 + sweep, 1.04, 0.28);
        pose.handR.set(-0.24 - sweep, 1.04, 0.28);
        pose.elbowPoleL.set(0.25, -0.82, -0.5).normalize();
        pose.elbowPoleR.set(-0.25, -0.82, -0.5).normalize();
      }
      mountHeldEquipment(eq, pose, equip, {
        grip: 'neutral',
        activeSide,
        pulleyY: posture === 'rotator_90_90' ? 1.32 : 1.04,
        pulleyZ: 0.98,
        stackLift: pAvg,
      });
      return { pose, phaseIndex, contraction01: pAvg, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 5. WRIST, FOREARM & GRIP TENDON EXERCISES
    // -----------------------------------------------------------------------
    if (posture === 'grip_pinch_hold') {
      const pose = makeStandingBase(0.88, 0, 0.17);
      pose.handL.set(0.16, 0.92, 0.28);
      pose.handR.set(-0.16, 0.92, 0.28);
      mountHeldEquipment(eq, pose, equip === 'none' ? 'plate' : equip, {
        grip: 'neutral',
        activeSide,
      });
      return { pose, phaseIndex, contraction01: 0.8, cycle01 };
    }

    eq.flatBench.visible = true;
    const pose = makeSeatedBase(0.56, 0.22, 0.2, 0.68, 0.28);
    const flex = (pAvg - 0.5) * 0.12 * rom;
    const twist = posture === 'wrist_pronation_supination' ? (pAvg - 0.5) * Math.PI * 0.9 : 0;
    pose.handL.set(Math.max(width, 0.3), 0.72 + flex, 0.54);
    pose.handR.set(-Math.max(width, 0.3), 0.72 + flex, 0.54);
    pose.handRollL = twist;
    pose.handRollR = -twist;
    pose.elbowPoleL.set(0.18, -0.86, 0.48).normalize();
    pose.elbowPoleR.set(-0.18, -0.86, 0.48).normalize();
    mountHeldEquipment(eq, pose, equip, {
      grip: posture === 'wrist_reverse_curl' ? 'pronated' : grip,
      activeSide,
    });
    return { pose, phaseIndex, contraction01: pAvg, cycle01 };
  };
}
