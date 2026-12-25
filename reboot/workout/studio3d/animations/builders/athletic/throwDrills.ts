import * as THREE from 'three';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import { showTurfTrack } from '@/reboot/workout/studio3d/animations/builders/common';
import {
  act,
  mirrored,
  type Act,
  type ActFrame,
  type Key,
  type Pair,
  type V3,
} from '@/reboot/workout/studio3d/animations/builders/athletic/acts';

/**
 * Medicine-ball throws. While held, the ball sits between the hands; from the release to the catch
 * it flies on its own, off a wall or the floor, and the hands go on without it.
 */

const R = 0.145;
/** Hands on both sides of a ball at `at`, for a chest that faces `yaw`. */
const ball = ([x, y, z]: V3, yaw = 0, half = 0.15): Pair<V3> => {
  const [c, s] = [Math.cos(yaw) * half, Math.sin(yaw) * half];
  return { L: [x + c, y, z - s], R: [x - c, y, z + s] };
};

type Flight = {
  from: number;
  to: number;
  /** Places on the way: when, where, and how far the leg that ends there bows upward. */
  via: readonly (readonly [t: number, at: V3, arc?: number])[];
  /** Bow of the last leg, into the hands. */
  arc?: number;
};
type Throw = Omit<Act, 'finish' | 'props'> & {
  flights: readonly Flight[];
  /** Face of a wall: ahead of the figure, or on its right side. */
  wall?: { ahead: number } | { right: number };
  /** The left hand alone carries the ball, this far from the wrist. */
  carry?: (t: number) => V3;
  mat?: boolean;
};

const legsOf = ({ from, to, via, arc = 0 }: Flight, grip: (t: number) => THREE.Vector3) => {
  const stops = [
    { t: from, at: grip(from), arc: 0 },
    ...via.map(([t, at, bow = 0]) => ({ t, at: new THREE.Vector3(...at), arc: bow })),
    { t: to, at: grip(to), arc },
  ];
  return stops;
};

const throwing =
  ({ flights, wall, carry, mat, ...spec }: Throw) =>
  (): ExerciseEvaluator => {
    const total = spec.total;
    return act({
      ...spec,
      props: ({ eq }: ActFrame) => {
        if (mat) eq.floorMat.visible = true;
        else showTurfTrack(eq, { showLane: false, showGrid: true });
        if (!wall) return;
        const { root } = eq.use('studioWall');
        if ('ahead' in wall) root.position.z = wall.ahead + 0.485;
        else {
          root.rotation.y = -Math.PI / 2;
          root.position.set(-wall.right - 0.485, 0, 0);
        }
      },
      finish: (pose, { t, eq, view, hand }) => {
        const grip = (time: number) =>
          carry
            ? hand('L', time).add(new THREE.Vector3(...carry(time)))
            : hand('L', time).lerp(hand('R', time), 0.5);
        const { root } = eq.use('medicineBall');
        root.position.copy(grip(t));
        for (const flight of flights) {
          // A flight may run on past the end of the loop.
          const now = t < flight.from ? t + total : t;
          if (now < flight.from || now > flight.to) continue;
          const stops = legsOf(flight, grip);
          let i = 0;
          while (i < stops.length - 2 && now > stops[i + 1].t) i++;
          const [a, b] = [stops[i], stops[i + 1]];
          const u = (now - a.t) / (b.t - a.t);
          root.position.copy(a.at).lerp(b.at, u);
          root.position.y += 4 * u * (1 - u) * b.arc;
        }
        root.position.add(view([0, 0, 0]));
        root.position.y = Math.max(root.position.y, R + 0.005);
        pose.handPostureL = pose.handPostureR = 'neutral';
      },
    });
  };

const OUT: Key['elbows'] = [0.8, -0.5, -0.33];
const LOW: Key['elbows'] = [0.7, -0.3, -0.65];
const HIGH: Key['elbows'] = [0.9, 0.05, 0.42];

// ---------------------------------------------------------------------------
// Chest passes
// ---------------------------------------------------------------------------

/** Center of the picture for throws at a wall ahead. */
const ROOM = 0.42;
const WALL_AHEAD = 1.42;
/** Where the ball touches the wall. */
const HIT = WALL_AHEAD - R;

/** From an even stance, stepping into the pass and back out of it. */
const chestPass = throwing({
  total: 2.3,
  center: [0, ROOM],
  wall: { ahead: WALL_AHEAD - ROOM },
  keys: [
    { t: 0, hips: [0, 0.82, -0.12], lean: 0.16, hands: ball([0, 1.2, 0.36]), elbows: OUT },
    { t: 0.3, hips: [0, 0.8, -0.14], lean: 0.12, hands: ball([0, 1.2, 0.19]) },
    { t: 0.65, hips: [0, 0.79, -0.15], lean: 0.06, hands: ball([0, 1.2, 0.18]) },
    { t: 0.98, hips: [0, 0.79, 0.12], lean: 0.24, hands: ball([0, 1.2, 0.76]), elbows: OUT },
    { t: 1.25, hips: [0, 0.79, 0.14], lean: 0.24, hands: ball([0, 1.2, 0.76], 0, 0.2) },
    { t: 1.8, hips: [0, 0.82, -0.04], lean: 0.16, hands: ball([0, 1.2, 0.46], 0, 0.17) },
    { t: 0, feet: [0.15, 0, -0.1], heel: 0.02 },
    { t: 0.62, feet: { L: [0.15, 0, -0.1] }, heel: { R: 0.02 } },
    { t: 0.78, feet: { L: [0.15, 0.07, 0.12] } },
    { t: 0.94, feet: { L: [0.15, 0, 0.32] }, heel: { R: 0.55 } },
    { t: 1.3, feet: { L: [0.15, 0, 0.32] }, heel: { R: 0.55 } },
    { t: 1.5, feet: { L: [0.15, 0.06, 0.1] }, heel: { R: 0.1 } },
    { t: 1.68, feet: { L: [0.15, 0, -0.1] } },
    { t: 2.25, feet: [0.15, 0, -0.1], heel: 0.02 },
  ],
  flights: [{ from: 0.95, to: 2.26, via: [[1.3, [0, 1.24, HIT], 0.03]], arc: 0.2 }],
  phases: [
    [0, 0],
    [0.32, 1],
    [0.7, 2],
    [1.02, 3],
    [2.05, 0],
  ],
});

