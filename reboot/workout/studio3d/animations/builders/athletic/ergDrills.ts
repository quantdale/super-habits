import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  positionBarBetween,
  positionSkiErgCables,
  updateLinePoints,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import { clampPoseArms } from '@/reboot/workout/studio3d/animations/builders/common';
import {
  SIDES,
  act,
  curve,
  trunkFrom,
  type Key,
} from '@/reboot/workout/studio3d/animations/builders/athletic/acts';
import type { FrameInfo } from '@/reboot/workout/studio3d/animations/builders/athletic/footwork';
import { every } from '@/reboot/workout/studio3d/animations/builders/athletic/ladderDrills';
import { drill } from '@/reboot/workout/studio3d/animations/builders/athletic/sprintDrills';

const mod = (v: number, n: number) => ((v % n) + n) % n;
const TAU = Math.PI * 2;
const ACROSS = new THREE.Vector3(1, 0, 0);
type Label = 0 | 1 | 2 | 3;
type Turns = readonly (readonly [from: number, label: Label])[];
const labelAt = (cycle: number, turns: Turns) => {
  let label = turns[turns.length - 1][1];
  for (const [from, l] of turns) if (cycle >= from) label = l;
  return label;
};

// ---------------------------------------------------------------------------
// Treadmill
// ---------------------------------------------------------------------------

const BELT = 0.114;
/** The belt has four stripes, so a loop must cover a multiple of this. */
const STRIPE = 0.38;
const LEFT_PLANTED = 0.5;

/** Puts a runner on the belt, which moves back exactly as fast as the planted foot. */
const onBelt = (distance: number, incline = 0) => ({
  props: ({ eq, cycle01 }: FrameInfo) => {
    eq.treadmill.visible = true;
    eq.treadmill.rotation.x = -Math.atan(incline);
    eq.treadmill.position.y = incline * 0.8;
    eq.treadmillStripes.forEach((stripe, i) => {
      stripe.position.z =
        mod(-0.6 + i * STRIPE - mod(cycle01, 1) * distance, 4 * STRIPE) - 2 * STRIPE + 0.04;
    });
  },
  finish: (pose: RigPose) => {
    const base = BELT + incline * 0.8 + (incline ? 0.026 : 0.012);
    for (const p of [pose.pelvis, pose.ribcage, pose.head, pose.handL, pose.handR]) p.y += base;
    for (const side of SIDES) {
      const foot = pose[`foot${side}`];
      foot.y += base + incline * foot.z;
      const toe = pose[`footForward${side}`]!;
      // Uphill the foot in front lands flat on the slope.
      const flat = incline ? THREE.MathUtils.smoothstep(foot.z, 0.05, 0.25) : 0;
      toe.y = incline + toe.y * (1 - flat);
      toe.normalize();
    }
  },
});

// ---------------------------------------------------------------------------
// Bikes
// ---------------------------------------------------------------------------

const CRANK = 0.17;
/** Foot on a pedal: at cycle 0 the left one is level in front, then pushes down. */
const pedal = (cycle: number, side: 'L' | 'R', y: number, z: number) => {
  const a = -cycle * TAU + (side === 'L' ? 0 : Math.PI);
  return new THREE.Vector3(
    side === 'L' ? 0.14 : -0.14,
    y + Math.sin(a) * CRANK,
    z + Math.cos(a) * CRANK,
  );
};
const pedalling = (
  pose: RigPose,
  pedals: Record<'L' | 'R', THREE.Group>,
  cycle: number,
  y: number,
  z: number,
  ankle: number,
) => {
  for (const side of SIDES) {
    pose[`foot${side}`].copy(pedal(cycle, side, y, z));
    pose[`kneePole${side}`].set(side === 'L' ? 0.08 : -0.08, 0.6, 0.8).normalize();
    // Toes drop as the foot comes up behind.
    const a = -cycle * TAU + (side === 'L' ? 0 : Math.PI);
    const drop = ankle * (0.5 - 0.5 * Math.cos(a));
    pose[`footForward${side}`] = new THREE.Vector3(0, -drop, 1).normalize();
    pedals[side].rotation.x = -cycle * TAU + Math.atan(drop);
  }
};

