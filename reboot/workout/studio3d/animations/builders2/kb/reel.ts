import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  easeInOut,
  type AnimationFrameOutput,
  type ExerciseAnimContext,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  leg,
  shoulderOf,
  sign,
  trunk,
  vec,
  type Phase,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';

/**
 * Plays a move from a list of key poses. Each key only names what changes from the key before it;
 * two keys with the same value hold still between them, everything else flows through in one curve.
 *
 * Angles are degrees, places are metres. `out` always means away from the middle of the body, so
 * the same numbers serve both sides.
 */

export type V3 = readonly [number, number, number];

/** Settings every hand has besides where it is. Directions are [out, up, forward] of the chest. */
export type HandOptions = {
  /** Which way the elbow bends. */
  pole?: V3;
  thumb?: V3;
  /** Kettlebell: 0 hangs off (or stands on) the fist, 1 rests on the back of the forearm. */
  bell?: number;
  shrug?: number;
  /** Slides the shoulder blade forward. */
  protract?: number;
  /** Palm pressed on a surface: where the fingers point, in world directions. */
  flat?: V3;
  /** Faces out of the surface under a flat palm; straight up unless given. */
  normal?: V3;
};
export type HandKey = {
  mode: 'at' | 'body' | 'arc' | 'aim' | 'hip' | 'mid';
  v: number[];
  o: number[];
  flat?: V3;
  normal?: V3;
};
export type FootKey = { mode: 'on' | 'bent'; v: number[] };
/** A direction in the room, or a hand to watch. */
export type Gaze = V3 | 'L' | 'R' | 'chest';

export type Key = {
  /** When, from 0 up to 1. */
  at: number;
  /** Phase label from here on. */
  p?: Phase;
  /** How hard the muscles work, 0 to 1. */
  c?: number;
  hips?: V3;
  /** Trunk leaning forward: 90 is flat face down, -90 flat on the back, 180 upside down. */
  lean?: number;
  /** Trunk leaning toward the figure's left. */
  tilt?: number;
  /** The whole body facing toward its left. */
  yaw?: number;
  /** The trunk rolled about its own length, chest toward its left. */
  roll?: number;
  /** Rounded (+) or arched (-) back. */
  round?: number;
  /** Side bend of the ribs toward the left. */
  bend?: number;
  /** Chest, and hips, turned toward the left about the spine. */
  twist?: number;
  hipTwist?: number;
  /** Chin tucked (+) or lifted (-). */
  chin?: number;
  gaze?: Gaze;
  L?: HandKey;
  R?: HandKey;
  /** An implement held by both hands; `hands` and `gear` read it from `Frame.held`. */
  held?: HandKey;
  legL?: FootKey;
  legR?: FootKey;
  /** Extra numbers for the gear; names ending in L or R swap sides, names starting with x flip. */
  x?: Record<string, number>;
};

export type Frame = {
  ctx: ExerciseAnimContext;
  eq: EquipmentSet;
  pose: RigPose;
  /** The held implement: its place and the way it points, in the room. */
  held: { at: THREE.Vector3; dir: THREE.Vector3; face: THREE.Vector3 };
  /** Extra numbers at this moment. */
  x: Record<string, number>;
  /** Chest directions. */
  up: THREE.Vector3;
  front: THREE.Vector3;
  out: (side: Side) => THREE.Vector3;
  /** Thumb direction and bell position of a hand. */
  thumb: (side: Side) => THREE.Vector3;
  bell: (side: Side) => number;
  /** A direction given as [out, up, forward] of the chest. */
  chest: (side: Side, v: V3) => THREE.Vector3;
};

export type Move = {
  keys: Key[];
  /** Seconds per loop. */
  loop: number;
  isHold?: boolean;
  /** Places the hands when an implement decides where they go. */
  hands?: (f: Frame) => void;
  gear?: (f: Frame) => void;
};

// ---------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------

const POLE: V3 = [0.35, -0.55, -0.75];
const THUMB: V3 = [-1, 0, 0];

