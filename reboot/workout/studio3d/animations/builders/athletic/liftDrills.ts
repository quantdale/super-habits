import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  alignHandToObjectAxis,
  positionKettlebellAtHand,
  syncDumbbellToGrip,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import { mountHeldEquipment } from '@/reboot/workout/studio3d/animations/builders/common';
import {
  SIDES,
  act,
  curve,
  mirrored,
  path,
  type Key,
  type Pair,
  type V3,
} from '@/reboot/workout/studio3d/animations/builders/athletic/acts';

/**
 * Olympic lifts as a chain of stations: floor, past the knees, tall on the toes, elbows high,
 * received, standing. A pull ends at the shrug with straight arms, a high pull with high elbows, a
 * clean on the shoulders and a snatch overhead.
 */

type Station = Omit<Key, 't'>;
const ACROSS = new THREE.Vector3(1, 0, 0);

/** Grip half-width: a clean grip just outside the legs, a snatch grip near the plates. */
const CLEAN = 0.27;
const SNATCH = 0.46;

const STRAIGHT: V3 = [0.7, -0.2, -0.6];
const ELBOWS_UP: V3 = [0.9, 0.5, -0.12];
const AROUND: V3 = [0.93, -0.1, 0.36];
const RACK: V3 = [0.4, -0.3, 0.9];
const OVERHEAD: V3 = [0.88, -0.1, -0.4];

/** How much a wide grip shortens the hang. */
const hang = (grip: number) => 0.525 - (grip === SNATCH ? 0.075 : 0.012);

const floor = (grip: number): Station =>
  grip === SNATCH
    ? { hips: [0, 0.47, -0.22], lean: 1.02, hands: [grip, 0.23, 0.135], elbows: STRAIGHT }
    : { hips: [0, 0.51, -0.23], lean: 0.98, hands: [grip, 0.23, 0.1], elbows: STRAIGHT };
const knee = (grip: number): Station => ({
  hips: [0, 0.73, -0.25],
  lean: 0.96,
  hands: [grip, 0.965 - hang(grip), grip === SNATCH ? 0.175 : 0.145],
});
const above = (grip: number): Station => ({
  hips: [0, 0.79, -0.23],
  lean: 0.8,
  hands: [grip, 1.08 - hang(grip), 0.13],
  elbows: STRAIGHT,
});
/** Knees slide back under the bar as it brushes the thighs. */
const power = (grip: number): Station => ({
  hips: [0, 0.8, -0.07],
  lean: 0.26,
  hands: [grip, 1.2 - hang(grip), 0.115],
  elbows: STRAIGHT,
});
const tall = (grip: number): Station => ({
  hips: [0, 0.945, 0.02],
  lean: -0.05,
  hands: [grip, 1.395 - hang(grip), 0.14],
  elbows: STRAIGHT,
  shrug: 0.045,
});
const highPull = (grip: number): Station => ({
  hips: [0, 0.93, 0.01],
  lean: -0.03,
  hands: [grip === SNATCH ? 0.44 : 0.29, 1.17, 0.17],
  elbows: ELBOWS_UP,
  shrug: 0.035,
});
const stand = (hips: number, back: number, lean: number) => {
  const y = hips + 0.44 * Math.cos(lean);
  const z = back + 0.44 * Math.sin(lean);
  return { hips: [0, hips, back] as V3, lean, y, z };
};
/** Bar on the front of the shoulders, elbows ahead of it. */
const rack = (hips: number, back = 0, lean = 0.03): Station => {
  const { y, z, ...body } = stand(hips, back, lean);
  return { ...body, hands: [0.24, y + 0.055, z + 0.12], elbows: RACK, shrug: 0 };
};
const overhead = (grip: number, hips: number, back = 0, lean = 0.02): Station => {
  const { y, z, ...body } = stand(hips, back, lean);
  return {
    ...body,
    hands: [grip, y + (grip === SNATCH ? 0.475 : 0.54), z - 0.02],
    elbows: OVERHEAD,
    shrug: 0.03,
  };
};

const FEET: V3 = [0.17, 0, 0];
const WIDE: V3 = [0.23, 0, 0];
const at = (t: number, station: Station, more: Station = {}): Key => ({ t, ...station, ...more });
/** Heels down until `off`, tall on the toes at `top`, flat again at `land`. */
const toes = (off: number, top: number, land: number): Key[] => [
  { t: off, heel: 0.02 },
  { t: top, heel: 0.75 },
  { t: land, heel: 0.02 },
];

const barbell = (total: number, keys: Key[], phases: Parameters<typeof act>[0]['phases']) => () =>
  act({
    total,
    keys: [{ t: 0, feet: FEET }, ...keys],
    phases,
    finish: (pose, { eq }) => {
      pose.headForward = new THREE.Vector3(0, 0, 1);
      mountHeldEquipment(eq, pose, 'barbell');
    },
  });

