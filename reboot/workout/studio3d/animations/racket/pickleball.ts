import {
  Drill,
  EMPTY_READY,
  PADDLE_READY,
  chain,
  ready,
  still,
  type Carry,
} from '@/reboot/workout/studio3d/animations/racket/court';
import {
  cones,
  courtLines,
  dumbbells,
  ladder,
  postBand,
  racket,
} from '@/reboot/workout/studio3d/animations/racket/props';
import {
  aim,
  chest,
  joints,
  onShaft,
  plant,
  type Patch,
  type Phase,
  type Prop,
  type Script,
} from '@/reboot/workout/studio3d/animations/racket/scriptKit';
import {
  SCORPION_COCK,
  dink,
  forehand,
  forehandVolley,
  lowSweep,
  punch,
  rephase,
  scissorSmash,
  scorpion,
  smashCoil,
  twoHandBackhand,
} from '@/reboot/workout/studio3d/animations/racket/strokes';

/** Pickleball. The painted line in front of the player is the kitchen (non-volley-zone) line. */

const PADDLE = racket('pickleballPaddle');
const KITCHEN = courtLines({ z: 0.34 });
const AT_NET: Prop[] = [PADDLE, KITCHEN];

const drill = (carry: Carry = PADDLE_READY) => new Drill(carry);
/** Wide, low stance at the kitchen line. */
const low = (p: Phase, more: Patch = {}, carry: Carry = PADDLE_READY): Patch =>
  ready(carry, {
    p,
    d: 0.34,
    y: 0.66,
    z: -0.08,
    lean: 26,
    R: plant(0.31, 0, 14, 6),
    L: plant(-0.31, 0, -14, 6),
    ...more,
  });
const slower = (keys: Patch[], by: number): Patch[] =>
  keys.map((k) => ({ ...k, d: (k.d ?? 0.3) * by }));

// ---------------------------------------------------------------------------
// Around the post and Erne
// ---------------------------------------------------------------------------

/** Kitchen line across, sideline running away from the net on the player's right. */
const CORNER = courtLines({ x: -0.75, z: 0.45 }, { x: 0.35, z: -0.65, yaw: 90 });
const outside = {
  atpChase: () =>
    drill()
      .play(low(0))
      .run(0.7, 0.1, { p: 1, n: 3, d: 0.2, lead: 'R' })
      .play(...lowSweep(2))
      .shuffle(0.1, 0, { p: 3, n: 2 })
      .done([PADDLE, CORNER]),
  atpHold: () =>
    still([PADDLE, CORNER], {
      ...lowSweep(0)[1],
      y: 0.44,
      R: plant(0.5, 0.04, 40),
      L: plant(-0.34, -0.12, 14, 34),
    }),
  atpPost: () =>
    drill()
      .play(low(0, { d: 0.4 }))
      .run(0.8, 0.2, { p: 1, n: 3, d: 0.2, lead: 'R' })
      .play({ ...lowSweep(1)[0], d: 0.24 }, { ...lowSweep(1)[0], d: 0.3 })
      .play(...lowSweep(2).slice(1))
      .shuffle(0, 0, { p: 3, n: 3, d: 0.2 })
      .done([PADDLE, CORNER, cones([1.0, 0.95])]),
  atpCones: () =>
    drill()
      .play(low(0))
      .run(0.8, 0.25, { p: 1, n: 3, d: 0.18, lead: 'R' })
      .play(...slower(lowSweep(2), 0.9), { ...lowSweep(2)[2], d: 0.16 })
      .run(0.1, 0, { p: 3, n: 3, face: 0, d: 0.18 })
      .split(3)
      .done([PADDLE, KITCHEN, cones([0.95, 0.9], [0.1, 0.5])]),
  atpBand: () =>
    drill()
      .play(low(0, { d: 0.4 }))
      .shuffle(0.6, 0, { p: 1, n: 2, d: 0.3 })
      .play(...slower(lowSweep(2), 1.15))
      .shuffle(0, 0, { p: 3, n: 2, d: 0.3 })
      .done([PADDLE, postBand([-0.92, 0.85, -0.1], 'waist')]),
};

