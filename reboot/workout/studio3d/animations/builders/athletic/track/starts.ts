import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import { clampPoseArms, showTurfTrack } from '@/reboot/workout/studio3d/animations/builders/common';
import {
  act,
  mirrored,
  type Key,
} from '@/reboot/workout/studio3d/animations/builders/athletic/acts';
import { Course } from '@/reboot/workout/studio3d/animations/builders/athletic/course';
import { runningLane } from '@/reboot/workout/studio3d/animations/builders/athletic/floor';
import { Legs, type Place } from '@/reboot/workout/studio3d/animations/builders/athletic/legs';
import { every } from '@/reboot/workout/studio3d/animations/builders/athletic/ladderDrills';
import { drill } from '@/reboot/workout/studio3d/animations/builders/athletic/sprintDrills';
import {
  hold,
  openFloor,
  placeLeftWall,
  rotatePoseY,
  type Label,
  type Phases,
  type TrackDrill,
  type TrackDrills,
} from '@/reboot/workout/studio3d/animations/builders/athletic/track/scene';

/** Wall sprint posture drills, track block/3-point/falling/prone starts, cycling dryland & ACFT shuttles. */

const WALL = 1.4;
const WALL_CENTER = 0.66;
const WALL_KNEE: Place = [0.09, 0.41, 0.04];
const other = (s: Side): Side => (s === 'L' ? 'R' : 'L');

const wallProps = ({ eq }: { eq: EquipmentSet }) => {
  openFloor(eq);
  placeLeftWall(eq, -(WALL - WALL_CENTER));
};

const wallFinish = (pose: RigPose) => {
  for (const [hand, pole, s] of [
    [pose.handL, pose.elbowPoleL, 1],
    [pose.handR, pose.elbowPoleR, -1],
  ] as const) {
    hand.set(s * 0.19, 1.12, WALL - WALL_CENTER - 0.045);
    pole.set(s * 0.6, -0.7, -0.1).normalize();
  }
  pose.handPostureL = 'flat';
  pose.handPostureR = 'flat';
  pose.headForward = new THREE.Vector3(0, -0.2, 1).normalize();
  rotatePoseY(pose, -Math.PI / 2);
};

const wallRun = (legs: Legs, seconds: number, phases: Phases, lean = 0.62): TrackDrill => ({
  seconds,
  make: () =>
    legs.run(seconds, {
      center: [0, WALL_CENTER],
      height: 0.8,
      hipShift: 0.55,
      lean,
      ball: 0.45,
      drive: 0,
      phases,
      props: wallProps,
      finish: wallFinish,
    }),
});

const wallExchange = (legs: Legs, t: number, down: Side, swing = 0.24) =>
  legs
    .foot(t, down, down === 'L' ? 0.09 : -0.09, 0, { swing, lift: 0 })
    .hang(t, other(down), WALL_KNEE, swing);

/** Wall drill with `n` rapid exchanges, holding the stick between flurries. */
const wallSwitches = (n: number, gap = 0.27, stick = 1.4): TrackDrill => {
  const round = stick + n * gap;
  const total = n % 2 === 1 ? 2 * round : round;
  const rounds = n % 2 === 1 ? 2 : 1;
  return {
    seconds: total,
    make: () => {
      const legs = new Legs();
      let down: Side = 'L';
      for (let r = 0; r < rounds; r++) {
        const base = r * round + stick;
        for (let k = 0; k < n; k++) {
          wallExchange(legs, base + k * gap, down, Math.min(0.28, gap * 0.92));
          down = other(down);
        }
      }
      const phases: [number, Label][] =
        n === 1
          ? every(round, total, [
              [0, 3],
              [0.5, 0],
              [stick - 0.15, 1],
              [stick + 0.08, 2],
            ])
          : n === 2
            ? [
                [0, 3],
                [0.45, 0],
                [stick - 0.1, 1],
                [stick + gap, 2],
              ]
            : every(round, total, [
                [0, 3],
                [stick - 0.15, 0],
                [stick + Math.floor(n / 2) * gap, 1],
                [stick + (n - 1) * gap, 2],
              ]);
      return legs.run(total, {
        center: [0, WALL_CENTER],
        height: 0.8,
        hipShift: 0.55,
        lean: 0.62,
        ball: 0.45,
        drive: 0,
        phases,
        props: wallProps,
        finish: wallFinish,
      });
    },
  };
};

