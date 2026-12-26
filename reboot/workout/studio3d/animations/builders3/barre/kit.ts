import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import type { AnimationFrameOutput } from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  mountHeldEquipment,
  type HeldEquipKind,
} from '@/reboot/workout/studio3d/animations/builders/common';

export type BarreFrameTiming = {
  t: number;
  rad: number;
  sin: number;
  cos: number;
  sin2: number;
  cos2: number;
  wave: number;
  pulse2: number;
  romClamped: number;
  d: number;
  br: number;
  phaseIndex: 0 | 1 | 2 | 3;
  cycle01: number;
};

/**
 * Exact 4-point C-infinity periodic Fourier interpolant hitting `v0, v1, v2, v3`
 * at `t = 0.00, 0.25, 0.50, 0.75` respectively and wrapping seamlessly back to `v0` at `t = 1.00`.
 */
export function fourier4(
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
 * Mounts the freestanding studio wooden ballet barre cleanly on the dancer's left (+X)
 * at x = +0.52 (rail height y = 0.95) so the 3/4 camera stays completely unobstructed.
 */
export function mountSideBarre(eq: EquipmentSet): void {
  const barre = eq.use('balletBarre');
  barre.root.rotation.set(0, Math.PI / 2, 0);
  barre.root.position.set(0.52, 0, 0.04);
}

/** Mounts the freestanding wooden ballet barre directly in front (+Z) for foldover glute drills. */
export function mountFrontBarre(eq: EquipmentSet, z = 0.65): void {
  const barre = eq.use('balletBarre');
  barre.root.rotation.set(0, 0, 0);
  barre.root.position.set(0, 0, z);
}

/** Places the dancer's left hand lightly on top of the lateral wooden studio barre. */
export function restLeftHandOnSideBarre(pose: RigPose): void {
  pose.handL.set(0.495, 0.985, 0.12);
  pose.elbowPoleL.set(0.24, -0.58, -0.78).normalize();
  pose.handPostureL = 'flat';
  pose.handPalmNormalL = new THREE.Vector3(0, 1, 0);
  pose.handForwardL = new THREE.Vector3(0.35, 0, 0.94).normalize();
}

/** Mirrors a standing/bow-stance RigPose across X so `variant === 1` showcases the opposite lead side. */
export function mirrorPoseAcrossX(pose: RigPose): void {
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

export function finishBarreFrame(
  eq: EquipmentSet,
  equip: HeldEquipKind,
  pose: RigPose,
  contraction01: number,
  outPhase: 0 | 1 | 2 | 3,
  cycle01: number,
  activeSide: 'L' | 'R' = 'R',
): AnimationFrameOutput {
  if (equip !== 'none') {
    mountHeldEquipment(eq, pose, equip, { activeSide });
  }
  return {
    pose,
    phaseIndex: outPhase,
    contraction01: THREE.MathUtils.clamp(contraction01, 0, 1),
    cycle01,
  };
}