type ErneOptions = {
  p?: readonly [Phase, Phase, Phase];
  far?: number;
  high?: number;
  stick?: number;
};
/** Two-foot launch over the kitchen corner, landing outside the sideline and turned in. */
const erne = ({
  p = [1, 2, 3],
  far = 0.75,
  high = 0.16,
  stick = 0.2,
}: ErneOptions = {}): Patch[] => {
  const landed: Patch = {
    x: far,
    z: 0.36,
    hip: -14,
    chest: -12,
    lean: 20,
    R: plant(far + 0.28, 0.36, 2),
    L: plant(far - 0.24, 0.44, -26, 6),
  };
  return [
    low(p[0], {
      d: 0.24,
      y: 0.58,
      x: 0.04,
      lean: 34,
      r: chest(0.2, -0.24, 0.24),
      l: chest(-0.24, -0.3, 0.1),
    }),
    low(p[0], {
      d: 0.22,
      x: far * 0.52,
      z: 0.12,
      y: 0.9 + high,
      hip: -10,
      lean: 14,
      R: plant(far * 0.52 + 0.2, 0.22, 0, 40, high + 0.05),
      L: plant(far * 0.52 - 0.2, 0.12, -10, 46, high),
      r: aim(40, 8, 0.72),
      l: chest(-0.28, -0.06, 0.24),
    }),
    {
      ...punch('fh', p[1])[0],
      ...landed,
      d: 0.22,
      y: 0.68,
      r: aim(10, 12, 0.7),
      rk: [
        [0.35, 0.92, 0.1],
        [0, 0, 1],
      ],
    },
    {
      ...punch('fh', p[1])[0],
      ...landed,
      d: 0.16,
      y: 0.64,
      r: aim(-6, -10, 0.92),
      rk: [
        [0.4, 0.6, 0.7],
        [-0.1, -0.5, 0.86],
      ],
    },
    low(p[2], { ...landed, d: 0.2 + stick, y: 0.64 }),
  ];
};
const ernes = {
  erneHop: () =>
    drill()
      .play(low(0, { d: 0.4 }))
      .play(...erne({ p: [1, 2, 2] }))
      .to({ x: 0.75, z: 0.1 })
      .run(0.1, 0, { p: 3, n: 3, face: 0, d: 0.22 })
      .done([PADDLE, CORNER]),
  erneHold: () => still([PADDLE, CORNER], { ...erne()[3], x: 0.72, y: 0.6 }),
  ernePunch: () => {
    const e = erne({ p: [1, 2, 2], stick: 0.36 });
    return drill()
      .play(low(0, { d: 0.5 }), low(0, { d: 0.24, y: 0.63, x: 0.05 }))
      .play(...e)
      .to({ x: 0.75, z: 0.2 })
      .shuffle(0.1, 0, { p: 3, n: 2 })
      .done([PADDLE, CORNER, cones([0.42, 0.52])]);
  },
  erneLeft: () =>
    drill()
      .play(low(0, { d: 0.4 }))
      .play(...erne({ p: [1, 2, 2], far: 0.66, high: 0.12, stick: 0.5 }))
      .to({ x: 0.66, z: 0.1 })
      .run(0.05, 0, { p: 3, n: 2, face: 0, d: 0.28 })
      .done([PADDLE, CORNER]),
  erneCones: () =>
    drill()
      .play(low(0, { d: 0.34 }), low(0, { d: 0.24, y: 0.54, lean: 34 }))
      .play(...rephase(erne({ far: 0.95, high: 0.22, stick: 0.7 }), [1, 1, 2, 2, 2]))
      .to({ x: 0.95, z: 0.1 })
      .shuffle(0.05, 0, { p: 3, n: 3, d: 0.22 })
      .done([PADDLE, cones([0.32, 0.5], [0.62, 0.62]), KITCHEN]),
  erneBand: () =>
    drill()
      .play(low(0, { d: 0.44 }))
      .play(...rephase(slower(erne({ far: 0.6, high: 0.1, stick: 0.5 }), 1.12), [1, 1, 2, 2, 2]))
      .to({ x: 0.6, z: 0.1 })
      .shuffle(0.05, 0, { p: 3, n: 2, d: 0.3 })
      .done([PADDLE, postBand([-0.92, 0.85, -0.15], 'waist')]),
};

// ---------------------------------------------------------------------------
// Hands battles
// ---------------------------------------------------------------------------

/** Paddle back in front of the breastbone. */
const guard = (p: Phase, d = 0.16, more: Patch = {}): Patch =>
  low(p, { d, y: 0.65, R: plant(0.32, 0, 14), L: plant(-0.32, 0, -14), ...more });
/** Paddle and forearm framed ahead of the breastbone. */
const SHIELD: Patch = {
  r: chest(0.03, -0.1, 0.42, [0.9, -0.5, 0]),
  l: chest(-0.1, -0.12, 0.34, [-0.9, -0.5, 0]),
  rk: [
    [-0.4, 0.88, 0.25],
    [0, 0, 1],
  ],
};
const chop = (p: Phase, s: 1 | -1): Patch =>
  guard(p, 0.11, {
    [s > 0 ? 'R' : 'L']: plant(0.32 * s, 0, 14 * s, 14, 0.05),
    [s > 0 ? 'L' : 'R']: plant(-0.32 * s, 0, -14 * s, 8),
  });
