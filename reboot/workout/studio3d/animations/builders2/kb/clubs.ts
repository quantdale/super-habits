import type { Side } from '@/reboot/workout/studio3d/animations/builders/core/kit';
import {
  type Frame,
  type HandKey,
  type Key,
  type Move,
  type V3,
} from '@/reboot/workout/studio3d/animations/builders2/kb/reel';
import {
  club,
  clubs,
  dumbbells,
  maces,
} from '@/reboot/workout/studio3d/animations/builders2/kb/gear';
import {
  ON_HIP,
  SQUARE,
  arc,
  body,
  hinge,
  on,
  stand,
} from '@/reboot/workout/studio3d/animations/builders2/kb/poses';

/** One club, short mace or light dumbbell in each hand. A hand's `thumb` is the way its club points. */

const place = (out: number, up: number, fwd: number, tip: V3, pole: V3, shrug = 0): HandKey =>
  body(out, up, fwd, { thumb: tip, pole, shrug });

const DOWN: V3 = [0.35, -1, -0.35];
const LIFTED: V3 = [0.9, 0.9, 0.45];
const OUTWARD: V3 = [0.9, -0.5, -0.3];

/** Club upright in front of the shoulder, elbow by the ribs. */
const ORDER = place(0.02, -0.2, 0.27, [0, 1, 0.04], DOWN);
/** Hand by the ear, elbow high, club hanging down behind the shoulder blade. */
const BEHIND = place(-0.03, 0.27, -0.09, [-0.12, -1, -0.32], LIFTED, 0.02);
const TORCH = arc(181, 0.522, 0.03, { shrug: 0.03, thumb: [0, 1, 0], pole: [0.7, 0, -0.7] });

/** Eight even steps of an inward mill: across the front, up the side, down behind the shoulder. */
const MILL: HandKey[] = [
  ORDER,
  place(-0.12, -0.12, 0.36, [-0.85, 0.35, 0.4], OUTWARD),
  place(-0.08, -0.42, 0.28, [-0.25, -1, 0.3], OUTWARD),
  place(0.26, -0.38, 0.18, [0.75, -0.65, 0.2], OUTWARD),
  place(0.42, 0.05, 0.12, [0.95, 0.35, 0.05], OUTWARD),
  place(0.2, 0.42, 0.04, [0.3, 0.9, -0.35], [0.9, 0.2, 0.1], 0.03),
  BEHIND,
  place(0.08, 0.14, 0.12, [0.35, 0.25, -0.9], [0.9, 0.2, 0.4], 0.01),
];
/** Eight steps of a wide circle on straight arms: down the middle, out low and up the side. */
const HEART: HandKey[] = [
  place(0.06, 0.52, 0.08, [0, 1, 0.05], [0.8, 0, -0.5], 0.03),
  place(-0.02, 0.36, 0.36, [-0.25, 0.75, 0.65], OUTWARD, 0.02),
  place(-0.07, 0.02, 0.45, [-0.25, 0.1, 1], OUTWARD),
  place(-0.06, -0.34, 0.34, [-0.1, -0.75, 0.7], OUTWARD),
  place(0.12, -0.48, 0.14, [0.35, -1, 0.1], OUTWARD),
  place(0.4, -0.3, 0.06, [0.85, -0.6, 0.05], OUTWARD),
  place(0.51, 0.08, 0.04, [1, 0.2, 0], OUTWARD),
  place(0.34, 0.4, 0.05, [0.65, 0.8, 0], OUTWARD, 0.02),
];
/** The heart with the club dropped behind the shoulder at the top. */
const HEART_LOOP: HandKey[] = [
  BEHIND,
  place(0.02, 0.34, 0.24, [-0.15, 0.9, -0.1], [0.8, 0.1, 0.4], 0.02),
  ...HEART.slice(2, 7),
  place(0.24, 0.42, 0.03, [0.35, 0.85, -0.3], [0.9, 0.2, 0.1], 0.03),
];

/** The same circle the other way round, from the same first step. */
const reversed = (steps: HandKey[]) => [steps[0], ...steps.slice(1).reverse()];
const shifted = (steps: HandKey[], by: number) =>
  steps.map((_, i) => steps[(i + by) % steps.length]);

