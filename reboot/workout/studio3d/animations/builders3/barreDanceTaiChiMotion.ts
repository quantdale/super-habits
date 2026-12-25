import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  aimLeg,
  computeCurvedSpineMid,
  makeStandingBase,
  swingPhase,
  type AnimationFrameOutput,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  mountHeldEquipment,
  showTurfTrack,
  type HeldEquipKind,
} from '@/reboot/workout/studio3d/animations/builders/common';

export type BarreDanceTaiChiKind =
  // Ballet & Barre Conditioning (14)
  | 'barre_first_plie'
  | 'barre_second_plie'
  | 'barre_releve_pulse'
  | 'barre_tendu_degage'
  | 'barre_rond_de_jambe'
  | 'barre_attitude_lift'
  | 'barre_arabesque_pulse'
  | 'barre_passe_retire'
  | 'barre_grand_battement'
  | 'barre_pretzel_seat'
  | 'barre_foldover_glute'
  | 'barre_port_de_bras'
  | 'floor_barre_turnout'
  | 'dance_grapevine_step'
  // Tai Chi (Taijiquan), Qigong & Somatic Flow (12)
  | 'taichi_commencing'
  | 'taichi_parting_wild_horse'
  | 'taichi_white_crane'
  | 'taichi_brush_knee'
  | 'taichi_wave_hands_clouds'
  | 'taichi_ward_off_push'
  | 'taichi_single_whip'
  | 'taichi_golden_rooster'
  | 'taichi_snake_creeps_down'
  | 'qigong_hold_heavens'
  | 'qigong_draw_bow'
  | 'qigong_zhan_zhuang';

export type BarreDanceTaiChiSpec = {
  kind: BarreDanceTaiChiKind;
  equip?: HeldEquipKind;
  rom?: number;
  isHold?: boolean;
  useBarre?: boolean;
  variant?: number;
};

/**
 * Exact 4-point C-infinity periodic Fourier interpolant hitting `v0, v1, v2, v3`
 * at `t = 0.00, 0.25, 0.50, 0.75` respectively and wrapping seamlessly back to `v0` at `t = 1.00`.
 */
function fourier4(
  cos: number,
  sin: number,
  cos2: number,
  v0: number,
  v1: number,
  v2: number,
  v3: number,
): number {
  const a0 = (v0 + v1 + v2 + v3) * 0.25;
  const a1 = (v0 - v2) * 0.5;
  const b1 = (v1 - v3) * 0.5;
  const a2 = (v0 - v1 + v2 - v3) * 0.25;
  return a0 + a1 * cos + b1 * sin + a2 * cos2;
}

/**
 * Mounts an unobstructed horizontal wooden ballet barre rail on the dancer's left (+X)
 * at x = +0.48, y = 0.95 (omitting the opaque side wall panel so the 3/4 camera stays clear).
 */
function mountSideBarre(eq: EquipmentSet): void {
  const dowel = eq.use('mobilityDowel');
  dowel.root.rotation.set(0, Math.PI / 2, 0);
  dowel.root.position.set(0.48, 0.95, 0.04);
}

/** Places the dancer's left hand lightly on top of the lateral wooden studio barre. */
function restLeftHandOnSideBarre(pose: RigPose): void {
  pose.handL.set(0.455, 0.985, 0.12);
  pose.elbowPoleL.set(0.24, -0.58, -0.78).normalize();
  pose.handPostureL = 'flat';
  pose.handPalmNormalL = new THREE.Vector3(0, 1, 0);
  pose.handForwardL = new THREE.Vector3(0.35, 0, 0.94).normalize();
}

