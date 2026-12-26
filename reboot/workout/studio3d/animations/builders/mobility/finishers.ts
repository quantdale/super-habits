import { keyframes, positionBandBetween } from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  arm,
  arms,
  armsCrossed,
  body,
  foot,
  hand,
  handOn,
  leg,
  legWorld,
  loopPath,
  mat,
  mirrored,
  out,
  ramp,
  sides,
  stand,
  TAU,
  v,
  type BodyOptions,
  type Motion,
  type Phase,
  type Vec3,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';
import {
  aimHand,
  bow,
  tabletop,
} from '@/reboot/workout/studio3d/animations/builders/mobility/jointShapes';
import { hipsOnArc } from '@/reboot/workout/studio3d/animations/builders/mobility/kneel';
import {
  lerp,
  MAT,
  palm,
  palmOnLeg,
  shapes,
  sign,
  type Shape,
} from '@/reboot/workout/studio3d/animations/builders/mobility/shapes';

/** Hand walks, springy calves, diagonal windmills, hip airplanes, joint circles and wrists. */

type Trunk = Partial<BodyOptions>;
type Rows = readonly (readonly [number, number])[];

// ---------------------------------------------------------------------------
// Hand walks
// ---------------------------------------------------------------------------

type Walk = {
  /** Half the distance between the hands. */
  half: number;
  /** Leg angle at the bottom: hovering thighs, or hips down to the mat. */
  low: number;
  /** How far the back rounds in the fold and while rolling up. */
  round: number;
};
const WALKS: Record<string, Walk> = {
  up_dog: { half: 0.18, low: 0.14, round: 0.012 },
  wide_cobra: { half: 0.31, low: 0.05, round: 0.03 },
  slow_wave: { half: 0.18, low: 0.09, round: 0.045 },
};
/** Fold, walk the hands out, open the chest, pike, walk back and stand. */
const handWalk: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  const { half, low, round } = WALKS[o.variant!];
  mat(eq);
  const z = -0.62;
  const keys = (rows: Rows) => keyframes(c, rows);
  const lean = keys([
    [0, 0],
    [0.1, 2.66 - 1.5 * round],
    [0.17, 2.64 - 1.5 * round],
    [0.31, 1.36],
    [0.34, 1.34],
    [0.45, 0.62],
    [0.55, 0.62],
    [0.69, 2.5],
    [0.74, 2.5],
    [0.88, 2.62 - 1.5 * round],
    [0.9, 2.62 - 1.5 * round],
  ]);
  const p = hipsOnArc(
    keys([
      [0, 1.6],
      [0.1, 1.56],
      [0.13, 1.54],
      [0.31, 0.45],
      [0.34, 0.42],
      [0.45, low],
      [0.55, low],
      [0.69, 1.13],
      [0.74, 1.13],
      [0.88, 1.56],
      [0.9, 1.56],
    ]),
    {
      lean,
      hips: { lean: lean * 0.85 },
      curve: keys([
        [0, 0],
        [0.1, -round],
        [0.31, 0],
        [0.45, 0.045],
        [0.55, 0.045],
        [0.69, 0],
        [0.88, -round],
        [0.94, -round],
      ]),
      neck: [
        keys([
          [0, 0],
          [0.1, 0.1],
          [0.31, -0.2],
          [0.45, -0.25],
          [0.55, -0.25],
          [0.69, 0.1],
          [0.88, 0.1 + 4 * round],
        ]),
        0,
        0,
      ],
    },
    z,
  );
  const down = ramp(c, 0.01, 0.11) - ramp(c, 0.89, 0.99);
  arms(p, [0.1, -1, 0.05]);
  for (const s of sides) {
    const m = sign(s);
    const lag = m === 1 ? 0 : 0.045;
    const go = (a: number) => ramp(c, a + lag, a + lag + 0.05);
    const walked = 0.5 * (go(0.115) + go(0.21)) - 0.5 * (go(0.69) + go(0.785));
    const lift = Math.sin(Math.PI * ((walked * 2) % 1));
    const at = v(m * half, 0.026 + 0.014 * lift, lerp(z + 0.25 + round * 0.5, z + 0.96, walked));
    p[`hand${s}`].lerp(at, down);
    p[`elbowPole${s}`].lerp(v(m * 0.4, 0.3, -0.5), down);
    if (down > 0.98) aimHand(p, s, [m * (half - 0.18), 0, 1], [0, 1, 0]);
  }
  const phase: Phase = c < 0.36 ? 0 : c < 0.56 ? 1 : c < 0.88 ? 2 : 3;
  return out(ctx, p, phase, 0.6);
};

