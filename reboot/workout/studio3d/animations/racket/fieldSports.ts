import * as THREE from 'three';
import { roundTrip } from '@/reboot/workout/studio3d/animations/racket/grappling';
import {
  cones,
  hurdles,
  medicineBall,
  paddleShaft,
  postBand,
  turf,
} from '@/reboot/workout/studio3d/animations/racket/props';
import {
  aim,
  chest,
  flip,
  joints,
  leg,
  locate,
  place,
  plant,
  seq,
  type Patch,
  type Phase,
  type Prop,
  type Script,
} from '@/reboot/workout/studio3d/animations/racket/scriptKit';

/** Climbing, paddling, skiing, surfing, parkour, soccer, throwing, hurdling and volleyball. */

const withProps = (script: Script, ...props: Prop[]): Script => ({ ...script, props });

// ---------------------------------------------------------------------------
// Climbing
// ---------------------------------------------------------------------------

const BAR = 2.205;
/** Bar overhead; hands that reach its height close round it. */
const overheadBar: Prop = ({ eq, pose, hand, right, left }) => {
  eq.pullupRig.visible = true;
  for (const [which, side] of [
    ['r', right],
    ['l', left],
  ] as const) {
    const h = hand(which);
    if (Math.abs(h.y - BAR) > 0.06 || Math.abs(h.z) > 0.1) continue;
    pose[`handGripAxis${side}`] = new THREE.Vector3(1, 0, 0);
  }
};
const hangingRope: Prop = ({ eq, pose }) => {
  eq.pullupRig.visible = true;
  eq.use('hangingRope').root.position.set(0, 2.2, 0);
  pose.handGripAxisL = new THREE.Vector3(0, 1, 0);
  pose.handGripAxisR = new THREE.Vector3(0, 1, 0);
};
const onBar = (x: number) => place(x, BAR, 0, false, [Math.sign(x) * 0.7, -0.7, -0.3]);
const LEGS = {
  R: leg([4, -72], [176, -66], 'pointed'),
  L: leg([-4, -72], [-176, -66], 'pointed'),
};
const hang = (y: number, more: Patch = {}): Patch => ({
  d: 0.5,
  x: 0,
  y,
  z: -0.05 - THREE.MathUtils.smoothstep(y, 1.22, 1.62) * 0.13,
  lean: -4 - THREE.MathUtils.smoothstep(y, 1.22, 1.5) * 8,
  look: [0, 14],
  ...LEGS,
  r: onBar(0.24),
  l: onBar(-0.24),
  ...more,
});

const climbing = {
  /** Working right arm locks off at 90 degrees while the left hand releases clearly off the bar. */
  lockOffHold: () => ({
    hold: true,
    props: [overheadBar],
    keys: seq({
      ...hang(1.54),
      x: 0.12,
      side: 6,
      chest: -10,
      r: onBar(0.16),
      l: place(-0.52, 2.34, 0.22, false, [-0.85, -0.4, 0.2]),
    }),
  }),
  lockOffReach: () => {
    const side = (p: readonly [Phase, Phase, Phase, Phase]): Patch[] => [
      { ...hang(1.48), p: p[0], d: 0.8, x: 0.1, side: 6 },
      {
        ...hang(1.52),
        p: p[1],
        d: 0.4,
        x: 0.12,
        side: 9,
        chest: -8,
        l: place(-0.2, 2.44, -0.12, false, [-0.9, 0, -0.5]),
      },
      {
        ...hang(1.52),
        p: p[1],
        d: 0.3,
        x: 0.12,
        side: 9,
        chest: -8,
        l: place(-0.2, 2.44, -0.12, false, [-0.9, 0, -0.5]),
      },
      { ...hang(1.48), p: p[2], d: 0.4, x: 0.08, side: 5 },
      { ...hang(1.21), p: p[3], d: 0.9, lean: 0 },
    ];
    const right = side([0, 1, 2, 3]);
    return {
      props: [overheadBar],
      keys: seq(
        { ...hang(1.21), lean: 0, p: 3, d: 0.3 },
        ...right,
        ...right.map((k) => ({ ...flip(k), p: k.p })),
      ),
    };
  },
  frenchies: () => {
    const grip = { r: onBar(0.3), l: onBar(-0.12), x: 0.06, side: 3 };
    const stop = (y: number, p: Phase): Patch[] => [
      { ...hang(y), ...grip, p, d: 0.7 },
      { ...hang(y), ...grip, p, d: 0.9 },
    ];
    return {
      props: [overheadBar],
      keys: seq(
        { ...hang(1.21), ...grip, lean: 0, p: 3, d: 0.6 },
        ...stop(1.64, 0),
        ...stop(1.42, 1),
        ...stop(1.28, 2),
      ),
    };
  },
  ropePull: () => {
    const grip = {
      r: place(0, 2.0, 0, false, [0.8, -0.6, -0.2]),
      l: place(0, 1.9, 0, false, [-0.8, -0.6, -0.2]),
    };
    const legs = {
      R: leg([176, -86], [178, -62], 'pointed'),
      L: leg([-176, -86], [-178, -62], 'pointed'),
    };
    const low: Patch = { ...hang(1.06), ...grip, ...legs, z: -0.14, lean: 0, d: 0.9 };
    const pass = (s: 1 | -1): Patch => ({
      ...hang(1.5),
      ...grip,
      ...legs,
      x: 0.13 * s,
      z: -0.13,
      lean: 4,
      side: 6 * s,
      chest: -14 * s,
      look: [0, 20],
      d: 0.9,
      p: 3,
    });
    return {
      props: [hangingRope],
      keys: seq(
        { ...low, p: 0 },
        { ...low, p: 1, d: 0.4 },
        { ...low, y: 1.3, x: 0.04, z: -0.17, p: 2, d: 0.5 },
        { ...pass(1), d: 0.4 },
        { ...low, p: 0 },
        { ...low, p: 1, d: 0.4 },
        { ...low, y: 1.3, x: -0.04, z: -0.17, p: 2, d: 0.5 },
        { ...pass(-1), d: 0.4 },
      ),
    };
  },
} satisfies Record<string, () => Script>;

// ---------------------------------------------------------------------------
// Paddling
// ---------------------------------------------------------------------------

