import * as THREE from 'three';
import {
  aimArm,
  aimLeg,
  easeInOut,
  keyframes,
  swingPhase,
  type AnimationFrameOutput,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';

/**
 * Posing kit for mobility, stretching, balance and recovery demos. A pose is built from joint
 * angles: `body` places the trunk, `arm` and `leg` aim limbs in the frame of the chest or hips, and
 * `hand` and `foot` pin a limb to a point. Local triples are always [outward, up the spine, forward],
 * so one triple serves both sides.
 */

export type Vec3 = readonly [number, number, number];
export type Vec4 = readonly [number, number, number, number];
export type Phase = 0 | 1 | 2 | 3;
export type MobilityOptions = {
  /** Named version of a movement, for example the direction or which joint moves. */
  variant?: string;
  /** What the working foot stands on. */
  on?: 'pad' | 'slant';
  /** How a pose from a shape table is timed. Held when left out. See `shapes`. */
  pace?: 'rep' | 'go' | 'sides' | 'pails' | 'pnf';
  /** Shows a pose from a shape table on the other side of the body. */
  flip?: boolean;
};
export type Motion = (ctx: ExerciseAnimContext, o: MobilityOptions) => AnimationFrameOutput;

export const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const dir = (d: Vec3) => v(...d).normalize();
export const lerp = THREE.MathUtils.lerp;
export const sides: readonly Side[] = ['L', 'R'];
export const TAU = Math.PI * 2;
/** Top of the floor mat. */
export const MAT = 0.024;

export const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

// ---------------------------------------------------------------------------
// Timing
// ---------------------------------------------------------------------------

export const ramp = (c: number, from: number, to: number) => easeInOut((c - from) / (to - from));

export type Beat = { d: number; phase: Phase };

/** Set, move, hold, return. */
export function setRep(c: number): Beat {
  return {
    d: ramp(c, 0.12, 0.45) - ramp(c, 0.65, 0.97),
    phase: c < 0.12 ? 0 : c < 0.45 ? 1 : c < 0.65 ? 2 : 3,
  };
}

/** Move, hold, return, rest. */
export function goRep(c: number): Beat {
  return {
    d: ramp(c, 0, 0.34) - ramp(c, 0.5, 0.86),
    phase: c < 0.34 ? 0 : c < 0.5 ? 1 : c < 0.86 ? 2 : 3,
  };
}

/** +1 (left) and -1 (right) with a short stop at each end; phases follow `swingPhase`. */
export function sway(c: number): Beat {
  return {
    d: keyframes(c, [
      [0, 0],
      [0.18, 1],
      [0.32, 1],
      [0.68, -1],
      [0.82, -1],
    ]),
    phase: swingPhase(c),
  };
}

/**
 * A smooth closed path through `points`. Point i falls in the middle of its share of the loop, or
 * at the start of it with `offset` 0, so four points line up with four phases.
 */
export function loopPath(c: number, points: readonly Vec3[], offset = 0.5): Vec3 {
  const n = points.length;
  const u = (((c * n - offset) % n) + n) % n;
  const i = Math.floor(u);
  const t = u - i;
  const at = (k: number) => points[(i + k + n) % n];
  const axis = (k: 0 | 1 | 2) => {
    const [a, b, d, e] = [at(-1)[k], at(0)[k], at(1)[k], at(2)[k]];
    return b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a)));
  };
  return [axis(0), axis(1), axis(2)];
}

export const quarter = (c: number) => Math.min(3, Math.floor(c * 4)) as Phase;
/** Breathing, 0 empty and 1 full. */
export const breath = (c: number, perLoop = 1) => 0.5 - 0.5 * Math.cos(c * TAU * perLoop);

export const out = (
  ctx: ExerciseAnimContext,
  pose: RigPose,
  phase: Phase,
  work = 0.6,
): AnimationFrameOutput => ({
  pose,
  phaseIndex: phase,
  contraction01: THREE.MathUtils.clamp(work, 0, 1),
  cycle01: ctx.cycle01,
});

// ---------------------------------------------------------------------------
// Trunk
// ---------------------------------------------------------------------------

export type BodyOptions = {
  /** Pelvis position. */
  at: Vec3;
  /** Trunk angles in radians: forward lean, lean toward the left, chest turn toward the left. */
  lean?: number;
  side?: number;
  twist?: number;
  /** Turns the whole figure toward its left. */
  yaw?: number;
  /** Hip angles where they differ from the trunk. */
  hips?: { lean?: number; side?: number; twist?: number };
  /** Metres the middle of the back moves forward (+, arched) or back (-, rounded). */
  curve?: number;
  /** Head relative to the chest: nod down, tilt left, turn left. */
  neck?: Vec3;
};