function hand(mode: HandKey['mode'], v: number[], o: HandOptions = {}): HandKey {
  return {
    mode,
    v,
    o: [...(o.pole ?? POLE), ...(o.thumb ?? THUMB), o.bell ?? 0, o.shrug ?? 0, o.protract ?? 0],
    flat: o.flat,
    normal: o.normal,
  };
}

/** Hand at a spot in the room. */
export const at = (x: number, y: number, z: number, o?: HandOptions) => hand('at', [x, y, z], o);
/** Hand measured from its own shoulder: out, up along the spine, forward of the chest. */
export const body = (out: number, up: number, fwd: number, o?: HandOptions) =>
  hand('body', [out, up, fwd], o);
/** Hand measured from the middle of the hips: out, up along the spine, forward. */
export const hip = (out: number, up: number, fwd: number, o?: HandOptions) =>
  hand('hip', [out, up, fwd], o);
/** Arm swinging about the shoulder: 0 hangs straight down, 90 points ahead, 180 overhead. */
export const arc = (deg: number, reach = 0.522, out = 0, o?: HandOptions) =>
  hand('arc', [deg, reach, out], o);
/** Upper arm and forearm directions, each [out, up, forward] of the chest. */
export const aim = (upper: V3, fore: V3, o?: HandOptions) => {
  let pole = o?.pole;
  if (!pole) {
    const bend = vec(...upper)
      .normalize()
      .sub(vec(...fore).normalize());
    if (bend.lengthSq() > 0.01) {
      bend.normalize();
      pole = [bend.x, bend.y, bend.z];
    }
  }
  return hand('aim', [...upper, ...fore], pole ? { ...o, pole } : o);
};

/**
 * An implement: `spot` is [left, up, forward] of the middle of the shoulders and `dir` the way it
 * points, both in chest directions. `face` settles its turn about its own length.
 */
export const held = (spot: V3, dir: V3 = [1, 0, 0], face: V3 = [0, 0, 1]): HandKey =>
  hand('mid', [...spot], { pole: dir, thumb: face });
/** The same with everything measured in the room. */
export const heldAt = (spot: V3, dir: V3 = [1, 0, 0], face: V3 = [0, 0, 1]): HandKey =>
  hand('at', [...spot], { pole: dir, thumb: face });

type FootOptions = {
  /** Heel lifted by this many degrees; the ball of the foot stays put. */
  heel?: number;
  /** Toes turned out. */
  turn?: number;
  y?: number;
  /** Which way the knee points: out, up, forward in the room. */
  knee?: V3;
};
/** Foot on the floor: `x` out from the middle, `z` where the ankle would be with the foot flat. */
export const on = (x: number, z: number, o: FootOptions = {}): FootKey => ({
  mode: 'on',
  v: [x, o.y ?? 0, z, o.heel ?? 0, o.turn ?? 12, ...(o.knee ?? [0.25, 0.1, 1])],
});
/** Leg held by its joints: hip and knee bend, thigh out to the side, shin out, foot flex. */
export const bent = (
  hipDeg: number,
  knee: number,
  o: { out?: number; shin?: number; flex?: number } = {},
): FootKey => ({
  mode: 'bent',
  v: [hipDeg, knee, o.out ?? 3, o.shin ?? o.out ?? 3, o.flex ?? 30],
});

const flip = (v?: V3): V3 | undefined => v && [-v[0], v[1], v[2]];

const swapHand = (h?: HandKey): HandKey | undefined =>
  h && {
    ...h,
    v: h.mode === 'at' ? [-h.v[0], h.v[1], h.v[2]] : h.v,
    flat: flip(h.flat),
    normal: flip(h.normal),
  };

