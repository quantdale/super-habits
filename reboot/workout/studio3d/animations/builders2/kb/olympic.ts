import type * as THREE from 'three';
import { SIDES, sign } from '@/reboot/workout/studio3d/animations/builders/core/kit';
import {
  held,
  heldAt,
  type Frame,
  type HandKey,
  type Key,
  type Move,
  type V3,
} from '@/reboot/workout/studio3d/animations/builders2/kb/reel';
import {
  barThrough,
  dumbbells,
  sandbag,
  sandbagHands,
} from '@/reboot/workout/studio3d/animations/builders2/kb/gear';
import {
  HIGH,
  SQUARE,
  body,
  on,
  overhead,
  squat,
  stand,
} from '@/reboot/workout/studio3d/animations/builders2/kb/poses';

/** Olympic lifts: `held` is the middle of the bar, the extra number `grip` half the hand spacing. */

const CLEAN = 0.29;
const SNATCH = 0.43;

type Elbows = 'long' | 'high' | 'front' | 'under' | 'up' | 'rack' | 'out';
const POLES: Record<Elbows, V3> = {
  long: [0.6, 0, -0.8],
  high: [1, 0.55, -0.15],
  rack: [0.62, -0.45, 0.72],
  front: [0.68, -0.35, 0.65],
  out: [0.92, -0.25, -0.1],
  under: [0.35, -0.9, -0.3],
  up: [0.9, -0.2, 0.2],
};
const arms = (elbows: Elbows, shrug = 0): Partial<Key> => ({
  L: body(0, 0, 0.3, { pole: POLES[elbows], shrug }),
  R: body(0, 0, 0.3, { pole: POLES[elbows], shrug }),
});

/** Bar measured from the chest, or in the room. */
export const bar = (
  up: number,
  fwd: number,
  grip: number,
  elbows: Elbows,
  shrug = 0,
): Partial<Key> => ({ held: held([0, up, fwd]), x: { grip }, ...arms(elbows, shrug) });
const barAt = (y: number, z: number, grip: number, elbows: Elbows = 'long'): Partial<Key> => ({
  held: heldAt([0, y, z]),
  x: { grip },
  ...arms(elbows),
});

/** Straight up over the shoulders of a trunk that leans forward by `lean` degrees. */
const lockedOut = (grip: number, lean = 0, z = 0): Partial<Key> => {
  const l = (lean * Math.PI) / 180;
  const h = Math.sqrt(0.545 ** 2 - (grip - 0.196) ** 2);
  return {
    held: held([0, h * Math.cos(l) + z * Math.sin(l), -h * Math.sin(l) + z * Math.cos(l)]),
    x: { grip },
    ...arms('up', 0.035),
  };
};

export function barHands(f: Frame) {
  for (const side of SIDES) {
    f.pose[`hand${side}`].copy(f.held.at).addScaledVector(f.held.dir, sign(side) * f.x.grip);
  }
}
const through = (f: Frame, object: THREE.Object3D) => {
  barThrough(f, object);
  object.position.copy(f.held.at);
};
export const barGear = (f: Frame) => through(f, f.eq.barbell);
const dowelGear = (f: Frame) => through(f, f.eq.use('mobilityDowel').root);

const STANCE = 0.16;
const TALL = stand(STANCE);
const SQUAT_FEET: Partial<Key> = {
  legL: on(0.25, 0, { turn: 24, knee: [0.55, 0.1, 1] }),
  legR: on(0.25, 0, { turn: 24, knee: [0.55, 0.1, 1] }),
};
const HOPPING: Partial<Key> = {
  legL: on(0.21, 0, { turn: 18, y: 0.035, knee: [0.45, 0.1, 1] }),
  legR: on(0.21, 0, { turn: 18, y: 0.035, knee: [0.45, 0.1, 1] }),
};
const TIPTOE: Partial<Key> = {
  hips: [0, 0.94, 0.03],
  lean: -4,
  chin: 0,
  round: 0,
  legL: on(STANCE, 0, { heel: 30 }),
  legR: on(STANCE, 0, { heel: 30 }),
};
const FLAT: Partial<Key> = {
  legL: on(STANCE, 0, { turn: 12 }),
  legR: on(STANCE, 0, { turn: 12 }),
};

