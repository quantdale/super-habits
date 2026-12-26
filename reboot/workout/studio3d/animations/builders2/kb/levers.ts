import { vec } from '@/reboot/workout/studio3d/animations/builders/core/kit';
import {
  bothSides,
  held,
  labelled,
  mirrorKeys,
  type Frame,
  type Key,
  type Move,
  type V3,
} from '@/reboot/workout/studio3d/animations/builders2/kb/reel';
import {
  heavyClub,
  mace,
  shaftHands,
} from '@/reboot/workout/studio3d/animations/builders2/kb/gear';
import {
  GUARD,
  KNEEL,
  SQUARE,
  body,
  kneeDown,
  on,
  squat,
  stand,
} from '@/reboot/workout/studio3d/animations/builders2/kb/poses';
import { applyThumbGrip } from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';

/** Steel maces and heavy clubs held by both hands on one shaft. */

type Poles = 'low' | 'high' | 'wide' | 'crown';
const POLES: Record<Poles, V3> = {
  low: [0.55, -1, 0.05],
  high: [0.75, 0.7, 0.75],
  wide: [0.9, -0.6, -0.1],
  crown: [1, 0.15, 0.2],
};

/**
 * The lower hand's place from the middle of the shoulders [left, up, forward], the way the head of
 * the mace points and how the elbows sit.
 */
const grip = (spot: V3, dir: V3, elbows: Poles = 'low', shrug = 0): Partial<Key> => ({
  held: held(spot, dir),
  L: body(0, 0, 0.3, { pole: POLES[elbows], shrug }),
  R: body(0, 0, 0.3, { pole: POLES[elbows], shrug }),
});

const STACKED = { gap: 0.1, xtop: 1 };
const CENTRE = grip([0, -0.28, 0.27], [0, 1, 0.04]);

/** Over the right shoulder, down behind the back and up over the left one. */
const OVER_RIGHT = grip([-0.1, 0.24, 0.28], [-0.36, 0.35, -0.9], 'high', 0.02);
const DROP_RIGHT = grip([-0.03, 0.47, 0.1], [-0.5, -0.4, -0.8], 'crown', 0.03);
const BEHIND = grip([0, 0.3, -0.16], [0, -1, -0.24], 'high', 0.03);
const RISE_LEFT = grip([0.03, 0.47, 0.1], [0.5, -0.4, -0.8], 'crown', 0.03);
const OVER_LEFT = grip([0.1, 0.24, 0.28], [0.36, 0.35, -0.9], 'high', 0.02);

/** One turn round the head between two times, from and back to the guard. */
const circle = (from: number, to: number): Key[] => {
  const t = (share: number) => from + (to - from) * share;
  return [
    { at: t(0.24), ...OVER_RIGHT },
    { at: t(0.36), ...DROP_RIGHT },
    { at: t(0.5), c: 1, ...BEHIND },
    { at: t(0.64), ...RISE_LEFT },
    { at: t(0.76), ...OVER_LEFT },
  ];
};

const TALL = stand(0.2);

const fullCircle = (base: Partial<Key>, loop: number, gear = mace): Move => ({
  loop,
  keys: [
    { at: 0, p: 0, c: 0.6, ...base, ...CENTRE, x: STACKED },
    { at: 0.06, p: 1, ...CENTRE },
    ...circle(0.04, 0.96).map((key, i): Key => ({ ...key, p: i < 2 ? 1 : i < 3 ? 2 : 3 })),
    { at: 0.94, p: 0, ...CENTRE },
  ],
  hands: shaftHands,
  gear,
});

/** Guard with the head of the mace tipped toward ten o'clock, on the figure's right. */
const TEN = grip([-0.07, -0.2, 0.26], [-0.62, 0.78, 0.02]);
const TWO = grip([0.07, -0.2, 0.26], [0.62, 0.78, 0.02]);
/** From ten o'clock over the near shoulder, behind the back and out to two o'clock. */
const sweepAcross = (from: number, to: number): Key[] => {
  const t = (share: number) => from + (to - from) * share;
  return [
    { at: t(0.22), ...OVER_RIGHT },
    { at: t(0.36), ...DROP_RIGHT },
    { at: t(0.5), c: 1, ...BEHIND },
    { at: t(0.64), ...RISE_LEFT },
    { at: t(0.78), ...OVER_LEFT },
    { at: t(1), c: 0.7, ...TWO },
  ];
};