/** Reach up, fold on soft knees, one foot back to a kneeling lunge, step in and rise. */
const stepBackSalute: Motion = (ctx) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  const fold = ramp(c, 0.22, 0.4) - ramp(c, 0.8, 0.97);
  const back = ramp(c, 0.46, 0.58) - ramp(c, 0.7, 0.8);
  const lean = keyframes(c, [
    [0, 0],
    [0.24, 0],
    [0.4, 2.15],
    [0.46, 2.15],
    [0.58, 1.02],
    [0.7, 1.02],
    [0.8, 2.15],
    [0.97, 0],
  ]);
  const p = body({
    at: [0, lerp(lerp(0.895, 0.7, fold), 0.44, back), lerp(lerp(0, -0.17, fold), -0.36, back)],
    lean,
    hips: { lean: lean * 0.8 },
    curve: -0.05 * fold * (1 - back) + 0.02 * back,
    neck: [0.12 * fold * (1 - back) - 0.5 * back, 0, 0],
  });
  foot(p, 'R', [-0.1, MAT + 0.002, 0], [-0.08, 0, 1], [-0.1, 0.1, 1]);
  const lift = Math.sin(Math.PI * back);
  foot(
    p,
    'L',
    [0.1, MAT + 0.002 + 0.1 * back + 0.05 * lift, -1.04 * back],
    [0.08 * (1 - back), -1.6 * back, 1],
    [0.1 * (1 - back), 0.1 - 0.9 * back, 1],
  );
  const up = ramp(c, 0.02, 0.18) - ramp(c, 0.22, 0.36);
  const sweep = lerp(0.1, Math.PI - 0.12, up);
  arms(p, [Math.sin(sweep), -Math.cos(sweep), 0.05]);
  const planted = ramp(c, 0.3, 0.4) - ramp(c, 0.8, 0.9);
  for (const s of sides) {
    p[`hand${s}`].lerp(v(sign(s) * 0.2, 0.06, 0.2), planted);
    p[`elbowPole${s}`].lerp(v(sign(s) * 0.6, 0.2, -0.4), planted);
  }
  const phase: Phase = c < 0.23 ? 0 : c < 0.46 ? 1 : c < 0.76 ? 2 : 3;
  return out(ctx, p, phase, 0.5);
};

const PRONE_OPEN: Record<string, Shape> = {
  // Straight arms, thighs and knees clear of the mat.
  up_dog: ({ b }) => {
    const p = hipsOnArc(0.17, {
      lean: 0.5 - 0.03 * b,
      hips: { lean: 1.15 },
      curve: 0.05,
      neck: [-0.22, 0, 0],
    });
    for (const s of sides) palm(p, s, sign(s) * 0.2, 0.36, [0, 0, 1], [0.5, 0.2, -1]);
    return p;
  },
};

// ---------------------------------------------------------------------------
// Springy ankles
// ---------------------------------------------------------------------------

/** Heels `up` metres over the balls of the feet, and the whole figure `air` off the floor. */
function onToes(up: number, air: number, x = 0, bend = 0.02, half = 0.075, toes = 1): RigPose {
  const p = body({ at: [x, 0.878 - bend + up + air, 0.35 * up] });
  for (const s of sides) {
    const m = sign(s);
    foot(p, s, [x + m * half, 0.002 + up + air, 0.3 * up], [0, -8 * up * toes, 1], [0, 0, 1]);
  }
  return p;
}

const heelLift: Motion = (ctx, o) => {
  const c = ctx.cycle01;
  if (o.variant === 'race_drop') {
    // Up, pause, then a brisk drop with a small rebound.
    const up = keyframes(c, [
      [0, 0],
      [0.12, 0],
      [0.42, 1],
      [0.62, 1],
      [0.76, 0],
      [0.82, 0.16],
      [0.9, 0],
    ]);
    const p = onToes(0.085 * up, 0, 0, 0.012);
    arms(p, [0.16, -1, 0.02], [0.05, -1, 0.3]);
    const phase: Phase = c < 0.12 ? 0 : c < 0.42 ? 1 : c < 0.62 ? 2 : 3;
    return out(ctx, p, phase, 0.4 + 0.5 * up);
  }
  // Hands folded on the low back, crown floating up.
  const up = keyframes(c, [
    [0, 0],
    [0.14, 0],
    [0.48, 1],
    [0.7, 1],
    [0.88, 0],
  ]);
  const soft = ramp(c, 0.8, 0.88) - ramp(c, 0.9, 1);
  const p = onToes(0.07 * up, 0, 0, 0.006 + 0.02 * soft, 0.05);
  handOn(p, 'L', 'hips', [0.02, 0.12, -0.15], { elbow: [1, -0.1, -0.5] });
  handOn(p, 'R', 'hips', [0.02, 0.15, -0.175], { elbow: [1, -0.1, -0.5] });
  const phase: Phase = c < 0.14 ? 0 : c < 0.48 ? 1 : c < 0.72 ? 2 : 3;
  return out(ctx, p, phase, 0.4 + 0.4 * up);
};