const SOFT_STAND: Patch = {
  y: 0.8,
  z: -0.02,
  lean: 8,
  R: plant(0.17, 0.06, 10),
  L: plant(-0.17, 0.06, -10),
};
/** Blade in the water beside the right foot, then the trunk unwinds it to the hip. */
const kayakCatch = (p: Phase, d: number, more: Patch = {}): Patch => ({
  ...SOFT_STAND,
  p,
  d,
  hip: -8,
  chest: -38,
  look: [0, -4],
  r: aim(6, -30, 0.97),
  l: chest(-0.2, 0.16, 0.2, [-0.9, -0.4, -0.2]),
  ...more,
});
const kayakExit = (p: Phase, d: number, more: Patch = {}): Patch => ({
  ...SOFT_STAND,
  p,
  d,
  hip: 8,
  chest: 30,
  look: [0, -4],
  r: chest(0.3, -0.28, 0.06),
  l: aim(14, 2, 0.94),
  ...more,
});
/** Left stroke, then right stroke. */
const kayak = (pull: number, swing: number, p: readonly Phase[], more: Patch = {}): Script => ({
  keys: seq(
    { ...flip(kayakCatch(p[0], swing, more)), ...stance(more), p: p[0] },
    { ...flip(kayakExit(p[1], pull, more)), ...stance(more), p: p[1] },
    { ...kayakCatch(p[2], swing, more), p: p[2] },
    { ...kayakExit(p[3], pull, more), p: p[3] },
  ),
});
const stance = (more: Patch): Patch => ({
  R: more.R ?? SOFT_STAND.R,
  L: more.L ?? SOFT_STAND.L,
});

const HIGH_L = [-0.9, -0.3, 0] as const;
const canoe = (reach: Patch, bury: Patch, pull: Patch, exit: Patch): Script => ({
  props: [paddleShaft(-0.16)],
  keys: seq({ ...exit, p: 3 }, { ...reach, p: 0 }, { ...bury, p: 1 }, { ...pull, p: 2 }),
});

const paddling = {
  kayakPaddle: () => withProps(kayak(0.5, 0.45, [0, 1, 2, 3]), paddleShaft()),
  kayakSprint: () =>
    withProps(
      kayak(0.24, 0.2, [0, 1, 3, 1], {
        y: 0.68,
        z: -0.06,
        lean: 18,
        R: plant(0.15, 0.12, 6),
        L: plant(-0.15, 0.12, -6),
      }),
      paddleShaft(),
    ),
  kayakBand: () =>
    withProps(
      kayak(0.36, 0.36, [0, 1, 2, 3], {
        y: 0.74,
        R: plant(0.2, 0.02, 12),
        L: plant(-0.2, 0.02, -12),
      }),
      postBand([0, 1.25, 1.25], 'both'),
    ),
  kayakTopHand: () => {
    const split = { R: plant(0.16, -0.14, 14, 8), L: plant(-0.16, 0.22, -6) };
    const set: Patch = {
      ...SOFT_STAND,
      ...split,
      d: 0.4,
      r: aim(6, -6, 0.8),
      l: aim(-6, -6, 0.8),
    };
    return {
      props: [postBand([0, 1.25, 1.35], 'both')],
      keys: seq(
        { ...set, p: 0 },
        { ...flip(kayakExit(1, 0.4)), ...split, p: 1 },
        { ...set, p: 2, d: 0.36 },
        { ...kayakExit(3, 0.4), ...split, p: 3 },
      ),
    };
  },
  paddleboard: () =>
    canoe(
      {
        ...SOFT_STAND,
        d: 0.6,
        y: 0.8,
        z: -0.12,
        chest: -26,
        lean: 44,
        look: [0, -14],
        r: place(0.3, 0.72, 0.62),
        l: place(0.22, 1.18, 0.6, false, HIGH_L),
      },
      {
        ...SOFT_STAND,
        d: 0.26,
        y: 0.77,
        z: -0.1,
        chest: -20,
        lean: 48,
        look: [0, -14],
        r: place(0.3, 0.6, 0.56),
        l: place(0.22, 1.04, 0.6, false, HIGH_L),
      },
      {
        ...SOFT_STAND,
        d: 0.5,
        y: 0.84,
        z: 0.02,
        chest: 6,
        lean: 12,
        r: place(0.34, 0.74, 0.16),
        l: place(0.2, 1.18, 0.38, false, HIGH_L),
      },
      {
        ...SOFT_STAND,
        d: 0.5,
        y: 0.86,
        z: 0,
        chest: 0,
        lean: 6,
        r: place(0.3, 0.92, 0.3),
        l: place(0.12, 1.42, 0.38, false, HIGH_L),
      },
    ),
  outrigger: () => {
    const split = { R: plant(0.2, 0.2, 8), L: plant(-0.2, -0.16, -10, 12) };
    return canoe(
      {
        ...split,
        d: 0.34,
        y: 0.68,
        z: -0.06,
        chest: -30,
        lean: 28,
        look: [0, -10],
        r: place(0.34, 0.76, 0.58),
        l: place(0.22, 1.18, 0.56, false, HIGH_L),
      },
      {
        ...split,
        d: 0.16,
        y: 0.66,
        z: -0.04,
        chest: -22,
        lean: 36,
        look: [0, -12],
        r: place(0.34, 0.58, 0.54),
        l: place(0.24, 1.0, 0.56, false, HIGH_L),
      },
      {
        ...split,
        d: 0.28,
        y: 0.66,
        z: -0.02,
        chest: -4,
        lean: 48,
        look: [0, -12],
        r: place(0.36, 0.54, 0.28),
        l: place(0.24, 0.92, 0.52, false, HIGH_L),
      },
      {
        ...split,
        d: 0.24,
        y: 0.7,
        z: -0.04,
        chest: -8,
        lean: 26,
        look: [0, -8],
        r: place(0.42, 0.82, 0.3),
        l: place(0.2, 1.18, 0.4, false, HIGH_L),
      },
    );
  },
} satisfies Record<string, () => Script>;

/** Both palms on a medicine ball centred at an offset from the breastbone. */
export const ballAt = (x: number, y: number, z: number): Pick<Patch, 'r' | 'l'> => ({
  r: chest(x + 0.14, y, z, [0.9, -0.5, 0]),
  l: chest(x - 0.14, y, z, [-0.9, -0.5, 0]),
});

