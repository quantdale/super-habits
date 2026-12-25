import * as THREE from 'three';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import {
  SIDES,
  act,
  around,
  mirrored,
  shifted,
  trunkFrom,
  type Act,
  type ActFrame,
  type Key,
  type V3,
} from '@/reboot/workout/studio3d/animations/builders/athletic/acts';
import { showLane } from '@/reboot/workout/studio3d/animations/builders/athletic/floor';

/** Boxing, MMA, wrestling and ground work. The left foot leads unless a key is mirrored. */

/** A place in the frame of the chest: to its left, up along the spine, ahead. */
const onChest = (k: Key, [l, u, f]: V3): V3 => {
  const pose = trunkFrom(new THREE.Vector3(...k.hips!), {
    lean: k.lean ?? 0,
    side: k.side ?? 0,
    yaw: k.yaw ?? 0,
    turn: k.turn ?? 0,
    hipTurn: 0,
  });
  const up = pose.head.clone().sub(pose.ribcage).normalize();
  const { x, y, z } = pose.ribcage
    .clone()
    .addScaledVector(up, u)
    .addScaledVector(pose.torsoRight, -l)
    .addScaledVector(pose.torsoForward, f);
  return [x, y, z];
};

/** Fists closed and eyes on the opponent, whatever the trunk does. */
const fists = (pose: RigPose, { yaw }: ActFrame) => {
  pose.handPostureL = pose.handPostureR = 'fist';
  pose.headForward = new THREE.Vector3(Math.sin(yaw), -0.08, Math.cos(yaw)).normalize();
};
const boxing = (spec: Omit<Act, 'finish'>) => () =>
  act({ worldToes: true, kneesOut: 0.12, ...spec, finish: fists });

const GUARD_ELBOWS: Key['elbows'] = { L: [0.3, -0.9, 0.25], R: [-0.55, -0.8, -0.1] };
const FEET = { L: [0.13, 0, 0.21], R: [-0.17, 0, -0.21] } as const;
/** A moment in the guard: fists beside the chin, bladed chest. Missing hands are filled in. */
const guard = (t: number, o: Partial<Key> = {}): Key => {
  const k: Key = {
    t,
    hips: [0, 0.8, -0.02],
    lean: 0.13,
    side: 0,
    yaw: 0,
    turn: -0.55,
    hipTurn: -0.45,
    elbows: GUARD_ELBOWS,
    ...o,
  };
  const own = (k.hands ?? {}) as { L?: V3; R?: V3 };
  return {
    ...k,
    hands: {
      L: own.L ?? onChest(k, [0.19, 0.12, 0.27]),
      R: own.R ?? onChest(k, [-0.02, 0.1, 0.21]),
    },
  };
};
const STANCE: Partial<Key> = {
  feet: FEET,
  heel: { L: 0.06, R: 0.38 },
  toes: { L: -0.3, R: -0.9 },
};
const STEP_FEET = (side: Side, [x, z]: readonly [number, number], y = 0): Key['feet'] => ({
  [side]: [FEET[side][0] + x, y, FEET[side][2] + z] as const,
});
/** Lead foot, then trail foot, from one spot to the next in .64 s. */
const stepDrag = (
  t: number,
  first: Side,
  from: readonly [number, number],
  to: readonly [number, number],
): Key[] => {
  const mid = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2] as const;
  const second = first === 'L' ? 'R' : 'L';
  const move = (at: number, side: Side): Key[] => [
    { t: at, feet: STEP_FEET(side, from) },
    { t: at + 0.13, feet: STEP_FEET(side, mid, 0.04) },
    { t: at + 0.26, feet: STEP_FEET(side, to) },
  ];
  return [
    guard(t, { hips: [from[0], 0.8, from[1] - 0.02] }),
    ...move(t + 0.02, first),
    ...move(t + 0.32, second),
    guard(t + 0.3, { hips: [mid[0], 0.785, mid[1] - 0.02] }),
    guard(t + 0.62, { hips: [to[0], 0.8, to[1] - 0.02] }),
  ];
};
const stepDragSquare = boxing({
  total: 3.6,
  center: [0.15, 0],
  keys: [
    { t: 0, heel: STANCE.heel, toes: STANCE.toes },
    ...stepDrag(0, 'L', [0, -0.17], [0, 0.17]),
    ...stepDrag(0.9, 'R', [0, 0.17], [0, -0.17]),
    ...stepDrag(1.8, 'L', [0, -0.17], [0.34, -0.17]),
    ...stepDrag(2.7, 'R', [0.34, -0.17], [0, -0.17]),
  ],
  phases: [
    [0, 0],
    [0.9, 1],
    [1.8, 2],
    [2.7, 3],
  ],
});

// ---------------------------------------------------------------------------
// Pivots about the ball of the lead foot, a quarter turn to the right and back
// ---------------------------------------------------------------------------

const BALL = [0.11, 0.27] as const;
const QUARTER = -Math.PI / 2;
/** The first heading, so both ends of the turn show their front. */
const OPEN = Math.PI / 4;
const turned = (k: Key, yaw = 0) => around(k, yaw + OPEN, BALL);
const swingOver = (t: number, yaw: number, o: Partial<Key> = {}) =>
  turned(
    guard(t, {
      ...STANCE,
      feet: { L: FEET.L, R: [-0.18, 0.06, -0.19] },
      heel: { L: 0.34, R: 0.45 },
      ...o,
    }),
    yaw,
  );
