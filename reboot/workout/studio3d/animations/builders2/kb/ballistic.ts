import { vec } from '@/reboot/workout/studio3d/animations/builders/core/kit';
import {
  bothSides,
  labelled,
  type Frame,
  type HandKey,
  type Key,
  type Move,
} from '@/reboot/workout/studio3d/animations/builders2/kb/reel';
import {
  bell,
  bells,
  dumbbell,
  sharedBell,
} from '@/reboot/workout/studio3d/animations/builders2/kb/gear';
import {
  FLOAT,
  FREE,
  FREE_BACK,
  GUARD,
  HIGH,
  HIKE,
  aim,
  arc,
  at,
  body,
  dip,
  extended,
  feet,
  hinge,
  on,
  overhead,
  rack,
  squat,
  stand,
} from '@/reboot/workout/studio3d/animations/builders2/kb/poses';

/** Kettlebell swings, cleans, snatches, jerks and the complexes made of them. */

const oneBell = (f: Frame) => bell(f, 'L');

/** Two bells hiked between the knees in a wider stance. */
const HIKE2: HandKey = arc(-36, 0.515, -0.09, { thumb: [-0.75, 0, -0.65] });
const both = (h: HandKey): Partial<Key> => ({ L: h, R: h });

const RACK = rack();
const TOP = overhead();
/** Bell beside the head on its way between the rack and overhead. */
const BY_EAR: HandKey = body(0.09, 0.26, 0.13, {
  bell: 1,
  thumb: [-0.7, 0, -0.7],
  pole: [0.7, -0.35, 0.1],
});
/** Bell passing the face with a bent arm, elbow high. */
const PUNCH: HandKey = arc(112, 0.4, -0.03, {
  bell: 0.15,
  thumb: [-1, 0, 0],
  pole: [0.85, 0.3, -0.4],
});
const HIP: HandKey = arc(25, 0.52, -0.08, { thumb: [-1, 0, 0] });
const HIP2: HandKey = arc(25, 0.52, 0, { thumb: [-1, 0, 0] });
/** The bell leaves the knees, or comes back to them, while the hips are still folded. */
const PAST_KNEES: HandKey = arc(-3, 0.52, -0.17, { thumb: [-1, 0, -0.1] });
const FREE_MID: HandKey = arc(-10, 0.5, 0.16, { thumb: [-0.4, 0, 0.9] });
const passing = (when: number): Key => ({ at: when, ...hinge(0.52), L: PAST_KNEES, R: FREE_MID });
const passing2 = (when: number): Key => ({
  at: when,
  ...hinge(0.52),
  ...both(arc(-3, 0.52, -0.09, { thumb: [-0.9, 0, -0.3] })),
});

const WIDE = stand(0.26);

/** Backswing, drive and rack; the next key follows from the rack. */
const cleanFrom = (start: number, length: number, h = HIKE, free = FREE): Key[] => [
  { at: start, p: 0, c: 0.6, ...stand(0.19), ...hinge(0.86), L: h, R: FREE_BACK },
  passing(start + length * 0.22),
  { at: start + length * 0.42, p: 1, c: 1, ...stand(0.19), L: HIP, R: free },
  { at: start + length * 0.66, L: HIGH },
  { at: start + length, p: 2, c: 0.5, ...stand(0.19), L: RACK, R: free },
];
const doubleClean = (start: number, length: number): Key[] => [
  { at: start, p: 0, c: 0.6, ...WIDE, ...hinge(0.84), ...both(HIKE2) },
  passing2(start + length * 0.22),
  { at: start + length * 0.42, c: 1, ...WIDE, ...both(HIP2) },
  { at: start + length * 0.66, ...both(HIGH) },
  { at: start + length, c: 0.5, ...WIDE, ...both(RACK) },
];

const snatchUp = (start: number, length: number): Key[] => [
  { at: start, p: 0, c: 0.6, ...stand(0.19), ...hinge(0.86), L: HIKE, R: FREE_BACK },
  passing(start + length * 0.19),
  { at: start + length * 0.36, p: 1, c: 1, ...stand(0.19), L: HIP, R: FREE },
  { at: start + length * 0.64, L: PUNCH },
  { at: start + length, p: 2, c: 0.6, ...stand(0.19), L: TOP, R: FREE },
];