// Pull ---------------------------------------------------------------------

/** Plates on the floor, back set. The wider the grip the lower the hips. */
const onFloor = (grip: number): Partial<Key> => ({
  hips: [0, grip > 0.35 ? 0.47 : 0.52, -0.3],
  lean: grip > 0.35 ? 62 : 58,
  chin: -24,
  ...barAt(0.228, 0.12, grip),
});
const belowKnee = (grip: number): Partial<Key> => ({
  hips: [0, 0.68, -0.32],
  lean: 60,
  chin: -22,
  ...barAt(grip > 0.35 ? 0.47 : 0.42, 0.15, grip),
});
const aboveKnee = (grip: number): Partial<Key> => ({
  hips: [0, 0.77, -0.24],
  lean: grip > 0.35 ? 48 : 44,
  chin: -16,
  ...barAt(grip > 0.35 ? 0.65 : 0.61, 0.135, grip),
});
/** Bar on the thighs with the knees soft again, just before the drive. */
const powerSpot = (grip: number): Partial<Key> => ({
  hips: [0, 0.82, -0.08],
  lean: 14,
  chin: 0,
  ...barAt(grip > 0.35 ? 0.82 : 0.76, 0.115, grip),
});
const hanging = (grip: number): Partial<Key> => ({
  ...TALL,
  ...bar(grip > 0.35 ? -0.455 : -0.5, 0.135, grip, 'long'),
});
const reaching = (grip: number): Partial<Key> => ({
  ...TIPTOE,
  ...bar(grip > 0.35 ? -0.42 : -0.46, 0.14, grip, 'long', 0.035),
});
const pulledHigh = (grip: number): Partial<Key> => ({
  ...TIPTOE,
  ...bar(grip > 0.35 ? -0.1 : -0.12, 0.17, grip, 'high', 0.03),
});

// Catch --------------------------------------------------------------------

const RACK = bar(0.045, 0.125, 0.23, 'rack', 0.01);
const TRAPS = (grip: number) => bar(0.05, -0.1, grip, 'under');
/** Behind the neck on its way over the head. */
const BEHIND_HEAD = (grip: number) => bar(0.3, -0.13, grip, 'under', 0.02);
const PAST_FACE = (grip: number) => bar(0.26, 0.17, grip, 'front', 0.02);
const WHIPPING = bar(-0.02, 0.2, 0.27, 'out', 0.02);

const DIP: Partial<Key> = { ...SQUARE, hips: [0, 0.79, -0.02], lean: 2, ...FLAT };
const DEEP = (lean = 24): Partial<Key> => ({ ...squat(1, lean), chin: -6 });
const SPLIT: Partial<Key> = {
  ...SQUARE,
  hips: [0, 0.7, 0.02],
  legL: on(0.13, 0.36, { turn: 2, knee: [0.1, 0.1, 1] }),
  legR: on(0.13, -0.38, { turn: 4, heel: 44, knee: [0.1, -0.1, 1] }),
};
const SPLITTING: Partial<Key> = {
  hips: [0, 0.86, 0.02],
  legL: on(0.14, 0.18, { y: 0.06, turn: 4 }),
  legR: on(0.14, -0.2, { y: 0.04, turn: 6, heel: 30, knee: [0.1, 0, 1] }),
};
const FRONT_FOOT_BACK: Partial<Key> = {
  hips: [0, 0.8, -0.1],
  legL: on(0.14, 0.02, { turn: 6 }),
  legR: on(0.13, -0.38, { turn: 4, heel: 40, knee: [0.1, 0, 1] }),
};
/** Split catch between `from` and `to`, then the front foot and the rear foot step together. */
const splitCatch = (from: number, to: number, top: (grip: number) => Partial<Key>): Key[] => {
  const t = (share: number) => from + (to - from) * share;
  return [
    { at: t(0), ...SPLITTING },
    { at: t(0.14), c: 1, ...SPLIT, ...top(CLEAN) },
    { at: t(0.5), c: 0.9, ...SPLIT, ...top(CLEAN) },
    { at: t(0.75), ...FRONT_FOOT_BACK },
    { at: t(1), c: 0.7, ...TALL, ...FLAT, ...top(CLEAN) },
  ];
};

