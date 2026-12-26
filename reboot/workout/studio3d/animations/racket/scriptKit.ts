import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { easeInOut, type ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import {
  calmTurns,
  turnAt,
  type LimbTurns,
} from '@/reboot/workout/studio3d/animations/racket/limbTurns';
import { solveArm, solveHip, solveRig } from '@/reboot/workout/studio3d/rigSolver';
import { RIG_DIMS, type RigPose, type Side } from '@/reboot/workout/studio3d/rigTypes';

/**
 * Sport movements written as a list of key positions with the seconds between them: racket
 * strokes, court footwork, punches, kicks, throws and grappling entries.
 *
 * Scripts are written for a right-handed player: x is the player's right, y up, z forward, and yaw
 * is in degrees, positive to the right. `mirror` plays the same script left-handed.
 */
export type Vec3 = readonly [number, number, number];

export type Arm = {
  kind: 'chest' | 'aim' | 'joints' | 'room' | 'shaft';
  v: readonly number[];
  /** Where the elbow points, in chest directions (x to the player's right). */
  pole?: Vec3;
  flat?: boolean;
};

/** Hand at an offset from the breastbone, turning with the chest. */
export const chest = (x: number, y: number, z: number, pole?: Vec3): Arm => ({
  kind: 'chest',
  v: [x, y, z],
  pole,
});
/** Hand in a direction from its own shoulder: yaw and height in degrees, reach 0..1 of the arm. */
export const aim = (yaw: number, up: number, reach = 0.98, pole?: Vec3): Arm => ({
  kind: 'aim',
  v: [yaw, up, reach],
  pole,
});
/** Upper arm and forearm directions, each as yaw and height in degrees. */
export const joints = (yaw: number, up: number, foreYaw: number, foreUp: number): Arm => ({
  kind: 'joints',
  v: [yaw, up, foreYaw, foreUp],
});
/** Hand fixed at a place in the room, such as the floor or a bar. */
export const place = (x: number, y: number, z: number, flat = false, pole?: Vec3): Arm => ({
  kind: 'room',
  v: [x, y, z],
  flat,
  pole,
});
/** Left hand on the racket, `along` metres up the shaft from the right hand. */
export const onShaft = (along = 0.1, pole?: Vec3): Arm => ({ kind: 'shaft', v: [along], pole });

type Plant = { x: number; z: number; yaw: number; heel: number; up: number };
type ToeStyle = 'flexed' | 'pointed' | 'ankle';
type Angles = readonly [yaw: number, up: number];

export type Foot = {
  /** Ball of the foot on the floor, toe yaw, heel raise in degrees, height above the floor. */
  plant?: Plant;
  /** Leg in the air: thigh and shin directions, and which way the kneecap faces when straight. */
  leg?: { thigh: Angles; shin: Angles; toe: ToeStyle; front?: Angles };
  /** Knee on the floor with the shin behind it. */
  kneel?: { x: number; z: number; yaw: number };
  /** Sole at a place in the room, with toe direction and knee direction. */
  set?: { at: Vec3; toe: Vec3; knee: Vec3 };
};

export const plant = (x: number, z: number, yaw = 0, heel = 0, up = 0): Foot => ({
  plant: { x, z, yaw, heel, up },
});
export const leg = (
  thigh: Angles,
  shin: Angles,
  toe: ToeStyle = 'ankle',
  front?: Angles,
): Foot => ({ leg: { thigh, shin, toe, front } });
export const kneel = (x: number, z: number, yaw = 0): Foot => ({ kneel: { x, z, yaw } });
export const setFoot = (at: Vec3, toe: Vec3, knee: Vec3): Foot => ({ set: { at, toe, knee } });

export type Phase = 0 | 1 | 2 | 3;

const RAD = Math.PI / 180;

export type Key = {
  /** Seconds from the previous key to this one; the first key's value closes the loop. */
  d: number;
  /** Phase label shown on the way to this key. */
  p: Phase;
  /** Direction the player attacks; the yaws below and every `aim` are measured from it. */
  h: number;
  /** Hips */
  x: number;
  y: number;
  z: number;
  hip: number;
  chest: number;
  /** Trunk tilt in degrees, forward and to the right of `h`. */
  lean: number;
  side: number;
  /** Rounds (-) or arches (+) the spine, in metres. */
  arch: number;
  /** Gaze yaw and height. */
  look: Angles;
  R: Foot;
  L: Foot;
  r: Arm;
  l: Arm;
  /** Racket shaft direction and hitting-face direction, relative to `h`. */
  rk?: readonly [Vec3, Vec3];
  /** Place of a thrown ball while nobody holds it. */
  ball?: Vec3;
};
export type Patch = Partial<Key>;

/** Everything a prop needs to know about the current frame. */
export type Stage = {
  eq: EquipmentSet;
  pose: RigPose;
  /** Position in the rep, 0..1 */
  t: number;
  /** Script coordinates to room coordinates. */
  at: (x: number, y: number, z: number) => THREE.Vector3;
  /** Script yaw in degrees to a rotation about the vertical. */
  turn: (yaw: number) => number;
  /** The rig side that plays the script's right or left. */
  right: Side;
  left: Side;
  hand: (which: 'r' | 'l') => THREE.Vector3;
  /** Racket shaft and face, when the script gives them. */
  shaft?: THREE.Vector3;
  face?: THREE.Vector3;
  /** Free ball position, when nobody holds it. */
  ball?: THREE.Vector3;
};
export type Prop = (stage: Stage) => void;
export type Script = {
  keys: Key[];
  props?: Prop[];
  mirror?: boolean;
  /** One still position; only the chest breathes. */
  hold?: boolean;
  /** Stretches or shortens the whole loop to this many seconds. */
  seconds?: number;
  /** Smallest share of the loop a quick move gets, when the usual one is too short to follow. */
  quickest?: number;
  /** Metres an elbow or knee may swing round its limb per sample, when the usual is too many. */
  swing?: number;
};

export const START: Key = {
  d: 0.4,
  p: 3,
  h: 0,
  x: 0,
  y: 0.86,
  z: 0,
  hip: 0,
  chest: 0,
  lean: 4,
  side: 0,
  arch: 0,
  look: [0, 0],
  R: plant(0.15, 0.1, 8),
  L: plant(-0.15, 0.1, -8),
  r: chest(0.24, -0.38, 0.1),
  l: chest(-0.24, -0.38, 0.1),
};

/** Builds a key list where every key keeps whatever it does not change. */
export function seq(first: Patch, ...rest: Patch[]): Key[] {
  const keys: Key[] = [{ ...START, ...first }];
  for (const patch of rest) {
    keys.push({ ...keys[keys.length - 1], ball: undefined, d: 0.3, ...patch });
  }
  return keys;
}

/** The same key seen in a mirror: right and left swap, without changing the player's hand. */
export function flip(k: Patch): Patch {
  const arm = ({ kind, v, pole, flat }: Arm): Arm => ({
    kind,
    flat,
    pole: pole && [-pole[0], pole[1], pole[2]],
    v: kind === 'joints' ? [-v[0], v[1], -v[2], v[3]] : [-v[0], ...v.slice(1)],
  });
  const turned = ([yaw, up]: Angles): Angles => [-yaw, up];
  const across = ([x, y, z]: Vec3): Vec3 => [-x, y, z];
  const foot = (o: Foot): Foot => ({
    plant: o.plant && { ...o.plant, x: -o.plant.x, yaw: -o.plant.yaw },
    kneel: o.kneel && { ...o.kneel, x: -o.kneel.x, yaw: -o.kneel.yaw },
    set: o.set && { at: across(o.set.at), toe: across(o.set.toe), knee: across(o.set.knee) },
    leg: o.leg && {
      ...o.leg,
      thigh: turned(o.leg.thigh),
      shin: turned(o.leg.shin),
      front: o.leg.front && turned(o.leg.front),
    },
  });
  const out: Patch = { ...k };
  for (const n of ['h', 'x', 'hip', 'chest', 'side'] as const) {
    const value = k[n];
    if (value !== undefined) out[n] = -value;
  }
  if (k.look) out.look = turned(k.look);
  if (k.ball) out.ball = across(k.ball);
  if (k.rk) out.rk = [across(k.rk[0]), across(k.rk[1])];
  delete out.R;
  delete out.L;
  delete out.r;
  delete out.l;
  if (k.R) out.L = foot(k.R);
  if (k.L) out.R = foot(k.L);
  if (k.r) out.l = arm(k.r);
  if (k.l) out.r = arm(k.l);
  return out;
}

export type Spot = { x: number; z: number; h: number };

/** Moves a key written at the origin, facing forward, to a place and heading in the room. */
export function locate(k: Patch, { x, z, h }: Spot): Patch {
  const [sin, cos] = [Math.sin(h * RAD), Math.cos(h * RAD)];
  const move = (px: number, pz: number) => ({
    x: x + px * cos + pz * sin,
    z: z - px * sin + pz * cos,
  });
  const point = ([px, py, pz]: readonly number[]): Vec3 => {
    const at = move(px, pz);
    return [at.x, py, at.z];
  };
  const foot = (o: Foot): Foot => ({
    ...o,
    plant: o.plant && { ...o.plant, ...move(o.plant.x, o.plant.z), yaw: o.plant.yaw + h },
    kneel: o.kneel && { ...move(o.kneel.x, o.kneel.z), yaw: o.kneel.yaw + h },
    set: o.set && { ...o.set, at: point(o.set.at) },
  });
  const arm = (o: Arm): Arm => (o.kind === 'room' ? { ...o, v: point(o.v) } : o);
  const out: Patch = { ...k, h: (k.h ?? 0) + h };
  if (k.x !== undefined && k.z !== undefined) Object.assign(out, move(k.x, k.z));
  if (k.ball) out.ball = point(k.ball);
  if (k.R) out.R = foot(k.R);
  if (k.L) out.L = foot(k.L);
  if (k.r) out.r = arm(k.r);
  if (k.l) out.l = arm(k.l);
  return out;
}

const keySeconds = (keys: readonly Key[]) => keys.reduce((sum, k) => sum + k.d, 0);
export const scriptSeconds = (s: Script): number =>
  s.seconds ?? (s.hold ? 4.5 : keySeconds(s.keys));

// ---------------------------------------------------------------------------
// Resolving keys
// ---------------------------------------------------------------------------

const UP = new THREE.Vector3(0, 1, 0);
const ARM = RIG_DIMS.upperArm + RIG_DIMS.forearm - 0.003;
/** Toe tip ahead of the ball of the foot, and ahead of the point under the ankle. */
const BALL_TO_TIP = 0.055;
const SOLE_TO_TIP = 0.177;
const MAX_LEG = RIG_DIMS.thigh + RIG_DIMS.shin - 0.007;

type Frame = {
  at: (x: number, y: number, z: number) => THREE.Vector3;
  dir: (yaw: number, up?: number) => THREE.Vector3;
  R: Side;
  L: Side;
};

function frameFor(mirror: boolean): Frame {
  const s = mirror ? 1 : -1;
  const at = (x: number, y: number, z: number) => new THREE.Vector3(s * x, y, z);
  return {
    at,
    dir: (yaw, up = 0) =>
      at(
        Math.sin(yaw * RAD) * Math.cos(up * RAD),
        Math.sin(up * RAD),
        Math.cos(yaw * RAD) * Math.cos(up * RAD),
      ),
    R: mirror ? 'L' : 'R',
    L: mirror ? 'R' : 'L',
  };
}

/** A direction given as right, up and forward of a heading. */
const fromHeading = (f: Frame, h: number, v: Vec3) =>
  f
    .dir(h + 90)
    .multiplyScalar(v[0])
    .addScaledVector(UP, v[1])
    .addScaledVector(f.dir(h), v[2])
    .normalize();

type Trunk = {
  pelvis: THREE.Vector3;
  hip: number;
  chest: number;
  tiltX: number;
  tiltZ: number;
  arch: number;
};

/** Trunk-only pose; limbs are filled in afterwards. */
function trunkPose(f: Frame, t: Trunk): RigPose {
  const angle = Math.hypot(t.tiltX, t.tiltZ);
  const tilt = new THREE.Quaternion();
  if (angle > 0.01) {
    const toward = f.at(t.tiltX / angle, 0, t.tiltZ / angle);
    tilt.setFromAxisAngle(new THREE.Vector3().crossVectors(UP, toward).normalize(), angle * RAD);
  }
  const up = UP.clone().applyQuaternion(tilt);
  const neckShare = 0.75 + 0.25 * THREE.MathUtils.smoothstep(angle, 40, 75);
  const headUp = UP.clone().applyQuaternion(new THREE.Quaternion().slerp(tilt, neckShare));
  const forward = f.dir(t.chest).applyQuaternion(tilt);
  const ribcage = t.pelvis.clone().addScaledVector(up, 0.44);
  const ownRight = f.R === 'R' ? 90 : -90;
  const zero = () => new THREE.Vector3();
  return {
    pelvis: t.pelvis.clone(),
    ribcage,
    head: ribcage.clone().addScaledVector(headUp, 0.2),
    spineMid: t.pelvis.clone().lerp(ribcage, 0.5).addScaledVector(forward, t.arch),
    torsoForward: forward,
    torsoRight: f.dir(t.chest + ownRight).applyQuaternion(tilt),
    pelvisForward: f.dir(t.hip).applyQuaternion(tilt),
    pelvisRight: f.dir(t.hip + ownRight).applyQuaternion(tilt),
    handL: zero(),
    handR: zero(),
    footL: zero(),
    footR: zero(),
    elbowPoleL: zero(),
    elbowPoleR: zero(),
    kneePoleL: zero(),
    kneePoleR: zero(),
  };
}

type Basis = { right: THREE.Vector3; up: THREE.Vector3; fwd: THREE.Vector3; at: THREE.Vector3 };

function chestBasis(f: Frame, pose: RigPose): Basis {
  return {
    right: pose.torsoRight.clone().multiplyScalar(f.R === 'R' ? 1 : -1),
    up: pose.ribcage.clone().sub(pose.pelvis).normalize(),
    fwd: pose.torsoForward,
    at: pose.ribcage,
  };
}
const toRoom = (b: Basis, v: readonly number[], point: boolean): THREE.Vector3 => {
  const out = b.right
    .clone()
    .multiplyScalar(v[0])
    .addScaledVector(b.up, v[1])
    .addScaledVector(b.fwd, v[2]);
  return point ? out.add(b.at) : out;
};
const toChest = (b: Basis, v: THREE.Vector3, point: boolean): number[] => {
  const d = point ? v.clone().sub(b.at) : v;
  return [d.dot(b.right), d.dot(b.up), d.dot(b.fwd)];
};

type HandState = {
  room: THREE.Vector3;
  local: number[];
  pole: number[];
  pin: number;
  flat: boolean;
  shaft: number;
};
type FootState = {
  plant?: Plant;
  at: THREE.Vector3;
  toe: THREE.Vector3;
  knee: THREE.Vector3;
  still: boolean;
};
type Resolved = {
  time: number;
  p: Phase;
  /** Channels that flow smoothly through the keys. */
  c: number[];
  r: HandState;
  l: HandState;
  R: FootState;
  L: FootState;
  ball?: THREE.Vector3;
};

function plantFoot(f: Frame, p: Plant, hip: number): Omit<FootState, 'still' | 'plant'> {
  const toe = f.dir(p.yaw, -p.heel);
  return {
    at: f
      .at(p.x, p.up, p.z)
      .addScaledVector(f.dir(p.yaw), BALL_TO_TIP)
      .addScaledVector(toe, -SOLE_TO_TIP),
    toe,
    knee: f.dir(p.yaw * 0.7 + hip * 0.3, 6),
  };
}

function resolveFoot(f: Frame, key: Key, pose: RigPose, foot: Foot, side: Side): FootState {
  if (foot.plant) {
    return { plant: foot.plant, ...plantFoot(f, foot.plant, key.h + key.hip), still: true };
  }
  if (foot.kneel) {
    const { x, z, yaw } = foot.kneel;
    return {
      at: f.at(x, 0.085, z).addScaledVector(f.dir(yaw), -0.44),
      toe: f.dir(yaw + 180, -30),
      knee: f.dir(yaw, -66),
      still: true,
    };
  }
  if (foot.set) {
    const { at, toe, knee } = foot.set;
    return {
      at: f.at(...at),
      toe: fromHeading(f, key.h, toe),
      knee: fromHeading(f, key.h, knee),
      still: false,
    };
  }
  const { thigh, shin, toe, front: kneecap } = foot.leg!;
  const upper = f.dir(key.h + thigh[0], thigh[1]);
  const lower = f.dir(key.h + shin[0], shin[1]);
  const bend = upper.clone().sub(lower);
  const knee = kneecap
    ? f.dir(key.h + kneecap[0], kneecap[1])
    : bend.lengthSq() > 0.004
      ? bend.normalize()
      : f.dir(key.h + key.hip, 20);
  const front = knee.clone().addScaledVector(lower, -knee.dot(lower)).normalize();
  const along = { flexed: 0.1, ankle: 0.55, pointed: 1.3 }[toe];
  const toeDir = front.clone().addScaledVector(lower, along).normalize();
  const instep = lower.clone().negate().addScaledVector(toeDir, lower.dot(toeDir)).normalize();
  const at = solveHip(pose, side)
    .addScaledVector(upper, RIG_DIMS.thigh)
    .addScaledVector(lower, RIG_DIMS.shin)
    .addScaledVector(instep, -RIG_DIMS.ankleHeight);
  return { at, toe: toeDir, knee, still: false };
}

function resolveHand(
  f: Frame,
  key: Key,
  pose: RigPose,
  b: Basis,
  which: 'r' | 'l',
  racket?: { hand: THREE.Vector3; shaft: THREE.Vector3 },
): HandState {
  const arm = key[which];
  const side = which === 'r' ? f.R : f.L;
  const pole = [...(arm.pole ?? [which === 'r' ? 0.55 : -0.55, -0.8, -0.25])];
  const done = (room: THREE.Vector3, more: Partial<HandState> = {}): HandState => ({
    room,
    local: toChest(b, room, true),
    pole,
    pin: 0,
    flat: !!arm.flat,
    shaft: 0,
    ...more,
  });
  const v = arm.v;
  if (arm.kind === 'chest') return done(toRoom(b, v, true));
  if (arm.kind === 'room') return done(f.at(v[0], v[1], v[2]), { pin: 1 });
  if (arm.kind === 'shaft') {
    return done(racket!.hand.clone().addScaledVector(racket!.shaft, v[0]), { shaft: v[0] });
  }
  pose[`hand${side}`].copy(pose.ribcage);
  const { shoulder } = solveArm(pose, side);
  if (arm.kind === 'aim') {
    return done(shoulder.addScaledVector(f.dir(key.h + v[0], v[1]), ARM * v[2]));
  }
  const upper = f.dir(key.h + v[0], v[1]);
  const fore = f.dir(key.h + v[2], v[3]);
  const bend = upper.clone().sub(fore);
  if (bend.lengthSq() < 0.001) bend.set(0, -1, 0);
  return done(
    shoulder.addScaledVector(upper, RIG_DIMS.upperArm).addScaledVector(fore, RIG_DIMS.forearm),
    { pole: toChest(b, bend.normalize(), false) },
  );
}

/** Where each smooth channel starts in `Resolved.c`. */
const C = {
  pelvis: 0,
  hip: 3,
  chest: 4,
  tilt: 5,
  arch: 7,
  look: 8,
  r: 11,
  l: 17,
  shaft: 23,
  face: 26,
} as const;
const CHANNELS = 29;

function resolveKeys(f: Frame, keys: readonly Key[]): Resolved[] {
  let time = 0;
  return keys.map((key, i) => {
    if (i > 0) time += key.d;
    const h = key.h * RAD;
    const trunk: Trunk = {
      pelvis: f.at(key.x, key.y, key.z),
      hip: key.h + key.hip,
      chest: key.h + key.chest,
      tiltX: key.lean * Math.sin(h) + key.side * Math.cos(h),
      tiltZ: key.lean * Math.cos(h) - key.side * Math.sin(h),
      arch: key.arch,
    };
    const pose = trunkPose(f, trunk);
    const b = chestBasis(f, pose);
    const shaft = fromHeading(f, key.h, key.rk?.[0] ?? [0, 1, 0]);
    const face = fromHeading(f, key.h, key.rk?.[1] ?? [0, 0, 1]);
    const r = resolveHand(f, key, pose, b, 'r');
    const l = resolveHand(f, key, pose, b, 'l', { hand: r.room, shaft });
    return {
      time,
      p: key.p,
      c: [
        ...trunk.pelvis.toArray(),
        trunk.hip,
        trunk.chest,
        trunk.tiltX,
        trunk.tiltZ,
        trunk.arch,
        ...f.dir(key.h + key.look[0], key.look[1]).toArray(),
        ...r.local,
        ...r.pole,
        ...l.local,
        ...l.pole,
        ...toChest(b, shaft, false),
        ...toChest(b, face, false),
      ],
      r,
      l,
      R: resolveFoot(f, key, pose, key.R, f.R),
      L: resolveFoot(f, key, pose, key.L, f.L),
      ball: key.ball && f.at(...key.ball),
    };
  });
}

/**
 * Slopes for a curve that runs through every key without overshooting: it keeps its speed through
 * keys on the way (a contact point) and comes to rest at turning points and repeated keys.
 */
function slopes(values: number[], times: number[], total: number, wrap = 0): number[] {
  const n = values.length;
  const secants = values.map((v, i) => {
    const last = i === n - 1;
    const dt = (last ? total : times[i + 1]) - times[i];
    return { dt, s: (values[(i + 1) % n] + (last ? wrap : 0) - v) / dt };
  });
  return values.map((_, i) => {
    const a = secants[(i + n - 1) % n];
    const b = secants[i];
    if (a.s * b.s <= 0) return 0;
    const w1 = 2 * b.dt + a.dt;
    const w2 = b.dt + 2 * a.dt;
    return (w1 + w2) / (w1 / a.s + w2 / b.s);
  });
}

function hermite(p0: number, p1: number, m0: number, m1: number, dt: number, u: number): number {
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    p0 * (2 * u3 - 3 * u2 + 1) +
    p1 * (3 * u2 - 2 * u3) +
    dt * (m0 * (u3 - 2 * u2 + u) + m1 * (u3 - u2))
  );
}

