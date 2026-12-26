import {
  Drill,
  EMPTY_READY,
  RACKET_READY,
  ready,
  still,
  type Carry,
} from '@/reboot/workout/studio3d/animations/racket/court';
import {
  cones,
  courtLines,
  dumbbells,
  postBand,
  racket,
} from '@/reboot/workout/studio3d/animations/racket/props';
import {
  aim,
  chest,
  joints,
  leg,
  plant,
  type Patch,
  type Phase,
  type Prop,
  type Script,
} from '@/reboot/workout/studio3d/animations/racket/scriptKit';
import {
  backhandVolley,
  forehand,
  forehandVolley,
  oneHandBackhand,
  rephase,
  scissorSmash,
  serve,
  sliceBackhand,
  smashCoil,
  trophyPose,
  twoHandBackhand,
  wingFinish,
} from '@/reboot/workout/studio3d/animations/racket/strokes';

const RACKET = racket('tennisRacket');
/** Baseline just inside the court from the player. */
const BASELINE = courtLines({ z: 0.66 });
const COURT: Prop[] = [RACKET, BASELINE];

const drill = (carry: Carry = RACKET_READY) => new Drill(carry);
const READY = (p: Phase, more: Patch = {}) => ready(RACKET_READY, { p, d: 0.34, ...more });
const EMPTY = (p: Phase, more: Patch = {}) => ready(EMPTY_READY, { p, d: 0.34, ...more });

/** A resisted stroke: the band is in the hitting hand, or in both, instead of a racket. */
const bandStroke = ([load, slot, contact]: Patch[], reach: Patch, band: Prop): Script =>
  new Drill(EMPTY_READY)
    .play(
      { ...load, p: 0, d: 0.5 },
      { ...slot, p: 1 },
      { ...contact, p: 2 },
      { ...contact, ...reach, p: 2, d: 0.2 },
      { ...contact, ...reach, p: 2, d: 0.2 },
      { ...slot, p: 3, d: 0.7 },
    )
    .done([band]);
/** The pull ends in front of the chest, so the band stays clear of the body. */
const FOREHAND_REACH: Patch = { chest: -8, r: aim(14, 10, 0.94) };
const BACKHAND_REACH: Patch = { chest: -14, r: chest(0, 0.02, 0.44) };

// ---------------------------------------------------------------------------
// Groundstrokes
// ---------------------------------------------------------------------------