const pivotStep = boxing({
  total: 3.4,
  center: [0.02, 0.12],
  keys: [
    turned(guard(0, STANCE)),
    turned(guard(0.5, STANCE)),
    // Weight onto the ball of the lead foot.
    turned(
      guard(0.85, { ...STANCE, hips: [0.05, 0.76, 0.07], lean: 0.17, heel: { L: 0.22, R: 0.6 } }),
    ),
    swingOver(1.05, QUARTER / 2, { hips: [0.04, 0.78, 0.05] }),
    turned(guard(1.28, STANCE), QUARTER),
    turned(guard(2.2, STANCE), QUARTER),
    swingOver(2.45, QUARTER / 2, { hips: [0.03, 0.79, 0.03] }),
    turned(guard(2.72, STANCE)),
  ],
  phases: [
    [0, 0],
    [0.5, 1],
    [0.88, 2],
    [1.28, 3],
    [2.9, 0],
  ],
});

const HOOK_ELBOW: Key['elbows'] = { L: [0.85, 0.35, -0.2], R: [-0.55, -0.8, -0.1] };
const checkHook = boxing({
  total: 3.4,
  center: [0.02, 0.12],
  keys: [
    turned(guard(0, STANCE)),
    turned(guard(0.35, STANCE)),
    // Coils over the lead hip, hand still home.
    turned(
      guard(0.68, { ...STANCE, hips: [0.05, 0.77, 0.04], turn: -0.25, hipTurn: -0.25, side: 0.08 }),
    ),
    // Elbow lifts level with the fist and the hook snaps across as the foot swings.
    swingOver(0.92, QUARTER * 0.3, {
      hips: [0.04, 0.78, 0.05],
      turn: -0.6,
      hands: { L: [0.13, 1.28, 0.43] },
      elbows: HOOK_ELBOW,
    }),
    swingOver(1.08, QUARTER * 0.7, {
      hips: [0.03, 0.79, 0.03],
      turn: -0.85,
      hands: { L: [-0.04, 1.28, 0.38] },
      elbows: HOOK_ELBOW,
    }),
    turned(
      guard(1.24, {
        ...STANCE,
        turn: -0.85,
        hands: { L: [-0.03, 1.27, 0.33] },
        elbows: HOOK_ELBOW,
      }),
      QUARTER,
    ),
    turned(guard(1.55, STANCE), QUARTER),
    turned(guard(2.3, STANCE), QUARTER),
    swingOver(2.55, QUARTER / 2, { hips: [0.03, 0.79, 0.03] }),
    turned(guard(2.82, STANCE)),
  ],
  phases: [
    [0, 0],
    [0.7, 1],
    [1.0, 2],
    [1.4, 3],
    [2.9, 0],
  ],
});

// ---------------------------------------------------------------------------
// Head movement
// ---------------------------------------------------------------------------

const slipRoll = boxing({
  total: 3.6,
  keys: [
    guard(0, STANCE),
    guard(0.2),
    // Shoulders turn and the knees give; the head leaves the center line.
    guard(0.45, { hips: [0.07, 0.74, 0], lean: 0.24, side: 0.3, turn: -0.15 }),
    guard(0.62, { hips: [0.07, 0.74, 0], lean: 0.24, side: 0.3, turn: -0.15 }),
    guard(1.02, { hips: [-0.08, 0.74, -0.03], lean: 0.24, side: -0.32, turn: -0.9 }),
    guard(1.2, { hips: [-0.08, 0.74, -0.03], lean: 0.24, side: -0.32, turn: -0.9 }),
    // The U under the hook: down on the right, across low, up on the left.
    guard(1.5, { hips: [-0.09, 0.6, -0.03], lean: 0.34, side: -0.2, turn: -0.7 }),
    guard(1.76, { hips: [0, 0.54, -0.03], lean: 0.4, side: 0, turn: -0.5 }),
    guard(2.02, { hips: [0.1, 0.62, -0.01], lean: 0.32, side: 0.2, turn: -0.4 }),
    guard(2.35, { hips: [0.09, 0.8, 0], lean: 0.14, side: 0.08, turn: -0.5 }),
    guard(2.85),
    guard(3.4),
  ],
  phases: [
    [0, 0],
    [0.66, 1],
    [1.24, 2],
    [2.05, 3],
    [3.3, 0],
  ],
});

const WIDE: Partial<Key> = {
  feet: { L: [0.24, 0, 0.16], R: [-0.25, 0, -0.16] },
  heel: { L: 0.04, R: 0.25 },
  toes: { L: 0.05, R: -0.55 },
};
const weave = (t: number, x: number, y: number, side = 0) =>
  guard(t, { hips: [x, y, -0.04], lean: 0.12 + (0.8 - y) * 0.9, side, turn: -0.4, hipTurn: -0.25 });
const bobWeave = boxing({
  total: 2.8,
  kneesOut: 0.25,
  keys: [
    { ...weave(0, -0.16, 0.79, -0.08), ...WIDE },
    weave(0.36, -0.13, 0.58, -0.05),
    weave(0.66, 0, 0.5),
    weave(0.96, 0.13, 0.58, 0.05),
    weave(1.34, 0.16, 0.79, 0.08),
    weave(1.76, 0.13, 0.58, 0.05),
    weave(2.06, 0, 0.5),
    weave(2.36, -0.13, 0.58, -0.05),
  ],
  phases: [
    [0, 0],
    [0.45, 1],
    [0.86, 2],
    [1.42, 3],
  ],
});