type Spin = { hips: THREE.Vector3; lean: number; sway: number; ankle: number; labels: Turns };
const stationary =
  ({ hips, lean, sway, ankle, labels }: Spin): ExerciseEvaluator =>
  ({ cycle01, eq }) => {
    const cycle = mod(cycle01, 1);
    const turn = cycle * TAU;
    eq.bike.visible = true;
    eq.bikeWheel.rotation.x = 2 * turn;
    eq.bikeCranks.rotation.x = turn;
    // Leaning over the pushing leg.
    const over = Math.cos(turn - 0.3) * sway;
    const pose = trunkFrom(hips.clone().add(new THREE.Vector3(over * 0.6, 0, 0)), {
      lean,
      side: over,
      yaw: 0,
      turn: 0,
      hipTurn: 0,
    });
    pedalling(pose, { L: eq.bikePedalL, R: eq.bikePedalR }, cycle, 0.326, 0.06, ankle);
    pose.handL.set(0.22, 1.02, 0.36);
    pose.handR.set(-0.22, 1.02, 0.36);
    pose.handGripAxisL = pose.handGripAxisR = ACROSS;
    pose.elbowPoleL.set(0.45, -0.7, -0.5).normalize();
    pose.elbowPoleR.set(-0.45, -0.7, -0.5).normalize();
    pose.headForward = new THREE.Vector3(0, -0.1, 1).normalize();
    clampPoseArms(pose);
    return { pose, phaseIndex: labelAt(cycle, labels), contraction01: 0.85, cycle01 };
  };

type Fan = { legs: boolean; swing: number; lean: number; twist: number; labels: Turns };
const airBike =
  ({ legs, swing, lean, twist, labels }: Fan): ExerciseEvaluator =>
  ({ cycle01, eq }) => {
    const cycle = mod(cycle01, 1);
    const turn = cycle * TAU;
    const bike = eq.use('assaultBike');
    bike.fan.rotation.x = 3 * turn;
    if (legs) bike.cranks.rotation.x = turn;
    bike.footPegs.visible = !legs;
    // Left handle all the way out at cycle .25 and all the way in at .75.
    const reach = Math.sin(turn);
    const pose = trunkFrom(new THREE.Vector3(0, 0.882, -0.27), {
      lean,
      side: 0,
      yaw: 0,
      turn: -reach * twist,
      hipTurn: 0,
    });
    for (const [side, s] of [
      ['L', 1],
      ['R', -1],
    ] as const) {
      const angle = s * reach * swing;
      bike[`arm${side}`].rotation.x = angle;
      const grip = new THREE.Vector3(0, 0.7, -0.14).applyAxisAngle(ACROSS, angle);
      pose[`hand${side}`].set(s * 0.25, 0.44 + grip.y, 0.44 + grip.z);
      pose[`handGripAxis${side}`] = new THREE.Vector3(0, -s, 0);
      pose[`elbowPole${side}`].set(s * 0.45, -0.6, -0.66).normalize();
      if (!legs) {
        pose[`foot${side}`].set(s * 0.17, 0.39, 0.33);
        pose[`footForward${side}`] = new THREE.Vector3(0, 0.45, 0.9).normalize();
        pose[`kneePole${side}`].set(s * 0.1, 0.8, 0.6).normalize();
      }
    }
    if (legs) pedalling(pose, { L: bike.pedalL, R: bike.pedalR }, cycle, 0.326, 0.04, 0.3);
    pose.headForward = new THREE.Vector3(0, -0.1, 1).normalize();
    clampPoseArms(pose);
    return { pose, phaseIndex: labelAt(cycle, labels), contraction01: 0.85, cycle01 };
  };

// ---------------------------------------------------------------------------
// Rower
// ---------------------------------------------------------------------------

