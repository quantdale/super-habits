import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  computeCurvedSpineMid,
  easeInOut,
  makeStandingBase,
  swingPhase,
  type AnimationFrameOutput,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  finishBarreFrame,
  fourier4,
  mirrorPoseAcrossX,
  type BarreFrameTiming,
} from '@/reboot/workout/studio3d/animations/builders3/barre/kit';
import type { BarreDanceTaiChiSpec } from '@/reboot/workout/studio3d/animations/builders3/barre/types';

export function evaluateTaiChiQigong(
  spec: BarreDanceTaiChiSpec,
  timing: BarreFrameTiming,
  eq: EquipmentSet,
): AnimationFrameOutput {
  const { kind, equip = 'none', isHold = false, variant = 0, subStyle = 'default' } = spec;
  const { t, sin, cos, cos2, wave, pulse2, romClamped, d, br, phaseIndex, cycle01 } = timing;

  const finish = (
    pose: ReturnType<typeof makeStandingBase>,
    contraction01: number,
    outPhase: 0 | 1 | 2 | 3 = phaseIndex,
    activeSide: 'L' | 'R' = 'R',
  ) => finishBarreFrame(eq, equip, pose, contraction01, outPhase, cycle01, activeSide);

  eq.floorMat.visible = true;

  if (kind === 'taichi_commencing') {
    if (subStyle === 'moon_salutation_wave') {
      // Chandra Namaskar Full Lateral Cooling Wave: Wide Star -> Goddess Squat -> Lateral Lunge (Skandasana) -> Opposite Crescent
      let pelX = 0;
      let pelY = 0.85;
      let yaw = 0;
      let handLX = 0.68;
      let handLY = 1.35;
      let handLZ = 0.04;
      let handRX = -0.68;
      let handRY = 1.35;
      let handRZ = 0.04;
      let outPhase: 0 | 1 | 2 | 3 = 0;

      if (t < 0.25) {
        // Star -> Goddess Squat (wide cactus arms, deep plié)
        const u = easeInOut(t / 0.25);
        pelY = THREE.MathUtils.lerp(0.85, 0.58, u);
        handLX = THREE.MathUtils.lerp(0.68, 0.38, u);
        handLY = THREE.MathUtils.lerp(1.35, pelY + 0.72, u);
        handRX = -handLX;
        handRY = handLY;
        outPhase = 0;
      } else if (t < 0.55) {
        // Goddess -> Lateral Lunge (Skandasana) shifting deep onto left leg (+X)
        const u = easeInOut((t - 0.25) / 0.3);
        pelX = THREE.MathUtils.lerp(0, 0.24, u);
        pelY = THREE.MathUtils.lerp(0.58, 0.52, u);
        handLX = pelX + THREE.MathUtils.lerp(0.38, 0.14, u);
        handRX = pelX - THREE.MathUtils.lerp(0.38, 0.14, u);
        handLY = pelY + THREE.MathUtils.lerp(0.72, 0.44, u);
        handRY = handLY;
        handLZ = THREE.MathUtils.lerp(0.06, 0.26, u);
        handRZ = handLZ;
        outPhase = 1;
      } else if (t < 0.82) {
        // Lateral Lunge -> Opposite Crescent Lunge sweeping across to right (-X) with arms overhead
        const u = easeInOut((t - 0.55) / 0.27);
        pelX = THREE.MathUtils.lerp(0.24, -0.22, u);
        pelY = THREE.MathUtils.lerp(0.52, 0.6, u);
        yaw = THREE.MathUtils.lerp(0, -0.65, u);
        handLX = pelX + THREE.MathUtils.lerp(0.14, 0.18, u);
        handRX = pelX - THREE.MathUtils.lerp(0.14, 0.18, u);
        handLY = pelY + THREE.MathUtils.lerp(0.44, 0.94, u);
        handRY = handLY;
        handLZ = THREE.MathUtils.lerp(0.26, 0.08, u);
        handRZ = handLZ;
        outPhase = 2;
      } else {
        // Smooth return to Wide Star
        const u = easeInOut((t - 0.82) / 0.18);
        pelX = THREE.MathUtils.lerp(-0.22, 0, u);
        pelY = THREE.MathUtils.lerp(0.6, 0.85, u);
        yaw = THREE.MathUtils.lerp(-0.65, 0, u);
        handLX = pelX + THREE.MathUtils.lerp(0.18, 0.68, u);
        handRX = pelX - THREE.MathUtils.lerp(0.18, 0.68, u);
        handLY = THREE.MathUtils.lerp(pelY + 0.94, 1.35, u);
        handRY = handLY;
        handLZ = THREE.MathUtils.lerp(0.08, 0.04, u);
        handRZ = handLZ;
        outPhase = 3;
      }

      const pose = makeStandingBase(pelY, 0.03, 0.46);
      pose.pelvis.set(pelX, pelY, 0);
      pose.ribcage.set(pelX, pelY + 0.44, 0.01);
      pose.head.set(pelX, pelY + 0.64, 0.01);
      pose.torsoForward.set(Math.sin(yaw), -0.02, Math.cos(yaw)).normalize();
      pose.torsoRight.set(-Math.cos(yaw), 0, Math.sin(yaw)).normalize();
      pose.footL.set(0.46, 0.004, 0.02);
      pose.footR.set(-0.46, 0.004, 0.02);
      pose.footForwardL = new THREE.Vector3(0.68, 0, 0.73).normalize();
      pose.footForwardR = new THREE.Vector3(-0.68, 0, 0.73).normalize();
      pose.kneePoleL.set(0.82, 0.14, 0.55).normalize();
      pose.kneePoleR.set(-0.82, 0.14, 0.55).normalize();
      pose.handL.set(handLX, handLY + br, handLZ);
      pose.handR.set(handRX, handRY + br, handRZ);
      pose.elbowPoleL.set(0.85, -0.35, -0.38).normalize();
      pose.elbowPoleR.set(-0.85, -0.35, -0.38).normalize();
      return finish(pose, 0.55 + (0.85 - pelY) * 1.2, outPhase);
    }

    const pelY = fourier4(cos, sin, cos2, 0.85, 0.83, 0.73, 0.76);
    const hy = fourier4(cos, sin, cos2, 0.86, 1.27, 1.13, 0.9);
    const hz = fourier4(cos, sin, cos2, 0.22, 0.45, 0.38, 0.28);

    const pose = makeStandingBase(pelY, 0.02, 0.17);
    pose.footL.set(0.17, 0.004, 0.02);
    pose.footR.set(-0.17, 0.004, 0.02);
    pose.handL.set(0.21, hy, hz);
    pose.handR.set(-0.21, hy, hz);
    pose.elbowPoleL.set(0.72, -0.58, -0.38).normalize();
    pose.elbowPoleR.set(-0.72, -0.58, -0.38).normalize();
    const wristDroop = -0.24 * sin;
    pose.knucklesL = new THREE.Vector3(0, wristDroop, 0.97).normalize();
    pose.knucklesR = new THREE.Vector3(0, wristDroop, 0.97).normalize();
    return finish(pose, 0.48 + (0.85 - pelY) * 2.4, swingPhase(t));
  }

  if (kind === 'taichi_parting_wild_horse') {
    const shiftZ = -0.12 + 0.24 * d;
    const pelY = 0.78 - 0.05 * d;
    const tw = 0.22 - 0.46 * d;
    const pose = makeStandingBase(pelY, 0.03, 0.19);
    pose.pelvis.set(0.02 * d, pelY, shiftZ);
    pose.ribcage.set(0.02 * d, pelY + 0.44, shiftZ + 0.02);
    pose.head.set(0.02 * d, pelY + 0.64, shiftZ + 0.03);
    pose.torsoForward.set(Math.sin(tw), -0.03, Math.cos(tw)).normalize();
    pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();

    pose.footL.set(0.18, 0.004, 0.38);
    pose.footR.set(-0.2, 0.004, -0.36);
    pose.footForwardL = new THREE.Vector3(0.08, 0, 1).normalize();
    pose.footForwardR = new THREE.Vector3(-0.42, 0, 0.91).normalize();
    pose.kneePoleL.set(0.22, 0.15, 0.96).normalize();
    pose.kneePoleR.set(-0.45, 0.15, 0.88).normalize();

    pose.handL.set(
      THREE.MathUtils.lerp(-0.04, 0.24, d),
      pose.ribcage.y + THREE.MathUtils.lerp(-0.06, 0.16, d),
      pose.ribcage.z + THREE.MathUtils.lerp(0.38, 0.44, d),
    );
    pose.handR.set(
      THREE.MathUtils.lerp(-0.18, -0.3, d),
      pose.pelvis.y + THREE.MathUtils.lerp(0.22, 0.1, d),
      pose.pelvis.z + THREE.MathUtils.lerp(0.36, 0.16, d),
    );
    pose.elbowPoleL.set(0.84, -0.35, 0.41).normalize();
    pose.elbowPoleR.set(-0.84, -0.35, 0.41).normalize();

    if (variant === 1) mirrorPoseAcrossX(pose);
    return finish(pose, 0.56 + d * 0.3, phaseIndex, variant === 1 ? 'L' : 'R');
  }

  if (kind === 'taichi_white_crane') {
    if (subStyle === 'separate_heaven_earth') {
      // Ba Duan Jin #3: Parallel grounded stance pressing left palm skyward and right palm earthward
      const pose = makeStandingBase(0.84 - 0.03 * d, 0.01, 0.17);
      pose.handL.set(0.16, THREE.MathUtils.lerp(1.06, pose.head.y + 0.32, d) + br, 0.16);
      pose.handR.set(-0.24, THREE.MathUtils.lerp(1.02, pose.pelvis.y - 0.04, d), 0.16);
      pose.elbowPoleL.set(0.82, -0.25, 0.5).normalize();
      pose.elbowPoleR.set(-0.82, -0.35, -0.45).normalize();
      pose.knucklesL = new THREE.Vector3(-0.7, 0.35, 0.62).normalize();
      pose.knucklesR = new THREE.Vector3(0.4, -0.2, 0.89).normalize();
      return finish(pose, 0.58 + d * 0.28);
    }

    const pelY = 0.79 - 0.04 * d;
    const tw = 0.22 * d;
    const pose = makeStandingBase(pelY, 0.02, 0.14);
    pose.pelvis.set(0.05, pelY, -0.08);
    pose.ribcage.set(0.05, pelY + 0.44, -0.08);
    pose.head.set(0.05, pelY + 0.64, -0.08);
    pose.torsoForward.set(Math.sin(tw), 0, Math.cos(tw)).normalize();
    pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();

    pose.footL.set(0.14, 0.004, -0.12);
    pose.footR.set(-0.1, 0.004 + 0.036 * d, 0.3);
    pose.footForwardL = new THREE.Vector3(0.24, 0, 0.97).normalize();
    pose.footForwardR = new THREE.Vector3(-0.08, -0.4 * d, 0.91).normalize();
    pose.kneePoleL.set(0.32, 0.15, 0.94).normalize();
    pose.kneePoleR.set(-0.22, 0.2, 0.95).normalize();

    pose.handR.set(
      THREE.MathUtils.lerp(-0.12, -0.32, d),
      THREE.MathUtils.lerp(pose.ribcage.y - 0.04, pose.head.y + 0.2, d) + br,
      pose.ribcage.z + THREE.MathUtils.lerp(0.38, 0.22, d),
    );
    pose.handL.set(
      THREE.MathUtils.lerp(0.14, 0.3, d),
      THREE.MathUtils.lerp(pose.ribcage.y + 0.06, pose.pelvis.y + 0.06, d),
      pose.pelvis.z + THREE.MathUtils.lerp(0.36, 0.18, d),
    );
    pose.elbowPoleR.set(-0.86, -0.24, 0.45).normalize();
    pose.elbowPoleL.set(0.84, -0.35, 0.41).normalize();

    if (variant === 1) mirrorPoseAcrossX(pose);
    return finish(pose, 0.58 + d * 0.28);
  }

  if (kind === 'taichi_brush_knee') {
    const shiftZ = -0.12 + 0.25 * d;
    const pelY = 0.78 - 0.05 * d;
    const tw = 0.34 - 0.46 * d;
    const pose = makeStandingBase(pelY, 0.04, 0.19);
    pose.pelvis.set(0, pelY, shiftZ);
    pose.ribcage.set(0, pelY + 0.44, shiftZ + 0.03);
    pose.head.set(0, pelY + 0.64, shiftZ + 0.04);
    pose.torsoForward.set(Math.sin(tw), -0.04, Math.cos(tw)).normalize();
    pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();

    pose.footL.set(0.18, 0.004, 0.38);
    pose.footR.set(-0.2, 0.004, -0.36);
    pose.footForwardL = new THREE.Vector3(0.08, 0, 1).normalize();
    pose.footForwardR = new THREE.Vector3(-0.42, 0, 0.91).normalize();
    pose.kneePoleL.set(0.22, 0.15, 0.96).normalize();
    pose.kneePoleR.set(-0.45, 0.15, 0.88).normalize();

    pose.handL.set(
      THREE.MathUtils.lerp(0.06, 0.32, d),
      pose.pelvis.y + THREE.MathUtils.lerp(0.24, 0.08, d),
      pose.pelvis.z + THREE.MathUtils.lerp(0.38, 0.28, d),
    );
    pose.handR.set(
      THREE.MathUtils.lerp(-0.28, -0.12, d),
      pose.ribcage.y + THREE.MathUtils.lerp(0.14, 0.04, d),
      pose.ribcage.z + THREE.MathUtils.lerp(0.16, 0.46, d),
    );
    pose.elbowPoleL.set(0.86, -0.28, 0.42).normalize();
    pose.elbowPoleR.set(-0.76, -0.54, -0.36).normalize();
    pose.knucklesR = new THREE.Vector3(0, 0.52 * d, 0.85).normalize();

    if (variant === 1) mirrorPoseAcrossX(pose);
    return finish(pose, 0.6 + d * 0.3);
  }

  if (kind === 'taichi_wave_hands_clouds') {
    const stance = variant === 1 ? 0.33 : 0.28;
    const shiftX = 0.15 * sin * romClamped;
    const pelY = 0.77 - 0.025 * pulse2;
    const tw = 0.32 * sin;

    const pose = makeStandingBase(pelY, 0.02, stance);
    pose.pelvis.set(shiftX, pelY, 0);
    pose.ribcage.set(shiftX * 1.06, pelY + 0.44, 0.01);
    pose.head.set(shiftX * 1.1, pelY + 0.64, 0.01);
    pose.torsoForward.set(Math.sin(tw), -0.02, Math.cos(tw)).normalize();
    pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();
    pose.headForward = new THREE.Vector3(Math.sin(tw * 1.15), 0, Math.cos(tw * 1.15)).normalize();

    pose.footL.set(stance, 0.004, 0.02);
    pose.footR.set(-stance, 0.004, 0.02);
    pose.kneePoleL.set(0.32, 0.15, 0.94).normalize();
    pose.kneePoleR.set(-0.32, 0.15, 0.94).normalize();

    pose.handL.set(
      shiftX + 0.15 + 0.17 * sin,
      pose.ribcage.y - 0.05 + 0.16 * cos,
      0.41 + 0.035 * cos,
    );
    pose.handR.set(
      shiftX - 0.15 + 0.17 * sin,
      pose.ribcage.y - 0.05 - 0.16 * cos,
      0.41 - 0.035 * cos,
    );
    pose.elbowPoleL.set(0.8, -0.32, 0.51).normalize();
    pose.elbowPoleR.set(-0.8, -0.32, 0.51).normalize();
    return finish(pose, 0.55 + 0.25 * Math.abs(sin), swingPhase(t));
  }

  if (kind === 'taichi_ward_off_push') {
    const pz = fourier4(cos, sin, cos2, 0.1, -0.14, -0.05, 0.14);
    const py = fourier4(cos, sin, cos2, 0.75, 0.74, 0.76, 0.74);
    const tw = fourier4(cos, sin, cos2, -0.1, 0.42, 0.08, 0.0);

    const pose = makeStandingBase(py, 0.03, 0.19);
    pose.pelvis.set(0, py, pz);
    pose.ribcage.set(0, py + 0.44, pz + 0.02);
    pose.head.set(0, py + 0.64, pz + 0.03);
    pose.torsoForward.set(Math.sin(tw), -0.03, Math.cos(tw)).normalize();
    pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();

    pose.footL.set(0.18, 0.004, 0.38);
    pose.footR.set(-0.2, 0.004, -0.36);
    pose.footForwardL = new THREE.Vector3(0.08, 0, 1).normalize();
    pose.footForwardR = new THREE.Vector3(-0.42, 0, 0.91).normalize();
    pose.kneePoleL.set(0.22, 0.15, 0.96).normalize();
    pose.kneePoleR.set(-0.45, 0.15, 0.88).normalize();

    const lx = fourier4(cos, sin, cos2, 0.1, -0.04, 0.15, 0.16);
    const ly = fourier4(cos, sin, cos2, 0.04, -0.06, 0.02, 0.04);
    const lz = fourier4(cos, sin, cos2, 0.41, 0.35, 0.32, 0.47);

    const rx = fourier4(cos, sin, cos2, -0.15, -0.32, -0.15, -0.16);
    const ry = fourier4(cos, sin, cos2, -0.12, -0.12, 0.02, 0.04);
    const rz = fourier4(cos, sin, cos2, 0.34, 0.2, 0.32, 0.47);

    pose.handL.set(lx, pose.ribcage.y + ly, pose.ribcage.z + lz);
    pose.handR.set(rx, pose.ribcage.y + ry, pose.ribcage.z + rz);
    pose.elbowPoleL.set(0.82, -0.35, 0.45).normalize();
    pose.elbowPoleR.set(-0.82, -0.35, 0.45).normalize();

    if (variant === 1) mirrorPoseAcrossX(pose);
    return finish(pose, 0.58 + 0.26 * wave, swingPhase(t));
  }

  if (kind === 'taichi_single_whip') {
    const px = -0.05 + 0.17 * d;
    const pz = -0.04 + 0.12 * d;
    const py = 0.78 - 0.05 * d;
    const tw = 0.14 - 0.32 * d;

    const pose = makeStandingBase(py, 0.02, 0.3);
    pose.pelvis.set(px, py, pz);
    pose.ribcage.set(px, py + 0.44, pz + 0.01);
    pose.head.set(px, py + 0.64, pz + 0.02);
    pose.torsoForward.set(Math.sin(tw), -0.02, Math.cos(tw)).normalize();
    pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();
    pose.headForward = new THREE.Vector3(0.35 * d, 0, 0.94).normalize();

    pose.footL.set(0.32, 0.004, 0.28);
    pose.footR.set(-0.3, 0.004, -0.22);
    pose.footForwardL = new THREE.Vector3(0.45, 0, 0.89).normalize();
    pose.footForwardR = new THREE.Vector3(-0.35, 0, 0.94).normalize();
    pose.kneePoleL.set(0.55, 0.15, 0.82).normalize();
    pose.kneePoleR.set(-0.45, 0.15, 0.88).normalize();

    pose.handL.set(
      pose.ribcage.x + THREE.MathUtils.lerp(0.15, 0.34, d),
      pose.ribcage.y + 0.04 + br,
      pose.ribcage.z + THREE.MathUtils.lerp(0.34, 0.38, d),
    );
    pose.handR.set(
      pose.ribcage.x + THREE.MathUtils.lerp(-0.16, -0.46, d),
      pose.ribcage.y + 0.06 + br,
      pose.ribcage.z + THREE.MathUtils.lerp(0.32, -0.04, d),
    );
    pose.elbowPoleL.set(0.82, -0.36, 0.44).normalize();
    pose.elbowPoleR.set(-0.82, -0.36, -0.44).normalize();
    pose.knucklesL = new THREE.Vector3(0.25, 0.52 * d, 0.82).normalize();
    pose.knucklesR = new THREE.Vector3(-0.45, -0.78 * d, 0.44).normalize();

    if (variant === 1) mirrorPoseAcrossX(pose);
    return finish(pose, 0.6 + d * 0.28);
  }

  if (kind === 'taichi_golden_rooster') {
    const pose = makeStandingBase(0.86, 0.01, 0.1);
    pose.pelvis.x = 0.04;
    pose.ribcage.x = 0.04;
    pose.head.x = 0.04;

    pose.footL.set(0.08, 0.004, 0.02);
    pose.footR.set(-0.12, 0.006 + 0.42 * d, 0.04 + 0.18 * d);
    pose.footForwardR = new THREE.Vector3(0, -0.44 * d, 0.9).normalize();
    pose.kneePoleL.set(0.22, 0.12, 0.97).normalize();
    pose.kneePoleR.set(-0.14, 0.62, 0.77).normalize();

    const frontArc = Math.sin(THREE.MathUtils.clamp(d, 0, 1) * Math.PI) * 0.14;
    pose.handR.set(-0.18, 0.94 + 0.7 * d + br, 0.24 + frontArc);
    pose.handL.set(0.28, 1.08 - 0.22 * d, 0.22);
    pose.elbowPoleR.set(-0.82, -0.3, 0.49).normalize();
    pose.elbowPoleL.set(0.82, -0.35, -0.45).normalize();

    if (variant === 1) mirrorPoseAcrossX(pose);
    return finish(pose, 0.66 + d * 0.28);
  }

  if (kind === 'taichi_snake_creeps_down') {
    const sink = 0.27 * d;
    const shiftX = -0.2 * d;
    const lean = 0.22 * d;
    const pose = makeStandingBase(0.82 - sink, lean, 0.46);
    pose.pelvis.x = shiftX;
    pose.ribcage.x = shiftX + 0.08 * d;
    pose.head.x = shiftX + 0.12 * d;

    pose.footL.set(0.46, 0.004, 0.12);
    pose.footR.set(-0.46, 0.004, -0.04);
    pose.footForwardL = new THREE.Vector3(0.72, 0, 0.69).normalize();
    pose.footForwardR = new THREE.Vector3(-0.55, 0, 0.84).normalize();
    pose.kneePoleL.set(0.55, 0.45, 0.7).normalize();
    pose.kneePoleR.set(-0.75, 0.25, 0.61).normalize();

    pose.handL.set(shiftX + 0.24 + 0.14 * d, pose.pelvis.y + 0.34 - 0.22 * d, 0.32 + 0.06 * d);
    pose.handR.set(shiftX - 0.26 - 0.14 * d, pose.ribcage.y + 0.06 + 0.14 * d, 0.14 - 0.16 * d);
    pose.elbowPoleL.set(0.82, -0.28, 0.5).normalize();
    pose.elbowPoleR.set(-0.84, -0.25, -0.48).normalize();
    pose.knucklesR = new THREE.Vector3(-0.4, -0.8 * d, 0.45).normalize();

    if (variant === 1) mirrorPoseAcrossX(pose);
    return finish(pose, 0.64 + d * 0.34);
  }

  if (kind === 'qigong_hold_heavens') {
    if (subStyle === 'five_star') {
      // Five-Pointed Star (Utthita Tadasana): wide straight-leg stance with broad horizon arms
      const pose = makeStandingBase(0.86 + br * 0.4, 0, 0.44);
      pose.footL.set(0.44, 0.004, 0.02);
      pose.footR.set(-0.44, 0.004, 0.02);
      pose.handL.set(0.68, pose.ribcage.y + 0.06 + br, 0.04);
      pose.handR.set(-0.68, pose.ribcage.y + 0.06 + br, 0.04);
      pose.elbowPoleL.set(0.4, -0.8, -0.45).normalize();
      pose.elbowPoleR.set(-0.4, -0.8, -0.45).normalize();
      return finish(pose, 0.55);
    }

    const sky = THREE.MathUtils.clamp(d, 0, 1);
    const lift = 0.05 * Math.pow(sky, 1.5);
    const pose = makeStandingBase(0.85 + lift, -0.03 * sky, 0.16);
    pose.spineMid = computeCurvedSpineMid(
      pose.pelvis,
      pose.ribcage,
      pose.torsoForward,
      0.025 * sky,
    );

    pose.footL.set(0.16, 0.004 + lift * 0.82, 0.02);
    pose.footR.set(-0.16, 0.004 + lift * 0.82, 0.02);
    pose.footForwardL = new THREE.Vector3(0.14, -lift * 5.8, 0.99).normalize();
    pose.footForwardR = new THREE.Vector3(-0.14, -lift * 5.8, 0.99).normalize();

    const frontArc = Math.sin(sky * Math.PI) * 0.22;
    const hy = THREE.MathUtils.lerp(0.84, pose.head.y + 0.29, sky) + br * 0.5;
    const hz = THREE.MathUtils.lerp(0.24, 0.09, sky) + frontArc;
    const hx = THREE.MathUtils.lerp(0.13, 0.16, sky);

    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL.set(0.86, -0.22, 0.46).normalize();
    pose.elbowPoleR.set(-0.86, -0.22, 0.46).normalize();
    pose.knucklesL = new THREE.Vector3(-0.82 * sky, 0.25, 1 - 0.52 * sky).normalize();
    pose.knucklesR = new THREE.Vector3(0.82 * sky, 0.25, 1 - 0.52 * sky).normalize();
    return finish(pose, 0.55 + sky * 0.35);
  }

  if (kind === 'qigong_draw_bow') {
    const isAlt = variant === 0 && !isHold;
    const drawAmt = isAlt ? pulse2 : THREE.MathUtils.clamp(d, 0, 1);
    const sink = 0.21 * drawAmt;

    const pose = makeStandingBase(0.83 - sink, 0.015, 0.39);
    pose.footL.set(0.39, 0.004, 0.04);
    pose.footR.set(-0.39, 0.004, 0.04);
    pose.footForwardL = new THREE.Vector3(0.52, 0, 0.85).normalize();
    pose.footForwardR = new THREE.Vector3(-0.52, 0, 0.85).normalize();
    pose.kneePoleL.set(0.74, 0.18, 0.65).normalize();
    pose.kneePoleR.set(-0.74, 0.18, 0.65).normalize();

    const dir = isAlt ? sin : variant === 1 ? -d : d;
    const shootL = Math.max(0, dir);
    const shootR = Math.max(0, -dir);
    const ribY = pose.ribcage.y;

    pose.headForward = new THREE.Vector3(0.82 * dir, 0, 1 - 0.42 * Math.abs(dir)).normalize();

    pose.handL.set(
      0.11 + 0.41 * shootL + 0.12 * shootR,
      ribY - 0.02 + 0.06 * (shootL + shootR),
      0.39 - 0.17 * shootL - 0.08 * shootR,
    );
    pose.handR.set(
      -0.11 - 0.41 * shootR - 0.12 * shootL,
      ribY + 0.03 + 0.01 * (shootL + shootR),
      0.36 - 0.05 * shootL - 0.14 * shootR,
    );
    pose.elbowPoleL.set(0.86, -0.08 + 0.14 * shootR, 0.5).normalize();
    pose.elbowPoleR.set(-0.86, -0.08 + 0.14 * shootL, 0.5).normalize();
    return finish(pose, 0.62 + drawAmt * 0.32, isAlt ? swingPhase(t) : phaseIndex);
  }

  // 'qigong_zhan_zhuang' — Standing meditation (Tree-hugging, Dantian sphere, or Wei Tuo #1 Prayer frame)
  const breath = sin * 0.022;
  const pose = makeStandingBase(0.79 + breath * 0.7, 0.015, 0.18);
  pose.footL.set(0.18, 0.004, 0.02);
  pose.footR.set(-0.18, 0.004, 0.02);
  pose.kneePoleL.set(0.24, 0.15, 0.96).normalize();
  pose.kneePoleR.set(-0.24, 0.15, 0.96).normalize();

  if (subStyle === 'prayer_frame') {
    pose.handL.set(0.035, pose.ribcage.y - 0.02 + breath, 0.32);
    pose.handR.set(-0.035, pose.ribcage.y - 0.02 + breath, 0.32);
    pose.elbowPoleL.set(0.85, -0.45, 0.25).normalize();
    pose.elbowPoleR.set(-0.85, -0.45, 0.25).normalize();
    return finish(pose, 0.52 + 0.08 * wave);
  }

  const armY = variant === 1 ? pose.pelvis.y + 0.18 + breath * 0.8 : pose.ribcage.y - 0.03 + breath;
  pose.handL.set(0.15 + breath * 0.6, armY, 0.42 + breath * 0.7);
  pose.handR.set(-0.15 - breath * 0.6, armY, 0.42 + breath * 0.7);
  pose.elbowPoleL.set(0.86, -0.32, 0.39).normalize();
  pose.elbowPoleR.set(-0.86, -0.32, 0.39).normalize();
  return finish(pose, 0.56 + 0.08 * wave);
}