const hands = {
  chopReady: () =>
    drill()
      .ready({ p: 3, d: 0.4, z: -0.3 })
      .to({ z: -0.3 })
      .run(0, 0, { p: 0, n: 2, d: 0.2 })
      .play(guard(1, 0.24), guard(1, 0.16, { y: 0.61 }))
      .play(chop(2, 1), chop(2, -1), chop(2, 1), chop(2, -1), chop(2, 1), chop(2, -1))
      .play(guard(2, 0.12), ...punch('fh', 3), guard(3))
      .done([PADDLE, KITCHEN, cones([0.75, 0.34], [-0.75, 0.34])]),
  flickCounter: () =>
    drill()
      .play(guard(0, 0.4))
      .play({
        ...guard(1, 0.18, { x: 0.1, hip: -14, side: 6, chest: -14 }),
        r: chest(0, -0.2, 0.32),
      })
      .play({
        ...punch('bh', 2, 0.16, { x: 0.1, hip: -10 })[0],
        chest: 2,
        r: aim(-4, 4, 0.92),
        rk: [
          [-0.3, 0.9, 0.35],
          [0.3, -0.3, 0.9],
        ],
      })
      .play(guard(3, 0.2))
      .done(AT_NET),
  triangleHold: () => still(AT_NET, guard(0, 0.3, { ...SHIELD, y: 0.6, lean: 28 })),
  bhToFh: () =>
    drill()
      .play(guard(0, 0.24))
      .play(...punch('bh', 1), guard(1), ...punch('fh', 2), guard(3))
      .done(AT_NET),
  threePoint: () =>
    drill()
      .play(guard(3, 0.3))
      .play(...punch('bh', 0), guard(0), ...punch('fh', 1), guard(1), ...punch('jam', 2, 0.2))
      .play(...punch('jam', 2, 0.12), guard(3, 0.24))
      .done(AT_NET),
  rapidHands: () =>
    drill()
      .play(...punch('bh', 0, 0.16), guard(0, 0.13), ...punch('fh', 1, 0.16), guard(1, 0.13))
      .play(...punch('jam', 2, 0.18), guard(3, 0.2))
      .done(AT_NET),
  dumbbellHands: () =>
    drill(EMPTY_READY)
      .play(low(0, { d: 0.4 }, EMPTY_READY))
      .play(...punch('bh', 1, 0.24, { r: chest(-0.02, -0.04, 0.46) }))
      .play(low(1, { d: 0.22 }, EMPTY_READY), ...punch('fh', 2, 0.24))
      .play(low(3, { d: 0.2 }, EMPTY_READY), low(3, { d: 0.24 }, EMPTY_READY))
      .done([dumbbells('r', 'up'), KITCHEN]),
  bandHands: () =>
    drill(EMPTY_READY)
      .play(low(0, { d: 0.36 }, EMPTY_READY))
      .play(...punch('bh', 1, 0.24, { r: chest(0.06, -0.02, 0.45) }))
      .play(low(1, { d: 0.24 }, EMPTY_READY), ...punch('fh', 2, 0.24))
      .play(low(3, { d: 0.34 }, EMPTY_READY))
      .done([postBand([1.15, 1.2, -1.0], 'r')]),
};

// ---------------------------------------------------------------------------
// Dinks and kitchen footwork
// ---------------------------------------------------------------------------

const tap = (p: Phase, x: number, R: number, L: number, up: 'R' | 'L'): Patch =>
  ready(EMPTY_READY, {
    p,
    d: 0.15,
    x,
    y: 0.76,
    lean: 14,
    look: [0, -30],
    R: plant(R, 0.02, 4, 12, up === 'R' ? 0.0 : 0),
    L: plant(L, 0.02, -4, 12),
    r: up === 'R' ? chest(0.22, -0.24, 0.02) : chest(0.2, -0.12, 0.26),
    l: up === 'R' ? chest(-0.2, -0.12, 0.26) : chest(-0.22, -0.24, 0.02),
  });