type Hop = { height: number; across?: number; banded?: boolean; loose?: boolean };
const HOPS: Record<string, Hop> = {
  stiff: { height: 0.1 },
  micro: { height: 0.022, loose: true },
  lateral: { height: 0.07, across: 0.17 },
  banded: { height: 0.055, across: 0.12, banded: true },
};
/** Two hops per loop off stiff ankles, on the spot or over a line and back. */
const pogo: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  const { height, across = 0, banded, loose } = HOPS[o.variant!];
  mat(eq);
  const u = (c * 2) % 1;
  // On the floor for the last part of each hop and the first moment of the next.
  const flight = Math.min(1, Math.max(0, (u - 0.1) / 0.68));
  const air = height * 4 * flight * (1 - flight);
  const contact = u < 0.1 ? (u + 0.22) / 0.32 : (u - 0.78) / 0.32;
  const press = Math.sin(Math.PI * Math.min(1, Math.max(0, contact)));
  const from = c < 0.5 ? -across : across;
  const x = lerp(from, -from, flight);
  const lift = Math.sin(Math.PI * flight);
  // Toes drawn up a little in flight, forefoot first on the floor.
  const p = onToes(
    0.045 - 0.018 * press,
    MAT + air,
    x,
    0.02 + (loose ? 0.012 : 0.022) * press,
    0.07,
    1 - 0.45 * lift,
  );
  if (loose) arms(p, [0.22 + 0.06 * lift, -1, 0.05], [0.16 + 0.1 * lift, -1, 0.35]);
  else arms(p, [0.25, -1, -0.12 + 0.05 * lift], [0.1, 0.02 + 0.05 * lift, 1]);
  if (banded) {
    for (const s of sides) {
      handOn(p, s, 'chest', [0.27, -0.27, 0.2], { elbow: [0.4, -0.6, -1] });
    }
    positionBandBetween(eq.use('resistanceBand'), [
      p.handL.clone(),
      v(0.4, 0.03, 0.2),
      v(-0.4, 0.03, 0.2),
      p.handR.clone(),
    ]);
  }
  const phase: Phase = u < 0.1 ? 0 : u < 0.45 ? 1 : u < 0.78 ? 2 : 3;
  return out(ctx, p, phase, 0.6 + 0.3 * press);
};

const TOE_HOLD: Record<string, Shape> = {
  // Heels four centimetres up, soft knees, hands ready.
  spring_ready: ({ b }) => {
    const p = onToes(0.04, MAT, 0, 0.055 - 0.003 * b, 0.12);
    arms(p, [0.3, -1, 0.1], [-0.25, 0.1, 1]);
    return p;
  },
};

// ---------------------------------------------------------------------------
// Diagonals from the ankle to the sky
// ---------------------------------------------------------------------------

const wideFeet = (p: RigPose, half = 0.42, soft = 0) => {
  for (const s of sides) {
    const m = sign(s);
    foot(p, s, [m * half, 0.002, 0], [m * 0.25, 0, 1], [m * (0.3 + soft), 0, 1]);
  }
};
/** Left hand at the right ankle at `d` 0, high on the left at 1. */
function diagonal(d: number, depth = 1): RigPose {
  const low = (1 - d) * depth;
  const p = body({
    at: [-0.05 * low + 0.05 * d, lerp(0.8, 0.69, low), -0.2 * low],
    lean: lerp(-0.04, 1.75, low),
    twist: lerp(0.42, -0.8, 1 - d),
    hips: { lean: lerp(0, 1.0, low), twist: lerp(0.18, -0.12, 1 - d) },
    neck: [lerp(-0.25, -0.1, 1 - d), 0, lerp(0.35, -0.2, 1 - d)],
  });
  wideFeet(p, 0.42, 0.1);
  arm(p, 'L', bow([0.1, -1, 0.1], [0.15, 0.05, 1], [0.45, 1, 0.08], d));
  const pin = 1 - ramp(d, 0, 0.55);
  p.handL.lerp(v(-0.33, 0.17 + 0.8 * (1 - depth), 0.1), pin);
  p.elbowPoleL.lerp(v(0.5, 0.2, 0.7), pin);
  return p;
}
const restingHand = (p: RigPose) =>
  handOn(p, 'R', 'hips', [0.2, 0.05, 0.04], { elbow: [0.9, 0.05, -0.45] });