const forehands = {
  splitForehand: () =>
    drill()
      .ready()
      .split(0)
      .play(...forehand({ p: [1, 2, 2] }))
      .ready({ d: 0.4 })
      .done(COURT),
  highForehand: () =>
    drill()
      .ready()
      .split(0, {}, 0.1)
      .play(...forehand({ p: [1, 2, 3], high: 30, hop: 0.12, finish: 'long' }))
      .ready({ d: 0.36 })
      .done(COURT),
  forehandCoilHold: () => still(COURT, { ...forehand({ coil: 1.04 })[0], y: 0.64 }),
  wiperShadow: () =>
    drill()
      .play(...rephase(forehand({ slow: 1.45 }), [0, 1, 2, 2, 2]))
      .ready({ d: 0.6 })
      .done(COURT),
  hipFirstWhip: () =>
    drill()
      .ready({ d: 0.2 })
      .to({ x: 0.2 })
      .play(...rephase(forehand({ slow: 0.88, coil: 1.1, hop: 0.05, y: 0.66 }), [0, 1, 2, 2, 2]))
      .to({ x: 0 })
      .ready({ d: 0.36 })
      .done(COURT),
  crossCourtWhip: () =>
    drill()
      .ready({ d: 0.2 })
      .to({ x: 0.2 })
      .play(...rephase(forehand({ target: -22, finish: 'lasso' }), [0, 1, 2, 2, 2]))
      .to({ x: 0 })
      .ready({ d: 0.4 })
      .done(COURT),
  bandForehand: () =>
    bandStroke(forehand({ slow: 1.2 }), FOREHAND_REACH, postBand([1.35, 0.95, -0.95], 'r')),
  runAround: () =>
    drill()
      .ready()
      .split(0)
      .shuffle(-0.55, -0.05, { p: 1, n: 2 })
      .play(...forehand({ stance: 'semi', target: 26, p: [1, 2, 2] }))
      .shuffle(0, 0, { p: 3, n: 2 })
      .done(COURT),
  insideIn: () => {
    const f = forehand({ stance: 'semi', p: [1, 2, 3], finish: 'long' });
    return drill()
      .ready()
      .split(0)
      .play(f[0], { ...f[0], d: 0.34 }, ...f.slice(1), { ...f[4], d: 0.5 })
      .ready({ d: 0.36 })
      .done(COURT, { quickest: 0.066 });
  },
  approachHop: () =>
    drill()
      .ready({ d: 0.24 })
      .run(0, 0.55, { p: 0, n: 2 })
      .play(...forehand({ stance: 'semi', hop: 0.1, p: [1, 2, 2] }))
      .run(0, 0.95, { p: 3, n: 1 })
      .split(3)
      .done([RACKET, courtLines({ z: 0.35 })], { quickest: 0.066 }),
  contactHold: () => still(COURT, forehand({ stance: 'semi' })[2]),
  stepIn: () =>
    drill()
      .play(...rephase(forehand({ stance: 'semi', slow: 1.4, finish: 'long' }), [0, 1, 2, 2, 2]))
      .ready({ d: 0.55 })
      .done(COURT),
  insideOut: () =>
    drill()
      .ready({ d: 0.24 })
      .shuffle(-0.45, 0, { p: 0, n: 1 })
      .play(
        ...rephase(
          forehand({ stance: 'semi', target: 28, finish: 'long', slow: 0.95 }),
          [0, 1, 2, 2, 2],
        ),
      )
      .crossover(0.2, 0, { p: 3 })
      .done(COURT, { quickest: 0.069 }),
  insideInRip: () => {
    const f = rephase(forehand({ stance: 'closed', slow: 0.95 }), [0, 1, 2, 2, 2]);
    return drill()
      .ready({ d: 0.24 })
      .play(f[0], { ...f[0], d: 0.4 }, ...f.slice(1))
      .ready({ d: 0.44 })
      .done(COURT);
  },
  deuceInsideOut: () =>
    drill()
      .ready({ d: 0.24 })
      .play(...rephase(forehand({ stance: 'semi', target: 26, hop: 0.04 }), [0, 1, 2, 2, 2]))
      .shuffle(0.42, 0, { p: 3, n: 2 })
      .done(COURT),
  bandStepIn: () =>
    bandStroke(
      forehand({ stance: 'semi', slow: 1.2 }),
      FOREHAND_REACH,
      postBand([1.1, 0.35, -1.25], 'r'),
    ),
} satisfies Record<string, () => Script>;

const WIDE_BRAKE = forehand({ stance: 'wide', finish: 'lasso' });
const BRAKE: Patch = {
  ...WIDE_BRAKE[0],
  rk: undefined,
  chest: 8,
  hip: 6,
  side: -12,
  lean: 22,
  look: [0, 0],
  r: chest(0.24, -0.2, 0.26),
  l: chest(-0.22, -0.14, 0.3),
};
const mogul = {
  wideForehand: () =>
    drill()
      .ready()
      .split(0)
      .run(0.5, 0, { p: 1, n: 2, lead: 'R' })
      .play(...forehand({ stance: 'wide', finish: 'lasso', p: [1, 2, 2] }))
      .crossover(-0.4, 0, { p: 3 })
      .done(COURT),
  brakeHold: () => still([BASELINE], { ...BRAKE, y: 0.56 }),
  lassoRescue: () =>
    drill()
      .ready({ d: 0.24 })
      .run(0.6, 0, { p: 0, lead: 'R', n: 3, d: 0.2 })
      .play(
        ...rephase(
          forehand({ stance: 'wide', finish: 'lasso', y: 0.54, high: 10 }),
          [1, 2, 2, 2, 2],
        ),
      )
      .crossover(-0.4, 0, { p: 3, d: 0.22 })
      .done(COURT, { quickest: 0.066 }),
  coneBrake: () =>
    drill(EMPTY_READY)
      .ready({ d: 0.24 })
      .run(0.65, 0, { p: 0, lead: 'R', n: 3, d: 0.2 })
      .play({ ...BRAKE, p: 1, d: 0.26, y: 0.54 }, { ...BRAKE, p: 1, d: 0.2, y: 0.52 })
      .crossover(-0.4, 0, { p: 2, d: 0.22 })
      .ready({ p: 3, d: 0.3 })
      .done([cones([1.45, 0], [-0.4, 0.55]), BASELINE]),
  bandCorner: () =>
    drill()
      .ready({ d: 0.3 })
      .run(0.45, 0, { p: 0, lead: 'R', n: 2 })
      .play(...rephase(forehand({ stance: 'wide', finish: 'lasso', slow: 1.1 }), [1, 2, 2, 2, 2]))
      .crossover(-0.35, 0, { p: 3, d: 0.34 })
      .done([RACKET, postBand([1.75, 0.85, -0.35], 'waist')], { quickest: 0.07 }),
} satisfies Record<string, () => Script>;

