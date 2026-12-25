import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import { clampPoseArms, showTurfTrack } from '@/reboot/workout/studio3d/animations/builders/common';
import {
  keepFootInReach,
  plantFoot,
  setArm,
} from '@/reboot/workout/studio3d/animations/builders/athletic/footwork';

/**
 * Exercises written as key positions in seconds. Every channel (hips, trunk, a hand, a foot) runs
 * smoothly through the keys that name it and comes to rest wherever it turns back, so a hand or
 * foot named twice at the same place stays exactly there in between.
 */

export type V3 = readonly [x: number, y: number, z: number];
type Sides<T> = { L?: T; R?: T };
/** One value for both sides, given for the left and mirrored, or each side in its own place. */
export type Pair<T> = T | Sides<T>;

export type Key = {
  /** Seconds from the start of the loop. */
  t: number;
  hips?: V3;
  /** Trunk forward from upright; -1.57 lies on the back with the head behind. */
  lean?: number;
  /** Trunk over to its left. */
  side?: number;
  /** Heading of the whole body, from +Z toward the figure's left. */
  yaw?: number;
  /** Extra turn about the spine: of the chest, and of the hips. */
  turn?: number;
  hipTurn?: number;
  /** How far the middle of the back rounds out behind. */
  round?: number;
  hands?: Pair<V3>;
  /** Hands by joint angles instead: raise forward, bend of the elbow, spread sideways. */
  arms?: Pair<V3>;
  elbows?: Pair<V3>;
  /** Middle of the shoe on the floor. */
  feet?: Pair<V3>;
  /** Heel height, radians about the ball of the foot. */
  heel?: Pair<number>;
  /**
   * Toes turned out for a single value; toward the figure's left when given per side. Measured from
   * the heading of the body, or from the course with `worldToes`.
   */
  toes?: Pair<number>;
  knees?: Pair<V3>;
  /** Shoulders toward the ears. */
  shrug?: number;
};

export type ActFrame = {
  t: number;
  /** Heading of the body. */
  yaw: number;
  eq: EquipmentSet;
  /** Turns a place on the course into the place on screen. */
  view: (at: V3) => THREE.Vector3;
  /** Where the keys put a hand at any time, on the course. */
  hand: (side: Side, t: number) => THREE.Vector3;
};
export type Act = {
  total: number;
  keys: readonly Key[];
  /** Distance covered per loop; the picture travels along. */
  travel?: V3;
  /** This spot is in the middle of the picture. */
  center?: readonly [x: number, z: number];
  phases: readonly (readonly [t: number, label: 0 | 1 | 2 | 3])[];
  kneesOut?: number;
  /** Toe directions belong to the floor, so planted shoes stay put while the body turns. */
  worldToes?: boolean;
  props?: (frame: ActFrame) => void;
  /** Runs on the finished pose: puts the equipment into the hands. */
  finish?: (pose: RigPose, frame: ActFrame) => void;
};

const mod = (v: number, n: number) => ((v % n) + n) % n;
export const SIDES = ['L', 'R'] as const;

/**
 * Smooth curve through `[t, value]` keys that never overshoots them. The loop closes on the first
 * key, `gain` further on.
 */
