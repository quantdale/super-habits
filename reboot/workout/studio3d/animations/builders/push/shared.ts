import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  showPressArmKit,
  type PressArmPart,
} from '@/reboot/workout/studio3d/equipmentPressArmProps';
import {
  alignHandToObjectAxis,
  keyframes,
  positionBarBetween,
  positionCrossoverCables,
  positionKettlebellAtHand,
  positionKettlebellRackOrOverhead,
  positionSegmentBetween,
  syncDumbbellToGrip,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

export type Side = 'L' | 'R';
export type Phase = 0 | 1 | 2 | 3;
export type Grip = 'pronated' | 'supinated' | 'neutral';
/** `alternate` finishes one arm before the other starts; `seesaw` moves both in opposition. */
export type Sides = 'both' | 'right' | 'alternate' | 'seesaw';

export const SIDES = ['L', 'R'] as const;
export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const sideSign = (side: Side) => (side === 'L' ? 1 : -1);
/** A point or direction given for the left side, moved to `side`. */
export const on = (side: Side, p: THREE.Vector3) => v(p.x * sideSign(side), p.y, p.z);
export const mix = THREE.MathUtils.lerp;
export const mixV = (a: THREE.Vector3, b: THREE.Vector3, t: number) => a.clone().lerp(b, t);
export const breath = (cycle01: number) => Math.sin(cycle01 * Math.PI * 2);

/** Straightest an arm goes while the hand is still exactly on its target. */
export const ARM_REACH = 0.523;

/**
 * How far each arm has pressed (0 bottom, 1 lockout) and which label is showing.
 * `rest` says where the arm that is not working waits when the arms alternate.
 */
export function pressWaves(
  { depth, phaseIndex, cycle01 }: { depth: number; phaseIndex: Phase; cycle01: number },
  sides: Sides,
  rest: 'locked' | 'racked' = 'racked',
): { L: number; R: number; phase: Phase } {
  if (sides === 'alternate') {
    const [from, to] = rest === 'locked' ? [1, 0] : [0, 1];
    const wave = (c: number) =>
      keyframes(c, [
        [0, from],
        [0.21, to],
        [0.26, to],
        [0.47, from],
      ]);
    return {
      L: wave(cycle01),
      R: wave((cycle01 + 0.5) % 1),
      phase: Math.min(3, Math.floor(cycle01 * 4)) as Phase,
    };
  }
  if (sides === 'seesaw') {
    const L = keyframes(cycle01, [
      [0, 0],
      [0.38, 1],
      [0.5, 1],
      [0.88, 0],
    ]);
    const phase = cycle01 < 0.4 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.9 ? 2 : 3;
    return { L, R: 1 - L, phase };
  }
  return { L: 1 - depth, R: 1 - depth, phase: phaseIndex };
}

/** Where the shoulder joint sits for this trunk and shrug, before the arm pulls on it. */
export function shoulderAt(pose: RigPose, side: Side): THREE.Vector3 {
  const hand = pose[`hand${side}`];
  const keep = hand.clone();
  hand.copy(pose.ribcage);
  const { shoulder } = solveArm(pose, side);
  hand.copy(keep);
  return shoulder;
}

/** The point above (x, z) where the arm is straight. `x` is a distance from the midline. */
export function lockedAbove(pose: RigPose, side: Side, x: number, z: number): THREE.Vector3 {
  const s = shoulderAt(pose, side);
  const at = v(x * sideSign(side), 0, z);
  const flat = Math.hypot(at.x - s.x, at.z - s.z);
  return at.setY(s.y + Math.sqrt(Math.max(0, ARM_REACH ** 2 - flat ** 2)));
}

/** The point a straight arm reaches along `dir` (given for the left side). */
export function lockedAlong(pose: RigPose, side: Side, dir: THREE.Vector3): THREE.Vector3 {
  return shoulderAt(pose, side).addScaledVector(on(side, dir).normalize(), ARM_REACH);
}

/** Rests the hand that has nothing to hold on the belly. */
export function handOnBelly(pose: RigPose, side: Side) {
  const up = pose.ribcage.clone().sub(pose.pelvis).normalize();
  const front = pose.torsoForward.clone().normalize();
  const out = pose.torsoRight.clone().multiplyScalar(side === 'R' ? 1 : -1);
  pose[`hand${side}`]
    .copy(pose.pelvis)
    .addScaledVector(up, 0.12)
    .addScaledVector(front, 0.135)
    .addScaledVector(out, 0.07);
  pose[`elbowPole${side}`]
    .copy(out)
    .addScaledVector(up, -0.4)
    .addScaledVector(front, -0.25)
    .normalize();
  pose[`handPosture${side}`] = 'flat';
  pose[`handPalmNormal${side}`] = front;
  pose[`handForward${side}`] = out.clone().multiplyScalar(-0.95).addScaledVector(up, -0.3);
}

/** Holds the free hand on the hip crest. */
export function handOnHip(pose: RigPose, side: Side) {
  const out = pose.torsoRight.clone().multiplyScalar(side === 'R' ? 1 : -1);
  pose[`hand${side}`]
    .copy(pose.pelvis)
    .addScaledVector(out, 0.185)
    .add(v(0, 0.06, 0))
    .addScaledVector(pose.torsoForward, 0.03);
  pose[`elbowPole${side}`].copy(out).addScaledVector(pose.torsoForward, -0.35).normalize();
  pose[`handPosture${side}`] = 'fist';
}

/** Holds the free arm out to the side for balance. */
export function armOutToSide(pose: RigPose, side: Side, drop = 0.35) {
  pose[`hand${side}`].copy(shoulderAt(pose, side)).add(on(side, v(0.47, -drop * 0.47, 0.06)));
  pose[`elbowPole${side}`].copy(on(side, v(0.1, -0.6, -0.8))).normalize();
  pose[`handPosture${side}`] = 'fist';
}

/** Lets the free arm hang by the thigh. */
export function armAtSide(pose: RigPose, side: Side) {
  const s = shoulderAt(pose, side);
  pose[`hand${side}`].copy(s).add(on(side, v(0.1, -0.49, 0.05)));
  pose[`elbowPole${side}`].copy(on(side, v(0.3, 0, -1))).normalize();
  pose[`handPosture${side}`] = 'fist';
}

/** Lays an open hand on a surface. */
export function plantHand(
  pose: RigPose,
  side: Side,
  at: THREE.Vector3,
  normal = v(0, 1, 0),
  fingers = v(0, 0, 1),
) {
  pose[`hand${side}`].copy(at);
  pose[`handPosture${side}`] = 'flat';
  pose[`handPalmNormal${side}`] = normal.clone().normalize();
  pose[`handForward${side}`] = fingers.clone().normalize();
}

/** Closes a hand round a handle; `thumb` is the way the thumb points. */
export function gripWithThumb(pose: RigPose, side: Side, thumb: THREE.Vector3) {
  const axis = thumb.clone().normalize();
  pose[`handGripAxis${side}`] = side === 'L' ? axis.negate() : axis;
  pose[`handRoll${side}`] = undefined;
}

const THUMB: Record<Grip, THREE.Vector3> = {
  // For the left hand, with the forearm upright: palm to the front, palm in, palm to the back
  pronated: v(-0.97, 0, -0.24),
  neutral: v(0, 0, -1),
  supinated: v(0.97, 0, -0.24),
};

export function thumbFor(grip: Grip, side: Side) {
  return on(side, THUMB[grip]).normalize();
}

/** A thumb that turns from pointing in (0) through back (0.5) to pointing out (1). */
export function turnedThumb(turn: number, side: Side) {
  const angle = turn * Math.PI;
  return on(side, v(-Math.cos(angle), 0, -Math.sin(angle) - 0.02)).normalize();
}

export function holdBar(
  bar: THREE.Object3D,
  pose: RigPose,
  grip: 'pronated' | 'supinated' = 'pronated',
) {
  bar.visible = true;
  positionBarBetween(bar, pose.handR, pose.handL);
  const axis = v(grip === 'pronated' ? 1 : -1, 0, 0);
  pose.handGripAxisL = axis;
  pose.handGripAxisR = axis.clone();
}

export function holdDumbbell(eq: EquipmentSet, pose: RigPose, side: Side, thumb: THREE.Vector3) {
  const dumbbell = side === 'L' ? eq.dumbbellL : eq.dumbbellR;
  dumbbell.visible = true;
  syncDumbbellToGrip(pose, side, dumbbell, thumb);
}

/** The bell for a hand. A lone right-hand bell is the main kettlebell. */
export function bellFor(eq: EquipmentSet, side: Side, pair: boolean): THREE.Object3D {
  const bell = pair && side === 'R' ? eq.use('kettlebellR').root : eq.kettlebell;
  bell.visible = true;
  return bell;
}

/** Holds a kettlebell with the ball resting on the back of the wrist. `palm` is for the left side. */
export function holdBell(pose: RigPose, side: Side, bell: THREE.Object3D, palm: THREE.Vector3) {
  const { hand, elbow } = solveArm(pose, side);
  const forearm = hand.clone().sub(elbow).normalize();
  positionKettlebellRackOrOverhead(bell, pose[`hand${side}`], forearm, on(side, palm));
  const thumb = on(side, palm).cross(forearm);
  if (side === 'R') thumb.negate();
  alignHandToObjectAxis(pose, side, bell, thumb);
}

/** Holds a kettlebell upside down, the ball balanced above the fist. */
export function holdBellInverted(pose: RigPose, side: Side, bell: THREE.Object3D) {
  const { hand, elbow } = solveArm(pose, side);
  const down = elbow.clone().sub(hand).normalize();
  positionKettlebellAtHand(bell, pose[`hand${side}`], down, v(0, 0, 1));
  alignHandToObjectAxis(pose, side, bell, on(side, v(-1, 0, 0)));
}

/** Lays separate band strands, each between its own two points. */
export function layStrands(
  segments: THREE.Mesh[],
  strands: readonly (readonly [THREE.Vector3, THREE.Vector3])[],
) {
  segments.forEach((segment, i) => {
    if (i < strands.length) positionSegmentBetween(segment, strands[i][0], strands[i][1]);
    else segment.visible = false;
  });
}

/** Shifts a finished pose along the floor. */
export function shiftPose(pose: RigPose, by: THREE.Vector3) {
  for (const p of [
    pose.pelvis,
    pose.ribcage,
    pose.head,
    pose.spineMid,
    pose.handL,
    pose.handR,
    pose.footL,
    pose.footR,
  ]) {
    p?.add(by);
  }
}

/** Holds both crossover handles; `thumb` is for the left hand and lies along the handle bar. */
export function holdCrossover(
  eq: EquipmentSet,
  pose: RigPose,
  pulleyY: number,
  thumb: THREE.Vector3,
) {
  const cross = eq.use('cableCrossover');
  positionCrossoverCables(cross, pulleyY, pose.handL, pose.handR);
  for (const side of SIDES) {
    const along = on(side, thumb).normalize();
    gripWithThumb(pose, side, along);
    const pull = cross[`pulley${side}`].position.clone().sub(pose[`hand${side}`]);
    const out = pull.addScaledVector(along, -pull.dot(along)).normalize();
    cross[`handle${side}`].quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(along.clone().cross(out), along, out),
    );
  }
}