/** The same key for the other side of the body. */
export function mirrorKey(key: Key): Key {
  const out: Key = { ...key };
  const set = <K extends keyof Key>(name: K, value: Key[K] | undefined) => {
    if (value === undefined) delete out[name];
    else out[name] = value;
  };
  set('hips', flip(key.hips));
  for (const name of ['tilt', 'yaw', 'roll', 'bend', 'twist', 'hipTwist'] as const) {
    const value = key[name];
    set(name, value === undefined ? undefined : -value);
  }
  const { gaze } = key;
  if (gaze === 'L') out.gaze = 'R';
  else if (gaze === 'R') out.gaze = 'L';
  else if (gaze && gaze !== 'chest') out.gaze = flip(gaze);
  if (key.held) {
    const { v, o } = key.held;
    out.held = {
      ...key.held,
      v: [-v[0], v[1], v[2]],
      o: [-o[0], o[1], o[2], -o[3], ...o.slice(4)],
    };
  }
  set('L', swapHand(key.R));
  set('R', swapHand(key.L));
  set('legL', key.legR);
  set('legR', key.legL);
  if (key.x) {
    out.x = Object.fromEntries(
      Object.entries(key.x).map(([name, value]) => {
        if (name.startsWith('x')) return [name, -value];
        if (name.endsWith('L')) return [`${name.slice(0, -1)}R`, value];
        if (name.endsWith('R')) return [`${name.slice(0, -1)}L`, value];
        return [name, value];
      }),
    );
  }
  return out;
}

/** Every key with everything it inherits written out. */
export function complete(keys: Key[]): Key[] {
  let last: Key = { at: 0 };
  return keys.map((key) => {
    last = { ...last, ...key, x: { ...last.x, ...key.x } };
    return last;
  });
}

/** Sets the label of each key from its place in the list. */
export const labelled = (keys: Key[], phase: (i: number) => Phase): Key[] =>
  keys.map((key, i) => ({ ...key, p: phase(i) }));

export const mirrorKeys = (keys: Key[]) => complete(keys).map(mirrorKey);

/**
 * One rep to each side: the keys fill the first half of the loop. With `side` the labels of the
 * second half are 2 and 3 where the first half has 0 and 1.
 */
export function bothSides(keys: Key[], phases: 'rep' | 'side' = 'rep'): Key[] {
  const full = complete(keys);
  return [
    ...full.map((key) => ({ ...key, at: key.at / 2 })),
    ...full.map((key) => ({
      ...mirrorKey(key),
      at: 0.5 + key.at / 2,
      p: phases === 'side' ? ((((key.p ?? 0) + 2) % 4) as Phase) : key.p,
    })),
  ];
}

// ---------------------------------------------------------------------------
// Curves
// ---------------------------------------------------------------------------

/** The two keys around a moment, their neighbours and the time between them. */
type Span = {
  a: number;
  b: number;
  prev: number;
  next: number;
  t: number;
  h: number;
  hp: number;
  hn: number;
};

function findSpan(keys: Key[], cycle01: number): Span {
  const n = keys.length;
  let a = n - 1;
  for (let i = 0; i < n; i++) if (keys[i].at <= cycle01) a = i;
  const [b, prev, next] = [(a + 1) % n, (a + n - 1) % n, (a + 2) % n];
  const gap = (i: number, j: number) => {
    const d = keys[j].at - keys[i].at;
    return d > 0 ? d : d + 1;
  };
  const h = gap(a, b);
  const from = cycle01 - keys[a].at;
  return {
    a,
    b,
    prev,
    next,
    h,
    hp: gap(prev, a),
    hn: gap(b, next),
    t: THREE.MathUtils.clamp((from < 0 ? from + 1 : from) / h, 0, 1),
  };
}

/** Slope through a key that neither overshoots nor moves a held value. */
function slope(before: number, after: number, hb: number, ha: number) {
  if (before * after <= 0) return 0;
  const [w1, w2] = [2 * ha + hb, ha + 2 * hb];
  return (w1 + w2) / (w1 / before + w2 / after);
}

function curve(s: Span, p: number, v0: number, v1: number, n: number): number {
  const d = (v1 - v0) / s.h;
  const m0 = slope((v0 - p) / s.hp, d, s.hp, s.h) * s.h;
  const m1 = slope(d, (n - v1) / s.hn, s.h, s.hn) * s.h;
  const { t } = s;
  const [t2, t3] = [t * t, t * t * t];
  return (
    v0 * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + v1 * (3 * t2 - 2 * t3) + m1 * (t3 - t2)
  );
}