export function curve(
  keys: readonly (readonly [t: number, value: number])[],
  total: number,
  gain = 0,
): (t: number) => number {
  const n = keys.length;
  if (n === 1 && gain === 0) return () => keys[0][1];
  const at = (i: number) => {
    const lap = Math.floor(i / n);
    const [t, v] = keys[mod(i, n)];
    return [t + lap * total, v + lap * gain] as const;
  };
  const slope = (i: number) => {
    const [t0, v0] = at(i);
    const [t1, v1] = at(i + 1);
    return (v1 - v0) / Math.max(1e-6, t1 - t0);
  };
  const tangents = keys.map((_, i) => {
    const a = slope(i - 1);
    const b = slope(i);
    return a * b <= 1e-9 ? 0 : (2 * a * b) / (a + b);
  });
  return (time) => {
    const lap = Math.floor((time - keys[0][0]) / total);
    const t = time - lap * total;
    let i = n - 1;
    while (i > 0 && keys[i][0] > t) i--;
    const [t0, v0] = at(i);
    const [t1, v1] = at(i + 1);
    const h = Math.max(1e-6, t1 - t0);
    const u = (t - t0) / h;
    const m0 = tangents[i] * h;
    const m1 = tangents[mod(i + 1, n)] * h;
    const u2 = u * u;
    const u3 = u2 * u;
    return (
      (2 * u3 - 3 * u2 + 1) * v0 +
      (u3 - 2 * u2 + u) * m0 +
      (3 * u2 - 2 * u3) * v1 +
      (u3 - u2) * m1 +
      lap * gain
    );
  };
}

const isPair = <T>(v: Pair<T>): v is Sides<T> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const sided = (v: Pair<V3> | undefined, side: Side): V3 | undefined => {
  if (v === undefined) return undefined;
  if (isPair(v)) return v[side];
  return side === 'L' ? v : [-v[0], v[1], v[2]];
};
const sidedNumber = (v: Pair<number> | undefined, side: Side, flip = false) => {
  if (v === undefined) return undefined;
  if (typeof v === 'object') return v[side];
  return side === 'L' || !flip ? v : -v;
};

/** Smooth path through places, or null without any. */
export const path = (
  keys: readonly (readonly [t: number, at: V3])[],
  total: number,
  gain: V3 = [0, 0, 0],
): ((t: number) => THREE.Vector3) | null => {
  if (keys.length === 0) return null;
  const [x, y, z] = [0, 1, 2].map((a) =>
    curve(
      keys.map(([t, v]) => [t, v[a]] as const),
      total,
      gain[a],
    ),
  );
  return (t) => new THREE.Vector3(x(t), y(t), z(t));
};

const AXIS_X = new THREE.Vector3(1, 0, 0);
const AXIS_Y = new THREE.Vector3(0, 1, 0);
const AXIS_Z = new THREE.Vector3(0, 0, 1);

type Trunk = { lean: number; side: number; yaw: number; turn: number; hipTurn: number };
/** Trunk rising from the hips; works in any position, also lying down. */
export function trunkFrom(hips: THREE.Vector3, { lean, side, yaw, turn, hipTurn }: Trunk): RigPose {
  const q = new THREE.Quaternion()
    .setFromAxisAngle(AXIS_Y, yaw)
    .multiply(new THREE.Quaternion().setFromAxisAngle(AXIS_Z, -side))
    .multiply(new THREE.Quaternion().setFromAxisAngle(AXIS_X, lean));
  const up = AXIS_Y.clone().applyQuaternion(q);
  const facing = (about: number) => {
    const forward = AXIS_Z.clone().applyAxisAngle(AXIS_Y, about).applyQuaternion(q);
    return { forward, right: new THREE.Vector3().crossVectors(forward, up).normalize() };
  };
  const chest = facing(turn);
  const pelvis = facing(hipTurn);
  const spot = () => new THREE.Vector3();
  return {
    pelvis: hips.clone(),
    ribcage: hips.clone().addScaledVector(up, 0.44),
    head: hips.clone().addScaledVector(up, 0.64),
    torsoForward: chest.forward,
    torsoRight: chest.right,
    pelvisForward: pelvis.forward,
    pelvisRight: pelvis.right,
    handL: spot(),
    handR: spot(),
    footL: spot(),
    footR: spot(),
    elbowPoleL: new THREE.Vector3(0.45, -0.5, -0.74),
    elbowPoleR: new THREE.Vector3(-0.45, -0.5, -0.74),
    kneePoleL: new THREE.Vector3(0.1, 0.1, 1),
    kneePoleR: new THREE.Vector3(-0.1, 0.1, 1),
  };
}

