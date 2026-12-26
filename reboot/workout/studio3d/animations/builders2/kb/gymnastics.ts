import { applyThumbGrip } from '@/reboot/workout/studio3d/poseHelpers';
import { sign, vec, type Side } from '@/reboot/workout/studio3d/animations/builders/core/kit';
import {
  at,
  bent,
  on,
  type FootKey,
  type Frame,
  type HandKey,
  type Key,
  type Move,
  type V3,
} from '@/reboot/workout/studio3d/animations/builders2/kb/reel';
import {
  both,
  line,
  onBars,
  onHands,
  rest,
  ringBand,
  rings,
  still,
  straddle,
  tucked,
  type Rest,
  type Stop,
} from '@/reboot/workout/studio3d/animations/builders2/kb/support';
import { GUARD, SQUARE, kneeDown } from '@/reboot/workout/studio3d/animations/builders2/kb/poses';

/** Candlesticks, dragon flags, human flags, handstands, parallette and ring skills. */

const mat = (f: Frame) => {
  f.eq.floorMat.visible = true;
};
const hold = (keys: Key[], gear?: Move['gear'], loop = 4.5): Move => ({
  loop,
  isHold: true,
  keys,
  gear,
});

// Upside down on the shoulders -------------------------------------------------

/**
 * Lying or standing on the upper back: `rise` 0 has the body flat along the floor, 90 the hips
 * straight above the shoulders.
 */
function onShoulders(rise: number, y: number, legs: Partial<Key>, round = 0): Partial<Key> {
  const spine = (share: number) => {
    const a = ((-90 - rise + round * share) * Math.PI) / 180;
    return [Math.cos(a), Math.sin(a)];
  };
  const [low, high] = [spine(-0.5), spine(0.5)];
  return {
    lean: -90 - rise,
    round,
    chin: rise - round * 0.5 + 7,
    hips: [0, y - 0.22 * (low[0] + high[0]), -0.3 - 0.22 * (low[1] + high[1])],
    ...legs,
  };
}
const FLOOR_Y = 0.125;
const pressing = (z = 0.16): Partial<Key> => ({
  L: at(0.27, 0.05, z, { flat: [0.1, 0, 1], pole: [1, 0.1, -0.1] }),
  R: at(-0.27, 0.05, z, { flat: [-0.1, 0, 1], pole: [1, 0.1, -0.1] }),
});
const CANDLE = onShoulders(84, FLOOR_Y, line({}, 2), 4);
const HOLLOW: Partial<Key> = {
  lean: -76,
  round: 20,
  chin: 14,
  hips: [0, 0.125, 0.06],
  ...line({}, 24),
  L: at(0.27, 0.13, 0.06, { pole: [1, 0.1, -0.1] }),
  R: at(-0.27, 0.13, 0.06, { pole: [1, 0.1, -0.1] }),
};

const BENCH_Y = 0.54;
const behindHead = (side: 1 | -1): HandKey =>
  at(side * 0.155, 0.42, -0.57, { pole: [0.6, 0.1, 0.9] });
const BENCH_GRIP: Partial<Key> = { L: behindHead(1), R: behindHead(-1) };
const bench = (f: Frame) => {
  f.eq.flatBench.visible = true;
  f.eq.floorMat.visible = false;
  f.pose.handGripAxisL = vec(0, 0, 1);
  f.pose.handGripAxisR = vec(0, 0, -1);
};
const flag = (rise: number): Partial<Key> => onShoulders(rise, BENCH_Y, line({}, 0));

// Human flags --------------------------------------------------------------------

const POLE_X = -0.62;
/** Height of the middle of the grip. */
const MID = 1.2;
const pole = (f: Frame) => {
  const { root } = f.eq.use('flagPole');
  root.position.set(POLE_X - 0.01, 0, f.x.pole ?? 0);
  applyThumbGrip(f.pose, vec(0, 1, 0), vec(0, 1, 0));
};
/**
 * Body held out to the side by two straight arms: `angle` 0 is level, + feet high. The right arm
 * pushes from below and the left pulls from above.
 */
