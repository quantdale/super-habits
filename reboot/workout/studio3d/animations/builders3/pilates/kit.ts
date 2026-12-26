import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

export const UP = new THREE.Vector3(0, 1, 0);
export const FWD_Z = new THREE.Vector3(0, 0, 1);

export type PilatesFrameTiming = {
  t: number;
  rad: number;
  sin: number;
  cos: number;
  wave: number;
  pulse2: number;
  d: number;
  drive: number;
  br: number;
  rom: number;
  phaseIndex: 0 | 1 | 2 | 3;
  cycle01: number;
};

/**
 * Orthonormal torso frame `(torsoForward, torsoRight)` strictly perpendicular to
 * `spineDir = normalize(ribcage - pelvis)` and rotated by `twistRad` around `spineDir`.
 */
export function buildOrthoTorsoFrame(
  pelvis: THREE.Vector3,
  ribcage: THREE.Vector3,
  rightHint: THREE.Vector3,
  twistRad = 0,
): { spineDir: THREE.Vector3; torsoForward: THREE.Vector3; torsoRight: THREE.Vector3 } {
  const spineDir = new THREE.Vector3().subVectors(ribcage, pelvis);
  if (spineDir.lengthSq() < 1e-6) spineDir.set(0, 1, 0);
  else spineDir.normalize();

  const baseRight = rightHint.clone().addScaledVector(spineDir, -rightHint.dot(spineDir));
  if (baseRight.lengthSq() < 1e-5) baseRight.set(-1, 0, 0);
  baseRight.normalize();

  const baseFwd = new THREE.Vector3().crossVectors(spineDir, baseRight).normalize();
  const c = Math.cos(twistRad);
  const s = Math.sin(twistRad);
  const torsoForward = baseFwd.clone().multiplyScalar(c).addScaledVector(baseRight, -s).normalize();
  const torsoRight = baseRight.clone().multiplyScalar(c).addScaledVector(baseFwd, s).normalize();
  return { spineDir, torsoForward, torsoRight };
}

/**
 * Places floor slider discs cleanly under the active gliding foot/hand contacts.
 * Automatically grounds each disc onto `floorMat` (y = 0.024) when inside the mat footprint,
 * or directly onto the studio deck (y = 0.002) when gliding wider/farther than the mat.
 */
export function placeFloorSliders(
  eq: EquipmentSet,
  posL: THREE.Vector3 | null,
  posR: THREE.Vector3 | null,
  offsetZ = 0,
): void {
  const sliders = eq.use('floorSliders');
  const matOn = eq.floorMat.visible;
  const surfaceAt = (x: number, z: number) =>
    matOn && Math.abs(x) <= 0.41 && Math.abs(z) <= 0.96 ? 0.024 : 0.002;

  if (posL) {
    const z = posL.z + offsetZ;
    sliders.discL.visible = true;
    sliders.discL.position.set(posL.x, surfaceAt(posL.x, z), z);
  } else {
    sliders.discL.visible = false;
  }
  if (posR) {
    const z = posR.z + offsetZ;
    sliders.discR.visible = true;
    sliders.discR.position.set(posR.x, surfaceAt(posR.x, z), z);
  } else {
    sliders.discR.visible = false;
  }
}

/** Mirrors a RigPose across X so opposite lead sides (e.g., sprinter right stance) render authentically. */
export function mirrorPilatesPoseX(pose: RigPose): void {
  const flipX = (v?: THREE.Vector3) => {
    if (v) v.x = -v.x;
  };
  const swapVec = (a: THREE.Vector3, b: THREE.Vector3) => {
    const { x, y, z } = a;
    a.set(-b.x, b.y, b.z);
    b.set(-x, y, z);
  };
  const swapOpt = (
    kL: 'footForwardL' | 'handForwardL' | 'handPalmNormalL',
    kR: 'footForwardR' | 'handForwardR' | 'handPalmNormalR',
  ) => {
    const l = pose[kL];
    const r = pose[kR];
    pose[kL] = r ? new THREE.Vector3(-r.x, r.y, r.z) : undefined;
    pose[kR] = l ? new THREE.Vector3(-l.x, l.y, l.z) : undefined;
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
  swapOpt('footForwardL', 'footForwardR');
  swapOpt('handForwardL', 'handForwardR');
  swapOpt('handPalmNormalL', 'handPalmNormalR');
  const postL = pose.handPostureL;
  pose.handPostureL = pose.handPostureR;
  pose.handPostureR = postL;
}