/** From the rack or from overhead, back down over the thighs. */
const lowerFromRack = (t: number): Key[] => [
  { t: t + 0.18, hands: [CLEAN, 1.22, 0.19], elbows: AROUND },
  { t: t + 0.36, hands: [CLEAN, 1.02, 0.19], elbows: ELBOWS_UP },
  at(t + 0.66, power(CLEAN), { hands: [CLEAN, 0.72, 0.13] }),
];

const pullFromFloor = (grip: number): Key[] => [
  at(0, floor(grip)),
  at(0.35, floor(grip)),
  at(0.95, knee(grip)),
  at(1.2, above(grip)),
  at(1.42, power(grip)),
];
const pullFromHang = (grip: number): Key[] => [
  at(0, above(grip)),
  at(0.4, above(grip)),
  at(0.68, power(grip)),
];

// ---------------------------------------------------------------------------
// Dumbbells, kettlebells, sandbag
// ---------------------------------------------------------------------------

/** Palms facing each other all the way from the hang to the shoulders and overhead. */
const holdDumbbells = (eq: EquipmentSet, pose: RigPose, sides: readonly Side[] = SIDES) => {
  for (const side of sides) {
    const { elbow, hand } = solveArm(pose, side);
    const bell = side === 'L' ? eq.dumbbellL : eq.dumbbellR;
    bell.visible = true;
    const thumb = new THREE.Vector3().crossVectors(hand.clone().sub(elbow), ACROSS);
    syncDumbbellToGrip(pose, side, bell, thumb);
  }
};

const DB_SIDE = 0.29;
const dbHang: Station = {
  hips: [0, 0.78, -0.23],
  lean: 0.72,
  hands: [DB_SIDE, 0.59, 0.09],
  elbows: STRAIGHT,
};
const dbTall: Station = {
  hips: [0, 0.945, 0.02],
  lean: -0.04,
  hands: [DB_SIDE, 0.88, 0.05],
  elbows: STRAIGHT,
  shrug: 0.045,
};
const dbPull: Station = {
  hips: [0, 0.9, 0],
  lean: 0,
  hands: [DB_SIDE, 1.12, 0.16],
  elbows: [0.75, 0.25, -0.6],
};
const dbRack = (hips: number, back = 0, lean = 0.03): Station => {
  const { y, z, ...body } = stand(hips, back, lean);
  return { ...body, hands: [0.23, y + 0.03, z + 0.195], elbows: [0.5, -0.45, 0.74], shrug: 0 };
};
const dbOverhead = (hips: number, back = 0, lean = 0.02): Station => {
  const { y, z, ...body } = stand(hips, back, lean);
  return { ...body, hands: [0.22, y + 0.525, z], elbows: [0.8, -0.2, 0.55], shrug: 0.03 };
};

/**
 * Kettlebells hang in line with the arm until `flip` turns them over onto the back of the
 * forearm: 0 swinging, 1 racked or overhead.
 */
const holdKettlebells = (eq: EquipmentSet, pose: RigPose, flip: number) => {
  eq.kettlebell.visible = true;
  const bells = { L: eq.kettlebell, R: eq.use('kettlebellR').root };
  for (const [side, s] of [
    ['L', 1],
    ['R', -1],
  ] as const) {
    const { elbow, hand } = solveArm(pose, side);
    const forearm = hand.clone().sub(elbow).normalize();
    const out = new THREE.Vector3(s, 0, 0);
    const palm = pose.torsoForward
      .clone()
      .addScaledVector(forearm, -pose.torsoForward.dot(forearm))
      .normalize();
    const racked = palm.clone().multiplyScalar(0.97).addScaledVector(forearm, 0.18);
    racked.addScaledVector(out, -0.22).normalize();
    const up = forearm.clone().negate().lerp(racked, flip).normalize();
    const face = palm.clone().lerp(forearm, flip);
    positionKettlebellAtHand(bells[side], hand, up, face);
    const beside = out.multiplyScalar(0.06).addScaledVector(pose.torsoForward, 0.045);
    beside.addScaledVector(forearm, -beside.dot(forearm));
    bells[side].position.addScaledVector(beside, flip);
    alignHandToObjectAxis(pose, side, bells[side], ACROSS);
  }
};
const KB_FEET: V3 = [0.33, 0, 0];
const hike: Station = {
  hips: [0, 0.72, -0.28],
  lean: 1.02,
  hands: [0.1, 0.55, -0.17],
  elbows: [0.7, -0.2, 0.5],
};
const kbFloat: Station = {
  hips: [0, 0.865, 0],
  lean: 0,
  hands: [0.22, 0.98, 0.26],
  elbows: [0.55, -0.5, -0.66],
};
const kbRack = (hips: number, back = 0, lean = -0.03): Station => {
  const { y, z, ...body } = stand(hips, back, lean);
  return { ...body, hands: [0.17, y - 0.04, z + 0.215], elbows: [0.35, -0.9, 0.25] };
};
const kbOverhead = (hips: number, back = 0): Station => {
  const { y, z, ...body } = stand(hips, back, 0.02);
  return { ...body, hands: [0.23, y + 0.52, z - 0.01], elbows: [0.85, -0.2, 0.3], shrug: 0.03 };
};
const kettlebells = (
  total: number,
  keys: Key[],
  flip: readonly (readonly [number, number])[] | 1,
  phases: Parameters<typeof act>[0]['phases'],
) => {
  const turned = flip === 1 ? () => 1 : curve(flip, total);
  return act({
    total,
    kneesOut: 0.45,
    keys: [{ t: 0, feet: KB_FEET }, ...keys],
    phases,
    finish: (pose, { t, eq }) => {
      pose.headForward = pose.torsoForward
        .clone()
        .lerp(new THREE.Vector3(0, 0, 1), 0.6)
        .normalize();
      holdKettlebells(eq, pose, turned(t));
    },
  });
};