type Stroke = {
  total: number;
  /** Seconds: legs finished, body swung, handle at the ribs, then the way back in reverse. */
  legs: number;
  swing: number;
  pull: number;
  hold: number;
  away: number;
  over: number;
  slide: number;
  /** Trunk lean at the catch and at the finish. */
  reach: number;
  back: number;
  labels: Turns;
};
/** Legs, then body, then arms; and back out in the opposite order. */
const row = (s: Stroke): ExerciseEvaluator => {
  const legs = curve(
    [
      [0, 0],
      [s.legs, 1],
      [s.over, 1],
      [s.slide, 0],
    ],
    s.total,
  );
  const body = curve(
    [
      [s.legs * 0.55, 0],
      [s.swing, 1],
      [s.away, 1],
      [s.over + 0.12, 0],
    ],
    s.total,
  );
  const arms = curve(
    [
      [s.legs * 0.85, 0],
      [s.pull, 1],
      [s.hold, 1],
      [s.away + 0.05, 0],
    ],
    s.total,
  );
  return ({ cycle01, eq }) => {
    const cycle = mod(cycle01, 1);
    const t = cycle * s.total;
    eq.rower.visible = true;
    const seat = 0.18 - legs(t) * 0.4;
    const pose = trunkFrom(new THREE.Vector3(0, 0.44, seat), {
      lean: THREE.MathUtils.lerp(s.reach, s.back, body(t)),
      side: 0,
      yaw: 0,
      turn: 0,
      hipTurn: 0,
    });
    const pulled = arms(t);
    for (const [side, w] of [
      ['L', 1],
      ['R', -1],
    ] as const) {
      pose[`hand${side}`].set(w * 0.16, 0.77 + pulled * 0.04, pose.ribcage.z + 0.5 - pulled * 0.31);
      pose[`foot${side}`].set(w * 0.16, 0.32, 0.57);
      pose[`footForward${side}`] = new THREE.Vector3(0, 0.78, 0.62).normalize();
      pose[`elbowPole${side}`].set(w * 0.35, -0.2, -0.9).normalize();
      pose[`kneePole${side}`].set(w * 0.26, 0.88, 0.38).normalize();
      pose[`handGripAxis${side}`] = ACROSS;
    }
    pose.headForward = new THREE.Vector3(0, 0, 1);
    clampPoseArms(pose);
    eq.rowerSeat.position.z = seat;
    positionBarBetween(eq.rowerHandle, pose.handR, pose.handL);
    updateLinePoints(eq.rowerChain, [
      new THREE.Vector3(0, 0.56, 0.72),
      new THREE.Vector3(0, pose.handL.y, pose.handL.z + 0.02),
    ]);
    return { pose, phaseIndex: labelAt(cycle, s.labels), contraction01: legs(t), cycle01 };
  };
};

// ---------------------------------------------------------------------------
// Ski ergometer
// ---------------------------------------------------------------------------

const DECK = 0.048;
const STANCE: Key['feet'] = [0.15, DECK, -0.12];
const OUT: Key['elbows'] = [0.85, -0.18, -0.49];
const holdHandles = (pose: RigPose, { eq }: { eq: EquipmentSet }) => {
  const ski = eq.use('skiErg');
  positionSkiErgCables(ski, pose.handL, pose.handR);
  // Held like ski poles: the handle stands square to the forearm.
  for (const [side, s] of [
    ['L', 1],
    ['R', -1],
  ] as const) {
    const { elbow, hand } = solveArm(pose, side);
    const along = hand.clone().sub(elbow);
    const axis = new THREE.Vector3().crossVectors(along, ACROSS).normalize();
    ski[`handle${side}`].quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
    pose[`handGripAxis${side}`] = axis.multiplyScalar(-s);
  }
};