/** Feet stay staggered; the push comes off the rear foot. */
const splitPass = throwing({
  total: 1.8,
  center: [0, ROOM],
  wall: { ahead: WALL_AHEAD - ROOM },
  keys: [
    { t: 0, feet: { L: [0.13, 0, 0.28], R: [-0.13, 0, -0.38] }, heel: { L: 0.02, R: 0.35 } },
    { t: 0, hips: [0, 0.74, -0.1], lean: 0.08, hands: ball([0, 1.13, 0.17]), elbows: OUT },
    { t: 0.35, hips: [0, 0.73, -0.12], lean: 0.05, hands: ball([0, 1.12, 0.15]), heel: { R: 0.3 } },
    { t: 0.68, hips: [0, 0.76, 0.1], lean: 0.22, hands: ball([0, 1.18, 0.74]), heel: { R: 0.75 } },
    { t: 0.92, hips: [0, 0.76, 0.1], lean: 0.2, hands: ball([0, 1.18, 0.72], 0, 0.19) },
    { t: 1.4, hips: [0, 0.75, 0], lean: 0.13, hands: ball([0, 1.15, 0.44]), heel: { R: 0.45 } },
  ],
  flights: [{ from: 0.65, to: 1.42, via: [[0.95, [0, 1.2, HIT], 0.02]], arc: 0.1 }],
  phases: [
    [0, 0],
    [0.38, 1],
    [0.6, 2],
    [1.15, 3],
  ],
});

/** Bounds onto the outside foot, sticks it, then passes. */
const boundPass = () => {
  const half = 2.1;
  const x = 0.36;
  const toLeft: Key[] = [
    // On the right foot, sinking to push off.
    { t: 0, hips: [-x, 0.76, -0.08], lean: 0.26, side: 0.03, hands: ball([-x, 1.13, 0.24]) },
    { t: 0.2, hips: [-x + 0.03, 0.68, -0.12], lean: 0.32, hands: ball([-x + 0.02, 1.06, 0.24]) },
    { t: 0.42, hips: [-0.08, 0.86, -0.06], lean: 0.18, hands: ball([-0.08, 1.24, 0.27]) },
    { t: 0.66, hips: [x - 0.05, 0.78, -0.08], lean: 0.24, hands: ball([x - 0.04, 1.16, 0.26]) },
    { t: 0.86, hips: [x, 0.7, -0.1], lean: 0.24, side: -0.03, hands: ball([x, 1.09, 0.23]) },
    { t: 1.02, hips: [x, 0.7, -0.1], lean: 0.22, hands: ball([x, 1.09, 0.22]) },
    { t: 1.28, hips: [x, 0.78, 0.02], lean: 0.24, hands: ball([x, 1.17, 0.62]) },
    { t: 1.46, hips: [x, 0.78, 0.02], lean: 0.24, hands: ball([x, 1.17, 0.61], 0, 0.19) },
    { t: 1.8, hips: [x, 0.78, -0.03], lean: 0.22, hands: ball([x, 1.17, 0.42]) },
    { t: 0.2, feet: { R: [-x - 0.03, 0, -0.04] }, heel: { R: 0.05 } },
    { t: 0.36, feet: { R: [-x - 0.03, 0, -0.04] }, heel: { R: 0.7 } },
    { t: 0.62, feet: { R: [-0.08, 0.2, -0.2] }, heel: { R: 0.6 } },
    { t: 0.9, feet: { R: [0.18, 0.12, -0.2] }, heel: { R: 0.5 } },
    { t: 1.85, feet: { R: [0.18, 0.12, -0.2] }, heel: { R: 0.5 } },
    { t: 0.14, feet: { L: [-0.18, 0.12, -0.2] }, heel: { L: 0.5 } },
    { t: 0.4, feet: { L: [0.14, 0.12, -0.08] }, heel: { L: 0.25 } },
    { t: 0.62, feet: { L: [x + 0.03, 0, -0.04] }, heel: { L: 0.12 } },
    { t: 0.75, heel: { L: 0.03 } },
    { t: 2.09, feet: { L: [x + 0.03, 0, -0.04] }, heel: { L: 0.03 } },
  ];
  const pass = (from: number, side: number): Flight => ({
    from,
    to: from + 0.62,
    via: [[from + 0.28, [side * x, 1.2, HIT], 0.02]],
    arc: 0.08,
  });
  return throwing({
    total: 2 * half,
    center: [0, ROOM],
    wall: { ahead: WALL_AHEAD - ROOM },
    keys: [{ t: 0.001, elbows: OUT }, ...toLeft, ...mirrored(toLeft, half)],
    flights: [pass(1.25, 1), pass(1.25 + half, -1)],
    phases: [
      [0, 0],
      [0.62, 1],
      [1.08, 2],
      [1.45, 3],
      [half + 0.1, 0],
      [half + 0.62, 1],
      [half + 1.08, 2],
      [half + 1.45, 3],
    ],
  })();
};

/** Ball under the chin through a full squat, then up to a high target and back. */
const wallBall = throwing({
  total: 2.7,
  center: [0, 0.2],
  wall: { ahead: 0.55 },
  keys: [
    { t: 0, feet: [0.2, 0, 0], toes: 0.3 },
    { t: 0, hips: [0, 0.82, -0.03], lean: 0.06, hands: ball([0, 1.29, 0.23]), elbows: OUT },
    { t: 0.7, hips: [0, 0.45, -0.24], lean: 0.26, hands: ball([0, 0.92, 0.13]) },
    { t: 0.82, hips: [0, 0.45, -0.24], lean: 0.26, hands: ball([0, 0.92, 0.13]) },
    { t: 1.18, hips: [0, 0.87, 0], lean: 0, hands: ball([0, 1.34, 0.23]), heel: 0.05 },
    { t: 1.4, hips: [0, 0.94, 0.02], lean: -0.03, hands: ball([0, 1.8, 0.16]), elbows: HIGH },
    { t: 1.38, heel: 0.7 },
    { t: 1.7, hips: [0, 0.88, 0], hands: ball([0, 1.79, 0.17], 0, 0.18), heel: 0.02 },
    { t: 2.12, hips: [0, 0.87, 0], lean: 0, hands: ball([0, 1.7, 0.2]), elbows: HIGH },
  ],
  flights: [{ from: 1.38, to: 2.14, via: [[1.7, [0, 2.13, 0.75 - R], 0.05]], arc: 0.12 }],
  phases: [
    [0, 0],
    [0.82, 1],
    [1.28, 2],
    [1.95, 3],
  ],
});

