import { keyframes, swingPhase } from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  breath,
  cadence,
  goRep,
  hand,
  lerp,
  mat,
  MAT,
  mirrored,
  out,
  quarter,
  ramp,
  setRep,
  shift,
  v,
  type HandOptions,
  type MobilityOptions,
  type Motion,
  type Phase,
  type Vec3,
  type Vec4,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';

/**
 * Poses written as shapes. A shape says where the body is for a depth `d`, and the entry's `pace`
 * decides how `d` runs through the loop: held still, repeated, one side after the other, or the
 * press-then-deepen order of contract-relax stretching.
 */

export type Moment = {
  /** Depth, 0 at the start and 1 at the end of the movement. */
  d: number;
  /** Breath, 0 empty and 1 full. */
  b: number;
  /** Loop position. */
  c: number;
  eq: EquipmentSet;
};
export type Shape = (t: Moment) => RigPose;

type Beats = { d: number; phase: Phase; effort: number };

/** Depth of contract-relax work: a shorter range, press there, then move into the new range. */
const SHORT = 0.62;
function pressThenDeepen(c: number, pull: number): number {
  return SHORT + (1 - SHORT) * (ramp(c, pull, pull + 0.18) - ramp(c, 0.9, 1));
}

function beats(c: number, pace: MobilityOptions['pace']): Beats {
  switch (pace) {
    case 'rep': {
      const { d, phase } = setRep(c);
      return { d, phase, effort: 0.35 + 0.5 * d };
    }
    case 'go': {
      const { d, phase } = goRep(c);
      return { d, phase, effort: 0.35 + 0.5 * d };
    }
    case 'pails': {
      // Set, press against the stretch, pull deeper, hold the new range.
      const press = ramp(c, 0.1, 0.24) - ramp(c, 0.36, 0.44);
      return {
        d: pressThenDeepen(c, 0.42),
        phase: c < 0.12 ? 0 : c < 0.42 ? 1 : c < 0.68 ? 2 : 3,
        effort: 0.3 + 0.7 * Math.max(press, ramp(c, 0.42, 0.56) - ramp(c, 0.7, 0.86)),
      };
    }
    case 'pnf': {
      // Set, press, let go, move into the new range.
      const press = ramp(c, 0.12, 0.24) - ramp(c, 0.4, 0.46);
      return {
        d: pressThenDeepen(c, 0.6),
        phase: c < 0.14 ? 0 : c < 0.42 ? 1 : c < 0.6 ? 2 : 3,
        effort: 0.25 + 0.75 * press,
      };
    }
    default:
      return { d: 1, phase: quarter(c), effort: 0.5 + 0.1 * breath(c) };
  }
}

/** Small props that a shape places anew in every frame, so they can follow a mirrored pose. */
const PROPS = ['foamRoller', 'lacrosseBall', 'yogaBlock', 'yogaBlockR', 'studioWall'] as const;
function mirrorProps(eq: EquipmentSet) {
  for (const key of PROPS) {
    const root = eq.built[key]?.root;
    if (!root?.visible) continue;
    root.position.x *= -1;
    root.rotation.y *= -1;
  }
}

/** Turns a table of shapes into a motion; the entry's `variant` picks the shape. */
export function shapes(
  table: Record<string, Shape>,
  floor = true,
  /** Puts held equipment into the hands once the pose has been mirrored, by variant. */
  held: Record<string, (p: RigPose, eq: EquipmentSet) => void> = {},
): Motion {
  return (ctx, o) => {
    const shape = o.variant === undefined ? undefined : table[o.variant];
    if (!shape) throw new Error(`Unknown pose variant: ${o.variant}`);
    const { cycle01: c, eq } = ctx;
    if (floor) mat(eq);
    if (o.pace === 'sides') {
      // Out and back on the left, then on the right; `flip` starts on the right.
      const half = (c * 2) % 1;
      const d = keyframes(half, [
        [0, 0],
        [0.42, 1],
        [0.58, 1],
      ]);
      const one = shape({ d, b: breath(c), c, eq });
      const p = c < 0.5 !== !!o.flip ? one : mirrored(one);
      held[o.variant!]?.(p, eq);
      return out(ctx, p, swingPhase(c), 0.35 + 0.5 * d);
    }
    const { d, phase, effort } = beats(c, o.pace);
    const one = shape({ d, b: breath(c), c, eq });
    if (o.flip) mirrorProps(eq);
    const p = o.flip ? mirrored(one) : one;
    held[o.variant!]?.(p, eq);
    return out(ctx, p, phase, effort);
  };
}

export type BreathRow = {
  /** Lengths of in, hold, out and rest. */
  counts: Vec4;
  /** Where the second, third and fourth phase label start in the loop. */
  cuts: Vec3;
  /** Breaths per loop. */
  loops?: number;
  /** Loop position at which the first breath in starts. */
  offset?: number;
  /** Leaves the floor mat out for a seat on a bench. */
  seat?: 'bench';
  shape: Shape;
};