const X = v(1, 0, 0);
const Y = v(0, 1, 0);
const Z = v(0, 0, 1);
const spin = (axis: THREE.Vector3, rad: number) =>
  new THREE.Quaternion().setFromAxisAngle(axis, rad);
const trunkTurn = (yaw: number, lean: number, side: number, twist: number) =>
  spin(Y, yaw).multiply(spin(X, lean)).multiply(spin(Z, -side)).multiply(spin(Y, twist));

/** A trunk with the limbs hanging in line with it. Limbs are placed afterwards. */
export function body(o: BodyOptions): RigPose {
  const { lean = 0, side = 0, twist = 0, yaw = 0, curve = 0, neck = [0, 0, 0] } = o;
  const chest = trunkTurn(yaw, lean, side, twist);
  const hips = o.hips
    ? trunkTurn(yaw, o.hips.lean ?? lean, o.hips.side ?? side, o.hips.twist ?? twist)
    : chest;
  const look = chest
    .clone()
    .multiply(spin(X, neck[0]))
    .multiply(spin(Z, -neck[1]))
    .multiply(spin(Y, neck[2]));
  const up = v(0, 1, 0).applyQuaternion(chest);
  const forward = v(0, 0, 1).applyQuaternion(chest);
  const pelvis = v(...o.at);
  const ribcage = pelvis.clone().addScaledVector(up, 0.44);
  const pose: RigPose = {
    pelvis,
    ribcage,
    head: ribcage
      .clone()
      .addScaledVector(up, 0.04)
      .add(v(0, 0.16, 0).applyQuaternion(look)),
    spineMid: pelvis
      .clone()
      .lerp(ribcage, 0.5)
      .addScaledVector(forward, THREE.MathUtils.clamp(curve, -0.085, 0.085)),
    torsoForward: forward,
    torsoRight: v(-1, 0, 0).applyQuaternion(chest),
    pelvisForward: v(0, 0, 1).applyQuaternion(hips),
    pelvisRight: v(-1, 0, 0).applyQuaternion(hips),
    headForward: v(0, 0, 1).applyQuaternion(look),
    handL: v(),
    handR: v(),
    footL: v(),
    footR: v(),
    elbowPoleL: v(),
    elbowPoleR: v(),
    kneePoleL: v(),
    kneePoleR: v(),
  };
  for (const s of sides) {
    arm(pose, s, [0.12, -1, 0.02], [0.06, -1, 0.14]);
    leg(pose, s, [0.02, -1, 0.01], [0.02, -1, -0.01], [0.06, 0, 1]);
  }
  return pose;
}

type Part = 'chest' | 'hips';

/** Turns a local [out, up, forward] triple into a world vector. */
export function local(p: RigPose, part: Part, s: Side, d: Vec3): THREE.Vector3 {
  const hips = part === 'hips';
  const front = (hips && p.pelvisForward) || p.torsoForward;
  const right = (hips && p.pelvisRight) || p.torsoRight;
  const up = v().crossVectors(right, front).normalize();
  return v()
    .addScaledVector(right, s === 'L' ? -d[0] : d[0])
    .addScaledVector(up, d[1])
    .addScaledVector(front, d[2]);
}

/** A world point given relative to the ribcage or pelvis. */
export const spot = (p: RigPose, part: Part, s: Side, d: Vec3) =>
  local(p, part, s, d).add(part === 'chest' ? p.ribcage : p.pelvis);

// ---------------------------------------------------------------------------
// Limbs
// ---------------------------------------------------------------------------

/** Aims an arm by joint directions in the frame of the chest. */
export function arm(p: RigPose, s: Side, upper: Vec3, fore: Vec3 = upper) {
  aimArm(p, s, local(p, 'chest', s, upper), local(p, 'chest', s, fore));
}
export function arms(p: RigPose, upper: Vec3, fore: Vec3 = upper) {
  for (const s of sides) arm(p, s, upper, fore);
}

export type HandOptions = {
  /** Elbow direction in the chest frame. */
  elbow?: Vec3;
  /** Lays the hand flat: world direction out of the surface, and of the fingers. */
  flat?: Vec3;
  fingers?: Vec3;
};