export function act(spec: Act): ExerciseEvaluator {
  const { total, travel = [0, 0, 0], center = [0, 0] } = spec;
  const keys = spec.keys.slice().sort((a, b) => a.t - b.t);
  const pick = <T>(get: (k: Key) => T | undefined) =>
    keys.flatMap((k) => {
      const v = get(k);
      return v === undefined ? [] : [[k.t, v] as const];
    });
  const number = (get: (k: Key) => number | undefined, fallback: number) => {
    const own = pick(get);
    return own.length ? curve(own, total) : () => fallback;
  };
  const places = (get: (k: Key) => V3 | undefined, gain?: V3) => path(pick(get), total, gain);
  const hips = places((k) => k.hips, travel)!;
  const trunk = {
    lean: number((k) => k.lean, 0),
    side: number((k) => k.side, 0),
    yaw: number((k) => k.yaw, 0),
    turn: number((k) => k.turn, 0),
    hipTurn: number((k) => k.hipTurn, 0),
  };
  const trunkAt = (t: number): Trunk => ({
    lean: trunk.lean(t),
    side: trunk.side(t),
    yaw: trunk.yaw(t),
    turn: trunk.turn(t),
    hipTurn: trunk.hipTurn(t),
  });
  const round = number((k) => k.round, 0);
  const shrug = number((k) => k.shrug, 0);
  /** Where the hand ends up, also for arms given by their joint angles. */
  const handOf = (k: Key, side: Side): V3 | undefined => {
    const own = sided(k.hands, side);
    if (own || k.arms === undefined) return own;
    const angles = isPair(k.arms) ? k.arms[side] : k.arms;
    if (!angles) return undefined;
    const now = trunkAt(k.t);
    const pose = trunkFrom(hips(k.t), now);
    setArm(pose, side, now.yaw + now.turn, angles[0], angles[1], angles[2], null);
    const { x, y, z } = pose[`hand${side}`];
    return [x, y, z];
  };
  const limb = (side: Side) => ({
    hand: places((k) => handOf(k, side), travel),
    elbow: places((k) => sided(k.elbows, side)),
    foot: places((k) => sided(k.feet, side), travel),
    knee: places((k) => sided(k.knees, side)),
    heel: number((k) => sidedNumber(k.heel, side), 0.02),
    toes: number((k) => sidedNumber(k.toes, side, true), side === 'L' ? 0.12 : -0.12),
  });
  const limbs = { L: limb('L'), R: limb('R') };

  return ({ cycle01, eq }) => {
    const cycle = mod(cycle01, 1);
    const t = cycle * total;
    const view = ([x, y, z]: V3) =>
      new THREE.Vector3(
        x - travel[0] * cycle - center[0],
        y - travel[1] * cycle,
        z - travel[2] * cycle - center[1],
      );
    const offset = view([0, 0, 0]);
    const now = trunkAt(t);
    const pose = trunkFrom(hips(t).add(offset), now);
    const bend = round(t);
    if (bend) {
      pose.spineMid = pose.pelvis
        .clone()
        .lerp(pose.ribcage, 0.5)
        .addScaledVector(pose.torsoForward, -bend);
    }
    const lift = shrug(t);
    if (lift) pose.shoulderLiftL = pose.shoulderLiftR = lift;
    for (const side of SIDES) {
      const { hand, elbow, foot, knee, heel, toes } = limbs[side];
      if (hand) pose[`hand${side}`].copy(hand(t)).add(offset);
      if (elbow) pose[`elbowPole${side}`].copy(elbow(t)).normalize();
      if (foot) {
        const { x, y, z } = foot(t).add(offset);
        plantFoot(
          pose,
          side,
          [x, y, z],
          (spec.worldToes ? 0 : now.yaw) + toes(t),
          heel(t),
          spec.kneesOut ?? 0.3,
          true,
        );
        keepFootInReach(pose, side);
      }
      if (knee) pose[`kneePole${side}`].copy(knee(t)).normalize();
    }
    const hand = (side: Side, time: number) => limbs[side].hand!(time);
    const frame: ActFrame = { t, yaw: now.yaw, eq, view, hand };
    if (spec.props) spec.props(frame);
    else showTurfTrack(eq, { showLane: false, showGrid: true });
    clampPoseArms(pose);
    spec.finish?.(pose, frame);
    let phaseIndex = spec.phases[spec.phases.length - 1][1];
    for (const [from, label] of spec.phases) if (t >= from - 1e-6) phaseIndex = label;
    return { pose, phaseIndex, contraction01: 0.75, cycle01 };
  };
}