/** Breathing practices: `d` follows the count, 0 empty and 1 full. */
export function breaths(table: Record<string, BreathRow>): Motion {
  return (ctx, o) => {
    const row = o.variant === undefined ? undefined : table[o.variant];
    if (!row) throw new Error(`Unknown breath variant: ${o.variant}`);
    const { cycle01: c, eq } = ctx;
    if (row.seat !== 'bench') mat(eq);
    const { full } = cadence((c * (row.loops ?? 1) - (row.offset ?? 0) + 1) % 1, row.counts);
    const phase = (row.cuts.filter((cut) => c >= cut).length % 4) as Phase;
    return out(ctx, row.shape({ d: full, b: full, c, eq }), phase, 0.25 + 0.3 * full);
  };
}

// ---------------------------------------------------------------------------
// Contact points shared by the shape files
// ---------------------------------------------------------------------------

export const sign = (s: Side) => (s === 'L' ? 1 : -1);

/** A palm flat on the mat. Directions are for the left hand; the right is mirrored. */
export function palm(
  p: RigPose,
  s: Side,
  x: number,
  z: number,
  fingers: Vec3 = [0, 0, 1],
  elbow: Vec3 = [0.5, 0.3, -0.4],
  y = MAT + 0.01,
) {
  const m = sign(s);
  hand(p, s, [x, y, z], {
    elbow,
    flat: [0, 1, 0],
    fingers: [m * fingers[0], fingers[1], fingers[2]],
  });
}

/** Fingertips on the mat with the palm lifted. */
export function tips(p: RigPose, s: Side, x: number, z: number, elbow: Vec3 = [0.4, 0, -1]) {
  hand(p, s, [x, MAT + 0.055, z], { elbow });
}

/** A forearm lying on the mat, the hand at the given point and the elbow resting on the floor. */
export function forearm(p: RigPose, s: Side, x: number, z: number, out = 0.3, y = MAT + 0.03) {
  hand(p, s, [x, y, z], {});
  p[`elbowPole${s}`] = v(sign(s) * out, -1, -0.5);
}

/** A point on a leg: 0 at the hip or knee, 1 at the knee or ankle. */
export function onLeg(p: RigPose, s: Side, part: 'thigh' | 'shin', t: number, add: Vec3) {
  const { hip, knee, ankle } = solveRig(p)[s];
  const [a, b] = part === 'thigh' ? [hip, knee] : [knee, ankle];
  return a
    .clone()
    .lerp(b, t)
    .add(v(...add));
}

/** Rests a palm on top of a leg, fingers pointing along it. */
export function palmOnLeg(
  p: RigPose,
  s: Side,
  legSide: Side,
  part: 'thigh' | 'shin',
  t: number,
  o: HandOptions = {},
  lift = 0.08,
) {
  const { hip, knee, ankle } = solveRig(p)[legSide];
  const ahead = part === 'thigh' ? knee.clone().sub(hip) : ankle.clone().sub(knee);
  ahead.normalize();
  hand(p, s, onLeg(p, legSide, part, t, [0, lift, 0]), {
    elbow: [0.8, -0.5, -0.4],
    flat: [0, 1, 0],
    fingers: [ahead.x, ahead.y, ahead.z],
    ...o,
  });
}

/**
 * A yoga block with its base at `at`: lying flat (0.14 tall) or standing on end (0.23 tall). `R`
 * picks the second block.
 */
export function block(eq: EquipmentSet, at: Vec3, tall = false, yaw = 0, which: Side = 'L') {
  const root = eq.use(which === 'L' ? 'yogaBlock' : 'yogaBlockR').root;
  root.rotation.set(0, yaw, tall ? Math.PI / 2 : 0);
  root.position.set(at[0], at[1], at[2]);
  if (tall) root.position.add(v(0.07 * Math.cos(yaw), 0.115, -0.07 * Math.sin(yaw)));
  return root;
}

/** Moves a shape and its yoga blocks along the mat, to keep a long pose in the middle of the view. */
export const along =
  (dz: number, shape: Shape): Shape =>
  (t) => {
    const p = shift(shape(t), 0, 0, dz);
    for (const key of ['yogaBlock', 'yogaBlockR'] as const) {
      const root = t.eq.built[key]?.root;
      if (root?.visible) root.position.z += dz;
    }
    return p;
  };

/** Two blocks, one on each side. */
export function blocks(eq: EquipmentSet, x: number, y: number, z: number, tall = false, yaw = 0) {
  block(eq, [x, y, z], tall, yaw, 'L');
  block(eq, [-x, y, z], tall, yaw, 'R');
}

export { lerp, MAT };
