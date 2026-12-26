import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import {
  mountHeldEquipment,
  placeMiniHurdles,
} from '@/reboot/workout/studio3d/animations/builders/common';
import {
  act,
  mirrored,
  type Key,
} from '@/reboot/workout/studio3d/animations/builders/athletic/acts';
import { Course, type Point } from '@/reboot/workout/studio3d/animations/builders/athletic/course';
import { Stage } from '@/reboot/workout/studio3d/animations/builders/athletic/leaps';
import {
  gait,
  says,
  times,
  type Gait,
  type Step,
  type Way,
} from '@/reboot/workout/studio3d/animations/builders/athletic/track/gait';
import {
  A,
  LEAD,
  SPRINT,
  SPRINT_WAY,
  TRAIL,
} from '@/reboot/workout/studio3d/animations/builders/athletic/track/runs';
import {
  along,
  hold,
  openFloor,
  type TrackDrill,
  type TrackDrills,
} from '@/reboot/workout/studio3d/animations/builders/athletic/track/scene';

/** Hurdle mobility walkovers, lead/trail leg mechanics, 3/7/8-step approaches, C-skips & curved runs. */

const TALL: Gait = { height: 0.89, lean: 0.04, armGain: 0.8 };
const LOW_WAY: Way = [[0.5, [0.08, 0.1, 0.02]]];

const OVERHEAD_DOWEL = (pose: RigPose, { eq }: { eq: EquipmentSet }) => {
  const up = pose.head.clone().sub(pose.ribcage).normalize();
  const top = pose.ribcage
    .clone()
    .addScaledVector(up, 0.42)
    .addScaledVector(pose.torsoForward, 0.04);
  pose.handL.copy(top).addScaledVector(pose.torsoRight, -0.34);
  pose.handR.copy(top).addScaledVector(pose.torsoRight, 0.34);
  pose.elbowPoleL.set(0.8, 0.1, -0.4).normalize();
  pose.elbowPoleR.set(-0.8, 0.1, -0.4).normalize();
  mountHeldEquipment(eq, pose, 'dowel', { grip: 'pronated' });
};

/** Arc of `n` points along a circle of radius `r`, used for curved sprint/hurdle tracks. */
const curveArc = (r: number, from: number, to: number, n: number, cx = 0, cz = 0): Point[] =>
  Array.from({ length: n }, (_, i) => {
    const a = from + ((to - from) * (i + 1)) / n;
    return [cx + r * Math.sin(a), cz + r * Math.cos(a)];
  });

/** Curved 200m/400m sprint oval with inward centripetal bank. */
const curvedBend = (withHurdles = false, wicketHeight = 1.0): TrackDrill => ({
  seconds: 4.4,
  make: () => {
    const c = new Course([0.95, -0.95], 0);
    c.label(0)
      .curve(curveArc(1.15, Math.PI / 2, 0, 5, -0.2, -0.95), { steps: 5 })
      .label(1)
      .curve(curveArc(1.15, 0, -Math.PI / 2, 5, -0.2, -0.95), { steps: 5 })
      .label(2)
      .curve(curveArc(1.15, -Math.PI / 2, -Math.PI, 5, -0.2, 0.95), { steps: 5 })
      .label(3)
      .curve(curveArc(1.15, Math.PI, Math.PI / 2, 5, -0.2, 0.95), { steps: 5 });
    return c.build({
      cones: [
        [0.45, -0.55],
        [0.45, 0.55],
        [-0.85, 0.55],
        [-0.85, -0.55],
      ],
      sideLean: 0.18,
      armGain: 1.0,
      props: (frame) => {
        openFloor(frame.eq);
        const cones = frame.eq.use('agilityCones');
        [
          [0.45, -0.55],
          [0.45, 0.55],
          [-0.85, 0.55],
          [-0.85, -0.55],
        ].forEach(([x, z], i) => {
          const [vx, vz] = frame.view(x, z);
          cones.cones[i].visible = true;
          cones.cones[i].position.set(vx, 0, vz);
        });
        if (withHurdles) {
          const [hx, hz] = frame.view(-0.2, 0.2);
          placeMiniHurdles(frame.eq, [[hx, hz, 0]]).root.scale.set(1, wicketHeight, 1);
        }
      },
    });
  },
});

