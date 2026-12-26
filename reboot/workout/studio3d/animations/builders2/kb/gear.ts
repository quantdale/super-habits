import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  applyBarGrip,
  applyThumbGrip,
  positionBarBetween,
  syncDumbbellToGrip,
} from '@/reboot/workout/studio3d/poseHelpers';
import { perpendicular } from '@/reboot/workout/studio3d/rigMath';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import {
  SIDES,
  shoulderOf,
  sign,
  vec,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';
import type { Frame } from '@/reboot/workout/studio3d/animations/builders2/kb/reel';

/** Puts the implements of a `reel` move into the hands. */

/** Ball resting against the back of the forearm, in radians from hanging straight off the fist. */
const RESTING = 1.69;
/** Grip of a kettlebell above the floor while the bell stands on it. */
export const BELL_ON_FLOOR = 0.21;

const basis = (x: THREE.Vector3, y: THREE.Vector3) =>
  new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(x, y, vec().crossVectors(x, y)),
  );

const secondBell = (eq: EquipmentSet) => eq.use('kettlebellR').root;

/** Kettlebell in one hand, turned about the wrist by the hand's `bell` setting. */
export function bell(f: Frame, side: Side, which: 'first' | 'second' = 'first') {
  const object = which === 'first' ? f.eq.kettlebell : secondBell(f.eq);
  object.visible = true;
  const { hand, elbow } = solveArm(f.pose, side);
  const toElbow = elbow.sub(hand).normalize();
  const thumb = perpendicular(toElbow, f.thumb(side), f.out(side).negate());
  const bar = side === 'L' ? thumb.clone().negate() : thumb.clone();
  applyThumbGrip(f.pose, side === 'L' ? thumb : undefined, side === 'R' ? thumb : undefined);
  const back = vec().crossVectors(bar, toElbow);
  const roll = f.bell(side) * RESTING;
  const up = toElbow.multiplyScalar(Math.cos(roll)).addScaledVector(back, -Math.sin(roll));
  object.quaternion.copy(basis(bar, up));
  object.position.copy(hand).addScaledVector(up, -0.05);
}

export const bells = (f: Frame) => {
  bell(f, 'L');
  bell(f, 'R', 'second');
};

/** Kettlebell balanced upside down above the fist. */
export function upsideDownBell(f: Frame, side: Side) {
  bell(f, side);
  f.pose.bottomsUp = true;
}

/** Bell standing on the floor with its handle across, at `x`, `z`. */
export function bellOnFloor(f: Frame, at: THREE.Vector3, which: 'first' | 'second' = 'second') {
  const object = which === 'first' ? f.eq.kettlebell : secondBell(f.eq);
  object.visible = true;
  object.position.set(at.x, 0.16, at.z);
}

/** Both hands on one handle, the ball in line with the arms. */
export function sharedBell(f: Frame, up?: THREE.Vector3) {
  const { pose, eq } = f;
  eq.kettlebell.visible = true;
  const [l, r] = [solveArm(pose, 'L').hand, solveArm(pose, 'R').hand];
  const middle = l.clone().lerp(r, 0.5);
  const shoulders = shoulderOf(pose, 'L').lerp(shoulderOf(pose, 'R'), 0.5);
  const line = up ?? shoulders.sub(middle).normalize();
  const across = perpendicular(line, l.clone().sub(r));
  eq.kettlebell.quaternion.copy(basis(across, line));
  eq.kettlebell.position.copy(middle).addScaledVector(line, -0.05);
  applyBarGrip(pose, 'pronated', across);
}

/** Bell held by the sides of its handle. `up` points from the ball to the handle. */
export function hornBell(f: Frame, up: THREE.Vector3) {
  const { pose, eq } = f;
  eq.kettlebell.visible = true;
  const middle = pose.handL.clone().lerp(pose.handR, 0.5);
  const line = up.clone().normalize();
  const across = perpendicular(line, pose.handL.clone().sub(pose.handR));
  eq.kettlebell.quaternion.copy(basis(across, line));
  eq.kettlebell.position.copy(middle).addScaledVector(line, -0.012);
  applyThumbGrip(pose, line, line);
}

export function dumbbell(f: Frame, side: Side) {
  const object = side === 'L' ? f.eq.dumbbellL : f.eq.dumbbellR;
  object.visible = true;
  syncDumbbellToGrip(f.pose, side, object, f.thumb(side));
}
export const dumbbells = (f: Frame) => SIDES.forEach((side) => dumbbell(f, side));

/** Bar through both fists. */
export function barThrough(
  f: Frame,
  bar: THREE.Object3D,
  grip: 'pronated' | 'supinated' = 'pronated',
) {
  bar.visible = true;
  positionBarBetween(bar, f.pose.handR, f.pose.handL);
  applyBarGrip(f.pose, grip, f.pose.handL.clone().sub(f.pose.handR));
}
export const barbell = (f: Frame) => barThrough(f, f.eq.barbell);
export const dowel = (f: Frame) => barThrough(f, f.eq.use('mobilityDowel').root);