const doublePole = () =>
  act({
    total: 1.5,
    keys: [
      // Tall on the toes, arms long; then the trunk folds over and the legs give.
      { t: 0, hips: [0, 0.93, -0.16], lean: 0.1, round: 0, hands: [0.23, 1.78, 0.16] },
      { t: 0.02, elbows: OUT, feet: STANCE, heel: 0.55 },
      { t: 0.25, lean: 0.5, round: 0.03, hands: [0.27, 1.32, 0.3] },
      { t: 0.32, feet: STANCE, heel: 0.05 },
      { t: 0.42, hips: [0, 0.74, -0.34], lean: 0.88, round: 0.06, hands: [0.33, 0.84, 0.2] },
      { t: 0.6, hips: [0, 0.67, -0.4], lean: 0.98, round: 0.06, hands: [0.36, 0.66, -0.24] },
      { t: 0.68, hips: [0, 0.67, -0.4], lean: 0.98, hands: [0.36, 0.66, -0.25], heel: 0.03 },
      { t: 0.92, hips: [0, 0.76, -0.32], lean: 0.6, hands: [0.33, 0.94, 0.22] },
      { t: 1.18, hips: [0, 0.87, -0.2], lean: 0.2, round: 0, hands: [0.27, 1.45, 0.3], heel: 0.2 },
      { t: 1.42, hips: [0, 0.93, -0.16], lean: 0.1, hands: [0.23, 1.78, 0.16], heel: 0.55 },
    ],
    phases: [
      [0, 0],
      [0.12, 1],
      [0.3, 2],
      [0.5, 3],
      [1.1, 0],
    ],
    props: ({ eq }) => void eq.use('skiErg'),
    finish: holdHandles,
  });

const diagonalPull = (splitStance = false) => {
  const half = 0.55;
  const total = 2 * half;
  const arm = (side: 'L' | 'R', from: number): Key[] => {
    const s = side === 'L' ? 1 : -1;
    const at = (t: number, x: number, y: number, z: number): Key => ({
      t: mod(from + t, total),
      hands: { [side]: [s * x, y, z] },
    });
    return [
      at(0, 0.23, splitStance ? 1.6 : 1.68, 0.2),
      at(0.18, 0.28, splitStance ? 1.24 : 1.3, 0.3),
      at(0.34, 0.29, splitStance ? 0.86 : 0.9, 0.1),
      at(half, 0.29, splitStance ? 0.68 : 0.72, -0.28),
      at(0.76, 0.29, splitStance ? 0.94 : 0.98, 0.12),
      at(0.94, 0.28, splitStance ? 1.34 : 1.4, 0.3),
    ];
  };
  const feet: Key['feet'] = splitStance
    ? { L: [0.16, DECK + 0.008, 0.14], R: [-0.16, DECK + 0.008, -0.44] }
    : STANCE;
  const heel: Key['heel'] | undefined = splitStance ? { L: 0.02, R: 0.58 } : undefined;
  const hipY = splitStance ? 0.76 : 0.83;
  return act({
    total,
    keys: [
      { t: 0, hips: [0.02, hipY, -0.22], lean: 0.26, turn: -0.3, elbows: OUT, feet, heel },
      { t: half, hips: [-0.02, hipY, -0.22], lean: 0.26, turn: 0.3 },
      ...arm('L', 0),
      ...arm('R', half),
    ],
    phases: [
      [0, 0],
      [0.32, 1],
      [half, 2],
      [half + 0.32, 3],
    ],
    props: ({ eq }) => void eq.use('skiErg'),
    finish: holdHandles,
  });
};