const backhands = {
  oneHandSplit: () =>
    drill()
      .ready()
      .split(0)
      .play(...rephase(oneHandBackhand(), [1, 2, 2, 3]))
      .ready({ d: 0.4 })
      .done(COURT),
  wingHold: () => still(COURT, wingFinish),
  oneHandWhip: () =>
    drill()
      .play(...rephase(oneHandBackhand([0, 2, 3], 1.35), [0, 1, 2, 3]))
      .play({ ...wingFinish, d: 0.3 })
      .ready({ d: 0.6 })
      .done(COURT),
  oneHandDrive: () =>
    drill()
      .ready({ d: 0.3 })
      .play(...rephase(oneHandBackhand([0, 2, 3], 1.1), [0, 1, 2, 3]))
      .play({ ...wingFinish, d: 0.55 })
      .done(COURT),
  stepInBackhand: () =>
    drill()
      .ready({ p: 0, d: 0.4 })
      .play(...twoHandBackhand())
      .done(COURT),
  returnBackhand: () =>
    drill()
      .ready({ p: 0, y: 0.62, lean: 28 })
      .play(
        ...twoHandBackhand({ stance: 'open', coil: 0.62, short: true, slow: 0.85, p: [1, 2, 2] }),
      )
      .split(3)
      .done(COURT),
  jumpBackhand: () =>
    drill()
      .play(
        ...rephase(
          twoHandBackhand({ stance: 'open', high: 40, hop: 0.17, y: 0.66 }),
          [0, 1, 2, 2, 3],
        ),
      )
      .ready({ d: 0.4 })
      .done(COURT),
  downTheLine: () => {
    const bh = rephase(twoHandBackhand({ target: 14, slow: 1.1, high: 6 }), [0, 1, 2, 2, 2]);
    const finish = bh[bh.length - 1];
    bh[bh.length - 1] = {
      ...finish,
      r: chest(0.12, 0.16, 0.33),
      rk: [
        [0.44, 0.56, -0.7],
        [0.6, 0.2, 0.7],
      ],
    };
    return drill()
      .play(...bh)
      .ready({ d: 0.45 })
      .done(COURT);
  },
  braceHold: () => still(COURT, twoHandBackhand()[2]),
  splitStepIn: () =>
    drill()
      .split(0)
      .play(...twoHandBackhand({ slow: 1.3 }))
      .ready({ d: 0.5 })
      .done(COURT),
  redirect: () =>
    drill()
      .split(0, { y: 0.64 }, 0.035)
      .play(...twoHandBackhand({ stance: 'semi', coil: 0.7, short: true, slow: 0.8, p: [1, 2, 2] }))
      .ready({ d: 0.36 })
      .done(COURT),
  risingBall: () =>
    drill()
      .split(0, {}, 0.1)
      .to({ z: 0.16 })
      .play(...twoHandBackhand({ high: 34, hop: 0.05, slow: 0.9, p: [1, 2, 2] }))
      .to({ z: 0 })
      .ready({ d: 0.4 })
      .done(COURT),
  splitBackhand: () =>
    drill()
      .ready({ d: 0.24 })
      .split(0)
      .play(...twoHandBackhand())
      .ready({ d: 0.4 })
      .done(COURT),
  bandBackhand: () =>
    bandStroke(
      twoHandBackhand({ slow: 1.2 }),
      BACKHAND_REACH,
      postBand([-1.08, 0.56, -0.45], 'both'),
    ),
} satisfies Record<string, () => Script>;