function finishHand(p: RigPose, s: Side, o: HandOptions) {
  if (o.elbow) p[`elbowPole${s}`] = local(p, 'chest', s, o.elbow).normalize();
  if (o.flat) {
    p[`handPosture${s}`] = 'flat';
    p[`handPalmNormal${s}`] = dir(o.flat);
    if (o.fingers) p[`handForward${s}`] = dir(o.fingers);
  }
}

/** Puts a hand at a world point. */
export function hand(p: RigPose, s: Side, at: Vec3 | THREE.Vector3, o: HandOptions = {}) {
  p[`hand${s}`] = at instanceof THREE.Vector3 ? at.clone() : v(...at);
  finishHand(p, s, o);
}
/** Puts a hand at a point given in the frame of the chest or hips. */
export function handOn(p: RigPose, s: Side, part: Part, at: Vec3, o: HandOptions = {}) {
  p[`hand${s}`] = spot(p, part, s, at);
  finishHand(p, s, o);
}

export const handsOnHips = (p: RigPose) => {
  for (const s of sides) handOn(p, s, 'hips', [0.17, 0.07, 0.03], { elbow: [0.9, 0.05, -0.45] });
};
/** Forearms folded, each hand on the opposite shoulder. */
export const armsCrossed = (p: RigPose) => {
  handOn(p, 'L', 'chest', [-0.13, -0.05, 0.19], { elbow: [0.45, -0.85, 0.3] });
  handOn(p, 'R', 'chest', [-0.13, -0.1, 0.155], { elbow: [0.45, -0.85, 0.3] });
};
/** Fingertips beside the ears, elbows wide. */
export const handsBehindEars = (p: RigPose) => {
  for (const s of sides) handOn(p, s, 'chest', [0.15, 0.19, -0.03], { elbow: [1, 0.1, 0.1] });
};
/** Palms pressed together in front of the breastbone. */
export const prayer = (p: RigPose, at: Vec3 = [0.03, -0.08, 0.27]) => {
  for (const s of sides) handOn(p, s, 'chest', at, { elbow: [0.8, -0.6, 0] });
};

/** Aims a leg by joint directions in the frame of the hips. */
export function leg(p: RigPose, s: Side, thigh: Vec3, shin: Vec3, toes: Vec3) {
  aimLeg(
    p,
    s,
    local(p, 'hips', s, thigh),
    local(p, 'hips', s, shin),
    local(p, 'hips', s, toes).normalize(),
  );
}
/** Aims a leg by world directions given for the left side; the right is mirrored. */
export function legWorld(p: RigPose, s: Side, thigh: Vec3, shin: Vec3, toes: Vec3) {
  const m = s === 'L' ? 1 : -1;
  const w = (d: Vec3) => v(d[0] * m, d[1], d[2]);
  aimLeg(p, s, w(thigh), w(shin), w(toes));
}

/** Puts an ankle at a world point with the knee bending toward `knee`; both in world axes. */
export function ankleAt(p: RigPose, s: Side, at: THREE.Vector3, knee: Vec3, toes: Vec3) {
  const line = at.clone().sub(solveRig(p)[s].hip);
  const reach = Math.min(line.length(), 0.829);
  line.normalize();
  const along = (0.42 ** 2 - 0.41 ** 2 + reach ** 2) / (2 * reach);
  const bend = v(...knee)
    .addScaledVector(line, -v(...knee).dot(line))
    .normalize();
  const thigh = line
    .clone()
    .multiplyScalar(along)
    .addScaledVector(bend, Math.sqrt(Math.max(0, 0.42 ** 2 - along ** 2)));
  aimLeg(p, s, thigh, line.multiplyScalar(reach).sub(thigh), v(...toes));
}

/**
 * A breathing count such as 4-7-8: `full` runs 0 empty to 1 full, `beat` is the part of the count
 * (in, hold, out, rest).
 */
export function cadence(c: number, counts: Vec4): { full: number; beat: Phase } {
  const total = counts[0] + counts[1] + counts[2] + counts[3];
  const a = counts[0] / total;
  const b = a + counts[1] / total;
  const e = b + counts[2] / total;
  return {
    full: ramp(c, 0, a) - ramp(c, b, e),
    beat: c < a ? 0 : c < b ? 1 : c < e ? 2 : 3,
  };
}

/** Pins a sole to a world point, with world toe and knee directions. */
export function foot(
  p: RigPose,
  s: Side,
  at: Vec3 | THREE.Vector3,
  toe: Vec3 = [0, 0, 1],
  knee: Vec3 = [0, 0.2, 1],
) {
  p[`foot${s}`] = at instanceof THREE.Vector3 ? at.clone() : v(...at);
  p[`footForward${s}`] = dir(toe);
  p[`kneePole${s}`] = dir(knee);
}

