import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  applyBarGrip,
  type ExerciseEvaluator,
  positionBarBetween,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  mountHeldEquipment,
  placeMiniHurdles,
  showTurfTrack,
} from '@/reboot/workout/studio3d/animations/builders/common';
import {
  hurdleRow,
  runningLane,
  showLine,
} from '@/reboot/workout/studio3d/animations/builders/athletic/floor';
import {
  Steps,
  runDrill,
  type FrameInfo,
} from '@/reboot/workout/studio3d/animations/builders/athletic/footwork';
import { every } from '@/reboot/workout/studio3d/animations/builders/athletic/ladderDrills';
import { Stage, turning } from '@/reboot/workout/studio3d/animations/builders/athletic/leaps';

type Label = 0 | 1 | 2 | 3;
type Phases = readonly (readonly [number, Label])[];

const open = (eq: EquipmentSet) => showTurfTrack(eq, { showLane: false, showGrid: true });
/** Free foot of a one-legged move, bent behind. */
const BEHIND = [0.1, 0.24, -0.2] as const;
/** Free knee driven up in front. */
const KNEE_UP = [0.1, 0.44, 0.24] as const;

const laneWith = (distance: number, more: (frame: FrameInfo) => void) => {
  const lane = runningLane(distance);
  return (frame: FrameInfo) => {
    lane(frame);
    more(frame);
  };
};
/** One mini-hurdle in the middle, its bar pointing ahead. */
const sideHurdle = (eq: EquipmentSet) => {
  open(eq);
  placeMiniHurdles(eq, [[0, 0, Math.PI / 2]]);
};

const holding =
  (equip: 'dumbbells' | 'trap_bar') =>
  (pose: RigPose, { eq }: FrameInfo) => {
    if (equip === 'trap_bar') {
      for (const [hand, x] of [
        [pose.handL, 0.34],
        [pose.handR, -0.34],
      ] as const) {
        hand.x = pose.pelvis.x + x;
      }
    }
    mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
  };

/** Bar across the upper traps, hands pulling it down. */
const barOnBack = (pose: RigPose, { eq }: FrameInfo) => {
  const up = new THREE.Vector3().subVectors(pose.head, pose.ribcage).normalize();
  const bar = pose.ribcage.clone().addScaledVector(up, 0.045);
  bar.addScaledVector(pose.torsoForward, -0.125);
  pose.handL.set(bar.x + 0.36, bar.y, bar.z);
  pose.handR.set(bar.x - 0.36, bar.y, bar.z);
  pose.elbowPoleL.set(0.25, -0.9, -0.35).normalize();
  pose.elbowPoleR.set(-0.25, -0.9, -0.35).normalize();
  eq.barbell.visible = true;
  positionBarBetween(eq.barbell, pose.handR, pose.handL);
  applyBarGrip(pose, 'pronated');
};

type Bound = {
  /** Half the distance covered sideways, and ground gained per bound. */
  reach: number;
  ahead?: number;
  ground: number;
  flight: number;
  rise: number;
  hold?: number;
  depth?: number;
  lean?: number;
  /** Where the free foot rests after landing. */
  trail?: readonly [number, number, number];
  phases: Phases;
  arms?: 'hold' | 'sweep';
};

/** Bounds from one leg to the other, left foot landing first. */
const bounds =
  ({ reach, ahead = 0, ground, flight, rise, hold = 0, ...o }: Bound) =>
  () => {
    const s = new Stage();
    const half = ground + flight;
    const depth = o.depth ?? 0.2;
    const trail = o.trail ?? [-0.3, 0.16, -0.3];
    s.hang(0.2, 'L', [-trail[0], trail[1], trail[2]], 0.2 + flight);
    (['L', 'R'] as const).forEach((side, i) => {
      const x = side === 'L' ? reach : -reach;
      const land = (i + 1) * half;
      s.leap(land - flight, land, rise, x, (i + 1) * ahead, {
        one: side,
        load: depth,
        give: depth,
        prep: 0.26,
        soak: 0.24,
        hold,
      });
      if (side === 'L') s.hang(land + 0.2, 'R', trail, 0.2 + flight);
    });
    const total = 2 * half;
    const lean = o.lean ?? 0.46;
    return s.build(total, {
      phases: o.phases,
      travel: ahead ? [0, 2 * ahead] : undefined,
      lean,
      drive: 0.2,
      // Both arms sweep across the body against the bound, or reach out to balance the stick.
      swing: 0.75,
      elbow: 0.75,
      spread: o.arms === 'hold' ? 0.6 : 0.3,
      chestTurn: [
        [half * 0.45, -0.32],
        [half * 1.45, 0.32],
      ],
      props: ahead ? runningLane(2 * ahead) : ({ eq }) => open(eq),
    });
  };