const SLICE_HOLD = sliceBackhand({ deep: 1 })[2];
const slices = {
  sliceLunge: () =>
    drill()
      .play(...sliceBackhand({ deep: 0.85 }))
      .ready({ d: 0.5 })
      .done(COURT),
  sliceHold: () => still(COURT, SLICE_HOLD),
  knifeSlice: () =>
    drill()
      .ready({ p: 3, d: 0.3 })
      .play(...sliceBackhand({ deep: 0.5, slow: 1.35 }))
      .ready({ d: 0.55 })
      .done(COURT),
  deepSlice: () => {
    const s = sliceBackhand({ deep: 1, slow: 1.2 });
    return drill()
      .ready({ d: 0.3 })
      .play(...s, { ...s[2], d: 0.35 })
      .ready({ d: 0.55 })
      .done(COURT);
  },
  coneRescue: () =>
    drill()
      .ready({ d: 0.3 })
      .run(-0.35, 0.45, { p: 0, n: 3, d: 0.2 })
      .play(
        ...sliceBackhand({ deep: 1, slow: 0.8 })
          .slice(1)
          .map((k, i) => ({ ...k, p: (i + 1) as Phase })),
      )
      .play({ ...SLICE_HOLD, p: 2, d: 0.3 })
      .run(0, 0, { p: 3, n: 2, face: 0 })
      .done([RACKET, cones([-0.85, 1.1], [0.55, 0.3])]),
} satisfies Record<string, () => Script>;

// ---------------------------------------------------------------------------
// Serve and overhead
// ---------------------------------------------------------------------------

const serves = {
  firstServe: () =>
    drill()
      .play(...serve({ hop: 0.17 }))
      .done(COURT),
  kickServe: () =>
    drill()
      .play(...serve({ feet: 'platform', kick: true, hop: 0.06 }))
      .done(COURT),
  trophyHold: () => still(COURT, trophyPose('pinpoint', 0.66)),
  serveArabesque: () =>
    drill()
      .play(...serve({ arabesque: true, slow: 1.2, hop: 0.12, stick: 0.3 }))
      .done(COURT),
  maxServe: () => {
    const [, , load, dip, ...rest] = serve({ hop: 0.25, arabesque: true, stick: 0.9 });
    return drill()
      .play(
        { ...serve()[0], p: 3, d: 0.4 },
        { ...load, p: 0 },
        { ...dip, y: 0.62, p: 0, d: 0.2 },
        ...rephase(rest, [1, 2, 2, 3, 3]),
      )
      .done(COURT);
  },
  bandServe: () => {
    const keys = rephase(serve({ hop: 0.05, slow: 1.2 }), [0, 0, 1, 1, 2, 2, 3, 3, 3]);
    return drill(EMPTY_READY)
      .play(
        ...keys.map((k, i) => ({
          ...k,
          // Lands with the hand beside the front hip, clear of the band.
          ...(i > 6 && { chest: -10, r: chest(0.26, -0.24, 0.32) }),
          rk: undefined,
          l: k.l!.kind === 'shaft' ? chest(-0.18, -0.12, 0.3) : k.l,
        })),
      )
      .done([postBand([1.1, 0.16, -0.35], 'r')]);
  },
} satisfies Record<string, () => Script>;

/** The trophy arm and racket, given from a side-on heading. */
const TROPHY_ARM = joints(80, -8, 18, 68);
const TROPHY_RACKET: Patch['rk'] = [
  [-0.48, 0.85, -0.2],
  [-0.9, 0, 0.4],
];