const wallHold = (up: Side): TrackDrill => {
  const s = up === 'L' ? 1 : -1;
  const down = other(up);
  return hold(
    {
      hips: [0, 0.78, 0.25 - WALL_CENTER],
      lean: 0.64,
      hands: [0.19, 1.12, WALL - WALL_CENTER - 0.045],
      elbows: [0.6, -0.7, -0.1],
      feet: {
        [down]: [-s * 0.09, 0, -WALL_CENTER],
        [up]: [s * 0.09, 0.41, 0.29 - WALL_CENTER],
      },
      heel: { [down]: 0.45, [up]: -0.12 },
      knees: { [down]: [-s * 0.1, 0.1, 1], [up]: [s * 0.1, 0.35, 0.92] },
    },
    {
      props: ({ eq }) => wallProps({ eq }),
      finish: (pose) => {
        pose.handPostureL = 'flat';
        pose.handPostureR = 'flat';
        pose.headForward = new THREE.Vector3(0, -0.2, 1).normalize();
        rotatePoseY(pose, -Math.PI / 2);
      },
    },
  );
};

const wallLoadAndLift = (active: Side): TrackDrill => {
  const legs = new Legs();
  const ax = active === 'L' ? 0.09 : -0.09;
  const sx = -ax;
  legs.foot(0.05, other(active), sx, 0, { swing: 0.3, lift: 0 });
  legs.hang(0.45, active, WALL_KNEE, 0.3);
  legs.foot(1.05, active, ax, 0, { swing: 0.32, lift: 0.02 });
  legs.hang(1.45, active, WALL_KNEE, 0.24);
  legs.foot(2.05, active, ax, 0, { swing: 0.32, lift: 0.02 });
  legs.hang(2.45, active, WALL_KNEE, 0.24);
  return wallRun(legs, 2.6, [
    [0, 0],
    [0.75, 1],
    [1.12, 2],
    [1.45, 3],
    [1.8, 1],
    [2.12, 2],
    [2.4, 3],
  ]);
};

// ---------------------------------------------------------------------------
// Sprint starts: falling, rolling, prone, 3-point & 4-point blocks
// ---------------------------------------------------------------------------

type BlockSpec = {
  total: number;
  /** Initial foot z positions: [frontL, rearR]. */
  frontZ: number;
  rearZ: number;
  /** Seconds holding set before driving out. */
  go: number;
  /** 3-point (L hand cocked behind hip) vs 4-point (both hands on line). */
  points: 3 | 4;
  /** Right foot leads instead of left. */
  rightLead?: boolean;
  /** Show starting blocks behind the feet. */
  blocks?: boolean;
  /** Show cones beside the lane. */
  cones?: boolean;
  /** Slight curve bank at exit. */
  curveExit?: boolean;
};