// ---------------------------------------------------------------------------
// Punches and the switch
// ---------------------------------------------------------------------------

const IN = 0.24;
const at = (z: number, o: Partial<Key> = {}): Partial<Key> => ({
  hips: [0, 0.79, z - 0.02],
  ...o,
});
const jabCross = boxing({
  total: 3,
  center: [0, 0.12],
  keys: [
    guard(0, STANCE),
    guard(0.25),
    { t: 0.25, feet: STEP_FEET('L', [0, 0]), toes: STANCE.toes, heel: STANCE.heel },
    { t: 0.38, feet: STEP_FEET('L', [0, IN / 2], 0.04) },
    { t: 0.5, feet: STEP_FEET('L', [0, IN]) },
    // Lead hand straight from the chin, shoulder up behind it.
    guard(0.54, {
      ...at(0.13),
      turn: -0.95,
      hands: { L: [0.03, 1.31, 0.72] },
      elbows: { L: [0.55, -0.8, 0], R: [-0.55, -0.8, -0.1] },
    }),
    { t: 0.55, feet: STEP_FEET('R', [0, 0]) },
    { t: 0.67, feet: STEP_FEET('R', [0, IN / 2], 0.04) },
    { t: 0.79, feet: STEP_FEET('R', [0, IN]), heel: { R: 0.4 }, toes: { R: -0.9 } },
    guard(0.82, { ...at(IN), turn: -0.55 }),
    // Rear hip and heel turn through with the cross.
    guard(1.08, {
      ...at(IN + 0.06),
      lean: 0.2,
      turn: 0.55,
      hipTurn: 0.25,
      hands: { L: [0.16, 1.31, IN + 0.27], R: [-0.02, 1.29, IN + 0.6] },
      elbows: { L: [0.5, -0.85, 0.1], R: [-0.6, -0.75, -0.1] },
      heel: { R: 0.8 },
      toes: { R: -0.25 },
    }),
    guard(1.42, { ...at(IN), heel: { R: 0.4 }, toes: { R: -0.9 } }),
    // Out again, rear foot first.
    { t: 1.6, feet: STEP_FEET('R', [0, IN]), heel: { R: 0.4 } },
    { t: 1.73, feet: STEP_FEET('R', [0, IN / 2], 0.04) },
    { t: 1.86, feet: STEP_FEET('R', [0, 0]) },
    guard(1.62, at(IN)),
    { t: 1.88, feet: STEP_FEET('L', [0, IN]) },
    { t: 2.0, feet: STEP_FEET('L', [0, IN / 2], 0.04) },
    { t: 2.12, feet: STEP_FEET('L', [0, 0]) },
    guard(2.15, { hips: [0, 0.78, -0.03] }),
    // Two light pulses in place.
    guard(2.38, { hips: [0.02, 0.81, -0.02] }),
    guard(2.58, { hips: [0, 0.785, -0.03] }),
    guard(2.8, { hips: [-0.02, 0.81, -0.02] }),
  ],
  phases: [
    [0, 3],
    [0.25, 0],
    [0.86, 1],
    [1.5, 2],
    [2.2, 3],
  ],
});

/** Feet pass each other just above the floor; southpaw is the mirrored guard. */
const switchOver: Key = {
  t: 0,
  hips: [0, 0.86, -0.02],
  lean: 0.12,
  turn: 0,
  hipTurn: 0,
  hands: [0.11, 1.42, 0.27],
  elbows: [0.45, -0.88, 0.1],
  feet: [0.15, 0.06, 0],
  heel: 0.35,
  toes: { L: 0.3, R: -0.3 },
};
const stanceSwitch = boxing({
  total: 2.6,
  keys: [
    guard(0, STANCE),
    guard(0.35, STANCE),
    guard(0.54, { ...STANCE, hips: [0, 0.755, -0.02] }),
    { t: 0.62, feet: FEET, heel: { L: 0.3, R: 0.5 } },
    { ...switchOver, t: 0.78 },
    ...mirrored([
      guard(0.94, { ...STANCE, hips: [0, 0.77, -0.02], heel: { L: 0.15, R: 0.5 } }),
      guard(1.2, STANCE),
      guard(1.65, STANCE),
      guard(1.84, { ...STANCE, hips: [0, 0.755, -0.02] }),
      { t: 1.92, feet: FEET, heel: { L: 0.3, R: 0.5 } },
    ]),
    { ...switchOver, t: 2.08 },
    guard(2.24, { ...STANCE, hips: [0, 0.77, -0.02], heel: { L: 0.15, R: 0.5 } }),
    guard(2.5, STANCE),
  ],
  phases: [
    [0, 0],
    [0.58, 1],
    [0.96, 2],
    [1.88, 3],
    [2.28, 0],
  ],
});

// ---------------------------------------------------------------------------
// Sprawls and shots
// ---------------------------------------------------------------------------

/** Hands flat when they are on the mat, loose fists or open hands above it. */
const onMat =
  (above: 'fist' | 'neutral') =>
  (pose: RigPose, { yaw }: ActFrame) => {
    for (const side of SIDES) {
      const low = pose[`hand${side}`].y < 0.14;
      pose[`handPosture${side}`] = low ? 'flat' : above;
      if (low) {
        pose[`handForward${side}`] = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
        pose[`handPalmNormal${side}`] = new THREE.Vector3(0, 1, 0);
      }
    }
  };