const dinks = {
  kitchenShuffle: () =>
    drill()
      .to({ x: 0.3 })
      .play(low(0, { d: 0.3 }))
      .shuffle(-0.3, 0, { p: 1, n: 2, y: 0.64, d: 0.24 })
      .play(...dink({ p: [2, 2, 2], slow: 0.8 }))
      .shuffle(0.3, 0, { p: 3, n: 2, y: 0.64, d: 0.24 })
      .done([PADDLE, KITCHEN, cones([0.85, 0.34], [-0.85, 0.34])]),
  poachPutaway: () =>
    drill()
      .to({ x: -0.4 })
      .play(low(0, { d: 0.36 }))
      .crossover(0.35, 0.04, { p: 1, d: 0.22 })
      .play(
        ...rephase(forehandVolley({ y: 0.7 }), [1, 2, 2]).map((k, i) => ({
          ...k,
          ...(i === 2 && { r: aim(4, -18, 0.94), chest: -8 }),
        })),
      )
      .play(low(3, { d: 0.36 }), low(3, { d: 0.24 }))
      .done([PADDLE, KITCHEN]),
  stackSwitch: () =>
    drill()
      .to({ x: -0.5 })
      .ready({ p: 0, d: 0.34, y: 0.7 })
      .crossover(0.45, 0, { p: 1, d: 0.22 })
      .split(2)
      .shuffle(-0.4, 0, { p: 3, n: 3, d: 0.2 })
      .done([PADDLE, cones([0, 0.45], [-1.05, 0.45], [1.05, 0.45])]),
  lineTaps: () => {
    const one = (from: number, s: 1 | -1): Patch[] => {
      const to = from + 0.42 * s;
      const near = 0.09;
      const at = (x: number, out: number) => x + out * near;
      return s > 0
        ? [
            tap(0, from + 0.14, at(to, 1), at(from, -1), 'R'),
            tap(1, to - 0.04, at(to, 1), at(to, -1), 'L'),
          ]
        : [
            tap(2, from - 0.14, at(from, 1), at(to, -1), 'L'),
            tap(3, to + 0.04, at(to, 1), at(to, -1), 'R'),
          ];
    };
    return drill(EMPTY_READY)
      .play(tap(3, -0.42, -0.33, -0.51, 'R'))
      .play(...one(-0.42, 1), ...one(0, 1), ...one(0.42, -1), ...one(0, -1))
      .done([ladder(90, 0, 0)]);
  },
  shieldHold: () => still(AT_NET, low(0, { ...SHIELD, y: 0.67, lean: 30 })),
  pendulumDink: () =>
    drill()
      .play(low(0, { d: 0.5 }))
      .shuffle(0.16, 0, { p: 1, n: 1, y: 0.65, d: 0.26 })
      .play(...dink({ p: [1, 2, 2], slow: 1.5 }))
      .shuffle(0, 0, { p: 3, n: 1, y: 0.65, d: 0.3 })
      .done(AT_NET),
  brakeDink: () =>
    drill()
      .play(low(0, { d: 0.36 }))
      .shuffle(0.42, 0, { p: 1, n: 2, y: 0.64 })
      .play(...dink({ p: [2, 2, 2], wide: 0.35 }))
      .shuffle(-0.08, 0, { p: 3, n: 2, y: 0.64 })
      .done([PADDLE, KITCHEN, courtLines({ z: 0.34 }, { x: 0.98, z: -0.6, yaw: 90 })]),
  leftWingDink: () =>
    drill()
      .play(low(0, { d: 0.36 }))
      .shuffle(0.5, 0, { p: 1, n: 2, y: 0.64 })
      .play(...dink({ p: [2, 2, 2], wide: 0.2, slow: 1.15 }))
      .shuffle(0, 0, { p: 3, n: 2, y: 0.64 })
      .done(AT_NET),
  bandDink: () =>
    drill()
      .play(low(0, { d: 0.4 }))
      .shuffle(0.45, 0, { p: 1, n: 2, y: 0.62, d: 0.3 })
      .play(...dink({ p: [2, 2, 2], wide: 0.2 }))
      .shuffle(0, 0, { p: 3, n: 2, y: 0.62, d: 0.3 })
      .done([PADDLE, KITCHEN, postBand([-0.92, 0.85, -0.25], 'waist')]),
  dumbbellDink: () =>
    drill(EMPTY_READY)
      .play(low(0, { d: 0.44 }, EMPTY_READY))
      .shuffle(0.4, 0, { p: 1, n: 2, y: 0.61, d: 0.3 })
      .play(...dink({ p: [2, 2, 2], wide: 0.2, slow: 1.3 }))
      .shuffle(0, 0, { p: 3, n: 2, y: 0.61, d: 0.3 })
      .done([dumbbells('r', 'up'), KITCHEN]),
};

const COSSACK: Patch = {
  ...dink({ wide: 1 })[1],
  y: 0.42,
  x: 0.42,
  R: plant(0.72, 0, 34),
  L: plant(-0.34, 0, -6),
};
const cossack = (p: Phase, slice: boolean, slow = 1): Patch[] =>
  dink({ p: [p, p, p], wide: 1, slice, slow }).map((k) => ({
    ...k,
    x: COSSACK.x,
    y: 0.44,
    R: COSSACK.R,
    L: COSSACK.L,
  }));