const DIAGONAL: Record<string, Shape> = {
  ankle_to_sky: ({ d }) => {
    const p = diagonal(d);
    restingHand(p);
    return p;
  },
  // Shallower and quick; the free arm swings the other way.
  rebound: ({ d }) => {
    const p = diagonal(d, 0.62);
    arm(p, 'R', bow([0.75, 0.35, -0.6], [0.6, -0.5, 0], [0.2, -1, 0.25], d));
    return p;
  },
  band_up: ({ d, eq }) => {
    const p = diagonal(d);
    restingHand(p);
    positionBandBetween(eq.use('resistanceBand'), [v(-0.62, 0.03, 0.34), p.handL.clone()]);
    return p;
  },
  // Up and over to the right, the other hand on its thigh.
  arc_hold: ({ b }) => {
    const p = body({
      at: [0.09, 0.79, 0],
      side: -0.5 - 0.02 * b,
      twist: 0.12,
      hips: { side: -0.12, twist: 0 },
      neck: [0, 0.12, 0.25],
    });
    wideFeet(p, 0.45, 0.1);
    arm(p, 'L', [0.05, 1, 0.06]);
    palmOnLeg(p, 'R', 'R', 'thigh', 0.62);
    return p;
  },
};

type OneWay = { cuts: Vec3; keys: Rows; at: (d: number, u: number) => RigPose };
/** A full repetition one way in the first half of the loop, the other way in the second. */
const bothWays =
  (table: Record<string, OneWay>): Motion =>
  (ctx, o) => {
    const { cuts, keys, at } = table[o.variant!];
    const c = ctx.cycle01;
    const u = (c * 2) % 1;
    const d = keyframes(u, keys);
    const p = at(d, u);
    const phase = cuts.filter((cut) => u >= cut).length as Phase;
    return out(ctx, c < 0.5 ? p : mirrored(p), phase, 0.35 + 0.5 * d);
  };

/** The left fist drawn from beside the hip to the waist. */
function chamber(p: RigPose, t: number) {
  const hanging = p.handL.clone();
  handOn(p, 'L', 'chest', [0.24, -0.25, 0.04]);
  p.handL.lerpVectors(hanging, p.handL.clone(), t);
  p.elbowPoleL.lerp(v(0.4, -0.2, -1), t);
  p.handPostureL = 'fist';
}