const mat = ({ eq }: ActFrame) => {
  eq.floorMat.visible = true;
};

const FIGHT: Partial<Key> = {
  hips: [0, 0.76, -0.04],
  lean: 0.3,
  turn: -0.3,
  hipTurn: -0.25,
  feet: { L: [0.19, 0, 0.18], R: [-0.21, 0, -0.16] },
  heel: { L: 0.05, R: 0.3 },
  toes: { L: 0, R: -0.5 },
};
/** Hips dropped to the mat behind straight arms, legs wide; `z` is where the hands land. */
const sprawl = (t: number, z: number, hipTurn: number): Key => ({
  t,
  hips: [0.02, 0.24, z - 0.5],
  lean: 0.72,
  turn: 0,
  hipTurn,
  hands: [0.24, 0.028, z],
  elbows: [0.5, 0.1, -0.85],
  feet: [0.34, 0, z - 1.3],
  heel: 1.05,
  toes: { L: 0.25, R: -0.25 },
  knees: [0.6, -0.1, 0.6],
});
const sprawlAndUp = (t: number, z: number): Key[] => [
  // Hands reach the mat as the feet shoot back.
  {
    t: t + 0.24,
    hips: [0, 0.5, z - 0.38],
    lean: 1.0,
    turn: 0,
    hipTurn: 0,
    hands: [0.24, 0.028, z],
    elbows: [0.6, -0.1, -0.8],
    knees: [0.15, 0.2, 0.95],
  },
  { t: t + 0.12, elbows: [0.75, -0.6, -0.2], feet: FIGHT.feet, heel: { L: 0.4, R: 0.5 } },
  { t: t + 0.32, feet: [0.28, 0.12, z - 0.8], heel: 0.8 },
  sprawl(t + 0.5, z, 0.3),
  sprawl(t + 0.95, z, 0.3),
  {
    t: t + 1.22,
    hips: [0, 0.48, z - 0.4],
    lean: 1.05,
    hipTurn: 0,
    hands: [0.24, 0.028, z],
    elbows: [0.6, -0.1, -0.8],
    knees: [0.15, 0.3, 0.95],
  },
  { t: t + 1.36, elbows: [0.75, -0.6, -0.2] },
  { t: t + 1.02, feet: [0.34, 0, z - 1.3], heel: 1.05 },
  { t: t + 1.2, feet: [0.27, 0.13, z - 0.75], heel: 0.7 },
  { t: t + 1.4, feet: FIGHT.feet, heel: { L: 0.1, R: 0.35 }, toes: FIGHT.toes },
];
const sprawlToStance = () =>
  act({
    total: 2.7,
    center: [0, -0.32],
    worldToes: true,
    keys: [guard(0, FIGHT), guard(0.4, FIGHT), ...sprawlAndUp(0.4, 0.33), guard(2.15, FIGHT)],
    phases: [
      [0, 0],
      [0.46, 1],
      [0.92, 2],
      [1.4, 3],
      [2.3, 0],
    ],
    props: mat,
    finish: onMat('fist'),
  });

const shotSprawl = () =>
  act({
    total: 3.8,
    center: [0, -0.15],
    worldToes: true,
    keys: [
      guard(0, FIGHT),
      // Straight down through the knees, back upright.
      guard(0.5, { ...FIGHT, hips: [0, 0.52, -0.04], lean: 0.26, feet: undefined }),
      { t: 0.5, feet: FIGHT.feet, knees: [0.3, 0.1, 0.95] },
      { t: 0.68, feet: { L: [0.17, 0.07, 0.4], R: [-0.21, 0, -0.16] }, heel: { L: 0, R: 0.75 } },
      {
        t: 0.88,
        hips: [0, 0.47, 0.22],
        lean: 0.45,
        turn: 0,
        hipTurn: 0,
        hands: [0.17, 0.62, 0.78],
        elbows: [0.75, -0.65, 0],
        feet: { L: [0.16, 0, 0.6], R: [-0.21, 0.01, -0.14] },
        heel: { L: 0.05, R: 1 },
      },
      {
        t: 1.15,
        hips: [0, 0.47, 0.24],
        lean: 0.45,
        hands: [0.17, 0.6, 0.78],
        feet: { L: [0.16, 0, 0.6], R: [-0.21, 0.01, -0.14] },
        heel: { L: 0.05, R: 1 },
      },
      ...sprawlAndUp(1.15, 0.55).filter((k) => k.feet !== FIGHT.feet || k.t > 2),
      guard(3.0, FIGHT),
      guard(3.6, FIGHT),
    ],
    phases: [
      [0, 0],
      [0.54, 1],
      [1.2, 2],
      [2.2, 3],
    ],
    props: mat,
    finish: onMat('fist'),
  });

