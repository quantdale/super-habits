import * as THREE from 'three';
import {
  aimArm,
  keyframes,
  makeStandingBase,
  syncDualDumbbellsToGrip,
  syncDumbbellToGrip,
  type AnimationFrameOutput,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  clampPoseArms,
  mountHeldEquipment,
  transformPoseWorld,
  V_NX,
  V_X,
  V_Y,
} from '@/reboot/workout/studio3d/animations/builders/common';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  buildOrthoTorsoFrame,
  mountPostAnchoredBand,
  type TendonEvalContext,
} from '@/reboot/workout/studio3d/animations/builders4/tendon/shared';

export type ShoulderCuffKind =
  | 'tendon_90_90_cuff_er_catch'
  | 'tendon_side_lying_sleeper_stretch'
  | 'tendon_side_lying_powell_er'
  | 'tendon_serratus_foam_wall_slide'
  | 'tendon_prone_incline_ytwl_cuff';

export function evaluateShoulderCuffTendon(
  kind: ShoulderCuffKind,
  ctx: TendonEvalContext,
): AnimationFrameOutput {
  const { depth, phaseIndex, cycle01, eq, equip, rom, isHold, variant, t, sin, br, d, drive } = ctx;

  if (kind === 'tendon_90_90_cuff_er_catch') {
    // variant === 3: Overhead Y banded rhythmic stabilization perturbation hold
    if (variant === 3) {
      const pose = makeStandingBase(0.87 + br * 0.3, 0.04, 0.17);
      pose.footL.set(0.17, 0.004, 0.12);
      pose.footR.set(-0.17, 0.004, -0.1);
      pose.handL.set(0.24, 0.94, 0.08);
      pose.elbowPoleL.set(0.76, -0.35, -0.54).normalize();

      const oscX = Math.sin(t * Math.PI * 12) * 0.045 * rom;
      const oscZ = Math.cos(t * Math.PI * 8) * 0.035 * rom;
      const yDir = new THREE.Vector3(-0.36 + oscX, 0.91, 0.22 + oscZ).normalize();
      aimArm(pose, 'R', yDir, yDir);
      clampPoseArms(pose);

      mountPostAnchoredBand(eq, pose.handR, new THREE.Vector3(-0.38, 0, 0.82), 1.65);
      return { pose, phaseIndex, contraction01: 0.78 + Math.abs(sin) * 0.14, cycle01 };
    }

    // variant === 4: Throwing / Tennis Serve / Volleyball Spike follow-through eccentric rear-cuff deceleration arc
    if (variant === 4) {
      const decel = d; // 0 = high trophy/cocked reach, 1 = decelerated forward-across lead thigh
      const pose = makeStandingBase(0.85 + br * 0.3, 0.05 + decel * 0.06, 0.17);
      pose.footL.set(0.19, 0.004, 0.22);
      pose.footR.set(-0.19, 0.004, -0.2);

      // Athletic torso follow-through rotation from open cocking (-0.28) to cross-body finish (+0.26)
      const twist = THREE.MathUtils.lerp(-0.28, 0.26, decel);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pose.pelvis,
        pose.ribcage,
        V_NX,
        twist,
      );
      pose.torsoForward.copy(torsoForward);
      pose.torsoRight.copy(torsoRight);
      pose.headForward = new THREE.Vector3(0, -0.04, 1).normalize();

      // Non-working left arm counter-balances into ribs
      pose.handL.set(0.28 + decel * 0.06, 1.04 - decel * 0.06, 0.14 - decel * 0.14);
      pose.elbowPoleL.set(0.84, -0.35, -0.42).normalize();

      // Throwing right arm decelerates from high trophy reach down-and-forward clear of the torso
      const hx = THREE.MathUtils.lerp(-0.46, -0.04, decel);
      const hy = THREE.MathUtils.lerp(1.66, 0.92, decel);
      const hz = THREE.MathUtils.lerp(0.22, 0.5, decel);
      pose.handR.set(hx, hy, hz);
      pose.elbowPoleR
        .set(
          THREE.MathUtils.lerp(-0.78, -0.68, decel),
          THREE.MathUtils.lerp(0.26, -0.44, decel),
          THREE.MathUtils.lerp(-0.56, 0.58, decel),
        )
        .normalize();

      clampPoseArms(pose);
      if (equip === 'cable_d') {
        // Yaw athlete angled sideways-right so high pulley pulls cleanly above & outside the throwing shoulder
        transformPoseWorld(pose, 0, 0, 0, -Math.PI * 0.42);
        mountHeldEquipment(eq, pose, 'cable_d', {
          activeSide: 'R',
          pulleyY: 2.02,
          pulleyZ: 0.98,
          stackLift: decel,
        });
      } else {
        // Lateral-rear bandPost keeps the band line 100% clear of the chest/shoulder and visible inside the 3/4 frame
        const postY = equip === 'band_high' ? 1.88 : 1.32;
        mountPostAnchoredBand(eq, pose.handR, new THREE.Vector3(-0.82, 0, 0.24), postY);
      }
      return { pose, phaseIndex, contraction01: 0.45 + decel * 0.5, cycle01 };
    }

    const workingSide: 'L' | 'R' = variant === 1 ? 'L' : 'R';
    const isHorizontalIso = variant === 2;
    const s = workingSide === 'L' ? 1 : -1;
    const pose = makeStandingBase(0.86 + br * 0.3, 0.05, 0.17);
    pose.footL.set(0.17, 0.004, workingSide === 'R' ? 0.14 : -0.1);
    pose.footR.set(-0.17, 0.004, workingSide === 'R' ? -0.1 : 0.14);

    if (workingSide === 'R') {
      pose.handL.set(0.24, 0.94, 0.08);
      pose.elbowPoleL.set(0.76, -0.35, -0.54).normalize();
    } else {
      pose.handR.set(-0.24, 0.94, 0.08);
      pose.elbowPoleR.set(-0.76, -0.35, -0.54).normalize();
    }

    let erAngle: number;
    if (isHold) {
      if (isHorizontalIso) {
        // Horizontal catch iso or rapid rhythmic perturbation pulse
        const perturb = rom > 1.05 ? Math.sin(t * Math.PI * 10) * 0.11 : sin * 0.04;
        erAngle = 0.24 + perturb;
      } else {
        // Mid-high 90/90 isometric ER hold (~58 deg)
        erAngle = (0.98 + sin * 0.05) * rom;
      }
    } else {
      erAngle = THREE.MathUtils.lerp(1.5, 0.08, depth * rom);
    }

    const uDir = new THREE.Vector3(s * 0.985, 0.03, 0.17).normalize();
    const fwdPerp = new THREE.Vector3(-0.17 * s, 0, 0.985).normalize();
    const fDir = fwdPerp
      .clone()
      .multiplyScalar(Math.cos(erAngle))
      .addScaledVector(V_Y, Math.sin(erAngle))
      .normalize();
    aimArm(pose, workingSide, uDir, fDir);

    clampPoseArms(pose);
    if (equip === 'band_mid' || equip === 'band_high' || equip === 'band_floor') {
      const hand = workingSide === 'L' ? pose.handL : pose.handR;
      const postY = equip === 'band_high' ? 1.85 : equip === 'band_floor' ? 0.22 : 1.26;
      mountPostAnchoredBand(eq, hand, new THREE.Vector3(s * 0.34, 0, 0.68), postY);
    } else if (equip === 'cable_d') {
      mountHeldEquipment(eq, pose, 'cable_d', {
        activeSide: workingSide,
        pulleyY: 1.26,
        pulleyZ: 0.98,
        stackLift: drive,
      });
    } else if (equip === 'dumbbell_single' || equip === 'dumbbells') {
      const thumbIn = uDir.clone().negate();
      if (equip === 'dumbbells') {
        eq.dumbbellL.visible = true;
        eq.dumbbellR.visible = true;
        syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, thumbIn, thumbIn);
      } else {
        const db = workingSide === 'L' ? eq.dumbbellL : eq.dumbbellR;
        db.visible = true;
        syncDumbbellToGrip(pose, workingSide, db, thumbIn);
      }
    } else if (equip !== 'none') {
      mountHeldEquipment(eq, pose, equip, { activeSide: workingSide, grip: 'pronated' });
    }
    return {
      pose,
      phaseIndex,
      contraction01: isHold ? 0.78 + Math.abs(sin) * 0.12 : 0.45 + drive * 0.5,
      cycle01,
    };
  }

  if (kind === 'tendon_side_lying_sleeper_stretch') {
    // True bodyweight side-lying sleeper stretch on floorMat, rolled back ~20 deg off shoulder point
    eq.floorMat.visible = true;
    eq.dumbbellL.visible = false;
    eq.dumbbellR.visible = false;

    const stretch = isHold
      ? (0.72 + sin * 0.06) * rom
      : keyframes(t, [
          [0, 0.2],
          [0.35, 0.85],
          [0.55, 0.75], // subtle PNF upward pushback
          [0.8, 0.96], // deeper IR release
          [1, 0.2],
        ]) * rom;

    const pelvis = new THREE.Vector3(-0.04, 0.225, 0.14);
    const ribcage = new THREE.Vector3(-0.04, 0.275, -0.3);
    const head = new THREE.Vector3(-0.02, 0.31, -0.5);

    // Rolled back ~20 deg so scapula lies flat and anterior shoulder stays clear
    const rollRad = 0.34;
    const torsoForward = new THREE.Vector3(Math.cos(rollRad), Math.sin(rollRad), 0).normalize();
    const torsoRight = new THREE.Vector3(Math.sin(rollRad), -Math.cos(rollRad), 0).normalize();

    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(0.24, 0.36, -0.24),
      handR: new THREE.Vector3(0.24, 0.34, -0.24),
      footL: new THREE.Vector3(0.12, 0.19, 0.58),
      footR: new THREE.Vector3(0.12, 0.09, 0.58),
      elbowPoleL: new THREE.Vector3(0.2, 0.72, -0.66).normalize(),
      elbowPoleR: new THREE.Vector3(0.2, -0.2, -0.96).normalize(),
      kneePoleL: new THREE.Vector3(0.95, 0.1, 0.29).normalize(),
      kneePoleR: new THREE.Vector3(0.95, -0.06, 0.3).normalize(),
      headForward: new THREE.Vector3(0.88, 0.2, 0.43).normalize(),
      handPostureL: 'flat',
      handPostureR: 'neutral',
    };

    const irAngle = stretch * 0.96;
    const uDirR = new THREE.Vector3(0.99, 0.04, 0.12).normalize();
    const fDirR = new THREE.Vector3(-0.1, Math.cos(irAngle), Math.sin(irAngle)).normalize();
    aimArm(pose, 'R', uDirR, fDirR);

    const solvedR = solveArm(pose, 'R');
    const guideOffset = new THREE.Vector3(
      0.015,
      0.038 * Math.cos(irAngle * 0.6),
      -0.02 - 0.025 * Math.sin(irAngle),
    );
    pose.handL.copy(solvedR.hand).add(guideOffset);
    pose.elbowPoleL.set(-0.15, 0.78, -0.6).normalize();
    pose.handPalmNormalL = new THREE.Vector3(0, -Math.sin(irAngle), -Math.cos(irAngle)).normalize();
    pose.handForwardL = V_X.clone();

    return { pose, phaseIndex, contraction01: 0.4 + stretch * 0.5, cycle01 };
  }

  if (kind === 'tendon_side_lying_powell_er') {
    eq.floorMat.visible = true;
    const lift = drive;
    const pelvis = new THREE.Vector3(-0.02, 0.235, 0.14);
    const ribcage = new THREE.Vector3(-0.02, 0.345, -0.3);
    const head = new THREE.Vector3(0, 0.395, -0.5);

    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward: V_X.clone(),
      torsoRight: new THREE.Vector3(0, -1, 0),
      handL: new THREE.Vector3(0.24, 0.64, -0.1),
      handR: new THREE.Vector3(0.28, 0.055, -0.34),
      footL: new THREE.Vector3(0.11, 0.19, 0.6),
      footR: new THREE.Vector3(0.11, 0.088, 0.6),
      elbowPoleL: new THREE.Vector3(-0.25, 0.35, 0.9).normalize(),
      elbowPoleR: new THREE.Vector3(-0.12, 0.18, -0.97).normalize(),
      kneePoleL: new THREE.Vector3(0.95, 0.1, 0.29).normalize(),
      kneePoleR: new THREE.Vector3(0.95, -0.06, 0.3).normalize(),
      handPostureR: 'flat',
      handPalmNormalR: V_Y.clone(),
      handForwardR: V_X.clone(),
    };

    const thumbHeadward = new THREE.Vector3(0, 0, -1);
    if (variant === 1) {
      const powellAng = THREE.MathUtils.lerp(0.14, 1.46, lift);
      const armDir = new THREE.Vector3(Math.cos(powellAng), Math.sin(powellAng), -0.06).normalize();
      aimArm(pose, 'L', armDir, armDir);
    } else {
      const uDirL = new THREE.Vector3(0.06, 0.24, 0.968).normalize();
      const erAng = THREE.MathUtils.lerp(-0.28, 1.14, lift);
      const fDirL = new THREE.Vector3(Math.cos(erAng), Math.sin(erAng), -0.08).normalize();
      aimArm(pose, 'L', uDirL, fDirL);
    }

    clampPoseArms(pose);
    if (equip === 'dumbbell_single' || equip === 'dumbbells') {
      eq.dumbbellL.visible = true;
      syncDumbbellToGrip(pose, 'L', eq.dumbbellL, thumbHeadward);
    } else if (equip !== 'none') {
      mountHeldEquipment(eq, pose, equip, { activeSide: 'L', grip: 'neutral' });
    }
    return { pose, phaseIndex, contraction01: 0.45 + lift * 0.5, cycle01 };
  }

  if (kind === 'tendon_serratus_foam_wall_slide') {
    eq.use('studioWall');
    const roller = eq.use('foamRoller');
    const hasLiftOff = variant === 1;

    // For lift-off variant: roll up (0..0.38), pause top (0.38..0.48), lift forearms off roller (0.48..0.72), return & glide down (0.72..1.0)
    const slide = hasLiftOff
      ? keyframes(t, [
          [0, 0],
          [0.36, 1],
          [0.72, 1],
          [1, 0],
        ]) * rom
      : d;
    const liftOff = hasLiftOff
      ? keyframes(t, [
          [0, 0],
          [0.44, 0],
          [0.56, 1],
          [0.66, 1],
          [0.74, 0],
          [1, 0],
        ])
      : 0;

    const pose = makeStandingBase(0.87 + br * 0.3, 0.04, 0.16);
    pose.pelvis.z = -0.15;
    pose.ribcage.z = -0.13;
    pose.head.z = -0.13;
    pose.footL.set(0.15, 0.004, -0.09);
    pose.footR.set(-0.15, 0.004, -0.22);

    pose.shoulderProtractL = 0.018 + slide * 0.026 - liftOff * 0.032;
    pose.shoulderProtractR = 0.018 + slide * 0.026 - liftOff * 0.032;
    pose.shoulderLiftL = slide * 0.028;
    pose.shoulderLiftR = slide * 0.028;

    const handY = THREE.MathUtils.lerp(1.27, 1.56, slide);
    const handX = THREE.MathUtils.lerp(0.17, 0.22, slide);
    // Pulling back locally (-Z) lifts hands away from the rear wall (+Z after yaw Math.PI)
    const handZ = 0.195 - liftOff * 0.1;
    pose.handL.set(handX, handY, handZ);
    pose.handR.set(-handX, handY, handZ);
    pose.elbowPoleL.set(0.18, -0.92, -0.34).normalize();
    pose.elbowPoleR.set(-0.18, -0.92, -0.34).normalize();
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    pose.handPalmNormalL = new THREE.Vector3(-1, 0, 0);
    pose.handPalmNormalR = new THREE.Vector3(1, 0, 0);
    pose.handForwardL = V_Y.clone();
    pose.handForwardR = V_Y.clone();

    transformPoseWorld(pose, 0, 0, 0, Math.PI);

    roller.root.position.set(0, handY - 0.05, -0.313);
    roller.root.rotation.x = slide * 2.2;

    if (equip !== 'none') {
      mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
    }
    return { pose, phaseIndex, contraction01: 0.45 + slide * 0.42 + liftOff * 0.13, cycle01 };
  }

  // 'tendon_prone_incline_ytwl_cuff'
  eq.inclineBench.visible = true;
  const lift = drive;

  const pelvis = new THREE.Vector3(0, 0.665, 0.125);
  const ribcage = new THREE.Vector3(0, 0.94, -0.2);
  const head = new THREE.Vector3(0, 1.09, -0.34);
  const torsoForward = new THREE.Vector3(0, -0.76, -0.65).normalize();
  const torsoRight = V_X.clone();

  const pose: RigPose = {
    pelvis,
    ribcage,
    head,
    torsoForward,
    torsoRight,
    shoulderProtractL: 0.02 * (1 - lift) - 0.025 * lift,
    shoulderProtractR: 0.02 * (1 - lift) - 0.025 * lift,
    handL: new THREE.Vector3(-0.3, 0.44, -0.24),
    handR: new THREE.Vector3(0.3, 0.44, -0.24),
    footL: new THREE.Vector3(-0.42, 0.045, 0.56),
    footR: new THREE.Vector3(0.42, 0.045, 0.56),
    footForwardL: new THREE.Vector3(-0.18, -0.32, -0.93).normalize(),
    footForwardR: new THREE.Vector3(0.18, -0.32, -0.93).normalize(),
    elbowPoleL: new THREE.Vector3(-0.65, 0.35, 0.67).normalize(),
    elbowPoleR: new THREE.Vector3(0.65, 0.35, 0.67).normalize(),
    kneePoleL: new THREE.Vector3(-0.48, -0.64, -0.6).normalize(),
    kneePoleR: new THREE.Vector3(0.48, -0.64, -0.6).normalize(),
    headForward: torsoForward.clone(),
  };

  const downL = new THREE.Vector3(-0.16, -0.97, -0.14).normalize();
  const downR = new THREE.Vector3(0.16, -0.97, -0.14).normalize();

  if (variant === 1) {
    // Prone Incline T-Raise
    const topL = new THREE.Vector3(-0.96, 0.24, -0.14).normalize();
    const topR = new THREE.Vector3(0.96, 0.24, -0.14).normalize();
    const dirL = downL.clone().lerp(topL, lift).normalize();
    const dirR = downR.clone().lerp(topR, lift).normalize();
    aimArm(pose, 'L', dirL, dirL);
    aimArm(pose, 'R', dirR, dirR);
  } else if (variant >= 2) {
    // Prone Incline W / Cuban-L External Rotation
    const uTopL = new THREE.Vector3(-0.94, 0.24, 0.22).normalize();
    const uTopR = new THREE.Vector3(0.94, 0.24, 0.22).normalize();
    const fTopL = new THREE.Vector3(-0.22, 0.72, -0.66).normalize();
    const fTopR = new THREE.Vector3(0.22, 0.72, -0.66).normalize();
    const uL = downL.clone().lerp(uTopL, lift).normalize();
    const uR = downR.clone().lerp(uTopR, lift).normalize();
    const fL = downL.clone().lerp(fTopL, lift).normalize();
    const fR = downR.clone().lerp(fTopR, lift).normalize();
    aimArm(pose, 'L', uL, fL);
    aimArm(pose, 'R', uR, fR);
  } else {
    // Prone Incline Y-Raise (variant === 0)
    const topL = new THREE.Vector3(-0.56, 0.62, -0.55).normalize();
    const topR = new THREE.Vector3(0.56, 0.62, -0.55).normalize();
    const dirL = downL.clone().lerp(topL, lift).normalize();
    const dirR = downR.clone().lerp(topR, lift).normalize();
    aimArm(pose, 'L', dirL, dirL);
    aimArm(pose, 'R', dirR, dirR);
  }

  clampPoseArms(pose);
  if (equip === 'dumbbells') {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const thumbUp = new THREE.Vector3(0, 0.76, 0.65).normalize();
    const thumbL = variant >= 2 ? new THREE.Vector3(1, 0, 0) : thumbUp;
    const thumbR = variant >= 2 ? new THREE.Vector3(-1, 0, 0) : thumbUp;
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, thumbL, thumbR);
  } else if (equip !== 'none') {
    mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
  }
  return { pose, phaseIndex, contraction01: 0.4 + lift * 0.55, cycle01 };
}