// ---------------------------------------------------------------------------
// Playing a script
// ---------------------------------------------------------------------------

type Player = {
  f: Frame;
  script: Script;
  keys: Resolved[];
  total: number;
  /** Whole turns made per loop, for the hip and chest yaw. */
  wrap: number[];
  slope: number[][];
  footSlope: Record<'R' | 'L', THREE.Vector3[]>;
  /** How far each hand swings wide of its own shoulder after each key, in chest directions. */
  detour: Record<'r' | 'l', Vec3[]>;
  /** Bend directions that replace scripted ones where an elbow or knee would flip. */
  turns?: Record<'armR' | 'armL' | 'legR' | 'legL', LimbTurns>;
};

/** Smallest share of the loop a hand, foot or the hips may take to cross a clear distance. */
const QUICKEST = 0.056;
const CLEAR_DISTANCE = 0.12;

/** Gives very quick moves in a long loop enough time to be seen, taking it from the rest. */
function paceKeys(keys: Resolved[], total: number, quickest = QUICKEST): Resolved[] {
  const spots = (k: Resolved) => [
    new THREE.Vector3(...k.c.slice(C.pelvis, C.pelvis + 3)),
    k.r.room,
    k.l.room,
    k.R.at,
    k.L.at,
  ];
  const share = keys.map((a, i) => {
    const b = keys[(i + 1) % keys.length];
    const own = ((i === keys.length - 1 ? total : b.time) - a.time) / total;
    const to = spots(b);
    const far = Math.max(...spots(a).map((v, n) => v.distanceTo(to[n])));
    return { own, quick: far > CLEAR_DISTANCE && own < quickest };
  });
  const kept = share.reduce((sum, { own, quick }) => sum + (quick ? 0 : own), 0);
  const spare = 1 - share.filter(({ quick }) => quick).length * quickest;
  if (kept === 0 || spare >= kept || spare < 0.3) return keys;
  let time = 0;
  return keys.map((key, i) => {
    const paced = { ...key, time };
    time += total * (share[i].quick ? quickest : (share[i].own * spare) / kept);
    return paced;
  });
}

