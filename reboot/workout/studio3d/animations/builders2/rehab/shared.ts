import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import {
  easeInOut,
  keyframes,
  makeSeatedBase,
  makeStandingBase,
  positionBandBetween,
  swingPhase,
  type AnimationFrameOutput,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm, solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  clampPoseArms,
  mountHeldEquipment,
  type HeldEquipKind,
} from '@/reboot/workout/studio3d/animations/builders/common';

export type RehabEquipKind =
  | HeldEquipKind
  | 'foam_roller'
  | 'yoga_block'
  | 'lacrosse_ball'
  | 'balance_pad'
  | 'slant_board'
  | 'towel'
  | 'band_thighs'
  | 'band_feet'
  | 'band_ankle'
  | 'cable_ankle';

export const V_X = new THREE.Vector3(1, 0, 0);
export const V_Y = new THREE.Vector3(0, 1, 0);
export const V_Z = new THREE.Vector3(0, 0, 1);

export const MAT_TOP = 0.024;
export const CHAIR_SEAT_Y = 0.648;

export function v(x = 0, y = 0, z = 0): THREE.Vector3 {
  return new THREE.Vector3(x, y, z);
}

export function lerp(a: number, b: number, t: number): number {
  return THREE.MathUtils.lerp(a, b, t);
}

/** Smooth 0..1 wave (0 at start/end, 1 at 0.5) or subtle breathing hold when `isHold` is true. */
export function repWave(t: number, isHold: boolean, rom = 1): number {
  if (isHold) return Math.min(1.04, (0.94 + 0.04 * Math.sin(t * Math.PI * 2)) * rom);
  return (0.5 - 0.5 * Math.cos(t * Math.PI * 2)) * rom;
}

/** Set -> Move -> Hold -> Return timing curve (0..1) with matching phase index. */
export function setMoveHold(
  t: number,
  isHold: boolean,
  rom = 1,
): {
  amt: number;
  phase: 0 | 1 | 2 | 3;
} {
  if (isHold) {
    const phase: 0 | 1 | 2 | 3 = t < 0.2 ? 0 : t < 0.45 ? 1 : t < 0.8 ? 2 : 3;
    return { amt: (0.92 + 0.04 * Math.sin(t * Math.PI * 2)) * rom, phase };
  }
  const amt =
    keyframes(t, [
      [0, 0],
      [0.12, 0],
      [0.44, 1],
      [0.64, 1],
      [0.94, 0],
    ]) * rom;
  const phase: 0 | 1 | 2 | 3 = t < 0.12 ? 0 : t < 0.44 ? 1 : t < 0.64 ? 2 : 3;
  return { amt, phase };
}

/** Alternating left (+1) / right (-1) smooth pulse with optional holds. */
export function altPulses(
  t: number,
  isHold: boolean,
  rom = 1,
): { l: number; r: number; s: number; phase: 0 | 1 | 2 | 3 } {
  if (isHold) {
    return { l: 0.94 * rom, r: 0, s: 1, phase: 2 };
  }
  const l = t < 0.5 ? (0.5 - 0.5 * Math.cos(t * Math.PI * 4)) * rom : 0;
  const r = t >= 0.5 ? (0.5 - 0.5 * Math.cos((t - 0.5) * Math.PI * 4)) * rom : 0;
  return { l, r, s: l - r, phase: swingPhase(t) };
}

