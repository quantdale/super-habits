import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { heldWeights } from '@/reboot/workout/studio3d/exerciseFit';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

/**
 * Last step of every frame: turns hand-held gear so it clears the forearm that holds it.
 * It runs once the pose is final, so animations only decide where the hands go.
 */
export function settleEquipment(eq: EquipmentSet, pose: RigPose) {
  settleRopeEnds(eq, pose);
  settleGrips(eq, pose);
  settleKettlebells(eq, pose);
}

const SIDES = ['L', 'R'] as const;
type Side = (typeof SIDES)[number];

function forearm(pose: RigPose, side: Side) {
  const { elbow, hand } = solveArm(pose, side);
  return { hand, toElbow: elbow.sub(hand).normalize() };
}

/** `v` with its part along `axis` removed; both are directions. */
function across(v: THREE.Vector3, axis: THREE.Vector3): THREE.Vector3 {
  return v.clone().addScaledVector(axis, -v.dot(axis));
}

/** Hangs each rope end beside the fist instead of along the forearm. */
function settleRopeEnds(eq: EquipmentSet, pose: RigPose) {
  if (!eq.cableRope.visible) return;
  eq.cableTower.updateMatrixWorld(true);
  const toLocal = eq.cableTower.quaternion.clone().invert();
  for (const side of SIDES) {
    const stopper = side === 'L' ? eq.cableRopeStopL : eq.cableRopeStopR;
    const { hand, toElbow } = forearm(pose, side);
    toElbow.applyQuaternion(toLocal);
    const grip = eq.cableTower.worldToLocal(hand);
    const tail = grip.clone().sub(eq.cableRope.position).normalize();
    tail.addScaledVector(toElbow, -Math.max(0, tail.dot(toElbow)));
    if (tail.lengthSq() < 0.04) tail.copy(across(new THREE.Vector3(0, -1, 0), toElbow));
    tail.normalize();
    stopper.position.copy(grip).addScaledVector(tail, 0.062);
    stopper.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tail);
  }
}

/** Squares single-hand cable grips to the forearm, still pulling toward the pulley. */
function settleGrips(eq: EquipmentSet, pose: RigPose) {
  const { cableCrossover } = eq.built;
  const grips: [THREE.Object3D, along: 'x' | 'y'][] = [];
  if (eq.cableDHandle.visible) grips.push([eq.cableDHandle, 'x']);
  if (cableCrossover?.root.visible) {
    grips.push([cableCrossover.handleL, 'y'], [cableCrossover.handleR, 'y']);
  }
  for (const [grip, along] of grips) {
    const at = grip.getWorldPosition(new THREE.Vector3());
    const side = SIDES.find((s) => pose[`hand${s}`].distanceTo(at) < 0.12);
    if (!side) continue;
    const parentTurn = grip.parent!.getWorldQuaternion(new THREE.Quaternion());
    const turn = parentTurn.clone().multiply(grip.quaternion);
    const bar = new THREE.Vector3(along === 'x' ? 1 : 0, along === 'y' ? 1 : 0, 0);
    const pull = new THREE.Vector3(0, 0, 1).applyQuaternion(turn);
    const squared = across(bar.applyQuaternion(turn), forearm(pose, side).toElbow);
    if (squared.lengthSq() < 0.04) continue;
    squared.normalize();
    const z = across(pull, squared).normalize();
    const basis = new THREE.Matrix4();
    if (along === 'x') basis.makeBasis(squared, new THREE.Vector3().crossVectors(z, squared), z);
    else basis.makeBasis(new THREE.Vector3().crossVectors(squared, z), squared, z);
    turn.setFromRotationMatrix(basis);
    grip.quaternion.copy(parentTurn.invert().multiply(turn));
    const axis = pose[`handGripAxis${side}`];
    pose[`handGripAxis${side}`] = axis && axis.dot(squared) < 0 ? squared.negate() : squared;
  }
}

/** How far the ball may swing round the wrist, measured from hanging straight off the fist. */
const MAX_BELL_ROLL = 1.69;

/**
 * Keeps a one-handed kettlebell's ball beside the forearm, never inside it. The handle stays
 * square to the forearm and the ball rolls round it, over the back of the wrist.
 */
function settleKettlebells(eq: EquipmentSet, pose: RigPose) {
  if (pose.bottomsUp) return;
  const bells = [eq.kettlebell, eq.built.kettlebellR?.root];
  for (const { object: bell, hands } of heldWeights(eq, pose)) {
    if (hands.length !== 1 || !bells.includes(bell as THREE.Group)) continue;
    const { hand, toElbow } = forearm(pose, hands[0] === 'handL' ? 'L' : 'R');
    const before = bell.quaternion.clone();
    const bar = across(new THREE.Vector3(1, 0, 0).applyQuaternion(before), toElbow);
    if (bar.lengthSq() < 0.04) continue;
    bar.normalize();
    const backOfWrist = new THREE.Vector3().crossVectors(bar, toElbow);
    const ball = new THREE.Vector3(0, -1, 0).applyQuaternion(before);
    let roll = Math.atan2(ball.dot(backOfWrist), -ball.dot(toElbow));
    if (roll < -MAX_BELL_ROLL) {
      // Coming from the palm side, the ball flips over the fist to reach the back of the wrist.
      const flip = THREE.MathUtils.smoothstep(-roll, MAX_BELL_ROLL, Math.PI);
      roll = THREE.MathUtils.lerp(-MAX_BELL_ROLL, MAX_BELL_ROLL, flip);
    }
    roll = Math.min(roll, MAX_BELL_ROLL);
    const up = toElbow.multiplyScalar(Math.cos(roll)).addScaledVector(backOfWrist, -Math.sin(roll));
    bell.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(bar, up, new THREE.Vector3().crossVectors(bar, up)),
    );
    const turn = bell.quaternion.clone().multiply(before.invert());
    bell.position.sub(hand).applyQuaternion(turn).add(hand);
  }
}