/** There on one side and back on the other; `rest` is the share of the half spent still. */
const tenToTwo = (base: Partial<Key>, loop: number, rest = 0): Move => {
  const half = labelled(
    [
      { at: 0, p: 0, c: 0.7, ...base, ...TEN, x: STACKED },
      ...(rest > 0 ? [{ at: rest, ...TEN }] : []),
      ...sweepAcross(rest, 0.5).slice(0, -1),
    ],
    (i) => (i < (rest > 0 ? 2 : 1) ? 0 : 1),
  );
  const back = mirrorKeys(half).map((key): Key => ({
    ...key,
    at: key.at + 0.5,
    p: key.p === 0 ? 2 : 3,
    x: STACKED,
  }));
  return { loop, keys: [...half, ...back], hands: shaftHands, gear: mace };
};

const HALF_KNEEL: Partial<Key> = {
  ...SQUARE,
  hips: [0, 0.525, -0.1],
  legL: on(0.14, 0.32, { turn: 4, knee: [0.1, 0.2, 1] }),
  legR: kneeDown(0.13, -0.1),
};
const TALL_KNEEL: Partial<Key> = {
  ...SQUARE,
  hips: [0, 0.505, 0],
  legL: KNEEL,
  legR: KNEEL,
};
const onMat = (move: Move): Move => ({
  ...move,
  gear: (f) => {
    f.eq.floorMat.visible = true;
    mace(f);
  },
});

// ---------------------------------------------------------------------------
// Split grips: the left hand is near the head unless `xtop` says otherwise
// ---------------------------------------------------------------------------

const SPLIT = { gap: 0.34, xtop: 1 };
const SPLIT_LEFT: Partial<Key> = {
  ...SQUARE,
  hips: [0, 0.83, 0],
  legL: on(0.14, 0.24, { turn: 6, knee: [0.12, 0.1, 1] }),
  legR: on(0.16, -0.24, { turn: 24, heel: 24, knee: [0.2, 0, 1] }),
};
/** Tail hand by the right hip, head up in front of the left shoulder. */
const CHAMBER = grip([-0.17, -0.34, 0.17], [0.42, 0.62, 0.66], 'wide');
const SPEAR = grip([0.04, 0.09, 0.15], [0.18, 0.9, 0.4], 'wide', 0.03);

const thrust = (
  base: Partial<Key>,
  from: Partial<Key>,
  to: Partial<Key>,
  loop: number,
  gap = 0.34,
): Move => ({
  loop,
  keys: [
    { at: 0, p: 0, c: 0.5, ...base, ...from, x: { gap, xtop: 1 } },
    { at: 0.1, p: 1, ...from },
    { at: 0.36, p: 2, c: 1, ...to },
    { at: 0.52, p: 3, ...to },
    { at: 0.92, c: 0.6, ...from },
  ],
  hands: shaftHands,
  gear: mace,
});

/** Low outside the right hip, and arrested high in front of the left shoulder. */
const SHOVEL_LOW = grip([-0.12, -0.42, 0.26], [-0.55, -0.68, 0.45], 'wide');
const SHOVEL_HIGH = grip([-0.12, -0.18, 0.26], [0.72, 0.5, 0.42], 'wide');

/** Mace level across the chest, head out to the left. */
const LEVEL = grip([-0.21, -0.14, 0.27], [1, 0.03, 0], 'wide');
const LEVEL_WIDE = { gap: 0.42, xtop: 1 };

const FEET_BACK: Partial<Key> = {
  legL: on(0.12, -0.12, { turn: 6 }),
  legR: on(0.12, -0.12, { turn: 6 }),
};
const LEVEL_CHEST = grip([-0.21, -0.16, 0.27], [1, 0, 0], 'wide');
/** Level in front of the belt with bent elbows. */
const WAIST = grip([-0.21, -0.32, 0.24], [1, 0.04, 0], 'wide');

