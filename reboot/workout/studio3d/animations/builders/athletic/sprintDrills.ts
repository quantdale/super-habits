import * as THREE from 'three';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { Side } from '@/reboot/workout/studio3d/rigTypes';
import { showTurfTrack } from '@/reboot/workout/studio3d/animations/builders/common';
import { runningLane } from '@/reboot/workout/studio3d/animations/builders/athletic/floor';
import type { Drill } from '@/reboot/workout/studio3d/animations/builders/athletic/footwork';
import { Legs, type Place } from '@/reboot/workout/studio3d/animations/builders/athletic/legs';
import { every } from '@/reboot/workout/studio3d/animations/builders/athletic/ladderDrills';

/**
 * Running drills on a clock in seconds. A leg stands, then passes through places in the air
 * (outward, up and ahead of the hips), then lands again.
 */

type Phases = Drill['phases'];

type Stride = {
  /** Seconds from one foot landing to the next. */
  time: number;
  /** Seconds a foot stays on the ground. */
  contact: number;
  /** Ground covered per step. */
  length: number;
  rise?: number;
  width?: number;
  /** Where the leg passes: seconds after leaving the ground, place, toes turned out. */
  through: readonly (readonly [after: number, at: Place, open?: number])[];
  /** A second landing of the standing foot, as in a skip: seconds after the first. */
  skip?: number;
};

/** One landing of each foot, the left one first, repeated for ever. */
const strides = ({ time, contact, length, rise = 0, width = 0.07, through, skip }: Stride) => {
  const legs = new Legs();
  // Everything is written inside one loop; what runs past its end belongs to its beginning.
  const loop = 2 * time;
  const wrap = (t: number) => (t > loop + 1e-9 ? t - loop : t);
  (['L', 'R'] as const).forEach((side, i) => {
    const land = (i + 1) * time;
    const x = side === 'L' ? width : -width;
    const last = through[through.length - 1][0];
    const step = 2 * time - (skip ?? 0) - contact - last;
    legs.foot(land, side, x, (i + 1) * length, { swing: step, lift: 0.02, rise });
    if (skip) {
      const z = (i + 1.35) * length - (land + skip > loop ? 2 * length : 0);
      legs.foot(wrap(land + skip), side, x, z, { swing: 0.2, lift: 0.04, rise });
    }
    let before = 0;
    for (const [after, at, open] of through) {
      const t = land + (skip ?? 0) + contact + after;
      legs.hang(wrap(t), side, at, after - before, {
        yaw: open === undefined ? undefined : side === 'L' ? open : -open,
      });
      before = after;
    }
  });
  return legs;
};

/** Running drill down the lane; labels are given for one step and repeat for the other. */
export const drill =
  (stride: Stride, o: Omit<Drill, 'steps' | 'beats'>) => (): ExerciseEvaluator => {
    const total = 2 * stride.time;
    const distance = 2 * stride.length;
    return strides(stride).run(total, {
      travel: [0, distance],
      props: runningLane(distance),
      ...o,
    });
  };

/** Face of the wall, ahead of the feet, and the place kept in the middle of the picture. */
const WALL = 1.4;
const WALL_CENTER = 0.66;
/** Leans on a wall with straight arms, one knee up. */
const wallDrill = (legs: Legs, total: number, phases: Phases) =>
  legs.run(total, {
    center: [0, WALL_CENTER],
    height: 0.8,
    hipShift: 0.55,
    lean: 0.62,
    ball: 0.45,
    drive: 0,
    phases,
    props: ({ eq }) => {
      showTurfTrack(eq, { showLane: false, showGrid: true });
      eq.use('studioWall').root.position.z = WALL - WALL_CENTER + 0.485;
    },
    finish: (pose) => {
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
    },
  });
const WALL_KNEE: Place = [0.09, 0.4, 0.02];
const other = (side: Side): Side => (side === 'L' ? 'R' : 'L');
/** The raised foot drives down as the standing one snaps up. */
const exchange = (legs: Legs, t: number, down: Side, swing: number) =>
  legs
    .foot(t, down, down === 'L' ? 0.09 : -0.09, 0, { swing, lift: 0 })
    .hang(t, other(down), WALL_KNEE, swing);

