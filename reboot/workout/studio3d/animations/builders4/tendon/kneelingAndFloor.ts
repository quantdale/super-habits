import * as THREE from 'three';
import {
  aimArm,
  aimLeg,
  applyBarGrip,
  computeCurvedSpineMid,
  easeInOut,
  positionBandBetween,
  positionBarBetween,
  positionCrossoverCables,
  positionKettlebellAtHand,
  positionLandmineTo,
  type AnimationFrameOutput,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  clampPoseArms,
  makeHalfKneelingBase,
  makeTallKneelingBase,
  mountHeldEquipment,
  transformPoseWorld,
  V_NX,
  V_NZ,
  V_Y,
  V_Z,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  buildOrthoTorsoFrame,
  mountBottomsUpKettlebell,
  mountPostAnchoredBand,
  mountSteelMaceHands,
  placeBandPostAnchor,
  type TendonEvalContext,
} from '@/reboot/workout/studio3d/animations/builders4/tendon/shared';

export type KneelingFloorKind =
  | 'kneeling_true_half_kneel_press_pull'
  | 'kneeling_true_tall_kneel_rotation_mace'
  | 'floor_true_l_sit_v_sit_compression';

function mountKneelingLandmine(eq: TendonEvalContext['eq'], gripPt: THREE.Vector3): void {
  const lm = eq.use('landmine');
  const barFromPivot = new THREE.Vector3(0.02, 0.52, -0.854).normalize();
  const desiredBaseWorld = gripPt.clone().addScaledVector(barFromPivot, -1.58);
  desiredBaseWorld.y = 0.08;
  lm.root.position.set(desiredBaseWorld.x - lm.basePos.x, 0, desiredBaseWorld.z - lm.basePos.z);
  positionLandmineTo(lm, gripPt.clone().sub(lm.root.position));
}