const figureEight = (): Script => {
  const split: Patch = {
    y: 0.5,
    z: -0.05,
    lean: 8,
    look: [0, -12],
    R: plant(0.12, 0.36, 4),
    L: plant(-0.12, -0.5, -4, 54),
  };
  return {
    props: [medicineBall],
    keys: seq(
      { ...split, ...ballAt(0, -0.02, 0.38), p: 0, d: 0.6 },
      { ...split, chest: 44, lean: 16, ...ballAt(0.02, -0.22, 0.34), p: 1, d: 0.7 },
      { ...split, chest: 30, ...ballAt(0.02, 0.06, 0.38), p: 1, d: 0.5 },
      { ...split, chest: 0, ...ballAt(0, 0.06, 0.38), p: 2, d: 0.5 },
      { ...split, chest: -44, lean: 14, ...ballAt(-0.02, -0.22, 0.34), p: 3, d: 0.7 },
      { ...split, chest: -30, ...ballAt(-0.02, 0.06, 0.38), p: 3, d: 0.5 },
    ),
  };
};

// ---------------------------------------------------------------------------
// Jumps: parkour and skiing
// ---------------------------------------------------------------------------

const ARMS_BACK = { r: aim(160, -52, 0.94), l: aim(-160, -52, 0.94) };
const ARMS_LOW = { r: chest(0.24, -0.36, 0.14), l: chest(-0.24, -0.36, 0.14) };

const parkour = {
  precisionJump: () => {
    const near = { R: plant(0.1, -0.42, 4), L: plant(-0.1, -0.42, -4) };
    const far = (heel: number) => ({
      R: plant(0.1, 0.44, 4, heel),
      L: plant(-0.1, 0.44, -4, heel),
    });
    const balance = { r: aim(56, -16, 0.95), l: aim(-56, -16, 0.95) };
    return roundTrip(
      { ...near, ...ARMS_LOW, y: 0.87, z: -0.46, p: 3, d: 0.4 },
      { ...near, ...ARMS_BACK, y: 0.6, z: -0.52, lean: 36, look: [0, -10], p: 0, d: 0.5 },
      {
        R: plant(0.1, -0.42, 4, 56),
        L: plant(-0.1, -0.42, -4, 56),
        y: 0.96,
        z: -0.24,
        lean: 22,
        r: aim(10, 30, 0.95),
        l: aim(-10, 30, 0.95),
        p: 1,
        d: 0.24,
      },
      {
        R: plant(0.1, 0.12, 4, 10, 0.3),
        L: plant(-0.1, 0.12, -4, 10, 0.3),
        y: 1.02,
        z: 0.08,
        lean: 14,
        r: aim(14, 10, 0.95),
        l: aim(-14, 10, 0.95),
        p: 1,
        d: 0.2,
      },
      { ...far(24), ...balance, y: 0.78, z: 0.34, lean: 20, p: 2, d: 0.2 },
      { ...far(18), ...balance, y: 0.6, z: 0.36, lean: 30, p: 2, d: 0.22 },
      { ...far(18), ...balance, y: 0.62, z: 0.37, lean: 28, p: 3, d: 0.8 },
      { ...far(0), ...ARMS_LOW, y: 0.86, z: 0.4, lean: 4, p: 3, d: 0.4 },
    );
  },
  softLanding: () => {
    const feet = (up: number, heel: number) => ({
      R: plant(0.12, 0.04, 6, heel, up),
      L: plant(-0.12, 0.04, -6, heel, up),
    });
    const tips = { r: place(0.32, 0.09, 0.42), l: place(-0.32, 0.09, 0.42) };
    return {
      keys: seq(
        { ...feet(0, 0), ...ARMS_LOW, y: 0.87, p: 3, d: 0.7 },
        { ...feet(0, 4), ...ARMS_BACK, y: 0.72, z: -0.04, lean: 24, p: 0, d: 0.34 },
        {
          ...feet(0.2, 34),
          y: 1.08,
          lean: 6,
          r: aim(24, 10, 0.9),
          l: aim(-24, 10, 0.9),
          p: 0,
          d: 0.3,
        },
        {
          ...feet(0, 22),
          y: 0.82,
          lean: 14,
          r: aim(20, -20, 0.9),
          l: aim(-20, -20, 0.9),
          p: 1,
          d: 0.2,
        },
        { ...feet(0, 20), ...tips, y: 0.4, z: -0.1, lean: 50, look: [0, -30], p: 2, d: 0.36 },
        {
          ...feet(0, 36),
          y: 0.46,
          z: 0.02,
          chest: -34,
          lean: 72,
          side: 6,
          look: [-50, -40],
          r: place(0.14, 0.09, 0.6),
          l: place(-0.36, 0.05, 0.42, true),
          p: 3,
          d: 0.36,
        },
        {
          ...feet(0, 36),
          y: 0.46,
          z: 0.02,
          chest: -34,
          lean: 72,
          side: 6,
          look: [-50, -40],
          r: place(0.14, 0.09, 0.6),
          l: place(-0.36, 0.05, 0.42, true),
          p: 3,
          d: 0.3,
        },
      ),
    };
  },
} satisfies Record<string, () => Script>;

/** Boots together, hands ahead as if holding poles. */
const ski = (x: number, more: Patch = {}): Patch => ({
  x,
  y: 0.64,
  z: -0.08,
  lean: 28,
  look: [0, 0],
  R: plant(x + 0.062, 0, 0),
  L: plant(x - 0.062, 0, 0),
  r: chest(0.3, -0.14, 0.32),
  l: chest(-0.3, -0.14, 0.32),
  ...more,
});
const skiing = {
  mogulHops: () => {
    const land = (x: number, p: Phase): Patch[] => [
      { ...ski(x), p, d: 0.18, y: 0.6 },
      { ...ski(x), p, d: 0.16, y: 0.6 },
    ];
    const over = (p: Phase): Patch => ({
      ...ski(0),
      p,
      d: 0.2,
      y: 0.86,
      z: -0.04,
      lean: 20,
      R: plant(0.062, 0, 0, 24, 0.14),
      L: plant(-0.062, 0, 0, 24, 0.14),
    });
    return { keys: seq(...([...land(-0.3, 0), over(1), ...land(0.3, 2), over(3)] as [Patch])) };
  },
  carve: () => {
    const edge = (s: 1 | -1, p: Phase): Patch => ({
      ...ski(0),
      p,
      d: 0.6,
      x: 0.2 * s,
      y: 0.56,
      side: -20 * s,
      hip: -10 * s,
      R: plant(0.075, 0, 0),
      L: plant(-0.075, 0, 0),
    });
    const mid = (p: Phase): Patch => ({
      ...ski(0),
      p,
      d: 0.5,
      y: 0.62,
      R: plant(0.075, 0, 0),
      L: plant(-0.075, 0, 0),
    });
    return { keys: seq(edge(-1, 0), mid(1), edge(1, 2), mid(3)) };
  },
  /** Knees come up to a chest that stays level, bump after bump. */
  absorb: () => {
    const crest = (s: 1 | -1, p: Phase): Patch => ({
      ...ski(0.07 * s),
      p,
      d: 0.2,
      y: 0.76,
      lean: 22,
      hip: 16 * s,
      R: plant(0.12 * s + 0.062, 0.12, 16 * s, 6, 0.24),
      L: plant(0.12 * s - 0.062, 0.12, 16 * s, 6, 0.24),
    });
    const trough = (p: Phase): Patch => ({
      ...ski(0),
      p,
      d: 0.2,
      y: 0.77,
      z: -0.04,
      lean: 18,
    });
    return { keys: seq(crest(-1, 0), trough(1), crest(1, 2), trough(3)) };
  },
} satisfies Record<string, () => Script>;

