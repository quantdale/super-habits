import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { positionBandBetween, type ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import { clampPoseArms } from '@/reboot/workout/studio3d/animations/builders/common';
import {
  SIDES,
  act,
  mirrored,
  path,
  shifted,
  type Key,
  type V3,
} from '@/reboot/workout/studio3d/animations/builders/athletic/acts';
import {
  runningLane,
  showLane,
} from '@/reboot/workout/studio3d/animations/builders/athletic/floor';
import { every } from '@/reboot/workout/studio3d/animations/builders/athletic/ladderDrills';
import { Legs } from '@/reboot/workout/studio3d/animations/builders/athletic/legs';
import { drill } from '@/reboot/workout/studio3d/animations/builders/athletic/sprintDrills';

/** The push poles stand this far behind the middle of the sled and this far apart. */
const POLES = { back: 0.34, half: 0.26 };
const DOWN = new THREE.Vector3(0, -1, 0);

const placeSled = (eq: EquipmentSet, x: number, z: number, yaw = 0) => {
  const { root } = eq.use('prowlerSled');
  root.position.set(x, 0, z);
  root.rotation.y = yaw;
};
/** Fists round the upright poles. */
const holdPoles = (pose: RigPose, height: number, z: number) => {
  for (const [side, s] of [
    ['L', 1],
    ['R', -1],
  ] as const) {
    pose[`hand${side}`].set(s * POLES.half, height, z);
    pose[`elbowPole${side}`].set(s * 0.5, -0.8, -0.3).normalize();
    pose[`handPosture${side}`] = 'grip';
    pose[`handGripAxis${side}`] = DOWN.clone().multiplyScalar(s);
  }
};
/** Strap from one hand, through a sag when it is slack, to the other. */
const strap = (
  eq: EquipmentSet,
  a: THREE.Vector3,
  b: THREE.Vector3,
  sled: readonly THREE.Vector3[],
  slack = 0,
) => {
  const sag = (from: THREE.Vector3, to: THREE.Vector3) => {
    const middle = from.clone().lerp(to, 0.5);
    middle.y = Math.max(0.03, middle.y - slack);
    return middle;
  };
  const [near, far = near] = sled;
  positionBandBetween(eq.use('resistanceBand'), [
    a,
    sag(a, near),
    near,
    ...(far === near ? [] : [far]),
    sag(far, b),
    b,
  ]);
};

/** How far the figure stands behind the middle of the picture. */
const AWAY = -0.65;
const push =
  (grip: number, ahead: number) =>
  (pose: RigPose, { eq }: { eq: EquipmentSet }) => {
    const z = AWAY + ahead;
    placeSled(eq, 0, z + POLES.back);
    holdPoles(pose, grip, z);
    pose.headForward = new THREE.Vector3(0, -0.45, 0.9).normalize();
    clampPoseArms(pose);
  };

const lateralDrag = () => {
  const legs = new Legs();
  const low = { swing: 0.62, lift: 0.06, rise: 0 };
  // The right foot crosses in front of the left, then the left steps out wide again.
  legs.hang(0.42, 'R', [0.13, 0.08, 0.12], 0.32);
  legs.foot(0.8, 'R', 0.26, 0.21, { ...low, swing: 0.36 });
  legs.foot(1.6, 'L', 0.72, 0, low);
  return legs.run(1.6, {
    travel: [0.56, 0],
    offset: [0.4, 0],
    height: 0.82,
    smooth: 0.7,
    lean: 0.08,
    sideLean: 0.22,
    hipTurn: [
      [0.1, 0],
      [0.85, 0.5],
    ],
    kneesOut: 0.02,
    drive: 0,
    props: runningLane(0.56, true),
    phases: [
      [0, 0],
      [0.25, 1],
      [0.85, 2],
      [1.4, 3],
    ],
    finish: (pose, { eq }) => {
      placeSled(eq, -0.85, 0, Math.PI / 2);
      const hip = pose.pelvis;
      pose.handR.set(hip.x - 0.36, 0.83, hip.z + 0.16);
      pose.handL.set(hip.x - 0.12, 0.84, hip.z + 0.25);
      pose.elbowPoleR.set(-0.5, -0.3, -0.8).normalize();
      pose.elbowPoleL.set(0.8, -0.4, -0.4).normalize();
      pose.headForward = new THREE.Vector3(0.6, 0, 0.8);
      clampPoseArms(pose);
      strap(eq, pose.handL, pose.handR, [
        new THREE.Vector3(-0.4, 0.05, 0.26),
        new THREE.Vector3(-0.4, 0.05, -0.26),
      ]);
    },
  });
};

/** Punches the sled away, then takes one long step up to it. */
const chestPress = (): ExerciseEvaluator => {
  const gap = 0.65;
  const time = 1.9;
  const grip = 0.94;
  const rep: Key[] = [
    {
      t: 0,
      hips: [0, 0.76, -0.1],
      lean: 0.34,
      hands: [POLES.half, grip, 0.4],
      elbows: [0.75, -0.55, -0.4],
      feet: { L: [0.12, 0, 0.15], R: [-0.12, 0, -0.5] },
      heel: { L: 0, R: 0.45 },
    },
    { t: 0.42, hips: [0, 0.72, -0.17], lean: 0.32, hands: [POLES.half, grip, 0.4] },
    {
      t: 0.66,
      hips: [0, 0.78, 0.12],
      lean: 0.5,
      hands: [POLES.half, grip, 0.76],
      feet: { R: [-0.12, 0, -0.5] },
      heel: { L: 0, R: 0.95 },
    },
    { t: 0.86, hands: [0.24, 1.02, 0.78] },
    { t: 1.15, hips: [0, 0.8, 0.3], lean: 0.3, arms: [0.55, 1.3, 0.3], heel: { L: 0.25 } },
    { t: 1.1, feet: { R: [-0.13, 0.09, 0.2] }, heel: { R: 0.4 } },
    { t: 1.45, feet: { R: [-0.12, 0, gap + 0.15], L: [0.12, 0, 0.15] }, heel: { R: 0 } },
    { t: 1.62, hands: [POLES.half, grip, gap + 0.4] },
  ];
  const rest: [number, V3][] = [
    [0, [0, 0, 0.4]],
    [0.42, [0, 0, 0.4]],
    [0.66, [0, 0, 0.76]],
    [0.9, [0, 0, gap + 0.27]],
    [1.3, [0, 0, gap + 0.4]],
  ];
  const sled = path(
    [...rest, ...rest.map(([t, [, , z]]) => [t + time, [0, 0, z + gap]] as const)],
    2 * time,
    [0, 0, 2 * gap],
  )!;
  return act({
    total: 2 * time,
    travel: [0, 0, 2 * gap],
    center: [0, 0.3],
    keys: [...rep, ...shifted(mirrored(rep), time, [0, 0, gap])],
    phases: every(time, 2 * time, [
      [0, 0],
      [0.42, 1],
      [0.52, 2],
      [0.92, 3],
      [1.62, 0],
    ]),
    props: ({ eq, t }) => showLane(eq, false, (-2 * gap * t) / (2 * time), 2 * gap),
    finish: (pose, { t, eq, view }) => {
      const pole = view([0, 0, sled(t).z]).z;
      placeSled(eq, 0, pole + POLES.back);
      for (const [side, s] of [
        ['L', 1],
        ['R', -1],
      ] as const) {
        pose[`handGripAxis${side}`] = DOWN.clone().multiplyScalar(s);
      }
      pose.headForward = new THREE.Vector3(0, -0.15, 1).normalize();
    },
  });
};

/**
 * Rows the sled in from a low base, then walks backward until the straps are tight again. With
 * `oneArm` a single strap runs to the right hand and the left arm balances beside the hip.
 */
const rowAndBack = (oneArm = false): ExerciseEvaluator => {
  const gap = 0.78;
  const total = 3.4;
  const reach: V3 = [0.2, 0.98, 0.5];
  const grips = ([x, y, z]: V3, hip: number): Key['hands'] =>
    oneArm ? { R: [-x, y, z], L: [0.36, 0.84, hip + 0.16] } : [x, y, z];
  const step = (t: number, side: 'L' | 'R', from: number, to: number): Key[] => {
    const x = side === 'L' ? 0.17 : -0.17;
    return [
      { t: t - 0.34, feet: { [side]: [x, 0, from] }, heel: { [side]: 0.05 } },
      { t: t - 0.16, feet: { [side]: [x, 0.07, (from + to) / 2] }, heel: { [side]: 0.35 } },
      { t, feet: { [side]: [x, 0, to] }, heel: { [side]: 0.3 } },
      { t: t + 0.12, heel: { [side]: 0.03 } },
    ];
  };
  const sled = path(
    [
      [0, [0, 0, 1.5 - gap]],
      [0.25, [0, 0, 1.5 - gap]],
      [2.85, [0, 0, 1.5 - gap]],
      [3.05, [0, 0, 1.5 - gap - 0.3]],
      [3.36, [0, 0, 1.5 - 2 * gap + 0.02]],
    ],
    total,
    [0, 0, -gap],
  )!;
  return act({
    total,
    travel: [0, 0, -gap],
    center: [0, 0.3],
    kneesOut: 0.35,
    keys: [
      // Just rowed: sitting low, hands at the ribs.
      {
        t: 0,
        hips: [0, 0.68, -0.16],
        lean: 0.22,
        hands: grips([0.2, 0.92, 0.12], -0.16),
        elbows: [0.5, -0.35, -0.8],
      },
      { t: 0.3, hips: [0, 0.76, -0.2], lean: 0.18, hands: grips([0.2, 0.95, 0.2], -0.2) },
      ...step(0.62, 'L', 0, -0.4),
      ...step(1.06, 'R', 0, -0.62),
      ...step(1.5, 'L', -0.4, -gap),
      ...step(1.86, 'R', -0.62, -gap),
      { t: 1.1, hips: [0, 0.8, -0.55], lean: 0.12 },
      {
        t: 1.9,
        hips: [0, 0.78, -gap - 0.12],
        lean: 0.14,
        hands: grips([0.2, 0.98, 0.46 - gap], -gap - 0.12),
      },
      {
        t: 2.4,
        hips: [0, 0.66, -gap - 0.22],
        lean: 0.36,
        hands: grips([reach[0], 0.95, 0.44 - gap], -gap - 0.22),
      },
      {
        t: 2.8,
        hips: [0, 0.66, -gap - 0.22],
        lean: 0.36,
        hands: grips([reach[0], 0.95, 0.44 - gap], -gap - 0.22),
      },
      {
        t: 3.12,
        hips: [0, 0.68, -gap - 0.17],
        lean: 0.2,
        hands: grips([0.2, 0.92, 0.1 - gap], -gap - 0.17),
      },
    ],
    phases: [
      [0, 3],
      [0.5, 0],
      [1.95, 1],
      [2.8, 2],
      [3.25, 3],
    ],
    props: ({ eq, t }) => showLane(eq, false, (gap * t) / total, gap),
    finish: (pose, { t, eq, view }) => {
      const z = view([0, 0, sled(t).z]).z;
      placeSled(eq, 0, z + 0.46);
      const ends = SIDES.map((side) => pose[`hand${side}`]);
      const length = z - ends[1].z;
      const full = 1.06;
      if (oneArm) {
        const end = new THREE.Vector3(-0.05, 0.09, z);
        const middle = ends[1].clone().lerp(end, 0.5);
        middle.y = Math.max(0.03, middle.y - Math.max(0, full - length) * 0.6);
        positionBandBetween(eq.use('resistanceBand'), [ends[1], middle, end]);
        pose.headForward = new THREE.Vector3(0, -0.25, 1).normalize();
        return;
      }
      strap(
        eq,
        ends[0],
        ends[1],
        [new THREE.Vector3(0.2, 0.09, z), new THREE.Vector3(-0.2, 0.09, z)],
        Math.max(0, full - length) * 0.6,
      );
      pose.headForward = new THREE.Vector3(0, -0.25, 1).normalize();
    },
  });
};

export const SLED_DRILLS: Record<string, () => ExerciseEvaluator> = {
  // Low and fast: arms and trunk in one line, close to the ground.
  low_handle_prowler_sled_sprint: drill(
    {
      time: 0.36,
      contact: 0.26,
      length: 0.5,
      width: 0.1,
      through: [[0.26, [0.1, 0.2, 0.14]]],
    },
    {
      offset: [0, AWAY],
      height: 0.66,
      hipShift: 0.36,
      lean: 1.1,
      ball: 0.5,
      drive: 0,
      phases: [
        [0, 0],
        [0.06, 1],
        [0.24, 2],
        [0.42, 3],
        [0.62, 2],
      ],
      finish: push(0.42, 1.08),
    },
  ),
  // Upright, long grinding steps against a heavy load.
  high_handle_heavy_sled_push: drill(
    {
      time: 0.75,
      contact: 0.85,
      length: 0.42,
      width: 0.11,
      through: [[0.36, [0.11, 0.16, 0.16]]],
    },
    {
      offset: [0, AWAY],
      height: 0.76,
      hipShift: 0.24,
      lean: 0.62,
      ball: 0.25,
      drive: 0,
      phases: [
        [0, 0],
        [0.12, 1],
        [0.55, 2],
        [0.87, 3],
        [1.3, 2],
      ],
      finish: push(0.86, 0.9),
    },
  ),
  // The sled follows on a belt while the arms run freely.
  sled_harness_forward_sprint: drill(
    {
      time: 0.36,
      contact: 0.2,
      length: 0.72,
      rise: 0.02,
      through: [
        [0.16, [0.08, 0.34, -0.24]],
        [0.36, [0.08, 0.34, 0.22]],
      ],
    },
    {
      offset: [0, 0.5],
      height: 0.82,
      hipShift: 0.22,
      lean: 0.52,
      ball: 0.45,
      drive: 0,
      phases: every(0.36, 0.72, [
        [0, 1],
        [0.12, 2],
        [0.24, 3],
        [0.31, 0],
      ]),
      finish: (pose, { eq }) => {
        placeSled(eq, 0, -1.02);
        const { x, y, z } = pose.pelvis;
        const [a, b] = [0.13, -0.13].map((w) => new THREE.Vector3(x + w, y + 0.1, z - 0.1));
        strap(eq, a, b, [
          new THREE.Vector3(0.24, 0.05, -0.56),
          new THREE.Vector3(-0.24, 0.05, -0.56),
        ]);
      },
    },
  ),
  lateral_crossover_sled_drag: lateralDrag,
  reverse_sled_quad_drag: drill(
    {
      time: 0.7,
      contact: 0.8,
      length: -0.36,
      width: 0.12,
      through: [[0.3, [0.12, 0.12, -0.1]]],
    },
    {
      offset: [0, -0.35],
      height: 0.72,
      hipShift: -0.3,
      lean: -0.12,
      ball: 0.05,
      drive: 0,
      props: ({ eq, cycle01 }) => showLane(eq, false, 0.72 * cycle01, 0.72),
      phases: every(0.7, 1.4, [
        [0, 1],
        [0.16, 2],
        [0.4, 3],
        [0.6, 0],
      ]),
      finish: (pose, { eq }) => {
        placeSled(eq, 0, 1.05);
        const { z } = pose.pelvis;
        for (const [side, s] of [
          ['L', 1],
          ['R', -1],
        ] as const) {
          pose[`hand${side}`].set(s * 0.21, 0.87, z + 0.38);
          pose[`elbowPole${side}`].set(s * 0.4, -0.9, -0.2).normalize();
        }
        clampPoseArms(pose);
        strap(eq, pose.handL, pose.handR, [
          new THREE.Vector3(0.24, 0.05, 0.59),
          new THREE.Vector3(-0.24, 0.05, 0.59),
        ]);
      },
    },
  ),
  sled_chest_press_push: chestPress,
  sled_row_and_backpedal: () => rowAndBack(),
  sled_one_arm_row_walk: () => rowAndBack(true),
};
