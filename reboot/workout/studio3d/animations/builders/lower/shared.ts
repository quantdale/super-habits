import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  easeInOut,
  makeStandingBase,
  positionBandBetween,
  positionSegmentBetween,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import { FOOT_DIMS, RIG_DIMS, type RigPose, type Side } from '@/reboot/workout/studio3d/rigTypes';

export type Phase = 0 | 1 | 2 | 3;

export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** A direction, normalised. */
export const dir = (x: number, y: number, z: number) => v(x, y, z).normalize();
export const { lerp, clamp } = THREE.MathUtils;
/** +1 for the left side of the body, which is +X, and -1 for the right. */
export const signOf = (side: Side): 1 | -1 => (side === 'L' ? 1 : -1);
export const other = (side: Side): Side => (side === 'L' ? 'R' : 'L');

/** Eased value between `[cycle, value]` keys that holds its first and last value outside them. */
export function ramp(t: number, keys: readonly (readonly [number, number])[]): number {
  const next = keys.findIndex(([at]) => at > t);
  if (next === 0) return keys[0][1];
  if (next < 0) return keys[keys.length - 1][1];
  const [[t0, from], [t1, to]] = [keys[next - 1], keys[next]];
  return lerp(from, to, easeInOut((t - t0) / (t1 - t0)));
}

/** Longest hip-to-ankle distance that still leaves a hint of bend in the knee. */
const LEG_REACH = 0.82;

/** Pelvis height for a tall stand when each foot is `stanceHalf` out and `dz` ahead of its hip. */
export function standHeight(stanceHalf: number, dz = 0.04): number {
  const dx = stanceHalf - RIG_DIMS.hipHalfWidth;
  return RIG_DIMS.ankleHeight + Math.sqrt(LEG_REACH ** 2 - dx ** 2 - dz ** 2);
}

/** Stands the figure up with its trunk tipped `lean` radians forward over the pelvis. */
export function trunkPose(y: number, z: number, lean: number, x = 0): RigPose {
  const pose = makeStandingBase(y, lean, 0.16);
  setTrunk(pose, y, z, lean, x);
  return pose;
}

export function setTrunk(pose: RigPose, y: number, z: number, lean: number, x = 0) {
  const [s, c] = [Math.sin(lean), Math.cos(lean)];
  pose.pelvis.set(x, y, z);
  pose.ribcage.set(x, y + 0.44 * c, z + 0.44 * s);
  pose.head.set(x, y + 0.64 * c, z + 0.64 * s);
  pose.torsoForward.set(0, -s, c);
  // Eyes stay a little above the line of the chest, so the neck follows the spine.
  pose.headForward = dir(0, -s * 0.75, c + 0.25 * Math.abs(s));
}

/** Point in the chest's own space: sideways (+ is the figure's left), along the spine, forward. */
export function onChest(pose: RigPose, x: number, up: number, forward: number): THREE.Vector3 {
  const spine = pose.ribcage.clone().sub(pose.pelvis).normalize();
  const left = pose.torsoRight.clone().negate();
  return pose.ribcage
    .clone()
    .addScaledVector(left, x)
    .addScaledVector(spine, up)
    .addScaledVector(pose.torsoForward, forward);
}

export function setFoot(
  pose: RigPose,
  side: Side,
  at: THREE.Vector3,
  toe: THREE.Vector3 = v(0, 0, 1),
  knee?: THREE.Vector3,
) {
  pose[`foot${side}`].copy(at);
  pose[`footForward${side}`] = toe.clone().normalize();
  if (knee) pose[`kneePole${side}`] = knee.clone().normalize();
}

/** Both feet level, toes turned out by `turnOut` radians and knees over the toes. */
export function setStance(
  pose: RigPose,
  stanceHalf: number,
  z: number,
  turnOut: number,
  y = 0,
  toePitch = 0,
) {
  for (const side of ['L', 'R'] as const) {
    const s = signOf(side);
    const [sx, cz] = [s * Math.sin(turnOut), Math.cos(turnOut)];
    setFoot(pose, side, v(s * stanceHalf, y, z), v(sx, -toePitch, cz), v(sx * 1.1, 0.12, cz));
  }
}

/**
 * A foot up on its toes: the toe tip stays at `toeZ` on the floor while the heel lifts by `pitch`
 * radians. Flat at zero.
 */