/** Floor to rack with the knees catching a little: from `from` to `to`. */
const powerClean = (from: number, to: number): Key[] => {
  const t = (share: number) => from + (to - from) * share;
  return [
    { at: t(0), c: 0.7, ...TALL, ...onFloor(CLEAN) },
    { at: t(0.2), c: 0.8, ...belowKnee(CLEAN) },
    { at: t(0.36), ...powerSpot(CLEAN) },
    { at: t(0.55), c: 1, ...reaching(CLEAN) },
    { at: t(0.73), ...FLAT, hips: [0, 0.88, 0], lean: 0, ...WHIPPING },
    { at: t(0.87), c: 0.9, ...FLAT, ...squat(0.28, 8), ...RACK },
    { at: t(1), c: 0.6, ...TALL, ...RACK },
  ];
};
/** Rack or shoulders back down to the floor. */
const putDown = (from: number, to: number): Key[] => {
  const t = (share: number) => from + (to - from) * share;
  return [
    { at: t(0), c: 0.5, ...TALL, ...RACK },
    { at: t(0.22), ...bar(-0.24, 0.18, 0.28, 'out') },
    { at: t(0.41), ...hanging(CLEAN) },
    { at: t(0.65), ...aboveKnee(CLEAN) },
    { at: t(0.82), ...belowKnee(CLEAN) },
  ];
};

const highPull = (grip: number, low: Partial<Key>, loop: number): Move => ({
  loop,
  keys: [
    { at: 0, p: 0, c: 0.4, ...hanging(grip) },
    { at: 0.08, ...hanging(grip) },
    { at: 0.36, p: 1, c: 0.7, ...low },
    { at: 0.46, p: 2, ...low },
    { at: 0.55, c: 1, ...powerSpot(grip) },
    { at: 0.63, ...reaching(grip) },
    { at: 0.71, p: 3, ...pulledHigh(grip) },
    { at: 0.75, ...pulledHigh(grip) },
    { at: 0.86, c: 0.5, ...FLAT, hips: [0, 0.86, 0], lean: 0, ...bar(-0.32, 0.17, grip, 'high') },
    { at: 0.95, ...hanging(grip) },
  ],
  hands: barHands,
  gear: barGear,
});