// ---------------------------------------------------------------------------
// Starting positions
// ---------------------------------------------------------------------------

type Trunk = Partial<BodyOptions>;

/** Upright on both feet, hip width apart. The feet stay put whatever the trunk does. */
export function stand(o: Trunk = {}, half = 0.1): RigPose {
  const p = body({ at: [0, 0.88, 0], ...o });
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    foot(p, s, [m * half, 0.002, 0], [m * 0.08, 0, 1], [m * 0.08, 0, 1]);
  }
  return p;
}

/** Hands under shoulders, knees under hips, on the mat. */
export function allFours(o: Trunk = {}): RigPose {
  const p = body({ at: [0, 0.505, -0.2], lean: 1.46, neck: [-0.2, 0, 0], ...o });
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    legWorld(p, s, [0, -1, 0], [0, 0.02, -1], [0, -0.3, -1]);
    hand(p, s, [p.pelvis.x + m * 0.2, 0.034, p.pelvis.z + 0.45], {
      elbow: [0.4, 0.4, 0.2],
      flat: [0, 1, 0],
      fingers: [0, 0, 1],
    });
  }
  return p;
}

/** Upright on both knees, on the mat. */
export function tallKneel(o: Trunk = {}, half = 0.1): RigPose {
  const p = body({ at: [0, 0.5, 0], ...o });
  for (const s of sides) {
    legWorld(p, s, [(half - 0.098) / 0.42, -1, 0.02], [0, 0.02, -1], [0, -0.3, -1]);
  }
  return p;
}

/** On the mat with the legs straight ahead. `apart` is each leg's angle from the middle. */
export function longSit(lean = 0, apart = 0.05, o: Trunk = {}): RigPose {
  const p = body({ at: [0, 0.13, -0.4], lean, hips: { lean: 0 }, ...o });
  for (const s of sides) {
    const line: Vec3 = [Math.sin(apart), -0.02, Math.cos(apart)];
    legWorld(p, s, line, line, [Math.sin(apart) * 0.6, 1, 0.1]);
  }
  return p;
}

/**
 * Half kneeling on the right knee with the left foot flat in front. The knee and foot stay put while
 * the hips move `forward`.
 */
export function halfKneel(o: Trunk = {}, forward = 0, front = 0.42): RigPose {
  const kneeY = 0.085;
  const p = body({ at: [0, kneeY + Math.sqrt(0.42 ** 2 - forward ** 2), forward], ...o });
  legWorld(
    p,
    'R',
    [0, -Math.sqrt(0.42 ** 2 - forward ** 2), -forward],
    [0, 0, -1],
    [0, -0.5, -0.86],
  );
  foot(p, 'L', [0.1, MAT + 0.002, front], [0.05, 0, 1], [0.05, 0.3, 1]);
  return p;
}

/**
 * The 90/90 seat: left shin across in front, right shin back at the side. `rise` lifts the hips over
 * the planted knees; `lift` raises the front shin or the rear foot off the mat.
 */
export function shinBox(
  o: Trunk = {},
  rise = 0,
  lift: { front?: number; rear?: number } = {},
): RigPose {
  const kneeL = v(0.33, 0.085, 0.24);
  const kneeR = v(-0.36, 0.085, 0.06);
  // The hips turn to face square off the line between the knees.
  const left = v().subVectors(kneeL, kneeR).setY(0).normalize();
  const a = kneeL.clone().addScaledVector(left, -0.098);
  const b = kneeR.clone().addScaledVector(left, 0.098);
  const reach = a.distanceTo(b) / 2;
  const top = 0.085 + Math.sqrt(0.42 ** 2 - reach ** 2);
  const y = lerp(0.135, top - 0.002, rise);
  const flat = Math.sqrt(0.42 ** 2 - (y - 0.085) ** 2);
  const back = Math.sqrt(Math.max(0, flat ** 2 - reach ** 2));
  const at = a.lerp(b, 0.5).addScaledVector(v(left.z, 0, -left.x), back);
  const yaw = Math.atan2(-left.z, left.x);
  const p = body({
    at: [at.x, y, at.z],
    yaw,
    ...o,
    hips: { lean: 0, side: 0, twist: 0, ...o.hips },
  });
  const hip = (m: number) =>
    at
      .clone()
      .setY(y)
      .addScaledVector(left, m * 0.098);
  const up = lift.front ?? 0;
  const thighL = v().subVectors(kneeL, hip(1));
  thighL.y += 0.09 * up;
  legWorld(
    p,
    'L',
    [thighL.x, thighL.y, thighL.z],
    [-0.93, -0.03 + 0.2 * up, 0.36],
    [0.36, 0, 0.93],
  );
  const thighR = v().subVectors(kneeR, hip(-1));
  const tail = lift.rear ?? 0;
  legWorld(
    p,
    'R',
    [-thighR.x, thighR.y, thighR.z],
    [0.1, -0.03 + 0.42 * tail, -1],
    [1, 0.1 * tail, 0.1],
  );
  return p;
}