/** Turns in the air and sticks, then turns back the other way. */
const turnJump = (angle: number, one: boolean, hold: number, phases: Phases) => () => {
  const s = new Stage();
  const half = hold + (one ? 1.35 : 1.9);
  const flight = angle > 2 ? 0.58 : 0.46;
  const at = (t: number) => t + (one ? 0.5 : 0.7);
  if (one) s.hang(0, 'L', BEHIND, 0.1);
  for (const [k, yaw] of [
    [0, angle],
    [1, 0],
  ] as const) {
    const off = at(k * half);
    s.leap(off, off + flight, angle > 2 ? 0.34 : one ? 0.12 : 0.24, 0, 0, {
      one: one ? 'R' : undefined,
      spin: true,
      yaw,
      hold,
      half: 0.15,
      load: one ? 0.15 : 0.24,
      give: one ? 0.15 : 0.22,
    });
  }
  return s.build(2 * half, {
    phases: [...phases, ...phases.map(([t, label]) => [t + half, label] as const)],
    yaw: turning([
      [at(0) + 0.02, 0],
      [at(0) + flight - 0.02, angle],
      [at(half) + 0.02, angle],
      [at(half) + flight - 0.02, 0],
    ]),
    peak: one ? 1.2 : 1.7,
    back: one ? -0.3 : -0.8,
    rest: one ? 0.5 : 0.12,
    spread: one ? 0.55 : 0.2,
    floor: open,
  });
};

const vertical = (o: { rise: number; load?: number; hold?: number; total?: number }) =>
  new Stage().leap(0.7, 0.7 + Math.sqrt((8 * o.rise) / 9.8), o.rise, 0, 0, {
    load: o.load ?? 0.26,
    hold: o.hold,
  });
const VERTICAL: Phases = [
  [0, 0],
  [0.48, 1],
  [0.84, 2],
  [1.22, 3],
];

/** Quick bounces between places; everything on two feet or, `one`, on the right foot. */
const bounce = (
  places: readonly (readonly [number, number])[],
  o: { ground: number; flight: number; rise: number; lift: number; depth: number; one?: boolean },
) => {
  const s = new Stage();
  const period = o.ground + o.flight;
  if (o.one) s.hang(0, 'L', BEHIND, 0.1);
  places.forEach(([x, z], i) =>
    s.leap(i * period + o.ground, (i + 1) * period, o.rise, x, z, {
      one: o.one ? 'R' : undefined,
      half: 0.09,
      load: o.depth,
      give: o.depth,
      lift: o.lift,
    }),
  );
  return s;
};

const lineHops = (one: boolean) => () => {
  const s = new Steps({ swing: 0.55, lift: 0.03, rise: 0.05 });
  if (one) s.hang('L', [0.1, 0.3, -0.24]);
  for (const z of [0.14, -0.14]) {
    if (one) s.step('R', 0, z, { rise: 0.07 });
    else s.hop(0, z, { half: 0.07 });
  }
  return runDrill({
    steps: s,
    land: one ? 0.055 : 0.035,
    height: 0.86,
    arms: 'hop',
    props: ({ eq }) => showLine(eq, false),
    phases: [
      [0, 3],
      [0.4, 0],
      [0.95, 1],
      [1.4, 2],
    ],
  });
};