/** One double-leg entry per loop, covering `SHOT` meters. */
const SHOT = 1.2;
const LOW_HANDS: Key['elbows'] = [0.45, -0.75, -0.5];
const WRESTLE: Partial<Key> = {
  hips: [0, 0.66, -0.12],
  lean: 0.72,
  turn: 0,
  hipTurn: 0,
  hands: [0.17, 0.72, 0.42],
  elbows: LOW_HANDS,
  feet: { L: [0.17, 0, 0.18], R: [-0.2, 0, -0.16] },
  heel: { L: 0.04, R: 0.2 },
  toes: { L: 0.1, R: -0.3 },
  knees: [0.25, 0.15, 0.95],
};
const penetration = () =>
  act({
    total: 3,
    travel: [0, 0, SHOT],
    center: [0, 0.1],
    worldToes: true,
    keys: [
      { t: 0, ...WRESTLE },
      { t: 0.25, ...WRESTLE },
      {
        t: 0.58,
        hips: [0, 0.5, -0.06],
        lean: 0.5,
        hands: [0.17, 0.66, 0.44],
        feet: WRESTLE.feet,
        heel: { L: 0.1, R: 0.45 },
      },
      { t: 0.75, feet: { L: [0.14, 0.08, 0.38], R: [-0.2, 0, -0.15] }, heel: { L: 0.2, R: 0.8 } },
      // Lead foot lands, its knee glides forward to the mat.
      {
        t: 0.92,
        feet: { L: [0.13, 0, 0.56] },
        heel: { L: 0.35 },
        hips: [0, 0.47, 0.32],
        lean: 0.42,
      },
      {
        t: 1.16,
        hips: [0, 0.45, 0.72],
        lean: 0.32,
        hands: [0.19, 0.6, 1.24],
        elbows: [0.75, -0.6, 0],
        feet: { L: [0.13, 0, 0.56], R: [-0.24, 0.06, 0.12] },
        heel: { L: 1.12, R: 0.7 },
        knees: { L: [0.05, -0.75, 0.65], R: [-0.3, 0.3, 0.9] },
      },
      // Trail leg whips around the outside and plants ahead.
      { t: 1.38, feet: { R: [-0.33, 0.1, 0.66] }, heel: { R: 0.3 }, hips: [0, 0.46, 0.78] },
      {
        t: 1.62,
        hips: [0, 0.48, 0.84],
        lean: 0.26,
        hands: [0.17, 0.7, 1.26],
        feet: { L: [0.13, 0, 0.58], R: [-0.24, 0, 1.12] },
        heel: { L: 1.12, R: 0.02 },
        knees: { L: [0.05, -0.75, 0.65], R: [-0.3, 0.2, 0.93] },
      },
      {
        t: 2.05,
        hips: [0, 0.78, 1.06],
        lean: 0.2,
        hands: [0.15, 0.95, 1.4],
        elbows: [0.7, -0.7, -0.1],
        feet: { L: [0.13, 0, 0.6], R: [-0.24, 0, 1.12] },
        heel: { L: 0.9, R: 0.02 },
        knees: { L: [0.1, 0.1, 1], R: [-0.25, 0.15, 0.95] },
      },
      { t: 2.28, feet: { L: [0.16, 0.11, 1.05], R: [-0.24, 0, 1.12] }, heel: { L: 0.3, R: 0.1 } },
      { t: 2.5, feet: { L: [0.17, 0, 0.18 + SHOT] }, heel: { L: 0.02 } },
      { t: 2.55, feet: { R: [-0.24, 0, 1.12] } },
      { t: 2.7, feet: { R: [-0.22, 0.04, 1.07] } },
      { t: 2.85, feet: { R: [-0.2, 0, -0.16 + SHOT] } },
      { t: 2.62, hips: [0, 0.7, 1.06], lean: 0.55, hands: [0.17, 0.78, 1.58], elbows: LOW_HANDS },
    ],
    phases: [
      [0, 0],
      [0.62, 1],
      [1.18, 2],
      [1.66, 3],
      [2.7, 0],
    ],
    props: ({ eq, t }) => showLane(eq, false, (-SHOT * t) / 3, SHOT),
    finish: onMat('neutral'),
  });

/** Low stance gliding on an arc around an opponent ahead of the figure. */
const circle = () => {
  const middle = [0, 0.75] as const;
  const step = 0.36;
  const base: Partial<Key> = { ...WRESTLE, knees: [0.3, 0.1, 0.95] };
  const pose = (t: number, a: number, o: Partial<Key> = {}) =>
    around({ t, ...base, ...o, feet: undefined, heel: undefined, toes: undefined }, a, middle);
  const foot = (t: number, side: Side, a: number, y = 0): Key => {
    const all = base.feet as { L: V3; R: V3 };
    const toes = base.toes as { L: number; R: number };
    const [x, , z] = all[side];
    const k = around({ t, feet: { [side]: [x, y, z] }, toes: { [side]: toes[side] } }, a, middle);
    return { t, feet: k.feet, toes: { [side]: (k.toes as Record<Side, number>)[side] } };
  };
  // Positive angles about the opponent carry the figure to its right.
  const glide = (t: number, first: Side, a: number, b: number): Key[] => {
    const second = first === 'L' ? 'R' : 'L';
    const m = (a + b) / 2;
    return [
      pose(t, a),
      foot(t, first, a),
      foot(t + 0.12, first, m, 0.035),
      foot(t + 0.24, first, b),
      foot(t + 0.24, second, a),
      foot(t + 0.36, second, m, 0.035),
      foot(t + 0.48, second, b),
      pose(t + 0.5, b),
    ];
  };
  const fake = { hips: [0, 0.52, -0.04] as V3, lean: 0.6, hands: [0.16, 0.6, 0.5] as V3 };
  return act({
    total: 3.8,
    center: [0, 0.05],
    worldToes: true,
    keys: [
      { t: 0, heel: base.heel },
      pose(0, step),
      foot(0.3, 'L', step),
      foot(0.3, 'R', step),
      ...glide(0.35, 'L', step, 0),
      ...glide(0.87, 'L', 0, -step),
      pose(1.75, -step, fake),
      pose(1.88, -step, fake),
      ...glide(2.3, 'R', -step, 0),
      ...glide(2.82, 'R', 0, step),
    ],
    phases: [
      [0, 0],
      [0.35, 1],
      [1.42, 2],
      [2.3, 3],
      [3.4, 0],
    ],
    finish: onMat('neutral'),
  });
};