/** Turned side-on, racket on its way up. */
const TURN: Patch = {
  ...smashCoil(),
  y: 0.76,
  chest: 74,
  lean: 0,
  look: [4, 40],
  l: aim(20, 20, 0.86),
  r: aim(130, -20, 0.7),
};
const smashes = {
  scissor: () =>
    drill()
      .ready({ d: 0.36 })
      .play({ ...TURN, p: 0, d: 0.3 }, smashCoil({ d: 0.36 }))
      .play(...scissorSmash([2, 3]))
      .done([RACKET]),
  trackHold: () => still([RACKET], smashCoil({ y: 0.76 })),
  retreatSmash: () =>
    drill()
      .ready({ d: 0.36 })
      .play({ ...TURN, p: 0, d: 0.28 })
      .run(0, -0.7, {
        p: 1,
        n: 3,
        d: 0.23,
        face: 82,
        lead: 'L',
        more: { look: [-78, 48], l: aim(-70, 62, 0.96), r: TROPHY_ARM, rk: TROPHY_RACKET },
      })
      .play(...scissorSmash([2, 2]))
      .run(0, 0, { p: 3, n: 2 })
      .done([RACKET, courtLines({ z: 0.45 })]),
  bandRetreat: () =>
    drill()
      .ready({ d: 0.36 })
      .play({ ...TURN, p: 0, d: 0.3 })
      .run(0, -0.45, {
        p: 1,
        n: 2,
        d: 0.32,
        face: 82,
        lead: 'L',
        more: { look: [-78, 48], l: aim(-70, 62, 0.96), r: TROPHY_ARM, rk: TROPHY_RACKET },
      })
      .play(...scissorSmash([2, 3]))
      .done([RACKET, postBand([0.45, 0.85, 0.88], 'waist')]),
} satisfies Record<string, () => Script>;
// ---------------------------------------------------------------------------
// Net play
// ---------------------------------------------------------------------------

const SERVICE_LINE = courtLines({ z: 0.05 }, { x: -0.9, z: 0.6, yaw: 90 });
const volleys = {
  poach: () =>
    drill()
      .ready({ d: 0.3 })
      .split(0)
      .run(0.5, 0.5, { p: 1, n: 2, lead: 'R', d: 0.22 })
      .play(...forehandVolley({ p: [2, 2] }))
      .ready({ d: 0.36 })
      .done([RACKET, courtLines({ x: 0, z: 0.3, yaw: 90 })]),
  shoestring: () =>
    drill()
      .ready({ d: 0.3 })
      .split(0)
      .play(...rephase(forehandVolley({ low: true, y: 0.46 }), [1, 1, 2]))
      .run(0.1, 0.55, { p: 3, n: 1, lead: 'R' })
      .ready({ d: 0.3 })
      .done([RACKET, SERVICE_LINE]),
  lowVolleyHold: () => still([RACKET, SERVICE_LINE], forehandVolley({ low: true })[2]),
  approachForehand: () =>
    drill()
      .ready({ d: 0.3 })
      .run(0, 0.6, { p: 0, n: 2 })
      .split(1)
      .play(...forehandVolley({ low: true, p: [2, 2] }))
      .ready({ d: 0.4 })
      .done([RACKET, courtLines({ z: 0.45 })]),
  approachBackhand: () =>
    drill()
      .ready({ d: 0.3 })
      .run(0, 0.6, { p: 0, n: 2 })
      .split(1)
      .play(...backhandVolley({ low: true, p: [2, 2] }))
      .ready({ d: 0.4 })
      .done([RACKET, courtLines({ z: 0.45 })]),
  coneDig: () => {
    const dig = forehandVolley({ low: true, y: 0.44, p: [2, 2] });
    return drill()
      .ready({ d: 0.3 })
      .run(0, 0.75, { p: 0, n: 3, d: 0.2 })
      .split(1)
      .play(...dig, { ...dig[2], d: 0.4 })
      .run(0, 0.3, { p: 3, n: 2, face: 0 })
      .done([RACKET, cones([0.6, 0.75], [-0.6, 0.75])]);
  },
  bandApproach: () =>
    drill()
      .ready({ d: 0.36 })
      .run(0, 0.45, { p: 0, n: 2, d: 0.34 })
      .split(1)
      .play(...forehandVolley({ p: [2, 2] }))
      .run(0, 0, { p: 3, n: 2, face: 0, d: 0.3 })
      .done([RACKET, postBand([0, 0.85, -1.5], 'waist')]),
  dumbbellVolley: () => {
    const v = forehandVolley({ low: true, y: 0.55, p: [2, 2] });
    return drill(EMPTY_READY)
      .ready({ d: 0.4 })
      .run(0, 0.4, { p: 0, n: 2, d: 0.32 })
      .split(1)
      .play(...v.map((k) => ({ ...k, d: k.d! * 1.4 })), { ...v[2], d: 0.4 })
      .ready({ d: 0.5 })
      .done([dumbbells('r', 'up')]);
  },
} satisfies Record<string, () => Script>;

