import * as THREE from 'three';
import {
  dualCables,
  TOWER,
  v,
  type TowerPulley,
} from '@/reboot/workout/studio3d/animations/builders/pullRecipe';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { positionBarBetween, positionSegmentBetween } from '@/reboot/workout/studio3d/poseHelpers';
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
  dualCables(eq, pose, y, z);
  const station = eq.use('cableCrossover');
  station.root.position.set(0, 0, z);
  for (const part of [station.handleL, station.handleR, station.strandL, station.strandR]) {
    part.visible = false;
  }
  const at = (p: THREE.Object3D) => p.position.clone().setZ(p.position.z + z);
  return { L: at(station.pulleyL), R: at(station.pulleyR) };
}