// ---------------------------------------------------------------------------
// On the mat
// ---------------------------------------------------------------------------

const BEAR: Partial<Key> = {
  hips: [0, 0.46, -0.3],
  lean: 1.36,
  side: 0,
  yaw: 0,
  hands: [0.21, 0.028, 0.22],
  elbows: [0.6, 0.1, -0.8],
  feet: [0.17, 0, -0.62],
  heel: 0.95,
  toes: { L: 0.1, R: -0.1 },
  knees: [0.12, -0.75, 0.65],
};
const sitOut = () => {
  const half = 2.7;
  const POST: V3 = [0.21, 0.028, 0.22];
  const SPOT: V3 = [-0.17, 0, -0.62];
  const toRight: Key[] = [
    { t: 0, ...BEAR },
    { t: 0.4, ...BEAR },
    // Right hand comes off, the left leg folds under the body.
    { t: 0.5, hands: { L: POST, R: [-0.21, 0.028, 0.22] }, feet: { R: SPOT } },
    {
      t: 0.64,
      knees: { L: [-0.5, 0.05, 0.85], R: [-0.75, -0.1, 0.6] },
    },
    {
      t: 0.82,
      hips: [0, 0.45, -0.28],
      yaw: -0.75,
      lean: 0.8,
      side: 0.85,
      hands: { L: POST, R: [-0.34, 0.45, 0.2] },
      elbows: { L: [0.6, 0, -0.8], R: [-0.7, 0.1, -0.5] },
      feet: { L: [0.02, 0.1, -0.42], R: SPOT },
      heel: { L: 0.3, R: 0.7 },
      toes: { L: -1.0, R: -0.9 },
      knees: { L: [-0.8, 0.3, 0.5], R: [-0.85, 0.4, 0.2] },
    },
    { t: 1.02, feet: { L: [-0.38, 0.12, -0.24] }, heel: { L: 0 }, toes: { L: -1.5 } },
    {
      t: 1.22,
      hips: [-0.06, 0.19, -0.2],
      yaw: -Math.PI / 2,
      lean: -0.45,
      side: 0.45,
      hands: { L: POST, R: [-0.4, 0.78, 0] },
      elbows: { L: [0.7, 0, 0.5], R: [-0.3, -0.7, -0.6] },
      feet: { L: [-0.82, 0, -0.1], R: [-0.48, 0, -0.52] },
      heel: { L: -0.35, R: 0.02 },
      toes: { L: -1.5, R: -1.7 },
      knees: { L: [-0.3, 0.95, 0], R: [-0.4, 0.9, -0.1] },
    },
    { t: 0.9, feet: { R: SPOT }, heel: { R: 0.6 } },
    {
      t: 1.5,
      hips: [-0.06, 0.18, -0.2],
      yaw: -Math.PI / 2,
      lean: -0.5,
      side: 0.45,
      hands: { L: POST, R: [-0.4, 0.78, 0] },
      feet: { L: [-0.84, 0, -0.1], R: [-0.48, 0, -0.52] },
      heel: { L: -0.35, R: 0.02 },
      toes: { L: -1.5, R: -1.7 },
      knees: { L: [-0.3, 0.95, 0], R: [-0.4, 0.9, -0.1] },
    },
    // Hips lift, the leg threads back and the chest turns down to the mat.
    { t: 1.82, feet: { L: [-0.44, 0.13, -0.2], R: [-0.36, 0.04, -0.58] }, heel: { L: 0, R: 0.4 } },
    {
      t: 2.08,
      hips: [0, 0.45, -0.28],
      yaw: -0.75,
      lean: 0.8,
      side: 0.85,
      hands: { L: POST, R: [-0.36, 0.42, 0.22] },
      elbows: { L: [0.6, 0, -0.8], R: [-0.7, 0.1, -0.5] },
      feet: { L: [0.0, 0.1, -0.42], R: SPOT },
      heel: { L: 0.4, R: 0.7 },
      toes: { L: -0.9, R: -0.8 },
      knees: { L: [-0.8, 0.3, 0.5], R: [-0.85, 0.4, 0.2] },
    },
    { t: 2.28, knees: { L: [-0.5, 0.05, 0.85], R: [-0.75, -0.1, 0.6] } },
    { t: 2.46, ...BEAR },
  ];
  return act({
    total: 2 * half,
    center: [0, -0.2],
    worldToes: true,
    keys: [...toRight, ...mirrored(toRight, half)],
    phases: [0, half].flatMap((t) => [
      [t, 0] as const,
      [t + 0.45, 1] as const,
      [t + 0.95, 2] as const,
      [t + 1.55, 3] as const,
      [t + 2.4, 0] as const,
    ]),
    props: mat,
    finish: onMat('neutral'),
  });
};