// ---------------------------------------------------------------------------
// Slams
// ---------------------------------------------------------------------------

const splitSlam = throwing({
  total: 2.6,
  center: [0, 0.1],
  keys: [
    // Left foot ahead; the ball comes down outside it.
    { t: 0, feet: { L: [0.1, 0, 0.32], R: [-0.14, 0, -0.38] }, heel: { L: 0.02, R: 0.5 } },
    { t: 0, hips: [0, 0.78, -0.03], lean: 0.05, turn: 0, hands: ball([0.04, 1.35, 0.35]) },
    { t: 0.5, hips: [0, 0.83, 0], lean: -0.06, hands: ball([0, 1.76, 0.06]), elbows: HIGH },
    { t: 0.62, hips: [0, 0.83, 0], lean: -0.06, hands: ball([0, 1.76, 0.05]), heel: { R: 0.8 } },
    { t: 0.8, hips: [0, 0.74, -0.04], lean: 0.4, turn: 0.2, hands: ball([0.22, 1.25, 0.52], 0.2) },
    {
      t: 0.94,
      hips: [0, 0.62, -0.1],
      lean: 0.8,
      turn: 0.35,
      hands: ball([0.37, 0.66, 0.45], 0.35, 0.16),
      elbows: OUT,
    },
    { t: 1.15, hips: [0, 0.6, -0.12], lean: 0.88, hands: ball([0.36, 0.56, 0.4], 0.35, 0.17) },
    { t: 1.6, hips: [0, 0.46, -0.1], lean: 0.95, turn: 0.4, hands: ball([0.38, 0.17, 0.4], 0.4) },
    { t: 1.75, hips: [0, 0.46, -0.1], lean: 0.95, turn: 0.4, hands: ball([0.38, 0.17, 0.4], 0.4) },
    {
      t: 2.2,
      hips: [0, 0.68, -0.08],
      lean: 0.4,
      turn: 0.1,
      hands: ball([0.2, 0.9, 0.44], 0.1, 0.165),
    },
  ],
  flights: [
    {
      from: 0.93,
      to: 1.62,
      via: [
        [1.0, [0.38, R, 0.42]],
        [1.24, [0.38, R, 0.4], 0.08],
      ],
    },
  ],
  phases: [
    [0, 0],
    [0.62, 1],
    [0.98, 2],
    [1.3, 3],
  ],
});

/** Straight down in front, straight back up into the hands. */
const reboundSlam = throwing({
  total: 1.3,
  keys: [
    { t: 0, feet: [0.24, 0, -0.02], toes: 0.25 },
    // Catches the bounce at the waist.
    {
      t: 0,
      hips: [0, 0.72, -0.14],
      lean: 0.42,
      hands: ball([0, 0.82, 0.4]),
      elbows: OUT,
      heel: 0.02,
    },
    {
      t: 0.24,
      hips: [0, 0.84, -0.04],
      lean: 0.12,
      hands: ball([0, 1.4, 0.4]),
      elbows: [0.88, -0.2, 0.2],
    },
    {
      t: 0.44,
      hips: [0, 0.94, 0.01],
      lean: -0.05,
      hands: ball([0, 1.84, 0.14]),
      elbows: HIGH,
      heel: 0.7,
    },
    { t: 0.52, hips: [0, 0.94, 0.01], lean: -0.05, hands: ball([0, 1.84, 0.14]), heel: 0.7 },
    { t: 0.7, hips: [0, 0.8, -0.06], lean: 0.32, hands: ball([0, 1.3, 0.48]), heel: 0.05 },
    {
      t: 0.84,
      hips: [0, 0.66, -0.17],
      lean: 0.62,
      hands: ball([0, 0.75, 0.42], 0, 0.17),
      elbows: OUT,
    },
    { t: 1.05, hips: [0, 0.66, -0.17], lean: 0.6, hands: ball([0, 0.7, 0.4], 0, 0.18) },
  ],
  flights: [{ from: 0.82, to: 1.3, via: [[0.93, [0, R, 0.42]]], arc: 0.12 }],
  phases: [
    [0, 0],
    [0.3, 1],
    [0.55, 2],
    [0.92, 3],
  ],
});

const singleLegSlam = throwing({
  total: 2.4,
  keys: [
    { t: 0, feet: { L: [0.04, 0, 0], R: [-0.13, 0.2, -0.28] }, heel: { L: 0.02, R: 0.6 } },
    { t: 0, hips: [0.02, 0.84, -0.02], lean: 0.08, hands: ball([0.02, 1.15, 0.34]), elbows: OUT },
    { t: 0.4, hips: [0.02, 0.84, -0.02], lean: 0.08, hands: ball([0.02, 1.15, 0.34]) },
    { t: 0.65, hands: ball([0.02, 1.46, 0.36]) },
    { t: 0.85, hips: [0.02, 0.87, 0], lean: -0.03, hands: ball([0.02, 1.8, 0.13]), elbows: HIGH },
    { t: 1.0, hips: [0.02, 0.87, 0], lean: -0.03, hands: ball([0.02, 1.8, 0.13]) },
    { t: 1.18, hips: [0.02, 0.8, -0.08], lean: 0.4, hands: ball([0.02, 1.2, 0.48]) },
    { t: 1.32, hips: [0.02, 0.72, -0.16], lean: 0.72, hands: ball([0.02, 0.72, 0.4], 0, 0.17) },
    { t: 1.36, elbows: OUT, feet: { R: [-0.13, 0.26, -0.5] } },
    { t: 1.62, hips: [0.02, 0.71, -0.17], lean: 0.74, hands: ball([0.02, 0.6, 0.38], 0, 0.17) },
    { t: 2.0, hips: [0.02, 0.8, -0.08], lean: 0.32, hands: ball([0.02, 0.95, 0.38]) },
  ],
  flights: [{ from: 1.3, to: 1.68, via: [[1.4, [0.02, R, 0.42]]], arc: 0.03 }],
  phases: [
    [0, 0],
    [0.45, 1],
    [1.02, 2],
    [1.45, 3],
    [2.1, 0],
  ],
});