/** Runs one crossover cable to the right hand; the left handle stays parked on its pulley. */
export function holdOneCrossover(
  eq: EquipmentSet,
  pose: RigPose,
  pulleyY: number,
  thumb: THREE.Vector3,
) {
  const keep = { hand: pose.handL.clone(), axis: pose.handGripAxisL };
  pose.handL.set(1.0, pulleyY - 0.03, -0.02);
  holdCrossover(eq, pose, pulleyY, thumb);
  pose.handL.copy(keep.hand);
  pose.handGripAxisL = keep.axis;
}

export type CuffOptions = {
  sides?: readonly Side[];
  /** Where the cuff sits, from the elbow (0) to the hand (1). */
  at?: number;
  /** Each arm is pulled by the pulley on the opposite side. */
  crossed?: boolean;
  /** How far in front of the origin the crossover stands. */
  crossZ?: number;
  /** More parts of the press and arm kit to show. */
  parts?: readonly PressArmPart[];
};

/** Straps the crossover cables to the forearms and lets the hands hang open. */
export function wearCrossoverCuffs(
  eq: EquipmentSet,
  pose: RigPose,
  pulleyY: number,
  { sides = SIDES, at = 0.74, crossed = false, crossZ = 0, parts = [] }: CuffOptions = {},
) {
  // Keep rear-offset crossover columns inside the 3/4 camera frame without losing cable stretch
  const zOffset = Math.max(crossZ, -0.26);
  const cross = eq.use('cableCrossover');
  cross.root.position.z = zOffset;
  cross.root.updateMatrixWorld(true);
  const kit = showPressArmKit(eq.use('pressArmKit'), ['cuffs', ...parts]);
  const rings = { L: v(1.0, pulleyY - 0.03, -0.02), R: v(-1.0, pulleyY - 0.03, -0.02) };
  for (const side of SIDES) {
    const cuff = kit[`cuff${side}`];
    cuff.visible = sides.includes(side);
    const from: Side = crossed ? (side === 'L' ? 'R' : 'L') : side;
    cross[`handle${from}`].visible = !cuff.visible;
    if (!cuff.visible) continue;
    const { elbow, hand, forearmDir } = solveArm(pose, side);
    const centre = elbow.clone().lerp(hand, at);
    const pulley = v(sideSign(from) * 1.04, pulleyY, -0.06 + zOffset);
    const pull = pulley.sub(centre);
    const out = pull.addScaledVector(forearmDir, -pull.dot(forearmDir)).normalize();
    cuff.position.copy(centre);
    cuff.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(forearmDir.clone().cross(out), forearmDir, out),
    );
    rings[from] = centre
      .clone()
      .addScaledVector(out, 0.07)
      .setZ(centre.z + out.z * 0.07 - zOffset);
    relaxHand(pose, side);
  }
  positionCrossoverCables(cross, pulleyY, rings.L, rings.R);
}