/** Floor to lap to a hug to one shoulder; the other shoulder on the next rep. */
const sandbagToShoulder = (): ExerciseEvaluator => {
  const rep = 4;
  const hug: Pair<V3> = [0.6, -0.5, 0.2];
  const keys: Key[] = [
    { t: 0, hips: [0, 0.5, -0.24], lean: 1.12, hands: [0.27, 0.13, 0.26], elbows: STRAIGHT },
    { t: 0.3, hips: [0, 0.5, -0.24], lean: 1.12, hands: [0.27, 0.13, 0.26] },
    // Into the lap.
    {
      t: 1.0,
      hips: [0, 0.5, -0.3],
      lean: 0.75,
      hands: [0.25, 0.55, 0.27],
      elbows: [0.85, -0.4, 0],
    },
    {
      t: 1.35,
      hips: [0, 0.5, -0.3],
      lean: 0.6,
      hands: [0.18, 0.62, 0.35],
      elbows: [0.8, -0.45, 0.1],
    },
    // Hips through, bag tight against the chest.
    {
      t: 1.8,
      hips: [0, 0.9, 0.02],
      lean: -0.08,
      hands: [0.16, 1.1, 0.385],
      elbows: [0.9, -0.3, 0],
      heel: 0.4,
    },
    { t: 1.6, heel: 0.02 },
    {
      t: 2.15,
      hips: [-0.03, 0.86, 0],
      lean: 0,
      side: -0.1,
      hands: { L: [0.26, 1.36, 0.33], R: [0.03, 1.32, 0.34] },
      elbows: { L: [0.7, -0.6, 0.35], R: [-0.5, -0.7, 0.4] },
      heel: 0.02,
    },
    {
      t: 2.75,
      hips: [-0.03, 0.87, 0],
      side: -0.1,
      hands: { L: [0.27, 1.36, 0.33], R: [-0.3, 0.92, 0.08] },
      elbows: { L: [0.7, -0.6, 0.35], R: [-0.6, -0.2, -0.75] },
    },
    {
      t: 3.2,
      hips: [-0.01, 0.84, -0.04],
      lean: 0.1,
      side: -0.03,
      hands: { L: [0.23, 1.2, 0.38], R: [-0.16, 1.05, 0.38] },
      elbows: hug,
    },
    { t: 3.55, hips: [0, 0.62, -0.26], lean: 0.8, side: 0, hands: [0.25, 0.55, 0.36], elbows: hug },
  ];
  const place = (s: number, later: number): [number, V3][] =>
    (
      [
        [0, [0, 0.12, 0.26]],
        [0.3, [0, 0.12, 0.26]],
        [1.0, [0, 0.61, 0.17]],
        [1.35, [0, 0.68, 0.2]],
        [1.8, [0, 1.13, 0.245]],
        [2.0, [0.13 * s, 1.44, 0.29]],
        [2.25, [0.24 * s, 1.53, 0.08]],
        [2.75, [0.24 * s, 1.53, 0.04]],
        [2.95, [0.18 * s, 1.44, 0.27]],
        [3.2, [0, 1.12, 0.3]],
        [3.55, [0, 0.55, 0.33]],
      ] as [number, V3][]
    ).map(([t, v]) => [t + later, v]);
  const total = 2 * rep;
  const bag = path([...place(1, 0), ...place(-1, rep)], total)!;
  // Turns to lie front to back over the shoulder.
  const turn = curve(
    [0, rep].flatMap((later, i) => {
      const s = i ? -1 : 1;
      return [
        [later + 1.75, 0],
        [later + 2.2, -1.3 * s],
        [later + 2.75, -1.35 * s],
        [later + 3.2, 0],
      ] as [number, number][];
    }),
    total,
  );
  return act({
    total,
    keys: [{ t: 0.001, feet: [0.25, 0, 0] }, ...keys, ...mirrored(keys, rep)],
    phases: [
      [0, 0],
      [1.35, 1],
      [1.6, 2],
      [2.1, 3],
      [3.2, 0],
      [rep + 1.35, 1],
      [rep + 1.6, 2],
      [rep + 2.1, 3],
      [rep + 3.2, 0],
    ],
    finish: (pose, { t, eq }) => {
      const { root } = eq.use('sandbag');
      root.position.copy(bag(t));
      root.rotation.set(0, turn(t), 0);
      root.scale.set(0.72, 1, 1);
      pose.headForward = new THREE.Vector3(0, -0.1, 1).normalize();
      pose.handPostureL = pose.handPostureR = 'neutral';
    },
  });
};