/** Lying on the left side across the mat, chest to the front, head toward +X. */
export function sideLie(o: Trunk = {}): RigPose {
  return body({
    at: [-0.05, 0.155, 0],
    side: Math.PI / 2 - 0.12,
    hips: { side: Math.PI / 2 },
    neck: [0, 0.14, 0],
    ...o,
  });
}

/** Across a flat bench with both feet on the floor. */
export function benchSit(eq: EquipmentSet, lean = 0, curve = 0, o: Trunk = {}): RigPose {
  eq.flatBench.visible = true;
  eq.flatBench.rotation.y = Math.PI / 2;
  const p = body({ at: [0, 0.55, 0], lean, curve, hips: { lean: lean * 0.6 }, ...o });
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    foot(p, s, [m * 0.13, 0.002, 0.42], [m * 0.08, 0, 1], [m * 0.05, 0.4, 1]);
  }
  return p;
}

// ---------------------------------------------------------------------------
// Whole pose
// ---------------------------------------------------------------------------

const POINTS = ['pelvis', 'spineMid', 'ribcage', 'head'] as const;
const DIRECTIONS = ['torsoForward', 'pelvisForward', 'headForward'] as const;
const SIDED = [
  'hand',
  'foot',
  'elbowPole',
  'kneePole',
  'footForward',
  'handForward',
  'handPalmNormal',
  'knuckles',
] as const;

/** The same pose on the other side of the body. */
export function mirrored(p: RigPose): RigPose {
  const flip = (a?: THREE.Vector3) => (a ? v(-a.x, a.y, a.z) : undefined);
  const axis = (a?: THREE.Vector3) => (a ? v(a.x, -a.y, -a.z) : undefined);
  const q: RigPose = { ...p };
  for (const k of [...POINTS, ...DIRECTIONS]) q[k] = flip(p[k])!;
  q.torsoRight = axis(p.torsoRight)!;
  q.pelvisRight = axis(p.pelvisRight);
  for (const k of SIDED) {
    q[`${k}L`] = flip(p[`${k}R`])!;
    q[`${k}R`] = flip(p[`${k}L`])!;
  }
  q.handPostureL = p.handPostureR;
  q.handPostureR = p.handPostureL;
  q.shoulderLiftL = p.shoulderLiftR;
  q.shoulderLiftR = p.shoulderLiftL;
  q.shoulderProtractL = p.shoulderProtractR;
  q.shoulderProtractR = p.shoulderProtractL;
  q.handGripAxisL = axis(p.handGripAxisR);
  q.handGripAxisR = axis(p.handGripAxisL);
  return q;
}

/** Runs a one-sided movement on the left, then the right. It must start and end symmetric. */
export function alternate(c: number, one: (half: number) => RigPose): RigPose {
  return c < 0.5 ? one(c * 2) : mirrored(one(c * 2 - 1));
}

/** Moves the whole figure. */
export function shift(p: RigPose, dx: number, dy: number, dz: number): RigPose {
  const d = v(dx, dy, dz);
  for (const k of [...POINTS, 'handL', 'handR', 'footL', 'footR'] as const) p[k]?.add(d);
  return p;
}

/** Shows the floor mat, turned or moved when the figure lies across it. */
export function mat(eq: EquipmentSet, x = 0, z = 0, yaw = 0) {
  eq.floorMat.visible = true;
  eq.floorMat.position.set(x, 0.012, z);
  eq.floorMat.rotation.y = yaw;
}

/**
 * Stands the wall on one side of the figure with its surface at `at` metres along that axis:
 * z for `front` and `behind`, x for `left` and `right`.
 */
export function wallFace(
  eq: EquipmentSet,
  side: 'front' | 'behind' | 'left' | 'right',
  at: number,
) {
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