/** Opens a hand that has nothing to grip, in line with its forearm. */
export function relaxHand(pose: RigPose, side: Side) {
  const { forearmDir } = solveArm(pose, side);
  const palm = on(side, v(1, 0, 0));
  palm.addScaledVector(forearmDir, -palm.dot(forearmDir));
  if (palm.lengthSq() < 0.02) palm.set(0, -1, 0);
  pose[`handPosture${side}`] = 'flat';
  pose[`handForward${side}`] = forearmDir.clone();
  pose[`handPalmNormal${side}`] = palm.normalize();
  pose[`handGripAxis${side}`] = undefined;
}

/** Stretches the elastic sleeve between the upper arms, over the chest when the elbows are low. */
export function wearSling(eq: EquipmentSet, pose: RigPose) {
  const kit = showPressArmKit(eq.use('pressArmKit'), ['sling']);
  const at = { L: v(0, 0, 0), R: v(0, 0, 0) };
  for (const side of SIDES) {
    const { shoulder, elbow } = solveArm(pose, side);
    const cuff = kit[`slingCuff${side}`];
    at[side].copy(elbow).lerp(shoulder, 0.3);
    cuff.position.copy(at[side]);
    cuff.quaternion.setFromUnitVectors(v(0, 1, 0), shoulder.clone().sub(elbow).normalize());
  }
  const front = pose.torsoForward.clone().normalize();
  const down = pose.pelvis.clone().sub(pose.ribcage).normalize();
  const chest = pose.ribcage.clone().addScaledVector(front, 0.135).addScaledVector(down, 0.06);
  // The web lies on the chest until the arms lift it clear
  const middle = at.L.clone().lerp(at.R, 0.5);
  const over = Math.max(0, chest.clone().sub(middle).dot(front));
  const l = at.L.clone().lerp(at.R, 0.32).addScaledVector(front, over);
  const r = at.R.clone().lerp(at.L, 0.32).addScaledVector(front, over);
  // It leaves each cuff on the side that faces the other arm
  const edge = at.L.clone().sub(at.R).normalize().multiplyScalar(0.06);
  const rise = front.clone().multiplyScalar(0.035);
  layStrands(kit.slingWeb, [
    [at.L.clone().sub(edge).add(rise), l],
    [l, r],
    [r, at.R.clone().add(edge).add(rise)],
  ]);
}

/** Turns a finished pose about the vertical axis; positive turns toward the left. */
export function turnPose(pose: RigPose, angle: number) {
  const up = new THREE.Vector3(0, 1, 0);
  const seen = new Set<THREE.Vector3>();
  for (const value of Object.values(pose)) {
    if (!(value instanceof THREE.Vector3) || seen.has(value)) continue;
    seen.add(value);
    value.applyAxisAngle(up, angle);
  }
}

/** Holds a steel mace level across the body, its ball hanging out past the left hand. */
export function holdMaceLevel(eq: EquipmentSet, pose: RigPose) {
  const kit = showPressArmKit(eq.use('pressArmKit'), ['maceL']);
  const along = pose.handL.clone().sub(pose.handR).normalize();
  kit.maceL.position.copy(pose.handR);
  kit.maceL.quaternion.setFromUnitVectors(v(0, 1, 0), along);
  pose.handGripAxisL = along;
  pose.handGripAxisR = along.clone();
}
