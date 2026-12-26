import * as THREE from 'three';
import {
  computeCurvedSpineMid,
  makeSeatedBase,
  swingPhase,
  type AnimationFrameOutput,
} from '@/reboot/workout/studio3d/poseHelpers';
import { clampPoseArms } from '@/reboot/workout/studio3d/animations/builders/common';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  UP,
  buildOrthoTorsoFrame,
  mountYogaAuxProps,
  placeWallFace,
  type YogaFrameTiming,
} from '@/reboot/workout/studio3d/animations/builders2/yoga/kit';
import type { YogaPilatesSpec } from '@/reboot/workout/studio3d/animations/builders2/yoga/types';

export function evaluatePilatesMat(
  spec: YogaPilatesSpec,
  timing: YogaFrameTiming,
  eq: EquipmentSet,
): AnimationFrameOutput {
  const {
    kind,
    equip = 'none',
    useYogaBlock = false,
    useStrap = false,
    variant = 0,
    prop = 'none',
    subStyle = 'default',
  } = spec;
  const { t, rad, sin, cos, wave, d, br, romClamped, phaseIndex, cycle01 } = timing;

  const done = (
    pose: RigPose,
    contraction01: number,
    outPhase: 0 | 1 | 2 | 3 = phaseIndex,
    handledBlock = false,
  ): AnimationFrameOutput => {
    clampPoseArms(pose);
    mountYogaAuxProps(eq, pose, equip, prop, useYogaBlock && !handledBlock, useStrap);
    return {
      pose,
      phaseIndex: outPhase,
      contraction01: THREE.MathUtils.clamp(contraction01, 0, 1),
      cycle01,
    };
  };

  eq.floorMat.visible = true;
  const onLongRoller = prop === 'roller_long';
  const onSacralRoller = prop === 'roller_sacrum';
  const onProneRoller = prop === 'roller_prone';
  const onPad = prop === 'balance_pad';
  const baseLift = onLongRoller ? 0.14 : onSacralRoller ? 0.12 : onPad ? 0.055 : 0;

  // -------------------------------------------------------------------------
  // 1. PILATES TEASER (I / II / III, HIP TWIST, BOOMERANG, V-SIT)
  // -------------------------------------------------------------------------
  if (kind === 'pilates_teaser') {
    const isLegLower = subStyle === 'teaser_leg_lower';
    const isHipTwist = subStyle === 'hip_twist';
    const isBoomerang = subStyle === 'boomerang';
    const isHold = Boolean(spec.isHold);

    if (isHipTwist) {
      // Classical Hip Twist: propped on extended rear hands while zipped straight legs circle smoothly
      const pelvis = new THREE.Vector3(0, 0.165 + baseLift, 0);
      const ribcage = new THREE.Vector3(0, 0.48 + baseLift, -0.26);
      const head = new THREE.Vector3(0, 0.66 + baseLift, -0.36);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage);
      const circX = sin * 0.28 * romClamped;
      const circY = 0.56 + cos * 0.24 * romClamped;
      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.28, 0.036, -0.42),
        handR: new THREE.Vector3(-0.28, 0.036, -0.42),
        footL: new THREE.Vector3(0.09 + circX, circY, 0.58),
        footR: new THREE.Vector3(-0.09 + circX, circY, 0.58),
        elbowPoleL: new THREE.Vector3(0.35, 0.15, -0.92).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, 0.15, -0.92).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.85, -0.5).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.85, -0.5).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
      };
      return done(pose, 0.78, swingPhase(t));
    }

    const rise = isHold || isLegLower ? 0.92 : d;
    const legDrop = isLegLower ? d * 0.34 : 0;
    const pelvis = new THREE.Vector3(0, 0.16 + baseLift, 0);
    const ribcage = new THREE.Vector3(
      0,
      THREE.MathUtils.lerp(0.18, 0.52, rise) + baseLift,
      THREE.MathUtils.lerp(-0.42, -0.24, rise),
    );
    const head = new THREE.Vector3(
      0,
      THREE.MathUtils.lerp(0.22, 0.7, rise) + baseLift,
      THREE.MathUtils.lerp(-0.62, -0.34, rise),
    );
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage);
    const handSpread = prop === 'magic_circle_hands' ? 0.17 : 0.22;
    const clearLegs = equip === 'dowel' || prop === 'magic_circle_hands';
    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, (rise - 0.5) * 0.03),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(
        handSpread,
        THREE.MathUtils.lerp(clearLegs ? 0.54 : 0.34, clearLegs ? 0.86 : 0.66, rise) +
          baseLift +
          br,
        THREE.MathUtils.lerp(-0.34, isBoomerang ? -0.18 : clearLegs ? 0.22 : 0.3, rise),
      ),
      handR: new THREE.Vector3(
        -handSpread,
        THREE.MathUtils.lerp(clearLegs ? 0.54 : 0.34, clearLegs ? 0.86 : 0.66, rise) +
          baseLift +
          br,
        THREE.MathUtils.lerp(-0.34, isBoomerang ? -0.18 : clearLegs ? 0.22 : 0.3, rise),
      ),
      footL: new THREE.Vector3(
        0.11,
        Math.max(0.2, THREE.MathUtils.lerp(0.62, 0.7, rise) - legDrop),
        THREE.MathUtils.lerp(0.56, 0.54, rise) + legDrop * 0.25,
      ),
      footR: new THREE.Vector3(
        -0.11,
        Math.max(0.2, THREE.MathUtils.lerp(0.62, 0.7, rise) - legDrop),
        THREE.MathUtils.lerp(0.56, 0.54, rise) + legDrop * 0.25,
      ),
      elbowPoleL: new THREE.Vector3(0.45, -0.58, -0.68).normalize(),
      elbowPoleR: new THREE.Vector3(-0.45, -0.58, -0.68).normalize(),
      kneePoleL: new THREE.Vector3(0.1, 0.85, -0.52).normalize(),
      kneePoleR: new THREE.Vector3(-0.1, 0.85, -0.52).normalize(),
    };
    return done(pose, 0.75 + rise * 0.2);
  }

  // -------------------------------------------------------------------------
  // 2. PILATES SHOULDER BRIDGE MARCH, KICK & LEG PULL BACK
  // -------------------------------------------------------------------------
  if (kind === 'pilates_bridge_march') {
    const isLegPullBack = subStyle === 'leg_pull_back';
    const isKick = subStyle === 'bridge_kick';
    const isWallBridge = prop === 'wall_feet';

    if (isLegPullBack) {
      // Reverse Plank Leg Pull Back: palms planted behind hips, straight body line, alternating straight-leg kick
      const kickL = t < 0.5 ? (0.5 - 0.5 * Math.cos(t * Math.PI * 4)) * romClamped : 0;
      const kickR = t >= 0.5 ? (0.5 - 0.5 * Math.cos((t - 0.5) * Math.PI * 4)) * romClamped : 0;
      const pelvis = new THREE.Vector3(0, 0.42, 0.04);
      const ribcage = new THREE.Vector3(0, 0.52, -0.38);
      const head = new THREE.Vector3(0, 0.6, -0.56);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage);
      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.24, 0.036, -0.44),
        handR: new THREE.Vector3(-0.24, 0.036, -0.44),
        footL: new THREE.Vector3(0.14, 0.06 + kickL * 0.56, 0.86 - kickL * 0.14),
        footR: new THREE.Vector3(-0.14, 0.06 + kickR * 0.56, 0.86 - kickR * 0.14),
        elbowPoleL: new THREE.Vector3(0.32, 0.12, -0.94).normalize(),
        elbowPoleR: new THREE.Vector3(-0.32, 0.12, -0.94).normalize(),
        kneePoleL: new THREE.Vector3(0.06, 0.94, 0.34).normalize(),
        kneePoleR: new THREE.Vector3(-0.06, 0.94, 0.34).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
      };
      return done(pose, 0.8);
    }

    if (isWallBridge) {
      placeWallFace(eq, 'front', 0.8);
    }
    const isSacralBlock = prop === 'block_sacrum' || useYogaBlock;
    const lift = isSacralBlock ? 0.16 : isWallBridge ? 0.24 * d : 0.24;
    const marchL =
      isSacralBlock || isWallBridge || spec.isHold
        ? isKick
          ? 0.65
          : 0
        : isKick
          ? d
          : (t < 0.5 ? 0.5 - 0.5 * Math.cos(t * Math.PI * 4) : 0) * romClamped;
    const marchR =
      isSacralBlock || isWallBridge || spec.isHold || isKick
        ? 0
        : (t >= 0.5 ? 0.5 - 0.5 * Math.cos((t - 0.5) * Math.PI * 4) : 0) * romClamped;

    const pelvis = new THREE.Vector3(0, 0.16 + lift, 0.08);
    const ribcage = new THREE.Vector3(0, 0.16 + lift * 0.35, -0.34);
    const head = new THREE.Vector3(0, 0.165, -0.54);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage);

    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.018),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(0.32, 0.04, 0.02),
      handR: new THREE.Vector3(-0.32, 0.04, 0.02),
      footL: isWallBridge
        ? new THREE.Vector3(0.16, 0.44, 0.77)
        : isKick
          ? new THREE.Vector3(0.14, 0.42 + marchL * 0.44, 0.66 - marchL * 0.22)
          : new THREE.Vector3(0.16, 0.028 + marchL * 0.28, 0.62 - marchL * 0.18),
      footR: isWallBridge
        ? new THREE.Vector3(-0.16, 0.44, 0.77)
        : new THREE.Vector3(-0.16, 0.028 + marchR * 0.28, 0.62 - marchR * 0.18),
      footForwardL: isWallBridge ? UP.clone() : new THREE.Vector3(0, 0.22 * marchL, 1).normalize(),
      footForwardR: isWallBridge ? UP.clone() : new THREE.Vector3(0, 0.22 * marchR, 1).normalize(),
      elbowPoleL: new THREE.Vector3(0.75, 0.2, -0.62).normalize(),
      elbowPoleR: new THREE.Vector3(-0.75, 0.2, -0.62).normalize(),
      kneePoleL: new THREE.Vector3(0.1, 0.94, isKick ? 0.34 : 0.34 - marchL * 0.35).normalize(),
      kneePoleR: new THREE.Vector3(-0.1, 0.94, 0.34 - marchR * 0.35).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: UP.clone(),
      handPalmNormalR: UP.clone(),
    };
    return done(pose, 0.72 + Math.max(marchL, marchR) * 0.2);
  }

  // -------------------------------------------------------------------------
  // 3. PILATES SWAN & SWIMMING (PRONE BACK EXTENSION)
  // -------------------------------------------------------------------------
  if (kind === 'pilates_swan' || kind === 'pilates_swimming') {
    const isSwim = kind === 'pilates_swimming';
    const isDive = subStyle === 'swan_dive';
    const rock = isDive ? sin * 0.14 : 0;
    const arch = isSwim ? 0.18 + br : 0.28 * d + rock;
    const sw = isSwim ? Math.sin(rad * 2) * 0.12 * romClamped : 0;
    const pelY = onProneRoller ? 0.28 : 0.235;

    const pelvis = new THREE.Vector3(0, pelY - rock * 0.15, -0.06);
    const ribcage = new THREE.Vector3(0, pelY + 0.06 + arch, 0.35);
    const head = new THREE.Vector3(0, ribcage.y + 0.14 + arch * 0.25, 0.52);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage);

    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.05),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL:
        isSwim || isDive
          ? new THREE.Vector3(0.22, ribcage.y + 0.06 + sw, 0.84)
          : new THREE.Vector3(0.28, 0.036, 0.34),
      handR:
        isSwim || isDive
          ? new THREE.Vector3(-0.22, ribcage.y + 0.06 - sw, 0.84)
          : new THREE.Vector3(-0.28, 0.036, 0.34),
      footL: new THREE.Vector3(0.14, Math.max(0.195, pelY + 0.04 - sw - rock * 0.35), -0.88),
      footR: new THREE.Vector3(-0.14, Math.max(0.195, pelY + 0.04 + sw - rock * 0.35), -0.88),
      elbowPoleL: new THREE.Vector3(0.58, 0.42, -0.7).normalize(),
      elbowPoleR: new THREE.Vector3(-0.58, 0.42, -0.7).normalize(),
      // Prone knees point DOWN toward mat (never up!)
      kneePoleL: new THREE.Vector3(0, -1, 0),
      kneePoleR: new THREE.Vector3(0, -1, 0),
      footForwardL: new THREE.Vector3(0, -0.45, -0.89).normalize(),
      footForwardR: new THREE.Vector3(0, -0.45, -0.89).normalize(),
      headForward: new THREE.Vector3(0, -0.25, 0.97).normalize(),
      handPostureL: isSwim || isDive ? 'neutral' : 'flat',
      handPostureR: isSwim || isDive ? 'neutral' : 'flat',
    };
    return done(pose, 0.72 + wave * 0.2);
  }

  // -------------------------------------------------------------------------
  // 4. PILATES SAW, SPINE TWIST, MERMAID & ROLLING LIKE A BALL
  // -------------------------------------------------------------------------
  if (
    kind === 'pilates_saw_twist' ||
    kind === 'pilates_mermaid' ||
    kind === 'pilates_rolling_ball'
  ) {
    if (kind === 'pilates_rolling_ball') {
      const isRocker = subStyle === 'open_leg_rocker';
      const isSeal = subStyle === 'seal_roll';
      const rock = sin * 0.22 * romClamped;
      const pelvis = new THREE.Vector3(0, 0.22 + Math.abs(rock) * 0.14, rock);
      const ribcage = new THREE.Vector3(0, 0.54 - rock * 0.38, -0.18 + rock * 0.72);
      const head = new THREE.Vector3(0, 0.7 - rock * 0.46, -0.24 + rock * 0.72);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage);

      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.06),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        footL: isRocker
          ? new THREE.Vector3(0.22, 0.74 - rock * 0.2, 0.58 + rock * 0.45)
          : new THREE.Vector3(isSeal ? 0.12 : 0.22, 0.26, 0.36 + rock * 0.55),
        footR: isRocker
          ? new THREE.Vector3(-0.22, 0.74 - rock * 0.2, 0.58 + rock * 0.45)
          : new THREE.Vector3(isSeal ? -0.12 : -0.22, 0.26, 0.36 + rock * 0.55),
        kneePoleL: new THREE.Vector3(
          isRocker ? 0.12 : 0.36,
          0.9,
          isRocker ? -0.42 : 0.32,
        ).normalize(),
        kneePoleR: new THREE.Vector3(
          isRocker ? -0.12 : -0.36,
          0.9,
          isRocker ? -0.42 : 0.32,
        ).normalize(),
        handL: isRocker
          ? new THREE.Vector3(0.36, 0.66 - rock * 0.18, 0.42 + rock * 0.45)
          : new THREE.Vector3(0.42, 0.38, 0.28 + rock * 0.55),
        handR: isRocker
          ? new THREE.Vector3(-0.36, 0.66 - rock * 0.18, 0.42 + rock * 0.45)
          : new THREE.Vector3(-0.42, 0.38, 0.28 + rock * 0.55),
        elbowPoleL: new THREE.Vector3(0.92, -0.22, -0.32).normalize(),
        elbowPoleR: new THREE.Vector3(-0.92, -0.22, -0.32).normalize(),
      };
      return done(pose, 0.74, swingPhase(t));
    }

    if (kind === 'pilates_mermaid') {
      const sideLift = prop === 'roller_side' ? 0.14 : 0;
      const pose = makeSeatedBase(0.17 + sideLift, -0.06, 0.02, 0.5, 0.34);
      const bend = (spec.isHold ? 0.24 : sin * 0.26) * romClamped;
      pose.ribcage.x = bend;
      pose.head.x = bend * 1.45;
      pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.015);
      // Z-sit mermaid legs
      pose.footL.set(0.34, 0.08, 0.44);
      pose.footR.set(-0.38, 0.08, -0.22);
      pose.kneePoleL.set(0.75, 0.35, 0.56).normalize();
      pose.kneePoleR.set(-0.82, 0.25, 0.51).normalize();
      pose.handL.set(0.42 + bend * 0.6, 0.08 + sideLift, 0.04);
      pose.handR.set(bend * 1.4 - 0.1, pose.head.y + 0.26 + br, 0.08);
      pose.elbowPoleL.set(0.75, 0.35, -0.55).normalize();
      pose.elbowPoleR.set(-0.62, 0.55, 0.56).normalize();
      return done(pose, 0.65, spec.isHold ? phaseIndex : swingPhase(t));
    }

    // Pilates Saw & Seated Spine Twist
    const isSpineTwist = subStyle === 'spine_twist';
    const tw = sin * 0.76 * romClamped;
    const sawReach = isSpineTwist ? 0 : Math.abs(sin) * 0.24 * romClamped;
    const pose = makeSeatedBase(0.17 + baseLift, -0.1, 0.04 + sawReach, 0.56, 0.38);
    pose.torsoForward.set(Math.sin(tw), -0.12 - sawReach * 0.5, Math.cos(tw)).normalize();
    pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();
    pose.footL.set(isSpineTwist ? 0.14 : 0.38, 0.08, 0.72);
    pose.footR.set(isSpineTwist ? -0.14 : -0.38, 0.08, 0.72);
    pose.footForwardL = new THREE.Vector3(0, 0.92, 0.38).normalize();
    pose.footForwardR = new THREE.Vector3(0, 0.92, 0.38).normalize();
    pose.handL.set(
      Math.cos(tw) * 0.52,
      pose.ribcage.y - 0.02 - sawReach * 0.5,
      Math.sin(tw) * 0.52 + sawReach * 0.4,
    );
    pose.handR.set(
      -Math.cos(tw) * 0.52,
      pose.ribcage.y - 0.02 - sawReach * 0.5,
      -Math.sin(tw) * 0.52 + sawReach * 0.4,
    );
    return done(pose, 0.66, swingPhase(t));
  }

  // -------------------------------------------------------------------------
  // 5. PILATES SIDE KICK SERIES
  // -------------------------------------------------------------------------
  if (kind === 'pilates_side_kick') {
    const isUpDown = subStyle === 'side_kick_up_down' || variant === 1;
    const isDouble = subStyle === 'side_kick_double';
    const isBicycle = subStyle === 'side_kick_bicycle';
    const isCircles = subStyle === 'side_kick_circles';

    const pelvis = new THREE.Vector3(0, 0.22, 0.02);
    const ribcage = new THREE.Vector3(0, 0.3, -0.38);
    const head = new THREE.Vector3(0, 0.35, -0.58);

    let footL: THREE.Vector3;
    let footR = new THREE.Vector3(0.02, 0.12, 0.78);
    let kneePoleL = new THREE.Vector3(0.95, 0.22, 0.12).normalize();

    if (isDouble) {
      const lift = wave * 0.26 * romClamped;
      footL = new THREE.Vector3(0.08, 0.22 + lift, 0.8);
      footR = new THREE.Vector3(0.02, 0.12 + lift, 0.8);
    } else if (isCircles) {
      footL = new THREE.Vector3(
        0.16,
        0.34 + sin * 0.18 * romClamped,
        0.76 + cos * 0.2 * romClamped,
      );
    } else if (isBicycle) {
      const sweepZ = sin * 0.38 * romClamped;
      const tuck = Math.max(0, -cos) * 0.24 * romClamped;
      footL = new THREE.Vector3(0.18, 0.28 + tuck * 0.2, 0.74 + sweepZ - tuck);
      kneePoleL = new THREE.Vector3(0.92, 0.22, 0.32).normalize();
    } else if (isUpDown) {
      footL = new THREE.Vector3(0.16, 0.22 + wave * 0.42 * romClamped, 0.78);
    } else {
      footL = new THREE.Vector3(0.16, 0.28, 0.74 + sin * 0.42 * romClamped);
    }

    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward: new THREE.Vector3(1, 0, 0),
      torsoRight: new THREE.Vector3(0, -1, 0),
      handL: new THREE.Vector3(0.28, 0.048, -0.2),
      handR: new THREE.Vector3(0.12, 0.24, -0.58),
      footL,
      footR,
      elbowPoleL: new THREE.Vector3(0.35, 0.72, -0.6).normalize(),
      elbowPoleR: new THREE.Vector3(-0.3, 0.4, -0.86).normalize(),
      kneePoleL,
      kneePoleR: new THREE.Vector3(0.95, -0.08, 0.12).normalize(),
      handPostureL: 'flat',
      handPalmNormalL: UP.clone(),
    };
    return done(pose, 0.72, swingPhase(t));
  }

  // -------------------------------------------------------------------------
  // 6. SUPINE PILATES: HUNDRED, ROLL-UP, LEG STRETCH, CRISSCROSS, LEG CIRCLES
  // -------------------------------------------------------------------------
  const isRoll = kind === 'pilates_roll_up';
  const isHundred = kind === 'pilates_hundred';
  const isCircles = kind === 'pilates_leg_circles';
  const isCross = kind === 'pilates_crisscross';
  const isDoubleStretch = subStyle === 'double_leg_stretch';
  const isScissors = subStyle === 'scissors';
  const isDoubleLower = subStyle === 'double_lower_lift';
  const isStraightCross = subStyle === 'straight_crisscross';
  const isHalfRoll = subStyle === 'half_roll_back' || subStyle === 'oblique_roll_back';
  const isObliqueRoll = subStyle === 'oblique_roll_back';
  const isChestLift = subStyle === 'chest_lift';
  const isNeckPull = subStyle === 'neck_pull';
  const isCorkscrew = subStyle === 'corkscrew';

  const curl = isRoll
    ? isChestLift
      ? d * 0.28
      : isHalfRoll
        ? 0.42 + (1 - d) * 0.34
        : d * 0.68
    : isCircles
      ? 0.04
      : 0.26;
  const pump = isHundred ? Math.sin(rad * 5) * 0.06 : 0;
  const altL = kind === 'pilates_leg_stretch' || isCross ? 0.5 + 0.5 * sin : 1;
  const altR = kind === 'pilates_leg_stretch' || isCross ? 0.5 - 0.5 * sin : 1;
  const tw = isCross ? sin * 0.58 : isObliqueRoll ? sin * 0.62 * d : 0;

  const pelvis = new THREE.Vector3(0, 0.165 + baseLift, 0.04);
  const ribcage = new THREE.Vector3(0, 0.18 + baseLift + curl * 0.58, -0.36 + curl * 0.32);
  const head = new THREE.Vector3(0, 0.24 + baseLift + curl * 0.72, -0.55 + curl * 0.38);
  const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
    pelvis,
    ribcage,
    new THREE.Vector3(-1, 0, 0),
    tw,
  );

  // Hands
  let handL: THREE.Vector3;
  let handR: THREE.Vector3;
  if (isRoll) {
    if (isNeckPull || isChestLift) {
      handL = new THREE.Vector3(0.18, head.y - 0.02, head.z - 0.02);
      handR = new THREE.Vector3(-0.18, head.y - 0.02, head.z - 0.02);
    } else if (isObliqueRoll) {
      handL = new THREE.Vector3(0.24 + Math.max(0, sin) * 0.24, ribcage.y + 0.08, ribcage.z + 0.42);
      handR = new THREE.Vector3(
        -0.24 - Math.max(0, -sin) * 0.24,
        ribcage.y + 0.08,
        ribcage.z + 0.42,
      );
    } else {
      const span = prop === 'magic_circle_hands' ? 0.17 : 0.2;
      handL = new THREE.Vector3(span, 0.32 + baseLift + curl * 0.52, -0.44 + curl * 1.05);
      handR = new THREE.Vector3(-span, 0.32 + baseLift + curl * 0.52, -0.44 + curl * 1.05);
    }
  } else if (isCross || isDoubleLower) {
    handL = new THREE.Vector3(0.19, head.y - 0.02, head.z + 0.02);
    handR = new THREE.Vector3(-0.19, head.y - 0.02, head.z + 0.02);
  } else if (isDoubleStretch) {
    const ext = d;
    const holdBlock = prop === 'block_palms';
    handL = new THREE.Vector3(
      THREE.MathUtils.lerp(holdBlock ? 0.14 : 0.16, holdBlock ? 0.14 : 0.2, ext),
      THREE.MathUtils.lerp(holdBlock ? 0.78 : 0.46, holdBlock ? 0.8 : 0.56, ext) + baseLift,
      THREE.MathUtils.lerp(holdBlock ? 0.12 : 0.28, -0.62, ext),
    );
    handR = new THREE.Vector3(
      THREE.MathUtils.lerp(holdBlock ? -0.14 : -0.16, holdBlock ? -0.14 : -0.2, ext),
      THREE.MathUtils.lerp(holdBlock ? 0.78 : 0.46, holdBlock ? 0.8 : 0.56, ext) + baseLift,
      THREE.MathUtils.lerp(holdBlock ? 0.12 : 0.28, -0.62, ext),
    );
  } else if (isCircles) {
    handL = new THREE.Vector3(0.32, 0.042, 0.02);
    handR = new THREE.Vector3(-0.32, 0.042, 0.02);
  } else if (isHundred) {
    const hasRing = prop === 'magic_circle_hands';
    const span = hasRing ? 0.17 : 0.26;
    handL = new THREE.Vector3(
      span,
      (hasRing ? 0.68 : 0.32) + baseLift + pump,
      hasRing ? 0.06 : 0.16,
    );
    handR = new THREE.Vector3(
      -span,
      (hasRing ? 0.68 : 0.32) + baseLift + pump,
      hasRing ? 0.06 : 0.16,
    );
  } else if (equip === 'medicine_ball') {
    handL = new THREE.Vector3(0.18, 0.74 + baseLift, -0.02);
    handR = new THREE.Vector3(-0.18, 0.74 + baseLift, -0.02);
  } else {
    handL = new THREE.Vector3(0.24, 0.42 + baseLift, 0.22);
    handR = new THREE.Vector3(-0.24, 0.42 + baseLift, 0.22);
  }

  // Feet
  let footL: THREE.Vector3;
  let footR: THREE.Vector3;
  if (isRoll) {
    footL = new THREE.Vector3(
      0.14,
      isHalfRoll || isChestLift ? 0.026 : 0.1,
      isHalfRoll || isChestLift ? 0.64 : 0.84,
    );
    footR = new THREE.Vector3(
      -0.14,
      isHalfRoll || isChestLift ? 0.026 : 0.1,
      isHalfRoll || isChestLift ? 0.64 : 0.84,
    );
  } else if (isCircles) {
    const r = 0.74;
    const ang = 1.32 + sin * 0.24 * romClamped;
    const cx = cos * 0.24 * romClamped;
    footL = new THREE.Vector3(
      0.12 + cx,
      pelvis.y + Math.sin(ang) * r,
      pelvis.z + Math.cos(ang) * r,
    );
    footR = isCorkscrew
      ? new THREE.Vector3(-0.12 + cx, pelvis.y + Math.sin(ang) * r, pelvis.z + Math.cos(ang) * r)
      : new THREE.Vector3(-0.15, 0.1, 0.82);
  } else if (isHundred) {
    const is45 = subStyle === 'hundred_45';
    footL = new THREE.Vector3(0.13, is45 ? 0.56 + baseLift : 0.48 + baseLift, is45 ? 0.62 : 0.4);
    footR = new THREE.Vector3(-0.13, is45 ? 0.56 + baseLift : 0.48 + baseLift, is45 ? 0.62 : 0.4);
  } else if (isDoubleStretch) {
    const holdBlock = prop === 'block_palms';
    footL = new THREE.Vector3(
      0.13,
      (holdBlock ? 0.36 : 0.46) + baseLift + d * 0.12,
      (holdBlock ? 0.4 : 0.34) + d * 0.34,
    );
    footR = new THREE.Vector3(
      -0.13,
      (holdBlock ? 0.36 : 0.46) + baseLift + d * 0.12,
      (holdBlock ? 0.4 : 0.34) + d * 0.34,
    );
  } else if (isDoubleLower) {
    const ang = THREE.MathUtils.lerp(1.42, 0.62, d);
    footL = new THREE.Vector3(
      0.12,
      pelvis.y + Math.sin(ang) * 0.76,
      pelvis.z + Math.cos(ang) * 0.76,
    );
    footR = new THREE.Vector3(
      -0.12,
      pelvis.y + Math.sin(ang) * 0.76,
      pelvis.z + Math.cos(ang) * 0.76,
    );
  } else if (isScissors || isStraightCross) {
    const angL = 0.48 + altL * 0.94;
    const angR = 0.48 + altR * 0.94;
    footL = new THREE.Vector3(
      0.13,
      pelvis.y + Math.sin(angL) * 0.76,
      pelvis.z + Math.cos(angL) * 0.76,
    );
    footR = new THREE.Vector3(
      -0.13,
      pelvis.y + Math.sin(angR) * 0.76,
      pelvis.z + Math.cos(angR) * 0.76,
    );
  } else {
    // Single-Leg Stretch / Classical Crisscross: alternating bent knee tuck vs 45° straight reach
    footL = new THREE.Vector3(0.14, 0.38 + baseLift + altL * 0.18, 0.3 + altL * 0.44);
    footR = new THREE.Vector3(-0.14, 0.38 + baseLift + altR * 0.18, 0.3 + altR * 0.44);
  }

  const pose: RigPose = {
    pelvis,
    spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -curl * 0.04),
    ribcage,
    head,
    torsoForward,
    torsoRight,
    handL,
    handR,
    footL,
    footR,
    elbowPoleL: new THREE.Vector3(0.75, 0.35, -0.55).normalize(),
    elbowPoleR: new THREE.Vector3(-0.75, 0.35, -0.55).normalize(),
    kneePoleL: new THREE.Vector3(0.12, 0.9, -0.42).normalize(),
    kneePoleR: new THREE.Vector3(-0.12, 0.9, -0.42).normalize(),
    ...(isCircles
      ? {
          handPostureL: 'flat' as const,
          handPostureR: 'flat' as const,
          handPalmNormalL: UP.clone(),
          handPalmNormalR: UP.clone(),
        }
      : {}),
  };
  return done(
    pose,
    0.74 + wave * 0.16,
    isCross || isScissors || isCircles ? swingPhase(t) : phaseIndex,
  );
}