/** Mirrors a standing/bow-stance RigPose across X so `variant === 1` can showcase the opposite lead side. */
function mirrorPoseAcrossX(pose: RigPose): void {
  const flipX = (v?: THREE.Vector3) => {
    if (v) v.x = -v.x;
  };
  const swapVec = (a: THREE.Vector3, b: THREE.Vector3) => {
    const tx = a.x;
    const ty = a.y;
    const tz = a.z;
    a.set(-b.x, b.y, b.z);
    b.set(-tx, ty, tz);
  };
  const swapOptVec = (
    keyL: 'footForwardL' | 'knucklesL' | 'handForwardL' | 'handPalmNormalL' | 'handGripAxisL',
    keyR: 'footForwardR' | 'knucklesR' | 'handForwardR' | 'handPalmNormalR' | 'handGripAxisR',
  ) => {
    const l = pose[keyL];
    const r = pose[keyR];
    pose[keyL] = r ? new THREE.Vector3(-r.x, r.y, r.z) : undefined;
    pose[keyR] = l ? new THREE.Vector3(-l.x, l.y, l.z) : undefined;
  };

  flipX(pose.pelvis);
  flipX(pose.ribcage);
  flipX(pose.head);
  flipX(pose.spineMid);
  flipX(pose.torsoForward);
  flipX(pose.pelvisForward);
  flipX(pose.headForward);

  // Right vector flips direction AND orientation under reflection across X: (-rx, ry, rz) negated -> (rx, -ry, -rz)
  pose.torsoRight.set(pose.torsoRight.x, -pose.torsoRight.y, -pose.torsoRight.z);
  if (pose.pelvisRight) {
    pose.pelvisRight.set(pose.pelvisRight.x, -pose.pelvisRight.y, -pose.pelvisRight.z);
  }

  swapVec(pose.handL, pose.handR);
  swapVec(pose.footL, pose.footR);
  swapVec(pose.elbowPoleL, pose.elbowPoleR);
  swapVec(pose.kneePoleL, pose.kneePoleR);

  swapOptVec('footForwardL', 'footForwardR');
  swapOptVec('knucklesL', 'knucklesR');
  swapOptVec('handForwardL', 'handForwardR');
  swapOptVec('handPalmNormalL', 'handPalmNormalR');
  swapOptVec('handGripAxisL', 'handGripAxisR');

  const postL = pose.handPostureL;
  pose.handPostureL = pose.handPostureR;
  pose.handPostureR = postL;
}