/** Forward or backward hurdle walkover: high hip-flexed clearance over 0.21m mini-hurdles. */
const linearWalkover = (o: {
  backward?: boolean;
  doubleTap?: boolean;
  dowel?: boolean;
  tall?: number;
}): TrackDrill => {
  const { backward = false, doubleTap = false, dowel = false, tall = 1.0 } = o;
  const dir = backward ? -1 : 1;
  const leadWay: Way = backward
    ? [
        [0.3, [0.16, 0.5, 0.14], 0.5],
        [0.62, [0.22, 0.52, -0.2], 0.4],
      ]
    : [
        [0.32, [0.1, 0.52, 0.04]],
        [0.65, [0.1, 0.52, 0.36]],
      ];
  const trailWay: Way = backward
    ? [
        [0.32, [0.34, 0.5, 0.16], 0.95],
        [0.64, [0.3, 0.52, -0.22], 0.85],
      ]
    : [
        [0.32, [0.34, 0.52, -0.14], 1.0],
        [0.64, [0.32, 0.52, 0.24], 0.85],
      ];
  const stepA: Step = {
    dt: doubleTap ? 0.66 : 0.84,
    len: dir * 0.72,
    contact: doubleTap ? 0.14 : 0.84,
    skip: doubleTap ? 0.32 : undefined,
    rise: doubleTap ? 0.03 : 0,
    side: 'L',
    way: leadWay,
    says: [
      [0, 0],
      [0.28, 1],
    ],
  };
  const stepB: Step = {
    dt: doubleTap ? 0.62 : 0.78,
    len: dir * 0.28,
    contact: doubleTap ? 0.14 : 0.78,
    skip: doubleTap ? 0.3 : undefined,
    rise: doubleTap ? 0.03 : 0,
    side: 'R',
    way: trailWay,
    says: [
      [0, 2],
      [0.32, 3],
    ],
  };
  return gait([stepA, stepB], {
    ...TALL,
    tall,
    hurdles: [dir * 0.36],
    ...(dowel ? { finish: OVERHEAD_DOWEL } : {}),
  });
};

/** Lateral uncrossed walkover across a mini-hurdle at x = 0 (feet clear well above y = 0.21m). */
const lateralWalkover = (o: { skip?: boolean; dowel?: boolean } = {}): TrackDrill => {
  const { skip = false, dowel = false } = o;
  const total = skip ? 2.8 : 3.2;
  const q = total / 4;
  const arc = (t0: number, side: Side, fromX: number, toX: number): Key[] => {
    const midX = (fromX + toX) / 2;
    const s = side === 'L' ? 1 : -1;
    return [
      { t: t0, feet: { [side]: [fromX, 0, 0.04] } },
      { t: t0 + q * 0.28, feet: { [side]: [fromX + (toX - fromX) * 0.2, 0.4, 0.08] } },
      {
        t: t0 + q * 0.5,
        feet: { [side]: [midX, 0.44, 0.1] },
        knees: { [side]: [s * 0.65, 0.55, 0.52] },
      },
      { t: t0 + q * 0.74, feet: { [side]: [fromX + (toX - fromX) * 0.82, 0.34, 0.08] } },
      { t: t0 + q * 0.94, feet: { [side]: [toX, 0, 0.04] } },
    ];
  };
  const bounce = skip ? 0.025 : 0;
  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys: [
          {
            t: 0,
            hips: [0.3, 0.85, 0],
            lean: 0.05,
            arms: dowel ? [2.8, 0.15, 0.35] : [0.3, 1.35, 0.22],
            feet: { L: [0.42, 0, 0.04], R: [0.22, 0, 0.04] },
          },
          ...arc(0, 'R', 0.22, -0.42),
          { t: q, hips: [0, 0.85 + bounce, 0], feet: { L: [0.42, 0, 0.04], R: [-0.42, 0, 0.04] } },
          ...arc(q, 'L', 0.42, -0.22),
          { t: 2 * q, hips: [-0.3, 0.85, 0], feet: { L: [-0.22, 0, 0.04], R: [-0.42, 0, 0.04] } },
          ...arc(2 * q, 'L', -0.22, 0.42),
          {
            t: 3 * q,
            hips: [0, 0.85 + bounce, 0],
            feet: { L: [0.42, 0, 0.04], R: [-0.42, 0, 0.04] },
          },
          ...arc(3 * q, 'R', -0.42, 0.22),
        ],
        phases: [
          [0, 0],
          [q, 1],
          [2 * q, 2],
          [3 * q, 3],
        ],
        props: ({ eq }) => {
          openFloor(eq);
          placeMiniHurdles(eq, [[0, 0.04, Math.PI / 2]]).root.scale.set(1, 1.35, 1);
        },
        ...(dowel ? { finish: OVERHEAD_DOWEL } : {}),
      }),
  };
};