// ---------------------------------------------------------------------------
// Soccer and surf
// ---------------------------------------------------------------------------

const JOG: Patch = {
  x: 0,
  z: 0,
  y: 0.82,
  hip: 0,
  chest: 0,
  side: 0,
  lean: 10,
  look: [0, -14],
  r: chest(0.28, -0.22, 0.14),
  l: chest(-0.3, -0.18, 0.12),
};
const soccer = {
  cruyff: () =>
    roundTrip(
      { ...JOG, z: -0.3, R: plant(0.12, -0.2, 6), L: plant(-0.12, -0.4, -6, 20), p: 3, d: 0.4 },
      {
        ...JOG,
        x: -0.06,
        z: 0.04,
        y: 0.8,
        hip: 20,
        chest: -20,
        L: plant(-0.14, 0.16, -8),
        R: leg([170, -58], [178, -14], 'pointed'),
        l: aim(-50, 0, 0.95),
        r: aim(150, -44, 0.9),
        p: 0,
        d: 0.36,
      },
      {
        ...JOG,
        x: -0.08,
        z: 0.08,
        y: 0.79,
        hip: -20,
        chest: 6,
        L: plant(-0.18, 0.22, -20),
        R: plant(0.18, 0.44, -56, 0, 0.06),
        l: aim(-70, -10, 0.95),
        p: 0,
        d: 0.24,
      },
      {
        ...JOG,
        x: -0.08,
        z: 0.06,
        y: 0.8,
        hip: -36,
        chest: -16,
        L: plant(-0.18, 0.22, -40, 8),
        R: plant(0.15, 0.0, -78, 6, 0.05),
        l: aim(-84, -14, 0.95),
        p: 1,
        d: 0.16,
      },
      {
        ...JOG,
        x: -0.1,
        z: 0.06,
        y: 0.76,
        hip: -50,
        chest: -40,
        lean: 14,
        L: plant(-0.18, 0.22, -60, 14),
        R: plant(-0.16, -0.18, -100, 10, 0.04),
        l: aim(-100, -20, 0.95),
        r: aim(30, -30, 0.9),
        p: 1,
        d: 0.28,
      },
      {
        ...JOG,
        x: -0.14,
        z: -0.06,
        hip: -170,
        chest: -176,
        look: [-180, -8],
        lean: -14,
        L: plant(0.06, 0.12, -170, 34),
        R: plant(-0.34, -0.26, -176),
        p: 2,
        d: 0.34,
      },
      {
        ...locate(JOG, { x: -0.14, z: -0.32, h: -180 }),
        lean: 24,
        L: plant(0.06, -0.56, -180),
        R: plant(-0.34, -0.26, -180, 36),
        r: aim(12, -10, 0.72),
        l: aim(-160, -40, 0.72),
        p: 3,
        d: 0.28,
      },
      {
        ...locate(JOG, { x: -0.14, z: -0.7, h: -180 }),
        lean: 16,
        L: plant(0.02, -0.56, -180, 40),
        R: plant(-0.28, -0.94, -180),
        p: 3,
        d: 0.26,
      },
      {
        ...locate(JOG, { x: -0.06, z: -0.66, h: -270 }),
        L: plant(0.0, -0.5, -270),
        R: plant(0.02, -0.8, -270),
        p: 3,
        d: 0.4,
      },
    ),
  stepOver: () =>
    withProps(
      roundTrip(
        {
          ...JOG,
          z: -0.24,
          R: plant(0.12, -0.16, 6),
          L: plant(-0.12, -0.34, -6, 20),
          p: 3,
          d: 0.4,
        },
        {
          ...JOG,
          z: -0.02,
          y: 0.74,
          L: plant(-0.16, 0.1, -6),
          R: plant(0.12, -0.16, 6, 30),
          p: 0,
          d: 0.32,
        },
        {
          ...JOG,
          x: -0.06,
          z: 0.06,
          y: 0.76,
          hip: -14,
          chest: -10,
          L: plant(-0.16, 0.1, -6, 6),
          R: plant(-0.02, 0.44, -20, 0, 0.12),
          l: aim(-60, -10, 0.95),
          p: 1,
          d: 0.2,
        },
        {
          ...JOG,
          x: 0.02,
          z: 0.1,
          y: 0.74,
          hip: 10,
          chest: 10,
          L: plant(-0.16, 0.1, -6, 8),
          R: plant(0.34, 0.36, 16, 0, 0.1),
          p: 1,
          d: 0.18,
        },
        {
          ...JOG,
          x: 0.22,
          z: 0.1,
          y: 0.64,
          lean: 18,
          side: 14,
          hip: -6,
          chest: 8,
          L: plant(-0.16, 0.1, -10, 20),
          R: plant(0.44, 0.14, 8),
          p: 2,
          d: 0.24,
        },
        {
          ...JOG,
          x: -0.18,
          z: 0.4,
          y: 0.8,
          lean: 20,
          side: -16,
          hip: -30,
          chest: -20,
          L: plant(-0.44, 0.62, -34),
          R: plant(0.44, 0.14, -20, 52),
          r: aim(0, -14, 0.72),
          l: aim(-170, -40, 0.74),
          p: 3,
          d: 0.28,
        },
        {
          ...JOG,
          x: -0.4,
          z: 0.84,
          lean: 16,
          hip: -20,
          chest: -14,
          L: plant(-0.44, 0.62, -34, 40),
          R: plant(-0.32, 1.08, -14),
          l: aim(0, -14, 0.72),
          r: aim(170, -40, 0.74),
          p: 3,
          d: 0.28,
        },
      ),
      cones([0.05, 0.62], [-0.9, 0.62]),
    ),
  surfPopup: () => {
    const prone: Patch = {
      x: 0,
      y: 0.14,
      z: -0.1,
      lean: 82,
      arch: 0.05,
      look: [0, 14],
      R: leg([178, 0], [180, -2], 'pointed', [0, -90]),
      L: leg([-178, 0], [180, -2], 'pointed', [0, -90]),
      r: aim(24, -28, 0.95),
      l: aim(-24, -28, 0.95),
    };
    const press = {
      r: place(0.24, 0.035, 0.24, true, [0.5, 0.2, -1]),
      l: place(-0.24, 0.035, 0.24, true, [-0.5, 0.2, -1]),
    };
    const low: Patch = {
      x: 0,
      y: 0.56,
      z: 0,
      hip: 74,
      chest: 50,
      lean: 18,
      side: 10,
      look: [0, -4],
      L: plant(0.02, 0.34, 62),
      R: plant(0.0, -0.36, 88),
      l: aim(-6, 2, 0.9),
      r: aim(150, 4, 0.9),
    };
    return {
      keys: seq(
        { ...prone, p: 3, d: 0.45 },
        { ...prone, p: 0, d: 0.3, r: aim(30, -30, 0.95), l: chest(-0.3, -0.26, 0.04) },
        { ...prone, p: 0, d: 0.3, l: aim(-30, -30, 0.95), r: chest(0.3, -0.26, 0.04) },
        {
          ...prone,
          ...press,
          y: 0.32,
          lean: 64,
          arch: 0.08,
          R: leg([178, -8], [180, -4], 'pointed', [0, -80]),
          L: leg([-178, -8], [180, -4], 'pointed', [0, -80]),
          p: 1,
          d: 0.36,
        },
        {
          ...prone,
          ...press,
          y: 0.46,
          z: -0.12,
          lean: 70,
          arch: 0,
          L: plant(-0.14, -0.86, 0, 56),
          R: plant(0.14, -0.86, 0, 56),
          p: 2,
          d: 0.48,
        },
        {
          ...prone,
          ...press,
          y: 0.54,
          z: -0.08,
          lean: 68,
          arch: 0,
          hip: 14,
          L: plant(-0.06, -0.02, 8, 20, 0.05),
          R: plant(0.14, -0.62, 60, 40),
          p: 2,
          d: 0.44,
        },
        { ...low, p: 3, d: 0.5 },
        { ...low, p: 3, d: 0.62, y: 0.54 },
        {
          ...prone,
          ...press,
          y: 0.44,
          z: -0.16,
          lean: 72,
          arch: 0,
          L: plant(-0.12, -0.88, 0, 56),
          R: plant(0.12, -0.88, 0, 56),
          p: 3,
          d: 0.35,
        },
      ),
    };
  },
} satisfies Record<string, () => Script>;

