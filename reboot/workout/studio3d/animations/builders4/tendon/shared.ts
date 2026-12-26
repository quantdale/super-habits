import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  applyBarGrip,
  positionBandBetween,
  positionKettlebellAtHand,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  V_NY,
  V_X,
  V_Y,
  V_Z,
  type HeldEquipKind,
} from '@/reboot/workout/studio3d/animations/builders/common';

export type TendonEvalContext = {
  depth: number;
  phaseIndex: 0 | 1 | 2 | 3;
  cycle01: number;
  eq: EquipmentSet;
  equip: HeldEquipKind;
  rom: number;
  isHold: boolean;
  variant: number;
  t: number;
  sin: number;
  cos: number;
  wave: number;
  br: number;
  d: number;
  drive: number;
};

/**
 * Builds an orthonormal torso frame `(torsoForward, torsoRight)` strictly perpendicular to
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
 * Positions a compact leverage stick (`mobilityDowel`) perpendicular to the forearm (along
 * `thumbDir`, e.g. for pronation/supination windshield hammer levering).
 */
export function mountOffsetLeverageStick(
  dowelRoot: THREE.Object3D,
  pose: RigPose,
  side: 'L' | 'R',
  thumbDir: THREE.Vector3,
  offsetAlongThumb = 0.15,
): void {
  const { hand, handDir: forearmDir } = solveArm(pose, side);
  const shaft = thumbDir.clone().addScaledVector(forearmDir, -thumbDir.dot(forearmDir));
  if (shaft.lengthSq() < 1e-4) shaft.set(0, 1, 0);
  shaft.normalize();

  dowelRoot.scale.set(0.38, 1.15, 1.15);
  dowelRoot.quaternion.setFromUnitVectors(V_X, shaft);
  dowelRoot.position.copy(hand).addScaledVector(shaft, offsetAlongThumb);

  if (side === 'L') {
    pose.handGripAxisL = shaft.clone().negate();
  } else {
    pose.handGripAxisR = shaft.clone();
  }
}

/**
 * Positions a compact leverage stick (`mobilityDowel`) pointing along `shaftDir` in the
 * sagittal/deviation plane (extending forward for radial deviation or backward for ulnar
 * deviation), so wrist tilting visibly pitches the weighted end up and down.
 */
export function mountAxialLeverageStick(
  dowelRoot: THREE.Object3D,
  pose: RigPose,
  side: 'L' | 'R',
  shaftDir: THREE.Vector3,
  offsetAlongShaft = 0.27,
): void {
  const { hand } = solveArm(pose, side);
  const shaft = shaftDir.clone().normalize();

  dowelRoot.scale.set(0.38, 1.15, 1.15);
  dowelRoot.quaternion.setFromUnitVectors(V_X, shaft);
  dowelRoot.position.copy(hand).addScaledVector(shaft, offsetAlongShaft);

  // Neutral thumb-up grip axis perpendicular to forearm (+Y tilted slightly with deviation)
  const gripAxis = new THREE.Vector3(0, Math.abs(shaft.z), -shaft.y).normalize();
  if (side === 'L') {
    pose.handGripAxisL = gripAxis.negate();
  } else {
    pose.handGripAxisR = gripAxis;
  }
}

/** Places a kettlebell upside-down (cannonball upright above the fist) for bottoms-up presses. */
export function mountBottomsUpKettlebell(
  eq: EquipmentSet,
  pose: RigPose,
  side: 'L' | 'R',
  tiltDir?: THREE.Vector3,
): void {
  eq.kettlebell.visible = true;
  const hand = side === 'L' ? pose.handL : pose.handR;
  const handleUp = tiltDir ? tiltDir.clone().normalize() : V_NY.clone();
  positionKettlebellAtHand(eq.kettlebell, hand, handleUp, pose.torsoForward);
  if (side === 'L') {
    pose.handGripAxisL = new THREE.Vector3(-0.3, 0, 0.95).normalize();
  } else {
    pose.handGripAxisR = new THREE.Vector3(0.3, 0, 0.95).normalize();
  }
}

/**
 * Places `bandPost` at `postPos` rotated to face `targetPos`, returning the exact world ring
 * anchor position at `strapY`.
 */
export function placeBandPostAnchor(
  eq: EquipmentSet,
  postPos: THREE.Vector3,
  strapY: number,
  targetPos: THREE.Vector3,
): THREE.Vector3 {
  const post = eq.use('bandPost');
  post.root.position.set(postPos.x, 0, postPos.z);
  const toTarget = new THREE.Vector3(targetPos.x - postPos.x, 0, targetPos.z - postPos.z);
  const yaw = toTarget.lengthSq() > 1e-4 ? Math.atan2(-toTarget.x, -toTarget.z) : 0;
  post.root.rotation.set(0, yaw, 0);
  post.strap.position.y = THREE.MathUtils.clamp(strapY, 0.18, 2.08);
  const ringDir = toTarget.lengthSq() > 1e-4 ? toTarget.normalize() : new THREE.Vector3(0, 0, -1);
  return new THREE.Vector3(
    postPos.x + ringDir.x * 0.06,
    post.strap.position.y,
    postPos.z + ringDir.z * 0.06,
  );
}

/** Anchors a single-hand resistance band cleanly to a real `bandPost` upright. */
export function mountPostAnchoredBand(
  eq: EquipmentSet,
  handPos: THREE.Vector3,
  postPos: THREE.Vector3,
  strapY: number,
): void {
  const band = eq.use('resistanceBand');
  const ring = placeBandPostAnchor(eq, postPos, strapY, handPos);
  positionBandBetween(band, [ring, handPos]);
}

/** Places a real `steelMace` between both hands with the heavy globe extending past the lead hand. */
export function mountSteelMaceHands(
  eq: EquipmentSet,
  pose: RigPose,
  pommelHand: 'L' | 'R' = 'R',
  pommelOffset = -0.14,
): void {
  const mace = eq.use('steelMace');
  const p0 = pommelHand === 'R' ? pose.handR : pose.handL;
  const p1 = pommelHand === 'R' ? pose.handL : pose.handR;
  const dir = new THREE.Vector3().subVectors(p1, p0);
  if (dir.lengthSq() < 1e-5) dir.set(0, 1, 0);
  else dir.normalize();

  mace.root.quaternion.setFromUnitVectors(V_Y, dir);
  mace.root.position.copy(p0).addScaledVector(dir, pommelOffset);

  const barDir = new THREE.Vector3().subVectors(pose.handL, pose.handR).normalize();
  applyBarGrip(pose, 'pronated', barDir);
}

/** Smoothly clamps any foot target above floor surface so ankles never sink below y = 0. */
export function safeFloorVec(x: number, y: number, z: number): THREE.Vector3 {
  return new THREE.Vector3(x, Math.max(0.004, y), z);
}

export { V_Z };