/** Straddle of a forward or backward lunge with the left knee in front. */
const lungeBack = (z: number): Partial<Key> => ({
  hips: [0, 0.5, z - 0.4],
  lean: 6,
  legL: on(0.15, z, { turn: 4 }),
  legR: on(0.13, z - 0.9, { heel: 60, turn: 0, knee: [0.05, -0.5, 0.8] }),
});

const jerk = (h: Partial<Key>, down: Partial<Key>, start: number, length: number, stance: number) =>
  [
    { at: start, c: 0.4, ...stand(stance), ...h },
    { at: start + length * 0.22, p: 1, c: 0.7, ...dip(0.1) },
    { at: start + length * 0.42, c: 1, ...extended(stance), ...both(BY_EAR) },
    { at: start + length * 0.6, p: 2, c: 0.9, ...stand(stance), ...dip(0.12), ...down },
    { at: start + length, p: 3, c: 0.6, ...stand(stance) },
  ] as Key[];

/** Bell from hand to hand at the bottom of the drop. */
function switchingBell(f: Frame) {
  bell(f, f.x.xside > 0 ? 'L' : 'R');
}

function alternatingDumbbell(f: Frame) {
  dumbbell(f, f.x.xside > 0 ? 'L' : 'R');
}

/** Rolling off the rack, in front of the ribs. */
const BY_CHEST: HandKey = aim([0.12, -0.86, 0.5], [-0.05, 0.25, 0.97], {
  bell: 0.6,
  thumb: [-0.8, 0, 0.4],
});
const HIGH_PULL: HandKey = aim([0.88, 0.1, -0.1], [-0.35, -0.6, 0.7], { thumb: [-1, 0, 0] });
/** Two hands side by side on a bell that stands on the floor. */
const PICK: Partial<Key> = { L: at(0.04, 0.22, 0.05), R: at(-0.04, 0.22, 0.05) };
const PAIR: HandKey = arc(-36, 0.505, -0.155, { thumb: [-1, 0, 0] });