type Balance = {
  loop: number;
  /** Dip and drive before going under. */
  dip: boolean;
  /** Feet stay planted in the squat stance. */
  planted?: boolean;
  /** Pushes slowly under a bar that hardly moves. */
  slow?: boolean;
  front?: boolean;
  light?: boolean;
};
function snatchBalance({ loop, dip, planted, slow, front, light }: Balance): Move {
  const grip = front ? 0.34 : SNATCH;
  const start = front ? RACK : TRAPS(grip);
  const passing = front ? PAST_FACE(grip) : BEHIND_HEAD(grip);
  const base: Partial<Key> = planted || slow ? { ...stand(0.25), ...SQUAT_FEET } : TALL;
  const catchAt = slow ? 0.42 : 0.32;
  const under: Key[] = slow
    ? [{ at: 0.24, p: 1, c: 0.9, ...squat(0.5, 12), chin: 0, ...bar(0.3, -0.12, grip, 'under') }]
    : [
        ...(dip
          ? [
              { at: 0.16, c: 0.7, ...DIP, ...(planted ? SQUAT_FEET : {}), ...start } as Key,
              {
                at: 0.23,
                p: 1,
                c: 1,
                ...TIPTOE,
                ...(planted ? { ...SQUAT_FEET, hips: [0, 0.875, 0] as V3 } : {}),
                ...start,
              } as Key,
            ]
          : []),
        {
          at: 0.27,
          p: 1,
          ...(planted ? {} : HOPPING),
          hips: [0, 0.74, -0.08],
          lean: 10,
          ...passing,
        },
      ];
  return {
    loop,
    keys: [
      { at: 0, p: 0, c: 0.5, ...base, ...start },
      { at: dip ? 0.09 : slow ? 0.08 : 0.2, ...base, ...start },
      ...under,
      { at: catchAt, p: 2, c: 1, ...SQUAT_FEET, ...DEEP(), ...lockedOut(grip, 24, 0.03) },
      { at: catchAt + 0.14, p: 3, ...SQUAT_FEET, ...DEEP(), ...lockedOut(grip, 24, 0.03) },
      { at: 0.68, c: 0.7, hips: [0, 0.865, 0], lean: 0, chin: 0, ...lockedOut(grip) },
      { at: 0.78, ...lockedOut(grip) },
      { at: 0.86, ...passing, ...(planted || slow ? {} : HOPPING) },
      { at: 0.94, c: 0.5, ...base, ...(front ? {} : { hips: [0, 0.84, -0.01] as V3 }), ...start },
    ],
    hands: barHands,
    gear: light ? dowelGear : barGear,
  };
}

// Dumbbells ----------------------------------------------------------------

const both = (hand: HandKey): Partial<Key> => ({ L: hand, R: hand });
const DB_HANG = both(body(0.05, -0.51, 0.04, { thumb: [0, 0, 1], pole: [0.4, 0, -0.9] }));
const DB_LOW = both(body(0.06, -0.42, 0.3, { thumb: [0, 0.4, 0.9], pole: [0.4, 0, -0.9] }));
const DB_RACK = both(body(0.05, 0.06, 0.17, { thumb: [0.05, 0.25, -1], pole: [0.25, -0.7, 0.8] }));
const DB_HIGH = both({ ...HIGH, o: [...HIGH.o.slice(0, 3), 0.6, 0.6, 0.5, ...HIGH.o.slice(6)] });
const DB_TOP = both(overhead({ bell: 0, thumb: [0, 0, -1] }));

// Sandbag ------------------------------------------------------------------

/** Hanging from the top seam, for a pull. */
const OVER = { along: 0.13, under: -0.09, round: 0.02 };
const BAG = { along: 0.17, under: 0.1, round: 0.02 };
export const bag = (up: number, fwd: number, elbows: Elbows, shrug = 0): Partial<Key> => ({
  held: held([0, up, fwd]),
  x: BAG,
  ...arms(elbows, shrug),
});
export const BAG_CHEST = bag(0, 0.2, 'rack');
export const BAG_TOP = bag(0.62, 0.0, 'up', 0.035);
const BAG_PAST = bag(0.32, 0.24, 'front', 0.02);

