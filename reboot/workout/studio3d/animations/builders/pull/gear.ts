import * as THREE from 'three';
import {
  dualCables,
  TOWER,
  v,
  type TowerPulley,
} from '@/reboot/workout/studio3d/animations/builders/pullRecipe';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  keyframes,
  positionBandBetween,
  positionBarBetween,
  positionCableStrands,
  positionSegmentBetween,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

/** Gear that only the variations in this folder put in the hands. */

export type Side = 'L' | 'R';
export const SIDES = ['L', 'R'] as const;
export const sign = (side: Side) => (side === 'L' ? 1 : -1);

export const axle = (eq: EquipmentSet, pose: RigPose) =>
  positionBarBetween(eq.use('axleBar').root, pose.handR, pose.handL);

/** Cloth gripped in one fist: it runs from `from` through the hand and `below` past it. */
export function clothTail(
  eq: EquipmentSet,
  pose: RigPose,
  side: Side,
  from: THREE.Vector3,
  below = 0.16,
) {
  const tails = eq.use('clothTails');
  const tail = side === 'L' ? tails.tailL : tails.tailR;
  tail.visible = true;
  const hand = pose[`hand${side}`];
  const down = hand.clone().sub(from).normalize();
  positionSegmentBetween(tail, from, hand.clone().addScaledVector(down, below));
  // Thumb toward the end the cloth hangs from.
  pose[`handGripAxis${side}`] = side === 'L' ? down.clone() : down.negate();
}
export function clothTails(
  eq: EquipmentSet,
  pose: RigPose,
  from: Record<Side, THREE.Vector3>,
  below?: number,
) {
  for (const side of SIDES) clothTail(eq, pose, side, from[side], below);
}
/** Hides the cloth of a hand that holds something else. */
export function noTail(eq: EquipmentSet, side: Side) {
  const tails = eq.use('clothTails');
  (side === 'L' ? tails.tailL : tails.tailR).visible = false;
}

/** Cuffs round the wrists with a cable from each to its pulley; the hands stay open. */
export function wristCuffs(
  eq: EquipmentSet,
  pose: RigPose,
  pulleys: Partial<Record<Side, THREE.Vector3>>,
) {
  const cuffs = eq.use('wristCuffs');
  for (const side of SIDES) {
    const from = pulleys[side];
    const cuff = side === 'L' ? cuffs.cuffL : cuffs.cuffR;
    const cable = side === 'L' ? cuffs.cableL : cuffs.cableR;
    cuff.visible = cable.visible = Boolean(from);
    if (!from) continue;
    const { hand, forearmDir } = solveArm(pose, side);
    const wrist = hand.clone().addScaledVector(forearmDir, -0.085);
    cuff.position.copy(wrist);
    cuff.quaternion.setFromUnitVectors(v(0, 1, 0), forearmDir);
    const toPulley = from.clone().sub(wrist).normalize();
    positionSegmentBetween(cable, wrist.addScaledVector(toPulley, 0.045), from);
    pose[`handPosture${side}`] = 'neutral';
  }
}

/** Cable tower in front with nothing on its cable, for a cuff or cloth. */
export function bareTower(eq: EquipmentSet, pull: number): Record<TowerPulley, THREE.Vector3> {
  eq.cableTower.visible = true;
  eq.cableStack.position.y = 0.44 + pull * 0.42;
  return TOWER;
}

/** Twin pulley columns with bare cables, for cuffs. */
export function bareColumns(eq: EquipmentSet, pose: RigPose, y: number, z: number) {
  const station = eq.use('cableCrossover');
  // The spare handles hang at their pulleys.
  const parked = v(Math.abs(station.pulleyL.position.x) - 0.02, y - 0.12, z);
  const hands = { ...pose, handL: parked, handR: parked.clone().setX(-parked.x) };
  dualCables(eq, { ...hands, handGripAxisL: undefined, handGripAxisR: undefined }, y, z);
  const at = (p: THREE.Object3D) => p.position.clone().setZ(p.position.z + z);
  return { L: at(station.pulleyL), R: at(station.pulleyR) };
}

/** Band stretched between the two hands. */
export const handBand = (eq: EquipmentSet, pose: RigPose) =>
  positionBandBetween(eq.use('resistanceBand'), [pose.handL, pose.handR]);

/** One column of the crossover pulls on one hand; the other handle stays parked at its pulley. */
export function oneColumn(
  eq: EquipmentSet,
  pose: RigPose,
  side: Side,
  y: number,
  z: number,
  /** Takes the cable that comes from the far column. */
  fromFar = false,
) {
  const parkedAt = v(fromFar === (side === 'L') ? 1 : -1, y - 0.12, z);
  const { x } = eq.use('cableCrossover').pulleyL.position;
  parkedAt.x *= Math.abs(x) - 0.02;
  const other = side === 'L' ? 'R' : 'L';
  const hands = { ...pose, [`hand${other}`]: parkedAt, [`handGripAxis${other}`]: undefined };
  dualCables(eq, hands, y, z, fromFar);
}

/** Cloth looped through the end of the high cable, one tail for each gripping hand. */
export function clothCable(
  eq: EquipmentSet,
  pose: RigPose,
  pull: number,
  hands: readonly Side[],
  pulley: TowerPulley = 'high',
) {
  const start = bareTower(eq, pull)[pulley];
  const mid =
    hands.length === 2 ? pose.handL.clone().lerp(pose.handR, 0.5) : pose[`hand${hands[0]}`].clone();
  const loop = mid.clone().addScaledVector(start.clone().sub(mid).normalize(), 0.24);
  positionCableStrands(eq.cableStrands, [start, loop]);
  for (const side of SIDES) {
    if (hands.includes(side)) clothTail(eq, pose, side, loop, 0.14);
    else noTail(eq, side);
  }
}

/** Wide bar with parallel handles pulled from the front, its frame turned toward the pulley. */
export function neutralBar(eq: EquipmentSet, pose: RigPose, pull: number, pulley: TowerPulley) {
  const start = bareTower(eq, pull)[pulley];
  const mid = pose.handL.clone().lerp(pose.handR, 0.5);
  const toward = start.clone().sub(mid).normalize();
  const { root } = eq.use('wideNeutralBar');
  root.position.copy(mid);
  root.quaternion.setFromUnitVectors(v(0, 1, 0), toward);
  positionCableStrands(eq.cableStrands, [start, mid.addScaledVector(toward, 0.14)]);
}

/** Five slow seconds of a nine second rep are spent giving way; then a pull and a two second hold. */
export const slowReturn = (cycle01: number) => {
  const pull = keyframes(cycle01, [
    [0, 1],
    [0.55, 0],
    [0.64, 0],
    [0.79, 1],
  ]);
  return { l: pull, r: pull };
};