// ---------------------------------------------------------------------------
// Court movement
// ---------------------------------------------------------------------------

/** Low outside-leg reach at a cone, `s` 1 to the right. */
export const reachDown = (s: 1 | -1, more: Patch = {}): Patch => {
  const [near, far] = s > 0 ? (['R', 'L'] as const) : (['L', 'R'] as const);
  return {
    p: 2,
    d: 0.28,
    x: 0.16 * s,
    y: 0.54,
    z: 0,
    hip: 12 * s,
    chest: 10 * s,
    lean: 34,
    side: 10 * s,
    arch: 0,
    look: [24 * s, -24],
    [near]: plant(0.44 * s, 0.12, 30 * s),
    [far]: plant(-0.3 * s, -0.14, 6 * s, 34),
    r: s > 0 ? aim(38, -52, 0.95) : chest(0.24, -0.12, 0.12),
    l: s > 0 ? chest(-0.24, -0.12, 0.12) : aim(-38, -52, 0.95),
    ...more,
  };
};
/** Shoulder turn with the racket up, straight out of the split-step. */
const UNIT_TURN: Patch = {
  ...forehand()[0],
  y: 0.72,
  hip: 48,
  chest: 84,
  R: plant(0.32, -0.02, 62),
  L: plant(-0.26, 0.08, 36, 24),
};
const BACK_TURN: Patch = {
  ...twoHandBackhand({ stance: 'open' })[0],
  L: plant(-0.32, -0.02, -62),
  R: plant(0.26, 0.08, -36, 24),
};
const BURST = { p: 2, d: 0.22 } as const;

const hop = (p: Phase, x: number, z: number): Patch[] => [
  EMPTY(p, {
    d: 0.15,
    x: x / 2,
    z: z / 2 - 0.03,
    y: 0.87,
    lean: 10,
    R: plant(0.14 + x / 2, z / 2, 6, 36, 0.07),
    L: plant(-0.14 + x / 2, z / 2, -6, 36, 0.07),
  }),
  EMPTY(p, {
    d: 0.15,
    x,
    z: z - 0.05,
    y: 0.76,
    R: plant(0.2 + x, z, 8, 14),
    L: plant(-0.2 + x, z, -8, 14),
  }),
];
/** Hop out to a point and straight back to a wide split. */
const outAndBack = (p: Phase, x: number, z: number): Patch[] => [
  ...hop(p, x, z),
  EMPTY(p, {
    d: 0.15,
    x: x / 2,
    z: z / 2 - 0.03,
    y: 0.87,
    lean: 10,
    R: plant(0.18 + x / 2, z / 2, 6, 36, 0.07),
    L: plant(-0.18 + x / 2, z / 2, -6, 36, 0.07),
  }),
  EMPTY(p, { d: 0.18, y: 0.7, R: plant(0.29, 0, 12, 10), L: plant(-0.29, 0, -12, 10) }),
];