export const JUMP_DRILLS: Record<string, () => ExerciseEvaluator> = {
  rapid_line_forward_back_hops: lineHops(false),
  single_leg_line_anterior_posterior: lineHops(true),
  line_scissor_quick_switches: () => {
    const s = new Steps({ swing: 0.6, lift: 0.05, rise: 0.04 });
    s.both(0.1, 0.24, -0.1, -0.2).both(0.1, -0.2, -0.1, 0.24);
    return runDrill({
      steps: s,
      land: 0.03,
      height: 0.83,
      props: ({ eq }) => showLine(eq, false),
      phases: [
        [0, 2],
        [0.45, 3],
        [0.98, 0],
        [1.45, 1],
      ],
    });
  },

  // --- Mini-hurdles -------------------------------------------------------
  linear_mini_hurdle_double_hops: () =>
    bounce(
      [
        [0, 0.8],
        [0, 1.6],
      ],
      { ground: 0.24, flight: 0.52, rise: 0.27, lift: 0.4, depth: 0.1 },
    ).build(1.52, {
      travel: [0, 1.6],
      peak: 1.5,
      back: -0.6,
      elbow: 0.9,
      props: laneWith(1.6, hurdleRow(0.8)),
      phases: every(0.76, 1.52, [
        [0, 2],
        [0.1, 3],
        [0.26, 0],
        [0.4, 1],
      ]),
    }),
  linear_mini_hurdle_stick_hops: () =>
    new Stage()
      .leap(0.75, 1.3, 0.28, 0, 0.85, { half: 0.11, lift: 0.42, hold: 1, load: 0.26, give: 0.26 })
      .build(2.75, {
        travel: [0, 0.85],
        peak: 1.5,
        elbow: 0.8,
        props: laneWith(0.85, hurdleRow(0.85)),
        phases: [
          [0, 3],
          [0.35, 0],
          [0.75, 1],
          [1.25, 2],
          [2.55, 3],
        ],
      }),
  lateral_mini_hurdle_double_hops: () =>
    bounce(
      [
        [0.36, 0],
        [-0.36, 0],
      ],
      { ground: 0.5, flight: 0.54, rise: 0.3, lift: 0.44, depth: 0.22 },
    ).build(2.08, {
      peak: 1.7,
      back: -0.5,
      spread: 0.3,
      elbow: 0.8,
      drive: 0.1,
      floor: sideHurdle,
      phases: [
        [0, 0],
        [0.45, 1],
        [1.02, 2],
        [1.45, 3],
      ],
    }),
  lateral_mini_hurdle_continuous_rebound: () =>
    bounce(
      [
        [0.3, 0],
        [-0.3, 0],
      ],
      { ground: 0.17, flight: 0.43, rise: 0.21, lift: 0.36, depth: 0.05 },
    ).build(1.2, {
      swing: 0.35,
      elbow: 1.35,
      drive: 0.08,
      lean: 0.1,
      floor: sideHurdle,
      phases: [
        [0, 3],
        [0.15, 0],
        [0.6, 1],
        [0.75, 2],
      ],
    }),
  mini_hurdle_lateral_stick_hops: () => {
    const s = new Stage();
    for (const [k, x] of [
      [0, 0.36],
      [1, -0.36],
    ] as const) {
      const off = k * 2.5 + 0.7;
      s.leap(off, off + 0.54, 0.29, x, 0, { half: 0.1, lift: 0.43, hold: 0.95, give: 0.25 });
    }
    return s.build(5, {
      peak: 1.7,
      elbow: 0.8,
      drive: 0.1,
      floor: sideHurdle,
      phases: every(2.5, 5, [
        [0, 0],
        [0.7, 1],
        [1.22, 2],
        [2.35, 3],
      ]),
    });
  },
  single_leg_linear_mini_hurdle_hops: () =>
    bounce(
      [
        [0, 0.75],
        [0, 1.5],
      ],
      { ground: 0.34, flight: 0.5, rise: 0.25, lift: 0.38, depth: 0.12, one: true },
    ).build(1.68, {
      travel: [0, 1.5],
      peak: 1.4,
      back: -0.5,
      elbow: 1,
      props: laneWith(1.5, hurdleRow(0.75)),
      phases: every(0.84, 1.68, [
        [0, 2],
        [0.12, 0],
        [0.24, 3],
        [0.42, 1],
      ]),
    }),
  single_leg_lateral_mini_hurdle_hops: () =>
    bounce(
      [
        [0.28, 0],
        [-0.28, 0],
      ],
      { ground: 0.52, flight: 0.5, rise: 0.25, lift: 0.39, depth: 0.15, one: true },
    ).build(2.04, {
      peak: 1.4,
      back: -0.4,
      elbow: 0.9,
      spread: 0.4,
      drive: 0.1,
      floor: sideHurdle,
      phases: [
        [0, 0],
        [0.6, 1],
        [1, 2],
        [1.45, 3],
      ],
    }),
  mini_hurdle_wicket_sprint_run: () => {
    const gap = 0.75;
    const s = new Steps({ swing: 1.6, lift: 0.46, rise: 0.02 });
    for (let k = 1; k <= 4; k++) s.step(k % 2 ? 'L' : 'R', k % 2 ? 0.07 : -0.07, k * gap);
    return runDrill({
      steps: s,
      travel: [0, 4 * gap],
      height: 0.88,
      lean: 0.08,
      props: laneWith(4 * gap, hurdleRow(gap)),
      phases: every(1, 4, [
        [0, 2],
        [0.25, 3],
        [0.45, 0],
        [0.7, 1],
      ]),
    });
  },
  mini_hurdle_scissor_bounds: () => {
    const gap = 1.1;
    const s = new Steps({ swing: 1.62, lift: 0.5, rise: 0.16 });
    for (let k = 1; k <= 2; k++) s.step(k % 2 ? 'R' : 'L', k % 2 ? -0.08 : 0.08, k * gap);
    return runDrill({
      steps: s,
      travel: [0, 2 * gap],
      height: 0.88,
      lean: 0.12,
      armGain: 1.1,
      props: laneWith(2 * gap, hurdleRow(gap)),
      phases: [
        [0, 0],
        [0.5, 1],
        [0.95, 2],
        [1.35, 3],
      ],
    });
  },

  // --- Straight up --------------------------------------------------------
  countermovement_vertical_jump: () =>
    vertical({ rise: 0.42 }).build(2.5, { floor: open, phases: VERTICAL }),
  non_countermovement_squat_jump: () =>
    // Two seconds dead still in the squat, hands on the hips, then straight up.
    new Stage().leap(2.2, 2.72, 0.33, 0, 0).build(3.5, {
      points: [
        [0, -0.3],
        [1.97, -0.3],
        [2.95, -0.24],
        [3.45, -0.3],
      ],
      lean: [
        [0, 0.52],
        [1.97, 0.52],
        [2.22, 0.08],
        [2.7, 0.12],
        [2.95, 0.45],
        [3.45, 0.52],
      ],
      arms: 'hips',
      floor: open,
      phases: [
        [0, 0],
        [1.97, 1],
        [2.3, 2],
        [2.66, 3],
      ],
    }),
  tuck_jump: () =>
    new Stage().leap(0.7, 1.32, 0.42, 0, 0, { lift: 0.8, load: 0.26 }).build(2.5, {
      peak: 1.5,
      elbow: 0.7,
      floor: open,
      phases: VERTICAL,
    }),
  continuous_tuck_jump: () =>
    new Stage().leap(0.3, 0.92, 0.42, 0, 0, { lift: 0.8, load: 0.15, give: 0.15 }).build(0.92, {
      peak: 1.45,
      back: -0.3,
      elbow: 0.8,
      floor: open,
      phases: [
        [0, 3],
        [0.13, 0],
        [0.42, 1],
        [0.66, 2],
      ],
    }),
  star_jump: () => {
    const s = vertical({ rise: 0.42, load: 0.32 });
    s.hang(1, 'L', [0.5, 0.17, 0], 0.3).hang(1, 'R', [-0.5, 0.17, 0], 0.3);
    return s.build(2.5, {
      swing: [
        [0, 0.15],
        [0.46, 0.75],
        [0.72, 0.3],
        [1, 0],
        [1.3, 0.2],
        [1.6, 0.4],
        [2.1, 0.15],
      ],
      spread: [
        [0, 0.12],
        [0.46, 0.08],
        [1, 2.5],
        [1.4, 0.5],
        [1.8, 0.12],
      ],
      elbow: 0.12,
      floor: open,
      phases: [
        [0, 0],
        [0.48, 1],
        [0.9, 2],
        [1.12, 3],
      ],
    });
  },
  seal_jacks: () => {
    const s = new Steps({ swing: 0.6, lift: 0.03, rise: 0.05 });
    s.hop(0, 0, { half: 0.34 }).hop(0, 0, { half: 0.08 });
    return runDrill({
      steps: s,
      land: 0.035,
      height: 0.86,
      lean: 0.03,
      arms: 'swing',
      swing: Math.PI / 2 - 0.05,
      elbow: 0.05,
      // Wide apart at shoulder height with the feet out, a clap in front with the feet in.
      spread: [
        [0.05, -0.3],
        [1.05, 1.5],
        [1.2, 1.5],
        [1.95, -0.3],
      ],
      props: ({ eq }) => open(eq),
      phases: [
        [0, 3],
        [0.3, 0],
        [0.95, 1],
        [1.35, 2],
      ],
    });
  },
  single_leg_vertical_hop: () => {
    const s = new Stage().hang(0.3, 'L', BEHIND, 0.4);
    s.leap(0.7, 1.2, 0.27, 0, 0, { one: 'R', load: 0.18, give: 0.18, hold: 0.6 });
    s.hang(0.88, 'L', KNEE_UP, 0.32).hang(1.6, 'L', BEHIND, 0.45);
    return s.build(2.9, {
      floor: open,
      rest: 0.3,
      phases: [
        [0, 0],
        [0.5, 1],
        [0.84, 2],
        [1.16, 3],
      ],
    });
  },
  weighted_dumbbell_jump_squat: () =>
    vertical({ rise: 0.24 }).build(2.4, {
      floor: open,
      swing: 0.02,
      spread: 0.22,
      elbow: 0,
      finish: holding('dumbbells'),
      phases: [
        [0, 0],
        [0.48, 1],
        [0.78, 2],
        [1.08, 3],
      ],
    }),
  trap_bar_jump: () =>
    vertical({ rise: 0.18, load: 0.26 }).build(2.6, {
      swing: 0.08,
      spread: 0.3,
      elbow: 0,
      finish: holding('trap_bar'),
      phases: [
        [0, 0],
        [0.48, 1],
        [0.76, 2],
        [1.04, 3],
      ],
    }),
  barbell_jump_squat: () =>
    vertical({ rise: 0.2 }).build(2.4, {
      finish: barOnBack,
      phases: [
        [0, 0],
        [0.48, 1],
        [0.76, 2],
        [1.06, 3],
      ],
    }),
  snap_down_altitude_drop: () =>
    new Stage().feet(0, 0, 0, { half: 0.16 }).build(3, {
      points: [
        [0, 0.075],
        [0.6, 0.075],
        [0.8, -0.27],
        [1.9, -0.27],
        [2.6, 0.075],
      ],
      swing: [
        [0, 2.95],
        [0.6, 2.95],
        [0.84, -0.8],
        [1.9, -0.8],
        [2.6, 2.95],
      ],
      lean: [
        [0, 0.02],
        [0.6, 0.02],
        [0.8, 0.52],
        [1.9, 0.52],
        [2.6, 0.02],
      ],
      elbow: 0.2,
      floor: open,
      phases: [
        [0, 0],
        [0.6, 1],
        [0.82, 2],
        [1.9, 3],
      ],
    }),
  single_leg_snap_down_stick: () => {
    const s = new Stage().feet(0, 0, 0, { half: 0.09, swing: 0.55 });
    s.hang(0.86, 'L', [0.1, 0.34, 0.2], 0.28).foot(3.45, 'L', 0.09, 0, { swing: 0.5, lift: 0 });
    return s.build(3.8, {
      points: [
        [0, 0.075],
        [0.6, 0.075],
        [0.82, -0.2],
        [2.85, -0.2],
        [3.5, 0.075],
      ],
      swing: [
        [0, 2.95],
        [0.6, 2.95],
        [0.86, -0.6],
        [2.85, -0.6],
        [3.5, 2.95],
      ],
      lean: [
        [0, 0.02],
        [0.6, 0.02],
        [0.82, 0.42],
        [2.85, 0.42],
        [3.5, 0.02],
      ],
      elbow: 0.2,
      floor: open,
      phases: [
        [0, 0],
        [0.6, 1],
        [0.84, 2],
        [2.85, 3],
      ],
    });
  },
  basketball_rebound_tip_jumps: () =>
    bounce(
      [
        [0, 0],
        [0, 0],
      ],
      { ground: 0.24, flight: 0.5, rise: 0.27, lift: 0.26, depth: 0.09 },
    ).build(1.48, {
      swing: every<number>(0.74, 1.48, [
        [0.1, 2.35],
        [0.49, 2.95],
      ]),
      elbow: every<number>(0.74, 1.48, [
        [0.1, 0.85],
        [0.49, 0.05],
      ]),
      lean: 0.06,
      floor: open,
      phases: [
        [0, 0],
        [0.3, 1],
        [0.72, 2],
        [0.96, 3],
      ],
    }),
  volleyball_block_jump_rebounds: () =>
    new Stage().leap(0.55, 1.09, 0.35, 0, 0, { load: 0.22, half: 0.16 }).build(1.75, {
      // Hands wait beside the shoulders and press up over the net without a backswing.
      swing: [
        [0.4, 0.75],
        [0.8, 2.9],
        [0.95, 2.9],
        [1.3, 0.75],
      ],
      elbow: [
        [0.4, 1.95],
        [0.8, 0],
        [0.95, 0],
        [1.3, 1.95],
      ],
      spread: 0.25,
      lean: [
        [0.3, 0.26],
        [0.6, 0.03],
        [1.05, 0.05],
        [1.3, 0.24],
      ],
      floor: open,
      phases: [
        [0, 0],
        [0.36, 1],
        [0.72, 2],
        [1.02, 3],
      ],
    }),
  soccer_header_approach_jump: () => {
    const s = new Stage();
    s.foot(0.4, 'L', 0.09, 0.45).foot(0.75, 'R', -0.12, 0.95).foot(0.88, 'L', 0.12, 1.05);
    s.leap(1.08, 1.62, 0.35, 0, 1.25, { load: 0.2, prep: 0.2 });
    return s.build(2.9, {
      travel: [0, 1.25],
      swing: [
        [0, 0.1],
        [0.85, -0.7],
        [1.12, 1.2],
        [1.5, 1],
        [1.9, 0.2],
      ],
      // Elbows out for balance; the trunk arches back and snaps through at the top.
      spread: [
        [0.85, 0.2],
        [1.25, 1.05],
        [1.55, 1],
        [1.9, 0.15],
      ],
      elbow: 1.2,
      lean: [
        [0, 0.14],
        [0.5, 0.26],
        [0.9, 0.16],
        [1.26, -0.2],
        [1.42, 0.34],
        [1.84, 0.4],
        [2.4, 0.14],
      ],
      props: runningLane(1.25),
      phases: [
        [0, 0],
        [0.75, 1],
        [1.12, 2],
        [1.56, 3],
      ],
    });
  },

  // --- Forward ------------------------------------------------------------
  repeated_broad_jump: () => {
    const s = new Stage();
    for (const k of [0, 1]) {
      s.leap(k * 0.98 + 0.4, (k + 1) * 0.98, 0.2, 0, (k + 1) * 1.1, { load: 0.22, give: 0.22 });
    }
    return s.build(1.96, {
      travel: [0, 2.2],
      smooth: 0.5,
      peak: 1.9,
      lean: every<number>(0.98, 1.96, [
        [0.2, 0.42],
        [0.45, 0.4],
        [0.8, 0.12],
      ]),
      props: runningLane(2.2),
      phases: [
        [0, 0],
        [0.4, 1],
        [0.95, 2],
        [1.2, 3],
      ],
    });
  },
  single_leg_broad_jump: () => {
    const s = new Stage().hang(0.3, 'L', BEHIND, 0.4);
    s.leap(0.8, 1.32, 0.16, 0, 0.9, { one: 'R', load: 0.2, give: 0.2, hold: 2, prep: 0.28 });
    s.hang(1.02, 'L', KNEE_UP, 0.36).hang(1.7, 'L', BEHIND, 0.45);
    return s.build(4.3, {
      travel: [0, 0.9],
      peak: 1.9,
      rest: 0.3,
      props: runningLane(0.9),
      phases: [
        [0, 0],
        [0.6, 1],
        [0.84, 2],
        [1.28, 3],
      ],
    });
  },
  single_leg_triple_bound: () => {
    const s = new Stage().hang(0.3, 'L', BEHIND, 0.4);
    [0, 1, 2].forEach((k) => {
      const off = 0.75 + k * 0.76;
      s.leap(off, off + 0.46, 0.17, 0, (k + 1) * 0.85, {
        one: 'R',
        load: 0.15,
        give: k === 2 ? 0.2 : 0.13,
        hold: k === 2 ? 1.1 : 0,
      });
      s.hang(off + 0.2, 'L', KNEE_UP, 0.34).hang(off + 0.58, 'L', BEHIND, 0.34);
    });
    return s.build(4.5, {
      travel: [0, 2.55],
      peak: 1.1,
      back: -0.25,
      elbow: 0.8,
      props: runningLane(2.55),
      phases: [
        [0, 0],
        [1.22, 1],
        [1.98, 2],
        [2.72, 3],
      ],
    });
  },
  broad_jump_to_vertical_jump: () => {
    const s = new Stage().leap(0.7, 1.22, 0.18, 0, 0.95, { give: 0.22 });
    return s.leap(1.56, 2.16, 0.42, 0, 1.05, { load: 0.24 }).build(3.4, {
      travel: [0, 1.05],
      smooth: 0.5,
      props: runningLane(1.05),
      phases: [
        [0, 0],
        [1.16, 1],
        [1.4, 2],
        [2.1, 3],
      ],
    });
  },
  volleyball_three_step_approach_jump: () => {
    const s = new Stage();
    // Short left, long low right, left closes beside it, both arms far behind.
    s.foot(0.45, 'L', 0.09, 0.4).foot(0.88, 'R', -0.13, 1.15, { swing: 0.5, lift: 0.08 });
    s.foot(1.06, 'L', 0.15, 1.3, { swing: 0.45, lift: 0.08 });
    return s.leap(1.28, 1.9, 0.44, 0, 1.45, { load: 0.24, prep: 0.2 }).build(3.2, {
      travel: [0, 1.45],
      swing: [
        [0, 0.1],
        [0.45, 0.6],
        [0.9, -1.15],
        [1.08, -1.15],
        [1.32, 1.7],
        [1.6, 2.95],
        [1.95, 1.3],
        [2.3, 0.1],
      ],
      elbow: 0.25,
      props: runningLane(1.45),
      phases: [
        [0, 0],
        [0.45, 1],
        [1.1, 2],
        [1.84, 3],
      ],
    });
  },
  swimming_streamline_block_start: () => {
    const s = new Stage();
    s.leap(1.1, 1.72, 0.2, 0, 1.3, { half: 0.11 });
    s.foot(2.65, 'R', -0.1, 1.08).foot(2.95, 'L', 0.1, 1.5);
    return s.build(3.4, {
      travel: [0, 1.3],
      smooth: 0.5,
      points: [
        [0, -0.3],
        [0.86, -0.32],
        [1.96, -0.22],
        [2.45, -0.04],
        [3.2, -0.28],
      ],
      lean: [
        [0, 1.05],
        [0.86, 1.1],
        [1.14, 0.85],
        [1.45, 0.62],
        [1.74, 0.25],
        [1.96, 0.35],
        [2.5, 0.15],
        [3.2, 0.95],
      ],
      // Hands low by the front foot, then arms locked behind the ears for the whole flight.
      swing: [
        [0, 1.05],
        [0.9, 1.05],
        [1.2, 2.3],
        [1.45, 2.5],
        [1.68, 2.85],
        [2, 1.2],
        [2.5, 0.2],
        [3.2, 1],
      ],
      spread: [
        [0.9, 0.05],
        [1.2, -0.12],
        [1.66, -0.12],
        [2, 0.1],
      ],
      elbow: 0.03,
      props: runningLane(1.3),
      phases: [
        [0, 0],
        [1, 1],
        [1.28, 2],
        [1.68, 3],
      ],
    });
  },

  // --- Turning ------------------------------------------------------------
  rotational_180_jump: () => {
    const s = new Stage();
    s.leap(0.7, 1.28, 0.34, 0, 0, { spin: true, yaw: Math.PI, hold: 0.55, give: 0.24 });
    s.leap(2.9, 3.48, 0.34, 0, 0, { spin: true, yaw: 0, hold: 0.55, give: 0.24 });
    return s.build(4.4, {
      peak: 1.7,
      yaw: turning([
        [0.72, 0],
        [1.26, Math.PI],
        [2.92, Math.PI],
        [3.46, 0],
      ]),
      floor: open,
      phases: [
        [0, 0],
        [0.7, 1],
        [1.24, 2],
        [2.45, 3],
      ],
    });
  },
  quarter_turn_90_jump: turnJump(Math.PI / 2, false, 0.5, [
    [0, 0],
    [0.7, 1],
    [1.12, 2],
    [1.95, 3],
  ]),
  ninety_degree_turn_hop_and_stick: turnJump(Math.PI / 2, true, 2.75, [
    [0, 0],
    [0.5, 1],
    [0.92, 2],
    [1.2, 3],
  ]),

  // --- Side to side -------------------------------------------------------
  lateral_skater_bound_stick: bounds({
    reach: 0.45,
    ground: 1.75,
    flight: 0.42,
    rise: 0.12,
    hold: 0.9,
    arms: 'hold',
    phases: every(2.17, 4.34, [
      [0, 2],
      [1.25, 3],
      [1.5, 0],
      [1.75, 1],
    ]),
  }),
  continuous_lateral_skater_bounds: bounds({
    reach: 0.48,
    ground: 0.4,
    flight: 0.4,
    rise: 0.11,
    depth: 0.17,
    lean: 0.36,
    trail: [-0.34, 0.12, -0.3],
    phases: [
      [0, 3],
      [0.3, 0],
      [0.76, 1],
      [1.1, 2],
    ],
  }),
  diagonal_45_skater_bound: bounds({
    reach: 0.4,
    ahead: 0.8,
    ground: 0.75,
    flight: 0.45,
    rise: 0.13,
    phases: every(1.2, 2.4, [
      [0, 2],
      [0.3, 3],
      [0.5, 0],
      [0.75, 1],
    ]),
  }),
  heiden_lateral_power_bound: bounds({
    reach: 0.68,
    ground: 0.95,
    flight: 0.52,
    rise: 0.15,
    depth: 0.3,
    lean: 0.68,
    trail: [-0.42, 0.14, -0.26],
    phases: every(1.47, 2.94, [
      [0, 3],
      [0.35, 0],
      [0.75, 1],
      [1, 2],
    ]),
  }),
  lateral_hop_and_stick_balance: bounds({
    reach: 0.32,
    ground: 3.4,
    flight: 0.4,
    rise: 0.13,
    hold: 2.5,
    depth: 0.17,
    lean: 0.3,
    // The free knee is held up in front instead of trailing behind.
    trail: [-0.08, 0.34, 0.12],
    arms: 'hold',
    phases: every(3.8, 7.6, [
      [0, 2],
      [0.3, 3],
      [2.8, 0],
      [3.4, 1],
    ]),
  }),
  hockey_lateral_push_off_glide: () => {
    // Pushes the leg out straight to the side, then settles on the other one without rising.
    const s = new Stage();
    for (const [side, away, x, t] of [
      ['L', 'R', 0.42, 0],
      ['R', 'L', -0.42, 1.5],
    ] as const) {
      const out = side === 'L' ? -1 : 1;
      s.foot(t + 0.55, side, x, 0.1, { swing: 0.5, lift: 0.06 });
      s.hang(t + 0.85, away, [out * 0.55, 0.05, -0.18], 0.32);
      s.hang(t + 1.45, away, [out * 0.06, 0.1, -0.12], 0.5);
    }
    return s.build(3, {
      points: [
        [0, -0.24],
        [1.5, -0.24],
      ],
      lean: 0.82,
      smooth: 0.6,
      drive: 0,
      swing: 0.9,
      elbow: 0.8,
      spread: 0.35,
      chestTurn: [
        [0.7, -0.35],
        [2.2, 0.35],
      ],
      floor: open,
      phases: every(1.5, 3, [
        [0, 0],
        [0.2, 1],
        [0.6, 2],
        [1.2, 3],
      ]),
    });
  },
};