function sideFlag(angle: number, legs: Partial<Key>): Partial<Key> {
  const a = (angle * Math.PI) / 180;
  // Head end of the spine points at the pole.
  const up = [-Math.cos(a), -Math.sin(a)];
  const left = [-up[1] * -1, -up[0]];
  const shoulder = (s: number) => [
    up[0] * (0.44 - 0.022) + left[0] * 0.196 * s,
    up[1] * (0.44 - 0.022) + left[1] * 0.196 * s,
  ];
  const [l, r] = [shoulder(1), shoulder(-1)];
  // The hips sit where both arms are straight: the crossing of two circles.
  const reach = 0.535;
  const [ax, ay] = [POLE_X - l[0], MID + 0.54 - l[1]];
  const [bx, by] = [POLE_X - r[0], MID - 0.54 - r[1]];
  const [dx, dy] = [bx - ax, by - ay];
  const d = Math.hypot(dx, dy);
  const off = Math.sqrt(Math.max(0, reach * reach - (d / 2) ** 2));
  const hips: V3 = [(ax + bx) / 2 - (dy / d) * off, (ay + by) / 2 + (dx / d) * off, 0];
  return {
    hips,
    tilt: -90 - angle,
    L: at(POLE_X, MID + 0.54, 0, { pole: [0.3, 0, -1] }),
    R: at(POLE_X, MID - 0.54, 0, { pole: [0.3, 0, -1] }),
    ...legs,
  };
}
const flagHold = (angle: number, legs: Partial<Key>): Move =>
  hold(
    [
      { at: 0, p: 0, c: 0.9, ...sideFlag(angle, legs) },
      { at: 0.25, p: 1, ...sideFlag(angle + 0.7, legs) },
      { at: 0.5, p: 2, c: 1, ...sideFlag(angle, legs) },
      { at: 0.75, p: 3, ...sideFlag(angle + 0.7, legs) },
    ],
    pole,
  );
/** Pole clamped in the lower armpit, both elbows bent. */
const clutch = (y: number, low: V3, high: V3, legs: Partial<Key>): Move => {
  const pose = (dy: number): Partial<Key> => ({
    hips: [POLE_X + 0.38, y + dy, 0],
    tilt: -90,
    L: at(...high, { pole: [0.6, 0.3, -0.8] }),
    R: at(...low, { pole: [0.5, 0.7, -0.6] }),
    x: { pole: 0.135 },
    ...legs,
  });
  return hold(
    [
      { at: 0, p: 0, c: 0.85, ...pose(0) },
      { at: 0.25, p: 1, ...pose(0.006) },
      { at: 0.5, p: 2, c: 0.95, ...pose(0) },
      { at: 0.75, p: 3, ...pose(0.006) },
    ],
    pole,
  );
};
const glideFlag = (
  from: number,
  to: number,
  start: number,
  end: number,
  legs: Partial<Key>,
  n = 8,
) =>
  Array.from({ length: n }, (_, i): Key => ({
    at: start + ((end - start) * i) / n,
    ...sideFlag(from + ((to - from) * i) / n, legs),
  }));

// Handstands -----------------------------------------------------------------------

/** Facing the viewer: the figure starts beyond its hands and kicks up toward them. */
const PALMS = { flat: [0.2, 0, 1] as V3 };
const stack = (o: Partial<Rest> = {}): Rest => ({
  lean: 180,
  lift: 0.04,
  yaw: 180,
  x: 0.22,
  ...line({}, 0),
  chin: -24,
  ...o,
});
const inverted = (stops: Stop[], loop: number, gear?: Move['gear'], steps?: number): Move => ({
  loop,
  keys: onHands(stops, PALMS, steps),
  gear,
});
/** Wall whose face stands `away` from the hands, on the far side from the viewer. */
const wall = (away: number) => (f: Frame) => {
  f.eq.use('studioWall').root.position.z = 0.395 - away;
};

/** Feet on the floor in a wide straddle, folded over straight arms. */
const FOLD: Rest = stack({ lean: 104, arm: -10, chin: -8, ...straddle(52, 92) });
const FLOATING: Rest = stack({ lean: 136, arm: -20, chin: -14, ...straddle(62, 104) });
const COMPRESSED: Rest = stack({ lean: 166, arm: -11, chin: -20, ...straddle(74, 72) });

const STAG_L = {
  legL: bent(82, 96, { flex: 66 }),
  legR: bent(-24, 34, { flex: 66 }),
};
const STAG_R = { legL: STAG_L.legR, legR: STAG_L.legL };
const DIAMOND = both(bent(52, 104, { out: 62, shin: -46, flex: 60 }));

// Parallettes ----------------------------------------------------------------------

const BAR = { x: 0.24, y: 0.185 };
const bars = (o: Partial<Rest> & Pick<Rest, 'lean'>): Rest => ({
  ...BAR,
  lift: -0.03,
  ...tucked(),
  ...o,
});
const barHold = (r: Rest, back = false): Move => hold(still(r), onBars(back));
const barFlow = (loop: number, stops: Stop[], steps?: number): Move => ({
  loop,
  keys: onHands(stops, {}, steps),
  gear: onBars(),
});