/** Medicine ball between the palms. */
export function medicineBall(f: Frame) {
  const { root } = f.eq.use('medicineBall');
  root.position.copy(f.pose.handL).lerp(f.pose.handR, 0.5);
  const across = f.pose.handL.clone().sub(f.pose.handR).normalize();
  for (const side of SIDES) {
    f.pose[`handPosture${side}`] = 'flat';
    f.pose[`handPalmNormal${side}`] = across.clone().multiplyScalar(sign(side));
    f.pose[`handForward${side}`] = perpendicular(across, f.front);
  }
}

// ---------------------------------------------------------------------------
// Sandbag: `held` is the middle of the bag and points along it
// ---------------------------------------------------------------------------

/**
 * Hands on the bag: `along` from its middle, `under` below and `round` past its far side, in the
 * extra numbers `along`, `under` and `round`.
 */
export function sandbagHands(f: Frame) {
  const { at, dir, face } = f.held;
  const front = perpendicular(dir, face);
  const down = vec().crossVectors(dir, front).normalize();
  if (down.y > 0) down.negate();
  for (const side of SIDES) {
    f.pose[`hand${side}`]
      .copy(at)
      .addScaledVector(dir, sign(side) * f.x.along)
      .addScaledVector(down, f.x.under)
      .addScaledVector(front, f.x.round);
  }
}

export function sandbag(f: Frame, sides: readonly Side[] = SIDES) {
  const { at, dir, face } = f.held;
  const { root } = f.eq.use('sandbag');
  // Squeezed a little flatter by the arms round it.
  root.scale.set(0.84, 0.92, 0.92);
  root.position.copy(at);
  const front = perpendicular(dir, face);
  const up = vec().crossVectors(front, dir).normalize();
  root.quaternion.copy(basis(dir.clone().normalize(), up));
  for (const side of sides) {
    const hand = f.pose[`hand${side}`];
    const away = perpendicular(dir, hand.clone().sub(at));
    f.pose[`handPosture${side}`] = 'flat';
    f.pose[`handPalmNormal${side}`] = away;
    f.pose[`handForward${side}`] = dir.clone().multiplyScalar(-sign(side));
  }
}

// ---------------------------------------------------------------------------
// Maces and clubs: `held` is the lower hand and points along the shaft
// ---------------------------------------------------------------------------

/**
 * Puts both hands on one shaft: extra number `gap` between them, `top` 1 when the left hand is
 * nearer the head and -1 when the right is.
 */
export function shaftHands(f: Frame) {
  const { at, dir } = f.held;
  const { gap } = f.x;
  const share = THREE.MathUtils.clamp(f.x.xtop / 2 + 0.5, 0, 1);
  f.pose.handL.copy(at).addScaledVector(dir, gap * share);
  f.pose.handR.copy(at).addScaledVector(dir, gap * (1 - share));
}

/** `below` is how much handle sticks out under the lower hand. */
export function lever(f: Frame, object: THREE.Object3D, below = 0.06) {
  object.visible = true;
  const { at, dir } = f.held;
  object.position.copy(at).addScaledVector(dir, -below);
  object.quaternion.setFromUnitVectors(vec(0, 1, 0), dir);
  applyThumbGrip(f.pose, dir, dir);
}
export const mace = (f: Frame) => lever(f, f.eq.use('steelMace').root, 0.06 + (f.x.choke ?? 0));
export const heavyClub = (f: Frame) => lever(f, f.eq.use('heavyClub').root, 0.05);

/** A club or short mace in one hand pointing along the thumb direction. */
export function club(f: Frame, side: Side, kind: 'club' | 'mace' | 'heavy' = 'club') {
  const name = {
    club: `indianClub${side}` as const,
    mace: side === 'L' ? ('steelMace' as const) : ('steelMaceR' as const),
    heavy: 'heavyClub' as const,
  }[kind];
  const { root } = f.eq.use(name);
  const dir = f.thumb(side);
  const { hand } = solveArm(f.pose, side);
  root.quaternion.setFromUnitVectors(vec(0, 1, 0), dir);
  root.position.copy(hand).addScaledVector(dir, { club: -0.02, mace: -0.3, heavy: -0.03 }[kind]);
  if (kind === 'mace') {
    root.scale.setScalar(0.72);
  }
  applyThumbGrip(f.pose, side === 'L' ? dir : undefined, side === 'R' ? dir : undefined);
}
export const clubs = (f: Frame) => SIDES.forEach((side) => club(f, side));
export const maces = (f: Frame) => SIDES.forEach((side) => club(f, side, 'mace'));