const cossacks = {
  crossCourtDink: () =>
    drill()
      .split(0)
      .play(...rephase(dink({ wide: 0.7, slow: 1.3 }), [1, 2, 2]))
      .play(low(3, { d: 0.44, x: -0.06 }))
      .done(AT_NET),
  cossackHold: () => still(AT_NET, { ...COSSACK, y: 0.4 }),
  cossackScoop: () => {
    const c = cossack(2, true, 1.35);
    return drill()
      .play(low(0, { d: 0.5 }))
      .play({ ...c[0], p: 1, d: 0.6 }, { ...c[0], p: 1, d: 0.24 }, ...c.slice(1))
      .play(low(3, { d: 0.55 }))
      .done(AT_NET);
  },
  cossackReach: () => {
    const c = cossack(2, false, 1.2);
    return drill()
      .play(low(0, { d: 0.4 }))
      .play({ ...c[0], p: 1, d: 0.55 }, ...c.slice(1))
      .play(low(3, { d: 0.36, x: 0.06, y: 0.7, L: plant(-0.34, 0, -10), R: plant(0.4, 0, 14, 16) }))
      .shuffle(-0.1, 0, { p: 3, n: 1, d: 0.26 })
      .done([PADDLE, courtLines({ z: 0.34 }, { x: 0.86, z: -0.75, yaw: 90 })]);
  },
  cossackCone: () => {
    const c = cossack(1, false);
    return drill()
      .play(low(0, { d: 0.36 }))
      .play({ ...c[0], d: 0.42 }, c[1])
      .play(
        low(2, { d: 0.24, x: 0.02, y: 0.72, L: plant(-0.42, 0, -14), R: plant(0.2, 0, 10, 20) }),
      )
      .to({ x: -0.18 })
      .play(low(3, { d: 0.22 }), low(3, { d: 0.44, y: 0.64 }))
      .done([PADDLE, KITCHEN, cones([1.05, 0.4], [-0.18, 0.55])]);
  },
  bandCossack: () => {
    const c = cossack(2, false, 1.25);
    return drill()
      .play(low(0, { d: 0.5 }))
      .play({ ...c[0], p: 1, d: 0.6 }, ...c.slice(1))
      .play(low(3, { d: 0.5 }))
      .done([PADDLE, KITCHEN, postBand([1.65, 0.7, -0.35], 'waist')]);
  },
  bandCossackBurst: () => {
    const c = cossack(2, true, 1.1);
    return drill()
      .play(low(0, { d: 0.44 }))
      .play({ ...c[0], p: 1, d: 0.5 }, { ...c[0], p: 1, d: 0.16, y: 0.41 }, ...c.slice(1))
      .play(low(3, { d: 0.32, y: 0.72, x: -0.05 }))
      .done([PADDLE, KITCHEN, postBand([1.12, 0.7, -0.18], 'waist')]);
  },
};

// ---------------------------------------------------------------------------
// Scorpion
// ---------------------------------------------------------------------------

const scorpions = {
  scorpionDrop: () =>
    drill()
      .play(low(0, { d: 0.4 }))
      .play(...rephase(scorpion([1, 2]), [1, 1, 2, 2]))
      .play(low(3, { d: 0.32, y: 0.72 }))
      .done(AT_NET),
  scorpionHold: () => still(AT_NET, { ...SCORPION_COCK, lean: 14 }),
  scorpionPunch: () => {
    const s = scorpion([1, 2]);
    return drill()
      .play(low(0, { d: 0.4 }))
      .play(...s, { ...s[3], d: 0.2 })
      .play(low(3, { ...SHIELD, d: 0.4 }))
      .done(AT_NET);
  },
  scorpionLeft: () => {
    const s = scorpion([1, 2]);
    return drill()
      .play(low(0, { d: 0.36, y: 0.7 }))
      .play({ ...s[0], y: 0.45, d: 0.26 }, ...s.slice(2))
      .play(low(3, { d: 0.36, y: 0.7 }))
      .done(AT_NET);
  },
  scorpionBand: () =>
    drill(EMPTY_READY)
      .play(low(0, { d: 0.5 }, { ...EMPTY_READY, r: chest(0.2, -0.04, 0.34) }))
      .play(...slower(scorpion([1, 2]).slice(0, 3), 1.15).map((k) => ({ ...k, rk: undefined })))
      .play(low(3, { d: 0.5 }, { ...EMPTY_READY, r: chest(0.2, -0.04, 0.34) }))
      .done([postBand([0.95, 0.14, 0.6], 'r'), KITCHEN]),
};