const reachWays = bothWays({
  // Weight over the left leg, right heel turning, right hand across and up, left arm wide.
  shift_and_reach: {
    cuts: [0.2, 0.38, 0.54],
    keys: [
      [0, 0],
      [0.06, 0],
      [0.54, 1],
      [0.76, 1],
    ],
    at: (d) => {
      const turn = ramp(d, 0.3, 0.9);
      const p = body({
        at: [0.2 * d, 0.81 - 0.05 * d, 0],
        twist: 0.85 * turn,
        lean: 0.06 * d,
        hips: { twist: 0.55 * turn, lean: 0 },
        neck: [-0.08 * d, 0, 0.15 * turn],
      });
      wideFeet(p, 0.34);
      foot(
        p,
        'R',
        [-0.34, 0.002 + 0.06 * turn, 0.03 * turn],
        [-0.25 + 1.1 * turn, -0.5 * turn, 1],
        [-0.3 + 1.1 * turn, 0, 1],
      );
      arm(p, 'R', bow([0.12, -1, 0.05], [0.15, 0, 1], [-0.25, 0.5, 1], d));
      arm(p, 'L', bow([0.12, -1, 0.05], [0.6, -0.3, 0.3], [1, 0.12, -0.12], d));
      return p;
    },
  },
  // Right hand from the left hip to high and wide on the right.
  sword_draw: {
    cuts: [0.2, 0.52, 0.7],
    keys: [
      [0, 0],
      [0.2, 0],
      [0.52, 1],
      [0.7, 1],
      [0.9, 0],
    ],
    at: (d, u) => {
      const at = ramp(u, 0, 0.16) - ramp(u, 0.86, 1);
      const p = stand(
        { twist: lerp(0.28 * at, -0.38, d), hips: { twist: 0 }, neck: [-0.18 * d, 0, -0.2 * d] },
        0.16,
      );
      arm(p, 'R', bow([0.12, -1, 0.1], [0.1, 0, 1], [0.72, 0.85, 0.12], d));
      const hold = at * (1 - ramp(d, 0, 0.5));
      p.handR.lerp(v(0.13, 0.96, 0.2), hold);
      p.elbowPoleR.lerp(v(-1, -0.4, -0.5), hold);
      return p;
    },
  },
  // Left fist at the waist; the right claw sweeps across, then over and down to the left.
  dragon_claw: {
    cuts: [0.16, 0.42, 0.74],
    keys: [
      [0, 0],
      [0.14, 0],
      [0.4, 0.5],
      [0.46, 0.5],
      [0.7, 1],
      [0.76, 1],
    ],
    at: (d, u) => {
      const across = ramp(d, 0, 0.5);
      const over = ramp(d, 0.5, 1);
      const ready = ramp(u, 0, 0.14) - ramp(u, 0.86, 1);
      const p = stand(
        {
          at: [-0.03 * over, 0.87, -0.09 * over],
          twist: 0.6 * across,
          side: 0.42 * over,
          lean: 0.72 * over,
          hips: { twist: 0.15 * across, side: 0, lean: 0.4 * over },
          neck: [0, 0, 0.2 * across],
        },
        0.18,
      );
      const claw: Vec3 = [lerp(0.6, -0.3, across), lerp(-0.1, lerp(0.05, 0.3, over), across), 1];
      const rest: Vec3 = [0.12, -1, 0.05];
      arm(p, 'R', bow(rest, [0.5, 0, 0.6], claw, ready), bow(rest, [0.2, 0, 1], claw, ready));
      chamber(p, ready);
      return p;
    },
  },
});

// ---------------------------------------------------------------------------
// Hip airplanes, standing on the left leg
// ---------------------------------------------------------------------------

/** Level at `turn` 0, chest and hips open toward the free side below 0, closed above it. */
function airplane(turn: number, tip = 1, soft = 0): RigPose {
  const trunk = {
    lean: 1.34 * tip,
    twist: turn,
    neck: [-0.35 * tip, 0, 0] as Vec3,
  };
  const probe = body({ at: [0, 0, 0], ...trunk });
  const hip = v(0.01, lerp(0.862, 0.79, tip) - soft, -0.06 * tip);
  hip.addScaledVector(probe.pelvisRight!, 0.098);
  const p = body({ at: [hip.x, hip.y, hip.z], ...trunk });
  foot(p, 'L', [0, 0.002, 0], [0, 0, 1], [0, 0, 1]);
  leg(p, 'R', [0.02, -1, -0.02], [0.02, -1, -0.03 - 0.9 * (1 - tip)], [0.02, -0.45, 1]);
  return p;
}
/** From standing to the hinge, closed, open, level, and back up. */
const hingeTurn = (c: number, closed: number, open: number) => ({
  tip: ramp(c, 0, 0.2) - ramp(c, 0.88, 1),
  turn: keyframes(c, [
    [0, 0],
    [0.24, 0],
    [0.4, closed],
    [0.48, closed],
    [0.66, -open],
    [0.74, -open],
    [0.88, 0],
  ]),
});
const airplaneTurn = (c: number) =>
  keyframes(c, [
    [0, 0],
    [0.24, -0.95],
    [0.48, -0.95],
    [0.74, 0.45],
    [0.8, 0.45],
  ]);

const AIRPLANE: Record<string, Shape> = {
  golf_turn: ({ c }) => {
    const { tip, turn } = hingeTurn(c, 0.45, 0.85);
    const p = airplane(turn, tip);
    armsCrossed(p);
    return p;
  },
  lead_leg_block: ({ c }) => {
    const { tip, turn } = hingeTurn(c, 0.62, 0.9);
    const p = airplane(turn, tip, 0.045);
    arms(p, bow([0.3, -1, 0.2], [1, 0, 0.4], [1, 0.1, 0.02], tip));
    return p;
  },
  wings: ({ c }) => {
    const p = airplane(airplaneTurn(c));
    arms(p, [1, 0.12, 0.02]);
    return p;
  },
  open_hold: ({ b }) => {
    const p = airplane(-0.92 - 0.03 * b);
    arms(p, [1, 0.1, 0.02]);
    return p;
  },
  band_wing: ({ c, eq }) => {
    const p = airplane(airplaneTurn(c) * 0.9);
    handOn(p, 'L', 'hips', [0.17, 0.09, 0], { elbow: [0.9, 0.05, -0.45] });
    arm(p, 'R', [1, 0.05, 0.05]);
    positionBandBetween(eq.use('resistanceBand'), [v(-0.45, 0.03, 0.75), p.handR.clone()]);
    return p;
  },
};