const sprintStart = ({
  total,
  frontZ,
  rearZ,
  go,
  points,
  rightLead = false,
  blocks = false,
  cones = false,
  curveExit = false,
}: BlockSpec): TrackDrill => ({
  seconds: total,
  make: () => {
    const legs = new Legs();
    const lead: Side = rightLead ? 'R' : 'L';
    const trail: Side = other(lead);
    const lx = lead === 'L' ? 0.1 : -0.1;
    const tx = -lx;
    const stride = { swing: 0.42, lift: 0.18, rise: 0.02 };
    const s0 = go + 0.68;
    legs.foot(s0, trail, tx, 0.48, stride).foot(s0 + 0.32, lead, lx, 1.3, stride);
    legs.foot(s0 + 0.62, trail, tx, 2.2, stride).foot(s0 + 0.92, lead, lx, 3.2, stride);
    legs
      .foot(s0 + 1.24, trail, tx, 4.1, stride)
      .foot(s0 + 1.56, lead, lx, 4.85, { ...stride, lift: 0.12 });
    const dist = 5.6;
    legs.foot(s0 + 1.98, trail, tx, 5.2, { swing: 0.42, lift: 0.08 });
    legs.foot(s0 + 2.38, lead, lx, dist + frontZ, { swing: 0.42, lift: 0.08 });
    legs.foot(s0 + 2.78, trail, tx, dist + rearZ, { swing: 0.42, lift: 0.05 });

    const setEnd = go - 0.12;
    const resetAt = total - 0.58;
    return legs.run(total, {
      travel: [0, dist],
      smooth: 0.58,
      height: [
        [setEnd, points === 4 ? 0.64 : 0.67],
        [s0 + 0.16, 0.79],
        [s0 + 1.05, 0.87],
        [s0 + 2.05, 0.84],
        [resetAt, points === 4 ? 0.64 : 0.67],
      ],
      hipShift: [
        [go + 0.05, 0.12],
        [s0 + 0.2, 0.08],
        [s0 + 0.9, 0],
        [s0 + 2.1, 0],
        [resetAt, 0.12],
      ],
      lean: [
        [setEnd, points === 4 ? 1.52 : 1.44],
        [s0 + 0.12, 0.82],
        [s0 + 0.52, 0.58],
        [s0 + 1.15, 0.2],
        [s0 + 1.65, 0],
        [s0 + 2.25, 0.22],
        [resetAt, points === 4 ? 1.52 : 1.44],
      ],
      sideLean: curveExit
        ? [
            [0, 0],
            [s0 + 0.5, 0],
            [s0 + 1.1, 0.16],
            [s0 + 1.8, 0.12],
            [resetAt, 0],
          ]
        : 0,
      drive: 0,
      armGain: 0.74,
      props: (frame) => {
        runningLane(dist)(frame);
        if (blocks) {
          const [bx, bz] = frame.view(0, 0);
          if (Math.abs(bz) < 2.2) {
            const sb = frame.eq.use('startingBlocks');
            sb.root.position.set(bx, 0, bz);
            sb.frontPedal.position.set(lx * 1.15, 0, frontZ - 0.16);
            sb.rearPedal.position.set(tx * 1.15, 0, rearZ - 0.16);
          }
        }
        if (cones) {
          const [, z0] = frame.view(0, 0.5);
          const [, z1] = frame.view(0, 3.0);
          const spots: [number, number][] = [];
          if (Math.abs(z0) < 1.6) spots.push([0.65, z0], [-0.65, z0]);
          if (Math.abs(z1) < 1.6) spots.push([0.65, z1], [-0.65, z1]);
          if (spots.length) {
            const ac = frame.eq.use('agilityCones');
            spots.slice(0, ac.cones.length).forEach(([cx, cz], i) => {
              ac.cones[i].visible = true;
              ac.cones[i].position.set(cx, 0, cz);
            });
          }
        }
      },
      held: {
        weight: [
          [setEnd - 0.06, 1],
          [s0 + 0.46, 0],
          [s0 + 2.15, 0],
          [resetAt, 1],
        ],
        L: points === 4 ? [0.16, 0.02, 0.04] : rightLead ? [0.14, 0.02, 0.02] : [-1.75, 0.35, 0.16],
        R: points === 4 ? [0.16, 0.02, 0.04] : rightLead ? [-1.75, 0.35, 0.16] : [0.14, 0.02, 0.02],
      },
      phases: [
        [0, 0],
        [go, 1],
        [s0, 2],
        [s0 + 0.55, 3],
        [s0 + 2.0, 0],
      ],
    });
  },
});

