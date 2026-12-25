import * as THREE from 'three';
import {
  makeQuadrupedPose,
  makeStandingBase,
  positionRingsAt,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  makeHalfKneelingBase,
  makeStraightPlankPose,
  mountHeldEquipment,
  showTurfTrack,
  transformPoseWorld,
  type HeldEquipKind,
  type SideMode,
} from '@/reboot/workout/studio3d/animations/builders/common';
import {
  plankMove,
  type PlankMove,
} from '@/reboot/workout/studio3d/animations/builders/core/planks';
import {
  sidePlankMove,
  type SidePlankMove,
} from '@/reboot/workout/studio3d/animations/builders/core/sidePlanks';
import {
  floorMove,
  type FloorMove,
} from '@/reboot/workout/studio3d/animations/builders/core/floor';
import {
  quadMove,
  rolloutMove,
  twistMove,
  type QuadMove,
  type RolloutMove,
  type TwistMove,
} from '@/reboot/workout/studio3d/animations/builders/core/rolls';

export type CoreCarryPosture =
  | `plank_${PlankMove}`
  | `side_${SidePlankMove}`
  | `floor_${FloorMove}`
  | `rollout_${RolloutMove}`
  | `quad_${QuadMove}`
  | `twist_${TwistMove}`
  | 'plank_forearm'
  | 'plank_high'
  | 'plank_side'
  | 'plank_copenhagen'
  | 'plank_shoulder_tap'
  | 'plank_body_saw'
  | 'plank_swiss_ball'
  | 'plank_rings'
  | 'ab_rollout'
  | 'pallof_standing'
  | 'pallof_kneeling'
  | 'woodchop'
  | 'landmine_rotation'
  | 'russian_twist'
  | 'crunch_floor'
  | 'v_up'
  | 'hollow_hold'
  | 'dead_bug'
  | 'bird_dog'
  | 'lying_leg_raise'
  | 'flutter_kicks'
  | 'hanging_leg_raise'
  | 'l_sit_parallettes'
  | 'dragon_flag'
  | 'carry_farmer'
  | 'carry_suitcase'
  | 'carry_front_rack'
  | 'carry_overhead'
  | 'carry_zercher'
  | 'carry_sandbag_hug'
  | 'crawl_bear'
  | 'crawl_crab'
  | 'crawl_lizard'
  | 'crawl_ape'
  | 'crawl_inchworm';

export type CoreCarrySpec = {
  posture: CoreCarryPosture;
  equip?: HeldEquipKind;
  sideMode?: SideMode;
  rom?: number;
  isHold?: boolean;
  /** High-to-low (+1) vs low-to-high (-1) chop direction */
  chopDir?: 1 | -1;
  /** Knee tucked vs straight legs for hanging/floor raises */
  tuck?: boolean;
  /** Lateral vs forward travel for crawls */
  lateral?: boolean;
  /** Backward travel direction */
  reverse?: boolean;
};