// ---------------------------------------------------------------------------
// Throwing, right-handed toward +z
// ---------------------------------------------------------------------------

const GLOVE: Pick<Patch, 'r' | 'l'> = { r: chest(0.04, -0.06, 0.2), l: chest(-0.06, -0.04, 0.24) };
const COCKED: Pick<Patch, 'r' | 'l'> = { r: joints(108, 4, 150, 72), l: aim(-6, 6, 0.86) };
const release: Pick<Patch, 'r' | 'l'> = {
  r: joints(26, 26, 2, 34),
  l: chest(-0.2, -0.12, 0.16),
};
const decel: Pick<Patch, 'r' | 'l'> = {
  r: chest(-0.2, -0.34, 0.3),
  l: chest(-0.28, -0.16, 0.06),
};
/** Side on over the back leg, weight low. */
const sideOn = (z: number, more: Patch): Patch => ({
  x: 0,
  y: 0.78,
  z: z - 0.08,
  hip: 84,
  chest: 92,
  lean: 0,
  side: 0,
  look: [0, 2],
  R: plant(0.02, z - 0.12, 88),
  L: plant(-0.02, z + 0.2, 70),
  ...GLOVE,
  ...more,
});
/** Stride foot down, hips open, shoulders still closed. */
const strideKey = (z: number, more: Patch = {}): Patch => ({
  x: 0,
  y: 0.7,
  z: z + 0.32,
  hip: 34,
  chest: 86,
  lean: -2,
  side: 0,
  look: [0, 2],
  R: plant(0.02, z - 0.12, 70, 32),
  L: plant(-0.08, z + 0.74, 4),
  ...COCKED,
  ...more,
});
const whipKey = (z: number, more: Patch = {}): Patch => ({
  x: -0.02,
  y: 0.76,
  z: z + 0.5,
  hip: -4,
  chest: -4,
  lean: 24,
  side: -8,
  look: [0, 0],
  R: plant(0.02, z + 0.0, 20, 58),
  L: plant(-0.08, z + 0.74, 0),
  ...release,
  ...more,
});
const followKey = (z: number, more: Patch = {}): Patch => ({
  x: -0.02,
  y: 0.76,
  z: z + 0.66,
  hip: -26,
  chest: -52,
  lean: 46,
  side: -8,
  look: [0, -10],
  R: plant(0.24, z + 0.8, 4, 10),
  L: plant(-0.08, z + 0.74, -4),
  ...decel,
  ...more,
});