/** Hands framed between the figure and a partner; `x` says which side the chest faces. */
const framed = (pose: RigPose) => {
  pose.handPostureL = pose.handPostureR = 'neutral';
};
/** Hips shoot away from the feet, first over the left side, then over the right. */
const shrimp = () => {
  const half = 2.2;
  const gain = 0.26;
  const supine: Partial<Key> = {
    hips: [0, 0.125, 0],
    lean: -1.5,
    yaw: 0,
    turn: 0,
    hipTurn: 0,
    hands: [0.12, 0.38, -0.34],
    elbows: [0.8, -0.3, 0.5],
    feet: [0.15, 0, 0.38],
    heel: 0,
    knees: [0.05, 0.95, 0.3],
  };
  const once: Key[] = [
    { t: 0, ...supine },
    { t: 0.2, hips: [-0.01, 0.175, 0], lean: -1.47, turn: 0.35 },
    // Onto the left shoulder, elbows in, both hands in front of the chest.
    {
      t: 0.45,
      hips: [-0.02, 0.19, 0],
      turn: 1.15,
      hipTurn: 0.7,
      hands: { L: [0.33, 0.18, -0.36], R: [0.34, 0.33, -0.32] },
      elbows: { L: [0.3, 0.1, 0.9], R: [-0.2, 0.4, 0.9] },
      feet: [0.15, 0, 0.38],
    },
    // Bridges off the planted foot, then the seat shoots back.
    { t: 0.8, hips: [-0.06, 0.24, -0.02], turn: 1.2, hipTurn: 0.85, feet: [0.15, 0, 0.38] },
    {
      t: 1.2,
      hips: [-0.38, 0.2, -0.16],
      yaw: -0.95,
      turn: 1.1,
      hipTurn: 0.95,
      hands: { L: [0.31, 0.19, -0.34], R: [0.34, 0.33, -0.28] },
      feet: [0.15, 0, 0.38],
      heel: 0.1,
      knees: { L: [0.3, 0.9, 0.3], R: [0.1, 0.95, 0.3] },
    },
    { t: 1.42, hips: [-0.38, 0.2, -0.16], yaw: -0.95, turn: 1.1, hipTurn: 0.95 },
    { t: 1.4, lean: -1.47, feet: [0.15, 0, 0.38], heel: 0.1 },
    { t: 1.95, hips: [-0.06, 0.17, -gain], lean: -1.47, turn: 0.4 },
    { t: 1.62, feet: { L: [0.1, 0.05, 0.2], R: [-0.15, 0, 0.38] } },
    { t: 1.82, feet: { L: [0.15, 0, 0.38 - gain], R: [-0.17, 0.05, 0.24] } },
    { t: 2.02, feet: { R: [-0.15, 0, 0.38 - gain] }, heel: 0 },
  ];
  return act({
    total: 2 * half,
    travel: [0, 0, -2 * gain],
    center: [0, -0.22],
    keys: [...once, ...shifted(mirrored(once), half, [0, 0, -gain])],
    phases: [0, half].flatMap((t) => [
      [t, 3] as const,
      [t + 0.15, 0] as const,
      [t + 0.5, 1] as const,
      [t + 0.85, 2] as const,
      [t + 1.5, 3] as const,
    ]),
    props: ({ eq, t }) => showLane(eq, false, (2 * gain * t) / (2 * half), 2 * gain),
    finish: framed,
  });
};

/** The heel digs in ahead and the hips are pulled down to it. */
const reverseShrimp = () => {
  const half = 2;
  const gain = 0.3;
  const once: Key[] = [
    // On the left side, knees drawn up.
    {
      t: 0,
      hips: [-0.02, 0.17, 0],
      lean: -1.44,
      yaw: -0.25,
      turn: 0.2,
      hipTurn: 0.1,
      hands: [0.13, 0.34, -0.33],
      elbows: [0.75, -0.3, 0.6],
      feet: { L: [0.17, 0, 0.32], R: [-0.13, 0, 0.32] },
      heel: 0,
      knees: { L: [0.2, 0.9, 0.35], R: [0, 0.95, 0.3] },
    },
    {
      t: 0.42,
      hips: [-0.06, 0.21, 0],
      yaw: -0.4,
      turn: 0.95,
      hipTurn: 0.7,
      hands: { L: [0.3, 0.23, -0.31], R: [0.26, 0.33, -0.28] },
      elbows: { L: [0.8, 0.2, -0.7], R: [-0.2, 0.4, 0.9] },
      feet: { L: [0.17, 0, 0.32], R: [-0.13, 0, 0.32] },
    },
    // Top leg reaches down the mat and the heel bites.
    { t: 0.66, feet: { R: [0, 0.1, 0.52] }, heel: { R: -0.3 } },
    { t: 0.88, feet: { R: [0.04, 0, 0.7] }, heel: { R: -0.45 } },
    { t: 1.0, hips: [-0.06, 0.21, 0], yaw: -0.4, turn: 0.95, hipTurn: 0.7 },
    { t: 0.95, hands: { L: [0.3, 0.23, -0.31], R: [0.26, 0.33, -0.28] } },
    {
      t: 1.45,
      hips: [0.02, 0.245, gain],
      yaw: 0.1,
      turn: 0.8,
      hipTurn: 0.7,
      hands: { L: [0.31, 0.25, gain - 0.27], R: [0.26, 0.33, gain - 0.26] },
    },
    { t: 1.05, feet: { L: [0.17, 0, 0.32] } },
    { t: 1.3, feet: { L: [0.2, 0.04, 0.48] } },
    { t: 1.52, feet: { L: [0.13, 0, 0.32 + gain], R: [0.04, 0, 0.7] }, heel: { R: -0.45 } },
    { t: 1.75, feet: { R: [-0.08, 0.05, 0.68] }, heel: { R: -0.1 } },
    { t: 1.95, feet: { R: [-0.17, 0, 0.32 + gain] }, heel: { R: 0 } },
  ];
  return act({
    total: 2 * half,
    travel: [0, 0, 2 * gain],
    center: [0, 0.05],
    keys: [...once, ...shifted(mirrored(once), half, [0, 0, gain])],
    phases: [0, half].flatMap((t) => [
      [t, 0] as const,
      [t + 0.45, 1] as const,
      [t + 0.95, 2] as const,
      [t + 1.5, 3] as const,
    ]),
    props: ({ eq, t }) => showLane(eq, false, (-2 * gain * t) / (2 * half), 2 * gain),
    finish: framed,
  });
};