/** Dip and drive, then a leg on each side of the bar or a second dip with both. */
const JERK_DIP: Key[] = [
  at(0, rack(0.87)),
  at(0.35, rack(0.87)),
  at(0.62, rack(0.77, -0.02, 0.02)),
  at(0.84, rack(0.93, 0, 0)),
  { t: 0.68, heel: 0.02 },
  { t: 0.86, heel: 0.75 },
];

export const LIFT_DRILLS: Record<string, () => ExerciseEvaluator> = {
  barbell_hang_power_clean: barbell(
    3.6,
    [
      ...pullFromHang(CLEAN),
      at(0.86, tall(CLEAN)),
      at(1.02, highPull(CLEAN)),
      { t: 1.14, hands: [0.26, 1.24, 0.17], elbows: AROUND },
      at(1.3, rack(0.7, -0.14, 0.16)),
      at(1.42, rack(0.7, -0.14, 0.16)),
      at(1.9, rack(0.87)),
      at(2.35, rack(0.87)),
      ...lowerFromRack(2.35),
      ...toes(0.7, 0.88, 1.1),
      { t: 1.0, feet: FEET },
      { t: 1.12, feet: [0.2, 0.03, 0] },
      { t: 1.24, feet: WIDE },
      { t: 2.5, feet: WIDE },
      { t: 2.68, feet: [0.2, 0.02, 0] },
      { t: 2.86, feet: FEET },
    ],
    [
      [0, 0],
      [0.48, 1],
      [0.88, 2],
      [1.12, 3],
      [2.7, 0],
    ],
  ),
  barbell_hang_clean_to_front_squat: barbell(
    3.6,
    [
      at(0, above(CLEAN)),
      at(0.26, above(CLEAN)),
      at(0.52, power(CLEAN)),
      at(0.7, tall(CLEAN)),
      at(0.84, highPull(CLEAN)),
      { t: 0.96, hands: [0.26, 1.24, 0.17], elbows: AROUND },
      at(1.14, rack(0.68, -0.14, 0.16)),
      at(1.58, rack(0.45, -0.22, 0.22)),
      at(1.82, rack(0.45, -0.22, 0.22)),
      at(2.34, rack(0.87)),
      at(2.54, rack(0.87)),
      ...lowerFromRack(2.54),
      ...toes(0.54, 0.72, 0.94),
      { t: 0.82, feet: FEET },
      { t: 0.94, feet: [0.2, 0.03, 0] },
      { t: 1.06, feet: WIDE },
      { t: 2.64, feet: WIDE },
      { t: 2.82, feet: [0.2, 0.02, 0] },
      { t: 3.0, feet: FEET },
    ],
    [
      [0, 0],
      [0.35, 1],
      [1.14, 2],
      [1.95, 3],
      [2.75, 0],
    ],
  ),
  barbell_clean_pull: barbell(
    3.4,
    [
      ...pullFromFloor(CLEAN),
      at(1.64, tall(CLEAN)),
      at(1.8, tall(CLEAN)),
      at(2.15, power(CLEAN)),
      at(2.5, knee(CLEAN)),
      ...toes(1.46, 1.7, 2.05),
    ],
    [
      [0, 0],
      [0.95, 1],
      [1.42, 2],
      [1.95, 3],
      [3.2, 0],
    ],
  ),
  barbell_clean_high_pull: barbell(
    3.6,
    [
      ...pullFromFloor(CLEAN),
      at(1.62, tall(CLEAN)),
      at(1.84, highPull(CLEAN)),
      at(1.94, highPull(CLEAN)),
      { t: 2.2, hands: [CLEAN, 0.9, 0.16], elbows: STRAIGHT },
      at(2.4, power(CLEAN)),
      at(2.75, knee(CLEAN)),
      ...toes(1.46, 1.7, 2.25),
    ],
    [
      [0, 0],
      [1.25, 1],
      [1.62, 2],
      [2.05, 3],
      [3.4, 0],
    ],
  ),
  barbell_power_snatch: barbell(
    4.6,
    [
      ...pullFromFloor(SNATCH),
      at(1.62, tall(SNATCH)),
      at(1.78, highPull(SNATCH)),
      { t: 1.92, hands: [SNATCH, 1.45, 0.14], elbows: [0.9, 0.18, 0.04] },
      at(2.1, overhead(SNATCH, 0.7, -0.12, 0.14)),
      at(2.28, overhead(SNATCH, 0.7, -0.12, 0.14)),
      at(2.75, overhead(SNATCH, 0.87)),
      at(3.15, overhead(SNATCH, 0.87)),
      { t: 3.42, hands: [SNATCH, 1.38, 0.19], elbows: [0.9, 0.3, 0.1] },
      at(3.62, highPull(SNATCH), { hips: [0, 0.86, 0], hands: [0.45, 1.08, 0.18] }),
      at(3.86, power(SNATCH)),
      at(4.15, knee(SNATCH)),
      ...toes(1.46, 1.66, 1.9),
      { t: 1.78, feet: FEET },
      { t: 1.92, feet: [0.2, 0.03, 0] },
      { t: 2.05, feet: WIDE },
      { t: 3.2, feet: WIDE },
      { t: 3.36, feet: [0.2, 0.02, 0] },
      { t: 3.52, feet: FEET },
    ],
    [
      [0, 0],
      [1.25, 1],
      [1.72, 2],
      [2.35, 3],
      [3.6, 0],
    ],
  ),
  barbell_hang_power_snatch: barbell(
    3.8,
    [
      ...pullFromHang(SNATCH),
      at(0.86, tall(SNATCH)),
      at(1.02, highPull(SNATCH)),
      { t: 1.16, hands: [SNATCH, 1.45, 0.14], elbows: [0.9, 0.18, 0.04] },
      at(1.34, overhead(SNATCH, 0.7, -0.12, 0.14)),
      at(1.5, overhead(SNATCH, 0.7, -0.12, 0.14)),
      at(1.95, overhead(SNATCH, 0.87)),
      at(2.4, overhead(SNATCH, 0.87)),
      { t: 2.68, hands: [SNATCH, 1.38, 0.19], elbows: [0.9, 0.3, 0.1] },
      at(2.88, highPull(SNATCH), { hips: [0, 0.86, 0], hands: [0.45, 1.08, 0.18] }),
      at(3.15, power(SNATCH)),
      ...toes(0.7, 0.9, 1.14),
      { t: 1.02, feet: FEET },
      { t: 1.16, feet: [0.2, 0.03, 0] },
      { t: 1.29, feet: WIDE },
      { t: 2.45, feet: WIDE },
      { t: 2.62, feet: [0.2, 0.02, 0] },
      { t: 2.8, feet: FEET },
    ],
    [
      [0, 0],
      [0.48, 1],
      [1.0, 2],
      [1.6, 3],
      [2.9, 0],
    ],
  ),
  barbell_snatch_pull: barbell(
    3.4,
    [
      ...pullFromFloor(SNATCH),
      at(1.64, tall(SNATCH)),
      at(1.8, tall(SNATCH)),
      at(2.15, power(SNATCH)),
      at(2.5, knee(SNATCH)),
      ...toes(1.46, 1.7, 2.05),
    ],
    [
      [0, 0],
      [0.5, 1],
      [1.42, 2],
      [1.95, 3],
      [3.2, 0],
    ],
  ),
  // Straight legs through the turnover: no second dip.
  barbell_muscle_clean: barbell(
    3.9,
    [
      ...pullFromFloor(CLEAN),
      at(1.64, tall(CLEAN)),
      at(1.88, highPull(CLEAN), { hips: [0, 0.885, 0], lean: 0 }),
      { t: 2.06, hips: [0, 0.88, 0], hands: [0.26, 1.3, 0.18], elbows: AROUND },
      at(2.26, rack(0.878)),
      at(2.7, rack(0.878)),
      ...lowerFromRack(2.7),
      at(3.6, knee(CLEAN)),
      ...toes(1.46, 1.68, 1.9),
    ],
    [
      [0, 0],
      [1.25, 1],
      [1.8, 2],
      [2.2, 3],
      [3.0, 0],
    ],
  ),
  barbell_muscle_snatch: barbell(
    4.6,
    [
      ...pullFromFloor(SNATCH),
      at(1.64, tall(SNATCH)),
      at(1.88, highPull(SNATCH), { hips: [0, 0.885, 0], lean: 0 }),
      { t: 2.12, hands: [SNATCH, 1.29, 0.17], elbows: [0.93, 0.12, 0.2] },
      { t: 2.32, hips: [0, 0.878, 0], hands: [SNATCH, 1.4, 0.16], elbows: [0.88, -0.25, 0.3] },
      { t: 2.55, hands: [SNATCH, 1.62, 0.13], elbows: [0.88, -0.25, 0] },
      at(2.86, overhead(SNATCH, 0.878)),
      at(3.2, overhead(SNATCH, 0.878)),
      { t: 3.46, hands: [SNATCH, 1.38, 0.19], elbows: [0.9, 0.3, 0.1] },
      at(3.66, highPull(SNATCH), { hips: [0, 0.87, 0], hands: [0.45, 1.08, 0.18] }),
      at(3.9, power(SNATCH)),
      at(4.18, knee(SNATCH)),
      ...toes(1.46, 1.68, 1.9),
    ],
    [
      [0, 0],
      [1.66, 1],
      [2.0, 2],
      [2.72, 3],
      [3.6, 0],
    ],
  ),
  barbell_split_jerk: barbell(
    4.4,
    [
      ...JERK_DIP,
      { t: 0.94, hands: [CLEAN, 1.55, 0.13], elbows: [0.8, -0.3, 0.4] },
      // Left foot ahead, right foot behind, the bar locked out over both.
      at(1.12, overhead(CLEAN, 0.73, 0, 0)),
      at(1.6, overhead(CLEAN, 0.73, 0, 0)),
      at(2.35, overhead(CLEAN, 0.87, 0, 0)),
      at(2.8, overhead(CLEAN, 0.87, 0, 0)),
      { t: 3.02, hands: [CLEAN, 1.62, 0.15], elbows: [0.8, -0.3, 0.4] },
      { t: 3.25, hips: [0, 0.84, -0.01], hands: [0.25, 1.4, 0.16], elbows: RACK },
      at(3.6, rack(0.87)),
      { t: 0.86, feet: FEET },
      { t: 0.98, feet: { L: [0.17, 0.05, 0.16], R: [-0.17, 0.05, -0.2] }, heel: { R: 0.7 } },
      { t: 1.12, feet: { L: [0.17, 0, 0.34], R: [-0.17, 0, -0.42] }, heel: { L: 0.02, R: 0.75 } },
      { t: 1.7, feet: { L: [0.17, 0, 0.34], R: [-0.17, 0, -0.42] }, heel: { L: 0.02, R: 0.75 } },
      // Front foot half back, then the rear foot up to it.
      { t: 1.86, feet: { L: [0.17, 0.05, 0.16] } },
      { t: 2.02, feet: { L: [0.17, 0, 0], R: [-0.17, 0, -0.42] }, heel: { R: 0.75 } },
      { t: 2.2, feet: { R: [-0.17, 0.05, -0.2] }, heel: { R: 0.4 } },
      { t: 2.36, feet: { L: [0.17, 0, 0], R: [-0.17, 0, 0] }, heel: { R: 0.02 } },
    ],
    [
      [0, 0],
      [0.64, 1],
      [0.9, 2],
      [1.7, 3],
      [3.3, 0],
    ],
  ),
  barbell_push_jerk: barbell(
    3.8,
    [
      ...JERK_DIP,
      { t: 0.96, hands: [CLEAN, 1.52, 0.12], elbows: [0.8, -0.3, 0.4] },
      { t: 1.04, heel: 0.02 },
      at(1.16, overhead(CLEAN, 0.74, -0.08, 0.08)),
      at(1.42, overhead(CLEAN, 0.74, -0.08, 0.08)),
      at(1.9, overhead(CLEAN, 0.87, 0, 0)),
      at(2.4, overhead(CLEAN, 0.87, 0, 0)),
      { t: 2.62, hands: [CLEAN, 1.62, 0.15], elbows: [0.8, -0.3, 0.4] },
      { t: 2.85, hips: [0, 0.84, -0.01], hands: [0.25, 1.4, 0.16], elbows: RACK },
      at(3.2, rack(0.87)),
    ],
    [
      [0, 0],
      [0.64, 1],
      [0.92, 2],
      [1.5, 3],
      [2.9, 0],
    ],
  ),
  dumbbell_hang_power_clean: () =>
    act({
      total: 3.2,
      keys: [
        { t: 0, feet: FEET },
        at(0, dbHang),
        at(0.4, dbHang),
        at(0.74, dbTall),
        at(0.9, dbPull),
        { t: 1.02, hands: [0.27, 1.17, 0.21], elbows: [0.93, -0.25, 0.05] },
        at(1.18, dbRack(0.72, -0.12, 0.14)),
        at(1.3, dbRack(0.72, -0.12, 0.14)),
        at(1.7, dbRack(0.87)),
        at(2.1, dbRack(0.87)),
        { t: 2.32, hands: [0.27, 1.2, 0.21], elbows: [0.93, -0.25, 0.05] },
        at(2.54, dbPull, { hips: [0, 0.87, 0], hands: [DB_SIDE, 1.05, 0.2] }),
        {
          t: 2.78,
          hips: [0, 0.85, -0.05],
          lean: 0.2,
          hands: [DB_SIDE, 0.78, 0.1],
          elbows: STRAIGHT,
        },
        ...toes(0.56, 0.78, 1.02),
      ],
      phases: [
        [0, 0],
        [0.45, 1],
        [0.76, 2],
        [1.04, 3],
        [2.4, 0],
      ],
      finish: (pose, { eq }) => {
        pose.headForward = new THREE.Vector3(0, 0, 1);
        holdDumbbells(eq, pose);
      },
    }),
  dumbbell_clean_and_jerk: () =>
    act({
      total: 5,
      keys: [
        { t: 0, feet: FEET },
        at(0, dbHang),
        at(0.35, dbHang),
        at(0.68, dbTall),
        at(0.84, dbPull),
        { t: 0.96, hands: [0.27, 1.17, 0.21], elbows: [0.93, -0.25, 0.05] },
        at(1.12, dbRack(0.72, -0.12, 0.14)),
        at(1.24, dbRack(0.72, -0.12, 0.14)),
        at(1.6, dbRack(0.87)),
        at(2.0, dbRack(0.87)),
        // Second lift: dip, drive, and under.
        at(2.25, dbRack(0.77, -0.02, 0.02), { hands: [0.24, 1.25, 0.225] }),
        at(2.45, dbRack(0.93, 0, 0)),
        { t: 2.6, hands: [0.25, 1.62, 0.1], elbows: [0.75, -0.3, 0.55] },
        at(2.84, dbOverhead(0.76, -0.07, 0.07)),
        at(3.0, dbOverhead(0.76, -0.07, 0.07)),
        at(3.3, dbOverhead(0.87)),
        at(3.65, dbOverhead(0.87)),
        at(4.05, dbRack(0.86)),
        { t: 4.17, hands: [0.27, 1.2, 0.21], elbows: [0.93, -0.25, 0.05] },
        at(4.3, dbPull, { hips: [0, 0.87, 0], hands: [DB_SIDE, 1.05, 0.2] }),
        {
          t: 4.55,
          hips: [0, 0.85, -0.05],
          lean: 0.2,
          hands: [DB_SIDE, 0.78, 0.1],
          elbows: STRAIGHT,
        },
        ...toes(0.5, 0.72, 0.96),
        ...toes(2.3, 2.47, 2.64),
      ],
      phases: [
        [0, 0],
        [1.0, 1],
        [2.02, 2],
        [3.0, 3],
        [4.1, 0],
      ],
      finish: (pose, { eq }) => {
        pose.headForward = new THREE.Vector3(0, 0, 1);
        holdDumbbells(eq, pose);
      },
    }),
  dumbbell_single_arm_power_snatch: () => {
    // From the floor between the feet, up the middle of the body to one locked arm.
    const right = (t: number, body: Station, hand: V3, elbow: V3, left: V3): Key => ({
      t,
      ...body,
      hands: { R: hand, L: left },
      elbows: { R: elbow, L: [0.7, -0.3, -0.6] },
    });
    const low: Station = { hips: [0, 0.5, -0.27], lean: 1.05, turn: 0.12 };
    const top = (hips: number): Station => ({ hips: [0, hips, -0.02], lean: 0.02, turn: 0 });
    const lock: V3 = [-0.85, -0.25, 0.35];
    return act({
      total: 4,
      keys: [
        { t: 0, feet: [0.25, 0, 0] },
        right(0, low, [0.02, 0.2, 0.2], [-0.8, 0.1, -0.5], [0.33, 0.55, 0.08]),
        right(0.35, low, [0.02, 0.2, 0.2], [-0.8, 0.1, -0.5], [0.33, 0.55, 0.08]),
        right(
          0.95,
          { hips: [0, 0.81, -0.14], lean: 0.5, turn: 0.06 },
          [-0.06, 0.7, 0.2],
          [-0.8, 0.1, -0.5],
          [0.36, 0.72, 0.02],
        ),
        right(
          1.2,
          { hips: [0, 0.94, 0.01], lean: -0.03, turn: 0 },
          [-0.17, 1.12, 0.17],
          [-0.88, 0.45, -0.1],
          [0.42, 0.88, 0],
        ),
        right(1.36, top(0.86), [-0.21, 1.48, 0.16], [-0.9, 0, 0.3], [0.52, 1.0, 0]),
        right(1.56, top(0.76), [-0.21, 1.71, 0], lock, [0.58, 1.08, 0.02]),
        right(1.76, top(0.76), [-0.21, 1.71, 0], lock, [0.58, 1.08, 0.02]),
        right(2.2, top(0.87), [-0.21, 1.82, 0], lock, [0.58, 1.18, 0.02]),
        right(2.65, top(0.87), [-0.21, 1.82, 0], lock, [0.58, 1.18, 0.02]),
        right(2.95, top(0.86), [-0.24, 1.4, 0.24], [-0.9, -0.1, 0.3], [0.5, 1.0, 0]),
        right(
          3.25,
          { hips: [0, 0.84, -0.08], lean: 0.25, turn: 0.03 },
          [-0.1, 0.8, 0.27],
          [-0.88, 0.1, -0.4],
          [0.38, 0.8, 0],
        ),
        { t: 3.6, hips: [0, 0.68, -0.24], lean: 0.75, hands: { R: [0.01, 0.45, 0.25] } },
        ...toes(0.95, 1.22, 1.46),
      ],
      phases: [
        [0, 0],
        [0.6, 1],
        [1.28, 2],
        [2.7, 3],
      ],
      finish: (pose, { eq }) => {
        pose.headForward = new THREE.Vector3(0, 0, 1);
        pose.handPostureL = 'neutral';
        eq.dumbbellR.visible = true;
        // Palm toward the body on the way up, handle across the shoulders at the top.
        syncDumbbellToGrip(pose, 'R', eq.dumbbellR, new THREE.Vector3(1, 0, 0));
      },
    });
  },
  kettlebell_dual_clean: () =>
    kettlebells(
      2.6,
      [
        at(0, hike),
        at(0.12, hike),
        { t: 0.34, hips: [0, 0.8, -0.13], lean: 0.5, hands: [0.11, 0.55, 0.12] },
        at(0.52, kbFloat, { hands: [0.15, 0.7, 0.29] }),
        { t: 0.62, hands: [0.21, 0.88, 0.28], elbows: [0.55, -0.6, -0.55] },
        at(0.9, kbRack(0.85, -0.02, 0)),
        at(1.05, kbRack(0.83, -0.03, 0.02)),
        at(1.3, kbRack(0.87)),
        at(1.7, kbRack(0.87)),
        at(2.02, kbFloat, { hips: [0, 0.86, -0.02], hands: [0.2, 0.9, 0.28] }),
        { t: 2.26, hips: [0, 0.82, -0.14], lean: 0.5, hands: [0.11, 0.58, 0.16] },
      ],
      [
        [0.52, 0],
        [0.9, 1],
        [1.7, 1],
        [2.08, 0],
      ],
      [
        [0, 0],
        [0.18, 1],
        [0.58, 2],
        [0.9, 3],
        [1.95, 0],
      ],
    ),
  kettlebell_dual_snatch: () =>
    kettlebells(
      3,
      [
        at(0, hike),
        at(0.12, hike),
        { t: 0.34, hips: [0, 0.8, -0.13], lean: 0.5, hands: [0.11, 0.55, 0.12] },
        at(0.52, kbFloat, { hands: [0.15, 0.72, 0.32] }),
        { t: 0.72, hands: [0.23, 1.2, 0.36], elbows: [0.75, 0.1, -0.5] },
        { t: 0.9, hands: [0.24, 1.55, 0.2], elbows: [0.85, -0.2, 0.3] },
        at(1.12, kbOverhead(0.86)),
        at(1.3, kbOverhead(0.87)),
        at(1.85, kbOverhead(0.87)),
        { t: 2.12, hands: [0.25, 1.5, 0.3], elbows: [0.85, -0.2, 0.3] },
        { t: 2.34, hips: [0, 0.86, -0.03], lean: 0.08, hands: [0.23, 1.02, 0.38] },
        {
          t: 2.6,
          hips: [0, 0.82, -0.14],
          lean: 0.5,
          hands: [0.11, 0.58, 0.18],
          elbows: [0.7, -0.2, -0.2],
        },
      ],
      [
        [0.66, 0],
        [1.06, 1],
        [1.86, 1],
        [2.24, 0],
      ],
      [
        [0, 0],
        [0.18, 1],
        [0.68, 2],
        [1.08, 3],
        [2.1, 0],
      ],
    ),
  kettlebell_dual_thruster: () =>
    kettlebells(
      2.8,
      [
        at(0, kbRack(0.87)),
        at(0.7, kbRack(0.46, -0.24, 0.2)),
        at(0.82, kbRack(0.46, -0.24, 0.2)),
        at(1.24, kbRack(0.86, -0.01, 0)),
        { t: 1.42, hands: [0.23, 1.55, 0.13], elbows: [0.8, -0.4, 0.4] },
        at(1.66, kbOverhead(0.878)),
        at(2.05, kbOverhead(0.878)),
        { t: 2.35, hands: [0.22, 1.5, 0.17], elbows: [0.8, -0.5, 0.3] },
        at(2.64, kbRack(0.86)),
        { t: 1.2, heel: 0.02 },
        { t: 1.4, heel: 0.25 },
        { t: 1.62, heel: 0.02 },
      ],
      1,
      [
        [0, 0],
        [0.82, 1],
        [1.5, 2],
        [2.1, 3],
      ],
    ),
  sandbag_clean_to_shoulder: sandbagToShoulder,
};