/** Closest a hand passes its own shoulder, with the ways round it that look natural. */
const SHOULDER_ROOM = 0.18;
const WAYS_ROUND: Vec3[] = [
  [0, -0.6, 0.8],
  [0, 0, 1],
  [0.6, -0.5, 0.62],
  [0.9, 0, 0.44],
];

/** A straight path from behind the hip to the guard would run through the shoulder joint. */
function wayRoundShoulder(path: readonly Vec3[], side: 1 | -1): Vec3 {
  const shoulder = [side * RIG_DIMS.shoulderHalfWidth, -RIG_DIMS.shoulderDrop, 0];
  const last = path.length - 1;
  const gap = (v: Vec3, k: number, way: Vec3) =>
    Math.hypot(...v.map((n, axis) => n + way[axis] * k - shoulder[axis]));
  const none: Vec3 = [0, 0, 0];
  const room = Math.min(SHOULDER_ROOM, gap(path[0], 0, none), gap(path[last], 0, none)) - 0.002;
  const clears = (k: number, way: Vec3) =>
    path.every((v, i) => gap(v, (k * 4 * i * (last - i)) / (last * last), way) >= room);
  for (let k = 0; k < 0.4; k += 0.02) {
    for (const [x, y, z] of WAYS_ROUND) {
      if (clears(k, [x * side, y, z])) return [x * side * k, y * k, z * k];
    }
  }
  return none;
}