/** Shins on the mat, hips tall, only the trunk and arms work. */
const kneelingSlam = throwing({
  total: 2.2,
  mat: true,
  center: [0, 0.05],
  keys: [
    { t: 0, feet: [0.15, 0.085, -0.44], knees: [0.05, -0.92, 0.38] },
    {
      t: 0,
      hips: [0, 0.52, 0],
      lean: 0.05,
      hands: ball([0, 1.08, 0.42]),
      elbows: [0.88, -0.2, 0.2],
    },
    { t: 0.4, hips: [0, 0.525, 0.01], lean: -0.05, hands: ball([0, 1.45, 0.12]), elbows: HIGH },
    { t: 0.54, hips: [0, 0.525, 0.01], lean: -0.05, hands: ball([0, 1.45, 0.12]) },
    { t: 0.72, hips: [0, 0.52, -0.02], lean: 0.28, round: 0.03, hands: ball([0, 0.95, 0.52]) },
    {
      t: 0.86,
      hips: [0, 0.51, -0.05],
      lean: 0.6,
      round: 0.06,
      hands: ball([0, 0.48, 0.52]),
      elbows: OUT,
    },
    { t: 1.1, hips: [0, 0.51, -0.06], lean: 0.72, hands: ball([0, 0.4, 0.52], 0, 0.17) },
    { t: 1.45, hips: [0, 0.5, -0.08], lean: 0.98, round: 0.05, hands: ball([0, 0.18, 0.55]) },
    { t: 1.58, hips: [0, 0.5, -0.08], lean: 0.98, hands: ball([0, 0.18, 0.55]) },
    { t: 1.9, hips: [0, 0.515, -0.03], lean: 0.42, round: 0, hands: ball([0, 0.6, 0.47]) },
  ],
  flights: [
    {
      from: 0.85,
      to: 1.47,
      via: [
        [0.92, [0, R + 0.02, 0.56]],
        [1.14, [0, R + 0.02, 0.56], 0.08],
      ],
    },
  ],
  phases: [
    [0, 0],
    [0.55, 1],
    [0.88, 2],
    [1.25, 3],
  ],
});

/** Up from one foot, over the head and down outside the other, and back again. */
const rainbow = () => {
  const half = 1.7;
  const toRight: Key[] = [
    // Low at the left foot, turned toward it.
    {
      t: 0,
      hips: [0.06, 0.6, -0.16],
      lean: 0.84,
      turn: 0.5,
      hipTurn: 0.35,
      hands: ball([0.47, 0.34, 0.3], 0.55),
      elbows: OUT,
      heel: { L: 0.02, R: 0.45 },
    },
    {
      t: 0.4,
      hips: [0.05, 0.78, -0.06],
      lean: 0.32,
      turn: 0.4,
      hands: ball([0.44, 1.02, 0.36], 0.5, 0.165),
    },
    {
      t: 0.72,
      hips: [0, 0.9, 0],
      lean: -0.02,
      turn: 0,
      hipTurn: 0,
      hands: ball([0, 1.8, 0.18]),
      elbows: HIGH,
      heel: 0.25,
    },
    {
      t: 0.98,
      hips: [-0.05, 0.78, -0.06],
      lean: 0.34,
      turn: -0.4,
      hands: ball([-0.42, 1.15, 0.36], -0.5),
    },
    {
      t: 1.12,
      hips: [-0.06, 0.66, -0.13],
      lean: 0.68,
      turn: -0.5,
      hipTurn: -0.35,
      hands: ball([-0.46, 0.66, 0.34], -0.55, 0.16),
      elbows: OUT,
      heel: { L: 0.45, R: 0.02 },
    },
    { t: 1.36, lean: 0.8, hands: ball([-0.47, 0.44, 0.31], -0.55, 0.17) },
  ];
  const slam = (from: number, s: number): Flight => ({
    from,
    to: from + 0.4,
    via: [[from + 0.09, [s * 0.47, R, 0.32]]],
    arc: 0.04,
  });
  return throwing({
    total: 2 * half,
    keys: [{ t: 0.001, feet: [0.23, 0, 0] }, ...toRight, ...mirrored(toRight, half)],
    flights: [slam(1.12, -1), slam(1.12 + half, 1)],
    phases: [
      [0, 0],
      [0.45, 1],
      [0.98, 2],
      [half + 0.05, 3],
      [half + 0.98, 0],
    ],
  })();
};

// ---------------------------------------------------------------------------
// Scoops: high ahead, and backward overhead. The ball rolls back in along the floor.
// ---------------------------------------------------------------------------

const DEEP: Key = {
  t: 0,
  hips: [0, 0.6, -0.28],
  lean: 0.95,
  hands: ball([0, 0.36, 0.06], 0, 0.14),
  elbows: LOW,
  heel: 0.02,
};
const scoopToss = throwing({
  total: 3.4,
  center: [0, 0.35],
  keys: [
    { t: 0, feet: [0.29, 0, 0], toes: 0.25 },
    DEEP,
    { ...DEEP, t: 0.35 },
    { t: 0.6, hips: [0, 0.82, -0.06], lean: 0.34, hands: ball([0, 0.72, 0.4], 0, 0.14) },
    {
      t: 0.8,
      hips: [0, 0.95, 0.03],
      lean: -0.1,
      hands: ball([0, 1.42, 0.52], 0, 0.14),
      heel: 0.75,
    },
    { t: 1.0, hips: [0, 0.94, 0.03], lean: -0.1, hands: ball([0, 1.78, 0.2], 0, 0.18), heel: 0.7 },
    { t: 1.0, elbows: HIGH },
    { t: 1.5, hips: [0, 0.86, 0], lean: 0.05, hands: ball([0, 1.0, 0.42], 0, 0.2), heel: 0.02 },
    {
      t: 2.3,
      hips: [0, 0.68, -0.22],
      lean: 0.75,
      hands: ball([0, 0.5, 0.36], 0, 0.18),
      elbows: OUT,
    },
    { t: 2.75, hips: [0, 0.53, -0.25], lean: 1.02, hands: ball([0, 0.16, 0.3]) },
    { t: 2.9, hips: [0, 0.53, -0.25], lean: 1.02, hands: ball([0, 0.16, 0.3]) },
  ],
  flights: [
    {
      from: 0.79,
      to: 2.77,
      via: [
        [1.62, [0, R, 1.75], 1.3],
        [1.82, [0, R, 1.8], 0.1],
      ],
    },
  ],
  phases: [
    [0, 0],
    [0.38, 1],
    [0.7, 2],
    [1.2, 3],
    [2.9, 0],
  ],
});