export function onToes(x: number, toeZ: number, pitch: number) {
  const toe = v(0, -Math.sin(pitch), Math.cos(pitch));
  const clear = 0.012 * Math.min(1, pitch * 3);
  return { at: v(x, FOOT_DIMS.toe * Math.sin(pitch) + clear, toeZ - FOOT_DIMS.toe * toe.z), toe };
}

export function setHand(pose: RigPose, side: Side, at: THREE.Vector3, elbow?: THREE.Vector3) {
  pose[`hand${side}`].copy(at);
  if (elbow) pose[`elbowPole${side}`] = elbow.clone().normalize();
}

/** Open palm resting on a surface that faces `normal`, fingers toward `fingers`. */
export function palmOn(
  pose: RigPose,
  side: Side,
  at: THREE.Vector3,
  fingers: THREE.Vector3,
  normal: THREE.Vector3,
  elbow?: THREE.Vector3,
) {
  setHand(pose, side, at, elbow);
  pose[`handPosture${side}`] = 'flat';
  pose[`handForward${side}`] = fingers.clone().normalize();
  pose[`handPalmNormal${side}`] = normal.clone().normalize();
}

export type BlockSpec = {
  x: number;
  z: number;
  top: number;
  width: number;
  depth: number;
};

/** Low platforms, wedges and pull blocks: up to two loose wood blocks standing on the floor. */
export function placeBlocks(eq: EquipmentSet, specs: readonly BlockSpec[]) {
  const { blocks } = eq.use('woodBlocks');
  blocks.forEach((block, i) => {
    const spec = specs[i];
    block.visible = !!spec;
    if (!spec) return;
    block.scale.set(spec.width, spec.top, spec.depth);
    block.position.set(spec.x, spec.top / 2, spec.z);
  });
}

type LimbLevel = { from: 'hip' | 'ankle'; along: number; radius: number; out: number };

function bandLoop(eq: EquipmentSet, pose: RigPose, { from, along, radius, out }: LimbLevel) {
  const { segments } = eq.use('resistanceBand');
  const rig = solveRig(pose);
  const corner = (side: Side, face: 1 | -1) =>
    rig[side][from]
      .clone()
      .lerp(rig[side].knee, along)
      .addScaledVector(rig[side].legFront, face * radius)
      .add(v(signOf(side) * out, 0, 0));
  const loop = [corner('L', 1), corner('R', 1), corner('R', -1), corner('L', -1)];
  segments.forEach((segment, i) =>
    positionSegmentBetween(segment, loop[i], loop[(i + 1) % loop.length]),
  );
}

/** Mini-band loop round both thighs, just above the knees. */
export const bandAroundKnees = (eq: EquipmentSet, pose: RigPose, along = 0.82) =>
  bandLoop(eq, pose, { from: 'hip', along, radius: 0.078, out: 0.06 });

/** Mini-band loop round both shins, just below the knees. */
export const bandBelowKnees = (eq: EquipmentSet, pose: RigPose) =>
  bandLoop(eq, pose, { from: 'ankle', along: 0.78, radius: 0.062, out: 0.05 });

/** Mini-band loop round both ankles or lower shins. */
export const bandAroundAnkles = (eq: EquipmentSet, pose: RigPose, along = 0.16) =>
  bandLoop(eq, pose, { from: 'ankle', along, radius: 0.046, out: 0.034 });

/** Mini-band loop wrapped over and under both forefeet. */
export function bandAroundForefeet(eq: EquipmentSet, pose: RigPose) {
  const { segments } = eq.use('resistanceBand');
  const at = (side: Side, up: number) =>
    pose[`foot${side}`].clone().add(v(signOf(side) * 0.05, up, 0.1));
  const loop = [at('L', 0.082), at('R', 0.082), at('R', 0.008), at('L', 0.008)];
  segments.forEach((segment, i) =>
    positionSegmentBetween(segment, loop[i], loop[(i + 1) % loop.length]),
  );
}

/** One band per side, from each bar end straight down to the floor. */
export function bandsFromBar(eq: EquipmentSet, bar: THREE.Vector3, floorZ: number) {
  const { segments } = eq.use('resistanceBand');
  [1, -1].forEach((s, i) => {
    positionSegmentBetween(segments[i], v(s * 0.57, bar.y, bar.z), v(s * 0.52, 0.02, floorZ));
  });
}

/** A single band run through the given points. */
export function bandThrough(eq: EquipmentSet, points: THREE.Vector3[]) {
  positionBandBetween(eq.use('resistanceBand'), points);
}