export const ERG_DRILLS: Record<string, () => ExerciseEvaluator> = {
  treadmill_sprint_intervals: drill(
    {
      time: 0.3,
      contact: 0.13,
      length: 0.76,
      rise: 0.05,
      through: [
        [0.14, [0.08, 0.42, -0.26]],
        [0.33, [0.08, 0.44, 0.2]],
      ],
    },
    {
      lean: 0.14,
      armGain: 1.1,
      drive: 0,
      phases: every(0.3, 0.6, [
        [0, 1],
        [0.08, 2],
        [0.14, 3],
        [0.22, 0],
      ]),
      ...onBelt(1.52),
    },
  ),
  treadmill_recovery_jog: drill(
    {
      time: 0.35,
      contact: 0.24,
      length: 0.38,
      rise: 0.025,
      width: 0.08,
      through: [
        [0.18, [0.09, 0.2, -0.24]],
        [0.34, [0.09, 0.13, 0.1]],
      ],
    },
    {
      lean: 0.06,
      height: 0.865,
      land: 0.03,
      armGain: 0.55,
      drive: 0,
      phases: every(0.35, 0.7, [
        [0, 0],
        [0.08, 1],
        [0.18, 2],
        [0.25, 3],
      ]),
      ...onBelt(0.76),
    },
  ),
  treadmill_hill_walk_intervals: drill(
    {
      time: LEFT_PLANTED,
      contact: 0.62,
      length: 0.57,
      width: 0.09,
      through: [[0.2, [0.1, 0.09, 0.02]]],
    },
    {
      lean: 0.2,
      height: 0.835,
      smooth: 0.6,
      ball: 0,
      armGain: 0.7,
      drive: 0,
      phases: every(0.5, 1, [
        [0, 0],
        [0.14, 1],
        [0.3, 2],
        [0.4, 3],
      ]),
      ...onBelt(1.14, 0.15),
    },
  ),
  // In the saddle, legs whirling under a still trunk.
  stationary_bike_tabata_sprint: () =>
    stationary({
      hips: new THREE.Vector3(0, 0.862, -0.26),
      lean: 0.72,
      sway: 0,
      ankle: 0.35,
      labels: [
        [0, 0],
        [0.17, 1],
        [0.36, 2],
        [0.64, 3],
        [0.86, 0],
      ],
    }),
  // Out of the saddle, weight over the pushing leg.
  stationary_bike_standing_climb: () =>
    stationary({
      hips: new THREE.Vector3(0, 0.96, -0.12),
      lean: 0.62,
      sway: 0.07,
      ankle: 0.45,
      labels: [
        [0, 0],
        [0.1, 1],
        [0.3, 2],
        [0.6, 3],
        [0.8, 0],
      ],
    }),
  assault_bike_max_watt_sprint: () =>
    airBike({
      legs: true,
      swing: 0.34,
      lean: 0.62,
      twist: 0.22,
      labels: [
        [0, 0],
        [0.15, 1],
        [0.4, 2],
        [0.65, 3],
        [0.85, 0],
      ],
    }),
  assault_bike_arms_only_drive: () =>
    airBike({
      legs: false,
      swing: 0.3,
      lean: 0.42,
      twist: 0.28,
      // While the left arm pushes, the right one pulls.
      labels: [
        [0, 0],
        [0.12, 1],
        [0.3, 2],
        [0.55, 3],
        [0.76, 0],
      ],
    }),
  rowing_machine_500m_pace_drive: () =>
    row({
      total: 2.1,
      legs: 0.5,
      swing: 0.66,
      pull: 0.8,
      hold: 0.86,
      away: 1.12,
      over: 1.35,
      slide: 2.0,
      reach: 0.32,
      back: -0.22,
      labels: [
        [0, 0],
        [0.06, 1],
        [0.24, 2],
        [0.46, 3],
        [0.95, 0],
      ],
    }),
  rowing_machine_power_10_strokes: () =>
    row({
      total: 3.2,
      legs: 0.36,
      swing: 0.5,
      pull: 0.62,
      hold: 0.95,
      away: 1.35,
      over: 1.75,
      slide: 2.95,
      reach: 0.42,
      back: -0.36,
      labels: [
        [0, 0],
        [0.03, 1],
        [0.13, 2],
        [0.32, 3],
        [0.92, 0],
      ],
    }),
  ski_erg_double_poling_sprint: doublePole,
  ski_erg_alternating_arm_pull: () => diagonalPull(false),
  ski_erg_split_stance_pull: () => diagonalPull(true),
};
