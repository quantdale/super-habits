import * as THREE from 'three';
import {
  computeCurvedSpineMid,
  makeSeatedBase,
  makeStandingBase,
  positionBandBetween,
  swingPhase,
  type AnimationFrameOutput,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  clampPoseArms,
  mountHeldEquipment,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  positionPilatesRing,
  positionYogaStrap,
} from '@/reboot/workout/studio3d/equipmentYogaProps';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  FWD_Z,
  UP,
  buildOrthoTorsoFrame,
  type PilatesFrameTiming,
} from '@/reboot/workout/studio3d/animations/builders3/pilates/kit';
import type { PilatesSuspensionSpec } from '@/reboot/workout/studio3d/animations/builders3/pilates/types';

export function evaluateReformerProps(
  spec: PilatesSuspensionSpec,
  timing: PilatesFrameTiming,
  eq: EquipmentSet,
): AnimationFrameOutput | null {
  const { kind, equip = 'none', variant = 0, prop = 'auto', subStyle = 'default' } = spec;
  const { t, pulse2, d, br, rom, phaseIndex, cycle01 } = timing;

  // -------------------------------------------------------------------------
  // 1. PILATES MAGIC CIRCLE CHEST PRESS & HALF ROLL-BACK PRESS
  // -------------------------------------------------------------------------
  if (kind === 'pilates_ring_chest_press') {
    const isHalfRoll = subStyle === 'half_roll_back';
    const isHold = Boolean(spec.isHold);
    const sq01 = isHold ? 0.65 + pulse2 * 0.25 : d;
    let pose: RigPose;

    if (isHalfRoll) {
      // Seated on green mat rolling halfway back into deep Pilates C-curve while pressing Magic Circle
      eq.floorMat.visible = true;
      const lean = THREE.MathUtils.lerp(0.08, -0.56, d);
      const pelvis = new THREE.Vector3(0, 0.145, -0.06);
      const ribcage = new THREE.Vector3(
        0,
        pelvis.y + 0.44 * Math.cos(lean),
        pelvis.z + 0.44 * Math.sin(lean),
      );
      const head = new THREE.Vector3(
        0,
        pelvis.y + 0.64 * Math.cos(lean + 0.14 * d),
        pelvis.z + 0.64 * Math.sin(lean + 0.14 * d),
      );
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      pose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.055 * d),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.18, ribcage.y + 0.04, ribcage.z + 0.42),
        handR: new THREE.Vector3(-0.18, ribcage.y + 0.04, ribcage.z + 0.42),
        footL: new THREE.Vector3(0.15, 0.024, 0.6),
        footR: new THREE.Vector3(-0.15, 0.024, 0.6),
        elbowPoleL: new THREE.Vector3(0.84, -0.25, 0.48).normalize(),
        elbowPoleR: new THREE.Vector3(-0.84, -0.25, 0.48).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.9, 0.42).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.9, 0.42).normalize(),
      };
    } else if (variant === 1) {
      eq.flatBench.visible = true;
      pose = makeSeatedBase(0.56, 0.14, 0.02 + sq01 * 0.06, 0.66, 0.24);
    } else {
      eq.floorMat.visible = true;
      pose = makeStandingBase(0.88 - sq01 * 0.03 + br * 0.4, 0.02 + sq01 * 0.05, 0.11);
      pose.footForwardL = new THREE.Vector3(0.38, 0, 0.92).normalize();
      pose.footForwardR = new THREE.Vector3(-0.38, 0, 0.92).normalize();
    }

    const ringHalfW = THREE.MathUtils.lerp(0.198, 0.115, sq01);
    const handY = pose.ribcage.y - 0.03 + (isHalfRoll ? 0.06 : sq01 * 0.03) + br;
    const handZ = pose.ribcage.z + (isHalfRoll ? 0.42 : 0.34 + sq01 * 0.08);
    pose.handL.set(ringHalfW, handY, handZ);
    pose.handR.set(-ringHalfW, handY, handZ);
    pose.elbowPoleL.set(0.9, -0.22 + sq01 * 0.14, 0.38).normalize();
    pose.elbowPoleR.set(-0.9, -0.22 + sq01 * 0.14, 0.38).normalize();
    pose.shoulderProtractL = sq01 * 0.04;
    pose.shoulderProtractR = sq01 * 0.04;
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    pose.handPalmNormalL = new THREE.Vector3(-1, 0, 0);
    pose.handPalmNormalR = new THREE.Vector3(1, 0, 0);
    pose.handForwardL = FWD_Z.clone();
    pose.handForwardR = FWD_Z.clone();
    if (prop !== 'none') {
      positionPilatesRing(eq.use('pilatesRing'), pose.handL, pose.handR, FWD_Z);
    }
    if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
    return { pose, phaseIndex, contraction01: 0.5 + sq01 * 0.45, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 2. PILATES RING / OVERBALL THIGH SQUEEZE & ARTICULATED PELVIC CURL BRIDGE
  // -------------------------------------------------------------------------
  if (kind === 'pilates_ring_thigh_squeeze') {
    eq.floorMat.visible = true;
    const isHold = Boolean(spec.isHold);
    const isSupineSubmaxAdductor =
      variant === 1 &&
      subStyle !== 'tabletop_squeeze' &&
      (prop === 'none' || prop === 'yoga_block');
    const isTabletop =
      subStyle === 'tabletop_squeeze' || (variant === 1 && !isSupineSubmaxAdductor);
    const sq01 = isHold ? 0.55 + pulse2 * 0.4 : d;

    if (isSupineSubmaxAdductor) {
      // Clinical Phase-1 Hook-Lying Submax Adductor Squeeze: pelvis stays grounded on mat,
      // knees draw visibly inward across the cycle while compressing a foam yoga block bolster.
      const squeeze01 = isHold ? 0.55 + pulse2 * 0.4 : rom > 0 ? Math.min(1, d / rom) : d;
      const pelvis = new THREE.Vector3(0, 0.13, 0.08);
      const ribcage = new THREE.Vector3(0, 0.145 + br * 0.35, -0.36);
      const head = new THREE.Vector3(0, 0.175 + br * 0.25, -0.56);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      const footX = THREE.MathUtils.lerp(0.205, 0.175, squeeze01);
      const kx = THREE.MathUtils.lerp(0.32, 0.02, squeeze01);
      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(
          pelvis,
          ribcage,
          torsoForward,
          THREE.MathUtils.lerp(0.014, -0.012, squeeze01),
        ),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.32, 0.042, 0.02),
        handR: new THREE.Vector3(-0.32, 0.042, 0.02),
        footL: new THREE.Vector3(footX, 0.028, 0.68),
        footR: new THREE.Vector3(-footX, 0.028, 0.68),
        elbowPoleL: new THREE.Vector3(0.84, 0.18, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.84, 0.18, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(kx, 0.94, 0.34).normalize(),
        kneePoleR: new THREE.Vector3(-kx, 0.94, 0.34).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
      };
      const solved = solveRig(pose);
      const ptL = solved.L.knee.clone().lerp(solved.L.hip, 0.16);
      const ptR = solved.R.knee.clone().lerp(solved.R.hip, 0.16);
      const midK = ptL.clone().lerp(ptR, 0.5);
      const clearSpan = Math.max(0.075, ptL.x - ptR.x - 0.165);
      const block = eq.use('yogaBlock').root;
      const scaleX = THREE.MathUtils.clamp(clearSpan / 0.23, 0.34, 0.98);
      const scaleY = 0.92 + squeeze01 * 0.1;
      block.scale.set(scaleX, scaleY, 0.86);
      block.rotation.set(0.28, 0, 0);
      block.position.set(0, midK.y - 0.07 * scaleY, midK.z);
      return { pose, phaseIndex, contraction01: 0.3 + squeeze01 * 0.55, cycle01 };
    }

    if (isTabletop) {
      // Supine 90/90 tabletop inner-thigh Magic Circle pulse with visible ring compression & knee adduction
      const curl = 0.08 + sq01 * 0.05;
      const pelvis = new THREE.Vector3(0, 0.14, 0.04);
      const ribcage = new THREE.Vector3(0, 0.15 + curl, -0.38 + curl * 0.3);
      const head = new THREE.Vector3(0, 0.19 + curl * 1.4, -0.57 + curl * 0.4);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      const footX = THREE.MathUtils.lerp(0.21, 0.13, sq01);
      const kx = THREE.MathUtils.lerp(0.5, 0.14, sq01);
      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.025 * sq01),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.32, 0.042, 0.02),
        handR: new THREE.Vector3(-0.32, 0.042, 0.02),
        footL: new THREE.Vector3(footX, 0.54, 0.46),
        footR: new THREE.Vector3(-footX, 0.54, 0.46),
        elbowPoleL: new THREE.Vector3(0.84, 0.18, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.84, 0.18, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(kx, 0.88, -0.44).normalize(),
        kneePoleR: new THREE.Vector3(-kx, 0.88, -0.44).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
      };
      const solved = solveRig(pose);
      const midK = solved.L.knee.clone().lerp(solved.R.knee, 0.5);
      const halfSpan = THREE.MathUtils.lerp(0.185, 0.105, sq01);
      positionPilatesRing(
        eq.use('pilatesRing'),
        new THREE.Vector3(halfSpan, midK.y - 0.04, midK.z - 0.04),
        new THREE.Vector3(-halfSpan, midK.y - 0.04, midK.z - 0.04),
        UP,
      );
      return { pose, phaseIndex, contraction01: 0.45 + sq01 * 0.5, cycle01 };
    }

    // Articulated Pelvic Curl Bridge (peels up from mat to full bridge and melts back down)
    const bridgeLift = variant === 1 ? 0.015 * sq01 : isHold ? 0.25 : 0.27 * d;
    const pelY = 0.13 + bridgeLift;
    const pelvis = new THREE.Vector3(0, pelY, 0.1);
    const ribcage = new THREE.Vector3(0, 0.14 + bridgeLift * 0.34, -0.34);
    const head = new THREE.Vector3(0, 0.165, -0.54);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
    );
    const footX = THREE.MathUtils.lerp(0.23, 0.175, sq01);
    const kx = THREE.MathUtils.lerp(0.42, 0.18, sq01);
    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.025 * (bridgeLift / 0.27)),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(0.32, 0.042, 0.04),
      handR: new THREE.Vector3(-0.32, 0.042, 0.04),
      footL: new THREE.Vector3(footX, 0.028, 0.64),
      footR: new THREE.Vector3(-footX, 0.028, 0.64),
      elbowPoleL: new THREE.Vector3(0.84, 0.18, -0.45).normalize(),
      elbowPoleR: new THREE.Vector3(-0.84, 0.18, -0.45).normalize(),
      kneePoleL: new THREE.Vector3(kx, 0.92, 0.34).normalize(),
      kneePoleR: new THREE.Vector3(-kx, 0.92, 0.34).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: UP.clone(),
      handPalmNormalR: UP.clone(),
    };
    const solved = solveRig(pose);
    const ptL = solved.L.knee.clone().lerp(solved.L.hip, 0.14);
    const ptR = solved.R.knee.clone().lerp(solved.R.hip, 0.14);
    const midK = ptL.clone().lerp(ptR, 0.5);
    if (prop === 'mini_overball') {
      const ball = eq.use('miniOverball');
      ball.root.position.set(0, midK.y, midK.z);
    } else if (prop !== 'none') {
      const halfSpan = THREE.MathUtils.lerp(0.162, 0.105, sq01);
      positionPilatesRing(
        eq.use('pilatesRing'),
        new THREE.Vector3(halfSpan, midK.y, midK.z),
        new THREE.Vector3(-halfSpan, midK.y, midK.z),
        FWD_Z,
      );
    }
    if (equip !== 'none') mountHeldEquipment(eq, pose, equip);
    return { pose, phaseIndex, contraction01: 0.45 + sq01 * 0.5, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 3. REFORMER FOOTWORK & SACRAL FOAM-ROLLER FROG/LEG LOWER
  // -------------------------------------------------------------------------
  if (kind === 'pilates_reformer_footwork') {
    eq.floorMat.visible = true;
    const onRoller = prop === 'foam_roller_trans';
    const press = d;
    const curl = !onRoller && variant === 1 ? 0.09 : 0;
    const pelY = onRoller ? 0.255 : 0.13;
    const pelvis = new THREE.Vector3(0, pelY, -0.06);
    const ribcage = new THREE.Vector3(0, 0.145 + curl, -0.5 + curl * 0.12);
    const head = new THREE.Vector3(0, 0.175 + curl * 1.45, -0.7 + curl * 0.18);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
    );
    const footY = THREE.MathUtils.lerp(onRoller ? 0.54 : 0.43, onRoller ? 0.72 : 0.64, press);
    const footZ = THREE.MathUtils.lerp(0.32, 0.54, press);
    const footX = variant === 1 ? 0.15 : 0.125;
    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -curl * 0.2),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(0.28, 0.045, onRoller ? -0.06 : -0.14),
      handR: new THREE.Vector3(-0.28, 0.045, onRoller ? -0.06 : -0.14),
      footL: new THREE.Vector3(footX, footY, footZ),
      footR: new THREE.Vector3(-footX, footY, footZ),
      elbowPoleL: new THREE.Vector3(0.84, 0.18, -0.45).normalize(),
      elbowPoleR: new THREE.Vector3(-0.84, 0.18, -0.45).normalize(),
      kneePoleL: new THREE.Vector3(
        variant === 1 ? 0.28 : 0.1,
        0.92,
        -0.36 * (1 - press * 0.6),
      ).normalize(),
      kneePoleR: new THREE.Vector3(
        variant === 1 ? -0.28 : -0.1,
        0.92,
        -0.36 * (1 - press * 0.6),
      ).normalize(),
      footForwardL: new THREE.Vector3(variant === 1 ? 0.24 : 0, 0.76, 0.62).normalize(),
      footForwardR: new THREE.Vector3(variant === 1 ? -0.24 : 0, 0.76, 0.62).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: UP.clone(),
      handPalmNormalR: UP.clone(),
    };
    if (onRoller) {
      const roller = eq.use('foamRoller');
      roller.root.rotation.set(0, 0, 0);
      roller.root.position.set(0, 0.099, -0.06);
    } else {
      const band = eq.use('resistanceBand');
      positionBandBetween(band, [
        new THREE.Vector3(footX + 0.045, footY - 0.01, footZ + 0.11),
        new THREE.Vector3(0.32, 0.035, 0.98),
        new THREE.Vector3(-0.32, 0.035, 0.98),
        new THREE.Vector3(-footX - 0.045, footY - 0.01, footZ + 0.11),
      ]);
    }
    return { pose, phaseIndex, contraction01: 0.45 + press * 0.5, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 4. REFORMER SUPINE ARM STRAPS
  // -------------------------------------------------------------------------
  if (kind === 'pilates_reformer_straps_arms') {
    eq.floorMat.visible = true;
    const pull = d;
    const curl = (variant === 1 ? 0.13 : 0.04) * pull;
    const pelvis = new THREE.Vector3(0, 0.13, 0.06);
    const ribcage = new THREE.Vector3(0, 0.145 + curl, -0.38 + curl * 0.16);
    const head = new THREE.Vector3(0, 0.175 + curl * 1.4, -0.58 + curl * 0.22);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
    );
    const armAng = 0.04 + pull * 1.32;
    const armR = 0.49;
    const wide = variant === 1 ? Math.sin(pull * Math.PI) * 0.11 : 0;
    const handX = 0.25 + wide;
    const handY = Math.max(0.18, ribcage.y + Math.cos(armAng) * armR);
    const handZ = ribcage.z + Math.sin(armAng) * armR;
    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -curl * 0.18),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(handX, handY, handZ),
      handR: new THREE.Vector3(-handX, handY, handZ),
      footL: new THREE.Vector3(0.14, 0.48, 0.38),
      footR: new THREE.Vector3(-0.14, 0.48, 0.38),
      elbowPoleL: new THREE.Vector3(0.32, -0.86, -0.38).normalize(),
      elbowPoleR: new THREE.Vector3(-0.32, -0.86, -0.38).normalize(),
      kneePoleL: new THREE.Vector3(0.1, 0.9, -0.42).normalize(),
      kneePoleR: new THREE.Vector3(-0.1, 0.9, -0.42).normalize(),
      handPostureL: 'grip',
      handPostureR: 'grip',
    };
    clampPoseArms(pose);
    const band = eq.use('resistanceBand');
    const anchorX = variant === 1 ? 0.64 : 0.56;
    positionBandBetween(band, [
      pose.handL,
      new THREE.Vector3(anchorX, 0.18, -0.94),
      new THREE.Vector3(-anchorX, 0.18, -0.94),
      pose.handR,
    ]);
    return { pose, phaseIndex, contraction01: 0.4 + pull * 0.55, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 5. REFORMER SEATED ROWING & YOGA-STRAP SEATED JANU / HERON
  // -------------------------------------------------------------------------
  if (kind === 'pilates_reformer_rowing') {
    eq.floorMat.visible = true;

    if (subStyle === 'strap_janu' || subStyle === 'strap_heron' || prop === 'yoga_strap') {
      const isHeron = subStyle === 'strap_heron';
      const lean = isHeron ? -0.12 : 0.24 + 0.18 * d;
      const pelvis = new THREE.Vector3(0, isHeron ? 0.22 : 0.16, -0.14);
      const ribcage = new THREE.Vector3(
        0,
        pelvis.y + 0.44 * Math.cos(lean),
        pelvis.z + 0.44 * Math.sin(lean),
      );
      const head = new THREE.Vector3(
        0,
        pelvis.y + 0.64 * Math.cos(lean),
        pelvis.z + 0.64 * Math.sin(lean),
      );
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      const footL = isHeron
        ? new THREE.Vector3(0.08, 0.88 + br, 0.36)
        : new THREE.Vector3(0.14, 0.08, 0.68);
      const footR = isHeron
        ? new THREE.Vector3(-0.28, 0.1, -0.44)
        : new THREE.Vector3(-0.1, 0.08, 0.2);
      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.02),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.16, isHeron ? 0.66 : 0.44, isHeron ? 0.16 : 0.3),
        handR: new THREE.Vector3(-0.12, isHeron ? 0.66 : 0.44, isHeron ? 0.16 : 0.3),
        footL,
        footR,
        footForwardL: isHeron
          ? new THREE.Vector3(0, 0.55, 0.83).normalize()
          : new THREE.Vector3(0, 0.92, 0.38).normalize(),
        elbowPoleL: new THREE.Vector3(0.65, -0.35, -0.68).normalize(),
        elbowPoleR: new THREE.Vector3(-0.65, -0.35, -0.68).normalize(),
        kneePoleL: new THREE.Vector3(
          0.08,
          isHeron ? 0.45 : 0.96,
          isHeron ? -0.88 : 0.24,
        ).normalize(),
        kneePoleR: new THREE.Vector3(
          isHeron ? -0.25 : -0.88,
          isHeron ? 0.28 : 0.24,
          isHeron ? 0.93 : 0.42,
        ).normalize(),
        handPostureL: 'grip',
        handPostureR: 'grip',
      };
      clampPoseArms(pose);
      const strapLoopPt = footL.clone().add(new THREE.Vector3(0, 0.055, 0.06));
      positionYogaStrap(eq.use('yogaStrap'), [pose.handL, strapLoopPt, pose.handR]);
      return { pose, phaseIndex, contraction01: 0.62, cycle01 };
    }

    if (subStyle === 'rowing_from_chest') {
      // Reformer Rowing III (From the Chest): bandPost anchored behind torso, tall spine pressing forward & upward from chest
      const press = d;
      const post = eq.use('bandPost');
      post.root.position.set(0, 0, -0.84);
      post.strap.position.y = 0.62;

      const pelvis = new THREE.Vector3(0, 0.14, -0.06);
      const lean = 0.04 * press;
      const ribcage = new THREE.Vector3(
        0,
        pelvis.y + 0.44 * Math.cos(lean),
        pelvis.z + 0.44 * Math.sin(lean),
      );
      const head = new THREE.Vector3(
        0,
        pelvis.y + 0.64 * Math.cos(lean),
        pelvis.z + 0.64 * Math.sin(lean),
      );
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      const handX = THREE.MathUtils.lerp(0.24, 0.22, press);
      const handY = THREE.MathUtils.lerp(0.56, 0.88 + br, press);
      const handZ = THREE.MathUtils.lerp(0.16, 0.46, press);
      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.02),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(handX, handY, handZ),
        handR: new THREE.Vector3(-handX, handY, handZ),
        footL: new THREE.Vector3(0.15, 0.08, 0.76),
        footR: new THREE.Vector3(-0.15, 0.08, 0.76),
        elbowPoleL: new THREE.Vector3(0.75, -0.35, -0.56).normalize(),
        elbowPoleR: new THREE.Vector3(-0.75, -0.35, -0.56).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.98, 0.18).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.98, 0.18).normalize(),
        footForwardL: new THREE.Vector3(0, 0.92, 0.38).normalize(),
        footForwardR: new THREE.Vector3(0, 0.92, 0.38).normalize(),
        handPostureL: 'grip',
        handPostureR: 'grip',
      };
      clampPoseArms(pose);
      const band = eq.use('resistanceBand');
      positionBandBetween(band, [
        pose.handL,
        new THREE.Vector3(0.28, 0.58, -0.22),
        new THREE.Vector3(0, 0.62, -0.82),
        new THREE.Vector3(-0.28, 0.58, -0.22),
        pose.handR,
      ]);
      return { pose, phaseIndex, contraction01: 0.45 + press * 0.5, cycle01 };
    }

    const pull = d;
    const lean = THREE.MathUtils.lerp(0.24, variant === 1 ? 0.02 : -0.18, pull);
    const pelvis = new THREE.Vector3(0, 0.135, -0.16);
    const ribcage = new THREE.Vector3(
      0,
      pelvis.y + 0.44 * Math.cos(lean),
      pelvis.z + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(
      0,
      pelvis.y + 0.64 * Math.cos(lean),
      pelvis.z + 0.64 * Math.sin(lean),
    );
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
    );
    const handX = THREE.MathUtils.lerp(0.18, variant === 1 ? 0.4 : 0.28, pull);
    const handY = THREE.MathUtils.lerp(0.46, variant === 1 ? 0.62 : 0.52, pull);
    const handZ = THREE.MathUtils.lerp(0.38, -0.08, pull);
    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.015 * pull),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(handX, handY, handZ),
      handR: new THREE.Vector3(-handX, handY, handZ),
      footL: new THREE.Vector3(0.26, 0.065, 0.68),
      footR: new THREE.Vector3(-0.26, 0.065, 0.68),
      elbowPoleL: new THREE.Vector3(0.65, -0.25, -0.72).normalize(),
      elbowPoleR: new THREE.Vector3(-0.65, -0.25, -0.72).normalize(),
      kneePoleL: new THREE.Vector3(0.14, 0.98, 0.14).normalize(),
      kneePoleR: new THREE.Vector3(-0.14, 0.98, 0.14).normalize(),
      footForwardL: new THREE.Vector3(0.16, 0.88, 0.44).normalize(),
      footForwardR: new THREE.Vector3(-0.16, 0.88, 0.44).normalize(),
      handPostureL: 'grip',
      handPostureR: 'grip',
    };
    clampPoseArms(pose);
    const band = eq.use('resistanceBand');
    positionBandBetween(band, [
      pose.handL,
      new THREE.Vector3(0.16, 0.12, 0.94),
      new THREE.Vector3(-0.16, 0.12, 0.94),
      pose.handR,
    ]);
    return { pose, phaseIndex, contraction01: 0.4 + pull * 0.55, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 6. REFORMER LONG-BOX PRONE PULLING STRAPS
  // -------------------------------------------------------------------------
  if (kind === 'pilates_reformer_long_box_pull') {
    eq.flatBench.visible = true;
    const pull = d;
    const pelvis = new THREE.Vector3(0, 0.6, -0.34);
    const pitch = 0.04 + pull * 0.28;
    const ribcage = new THREE.Vector3(
      0,
      pelvis.y + Math.sin(pitch) * 0.44,
      pelvis.z + Math.cos(pitch) * 0.44,
    );
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
    );
    const spineMid = computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.012 + pull * 0.032);
    const upperDir = new THREE.Vector3().subVectors(ribcage, spineMid).normalize();
    const head = ribcage.clone().addScaledVector(upperDir, 0.2);

    const handX = THREE.MathUtils.lerp(0.28, variant === 1 ? 0.5 : 0.29, pull);
    const handY = THREE.MathUtils.lerp(0.42, 0.64 + pull * 0.06, pull);
    const handZ = THREE.MathUtils.lerp(0.44, variant === 1 ? 0.06 : -0.32, pull);
    const pose: RigPose = {
      pelvis,
      spineMid,
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(handX, handY, handZ),
      handR: new THREE.Vector3(-handX, handY, handZ),
      footL: new THREE.Vector3(0.14, 0.66 + pull * 0.06, -1.16),
      footR: new THREE.Vector3(-0.14, 0.66 + pull * 0.06, -1.16),
      elbowPoleL: new THREE.Vector3(0.68, 0.48, -0.55).normalize(),
      elbowPoleR: new THREE.Vector3(-0.68, 0.48, -0.55).normalize(),
      kneePoleL: new THREE.Vector3(0, -1, 0),
      kneePoleR: new THREE.Vector3(0, -1, 0),
      footForwardL: new THREE.Vector3(0, -0.82, -0.57).normalize(),
      footForwardR: new THREE.Vector3(0, -0.82, -0.57).normalize(),
      headForward: new THREE.Vector3(0, -0.78 + pull * 0.36, 0.62 + pull * 0.24).normalize(),
      handPostureL: 'grip',
      handPostureR: 'grip',
    };
    clampPoseArms(pose);
    const band = eq.use('resistanceBand');
    positionBandBetween(band, [
      pose.handL,
      new THREE.Vector3(0.32, 0.36, 0.96),
      new THREE.Vector3(-0.32, 0.36, 0.96),
      pose.handR,
    ]);
    return { pose, phaseIndex, contraction01: 0.45 + pull * 0.5, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 7. SPINE-ARC BARREL / FOAM-ROLLER THORACIC EXTENSION & SUPTA VAJRASANA
  // -------------------------------------------------------------------------
  if (kind === 'pilates_spine_arc_swan') {
    eq.floorMat.visible = true;

    if (subStyle === 'reclined_thunderbolt' || (prop === 'none' && variant === 0)) {
      // Ashtanga Supta Vajrasana (Reclined Thunderbolt): kneeling legs tucked beside hips, torso propped up on BOTH forearms in thoracic chest arch
      const pelvis = new THREE.Vector3(0, 0.21, 0.22);
      const ribcage = new THREE.Vector3(0, 0.34 + br * 0.5, -0.18);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      const spineMid = computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.075);
      const head = new THREE.Vector3(0, 0.33 + br * 0.5, -0.38);
      const pose: RigPose = {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        // Both elbows planted squarely on mat right under shoulders, forearms extending forward along mat
        handL: new THREE.Vector3(0.24, 0.04, 0.04),
        handR: new THREE.Vector3(-0.24, 0.04, 0.04),
        footL: new THREE.Vector3(0.28, 0.09, 0.18),
        footR: new THREE.Vector3(-0.28, 0.09, 0.18),
        elbowPoleL: new THREE.Vector3(0.15, -0.92, -0.36).normalize(),
        elbowPoleR: new THREE.Vector3(-0.15, -0.92, -0.36).normalize(),
        kneePoleL: new THREE.Vector3(0.18, 0.16, 0.97).normalize(),
        kneePoleR: new THREE.Vector3(-0.18, 0.16, 0.97).normalize(),
        headForward: new THREE.Vector3(0, 0.65, -0.76).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
        handForwardL: FWD_Z.clone(),
        handForwardR: FWD_Z.clone(),
      };
      return { pose, phaseIndex, contraction01: 0.68, cycle01 };
    }

    if (prop !== 'none') {
      const roller = eq.use('foamRoller');
      roller.root.rotation.set(0, 0, 0);
      roller.root.position.set(0, 0.099, -0.18);
    }
    const ext = d;
    const pelvis = new THREE.Vector3(0, 0.145, 0.18);
    const pitch = 0.44 - ext * 0.22;
    const ribcage = new THREE.Vector3(
      0,
      pelvis.y + 0.44 * Math.sin(pitch),
      pelvis.z - 0.44 * Math.cos(pitch),
    );
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
    );
    const spineMid = computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.01 + ext * 0.055);
    const upperDir = new THREE.Vector3().subVectors(ribcage, spineMid).normalize();
    const head = ribcage.clone().addScaledVector(upperDir, 0.2);

    const handL =
      variant === 1
        ? new THREE.Vector3(0.22, Math.max(0.22, head.y + 0.12 - ext * 0.08), head.z - 0.32)
        : new THREE.Vector3(0.15, head.y - 0.01, head.z - 0.01);
    const handR =
      variant === 1
        ? new THREE.Vector3(-0.22, Math.max(0.22, head.y + 0.12 - ext * 0.08), head.z - 0.32)
        : new THREE.Vector3(-0.15, head.y - 0.01, head.z - 0.01);

    const pose: RigPose = {
      pelvis,
      spineMid,
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL,
      handR,
      footL: new THREE.Vector3(0.16, 0.024, 0.7),
      footR: new THREE.Vector3(-0.16, 0.024, 0.7),
      elbowPoleL: new THREE.Vector3(0.84, 0.44, 0.24).normalize(),
      elbowPoleR: new THREE.Vector3(-0.84, 0.44, 0.24).normalize(),
      kneePoleL: new THREE.Vector3(0.1, 0.92, 0.38).normalize(),
      kneePoleR: new THREE.Vector3(-0.1, 0.92, 0.38).normalize(),
      handPostureL: 'neutral',
      handPostureR: 'neutral',
    };
    return { pose, phaseIndex, contraction01: 0.4 + ext * 0.5, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 8. LONGITUDINAL FOAM-ROLLER / OVERBALL / MAT SUPINE TABLETOP MARCH
  // -------------------------------------------------------------------------
  if (kind === 'pilates_roller_supine_march') {
    eq.floorMat.visible = true;
    const onRoller = prop === 'foam_roller_long';
    const onOverball = prop === 'mini_overball';
    const isCeilingScapulaPeel =
      subStyle === 'ceiling_scapula_peel' ||
      (variant === 1 && !spec.isHold && !onRoller && !onOverball);

    if (isCeilingScapulaPeel) {
      // Feldenkrais Supine Ceiling-Reach Scapular Protraction Drop:
      // Quiet hook-lying legs, straight arms vertical toward ceiling, visible scapular peel & melt.
      const reach01 = rom > 0 ? Math.min(1, d / rom) : d;
      const protract = THREE.MathUtils.lerp(-0.032, 0.045, reach01);
      const ribLift = reach01 * 0.028;
      const pelvis = new THREE.Vector3(0, 0.13, 0.08);
      const ribcage = new THREE.Vector3(0, 0.145 + ribLift + br * 0.3, -0.36);
      const head = new THREE.Vector3(0, 0.175 + ribLift * 0.25, -0.56);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      const shoulderY = ribcage.y + protract;
      const handY = shoulderY + 0.522;
      const handZ = ribcage.z + 0.022;
      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, reach01 * 0.015),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        shoulderProtractL: protract,
        shoulderProtractR: protract,
        handL: new THREE.Vector3(0.196, handY, handZ),
        handR: new THREE.Vector3(-0.196, handY, handZ),
        footL: new THREE.Vector3(0.16, 0.028, 0.64),
        footR: new THREE.Vector3(-0.16, 0.028, 0.64),
        elbowPoleL: new THREE.Vector3(0.18, 0, -0.98).normalize(),
        elbowPoleR: new THREE.Vector3(-0.18, 0, -0.98).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.92, 0.36).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.92, 0.36).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handForwardL: UP.clone(),
        handForwardR: UP.clone(),
        handPalmNormalL: new THREE.Vector3(-1, 0, 0),
        handPalmNormalR: new THREE.Vector3(1, 0, 0),
      };
      if (equip !== 'none') mountHeldEquipment(eq, pose, equip);
      return { pose, phaseIndex, contraction01: 0.35 + reach01 * 0.55, cycle01 };
    }

    const liftY = onRoller ? 0.135 : onOverball ? 0.14 : 0;

    if (onRoller) {
      const roller = eq.use('foamRoller');
      roller.root.rotation.set(0, Math.PI / 2, 0);
      roller.root.position.set(0, 0.099, -0.18);
    } else if (onOverball) {
      const ball = eq.use('miniOverball');
      ball.root.position.set(0, 0.116, 0.08);
    }

    const liftL = spec.isHold ? 1 : (t < 0.5 ? 0.5 - 0.5 * Math.cos(t * Math.PI * 4) : 0) * rom;
    const liftR = spec.isHold
      ? 1
      : (t >= 0.5 ? 0.5 - 0.5 * Math.cos((t - 0.5) * Math.PI * 4) : 0) * rom;
    const pelvis = new THREE.Vector3(0, 0.13 + liftY, 0.08);
    const ribcage = new THREE.Vector3(0, 0.14 + (onRoller ? liftY : 0) + br * 0.4, -0.36);
    const head = new THREE.Vector3(0, 0.17 + (onRoller ? liftY : 0), -0.56);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
    );

    const floatingArms = variant === 1;
    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: floatingArms
        ? new THREE.Vector3(0.2, 0.62 + (onRoller ? liftY : 0) + br, -0.32)
        : new THREE.Vector3(0.36, 0.042, 0.02),
      handR: floatingArms
        ? new THREE.Vector3(-0.2, 0.62 + (onRoller ? liftY : 0) + br, -0.32)
        : new THREE.Vector3(-0.36, 0.042, 0.02),
      footL: new THREE.Vector3(0.15, 0.028 + liftL * (0.43 + liftY * 0.5), 0.62 - liftL * 0.24),
      footR: new THREE.Vector3(-0.15, 0.028 + liftR * (0.43 + liftY * 0.5), 0.62 - liftR * 0.24),
      elbowPoleL: new THREE.Vector3(0.84, 0.22, -0.45).normalize(),
      elbowPoleR: new THREE.Vector3(-0.84, 0.22, -0.45).normalize(),
      kneePoleL: new THREE.Vector3(0.11, 0.92, 0.36 - liftL * 0.72).normalize(),
      kneePoleR: new THREE.Vector3(-0.11, 0.92, 0.36 - liftR * 0.72).normalize(),
      handPostureL: floatingArms ? 'neutral' : 'flat',
      handPostureR: floatingArms ? 'neutral' : 'flat',
      handPalmNormalL: floatingArms ? new THREE.Vector3(-1, 0, 0) : UP.clone(),
      handPalmNormalR: floatingArms ? new THREE.Vector3(1, 0, 0) : UP.clone(),
    };
    if (equip !== 'none') mountHeldEquipment(eq, pose, equip);
    return { pose, phaseIndex, contraction01: 0.55 + Math.max(liftL, liftR) * 0.35, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 9. SIDE-LYING CLAMSHELL, BANDED CLAMSHELL & STRAIGHT-LEG ABDUCTION
  // -------------------------------------------------------------------------
  if (kind === 'pilates_side_lying_clam_series') {
    eq.floorMat.visible = true;
    const pelvis = new THREE.Vector3(0, 0.225, 0.02);
    const ribcage = new THREE.Vector3(0, 0.285, -0.4);
    const head = new THREE.Vector3(0, 0.33, -0.6);

    if (subStyle === 'knee_telescope') {
      // Feldenkrais Side-Lying Top-Knee Telescope Pelvic Roll:
      // Top thigh rests horizontally over bottom thigh (no skyward clamshell lift);
      // pelvis rolls smoothly around bottom hip socket as top knee glides ahead and back.
      const amp = Math.max(0.85, Math.min(1, rom));
      const glide = timing.sin * amp;
      const roll = glide > 0 ? glide * 0.62 : glide * 0.38;
      const cRoll = Math.cos(roll);
      const sRoll = Math.sin(roll);
      const slideX = glide > 0 ? glide * 0.18 : glide * 0.11;
      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(1, 0, 0),
        torsoRight: new THREE.Vector3(0, -1, 0),
        pelvisForward: new THREE.Vector3(cRoll, -sRoll, 0).normalize(),
        pelvisRight: new THREE.Vector3(-sRoll, -cRoll, 0).normalize(),
        handL: new THREE.Vector3(0.28, 0.048, -0.22),
        handR: new THREE.Vector3(0.13, 0.24, -0.58),
        footL: new THREE.Vector3(0.08 + slideX, 0.2, 0.44 - Math.max(0, glide) * 0.05),
        footR: new THREE.Vector3(0.06, 0.11, 0.44),
        elbowPoleL: new THREE.Vector3(0.35, 0.72, -0.58).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, 0.4, -0.86).normalize(),
        kneePoleL: new THREE.Vector3(0.98, 0.04, 0.18 - glide * 0.1).normalize(),
        kneePoleR: new THREE.Vector3(0.96, 0.08, 0.26).normalize(),
        handPostureL: 'flat',
        handPostureR: 'neutral',
        handPalmNormalL: UP.clone(),
      };
      return {
        pose,
        phaseIndex: swingPhase(t),
        contraction01: 0.35 + Math.abs(glide) * 0.45,
        cycle01,
      };
    }

    const open = d;
    const isLegLift = variant === 1;
    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward: new THREE.Vector3(1, 0, 0),
      torsoRight: new THREE.Vector3(0, -1, 0),
      handL: new THREE.Vector3(0.28, 0.048, -0.22),
      handR: new THREE.Vector3(0.13, 0.24, -0.58),
      footL: isLegLift
        ? new THREE.Vector3(0.16, 0.24 + open * 0.32, 0.58)
        : new THREE.Vector3(0.08, 0.19 + open * 0.03, 0.46),
      footR: new THREE.Vector3(0.04, 0.11, 0.46),
      elbowPoleL: new THREE.Vector3(0.35, 0.72, -0.58).normalize(),
      elbowPoleR: new THREE.Vector3(-0.3, 0.4, -0.86).normalize(),
      kneePoleL: new THREE.Vector3(0.86 - open * 0.56, 0.26 + open * 0.7, 0.16).normalize(),
      kneePoleR: new THREE.Vector3(0.96, 0.08, 0.26).normalize(),
      handPostureL: 'flat',
      handPostureR: 'neutral',
      handPalmNormalL: UP.clone(),
    };
    if (prop === 'band_thighs') {
      // Mini resistance band wrapped tangentially around both solved thighs above the knees
      const solved = solveRig(pose);
      const topPt = solved.L.hip.clone().lerp(solved.L.knee, 0.72);
      const botPt = solved.R.hip.clone().lerp(solved.R.knee, 0.72);
      const thighDir = new THREE.Vector3().subVectors(solved.R.knee, solved.R.hip).normalize();
      const outSpan = new THREE.Vector3().subVectors(topPt, botPt);
      if (outSpan.lengthSq() < 1e-4) outSpan.set(0, 1, 0);
      outSpan.normalize();
      const side = new THREE.Vector3().crossVectors(thighDir, outSpan).normalize();
      const topOuter = topPt.clone().addScaledVector(outSpan, 0.095);
      const botOuter = botPt.clone().addScaledVector(outSpan, -0.095);
      const p0 = topOuter.clone().addScaledVector(side, 0.085);
      const p1 = botOuter.clone().addScaledVector(side, 0.085);
      const p2 = botOuter.clone().addScaledVector(side, -0.085);
      const p3 = topOuter.clone().addScaledVector(side, -0.085);
      positionBandBetween(eq.use('resistanceBand'), [p0, p1, p2, p3, p0]);
    }
    return { pose, phaseIndex, contraction01: 0.45 + open * 0.5, cycle01 };
  }

  return null;
}