const backThrow = throwing({
  total: 3.6,
  center: [0, -0.35],
  keys: [
    { t: 0, feet: [0.3, 0, 0], toes: 0.25 },
    DEEP,
    { ...DEEP, t: 0.35 },
    { t: 0.6, hips: [0, 0.82, -0.06], lean: 0.32, hands: ball([0, 0.75, 0.4], 0, 0.14) },
    { t: 0.8, hips: [0, 0.96, 0.05], lean: -0.14, hands: ball([0, 1.45, 0.46], 0, 0.14) },
    {
      t: 0.94,
      hips: [0, 1.0, 0.03],
      lean: -0.26,
      hands: ball([0, 1.86, 0.06], 0, 0.14),
      elbows: HIGH,
    },
    { t: 0.6, heel: 0.02 },
    { t: 0.86, heel: 0.8, feet: [0.3, 0, 0] },
    // The heels, then the toes, leave the floor for a moment.
    { t: 1.0, heel: 0.8, feet: [0.3, 0.05, -0.02] },
    { t: 1.1, hips: [0, 0.94, 0], lean: -0.24, hands: ball([0, 1.8, -0.1], 0, 0.17) },
    { t: 1.16, heel: 0.3, feet: [0.3, 0, -0.02] },
    {
      t: 1.4,
      hips: [0, 0.84, -0.02],
      lean: 0.05,
      hands: ball([0, 1.25, 0.42], 0, 0.2),
      heel: 0.02,
    },
    { t: 3.55, feet: [0.3, 0, 0] },
    {
      t: 1.8,
      hips: [0, 0.84, -0.04],
      lean: 0.12,
      hands: ball([0, 0.9, 0.34], 0, 0.2),
      elbows: OUT,
    },
    { t: 2.6, hips: [0, 0.6, -0.27], lean: 0.95, hands: ball([0, 0.34, 0.26], 0, 0.18) },
    { t: 3.0, hips: [0, 0.54, -0.26], lean: 1.02, hands: ball([0, 0.16, 0.24]) },
    { t: 3.15, hips: [0, 0.54, -0.26], lean: 1.02, hands: ball([0, 0.16, 0.24]) },
  ],
  flights: [
    {
      from: 0.95,
      to: 3.02,
      via: [
        [1.75, [0, R, -1.75], 1.0],
        [1.95, [0, R, -1.8], 0.1],
      ],
    },
  ],
  phases: [
    [0, 0],
    [0.4, 1],
    [0.82, 2],
    [1.14, 3],
    [2.6, 0],
  ],
});

// ---------------------------------------------------------------------------
// Rotational throws into a wall on the right: the left foot is the rear one
// ---------------------------------------------------------------------------

const SIDE = 1.35;
const SIDE_ROOM = 0.35;
const sideWall = { wall: { right: SIDE - SIDE_ROOM }, center: [-SIDE_ROOM, 0] as const };
const SIDE_HIT = -SIDE + R;

/** Shoulder-high: coiled at the rear of the chest, fired straight like a pass. */
const rotationalPass = throwing({
  ...sideWall,
  total: 2.3,
  keys: [
    { t: 0, feet: [0.26, 0, 0], heel: 0.02, toes: { L: 0.1, R: -0.35 } },
    // Catching, then giving with the ball into the rear hip.
    {
      t: 0,
      hips: [0.02, 0.8, -0.04],
      lean: 0.12,
      turn: -0.7,
      hipTurn: -0.35,
      hands: ball([-0.3, 1.17, 0.3], -0.7),
      elbows: [0.6, -0.4, -0.7],
    },
    {
      t: 0.45,
      hips: [0.12, 0.77, -0.05],
      turn: 0.55,
      hipTurn: 0.3,
      hands: ball([0.25, 1.15, 0.24], 0.55),
      elbows: { L: [0.8, -0.3, -0.5], R: [-0.3, -0.7, 0.4] },
    },
    {
      t: 0.8,
      hips: [0.13, 0.76, -0.05],
      lean: 0.12,
      turn: 0.72,
      hipTurn: 0.4,
      hands: ball([0.3, 1.14, 0.18], 0.7),
      heel: { L: 0.02 },
      toes: { L: 0.1 },
    },
    { t: 0.98, hips: [0, 0.79, 0], hipTurn: -0.5, turn: 0, hands: ball([0.02, 1.16, 0.34], 0) },
    {
      t: 1.14,
      hips: [-0.1, 0.8, 0.02],
      lean: 0.14,
      hipTurn: -1.0,
      turn: -1.25,
      hands: ball([-0.62, 1.2, 0.2], -1.3),
      elbows: { L: [0.2, -0.6, 0.75], R: [-0.2, -0.6, -0.75] },
      heel: { L: 0.6 },
      toes: { L: -0.9 },
    },
    {
      t: 1.42,
      hips: [-0.1, 0.8, 0.02],
      turn: -1.25,
      hipTurn: -1.0,
      hands: ball([-0.62, 1.2, 0.2], -1.3),
    },
    { t: 1.5, heel: { L: 0.6 }, toes: { L: -0.9 } },
    { t: 2.05, heel: { L: 0.1 }, toes: { L: -0.1 } },
  ],
  flights: [{ from: 1.12, to: 2.2, via: [[1.45, [SIDE_HIT, 1.22, 0.12], 0.03]], arc: 0.12 }],
  phases: [
    [0, 0],
    [0.48, 1],
    [0.82, 2],
    [1.6, 3],
  ],
});