/** Falling acceleration start (parallel or staggered feet, or rolling rock-back). */
const fallingStart = (stagger: number, rockBack = false, cones = false): TrackDrill => {
  const total = rockBack ? 4.8 : 4.6;
  const dist = 5.2;
  return {
    seconds: total,
    make: () => {
      const legs = new Legs();
      const stride = { swing: 0.4, lift: 0.2, rise: 0.02 };
      const t0 = rockBack ? 1.88 : 1.75;
      legs.foot(t0, 'R', -0.09, 0.62, stride).foot(t0 + 0.3, 'L', 0.09, 1.4, stride);
      legs.foot(t0 + 0.58, 'R', -0.09, 2.3, stride).foot(t0 + 0.86, 'L', 0.09, 3.3, stride);
      legs
        .foot(t0 + 1.16, 'R', -0.09, 4.2, stride)
        .foot(t0 + 1.48, 'L', 0.09, 4.85, { ...stride, lift: 0.12 });
      legs
        .foot(t0 + 1.88, 'R', -0.09, dist - stagger, { swing: 0.42, lift: 0.08 })
        .foot(t0 + 2.28, 'L', 0.09, dist, { lift: 0.06 });
      return legs.run(total, {
        travel: [0, dist],
        smooth: 0.55,
        height: [
          [0.4, 0.9],
          [t0 - 0.45, 0.87],
          [t0 + 0.05, 0.8],
          [t0 + 1.05, 0.87],
          [t0 + 1.85, 0.85],
          [total - 0.2, 0.9],
        ],
        hipShift: rockBack
          ? [
              [0.3, 0],
              [0.85, -0.08],
              [t0 - 0.3, 0.28],
              [t0 + 0.25, 0.08],
              [t0 + 0.85, 0],
            ]
          : [
              [0.3, 0],
              [t0 - 0.35, 0.32],
              [t0 + 0.2, 0.1],
              [t0 + 0.85, 0],
            ],
        lean: [
          [0.3, rockBack ? -0.06 : 0.02],
          [t0 - 0.35, 0.38],
          [t0 - 0.05, 0.6],
          [t0 + 0.35, 0.55],
          [t0 + 1.05, 0.2],
          [t0 + 1.55, 0],
          [total - 0.4, 0.02],
        ],
        drive: 0,
        armGain: 0.95,
        props: (frame) => {
          runningLane(dist)(frame);
          if (cones) {
            const [, z0] = frame.view(0, 0.6);
            const [, z1] = frame.view(0, 3.2);
            const spots: [number, number][] = [];
            if (Math.abs(z0) < 1.6) spots.push([0.65, z0], [-0.65, z0]);
            if (Math.abs(z1) < 1.6) spots.push([0.65, z1], [-0.65, z1]);
            if (spots.length) {
              const ac = frame.eq.use('agilityCones');
              spots.slice(0, ac.cones.length).forEach(([cx, cz], i) => {
                ac.cones[i].visible = true;
                ac.cones[i].position.set(cx, 0, cz);
              });
            }
          }
        },
        phases: [
          [0, 0],
          [rockBack ? 0.95 : 0.9, 1],
          [t0 - 0.33, 2],
          [t0 + 0.1, 3],
          [t0 + 1.65, 0],
        ],
      });
    },
  };
};

