import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import {
  makeSeatedBase,
  type AnimationFrameOutput,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  clampPoseArms,
  mountHeldEquipment,
  type HeldEquipKind,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

export type ClinicalEquipKind =
  | HeldEquipKind
  | 'axle'
  | 'pinch_block'
  | 'yoga_block'
  | 'pack'
  | 'sled_drag'
  | 'foam_roller'
  | 'cones'
  | 'band_knees'
  | 'towel_prop';

export const V_X = new THREE.Vector3(1, 0, 0);
export const V_Y = new THREE.Vector3(0, 1, 0);
export const V_Z = new THREE.Vector3(0, 0, 1);

export function v(x = 0, y = 0, z = 0): THREE.Vector3 {
  return new THREE.Vector3(x, y, z);
}

export function lerp(a: number, b: number, t: number): number {
  return THREE.MathUtils.lerp(a, b, t);
}

export function applyRotatedTrunk(
  pose: RigPose,
  pelvis: THREE.Vector3,
  leanRad: number,
  yawRad: number,
): void {
  const sinL = Math.sin(leanRad);
  const cosL = Math.cos(leanRad);
  const sinY = Math.sin(yawRad);
  const cosY = Math.cos(yawRad);
  const spineDir = new THREE.Vector3(sinY * sinL, cosL, cosY * sinL);
  pose.pelvis.copy(pelvis);
  pose.ribcage.copy(pelvis).addScaledVector(spineDir, 0.44);
  pose.head.copy(pelvis).addScaledVector(spineDir, 0.64);
  pose.torsoForward.set(sinY * cosL, -sinL, cosY * cosL).normalize();
  pose.torsoRight.set(-cosY, 0, sinY).normalize();
}

/** Places `bandPost` at `postPos` rotated to face `targetPos`, returning the exact chrome ring anchor. */
export function placeClinicalBandPost(
  eq: EquipmentSet,
  postPos: THREE.Vector3,
  strapY: number,
  targetPos: THREE.Vector3,
): THREE.Vector3 {
  const post = eq.use('bandPost');
  post.root.position.set(postPos.x, 0, postPos.z);
  const toTarget = v(targetPos.x - postPos.x, 0, targetPos.z - postPos.z);
  const yaw = toTarget.lengthSq() > 1e-4 ? Math.atan2(-toTarget.x, -toTarget.z) : 0;
  post.root.rotation.set(0, yaw, 0);
  post.strap.position.y = THREE.MathUtils.clamp(strapY, 0.18, 2.08);
  const ringDir = toTarget.lengthSq() > 1e-4 ? toTarget.normalize() : v(0, 0, -1);
  return v(postPos.x + ringDir.x * 0.06, post.strap.position.y, postPos.z + ringDir.z * 0.06);
}

export function placeWallFace(
  eq: EquipmentSet,
  side: 'front' | 'behind' | 'left' | 'right',
  at: number,
): THREE.Group {
  const root = eq.use('studioWall').root;
  const ahead = side === 'front' || side === 'left';
  const along = at + (ahead ? -0.395 : 0.395);
  if (side === 'front' || side === 'behind') {
    root.rotation.y = ahead ? Math.PI : 0;
    root.position.set(0, 0, along);
  } else {
    root.rotation.y = ahead ? -Math.PI / 2 : Math.PI / 2;
    root.position.set(along, 0, 0);
  }
  return root;
}

export function makeClinicalChair(
  eq: EquipmentSet,
  opts: { lean?: number; pelvisZ?: number; footZ?: number; stanceHalf?: number } = {},
): RigPose {
  const { lean = 0.03, pelvisZ = 0.04, footZ = 0.46, stanceHalf = 0.17 } = opts;
  showOddPart(eq, 'chair').position.set(0, 0, 0);
  const pose = makeSeatedBase(0.618, pelvisZ, lean, footZ, stanceHalf);
  pose.footL.y = 0.004;
  pose.footR.y = 0.004;
  pose.kneePoleL.set(0.08, 0.35, 0.93).normalize();
  pose.kneePoleR.set(-0.08, 0.35, 0.93).normalize();
  return pose;
}

/** Mounts the 3D rucksack backpack cleanly onto the torso ribcage frame. */
export function wearRucksack(eq: EquipmentSet, pose: RigPose): void {
  const up = pose.ribcage.clone().sub(pose.pelvis).normalize();
  const left = pose.torsoRight.clone().negate();
  left.addScaledVector(up, -left.dot(up)).normalize();
  const front = left.clone().cross(up).normalize();
  const pack = showOddPart(eq, 'pack');
  pack.position.copy(pose.ribcage);
  pack.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(left, up, front));
}

export function mountClinicalHeldEquip(
  eq: EquipmentSet,
  pose: RigPose,
  equip: ClinicalEquipKind | undefined,
  opts?: Parameters<typeof mountHeldEquipment>[3],
): void {
  if (
    !equip ||
    equip === 'none' ||
    equip === 'axle' ||
    equip === 'pinch_block' ||
    equip === 'yoga_block' ||
    equip === 'pack' ||
    equip === 'sled_drag' ||
    equip === 'foam_roller' ||
    equip === 'cones' ||
    equip === 'band_knees' ||
    equip === 'towel_prop'
  ) {
    return;
  }
  clampPoseArms(pose);
  mountHeldEquipment(eq, pose, equip, opts);
}

export function outClinical(
  ctx: ExerciseAnimContext,
  pose: RigPose,
  phaseIndex: 0 | 1 | 2 | 3,
  contraction01: number,
): AnimationFrameOutput {
  clampPoseArms(pose);
  return {
    pose,
    phaseIndex,
    contraction01: THREE.MathUtils.clamp(contraction01, 0, 1),
    cycle01: ctx.cycle01,
  };
}