function prepare(script: Script): Player {
  const f = frameFor(!!script.mirror);
  const total = keySeconds(script.keys);
  const keys = paceKeys(resolveKeys(f, script.keys), total, script.quickest);
  const times = keys.map((k) => k.time);
  const last = keys[keys.length - 1];
  const wrap = Array.from({ length: CHANNELS }, (_, c) =>
    c === C.hip || c === C.chest ? Math.round((last.c[c] - keys[0].c[c]) / 360) * 360 : 0,
  );
  const slope = wrap.map((w, c) =>
    slopes(
      keys.map((k) => k.c[c]),
      times,
      total,
      w,
    ),
  );
  const footSlope = (side: 'R' | 'L') => {
    const axes = (['x', 'y', 'z'] as const).map((axis) =>
      slopes(
        keys.map((k) => k[side].at[axis]),
        times,
        total,
      ),
    );
    return keys.map((k, i) =>
      k[side].still ? new THREE.Vector3() : new THREE.Vector3(axes[0][i], axes[1][i], axes[2][i]),
    );
  };
  const detour = (which: 'r' | 'l') =>
    keys.map((a, i): Vec3 => {
      const j = (i + 1) % keys.length;
      const b = keys[j];
      if (a[which].pin || b[which].pin || a[which].shaft || b[which].shaft) return [0, 0, 0];
      const dt = (j === 0 ? total : b.time) - a.time;
      const path = Array.from({ length: 25 }, (_, step) =>
        [0, 1, 2].map((axis) => {
          const n = C[which] + axis;
          return hermite(a.c[n], b.c[n], slope[n][i], slope[n][j], dt, step / 24);
        }),
      );
      return wayRoundShoulder(path as unknown as Vec3[], which === 'r' ? 1 : -1);
    });
  return {
    f,
    script,
    keys,
    total,
    wrap,
    slope,
    detour: { r: detour('r'), l: detour('l') },
    footSlope: { R: footSlope('R'), L: footSlope('L') },
  };
}