/** Prone push-up / hand-release / mountain-climber start exploding into sprint drive. */
const proneStart = (mode: 'pushup' | 'hand_release' | 'climber'): TrackDrill => {
  const total = mode === 'climber' ? 4.4 : 4.0;
  const proneKey = (t: number, hoverHands = false): Key => ({
    t,
    hips: [0, 0.34, -0.52],
    lean: 1.36,
    hands: hoverHands ? [0.34, 0.2, -0.02] : [0.28, 0.032, -0.02],
    elbows: hoverHands ? [0.85, 0.45, -0.25] : [0.78, 0.2, -0.58],
    feet: [0.16, 0.01, -1.26],
    heel: 1.05,
    knees: [0.18, -0.15, 0.96],
  });
  const plank = (t: number, kneeL = false, kneeR = false): Key => ({
    t,
    hips: [0, 0.5, -0.48],
    lean: 1.18,
    hands: [0.26, 0.032, 0.04],
    elbows: [0.68, -0.15, -0.72],
    feet: {
      L: [0.16, kneeL ? 0.04 : 0.01, kneeL ? -0.62 : -1.16],
      R: [-0.16, kneeR ? 0.04 : 0.01, kneeR ? -0.62 : -1.16],
    },
    heel: 1.0,
    knees: [0.2, -0.1, 0.96],
  });
  const keys: Key[] =
    mode === 'climber'
      ? [
          plank(0, true, false),
          plank(0.32, false, true),
          plank(0.64, true, false),
          plank(0.96, false, true),
          {
            t: 1.38,
            hips: [0, 0.7, -0.04],
            lean: 0.82,
            hands: { L: [0.26, 0.9, 0.42], R: [-0.26, 0.78, 0.02] },
            elbows: [0.28, -0.28, -0.92],
            feet: { L: [0.15, 0, -0.22], R: [-0.15, 0.14, 0.12] },
            heel: { L: 0.65, R: 0.15 },
            knees: [0.15, 0.25, 0.95],
          },
          {
            t: 1.82,
            hips: [0, 0.8, 0.34],
            lean: 0.54,
            hands: { L: [0.26, 0.96, 0.38], R: [-0.26, 1.2, 0.72] },
            elbows: [0.28, -0.28, -0.92],
            feet: { L: [0.14, 0.16, 0.5], R: [-0.14, 0, 0.18] },
            heel: { L: 0.1, R: 0.5 },
            knees: [0.14, 0.3, 0.94],
          },
          {
            t: 2.26,
            hips: [0, 0.84, 0.56],
            lean: 0.38,
            hands: { L: [0.26, 1.18, 0.82], R: [-0.26, 0.98, 0.44] },
            elbows: [0.28, -0.28, -0.92],
            feet: { L: [0.14, 0, 0.62], R: [-0.14, 0.12, 0.34] },
            heel: { L: 0.1, R: 0.3 },
            knees: [0.14, 0.25, 0.95],
          },
          {
            t: 3.1,
            hips: [0, 0.6, -0.2],
            lean: 1.02,
            hands: [0.26, 0.18, 0.06],
            elbows: [0.7, -0.25, -0.66],
            feet: { L: [0.16, 0, -0.48], R: [-0.16, 0, -0.78] },
            heel: 0.85,
            knees: [0.18, -0.1, 0.96],
          },
          plank(3.85, true, false),
        ]
      : [
          proneKey(0, mode === 'hand_release'),
          proneKey(0.45, mode === 'hand_release'),
          proneKey(0.75, false),
          plank(1.12, true, false),
          {
            t: 1.56,
            hips: [0, 0.72, 0.04],
            lean: 0.78,
            hands: { L: [0.26, 0.92, 0.44], R: [-0.26, 0.72, -0.18] },
            elbows: [0.6, -0.5, -0.62],
            feet: { L: [0.14, 0, -0.16], R: [-0.14, 0.18, 0.24] },
            heel: { L: 0.55, R: 0.1 },
            knees: [0.1, 0.3, 0.95],
          },
          {
            t: 2.02,
            hips: [0, 0.83, 0.52],
            lean: 0.44,
            hands: { L: [0.26, 0.98, 0.24], R: [-0.26, 1.28, 0.86] },
            elbows: [0.55, -0.55, -0.62],
            feet: { L: [0.13, 0.16, 0.62], R: [-0.13, 0, 0.3] },
            heel: { L: 0.1, R: 0.4 },
            knees: [0.1, 0.3, 0.95],
          },
          {
            t: 2.65,
            hips: [0, 0.56, -0.24],
            lean: 1.06,
            hands: [0.28, 0.14, 0],
            elbows: [0.7, 0.05, -0.7],
            feet: { L: [0.16, 0, -0.72], R: [-0.16, 0, -0.92] },
            heel: 0.95,
            knees: [0.18, -0.12, 0.96],
          },
          proneKey(3.45, mode === 'hand_release'),
        ];

  return {
    seconds: total,
    make: () =>
      act({
        total,
        center: [0, -0.2],
        keys,
        phases: [
          [0, 0],
          [mode === 'climber' ? 0.95 : 0.75, 1],
          [mode === 'climber' ? 1.38 : 1.15, 2],
          [mode === 'climber' ? 1.82 : 1.56, 3],
          [total - 0.8, 0],
        ],
        props: ({ eq }) => showTurfTrack(eq, { showLane: true, showGrid: false }),
        finish: (pose) => {
          for (const side of ['L', 'R'] as const) {
            pose[`handPosture${side}`] = pose[`hand${side}`].y < 0.14 ? 'flat' : 'fist';
          }
        },
      }),
  };
};

