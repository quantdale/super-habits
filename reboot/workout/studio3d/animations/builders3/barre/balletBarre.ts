import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  aimLeg,
  computeCurvedSpineMid,
  makeStandingBase,
  swingPhase,
  type AnimationFrameOutput,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import { showTurfTrack } from '@/reboot/workout/studio3d/animations/builders/common';
import {
  finishBarreFrame,
  fourier4,
  mountFrontBarre,
  mountSideBarre,
  restLeftHandOnSideBarre,
  type BarreFrameTiming,
} from '@/reboot/workout/studio3d/animations/builders3/barre/kit';
import type { BarreDanceTaiChiSpec } from '@/reboot/workout/studio3d/animations/builders3/barre/types';

export function evaluateBalletBarre(
  spec: BarreDanceTaiChiSpec,
  timing: BarreFrameTiming,
  eq: EquipmentSet,
): AnimationFrameOutput | null {
  const {
    kind,
    equip = 'none',
    isHold = false,
    useBarre = false,
    variant = 0,
    subStyle = 'default',
  } = spec;
  const { t, rad, sin, cos, sin2, cos2, wave, pulse2, romClamped, d, br, phaseIndex, cycle01 } =
    timing;

  const finish = (
    pose: RigPose,
    contraction01: number,
    outPhase: 0 | 1 | 2 | 3 = phaseIndex,
    activeSide: 'L' | 'R' = 'R',
  ) => finishBarreFrame(eq, equip, pose, contraction01, outPhase, cycle01, activeSide);

  if (kind === 'barre_first_plie') {
    eq.floorMat.visible = true;
    const onBarre = useBarre || variant === 1;
    if (onBarre) mountSideBarre(eq);

    const isReleveDiamond =
      subStyle === 'releve_diamond' ||
      (variant === 1 && useBarre && (spec.rom ?? 1) >= 0.88 && (spec.rom ?? 1) <= 1.02);
    const releve = isReleveDiamond ? 0.062 : 0;
    const sink = 0.21 * d;
    const pose = makeStandingBase(0.86 + releve * 0.78 - sink, 0.01, 0.09);
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.022);
    pose.footL.set(0.092, 0.004 + releve, 0.02);
    pose.footR.set(-0.092, 0.004 + releve, 0.02);
    pose.footForwardL = new THREE.Vector3(0.68, -releve * 5.6, 0.73).normalize();
    pose.footForwardR = new THREE.Vector3(-0.68, -releve * 5.6, 0.73).normalize();
    pose.kneePoleL
      .set(isReleveDiamond ? 0.84 : 0.78, 0.14, isReleveDiamond ? 0.52 : 0.61)
      .normalize();
    pose.kneePoleR
      .set(isReleveDiamond ? -0.84 : -0.78, 0.14, isReleveDiamond ? 0.52 : 0.61)
      .normalize();

    pose.handR.set(-0.2 - 0.26 * d, pose.ribcage.y - 0.12 + 0.16 * d + br, 0.3 - 0.12 * d);
    pose.elbowPoleR.set(-0.82, -0.34, -0.46).normalize();
    if (onBarre) {
      restLeftHandOnSideBarre(pose);
    } else {
      pose.handL.set(0.2 + 0.26 * d, pose.ribcage.y - 0.12 + 0.16 * d + br, 0.3 - 0.12 * d);
      pose.elbowPoleL.set(0.82, -0.34, -0.46).normalize();
    }
    return finish(pose, 0.55 + d * 0.35);
  }

  if (kind === 'barre_second_plie') {
    eq.floorMat.visible = true;
    if (useBarre) mountSideBarre(eq);

    const isGoddess = subStyle === 'goddess';
    const releve = variant === 1 ? 0.052 * d : 0;
    const sink = variant === 1 ? 0.18 + 0.05 * pulse2 : 0.24 * d;
    const pose = makeStandingBase(0.84 - sink + releve * 0.72, 0.015, 0.32);
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.022);
    pose.footL.set(0.32, 0.004 + releve, 0.03);
    pose.footR.set(-0.32, 0.004 + releve, 0.03);
    pose.footForwardL = new THREE.Vector3(0.72, -releve * 5.4, 0.69).normalize();
    pose.footForwardR = new THREE.Vector3(-0.72, -releve * 5.4, 0.69).normalize();
    pose.kneePoleL.set(0.82, 0.14, 0.55).normalize();
    pose.kneePoleR.set(-0.82, 0.14, 0.55).normalize();

    if (isGoddess) {
      // Goddess Squat (Utkata Konasana): cactus arms open at shoulder height
      pose.handL.set(0.38, pose.ribcage.y + 0.28 + br, 0.06);
      pose.handR.set(-0.38, pose.ribcage.y + 0.28 + br, 0.06);
      pose.elbowPoleL.set(0.88, -0.42, -0.22).normalize();
      pose.elbowPoleR.set(-0.88, -0.42, -0.22).normalize();
    } else if (variant === 1) {
      pose.handR.set(-0.21, pose.head.y + 0.23 + br, 0.14);
      pose.elbowPoleR.set(-0.88, -0.16, 0.45).normalize();
      if (useBarre) {
        restLeftHandOnSideBarre(pose);
      } else {
        pose.handL.set(0.21, pose.head.y + 0.23 + br, 0.14);
        pose.elbowPoleL.set(0.88, -0.16, 0.45).normalize();
      }
    } else {
      pose.handR.set(-0.46, pose.ribcage.y + 0.03 - 0.04 * d + br, 0.18);
      pose.elbowPoleR.set(-0.82, -0.36, -0.44).normalize();
      if (useBarre) {
        restLeftHandOnSideBarre(pose);
      } else {
        pose.handL.set(0.46, pose.ribcage.y + 0.03 - 0.04 * d + br, 0.18);
        pose.elbowPoleL.set(0.82, -0.36, -0.44).normalize();
      }
    }
    return finish(pose, 0.62 + d * 0.3);
  }

  if (kind === 'barre_releve_pulse') {
    eq.floorMat.visible = true;
    if (useBarre) mountSideBarre(eq);

    const lift = 0.064 * d;
    const pose = makeStandingBase(0.86 + lift, 0.01, 0.095);
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.024);
    pose.footL.set(0.096, 0.004 + lift * 0.85, 0.02);
    pose.footR.set(-0.096, 0.004 + lift * 0.85, 0.02);
    pose.footForwardL = new THREE.Vector3(0.62, -lift * 6.0, 0.78).normalize();
    pose.footForwardR = new THREE.Vector3(-0.62, -lift * 6.0, 0.78).normalize();
    pose.kneePoleL.set(0.74, 0.1, 0.66).normalize();
    pose.kneePoleR.set(-0.74, 0.1, 0.66).normalize();

    const highFifth = variant === 1 ? 1 : d;
    pose.handR.set(
      -0.2,
      THREE.MathUtils.lerp(pose.ribcage.y - 0.05, pose.head.y + 0.24, highFifth) + br,
      THREE.MathUtils.lerp(0.32, 0.14, highFifth),
    );
    pose.elbowPoleR.set(-0.88, -0.2, 0.43).normalize();

    if (useBarre) {
      restLeftHandOnSideBarre(pose);
    } else {
      pose.handL.set(
        0.2,
        THREE.MathUtils.lerp(pose.ribcage.y - 0.05, pose.head.y + 0.24, highFifth) + br,
        THREE.MathUtils.lerp(0.32, 0.14, highFifth),
      );
      pose.elbowPoleL.set(0.88, -0.2, 0.43).normalize();
    }
    return finish(pose, 0.6 + d * 0.35);
  }

  if (kind === 'barre_tendu_degage') {
    eq.floorMat.visible = true;
    const onBarre = useBarre || variant === 1;
    if (onBarre) mountSideBarre(eq);

    const pose = makeStandingBase(0.85, 0.015, 0.09);
    pose.pelvis.x = 0.04;
    pose.ribcage.x = 0.04;
    pose.head.x = 0.04;
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.022);
    pose.footL.set(0.085, 0.004, 0.02);
    pose.footForwardL = new THREE.Vector3(0.56, 0, 0.83).normalize();
    pose.kneePoleL.set(0.68, 0.12, 0.72).normalize();

    const isBack = subStyle === 'derriere';
    const outX = isBack ? -0.09 - 0.14 * d : variant === 1 ? -0.09 - 0.38 * d : -0.09 - 0.22 * d;
    const outZ = isBack ? 0.02 - 0.42 * d : variant === 1 ? 0.02 - 0.08 * d : 0.03 + 0.35 * d;
    const brushY = 0.004 + (variant === 1 ? 0.095 : 0.075) * d;
    pose.footR.set(outX, brushY, outZ);
    pose.footForwardR = isBack
      ? new THREE.Vector3(-0.32, 0.42 * d, -0.85).normalize()
      : new THREE.Vector3(-0.62, -0.45 * d, 0.64).normalize();
    pose.kneePoleR.set(-0.76, 0.26, 0.59).normalize();

    pose.handR.set(-0.44, pose.ribcage.y + 0.04 + br, 0.18);
    pose.elbowPoleR.set(-0.82, -0.34, -0.46).normalize();
    if (onBarre) {
      restLeftHandOnSideBarre(pose);
    } else {
      pose.handL.set(0.22, pose.head.y + 0.22 + br, 0.16);
      pose.elbowPoleL.set(0.88, -0.18, 0.44).normalize();
    }
    return finish(pose, 0.58 + d * 0.32);
  }

  if (kind === 'barre_rond_de_jambe') {
    eq.floorMat.visible = true;
    const onBarre = useBarre || variant === 1;
    if (onBarre) mountSideBarre(eq);

    const pose = makeStandingBase(0.83, 0.015, 0.09);
    pose.pelvis.x = 0.045;
    pose.ribcage.x = 0.045;
    pose.head.x = 0.045;
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.024);
    pose.footL.set(0.085, 0.004, 0.02);
    pose.footForwardL = new THREE.Vector3(0.56, 0, 0.83).normalize();
    pose.kneePoleL.set(0.68, 0.12, 0.72).normalize();

    const dirSign = subStyle === 'en_dedans' ? -1 : 1;
    const sweepScale = isHold ? 0.85 : romClamped;
    const rx = -0.092 - 0.35 * wave * sweepScale;
    const rz = 0.02 + 0.34 * sin * dirSign * sweepScale;
    const airLift = variant === 1 ? 0.22 : 0.065;
    const ry = 0.006 + airLift * wave + 0.03 * pulse2;
    pose.footR.set(rx, ry, rz);
    pose.footForwardR = new THREE.Vector3(
      -0.55 - 0.25 * wave,
      -0.42 * wave,
      0.45 + 0.4 * sin * dirSign,
    ).normalize();
    pose.kneePoleR.set(-0.78, 0.36, 0.51).normalize();

    pose.handR.set(-0.45, pose.ribcage.y + 0.04 + br, 0.18 + 0.04 * cos);
    pose.elbowPoleR.set(-0.82, -0.34, -0.46).normalize();
    if (onBarre) {
      restLeftHandOnSideBarre(pose);
    } else {
      pose.handL.set(0.45, pose.ribcage.y + 0.04 - br, 0.18);
      pose.elbowPoleL.set(0.82, -0.34, -0.46).normalize();
    }
    return finish(pose, 0.62 + wave * 0.28, swingPhase(t));
  }

  if (kind === 'barre_attitude_lift') {
    eq.floorMat.visible = true;
    if (useBarre) mountSideBarre(eq);

    const isBack = variant === 1;
    const lean = isBack ? 0.16 * d : 0.01;
    const pose = makeStandingBase(0.85, lean, 0.09);
    pose.pelvis.x = 0.04;
    pose.ribcage.x = 0.04;
    pose.head.x = 0.04;
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.03);
    pose.footL.set(0.082, 0.004, 0.02);
    pose.footForwardL = new THREE.Vector3(0.56, 0, 0.83).normalize();
    pose.kneePoleL.set(0.68, 0.12, 0.72).normalize();

    if (isBack) {
      pose.footR.set(-0.08 + 0.03 * d, 0.008 + 0.48 * d, -0.04 - 0.38 * d);
      pose.kneePoleR.set(-0.88, -0.22, -0.42).normalize();
      pose.footForwardR = new THREE.Vector3(0.42, 0.34 * d, -0.84).normalize();
    } else {
      pose.footR.set(-0.09 + 0.04 * d, 0.008 + 0.44 * d, 0.05 + 0.34 * d);
      pose.kneePoleR.set(-0.88, 0.28, 0.38).normalize();
      pose.footForwardR = new THREE.Vector3(0.56 * d - 0.2, -0.32 * d, 0.78).normalize();
    }

    pose.handR.set(-0.46, pose.ribcage.y + 0.05 + br, 0.16);
    pose.elbowPoleR.set(-0.82, -0.34, -0.46).normalize();
    if (useBarre) {
      restLeftHandOnSideBarre(pose);
    } else {
      pose.handL.set(0.2, pose.head.y + 0.23 + br, 0.14);
      pose.elbowPoleL.set(0.88, -0.18, 0.44).normalize();
    }
    return finish(pose, 0.65 + d * 0.3);
  }

  if (kind === 'barre_arabesque_pulse') {
    eq.floorMat.visible = true;
    if (useBarre) mountSideBarre(eq);

    const lean = 0.32 + 0.22 * d;
    const pose = makeStandingBase(0.84, lean, 0.08);
    pose.pelvis.set(0.03, 0.84, -0.02);
    pose.ribcage.set(0.03, 0.84 + 0.44 * Math.cos(lean), -0.02 + 0.44 * Math.sin(lean));
    pose.head.set(0.03, 0.84 + 0.64 * Math.cos(lean), -0.02 + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.045);
    pose.headForward = new THREE.Vector3(0, 0.06, 1).normalize();

    pose.footL.set(0.075, 0.004, 0.02);
    pose.footForwardL = new THREE.Vector3(0.52, 0, 0.85).normalize();
    pose.kneePoleL.set(0.65, 0.14, 0.75).normalize();

    const legPitch = 1.02 + 0.34 * d;
    const legDir = new THREE.Vector3(-0.1, -Math.cos(legPitch), -Math.sin(legPitch)).normalize();
    const toeDir = new THREE.Vector3(-0.22, -Math.cos(legPitch) * 0.55, -0.95).normalize();
    aimLeg(pose, 'R', legDir, legDir, toeDir);
    pose.kneePoleR.set(-0.75, -0.45, -0.48).normalize();
    if (pose.footR.y < 0.06) pose.footR.y = 0.06;

    if (variant === 1) {
      pose.handR.set(-0.14, pose.ribcage.y + 0.18 + br, pose.ribcage.z + 0.44);
      pose.elbowPoleR.set(-0.78, -0.36, -0.5).normalize();
      if (useBarre) {
        restLeftHandOnSideBarre(pose);
      } else {
        pose.handL.set(0.45, pose.ribcage.y + 0.06, pose.ribcage.z - 0.14);
        pose.elbowPoleL.set(0.82, -0.35, -0.45).normalize();
      }
    } else {
      pose.handR.set(-0.45, pose.ribcage.y + 0.06, pose.ribcage.z - 0.14);
      pose.elbowPoleR.set(-0.82, -0.35, -0.45).normalize();
      if (useBarre) {
        restLeftHandOnSideBarre(pose);
      } else {
        pose.handL.set(0.14, pose.ribcage.y + 0.18 + br, pose.ribcage.z + 0.44);
        pose.elbowPoleL.set(0.78, -0.36, -0.5).normalize();
      }
    }
    return finish(pose, 0.72 + d * 0.25);
  }

  if (kind === 'barre_passe_retire') {
    eq.floorMat.visible = true;
    if (useBarre) mountSideBarre(eq);

    const releve = variant === 1 ? 0.052 * d : 0;
    const pose = makeStandingBase(0.86 + releve, 0.01, 0.08);
    pose.pelvis.x = 0.04;
    pose.ribcage.x = 0.04;
    pose.head.x = 0.04;
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.022);
    pose.footL.set(0.075, 0.004 + releve * 0.85, 0.02);
    pose.footForwardL = new THREE.Vector3(0.54, -releve * 5.8, 0.84).normalize();
    pose.kneePoleL.set(0.68, 0.12, 0.72).normalize();

    pose.footR.set(-0.095, 0.006 + 0.47 * d, 0.03 + 0.04 * d);
    pose.kneePoleR.set(-0.95, 0.16, 0.26).normalize();
    pose.footForwardR = new THREE.Vector3(0.08, -0.35 - 0.58 * d, 0.93 - 0.62 * d).normalize();

    pose.handR.set(-0.2, pose.head.y + 0.04 + 0.2 * d + br, 0.26 - 0.12 * d);
    pose.elbowPoleR.set(-0.88, -0.18, 0.44).normalize();
    if (useBarre) {
      restLeftHandOnSideBarre(pose);
    } else {
      pose.handL.set(0.2, pose.head.y + 0.04 + 0.2 * d + br, 0.26 - 0.12 * d);
      pose.elbowPoleL.set(0.88, -0.18, 0.44).normalize();
    }
    return finish(pose, 0.66 + d * 0.28);
  }

  if (kind === 'barre_grand_battement') {
    eq.floorMat.visible = true;
    if (useBarre) mountSideBarre(eq);

    const pose = makeStandingBase(0.86, 0.01, 0.085);
    pose.pelvis.x = 0.045;
    pose.ribcage.x = 0.045;
    pose.head.x = 0.045;
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.022);
    pose.footL.set(0.085, 0.004, 0.02);
    pose.footForwardL = new THREE.Vector3(0.56, 0, 0.83).normalize();
    pose.kneePoleL.set(0.68, 0.12, 0.72).normalize();

    const kickAng = 0.24 + 1.32 * d;
    const legDir =
      variant === 1
        ? new THREE.Vector3(-Math.sin(kickAng), -Math.cos(kickAng), 0.18).normalize()
        : new THREE.Vector3(-0.22, -Math.cos(kickAng), Math.sin(kickAng)).normalize();
    const toeDir =
      variant === 1
        ? new THREE.Vector3(-Math.sin(kickAng) * 0.92, -Math.cos(kickAng) * 0.5, 0.42).normalize()
        : new THREE.Vector3(
            -0.32,
            Math.sin(kickAng - 1.1) * 0.45,
            Math.max(0.35, Math.sin(kickAng)),
          ).normalize();
    aimLeg(pose, 'R', legDir, legDir, toeDir);
    pose.kneePoleR
      .set(variant === 1 ? -0.35 : -0.78, 0.75, variant === 1 ? 0.55 : 0.42)
      .normalize();
    if (pose.footR.y < 0.008) pose.footR.y = 0.008;

    if (variant === 1) {
      pose.handR.set(-0.2, pose.head.y + 0.24 + br, 0.14);
      pose.elbowPoleR.set(-0.88, -0.16, 0.45).normalize();
      if (useBarre) {
        restLeftHandOnSideBarre(pose);
      } else {
        pose.handL.set(0.2, pose.head.y + 0.24 + br, 0.14);
        pose.elbowPoleL.set(0.88, -0.16, 0.45).normalize();
      }
    } else {
      pose.handR.set(-0.46, pose.ribcage.y + 0.05 + br, 0.14);
      pose.elbowPoleR.set(-0.82, -0.35, -0.45).normalize();
      if (useBarre) {
        restLeftHandOnSideBarre(pose);
      } else {
        pose.handL.set(0.46, pose.ribcage.y + 0.05 + br, 0.14);
        pose.elbowPoleL.set(0.82, -0.35, -0.45).normalize();
      }
    }
    return finish(pose, 0.6 + d * 0.38);
  }

  if (kind === 'barre_pretzel_seat') {
    eq.floorMat.visible = true;
    const isSage = subStyle === 'sage_twist';
    const pulse = isSage ? 0 : variant === 1 ? 0.1 + 0.1 * pulse2 : 0.18 * d;
    const sweepZ = variant === 1 ? 0.12 * d : 0;

    const pelvis = new THREE.Vector3(0.05, 0.16, -0.04);
    const ribcage = new THREE.Vector3(0.11, 0.57, 0.05);
    const head = new THREE.Vector3(0.14, 0.76, 0.09);
    const tw = isSage ? 0.68 : 0.22;
    const torsoForward = new THREE.Vector3(Math.sin(tw), -0.12, Math.cos(tw)).normalize();
    const torsoRight = new THREE.Vector3(-Math.cos(tw), 0, Math.sin(tw)).normalize();

    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.02),
      torsoForward,
      torsoRight,
      footL: new THREE.Vector3(-0.02, 0.085, 0.44),
      footR: new THREE.Vector3(-0.44, 0.095 + pulse, -0.38 + sweepZ),
      handL: isSage ? new THREE.Vector3(0.28, 0.06, -0.22) : new THREE.Vector3(0.38, 0.09, 0.16),
      handR: isSage
        ? new THREE.Vector3(0.24, 0.32, 0.26)
        : new THREE.Vector3(-0.34, 0.56 + br, 0.18),
      elbowPoleL: new THREE.Vector3(0.76, 0.32, -0.56).normalize(),
      elbowPoleR: new THREE.Vector3(-0.84, -0.28, -0.46).normalize(),
      kneePoleL: new THREE.Vector3(0.84, 0.22, 0.5).normalize(),
      kneePoleR: new THREE.Vector3(-0.86, 0.28 + pulse * 0.6, 0.42).normalize(),
      footForwardL: new THREE.Vector3(-0.86, 0.05, 0.51).normalize(),
      footForwardR: new THREE.Vector3(-0.24, 0.06, -0.97).normalize(),
      handPostureL: 'flat',
      handPalmNormalL: new THREE.Vector3(0, 1, 0),
      handForwardL: new THREE.Vector3(0.45, 0, 0.89).normalize(),
    };
    return finish(pose, 0.68 + pulse * 1.4);
  }

  if (kind === 'barre_foldover_glute') {
    eq.floorMat.visible = true;

    if (subStyle === 'wall_dog') {
      // Wall Downward-Facing Dog 90-degree L-hinge: studioWall on FAR -Z side facing +Z so +X/+Z 3/4 camera is unobstructed
      const wall = eq.use('studioWall').root;
      wall.rotation.set(0, 0, 0);
      wall.position.set(0, 0, -0.66 + 0.395);
      const pelvis = new THREE.Vector3(0, 0.86, 0.32);
      const ribcage = new THREE.Vector3(0, 0.88, -0.12);
      const head = new THREE.Vector3(0, 0.88, -0.32);
      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(1, 0, 0),
        handL: new THREE.Vector3(-0.22, 0.9 + br * 0.5, -0.64),
        handR: new THREE.Vector3(0.22, 0.9 + br * 0.5, -0.64),
        footL: new THREE.Vector3(-0.15, 0.004, 0.32),
        footR: new THREE.Vector3(0.15, 0.004, 0.32),
        footForwardL: new THREE.Vector3(0, 0, -1),
        footForwardR: new THREE.Vector3(0, 0, -1),
        elbowPoleL: new THREE.Vector3(-0.45, -0.78, 0.42).normalize(),
        elbowPoleR: new THREE.Vector3(0.45, -0.78, 0.42).normalize(),
        kneePoleL: new THREE.Vector3(-0.08, 0.14, -0.98).normalize(),
        kneePoleR: new THREE.Vector3(0.08, 0.14, -0.98).normalize(),
        headForward: new THREE.Vector3(0, -0.92, -0.39).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: new THREE.Vector3(0, 0, 1),
        handPalmNormalR: new THREE.Vector3(0, 0, 1),
        handForwardL: new THREE.Vector3(0, 1, 0),
        handForwardR: new THREE.Vector3(0, 1, 0),
      };
      return finish(pose, 0.66);
    }

    // All barre foldover drills render the freestanding balletBarre rail with both hands cleanly on top
    mountFrontBarre(eq, 0.65);
    const isCurlStamp = subStyle === 'hamstring_curl_stamp' || (!useBarre && variant === 0);
    const pulse = 0.22 * d;

    const pelvis = new THREE.Vector3(0.02, 0.82, -0.04);
    const ribcage = new THREE.Vector3(0, 0.94, 0.36);
    const head = new THREE.Vector3(0, 1.01, 0.54);
    const torsoForward = new THREE.Vector3(0, -0.92, 0.39).normalize();

    const footR = isCurlStamp
      ? new THREE.Vector3(
          -0.1,
          THREE.MathUtils.lerp(0.68, 1.08, d),
          THREE.MathUtils.lerp(-0.62, -0.44, d),
        )
      : new THREE.Vector3(-0.1, 0.56 + pulse, -0.72 + pulse * 0.1);

    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward,
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL: new THREE.Vector3(0.22, 0.992, 0.635),
      handR: new THREE.Vector3(-0.22, 0.992, 0.635),
      footL: new THREE.Vector3(0.08, 0.004, -0.02),
      footR,
      elbowPoleL: new THREE.Vector3(0.62, -0.45, -0.64).normalize(),
      elbowPoleR: new THREE.Vector3(-0.62, -0.45, -0.64).normalize(),
      kneePoleL: new THREE.Vector3(0.18, 0.12, 0.98).normalize(),
      kneePoleR: isCurlStamp
        ? new THREE.Vector3(-0.14, -0.22, -0.96).normalize()
        : new THREE.Vector3(-0.34, -0.86, -0.38).normalize(),
      footForwardR: isCurlStamp
        ? new THREE.Vector3(0, 0.18, -0.98).normalize()
        : new THREE.Vector3(0, 0.52, -0.85).normalize(),
      headForward: new THREE.Vector3(0, -0.55, 0.83).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: new THREE.Vector3(0, 1, 0),
      handPalmNormalR: new THREE.Vector3(0, 1, 0),
    };
    return finish(pose, 0.72 + d * 0.25);
  }

  if (kind === 'barre_port_de_bras') {
    eq.floorMat.visible = true;

    const cambre = wave;
    const isBanded = equip === 'band_hands';
    const sideSway = !isBanded && variant === 1 ? sin * 0.08 : 0;
    const pose = makeStandingBase(0.86 - 0.03 * wave, -0.1 * cambre, 0.092);
    pose.ribcage.x = sideSway;
    pose.head.x = sideSway * 1.45;
    pose.spineMid = computeCurvedSpineMid(
      pose.pelvis,
      pose.ribcage,
      pose.torsoForward,
      0.02 + 0.035 * cambre,
    );
    pose.headForward = new THREE.Vector3(sideSway * 0.8, 0.18 * cambre, 0.98).normalize();

    pose.footL.set(0.092, 0.004, 0.02);
    pose.footR.set(-0.092, 0.004, 0.02);
    pose.footForwardL = new THREE.Vector3(0.66, 0, 0.75).normalize();
    pose.footForwardR = new THREE.Vector3(-0.66, 0, 0.75).normalize();
    pose.kneePoleL.set(0.76, 0.12, 0.64).normalize();
    pose.kneePoleR.set(-0.76, 0.12, 0.64).normalize();

    if (isBanded) {
      // Mini-Band Wrist Port de Bras: float taut banded oval straight up to High Fifth and straight down IN FRONT to Bras Bas
      const hx = fourier4(cos, sin, cos2, 0.19, 0.21, 0.24, 0.21);
      const hy = fourier4(cos, sin, cos2, 0.9, 1.42, 1.72, 1.24);
      const hz = fourier4(cos, sin, cos2, 0.28, 0.36, 0.19, 0.38);
      pose.handL.set(hx, hy, hz);
      pose.handR.set(-hx, hy, hz);
      pose.elbowPoleL.set(0.88, -0.22, 0.42).normalize();
      pose.elbowPoleR.set(-0.88, -0.22, 0.42).normalize();
      return finish(pose, 0.55 + 0.38 * cambre, swingPhase(t));
    }

    const hx = fourier4(cos, sin, cos2, 0.17, 0.2, 0.21, 0.48);
    const hy = fourier4(cos, sin, cos2, 0.85, 1.24, 1.69, 1.28);
    const hz = fourier4(cos, sin, cos2, 0.24, 0.38, 0.13, 0.16);
    const poleZ = fourier4(cos, sin, cos2, -0.35, 0.35, 0.44, -0.45);

    pose.handL.set(hx + sideSway * 0.5, hy + sideSway * 0.35, hz);
    pose.handR.set(-hx + sideSway * 0.5, hy - sideSway * 0.35, hz);
    pose.elbowPoleL.set(0.86, -0.24, poleZ).normalize();
    pose.elbowPoleR.set(-0.86, -0.24, poleZ).normalize();
    return finish(pose, 0.5 + 0.35 * cambre, swingPhase(t));
  }

  if (kind === 'floor_barre_turnout') {
    eq.floorMat.visible = true;

    if (subStyle === 'bananasana') {
      // Yin Bananasana: supine on mat curved laterally into a smooth crescent C-shape
      const curve = 0.22 * d;
      const pelvis = new THREE.Vector3(0, 0.14, 0.04);
      const ribcage = new THREE.Vector3(curve, 0.15, -0.38);
      const head = new THREE.Vector3(curve * 1.5, 0.17, -0.56);
      const pose: RigPose = {
        pelvis,
        spineMid: new THREE.Vector3(curve * 0.45, 0.145, -0.17),
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 1, 0),
        torsoRight: new THREE.Vector3(-0.96, 0, -0.28).normalize(),
        handL: new THREE.Vector3(curve * 1.9 + 0.14, 0.12, -0.94),
        handR: new THREE.Vector3(curve * 1.9 - 0.1, 0.12, -0.94),
        footL: new THREE.Vector3(curve * 1.4 + 0.08, 0.1, 0.82),
        footR: new THREE.Vector3(curve * 1.4 - 0.08, 0.1, 0.82),
        elbowPoleL: new THREE.Vector3(0.65, 0.15, -0.74).normalize(),
        elbowPoleR: new THREE.Vector3(-0.65, 0.15, -0.74).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.98, 0).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, 0.98, 0).normalize(),
      };
      return finish(pose, 0.48);
    }

    if (subStyle === 'supta_b') {
      // Ashtanga Supta Padangusthasana B: supine with left leg grounded, right leg open wide laterally
      const pelvis = new THREE.Vector3(0, 0.14, 0.04);
      const ribcage = new THREE.Vector3(0, 0.15, -0.38);
      const head = new THREE.Vector3(0, 0.17, -0.56);
      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        headForward: new THREE.Vector3(0.65, 0.76, 0).normalize(),
        handL: new THREE.Vector3(0.24, 0.22, 0.04),
        handR: new THREE.Vector3(-0.56, 0.24, 0.16),
        footL: new THREE.Vector3(0.14, 0.1, 0.86),
        footR: new THREE.Vector3(-0.74, 0.24, 0.22),
        elbowPoleL: new THREE.Vector3(0.75, 0.2, -0.62).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.2, -0.48).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.99, 0).normalize(),
        kneePoleR: new THREE.Vector3(-0.25, 0.95, 0.18).normalize(),
      };
      return finish(pose, 0.62);
    }

    const pelvis = new THREE.Vector3(0, 0.19, 0.06);
    const ribcage = new THREE.Vector3(0, 0.21, -0.34);
    const head = new THREE.Vector3(0, 0.23, -0.53);

    const footX = variant === 1 ? 0.095 + 0.42 * d : 0.095 + 0.02 * d;
    const footY = variant === 1 ? 0.34 + 0.24 * d : 0.34 + 0.38 * d;
    const footZ = variant === 1 ? 0.44 + 0.02 * d : 0.44 + 0.14 * d;

    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward: new THREE.Vector3(0, 0.98, 0.18).normalize(),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL: new THREE.Vector3(0.42, 0.24 + 0.08 * d, -0.22),
      handR: new THREE.Vector3(-0.42, 0.24 + 0.08 * d, -0.22),
      footL: new THREE.Vector3(footX, footY, footZ),
      footR: new THREE.Vector3(-footX, footY, footZ),
      elbowPoleL: new THREE.Vector3(0.86, 0.22, -0.46).normalize(),
      elbowPoleR: new THREE.Vector3(-0.86, 0.22, -0.46).normalize(),
      kneePoleL: new THREE.Vector3(0.92, 0.32, -0.22).normalize(),
      kneePoleR: new THREE.Vector3(-0.92, 0.32, -0.22).normalize(),
      footForwardL: new THREE.Vector3(0.55, 0.45, 0.7).normalize(),
      footForwardR: new THREE.Vector3(-0.55, 0.45, 0.7).normalize(),
    };
    return finish(pose, 0.62 + d * 0.32);
  }

  if (kind === 'dance_grapevine_step') {
    showTurfTrack(eq, { showGrid: true, showLane: false, lateral: true });

    const bounce = 0.055 * (0.5 - 0.5 * Math.cos(rad * 4));
    const cx = 0.4 * sin * romClamped;
    const yaw = -0.16 * cos;

    const pose = makeStandingBase(0.84 - bounce, 0.04, 0.16);
    pose.pelvis.x = cx;
    pose.ribcage.x = cx + 0.02 * cos;
    pose.head.x = cx + 0.03 * cos;
    pose.torsoForward.set(Math.sin(yaw), -0.04, Math.cos(yaw)).normalize();
    pose.torsoRight.set(-Math.cos(yaw), 0, Math.sin(yaw)).normalize();

    const halfSpan = 0.15 + 0.08 * cos2;
    const crossZ = 0.17 * sin2;
    const liftL = 0.045 * (0.5 + 0.5 * sin2) * (0.5 - 0.5 * cos);
    const liftR = 0.045 * (0.5 - 0.5 * sin2) * (0.5 + 0.5 * cos);

    pose.footL.set(cx + halfSpan, 0.004 + liftL, 0.02 + crossZ);
    pose.footR.set(cx - halfSpan, 0.004 + liftR, 0.02 - crossZ);
    pose.kneePoleL.set(0.32, 0.15, 0.94).normalize();
    pose.kneePoleR.set(-0.32, 0.15, 0.94).normalize();

    const armLift = variant === 1 ? 0.24 + 0.16 * pulse2 : 0.04;
    pose.handL.set(
      cx + 0.28 + 0.08 * cos,
      1.16 + armLift - bounce * 0.5 + 0.08 * sin2,
      0.24 + 0.06 * cos2,
    );
    pose.handR.set(
      cx - 0.28 + 0.08 * cos,
      1.16 + armLift - bounce * 0.5 - 0.08 * sin2,
      0.24 - 0.06 * cos2,
    );
    pose.elbowPoleL.set(0.75, -0.45, -0.48).normalize();
    pose.elbowPoleR.set(-0.75, -0.45, -0.48).normalize();
    return finish(pose, 0.62 + bounce * 4.5, swingPhase(t));
  }

  return null;
}