export type Carioca = { time: number; reach: number; lift: number; turn: number; phases: Phases };
/** Travels to its left: right foot crosses ahead, left steps out, right crosses behind, left out. */
export const carioca =
  ({ time, reach, lift, turn, phases }: Carioca) =>
  () => {
    const legs = new Legs();
    const low = { swing: time * 1.15, lift: 0.05, rise: 0.015 };
    const at = (k: number) => k * time;
    // The right foot always passes on its own side of the left before it crosses.
    const beside = (t: number) =>
      legs.hang(at(t), 'R', [0.15, lift > 0.2 ? 0.16 : 0.08, 0], time * 0.42);
    beside(0.4);
    if (lift > 0.2) legs.hang(at(0.72), 'R', [-0.04, lift, 0.26], time * 0.32);
    legs.foot(at(1), 'R', reach * 0.75, 0.24, { ...low, swing: time * (lift > 0.2 ? 0.28 : 0.55) });
    legs.foot(at(2), 'L', reach * 1.1, 0, low);
    beside(2.45);
    legs.foot(at(3), 'R', reach * 1.6, -0.24, { ...low, swing: time * 0.5 });
    legs.foot(at(4), 'L', reach * 2, 0, low);
    return legs.run(at(4), {
      travel: [2 * reach, 0],
      height: 0.84,
      smooth: time * 1.6,
      lean: 0.1,
      drive: 0,
      // The hips swing with the crossing leg under a chest that keeps facing ahead.
      hipTurn: [
        [at(1), turn],
        [at(2), 0],
        [at(3), -turn],
        [at(4) - 0.01, 0],
      ],
      arms: 'wide',
      props: runningLane(2 * reach, true),
      phases,
    });
  };