/** Hip-high with long arms, the ball swung past the front hip. */
const rotationalWall = throwing({
  ...sideWall,
  total: 2.1,
  keys: [
    { t: 0, feet: [0.3, 0, 0], heel: 0.02, toes: { L: 0.1, R: -0.35 } },
    {
      t: 0,
      hips: [0.05, 0.74, -0.08],
      lean: 0.3,
      turn: -0.5,
      hipTurn: -0.2,
      hands: ball([-0.24, 0.86, 0.4], -0.5, 0.17),
      elbows: { L: [0.7, -0.3, -0.65], R: [-0.85, -0.5, 0] },
    },
    {
      t: 0.45,
      hips: [0.16, 0.7, -0.1],
      lean: 0.3,
      turn: 0.8,
      hipTurn: 0.45,
      hands: ball([0.48, 0.8, 0.12], 0.95),
      elbows: { L: [0.4, -0.2, -0.88], R: [-0.3, -0.6, 0.5] },
    },
    {
      t: 0.66,
      hips: [0.16, 0.7, -0.1],
      turn: 0.85,
      hipTurn: 0.45,
      hands: ball([0.5, 0.8, 0.08], 1),
      heel: { L: 0.02 },
      toes: { L: 0.1 },
    },
    {
      t: 0.86,
      hips: [0.03, 0.75, -0.04],
      hipTurn: -0.5,
      turn: 0.1,
      hands: ball([0.14, 0.82, 0.42], 0.1),
    },
    {
      t: 1.02,
      hips: [-0.1, 0.78, 0],
      lean: 0.2,
      hipTurn: -1.0,
      turn: -1.0,
      hands: ball([-0.5, 0.95, 0.34], -1),
      elbows: { L: [0.4, -0.5, 0.6], R: [-0.4, -0.4, -0.7] },
      heel: { L: 0.65 },
      toes: { L: -0.9 },
    },
    {
      t: 1.2,
      hips: [-0.12, 0.79, 0],
      lean: 0.14,
      turn: -1.35,
      hipTurn: -1.05,
      hands: ball([-0.64, 1.05, 0.08], -1.35, 0.17),
    },
    {
      t: 1.4,
      heel: { L: 0.62 },
      toes: { L: -0.9 },
      turn: -1.2,
      hands: ball([-0.58, 1.0, 0.14], -1.2),
    },
    { t: 1.84, hands: ball([-0.32, 0.9, 0.38], -0.6, 0.215) },
    { t: 1.9, heel: { L: 0.1 }, toes: { L: -0.1 } },
  ],
  flights: [{ from: 1.02, to: 2.02, via: [[1.32, [SIDE_HIT, 1.0, 0.24], 0.02]], arc: 0.1 }],
  phases: [
    [0, 0],
    [0.62, 1],
    [0.82, 2],
    [1.4, 3],
  ],
});

/** Travels sideways into the throw: gather step, block on the front leg, underhand release. */
const sideStep = throwing({
  ...sideWall,
  total: 3,
  keys: [
    { t: 0, feet: { L: [0.72, 0, 0], R: [0.26, 0, 0] }, toes: { L: 0.1, R: -0.35 }, heel: 0.02 },
    {
      t: 0,
      hips: [0.52, 0.76, -0.08],
      lean: 0.26,
      turn: 0.5,
      hipTurn: 0.25,
      hands: ball([0.78, 0.8, 0.2], 0.7),
      elbows: { L: [0.4, -0.2, -0.88], R: [-0.3, -0.6, 0.5] },
    },
    { t: 0.3, feet: { L: [0.72, 0, 0] }, hips: [0.55, 0.73, -0.09] },
    // Rear foot closes up, front foot reaches out.
    { t: 0.46, feet: { L: [0.55, 0.08, -0.02], R: [0.26, 0, 0] }, heel: { R: 0.1 } },
    { t: 0.62, feet: { L: [0.42, 0, -0.02], R: [0.26, 0, 0] } },
    { t: 0.78, feet: { R: [0.02, 0.1, 0.02] }, heel: { R: 0 } },
    { t: 0.94, feet: { R: [-0.24, 0, 0.02] }, heel: { L: 0.02 }, toes: { L: 0.1 } },
    {
      t: 0.76,
      hips: [0.27, 0.73, -0.09],
      turn: 0.72,
      hipTurn: 0.4,
      hands: ball([0.6, 0.76, 0.14], 0.9),
    },
    {
      t: 0.98,
      hips: [0.1, 0.72, -0.08],
      turn: 0.6,
      hipTurn: 0.05,
      hands: ball([0.46, 0.68, 0.22], 0.8),
    },
    {
      t: 1.12,
      hips: [0.0, 0.75, -0.04],
      hipTurn: -0.6,
      turn: -0.15,
      hands: ball([0.0, 0.68, 0.42], -0.2),
    },
    {
      t: 1.28,
      hips: [-0.07, 0.8, 0],
      lean: 0.12,
      hipTurn: -1.0,
      turn: -1.05,
      hands: ball([-0.5, 1.02, 0.34], -1.05),
      elbows: { L: [0.4, -0.5, 0.6], R: [-0.4, -0.4, -0.7] },
      heel: { L: 0.7 },
      toes: { L: -0.9 },
    },
    {
      t: 1.5,
      hips: [-0.08, 0.84, 0],
      lean: 0.02,
      turn: -1.3,
      hipTurn: -1.05,
      hands: ball([-0.5, 1.5, 0.12], -1.3, 0.18),
      elbows: { L: [0.3, -0.7, 0.5], R: [-0.4, -0.7, -0.5] },
    },
    { t: 1.75, hands: ball([-0.5, 1.2, 0.2], -1.15, 0.17), heel: { L: 0.6 }, toes: { L: -0.85 } },
    // Catches the ball and walks back out.
    {
      t: 2.12,
      hips: [0.02, 0.78, -0.05],
      lean: 0.2,
      turn: -0.5,
      hipTurn: -0.2,
      hands: ball([-0.26, 0.95, 0.37], -0.5),
      elbows: LOW,
      heel: { L: 0.05 },
      toes: { L: 0 },
    },
    { t: 2.14, feet: { L: [0.42, 0, -0.02] } },
    { t: 2.32, feet: { L: [0.58, 0.07, 0], R: [-0.24, 0, 0.02] } },
    { t: 2.5, feet: { L: [0.72, 0, 0], R: [-0.24, 0, 0.02] } },
    { t: 2.72, feet: { R: [0.02, 0.07, 0.01] } },
    { t: 2.92, feet: { R: [0.26, 0, 0] } },
  ],
  flights: [{ from: 1.28, to: 2.12, via: [[1.6, [SIDE_HIT, 1.22, 0.2], 0.04]], arc: 0.14 }],
  phases: [
    [0, 0],
    [0.86, 1],
    [1.06, 2],
    [1.3, 3],
    [2.4, 0],
  ],
});