export const OLYMPIC_MOVES = {
  hang_snatch_high_pull: highPull(SNATCH, aboveKnee(SNATCH), 3.6),
  hang_clean_high_pull: highPull(CLEAN, aboveKnee(CLEAN), 3.6),
  high_hang_snatch_pull: {
    loop: 2.6,
    keys: [
      { at: 0, p: 0, c: 0.5, ...hanging(SNATCH) },
      { at: 0.12, ...hanging(SNATCH) },
      { at: 0.3, p: 1, c: 0.8, ...powerSpot(SNATCH) },
      { at: 0.42, c: 1, ...reaching(SNATCH) },
      { at: 0.54, p: 2, ...pulledHigh(SNATCH) },
      { at: 0.6, ...pulledHigh(SNATCH) },
      {
        at: 0.78,
        p: 3,
        c: 0.5,
        ...FLAT,
        hips: [0, 0.86, 0],
        lean: 0,
        ...bar(-0.3, 0.17, SNATCH, 'high'),
      },
      { at: 0.92, ...hanging(SNATCH) },
    ],
    hands: barHands,
    gear: barGear,
  },
  below_knee_clean_pull: {
    loop: 5,
    keys: [
      { at: 0, p: 0, c: 0.5, ...hanging(CLEAN) },
      { at: 0.06, ...hanging(CLEAN) },
      { at: 0.19, ...aboveKnee(CLEAN) },
      { at: 0.32, c: 0.7, ...belowKnee(CLEAN) },
      { at: 0.36, p: 1, c: 0.85, ...belowKnee(CLEAN) },
      { at: 0.56, p: 2, ...belowKnee(CLEAN) },
      { at: 0.66, ...powerSpot(CLEAN) },
      { at: 0.74, p: 3, c: 1, ...reaching(CLEAN) },
      { at: 0.82, ...reaching(CLEAN) },
      { at: 0.92, c: 0.5, ...hanging(CLEAN), ...FLAT },
    ],
    hands: barHands,
    gear: barGear,
  },
  panda_pull: {
    loop: 4.4,
    keys: [
      { at: 0, p: 0, c: 0.4, ...hanging(SNATCH) },
      { at: 0.06, ...hanging(SNATCH) },
      { at: 0.2, ...aboveKnee(SNATCH) },
      { at: 0.32, ...onFloor(SNATCH) },
      { at: 0.36, p: 1, c: 0.7, ...onFloor(SNATCH) },
      { at: 0.44, ...onFloor(SNATCH) },
      { at: 0.53, p: 2, c: 0.8, ...belowKnee(SNATCH) },
      { at: 0.6, ...powerSpot(SNATCH) },
      { at: 0.65, c: 1, ...reaching(SNATCH) },
      {
        at: 0.73,
        p: 3,
        ...FLAT,
        hips: [0, 0.74, -0.06],
        lean: 8,
        ...bar(-0.02, 0.17, SNATCH, 'high', 0.03),
      },
      { at: 0.78, hips: [0, 0.74, -0.06], ...bar(-0.02, 0.17, SNATCH, 'high', 0.03) },
      { at: 0.94, c: 0.4, ...hanging(SNATCH) },
    ],
    hands: barHands,
    gear: barGear,
  },
  sandbag_high_pull: {
    loop: 3,
    keys: [
      {
        at: 0,
        p: 3,
        c: 1,
        ...stand(0.2),
        ...TIPTOE_WIDE(),
        held: held([0, -0.2, 0.24]),
        x: OVER,
        ...arms('high', 0.03),
      },
      { at: 0.06, held: held([0, -0.2, 0.24]) },
      { at: 0.22, p: 0, c: 0.5, ...stand(0.2), held: held([0, -0.52, 0.27]), ...arms('long') },
      {
        at: 0.42,
        p: 1,
        c: 0.7,
        hips: [0, 0.74, -0.27],
        lean: 58,
        chin: -18,
        held: heldAt([0, 0.33, 0.33]),
        x: OVER,
        ...arms('long'),
      },
      { at: 0.56, p: 2, held: heldAt([0, 0.33, 0.33]) },
      { at: 0.66, hips: [0, 0.82, -0.14], lean: 26, held: heldAt([0, 0.66, 0.31]) },
      { at: 0.74, c: 1, ...stand(0.2), held: held([0, -0.53, 0.28]), ...arms('long', 0.03) },
      { at: 0.8, ...TIPTOE_WIDE(), held: held([0, -0.46, 0.28]), ...arms('high', 0.03) },
    ],
    hands: sandbagHands,
    gear: sandbag,
  },

  snatch_grip_push_press: {
    loop: 3.8,
    keys: [
      { at: 0, p: 0, c: 0.5, ...TALL, ...TRAPS(SNATCH) },
      { at: 0.1, ...TRAPS(SNATCH) },
      { at: 0.22, p: 1, c: 0.8, ...DIP, ...TRAPS(SNATCH) },
      { at: 0.31, p: 2, c: 1, ...TIPTOE, ...bar(0.08, -0.1, SNATCH, 'under', 0.02) },
      { at: 0.38, ...BEHIND_HEAD(SNATCH) },
      { at: 0.46, p: 3, ...TALL, ...lockedOut(SNATCH) },
      { at: 0.7, c: 0.8, ...lockedOut(SNATCH) },
      { at: 0.82, ...BEHIND_HEAD(SNATCH) },
      { at: 0.91, c: 0.6, ...TALL, hips: [0, 0.82, -0.02], ...TRAPS(SNATCH) },
    ],
    hands: barHands,
    gear: barGear,
  },
  snatch_balance: snatchBalance({ loop: 5, dip: true }),
  squat_jerk: snatchBalance({ loop: 5, dip: true, front: true }),
  dowel_snatch_balance: snatchBalance({ loop: 5, dip: true, light: true }),
  heaving_snatch_balance: snatchBalance({ loop: 5, dip: true, planted: true }),
  pressing_snatch_balance: snatchBalance({ loop: 6, dip: false, slow: true }),
  drop_snatch: snatchBalance({ loop: 4.6, dip: false }),
  overhead_box_squat: {
    loop: 5.6,
    keys: [
      { at: 0, p: 0, c: 0.6, ...stand(0.25), ...SQUAT_FEET, ...lockedOut(SNATCH) },
      { at: 0.08, p: 1, ...lockedOut(SNATCH) },
      { at: 0.24, hips: [0, 0.72, -0.18], lean: 16, ...lockedOut(SNATCH, 16, 0.03) },
      {
        at: 0.46,
        p: 2,
        c: 0.9,
        hips: [0, 0.525, -0.37],
        lean: 34,
        chin: -10,
        ...lockedOut(SNATCH, 34, 0.05),
      },
      { at: 0.6, p: 3, c: 1, hips: [0, 0.525, -0.37], ...lockedOut(SNATCH, 34, 0.05) },
      { at: 0.76, hips: [0, 0.72, -0.18], lean: 16, ...lockedOut(SNATCH, 16, 0.03) },
      { at: 0.92, ...stand(0.25), ...SQUAT_FEET, ...lockedOut(SNATCH) },
    ],
    hands: barHands,
    gear: (f) => {
      const { root } = f.eq.use('plyoBox');
      root.position.set(0, 0, -0.46);
      root.scale.set(0.8, 0.84, 0.8);
      barGear(f);
    },
  },

  behind_neck_split_jerk: {
    loop: 5,
    keys: [
      { at: 0, p: 0, c: 0.5, ...TALL, ...TRAPS(CLEAN + 0.05) },
      { at: 0.1, ...TRAPS(CLEAN + 0.05) },
      { at: 0.19, p: 1, c: 0.8, ...DIP, ...TRAPS(CLEAN + 0.05) },
      { at: 0.25, c: 1, ...TIPTOE, ...bar(0.09, -0.11, CLEAN + 0.05, 'under', 0.02) },
      { at: 0.31, p: 2, ...bar(0.32, -0.13, CLEAN + 0.03, 'under', 0.02) },
      ...splitCatch(0.37, 0.76, (grip) => lockedOut(grip)).map((key): Key => ({
        ...key,
        p: key.at > 0.56 ? 3 : 2,
      })),
      { at: 0.82, ...lockedOut(CLEAN) },
      { at: 0.89, ...bar(0.32, -0.13, CLEAN + 0.05, 'under', 0.02) },
      { at: 0.96, c: 0.5, hips: [0, 0.835, -0.01], ...TRAPS(CLEAN + 0.05) },
    ],
    hands: barHands,
    gear: barGear,
  },
  sandbag_split_jerk: {
    loop: 5,
    keys: [
      { at: 0, p: 0, c: 0.5, ...TALL, ...BAG_CHEST },
      { at: 0.1, ...BAG_CHEST },
      { at: 0.19, p: 1, c: 0.8, ...DIP, ...BAG_CHEST },
      { at: 0.25, c: 1, ...TIPTOE, ...bag(0.05, 0.22, 'rack', 0.01) },
      { at: 0.31, p: 2, ...BAG_PAST },
      ...splitCatch(0.37, 0.76, () => BAG_TOP).map((key): Key => ({
        ...key,
        p: key.at > 0.56 ? 3 : 2,
      })),
      { at: 0.82, ...BAG_TOP },
      { at: 0.89, ...BAG_PAST },
      { at: 0.96, c: 0.5, hips: [0, 0.835, -0.01], ...BAG_CHEST },
    ],
    hands: sandbagHands,
    gear: sandbag,
  },
  bear_complex: {
    loop: 14,
    keys: [
      ...powerClean(0, 0.27).map((key): Key => ({ ...key, p: 0 })),
      { at: 0.34, p: 1, c: 0.9, ...squat(0.95, 16), ...RACK },
      { at: 0.39, p: 2, c: 1, hips: [0, 0.82, -0.03], lean: 2, ...RACK },
      { at: 0.42, ...PAST_FACE(0.27) },
      { at: 0.46, ...TALL, ...lockedOut(CLEAN + 0.03) },
      { at: 0.49, ...lockedOut(CLEAN + 0.03) },
      { at: 0.53, ...bar(0.32, -0.13, 0.36, 'under', 0.02) },
      { at: 0.57, p: 3, c: 0.6, hips: [0, 0.84, -0.01], ...TRAPS(0.36) },
      { at: 0.63, c: 0.9, ...squat(0.95, 28), ...TRAPS(0.36) },
      { at: 0.68, c: 1, hips: [0, 0.83, -0.03], lean: 3, ...TRAPS(0.36) },
      { at: 0.72, ...bar(0.32, -0.13, 0.36, 'under', 0.02) },
      { at: 0.75, ...TALL, ...lockedOut(CLEAN + 0.04) },
      { at: 0.78, ...lockedOut(CLEAN + 0.04) },
      { at: 0.81, ...PAST_FACE(0.27) },
      ...putDown(0.84, 1),
    ],
    hands: barHands,
    gear: barGear,
  },
  clean_and_jerk: {
    loop: 9,
    keys: [
      ...powerClean(0, 0.31).map((key): Key => ({ ...key, p: key.at > 0.23 ? 1 : 0 })),
      { at: 0.34, p: 1, ...TALL, ...RACK },
      { at: 0.4, c: 0.8, ...DIP, ...RACK },
      { at: 0.45, p: 2, c: 1, ...TIPTOE, ...bar(0.12, 0.16, 0.25, 'rack', 0.02) },
      { at: 0.49, ...PAST_FACE(0.27) },
      ...splitCatch(0.52, 0.74, (grip) => lockedOut(grip)).map((key, i): Key => ({
        ...key,
        ...(i === 0 ? bar(0.4, 0.08, 0.28, 'up', 0.02) : {}),
        p: key.at > 0.62 ? 3 : 2,
      })),
      { at: 0.76, p: 3, ...lockedOut(CLEAN) },
      { at: 0.8, ...PAST_FACE(0.27) },
      ...putDown(0.83, 1.0),
    ],
    hands: barHands,
    gear: barGear,
  },
  barbell_cluster: {
    loop: 6.4,
    keys: [
      { at: 0, p: 0, c: 0.7, ...TALL, ...onFloor(CLEAN) },
      { at: 0.08, ...belowKnee(CLEAN) },
      { at: 0.15, ...powerSpot(CLEAN) },
      { at: 0.2, c: 1, ...reaching(CLEAN) },
      { at: 0.25, p: 1, ...HOPPING, hips: [0, 0.76, -0.06], lean: 6, ...WHIPPING },
      { at: 0.3, c: 0.9, ...SQUAT_FEET, ...squat(1, 14), ...RACK },
      { at: 0.35, p: 2, ...squat(1, 14), ...RACK },
      { at: 0.46, c: 1, hips: [0, 0.8, -0.04], lean: 3, ...RACK },
      { at: 0.51, p: 3, hips: [0, 0.865, 0], lean: 0, ...PAST_FACE(0.27) },
      { at: 0.57, ...lockedOut(CLEAN + 0.02) },
      { at: 0.66, c: 0.7, ...lockedOut(CLEAN + 0.02) },
      { at: 0.74, ...PAST_FACE(0.27) },
      ...putDown(0.8, 1).map((key): Key => ({ ...key, ...(key.at < 0.82 ? {} : FLAT) })),
    ],
    hands: barHands,
    gear: barGear,
  },
  power_clean_push_press: {
    loop: 5.6,
    keys: [
      { at: 0, p: 0, c: 0.7, ...TALL, ...onFloor(CLEAN) },
      { at: 0.09, ...belowKnee(CLEAN) },
      { at: 0.15, ...powerSpot(CLEAN) },
      { at: 0.21, c: 1, ...reaching(CLEAN) },
      { at: 0.27, ...FLAT, hips: [0, 0.87, 0], lean: 0, ...WHIPPING },
      { at: 0.32, p: 1, c: 0.8, ...squat(0.26, 6), ...RACK },
      { at: 0.35, p: 2, ...squat(0.28, 6), ...RACK },
      { at: 0.41, c: 1, ...TIPTOE, ...bar(0.12, 0.16, 0.25, 'rack', 0.02) },
      { at: 0.45, ...PAST_FACE(0.27) },
      { at: 0.5, p: 3, ...TALL, ...lockedOut(CLEAN) },
      { at: 0.62, ...lockedOut(CLEAN) },
      { at: 0.7, ...PAST_FACE(0.27) },
      ...putDown(0.77, 1),
    ],
    hands: barHands,
    gear: barGear,
  },
  dumbbell_hang_clean_split_jerk: {
    loop: 6.4,
    keys: [
      { at: 0, p: 0, c: 0.5, ...TALL, ...DB_HANG },
      { at: 0.09, hips: [0, 0.78, -0.2], lean: 40, chin: -14, ...DB_LOW },
      { at: 0.16, c: 1, ...TIPTOE, ...DB_HANG },
      { at: 0.21, ...DB_HIGH },
      { at: 0.27, ...TALL, hips: [0, 0.8, -0.02], ...DB_RACK },
      { at: 0.33, p: 1, c: 0.6, ...TALL, ...DB_RACK },
      { at: 0.4, c: 0.8, ...DIP, ...DB_RACK },
      {
        at: 0.45,
        p: 2,
        c: 1,
        ...TIPTOE,
        ...both(body(0.12, 0.2, 0.18, { thumb: [0, 0.1, -1], pole: [0.4, -0.7, 0.6] })),
      },
      ...splitCatch(0.48, 0.77, () => DB_TOP).map((key): Key => ({
        ...key,
        p: key.at > 0.64 ? 3 : 2,
      })),
      { at: 0.81, ...DB_TOP },
      { at: 0.88, ...DB_RACK },
      {
        at: 0.93,
        ...both(body(0.07, -0.2, 0.25, { thumb: [0, 1, 0.1], pole: [0.5, -0.6, -0.5] })),
      },
    ],
    gear: dumbbells,
  },
} satisfies Record<string, Move>;

function TIPTOE_WIDE(): Partial<Key> {
  return {
    hips: [0, 0.93, 0.03],
    lean: -4,
    chin: 0,
    legL: on(0.2, 0, { heel: 28 }),
    legR: on(0.2, 0, { heel: 28 }),
  };
}