/** Side-of-hurdle lead or trail leg march/skip. */
const sideRailDrill = (kind: 'lead' | 'trail', side: Side, skipMode = false): TrackDrill => {
  const s = side === 'L' ? 1 : -1;
  const off: Side = side === 'L' ? 'R' : 'L';
  const way = kind === 'lead' ? LEAD : TRAIL;
  const stepActive: Step = {
    dt: skipMode ? 0.62 : 0.82,
    len: 0.56,
    contact: skipMode ? 0.14 : 0.84,
    skip: skipMode ? 0.3 : undefined,
    rise: skipMode ? 0.04 : 0,
    side,
    way,
    says: [
      [0, 0],
      [0.24, 1],
    ],
  };
  const stepSupport: Step = {
    dt: skipMode ? 0.62 : 0.82,
    len: 0.56,
    contact: skipMode ? 0.14 : 0.84,
    skip: skipMode ? 0.3 : undefined,
    rise: skipMode ? 0.04 : 0,
    side: off,
    way: LOW_WAY,
    says: [
      [0, 2],
      [0.3, 3],
    ],
  };
  return gait([stepActive, stepSupport], {
    ...TALL,
    tall: 1.0,
    hurdles: [0.64],
    aside: s * 0.48,
  });
};

/** 3-step walking or skipping hurdle rhythm cadence. */
const threeStepCadence = (skipping: boolean): TrackDrill => {
  const base: Step = skipping
    ? { dt: 0.56, len: 0.54, contact: 0.16, skip: 0.28, rise: 0.04, way: A }
    : { dt: 0.62, len: 0.48, contact: 0.38, way: A };
  const list: Step[] = [
    says({ ...base, way: LEAD }, [0, 3]),
    says(
      { ...base, way: TRAIL, dt: base.dt + 0.12, len: 0.76, rise: skipping ? 0.09 : 0.02 },
      [0, 0],
    ),
    says({ ...base }, [0, 1]),
    says({ ...base }, [0, 2]),
  ];
  return gait(list, {
    ...TALL,
    tall: 1.0,
    hurdles: [0.48 + 0.38],
  });
};

/** 7- or 8-step approach from 4-point start to first hurdle clearance. */
const blockToHurdle = (stepsBefore: 7 | 8): TrackDrill => {
  const count = stepsBefore === 8 ? 5 : 3;
  const list: Step[] = [
    ...times(count, (i) => ({
      ...SPRINT,
      dt: i < 2 ? 0.38 : 0.34,
      len: i < 2 ? 0.64 : 0.84,
      way: i === count - 1 ? TRAIL : i === count - 2 ? LEAD : SPRINT_WAY,
      says:
        i === 0
          ? ([[0, 0]] as const)
          : i === 1
            ? ([[0, 1]] as const)
            : i === count - 2
              ? ([[0, 2]] as const)
              : undefined,
    })),
    says({ ...SPRINT, dt: 0.48, len: 1.55, contact: 0.14, rise: 0.16 }, [0, 3]),
  ];
  const distBefore = list.slice(0, count).reduce((acc, s) => acc + s.len, 0);
  const total = list.reduce((acc, s) => acc + s.dt, 0);
  return gait(list, {
    height: 0.88,
    lean: [
      [0, 0.3],
      [total * 0.42, 0.16],
      [total * 0.78, 0.16],
      [total * 0.98, 0.3],
    ],
    tall: 1.35,
    wide: 1.3,
    hurdles: [distBefore + 0.78],
  });
};