/** Sled low-heel first-3-steps drive using prowlerSled. */
const sledLowHeelDrive = (): ExerciseEvaluator => {
  const POLES = { back: 0.34, half: 0.26 };
  const AWAY = -0.65;
  const DOWN = new THREE.Vector3(0, -1, 0);
  return drill(
    {
      time: 0.44,
      contact: 0.24,
      length: 0.58,
      rise: 0,
      width: 0.09,
      through: [[0.52, [0.09, 0.14, 0.18]]],
    },
    {
      height: 0.72,
      lean: 0.68,
      offset: [0, AWAY],
      ball: 0.45,
      drive: 0,
      phases: every(0.44, 0.88, [
        [0, 0],
        [0.11, 1],
        [0.24, 2],
        [0.34, 3],
      ]),
      finish: (pose, { eq }) => {
        const z = AWAY + 0.86;
        const { root } = eq.use('prowlerSled');
        root.position.set(0, 0, z + POLES.back);
        root.rotation.y = 0;
        for (const [side, s] of [
          ['L', 1],
          ['R', -1],
        ] as const) {
          pose[`hand${side}`].set(s * POLES.half, 0.66, z);
          pose[`elbowPole${side}`].set(s * 0.5, -0.8, -0.3).normalize();
          pose[`handPosture${side}`] = 'grip';
          pose[`handGripAxis${side}`] = DOWN.clone().multiplyScalar(s);
        }
        pose.headForward = new THREE.Vector3(0, -0.45, 0.9).normalize();
        clampPoseArms(pose);
      },
    },
  )();
};