type FootNow = Omit<FootState, 'still'> & { lift: number; planted: number };
type Segment = { i: number; j: number; u: number; dt: number };

function footNow(pl: Player, side: 'R' | 'L', { i, j, u, dt }: Segment, hip: number): FootNow {
  const a = pl.keys[i][side];
  const b = pl.keys[j][side];
  const e = easeInOut(u);
  if (a.plant && b.plant) {
    const [p, q] = [a.plant, b.plant];
    const mix = (x: number, y: number) => THREE.MathUtils.lerp(x, y, e);
    // A foot turned a full circle comes back as the same foot.
    const yaw = q.yaw + Math.round((p.yaw - q.yaw) / 360) * 360;
    const step = Math.hypot(p.x - q.x, p.z - q.z);
    const lift = step > 0.03 ? Math.min(0.13, 0.03 + step * 0.16) * 4 * u * (1 - u) : 0;
    const now: Plant = {
      x: mix(p.x, q.x),
      z: mix(p.z, q.z),
      yaw: mix(p.yaw, yaw),
      heel: mix(p.heel, q.heel),
      up: mix(p.up, q.up) + lift,
    };
    return { ...plantFoot(pl.f, now, hip), plant: now, lift: now.up, planted: 1 };
  }
  const [m0, m1] = [pl.footSlope[side][i], pl.footSlope[side][j]];
  const along = (axis: 'x' | 'y' | 'z') =>
    hermite(a.at[axis], b.at[axis], m0[axis], m1[axis], dt, u);
  return {
    at: new THREE.Vector3(along('x'), Math.max(0.002, along('y')), along('z')),
    toe: a.toe.clone().lerp(b.toe, e).normalize(),
    knee: a.knee.clone().lerp(b.knee, e).normalize(),
    lift: 1,
    planted: a.plant ? 1 - e : b.plant ? e : 0,
  };
}