export function evaluateKneelingAndFloor(
  kind: KneelingFloorKind,
  ctx: TendonEvalContext,
): AnimationFrameOutput {
  const { phaseIndex, cycle01, eq, equip, rom, isHold, variant, t, sin, cos, br, d, drive } = ctx;

  // =========================================================================
  // 1. TRUE HALF-KNEELING PRESS / PULL / ROTATION / REHAB PATTERNS
  // =========================================================================
  if (kind === 'kneeling_true_half_kneel_press_pull') {
    eq.floorMat.visible = true;
    const pose = makeHalfKneelingBase(0.03, false);
    const pelY = 0.52 + br * 0.3;
    pose.pelvis.set(0, pelY, -0.04);
    pose.ribcage.set(0, pelY + 0.44, -0.025);
    pose.head.set(0, pelY + 0.64, -0.015);
    pose.footL.set(0.18, 0.024, 0.38);
    pose.footR.set(-0.14, 0.085, -0.46);
    pose.pelvisForward = V_Z.clone();
    pose.pelvisRight = V_NX.clone();

    const isTwoHandEquip =
      equip === 'cable_rope' ||
      equip === 'crossover' ||
      equip === 'dowel' ||
      equip === 'cable_bar' ||
      equip === 'medicine_ball' ||
      equip === 'plate';

    // v=5: Half-Kneeling Kettlebell Windmill (overhead locked right arm + lateral torso hinge touching left palm to floor mat)
    if (variant === 5) {
      const hinge = d;
      const sideLean = hinge * 0.52;
      const fwdLean = 0.04 + hinge * 0.24;
      const twist = -hinge * 0.34;
      pose.ribcage.set(
        Math.sin(sideLean) * 0.44,
        pelY + Math.cos(sideLean) * Math.cos(fwdLean) * 0.44,
        -0.025 + Math.sin(fwdLean) * 0.44,
      );
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pose.pelvis,
        pose.ribcage,
        V_NX,
        twist,
      );
      pose.torsoForward.copy(torsoForward);
      pose.torsoRight.copy(torsoRight);
      pose.head.copy(pose.ribcage).addScaledVector(spineDir, 0.2);
      // Gaze tracks upward toward the overhead kettlebell
      pose.headForward = new THREE.Vector3(-0.28 * hinge, 0.65 * hinge, 0.78).normalize();

      // Right arm stays vertically locked overhead throughout the hinge
      aimArm(
        pose,
        'R',
        new THREE.Vector3(-0.08, 0.99, 0.06).normalize(),
        new THREE.Vector3(-0.08, 0.99, 0.06).normalize(),
      );
      // Left hand glides straight down along inner left leg to touch floorMat at bottom
      pose.handL.set(
        THREE.MathUtils.lerp(0.24, 0.32, hinge),
        THREE.MathUtils.lerp(pelY + 0.14, 0.055, hinge),
        THREE.MathUtils.lerp(0.18, 0.26, hinge),
      );
      pose.elbowPoleL.set(0.68, 0.2, -0.7).normalize();
      pose.handPostureL = hinge > 0.75 ? 'flat' : 'neutral';
      pose.handPalmNormalL = V_Y.clone();

      clampPoseArms(pose);
      if (equip === 'kettlebell_single') {
        mountHeldEquipment(eq, pose, 'kettlebell_single', { activeSide: 'R', kbMode: 'rack' });
      } else if (equip !== 'none') {
        mountHeldEquipment(eq, pose, equip, { activeSide: 'R', grip: 'neutral' });
      }
      return { pose, phaseIndex, contraction01: 0.45 + hinge * 0.5, cycle01 };
    }

    // v=6: Half-Kneeling Kettlebell Halo (canonical bell-up horn grip orbiting cleanly around crown & nape)
    if (variant === 6) {
      const frontFactor = (1 + cos) * 0.5;
      const liftCurve = easeInOut(Math.min(1, (1 - frontFactor) * 1.9));
      const cx = sin * 0.15 * rom;
      const cz = pose.head.z + 0.03 + cos * 0.31 * rom;
      const cy = pelY + 0.45 + 0.5 * liftCurve * rom;
      pose.handL.set(cx + 0.115, cy, cz);
      pose.handR.set(cx - 0.115, cy, cz);
      const poleY = -0.25 + liftCurve * 0.55;
      const poleZ = 0.15 * (1 - frontFactor) - 0.22 * frontFactor;
      pose.elbowPoleL.set(0.9, poleY, poleZ).normalize();
      pose.elbowPoleR.set(-0.9, poleY, poleZ).normalize();
      clampPoseArms(pose);
      const mid = new THREE.Vector3().lerpVectors(pose.handL, pose.handR, 0.5);
      const radialOut = new THREE.Vector3(sin * 0.03, 0.01, cos * 0.03);
      eq.kettlebell.visible = true;
      positionKettlebellAtHand(eq.kettlebell, mid.add(radialOut), new THREE.Vector3(0, -1, 0), V_Z);
      return { pose, phaseIndex, contraction01: 0.5 + (1 - frontFactor) * 0.4, cycle01 };
    }

    // v=7: Half-Kneeling Unilateral 90/90 External Rotation & Rhythmic Stabilization Perturbation
    if (variant === 7) {
      pose.handL.set(0.24, pelY + 0.14, 0.22);
      pose.elbowPoleL.set(0.72, -0.4, -0.56).normalize();

      const erAngle = isHold
        ? 1.15 + Math.sin(t * Math.PI * 10) * 0.08 * rom
        : THREE.MathUtils.lerp(0.12, 1.48, drive * rom);
      const uDir = new THREE.Vector3(-0.985, 0.04, 0.17).normalize();
      const fwdPerp = new THREE.Vector3(0.17, 0, 0.985).normalize();
      const fDir = fwdPerp
        .clone()
        .multiplyScalar(Math.cos(erAngle))
        .addScaledVector(V_Y, Math.sin(erAngle))
        .normalize();
      aimArm(pose, 'R', uDir, fDir);
      clampPoseArms(pose);

      if (equip === 'cable_d') {
        mountHeldEquipment(eq, pose, 'cable_d', {
          activeSide: 'R',
          pulleyY: 0.95,
          pulleyZ: 0.98,
          stackLift: drive,
        });
      } else {
        mountPostAnchoredBand(eq, pose.handR, new THREE.Vector3(-0.38, 0, 0.84), 0.95);
      }
      return { pose, phaseIndex, contraction01: 0.5 + drive * 0.45, cycle01 };
    }

    // v=8: Half-Kneeling Subscapularis Internal Rotation (elbow pinned at ribs, sweeping forearm across belly)
    if (variant === 8) {
      pose.handL.set(0.24, pelY + 0.14, 0.22);
      pose.elbowPoleL.set(0.72, -0.4, -0.56).normalize();

      const irSweep = drive * rom;
      // Upper arm tucked vertically beside ribs; forearm sweeps from open ER (-0.52) across belly (+0.64)
      const yaw = THREE.MathUtils.lerp(-0.52, 0.64, irSweep);
      const uDir = new THREE.Vector3(-0.16, -0.97, 0.16).normalize();
      const fDir = new THREE.Vector3(Math.sin(yaw), 0.04, Math.cos(yaw)).normalize();
      aimArm(pose, 'R', uDir, fDir);
      clampPoseArms(pose);

      if (equip === 'cable_d') {
        // Yaw +98 deg so cable pulls laterally from right side; rotate D-handle 90 deg for vertical neutral fist grip
        transformPoseWorld(pose, 0, 0, 0, Math.PI * 0.56);
        mountHeldEquipment(eq, pose, 'cable_d', {
          activeSide: 'R',
          pulleyY: 0.78,
          pulleyZ: 0.98,
          stackLift: irSweep,
        });
        eq.cableDHandle.rotateZ(Math.PI / 2);
        pose.handGripAxisR = V_Y.clone();
      } else {
        mountPostAnchoredBand(eq, pose.handR, new THREE.Vector3(-0.98, 0, 0.24), 0.82);
      }
      return { pose, phaseIndex, contraction01: 0.45 + irSweep * 0.5, cycle01 };
    }

    // v=9: Half-Kneeling PNF D2 Sword-Draw Flexion (low opposite hip -> high thumb-up overhead Y)
    if (variant === 9) {
      const sweep = drive * rom;
      pose.handL.set(0.25, pelY + 0.12, 0.14);
      pose.elbowPoleL.set(0.76, -0.36, -0.54).normalize();

      // Start cleanly above front-knee height (y > 0.64) and draw diagonally into high overhead Y
      const startDir = new THREE.Vector3(0.46, -0.44, 0.77).normalize();
      const endDir = new THREE.Vector3(-0.62, 0.74, 0.26).normalize();
      const armDir = startDir.clone().lerp(endDir, sweep).normalize();
      aimArm(pose, 'R', armDir, armDir);
      pose.handRollR = THREE.MathUtils.lerp(0.8, -0.6, sweep);
      clampPoseArms(pose);

      if (equip === 'band_floor' || equip === 'band_mid' || equip === 'band_high') {
        // Anchor above knee height on opposite front-left post so band clears thighL/kneeL completely
        mountPostAnchoredBand(eq, pose.handR, new THREE.Vector3(0.66, 0, 0.96), 0.64);
      } else if (equip !== 'none') {
        mountHeldEquipment(eq, pose, equip, { activeSide: 'R', pulleyY: 0.24, grip: 'neutral' });
      }
      return { pose, phaseIndex, contraction01: 0.45 + sweep * 0.5, cycle01 };
    }

    // v=10: Half-Kneeling PNF D1 Cross-Chest Flexion (band_floor) or Diagonal Extension (band_high)
    if (variant === 10) {
      const isExt = equip === 'band_high';
      const sweep = drive * rom;
      pose.handL.set(0.25, pelY + 0.12, 0.14);
      pose.elbowPoleL.set(0.76, -0.36, -0.54).normalize();

      const lowOuter = new THREE.Vector3(-0.66, -0.68, 0.32).normalize();
      const highAcross = new THREE.Vector3(0.42, 0.68, 0.6).normalize();
      const armDir = isExt
        ? highAcross.clone().lerp(lowOuter, sweep).normalize()
        : lowOuter.clone().lerp(highAcross, sweep).normalize();
      aimArm(pose, 'R', armDir, armDir);
      clampPoseArms(pose);

      const postPos = isExt ? new THREE.Vector3(0.58, 0, 0.76) : new THREE.Vector3(-0.78, 0, 0.42);
      mountPostAnchoredBand(eq, pose.handR, postPos, isExt ? 1.72 : 0.24);
      return { pose, phaseIndex, contraction01: 0.45 + sweep * 0.5, cycle01 };
    }

    // v=11: Half-Kneeling Single-Arm Cable Adduction Fly (horizontal sweep across sternum)
    if (variant === 11) {
      const p = drive * rom;
      pose.handL.set(0.24, pelY + 0.14, 0.22);
      pose.elbowPoleL.set(0.72, -0.4, -0.56).normalize();

      // Horizontal single-arm adduction fly arc across chest
      const flyAng = THREE.MathUtils.lerp(-1.05, 0.42, p);
      const uDir = new THREE.Vector3(Math.sin(flyAng), -0.06, Math.cos(flyAng)).normalize();
      const fDir = new THREE.Vector3(
        Math.sin(flyAng + 0.35),
        -0.04,
        Math.cos(flyAng + 0.35),
      ).normalize();
      aimArm(pose, 'R', uDir, fDir);
      clampPoseArms(pose);
      mountHeldEquipment(eq, pose, equip === 'none' ? 'cable_d' : equip, {
        activeSide: 'R',
        pulleyY: 0.94,
        pulleyZ: 0.96,
        stackLift: p,
      });
      return { pose, phaseIndex, contraction01: 0.45 + p * 0.5, cycle01 };
    }

    // v=14: Half-Kneeling Cross-Body Single-Arm Cable Triceps Pushdown
    if (variant === 14) {
      const ext = drive * rom;
      pose.handL.set(0.24, pelY + 0.14, 0.22);
      pose.elbowPoleL.set(0.72, -0.4, -0.56).normalize();

      // Upper arm angled slightly forward/down beside ribs; forearm extends diagonally out-and-down
      const uDir = new THREE.Vector3(-0.32, -0.92, 0.22).normalize();
      const fStart = new THREE.Vector3(0.68, 0.52, 0.52).normalize();
      const fEnd = new THREE.Vector3(-0.34, -0.91, 0.24).normalize();
      const fDir = fStart.clone().lerp(fEnd, ext).normalize();
      aimArm(pose, 'R', uDir, fDir);
      clampPoseArms(pose);
      mountHeldEquipment(eq, pose, equip === 'none' ? 'cable_d' : equip, {
        activeSide: 'R',
        pulleyY: 1.58,
        pulleyZ: 0.94,
        stackLift: ext,
      });
      return { pose, phaseIndex, contraction01: 0.45 + ext * 0.5, cycle01 };
    }

    // v=12: Half-Kneeling Slam-Ball Rainbow Overhead Arc Slam
    if (variant === 12) {
      const arc = d;
      const angle = THREE.MathUtils.lerp(-1.15, 1.15, arc);
      const twist = THREE.MathUtils.lerp(-0.32, 0.32, arc);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pose.pelvis,
        pose.ribcage,
        V_NX,
        twist,
      );
      pose.torsoForward.copy(torsoForward);
      pose.torsoRight.copy(torsoRight);
      pose.headForward = torsoForward.clone();

      // Ball crests high overhead at mid-rep (angle = 0) and slams beside outside hip at ends
      const cx = Math.sin(angle) * 0.34;
      const cy = 0.74 + Math.cos(angle) * 0.7;
      const cz = 0.26 + Math.cos(angle) * 0.1;
      pose.handL.set(cx + 0.17, cy, cz);
      pose.handR.set(cx - 0.17, cy, cz);
      pose.elbowPoleL.set(0.88, -0.35, -0.34).normalize();
      pose.elbowPoleR.set(-0.88, -0.35, -0.34).normalize();
      clampPoseArms(pose);
      mountHeldEquipment(eq, pose, equip === 'none' ? 'medicine_ball' : equip, { grip: 'neutral' });
      return { pose, phaseIndex, contraction01: 0.5 + Math.abs(Math.sin(angle)) * 0.45, cycle01 };
    }

    // v=13: FRC Half-Kneeling Dowel Shoulder Internal Rotation PAILs/RAILs (vertical dowel behind back)
    if (variant === 13) {
      const slide = isHold ? 0.65 + sin * 0.08 : drive;
      // Top left hand reaches over left shoulder behind neck; bottom right hand reaches in IR behind lower back
      pose.handL.set(0.11, pelY + 0.64 + slide * 0.04, -0.18);
      pose.elbowPoleL.set(0.45, 0.85, 0.26).normalize();
      pose.handR.set(-0.08, pelY + 0.08 + slide * 0.08, -0.18);
      pose.elbowPoleR.set(-0.82, -0.38, -0.42).normalize();
      clampPoseArms(pose);

      const dowel = eq.use('mobilityDowel');
      dowel.root.scale.set(0.72, 1, 1);
      positionBarBetween(dowel.root, pose.handR, pose.handL);
      return { pose, phaseIndex, contraction01: 0.72 + Math.abs(sin) * 0.18, cycle01 };
    }

    // v=4: Low-to-High Diagonal Lift (band_mid) OR Low-to-High Upper-Chest Cable Fly (crossover)
    if (variant === 4) {
      const lift = drive * rom;
      if (equip === 'crossover') {
        const hx = THREE.MathUtils.lerp(0.56, 0.11, lift);
        const hy = THREE.MathUtils.lerp(0.66, 1.12, lift);
        const hz = THREE.MathUtils.lerp(0.08, 0.44, lift);
        pose.handL.set(hx, hy, hz);
        pose.handR.set(-hx, hy, hz);
        pose.elbowPoleL.set(0.74, -0.58, -0.34).normalize();
        pose.elbowPoleR.set(-0.74, -0.58, -0.34).normalize();
        clampPoseArms(pose);
        mountHeldEquipment(eq, pose, 'crossover', { pulleyY: 0.28 });
        return { pose, phaseIndex, contraction01: 0.45 + lift * 0.5, cycle01 };
      }
      // Half-kneeling Low-to-High diagonal band lift
      const twist = THREE.MathUtils.lerp(-0.42, 0.44, lift);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pose.pelvis,
        pose.ribcage,
        V_NX,
        twist,
      );
      pose.torsoForward.copy(torsoForward);
      pose.torsoRight.copy(torsoRight);
      pose.headForward = torsoForward.clone();

      const cx = THREE.MathUtils.lerp(-0.26, 0.24, lift);
      const cy = THREE.MathUtils.lerp(0.66, 1.32, lift);
      const cz = THREE.MathUtils.lerp(0.32, 0.34, lift);
      pose.handL.set(cx, cy, cz).addScaledVector(torsoRight, -0.09);
      pose.handR.set(cx, cy, cz).addScaledVector(torsoRight, 0.09);
      pose.elbowPoleL.set(0.84, -0.36, -0.4).normalize();
      pose.elbowPoleR.set(-0.84, -0.36, -0.4).normalize();
      clampPoseArms(pose);
      const ring = placeBandPostAnchor(eq, new THREE.Vector3(-0.48, 0, 0.8), 0.22, pose.handR);
      const band = eq.use('resistanceBand');
      positionBandBetween(band, [pose.handL, ring, pose.handR]);
      return { pose, phaseIndex, contraction01: 0.45 + lift * 0.5, cycle01 };
    }

    // v=1: High-to-Low Diagonal Chop
    if (variant === 1) {
      const chop = d;
      const twist = THREE.MathUtils.lerp(-0.42, 0.46, chop);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pose.pelvis,
        pose.ribcage,
        V_NX,
        twist,
      );
      pose.torsoForward.copy(torsoForward);
      pose.torsoRight.copy(torsoRight);
      pose.headForward = torsoForward.clone();

      const cx = THREE.MathUtils.lerp(-0.24, 0.24, chop);
      const cy = THREE.MathUtils.lerp(1.22, 0.76, chop);
      const cz = THREE.MathUtils.lerp(0.32, 0.36, chop);

      if (isTwoHandEquip || equip === 'band_high' || equip === 'band_mid' || equip === 'none') {
        const halfW = equip === 'dowel' ? 0.24 : equip === 'crossover' ? 0.22 : 0.09;
        pose.handL.set(cx, cy, cz).addScaledVector(torsoRight, -halfW);
        pose.handR.set(cx, cy, cz).addScaledVector(torsoRight, halfW);
        if (equip === 'crossover') {
          pose.elbowPoleL.set(0.35, -0.88, -0.32).normalize();
          pose.elbowPoleR.set(-0.35, -0.88, -0.32).normalize();
        } else {
          pose.elbowPoleL.set(0.84, -0.36, -0.4).normalize();
          pose.elbowPoleR.set(-0.84, -0.36, -0.4).normalize();
        }
      } else {
        pose.handR.set(cx, cy, cz);
        pose.elbowPoleR.set(-0.62, -0.55, -0.55).normalize();
        pose.handL.set(0.25, pelY + 0.14, 0.14);
        pose.elbowPoleL.set(0.75, -0.35, -0.55).normalize();
      }

      clampPoseArms(pose);
      if (equip === 'landmine') {
        mountKneelingLandmine(eq, pose.handR);
      } else if (equip === 'band_high' || equip === 'band_mid') {
        const anchorY = equip === 'band_high' ? 1.92 : 1.05;
        const ring = placeBandPostAnchor(
          eq,
          new THREE.Vector3(-0.48, 0, 0.82),
          anchorY,
          pose.handR,
        );
        const band = eq.use('resistanceBand');
        positionBandBetween(band, [pose.handL, ring, pose.handR]);
      } else if (equip !== 'none') {
        mountHeldEquipment(eq, pose, equip, {
          activeSide: isTwoHandEquip ? 'both' : 'R',
          pulleyY: equip === 'crossover' ? 1.92 : 1.65,
          grip: 'neutral',
          kbMode: 'hang',
        });
      }
      return { pose, phaseIndex, contraction01: 0.45 + chop * 0.5, cycle01 };
    }

    // v=2: Face-Pull to 90/90 ER, Rear-Delt X-Pull, or Unilateral Lateral/Scaption Raise
    if (variant === 2) {
      const lift = drive;
      if (equip === 'crossover') {
        // High-pulley rear-delt crossover X-pull: hands start near midline and sweep wide back
        const hx = THREE.MathUtils.lerp(0.08, 0.56, lift);
        const hy = THREE.MathUtils.lerp(1.18, 0.9, lift);
        const hz = THREE.MathUtils.lerp(0.42, 0.1, lift);
        pose.handL.set(hx, hy, hz);
        pose.handR.set(-hx, hy, hz);
        pose.elbowPoleL.set(0.76, -0.45, -0.46).normalize();
        pose.elbowPoleR.set(-0.76, -0.45, -0.46).normalize();
        clampPoseArms(pose);
        const cross = eq.use('cableCrossover');
        positionCrossoverCables(cross, 1.72, pose.handL, pose.handR);
      } else if (isTwoHandEquip || equip === 'band_high' || equip === 'band_mid') {
        // Half-kneeling face-pull cleanly finishing in 90/90 external rotation (elbows wide, fists high beside temples)
        const hx = THREE.MathUtils.lerp(equip === 'dowel' ? 0.34 : 0.14, 0.39, lift);
        const hy = THREE.MathUtils.lerp(0.96, 1.24, lift);
        const hz = THREE.MathUtils.lerp(0.48, 0.08, lift);
        pose.handL.set(hx, hy, hz);
        pose.handR.set(-hx, hy, hz);
        pose.elbowPoleL.set(0.88, -0.22, -0.42).normalize();
        pose.elbowPoleR.set(-0.88, -0.22, -0.42).normalize();
        clampPoseArms(pose);
        if (equip === 'band_high' || equip === 'band_mid') {
          const ring = placeBandPostAnchor(
            eq,
            new THREE.Vector3(0, 0, 0.86),
            equip === 'band_high' ? 1.55 : 1.18,
            pose.ribcage,
          );
          const band = eq.use('resistanceBand');
          positionBandBetween(band, [pose.handL, ring, pose.handR]);
        } else {
          mountHeldEquipment(eq, pose, equip, { pulleyY: 1.24, grip: 'pronated' });
        }
      } else if (equip === 'none') {
        pose.handL.set(0.08, pelY + 0.38, 0.16);
        pose.elbowPoleL.set(0.75, -0.45, -0.48).normalize();
        const carDir = new THREE.Vector3(
          -0.34 - Math.max(0, -sin) * 0.42,
          -cos * 0.88,
          sin * 0.78,
        ).normalize();
        aimArm(pose, 'R', carDir, carDir);
      } else if (equip === 'landmine') {
        pose.handL.set(0.23, pelY + 0.12, 0.24);
        pose.elbowPoleL.set(0.7, -0.42, -0.58).normalize();
        pose.handR.set(
          THREE.MathUtils.lerp(-0.26, -0.48, lift),
          THREE.MathUtils.lerp(0.92, 1.26, lift),
          THREE.MathUtils.lerp(0.26, 0.3, lift),
        );
        pose.elbowPoleR.set(-0.72, -0.55, -0.42).normalize();
        clampPoseArms(pose);
        mountKneelingLandmine(eq, pose.handR);
      } else {
        // Unilateral cuffed lateral / 30-deg scaption raise
        pose.handL.set(0.22, pelY + 0.1, 0.28);
        pose.elbowPoleL.set(0.65, -0.45, -0.6).normalize();
        const ang = THREE.MathUtils.lerp(0.22, 1.48, lift);
        const isScaption = rom > 0.93;
        const scaptionZ = isScaption ? 0.44 : 0.2;
        const latDir = new THREE.Vector3(
          -Math.sin(ang) * (1 - scaptionZ * 0.2),
          -Math.cos(ang),
          scaptionZ * Math.sin(ang),
        ).normalize();
        aimArm(pose, 'R', latDir, latDir);
        if (isScaption && equip === 'cable_d') {
          // Turn slightly left so the low cable pulls diagonally across-and-down away from forearmR
          transformPoseWorld(pose, 0, 0, 0, Math.PI * 0.42);
        }
        mountHeldEquipment(eq, pose, equip, {
          activeSide: 'R',
          pulleyY: 0.26,
          grip: 'neutral',
          kbMode: 'hang',
        });
      }
      return { pose, phaseIndex, contraction01: 0.45 + lift * 0.5, cycle01 };
    }

    // v=3: Half-Kneeling Overhead Press (TRUE Bottoms-Up Kettlebell when kettlebell_single!)
    if (variant === 3) {
      const press = drive;
      if (isTwoHandEquip) {
        const hw = equip === 'dowel' ? 0.32 : equip === 'crossover' ? 0.24 : 0.18;
        const hz = equip === 'crossover' ? 0.3 : 0.16;
        pose.handL.set(hw, THREE.MathUtils.lerp(0.98, 1.42, press), hz);
        pose.handR.set(-hw, THREE.MathUtils.lerp(0.98, 1.42, press), hz);
        pose.elbowPoleL.set(0.82, -0.46, 0.34).normalize();
        pose.elbowPoleR.set(-0.82, -0.46, 0.34).normalize();
        mountHeldEquipment(eq, pose, equip, { pulleyY: 0.32, grip: 'pronated' });
      } else {
        pose.handL.set(0.24, pelY + 0.14, 0.18);
        pose.elbowPoleL.set(0.74, -0.35, -0.56).normalize();
        const hz =
          equip === 'landmine'
            ? THREE.MathUtils.lerp(0.24, 0.34, press)
            : equip === 'kettlebell_single'
              ? THREE.MathUtils.lerp(0.24, 0.18, press)
              : 0.18;
        const startX = equip === 'kettlebell_single' ? -0.28 : -0.24;
        const startY = equip === 'kettlebell_single' ? 1.0 : 0.98;
        pose.handR.set(
          THREE.MathUtils.lerp(startX, -0.22, press),
          THREE.MathUtils.lerp(startY, 1.46, press),
          hz,
        );
        pose.elbowPoleR.set(-0.62, -0.64, 0.46).normalize();
        clampPoseArms(pose);

        if (equip === 'landmine') {
          mountKneelingLandmine(eq, pose.handR);
        } else if (equip === 'kettlebell_single') {
          mountBottomsUpKettlebell(eq, pose, 'R');
        } else if (equip !== 'none') {
          mountHeldEquipment(eq, pose, equip, {
            activeSide: 'R',
            pulleyY: 0.32,
            grip: 'neutral',
            bandAnchor: new THREE.Vector3(-0.22, 0.06, 0.18),
          });
        }
      }
      return { pose, phaseIndex, contraction01: 0.45 + press * 0.5, cycle01 };
    }

    // v=0: Horizontal Press / High-to-Low Crossover Fly / Bottoms-Up KB Chest Press / Costal Press-Around
    const p = drive;
    if (equip === 'crossover') {
      // High-to-Low Lower-Chest Cable Fly
      const hx = THREE.MathUtils.lerp(0.54, 0.11, p);
      const hy = THREE.MathUtils.lerp(1.14, 0.74, p);
      const hz = THREE.MathUtils.lerp(0.08, 0.44, p);
      pose.handL.set(hx, hy, hz);
      pose.handR.set(-hx, hy, hz);
      pose.elbowPoleL.set(0.78, 0.18, -0.6).normalize();
      pose.elbowPoleR.set(-0.78, 0.18, -0.6).normalize();
      mountHeldEquipment(eq, pose, 'crossover', { pulleyY: 1.56 });
    } else if (isTwoHandEquip) {
      const hw = equip === 'dowel' ? 0.28 : 0.16;
      const hz =
        equip === 'cable_rope' || equip === 'cable_bar'
          ? THREE.MathUtils.lerp(0.48, 0.18, p)
          : THREE.MathUtils.lerp(0.18, 0.48, p);
      pose.handL.set(hw, 0.93, hz);
      pose.handR.set(-hw, 0.93, hz);
      pose.elbowPoleL.set(0.68, -0.48, -0.55).normalize();
      pose.elbowPoleR.set(-0.68, -0.48, -0.55).normalize();
      mountHeldEquipment(eq, pose, equip, { pulleyY: 0.94, grip: 'neutral' });
    } else {
      pose.handL.set(0.23, pelY + 0.1, 0.28);
      pose.elbowPoleL.set(0.68, -0.42, -0.58).normalize();
      const isPull = equip === 'band_high';
      const hz = isPull ? THREE.MathUtils.lerp(0.5, 0.16, p) : THREE.MathUtils.lerp(0.18, 0.5, p);
      // Slight cross-midline costal press-around wrap when cable_d
      const hx = equip === 'cable_d' ? THREE.MathUtils.lerp(-0.26, 0.08, p) : -0.25 + p * 0.04;
      const hy = equip === 'cable_d' ? THREE.MathUtils.lerp(0.98, 0.82, p) : 0.93 + p * 0.03;
      pose.handR.set(hx, hy, hz);
      pose.elbowPoleR.set(-0.64, -0.52, -0.56).normalize();
      clampPoseArms(pose);

      if (equip === 'landmine') {
        mountKneelingLandmine(eq, pose.handR);
      } else if (equip === 'kettlebell_single') {
        // TRUE Bottoms-Up Kettlebell Chest Press!
        mountBottomsUpKettlebell(eq, pose, 'R');
      } else if (equip === 'band_mid') {
        mountPostAnchoredBand(eq, pose.handR, new THREE.Vector3(-0.56, 0, -0.82), 0.88);
      } else if (equip !== 'none') {
        mountHeldEquipment(eq, pose, equip, {
          activeSide: 'R',
          pulleyY: equip === 'band_high' ? 1.55 : 0.94,
          grip: 'neutral',
          kbMode: 'hang',
        });
      }
    }
    return { pose, phaseIndex, contraction01: 0.45 + p * 0.5, cycle01 };
  }

  // =========================================================================
  // 2. TRUE TALL-KNEELING ROTATION / MACE / HALO / MED-BALL / PNF PATTERNS
  // =========================================================================
  if (kind === 'kneeling_true_tall_kneel_rotation_mace') {
    eq.floorMat.visible = true;
    const pose = makeTallKneelingBase(0.02);
    const pelY = 0.53 + br * 0.3;
    pose.pelvis.set(0, pelY, 0);
    pose.ribcage.set(0, pelY + 0.44, 0.01);
    pose.head.set(0, pelY + 0.64, 0.015);
    pose.footL.set(0.16, 0.085, -0.44);
    pose.footR.set(-0.16, 0.085, -0.44);
    pose.pelvisForward = V_Z.clone();
    pose.pelvisRight = V_NX.clone();

    // v=1 (Steel Mace 360 / KB Halo) and v=12 (Dowel Capsule Halo)
    if (variant === 1 || variant === 12) {
      const twist = -sin * 0.14 * rom;
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pose.pelvis,
        pose.ribcage,
        V_NX,
        twist,
      );
      pose.torsoForward.copy(torsoForward);
      pose.torsoRight.copy(torsoRight);

      const frontFactor = (1 + cos) * 0.5;
      // Lift early above skull height before passing head plane (cycle 0.25 / 0.75)
      const liftCurve = easeInOut(Math.min(1, (1 - frontFactor) * 1.9));
      const isKb = equip === 'kettlebell_goblet';
      const isMace = variant === 1 && (equip === 'dowel' || equip === 'none');
      const cx = sin * (isKb ? 0.15 : isMace ? 0.06 : 0.12) * rom;
      const cz = (isKb ? pose.head.z + 0.03 : 0.04) + cos * (isKb ? 0.31 : 0.33) * rom;
      const cy = isKb
        ? pelY + 0.45 + 0.5 * liftCurve * rom
        : pelY + (isMace ? 0.57 : 0.52) + (isMace ? 0.53 : 0.51) * liftCurve * rom;

      if (isMace) {
        // Two-hand stacked vertical mace grip (handL above handR) high above crown so shaft & forearms clear skull
        pose.handL.set(cx + 0.05, cy + 0.075, cz);
        pose.handR.set(cx - 0.05, cy - 0.075, cz);
      } else {
        const halfW = isKb ? 0.115 : 0.2;
        pose.handL.set(cx + halfW, cy + sin * 0.02, cz);
        pose.handR.set(cx - halfW, cy - sin * 0.02, cz);
      }

      // Continuous outward/elevated elbow poles keep elbows & forearms cleanly outside head/shoulders
      const poleY = isKb ? -0.25 + liftCurve * 0.55 : -0.35 + liftCurve * 0.46;
      const poleZ = isKb ? 0.15 * (1 - frontFactor) - 0.22 * frontFactor : -0.32;
      pose.elbowPoleL.set(isKb ? 0.9 : 0.88, poleY, poleZ).normalize();
      pose.elbowPoleR.set(isKb ? -0.9 : -0.88, poleY, poleZ).normalize();
      pose.headForward = V_Z.clone();

      clampPoseArms(pose);
      if (isMace) {
        mountSteelMaceHands(eq, pose, 'R', -0.02);
      } else if (isKb) {
        const mid = new THREE.Vector3().lerpVectors(pose.handL, pose.handR, 0.5);
        const radialOut = new THREE.Vector3(sin * 0.03, 0.01, cos * 0.03);
        eq.kettlebell.visible = true;
        positionKettlebellAtHand(
          eq.kettlebell,
          mid.add(radialOut),
          new THREE.Vector3(0, -1, 0),
          V_Z,
        );
      } else if (equip === 'dowel' || equip === 'none') {
        const dowel = eq.use('mobilityDowel');
        dowel.root.scale.set(0.32, 1.15, 1.15);
        positionBarBetween(dowel.root, pose.handR, pose.handL);
        const barDir = new THREE.Vector3().subVectors(pose.handL, pose.handR).normalize();
        applyBarGrip(pose, 'pronated', barDir);
      } else {
        mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
      }
      return { pose, phaseIndex, contraction01: 0.55 + (1 - frontFactor) * 0.38, cycle01 };
    }

    // v=3: Tall-Kneeling Steel Mace 10-to-2 Shoulder Pendulum (high crown-clearing back-of-head swing)
    if (variant === 3) {
      const sway = sin * rom;
      const frontFactor = (1 + cos) * 0.5;
      const liftCurve = easeInOut(Math.min(1, (1 - frontFactor) * 1.9));
      const cx = sway * 0.07;
      const cy = pelY + 0.58 + 0.53 * liftCurve * rom;
      const cz = 0.05 + cos * 0.32 * rom;

      // Stacked vertical grip angles the steel mace high and back, clearing skull and forearms cleanly
      pose.handL.set(cx + 0.06, cy + 0.075, cz);
      pose.handR.set(cx - 0.06, cy - 0.075, cz);
      pose.elbowPoleL.set(0.88, -0.34 + liftCurve * 0.46, -0.32).normalize();
      pose.elbowPoleR.set(-0.88, -0.34 + liftCurve * 0.46, -0.32).normalize();
      clampPoseArms(pose);
      mountSteelMaceHands(eq, pose, 'R', -0.02);
      return { pose, phaseIndex, contraction01: 0.5 + Math.abs(sway) * 0.42, cycle01 };
    }

    // v=4: Tall-Kneeling Landmine Rainbow Arc (both hands gripping sleeve arcing side-to-side overhead)
    if (variant === 4) {
      const ang = sin * 0.85 * rom;
      const twist = -sin * 0.26 * rom;
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pose.pelvis,
        pose.ribcage,
        V_NX,
        twist,
      );
      pose.torsoForward.copy(torsoForward);
      pose.torsoRight.copy(torsoRight);
      pose.headForward = torsoForward.clone();

      const cx = Math.sin(ang) * 0.42;
      const cy = 0.94 + Math.cos(ang) * 0.42;
      const cz = 0.34;
      pose.handL.set(cx + 0.04, cy + 0.04, cz);
      pose.handR.set(cx - 0.04, cy - 0.04, cz);
      pose.elbowPoleL.set(0.68, -0.58, -0.44).normalize();
      pose.elbowPoleR.set(-0.68, -0.58, -0.44).normalize();
      clampPoseArms(pose);
      mountKneelingLandmine(eq, new THREE.Vector3(cx, cy, cz));
      return { pose, phaseIndex, contraction01: 0.45 + Math.abs(sin) * 0.5, cycle01 };
    }

    // v=5: Tall-Kneeling High-Band Lower-Trap Y-Depression Pull
    if (variant === 5) {
      const pull = drive;
      pose.handL.set(
        THREE.MathUtils.lerp(0.24, 0.48, pull),
        THREE.MathUtils.lerp(1.42, 1.32, pull),
        THREE.MathUtils.lerp(0.46, 0.14, pull),
      );
      pose.handR.set(
        THREE.MathUtils.lerp(-0.24, -0.48, pull),
        THREE.MathUtils.lerp(1.42, 1.32, pull),
        THREE.MathUtils.lerp(0.46, 0.14, pull),
      );
      pose.elbowPoleL.set(0.84, -0.35, -0.42).normalize();
      pose.elbowPoleR.set(-0.84, -0.35, -0.42).normalize();
      pose.shoulderLiftL = -0.025 * pull;
      pose.shoulderLiftR = -0.025 * pull;
      clampPoseArms(pose);
      const ring = placeBandPostAnchor(eq, new THREE.Vector3(0, 0, 1.02), 1.98, pose.ribcage);
      const band = eq.use('resistanceBand');
      positionBandBetween(band, [pose.handL, ring, pose.handR]);
      return { pose, phaseIndex, contraction01: 0.45 + pull * 0.5, cycle01 };
    }

    // v=6 (Med-Ball High-to-Low Wall Chop Throw) and v=7 (Low-to-High Wall Arc Throw)
    if (variant === 6 || variant === 7) {
      const isLowHigh = variant === 7;
      const whip = drive * rom;
      const twist = THREE.MathUtils.lerp(-0.52, 0.48, whip);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pose.pelvis,
        pose.ribcage,
        V_NX,
        twist,
      );
      pose.torsoForward.copy(torsoForward);
      pose.torsoRight.copy(torsoRight);
      pose.headForward = torsoForward.clone();

      const cx = THREE.MathUtils.lerp(-0.28, 0.28, whip);
      const cy = isLowHigh
        ? THREE.MathUtils.lerp(0.7, 1.3, whip)
        : THREE.MathUtils.lerp(1.3, 0.72, whip);
      const cz = 0.35;
      pose.handL.set(cx + 0.17, cy, cz);
      pose.handR.set(cx - 0.17, cy, cz);
      pose.elbowPoleL.set(0.88, -0.4, -0.28).normalize();
      pose.elbowPoleR.set(-0.88, -0.4, -0.28).normalize();
      clampPoseArms(pose);
      mountHeldEquipment(eq, pose, 'medicine_ball', { grip: 'neutral' });
      return { pose, phaseIndex, contraction01: 0.45 + whip * 0.52, cycle01 };
    }

    // v=8: Tall-Kneeling Slam-Ball Rainbow Side-to-Side Slam
    if (variant === 8) {
      const ang = sin * 1.04 * rom;
      const twist = sin * 0.26 * rom;
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pose.pelvis,
        pose.ribcage,
        V_NX,
        twist,
      );
      pose.torsoForward.copy(torsoForward);
      pose.torsoRight.copy(torsoRight);
      pose.headForward = torsoForward.clone();

      const cx = Math.sin(ang) * 0.32;
      const cy = 0.76 + Math.cos(ang) * 0.68;
      const cz = 0.28 + Math.cos(ang) * 0.08;
      pose.handL.set(cx + 0.17, cy, cz);
      pose.handR.set(cx - 0.17, cy, cz);
      pose.elbowPoleL.set(0.88, -0.35, -0.34).normalize();
      pose.elbowPoleR.set(-0.88, -0.35, -0.34).normalize();
      clampPoseArms(pose);
      mountHeldEquipment(eq, pose, 'medicine_ball', { grip: 'neutral' });
      return { pose, phaseIndex, contraction01: 0.48 + Math.abs(sin) * 0.48, cycle01 };
    }

    // v=9: Tall-Kneeling Anti-Sway Med-Ball Figure-Eight Sweep
    if (variant === 9) {
      // Lissajous infinity ∞ curve in front of sternum while torso stays anti-sway square
      const rad = t * Math.PI * 2;
      const cx = Math.sin(rad) * 0.32 * rom;
      const cy = 0.94 + Math.sin(rad * 2) * 0.22 * rom;
      const cz = 0.38;
      const microTwist = -Math.sin(rad) * 0.1;
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pose.pelvis,
        pose.ribcage,
        V_NX,
        microTwist,
      );
      pose.torsoForward.copy(torsoForward);
      pose.torsoRight.copy(torsoRight);

      pose.handL.set(cx + 0.09, cy, cz);
      pose.handR.set(cx - 0.09, cy, cz);
      pose.elbowPoleL.set(0.72, -0.52, -0.45).normalize();
      pose.elbowPoleR.set(-0.72, -0.52, -0.45).normalize();
      clampPoseArms(pose);
      mountHeldEquipment(eq, pose, 'medicine_ball', { grip: 'neutral' });
      return { pose, phaseIndex, contraction01: 0.55 + Math.abs(Math.sin(rad)) * 0.35, cycle01 };
    }

    // v=10: Tall-Kneeling Low-Cable PNF D1 Seatbelt Diagonal Shoulder Flexion
    if (variant === 10) {
      const sweep = drive * rom;
      pose.handL.set(0.24, pelY + 0.14, 0.14);
      pose.elbowPoleL.set(0.74, -0.38, -0.55).normalize();
      const startDir = new THREE.Vector3(-0.62, -0.7, 0.34).normalize();
      const endDir = new THREE.Vector3(0.42, 0.68, 0.6).normalize();
      const armDir = startDir.clone().lerp(endDir, sweep).normalize();
      aimArm(pose, 'R', armDir, armDir);
      clampPoseArms(pose);
      mountHeldEquipment(eq, pose, 'cable_d', {
        activeSide: 'R',
        pulleyY: 0.28,
        pulleyZ: 0.96,
        stackLift: sweep,
      });
      return { pose, phaseIndex, contraction01: 0.45 + sweep * 0.5, cycle01 };
    }

    // v=11: Tall-Kneeling Reverse-Crossover Rear-Delt X-Pull
    if (variant === 11) {
      const pull = drive * rom;
      const hx = THREE.MathUtils.lerp(0.1, 0.56, pull);
      const hy = THREE.MathUtils.lerp(1.06, 0.94, pull);
      const hz = THREE.MathUtils.lerp(0.44, 0.12, pull);
      pose.handL.set(hx, hy, hz);
      pose.handR.set(-hx, hy, hz);
      pose.elbowPoleL.set(0.76, -0.45, -0.46).normalize();
      pose.elbowPoleR.set(-0.76, -0.45, -0.46).normalize();
      clampPoseArms(pose);
      const cross = eq.use('cableCrossover');
      positionCrossoverCables(cross, 1.42, pose.handL, pose.handR);
      return { pose, phaseIndex, contraction01: 0.45 + pull * 0.5, cycle01 };
    }

    // v=2: Tall-Kneeling Thoracic CARs
    if (variant === 2) {
      const twist = sin * 0.54 * rom;
      const flex = cos * 0.12 * rom;
      const lat = sin * 0.045 * rom;
      pose.ribcage.set(lat, pelY + 0.44 * Math.cos(flex), 0.44 * Math.sin(flex));
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pose.pelvis,
        pose.ribcage,
        V_NX,
        twist,
      );
      pose.torsoForward.copy(torsoForward);
      pose.torsoRight.copy(torsoRight);
      pose.head.copy(pose.ribcage).addScaledVector(spineDir, 0.2);
      pose.headForward = torsoForward.clone();

      const chestCenter = pose.ribcage.clone().addScaledVector(torsoForward, 0.19);
      pose.handL.copy(chestCenter).addScaledVector(torsoRight, -0.11);
      pose.handR.copy(chestCenter).addScaledVector(torsoRight, 0.11);
      pose.elbowPoleL.set(0.84, -0.36, 0.38).normalize();
      pose.elbowPoleR.set(-0.84, -0.36, 0.38).normalize();

      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
      else clampPoseArms(pose);
      return { pose, phaseIndex, contraction01: 0.5 + (0.5 - 0.5 * cos) * 0.4, cycle01 };
    }

    // v=0: Horizontal Rotational Cable / Band / Med-Ball Scoop Twist & Anti-Rotation Catch Brake
    const twist = (isHold ? 0.16 + sin * 0.04 : sin * 0.56) * rom;
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pose.pelvis,
      pose.ribcage,
      V_NX,
      twist,
    );
    pose.torsoForward.copy(torsoForward);
    pose.torsoRight.copy(torsoRight);
    pose.headForward = torsoForward.clone();

    const arcCenter = pose.ribcage.clone().addScaledVector(torsoForward, 0.36);
    arcCenter.y = pelY + 0.4;

    if (equip === 'cable_d' || equip === 'dumbbell_single' || equip === 'kettlebell_single') {
      pose.handR.copy(arcCenter);
      pose.handL.set(0.24, pelY + 0.12, 0.08);
      pose.elbowPoleR.set(-0.65, -0.5, -0.55).normalize();
      pose.elbowPoleL.set(0.75, -0.35, -0.55).normalize();
      mountHeldEquipment(eq, pose, equip, {
        activeSide: 'R',
        pulleyY: 0.94,
        grip: 'neutral',
        kbMode: 'rack',
      });
    } else {
      const halfW = equip === 'dowel' ? 0.28 : equip === 'crossover' ? 0.16 : 0.1;
      pose.handL.copy(arcCenter).addScaledVector(torsoRight, -halfW);
      pose.handR.copy(arcCenter).addScaledVector(torsoRight, halfW);
      pose.elbowPoleL.set(0.68, -0.48, -0.55).normalize();
      pose.elbowPoleR.set(-0.68, -0.48, -0.55).normalize();

      if (equip === 'band_mid' || equip === 'band_high') {
        clampPoseArms(pose);
        const ring = placeBandPostAnchor(
          eq,
          new THREE.Vector3(-0.92, 0, 0.34),
          equip === 'band_high' ? 1.55 : 0.94,
          pose.handR,
        );
        const band = eq.use('resistanceBand');
        positionBandBetween(band, [pose.handL, ring, pose.handR]);
      } else if (equip !== 'none') {
        mountHeldEquipment(eq, pose, equip, { pulleyY: 0.94, grip: 'neutral' });
      } else {
        clampPoseArms(pose);
      }
    }
    return { pose, phaseIndex, contraction01: 0.45 + Math.abs(sin) * 0.5, cycle01 };
  }

  // =========================================================================
  // 3. FLOOR TRUE L-SIT / V-SIT / STRADDLE / MANNA / COMPRESSION PATTERNS
  // =========================================================================
  eq.floorMat.visible = true;

  // v=6: Seated Straddle Compression Pulses / Wide-Straddle Pancake Leg Hover (hands CENTER between wide straddle thighs)
  if (variant === 6) {
    const pulse = isHold ? 0.72 + sin * 0.06 : drive;
    const pelvis = new THREE.Vector3(0, 0.128, -0.18);
    const lean = 0.32 + pulse * 0.08;
    const ribcage = new THREE.Vector3(
      0,
      pelvis.y + 0.43 * Math.cos(lean),
      pelvis.z + 0.43 * Math.sin(lean),
    );
    const head = new THREE.Vector3(
      0,
      pelvis.y + 0.625 * Math.cos(lean),
      pelvis.z + 0.625 * Math.sin(lean),
    );
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_NX);

    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.02),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      shoulderLiftL: -0.02,
      shoulderLiftR: -0.02,
      // Hands planted CENTER on floorMat between wide-straddled legs
      handL: new THREE.Vector3(0.11, 0.034, 0.18),
      handR: new THREE.Vector3(-0.11, 0.034, 0.18),
      footL: new THREE.Vector3(0.56, 0.14, 0.52),
      footR: new THREE.Vector3(-0.56, 0.14, 0.52),
      elbowPoleL: new THREE.Vector3(0.42, 0.12, -0.9).normalize(),
      elbowPoleR: new THREE.Vector3(-0.42, 0.12, -0.9).normalize(),
      kneePoleL: new THREE.Vector3(0.35, 0.92, -0.15).normalize(),
      kneePoleR: new THREE.Vector3(-0.35, 0.92, -0.15).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: V_Y.clone(),
      handPalmNormalR: V_Y.clone(),
      handForwardL: V_Z.clone(),
      handForwardR: V_Z.clone(),
    };

    const liftAng = THREE.MathUtils.lerp(0.02, 0.36, pulse);
    const dirL = new THREE.Vector3(0.64, Math.sin(liftAng), 0.76 * Math.cos(liftAng)).normalize();
    const dirR = new THREE.Vector3(-0.64, Math.sin(liftAng), 0.76 * Math.cos(liftAng)).normalize();
    aimLeg(pose, 'L', dirL, dirL, new THREE.Vector3(0.4, 0.45, 0.8).normalize());
    aimLeg(pose, 'R', dirR, dirR, new THREE.Vector3(-0.4, 0.45, 0.8).normalize());
    return { pose, phaseIndex, contraction01: 0.48 + pulse * 0.46, cycle01 };
  }

  // v=5: Floor Manna Prep Pike Slide (fingers pointed BACKWARD, pressing hips dynamically forward-and-up)
  if (variant === 5) {
    const push = drive;
    const pelvis = new THREE.Vector3(
      0,
      THREE.MathUtils.lerp(0.135, 0.29, push),
      THREE.MathUtils.lerp(-0.12, 0.16, push),
    );
    const ribcage = new THREE.Vector3(
      0,
      THREE.MathUtils.lerp(0.54, 0.62, push),
      THREE.MathUtils.lerp(-0.18, -0.12, push),
    );
    const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_NX);
    const head = ribcage.clone().addScaledVector(spineDir, 0.195);

    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.015),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      shoulderLiftL: -0.032 * push,
      shoulderLiftR: -0.032 * push,
      handL: new THREE.Vector3(0.24, 0.034, -0.08),
      handR: new THREE.Vector3(-0.24, 0.034, -0.08),
      footL: new THREE.Vector3(0.1, 0.14, 0.78),
      footR: new THREE.Vector3(-0.1, 0.14, 0.78),
      elbowPoleL: new THREE.Vector3(0.25, 0.06, -0.96).normalize(),
      elbowPoleR: new THREE.Vector3(-0.25, 0.06, -0.96).normalize(),
      kneePoleL: V_Y.clone(),
      kneePoleR: V_Y.clone(),
      headForward: V_Z.clone(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: V_Y.clone(),
      handPalmNormalR: V_Y.clone(),
      // Fingers turned backward for authentic manna shoulder extension mechanics
      handForwardL: V_NZ.clone(),
      handForwardR: V_NZ.clone(),
    };

    const legAng = THREE.MathUtils.lerp(-0.04, 0.42, push);
    const dirL = new THREE.Vector3(0.04, Math.sin(legAng), Math.cos(legAng)).normalize();
    const dirR = new THREE.Vector3(-0.04, Math.sin(legAng), Math.cos(legAng)).normalize();
    aimLeg(pose, 'L', dirL, dirL, new THREE.Vector3(0, 0.42, 0.91).normalize());
    aimLeg(pose, 'R', dirR, dirR, new THREE.Vector3(0, 0.42, 0.91).normalize());
    return { pose, phaseIndex, contraction01: 0.48 + push * 0.48, cycle01 };
  }

  // v=4: Floor One-Foot Assisted L-Sit Lift (right heel grounded on mat, hips + straight left leg dynamically lift)
  if (variant === 4) {
    const lift = drive;
    const pelvis = new THREE.Vector3(0, THREE.MathUtils.lerp(0.128, 0.215, lift), -0.06);
    const ribcage = new THREE.Vector3(0, pelvis.y + 0.41, -0.09);
    const head = new THREE.Vector3(0, pelvis.y + 0.61, -0.075);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_NX);

    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.015),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      shoulderLiftL: -0.032 * lift,
      shoulderLiftR: -0.032 * lift,
      handL: new THREE.Vector3(0.24, 0.034, 0.02),
      handR: new THREE.Vector3(-0.24, 0.034, 0.02),
      footL: new THREE.Vector3(0.1, 0.12 + lift * 0.14, 0.76),
      // Right heel stays lightly grounded on floorMat for one-foot assisted L-sit
      footR: new THREE.Vector3(-0.12, 0.042, 0.74),
      elbowPoleL: new THREE.Vector3(0.25, 0.05, -0.96).normalize(),
      elbowPoleR: new THREE.Vector3(-0.25, 0.05, -0.96).normalize(),
      kneePoleL: V_Y.clone(),
      kneePoleR: V_Y.clone(),
      headForward: V_Z.clone(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: V_Y.clone(),
      handPalmNormalR: V_Y.clone(),
      handForwardL: V_Z.clone(),
      handForwardR: V_Z.clone(),
    };

    const dirL = new THREE.Vector3(0.05, 0.02 + lift * 0.14, 0.99).normalize();
    aimLeg(pose, 'L', dirL, dirL, new THREE.Vector3(0, 0.42, 0.91).normalize());
    return { pose, phaseIndex, contraction01: 0.48 + lift * 0.46, cycle01 };
  }

  // v=3: Floor Straddle L-Sit Compression Hold (wide V-straddle legs, torso pitched slightly forward over hands between thighs)
  if (variant === 3) {
    const pelvis = new THREE.Vector3(0, 0.195 + br * 0.4, -0.09);
    const ribcage = new THREE.Vector3(0, 0.57 + br * 0.4, 0.08);
    const head = new THREE.Vector3(0, 0.76 + br * 0.4, 0.13);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_NX);

    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.015),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      shoulderLiftL: -0.035,
      shoulderLiftR: -0.035,
      // Hands planted cleanly forward BETWEEN the wide-straddled thighs directly under pitched shoulders
      handL: new THREE.Vector3(0.085, 0.034, 0.17),
      handR: new THREE.Vector3(-0.085, 0.034, 0.17),
      footL: new THREE.Vector3(0.68, 0.22, 0.38),
      footR: new THREE.Vector3(-0.68, 0.22, 0.38),
      elbowPoleL: new THREE.Vector3(0.18, 0.06, -0.98).normalize(),
      elbowPoleR: new THREE.Vector3(-0.18, 0.06, -0.98).normalize(),
      kneePoleL: new THREE.Vector3(0.32, 0.94, 0).normalize(),
      kneePoleR: new THREE.Vector3(-0.32, 0.94, 0).normalize(),
      headForward: V_Z.clone(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: V_Y.clone(),
      handPalmNormalR: V_Y.clone(),
      handForwardL: V_Z.clone(),
      handForwardR: V_Z.clone(),
    };

    const dirL = new THREE.Vector3(0.86, 0.1 + sin * 0.014 * rom, 0.5).normalize();
    const dirR = new THREE.Vector3(-0.86, 0.1 + sin * 0.014 * rom, 0.5).normalize();
    aimLeg(pose, 'L', dirL, dirL, new THREE.Vector3(0.4, 0.42, 0.82).normalize());
    aimLeg(pose, 'R', dirR, dirR, new THREE.Vector3(-0.4, 0.42, 0.82).normalize());
    return { pose, phaseIndex, contraction01: 0.86 + Math.abs(sin) * 0.1, cycle01 };
  }

  // v=2: Seated Pike Compression Pulses / Hands-Past-Knees Pike Hold
  if (variant === 2) {
    const pulse = isHold ? 0.78 + sin * 0.05 : drive;
    const pelvis = new THREE.Vector3(0, 0.128, -0.18);
    const lean = 0.26 + pulse * 0.08;
    const ribcage = new THREE.Vector3(
      0,
      pelvis.y + 0.43 * Math.cos(lean),
      pelvis.z + 0.43 * Math.sin(lean),
    );
    const head = new THREE.Vector3(
      0,
      pelvis.y + 0.625 * Math.cos(lean),
      pelvis.z + 0.625 * Math.sin(lean),
    );
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_NX);

    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.02),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      shoulderLiftL: -0.02,
      shoulderLiftR: -0.02,
      handL: new THREE.Vector3(0.25, 0.034, isHold ? 0.18 : 0.1),
      handR: new THREE.Vector3(-0.25, 0.034, isHold ? 0.18 : 0.1),
      footL: new THREE.Vector3(0.11, 0.14, 0.64),
      footR: new THREE.Vector3(-0.11, 0.14, 0.64),
      elbowPoleL: new THREE.Vector3(0.42, 0.12, -0.9).normalize(),
      elbowPoleR: new THREE.Vector3(-0.42, 0.12, -0.9).normalize(),
      kneePoleL: new THREE.Vector3(0.05, 0.98, -0.15).normalize(),
      kneePoleR: new THREE.Vector3(-0.05, 0.98, -0.15).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: V_Y.clone(),
      handPalmNormalR: V_Y.clone(),
      handForwardL: V_Z.clone(),
      handForwardR: V_Z.clone(),
    };

    const liftAng = THREE.MathUtils.lerp(0.02, 0.42, pulse);
    const dirL = new THREE.Vector3(0.05, Math.sin(liftAng), Math.cos(liftAng)).normalize();
    const dirR = new THREE.Vector3(-0.05, Math.sin(liftAng), Math.cos(liftAng)).normalize();
    const toeDir = new THREE.Vector3(0, 0.45, 0.89).normalize();
    aimLeg(pose, 'L', dirL, dirL, toeDir);
    aimLeg(pose, 'R', dirR, dirR, toeDir);
    return { pose, phaseIndex, contraction01: 0.45 + pulse * 0.5, cycle01 };
  }

  // v=1: Floor High V-Sit Hold
  if (variant === 1) {
    const pelvis = new THREE.Vector3(0, 0.195 + br * 0.4, 0.04);
    const ribcage = new THREE.Vector3(0, 0.562 + br * 0.4, -0.155);
    const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_NX);
    const head = ribcage.clone().addScaledVector(spineDir, 0.195);

    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.015),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      shoulderLiftL: -0.035,
      shoulderLiftR: -0.035,
      handL: new THREE.Vector3(0.24, 0.034, 0.01),
      handR: new THREE.Vector3(-0.24, 0.034, 0.01),
      footL: new THREE.Vector3(0.11, 0.78, 0.56),
      footR: new THREE.Vector3(-0.11, 0.78, 0.56),
      elbowPoleL: new THREE.Vector3(0.25, 0.05, -0.96).normalize(),
      elbowPoleR: new THREE.Vector3(-0.25, 0.05, -0.96).normalize(),
      kneePoleL: new THREE.Vector3(0.06, 0.85, -0.52).normalize(),
      kneePoleR: new THREE.Vector3(-0.06, 0.85, -0.52).normalize(),
      headForward: V_Z.clone(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: V_Y.clone(),
      handPalmNormalR: V_Y.clone(),
      handForwardL: V_Z.clone(),
      handForwardR: V_Z.clone(),
    };

    const vAng = 0.76 + sin * 0.02 * rom;
    const dirL = new THREE.Vector3(0.05, Math.sin(vAng), Math.cos(vAng)).normalize();
    const dirR = new THREE.Vector3(-0.05, Math.sin(vAng), Math.cos(vAng)).normalize();
    const toeDir = new THREE.Vector3(0, 0.88, 0.47).normalize();
    aimLeg(pose, 'L', dirL, dirL, toeDir);
    aimLeg(pose, 'R', dirR, dirR, toeDir);
    return { pose, phaseIndex, contraction01: 0.86 + Math.abs(sin) * 0.1, cycle01 };
  }

  // v=0: Floor Full L-Sit Hold
  const pelvis = new THREE.Vector3(0, 0.188 + br * 0.4, -0.05);
  const ribcage = new THREE.Vector3(0, 0.596 + br * 0.4, -0.08);
  const head = new THREE.Vector3(0, 0.794 + br * 0.4, -0.065);
  const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_NX);

  const pose: RigPose = {
    pelvis,
    spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.015),
    ribcage,
    head,
    torsoForward,
    torsoRight,
    shoulderLiftL: -0.035,
    shoulderLiftR: -0.035,
    handL: new THREE.Vector3(0.24, 0.034, 0.02),
    handR: new THREE.Vector3(-0.24, 0.034, 0.02),
    footL: new THREE.Vector3(0.09, 0.2, 0.78),
    footR: new THREE.Vector3(-0.09, 0.2, 0.78),
    elbowPoleL: new THREE.Vector3(0.25, 0.05, -0.96).normalize(),
    elbowPoleR: new THREE.Vector3(-0.25, 0.05, -0.96).normalize(),
    kneePoleL: V_Y.clone(),
    kneePoleR: V_Y.clone(),
    headForward: V_Z.clone(),
    handPostureL: 'flat',
    handPostureR: 'flat',
    handPalmNormalL: V_Y.clone(),
    handPalmNormalR: V_Y.clone(),
    handForwardL: V_Z.clone(),
    handForwardR: V_Z.clone(),
  };

  const lDirL = new THREE.Vector3(0.04, 0.04 + sin * 0.014 * rom, 0.998).normalize();
  const lDirR = new THREE.Vector3(-0.04, 0.04 + sin * 0.014 * rom, 0.998).normalize();
  const toeDir = new THREE.Vector3(0, 0.38, 0.92).normalize();
  aimLeg(pose, 'L', lDirL, lDirL, toeDir);
  aimLeg(pose, 'R', lDirR, lDirR, toeDir);
  return { pose, phaseIndex, contraction01: 0.84 + Math.abs(sin) * 0.1, cycle01 };
}