const throwing = {
  pitcher: () =>
    roundTrip(
      { ...sideOn(-0.4, {}), y: 0.86, p: 3, d: 0.5 },
      {
        ...sideOn(-0.4, {}),
        p: 0,
        d: 0.6,
        y: 0.86,
        z: -0.5,
        L: leg([52, 14], [70, -78], 'ankle'),
      },
      { ...strideKey(-0.4), p: 1, d: 0.5 },
      { ...strideKey(-0.4), p: 2, d: 0.14, hip: 6, chest: 60, z: 0.02 },
      { ...whipKey(-0.4), p: 2, d: 0.14 },
      { ...followKey(-0.4), p: 3, d: 0.3 },
      { ...followKey(-0.4), p: 3, d: 0.3, y: 0.8, lean: 34 },
    ),
  /** Starts from the stride; the front knee straightens hard as the trunk comes over it. */
  legBlock: () =>
    roundTrip(
      { ...sideOn(-0.4, { ...COCKED }), p: 3, d: 0.5 },
      { ...strideKey(-0.4), p: 0, d: 0.4, y: 0.66, L: plant(-0.08, 0.38, 4) },
      { ...strideKey(-0.4), p: 1, d: 0.24, y: 0.78, z: -0.02, hip: 4, chest: 66 },
      { ...whipKey(-0.4), p: 2, d: 0.16, y: 0.84, z: 0.08 },
      {
        ...followKey(-0.4),
        p: 3,
        d: 0.3,
        y: 0.83,
        z: 0.2,
        lean: 58,
        R: leg([174, -20], [178, 4], 'pointed'),
      },
      {
        ...followKey(-0.4),
        p: 3,
        d: 0.4,
        y: 0.84,
        z: 0.2,
        lean: 44,
        R: leg([170, -44], [176, -30], 'pointed'),
      },
    ),
  crowHop: () => ({
    quickest: 0.069,
    ...roundTrip(
      {
        x: 0,
        z: -0.84,
        y: 0.8,
        lean: 14,
        hip: 10,
        chest: 6,
        L: plant(-0.12, -0.7, 0),
        R: plant(0.12, -0.96, 6, 24),
        ...GLOVE,
        p: 3,
        d: 0.44,
      },
      {
        x: 0,
        z: -0.6,
        y: 0.92,
        hip: 50,
        chest: 60,
        lean: 2,
        L: plant(-0.1, -0.7, 20, 56),
        R: leg([46, 6], [56, -66], 'ankle'),
        r: chest(0.12, -0.02, 0.22),
        l: chest(-0.04, 0.02, 0.26),
        p: 1,
        d: 0.3,
      },
      { ...sideOn(-0.2, {}), y: 0.72, z: -0.32, p: 1, d: 0.26 },
      { ...sideOn(-0.2, { ...COCKED }), y: 0.7, z: -0.28, p: 2, d: 0.12 },
      { ...strideKey(-0.2), p: 2, d: 0.26 },
      { ...whipKey(-0.2), p: 3, d: 0.22 },
      { ...followKey(-0.2), p: 3, d: 0.26 },
      { ...followKey(-0.2), p: 3, d: 0.3, y: 0.8, lean: 34 },
    ),
  }),
  catcherPop: () => {
    const crouch: Patch = {
      x: 0,
      y: 0.32,
      z: -0.12,
      hip: 0,
      chest: 0,
      lean: 26,
      look: [0, 6],
      R: plant(0.24, 0, 30, 28),
      L: plant(-0.24, 0, -30, 28),
      l: aim(-4, 0, 0.86),
      r: chest(0.12, -0.24, 0.12),
    };
    return roundTrip(
      { ...crouch, p: 3, d: 0.6 },
      { ...crouch, p: 0, d: 0.3 },
      {
        ...sideOn(0, {}),
        p: 1,
        d: 0.24,
        y: 0.66,
        z: 0,
        hip: 50,
        chest: 56,
        lean: 14,
        R: plant(0.02, 0.06, 84),
        L: plant(-0.24, 0, -10, 30),
        r: chest(0.12, 0.02, 0.18),
      },
      {
        ...strideKey(0.16),
        p: 2,
        d: 0.22,
        y: 0.74,
        z: 0.3,
        L: plant(-0.06, 0.62, 6),
        r: joints(104, 0, 60, 80),
      },
      { ...whipKey(0.16), p: 3, d: 0.18, z: 0.42, L: plant(-0.06, 0.62, 0) },
      {
        ...followKey(0.16),
        p: 3,
        d: 0.26,
        z: 0.5,
        L: plant(-0.06, 0.62, 0),
        R: plant(0.24, 0.62, 6, 10),
      },
    );
  },
  shotPut: () => {
    const rack = { r: chest(0.24, 0.02, 0.2, [0.9, -0.2, -0.5]), l: chest(0.0, 0.05, 0.27) };
    const base = { R: plant(0.06, -0.3, 80), L: plant(-0.08, 0.3, 30) };
    return withProps(
      {
        keys: seq(
          { ...sideOn(-0.1, rack), ...base, y: 0.76, z: -0.06, p: 3, d: 0.6 },
          { ...sideOn(-0.1, rack), ...base, y: 0.68, z: -0.16, hip: 90, chest: 104, p: 0, d: 0.45 },
          {
            ...sideOn(-0.1, rack),
            ...base,
            R: plant(0.06, -0.3, 34, 38),
            y: 0.74,
            z: 0.02,
            hip: 14,
            chest: 66,
            p: 1,
            d: 0.22,
          },
          {
            ...base,
            R: plant(0.06, -0.3, 10, 52),
            x: 0,
            y: 0.82,
            z: 0.1,
            hip: -8,
            chest: -22,
            lean: 12,
            look: [0, 6],
            r: aim(-3, 12, 0.94, [0.8, -0.5, 0]),
            l: aim(6, 14, 0.9, [-0.8, -0.5, 0]),
            p: 2,
            d: 0.2,
          },
          {
            ...base,
            R: plant(0.06, -0.3, 20, 40),
            x: 0,
            y: 0.72,
            z: 0.04,
            hip: 0,
            chest: -8,
            lean: 14,
            ...ballAt(0, -0.06, 0.34),
            p: 3,
            d: 0.4,
          },
        ),
      },
      medicineBall,
    );
  },
} satisfies Record<string, () => Script>;

// ---------------------------------------------------------------------------
// Hurdles
// ---------------------------------------------------------------------------

