import * as THREE from 'three';
import { makeStandingBase, type AnimationFrameOutput } from '@/reboot/workout/studio3d/poseHelpers';
import {
  clampPoseArms,
  mountHeldEquipment,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  FWD_Z,
  UP,
  buildOrthoTorsoFrame,
  placeFloorSliders,
  type PilatesFrameTiming,
} from '@/reboot/workout/studio3d/animations/builders3/pilates/kit';
import type { PilatesSuspensionSpec } from '@/reboot/workout/studio3d/animations/builders3/pilates/types';

export function evaluateSlidersAndBall(
  spec: PilatesSuspensionSpec,
  timing: PilatesFrameTiming,
  eq: EquipmentSet,
): AnimationFrameOutput {
  const { kind, equip = 'none', variant = 0, prop = 'auto', subStyle = 'default' } = spec;
  const { t, sin, cos, wave, d, rom, phaseIndex, cycle01 } = timing;

  // -------------------------------------------------------------------------
  // 1. SLIDER BODY SAW (FOREARM, SINGLE-LEG, HAND-GLIDE, KNEELING FALLOUT)
  // -------------------------------------------------------------------------
  if (kind === 'slider_body_saw') {
    eq.floorMat.visible = true;

    if (subStyle === 'kneeling_fallout') {
      // Kneeling dual-disc ab slide-out: knees anchored cleanly on mat, hands glide forward on sliders
      const slide = d * 0.34;
      const pelvis = new THREE.Vector3(0, 0.51 - slide * 0.08, -0.22 + slide * 0.36);
      const ribcage = new THREE.Vector3(0, 0.54 - slide * 0.2, 0.2 + slide * 0.5);
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      const head = ribcage.clone().addScaledVector(spineDir, 0.2);
      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.2, 0.036, 0.34 + slide * 1.05),
        handR: new THREE.Vector3(-0.2, 0.036, 0.34 + slide * 1.05),
        footL: new THREE.Vector3(0.14, 0.1, -0.64),
        footR: new THREE.Vector3(-0.14, 0.1, -0.64),
        elbowPoleL: new THREE.Vector3(0.3, 0.15, -0.94).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, 0.15, -0.94).normalize(),
        kneePoleL: new THREE.Vector3(0.04, -0.82, 0.57).normalize(),
        kneePoleR: new THREE.Vector3(-0.04, -0.82, 0.57).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
        handForwardL: FWD_Z.clone(),
        handForwardR: FWD_Z.clone(),
      };
      placeFloorSliders(eq, pose.handL, pose.handR);
      return { pose, phaseIndex, contraction01: 0.55 + d * 0.4, cycle01 };
    }

    if (subStyle === 'hand_glide_saw') {
      const glide = d * 0.22;
      const pelvis = new THREE.Vector3(0, 0.45 - glide * 0.12, -0.06 + glide * 0.3);
      const ribcage = new THREE.Vector3(0, 0.52 - glide * 0.18, 0.38 + glide * 0.3);
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      const head = ribcage.clone().addScaledVector(spineDir, 0.2);
      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.2, 0.036, 0.42 + glide * 1.1),
        handR: new THREE.Vector3(-0.2, 0.036, 0.42 + glide * 1.1),
        footL: new THREE.Vector3(0.14, 0.12, -0.82),
        footR: new THREE.Vector3(-0.14, 0.12, -0.82),
        elbowPoleL: new THREE.Vector3(0.32, 0.15, -0.93).normalize(),
        elbowPoleR: new THREE.Vector3(-0.32, 0.15, -0.93).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
        handForwardL: FWD_Z.clone(),
        handForwardR: FWD_Z.clone(),
      };
      placeFloorSliders(eq, pose.handL, pose.handR);
      return { pose, phaseIndex, contraction01: 0.58 + d * 0.38, cycle01 };
    }

    const saw = d * 0.18;
    const singleLeg = subStyle === 'single_leg_saw';
    const pose: RigPose = {
      pelvis: new THREE.Vector3(0, 0.345, 0.01 - saw),
      ribcage: new THREE.Vector3(0, 0.375, 0.45 - saw),
      head: new THREE.Vector3(0, 0.37, 0.65 - saw),
      torsoForward: new THREE.Vector3(0, -1, 0),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL: new THREE.Vector3(0.15, 0.04, 0.66),
      handR: new THREE.Vector3(-0.15, 0.04, 0.66),
      footL: new THREE.Vector3(0.13, 0.145, -0.84 - saw),
      footR: new THREE.Vector3(-0.13, singleLeg ? 0.32 : 0.145, -0.84 - saw),
      elbowPoleL: new THREE.Vector3(0.16, -0.88, -0.45).normalize(),
      elbowPoleR: new THREE.Vector3(-0.16, -0.88, -0.45).normalize(),
      kneePoleL: new THREE.Vector3(0, -1, 0),
      kneePoleR: new THREE.Vector3(0, -1, 0),
      footForwardL: new THREE.Vector3(0, -0.78, 0.62).normalize(),
      footForwardR: new THREE.Vector3(0, -0.78, 0.62).normalize(),
      headForward: new THREE.Vector3(0, -0.95, 0.3).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: UP.clone(),
      handPalmNormalR: UP.clone(),
      handForwardL: FWD_Z.clone(),
      handForwardR: FWD_Z.clone(),
    };
    placeFloorSliders(eq, pose.footL, singleLeg ? null : pose.footR);
    return { pose, phaseIndex, contraction01: 0.55 + d * 0.4, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 2. SLIDER REVERSE LUNGE
  // -------------------------------------------------------------------------
  if (kind === 'slider_reverse_lunge') {
    eq.floorMat.visible = true;
    const slide = d;
    const pelY = 0.87 - slide * 0.31;
    const pelZ = 0.18 - slide * 0.18;
    const lean = 0.03 + slide * 0.22;
    const pose = makeStandingBase(pelY, lean, 0.15);
    pose.pelvis.set(0, pelY, pelZ);
    pose.ribcage.set(0, pelY + 0.44 * Math.cos(lean), pelZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelY + 0.64 * Math.cos(lean), pelZ + 0.64 * Math.sin(lean));
    pose.footL.set(0.15, 0.004, 0.22);
    pose.footR.set(-0.15, 0.008 + slide * 0.025, THREE.MathUtils.lerp(0.2, -0.5, slide));
    pose.footForwardR = new THREE.Vector3(0, -slide * 0.5, 1).normalize();
    pose.kneePoleL.set(0.08, 0.3, 0.95).normalize();
    pose.kneePoleR.set(-0.08, -0.35 * slide + 0.15, 0.93).normalize();

    const ohReach = variant === 1;
    pose.handL.set(
      0.18,
      ohReach ? pose.ribcage.y + 0.06 + slide * 0.36 : pose.ribcage.y - 0.06,
      pose.ribcage.z + 0.14 + slide * (ohReach ? 0.08 : 0.22),
    );
    pose.handR.set(
      -0.18,
      ohReach ? pose.ribcage.y + 0.06 + slide * 0.36 : pose.ribcage.y - 0.06,
      pose.ribcage.z + 0.14 + slide * (ohReach ? 0.08 : 0.22),
    );
    pose.elbowPoleL.set(0.55, -0.65, -0.52).normalize();
    pose.elbowPoleR.set(-0.55, -0.65, -0.52).normalize();
    clampPoseArms(pose);
    placeFloorSliders(eq, null, pose.footR);
    if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
    return { pose, phaseIndex, contraction01: 0.35 + slide * 0.6, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 3. SLIDER LATERAL LUNGE
  // -------------------------------------------------------------------------
  if (kind === 'slider_lateral_lunge') {
    eq.floorMat.visible = true;
    const slide = d;
    const pelX = -slide * 0.14;
    const pelY = 0.87 - slide * 0.31;
    const pelZ = 0.04 - slide * 0.14;
    const lean = 0.04 + slide * 0.34;
    const pose = makeStandingBase(pelY, lean, 0.16);
    pose.pelvis.set(pelX, pelY, pelZ);
    pose.ribcage.set(pelX, pelY + 0.44 * Math.cos(lean), pelZ + 0.44 * Math.sin(lean));
    pose.head.set(pelX, pelY + 0.64 * Math.cos(lean), pelZ + 0.64 * Math.sin(lean));
    pose.footL.set(THREE.MathUtils.lerp(0.16, 0.56, slide), 0.006, 0.06);
    pose.footR.set(-0.16, 0.004, 0.06);
    pose.kneePoleL.set(0.26, 0.34, 0.9).normalize();
    pose.kneePoleR.set(-0.18, 0.26, 0.95).normalize();
    pose.handL.set(pelX + 0.17, pose.ribcage.y - 0.06, pose.ribcage.z + 0.14 + slide * 0.22);
    pose.handR.set(pelX - 0.17, pose.ribcage.y - 0.06, pose.ribcage.z + 0.14 + slide * 0.22);
    pose.elbowPoleL.set(0.55, -0.65, -0.52).normalize();
    pose.elbowPoleR.set(-0.55, -0.65, -0.52).normalize();
    clampPoseArms(pose);
    if (prop !== 'none') placeFloorSliders(eq, pose.footL, null);
    if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
    return { pose, phaseIndex, contraction01: 0.35 + slide * 0.6, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 4. SLIDER MOUNTAIN CLIMBER
  // -------------------------------------------------------------------------
  if (kind === 'slider_mountain_climber') {
    eq.floorMat.visible = true;
    const isCross = variant === 1;
    const glideL =
      (isCross ? (t < 0.5 ? 0.5 - 0.5 * Math.cos(t * Math.PI * 4) : 0) : 0.5 + 0.5 * sin) * rom;
    const glideR =
      (isCross ? (t >= 0.5 ? 0.5 - 0.5 * Math.cos((t - 0.5) * Math.PI * 4) : 0) : 0.5 - 0.5 * sin) *
      rom;
    const cross = isCross ? 0.15 : 0;
    const pelvis = new THREE.Vector3(0, 0.48, -0.04);
    const ribcage = new THREE.Vector3(0, 0.56, 0.4);
    const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
    );
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);
    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(0.21, 0.032, 0.44),
      handR: new THREE.Vector3(-0.21, 0.032, 0.44),
      footL: new THREE.Vector3(0.15 - glideL * cross, 0.11, -0.78 + glideL * 0.52),
      footR: new THREE.Vector3(-0.15 + glideR * cross, 0.11, -0.78 + glideR * 0.52),
      elbowPoleL: new THREE.Vector3(0.35, 0.15, -0.92).normalize(),
      elbowPoleR: new THREE.Vector3(-0.35, 0.15, -0.92).normalize(),
      kneePoleL: new THREE.Vector3(0.08 - glideL * cross * 2, -0.38, 0.92).normalize(),
      kneePoleR: new THREE.Vector3(-0.08 + glideR * cross * 2, -0.38, 0.92).normalize(),
      footForwardL: new THREE.Vector3(0, -0.76, 0.65).normalize(),
      footForwardR: new THREE.Vector3(0, -0.76, 0.65).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: UP.clone(),
      handPalmNormalR: UP.clone(),
      handForwardL: FWD_Z.clone(),
      handForwardR: FWD_Z.clone(),
    };
    placeFloorSliders(eq, pose.footL, pose.footR);
    return {
      pose,
      phaseIndex,
      contraction01: 0.65 + Math.max(glideL, glideR) * 0.3,
      cycle01,
    };
  }

  // -------------------------------------------------------------------------
  // 5. SWISS BALL STIR-THE-POT & WALL-BALL ALPHABET CUFF STABILIZATION
  // -------------------------------------------------------------------------
  if (kind === 'ball_stir_the_pot') {
    if (subStyle === 'wall_ball_alphabet' || prop === 'wall') {
      // Standing single-arm Swiss-ball wall stabilization tracing crisp alphabet circles
      const wall = eq.use('studioWall').root;
      wall.rotation.set(0, Math.PI, 0);
      wall.position.set(0, 0, 1.38);
      const ball = eq.use('swissBall');
      const traceX = cos * 0.08 * rom;
      const traceY = sin * 0.08 * rom;
      ball.root.position.set(-0.2 + traceX, 1.3 + traceY, 0.66);

      const pose = makeStandingBase(0.86, 0.02, 0.16);
      pose.handR.set(-0.2 + traceX, 1.3 + traceY, 0.36);
      pose.handL.set(0.24, 0.92, 0.04);
      pose.elbowPoleR.set(-0.45, -0.75, -0.48).normalize();
      pose.elbowPoleL.set(0.75, -0.3, -0.58).normalize();
      pose.handPostureR = 'flat';
      pose.handPalmNormalR = new THREE.Vector3(0, 0, -1);
      return { pose, phaseIndex, contraction01: 0.68, cycle01 };
    }

    eq.floorMat.visible = true;
    const ball = eq.use('swissBall');
    const dir = variant === 1 ? -1 : 1;
    const stirX = cos * 0.075 * rom * dir;
    const stirZ = sin * 0.075 * rom;
    ball.root.position.set(stirX * 0.55, 0.32, 0.52 + stirZ * 0.55);

    const pelvis = new THREE.Vector3(0, 0.48, -0.14);
    const ribcage = new THREE.Vector3(stirX * 0.2, 0.82, 0.18 + stirZ * 0.16);
    const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
    );
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);

    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(0.11 + stirX, 0.7, 0.53 + stirZ),
      handR: new THREE.Vector3(-0.11 + stirX, 0.7, 0.53 + stirZ),
      footL: new THREE.Vector3(0.15, 0.135, -0.74),
      footR: new THREE.Vector3(-0.15, 0.135, -0.74),
      elbowPoleL: new THREE.Vector3(0.2, -0.88, -0.42).normalize(),
      elbowPoleR: new THREE.Vector3(-0.2, -0.88, -0.42).normalize(),
      kneePoleL: new THREE.Vector3(0.04, -0.94, 0.34).normalize(),
      kneePoleR: new THREE.Vector3(-0.04, -0.94, 0.34).normalize(),
      footForwardL: new THREE.Vector3(0, -0.52, -0.85).normalize(),
      footForwardR: new THREE.Vector3(0, -0.52, -0.85).normalize(),
      handPostureL: 'fist',
      handPostureR: 'fist',
    };
    return { pose, phaseIndex, contraction01: 0.72 + Math.abs(sin) * 0.24, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 6. SWISS BALL HAMSTRING CURL (BILATERAL & SINGLE-LEG)
  // -------------------------------------------------------------------------
  if (kind === 'ball_hamstring_curl') {
    eq.floorMat.visible = true;
    const ball = eq.use('swissBall');
    const isSingleLeg = subStyle === 'single_leg_curl';
    const curl = d;
    const ballZ = THREE.MathUtils.lerp(0.8, 0.5, curl);
    ball.root.position.set(0, 0.32, ballZ);
    ball.root.rotation.x = -curl * 1.15;

    const pelvis = new THREE.Vector3(
      0,
      THREE.MathUtils.lerp(0.32, 0.46, curl),
      -0.02 + curl * 0.04,
    );
    const ribcage = new THREE.Vector3(0, 0.165 + curl * 0.04, -0.44);
    const head = new THREE.Vector3(0, 0.165, -0.64);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
    );
    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(0.34, 0.042, -0.08),
      handR: new THREE.Vector3(-0.34, 0.042, -0.08),
      footL: new THREE.Vector3(isSingleLeg ? 0.06 : 0.13, 0.675 + curl * 0.015, ballZ - 0.03),
      footR: isSingleLeg
        ? new THREE.Vector3(-0.16, 1.06, 0.14)
        : new THREE.Vector3(-0.13, 0.675 + curl * 0.015, ballZ - 0.03),
      elbowPoleL: new THREE.Vector3(0.84, 0.18, -0.45).normalize(),
      elbowPoleR: new THREE.Vector3(-0.84, 0.18, -0.45).normalize(),
      kneePoleL: new THREE.Vector3(0.1, 0.94, -0.32).normalize(),
      kneePoleR: new THREE.Vector3(-0.1, 0.94, -0.32).normalize(),
      footForwardL: new THREE.Vector3(0, 0.92, 0.38).normalize(),
      footForwardR: new THREE.Vector3(0, 0.92, 0.38).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: UP.clone(),
      handPalmNormalR: UP.clone(),
    };
    return { pose, phaseIndex, contraction01: 0.45 + curl * 0.5, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 7. SWISS BALL JACKKNIFE PIKE & KNEE TUCK
  // -------------------------------------------------------------------------
  if (kind === 'ball_jackknife_pike') {
    eq.floorMat.visible = true;
    const ball = eq.use('swissBall');
    const pike = d;
    const isTuck = variant === 1;
    const ballZ = -0.84 + pike * (isTuck ? 0.3 : 0.26);
    ball.root.position.set(0, 0.32, ballZ);
    ball.root.rotation.x = pike * 1.35;

    const ribcage = new THREE.Vector3(0, 0.54, 0.43 - pike * 0.02);
    const pitch = 0.08 + pike * (isTuck ? 0.68 : 0.96);
    const pelvis = new THREE.Vector3(
      0,
      ribcage.y + Math.sin(pitch) * 0.44,
      ribcage.z - Math.cos(pitch) * 0.44,
    );
    const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
    );
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);

    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(0.2, 0.032, 0.44),
      handR: new THREE.Vector3(-0.2, 0.032, 0.44),
      footL: new THREE.Vector3(0.12, 0.68 + pike * 0.02, ballZ + 0.01),
      footR: new THREE.Vector3(-0.12, 0.68 + pike * 0.02, ballZ + 0.01),
      elbowPoleL: new THREE.Vector3(0.35, 0.15, -0.92).normalize(),
      elbowPoleR: new THREE.Vector3(-0.35, 0.15, -0.92).normalize(),
      kneePoleL: new THREE.Vector3(0.06, isTuck ? -0.34 : -0.78, isTuck ? 0.94 : 0.62).normalize(),
      kneePoleR: new THREE.Vector3(-0.06, isTuck ? -0.34 : -0.78, isTuck ? 0.94 : 0.62).normalize(),
      footForwardL: new THREE.Vector3(0, -0.88, 0.47).normalize(),
      footForwardR: new THREE.Vector3(0, -0.88, 0.47).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: UP.clone(),
      handPalmNormalR: UP.clone(),
      handForwardL: FWD_Z.clone(),
      handForwardR: FWD_Z.clone(),
    };
    return { pose, phaseIndex, contraction01: 0.45 + pike * 0.5, cycle01 };
  }

  // -------------------------------------------------------------------------
  // 8. SWISS BALL WALL SQUAT (PARALLEL, SUMO, B-STANCE KICKSTAND)
  // -------------------------------------------------------------------------
  eq.use('studioWall');
  const ball = eq.use('swissBall');
  const drop = d * 0.34;
  const pelY = 0.88 - drop;
  ball.root.position.set(0, pelY + 0.18, -0.07);
  ball.root.rotation.x = -drop * 2.2;

  const isBStance = subStyle === 'b_stance';
  const pelZ = 0.385;
  const lean = 0.03;
  const pose = makeStandingBase(pelY, lean, 0.19);
  pose.pelvis.set(0, pelY, pelZ);
  pose.ribcage.set(0, pelY + 0.44 * Math.cos(lean), pelZ + 0.44 * Math.sin(lean));
  pose.head.set(0, pelY + 0.64 * Math.cos(lean), pelZ + 0.64 * Math.sin(lean));
  pose.footL.set(0.19, 0.004, 0.58);
  pose.footR.set(-0.19, isBStance ? 0.04 : 0.004, isBStance ? 0.4 : 0.58);
  if (isBStance) {
    pose.footForwardR = new THREE.Vector3(0, -0.45, 0.89).normalize();
  }
  pose.kneePoleL.set(0.1, 0.3, 0.95).normalize();
  pose.kneePoleR.set(-0.1, 0.3, 0.95).normalize();

  if (equip === 'dumbbells' || equip === 'kettlebell_dual') {
    pose.handL.set(0.33, pelY - 0.06, pelZ + 0.12);
    pose.handR.set(-0.33, pelY - 0.06, pelZ + 0.12);
    mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
  } else {
    pose.handL.set(0.18, pose.ribcage.y - 0.06, pose.ribcage.z + 0.16 + d * 0.24);
    pose.handR.set(-0.18, pose.ribcage.y - 0.06, pose.ribcage.z + 0.16 + d * 0.24);
    pose.elbowPoleL.set(0.55, -0.65, -0.52).normalize();
    pose.elbowPoleR.set(-0.55, -0.65, -0.52).normalize();
    if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
  }
  return { pose, phaseIndex, contraction01: 0.4 + d * 0.55 + wave * 0.05, cycle01 };
}