/** Raises the heel until a planted leg reaches; returns how far the hips are still too high. */
function reachFloor(f: Frame, pose: RigPose, side: Side, foot: FootNow, hip: number): number {
  const spot = foot.plant;
  if (!spot) return 0;
  const joint = solveHip(pose, side);
  const tryHeel = (heel: number) => {
    const set = plantFoot(f, { ...spot, heel }, hip);
    const ankle = set.at
      .clone()
      .addScaledVector(UP, Math.cos(heel * RAD) * RIG_DIMS.ankleHeight)
      .addScaledVector(f.dir(spot.yaw), Math.sin(heel * RAD) * RIG_DIMS.ankleHeight);
    return { set, ankle, over: ankle.distanceTo(joint) - MAX_LEG };
  };
  if (tryHeel(spot.heel).over <= 0) return 0;
  let low = spot.heel;
  let high = Math.max(spot.heel, 58);
  let best = tryHeel(high);
  if (best.over <= 0) {
    for (let n = 0; n < 9; n++) {
      const mid = tryHeel((low + high) / 2);
      if (mid.over > 0) low = (low + high) / 2;
      else [high, best] = [(low + high) / 2, mid];
    }
  }
  Object.assign(foot, best.set);
  if (best.over <= 0) return 0;
  const across = Math.hypot(best.ankle.x - joint.x, best.ankle.z - joint.z);
  const fits = Math.sqrt(Math.max(0, MAX_LEG * MAX_LEG - across * across));
  return Math.max(0, joint.y - best.ankle.y - fits);
}