export const LEVER_MOVES = {
  mace_pullover: {
    loop: 4.4,
    keys: [
      { at: 0, p: 0, c: 0.6, ...TALL, ...CENTRE, x: STACKED },
      { at: 0.05, ...CENTRE },
      { at: 0.2, ...OVER_RIGHT },
      { at: 0.31, ...DROP_RIGHT },
      { at: 0.42, p: 1, c: 0.8, ...grip([0, 0.24, -0.16], [0, -1, -0.16], 'high', 0.02) },
      { at: 0.56, ...grip([0, 0.24, -0.16], [0, -1, -0.16], 'high', 0.02) },
      { at: 0.68, p: 2, c: 1, ...grip([0, 0.44, 0.06], [0, -0.25, -1], 'high', 0.03) },
      { at: 0.78, ...grip([0, 0.24, 0.3], [0, 0.8, -0.6], 'low', 0.02) },
      { at: 0.9, p: 3, c: 0.8, ...CENTRE },
    ],
    hands: shaftHands,
    gear: mace,
  },
  mace_360: fullCircle(TALL, 3.8),
  kneeling_mace_360: onMat(fullCircle(TALL_KNEEL, 3.6)),
  alternating_mace_360: {
    loop: 7,
    keys: bothSides([
      { at: 0, p: 1, c: 0.6, ...TALL, ...CENTRE, x: { gap: 0.1, xtop: -1 } },
      { at: 0.06, p: 0, x: { gap: 0.1, xtop: -1 } },
      ...circle(0.04, 0.78).map((key): Key => ({ ...key, x: { gap: 0.1, xtop: -1 } })),
      { at: 0.76, p: 1, c: 0.7, ...CENTRE },
      { at: 0.84, p: 2, x: { gap: 0.1, xtop: -1 } },
      { at: 0.97, x: { gap: 0.1, xtop: 0.8 } },
    ]).map((key): Key => ({ ...key, p: key.at >= 0.5 && key.p === 0 ? 3 : key.p })),
    hands: shaftHands,
    gear: mace,
  },
  ballistic_mace_360: {
    loop: 3,
    keys: [
      { at: 0, p: 3, c: 1, ...TALL, ...CENTRE, x: STACKED },
      { at: 0.3, p: 0, c: 0.5, ...CENTRE },
      ...circle(0.26, 0.82).map((key, i): Key => ({ ...key, p: i < 1 ? 0 : i < 3 ? 1 : 2 })),
      { at: 0.8, p: 3, c: 1, ...CENTRE },
    ],
    hands: shaftHands,
    gear: mace,
  },
  mace_ten_to_two: tenToTwo(TALL, 4),
  half_kneeling_ten_to_two: onMat(tenToTwo(HALF_KNEEL, 4)),
  mace_brake_ten_to_two: tenToTwo(TALL, 7, 0.15),
  heavy_club_circle: fullCircle(TALL, 4.2, heavyClub),
  heavy_club_gamma: {
    loop: 6,
    keys: bothSides(
      [
        { at: 0, p: 1, c: 0.6, ...TALL, ...CENTRE, x: STACKED },
        { at: 0.1, p: 0, ...CENTRE },
        ...circle(0.06, 0.94),
        { at: 0.92, p: 1, c: 0.8, ...CENTRE, x: STACKED },
      ],
      'side',
    ).map((key): Key => ({ ...key, x: STACKED })),
    hands: shaftHands,
    gear: heavyClub,
  },
  ten_to_two_spear_press: {
    loop: 7,
    keys: bothSides([
      { at: 0, p: 0, c: 0.7, ...TALL, ...TEN, x: { gap: 0.1, xtop: 1 } },
      ...sweepAcross(0, 0.56),
      { at: 0.66, p: 1, ...grip([-0.08, -0.2, 0.25], [0.58, 0.76, 0.24], 'wide'), x: SPLIT },
      { at: 0.69, p: 2, ...grip([-0.05, -0.13, 0.22], [0.46, 0.83, 0.3], 'wide'), x: SPLIT },
      { at: 0.8, c: 1, ...SPEAR, x: SPLIT },
      {
        at: 0.84,
        p: 3,
        ...grip([0.05, 0.01, 0.18], [0.3, 0.88, 0.3], 'wide', 0.02),
        x: { gap: 0.3, xtop: 1 },
      },
      { at: 0.94, ...TWO, x: { gap: 0.2, xtop: 1 } },
    ]),
    hands: shaftHands,
    gear: mace,
  },
  spear_lockout_hold: {
    loop: 4.5,
    isHold: true,
    keys: [
      { at: 0, p: 0, c: 0.85, ...SPLIT_LEFT, ...SPEAR, x: SPLIT },
      { at: 0.25, p: 1, round: -1.4 },
      { at: 0.5, p: 2, c: 1, round: 0 },
      { at: 0.75, p: 3, round: -1.4 },
    ],
    hands: shaftHands,
    gear: mace,
  },
  stick_redondo: {
    loop: 2.2,
    keys: [
      { at: 0, p: 0, c: 0.5, ...SPLIT_RIGHT(), ...stick([0.08, 0.08, 0.3], [0.25, 0.8, 0.3]) },
      { at: 0.16, ...stick([-0.1, 0.3, 0.2], [0.7, 0.4, -0.5]) },
      { at: 0.3, p: 1, ...stick([0.02, 0.36, 0.02], [0.35, -0.35, -0.85]) },
      { at: 0.44, ...stick([0.16, 0.34, 0.06], [0.75, 0.25, -0.5]) },
      { at: 0.56, p: 2, c: 1, twist: 6, ...stick([0.08, 0.12, 0.4], [0.1, 0.6, 0.75]) },
      { at: 0.7, twist: 16, ...stick([-0.16, -0.2, 0.36], [-0.65, -0.3, 0.65]) },
      { at: 0.84, p: 3, c: 0.6, twist: 10, ...stick([-0.22, -0.02, 0.26], [-0.8, 0.5, 0.1]) },
      { at: 0.93, twist: 3, ...stick([-0.1, 0.06, 0.3], [-0.3, 0.9, 0.2]) },
    ],
    gear: oneHandStick,
  },

  diagonal_mace_row: {
    loop: 3.4,
    keys: bothSides(
      [
        {
          at: 0,
          p: 3,
          c: 0.5,
          ...stand(0.3),
          hips: [0, 0.77, -0.1],
          lean: 22,
          ...grip([0, -0.4, 0.34], [0.05, 1, 0.1], 'wide'),
          x: { gap: 0.42, xtop: 0 },
        },
        {
          at: 0.24,
          x: { gap: 0.42, xtop: 1 },
          ...grip([-0.12, -0.34, 0.32], [0.8, 0.5, 0.2], 'wide'),
        },
        {
          at: 0.5,
          p: 0,
          c: 1,
          hips: [0.05, 0.8, -0.08],
          twist: -24,
          hipTwist: -10,
          ...grip([-0.27, -0.27, 0.1], [0.78, 0.42, 0.5], 'wide'),
          x: { gap: 0.46, xtop: 1 },
        },
        {
          at: 0.62,
          twist: -24,
          hips: [0.05, 0.8, -0.08],
          hipTwist: -10,
          x: { gap: 0.46, xtop: 1 },
        },
        {
          at: 0.84,
          x: { gap: 0.42, xtop: 1 },
          ...grip([-0.1, -0.36, 0.33], [0.75, 0.55, 0.2], 'wide'),
        },
      ],
      'side',
    ),
    hands: shaftHands,
    gear: mace,
  },
  mace_uppercut_360: {
    loop: 5.4,
    keys: [
      { at: 0, p: 0, c: 0.6, ...TALL, ...CENTRE, x: STACKED },
      ...circle(0, 0.5),
      {
        at: 0.5,
        p: 1,
        ...grip([-0.12, -0.26, 0.24], [0.55, 0.75, 0.3], 'wide'),
        x: { gap: 0.26, xtop: 1 },
      },
      { at: 0.58, p: 2, twist: -14, ...grip([-0.14, -0.3, 0.2], [0.55, 0.7, 0.4], 'wide') },
      { at: 0.7, c: 1, twist: 12, ...grip([0.02, 0.02, 0.44], [-0.12, 0.85, 0.5], 'wide', 0.02) },
      { at: 0.76, twist: 12, ...grip([0.02, 0.02, 0.44], [-0.12, 0.85, 0.5], 'wide', 0.02) },
      { at: 0.92, p: 3, c: 0.6, twist: 0, ...CENTRE, x: STACKED },
    ],
    hands: shaftHands,
    gear: mace,
  },
  gravedigger_scoop: {
    loop: 3.8,
    keys: [
      {
        at: 0,
        p: 0,
        c: 0.6,
        ...SPLIT_LEFT,
        hips: [0, 0.76, -0.04],
        lean: 24,
        twist: -20,
        ...SHOVEL_LOW,
        x: SPLIT,
      },
      { at: 0.12, p: 1, twist: -20, ...SHOVEL_LOW },
      {
        at: 0.28,
        hips: [0, 0.8, 0.02],
        lean: 12,
        ...grip([-0.13, -0.32, 0.3], [0.12, -0.15, 1], 'wide'),
      },
      { at: 0.46, p: 2, c: 1, hips: [0, 0.83, 0.04], lean: 0, twist: 14, ...SHOVEL_HIGH },
      { at: 0.56, p: 3, twist: 14, ...SHOVEL_HIGH },
      {
        at: 0.76,
        hips: [0, 0.8, 0.02],
        lean: 12,
        twist: 0,
        ...grip([-0.13, -0.32, 0.3], [0.12, -0.15, 1], 'wide'),
      },
    ],
    hands: shaftHands,
    gear: mace,
  },
  gravedigger_chop: {
    loop: 3,
    keys: bothSides(
      [
        {
          at: 0,
          p: 0,
          c: 0.6,
          ...stand(0.26),
          hips: [0, 0.83, -0.02],
          twist: 16,
          hipTwist: 10,
          ...grip([-0.05, -0.1, 0.26], [0.5, 0.82, 0.1], 'wide'),
          x: { gap: 0.3, xtop: 1 },
        },
        { at: 0.14, twist: 16, hipTwist: 10, x: { gap: 0.3, xtop: 1 } },
        { at: 0.36, lean: 12, twist: 0, ...grip([-0.07, -0.18, 0.34], [0.1, 0.2, 1], 'wide') },
        {
          at: 0.54,
          p: 1,
          c: 1,
          hips: [0, 0.72, -0.12],
          lean: 26,
          twist: -20,
          hipTwist: -14,
          legL: on(0.26, 0, { turn: -14, heel: 26, knee: [-0.1, 0, 1] }),
          ...grip([-0.08, -0.34, 0.3], [-0.6, -0.62, 0.5], 'wide'),
          x: { gap: 0.3, xtop: 1 },
        },
        { at: 0.64, x: { gap: 0.3, xtop: 1 } },
        {
          at: 0.84,
          hips: [0, 0.8, -0.04],
          lean: 10,
          twist: -18,
          ...grip([0.02, -0.14, 0.47], [-0.75, 0.25, 0.6], 'wide'),
          x: { gap: 0.3, xtop: 0 },
        },
      ],
      'side',
    ),
    hands: shaftHands,
    gear: mace,
  },
  bayonet_press: thrust(
    TALL,
    grip([-0.12, -0.3, 0.2], [0.45, 0.72, 0.5], 'wide'),
    grip([-0.04, -0.12, 0.26], [0.2, 0.7, 0.68], 'wide'),
    3.6,
    0.3,
  ),
  prayer_press: {
    loop: 3.8,
    keys: [
      { at: 0, p: 0, c: 0.5, ...TALL, ...CENTRE, x: STACKED },
      { at: 0.1, p: 1, ...CENTRE },
      { at: 0.4, p: 2, c: 1, ...grip([0, 0.36, 0.1], [0, 1, 0], 'wide', 0.03) },
      { at: 0.54, p: 3, ...grip([0, 0.36, 0.1], [0, 1, 0], 'wide', 0.03) },
      { at: 0.92, ...CENTRE },
    ],
    hands: shaftHands,
    gear: mace,
  },
  switch_grip_overhead_flow: {
    loop: 4.6,
    keys: bothSides(
      [
        {
          at: 0,
          p: 0,
          c: 0.7,
          ...stand(0.24),
          hips: [0.03, 0.83, -0.02],
          twist: -10,
          ...grip([-0.13, -0.28, 0.24], [0.62, 0.75, 0.1], 'wide'),
          x: { gap: 0.34, xtop: 1 },
        },
        { at: 0.16, x: { gap: 0.34, xtop: 1 } },
        {
          at: 0.44,
          hips: [0, 0.86, 0],
          twist: 0,
          ...grip([0, 0.0, 0.32], [0.12, 1, 0.05], 'wide', 0.01),
          x: { gap: 0.2, xtop: 0.5 },
        },
        {
          at: 0.62,
          p: 1,
          c: 1,
          ...grip([0, 0.24, 0.2], [0, 1, 0.02], 'wide', 0.03),
          x: { gap: 0.14, xtop: 0 },
        },
        {
          at: 0.8,
          ...grip([0, -0.02, 0.32], [-0.12, 1, 0.05], 'wide', 0.01),
          x: { gap: 0.2, xtop: -0.5 },
        },
      ],
      'side',
    ),
    hands: shaftHands,
    gear: mace,
  },
  mace_back_pendulum: {
    loop: 4.4,
    keys: [
      {
        at: 0,
        p: 2,
        c: 0.7,
        ...TALL,
        ...grip([0, 0.3, -0.16], [0, -1, -0.2], 'high', 0.03),
        x: STACKED,
      },
      {
        at: 0.25,
        p: 3,
        c: 0.9,
        bend: 3,
        ...grip([0.03, 0.31, -0.15], [-0.62, -0.8, -0.24], 'high', 0.03),
      },
      { at: 0.5, p: 0, c: 0.7, bend: 0, ...grip([0, 0.3, -0.16], [0, -1, -0.2], 'high', 0.03) },
      {
        at: 0.75,
        p: 1,
        c: 0.9,
        bend: -3,
        ...grip([-0.03, 0.31, -0.15], [0.62, -0.8, -0.24], 'high', 0.03),
      },
    ],
    hands: shaftHands,
    gear: mace,
  },
  heavy_club_flag_press: {
    loop: 4.6,
    keys: [
      { at: 0, p: 0, c: 0.6, ...TALL, ...CENTRE, x: STACKED },
      { at: 0.08, p: 1, ...CENTRE },
      { at: 0.34, p: 2, c: 1, ...grip([0, -0.1, 0.47], [0, 1, 0.02], 'low') },
      { at: 0.64, p: 3, ...grip([0, -0.1, 0.47], [0, 1, 0.02], 'low') },
      { at: 0.94, ...CENTRE },
    ],
    hands: shaftHands,
    gear: heavyClub,
  },
  mace_rotational_lunge: {
    loop: 6,
    keys: bothSides([
      {
        at: 0,
        p: 3,
        c: 0.5,
        ...stand(0.12),
        hips: [0, 0.875, -0.12],
        ...FEET_BACK,
        ...LEVEL_CHEST,
        x: { gap: 0.42, xtop: 1 },
      },
      { at: 0.08, p: 0, x: { gap: 0.42, xtop: 1 } },
      {
        at: 0.2,
        hips: [0, 0.84, 0.02],
        legL: on(0.12, 0.16, { y: 0.1, turn: 4 }),
        x: { gap: 0.42, xtop: 1 },
      },
      {
        at: 0.36,
        p: 1,
        hips: [0, 0.6, 0.14],
        legL: on(0.12, 0.42, { turn: 4, knee: [0.1, 0.1, 1] }),
        legR: on(0.12, -0.12, { turn: 0, heel: 52, knee: [0.05, -0.2, 1] }),
      },
      {
        at: 0.5,
        p: 2,
        c: 1,
        hips: [0, 0.56, 0.14],
        twist: 34,
        ...grip([-0.2, -0.2, 0.28], [1, -0.05, 0.1], 'wide'),
        x: { gap: 0.42, xtop: 1 },
      },
      { at: 0.6, twist: 34, hips: [0, 0.56, 0.14], x: { gap: 0.42, xtop: 1 } },
      { at: 0.68, p: 3, hips: [0, 0.62, 0.13], twist: 6, x: { gap: 0.42, xtop: 1 } },
      {
        at: 0.79,
        hips: [0, 0.84, 0.0],
        twist: 0,
        legL: on(0.12, 0.14, { y: 0.1, turn: 4 }),
        legR: on(0.12, -0.12, { turn: 6 }),
        ...grip([-0.1, -0.16, 0.3], [0.7, 0.7, 0.1], 'wide'),
        x: { gap: 0.3, xtop: 0.6 },
      },
      {
        at: 0.89,
        hips: [0, 0.875, -0.12],
        ...FEET_BACK,
        ...grip([0, -0.18, 0.3], [0, 1, 0.05], 'wide'),
        x: { gap: 0.28, xtop: 0 },
      },
    ]),
    hands: shaftHands,
    gear: mace,
  },
  mace_offset_squat: {
    loop: 7,
    keys: bothSides([
      { at: 0, p: 0, c: 0.6, ...stand(0.24), ...LEVEL, x: LEVEL_WIDE },
      { at: 0.1, p: 1, ...LEVEL, x: LEVEL_WIDE },
      { at: 0.38, p: 2, c: 1, ...squat(0.95, 18), ...LEVEL, x: LEVEL_WIDE },
      { at: 0.46, ...squat(0.95, 18), x: LEVEL_WIDE },
      { at: 0.7, ...stand(0.24), ...LEVEL, x: LEVEL_WIDE },
      { at: 0.72, p: 3, ...LEVEL, x: LEVEL_WIDE },
      {
        at: 0.86,
        ...grip([0, -0.18, 0.3], [0, 1, 0.05], 'wide'),
        x: { gap: 0.26, xtop: 0 },
      },
    ]),
    hands: shaftHands,
    gear: mace,
  },
  mace_archer_press: {
    loop: 4.4,
    keys: [
      { at: 0, p: 0, c: 0.6, ...stand(0.22), ...LEVEL, x: { gap: 0.38, xtop: 1 } },
      { at: 0.1, p: 1, ...LEVEL },
      {
        at: 0.4,
        p: 2,
        c: 1,
        ...grip([0.02, -0.1, 0.24], [1, 0.05, -0.08], 'wide'),
        x: { gap: 0.62, xtop: 1 },
      },
      {
        at: 0.58,
        p: 3,
        ...grip([0.02, -0.1, 0.24], [1, 0.05, -0.08], 'wide'),
        x: { gap: 0.62, xtop: 1 },
      },
      { at: 0.92, ...LEVEL, x: { gap: 0.38, xtop: 1 } },
    ],
    hands: shaftHands,
    gear: mace,
  },
  mace_ballistic_switch: {
    loop: 3.6,
    keys: bothSides(
      [
        {
          at: 0,
          p: 0,
          c: 1,
          ...stand(0.24),
          hips: [0, 0.83, -0.02],
          ...WAIST,
          x: { gap: 0.42, xtop: 1 },
        },
        { at: 0.34, c: 0.6, ...stand(0.24), ...WAIST, x: { gap: 0.42, xtop: 1 } },
        {
          at: 0.52,
          p: 1,
          c: 0.8,
          ...grip([-0.1, -0.14, 0.34], [0.75, 0.66, 0.05], 'wide', 0.02),
          x: { gap: 0.32, xtop: 1 },
        },
        {
          at: 0.68,
          ...grip([0, -0.08, 0.34], [0, 1, 0.05], 'wide', 0.02),
          x: { gap: 0.2, xtop: 0 },
        },
        {
          at: 0.84,
          ...grip([0.1, -0.14, 0.34], [-0.75, 0.66, 0.05], 'wide', 0.02),
          x: { gap: 0.32, xtop: -1 },
        },
      ],
      'side',
    ),
    hands: shaftHands,
    gear: mace,
  },
  spear_press: thrust(TALL, CHAMBER, SPEAR, 4),
  split_stance_spear_press: thrust(
    {
      ...SPLIT_LEFT,
      hips: [0, 0.74, 0.02],
      legL: on(0.12, 0.34, { turn: 4 }),
      legR: on(0.14, -0.38, { turn: 10, heel: 40, knee: [0.1, 0, 1] }),
    },
    grip([-0.12, -0.32, 0.18], [0.36, 0.86, 0.36], 'wide'),
    grip([0, 0.06, 0.16], [0.18, 0.94, 0.28], 'wide', 0.025),
    5,
  ),
} satisfies Record<string, Move>;

function SPLIT_RIGHT(): Partial<Key> {
  return {
    ...SQUARE,
    hips: [0, 0.82, 0],
    legR: on(0.14, 0.2, { turn: 8, knee: [0.15, 0.1, 1] }),
    legL: on(0.16, -0.22, { turn: 26, heel: 22, knee: [0.25, 0, 1] }),
    L: GUARD,
  };
}

/** One-handed stick in the left hand; spot and direction as for `grip`. */
function stick(spot: V3, dir: V3): Partial<Key> {
  return {
    L: body(spot[0] - 0.1, spot[1], spot[2], { thumb: dir, pole: [0.8, -0.35, 0.1] }),
    R: GUARD,
  };
}

function oneHandStick(f: Frame) {
  const { root } = f.eq.use('mobilityDowel');
  const dir = f.thumb('L');
  root.scale.set(0.5, 1.15, 1.15);
  const { hand } = solveArm(f.pose, 'L');
  root.quaternion.setFromUnitVectors(vec(1, 0, 0), dir);
  root.position.copy(hand).addScaledVector(dir, 0.26);
  applyThumbGrip(f.pose, dir, undefined);
}