const numberAt = (keys: Key[], s: Span, get: (key: Key) => number) =>
  curve(s, get(keys[s.prev]), get(keys[s.a]), get(keys[s.b]), get(keys[s.next]));

/** Curve through the keys that place a limb the same way; a change of way starts and ends still. */
function numbers<T extends { mode: string; v: number[] }>(
  keys: Key[],
  s: Span,
  get: (k: Key) => T,
) {
  const [prev, a, b, next] = [s.prev, s.a, s.b, s.next].map((i) => get(keys[i]));
  const before = prev.mode === a.mode ? prev.v : a.v;
  const after = next.mode === b.mode ? next.v : b.v;
  if (a.mode !== b.mode) return a.v;
  return a.v.map((v0, i) => curve(s, before[i], v0, b.v[i], after[i]));
}

// ---------------------------------------------------------------------------
// Poses
// ---------------------------------------------------------------------------

const rad = THREE.MathUtils.degToRad;
const about = (x: number, y: number, z: number, angle: number) =>
  new THREE.Quaternion().setFromAxisAngle(vec(x, y, z), angle);

type Turn = 'lean' | 'tilt' | 'yaw' | 'roll' | 'round' | 'bend' | 'twist' | 'hipTwist' | 'chin';

function buildTrunk(keys: Key[], s: Span): RigPose {
  const n = (name: Turn) => rad(numberAt(keys, s, (key) => key[name] ?? 0));
  const q = about(0, 1, 0, n('yaw'))
    .multiply(about(0, 0, 1, -n('tilt')))
    .multiply(about(1, 0, 0, n('lean')))
    .multiply(about(0, 1, 0, n('roll')));
  const [round, bend] = [n('round'), n('bend')];
  const part = (share: number, extra = 0) =>
    vec(0, 1, 0).applyQuaternion(
      q
        .clone()
        .multiply(about(0, 0, 1, -bend * share))
        .multiply(about(1, 0, 0, round * share + extra)),
    );
  const place = (i: 0 | 1 | 2) => numberAt(keys, s, (key) => key.hips![i]);
  return trunk(vec(place(0), place(1), place(2)), part(-0.5), {
    upper: part(0.5),
    neck: part(0.5, n('chin') + round * 0.5),
    right: vec(-1, 0, 0).applyQuaternion(q),
    twist: n('twist'),
    hipTwist: n('hipTwist'),
  });
}

function placeHand(
  pose: RigPose,
  side: Side,
  mode: HandKey['mode'],
  v: number[],
  chest: Frame['chest'],
): THREE.Vector3 {
  if (mode === 'at') return vec(v[0], v[1], v[2]);
  if (mode === 'mid') return pose.ribcage.clone().add(chest('L', [v[0], v[1], v[2]]));
  if (mode === 'hip') {
    const [right, front] = [pose.pelvisRight!, pose.pelvisForward!];
    return pose.pelvis
      .clone()
      .addScaledVector(right, -sign(side) * v[0])
      .addScaledVector(vec().crossVectors(right, front).normalize(), v[1])
      .addScaledVector(front, v[2]);
  }
  const shoulder = shoulderOf(pose, side);
  if (mode === 'body') return shoulder.add(chest(side, [v[0], v[1], v[2]]));
  if (mode === 'aim') {
    return shoulder
      .addScaledVector(chest(side, [v[0], v[1], v[2]]).normalize(), 0.274)
      .addScaledVector(chest(side, [v[3], v[4], v[5]]).normalize(), 0.256);
  }
  const a = rad(v[0]);
  const outward = vec(-pose.torsoRight.x, 0, -pose.torsoRight.z).normalize();
  const facing = vec(-outward.z, 0, outward.x);
  const flat = Math.sqrt(Math.max(0.01, v[1] * v[1] - v[2] * v[2]));
  return shoulder
    .addScaledVector(outward, sign(side) * v[2])
    .addScaledVector(facing, Math.sin(a) * flat)
    .add(vec(0, -Math.cos(a) * flat, 0));
}