/** Each hand runs through its own even steps; `labels` splits the loop into four. */
function lanes(
  left: HandKey[],
  right: HandKey[],
  base: Partial<Key>,
  more: Partial<Key>[] = [],
  times?: number[],
) {
  const n = left.length;
  return left.map((hand, i): Key => {
    const at = times ? times[i] : i / n;
    return {
      at,
      p: Math.floor((i / n) * 4) as 0 | 1 | 2 | 3,
      c: 0.65 + 0.2 * Math.sin((i / n) * Math.PI * 2),
      ...(i === 0 ? base : {}),
      ...more[i],
      L: hand,
      R: right[i],
    };
  });
}

const TALL = stand(0.19);
const still = (hand: HandKey, n = 8) => Array.from({ length: n }, () => hand);

/** Chest turning with both clubs to the figure's right and then left. */
const following = (deg: number): Partial<Key>[] =>
  [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ twist: -deg * Math.sin((i / 8) * Math.PI * 2) }));

const oneClub =
  (side: Side, kind: 'club' | 'heavy' = 'club') =>
  (f: Frame) =>
    club(f, side, kind);

/** Club tip travelling round the hand while the hand all but stays. */
const spin = (n: number, hand: (angle: number) => HandKey) =>
  Array.from({ length: n }, (_, i) => hand((i / n) * Math.PI * 2));

const BACK_CAST: Key[] = [
  { at: 0, p: 0, c: 0.6, ...TALL, L: TORCH, R: TORCH },
  { at: 0.12, L: TORCH, R: TORCH },
  { at: 0.38, p: 1, L: BEHIND, R: BEHIND },
  {
    at: 0.5,
    p: 2,
    c: 0.9,
    L: place(-0.03, 0.26, -0.09, [-0.5, -0.8, -0.35], LIFTED, 0.02),
    R: place(-0.01, 0.28, -0.09, [0.35, -0.9, -0.35], LIFTED, 0.02),
  },
  {
    at: 0.62,
    L: place(-0.01, 0.28, -0.09, [0.35, -0.9, -0.35], LIFTED, 0.02),
    R: place(-0.03, 0.26, -0.09, [-0.5, -0.8, -0.35], LIFTED, 0.02),
  },
  { at: 0.72, p: 3, L: BEHIND, R: BEHIND },
  { at: 0.92, L: TORCH, R: TORCH },
];

const OVER = place(0.06, 0.16, 0.14, [0.1, 0.3, -0.95], [0.85, 0.15, 0.45], 0.01);
/** Order, both tips over the shoulders, elbows driven back down to order. */
const shieldPendulum = (loop: number, gear: Move['gear'], lift = false): Move => ({
  loop,
  keys: [
    { at: 0, p: 0, c: 0.6, ...TALL, L: ORDER, R: ORDER },
    { at: 0.1, L: ORDER, R: ORDER },
    ...(lift ? [{ at: 0.24, L: TORCH, R: TORCH } as Key] : [{ at: 0.24, L: OVER, R: OVER } as Key]),
    { at: 0.42, p: 1, c: 0.8, L: BEHIND, R: BEHIND },
    { at: 0.54, p: 2, L: BEHIND, R: BEHIND },
    { at: 0.7, c: 1, L: OVER, R: OVER },
    { at: 0.84, p: 3, c: 0.9, L: ORDER, R: ORDER },
  ],
  gear,
});

/** Light dumbbells woven high to low across the body, one hand after the other. */
const WEAVE: HandKey[] = [
  place(0.12, 0.1, 0.14, [-0.6, 0.6, 0.4], [0.8, -0.5, 0]),
  place(-0.06, 0.08, 0.36, [-0.8, 0.4, 0.3], OUTWARD),
  place(-0.3, -0.14, 0.32, [-0.9, 0, 0.3], OUTWARD),
  place(-0.24, -0.34, 0.24, [-0.8, -0.4, 0.3], OUTWARD),
  place(-0.26, -0.02, 0.26, [-0.8, 0.4, 0.2], [0.7, -0.3, 0.6]),
  place(0.0, 0.0, 0.42, [-0.7, 0.6, 0.3], OUTWARD),
  place(0.2, -0.16, 0.34, [-0.6, 0.7, 0.3], OUTWARD),
  place(0.2, -0.04, 0.22, [-0.6, 0.7, 0.3], [0.8, -0.6, -0.1]),
];

const HOLD_POSE: Partial<Key> = { ...TALL, L: TORCH, R: ON_HIP };