// ---------------------------------------------------------------------------
// Third shots and the transition zone
// ---------------------------------------------------------------------------

/** Long soft pendulum from the baseline. */
const drop = (p: readonly [Phase, Phase]): Patch[] =>
  chain(
    {
      R: plant(0.22, -0.18, 50),
      L: plant(-0.16, 0.26, 14),
      p: p[0],
      d: 0.44,
      x: 0,
      y: 0.66,
      z: -0.04,
      hip: 24,
      chest: 40,
      lean: 22,
      look: [10, -8],
      r: aim(118, -58, 0.95),
      l: aim(20, -20, 0.8),
      rk: [
        [0.5, -0.6, -0.6],
        [0.2, 0.3, 0.9],
      ],
    },
    {
      p: p[1],
      d: 0.32,
      chest: 14,
      hip: 8,
      z: 0.04,
      r: aim(32, -50, 0.96),
      l: chest(-0.26, -0.1, 0.24),
      rk: [
        [0.8, -0.35, 0.45],
        [0, 0.55, 0.84],
      ],
    },
    {
      p: p[1],
      d: 0.36,
      y: 0.74,
      chest: 0,
      z: 0.08,
      R: plant(0.22, -0.16, 30, 36),
      look: [0, 6],
      r: aim(8, 6, 0.96),
      rk: [
        [0.35, 0.6, 0.72],
        [-0.3, 0.6, 0.7],
      ],
    },
  );
const drive = (o: Parameters<typeof forehand>[0] = {}) =>
  forehand({ stance: 'semi', coil: 0.88, ...o });
/** Paddle low in front with soft hands, then the ball's pace is taken off it. */
const reset = (p: Phase, slow = 1): Patch[] => [
  { ...punch('low', p, 0.24 * slow)[0], y: 0.6 },
  { ...punch('low', p, 0.3 * slow)[0], y: 0.59, r: aim(12, -56, 0.68) },
  { ...punch('low', p, 0.24 * slow)[0], y: 0.6, r: aim(8, -44, 0.78) },
];
const freeze = (p: Phase, d: number): Patch =>
  low(p, { d, y: 0.61, R: plant(0.35, 0, 16), L: plant(-0.35, 0, -16) });
const START_BACK = { z: -0.55 };