type Leg = { foot: THREE.Vector3; knee: THREE.Vector3; toes: THREE.Vector3 };

function placeLeg(pose: RigPose, side: Side, mode: FootKey['mode'], v: number[]): Leg {
  const s = sign(side);
  if (mode === 'on') {
    const [x, y, z, heel, turn, kx, ky, kz] = v;
    const [p, t] = [rad(heel), rad(turn)];
    const ahead = vec(Math.sin(t) * s, 0, Math.cos(t));
    return {
      foot: vec(x * s, y + 0.11 * Math.sin(p), z).addScaledVector(ahead, 0.11 * (1 - Math.cos(p))),
      knee: vec(kx * s, ky, kz).normalize(),
      toes: ahead.multiplyScalar(Math.cos(p)).add(vec(0, -Math.sin(p), 0)),
    };
  }
  const [hipBend, knee, out, shin, flex] = v.map(rad);
  const [right, front] = [pose.pelvisRight!, pose.pelvisForward!];
  const up = vec().crossVectors(right, front).normalize();
  const along = (angle: number, sideways: number) =>
    vec()
      .addScaledVector(up, -Math.cos(angle) * Math.cos(sideways))
      .addScaledVector(front, Math.sin(angle) * Math.cos(sideways))
      .addScaledVector(right, -s * Math.sin(sideways));
  const shinDir = along(hipBend - knee, shin);
  const scratch: RigPose = {
    ...pose,
    [`foot${side}`]: vec(),
    [`kneePole${side}`]: along(hipBend + Math.PI / 2, 0),
  };
  leg(
    scratch,
    side,
    along(hipBend, out),
    shinDir,
    shinDir
      .clone()
      .multiplyScalar(Math.cos(flex))
      .addScaledVector(along(hipBend - knee + Math.PI / 2, 0), Math.sin(flex)),
  );
  return {
    foot: scratch[`foot${side}`],
    knee: scratch[`kneePole${side}`],
    toes: scratch[`footForward${side}`]!,
  };
}

function look(pose: RigPose, gaze: Gaze = 'chest'): THREE.Vector3 {
  if (gaze === 'chest') return pose.torsoForward.clone();
  if (typeof gaze === 'string') return pose[`hand${gaze}`].clone().sub(pose.head).normalize();
  return vec(...gaze).normalize();
}