export function createCoreCarryEvaluator(spec: CoreCarrySpec): ExerciseEvaluator {
  const [group, ...rest] = spec.posture.split('_');
  const move = rest.join('_');
  if (group === 'floor') return floorMove(move as FloorMove);
  if (group === 'rollout') return rolloutMove(move as RolloutMove);
  if (group === 'quad') return quadMove(move as QuadMove);
  if (group === 'twist') return twistMove(move as TwistMove);
  if (group === 'side') return sidePlankMove(move as SidePlankMove);
  if (
    group === 'plank' &&
    !['forearm', 'side', 'copenhagen', 'shoulder_tap', 'swiss_ball', 'rings'].includes(move)
  )
    return plankMove(move as PlankMove);
  const {
    posture,
    equip = 'none',
    sideMode = 'bilateral',
    rom = 1,
    isHold = false,
    chopDir = 1,
    tuck = false,
    lateral = false,
    reverse = false,
  } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const drive = 1 - depth;
    const wave = Math.sin(cycle01 * Math.PI * 2);
    const activeSide = sideMode === 'left' ? 'L' : sideMode === 'right' ? 'R' : 'both';

    // -----------------------------------------------------------------------
    // 1. DYNAMIC TURF LOADED CARRIES (WALKING GAIT + SCROLLING TURF TRACK!)
    // -----------------------------------------------------------------------
    if (posture.startsWith('carry_')) {
      showTurfTrack(eq, { scrollCycle: cycle01 * 2, scrollDir: reverse ? 1 : -1 });
      const stride = Math.sin(cycle01 * Math.PI * 2);
      const liftL = Math.max(0, Math.cos(cycle01 * Math.PI * 2)) * 0.085;
      const liftR = Math.max(0, -Math.cos(cycle01 * Math.PI * 2)) * 0.085;
      const bob = Math.abs(stride) * 0.025;
      const pose = makeStandingBase(0.88 - bob, 0.03, 0.16);
      pose.footL.set(0.14, 0.002 + liftL, stride * 0.34);
      pose.footR.set(-0.14, 0.002 + liftR, -stride * 0.34);

      if (posture === 'carry_overhead') {
        pose.handL.set(0.24, sideMode === 'right' ? 0.82 : 1.84, 0.02);
        pose.handR.set(-0.24, sideMode === 'left' ? 0.82 : 1.84, 0.02);
      } else if (posture === 'carry_front_rack') {
        pose.handL.set(0.25, sideMode === 'right' ? 0.82 : 1.32, 0.26);
        pose.handR.set(-0.25, sideMode === 'left' ? 0.82 : 1.32, 0.26);
      } else if (posture === 'carry_zercher' || posture === 'carry_sandbag_hug') {
        pose.handL.set(0.18, 1.12, 0.24);
        pose.handR.set(-0.18, 1.12, 0.24);
      } else if (posture === 'carry_suitcase') {
        pose.handL.set(0.28, 0.78, -stride * 0.1);
        pose.handR.set(-0.3, 0.76, 0.04);
      } else if (equip === 'plate') {
        pose.handL.set(0.16, 0.96, 0.34);
        pose.handR.set(-0.16, 0.96, 0.34);
      } else {
        pose.handL.set(0.29, 0.78, 0.03);
        pose.handR.set(-0.29, 0.78, 0.03);
      }

      const effEquip: HeldEquipKind =
        equip !== 'none'
          ? equip
          : posture === 'carry_sandbag_hug'
            ? 'sandbag'
            : posture === 'carry_suitcase'
              ? 'kettlebell_single'
              : 'kettlebell_dual';
      mountHeldEquipment(eq, pose, effEquip, {
        grip: 'neutral',
        activeSide: posture === 'carry_suitcase' ? 'R' : activeSide,
        kbMode: posture === 'carry_front_rack' || posture === 'carry_overhead' ? 'rack' : 'hang',
      });
      return { pose, phaseIndex, contraction01: 0.7 + Math.abs(stride) * 0.25, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 2. DYNAMIC GROUND CRAWLS & ANIMAL LOCOMOTION (TURF TRACK + REAL DISPLACEMENT!)
    // -----------------------------------------------------------------------
    if (posture.startsWith('crawl_')) {
      showTurfTrack(eq, {
        scrollCycle: cycle01 * 1.5,
        scrollDir: reverse ? 1 : -1,
        lateral,
        showGrid: true,
      });
      const step = Math.sin(cycle01 * Math.PI * 2);
      const liftA = Math.max(0, Math.cos(cycle01 * Math.PI * 2)) * 0.08;
      const liftB = Math.max(0, -Math.cos(cycle01 * Math.PI * 2)) * 0.08;

      if (posture === 'crawl_crab') {
        const pose = {
          pelvis: new THREE.Vector3(0, 0.34, 0),
          ribcage: new THREE.Vector3(0, 0.44, -0.36),
          head: new THREE.Vector3(0, 0.56, -0.52),
          torsoForward: new THREE.Vector3(0, 0.92, 0.38).normalize(),
          torsoRight: new THREE.Vector3(-1, 0, 0),
          handL: new THREE.Vector3(0.22, 0.03 + liftA, -0.46 + step * 0.14),
          handR: new THREE.Vector3(-0.22, 0.03 + liftB, -0.46 - step * 0.14),
          footL: new THREE.Vector3(0.18, 0.004 + liftB, 0.44 - step * 0.18),
          footR: new THREE.Vector3(-0.18, 0.004 + liftA, 0.44 + step * 0.18),
          elbowPoleL: new THREE.Vector3(0.2, 0.2, -0.96).normalize(),
          elbowPoleR: new THREE.Vector3(-0.2, 0.2, -0.96).normalize(),
          kneePoleL: new THREE.Vector3(0.1, 0.9, 0.4).normalize(),
          kneePoleR: new THREE.Vector3(-0.1, 0.9, 0.4).normalize(),
          handPostureL: 'flat' as const,
          handPostureR: 'flat' as const,
        };
        transformPoseWorld(pose, lateral ? step * 0.26 : 0, 0, lateral ? 0 : step * 0.18, 0);
        return { pose, phaseIndex, contraction01: 0.72, cycle01 };
      }

      if (posture === 'crawl_ape') {
        const hop = Math.abs(Math.sin(cycle01 * Math.PI * 2)) * 0.16;
        const shiftX = Math.sin(cycle01 * Math.PI * 2) * 0.52;
        const pose = makeStandingBase(0.42 + hop, 0.55, 0.28);
        pose.handL.set(0.24, 0.04 + hop * 0.6, 0.34);
        pose.handR.set(-0.24, 0.04 + hop * 0.6, 0.34);
        pose.footL.set(0.28, 0.004 + hop, 0.02);
        pose.footR.set(-0.28, 0.004 + hop, 0.02);
        pose.handPostureL = 'flat';
        pose.handPostureR = 'flat';
        transformPoseWorld(pose, shiftX, 0, 0, 0);
        return { pose, phaseIndex, contraction01: 0.6 + hop * 2, cycle01 };
      }

      if (posture === 'crawl_inchworm') {
        const out = depth * rom;
        const pose = makeStraightPlankPose({
          ang: 0.22 + (1 - out) * 0.55,
          surfaceY: 0.024,
          footZ: -0.78 + (1 - out) * 0.46,
          stanceHalf: 0.16,
          handL: new THREE.Vector3(0.24, 0.036, 0.1 + out * 0.42),
          handR: new THREE.Vector3(-0.24, 0.036, 0.1 + out * 0.42),
        });
        return { pose, phaseIndex, contraction01: out, cycle01 };
      }

      // Bear crawl & Lizard crawl
      const low = posture === 'crawl_lizard' ? 0.38 : 0.52;
      const pose = makeQuadrupedPose(0);
      pose.pelvis.y = low;
      pose.ribcage.y = low + 0.03;
      pose.head.y = low + 0.06;
      pose.handL.set(0.22, 0.032 + liftA, 0.28 + step * 0.18);
      pose.handR.set(-0.22, 0.032 + liftB, 0.28 - step * 0.18);
      pose.footL.set(0.18, 0.12 + liftB, -0.58 - step * 0.2);
      pose.footR.set(-0.18, 0.12 + liftA, -0.58 + step * 0.2);
      transformPoseWorld(pose, lateral ? step * 0.34 : 0, 0, lateral ? 0 : step * 0.16, 0);
      return { pose, phaseIndex, contraction01: 0.78, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 3. PLANKS & ROLLOUTS
    // -----------------------------------------------------------------------
    if (posture.startsWith('plank_') || posture === 'ab_rollout') {
      eq.floorMat.visible = true;
      if (posture === 'plank_side' || posture === 'plank_copenhagen') {
        if (posture === 'plank_copenhagen') {
          eq.flatBench.visible = true;
          eq.flatBench.position.set(0, 0, -1.26);
        }
        const lift = isHold ? wave * 0.014 : drive * 0.14 * rom;
        const pose = {
          pelvis: new THREE.Vector3(0, 0.48 + lift, 0),
          ribcage: new THREE.Vector3(0, 0.56 + lift, 0.42),
          head: new THREE.Vector3(0, 0.61 + lift, 0.62),
          torsoForward: new THREE.Vector3(1, 0, 0),
          torsoRight: new THREE.Vector3(0, -1, 0),
          handL: new THREE.Vector3(0, 1.24 + lift, 0.42),
          handR: new THREE.Vector3(0.24, 0.095, 0.42),
          footL: new THREE.Vector3(0, posture === 'plank_copenhagen' ? 0.54 : 0.16, -0.76),
          footR: new THREE.Vector3(0, posture === 'plank_copenhagen' ? 0.34 : 0.06, -0.72),
          elbowPoleL: new THREE.Vector3(-0.2, 0, -0.95).normalize(),
          elbowPoleR: new THREE.Vector3(-0.62, -0.78, 0).normalize(),
          kneePoleL: new THREE.Vector3(1, 0, 0),
          kneePoleR: new THREE.Vector3(1, 0, 0),
          handPostureL: 'neutral' as const,
          handPostureR: 'flat' as const,
        };
        return { pose, phaseIndex, contraction01: 0.8, cycle01 };
      }

      if (posture === 'ab_rollout') {
        const wheel = eq.use('abWheel');
        const reach = depth * 0.46 * rom;
        const wz = 0.34 + reach;
        wheel.root.position.set(0, 0.092, wz);
        wheel.wheel.rotation.x = reach * 9.5;
        const pelY = 0.58 - depth * 0.14;
        const ribY = 0.6 - depth * 0.16;
        const pose = {
          pelvis: new THREE.Vector3(0, pelY, -0.22 + reach * 0.42),
          ribcage: new THREE.Vector3(0, ribY, 0.2 + reach * 0.48),
          head: new THREE.Vector3(0, ribY + 0.04, 0.4 + reach * 0.48),
          torsoForward: new THREE.Vector3(0, -1, 0),
          torsoRight: new THREE.Vector3(-1, 0, 0),
          handL: new THREE.Vector3(0.14, 0.092, wz),
          handR: new THREE.Vector3(-0.14, 0.092, wz),
          footL: new THREE.Vector3(0.14, 0.22, -0.68),
          footR: new THREE.Vector3(-0.14, 0.22, -0.68),
          elbowPoleL: new THREE.Vector3(0.3, 0.4, -0.85).normalize(),
          elbowPoleR: new THREE.Vector3(-0.3, 0.4, -0.85).normalize(),
          kneePoleL: new THREE.Vector3(0, -1, 0.1).normalize(),
          kneePoleR: new THREE.Vector3(0, -1, 0.1).normalize(),
          handPostureL: 'grip' as const,
          handPostureR: 'grip' as const,
        };
        return { pose, phaseIndex, contraction01: depth, cycle01 };
      }

      if (posture === 'plank_swiss_ball') {
        const ball = eq.use('swissBall');
        const stir = Math.sin(cycle01 * Math.PI * 2) * 0.06;
        ball.root.position.set(stir, 0.32, 0.78);
        const pose = makeStraightPlankPose({
          ang: 0.42,
          surfaceY: 0.024,
          footZ: -0.78,
          stanceHalf: 0.18,
          handL: new THREE.Vector3(0.16 + stir, 0.64, 0.72),
          handR: new THREE.Vector3(-0.16 + stir, 0.64, 0.72),
        });
        return { pose, phaseIndex, contraction01: 0.8, cycle01 };
      }

      const sawZ = posture === 'plank_body_saw' ? wave * 0.12 : 0;
      const tapL = posture === 'plank_shoulder_tap' ? Math.max(0, wave) : 0;
      const tapR = posture === 'plank_shoulder_tap' ? Math.max(0, -wave) : 0;
      const isForearm = posture === 'plank_forearm' || posture === 'plank_body_saw';
      const handL = new THREE.Vector3(
        0.22 - tapL * 0.24,
        (isForearm ? 0.04 : 0.036) + tapL * 0.3,
        (isForearm ? 0.66 : 0.44) + tapL * 0.1,
      );
      const handR = new THREE.Vector3(
        -0.22 + tapR * 0.24,
        (isForearm ? 0.04 : 0.036) + tapR * 0.3,
        (isForearm ? 0.66 : 0.44) + tapR * 0.1,
      );
      const pose = makeStraightPlankPose({
        ang: isForearm ? 0.16 : 0.28,
        surfaceY: 0.024,
        footZ: -0.84 + sawZ,
        stanceHalf: posture === 'plank_shoulder_tap' ? 0.24 : 0.13,
        handL,
        handR,
        handPosture: posture === 'plank_rings' ? 'grip' : 'flat',
      });
      if (posture === 'plank_rings') {
        pose.handL.set(0.34, 0.28, 0.44);
        pose.handR.set(-0.34, 0.28, 0.44);
        positionRingsAt(eq.use('gymRings'), pose.handL, pose.handR);
      }
      return { pose, phaseIndex, contraction01: 0.78, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 4. ANTI-ROTATION & ROTATIONAL CORE (PALLOF, WOODCHOP, LANDMINE, TWIST)
    // -----------------------------------------------------------------------
    if (
      posture === 'pallof_standing' ||
      posture === 'pallof_kneeling' ||
      posture === 'woodchop' ||
      posture === 'landmine_rotation'
    ) {
      const pose =
        posture === 'pallof_kneeling'
          ? makeHalfKneelingBase(0)
          : makeStandingBase(0.86, 0.05, 0.22);
      if (posture === 'pallof_kneeling') eq.floorMat.visible = true;

      if (posture === 'pallof_standing' || posture === 'pallof_kneeling') {
        const out = drive * 0.24 * rom;
        pose.handL.set(0.08, pose.ribcage.y - 0.08, 0.2 + out);
        pose.handR.set(-0.08, pose.ribcage.y - 0.08, 0.2 + out);
        pose.elbowPoleL.set(0.75, -0.5, -0.42).normalize();
        pose.elbowPoleR.set(-0.75, -0.5, -0.42).normalize();
        mountHeldEquipment(eq, pose, equip === 'none' ? 'band_mid' : equip, {
          bandAnchor: new THREE.Vector3(0.95, pose.ribcage.y - 0.08, 0.24),
          pulleyY: pose.ribcage.y - 0.08,
          pulleyZ: 0.98,
          stackLift: drive,
        });
      } else {
        const swing = Math.sin(cycle01 * Math.PI * 2) * rom;
        const twist = swing * 0.45;
        pose.torsoForward.set(Math.sin(twist), 0, Math.cos(twist)).normalize();
        pose.torsoRight.set(-Math.cos(twist), 0, Math.sin(twist)).normalize();
        const hy = 1.16 + swing * 0.32 * chopDir;
        const hw = equip === 'medicine_ball' ? 0.16 : 0.08;
        const hz = equip === 'medicine_ball' ? 0.44 : 0.32;
        pose.handL.set(swing * 0.3 + hw, hy, hz);
        pose.handR.set(swing * 0.3 - hw, hy, hz);
        pose.elbowPoleL.set(0.65, -0.55, -0.52).normalize();
        pose.elbowPoleR.set(-0.65, -0.55, -0.52).normalize();
        mountHeldEquipment(
          eq,
          pose,
          posture === 'landmine_rotation' ? 'landmine' : equip === 'none' ? 'cable_d' : equip,
          { pulleyY: chopDir > 0 ? 1.85 : 0.4, pulleyZ: 0.98, stackLift: Math.abs(swing) },
        );
      }
      return { pose, phaseIndex, contraction01: Math.abs(wave), cycle01 };
    }

    // -----------------------------------------------------------------------
    // 5. SPINAL FLEXION, LEG RAISES, L-SIT, DEAD BUG, BIRD DOG & DRAGON FLAG
    // -----------------------------------------------------------------------
    if (posture === 'hanging_leg_raise') {
      eq.pullupRig.visible = true;
      const raise = drive * rom;
      const legAng = raise * 1.5;
      const len = tuck ? 0.48 : 0.84;
      const pose = {
        pelvis: new THREE.Vector3(0, 1.26, -0.02),
        ribcage: new THREE.Vector3(0, 1.7, -0.02),
        head: new THREE.Vector3(0, 1.9, -0.02),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.28, 2.22, 0),
        handR: new THREE.Vector3(-0.28, 2.22, 0),
        footL: new THREE.Vector3(0.12, 1.26 - Math.cos(legAng) * len, Math.sin(legAng) * len),
        footR: new THREE.Vector3(-0.12, 1.26 - Math.cos(legAng) * len, Math.sin(legAng) * len),
        elbowPoleL: new THREE.Vector3(0.4, 0, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, 0, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0.05, Math.sin(legAng) + 0.2, Math.cos(legAng)).normalize(),
        kneePoleR: new THREE.Vector3(-0.05, Math.sin(legAng) + 0.2, Math.cos(legAng)).normalize(),
      };
      return { pose, phaseIndex, contraction01: raise, cycle01 };
    }

    if (posture === 'l_sit_parallettes') {
      eq.use('parallettes');
      const breathe = wave * 0.015;
      const pose = {
        pelvis: new THREE.Vector3(0, 0.24 + breathe, -0.04),
        ribcage: new THREE.Vector3(0, 0.68 + breathe, -0.04),
        head: new THREE.Vector3(0, 0.88 + breathe, -0.04),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, 0.18, 0),
        handR: new THREE.Vector3(-0.24, 0.18, 0),
        footL: new THREE.Vector3(0.1, tuck ? 0.28 : 0.26 + breathe, tuck ? 0.42 : 0.78),
        footR: new THREE.Vector3(-0.1, tuck ? 0.28 : 0.26 + breathe, tuck ? 0.42 : 0.78),
        elbowPoleL: new THREE.Vector3(0.2, 0, -0.98).normalize(),
        elbowPoleR: new THREE.Vector3(-0.2, 0, -0.98).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
        handPostureL: 'grip' as const,
        handPostureR: 'grip' as const,
      };
      return { pose, phaseIndex, contraction01: 0.9, cycle01 };
    }

    if (posture === 'bird_dog') {
      eq.floorMat.visible = true;
      const extL = Math.max(0, wave);
      const extR = Math.max(0, -wave);
      const pose = makeQuadrupedPose(0);
      pose.pelvis.y = 0.52;
      pose.ribcage.y = 0.54;
      pose.head.y = 0.56;
      pose.handL.set(0.19, 0.032 + extL * 0.46, 0.22 + extL * 0.52);
      pose.handR.set(-0.19, 0.032 + extR * 0.46, 0.22 + extR * 0.52);
      pose.footL.set(0.13, 0.11 + extR * 0.4, -0.66 - extR * 0.42);
      pose.footR.set(-0.13, 0.11 + extL * 0.4, -0.66 - extL * 0.42);
      return { pose, phaseIndex, contraction01: Math.abs(wave), cycle01 };
    }

    if (posture === 'dead_bug') {
      eq.floorMat.visible = true;
      const extL = Math.max(0, wave);
      const extR = Math.max(0, -wave);
      const pose = {
        pelvis: new THREE.Vector3(0, 0.125, 0.12),
        ribcage: new THREE.Vector3(0, 0.135, -0.32),
        head: new THREE.Vector3(0, 0.165, -0.54),
        torsoForward: new THREE.Vector3(0, 1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.19, 0.68 - extL * 0.46, -0.32 - extL * 0.48),
        handR: new THREE.Vector3(-0.19, 0.68 - extR * 0.46, -0.32 - extR * 0.48),
        footL: new THREE.Vector3(0.14, 0.5 - extR * 0.3, 0.44 + extR * 0.46),
        footR: new THREE.Vector3(-0.14, 0.5 - extL * 0.3, 0.44 + extL * 0.46),
        elbowPoleL: new THREE.Vector3(0.85, 0.25, 0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.25, 0.45).normalize(),
        kneePoleL: new THREE.Vector3(0.12, 0.94, -0.3).normalize(),
        kneePoleR: new THREE.Vector3(-0.12, 0.94, -0.3).normalize(),
      };
      return { pose, phaseIndex, contraction01: Math.abs(wave), cycle01 };
    }

    // Floor crunches, V-up, Russian twist, Hollow hold, Lying leg raise, Flutter kicks, Dragon flag
    eq.floorMat.visible = true;
    const c = posture === 'hollow_hold' ? 0.45 + wave * 0.08 : drive * rom;
    const isTwist = posture === 'russian_twist';
    const isFlutter = posture === 'flutter_kicks';
    const isLegRaise = posture === 'lying_leg_raise' || posture === 'dragon_flag';

    const ribY = isTwist ? 0.44 : isLegRaise ? 0.14 : 0.14 + c * 0.34;
    const ribZ = isTwist ? -0.22 : -0.32 + c * 0.14;
    const legAng = 0.08 + Math.min(1, c) * 1.32;
    const legR = tuck ? 0.56 : 0.76;
    const footYBase = isTwist
      ? 0.12
      : posture === 'v_up'
        ? 0.14 + c * 0.62
        : isLegRaise
          ? 0.12 + Math.sin(legAng) * legR
          : 0.04;
    const footZBase = isTwist
      ? 0.74
      : posture === 'v_up'
        ? 0.84 - c * 0.42
        : isLegRaise
          ? 0.08 + Math.cos(legAng) * legR
          : 0.62;
    const kneePoleY = isLegRaise ? Math.cos(legAng) : 0.92;
    const kneePoleZ = isLegRaise ? -Math.sin(legAng) : 0.38;

    const pose = {
      pelvis: new THREE.Vector3(0, 0.12, 0.08),
      ribcage: new THREE.Vector3(0, ribY, ribZ),
      head: new THREE.Vector3(0, ribY + 0.14, ribZ - 0.16),
      torsoForward: new THREE.Vector3(isTwist ? wave * 0.55 : 0, 0.88, 0.47).normalize(),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL: isTwist
        ? new THREE.Vector3(wave * 0.36 + 0.16, 0.64, 0.34)
        : posture === 'v_up'
          ? new THREE.Vector3(0.16, 0.28 + c * 0.52, -0.68 + c * 0.92)
          : equip === 'medicine_ball'
            ? new THREE.Vector3(0.16, ribY + 0.3, ribZ + 0.2)
            : new THREE.Vector3(0.24, ribY + 0.06, ribZ + 0.14),
      handR: isTwist
        ? new THREE.Vector3(wave * 0.36 - 0.16, 0.64, 0.34)
        : posture === 'v_up'
          ? new THREE.Vector3(-0.16, 0.28 + c * 0.52, -0.68 + c * 0.92)
          : equip === 'medicine_ball'
            ? new THREE.Vector3(-0.16, ribY + 0.3, ribZ + 0.2)
            : new THREE.Vector3(-0.24, ribY + 0.06, ribZ + 0.14),
      footL: new THREE.Vector3(0.13, isFlutter ? 0.24 + wave * 0.14 : footYBase, footZBase),
      footR: new THREE.Vector3(-0.13, isFlutter ? 0.24 - wave * 0.14 : footYBase, footZBase),
      elbowPoleL: new THREE.Vector3(0.7, 0.3, -0.6).normalize(),
      elbowPoleR: new THREE.Vector3(-0.7, 0.3, -0.6).normalize(),
      kneePoleL: new THREE.Vector3(0.12, kneePoleY, kneePoleZ).normalize(),
      kneePoleR: new THREE.Vector3(-0.12, kneePoleY, kneePoleZ).normalize(),
    };
    if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
    return { pose, phaseIndex, contraction01: isTwist || isFlutter ? Math.abs(wave) : c, cycle01 };
  };
}