// ---------------------------------------------------------------------------
// Standing hip and shoulder circles
// ---------------------------------------------------------------------------

/** The left knee carves a circle: up, out, turned behind, home. */
function hipCircle(c: number, size = 1): RigPose {
  const p = stand({ at: [-0.03, 0.878, 0] });
  foot(p, 'R', [-0.08, 0.002, 0], [-0.05, 0, 1], [-0.05, 0, 1]);
  const thigh = loopPath(c, [
    [0.05, 0.3 * size, 1],
    [1, 0.02 * size, 0.12],
    [0.62, -0.55, -0.55 * size],
    [0.05, -1, -0.3 * size],
  ]);
  const shin = loopPath(c, [
    [0, -1, 0.02],
    [0.05, -1, -0.05],
    [0.35, -0.12, -0.95],
    [0.02, -0.7, -0.7],
  ]);
  const toes: Vec3 = [thigh[0] * 0.6, 0.1 - 0.3 * Math.max(0, -thigh[2]), thigh[2] + 0.35];
  legWorld(p, 'L', thigh, shin, toes);
  return p;
}
/** A tight fist held away from the hip. */
const wideFist = (p: RigPose, s: 'L' | 'R') => {
  arm(p, s, [0.62, -0.9, 0.04]);
  p[`handPosture${s}`] = 'fist';
};
/** A box drawn out into a desk or the back of a seat. */
function furniture(eq: EquipmentSet, at: Vec3, size: Vec3) {
  const { root } = eq.use('plyoBox');
  root.scale.set(...size);
  root.position.set(...at);
}

const HIP_CIRCLE: Record<string, Shape> = {
  at_desk: ({ c, eq }) => {
    furniture(eq, [-0.56, 0, 0.12], [1, 1.95, 1]);
    const p = hipCircle(c, 0.8);
    hand(p, 'R', [-0.38, 1.02, 0.14], {
      elbow: [0.8, -0.3, -0.6],
      flat: [0, 1, 0],
      fingers: [0, 0, 1],
    });
    handOn(p, 'L', 'hips', [0.17, 0.09, 0], { elbow: [0.9, 0.05, -0.45] });
    return p;
  },
  at_seat_back: ({ c, eq }) => {
    furniture(eq, [-0.34, 0, 0.56], [1, 1.7, 0.25]);
    const p = hipCircle(c, 0.9);
    hand(p, 'R', [-0.25, 0.94, 0.42], { elbow: [0.8, -0.6, -0.4] });
    arm(p, 'L', [0.35, -1, 0.02], [0.2, -1, 0.15]);
    return p;
  },
  wide_fists: ({ c }) => {
    const p = hipCircle(c, 1.05);
    for (const s of sides) wideFist(p, s);
    return p;
  },
  band_side: ({ c, eq }) => {
    const p = hipCircle(c, 1.05);
    wideFist(p, 'L');
    arm(p, 'R', [0.45, -0.85, 0.1], [0.45, -0.75, 0.35]);
    p.handPostureR = 'fist';
    positionBandBetween(eq.use('resistanceBand'), [v(-0.5, 0.03, 0.14), p.handR.clone()]);
    return p;
  },
  // Knee high and wide, turning toward the hurdle.
  hurdle_hold: ({ b }) => {
    const p = hipCircle(0.375);
    legWorld(p, 'L', [1, 0.05 + 0.02 * b, -0.02], [0.3, -0.62, -0.72], [0.8, -0.1, 0.1]);
    for (const s of sides) wideFist(p, s);
    return p;
  },
  // Pelvis turning toward the rooted left leg.
  stance_twist: ({ d }) => {
    const p = stand({
      at: [0.06, 0.87, 0],
      twist: 0.3 + 0.55 * d,
      hips: { twist: 0.25 + 0.55 * d },
    });
    foot(p, 'L', [0.09, 0.002, 0], [-0.12, 0, 1], [0, 0, 1]);
    foot(p, 'R', [-0.12, 0.062, -0.12], [0.3 + 0.35 * d, -0.62, 1], [0.35 + 0.5 * d, 0, 1]);
    for (const s of sides) {
      handOn(p, s, 'hips', [0.17, 0.07, 0.03], { elbow: [0.9, 0.05, -0.45] });
    }
    return p;
  },
};

