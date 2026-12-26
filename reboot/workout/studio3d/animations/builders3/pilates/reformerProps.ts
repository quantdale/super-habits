import * as THREE from 'three';
import {
  computeCurvedSpineMid,
  makeSeatedBase,
  makeStandingBase,
  positionBandBetween,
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
  // 1. PILATES MAGIC CIRCLE CHEST PRESS
  // -------------------------------------------------------------------------
  if (kind === 'pilates_ring_chest_press') {
    let pose: RigPose;
    if (variant === 1) {
      eq.flatBench.visible = true;
      pose = makeSeatedBase(0.56, 0.14, 0.02, 0.66, 0.24);
    } else {
      eq.floorMat.visible = true;
      pose = makeStandingBase(0.88 + br * 0.4, 0.02, 0.11);
      pose.footForwardL = new THREE.Vector3(0.38, 0, 0.92).normalize();
      pose.footForwardR = new THREE.Vector3(-0.38, 0, 0.92).normalize();
    }
    const squeeze = d * 0.055 + pulse2 * 0.018 * rom;
    const ringHalfW = 0.19 - squeeze;
    const handY = pose.ribcage.y - 0.04 + br;
    const handZ = pose.ribcage.z + 0.36;
    pose.handL.set(ringHalfW, handY, handZ);
    pose.handR.set(-ringHalfW, handY, handZ);
    pose.elbowPoleL.set(0.88, -0.22, 0.42).normalize();
    pose.elbowPoleR.set(-0.88, -0.22, 0.42).normalize();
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
    return { pose, phaseIndex, contraction01: 0.6 + d * 0.35, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 2. PILATES RING / OVERBALL THIGH SQUEEZE & ARTICULATED BRIDGE
  // -------------------------------------------------------------------------
  if (kind === 'pilates_ring_thigh_squeeze') {
    eq.floorMat.visible = true;
    const bridgeLift = variant === 1 ? 0.02 * d : 0.17 + 0.05 * d;
    const pelY = 0.125 + bridgeLift;
    const pelvis = new THREE.Vector3(0, pelY, 0.1);
    const ribcage = new THREE.Vector3(0, 0.135 + bridgeLift * 0.32, -0.34);
    const head = new THREE.Vector3(0, 0.165, -0.54);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
    );
    const squeeze = d * 0.08 + pulse2 * 0.02 * rom;
    const kx = Math.max(0.2, 0.3 - squeeze);
    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.01 * bridgeLift),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(0.3, 0.042, 0.04),
      handR: new THREE.Vector3(-0.3, 0.042, 0.04),
      footL: new THREE.Vector3(0.2, 0.028, 0.64),
      footR: new THREE.Vector3(-0.2, 0.028, 0.64),
      elbowPoleL: new THREE.Vector3(0.84, 0.18, -0.45).normalize(),
      elbowPoleR: new THREE.Vector3(-0.84, 0.18, -0.45).normalize(),
      kneePoleL: new THREE.Vector3(kx, 0.93, 0.32).normalize(),
      kneePoleR: new THREE.Vector3(-kx, 0.93, 0.32).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: UP.clone(),
      handPalmNormalR: UP.clone(),
    };
    const kneeY = pelY + 0.19;
    const kneeZ = 0.42;
    if (prop === 'mini_overball') {
      const ball = eq.use('miniOverball');
      ball.root.position.set(0, kneeY, kneeZ);
    } else if (prop !== 'none') {
      const halfSpan = Math.max(0.11, 0.145 - squeeze * 0.25);
      positionPilatesRing(
        eq.use('pilatesRing'),
        new THREE.Vector3(halfSpan, kneeY, kneeZ),
        new THREE.Vector3(-halfSpan, kneeY, kneeZ),
        FWD_Z,
      );
    }
    if (equip !== 'none') mountHeldEquipment(eq, pose, equip);
    return { pose, phaseIndex, contraction01: 0.55 + d * 0.4, cycle01 };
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
      const lean = isHeron ? -0.16 : 0.34 * d;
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
        ? new THREE.Vector3(0.08, 0.8 + br, 0.48)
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
        handL: new THREE.Vector3(0.16, isHeron ? 0.66 : 0.44, isHeron ? 0.18 : 0.3),
        handR: new THREE.Vector3(-0.12, isHeron ? 0.66 : 0.44, isHeron ? 0.18 : 0.3),
        footL,
        footR,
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
      positionYogaStrap(eq.use('yogaStrap'), [pose.handL, footL, pose.handR]);
      return { pose, phaseIndex, contraction01: 0.62, cycle01 };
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
  // 7. SPINE-ARC BARREL / FOAM-ROLLER THORACIC EXTENSION & CURL
  // -------------------------------------------------------------------------
  if (kind === 'pilates_spine_arc_swan') {
    eq.floorMat.visible = true;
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
    const liftY = onRoller ? 0.135 : onOverball ? 0.14 : 0;

    if (onRoller) {
      const roller = eq.use('foamRoller');
      roller.root.rotation.set(0, Math.PI / 2, 0);
      roller.root.position.set(0, 0.099, -0.18);
    } else if (onOverball) {
      const ball = eq.use('miniOverball');
      ball.root.position.set(0, 0.092, 0.08);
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
    const open = d;
    const pelvis = new THREE.Vector3(0, 0.225, 0.02);
    const ribcage = new THREE.Vector3(0, 0.285, -0.4);
    const head = new THREE.Vector3(0, 0.33, -0.6);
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