/** Keeps a hand outside the trunk while it travels between two keys. */
function clearTrunk(v: number[]): number[] {
  if (v[1] > 0.02 || v[1] < -0.62) return v;
  const k = Math.hypot(v[0] / 0.2, v[2] / 0.17);
  return k >= 1 || k < 1e-3 ? v : [v[0] / k, v[1], v[2] / k];
}

const NECK = 1.25;

function frameOf(pl: Player, cycle01: number, eq?: EquipmentSet) {
  const { f, script, keys } = pl;
  const t = ((cycle01 % 1) + 1) % 1;
  const now = script.hold ? 0 : t * pl.total;
  let i = keys.length - 1;
  while (i > 0 && keys[i].time > now) i--;
  const j = (i + 1) % keys.length;
  const [a, b] = [keys[i], keys[j]];
  const dt = (j === 0 ? pl.total : b.time) - a.time;
  const u = script.hold ? 0 : THREE.MathUtils.clamp((now - a.time) / dt, 0, 1);
  const e = easeInOut(u);
  const c = pl.wrap.map((w, n) =>
    hermite(a.c[n], b.c[n] + (j === 0 ? w : 0), pl.slope[n][i], pl.slope[n][j], dt, u),
  );
  const three = (n: number) => [c[n], c[n + 1], c[n + 2]] as const;

  // Trunk and feet. The hips sink when a planted foot would not reach the floor.
  const trunk: Trunk = {
    pelvis: new THREE.Vector3(...three(C.pelvis)),
    hip: c[C.hip],
    chest: c[C.chest],
    tiltX: c[C.tilt],
    tiltZ: c[C.tilt + 1],
    arch: c[C.arch],
  };
  let pose = trunkPose(f, trunk);
  const feet = (['R', 'L'] as const).map((s) => ({
    side: f[s],
    foot: footNow(pl, s, { i, j, u, dt }, trunk.hip),
  }));
  let sink = 0;
  for (const { side, foot } of feet) {
    const over = reachFloor(f, pose, side, foot, trunk.hip);
    sink = Math.max(sink, over * THREE.MathUtils.clamp(1 - foot.lift / 0.05, 0, 1));
  }
  if (sink > 0) {
    trunk.pelvis.y -= sink;
    pose = trunkPose(f, trunk);
  }
  for (const { side, foot } of feet) {
    pose[`foot${side}`].copy(foot.at);
    pose[`footForward${side}`] = foot.toe;
    pose[`kneePole${side}`].copy(foot.knee);
    // Sitting low, knees point up rather than ahead.
    if (foot.planted > 0) {
      const low = 1 - THREE.MathUtils.smoothstep(pose.pelvis.y, 0.12, 0.5);
      pose[`kneePole${side}`].addScaledVector(UP, low * 3 * foot.planted).normalize();
    }
    const calm = pl.turns && turnAt(pl.turns[`leg${side}`], t, pose[`kneePole${side}`]);
    if (calm) pose[`kneePole${side}`].copy(calm);
  }
  if (script.hold) {
    const breath = 0.0035 * (1 - Math.cos(t * Math.PI * 2));
    const lift = pose.ribcage.clone().sub(pose.pelvis).setLength(breath);
    pose.ribcage.add(lift);
    pose.head.add(lift);
  }

  // Arms and racket
  const basis = chestBasis(f, pose);
  const setHand = (which: 'r' | 'l', n: number, main?: THREE.Vector3, shaft?: THREE.Vector3) => {
    const side = which === 'r' ? f.R : f.L;
    const [ha, hb] = [a[which], b[which]];
    const wide = pl.detour[which][i];
    const local = three(n).map((v, axis) => v + wide[axis] * 4 * u * (1 - u));
    const hand = toRoom(basis, clearTrunk(local), true);
    const pin = THREE.MathUtils.lerp(ha.pin, hb.pin, e);
    if (pin > 0) hand.lerp(ha.room.clone().lerp(hb.room, e), pin);
    const grip = THREE.MathUtils.lerp(ha.shaft ? 1 : 0, hb.shaft ? 1 : 0, e);
    if (grip > 0 && main && shaft) {
      const along = THREE.MathUtils.lerp(ha.shaft || hb.shaft, hb.shaft || ha.shaft, e);
      hand.lerp(main.clone().addScaledVector(shaft, along), grip);
    }
    pose[`hand${side}`].copy(hand);
    const bend = new THREE.Vector3(...three(n + 3)).normalize();
    const calm = pl.turns && turnAt(pl.turns[`arm${side}`], t, bend);
    pose[`elbowPole${side}`].copy(toRoom(basis, (calm ?? bend).toArray(), false).normalize());
    if ((u < 0.5 ? ha : hb).flat) {
      pose[`handPosture${side}`] = 'flat';
      pose[`handPalmNormal${side}`] = UP.clone();
      const ahead = Math.abs(pose.torsoForward.y) < 0.8 ? pose.torsoForward : basis.up;
      pose[`handForward${side}`] = ahead.clone();
    }
  };
  setHand('r', C.r);
  let shaft: THREE.Vector3 | undefined;
  let face: THREE.Vector3 | undefined;
  if (script.keys.some((k) => k.rk)) {
    const arm = solveArm(pose, f.R);
    shaft = toRoom(basis, three(C.shaft), false).normalize();
    // A wrist never folds the racket back along the forearm.
    const back = shaft.dot(arm.forearmDir);
    if (back < -0.12) shaft.addScaledVector(arm.forearmDir, -0.12 - back).normalize();
    face = toRoom(basis, three(C.face), false);
    face.addScaledVector(shaft, -face.dot(shaft)).normalize();
    const knuckles = arm.forearmDir
      .clone()
      .addScaledVector(shaft, -0.6 * shaft.dot(arm.forearmDir))
      .normalize();
    pose[`knuckles${f.R}`] = knuckles;
    const axis = shaft.clone().addScaledVector(knuckles, -shaft.dot(knuckles)).normalize();
    pose[`handGripAxis${f.R}`] = f.R === 'R' ? axis : axis.negate();
  }
  setHand('l', C.l, shaft && solveArm(pose, f.R).hand, shaft);
  if (shaft && (a.l.shaft || b.l.shaft)) {
    pose[`handGripAxis${f.L}`] = shaft.clone().multiplyScalar(f.L === 'R' ? 1 : -1);
  }
  // Targets just out of reach end where the arm does, so held gear stays in the hand.
  for (const side of ['L', 'R'] as const) {
    pose[`hand${side}`].copy(solveArm({ ...pose, [`knuckles${side}`]: undefined }, side).hand);
  }

  // Eyes on the ball, as far as the neck turns
  const look = new THREE.Vector3(...three(C.look)).normalize();
  if (look.angleTo(pose.torsoForward) > NECK) {
    const axis = new THREE.Vector3().crossVectors(pose.torsoForward, look);
    if (axis.lengthSq() < 1e-4) axis.copy(UP);
    look.copy(pose.torsoForward).applyAxisAngle(axis.normalize(), NECK);
  }
  pose.headForward = look;

  const breathing = Math.min(3, Math.floor(t * 4)) as Phase;
  const frame = {
    pose,
    phaseIndex: script.hold ? breathing : b.p,
    contraction01: script.hold ? 0.8 : 0.6 + 0.4 * Math.sin(u * Math.PI),
    cycle01: t,
  };
  if (!eq) return frame;
  const stage: Stage = {
    eq,
    pose,
    t,
    at: f.at,
    turn: (yaw) => (script.mirror ? 1 : -1) * yaw * RAD,
    right: f.R,
    left: f.L,
    hand: (which) => solveArm(pose, which === 'r' ? f.R : f.L).hand,
    shaft,
    face,
  };
  if (a.ball || b.ball) {
    const held = (k: Resolved) => k.r.room.clone().lerp(k.l.room, 0.5);
    stage.ball = (a.ball ?? held(a)).clone().lerp(b.ball ?? held(b), u);
    stage.ball.y += 0.2 * u * (1 - u);
  }
  for (const prop of script.props ?? []) prop(stage);
  return frame;
}