const smoothstep = (from: number, to: number, t: number) => THREE.MathUtils.smoothstep(t, from, to);

/** One arm punches from the rear shoulder; the other hand steadies the ball, then clears. */
const shotPut = throwing({
  ...sideWall,
  total: 2.8,
  // In front of the palm: ahead while loading, toward the wall in the punch.
  carry: (t) => {
    const punch = t < 1.6 ? smoothstep(0.86, 1.16, t) : 1 - smoothstep(2.1, 2.6, t);
    return [-0.06 - 0.1 * punch, 0.03, 0.12 - 0.09 * punch];
  },
  keys: [
    { t: 0, feet: [0.3, 0, 0], heel: 0.02, toes: { L: 0.1, R: -0.5 } },
    {
      t: 0,
      hips: [0.1, 0.77, -0.05],
      lean: 0.1,
      side: 0.05,
      turn: 0.25,
      hipTurn: 0.1,
      hands: { L: [0.33, 1.27, 0.13], R: [-0.02, 1.2, 0.38] },
      elbows: { L: [0.85, -0.35, -0.35], R: [-0.6, -0.6, 0.3] },
    },
    {
      t: 0.6,
      hips: [0.17, 0.7, -0.08],
      side: 0.12,
      turn: 0.45,
      hipTurn: 0.25,
      hands: { L: [0.46, 1.17, 0.03], R: [0.12, 1.15, 0.36] },
    },
    {
      t: 0.82,
      hips: [0.17, 0.7, -0.08],
      side: 0.12,
      turn: 0.45,
      hipTurn: 0.25,
      hands: { L: [0.46, 1.17, 0.03], R: [0.12, 1.15, 0.36] },
      heel: { L: 0.02 },
      toes: { L: 0.1 },
    },
    {
      t: 1.04,
      hips: [0.02, 0.78, -0.02],
      side: 0,
      turn: -0.35,
      hipTurn: -0.7,
      hands: { L: [0.2, 1.3, 0.28], R: [-0.4, 1.12, 0.12] },
      elbows: { L: [0.85, -0.2, 0.1], R: [-0.6, -0.5, -0.5] },
    },
    {
      t: 1.2,
      hips: [-0.1, 0.83, 0.02],
      side: -0.06,
      turn: -1.35,
      hipTurn: -1.1,
      hands: { L: [-0.52, 1.42, 0.2], R: [-0.25, 1.0, -0.3] },
      elbows: { L: [0.3, -0.5, 0.75], R: [-0.1, -0.4, -0.9] },
      heel: { L: 0.7 },
      toes: { L: -1.0 },
    },
    {
      t: 1.45,
      hips: [-0.1, 0.83, 0.02],
      turn: -1.4,
      hipTurn: -1.1,
      hands: { L: [-0.54, 1.4, 0.22], R: [-0.24, 1.0, -0.3] },
      heel: { L: 0.68 },
      toes: { L: -1.0 },
    },
    // Both hands take the rebound and tuck it back.
    {
      t: 2.12,
      hips: [0, 0.8, -0.04],
      side: 0,
      turn: -0.45,
      hipTurn: -0.2,
      hands: { L: [0.0, 1.17, 0.36], R: [-0.36, 1.14, 0.22] },
      elbows: { L: [0.75, -0.6, 0.1], R: [-0.7, -0.6, -0.2] },
      heel: { L: 0.1 },
      toes: { L: -0.1 },
    },
  ],
  flights: [{ from: 1.18, to: 2.14, via: [[1.45, [SIDE_HIT, 1.46, 0.26], 0.02]], arc: 0.1 }],
  phases: [
    [0, 0],
    [0.84, 1],
    [1.06, 2],
    [1.45, 3],
    [2.3, 0],
  ],
});

/** Golf posture held throughout: long arms, tilted spine, tall finish on the front foot. */
const golfDrive = throwing({
  ...sideWall,
  total: 2.8,
  keys: [
    { t: 0, feet: [0.22, 0, 0], heel: 0.02, toes: { L: 0.1, R: -0.3 } },
    {
      t: 0,
      hips: [0, 0.8, -0.14],
      lean: 0.52,
      turn: 0,
      hipTurn: 0,
      hands: ball([0, 0.7, 0.32], 0, 0.14),
      elbows: LOW,
    },
    {
      t: 0.3,
      hips: [0, 0.8, -0.14],
      lean: 0.52,
      turn: 0,
      hipTurn: 0,
      hands: ball([0, 0.7, 0.32], 0, 0.14),
    },
    {
      t: 0.95,
      hips: [0.07, 0.79, -0.13],
      lean: 0.5,
      turn: 0.95,
      hipTurn: 0.45,
      hands: ball([0.54, 0.96, 0.18], 0.95, 0.165),
      elbows: { L: [0.3, -0.6, -0.7], R: [0.1, -0.8, 0.4] },
      toes: { L: 0.1 },
      heel: { L: 0.02 },
    },
    // Hips open first, the ball still behind them.
    {
      t: 1.18,
      hips: [0.0, 0.79, -0.1],
      lean: 0.5,
      turn: 0.45,
      hipTurn: -0.35,
      hands: ball([0.36, 0.72, 0.3], 0.5, 0.14),
      toes: { L: -0.2 },
      heel: { L: 0.15 },
    },
    {
      t: 1.34,
      hips: [-0.06, 0.81, -0.08],
      lean: 0.44,
      turn: -0.5,
      hipTurn: -0.85,
      hands: ball([-0.3, 0.74, 0.38], -0.5, 0.14),
      elbows: { L: [0.5, -0.5, 0.4], R: [-0.6, -0.4, -0.5] },
    },
    {
      t: 1.6,
      hips: [-0.13, 0.86, -0.02],
      lean: 0.08,
      turn: -1.45,
      hipTurn: -1.3,
      hands: ball([-0.4, 1.46, 0.0], -1.45, 0.14),
      elbows: { L: [0.1, -0.7, 0.6], R: [-0.3, -0.8, -0.4] },
      heel: { L: 1.0 },
      toes: { L: -1.2 },
    },
    {
      t: 1.82,
      turn: -1.4,
      hands: ball([-0.42, 1.4, 0.04], -1.4, 0.15),
      heel: { L: 0.95 },
      toes: { L: -1.2 },
    },
    {
      t: 2.3,
      hips: [-0.02, 0.82, -0.09],
      lean: 0.3,
      turn: -0.4,
      hipTurn: -0.3,
      hands: ball([-0.24, 0.9, 0.36], -0.4, 0.15),
      elbows: LOW,
      heel: { L: 0.1 },
      toes: { L: -0.15 },
    },
  ],
  flights: [{ from: 1.36, to: 2.3, via: [[1.66, [SIDE_HIT, 0.86, 0.42], 0.02]], arc: 0.1 }],
  phases: [
    [0, 0],
    [0.4, 1],
    [1.05, 2],
    [1.45, 3],
    [2.4, 0],
  ],
});