/** Turns a move into something the player can run. */
export function playReel(move: Move): ExerciseEvaluator {
  const keys = complete(move.keys);
  const names = [...new Set(keys.flatMap((key) => Object.keys(key.x ?? {})))];

  const placeLimbs = (pose: RigPose, s: Span, side: Side, chest: Frame['chest']) => {
    const [from, to] = [keys[s.a], keys[s.b]];
    const ease = easeInOut(s.t);

    const o = numbers(keys, s, (key) => ({ mode: '', v: key[side]!.o }));
    pose[`shoulderLift${side}`] = o[7];
    pose[`shoulderProtract${side}`] = o[8];
    const [a, b] = [from[side]!, to[side]!];
    const v = numbers(keys, s, (key) => key[side]!);
    const spot = placeHand(pose, side, a.mode, v, chest);
    if (a.mode !== b.mode) spot.lerp(placeHand(pose, side, b.mode, b.v, chest), ease);
    pose[`hand${side}`].copy(spot);
    pose[`elbowPole${side}`].copy(chest(side, [o[0], o[1], o[2]])).normalize();
    if (a.mode === 'aim' && b.mode === 'aim') {
      const bend = chest(side, [v[0], v[1], v[2]])
        .normalize()
        .sub(chest(side, [v[3], v[4], v[5]]).normalize());
      if (bend.lengthSq() > 0.01) pose[`elbowPole${side}`].copy(bend.normalize());
    }
    // The palm opens as it lands and closes as it leaves.
    let palm = s.t < 0.5 ? a : b;
    if (a.flat && !b.flat) palm = s.t < 0.2 ? a : b;
    if (!a.flat && b.flat) palm = s.t < 0.8 ? a : b;
    pose[`handPosture${side}`] = palm.flat ? 'flat' : 'grip';
    if (palm.flat) {
      pose[`handForward${side}`] = vec(...palm.flat).normalize();
      pose[`handPalmNormal${side}`] = vec(...(palm.normal ?? [0, 1, 0])).normalize();
    }

    const legOf = (key: Key) => (side === 'L' ? key.legL! : key.legR!);
    const [la, lb] = [legOf(from), legOf(to)];
    const place = placeLeg(pose, side, la.mode, numbers(keys, s, legOf));
    if (la.mode !== lb.mode) {
      const end = placeLeg(pose, side, lb.mode, lb.v);
      place.foot.lerp(end.foot, ease);
      place.knee.lerp(end.knee, ease).normalize();
      place.toes.lerp(end.toes, ease).normalize();
    }
    pose[`foot${side}`].copy(place.foot);
    pose[`kneePole${side}`].copy(place.knee);
    pose[`footForward${side}`] = place.toes;
    return o;
  };

  const placeHeld = (pose: RigPose, s: Span, chest: Frame['chest']): Frame['held'] => {
    if (!keys[0].held) return { at: vec(), dir: vec(1, 0, 0), face: vec(0, 0, 1) };
    const [a, b] = [keys[s.a].held!, keys[s.b].held!];
    const read = (key: HandKey, v: number[], o: number[]) => {
      const way = (i: number) => {
        const d: V3 = [o[i], o[i + 1], o[i + 2]];
        return (key.mode === 'at' ? vec(...d) : chest('L', d)).normalize();
      };
      return { at: placeHand(pose, 'L', key.mode, v, chest), dir: way(0), face: way(3) };
    };
    const same = a.mode === b.mode;
    const o = numbers(keys, s, (key) => ({ mode: key.held!.mode, v: key.held!.o }));
    const now = read(
      a,
      numbers(keys, s, (key) => key.held!),
      o,
    );
    if (same) return now;
    const end = read(b, b.v, b.o);
    const ease = easeInOut(s.t);
    now.at.lerp(end.at, ease);
    now.dir.lerp(end.dir, ease).normalize();
    now.face.lerp(end.face, ease).normalize();
    return now;
  };

  return (ctx): AnimationFrameOutput => {
    const s = findSpan(keys, THREE.MathUtils.euclideanModulo(ctx.cycle01, 1));
    const [from, to] = [keys[s.a], keys[s.b]];
    const pose = buildTrunk(keys, s);
    const up = vec().crossVectors(pose.torsoRight, pose.torsoForward).normalize();
    const chest: Frame['chest'] = (side, v) =>
      vec()
        .addScaledVector(pose.torsoRight, -sign(side) * v[0])
        .addScaledVector(up, v[1])
        .addScaledVector(pose.torsoForward, v[2]);
    const options = {
      L: placeLimbs(pose, s, 'L', chest),
      R: placeLimbs(pose, s, 'R', chest),
    };
    const f: Frame = {
      ctx,
      eq: ctx.eq,
      pose,
      held: placeHeld(pose, s, chest),
      x: Object.fromEntries(
        names.map((name) => [name, numberAt(keys, s, (key) => key.x?.[name] ?? 0)]),
      ),
      up,
      front: pose.torsoForward.clone(),
      out: (side) => pose.torsoRight.clone().multiplyScalar(-sign(side)),
      thumb: (side) => {
        const o = options[side];
        return chest(side, [o[3], o[4], o[5]]).normalize();
      },
      bell: (side) => options[side][6],
      chest,
    };
    move.hands?.(f);
    pose.headForward = look(pose, from.gaze).lerp(look(pose, to.gaze), easeInOut(s.t)).normalize();
    move.gear?.(f);
    return {
      pose,
      phaseIndex: from.p ?? 0,
      contraction01: numberAt(keys, s, (key) => key.c ?? 0.5),
      cycle01: ctx.cycle01,
    };
  };
}