const SHOULDER_PATH: readonly Vec3[] = [
  [0.12, -1, 0.05],
  [-0.12, -0.15, 1],
  [0.04, 1, 0.18],
  [0.3, 1, -0.25],
  [0.85, 0.25, -0.75],
  [0.3, -0.85, -0.7],
];
/** The left arm circles while the right hand checks that the breastbone stays still. */
function monitoredCircle(c: number, half?: number): RigPose {
  const p = stand({}, half);
  arm(p, 'L', loopPath(c, SHOULDER_PATH, 0));
  handOn(p, 'R', 'chest', [0.02, -0.04, 0.2], {
    elbow: [0.9, -0.6, 0],
    flat: [0, 0, 1],
    fingers: [1, 0.3, 0],
  });
  return p;
}

const SHOULDER_CIRCLE: Record<string, Shape> = {
  sternum: ({ c }) => monitoredCircle(c),
  sternum_band: ({ c, eq }) => {
    const p = monitoredCircle(c, 0.15);
    positionBandBetween(eq.use('resistanceBand'), [v(0.75, 0.03, 0.55), p.handL.clone()]);
    return p;
  },
  // Up in front, then the forearm falls back beside the ear with the elbow high and wide.
  lay_back: ({ c }) => {
    const p = stand();
    const upper: readonly Vec3[] = [
      [0.12, -1, 0.05],
      [0.1, 0.1, 1],
      [0.75, 0.55, 0.15],
      [0.9, -0.25, -0.1],
    ];
    const fore: readonly Vec3[] = [
      [0.08, -1, 0.15],
      [0.05, 0.6, 0.9],
      [0.12, 0.75, -0.75],
      [0.5, -0.85, 0.1],
    ];
    arm(p, 'L', loopPath(c, upper, 0.3), loopPath(c, fore, 0.3));
    arm(p, 'R', [0.16, -1, 0.02], [0.05, -1, 0.3]);
    return p;
  },
  // Past the ear, out behind, then a bent elbow with the hand up the back.
  chicken_wing: ({ c }) => {
    const p = stand();
    const upper: readonly Vec3[] = [
      [0.12, -1, 0.1],
      [0.08, 1, 0.25],
      [0.75, -0.6, -0.65],
      [0.3, -1, -0.1],
    ];
    const fore: readonly Vec3[] = [
      [0.08, -1, 0.2],
      [0.02, 1, 0.1],
      [-0.75, 0.2, -0.55],
      [0.1, -1, 0.15],
    ];
    arm(p, 'L', loopPath(c, upper, 0.3), loopPath(c, fore, 0.3));
    arm(p, 'R', [0.4, -0.95, 0.04]);
    for (const s of sides) p[`handPosture${s}`] = 'fist';
    return p;
  },
  // Both arms a little ahead of the sides, stopping below a shrug.
  scaption: ({ d }) => {
    const p = stand();
    const a = lerp(0.16, 1.75, d);
    arms(p, [Math.sin(a) * 0.87, -Math.cos(a), Math.sin(a) * 0.5]);
    return p;
  },
  overhead_hold: ({ b }) => {
    const p = stand({ curve: -0.006 });
    arm(p, 'L', [0.16, 1, -0.06 - 0.02 * b]);
    p.shoulderLiftL = 0.035;
    handOn(p, 'R', 'chest', [0.03, -0.22, 0.15], {
      elbow: [1, -0.4, -0.1],
      flat: [0, 0, 1],
      fingers: [1, 0, 0],
    });
    return p;
  },
};

// ---------------------------------------------------------------------------
// Wrists on all fours
// ---------------------------------------------------------------------------