const transition = {
  dropAdvance: () =>
    drill()
      .to(START_BACK)
      .ready({ p: 0, d: 0.4 })
      .play(...drop([0, 1]))
      .run(0, 0.05, { p: 2, n: 2, d: 0.3 })
      .split(3)
      .done(AT_NET),
  driveCoil: () =>
    drill()
      .split(0)
      .play(...drive({ p: [1, 2, 2], stance: 'open', finish: 'lasso' }))
      .play(low(3, { d: 0.4 }))
      .done([PADDLE, courtLines({ z: 0.6 })]),
  driveSplit: () =>
    drill()
      .to(START_BACK)
      .play(...drive({ p: [0, 0, 0] }))
      .run(0, 0, { p: 1, n: 2, d: 0.24 })
      .split(2)
      .play(freeze(2, 0.4))
      .run(0, -0.45, { p: 3, n: 2, face: 0, d: 0.26 })
      .done([PADDLE, courtLines({ z: 0.5 })]),
  driveClose: () =>
    drill()
      .to(START_BACK)
      .play(...rephase(drive(), [0, 0, 1, 1, 1]))
      .play(low(1, { ...SHIELD, d: 0.2 }))
      .run(0, 0.05, { p: 2, n: 2, d: 0.22, more: SHIELD })
      .split(3, SHIELD)
      .done(AT_NET, { quickest: 0.072 }),
  driveCrash: () =>
    drill()
      .to(START_BACK)
      .play(...drive({ p: [0, 0, 0], target: -14 }))
      .run(0.1, 0, { p: 1, n: 2, d: 0.22 })
      .split(2, { side: 5 })
      .play(freeze(2, 0.3))
      .run(0, -0.5, { p: 3, n: 2, face: 0, d: 0.28 })
      .done([PADDLE, KITCHEN]),
  bandDrive: () =>
    drill()
      .to({ z: -0.35 })
      .play(...slower(drive({ p: [0, 0, 0] }), 1.1))
      .run(0, 0.15, { p: 1, n: 2, d: 0.3 })
      .split(2)
      .play(freeze(2, 0.36))
      .run(0, -0.3, { p: 3, n: 2, face: 0, d: 0.32 })
      .done([PADDLE, postBand([0, 0.85, -1.7], 'waist')]),
  shakeAndBake: () =>
    drill()
      .to({ z: -0.7 })
      .play(...drive({ p: [0, 0, 0], slow: 0.9 }))
      .run(0, 0.3, { p: 1, n: 4, d: 0.17 })
      .split(2)
      .play(freeze(2, 0.4))
      .run(0, -0.65, { p: 3, n: 3, face: 0, d: 0.24 })
      .done([PADDLE, cones([0.6, 0.45], [-0.6, 0.45], [0.7, -0.85])]),
  transitionReset: () =>
    drill()
      .to({ z: -0.5 })
      .ready({ p: 3, d: 0.24 })
      .run(0, -0.05, { p: 0, n: 2, d: 0.2 })
      .split(1)
      .play(...reset(2))
      .run(0, 0.3, { p: 3, n: 2, d: 0.2 })
      .done([PADDLE, courtLines({ z: 0.75 }), cones([0.65, 0], [-0.65, 0])]),
  returnRun: () =>
    drill()
      .to({ z: -0.75 })
      .play(...drive({ p: [0, 0, 0], finish: 'long' }))
      .run(0, 0.1, { p: 1, n: 3, d: 0.2 })
      .play(chop(2, 1), chop(2, -1), chop(2, 1), chop(2, -1))
      .split(3)
      .done([PADDLE, KITCHEN, cones([0.7, 0.34], [-0.7, 0.34])]),
  freezeHold: () =>
    still([PADDLE, courtLines({ z: 0.75 })], { ...reset(0)[0], y: 0.58, ...stanceWide() }),
  advanceReset: () =>
    drill()
      .to({ z: -0.45 })
      .ready({ p: 3, d: 0.4 })
      .run(0, 0, { p: 0, n: 2, d: 0.32 })
      .split(1)
      .play(...reset(2, 1.4))
      .play(freeze(3, 0.4))
      .done([PADDLE, courtLines({ z: 0.75 })]),
  threeCones: () =>
    drill()
      .to({ z: -0.7 })
      .ready({ p: 3, d: 0.3 })
      .run(0, -0.2, { p: 0, n: 2, d: 0.2 })
      .split(1)
      .play(freeze(2, 0.36))
      .run(0, 0.3, { p: 0, n: 2, d: 0.2 })
      .split(1)
      .play(freeze(2, 0.36))
      .run(0, -0.6, { p: 3, n: 4, face: 0, d: 0.2 })
      .done([PADDLE, cones([0.6, -0.8], [0.6, -0.15], [0.6, 0.4])]),
  adLaneReset: () =>
    drill()
      .to({ x: -0.2, z: -0.45 })
      .ready({ p: 3, d: 0.4 })
      .run(-0.05, 0, { p: 0, n: 2, d: 0.32 })
      .split(1)
      .play(
        { ...punch('low', 2, 0.32)[0], r: chest(-0.12, -0.22, 0.44), rk: LOW_BACKHAND },
        { ...punch('low', 2, 0.4)[0], y: 0.6, r: chest(-0.12, -0.26, 0.33), rk: LOW_BACKHAND },
      )
      .play(freeze(3, 0.44))
      .done([PADDLE, courtLines({ z: 0.75 }, { x: 0.65, z: -0.35, yaw: 90 })]),
  bandReset: () =>
    drill()
      .to({ z: -0.4 })
      .ready({ p: 3, d: 0.34 })
      .run(0, 0.1, { p: 0, n: 2, d: 0.26 })
      .split(1)
      .play(...reset(2, 1.1))
      .run(0, -0.35, { p: 3, n: 2, face: 0, d: 0.32 })
      .done([PADDLE, postBand([0.52, 0.56, 0.92], 'waist')]),
  dumbbellReset: () =>
    drill(EMPTY_READY)
      .to({ z: -0.4 })
      .ready({ p: 3, d: 0.34 })
      .run(0, 0.05, { p: 0, n: 2, d: 0.28 })
      .split(1)
      .play(...reset(2, 1.2))
      .ready({ p: 3, d: 0.36 })
      .done([dumbbells('r', 'up'), courtLines({ z: 0.75 })]),
};
const LOW_BACKHAND: Patch['rk'] = [
  [-0.75, -0.4, 0.5],
  [0, 0.5, 0.86],
];
function stanceWide(): Patch {
  return { R: plant(0.37, 0, 18), L: plant(-0.37, 0, -18) };
}

// ---------------------------------------------------------------------------
// Two-hand backhand rolls
// ---------------------------------------------------------------------------

/** Knees drop the paddle below the ball, then both hands brush up in front. */
const roll = (o: Parameters<typeof twoHandBackhand>[0] = {}): Patch[] =>
  twoHandBackhand({ stance: 'open', coil: 0.5, short: true, y: 0.6, ...o }).map((k, i) => ({
    ...k,
    lean: 20,
    ...(i < 2 && { y: (o.y ?? 0.6) - i * 0.05 }),
  }));
