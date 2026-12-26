import * as THREE from 'three';
import {
  aimArm,
  computeCurvedSpineMid,
  easeInOut,
  positionRingsAt,
  type AnimationFrameOutput,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  clampPoseArms,
  makeStraightPlankPose,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { positionFootStrapsAt } from '@/reboot/workout/studio3d/equipmentYogaProps';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  FWD_Z,
  UP,
  buildOrthoTorsoFrame,
  mirrorPilatesPoseX,
  placeFloorSliders,
  type PilatesFrameTiming,
} from '@/reboot/workout/studio3d/animations/builders3/pilates/kit';
import type { PilatesSuspensionSpec } from '@/reboot/workout/studio3d/animations/builders3/pilates/types';

export function evaluateSuspensionTrx(
  spec: PilatesSuspensionSpec,
  timing: PilatesFrameTiming,
  eq: EquipmentSet,
): AnimationFrameOutput | null {
  const { kind, variant = 0, prop = 'auto', subStyle = 'default' } = spec;
  const { t, sin, pulse2, d, drive, rom, phaseIndex, cycle01 } = timing;

  // -------------------------------------------------------------------------
  // 1. TRX CHEST PRESS (HIGH INCLINE, MID-ANGLE, WIDE STANCE, LENGTHENED PARTIAL)
  // -------------------------------------------------------------------------
  if (kind === 'trx_chest_press') {
    const isHigh = subStyle === 'high_incline';
    const isWide = subStyle === 'wide_stance';
    const isPartial = subStyle === 'lengthened_partial';
    // Lengthened-partial stays strictly in the bottom stretched half of the press
    const pressD = isPartial ? 0.52 + 0.48 * d : d;
    const baseAng = isHigh ? 0.98 : 0.88;
    const ang = baseAng - pressD * (isHigh ? 0.16 : 0.18);
    const handW = THREE.MathUtils.lerp(0.3, 0.45, pressD);
    const handY = THREE.MathUtils.lerp(isHigh ? 1.0 : 0.88, isHigh ? 0.94 : 0.84, pressD);
    const handZ = THREE.MathUtils.lerp(isHigh ? 0.72 : 0.82, isHigh ? 0.54 : 0.64, pressD);
    const stanceHalf = isWide ? 0.3 : variant === 1 ? 0.08 : 0.16;
    const pose = makeStraightPlankPose({
      ang,
      surfaceY: 0.012,
      footZ: isHigh ? -0.34 : -0.44,
      stanceHalf,
      handL: new THREE.Vector3(handW, handY, handZ),
      handR: new THREE.Vector3(-handW, handY, handZ),
      handPosture: 'grip',
      elbowPoleL: new THREE.Vector3(0.78, 0.34, -0.52).normalize(),
      elbowPoleR: new THREE.Vector3(-0.78, 0.34, -0.52).normalize(),
    });
    clampPoseArms(pose);
    positionRingsAt(eq.use('gymRings'), pose.handL, pose.handR);
    return { pose, phaseIndex, contraction01: 0.45 + (1 - pressD * 0.5) * 0.5, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 2. TRX CLOCK PRESS, INCLINE / CLAVICULAR / COSTAL FLY & FLY-TO-PRESS COMBO
  // -------------------------------------------------------------------------
  if (kind === 'trx_clock_fly') {
    const isClock = subStyle === 'clock_wave' || (subStyle === 'default' && variant === 1);
    const isLowToHigh = subStyle === 'fly_low_to_high';
    const isHighToLow = subStyle === 'fly_high_to_low';
    const isFlyToPress = subStyle === 'fly_to_press_combo';

    let ang: number;
    let handL: THREE.Vector3;
    let handR: THREE.Vector3;
    let outPhase: 0 | 1 | 2 | 3 = phaseIndex;
    let pressPoleBlend = 0;

    if (isFlyToPress) {
      // 4-phase mechanical drop-set: 0) Wide straight-arm fly lower -> 1) Bottom elbow tuck -> 2) Power chest press -> 3) Top reset
      if (t < 0.42) {
        const u = easeInOut(t / 0.42);
        ang = THREE.MathUtils.lerp(0.92, 0.74, u);
        const hx = THREE.MathUtils.lerp(0.22, 0.58, u);
        const hz = THREE.MathUtils.lerp(0.8, 0.62, u);
        handL = new THREE.Vector3(hx, 0.92, hz);
        handR = new THREE.Vector3(-hx, 0.92, hz);
        pressPoleBlend = 0;
        outPhase = 0;
      } else if (t < 0.58) {
        const u = easeInOut((t - 0.42) / 0.16);
        ang = 0.74;
        const hx = THREE.MathUtils.lerp(0.58, 0.4, u);
        const hy = THREE.MathUtils.lerp(0.92, 0.88, u);
        const hz = THREE.MathUtils.lerp(0.62, 0.66, u);
        handL = new THREE.Vector3(hx, hy, hz);
        handR = new THREE.Vector3(-hx, hy, hz);
        pressPoleBlend = u;
        outPhase = 1;
      } else if (t < 0.88) {
        const u = easeInOut((t - 0.58) / 0.3);
        ang = THREE.MathUtils.lerp(0.74, 0.92, u);
        const hx = THREE.MathUtils.lerp(0.4, 0.22, u);
        const hz = THREE.MathUtils.lerp(0.66, 0.8, u);
        handL = new THREE.Vector3(hx, THREE.MathUtils.lerp(0.88, 0.92, u), hz);
        handR = new THREE.Vector3(-hx, THREE.MathUtils.lerp(0.88, 0.92, u), hz);
        pressPoleBlend = 1 - easeInOut((t - 0.58) / 0.42);
        outPhase = 2;
      } else {
        ang = 0.92;
        handL = new THREE.Vector3(0.22, 0.92, 0.8);
        handR = new THREE.Vector3(-0.22, 0.92, 0.8);
        pressPoleBlend = 1 - easeInOut((t - 0.58) / 0.42);
        outPhase = 3;
      }
    } else if (isClock) {
      // Multi-vector clock sweep: first half presses right while left sweeps 10-12 o'clock high; second half sweeps wide 3 o'clock
      const half1 = t < 0.5 ? 0.5 - 0.5 * Math.cos(t * Math.PI * 4) : 0;
      const half2 = t >= 0.5 ? 0.5 - 0.5 * Math.cos((t - 0.5) * Math.PI * 4) : 0;
      const reach = Math.max(half1, half2) * rom;
      ang = 0.92 - reach * 0.15;
      // Left hand sweeps high diagonal on half1, stays pressing on half2; right hand mirrors on half2
      handL = new THREE.Vector3(
        THREE.MathUtils.lerp(0.26, 0.54, half1) + half2 * 0.12,
        THREE.MathUtils.lerp(0.92, 1.24, half1) - half2 * 0.06,
        THREE.MathUtils.lerp(0.78, 0.62, reach),
      );
      handR = new THREE.Vector3(
        -THREE.MathUtils.lerp(0.26, 0.56, half2) - half1 * 0.12,
        THREE.MathUtils.lerp(0.92, 1.06, half2) - half1 * 0.06,
        THREE.MathUtils.lerp(0.78, 0.62, reach),
      );
    } else if (isLowToHigh) {
      // Low-to-High Clavicular Fly: opens wide & low, scoops upward & inward to upper-chest peak
      ang = 0.9 - d * 0.14;
      const hx = THREE.MathUtils.lerp(0.2, 0.56, d);
      const hy = THREE.MathUtils.lerp(1.18, 0.74, d);
      const hz = THREE.MathUtils.lerp(0.8, 0.64, d);
      handL = new THREE.Vector3(hx, hy, hz);
      handR = new THREE.Vector3(-hx, hy, hz);
    } else if (isHighToLow) {
      // High-to-Low Costal Fly: opens wide & high, sweeps downward & inward to lower-chest squeeze
      ang = 0.9 - d * 0.14;
      const hx = THREE.MathUtils.lerp(0.2, 0.56, d);
      const hy = THREE.MathUtils.lerp(0.74, 1.18, d);
      const hz = THREE.MathUtils.lerp(0.82, 0.62, d);
      handL = new THREE.Vector3(hx, hy, hz);
      handR = new THREE.Vector3(-hx, hy, hz);
    } else {
      // Incline Sternal Strap Chest Fly: crisp wide horizontal barrel-hug arc
      ang = 0.92 - d * 0.14;
      const hx = THREE.MathUtils.lerp(0.22, 0.58, d);
      const hz = THREE.MathUtils.lerp(0.8, 0.6, d);
      handL = new THREE.Vector3(hx, 0.94, hz);
      handR = new THREE.Vector3(-hx, 0.94, hz);
    }

    const epX = THREE.MathUtils.lerp(0.42, 0.72, pressPoleBlend);
    const epY = THREE.MathUtils.lerp(-0.78, 0.25, pressPoleBlend);
    const epZ = THREE.MathUtils.lerp(-0.46, -0.64, pressPoleBlend);
    const pose = makeStraightPlankPose({
      ang,
      surfaceY: 0.012,
      footZ: -0.44,
      stanceHalf: 0.17,
      handL,
      handR,
      handPosture: 'grip',
      elbowPoleL: new THREE.Vector3(epX, epY, epZ).normalize(),
      elbowPoleR: new THREE.Vector3(-epX, epY, epZ).normalize(),
    });
    clampPoseArms(pose);
    positionRingsAt(eq.use('gymRings'), pose.handL, pose.handR);
    return { pose, phaseIndex: outPhase, contraction01: 0.45 + d * 0.5, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 3. TRX Y-T-W UPPER BACK ROW / FLY
  // -------------------------------------------------------------------------
  if (kind === 'trx_ytw_row') {
    const pull = drive;
    const ang = 0.82 + pull * 0.34;
    const footZ = 0.58;
    const sinA = Math.sin(ang);
    const cosA = Math.cos(ang);
    const pelvis = new THREE.Vector3(0, 0.1 + sinA * 0.8, footZ - cosA * 0.8);
    const ribcage = new THREE.Vector3(0, 0.1 + sinA * 1.24, footZ - cosA * 1.24);
    const head = new THREE.Vector3(0, 0.1 + sinA * 1.44, footZ - cosA * 1.44);

    const targetX = variant === 1 ? 0.54 : variant >= 2 ? 0.44 : 0.4;
    const targetY = variant === 1 ? 1.24 : variant >= 2 ? 1.38 : 1.56;
    const targetZ = variant === 1 ? 0.04 : 0.02;
    const handX = THREE.MathUtils.lerp(0.2, targetX, pull);
    const handY = THREE.MathUtils.lerp(1.14, targetY, pull);
    const handZ = THREE.MathUtils.lerp(0.16, targetZ, pull);

    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward: new THREE.Vector3(0, cosA, sinA).normalize(),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL: new THREE.Vector3(handX, handY, handZ),
      handR: new THREE.Vector3(-handX, handY, handZ),
      footL: new THREE.Vector3(0.15, 0.032, footZ),
      footR: new THREE.Vector3(-0.15, 0.032, footZ),
      elbowPoleL: new THREE.Vector3(0.58, -0.68, -0.44).normalize(),
      elbowPoleR: new THREE.Vector3(-0.58, -0.68, -0.44).normalize(),
      kneePoleL: new THREE.Vector3(0.06, 0.88, 0.46).normalize(),
      kneePoleR: new THREE.Vector3(-0.06, 0.88, 0.46).normalize(),
      footForwardL: new THREE.Vector3(0, 0.35, 0.94).normalize(),
      footForwardR: new THREE.Vector3(0, 0.35, 0.94).normalize(),
      handPostureL: 'grip',
      handPostureR: 'grip',
    };
    clampPoseArms(pose);
    const yaw = variant === 1 ? pull * 0.45 : 0;
    positionRingsAt(eq.use('gymRings'), pose.handL, pose.handR, -yaw, yaw);
    return { pose, phaseIndex, contraction01: 0.4 + pull * 0.55, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 4. TRX SINGLE-ARM ROTATIONAL POWER PULL / ARCHER CURL
  // -------------------------------------------------------------------------
  if (kind === 'trx_power_pull') {
    const pull = drive;
    const ang = 0.8 + pull * 0.36;
    const footZ = 0.58;
    const sinA = Math.sin(ang);
    const cosA = Math.cos(ang);
    const pelvis = new THREE.Vector3(0, 0.1 + sinA * 0.8, footZ - cosA * 0.8);
    const ribcage = new THREE.Vector3(0, 0.1 + sinA * 1.24, footZ - cosA * 1.24);
    const twist = THREE.MathUtils.lerp(-0.68, 0.32, pull);
    const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
      twist,
    );
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);

    const handL = new THREE.Vector3(
      THREE.MathUtils.lerp(0.22, 0.35, pull),
      THREE.MathUtils.lerp(1.16, 1.15, pull),
      THREE.MathUtils.lerp(0.2, 0.15, pull),
    );
    const arcOut = Math.sin(pull * Math.PI) * 0.26;
    const handR = new THREE.Vector3(
      THREE.MathUtils.lerp(-0.42, -0.18, pull) - arcOut,
      THREE.MathUtils.lerp(0.62, variant === 1 ? 1.44 : 1.56, pull),
      THREE.MathUtils.lerp(-0.46, 0.28, pull),
    );

    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward,
      torsoRight,
      pelvisForward: new THREE.Vector3(0, cosA, sinA).normalize(),
      pelvisRight: new THREE.Vector3(-1, 0, 0),
      handL,
      handR,
      footL: new THREE.Vector3(0.19, 0.032, footZ),
      footR: new THREE.Vector3(-0.19, 0.032, footZ),
      elbowPoleL: new THREE.Vector3(0.55, -0.68, -0.48).normalize(),
      elbowPoleR: new THREE.Vector3(-0.82, -0.42, -0.38).normalize(),
      kneePoleL: new THREE.Vector3(0.06, 0.88, 0.46).normalize(),
      kneePoleR: new THREE.Vector3(-0.06, 0.88, 0.46).normalize(),
      footForwardL: new THREE.Vector3(0, 0.35, 0.94).normalize(),
      footForwardR: new THREE.Vector3(0, 0.35, 0.94).normalize(),
      handPostureL: 'grip',
      handPostureR: 'neutral',
    };
    clampPoseArms(pose);
    positionRingsAt(eq.use('gymRings'), pose.handL, new THREE.Vector3(-0.56, 1.52, -0.02));
    return { pose, phaseIndex, contraction01: 0.4 + pull * 0.55, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 5. TRX ATOMIC PIKE / FLOOR-SLIDER PLANK PIKE & TUCK
  // -------------------------------------------------------------------------
  if (kind === 'trx_atomic_pike') {
    eq.floorMat.visible = true;
    const isSliders = prop === 'floor_sliders';
    const isStraps = prop === 'foot_straps' || prop === 'auto';

    let pushPhase = 0;
    let pikePhase = d;
    if (variant === 1) {
      pushPhase = (t < 0.5 ? 0.5 - 0.5 * Math.cos(t * Math.PI * 4) : 0) * rom;
      pikePhase = (t >= 0.5 ? 0.5 - 0.5 * Math.cos((t - 0.5) * Math.PI * 4) : 0) * rom;
    }

    const ribY = 0.55 - pushPhase * 0.19;
    const ribZ = 0.42 - pikePhase * 0.04;
    const ribcage = new THREE.Vector3(0, ribY, ribZ);
    const pitch = 0.14 - pushPhase * 0.12 + pikePhase * 0.72;
    const pelvis = new THREE.Vector3(
      0,
      ribcage.y + Math.sin(pitch) * 0.44 - (variant === 1 ? 0 : 0.06 * (1 - pikePhase)),
      ribcage.z - Math.cos(pitch) * 0.44,
    );
    const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
    );
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);
    const footZ = -0.82 + pikePhase * (variant === 1 ? 0.44 : 0.34);
    const footY = isSliders ? 0.105 : 0.28 + pikePhase * 0.04;

    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -pikePhase * 0.03),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(0.22, 0.032, 0.44),
      handR: new THREE.Vector3(-0.22, 0.032, 0.44),
      footL: new THREE.Vector3(0.14, footY, footZ),
      footR: new THREE.Vector3(-0.14, footY, footZ),
      elbowPoleL: new THREE.Vector3(0.56, 0.38, -0.73).normalize(),
      elbowPoleR: new THREE.Vector3(-0.56, 0.38, -0.73).normalize(),
      kneePoleL: new THREE.Vector3(0.06, -0.46, 0.88).normalize(),
      kneePoleR: new THREE.Vector3(-0.06, -0.46, 0.88).normalize(),
      footForwardL: new THREE.Vector3(0, -0.82, 0.57).normalize(),
      footForwardR: new THREE.Vector3(0, -0.82, 0.57).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: UP.clone(),
      handPalmNormalR: UP.clone(),
      handForwardL: FWD_Z.clone(),
      handForwardR: FWD_Z.clone(),
    };
    if (isSliders) {
      placeFloorSliders(eq, pose.footL, pose.footR, 0.08);
    } else if (isStraps) {
      positionFootStrapsAt(eq.use('suspensionFootStraps'), pose.footL, pose.footR, -0.74);
    }
    return { pose, phaseIndex, contraction01: Math.max(pushPhase, pikePhase, 0.45), cycle01 };
  }

  // -------------------------------------------------------------------------
  // 6. TRX SPRINTER START (LEFT / RIGHT STANCE)
  // -------------------------------------------------------------------------
  if (kind === 'trx_sprinter_start') {
    const surge = drive;
    const lean = 0.58 - surge * 0.14;
    const pelX = 0.05;
    const pelY = 0.68 + surge * 0.18;
    const pelZ = 0.06 + surge * 0.18;
    const pelvis = new THREE.Vector3(pelX, pelY, pelZ);
    const ribcage = new THREE.Vector3(
      pelX,
      pelY + 0.44 * Math.cos(lean),
      pelZ + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(
      pelX,
      pelY + 0.64 * Math.cos(lean),
      pelZ + 0.64 * Math.sin(lean),
    );
    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL: new THREE.Vector3(pelX + 0.38, ribcage.y - 0.16, ribcage.z + 0.16),
      handR: new THREE.Vector3(pelX - 0.38, ribcage.y - 0.16, ribcage.z + 0.16),
      footL: new THREE.Vector3(0.14, 0.008 + surge * 0.045, 0.08),
      footR: new THREE.Vector3(
        -0.15,
        THREE.MathUtils.lerp(0.03, 0.48, surge),
        THREE.MathUtils.lerp(-0.56, 0.38, surge),
      ),
      elbowPoleL: new THREE.Vector3(0.55, -0.35, -0.75).normalize(),
      elbowPoleR: new THREE.Vector3(-0.55, -0.35, -0.75).normalize(),
      kneePoleL: new THREE.Vector3(0.08, 0.3, 0.95).normalize(),
      kneePoleR: new THREE.Vector3(-0.08, 0.45 + surge * 0.35, 0.86).normalize(),
      footForwardL: new THREE.Vector3(0, -surge * 0.36, 0.93).normalize(),
      footForwardR: new THREE.Vector3(0, -0.25, 0.97).normalize(),
      handPostureL: 'grip',
      handPostureR: 'grip',
    };
    if (variant === 1) mirrorPilatesPoseX(pose);
    clampPoseArms(pose);
    positionRingsAt(eq.use('gymRings'), pose.handL, pose.handR);
    return { pose, phaseIndex, contraction01: 0.45 + surge * 0.5, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 7. TRX CROSSING BALANCE CURTSY LUNGE
  // -------------------------------------------------------------------------
  if (kind === 'trx_crossing_balance_lunge') {
    const sink = d;
    const pelX = sink * 0.06;
    const pelY = 0.86 - sink * 0.28;
    const pelZ = -0.38 - sink * 0.08;
    const lean = 0.04 + sink * 0.18;
    const pelvis = new THREE.Vector3(pelX, pelY, pelZ);
    const ribcage = new THREE.Vector3(
      pelX * 0.6,
      pelY + 0.44 * Math.cos(lean),
      pelZ + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(
      pelX * 0.4,
      pelY + 0.64 * Math.cos(lean),
      pelZ + 0.64 * Math.sin(lean),
    );
    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL: new THREE.Vector3(0.26, 1.0 - sink * 0.12, -0.04),
      handR: new THREE.Vector3(-0.26, 1.0 - sink * 0.12, -0.04),
      footL: new THREE.Vector3(0.12, 0.004, -0.36),
      footR: new THREE.Vector3(
        THREE.MathUtils.lerp(-0.15, 0.22, sink),
        THREE.MathUtils.lerp(0.16, 0.085, sink),
        THREE.MathUtils.lerp(-0.42, -0.88, sink),
      ),
      elbowPoleL: new THREE.Vector3(0.45, -0.78, -0.42).normalize(),
      elbowPoleR: new THREE.Vector3(-0.45, -0.78, -0.42).normalize(),
      kneePoleL: new THREE.Vector3(0.1, 0.32, 0.94).normalize(),
      kneePoleR: new THREE.Vector3(0.12 * sink - 0.1, -0.42, 0.88).normalize(),
      handPostureL: 'grip',
      handPostureR: 'grip',
    };
    clampPoseArms(pose);
    positionRingsAt(eq.use('gymRings'), pose.handL, pose.handR);
    return { pose, phaseIndex, contraction01: 0.45 + sink * 0.5, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 8. TRX SUSPENDED HAMSTRING RUNNER / SLIDER HAMSTRING MARCH
  // -------------------------------------------------------------------------
  if (kind === 'trx_hamstring_runner') {
    eq.floorMat.visible = true;
    const isSliders = prop === 'floor_sliders';
    const isStraps = prop === 'foot_straps' || prop === 'auto';
    const isBilateral = variant === 1;
    const curlL = isBilateral ? d : (0.5 + 0.5 * sin) * rom;
    const curlR = isBilateral ? d : (0.5 - 0.5 * sin) * rom;
    const bridge = isBilateral ? d : 0.65 + pulse2 * 0.2;
    const pelvis = new THREE.Vector3(0, 0.22 + bridge * 0.14, 0.04);
    const ribcage = new THREE.Vector3(0, 0.15 + bridge * 0.05, -0.38);
    const head = new THREE.Vector3(0, 0.165, -0.58);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
    );
    const footBaseY = isSliders ? 0.068 : 0.32;
    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(0.32, 0.042, -0.04),
      handR: new THREE.Vector3(-0.32, 0.042, -0.04),
      footL: new THREE.Vector3(
        0.14,
        footBaseY + (isSliders ? 0 : curlL * 0.03),
        0.84 - curlL * 0.36,
      ),
      footR: new THREE.Vector3(
        -0.14,
        footBaseY + (isSliders ? 0 : curlR * 0.03),
        0.84 - curlR * 0.36,
      ),
      elbowPoleL: new THREE.Vector3(0.84, 0.18, -0.45).normalize(),
      elbowPoleR: new THREE.Vector3(-0.84, 0.18, -0.45).normalize(),
      kneePoleL: new THREE.Vector3(0.1, 0.94, 0.3 - curlL * 0.45).normalize(),
      kneePoleR: new THREE.Vector3(-0.1, 0.94, 0.3 - curlR * 0.45).normalize(),
      footForwardL: new THREE.Vector3(0, 0.92, 0.38).normalize(),
      footForwardR: new THREE.Vector3(0, 0.92, 0.38).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: UP.clone(),
      handPalmNormalR: UP.clone(),
    };
    if (isSliders) {
      placeFloorSliders(eq, pose.footL, pose.footR, -0.02);
    } else if (isStraps) {
      positionFootStrapsAt(eq.use('suspensionFootStraps'), pose.footL, pose.footR, 0.72);
    }
    return { pose, phaseIndex, contraction01: 0.55 + bridge * 0.4, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 9. TRX / BALANCE-PAD / SLIDER / KNEE FOREARM SIDE PLANK DIP
  // -------------------------------------------------------------------------
  if (kind === 'trx_side_plank_dip') {
    eq.floorMat.visible = true;
    const isPad = prop === 'balance_pad';
    const isSliders = prop === 'floor_sliders';
    const isKneeBridge = subStyle === 'knee_side_bridge' || prop === 'none';
    const isStraps = prop === 'foot_straps' || prop === 'auto';

    if (isPad) {
      const pad = eq.use('balancePad');
      // Center foam balance pad directly beneath right elbow (x=0) and forearm/palm (x=+0.256)
      pad.root.position.set(0.12, 0.024, 0.42);
    }

    const dip = d;
    // Exact forearm side-plank height: right shoulder sits 0.196m below ribcage, upperArm = 0.274m,
    // so elbow rests squarely on balancePad top (y = 0.095) when ribY ≈ 0.565, or on mat (y = 0.052) when ribY ≈ 0.522.
    const elbowSurfaceY = isPad ? 0.116 : 0.052;
    const ribY = THREE.MathUtils.lerp(elbowSurfaceY + 0.47, elbowSurfaceY + 0.445, dip);
    const pelY = THREE.MathUtils.lerp(
      isKneeBridge ? elbowSurfaceY + 0.36 : elbowSurfaceY + 0.45,
      elbowSurfaceY + 0.22,
      dip,
    );
    const headY = ribY + 0.045;
    const pelvis = new THREE.Vector3(0, pelY, 0);
    const ribcage = new THREE.Vector3(0, ribY, 0.42);
    const head = new THREE.Vector3(0, headY, 0.62);
    const reachUp = variant === 1;

    const footL = isKneeBridge
      ? new THREE.Vector3(-0.28, 0.3, -0.34)
      : new THREE.Vector3(0, isSliders ? 0.14 : 0.24, -0.76);
    const footR = isKneeBridge
      ? new THREE.Vector3(-0.36, 0.12, -0.34)
      : new THREE.Vector3(
          isSliders ? dip * 0.22 : 0,
          isSliders ? 0.08 : 0.14,
          -0.76 + (isSliders ? dip * 0.24 : 0),
        );

    const pose: RigPose = {
      pelvis,
      spineMid: new THREE.Vector3(0, (pelY + ribY) * 0.5 + (0.5 - dip) * 0.04, 0.21),
      ribcage,
      head,
      torsoForward: new THREE.Vector3(1, 0, 0),
      torsoRight: new THREE.Vector3(0, -1, 0),
      handL: new THREE.Vector3(0.04, pelY + 0.14, 0.08),
      handR: new THREE.Vector3(0.256, elbowSurfaceY, 0.42),
      elbowPoleL: new THREE.Vector3(-0.2, 0.85, -0.48).normalize(),
      elbowPoleR: new THREE.Vector3(-0.32, -0.94, 0).normalize(),
      footL,
      footR,
      kneePoleL: isKneeBridge
        ? new THREE.Vector3(0.88, 0.48, 0).normalize()
        : new THREE.Vector3(1, 0, 0),
      kneePoleR: new THREE.Vector3(1, 0, 0),
      handPostureL: 'neutral',
      handPostureR: 'flat',
      handPalmNormalR: UP.clone(),
      handForwardR: new THREE.Vector3(1, 0, 0),
    };
    if (reachUp) {
      // Lock top arm straight vertically toward the ceiling
      aimArm(pose, 'L', UP, UP);
    }
    if (isSliders) {
      placeFloorSliders(eq, null, pose.footR);
    } else if (isStraps) {
      positionFootStrapsAt(eq.use('suspensionFootStraps'), pose.footL, pose.footR, -0.76);
    }
    return { pose, phaseIndex, contraction01: 0.55 + (1 - dip * 0.5) * 0.4, cycle01 };
  }

  return null;
}