export function createBarreDanceTaiChiEvaluator(spec: BarreDanceTaiChiSpec): ExerciseEvaluator {
  const { kind, equip = 'none', rom = 1, isHold = false, useBarre = false, variant = 0 } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const t = ((cycle01 % 1) + 1) % 1;
    const rad = t * Math.PI * 2;
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);
    const sin2 = Math.sin(rad * 2);
    const cos2 = Math.cos(rad * 2);
    const wave = 0.5 - 0.5 * cos;
    const pulse2 = 0.5 - 0.5 * cos2;
    const romClamped = THREE.MathUtils.clamp(rom, 0.35, 1.25);
    const d = isHold ? (0.82 + sin * 0.05) * romClamped : depth * romClamped;
    const br = sin * 0.016;

    const finish = (
      pose: RigPose,
      contraction01: number,
      outPhase: 0 | 1 | 2 | 3 = phaseIndex,
      activeSide: 'L' | 'R' = 'R',
    ): AnimationFrameOutput => {
      if (equip !== 'none') {
        mountHeldEquipment(eq, pose, equip, { activeSide });
      }
      return {
        pose,
        phaseIndex: outPhase,
        contraction01: THREE.MathUtils.clamp(contraction01, 0, 1),
        cycle01,
      };
    };

    // =======================================================================
    // 1. BALLET & BARRE CONDITIONING (14)
    // =======================================================================

    if (kind === 'barre_first_plie') {
      eq.floorMat.visible = true;
      const onBarre = useBarre || variant === 1;
      if (onBarre) mountSideBarre(eq);

      const sink = 0.21 * d;
      const pose = makeStandingBase(0.86 - sink, 0.01, 0.09);
      pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.022);
      pose.footL.set(0.092, 0.004, 0.02);
      pose.footR.set(-0.092, 0.004, 0.02);
      pose.footForwardL = new THREE.Vector3(0.68, 0, 0.73).normalize();
      pose.footForwardR = new THREE.Vector3(-0.68, 0, 0.73).normalize();
      pose.kneePoleL.set(0.78, 0.14, 0.61).normalize();
      pose.kneePoleR.set(-0.78, 0.14, 0.61).normalize();

      // Graceful port de bras from rounded 1st to wide 2nd as knees plie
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

      if (variant === 1) {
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

      // Variant 0: tendu/degage devant-croise; Variant 1: tendu/degage a la seconde / derriere
      const outX = variant === 1 ? -0.09 - 0.38 * d : -0.09 - 0.22 * d;
      const outZ = variant === 1 ? 0.02 - 0.12 * d : 0.03 + 0.35 * d;
      const brushY = 0.004 + (variant === 1 ? 0.095 : 0.075) * d;
      pose.footR.set(outX, brushY, outZ);
      pose.footForwardR = new THREE.Vector3(-0.62, -0.45 * d, 0.64).normalize();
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

      // En dehors D-sweep: passes close at t=0 -> front (t=0.25) -> side (t=0.50) -> back (t=0.75) -> close
      const sweepScale = isHold ? 0.85 : romClamped;
      const rx = -0.092 - 0.35 * wave * sweepScale;
      const rz = 0.02 + 0.34 * sin * sweepScale;
      const airLift = variant === 1 ? 0.22 : 0.065;
      const ry = 0.006 + airLift * wave + 0.03 * pulse2;
      pose.footR.set(rx, ry, rz);
      pose.footForwardR = new THREE.Vector3(
        -0.55 - 0.25 * wave,
        -0.42 * wave,
        0.45 + 0.4 * sin,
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
        // Attitude derriere: bent knee turned out behind
        pose.footR.set(-0.08 + 0.03 * d, 0.008 + 0.48 * d, -0.04 - 0.38 * d);
        pose.kneePoleR.set(-0.88, -0.22, -0.42).normalize();
        pose.footForwardR = new THREE.Vector3(0.42, 0.34 * d, -0.84).normalize();
      } else {
        // Attitude devant: bent knee turned out wide with foot curved across in front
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

      // Truly straight elevated rear arabesque leg pulsing upward
      const legPitch = 1.02 + 0.34 * d;
      const legDir = new THREE.Vector3(-0.1, -Math.cos(legPitch), -Math.sin(legPitch)).normalize();
      const toeDir = new THREE.Vector3(-0.22, -Math.cos(legPitch) * 0.55, -0.95).normalize();
      aimLeg(pose, 'R', legDir, legDir, toeDir);
      pose.kneePoleR.set(-0.75, -0.45, -0.48).normalize();
      if (pose.footR.y < 0.06) pose.footR.y = 0.06;

      if (variant === 1) {
        // Deuxieme / opposition arabesque arms
        pose.handR.set(-0.14, pose.ribcage.y + 0.18 + br, pose.ribcage.z + 0.44);
        pose.elbowPoleR.set(-0.78, -0.36, -0.5).normalize();
        if (useBarre) {
          restLeftHandOnSideBarre(pose);
        } else {
          pose.handL.set(0.45, pose.ribcage.y + 0.06, pose.ribcage.z - 0.14);
          pose.elbowPoleL.set(0.82, -0.35, -0.45).normalize();
        }
      } else {
        // Classical 1st arabesque arms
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

      // Working toe draws cleanly beside supporting knee with strong lateral turnout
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

      // Controlled high straight-leg ballet brush/kick (variant 0: devant-croise; variant 1: a la seconde)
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
        // High 5th arms keep lateral space 100% open for grand battement a la seconde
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
      const pulse = variant === 1 ? 0.1 + 0.1 * pulse2 : 0.18 * d;
      const sweepZ = variant === 1 ? 0.12 * d : 0;

      const pelvis = new THREE.Vector3(0.05, 0.16, -0.04);
      const ribcage = new THREE.Vector3(0.11, 0.57, 0.05);
      const head = new THREE.Vector3(0.14, 0.76, 0.09);
      const torsoForward = new THREE.Vector3(0.22, -0.16, 0.96).normalize();
      const torsoRight = new THREE.Vector3(-0.97, 0, 0.22).normalize();

      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.02),
        torsoForward,
        torsoRight,
        // Front left leg folded in 90-degree external rotation on mat (foot.y >= 0.08 keeps ankle >= 0)
        footL: new THREE.Vector3(-0.02, 0.085, 0.44),
        // Rear right leg bent in 90-degree internal rotation pulsing upward from outer glute
        footR: new THREE.Vector3(-0.44, 0.095 + pulse, -0.38 + sweepZ),
        handL: new THREE.Vector3(0.38, 0.09, 0.16),
        handR: new THREE.Vector3(-0.34, 0.56 + br, 0.18),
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
      const useWallSupport = variant === 1 || useBarre;
      const pulse = 0.22 * d;

      if (useWallSupport) {
        const dowel = eq.use('mobilityDowel');
        dowel.root.rotation.set(0, 0, 0);
        dowel.root.position.set(0, 0.94, 0.65);

        const pelvis = new THREE.Vector3(0.02, 0.82, -0.04);
        const ribcage = new THREE.Vector3(0, 0.94, 0.36);
        const head = new THREE.Vector3(0, 1.01, 0.54);
        const torsoForward = new THREE.Vector3(0, -0.92, 0.39).normalize();

        const pose: RigPose = {
          pelvis,
          ribcage,
          head,
          torsoForward,
          torsoRight: new THREE.Vector3(-1, 0, 0),
          handL: new THREE.Vector3(0.22, 0.96, 0.64),
          handR: new THREE.Vector3(-0.22, 0.96, 0.64),
          footL: new THREE.Vector3(0.08, 0.004, -0.02),
          footR: new THREE.Vector3(-0.1, 0.56 + pulse, -0.72 + pulse * 0.1),
          elbowPoleL: new THREE.Vector3(0.62, -0.68, -0.39).normalize(),
          elbowPoleR: new THREE.Vector3(-0.62, -0.68, -0.39).normalize(),
          kneePoleL: new THREE.Vector3(0.18, 0.12, 0.98).normalize(),
          kneePoleR: new THREE.Vector3(-0.34, -0.86, -0.38).normalize(),
          footForwardR: new THREE.Vector3(0, 0.52, -0.85).normalize(),
          headForward: new THREE.Vector3(0, -0.55, 0.83).normalize(),
          handPostureL: 'flat',
          handPostureR: 'flat',
        };
        return finish(pose, 0.72 + d * 0.25);
      }

      const box = eq.use('plyoBox');
      box.root.position.set(0, 0, 0.68);

      const pelvis = new THREE.Vector3(0.02, 0.8, -0.06);
      const ribcage = new THREE.Vector3(0, 0.89, 0.36);
      const head = new THREE.Vector3(0, 0.94, 0.55);
      const torsoForward = new THREE.Vector3(0, -0.96, 0.28).normalize();

      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.2, 0.53, 0.54),
        handR: new THREE.Vector3(-0.2, 0.53, 0.54),
        footL: new THREE.Vector3(0.08, 0.004, -0.06),
        footR: new THREE.Vector3(-0.1, 0.56 + pulse, -0.74 + pulse * 0.1),
        elbowPoleL: new THREE.Vector3(0.55, 0.2, -0.81).normalize(),
        elbowPoleR: new THREE.Vector3(-0.55, 0.2, -0.81).normalize(),
        kneePoleL: new THREE.Vector3(0.18, 0.12, 0.98).normalize(),
        kneePoleR: new THREE.Vector3(-0.34, -0.86, -0.38).normalize(),
        footForwardR: new THREE.Vector3(0, 0.52, -0.85).normalize(),
        headForward: new THREE.Vector3(0, -0.72, 0.69).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      };
      return finish(pose, 0.72 + d * 0.25);
    }

    if (kind === 'barre_port_de_bras') {
      eq.floorMat.visible = true;

      // 4-phase grand port de bras: Bras bas (t=0) -> 1st front (t=0.25) -> High 5th cambre (t=0.50) -> Wide 2nd (t=0.75)
      const cambre = wave; // peaks smoothly at t = 0.50
      const sideSway = variant === 1 ? sin * 0.08 : 0;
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

      // Supine on mat: Frog-diamond plie turnout (d=0) -> extended ballet V/straddle turnout (d=1)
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

      // Step-cross-step-tap lateral weave with crisp Z separation during behind-cross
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

    // =======================================================================
    // 2. TAI CHI (TAIJIQUAN), QIGONG & SOMATIC FLOW (12)
    // =======================================================================

    if (kind === 'taichi_commencing') {
      eq.floorMat.visible = true;

      // Qi Shi 4-stage flow: soft stand -> float wrists to shoulders -> sink elbows & knees -> press gently down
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
      eq.floorMat.visible = true;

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

      // From holding the Tai Chi sphere to diagonal upward ward-off & hip press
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
      eq.floorMat.visible = true;

      // Empty stance (Xu Bu): weight rooted on rear leg, front toe touching lightly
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

      // Right wing floats high above temple; left palm guards outside left hip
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
      eq.floorMat.visible = true;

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

      // Lower palm brushes past lead knee while rear palm pushes smoothly forward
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
      eq.floorMat.visible = true;

      // Yun Shou: lateral weight shift + waist turn + alternating vertical cloud circles (18cm+ clear of torso!)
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

      // Hands orbit smoothly in front of chest/navel (z = 0.38..0.44) with outward+forward elbow poles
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
      eq.floorMat.visible = true;

      // Grasp Sparrow's Tail 4-stage loop: Ward-Off (t=0) -> Roll-Back (t=0.25) -> Withdraw/Press (t=0.50) -> Push (t=0.75)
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
      eq.floorMat.visible = true;

      // Dan Bian: wide bow stance extending left palm open forward and right hook-hand out laterally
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
      eq.floorMat.visible = true;

      // Jin Ji Du Li: single-leg knee-lift balance raising same-side palm overhead, opposite palm pressing down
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
      eq.floorMat.visible = true;

      // Xia Shi: deep lateral Cossack-like sink along wide stance with sweeping low & high-guarding palms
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
      eq.floorMat.visible = true;

      // Ba Duan Jin #1: sweeping arms overhead with palms pressed skyward + gentle heel lift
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

      // Forward arc clears chest & face cleanly while rising from dan-tian to skyward press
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
      eq.floorMat.visible = true;

      // Ba Duan Jin #2: deep horse stance Ma-Bu drawing imaginary bow across chest left/right
      // Keeps hands (z >= 0.22..0.39) & outward/forward elbows 18cm+ clear of chest!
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

      // Smooth bipolar bow direction: +1 = shoot left (+X), -1 = shoot right (-X), 0 = center cross gather
      const dir = isAlt ? sin : variant === 1 ? -d : d;
      const shootL = Math.max(0, dir);
      const shootR = Math.max(0, -dir);
      const ribY = pose.ribcage.y;

      pose.headForward = new THREE.Vector3(0.82 * dir, 0, 1 - 0.42 * Math.abs(dir)).normalize();

      // Center gather sits 39cm in front of spine; bow hand pushes wide laterally; string hand pulls to own shoulder at z = 0.31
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

    // 'qigong_zhan_zhuang' — Standing meditation tree-hugging rounded arms with calm breathing micro-motion
    eq.floorMat.visible = true;
    const breath = sin * 0.022;
    const pose = makeStandingBase(0.79 + breath * 0.7, 0.015, 0.18);
    pose.footL.set(0.18, 0.004, 0.02);
    pose.footR.set(-0.18, 0.004, 0.02);
    pose.kneePoleL.set(0.24, 0.15, 0.96).normalize();
    pose.kneePoleR.set(-0.24, 0.15, 0.96).normalize();

    const armY =
      variant === 1 ? pose.pelvis.y + 0.18 + breath * 0.8 : pose.ribcage.y - 0.03 + breath;
    pose.handL.set(0.15 + breath * 0.6, armY, 0.42 + breath * 0.7);
    pose.handR.set(-0.15 - breath * 0.6, armY, 0.42 + breath * 0.7);
    pose.elbowPoleL.set(0.86, -0.32, 0.39).normalize();
    pose.elbowPoleR.set(-0.86, -0.32, 0.39).normalize();
    return finish(pose, 0.56 + 0.08 * wave);
  };
}