const rolls = {
  rollDink: () =>
    drill()
      .play(low(0, { d: 0.36 }))
      .play(...rephase(roll(), [1, 1, 2, 2, 2]))
      .play(guard(3, 0.3))
      .done(AT_NET),
  pocketHold: () => still(AT_NET, { ...roll()[1], y: 0.54 }),
  wiperRoll: () =>
    drill()
      .play(low(0, { d: 0.5 }))
      .play(...rephase(roll({ slow: 1.45, target: 6 }), [1, 1, 2, 2, 2]))
      .play(low(3, { ...SHIELD, y: 0.62, d: 0.5 }))
      .done(AT_NET),
  pressureRoll: () =>
    drill()
      .to({ x: 0.12, z: -0.24 })
      .play(low(0, { d: 0.4 }))
      .to({ x: 0, z: -0.12 })
      .play(...rephase(roll({ stance: 'semi', coil: 0.72, high: 8 }), [1, 1, 2, 2, 2]))
      .play(guard(3, 0.3))
      .done(AT_NET),
  crossCourtRoll: () =>
    drill()
      .play(low(0, { d: 0.44 }))
      .play(...rephase(roll({ slow: 1.3, target: 24, y: 0.61 }), [1, 1, 2, 2, 2]))
      .play(low(3, { d: 0.44, y: 0.62 }))
      .done(AT_NET),
  bandRoll: () => {
    const [load, slot, contact, up] = roll({ slow: 1.2 });
    const free: Patch = { rk: load.rk, l: onShaft(0.09) };
    return drill(EMPTY_READY)
      .play(low(0, { d: 0.44 }, EMPTY_READY))
      .play({ ...load, ...free, p: 1 }, { ...slot, ...free, p: 1 })
      .play({ ...contact, p: 2 }, { ...up, p: 2, d: 0.2 }, { ...up, p: 2, d: 0.16 })
      .play({ ...slot, p: 3, d: 0.6 })
      .done([postBand([-1.3, 0.16, -0.35], 'both'), KITCHEN]);
  },
};

const lobs = {
  lobRetreat: () =>
    drill()
      .play(low(0, { d: 0.34 }))
      .play({ ...smashCoil(), p: 0, d: 0.32, l: aim(16, 30, 0.9), r: aim(130, -10, 0.7) })
      .play({ ...smashCoil(), p: 1, d: 0.3 })
      .run(0, -0.4, { p: 1, n: 2, d: 0.26, face: 82, lead: 'L', width: 0.15, more: TRACK })
      .play(...scissorSmash([2, 2]))
      .run(0, 0, { p: 3, n: 2, d: 0.24 })
      .done(AT_NET),
  dropStepSmash: () =>
    drill()
      .play(low(0, { d: 0.3 }))
      .play({ ...smashCoil(), p: 0, d: 0.24, l: aim(16, 30, 0.9), r: aim(130, -10, 0.7) })
      .run(0, -0.75, { p: 1, n: 3, d: 0.21, face: 82, lead: 'L', width: 0.15, more: TRACK })
      .play(...scissorSmash([2, 2]))
      .run(0, 0, { p: 3, n: 3, d: 0.2 })
      .split(3)
      .done(AT_NET),
  courtBox: () =>
    drill()
      .to({ x: 0.45, z: -0.45 })
      .ready({ p: 3, d: 0.24 })
      .run(0.45, 0.45, { p: 0, n: 3, d: 0.19 })
      .shuffle(-0.45, 0.45, { p: 1, n: 3, d: 0.18 })
      .run(-0.45, -0.45, { p: 2, n: 3, d: 0.21, face: 60, more: { look: [-50, 24] } })
      .ready({ p: 2, d: 0.24 })
      .shuffle(0.3, -0.45, { p: 3, n: 3, d: 0.18 })
      .done([PADDLE, cones([0.95, 0.75], [-0.95, 0.75], [-0.95, -0.75], [0.95, -0.75])]),
};
/** Free hand tracking the lob, paddle cocked, from a side-on heading. */
const TRACK: Patch = {
  look: [-78, 48],
  l: aim(-70, 62, 0.96),
  r: joints(80, -8, 18, 68),
  rk: [
    [-0.48, 0.85, -0.2],
    [-0.9, 0, 0.4],
  ],
};

export const PICKLEBALL = {
  ...outside,
  ...ernes,
  ...hands,
  ...dinks,
  ...cossacks,
  ...scorpions,
  ...transition,
  ...rolls,
  ...lobs,
} satisfies Record<string, () => Script>;