/** Upright batting stance, hands at the back shoulder, a stride and a level whip. */
const baseballScoop = throwing({
  ...sideWall,
  total: 2.8,
  keys: [
    { t: 0, feet: { L: [0.3, 0, 0], R: [-0.14, 0, 0.02] }, heel: 0.02, toes: { L: 0.05, R: -0.3 } },
    {
      t: 0,
      hips: [0.1, 0.77, -0.07],
      lean: 0.2,
      turn: 0.4,
      hipTurn: 0.1,
      hands: ball([0.3, 1.04, 0.28], 0.5),
      elbows: { L: [0.7, -0.4, -0.6], R: [-0.4, -0.7, 0.4] },
    },
    // Weight back as the front foot lifts.
    {
      t: 0.45,
      hips: [0.2, 0.75, -0.08],
      turn: 0.65,
      hipTurn: 0.3,
      hands: ball([0.4, 1.0, 0.22], 0.75),
      feet: { R: [-0.1, 0.12, 0.04] },
      heel: { R: 0.35 },
    },
    { t: 0.3, feet: { R: [-0.14, 0, 0.02] } },
    { t: 0.8, feet: { R: [-0.38, 0, 0.02] }, heel: { L: 0.05, R: 0.02 }, toes: { L: 0.05 } },
    {
      t: 0.84,
      hips: [0.08, 0.74, -0.07],
      turn: 0.7,
      hipTurn: 0.15,
      hands: ball([0.4, 0.94, 0.22], 0.75),
    },
    {
      t: 1.0,
      hips: [-0.02, 0.76, -0.04],
      hipTurn: -0.65,
      turn: 0.05,
      hands: ball([0.12, 0.84, 0.42], 0.05),
    },
    {
      t: 1.14,
      hips: [-0.09, 0.78, -0.01],
      lean: 0.12,
      hipTurn: -1.1,
      turn: -0.85,
      hands: ball([-0.44, 0.98, 0.42], -0.85),
      elbows: { L: [0.4, -0.5, 0.6], R: [-0.4, -0.4, -0.7] },
      heel: { L: 0.75 },
      toes: { L: -1.0 },
    },
    {
      t: 1.36,
      hips: [-0.1, 0.79, 0],
      lean: 0.02,
      turn: -1.5,
      hipTurn: -1.2,
      hands: ball([-0.5, 1.26, -0.04], -1.5, 0.17),
      heel: { L: 0.75 },
      toes: { L: -1.0 },
    },
    { t: 1.6, turn: -1.3, hands: ball([-0.52, 1.16, 0.06], -1.3, 0.16) },
    {
      t: 2.05,
      hips: [-0.02, 0.78, -0.05],
      lean: 0.16,
      turn: -0.5,
      hipTurn: -0.35,
      hands: ball([-0.32, 1.02, 0.32], -0.55),
      elbows: LOW,
      heel: { L: 0.2 },
      toes: { L: -0.2 },
    },
    { t: 2.2, feet: { R: [-0.38, 0, 0.02] } },
    { t: 2.38, feet: { R: [-0.26, 0.06, 0.02] }, heel: { L: 0.02 }, toes: { L: 0.05 } },
    { t: 2.56, feet: { R: [-0.14, 0, 0.02] } },
  ],
  flights: [{ from: 1.14, to: 2.05, via: [[1.44, [SIDE_HIT, 1.04, 0.4], 0.02]], arc: 0.1 }],
  phases: [
    [0, 0],
    [0.52, 1],
    [0.88, 2],
    [1.12, 3],
    [2.2, 0],
  ],
});

export const THROW_DRILLS: Record<string, () => ExerciseEvaluator> = {
  med_ball_chest_pass: chestPass,
  med_ball_split_stance_chest_pass: splitPass,
  med_ball_lateral_bound_chest_pass: boundPass,
  med_ball_squat_to_press_throw: wallBall,
  med_ball_split_stance_slam: splitSlam,
  med_ball_reactive_drop_catch_slam: reboundSlam,
  med_ball_single_leg_slam: singleLegSlam,
  med_ball_kneeling_overhead_slam: kneelingSlam,
  med_ball_rainbow_arc_slam: rainbow,
  med_ball_scoop_toss: scoopToss,
  med_ball_overhead_back_throw: backThrow,
  med_ball_rotational_chest_pass: rotationalPass,
  med_ball_rotational_wall_slam: rotationalWall,
  med_ball_side_step_scoop_throw: sideStep,
  med_ball_rotational_shot_put_throw: shotPut,
  golf_rotational_med_ball_drive: golfDrive,
  baseball_rotational_scoop_toss: baseballScoop,
};