export const SPRINT_DRILLS: Record<string, () => ExerciseEvaluator> = {
  ankle_dorsiflexion_mini_skip: drill(
    { time: 0.28, contact: 0.17, length: 0.24, rise: 0.015, through: [[0.2, [0.07, 0.15, 0.06]]] },
    {
      height: 0.875,
      lean: 0.05,
      armGain: 0.8,
      phases: every(0.28, 0.56, [
        [0, 2],
        [0.1, 3],
        [0.17, 0],
        [0.23, 1],
      ]),
    },
  ),
  c_skip_drill: drill(
    {
      time: 0.8,
      contact: 0.12,
      skip: 0.4,
      length: 0.5,
      rise: 0.05,
      through: [
        [0.36, [0.09, 0.46, 0.24]],
        [0.7, [0.44, 0.46, 0.02], 1.35],
      ],
    },
    {
      lean: 0.03,
      armGain: 0.7,
      phases: every(0.8, 1.6, [
        [0, 3],
        [0.12, 0],
        [0.4, 1],
        [0.65, 2],
      ]),
    },
  ),
  b_skip_drill: drill(
    {
      time: 0.7,
      contact: 0.12,
      skip: 0.36,
      length: 0.55,
      rise: 0.05,
      through: [
        [0.32, [0.08, 0.46, 0.2]],
        [0.56, [0.08, 0.4, 0.56]],
      ],
    },
    {
      lean: 0,
      armGain: 0.7,
      phases: every(0.7, 1.4, [
        [0, 3],
        [0.12, 0],
        [0.36, 1],
        [0.5, 2],
      ]),
    },
  ),
  alternate_leg_power_bounding: drill(
    {
      time: 0.56,
      contact: 0.17,
      length: 1.25,
      rise: 0.14,
      through: [
        [0.3, [0.08, 0.36, -0.42]],
        [0.66, [0.08, 0.42, 0.24]],
      ],
    },
    {
      lean: 0.12,
      armGain: 1.15,
      phases: [
        [0, 1],
        [0.02, 2],
        [0.2, 3],
        [0.56, 0],
        [0.76, 1],
      ],
    },
  ),
  high_knee_bounds: drill(
    {
      time: 0.6,
      contact: 0.16,
      length: 0.65,
      rise: 0.22,
      through: [
        [0.3, [0.08, 0.16, -0.16]],
        [0.68, [0.08, 0.52, 0.22]],
      ],
    },
    {
      lean: 0.03,
      armGain: 1.3,
      land: 0.05,
      phases: [
        [0, 2],
        [0.24, 3],
        [0.6, 0],
        [0.84, 1],
      ],
    },
  ),
  straight_leg_scissor_bound: drill(
    {
      time: 0.4,
      contact: 0.15,
      length: 0.7,
      rise: 0.05,
      through: [
        [0.16, [0.08, 0.14, -0.4]],
        [0.46, [0.08, 0.26, 0.5]],
      ],
    },
    {
      height: 0.89,
      lean: 0,
      armGain: 0.8,
      phases: [
        [0, 1],
        [0.15, 2],
        [0.4, 3],
        [0.55, 0],
      ],
    },
  ),
  quick_cadence_butt_kicks: drill(
    { time: 0.26, contact: 0.14, length: 0.3, rise: 0.03, through: [[0.2, [0.08, 0.6, -0.26]]] },
    {
      lean: 0.12,
      armGain: 1,
      phases: [
        [0, 1],
        [0.13, 2],
        [0.26, 3],
        [0.39, 0],
      ],
    },
  ),
  carioca_high_knee_grapevine: carioca({
    time: 0.42,
    reach: 0.62,
    lift: 0.46,
    turn: 0.55,
    phases: [
      [0, 0],
      [0.44, 1],
      [0.86, 2],
      [1.28, 3],
    ],
  }),
  quick_step_carioca: carioca({
    time: 0.22,
    reach: 0.42,
    lift: 0.05,
    turn: 0.65,
    phases: [
      [0, 0],
      [0.23, 1],
      [0.45, 2],
      [0.67, 3],
    ],
  }),
  soccer_rapid_toe_tap_footwork: () => {
    const T = 0.3;
    const legs = new Legs();
    // One sole touches the ball while the other foot springs, then they change over in the air.
    for (const [k, tap] of [
      [1, 'R'],
      [2, 'L'],
    ] as const) {
      legs.hang(k * T, tap, [0.05, 0.25, 0.2], 0.17);
      legs.foot(k * T, other(tap), tap === 'L' ? -0.1 : 0.1, 0, { swing: 0.17, rise: 0.035 });
    }
    return legs.run(2 * T, {
      height: 0.85,
      lean: 0.08,
      land: 0.03,
      smooth: 0.35,
      drive: 0,
      props: ({ eq }) => {
        showTurfTrack(eq, { showLane: false, showGrid: true });
        const ball = eq.use('medicineBall');
        ball.root.position.set(0, 0.108, 0.27);
        ball.root.scale.setScalar(0.11 / 0.145);
      },
      phases: [
        [0, 0],
        [0.13, 1],
        [0.3, 2],
        [0.43, 3],
      ],
    });
  },

  wall_sprint_march: () => {
    const legs = new Legs();
    legs.hang(0.6, 'L', WALL_KNEE, 0.5).foot(1.55, 'L', 0.09, 0, { swing: 0.4, lift: 0 });
    legs.hang(2.2, 'R', WALL_KNEE, 0.5).foot(3.15, 'R', -0.09, 0, { swing: 0.4, lift: 0 });
    return wallDrill(legs, 3.2, [
      [0, 0],
      [0.1, 1],
      [1.15, 2],
      [1.7, 3],
      [2.75, 0],
    ]);
  },
  wall_sprint_single_switch: () => {
    const legs = new Legs();
    exchange(legs, 1.7, 'L', 0.24);
    exchange(legs, 3.4, 'R', 0.24);
    return wallDrill(
      legs,
      3.4,
      every(1.7, 3.4, [
        [0, 2],
        [0.7, 3],
        [1, 0],
        [1.45, 1],
      ]),
    );
  },
  wall_sprint_triple_switch: () => {
    const legs = new Legs();
    const round = 2.2;
    for (const k of [0, 1, 2, 3, 4, 5]) {
      const start = k < 3 ? 0 : round;
      exchange(legs, start + 1.6 + (k % 3) * 0.29, k % 2 ? 'R' : 'L', 0.23);
    }
    return wallDrill(
      legs,
      2 * round,
      every(round, 2 * round, [
        [0, 3],
        [1.36, 0],
        [1.64, 1],
        [1.93, 2],
        [2.19, 3],
      ]),
    );
  },

  falling_acceleration_start: () => {
    const legs = new Legs();
    const stride = { swing: 0.34, lift: 0.2, rise: 0.02 };
    // Falls, catches itself with the right foot and drives off, then slows to a stop.
    legs.foot(1.75, 'R', -0.09, 0.62, stride).foot(2.02, 'L', 0.09, 1.4, stride);
    legs.foot(2.28, 'R', -0.09, 2.3, stride).foot(2.54, 'L', 0.09, 3.3, stride);
    legs.foot(2.82, 'R', -0.09, 4.2, stride).foot(3.14, 'L', 0.09, 4.85, { ...stride, lift: 0.12 });
    legs
      .foot(3.55, 'R', -0.09, 5.2, { swing: 0.42, lift: 0.08 })
      .foot(3.95, 'L', 0.09, 5.2, { lift: 0.06 });
    return legs.run(4.6, {
      travel: [0, 5.2],
      smooth: 0.5,
      height: [
        [0.4, 0.9],
        [1.3, 0.87],
        [1.8, 0.8],
        [2.8, 0.87],
        [3.6, 0.85],
        [4.4, 0.9],
      ],
      // The whole body tips from the ankles, straight as a plank.
      hipShift: [
        [0.3, 0],
        [1.4, 0.32],
        [1.95, 0.1],
        [2.6, 0],
      ],
      lean: [
        [0.3, 0.02],
        [1.4, 0.38],
        [1.7, 0.6],
        [2.1, 0.55],
        [2.8, 0.2],
        [3.3, 0],
        [4.2, 0.02],
      ],
      drive: 0,
      armGain: 0.95,
      props: runningLane(5.2),
      phases: [
        [0, 0],
        [0.9, 1],
        [1.42, 2],
        [1.85, 3],
        [3.4, 0],
      ],
    });
  },
  three_point_sprint_start: () => {
    const legs = new Legs();
    const total = 5.6;
    const stride = { swing: 0.34, lift: 0.2, rise: 0.02 };
    // Left foot in front, right foot and right hand set behind and on the line.
    legs.foot(1.95, 'R', -0.09, 0.72, stride).foot(2.22, 'L', 0.09, 1.5, stride);
    legs.foot(2.48, 'R', -0.09, 2.4, stride).foot(2.74, 'L', 0.09, 3.4, stride);
    legs.foot(3.02, 'R', -0.09, 4.3, stride).foot(3.34, 'L', 0.09, 4.95, { ...stride, lift: 0.12 });
    legs.foot(3.75, 'R', -0.1, 5.3, { swing: 0.42, lift: 0.08 });
    legs
      .foot(4.2, 'L', 0.1, 5.8, { swing: 0.42, lift: 0.08 })
      .foot(4.6, 'R', -0.1, 5.38, { swing: 0.42, lift: 0.05 });
    const lead = 5.8;
    return legs.run(total, {
      travel: [0, lead],
      smooth: 0.5,
      height: [
        [1.35, 0.66],
        [2.05, 0.8],
        [2.9, 0.87],
        [3.9, 0.84],
        [4.95, 0.66],
      ],
      hipShift: [
        [1.45, 0.12],
        [2.1, 0.1],
        [2.8, 0],
        [4, 0],
        [4.95, 0.12],
      ],
      lean: [
        [1.35, 1.48],
        [2, 0.85],
        [2.4, 0.62],
        [3, 0.2],
        [3.5, 0],
        [4.1, 0.2],
        [4.95, 1.48],
      ],
      drive: 0,
      armGain: 0.9,
      props: runningLane(lead),
      // One hand on the line under the shoulder, the other cocked behind the hip.
      held: {
        weight: [
          [1.36, 1],
          [1.95, 0],
          [4.1, 0],
          [4.95, 1],
        ],
        L: [-1.75, 0.35, 0.16],
        R: [0.12, 0.02, 0.02],
      },
      phases: [
        [0, 0],
        [1.42, 1],
        [1.75, 2],
        [2.4, 3],
        [3.9, 0],
      ],
    });
  },
};