const TURN_SAMPLES = 240;

/** Looks through the loop once for elbows and knees that would flip from one side to the other. */
function findTurns(pl: Player): Player['turns'] {
  const frames = Array.from({ length: TURN_SAMPLES }, (_, i) => {
    const { pose } = frameOf(pl, i / TURN_SAMPLES);
    const rig = solveRig(pose);
    const basis = chestBasis(pl.f, pose);
    const inChest = (v: THREE.Vector3) => new THREE.Vector3(...toChest(basis, v, true));
    const arm = (s: Side) => {
      const { shoulder, elbow, hand } = solveArm({ ...pose, [`knuckles${s}`]: undefined }, s);
      return { root: inChest(shoulder), mid: inChest(elbow), end: inChest(hand) };
    };
    const leg = (s: Side) => ({ root: rig[s].hip, mid: rig[s].knee, end: rig[s].ankle });
    return { armR: arm('R'), armL: arm('L'), legR: leg('R'), legL: leg('L') };
  });
  const calm = (limb: 'armR' | 'armL' | 'legR' | 'legL') =>
    calmTurns(
      frames.map((frame) => frame[limb]),
      pl.total,
      pl.script.swing,
    );
  return { armR: calm('armR'), armL: calm('armL'), legR: calm('legR'), legL: calm('legL') };
}

/** Plays a script. The keys are worked out the first time the exercise is shown. */
export function playScript(make: () => Script): ExerciseEvaluator {
  let player: Player | undefined;
  return ({ cycle01, eq }) => {
    if (!player) {
      player = prepare(make());
      if (!player.script.hold) player.turns = findTurns(player);
    }
    return frameOf(player, cycle01, eq);
  };
}