export const CLUB_MOVES = {
  upper_back_mill: {
    loop: 6.4,
    keys: [
      ...lanes(
        [ORDER, OVER, BEHIND, BEHIND, OVER, ORDER, ORDER, ORDER],
        still(ORDER),
        TALL,
        [{}, {}, { twist: 8 }, { twist: 10 }, { twist: -4 }, { twist: 0 }],
        [0, 0.16, 0.34, 0.5, 0.68, 0.84, 0.92, 0.96],
      ).map((key): Key => ({ ...key, at: key.at / 2 })),
      ...lanes(
        still(ORDER),
        [ORDER, OVER, BEHIND, BEHIND, OVER, ORDER, ORDER, ORDER],
        TALL,
        [{}, {}, { twist: -8 }, { twist: -10 }, { twist: 4 }, { twist: 0 }],
        [0, 0.16, 0.34, 0.5, 0.68, 0.84, 0.92, 0.96],
      ).map((key): Key => ({ ...key, at: 0.5 + key.at / 2 })),
    ],
    gear: clubs,
  },
  double_back_sweep: shieldPendulum(4, clubs, true),
  inward_mill: { loop: 4, keys: lanes(MILL, still(ON_HIP), TALL), gear: oneClub('L') },
  outward_mill: { loop: 4, keys: lanes(reversed(MILL), still(ON_HIP), TALL), gear: oneClub('L') },
  alternating_mill: { loop: 4, keys: lanes(shifted(MILL, 4), MILL, TALL), gear: clubs },
  split_stance_alternating_mill: {
    loop: 4,
    keys: lanes(shifted(MILL, 4), MILL, {
      ...SQUARE,
      hips: [0, 0.8, 0],
      legL: on(0.13, 0.28, { turn: 6, knee: [0.12, 0.1, 1] }),
      legR: on(0.15, -0.28, { turn: 22, heel: 24, knee: [0.2, 0, 1] }),
    }),
    gear: clubs,
  },
  parallel_mill: {
    loop: 4.2,
    keys: lanes(MILL, reversed(MILL), TALL, following(12)),
    gear: clubs,
  },
  shield_cast: {
    loop: 4,
    keys: [
      { at: 0, p: 0, c: 0.6, ...TALL, L: ORDER, R: ON_HIP },
      { at: 0.12, p: 1, L: ORDER },
      { at: 0.28, L: place(-0.24, 0.1, 0.26, [-0.55, 0.65, -0.5], [0.4, 0.3, 1], 0.01) },
      {
        at: 0.4,
        p: 2,
        c: 0.9,
        L: place(-0.2, 0.42, 0.08, [-0.6, -0.35, -0.75], [0.9, 0.4, 0.4], 0.03),
      },
      { at: 0.54, L: place(-0.08, 0.32, -0.12, [0, -1, -0.35], LIFTED, 0.03) },
      { at: 0.68, L: place(0.03, 0.26, 0.02, [0.45, -0.5, -0.7], LIFTED, 0.02) },
      { at: 0.78, L: OVER },
      { at: 0.9, p: 3, c: 1, L: ORDER },
    ],
    gear: oneClub('L', 'heavy'),
  },
  inward_heart: { loop: 4, keys: lanes(HEART, HEART, TALL), gear: clubs },
  outward_heart: {
    loop: 4,
    keys: lanes(shifted(reversed(HEART), 4), shifted(reversed(HEART), 4), TALL),
    gear: clubs,
  },
  back_pendulum_cast: { loop: 4, keys: BACK_CAST, gear: clubs },
  front_swipe: {
    loop: 3,
    keys: [
      {
        at: 0,
        p: 0,
        c: 0.7,
        ...stand(0.17),
        ...hinge(0.72),
        ...swinging(-42, 56),
      },
      { at: 0.14, ...hinge(0.4), ...swinging(-2, 31) },
      { at: 0.24, p: 1, c: 1, ...stand(0.17), ...swinging(60) },
      { at: 0.36, ...swinging(135) },
      { at: 0.46, p: 2, c: 0.8, L: BEHIND, R: BEHIND },
      { at: 0.56, L: BEHIND, R: BEHIND },
      { at: 0.68, p: 3, c: 1, ...swinging(130) },
      { at: 0.8, ...stand(0.17), ...swinging(50) },
      { at: 0.9, ...hinge(0.4), ...swinging(-2, 31) },
    ],
    gear: clubs,
  },
  double_heart_swing: { loop: 4, keys: lanes(HEART_LOOP, HEART_LOOP, TALL), gear: clubs },
  reel_heart_swing: {
    loop: 4.2,
    keys: lanes(HEART_LOOP, reversed(HEART_LOOP), TALL, following(16)),
    gear: clubs,
  },
  front_wrist_circles: {
    loop: 1.8,
    keys: lanes(
      spin(8, (a) =>
        place(0.09, -0.02, 0.5, [-Math.sin(a) * 0.75, Math.cos(a), 0.5], [0.8, -0.6, 0]),
      ),
      spin(8, (a) =>
        place(0.09, -0.02, 0.5, [-Math.sin(a) * 0.75, Math.cos(a), 0.5], [0.8, -0.6, 0]),
      ),
      TALL,
    ),
    gear: clubs,
  },
  crown_wrist_circles: {
    loop: 2.6,
    keys: lanes(
      spin(8, (a) =>
        place(
          0.12 - 0.05 * Math.sin(a),
          0.3,
          0.02 + 0.08 * Math.cos(a),
          [-Math.sin(a), 0.32, Math.cos(a)],
          [1, 0.15, 0.1],
          0.02,
        ),
      ),
      shifted(
        spin(8, (a) =>
          place(
            0.12 - 0.05 * Math.sin(a),
            0.3,
            0.02 + 0.08 * Math.cos(a),
            [-Math.sin(a), 0.32, Math.cos(a)],
            [1, 0.15, 0.1],
            0.02,
          ),
        ),
        4,
      ),
      TALL,
    ),
    gear: clubs,
  },
  torch_press_heart: {
    loop: 7.4,
    keys: [
      { at: 0, p: 0, c: 0.6, ...TALL, L: ORDER, R: ORDER },
      { at: 0.04, L: ORDER, R: ORDER },
      { at: 0.2, c: 1, L: TORCH, R: TORCH },
      { at: 0.27, L: TORCH, R: TORCH },
      { at: 0.4, p: 1, c: 0.6, L: ORDER, R: ORDER },
      { at: 0.45, p: 2, L: ORDER, R: ORDER },
      ...HEART.slice(3).map((hand, i): Key => ({ at: 0.53 + i * 0.07, L: hand, R: hand })),
      { at: 0.88, L: HEART[1], R: HEART[1] },
      { at: 0.96, p: 3, L: ORDER, R: ORDER },
    ],
    gear: clubs,
  },
  torch_press: {
    loop: 5.4,
    keys: [
      { at: 0, p: 0, c: 0.6, ...TALL, L: ORDER, R: ON_HIP },
      { at: 0.1, p: 1, L: ORDER },
      { at: 0.16, p: 2, L: ORDER },
      { at: 0.4, c: 1, L: TORCH },
      { at: 0.58, p: 3, L: TORCH },
      { at: 0.95, L: ORDER },
    ],
    gear: oneClub('L'),
  },
  torch_hold: {
    loop: 4.5,
    isHold: true,
    keys: [
      { at: 0, p: 0, c: 0.8, ...HOLD_POSE },
      { at: 0.25, p: 1, round: -1.4 },
      { at: 0.5, p: 2, c: 0.9, round: 0 },
      { at: 0.75, p: 3, round: -1.4 },
    ],
    gear: oneClub('L'),
  },
  alternating_mace_mill: {
    loop: 5,
    keys: lanes(shifted(reversed(MILL), 4), reversed(MILL), stand(0.24)),
    gear: maces,
  },
  double_mace_pendulum: shieldPendulum(4.6, maces),
  dumbbell_sinawali: {
    loop: 3.6,
    keys: lanes(shifted(WEAVE, 4), WEAVE, stand(0.24), following(-14)),
    gear: dumbbells,
  },
} satisfies Record<string, Move>;

/** Straight arms outside the legs with the clubs in line with them. */
function swinging(deg: number, lean = 0): Partial<Key> {
  const [a, l] = [(deg * Math.PI) / 180, (lean * Math.PI) / 180];
  const hand = arc(deg, 0.5, 0.12, {
    thumb: [0.05, -Math.cos(a - l), Math.sin(a - l)],
    pole: [0.5, -0.4, -0.8],
    shrug: deg > 120 ? 0.02 : 0,
  });
  return { L: hand, R: hand };
}