const RUN_R: Pick<Patch, 'r' | 'l'> = { l: aim(4, -12, 0.74), r: aim(172, -42, 0.74) };
const RUN_L: Pick<Patch, 'r' | 'l'> = { r: aim(-4, -12, 0.74), l: aim(-172, -42, 0.74) };
const hurdling = {
  /** The right leg goes over the bar while the left walks beside it. */
  leadLeg: () => ({
    swing: 0.022,
    ...withProps(
      roundTrip(
        {
          z: -0.62,
          y: 0.87,
          lean: 6,
          L: plant(-0.12, -0.72, -4, 24),
          R: plant(0.14, -0.52, 4),
          ...RUN_L,
          p: 3,
          d: 0.4,
        },
        {
          z: -0.36,
          x: -0.02,
          y: 0.89,
          lean: 6,
          L: plant(-0.12, -0.28, -4, 12),
          R: leg([2, 16], [0, -84], 'flexed'),
          ...RUN_R,
          p: 0,
          d: 0.34,
        },
        {
          z: -0.18,
          x: -0.02,
          y: 0.9,
          lean: 16,
          L: plant(-0.12, -0.28, -4, 36),
          R: leg([1, 8], [0, -6], 'flexed', [0, 80]),
          ...RUN_R,
          p: 1,
          d: 0.22,
        },
        {
          z: 0.18,
          y: 0.88,
          lean: 10,
          L: plant(-0.12, -0.28, -4, 58),
          R: plant(0.14, 0.32, 2, 14),
          r: chest(0.26, -0.24, 0.1),
          l: chest(-0.26, -0.24, 0.1),
          p: 2,
          d: 0.26,
        },
        {
          z: 0.36,
          y: 0.88,
          lean: 6,
          L: leg([-2, 0], [0, -80], 'ankle'),
          R: plant(0.14, 0.32, 2, 10),
          ...RUN_L,
          p: 3,
          d: 0.28,
        },
        {
          z: 0.6,
          y: 0.87,
          lean: 4,
          L: plant(-0.12, 0.76, -4),
          R: plant(0.14, 0.32, 2, 40),
          p: 3,
          d: 0.26,
        },
        {
          z: 0.16,
          y: 0.86,
          lean: 4,
          L: plant(-0.12, 0, -4),
          R: plant(0.14, 0.32, 2, 10),
          p: 3,
          d: 0.3,
        },
        { z: 0, y: 0.88, L: plant(-0.12, 0, -4), R: plant(0.14, 0, 2, 6, 0.32), p: 3, d: 0.28 },
        { z: -0.16, y: 0.86, L: plant(-0.12, 0, -4, 10), R: plant(0.14, -0.38, 2), p: 3, d: 0.26 },
      ),
      turf,
      hurdles([0.3, 0, 0]),
    ),
  }),
  /** The left foot is already past the bar; the right thigh whips over it out to the side. */
  trailLeg: () => ({
    swing: 0.022,
    ...withProps(
      roundTrip(
        {
          x: -0.08,
          z: -0.44,
          y: 0.87,
          lean: 8,
          L: plant(-0.16, -0.5, -4, 20),
          R: plant(0.1, -0.3, 4),
          ...RUN_L,
          p: 3,
          d: 0.4,
        },
        {
          x: -0.08,
          z: -0.02,
          y: 0.86,
          lean: 16,
          L: plant(-0.16, 0.24, -2),
          R: plant(0.12, -0.3, 6, 54),
          ...RUN_R,
          p: 0,
          d: 0.36,
        },
        {
          x: -0.12,
          z: 0.12,
          y: 0.89,
          lean: 22,
          side: -8,
          L: plant(-0.16, 0.24, -2, 8),
          R: leg([98, 0], [184, -8], 'flexed'),
          r: aim(20, -20, 0.8),
          l: aim(-40, -24, 0.9),
          p: 1,
          d: 0.28,
        },
        {
          x: -0.12,
          z: 0.22,
          y: 0.9,
          lean: 14,
          side: -4,
          L: plant(-0.16, 0.24, -2, 18),
          R: leg([34, 22], [30, -80], 'flexed'),
          ...RUN_R,
          p: 2,
          d: 0.24,
        },
        {
          x: -0.06,
          z: 0.46,
          y: 0.87,
          lean: 8,
          L: plant(-0.16, 0.24, -2, 46),
          R: plant(0.06, 0.66, 2),
          ...RUN_L,
          p: 3,
          d: 0.26,
        },
        {
          x: -0.08,
          z: 0.24,
          y: 0.87,
          lean: 4,
          L: plant(-0.16, 0.24, -2, 6),
          R: plant(0.1, 0, 4, 6, 0.32),
          p: 3,
          d: 0.32,
        },
        {
          x: -0.08,
          z: -0.02,
          y: 0.85,
          L: plant(-0.16, 0.24, -2, 26),
          R: plant(0.1, -0.3, 4),
          p: 3,
          d: 0.26,
        },
      ),
      turf,
      hurdles([0.24, 0, 0]),
    ),
  }),
} satisfies Record<string, () => Script>;

// ---------------------------------------------------------------------------
// Volleyball
// ---------------------------------------------------------------------------

const READY_NET: Patch = {
  y: 0.8,
  lean: 6,
  look: [0, 14],
  R: plant(0.16, 0.02, 4),
  L: plant(-0.16, 0.02, -4),
  r: chest(0.2, 0.08, 0.24, [0.6, -0.8, 0]),
  l: chest(-0.2, 0.08, 0.24, [-0.6, -0.8, 0]),
};
const airborne = (x: number, z: number, up = 0.26): Patch => ({
  R: plant(x + 0.12, z, 2, 52, up),
  L: plant(x - 0.12, z, -2, 52, up),
});
const PRESS = { r: aim(4, 72, 0.98), l: aim(-4, 72, 0.98) };
/** Straight up from a dip, hands over the net, soft landing. */
const blockJump = (x: number, dip: Patch, p: readonly Phase[]): Patch[] => [
  { ...READY_NET, x, y: 0.62, z: -0.04, lean: 18, ...feetAt(x, 2), ...dip, p: p[0], d: 0.26 },
  {
    ...READY_NET,
    x,
    y: 0.94,
    lean: 4,
    ...feetAt(x, 46),
    r: aim(6, 62, 0.9),
    l: aim(-6, 62, 0.9),
    p: p[1],
    d: 0.2,
  },
  { ...READY_NET, x, y: 1.18, lean: 8, ...airborne(x, 0.0), ...PRESS, p: p[2], d: 0.2 },
  {
    ...READY_NET,
    x,
    y: 1.16,
    lean: 14,
    ...airborne(x, 0.02, 0.24),
    r: aim(2, 52, 0.98),
    l: aim(-2, 52, 0.98),
    p: p[2],
    d: 0.14,
  },
  { ...READY_NET, x, y: 0.8, ...feetAt(x, 18), p: p[3], d: 0.24 },
  { ...READY_NET, x, y: 0.66, lean: 16, ...feetAt(x, 0), p: p[3], d: 0.2 },
];
const feetAt = (x: number, heel: number): Patch => ({
  R: plant(x + 0.16, 0.02, 4, heel),
  L: plant(x - 0.16, 0.02, -4, heel),
});
/** Open step and crossover to the right, ending with a wide braking plant. */
const crossover = (p: readonly Phase[], swing: boolean): Patch[] => [
  {
    ...READY_NET,
    x: 0.14,
    y: 0.76,
    hip: 40,
    chest: 24,
    R: plant(0.44, -0.02, 70),
    L: plant(-0.16, 0.02, 20, 30),
    p: p[0],
    d: 0.26,
  },
  {
    ...READY_NET,
    x: 0.56,
    y: 0.76,
    hip: 80,
    chest: swing ? 60 : 40,
    lean: 10,
    R: plant(0.44, -0.02, 70, 36),
    L: plant(0.86, 0.2, 60),
    ...(swing ? { r: aim(150, -46, 0.94), l: aim(-150, -46, 0.94) } : {}),
    p: p[1],
    d: 0.28,
  },
  {
    ...READY_NET,
    x: 0.94,
    y: 0.64,
    z: -0.04,
    hip: 14,
    chest: 8,
    lean: 18,
    side: -8,
    R: plant(1.18, 0.02, 0),
    L: plant(0.86, 0.02, 10, 6),
    ...(swing ? { r: aim(166, -46, 0.94), l: aim(-166, -46, 0.94) } : {}),
    p: p[2],
    d: 0.24,
  },
];