/** Shoulders circling over planted hands, starting on the left. */
const orbit = (c: number, wide = 0.07, long = 0.085, o: Trunk = {}) => {
  const a = c * TAU - Math.PI / 4;
  return tabletop({ dx: wide * Math.cos(a), dz: long * Math.sin(a), ...o });
};
const turnedOut = (p: RigPose) => {
  for (const s of sides) palm(p, s, sign(s) * 0.21, 0.24, [1, 0, -0.45], [-0.3, 0.2, -1]);
};
/** Palm lifted into a dome on spread fingertips. */
const dome = (p: RigPose, s: 'L' | 'R', lift: number) =>
  hand(p, s, [sign(s) * 0.2, 0.034 + lift, 0.25 - 0.3 * lift], {
    elbow: [0.4, 0.4, 0.2],
    flat: [0, 1, 9 * lift],
    fingers: [sign(s) * 0.25, -9 * lift, 1],
  });

const HANDS_DOWN: Record<string, Shape> = {
  // One circle each way on domed hands.
  dome_circles: ({ c }) => {
    const a = (c < 0.75 ? c / 0.75 : (1 - c) / 0.25) * TAU;
    const size = ramp(c, 0.02, 0.2) - ramp(c, 0.55, 0.75) + ramp(c, 0.75, 0.84) - ramp(c, 0.92, 1);
    const p = tabletop({ dx: -0.075 * size * Math.sin(a), dz: 0.08 * size * Math.cos(a) });
    for (const s of sides) dome(p, s, 0.03);
    return p;
  },
  flat_orbit: ({ c }) => orbit(c),
  turned_out_orbit: ({ c }) => {
    const p = orbit(c, 0.075, 0.075, { neck: [0.05, 0, 0] });
    turnedOut(p);
    return p;
  },
  extension_press: ({ d }) => tabletop({ dz: lerp(0, 0.15, d) }),
  // Backs of the hands down, fingers turned in, hips well back.
  backs_down: ({ d }) => {
    const p = tabletop({ dz: lerp(-0.18, -0.08, d), neck: [0.05, 0, 0] });
    for (const s of sides) {
      hand(p, s, [sign(s) * 0.18, 0.042, 0.2], {
        elbow: [0.5, 0, -1],
        flat: [0, -1, 0],
        fingers: [-sign(s), 0, -0.25],
      });
    }
    return p;
  },
  fingers_back: ({ d }) => {
    const p = tabletop({ dz: lerp(0, -0.17, d) });
    for (const s of sides) palm(p, s, sign(s) * 0.2, 0.2, [0.12, 0, -1], [0.2, 0, -1]);
    return p;
  },
  rock_ahead: ({ d }) => tabletop({ dz: lerp(-0.08, 0.13, d), curve: 0.012 * d }),
  // Rocking up onto the finger pads.
  palm_peel: ({ d }) => {
    const p = tabletop({ dz: lerp(-0.05, 0.08, d), neck: [0.1, 0, 0] });
    for (const s of sides) dome(p, s, 0.055 * d);
    return p;
  },
  claw_hold: ({ b }) => tabletop({ dz: 0.135, curve: -0.05 - 0.004 * b, neck: [0.1, 0, 0] }),
  turned_out_hold: ({ b }) => {
    const p = tabletop({ dz: -0.1, curve: 0.004 * b, neck: [0.25, 0, 0] });
    turnedOut(p);
    return p;
  },
};

const WRIST_AIR: Record<string, Shape> = {
  // Backs of the wrists stay in touch while the hands roll round each other.
  magnets: ({ c }) => {
    const p = stand({ neck: [0.12, 0, 0] });
    const a = c * TAU;
    for (const s of sides) {
      const m = sign(s);
      handOn(p, s, 'chest', [0.022, -0.1 + 0.02 * Math.cos(a), 0.3 + 0.02 * Math.sin(a)], {
        elbow: [1, -0.35 - 0.25 * m * Math.sin(a), 0],
      });
      const roll = 1.25 * Math.sin(a) * m;
      aimHand(p, s, [0.15 * m, -Math.cos(roll), Math.sin(roll)], [-m, 0, 0]);
    }
    return p;
  },
};

export const FINISHERS = {
  hand_walk: handWalk,
  step_back_salute: stepBackSalute,
  prone_open: shapes(PRONE_OPEN),
  heel_lift: heelLift,
  pogo_hop: pogo,
  spring_hold: shapes(TOE_HOLD),
  diagonal_shape: shapes(DIAGONAL, false),
  reach_ways: reachWays,
  airplane_shape: shapes(AIRPLANE, false),
  hip_circle_shape: shapes(HIP_CIRCLE, false),
  shoulder_circle_shape: shapes(SHOULDER_CIRCLE, false),
  hands_down_shape: shapes(HANDS_DOWN),
  wrist_air_shape: shapes(WRIST_AIR, false),
} satisfies Record<string, Motion>;