export const BALLISTIC_MOVES = {
  double_clean_and_jerk: {
    loop: 5.4,
    keys: [
      ...doubleClean(0, 0.24),
      { at: 0.32, p: 1, ...WIDE },
      ...jerk({}, both(TOP), 0.34, 0.36, 0.26)
        .slice(1)
        .map((key, i) => (i < 3 ? { ...key, p: 2 as const } : key)),
      { at: 0.74, p: 3, ...both(TOP) },
      { at: 0.8, ...both(BY_EAR) },
      { at: 0.85, c: 0.5, ...dip(0.05), ...both(RACK) },
      { at: 0.92, ...WIDE, ...both(HIP2) },
      passing2(0.965),
    ],
    gear: bells,
  },
  one_arm_clean: {
    loop: 2.9,
    keys: [
      ...cleanFrom(0, 0.44),
      { at: 0.6, p: 3, L: RACK },
      { at: 0.8, p: 0, L: HIP },
      passing(0.9),
    ],
    gear: oneBell,
  },
  swing_clean_squat: {
    loop: 6.2,
    keys: [
      { at: 0, p: 0, c: 0.6, ...stand(0.21), ...hinge(0.86), L: HIKE, R: FREE_BACK },
      passing(0.035),
      { at: 0.07, c: 1, ...stand(0.21), L: HIP, R: FREE },
      { at: 0.15, c: 0.6, L: FLOAT },
      { at: 0.23, L: HIP },
      passing(0.265),
      { at: 0.3, p: 1, c: 0.6, ...hinge(0.86), L: HIKE, R: FREE_BACK },
      { at: 0.335, ...hinge(0.52), L: PAST_KNEES, R: FREE_MID },
      { at: 0.37, c: 1, ...stand(0.21), L: HIP, R: FREE },
      { at: 0.41, L: HIGH },
      { at: 0.47, c: 0.5, L: RACK, R: GUARD },
      { at: 0.52, p: 2, L: RACK, ...stand(0.21) },
      { at: 0.65, c: 1, ...squat(1, 22) },
      { at: 0.69, ...squat(1, 22) },
      { at: 0.79, c: 0.6, ...stand(0.21) },
      { at: 0.83, p: 3, L: RACK, R: GUARD },
      { at: 0.91, L: HIP, R: FREE },
      passing(0.955),
    ],
    gear: oneBell,
  },
  one_arm_swing: {
    loop: 2,
    keys: [
      { at: 0, p: 0, c: 0.6, ...stand(0.19), ...hinge(0.82), L: HIKE, R: FREE_BACK },
      passing(0.12),
      { at: 0.24, p: 1, c: 1, ...stand(0.19), L: HIP, R: FREE },
      { at: 0.5, p: 2, c: 0.4, L: FLOAT, R: arc(20, 0.5, 0.12) },
      { at: 0.76, p: 3, L: HIP, R: FREE },
      passing(0.88),
    ],
    gear: oneBell,
  },
  hand_switch_clean: {
    loop: 4.6,
    keys: bothSides(
      [
        { at: 0, p: 0, c: 0.4, ...stand(0.2), L: RACK, R: FREE, x: { xside: 1 } },
        { at: 0.14, L: RACK },
        { at: 0.32, L: arc(26, 0.5, -0.12, { thumb: [-1, 0, 0] }), R: arc(24, 0.5, -0.1) },
        {
          at: 0.42,
          p: 1,
          ...hinge(0.3),
          L: arc(20, 0.5, -0.15, { thumb: [-1, 0, 0] }),
          R: arc(20, 0.5, -0.15, { thumb: [-1, 0, 0] }),
          x: { xside: 1 },
        },
        { at: 0.43, x: { xside: -1 } },
        { at: 0.58, c: 0.6, ...hinge(0.84), R: HIKE, L: FREE_BACK },
        { at: 0.68, ...hinge(0.52), R: PAST_KNEES, L: FREE_MID },
        { at: 0.76, c: 1, ...stand(0.2), R: HIP, L: FREE },
        { at: 0.84, R: HIGH },
        { at: 0.92, R: body(0.03, -0.08, 0.25, { bell: 0.6, thumb: [-0.5, 0, -0.8] }) },
      ],
      'side',
    ),
    gear: switchingBell,
  },
  double_squat_clean: {
    loop: 4,
    keys: [
      { at: 0, p: 0, c: 0.6, ...WIDE, ...hinge(0.84), ...both(HIKE2) },
      passing2(0.08),
      { at: 0.16, p: 1, c: 1, ...extended(0.26), ...both(HIP2) },
      { at: 0.24, ...both(HIGH) },
      { at: 0.31, ...both(body(0, -0.06, 0.24, { bell: 0.7, thumb: [-0.5, 0, -0.8] })) },
      { at: 0.38, p: 2, c: 0.9, ...WIDE, ...squat(1, 20), ...both(RACK) },
      { at: 0.46, ...squat(1, 20) },
      { at: 0.64, p: 3, c: 0.7, ...WIDE },
      { at: 0.78, ...both(RACK) },
      { at: 0.89, ...both(HIP2) },
      passing2(0.945),
    ],
    gear: bells,
  },
  dead_clean: {
    loop: 3.8,
    keys: [
      {
        at: 0,
        p: 0,
        c: 0.4,
        ...stand(0.2),
        ...hinge(0.92),
        hips: [0, 0.62, -0.24],
        L: at(0, 0.21, 0.04, { thumb: [-1, 0, 0] }),
        R: arc(-30, 0.48, 0.2),
      },
      {
        at: 0.16,
        ...hinge(0.92),
        hips: [0, 0.62, -0.24],
        L: at(0, 0.21, 0.04, { thumb: [-1, 0, 0] }),
      },
      { at: 0.24, ...hinge(0.6), L: arc(10, 0.52, -0.17) },
      { at: 0.32, p: 1, c: 1, ...stand(0.2), L: HIP, R: FREE },
      { at: 0.39, L: HIGH },
      { at: 0.48, p: 2, c: 0.6, L: RACK },
      { at: 0.62, L: RACK },
      { at: 0.76, p: 3, L: HIP },
      { at: 0.86, ...hinge(0.6), L: arc(10, 0.52, -0.17) },
      {
        at: 0.94,
        ...hinge(0.92),
        hips: [0, 0.62, -0.24],
        L: at(0, 0.21, 0.04, { thumb: [-1, 0, 0] }),
      },
    ],
    gear: oneBell,
  },
  staggered_clean: {
    loop: 2.8,
    keys: [
      ...cleanFrom(0, 0.44).map((key) => ({
        ...key,
        legL: on(0.13, 0.1),
        legR: on(0.13, -0.24, { heel: 34, turn: 4 }),
      })),
      { at: 0.6, p: 3, L: RACK },
      { at: 0.8, L: HIP },
      passing(0.9),
    ],
    gear: oneBell,
  },
  clean_reverse_lunge: {
    loop: 5.6,
    keys: [
      ...cleanFrom(0, 0.22),
      { at: 0.3, p: 1, ...stand(0.17), R: GUARD },
      {
        at: 0.38,
        hips: [0, 0.76, -0.16],
        legL: on(0.17, 0, { turn: 4 }),
        legR: on(0.15, -0.5, { y: 0.09, heel: 40, turn: 0 }),
      },
      { at: 0.5, c: 1, ...lungeBack(0) },
      { at: 0.56, p: 2, ...lungeBack(0) },
      {
        at: 0.68,
        hips: [0, 0.76, -0.16],
        lean: 4,
        legR: on(0.15, -0.5, { y: 0.09, heel: 40, turn: 0 }),
      },
      { at: 0.76, p: 3, ...stand(0.19), L: RACK },
      { at: 0.81, L: RACK },
      { at: 0.9, L: HIP, R: FREE },
      passing(0.955),
    ],
    gear: oneBell,
  },
  armor_building: (() => {
    const rackB = body(-0.04, -0.02, 0.17, {
      bell: 1,
      thumb: [0.3, 0, -0.95],
      pole: [0.35, -0.92, 0.15],
    });
    const highB = body(0.05, -0.1, 0.24, {
      bell: 0.35,
      thumb: [-1, 0, -0.1],
      pole: [0.5, -0.75, -0.15],
    });
    const topB = body(0.02, 0.52, 0, {
      bell: 1,
      thumb: [-1, 0, -0.1],
      pole: [0.7, 0, -0.7],
      shrug: 0.03,
    });
    const hikeB = body(-0.08, -0.28, 0.4, { thumb: [-0.75, 0, -0.65], pole: [0.4, -0.7, -0.5] });
    const passB = (when: number): Key => ({
      at: when,
      ...hinge(0.52),
      ...both(body(-0.07, -0.34, 0.39, { thumb: [-0.9, 0, -0.3], pole: [0.4, -0.8, -0.3] })),
    });
    const hipB = body(0.02, -0.45, 0.27, { thumb: [-1, 0, 0], pole: [0.4, -0.88, -0.05] });
    const cleanB = (start: number, length: number): Key[] => [
      { at: start, p: 0, c: 0.6, ...WIDE, ...hinge(0.84), ...both(hikeB) },
      passB(start + length * 0.22),
      { at: start + length * 0.44, c: 1, ...WIDE, ...both(hipB) },
      { at: start + length * 0.7, ...both(highB) },
      { at: start + length, c: 0.5, ...WIDE, ...both(rackB) },
    ];
    return {
      loop: 12,
      keys: [
        ...cleanB(0, 0.16),
        {
          at: 0.19,
          ...both(
            body(0.01, -0.22, 0.26, { bell: 0.6, thumb: [-0.6, 0, -0.6], pole: [0.4, -0.9, 0.05] }),
          ),
        },
        { at: 0.23, ...both(hipB) },
        passB(0.26),
        ...cleanB(0.29, 0.15),
        { at: 0.47, p: 1, ...both(BY_EAR) },
        { at: 0.505, c: 1, ...both(topB) },
        { at: 0.525, ...both(topB) },
        { at: 0.555, ...both(BY_EAR) },
        { at: 0.585, p: 2, c: 0.5, ...WIDE, ...squat(0.14, 5), ...both(rackB) },
        { at: 0.64, c: 1, ...squat(0.95, 20) },
        { at: 0.695, ...WIDE, ...squat(0.08, 3) },
        { at: 0.75, ...squat(0.95, 20) },
        { at: 0.805, ...WIDE, ...squat(0.08, 3) },
        { at: 0.86, ...squat(0.95, 20) },
        { at: 0.905, p: 3, c: 0.5, ...WIDE, ...squat(0.1, 4), ...both(rackB) },
        { at: 0.95, ...WIDE, ...both(hipB) },
        passB(0.975),
      ],
      gear: bells,
    };
  })(),
  /** Clean, step through into a forward lunge, step back, then the other side. */
  clean_step_through_lunge: {
    loop: 9,
    keys: bothSides(
      [
        ...cleanFrom(0, 0.34).map((key) => ({ ...key, p: 0 as const, x: { xside: 1 } })),
        { at: 0.39, p: 1, ...stand(0.17), R: FREE },
        {
          at: 0.47,
          hips: [0, 0.76, 0.1],
          R: FREE,
          legR: on(0.15, 0.32, { y: 0.1, turn: 0 }),
          legL: on(0.15, 0, { heel: 20, turn: 0 }),
        },
        {
          at: 0.56,
          c: 1,
          hips: [0, 0.5, 0.16],
          lean: 6,
          legR: on(0.15, 0.56, { turn: 4 }),
          legL: on(0.13, -0.16, { heel: 60, turn: 0, knee: [0.05, -0.5, 0.8] }),
        },
        { at: 0.61, p: 2, hips: [0, 0.5, 0.16] },
        {
          at: 0.69,
          hips: [0, 0.76, 0.1],
          legR: on(0.15, 0.32, { y: 0.1, turn: 0 }),
          legL: on(0.15, 0, { heel: 20, turn: 0 }),
        },
        { at: 0.76, p: 3, ...stand(0.19), L: RACK, R: FREE },
        { at: 0.85, ...stand(0.19), L: HIP, R: FREE },
        { at: 0.93, ...hinge(0.52), L: PAST_KNEES, R: arc(-10, 0.5, -0.12), x: { xside: 1 } },
      ],
      'rep',
    ),
    gear: switchingBell,
  },

  // Overhead -----------------------------------------------------------------
  half_snatch: {
    loop: 3.8,
    keys: [
      ...snatchUp(0, 0.36),
      { at: 0.46, p: 1, L: TOP },
      { at: 0.62, p: 2, c: 0.5, ...dip(0.04), L: RACK },
      { at: 0.72, p: 3, ...stand(0.19), L: RACK },
      { at: 0.84, L: HIP },
      passing(0.92),
    ],
    gear: oneBell,
  },
  snatch: {
    loop: 3.2,
    keys: [
      ...snatchUp(0, 0.4),
      { at: 0.56, p: 3, L: TOP },
      { at: 0.74, L: PUNCH },
      { at: 0.86, L: arc(30, 0.5, -0.1) },
      passing(0.93),
    ],
    gear: oneBell,
  },
  double_jerk: {
    loop: 3.6,
    keys: [
      { at: 0, p: 0, c: 0.4, ...WIDE, ...both(RACK) },
      { at: 0.1, ...both(RACK), ...WIDE },
      { at: 0.24, c: 0.7, ...dip(0.1), ...both(RACK) },
      { at: 0.35, p: 1, c: 1, ...extended(0.26), ...both(BY_EAR) },
      { at: 0.46, p: 2, c: 0.9, ...WIDE, ...dip(0.13), ...both(TOP) },
      { at: 0.6, ...WIDE },
      { at: 0.74, p: 3, ...both(TOP) },
      { at: 0.81, ...both(BY_EAR) },
      { at: 0.88, c: 0.5, ...dip(0.07), ...both(RACK) },
    ],
    gear: bells,
  },
  clean_press_snatch: {
    loop: 9,
    keys: [
      ...cleanFrom(0, 0.2).map((key) => ({ ...key, p: 0 as const })),
      { at: 0.24, p: 1, ...stand(0.19), L: RACK, R: FREE },
      { at: 0.3, L: BY_EAR, R: GUARD },
      { at: 0.36, c: 0.9, L: TOP, R: GUARD },
      { at: 0.39, L: TOP },
      { at: 0.44, L: BY_EAR },
      { at: 0.49, p: 2, L: RACK, R: FREE },
      { at: 0.56, L: HIP },
      passing(0.59),
      ...labelled(snatchUp(0.62, 0.18), (i) => (i < 2 ? 2 : 3)),
      { at: 0.84, p: 3, L: TOP },
      { at: 0.9, L: PUNCH },
      { at: 0.94, L: arc(30, 0.5, -0.1) },
      passing(0.97),
    ],
    gear: oneBell,
  },
  clean_push_press: {
    loop: 4.4,
    keys: [
      ...cleanFrom(0, 0.28).map((key) => ({ ...key, p: 0 as const })),
      { at: 0.4, p: 1, c: 0.7, ...dip(0.1), L: RACK, R: GUARD },
      { at: 0.5, p: 2, c: 1, ...extended(0.19), L: BY_EAR },
      { at: 0.58, p: 3, ...stand(0.19), L: TOP },
      { at: 0.7, L: TOP },
      { at: 0.77, L: BY_EAR },
      { at: 0.84, ...dip(0.04), L: RACK, R: FREE },
      { at: 0.91, ...stand(0.19), L: HIP },
      passing(0.955),
    ],
    gear: oneBell,
  },
  double_clean_thruster: {
    loop: 5.2,
    keys: [
      ...doubleClean(0, 0.24),
      { at: 0.3, p: 1, ...both(RACK) },
      { at: 0.46, c: 1, ...squat(1, 18) },
      { at: 0.5, p: 2, ...squat(1, 18), ...both(RACK) },
      { at: 0.62, ...extended(0.26), ...both(BY_EAR) },
      { at: 0.7, p: 3, ...WIDE, ...both(TOP) },
      { at: 0.73, ...both(TOP) },
      { at: 0.79, ...both(BY_EAR) },
      { at: 0.86, ...dip(0.04), ...both(RACK) },
      { at: 0.92, ...WIDE, ...both(HIP2) },
      passing2(0.96),
    ],
    gear: bells,
  },
  american_swing: {
    loop: 2.4,
    keys: [
      { at: 0, p: 0, c: 0.6, ...stand(0.22), ...hinge(0.84), ...both(PAIR) },
      { at: 0.1, ...hinge(0.52), ...both(arc(0, 0.51, -0.155)) },
      { at: 0.2, p: 1, c: 1, ...stand(0.22), ...both(arc(34, 0.505, -0.155)) },
      { at: 0.34, ...both(arc(95, 0.505, -0.155)) },
      { at: 0.5, p: 2, c: 0.7, ...both(arc(177, 0.52, -0.155, { pole: [1, 0, 0], shrug: 0.03 })) },
      { at: 0.58, p: 3, ...both(arc(177, 0.52, -0.155, { pole: [1, 0, 0], shrug: 0.03 })) },
      { at: 0.76, ...both(arc(95, 0.505, -0.155)) },
      { at: 0.86, ...both(arc(36, 0.505, -0.155)) },
      { at: 0.93, ...hinge(0.52), ...both(arc(0, 0.51, -0.155)) },
    ],
    gear: (f: Frame) => sharedBell(f),
  },
  snatch_overhead_squat: {
    loop: 6.4,
    keys: [
      ...snatchUp(0, 0.22).map((key) => ({ ...key, p: 0 as const })),
      { at: 0.32, p: 1, ...stand(0.22), L: TOP },
      { at: 0.52, c: 1, ...squat(0.95, 24), R: arc(80, 0.48, 0.22), gaze: 'chest' },
      { at: 0.57, p: 2, ...squat(0.95, 24) },
      { at: 0.75, c: 0.6, ...stand(0.22), L: TOP, R: FREE },
      { at: 0.8, p: 3, ...stand(0.19), L: TOP },
      { at: 0.88, L: PUNCH },
      { at: 0.935, L: arc(30, 0.5, -0.1) },
      passing(0.97),
    ],
    gear: oneBell,
  },
  double_half_snatch: {
    loop: 4,
    keys: [
      { at: 0, p: 0, c: 0.6, ...WIDE, ...hinge(0.84), ...both(HIKE2) },
      passing2(0.055),
      { at: 0.12, p: 1, c: 1, ...WIDE, ...both(HIP2) },
      { at: 0.25, ...both(PUNCH) },
      { at: 0.38, p: 2, c: 0.7, ...both(TOP) },
      { at: 0.5, ...both(TOP) },
      { at: 0.64, p: 3, ...dip(0.05), ...both(RACK) },
      { at: 0.74, ...WIDE, ...both(RACK) },
      { at: 0.85, ...both(HIP2) },
      passing2(0.955),
    ],
    gear: bells,
  },
  alternating_dumbbell_snatch: {
    loop: 5,
    keys: bothSides(
      [
        {
          at: 0,
          p: 0,
          c: 0.5,
          ...stand(0.21),
          ...hinge(0.92),
          hips: [0, 0.6, -0.24],
          L: at(0.02, 0.115, 0.2, { thumb: [-1, 0, 0] }),
          R: arc(-20, 0.48, 0.2),
          x: { xside: 1 },
        },
        { at: 0.1, hips: [0, 0.6, -0.24] },
        { at: 0.18, ...hinge(0.5), L: arc(34, 0.52, -0.13, { thumb: [-1, 0, 0] }) },
        { at: 0.25, p: 1, c: 1, ...extended(0.21), L: arc(36, 0.46, -0.08), R: FREE },
        { at: 0.36, p: 2, ...stand(0.21), L: arc(112, 0.36, -0.03, { pole: [0.85, 0.3, -0.4] }) },
        { at: 0.46, ...dip(0.05), L: overhead({ bell: 0 }) },
        { at: 0.58, ...stand(0.21), L: overhead({ bell: 0 }) },
        { at: 0.7, p: 3, L: arc(95, 0.34, -0.04, { pole: [0.85, 0.2, -0.4] }) },
        {
          at: 0.86,
          ...hinge(0.6),
          L: arc(24, 0.5, -0.12, { thumb: [-1, 0, 0] }),
          R: arc(8, 0.5, 0.02),
          x: { xside: 1 },
        },
      ],
      'rep',
    ),
    gear: alternatingDumbbell,
  },

  // High pulls ---------------------------------------------------------------
  sumo_high_pull: {
    loop: 3.4,
    keys: [
      {
        at: 0,
        p: 3,
        c: 0.8,
        ...stand(0.34),
        ...feet(0.34, 0, 32),
        ...both(body(-0.155, -0.1, 0.24, { pole: [1, 0.35, 0] })),
      },
      { at: 0.08, ...stand(0.34), ...feet(0.34, 0, 32) },
      { at: 0.24, p: 0, c: 0.4, ...both(arc(22, 0.5, -0.155)) },
      { at: 0.46, p: 1, hips: [0, 0.54, -0.2], lean: 44, chin: -12, ...PICK },
      { at: 0.56, hips: [0, 0.54, -0.2], lean: 44, ...PICK },
      { at: 0.76, p: 2, c: 1, ...extended(0.34), ...both(arc(24, 0.5, -0.155)) },
    ],
    gear: (f: Frame) => sharedBell(f, vec(0, 1, 0)),
  },
  double_hang_high_pull: {
    loop: 2.8,
    keys: [
      { at: 0, p: 3, c: 0.9, ...WIDE, ...both(HIGH_PULL) },
      { at: 0.08, ...both(HIGH_PULL) },
      { at: 0.24, p: 0, c: 0.4, ...both(HIP2) },
      passing2(0.36),
      { at: 0.5, p: 1, c: 0.6, ...hinge(0.8), ...both(HIKE2) },
      passing2(0.6),
      { at: 0.74, p: 2, c: 1, ...extended(0.26), ...both(HIP2) },
    ],
    gear: bells,
  },
  /** One bell drops into the backswing while the other goes up to its rack. */
  seesaw_clean: {
    loop: 2.6,
    keys: bothSides(
      [
        { at: 0, p: 0, c: 0.6, ...WIDE, ...hinge(0.62), chin: -10, L: RACK, R: HIKE },
        { at: 0.3, p: 1, ...hinge(0.4), L: RACK, R: PAST_KNEES },
        { at: 0.5, c: 1, ...WIDE, L: BY_CHEST, R: HIP },
        { at: 0.72, ...hinge(0.16), L: arc(48, 0.5, 0.02), R: HIGH },
      ],
      'side',
    ),
    gear: bells,
  },
} satisfies Record<string, Move>;