const L_SIT = bars({ lean: -4, arm: 2, chin: 4, ...line({}, 86) });
const V_SIT = bars({ lean: -30, arm: 18, round: 14, chin: 22, ...line({}, 118) });
const TUCK_PLANCHE = bars({
  lean: 92,
  arm: -24,
  lift: 0,
  protract: 0.045,
  round: 16,
  chin: -26,
  ...tucked(112, 138),
});
/** Knees drawn through between the arms. */
const THROUGH = bars({
  lean: 30,
  arm: 2,
  round: 34,
  chin: 4,
  ...both(bent(136, 146, { out: 1, flex: 74 })),
});

// Rings ----------------------------------------------------------------------------

const RING_Y = 1.1;
const support = (o: Partial<Rest> = {}): Rest => ({
  lean: 0,
  y: RING_Y,
  x: 0.27,
  lift: -0.03,
  ...line({ out: 1 }, 4),
  ...o,
});
const ringHold = (r: Rest, out: number): Move => hold(still(r), (f) => rings(f, out));

const BASE_HANDS: Partial<Key> = { L: GUARD, R: GUARD };
const slap = (side: 1 | -1): HandKey =>
  at(side * 0.42, 0.05, -0.02, { flat: [side * 0.7, 0, 0.7], pole: [0.6, 0.3, -0.5] });
const crouched = (x: number, z: number): FootKey => on(x, z, { turn: 10, heel: 18 });