const volleyball = {
  spike: () =>
    roundTrip(
      {
        ...READY_NET,
        z: -1.0,
        lean: 10,
        R: plant(0.12, -0.96, 6),
        L: plant(-0.12, -1.06, -4, 14),
        ...ARMS_LOW,
        p: 3,
        d: 0.4,
      },
      {
        ...READY_NET,
        z: -0.8,
        lean: 12,
        L: plant(-0.12, -0.62, -4),
        R: plant(0.12, -0.96, 6, 36),
        ...ARMS_LOW,
        p: 0,
        d: 0.36,
      },
      {
        ...READY_NET,
        z: -0.24,
        y: 0.74,
        hip: 24,
        chest: 24,
        lean: 6,
        R: plant(0.14, 0.02, 34),
        L: plant(-0.12, -0.62, 4, 50),
        ...ARMS_BACK,
        p: 1,
        d: 0.34,
      },
      {
        ...READY_NET,
        z: 0,
        y: 0.62,
        hip: 34,
        chest: 30,
        lean: 26,
        R: plant(0.14, 0.02, 34),
        L: plant(-0.14, 0.16, 40),
        r: aim(168, -36, 0.94),
        l: aim(-168, -36, 0.94),
        p: 1,
        d: 0.2,
      },
      {
        ...READY_NET,
        z: 0.1,
        y: 0.95,
        hip: 26,
        chest: 34,
        lean: 0,
        R: plant(0.14, 0.02, 34, 56),
        L: plant(-0.14, 0.16, 34, 50),
        r: aim(30, 40, 0.9),
        l: aim(-10, 50, 0.95),
        p: 2,
        d: 0.22,
      },
      {
        ...READY_NET,
        z: 0.2,
        y: 1.2,
        hip: 24,
        chest: 50,
        lean: -8,
        arch: 0.04,
        R: leg([176, -60], [180, -24], 'pointed'),
        L: leg([-176, -70], [-180, -40], 'pointed'),
        r: joints(96, 24, 170, 40),
        l: aim(0, 54, 0.95),
        p: 2,
        d: 0.18,
      },
      {
        ...READY_NET,
        z: 0.28,
        y: 1.18,
        hip: 0,
        chest: -14,
        lean: 16,
        side: -8,
        ...airborne(0, 0.24, 0.24),
        r: aim(4, 62, 0.98),
        l: chest(-0.18, -0.12, 0.2),
        p: 2,
        d: 0.13,
      },
      {
        ...READY_NET,
        z: 0.36,
        y: 0.82,
        chest: -24,
        lean: 18,
        R: plant(0.15, 0.38, 4, 20),
        L: plant(-0.15, 0.38, -4, 20),
        r: chest(-0.04, -0.32, 0.3),
        l: chest(-0.24, -0.2, 0.12),
        p: 3,
        d: 0.24,
      },
      {
        ...READY_NET,
        z: 0.34,
        y: 0.62,
        lean: 26,
        R: plant(0.15, 0.38, 4),
        L: plant(-0.15, 0.38, -4),
        ...ARMS_LOW,
        p: 3,
        d: 0.24,
      },
    ),
  block: () => ({ keys: seq({ ...READY_NET, p: 3, d: 0.4 }, ...blockJump(0, {}, [0, 1, 2, 3])) }),
  crossoverBlock: () =>
    roundTrip(
      { ...READY_NET, p: 3, d: 0.4 },
      ...crossover([0, 1, 2], false),
      ...blockJump(1.02, {}, [2, 3, 3, 3]),
    ),
  swingBlock: () =>
    roundTrip(
      { ...READY_NET, p: 3, d: 0.4 },
      ...crossover([0, 0, 1], true),
      ...blockJump(1.02, { r: aim(172, -40, 0.94), l: aim(-172, -40, 0.94) }, [1, 2, 3, 3]),
    ),
  jumpSet: () => {
    const window = {
      r: chest(0.11, 0.34, 0.16, [0.9, -0.3, 0.2]),
      l: chest(-0.11, 0.34, 0.16, [-0.9, -0.3, 0.2]),
    };
    return roundTrip(
      { ...READY_NET, p: 3, d: 0.4 },
      {
        ...READY_NET,
        x: 0.2,
        p: 0,
        d: 0.26,
        R: plant(0.44, 0.02, 10),
        L: plant(-0.16, 0.02, -4, 24),
      },
      {
        ...READY_NET,
        x: 0.42,
        y: 0.64,
        lean: 12,
        ...feetAt(0.42, 2),
        r: chest(0.14, 0.14, 0.24),
        l: chest(-0.14, 0.14, 0.24),
        p: 1,
        d: 0.3,
      },
      {
        ...READY_NET,
        x: 0.42,
        y: 0.94,
        lean: 2,
        look: [0, 40],
        ...feetAt(0.42, 46),
        ...window,
        p: 2,
        d: 0.22,
      },
      {
        ...READY_NET,
        x: 0.42,
        y: 1.12,
        lean: 0,
        look: [0, 44],
        ...airborne(0.42, 0, 0.2),
        ...window,
        p: 2,
        d: 0.2,
      },
      {
        ...READY_NET,
        x: 0.42,
        y: 1.12,
        lean: 0,
        look: [0, 44],
        ...airborne(0.42, 0, 0.2),
        r: aim(8, 76, 0.97),
        l: aim(-8, 76, 0.97),
        p: 2,
        d: 0.14,
      },
      { ...READY_NET, x: 0.42, y: 0.82, ...feetAt(0.42, 20), p: 3, d: 0.24 },
      { ...READY_NET, x: 0.42, y: 0.66, lean: 14, ...feetAt(0.42, 0), p: 3, d: 0.22 },
    );
  },
} satisfies Record<string, () => Script>;

export const FIELD_SPORTS = {
  ...climbing,
  ...paddling,
  figureEight,
  ...parkour,
  ...skiing,
  ...soccer,
  ...throwing,
  ...hurdling,
  ...volleyball,
};