/** Single-leg mini-hurdle linear rebound hops (left or right). */
const singleLegHurdleRebound = (side: Side): TrackDrill => {
  const total = 1.68;
  const dist = 1.8;
  const sx = side === 'L' ? 0.08 : -0.08;
  const free = side === 'L' ? 'R' : 'L';
  return {
    seconds: total,
    make: () => {
      const s = new Stage();
      s.hang(0.05, free, [-sx, 0.34, 0.12], 0.25);
      s.leap(0.24, 0.68, 0.24, sx, 0.9, {
        one: side,
        load: 0.1,
        prep: 0.18,
        give: 0.1,
        soak: 0.14,
      });
      s.hang(0.84, free, [-sx, 0.34, 0.12], 0.25);
      s.leap(1.08, 1.52, 0.24, sx, dist, {
        one: side,
        load: 0.1,
        prep: 0.18,
        give: 0.1,
        soak: 0.14,
      });
      return s.build(total, {
        travel: [0, dist],
        props: along({ travel: dist, hurdles: [0.46, 1.36], tall: 1.0 }),
        phases: [
          [0, 0],
          [0.24, 1],
          [0.52, 2],
          [0.84, 3],
          [1.08, 1],
          [1.36, 2],
        ],
      });
    },
  };
};

export const HURDLE_DRILLS: TrackDrills = {
  // Curved runs & bends
  track_curve_running_lean_drill: curvedBend(false),
  tf_wicket_curved_bend_exit_frequency: curvedBend(true, 0.85),
  tf_hurdle_400m_curve_inward_lean_rhythm: curvedBend(true, 2.0),

  // Gerard Mach C-skips
  tf_mach_c_skip_alternating_hip_whip: gait(
    times(2, {
      dt: 0.78,
      len: 0.48,
      contact: 0.12,
      skip: 0.38,
      rise: 0.05,
      way: [
        [0.34, [0.09, 0.46, 0.24]],
        [0.72, [0.44, 0.46, 0.02], 1.3],
      ],
      says: [
        [0, 3],
        [0.12, 0],
        [0.38, 1],
        [0.62, 2],
      ],
    }),
    { ...TALL, armGain: 0.75 },
  ),
  tf_mach_c_skip_advancing_figure_eight: gait(
    times(2, {
      dt: 0.84,
      len: 0.56,
      contact: 0.12,
      skip: 0.42,
      rise: 0.05,
      way: [
        [0.28, [0.38, 0.44, -0.06], 1.2],
        [0.66, [0.09, 0.46, 0.28], 0.1],
      ],
      says: [
        [0, 3],
        [0.14, 0],
        [0.42, 1],
        [0.68, 2],
      ],
    }),
    { ...TALL, armGain: 0.75 },
  ),

  // Hurdle walkovers (forward, backward, lateral, dowel, pendulum)
  tf_hurdle_forward_tall_posture_walkover: linearWalkover({}),
  tf_hurdle_forward_double_tap_walkover: linearWalkover({ doubleTap: true }),
  tf_hurdle_forward_overhead_dowel_walkover: linearWalkover({ dowel: true }),
  tf_hurdle_backward_retreat_hip_extension_walk: linearWalkover({ backward: true }),
  tf_hurdle_backward_dowel_posture_walkover: linearWalkover({ backward: true, dowel: true }),
  run_prerace_hurdle_hip_mobility_walkover: linearWalkover({ tall: 1.0 }),
  tf_hurdle_lateral_uncrossed_lead_trail_walk: lateralWalkover(),
  tf_hurdle_lateral_skip_rhythm_walkover: lateralWalkover({ skip: true }),
  tf_hurdle_lateral_dowel_posture_walkover: lateralWalkover({ dowel: true }),
  badminton_mini_hurdle_chasse_step_over: lateralWalkover({ skip: true }),

  // Over-and-back pendulum stepover over single hurdle at z = 0
  tf_hurdle_over_and_back_pendulum_stepover: {
    seconds: 2.8,
    make: () =>
      act({
        total: 2.8,
        keys: [
          {
            t: 0,
            hips: [0, 0.87, -0.2],
            lean: 0.05,
            arms: [0.3, 1.4, 0.18],
            feet: { L: [0.14, 0, -0.22], R: [-0.14, 0, -0.22] },
          },
          {
            t: 0.35,
            hips: [0, 0.88, -0.02],
            feet: { L: [0.14, 0.44, 0.02], R: [-0.14, 0, -0.22] },
          },
          { t: 0.7, hips: [0, 0.86, 0.16], feet: { L: [0.14, 0, 0.22], R: [-0.14, 0, -0.22] } },
          { t: 1.05, hips: [0, 0.88, 0.18], feet: { L: [0.14, 0, 0.22], R: [-0.22, 0.44, 0.02] } },
          { t: 1.4, hips: [0, 0.86, 0.2], feet: { L: [0.14, 0, 0.22], R: [-0.14, 0, 0.22] } },
          { t: 1.75, hips: [0, 0.88, 0.02], feet: { L: [0.14, 0, 0.22], R: [-0.2, 0.44, 0.02] } },
          { t: 2.1, hips: [0, 0.86, -0.14], feet: { L: [0.14, 0, 0.22], R: [-0.14, 0, -0.22] } },
          { t: 2.45, hips: [0, 0.88, -0.18], feet: { L: [0.2, 0.44, 0.02], R: [-0.14, 0, -0.22] } },
        ],
        phases: [
          [0, 0],
          [0.7, 1],
          [1.4, 2],
          [2.1, 3],
        ],
        props: ({ eq }) => {
          openFloor(eq);
          placeMiniHurdles(eq, [[0, 0, 0]]).root.scale.set(1, 0.85, 1);
        },
      }),
  },

  // Lead & trail leg drills + iso hold
  tf_hurdle_lead_leg_left_side_attack_march: sideRailDrill('lead', 'L'),
  tf_hurdle_lead_leg_right_side_attack_march: sideRailDrill('lead', 'R'),
  tf_hurdle_trail_leg_left_isolated_hip_circle: sideRailDrill('trail', 'L'),
  tf_hurdle_trail_leg_right_isolated_hip_circle: sideRailDrill('trail', 'R'),
  tf_hurdle_trail_leg_side_rail_continuous_skip: sideRailDrill('trail', 'R', true),
  tf_hurdle_trail_leg_iso_abduction_hold: hold(
    {
      hips: [0.04, 0.88, 0],
      lean: 0.04,
      side: 0.05,
      arms: { L: [0.7, 1.5, 0.22], R: [-0.55, 1.35, 0.2] },
      feet: { L: [0.1, 0, 0], R: [-0.46, 0.54, 0.08] },
      heel: { L: 0.14, R: 0 },
      toes: { L: 0.06, R: -1.35 },
      knees: { L: [0.1, 0.1, 1], R: [-0.85, 0.45, 0.26] },
    },
    {
      props: ({ eq }) => {
        openFloor(eq);
        placeMiniHurdles(eq, [[-0.44, 0.04, 0]]).root.scale.set(1, 1.5, 1);
      },
    },
  ),

  // Lead-arm watch-check pocket sweep coordination
  tf_hurdle_lead_arm_pocket_sweep_coordination: {
    seconds: 2.2,
    make: () =>
      act({
        total: 2.2,
        keys: [
          {
            t: 0,
            hips: [0, 0.86, 0],
            lean: 0.14,
            feet: { L: [0.16, 0, 0.14], R: [-0.16, 0, -0.14] },
            arms: { L: [-0.6, 1.45, 0.14], R: [0.85, 1.35, 0.14] },
          },
          {
            t: 0.55,
            hips: [0, 0.84, 0.06],
            lean: 0.3,
            turn: -0.25,
            feet: { L: [0.16, 0.5, 0.42], R: [-0.16, 0, -0.14] },
            arms: { L: [-0.85, 1.5, 0.18], R: [1.55, 1.15, 0.08] },
          },
          {
            t: 1.05,
            hips: [0, 0.86, 0.04],
            lean: 0.18,
            turn: 0.22,
            feet: { L: [0.16, 0, 0.18], R: [-0.28, 0.42, 0.08] },
            arms: { L: [0.95, 1.45, 0.14], R: [-0.95, 1.6, 0.22] },
          },
          ...mirrored([]),
          {
            t: 1.65,
            hips: [0, 0.86, 0],
            lean: 0.14,
            turn: 0,
            feet: { L: [0.16, 0, 0.14], R: [-0.16, 0, -0.14] },
            arms: { L: [-0.6, 1.45, 0.14], R: [0.85, 1.35, 0.14] },
          },
        ],
        phases: [
          [0, 0],
          [0.52, 1],
          [1.02, 2],
          [1.58, 3],
        ],
        props: ({ eq }) => {
          openFloor(eq);
          placeMiniHurdles(eq, [[0, 0.48, 0]]).root.scale.set(1, 1.6, 1);
        },
        finish: (pose) => {
          pose.handPostureL = 'fist';
          pose.handPostureR = 'fist';
        },
      }),
  },

  // Hurdle rhythm cadences, hops & approaches
  tf_hurdle_three_step_walking_cadence: threeStepCadence(false),
  tf_hurdle_three_step_skipping_cadence: threeStepCadence(true),
  tf_hurdle_eight_step_block_to_first_barrier: blockToHurdle(8),
  tf_hurdle_seven_step_power_start_approach: blockToHurdle(7),
  tf_hurdle_discounted_one_step_pop_rhythm: gait(
    [
      says({ ...SPRINT, dt: 0.26, len: 0.64, way: LEAD }, [0, 0]),
      says({ ...SPRINT, dt: 0.44, len: 1.25, rise: 0.18, way: TRAIL }, [0, 1], [0.18, 2]),
      says({ ...SPRINT, dt: 0.26, len: 0.64, way: LEAD }, [0, 3]),
      { ...SPRINT, dt: 0.44, len: 1.25, rise: 0.18, way: TRAIL },
    ],
    { height: 0.88, lean: 0.14, tall: 1.8, hurdles: [1.3, 3.2] },
  ),
  tf_hurdle_lateral_two_contact_rhythm_rebound: {
    seconds: 2.2,
    make: () => {
      const s = new Stage();
      s.feet(0.22, -0.46, 0, { half: 0.12, swing: 0.18 });
      s.leap(0.45, 0.92, 0.34, 0.46, 0, {
        half: 0.12,
        load: 0.1,
        prep: 0.16,
        give: 0.1,
        soak: 0.14,
      });
      s.feet(1.32, 0.46, 0, { half: 0.12, swing: 0.18 });
      s.leap(1.55, 2.02, 0.34, -0.46, 0, {
        half: 0.12,
        load: 0.1,
        prep: 0.16,
        give: 0.1,
        soak: 0.14,
      });
      return s.build(2.2, {
        spread: 0.5,
        back: -0.2,
        floor: (eq) => {
          openFloor(eq);
          placeMiniHurdles(eq, [[0, 0, Math.PI / 2]]).root.scale.set(1, 0.85, 1);
        },
        phases: [
          [0, 0],
          [0.45, 1],
          [0.7, 2],
          [0.95, 3],
          [1.55, 1],
          [1.8, 2],
          [2.05, 3],
        ],
      });
    },
  },
  tf_hurdle_single_leg_touchdown_rebound_left: singleLegHurdleRebound('L'),
  tf_hurdle_single_leg_touchdown_rebound_right: singleLegHurdleRebound('R'),
  tf_steeplechase_barrier_sighting_takeoff_pop: gait(
    [
      says({ ...SPRINT, dt: 0.34, len: 0.72 }, [0, 0]),
      { ...SPRINT, dt: 0.3, len: 0.76 },
      says({ ...SPRINT, dt: 0.28, len: 0.84, way: LEAD }, [0, 1]),
      says({ ...SPRINT, dt: 0.52, len: 1.75, rise: 0.24, way: TRAIL }, [0, 2]),
      says({ ...SPRINT, dt: 0.32, len: 0.78 }, [0, 3]),
      { ...SPRINT, dt: 0.34, len: 0.72 },
    ],
    { height: 0.88, lean: 0.1, tall: 2.6, wide: 1.6, hurdles: [3.25] },
  ),
};