export function outFrame(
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

/** Stands `studioWall` so its front face sits cleanly at `at` along the requested side. */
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

/** Shows the wooden studio chair at `(0, 0, z)` and returns a calibrated seated base pose. */
export function makeChairSeated(
  eq: EquipmentSet,
  opts: {
    lean?: number;
    pelvisZ?: number;
    footZ?: number;
    stanceHalf?: number;
    chairZ?: number;
    pelvisY?: number;
  } = {},
): RigPose {
  const {
    lean = 0.03,
    pelvisZ = 0.04,
    footZ = 0.45,
    stanceHalf = 0.16,
    chairZ = 0,
    pelvisY = CHAIR_SEAT_Y,
  } = opts;
  const chair = showOddPart(eq, 'chair');
  chair.position.set(0, 0, chairZ);
  const pose = makeSeatedBase(pelvisY, pelvisZ, lean, footZ, stanceHalf);
  pose.pelvisForward = V_Z.clone();
  pose.pelvisRight = v(-1, 0, 0);
  pose.footL.y = 0.004;
  pose.footR.y = 0.004;
  pose.kneePoleL.set(0.08, 0.35, 0.93).normalize();
  pose.kneePoleR.set(-0.08, 0.35, 0.93).normalize();
  return pose;
}

/** Shows the studio chair ahead of the standing figure with light fingertip support on its backrest. */
export function makeBehindChairStanding(
  eq: EquipmentSet,
  pelvisY = 0.88,
  lean = 0.03,
  stanceHalf = 0.15,
): RigPose {
  const chair = showOddPart(eq, 'chair');
  // Chair backrest sits at chair.z - 0.20, top rail at y = 0.945 -> place backrest at z = 0.36
  chair.position.set(0, 0, 0.56);
  const pose = makeStandingBase(pelvisY, lean, stanceHalf);
  pose.footL.y = 0.004;
  pose.footR.y = 0.004;
  pose.handL.set(0.16, 0.96, 0.36);
  pose.handR.set(-0.16, 0.96, 0.36);
  pose.elbowPoleL.set(0.45, -0.78, -0.42).normalize();
  pose.elbowPoleR.set(-0.45, -0.78, -0.42).normalize();
  pose.handPostureL = 'flat';
  pose.handPostureR = 'flat';
  pose.handPalmNormalL = V_Y.clone();
  pose.handPalmNormalR = V_Y.clone();
  pose.handForwardL = V_Z.clone();
  pose.handForwardR = V_Z.clone();
  return pose;
}

/** Places `bandPost` at `postPos` rotated to face `targetPos`, returning the exact chrome ring anchor. */
export function placeRehabBandPost(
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

/** Places a resistance band loop cleanly around both thighs/knees based on the solved rig. */
export function placeBandAroundKnees(eq: EquipmentSet, pose: RigPose, along = 0.72): void {
  const rig = solveRig(pose);
  const pL = rig.L.hip.clone().lerp(rig.L.knee, along);
  const pR = rig.R.hip.clone().lerp(rig.R.knee, along);
  const band = eq.use('resistanceBand');
  const out = pL.clone().sub(pR).normalize();
  const oL = pL.clone().addScaledVector(out, 0.11);
  const oR = pR.clone().addScaledVector(out, -0.11);
  positionBandBetween(band, [
    oL.clone().add(v(0, 0.095, 0.02)),
    oR.clone().add(v(0, 0.095, 0.02)),
    oR.clone().add(v(0, -0.095, 0.02)),
    oL.clone().add(v(0, -0.095, 0.02)),
    oL.clone().add(v(0, 0.095, 0.02)),
  ]);
}

/** Places a mini-band loop cleanly around both shoes/forefeet. */
export function placeBandAroundFeet(eq: EquipmentSet, pose: RigPose): void {
  const band = eq.use('resistanceBand');
  const l = pose.footL.clone().add(v(0, 0.075, 0.1));
  const r = pose.footR.clone().add(v(0, 0.075, 0.1));
  positionBandBetween(band, [
    l.clone().add(v(0.065, 0.01, 0.05)),
    r.clone().add(v(-0.065, 0.01, 0.05)),
    r.clone().add(v(-0.065, -0.02, -0.06)),
    l.clone().add(v(0.065, -0.02, -0.06)),
    l.clone().add(v(0.065, 0.01, 0.05)),
  ]);
}

/** Mounts standard held equipment safely (ignoring non-held props handled directly by callers). */
export function mountStandardEquip(
  eq: EquipmentSet,
  pose: RigPose,
  equip: RehabEquipKind | undefined,
  opts?: Parameters<typeof mountHeldEquipment>[3],
): void {
  if (
    !equip ||
    equip === 'none' ||
    equip === 'foam_roller' ||
    equip === 'yoga_block' ||
    equip === 'lacrosse_ball' ||
    equip === 'balance_pad' ||
    equip === 'slant_board' ||
    equip === 'towel' ||
    equip === 'band_thighs' ||
    equip === 'band_feet' ||
    equip === 'band_ankle' ||
    equip === 'cable_ankle'
  ) {
    return;
  }
  clampPoseArms(pose);
  mountHeldEquipment(eq, pose, equip, opts);
}

/** Places a rolled or flat floor towel at the given world position. */
export function placeFloorTowel(
  eq: EquipmentSet,
  x: number,
  y: number,
  z: number,
  scrunch = 0.6,
  rotY = 0,
): void {
  const towel = eq.use('towel');
  towel.scrunch(scrunch);
  towel.root.position.set(x, y, z);
  towel.root.rotation.set(0, rotY, 0);
}

/** Places a yoga block centered cleanly at `center` with optional rotation. */
export function placeYogaBlockAt(
  eq: EquipmentSet,
  center: THREE.Vector3,
  rotX = 0,
  rotY = 0,
  rotZ = 0,
  scale: readonly [number, number, number] = [1, 1, 1],
): void {
  const block = eq.use('yogaBlock');
  block.root.scale.set(scale[0], scale[1], scale[2]);
  block.root.rotation.set(rotX, rotY, rotZ);
  // Local geometry is centered at y = +0.07
  const offset = v(0, 0.07 * scale[1], 0).applyEuler(block.root.rotation);
  block.root.position.copy(center).sub(offset);
}

/** Smoothly eases a single arm hand position while solving clean reach. */
export function solvedHand(pose: RigPose, side: 'L' | 'R'): THREE.Vector3 {
  return solveArm(pose, side).hand;
}

export { easeInOut };