export const GYMNASTIC_MOVES = {
  // Candlesticks -------------------------------------------------------------------
  candlestick_hold: hold(
    [
      { at: 0, p: 0, c: 0.85, ...CANDLE, ...pressing() },
      { at: 0.25, p: 1, ...onShoulders(84.8, FLOOR_Y, line({}, 2), 4) },
      { at: 0.5, p: 2, ...CANDLE },
      { at: 0.75, p: 3, ...onShoulders(84.8, FLOOR_Y, line({}, 2), 4) },
    ],
    mat,
  ),
  hollow_to_candlestick: {
    loop: 5.4,
    keys: [
      { at: 0, p: 0, c: 0.8, ...HOLLOW },
      { at: 0.14, p: 1, c: 1, ...HOLLOW },
      { at: 0.25, ...onShoulders(24, 0.15, line({}, 62), 40), ...pressing() },
      { at: 0.35, ...onShoulders(62, 0.135, line({}, 34), 20) },
      { at: 0.44, p: 2, c: 0.9, ...CANDLE },
      { at: 0.6, p: 3, ...CANDLE },
      { at: 0.72, c: 1, ...onShoulders(62, 0.135, line({}, 34), 20) },
      { at: 0.84, ...onShoulders(24, 0.15, line({}, 62), 40), ...pressing() },
      { at: 0.95, ...HOLLOW },
    ],
    gear: mat,
  },
  dragon_flag_tuck_negative: {
    loop: 7.6,
    keys: [
      {
        at: 0,
        p: 0,
        c: 0.7,
        ...onShoulders(16, BENCH_Y, both(bent(112, 128, { flex: 60 }))),
        ...BENCH_GRIP,
      },
      { at: 0.09, ...onShoulders(48, BENCH_Y, both(bent(104, 118, { flex: 60 }))) },
      { at: 0.18, ...onShoulders(74, BENCH_Y, both(bent(44, 54, { flex: 66 }))) },
      { at: 0.25, p: 1, c: 0.9, ...flag(80) },
      { at: 0.32, p: 2, c: 1, ...flag(80) },
      { at: 0.46, ...flag(62) },
      { at: 0.6, ...flag(44) },
      { at: 0.74, ...flag(26) },
      { at: 0.85, ...flag(11) },
      { at: 0.89, p: 3, ...flag(11) },
    ],
    gear: bench,
  },
  dragon_flag_60_hold: hold(
    [
      { at: 0, p: 0, c: 0.9, ...flag(60), ...BENCH_GRIP },
      { at: 0.25, p: 1, ...flag(60.8) },
      { at: 0.5, p: 2, c: 1, ...flag(60) },
      { at: 0.75, p: 3, ...flag(60.8) },
    ],
    bench,
  ),
  back_rock_to_base: {
    loop: 5.4,
    keys: [
      {
        at: 0,
        p: 0,
        c: 0.5,
        hips: [0, 0.34, -0.1],
        lean: 26,
        round: 40,
        chin: 20,
        ...BASE_HANDS,
        legL: crouched(0.14, 0.04),
        legR: crouched(0.14, 0.04),
      },
      { at: 0.08, hips: [0, 0.3, -0.1] },
      {
        at: 0.18,
        p: 1,
        hips: [0, 0.135, -0.28],
        lean: -30,
        round: 54,
        chin: 26,
        ...both(bent(118, 100, { out: 10 })),
      },
      {
        at: 0.32,
        p: 2,
        c: 0.9,
        hips: [0, 0.3, -0.42],
        lean: -118,
        round: 58,
        chin: 40,
        L: slap(1),
        R: slap(-1),
        ...both(bent(96, 64, { out: 12 })),
      },
      { at: 0.4, L: slap(1), R: slap(-1), hips: [0, 0.31, -0.42] },
      {
        at: 0.54,
        p: 3,
        c: 0.8,
        hips: [0, 0.15, -0.26],
        lean: -22,
        round: 46,
        ...BASE_HANDS,
        legL: on(0.15, 0.12, { turn: 8, knee: [0.2, 0.8, 0.6] }),
        legR: on(0.05, 0.02, { heel: 40, y: 0.03, turn: -30, knee: [0.9, 0.3, 0.5] }),
      },
      {
        at: 0.68,
        ...SQUARE,
        hips: [0, 0.5, 0],
        lean: 10,
        legL: on(0.15, 0.36, { turn: 8 }),
        legR: kneeDown(0.13, 0),
      },
      { at: 0.86, hips: [0, 0.5, 0], legR: kneeDown(0.13, 0), legL: on(0.15, 0.36, { turn: 8 }) },
    ],
    gear: mat,
  },

  // Human flags ----------------------------------------------------------------------
  clutch_flag: clutch(1.16, [POLE_X, 0.86, 0.135], [POLE_X, 1.62, 0.135], line({ out: 1 })),
  clutch_flag_tuck: clutch(
    1.16,
    [POLE_X, 0.9, 0.135],
    [POLE_X, 1.5, 0.135],
    both(bent(104, 118, { flex: 60 })),
  ),
  tuck_flag: flagHold(0, both(bent(122, 132, { flex: 60 }))),
  open_tuck_flag: flagHold(0, both(bent(88, 90, { flex: 60 }))),
  straddle_flag: flagHold(0, straddle(38)),
  full_flag: flagHold(0, line({ out: 1 })),
  low_diagonal_flag: flagHold(-34, line({ out: 1 })),
  straddle_flag_negative: {
    loop: 7,
    keys: [
      { at: 0, p: 0, c: 0.8, ...sideFlag(52, straddle(44)) },
      { at: 0.06, p: 1, ...sideFlag(52, straddle(44)) },
      ...glideFlag(52, 0, 0.1, 0.48, straddle(44)).map((key): Key => ({ ...key, c: 1 })),
      { at: 0.48, p: 2, ...sideFlag(0, straddle(44)) },
      ...glideFlag(0, -32, 0.55, 0.8, straddle(44), 5).map((key): Key => ({ ...key, p: 3 })),
      { at: 0.8, c: 0.7, ...sideFlag(-32, both(bent(60, 70, { out: 20 }))) },
      ...glideFlag(-32, 40, 0.84, 0.97, both(bent(112, 128, { flex: 60 })), 5),
    ],
    gear: pole,
  },

  // Handstands -----------------------------------------------------------------------
  handstand_hold: hold(still(stack(), PALMS)),
  straddle_handstand_hold: hold(still(stack(straddle(52, 6)), PALMS)),
  handstand_kick_up: {
    loop: 5.6,
    keys: [
      {
        at: 0,
        p: 0,
        c: 0.5,
        ...rest(stack({ lean: 128, arm: 14, lift: 0.02, ...line() }), PALMS),
        legL: on(-0.1, 0.54, { turn: 180, heel: 34, knee: [-0.1, 0, -1] }),
        legR: on(-0.1, 0.9, { turn: 180, heel: 44, knee: [-0.1, -0.2, -1] }),
      },
      {
        at: 0.12,
        p: 1,
        c: 0.7,
        ...rest(stack({ lean: 128, arm: 14, lift: 0.02, ...line() }), PALMS),
        legL: on(-0.1, 0.54, { turn: 180, heel: 34, knee: [-0.1, 0, -1] }),
        legR: on(-0.1, 0.9, { turn: 180, heel: 44, knee: [-0.1, -0.2, -1] }),
      },
      ...onHands(
        [
          {
            at: 0.22,
            p: 1,
            c: 1,
            rest: stack({
              lean: 146,
              arm: 6,
              legL: bent(104, 40, { flex: 60 }),
              legR: bent(28, 4, { flex: 70 }),
            }),
          },
          {
            at: 0.34,
            p: 1,
            rest: stack({
              lean: 170,
              arm: -3,
              legL: bent(74, 26, { flex: 66 }),
              legR: bent(-6, 0, { flex: 72 }),
            }),
          },
          { at: 0.46, p: 2, rest: stack() },
          { at: 0.7, p: 3, c: 0.7, rest: stack() },
          {
            at: 0.82,
            p: 3,
            rest: stack({
              lean: 166,
              arm: -3,
              legL: bent(84, 24, { flex: 60 }),
              legR: bent(0, 0, { flex: 72 }),
            }),
          },
          {
            at: 0.92,
            p: 3,
            rest: stack({
              lean: 140,
              arm: 8,
              legL: bent(108, 40, { flex: 40 }),
              legR: bent(34, 4, { flex: 60 }),
            }),
          },
        ],
        PALMS,
        4,
      ).filter((key) => key.at < 0.93),
    ],
    gear: wall(0.4),
  },
  handstand_shrugs: inverted(
    [
      { at: 0, p: 0, rest: stack({ lift: 0.055 }) },
      { at: 0.1, p: 1, rest: stack({ lift: 0.055 }) },
      { at: 0.4, p: 2, c: 0.9, rest: stack({ lift: -0.035 }) },
      { at: 0.5, p: 2, c: 1, rest: stack({ lift: -0.035 }) },
      { at: 0.78, p: 3, c: 0.9, rest: stack({ lift: 0.055 }) },
    ],
    4.4,
  ),
  handstand_pirouette_bail: pirouette(),
  wall_straddle_negative: inverted(
    [
      { at: 0, p: 0, c: 0.8, rest: stack({ yaw: 0, arm: 2, ...straddle(48, 10) }) },
      { at: 0.08, p: 1, rest: stack({ yaw: 0, arm: 2, ...straddle(48, 10) }) },
      { at: 0.3, p: 2, c: 1, rest: { ...COMPRESSED, yaw: 0 } },
      { at: 0.56, p: 2, rest: { ...FLOATING, yaw: 0 } },
      { at: 0.76, p: 3, c: 0.9, rest: { ...FOLD, yaw: 0 } },
      { at: 0.82, p: 3, rest: { ...FOLD, yaw: 0 } },
      { at: 0.92, p: 0, rest: { ...COMPRESSED, yaw: 0 } },
    ],
    7,
    wall(0.6),
  ),
  wall_straddle_press: inverted(
    [
      { at: 0, p: 0, c: 0.7, rest: { ...FOLD, arm: 6 } },
      { at: 0.08, p: 1, c: 1, rest: { ...FOLD, arm: 6 } },
      { at: 0.24, p: 1, rest: { ...FLOATING, arm: -4 } },
      { at: 0.38, p: 2, rest: { ...COMPRESSED, arm: -4 } },
      { at: 0.54, p: 2, c: 0.8, rest: stack() },
      { at: 0.62, p: 3, rest: stack() },
      { at: 0.76, p: 3, c: 0.9, rest: { ...COMPRESSED, arm: -4 } },
      { at: 0.88, p: 3, rest: { ...FLOATING, arm: -4 } },
    ],
    7.4,
    wall(0.36),
  ),
  nose_and_toes_handstand: hold(
    still(stack({ yaw: 0, lean: 176, arm: -2, chin: -30, lift: 0.055, ...line({}, 4.5) }), PALMS),
    wall(0.206),
  ),
  handstand_pendulum: inverted(
    [
      { at: 0, p: 0, rest: stack() },
      { at: 0.08, p: 1, rest: stack() },
      { at: 0.3, p: 1, c: 1, rest: stack({ lean: 184, arm: 4 }) },
      { at: 0.36, p: 2, rest: stack({ lean: 184, arm: 4 }) },
      { at: 0.64, p: 3, rest: stack({ lean: 177, arm: -3 }) },
      { at: 0.7, p: 3, c: 0.8, rest: stack({ lean: 177, arm: -3 }) },
    ],
    6,
  ),
  seven_handstand_hold: hold(
    still(stack({ lean: 192, arm: 9, chin: -34, ...line({}, 102) }), PALMS),
  ),
  diamond_to_straddle: inverted(
    [
      { at: 0, p: 0, rest: stack(DIAMOND) },
      { at: 0.12, p: 1, c: 0.9, rest: stack(DIAMOND) },
      { at: 0.38, p: 2, rest: stack(both(bent(6, 4, { out: 66, shin: 66, flex: 72 }))) },
      { at: 0.6, p: 3, rest: stack(both(bent(6, 4, { out: 66, shin: 66, flex: 72 }))) },
      { at: 0.86, p: 0, rest: stack(DIAMOND) },
    ],
    6,
  ),
  stag_switch: inverted(
    [
      { at: 0, p: 0, rest: stack(STAG_L) },
      { at: 0.24, p: 1, rest: stack(STAG_L) },
      { at: 0.37, p: 1, rest: stack(both(bent(18, 40, { flex: 70 }))) },
      { at: 0.5, p: 2, rest: stack(STAG_R) },
      { at: 0.74, p: 3, rest: stack(STAG_R) },
      { at: 0.87, p: 3, rest: stack(both(bent(18, 40, { flex: 70 }))) },
    ],
    6,
  ),
  straddle_press: inverted(
    [
      { at: 0, p: 0, c: 0.7, rest: FOLD },
      { at: 0.1, p: 1, c: 1, rest: FOLD },
      { at: 0.27, p: 1, rest: FLOATING },
      { at: 0.4, p: 2, rest: COMPRESSED },
      { at: 0.54, p: 2, c: 0.8, rest: stack() },
      { at: 0.66, p: 3, rest: stack() },
      { at: 0.78, p: 3, c: 1, rest: COMPRESSED },
      { at: 0.9, p: 3, rest: FLOATING },
    ],
    7.4,
  ),

  // Parallettes ------------------------------------------------------------------------
  advanced_tuck_planche: barHold(
    bars({
      ...TUCK_PLANCHE,
      round: 0,
      arm: -30,
      lean: 90,
      ...tucked(92, 118),
    }),
  ),
  tuck_planche_scap: barFlow(4.2, [
    { at: 0, p: 0, rest: TUCK_PLANCHE },
    { at: 0.1, p: 1, rest: TUCK_PLANCHE },
    { at: 0.4, p: 1, c: 1, rest: bars({ ...TUCK_PLANCHE, protract: -0.035, round: -6 }) },
    { at: 0.5, p: 2, rest: bars({ ...TUCK_PLANCHE, protract: -0.035, round: -6 }) },
    { at: 0.75, p: 3, rest: TUCK_PLANCHE },
  ]),
  tuck_planche_press: barFlow(4.8, [
    { at: 0, p: 0, rest: TUCK_PLANCHE },
    { at: 0.1, p: 1, rest: TUCK_PLANCHE },
    {
      at: 0.42,
      p: 2,
      c: 1,
      rest: bars({ ...TUCK_PLANCHE, reach: 0.34, arm: -40, protract: 0, lean: 86 }),
    },
    {
      at: 0.54,
      p: 3,
      rest: bars({ ...TUCK_PLANCHE, reach: 0.34, arm: -40, protract: 0, lean: 86 }),
    },
    { at: 0.8, p: 0, rest: TUCK_PLANCHE },
  ]),
  tuck_support_hold: barHold(bars({ lean: 2, arm: 0, ...both(bent(104, 48, { flex: 50 })) })),
  v_sit_hold: barHold(V_SIT),
  v_sit_45_hold: barHold(bars({ lean: -13, arm: 9, round: 6, chin: 10, ...line({}, 118) })),
  straddle_v_sit_hold: barHold(
    bars({ lean: -20, arm: 15, round: 12, chin: 16, ...straddle(30, 124) }),
  ),
  manna_prep_hold: barHold(
    bars({ lean: -52, arm: 40, lift: -0.02, chin: 34, ...both(bent(104, 60, { flex: 60 })) }),
  ),
  reverse_grip_manna_lean: barHold(
    bars({
      lean: -40,
      arm: 32,
      lift: -0.02,
      chin: 26,
      protract: -0.03,
      ...both(bent(116, 118, { flex: 60 })),
    }),
    true,
  ),
  l_sit_to_v_sit: barFlow(5.6, [
    { at: 0, p: 0, c: 0.8, rest: L_SIT },
    { at: 0.16, p: 1, rest: L_SIT },
    { at: 0.38, p: 2, c: 1, rest: V_SIT },
    { at: 0.68, p: 3, rest: V_SIT },
    { at: 0.92, p: 0, rest: L_SIT },
  ]),
  l_sit_to_tuck_planche: barFlow(5.4, [
    { at: 0, p: 0, rest: L_SIT },
    { at: 0.12, p: 1, rest: L_SIT },
    { at: 0.27, p: 1, c: 1, rest: THROUGH },
    { at: 0.42, p: 2, rest: TUCK_PLANCHE },
    { at: 0.6, p: 3, rest: TUCK_PLANCHE },
    { at: 0.76, p: 3, rest: THROUGH },
    { at: 0.92, p: 0, c: 0.9, rest: L_SIT },
  ]),
  l_sit_to_tuck_handstand: barFlow(7, [
    { at: 0, p: 0, rest: L_SIT },
    { at: 0.1, p: 1, rest: L_SIT },
    { at: 0.22, p: 1, c: 1, rest: THROUGH },
    { at: 0.34, p: 2, rest: TUCK_PLANCHE },
    { at: 0.5, p: 3, rest: TUCK_STAND() },
    { at: 0.64, p: 3, rest: TUCK_STAND() },
    { at: 0.78, p: 3, rest: TUCK_PLANCHE },
    { at: 0.89, p: 0, rest: THROUGH },
  ]),
  shoot_through: {
    loop: 4.4,
    keys: [
      { at: 0, p: 0, c: 0.6, ...plank() },
      { at: 0.14, p: 1, ...plank() },
      ...onHands(
        [
          {
            at: 0.24,
            p: 1,
            c: 1,
            rest: bars({ lean: 62, arm: -4, round: 26, lift: 0, ...tucked(112, 118) }),
          },
          { at: 0.34, p: 1, rest: THROUGH },
          { at: 0.46, p: 2, rest: L_SIT },
          { at: 0.64, p: 3, rest: L_SIT },
          { at: 0.76, p: 3, rest: THROUGH },
          {
            at: 0.88,
            p: 3,
            rest: bars({ lean: 62, arm: -4, round: 26, lift: 0, ...tucked(112, 118) }),
          },
        ],
        {},
        5,
      ).filter((key) => key.at < 0.885),
    ],
    gear: onBars(),
  },
  puppy_press: barFlow(7.4, [
    { at: 0, p: 0, c: 0.7, rest: PUPPY(106, -12, 100) },
    { at: 0.1, p: 1, c: 1, rest: PUPPY(106, -12, 100) },
    { at: 0.27, p: 1, rest: PUPPY(136, -20, 104) },
    { at: 0.4, p: 2, rest: PUPPY(164, -11, 66) },
    { at: 0.54, p: 2, c: 0.8, rest: BAR_STAND() },
    { at: 0.66, p: 3, rest: BAR_STAND() },
    { at: 0.78, p: 3, c: 1, rest: PUPPY(164, -11, 66) },
    { at: 0.9, p: 3, rest: PUPPY(136, -20, 104) },
  ]),

  // Rings --------------------------------------------------------------------------------
  ring_support_rto_90: ringHold(support({ x: 0.3 }), 1),
  ring_support_turned_out: ringHold(support(), 0.5),
  ring_v_sit_turned_out: ringHold(
    support({ lean: -14, arm: 9, round: 6, chin: 10, x: 0.27, ...line({}, 118) }),
    0.5,
  ),
  ring_support_shrugs: {
    loop: 4,
    keys: onHands([
      { at: 0, p: 0, rest: support({ lift: -0.035 }) },
      { at: 0.08, p: 0, rest: support({ lift: -0.035 }) },
      { at: 0.36, p: 1, rest: support({ lift: 0.055 }) },
      { at: 0.46, p: 2, c: 1, rest: support({ lift: 0.055 }) },
      { at: 0.68, p: 3, rest: support({ lift: -0.035 }) },
    ]),
    gear: (f) => rings(f, 0),
  },
  ring_planche_lean: ringHold(
    support({
      lean: 22,
      arm: -20,
      round: 14,
      protract: 0.045,
      chin: -12,
      x: 0.29,
      ...line({}, 30),
    }),
    0.9,
  ),
  ring_bicep_lean: ringHold(
    support({ lean: 34, arm: -27, protract: 0.03, chin: -26, x: 0.29, ...line({ out: 1 }, 0) }),
    1,
  ),
  ring_maltese_lean: ringHold(
    support({ lean: 34, arm: -20, x: 0.5, protract: 0.03, chin: -24, ...line({ out: 1 }, 0) }),
    1,
  ),
  ring_cross_hold: ringHold(support({ x: 0.52, lift: -0.035, y: 1.2 }), 0.25),
  ring_band_cross: {
    loop: 5.4,
    keys: onHands([
      { at: 0, p: 0, rest: support({ ...KNEES_BACK() }) },
      { at: 0.1, p: 1, rest: support({ ...KNEES_BACK() }) },
      { at: 0.45, p: 1, c: 1, rest: support({ x: 0.56, ...KNEES_BACK() }) },
      { at: 0.55, p: 2, rest: support({ x: 0.56, ...KNEES_BACK() }) },
      { at: 0.85, p: 3, rest: support({ ...KNEES_BACK() }) },
    ]),
    gear: (f) => {
      rings(f, 0.2);
      ringBand(f);
    },
  },
  ring_inverted_hang: hold(
    still({
      lean: 181,
      arm: 181,
      reach: 0.525,
      x: 0.25,
      y: 1.32,
      lift: -0.02,
      chin: 0,
      ...line({}, 0),
    }),
    (f) => rings(f, 0),
  ),
  ring_tuck_sit_turned_out: ringHold(
    support({ lean: 2, ...both(bent(108, 116, { flex: 40 })) }),
    0.5,
  ),
} satisfies Record<string, Move>;