export const START_DRILLS: TrackDrills = {
  // Wall sprint posture drills (12 + cycling climb)
  tf_wall_sprint_posture_iso_left_drive: wallHold('L'),
  tf_wall_sprint_posture_iso_right_drive: wallHold('R'),
  tf_wall_sprint_crisp_one_switch_stick: wallSwitches(1, 0.26, 1.3),
  tf_wall_sprint_double_two_switch_snap: wallSwitches(2, 0.26, 1.3),
  tf_wall_sprint_triple_three_switch_stick: wallSwitches(3, 0.26, 1.35),
  tf_wall_sprint_five_switch_burst_stick: wallSwitches(5, 0.34, 0.7),
  tf_wall_sprint_rapid_continuous_exchange: (() => {
    const legs = new Legs();
    wallExchange(legs, 0.26, 'L', 0.22);
    wallExchange(legs, 0.52, 'R', 0.22);
    wallExchange(legs, 0.78, 'L', 0.22);
    wallExchange(legs, 1.04, 'R', 0.22);
    return wallRun(legs, 1.04, [
      [0, 0],
      [0.24, 1],
      [0.52, 2],
      [0.78, 3],
    ]);
  })(),
  tf_wall_sprint_load_and_lift_left_piston: wallLoadAndLift('L'),
  tf_wall_sprint_load_and_lift_right_piston: wallLoadAndLift('R'),
  tf_wall_sprint_metronome_piston_march: (() => {
    const legs = new Legs();
    legs.hang(0.55, 'L', WALL_KNEE, 0.45).foot(1.45, 'L', 0.09, 0, { swing: 0.35, lift: 0 });
    legs.hang(2.05, 'R', WALL_KNEE, 0.45).foot(2.95, 'R', -0.09, 0, { swing: 0.35, lift: 0 });
    return wallRun(legs, 3.0, [
      [0, 0],
      [0.45, 1],
      [1.25, 2],
      [2.05, 3],
    ]);
  })(),
  tf_wall_sprint_anti_rotation_core_switch: wallSwitches(1, 0.24, 1.5),
  tf_wall_sprint_forefoot_elastic_bounce_switch: (() => {
    const legs = new Legs();
    const round = 1.6;
    for (const [r, down] of [
      [0, 'L'],
      [1, 'R'],
    ] as const) {
      const b = r * round;
      const sx = down === 'L' ? -0.09 : 0.09;
      legs.foot(b + 0.35, other(down), sx, 0, { swing: 0.16, lift: 0.02, rise: 0.02 });
      legs.foot(b + 0.75, other(down), sx, 0, { swing: 0.16, lift: 0.02, rise: 0.02 });
      wallExchange(legs, b + 1.15, down, 0.22);
    }
    return wallRun(
      legs,
      2 * round,
      every(round, 2 * round, [
        [0, 3],
        [0.25, 0],
        [0.65, 1],
        [1.02, 2],
      ]),
    );
  })(),
  cycling_dryland_out_of_saddle_climb_piston_surge: (() => {
    const legs = new Legs();
    wallExchange(legs, 0.36, 'L', 0.3);
    wallExchange(legs, 0.72, 'R', 0.3);
    wallExchange(legs, 1.08, 'L', 0.3);
    wallExchange(legs, 1.44, 'R', 0.3);
    return wallRun(
      legs,
      1.44,
      [
        [0, 0],
        [0.34, 1],
        [0.72, 2],
        [1.08, 3],
      ],
      0.7,
    );
  })(),

  // Falling, rolling, prone & climber starts
  tf_start_falling_parallel_stance_launch: fallingStart(0, false, false),
  tf_start_falling_staggered_split_launch: fallingStart(0.28, false, false),
  tf_start_rolling_walk_in_acceleration: fallingStart(0.18, false, true),
  tf_start_rolling_rock_back_catapult: fallingStart(0.26, true, false),
  tf_start_pushup_chest_on_track_launch: proneStart('pushup'),
  tf_start_pushup_hand_release_reaction: proneStart('hand_release'),
  tf_start_mountain_climber_three_switch_launch: proneStart('climber'),

  // 3-point & 4-point block starts
  tf_start_three_point_left_foot_lead: sprintStart({
    total: 5.4,
    frontZ: 0,
    rearZ: -0.4,
    go: 1.3,
    points: 3,
  }),
  tf_start_three_point_right_foot_lead: sprintStart({
    total: 5.4,
    frontZ: 0,
    rearZ: -0.4,
    go: 1.3,
    points: 3,
    rightLead: true,
  }),
  tf_start_three_point_two_sec_paused_set: sprintStart({
    total: 6.2,
    frontZ: 0,
    rearZ: -0.4,
    go: 2.1,
    points: 3,
  }),
  track_block_start_four_point_drive: sprintStart({
    total: 5.2,
    frontZ: -0.18,
    rearZ: -0.46,
    go: 1.2,
    points: 4,
    blocks: true,
  }),
  tf_start_four_point_bunch_pedal_clearance: sprintStart({
    total: 5.2,
    frontZ: -0.22,
    rearZ: -0.42,
    go: 1.2,
    points: 4,
    blocks: true,
  }),
  tf_start_four_point_medium_pedal_drive: sprintStart({
    total: 5.2,
    frontZ: -0.18,
    rearZ: -0.48,
    go: 1.2,
    points: 4,
    blocks: true,
  }),
  tf_start_four_point_elongated_hip_drive: sprintStart({
    total: 5.3,
    frontZ: -0.14,
    rearZ: -0.58,
    go: 1.25,
    points: 4,
    blocks: true,
  }),
  tf_start_curve_200m_400m_tangent_block_exit: sprintStart({
    total: 5.2,
    frontZ: -0.18,
    rearZ: -0.48,
    go: 1.2,
    points: 4,
    blocks: true,
    cones: true,
    curveExit: true,
  }),
  tf_start_four_point_set_position_iso_hold: hold(
    {
      hips: [0, 0.64, -0.34],
      lean: 1.56,
      hands: [0.22, 0.032, 0.04],
      elbows: [0.55, 0.1, -0.8],
      feet: { L: [0.12, 0.015, -0.24], R: [-0.12, 0.02, -0.54] },
      heel: { L: 0.72, R: 0.86 },
      knees: [0.1, 0.15, 0.98],
    },
    {
      props: ({ eq }) => {
        showTurfTrack(eq, { showLane: true, showGrid: false });
        const sb = eq.use('startingBlocks');
        sb.root.position.set(0, 0, 0);
        sb.frontPedal.position.set(0.12, 0, -0.38);
        sb.rearPedal.position.set(-0.12, 0, -0.68);
      },
      finish: (pose) => {
        pose.handPostureL = 'flat';
        pose.handPostureR = 'flat';
        pose.headForward = new THREE.Vector3(0, -0.82, 0.56).normalize();
      },
    },
  ),

  // Cycling velodrome standing start (staggered standing coil -> explosive forward drive)
  cycling_dryland_track_velodrome_standing_start: {
    seconds: 3.6,
    make: () =>
      act({
        total: 3.6,
        keys: [
          {
            t: 0,
            hips: [0, 0.74, -0.18],
            lean: 0.68,
            hands: [0.24, 0.96, 0.36],
            elbows: [0.65, -0.55, -0.52],
            feet: { L: [0.16, 0, 0.12], R: [-0.16, 0, -0.24] },
            heel: { L: 0.1, R: 0.38 },
          },
          {
            t: 0.75,
            hips: [0, 0.66, -0.24],
            lean: 0.78,
            hands: [0.24, 0.88, 0.32],
            feet: { L: [0.16, 0, 0.12], R: [-0.16, 0, -0.24] },
            heel: { L: 0.12, R: 0.42 },
          },
          {
            t: 1.35,
            hips: [0, 0.82, 0.22],
            lean: 0.52,
            hands: { L: [0.24, 1.02, 0.66], R: [-0.24, 0.96, 0.28] },
            feet: { L: [0.16, 0, 0.12], R: [-0.16, 0.16, 0.42] },
            heel: { L: 0.62, R: 0.1 },
          },
          {
            t: 1.85,
            hips: [0, 0.84, 0.42],
            lean: 0.42,
            hands: { L: [0.24, 0.98, 0.46], R: [-0.24, 1.18, 0.78] },
            feet: { L: [0.16, 0.14, 0.48], R: [-0.16, 0, 0.46] },
            heel: { L: 0.1, R: 0.3 },
          },
          ...mirrored([]),
          {
            t: 2.95,
            hips: [0, 0.74, -0.18],
            lean: 0.68,
            hands: [0.24, 0.96, 0.36],
            feet: { L: [0.16, 0, 0.12], R: [-0.16, 0, -0.24] },
            heel: { L: 0.1, R: 0.38 },
          },
        ],
        phases: [
          [0, 0],
          [0.55, 1],
          [1.05, 2],
          [1.55, 3],
          [2.8, 0],
        ],
        props: ({ eq }) => showTurfTrack(eq, { showLane: true, showGrid: false }),
        finish: (pose) => {
          pose.handPostureL = 'grip';
          pose.handPostureR = 'grip';
        },
      }),
  },

  // Sled low-heel first-3-steps
  tf_start_low_heel_recovery_first_three_steps: {
    seconds: 1.76,
    make: sledLowHeelDrive,
  },

  // ACFT Sprint-Drag-Carry Stage 1 (sprint out, line touch, sprint back) & Stage 3 (lateral shuttle)
  acft_sdc_stage1_25m_line_touch_shuttle_sprint: {
    seconds: 4.6,
    make: () =>
      new Course([0, -1.15], 0)
        .label(0)
        .sink(0, 0.8, 0.2, 0.45)
        .label(1)
        .sprint(0, 1.1, { steps: 4, plant: 'R', plantYaw: -0.35 })
        .label(2)
        .touch('R', [0, 1.38], 0.85, { y: 0.14, dip: 0.22, lean: 0.52 })
        .label(3)
        .sprint(0, -1.15, { steps: 4, plant: 'L', plantYaw: Math.PI + 0.35 })
        .turnTo(0)
        .land({ dt: 0.9 })
        .build({
          cones: [
            [0.58, 1.38],
            [-0.58, 1.38],
            [0.58, -1.35],
            [-0.58, -1.35],
          ],
          armGain: 1.05,
        }),
  },
  acft_sdc_stage3_25m_lateral_lane_shuttle: {
    seconds: 4.4,
    make: () =>
      new Course([-1.0, 0], 0)
        .label(0)
        .hold(0.7, 0.08, 0.12)
        .label(1)
        .shuffle(1.0, 0, { face: 0, pairs: 4, open: true })
        .label(2)
        .touch('L', [1.15, 0.15], 0.7, { y: 0.12, dip: 0.24, lean: 0.5 })
        .label(3)
        .shuffle(-1.0, 0, { face: 0, pairs: 4, open: true })
        .touch('R', [-1.15, 0.15], 0.6, { y: 0.12, dip: 0.24, lean: 0.5 })
        .build({
          cones: [
            [1.2, 0.28],
            [-1.2, 0.28],
          ],
        }),
  },
};