const swapSides = <T>(v: Pair<T> | undefined, flip: (v: T) => T): Pair<T> | undefined => {
  if (v === undefined || !isPair(v)) return v;
  return {
    ...(v.R !== undefined && { L: flip(v.R) }),
    ...(v.L !== undefined && { R: flip(v.L) }),
  };
};

/** The same keys on the other side of the body, `later` seconds on. */
export const mirrored = (keys: readonly Key[], later = 0): Key[] => {
  const flip = (v: V3): V3 => [-v[0], v[1], v[2]];
  const negate = (v: number) => -v;
  const maybe = (v: number | undefined) => (v === undefined ? undefined : -v);
  return keys.map((k) => ({
    ...k,
    t: k.t + later,
    hips: k.hips && flip(k.hips),
    side: maybe(k.side),
    yaw: maybe(k.yaw),
    turn: maybe(k.turn),
    hipTurn: maybe(k.hipTurn),
    hands: swapSides(k.hands, flip),
    arms: swapSides(k.arms, (v) => v),
    elbows: swapSides(k.elbows, flip),
    feet: swapSides(k.feet, flip),
    knees: swapSides(k.knees, flip),
    heel: swapSides(k.heel, (v) => v),
    toes: swapSides(k.toes, negate),
  }));
};

/** Keys moved in time and along the floor. */
export const shifted = (
  keys: readonly Key[],
  later: number,
  [dx, dy, dz]: V3 = [0, 0, 0],
): Key[] => {
  const move = (v: V3): V3 => [v[0] + dx, v[1] + dy, v[2] + dz];
  const both = (v: Pair<V3> | undefined): Pair<V3> | undefined => {
    const [L, R] = [sided(v, 'L'), sided(v, 'R')];
    return v && { ...(L && { L: move(L) }), ...(R && { R: move(R) }) };
  };
  return keys.map((k) => ({
    ...k,
    t: k.t + later,
    hips: k.hips && move(k.hips),
    hands: both(k.hands),
    feet: both(k.feet),
  }));
};

/** The pose turned to its left by `yaw` about a spot on the floor; for acts with `worldToes`. */
export const around = (k: Key, yaw: number, [px, pz]: readonly [number, number]): Key => {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const spin = ([x, y, z]: V3): V3 => [
    px + (x - px) * c + (z - pz) * s,
    y,
    pz - (x - px) * s + (z - pz) * c,
  ];
  const pole = ([x, y, z]: V3): V3 => [x * c + z * s, y, z * c - x * s];
  const both = (v: Pair<V3> | undefined, move: (v: V3) => V3): Pair<V3> | undefined => {
    const [L, R] = [sided(v, 'L'), sided(v, 'R')];
    return v && { ...(L && { L: move(L) }), ...(R && { R: move(R) }) };
  };
  const [L, R] = [sidedNumber(k.toes, 'L', true), sidedNumber(k.toes, 'R', true)];
  return {
    ...k,
    yaw: (k.yaw ?? 0) + yaw,
    hips: k.hips && spin(k.hips),
    hands: both(k.hands, spin),
    feet: both(k.feet, spin),
    elbows: both(k.elbows, pole),
    knees: both(k.knees, pole),
    toes:
      k.toes === undefined
        ? undefined
        : {
            ...(L !== undefined && { L: L + yaw }),
            ...(R !== undefined && { R: R + yaw }),
          },
  };
};