function KNEES_BACK() {
  return both(bent(6, 88, { flex: 50 }));
}
function TUCK_STAND(): Rest {
  return bars({ lean: 184, arm: 4, lift: 0.03, chin: -24, ...tucked(116, 128) });
}
function BAR_STAND(): Rest {
  return bars({ lean: 180, arm: 0, lift: 0.04, chin: -24, ...line() });
}
/** Left knee tucked, right leg straight out to the side. */
function PUPPY(lean: number, arm: number, hip: number): Rest {
  return bars({
    lean,
    arm,
    lift: 0.03,
    chin: -16,
    legL: bent(Math.min(124, hip + 22), 132, { flex: 60 }),
    legR: bent(hip, 0, { out: 50, flex: 70 }),
  });
}
function plank(): Partial<Key> {
  const feet = on(0.09, -0.98, { heel: 62, turn: 2, knee: [0.05, -1, 0.1] });
  return {
    ...rest(bars({ lean: 72, arm: 0, lift: 0, protract: 0.03, chin: -14, ...line() })),
    legL: feet,
    legR: feet,
  };
}

/** Chest to the wall, a quarter turn onto the left hand, then one foot after the other steps down. */
function pirouette(): Move {
  const palm = (x: number, y: number, z: number, turn: number): HandKey => {
    const a = (turn * Math.PI) / 180;
    return at(x, y, z, {
      flat: [Math.sin(a), 0, Math.cos(a)],
      shrug: 0.04,
      pole: [0.6, -0.1, -0.7],
    });
  };
  const legs = (l: FootKey, r: FootKey) => ({ legL: l, legR: r });
  const straight = bent(0, 0, { flex: 72 });
  const Y = 0.045;
  const top = 1.0;
  const start: Partial<Key> = {
    ...SQUARE,
    hips: [0, top, 0],
    lean: 180,
    chin: -24,
    yaw: 0,
    L: palm(0.2, Y, 0, 10),
    R: palm(-0.2, Y, 0, -10),
    ...legs(straight, straight),
  };
  return {
    loop: 7,
    keys: [
      { at: 0, p: 0, c: 0.8, ...start },
      { at: 0.1, p: 1, c: 0.9, ...start },
      { at: 0.24, p: 2, c: 1, hips: [0.17, top - 0.02, 0.01], R: palm(-0.2, Y, 0, -10) },
      { at: 0.31, yaw: 40, hips: [0.19, top - 0.02, 0.04], R: palm(-0.04, 0.12, 0.2, 20) },
      { at: 0.38, yaw: 74, hips: [0.19, top - 0.02, 0.09], R: palm(0.16, Y, 0.38, 70) },
      {
        at: 0.46,
        yaw: 90,
        hips: [0.16, top - 0.01, 0.19],
        R: palm(0.16, Y, 0.38, 80),
        ...legs(bent(30, 14, { flex: 60 }), bent(-4, 0, { flex: 72 })),
      },
      {
        at: 0.55,
        p: 3,
        c: 0.7,
        lean: 150,
        hips: [0.0, 0.92, 0.19],
        ...legs(bent(98, 14, { flex: 30 }), bent(18, 0, { flex: 72 })),
      },
      {
        at: 0.63,
        lean: 118,
        hips: [-0.22, 0.78, 0.19],
        ...legs(turnedFoot('L', -0.42, 0.09, 30), bent(48, 6, { flex: 60 })),
      },
      {
        at: 0.72,
        lean: 78,
        hips: [-0.42, 0.72, 0.19],
        chin: -10,
        ...legs(turnedFoot('L', -0.42, 0.09, 0), turnedFoot('R', -0.7, 0.29, 40)),
      },
      { at: 0.78, hips: [-0.42, 0.72, 0.19] },
      {
        at: 0.84,
        lean: 118,
        hips: [-0.22, 0.78, 0.19],
        ...legs(turnedFoot('L', -0.42, 0.09, 30), bent(48, 6, { flex: 60 })),
      },
      {
        at: 0.9,
        lean: 150,
        hips: [0.0, 0.92, 0.19],
        ...legs(bent(98, 14, { flex: 30 }), bent(18, 0, { flex: 72 })),
      },
      { at: 0.95, yaw: 40, lean: 170, hips: [0.02, 0.98, 0.06], ...legs(straight, straight) },
    ],
    gear: wall(0.46),
  };
}
/** Foot on the floor with the toes pointing along +X; `x` and `z` are places in the room. */
function turnedFoot(side: Side, x: number, z: number, heel: number): FootKey {
  const s = sign(side);
  return on(x * s, z, { heel, turn: 90 * s, knee: [s, 0, 0] });
}