/** Right hand posts, left arm shields the face, the right leg sweeps back under the hips. */
const standUp = () => {
  const POST: V3 = [-0.27, 0.028, -0.3];
  const PLANT: V3 = [0.16, 0, 0.4];
  const seated: Partial<Key> = {
    hips: [0, 0.13, 0],
    lean: -0.3,
    side: -0.15,
    turn: -0.25,
    hipTurn: 0,
    hands: { L: [0.1, 0.72, 0.3], R: POST },
    elbows: { L: [0.6, -0.75, 0.2], R: [-0.7, 0.1, -0.6] },
    feet: { L: PLANT, R: [-0.12, 0.01, 0.74] },
    heel: { L: 0, R: -0.5 },
    knees: [0.12, 0.95, 0.3],
  };
  const bridge: Partial<Key> = {
    hips: [0.02, 0.36, -0.02],
    lean: 0.35,
    side: -0.75,
    turn: -0.3,
    hipTurn: -0.1,
    hands: { L: [0.02, 0.86, 0.38], R: POST },
    elbows: { L: [0.6, -0.75, 0.2], R: [-0.7, 0.1, -0.6] },
    knees: { L: [0.2, 0.5, 0.85], R: [-0.2, 0.5, 0.85] },
  };
  const stance: Partial<Key> = {
    hips: [-0.01, 0.76, 0.12],
    lean: 0.24,
    side: 0,
    turn: -0.45,
    hipTurn: -0.35,
    hands: { L: [0.1, 1.27, 0.55], R: [-0.08, 1.24, 0.4] },
    elbows: GUARD_ELBOWS,
    feet: { L: PLANT, R: [-0.18, 0, -0.1] },
    heel: { L: 0.03, R: 0.35 },
    knees: { L: [0.15, 0.1, 1], R: [-0.3, 0.1, 0.95] },
  };
  return act({
    total: 4.4,
    center: [0, 0.12],
    keys: [
      { t: 0, ...seated },
      { t: 0.45, ...seated },
      { t: 0.95, ...bridge, feet: { L: PLANT, R: [-0.1, 0.05, 0.66] }, heel: { R: -0.3 } },
      { t: 1.1, ...bridge },
      { t: 1.28, feet: { R: [-0.07, 0.09, 0.26] }, heel: { R: 0.1 } },
      { t: 1.45, hips: [0.02, 0.42, 0], lean: 0.5, side: -0.75, hands: { R: POST } },
      { t: 1.55, feet: { L: PLANT, R: [-0.18, 0, -0.1] }, heel: { R: 0.6 } },
      { t: 2.05, ...stance },
      { t: 2.75, ...stance },
      // And back down the same way.
      { t: 3.2, hips: [0.02, 0.42, 0], lean: 0.5, side: -0.75, hands: { R: POST } },
      { t: 3.2, feet: { L: PLANT, R: [-0.18, 0, -0.1] }, heel: { R: 0.6 } },
      { t: 3.48, feet: { R: [-0.07, 0.09, 0.26] }, heel: { R: 0.1 } },
      { t: 3.55, ...bridge },
      { t: 3.78, feet: { R: [-0.12, 0.03, 0.7] }, heel: { R: -0.3 } },
      { t: 4.1, ...seated },
    ],
    phases: [
      [0, 0],
      [0.5, 1],
      [1.12, 2],
      [1.7, 3],
      [2.9, 0],
    ],
    props: mat,
    finish: (pose, frame) => {
      onMat('neutral')(pose, frame);
      pose.headForward = new THREE.Vector3(0, 0, 1);
    },
  });
};

export const COMBAT_DRILLS: Record<string, () => ExerciseEvaluator> = {
  boxing_step_drag_footwork: stepDragSquare,
  boxing_lateral_pivot_step: pivotStep,
  boxing_slip_and_roll_evasion: slipRoll,
  boxing_bob_and_weave_duck: bobWeave,
  boxing_shadow_jab_cross_footwork: jabCross,
  boxing_check_hook_pivot: checkHook,
  boxing_stance_switch_shuffle: stanceSwitch,
  mma_sprawl_to_stance: sprawlToStance,
  mma_level_change_shot_sprawl: shotSprawl,
  wrestling_penetration_step_shoot: penetration,
  wrestling_circle_stance_footwork: circle,
  wrestling_sit_out_escape_drill: sitOut,
  bjj_hip_escape_shrimp: shrimp,
  bjj_reverse_shrimp_drill: reverseShrimp,
  bjj_technical_stand_up: standUp,
};