const footwork = {
  dropShot: () =>
    drill()
      .ready({ d: 0.3 })
      .split(0)
      .run(0.35, 1.05, { p: 1, n: 4, d: 0.19 })
      .play(
        { ...forehandVolley({ low: true, y: 0.44 })[1], p: 2, d: 0.24 },
        { ...forehandVolley({ low: true, y: 0.46 })[2], p: 2, d: 0.2, r: aim(24, -24, 0.94) },
      )
      .shuffle(-0.35, 1.05, { p: 3, n: 2 })
      .done([RACKET, cones([0.85, 1.35], [-0.6, 0])]),
  spider: () => {
    const d = drill(EMPTY_READY).ready({ d: 0.24 });
    const corner = (s: 1 | -1, z: number) =>
      d
        .to({ x: 0, z: 0, h: 0 })
        .split(0)
        .run(0.55 * s, z, { p: 1, n: 2, lead: s > 0 ? 'L' : 'R', d: 0.21 })
        .play(reachDown(s, { hip: z < 0 ? 70 * s : 12 * s, chest: z < 0 ? 60 * s : 10 * s }))
        .run(0, 0, { p: 3, n: 2, face: 0, d: 0.22 });
    corner(1, 0.5);
    corner(-1, 0.5);
    return d.done([cones([1.15, 0.75], [-1.15, 0.75], [1.15, -0.5], [-1.15, -0.5], [0, 1.1])]);
  },
  sideShuttle: () =>
    drill(EMPTY_READY)
      .to({ x: 0.6 })
      .play({ ...reachDown(1), p: 0, d: 0.3 })
      .shuffle(-0.6, 0, { p: 1, n: 3, d: 0.2 })
      .play({ ...reachDown(-1), p: 2 })
      .shuffle(0.45, 0, { p: 3, n: 3, d: 0.2 })
      .done([cones([1.35, 0.12], [-1.35, 0.12]), BASELINE]),
  fourCorners: () =>
    drill(EMPTY_READY)
      .to({ x: 0, z: -0.4 })
      .ready({ d: 0.24 })
      .run(0.5, 0.45, { p: 0, n: 3, d: 0.2, lead: 'L' })
      .play({ ...reachDown(1, { y: 0.5 }), p: 1, d: 0.3 })
      .run(-0.45, -0.45, { p: 2, n: 4, face: 0, d: 0.2 })
      .play({ ...reachDown(-1, { hip: -40, chest: -30, lean: 24 }), p: 3, d: 0.3 })
      .done([cones([1.05, 0.75], [-1.05, 0.75], [1.05, -0.45], [-1.05, -0.45])]),
  figureEight: () =>
    drill()
      .to({ x: 0.35, z: -0.4 })
      .ready({ d: 0.24 })
      .run(-0.4, 0.4, { p: 0, n: 3, d: 0.2 })
      .play({ ...backhandVolley({ low: true })[1], p: 1, d: 0.28 })
      .run(0.35, -0.4, { p: 2, n: 3, face: 0, d: 0.21 })
      .play({ ...forehand({ stance: 'wide' })[0], p: 3, d: 0.3 })
      .run(0.4, 0.4, { p: 0, n: 2, d: 0.22 })
      .play({ ...forehandVolley({ low: true })[1], p: 1, d: 0.28 })
      .run(-0.35, -0.4, { p: 2, n: 3, face: 0, d: 0.21 })
      .play({ ...twoHandBackhand({ stance: 'open', y: 0.6 })[0], p: 3, d: 0.3 })
      .done([RACKET], { quickest: 0.05 }),
  compass: () =>
    drill(EMPTY_READY)
      .play(EMPTY(0, { R: plant(0.29, 0, 12, 10), L: plant(-0.29, 0, -12, 10), y: 0.7 }))
      .play(...outAndBack(1, 0, 0.34), ...outAndBack(1, 0, -0.34))
      .play(EMPTY(2, { R: plant(0.29, 0, 12, 10), L: plant(-0.29, 0, -12, 10), y: 0.68, d: 0.2 }))
      .play(...outAndBack(3, 0.34, 0), ...outAndBack(3, -0.34, 0))
      .done([courtLines({}, { yaw: 90 })]),
  splitHold: () =>
    still(
      COURT,
      READY(0, { y: 0.63, lean: 24, R: plant(0.36, 0, 16, 14), L: plant(-0.36, 0, -16, 14) }),
    ),
  splitTurn: () =>
    drill()
      .ready({ d: 0.4 })
      .play(
        READY(0, {
          d: 0.3,
          y: 0.94,
          lean: 8,
          R: plant(0.18, 0, 8, 40, 0.13),
          L: plant(-0.18, 0, -8, 40, 0.13),
        }),
        READY(1, { d: 0.24, y: 0.65, R: plant(0.32, 0, 18, 12), L: plant(-0.32, 0, -14, 12) }),
        { ...UNIT_TURN, p: 2, d: 0.24 },
        { ...UNIT_TURN, p: 2, d: 0.4 },
      )
      .done(COURT),
  crossoverBurst: () =>
    drill(EMPTY_READY)
      .ready({ d: 0.3 })
      .play(
        EMPTY(0, {
          d: 0.24,
          y: 0.9,
          lean: 8,
          R: plant(0.18, 0, 8, 38, 0.1),
          L: plant(-0.18, 0, -8, 38, 0.1),
        }),
        EMPTY(1, { d: 0.2, y: 0.65, R: plant(0.31, 0, 24, 10), L: plant(-0.31, 0, -8, 12) }),
      )
      .crossover(0.9, 0, { ...BURST })
      .shuffle(0.3, 0, { p: 3, n: 2 })
      .done([cones([1.5, 0.1], [0, 0.5]), BASELINE]),
  adLaunch: () =>
    drill()
      .ready({ d: 0.3 })
      .play(
        READY(0, {
          d: 0.24,
          y: 0.9,
          lean: 8,
          R: plant(0.18, 0, 8, 38, 0.1),
          L: plant(-0.18, 0, -8, 38, 0.1),
        }),
        READY(1, { d: 0.2, y: 0.65, R: plant(0.31, 0, 8, 12), L: plant(-0.31, 0, -24, 10) }),
      )
      .crossover(-0.7, 0, { ...BURST })
      .play({ ...BACK_TURN, p: 2, d: 0.26 })
      .shuffle(-0.15, 0, { p: 3, n: 2 })
      .done(COURT),
  returnSplit: () => {
    const wide = { R: plant(0.38, 0.05, 16, 8), L: plant(-0.38, 0.05, -16, 8) };
    const turn = forehand({ coil: 0.6 })[0];
    return drill()
      .play(
        READY(3, { y: 0.62, lean: 30, d: 0.36 }),
        READY(0, {
          d: 0.18,
          y: 0.68,
          lean: 26,
          R: plant(0.28, 0.02, 12, 26, 0.035),
          L: plant(-0.28, 0.02, -12, 26, 0.035),
        }),
        READY(1, { d: 0.16, y: 0.59, lean: 28, ...wide }),
        { ...turn, p: 2, d: 0.2, y: 0.62, R: plant(0.38, 0.05, 46), L: plant(-0.36, 0.05, 6, 12) },
        { ...forehand({ coil: 0.6 })[2], p: 2, d: 0.2, y: 0.64, L: plant(-0.36, 0.05, 6) },
      )
      .done(COURT);
  },
  bandBurst: () =>
    drill()
      .ready({ d: 0.36 })
      .split(0)
      .ready({ p: 1, d: 0.14, y: 0.66, R: plant(0.31, 0, 26, 8), L: plant(-0.31, 0, -8, 18) })
      .crossover(0.75, 0, { p: 2, d: 0.32 })
      .shuffle(0, 0, { p: 3, n: 2, d: 0.28 })
      .done([RACKET, postBand([-0.92, 0.85, -0.1], 'waist')]),
  dumbbellBurst: () =>
    drill(EMPTY_READY)
      .ready({ d: 0.36 })
      .split(0, {}, 0.09)
      .ready({ p: 1, d: 0.14, y: 0.66, R: plant(0.31, 0, 26, 8), L: plant(-0.31, 0, -8, 18) })
      .play({ ...UNIT_TURN, p: 2, d: 0.24, r: aim(120, -14, 0.74) })
      .run(0.65, 0, { p: 2, n: 2, lead: 'L', d: 0.24, more: { r: chest(0.24, -0.1, 0.24) } })
      .shuffle(0.1, 0, { p: 3, n: 2 })
      .done([dumbbells('r', 'up')]),
} satisfies Record<string, () => Script>;

/** Down off both tiptoes on to one leg. */
export const oneLegStick = (more: Patch = {}): Patch => ({
  x: -0.04,
  y: 0.66,
  z: -0.1,
  hip: 0,
  chest: 0,
  lean: 32,
  side: -2,
  arch: 0,
  look: [0, -6],
  L: plant(-0.04, 0.02, -4),
  R: leg([10, -50], [178, -14], 'ankle'),
  r: aim(150, -46, 0.9),
  l: aim(-150, -46, 0.9),
  ...more,
});

export const TENNIS = {
  ...forehands,
  ...mogul,
  ...backhands,
  ...slices,
  ...serves,
  ...smashes,
  ...volleys,
  ...footwork,
};
