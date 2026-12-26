import { carioca } from '@/reboot/workout/studio3d/animations/builders/athletic/sprintDrills';
import { Course } from '@/reboot/workout/studio3d/animations/builders/athletic/course';
import type { V3 } from '@/reboot/workout/studio3d/animations/builders/athletic/acts';
import { Legs, type Place } from '@/reboot/workout/studio3d/animations/builders/athletic/legs';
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
  along,
  hold,
  onSlope,
  withDumbbells,
  type Label,
  type TrackDrill,
  type TrackDrills,
} from '@/reboot/workout/studio3d/animations/builders/athletic/track/scene';

/** Sprint and distance running drills: the Mach series, dribbles, wickets, bounds and strides. */

const KNEE: Place = [0.09, 0.47, 0.24];
const REACH: Place = [0.08, 0.42, 0.56];
/** Knee to hip height and straight down again. */
export const A: Way = [[0.5, KNEE]];
/** The same with the heel passing under the seat first, for running. */
const A_RUN: Way = [
  [0.32, [0.08, 0.36, -0.16]],
  [0.64, KNEE],
];
/** Knee up, shin out, foot pulled down and back. */
const B: Way = [
  [0.4, KNEE],
  [0.7, REACH],
];
const CLAW: Way = [
  [0.3, [0.08, 0.56, -0.22]],
  [0.56, [0.08, 0.5, 0.24]],
  [0.78, [0.08, 0.32, 0.5]],
];
export const SPRINT_WAY: Way = [
  [0.3, [0.08, 0.5, -0.36]],
  [0.66, [0.08, 0.44, 0.3]],
];
const JOG_WAY: Way = [
  [0.36, [0.08, 0.32, -0.38]],
  [0.7, [0.08, 0.22, 0.22]],
];
const LOW: Way = [[0.5, [0.08, 0.09, 0.02]]];
/** A straight leg sweeping up ahead. */
const stiff = (up: number, ahead: number): Way => [
  [0.3, [0.08, 0.05 + up * 0.35, -ahead * 0.75]],
  [0.72, [0.08, up, ahead]],
];
/** The foot circles over the other leg at a height. */
const over = (up: number): Way => [
  [0.36, [0.09, up, -0.1]],
  [0.66, [0.09, up * 0.96, 0.05 + up * 0.38]],
];

/** One label after another over a step of `time` seconds. */
const cycle = (
  time: number,
  order: readonly Label[] = [3, 0, 1, 2],
  cuts: readonly number[] = [0, 0.14, 0.34, 0.68],
): NonNullable<Step['says']> => order.map((label, i) => [cuts[i] * time, label] as const);

/** The same step on each foot. */
const both = (step: Step, o: Gait = {}, n = 2) => gait(times(n, step), o);
/** The two feet do different things. */
const uneven = (left: Partial<Step>, right: Partial<Step>, all: Step, o: Gait = {}) =>
  gait(
    [
      { ...all, ...left, side: 'L' },
      { ...all, ...right, side: 'R' },
    ],
    o,
  );

const TALL: Gait = { height: 0.885, lean: 0.03, armGain: 0.8 };
const MARCH: Step = { dt: 0.8, len: 0.36, contact: 0.86, way: A, says: cycle(0.8) };
const SKIP: Step = {
  dt: 0.64,
  len: 0.5,
  contact: 0.12,
  skip: 0.32,
  rise: 0.04,
  hop: 0.05,
  way: A,
  says: cycle(0.64),
};
const RUN_A: Step = {
  dt: 0.3,
  len: 0.36,
  contact: 0.14,
  rise: 0.045,
  way: A_RUN,
  says: cycle(0.3),
};
export const SPRINT: Step = {
  dt: 0.25,
  len: 0.95,
  contact: 0.11,
  rise: 0.045,
  way: SPRINT_WAY,
};
export const JOG: Step = { dt: 0.36, len: 0.62, contact: 0.24, rise: 0.02, way: JOG_WAY };
/** The four labels spread evenly over a list of steps. */
const quarters = (list: readonly Step[], order: readonly Label[] = [0, 1, 2, 3]): Step[] => {
  const total = list.reduce((sum, s) => sum + s.dt, 0);
  let t = 0;
  let said = 0;
  // The loop opens on the last landing.
  const out = list.map((s) => {
    t += s.dt;
    const k = Math.floor((t / total) * order.length + 1e-6);
    if (k <= said || k >= order.length) return { ...s, says: undefined };
    said = k;
    return says(s, [0, order[k]]);
  });
  const end = out.length - 1;
  out[end] = says(out[end], [0, order[0]]);
  return out;
};

/** Holds on one leg; the raised foot is a place against the hips. */
const onOneLeg = (foot: Place, up: 'L' | 'R' = 'L') => {
  const s = up === 'L' ? 1 : -1;
  const at = (side: 'L' | 'R', v: V3): V3 => (side === 'L' ? v : [-v[0], v[1], v[2]]);
  const down = up === 'L' ? 'R' : 'L';
  return hold({
    hips: [-s * 0.045, 0.905, 0],
    lean: 0.02,
    side: -s * 0.02,
    feet: {
      [up]: at(up, [foot[0], foot[1], foot[2]]),
      [down]: at(down, [0.07, 0, 0.02]),
    },
    heel: { [down]: 0.3, [up]: -0.12 },
    toes: { [down]: 0, [up]: 0 },
    // Opposite arm forward.
    arms: { [down]: [0.75, 1.75, 0.14], [up]: [-0.75, 1.35, 0.16] },
  });
};

/** Clearing a hurdle: what the leading and the trailing leg do on the way. */
export const LEAD: Way = [
  [0.45, [0.09, 0.5, 0.08]],
  [0.72, [0.09, 0.62, 0.62]],
];
export const TRAIL: Way = [
  [0.35, [0.34, 0.46, -0.34], 1.1],
  [0.6, [0.36, 0.64, 0.02], 1.0],
  [0.82, [0.12, 0.48, 0.3], 0.2],
];
const HIGH = { tall: 2.5, wide: 1.5, height: 0.89, lean: 0.17 } satisfies Gait;
/** `between` strides, then over the hurdle off the last of them. */
const hurdling = (
  between: number,
  { flight = 1.75, stride = 0.86, cut = 0.72, dt = 0.25 } = {},
): { list: Step[]; at: number } => {
  const list: Step[] = [
    ...times(between, (i) => ({
      ...SPRINT,
      dt: i === between - 1 ? dt * 0.86 : dt,
      len: i === between - 1 ? cut : stride,
      way: i === between - 1 ? TRAIL : i === between - 2 ? LEAD : SPRINT_WAY,
    })),
    { ...SPRINT, dt: 0.46, len: flight, contact: 0.11, rise: 0.17 },
  ];
  return { list, at: (between - 1) * stride + cut + flight * 0.58 };
};

const wickets = (
  step: Step,
  o: Gait & { gaps?: readonly number[]; marked?: readonly [from: number, to: number] } = {},
  n = 2,
): TrackDrill => {
  const { gaps, marked = [0, 99], ...rest } = o;
  const list = times(gaps?.length ?? n, (i) => ({ ...step, len: gaps?.[i] ?? step.len }));
  let z = 0;
  const hurdles = list.flatMap((s, i) => {
    const at = z + s.len * 0.52;
    z += s.len;
    return i < marked[0] || i >= marked[1] ? [] : [at];
  });
  const quiet = list.every((s) => s.says === undefined);
  return gait(quiet ? quarters(list) : list, {
    height: 0.895,
    lean: 0.04,
    tall: 0.8,
    hurdles,
    ...rest,
  });
};

/** Runs at two or three speeds within a loop, between cones beside the lane. */
const gears = (list: readonly Step[], cones: Gait['cones'], o: Gait = {}) =>
  gait(quarters(list), { lean: 0.1, armGain: 1, cones, ...o });

const threeBounds = (
  cones: boolean,
  [hop, step, jump]: readonly [number, number, number],
): TrackDrill => {
  const total = 4.2;
  const reach = hop + step + jump;
  return {
    seconds: total,
    make: () => {
      const stage = new Stage()
        .foot(0.62, 'R', -0.09, -0.24, { swing: 0.34 })
        .hang(0.98, 'R', [-0.09, 0.4, 0.18], 0.34)
        .leap(1.02, 1.46, 0.17, 0.05, hop, { one: 'L', load: 0.12, prep: 0.3 })
        .hang(1.34, 'R', [-0.09, 0.34, -0.14], 0.32)
        .hang(1.68, 'R', [-0.09, 0.44, 0.22], 0.32)
        .leap(1.7, 2.18, 0.15, -0.05, hop + step, { one: 'R', load: 0.13 })
        .hang(2.02, 'L', [0.09, 0.36, -0.12], 0.34)
        .hang(2.42, 'L', [0.09, 0.44, 0.24], 0.38)
        .leap(2.44, 2.96, 0.2, 0, reach, { load: 0.13, give: 0.3, soak: 0.26, hold: 0.35 });
      return stage.build(total, {
        travel: [0, reach],
        swing: [
          [0, -0.4],
          [0.7, -0.7],
          [1.24, 1.5],
          [1.52, -0.5],
          [1.94, 1.6],
          [2.24, -0.6],
          [2.72, 1.9],
          [3.2, 0.2],
          [3.8, -0.2],
        ],
        phases: [
          [0, 3],
          [0.75, 0],
          [1.5, 1],
          [2.24, 2],
          [2.96, 3],
        ],
        props: along({
          travel: reach,
          cones: cones
            ? [0, hop, hop + step].flatMap((z) => [
                [0.62, z],
                [-0.62, z],
              ])
            : undefined,
        }),
      });
    },
  };
};

/** Crossover strides to the figure's left: over the top, then a long push underneath. */
const crossover = (): TrackDrill => {
  const T = 1.5;
  return {
    seconds: T,
    make: () => {
      const legs = new Legs();
      legs.foot(0.5, 'R', 0.34, 0.28, { swing: 0.42, lift: 0.16 });
      legs.hang(0.86, 'L', [-0.42, 0.15, -0.18], 0.22);
      legs.foot(1.2, 'L', 0.9 + 0.26, -0.06, { swing: 0.34, lift: 0.04 });
      legs.foot(T, 'R', 0.9 - 0.22, 0.06, { swing: 0.26, lift: 0.05 });
      return legs.run(T, {
        travel: [0.9, 0],
        height: 0.74,
        smooth: 0.5,
        lean: 0.42,
        sideLean: [
          [0, 0],
          [0.6, 0.22],
          [1.2, 0.04],
        ],
        drive: 0.1,
        arms: 'swing',
        swing: [
          [0, 0.7],
          [0.5, 0.2],
          [1.1, 0.8],
        ],
        elbow: 0.8,
        kneesOut: 0.3,
        props: along({ travel: 0.9, sideways: true }),
        phases: [
          [0, 0],
          [0.12, 1],
          [0.52, 2],
          [1.2, 3],
        ],
      });
    },
  };
};
/** Set sideways, one crossover, then three driving steps up the ice before setting again. */
const crossoverBurst = (): TrackDrill => {
  const T = 3;
  const travel = 2.9;
  const E = Math.PI / 2;
  return {
    seconds: T,
    make: () => {
      const legs = new Legs();
      legs.foot(1, 'R', 0.42, 0.24, { swing: 0.38, lift: 0.17, yaw: E * 0.6 });
      legs.foot(1.36, 'L', 1.0, -0.14, { swing: 0.34, lift: 0.16, yaw: E, rise: 0.01 });
      legs.foot(1.68, 'R', 1.62, 0.14, { swing: 0.34, lift: 0.2, yaw: E, rise: 0.02 });
      legs.foot(2.02, 'L', travel + 0.26, -0.06, { swing: 0.4, lift: 0.12, yaw: 0.25, rise: 0.02 });
      legs.foot(2.34, 'R', travel - 0.26, 0.06, { swing: 0.4, lift: 0.08, yaw: -0.2 });
      return legs.run(T, {
        travel: [travel, 0],
        height: 0.76,
        smooth: 0.45,
        lean: 0.36,
        drive: 0.25,
        arms: 'swing',
        swing: [
          [0, 0.6],
          [1.0, 0.25],
          [2.0, 0.75],
        ],
        elbow: 0.75,
        spread: 0.44,
        yaw: [
          [0.62, 0],
          [1.3, E],
          [1.72, E],
          [2.2, 0],
        ],
        kneesOut: 0.36,
        props: along({ travel, sideways: true }),
        phases: [
          [0, 0],
          [0.64, 1],
          [1.02, 2],
          [2.02, 3],
          [2.6, 0],
        ],
      });
    },
  };
};

export const RUN_DRILLS: TrackDrills = {
  // Mach A
  tf_mach_a_march_posture: both(MARCH, TALL),
  tf_mach_a_march_paused_lock: both(
    {
      ...MARCH,
      dt: 1.4,
      contact: 1.46,
      way: [
        [0.34, KNEE],
        [0.74, KNEE],
      ],
      says: cycle(1.4, [3, 0, 1, 2], [0, 0.1, 0.32, 0.74]),
    },
    { ...TALL, ball: 0.34 },
  ),
  tf_mach_a_stance_iso_hold: onOneLeg([0.09, 0.47, 0.2]),
  tf_mach_a_march_dumbbell_arm_drive: both(
    { ...MARCH, dt: 0.72, contact: 0.76, says: cycle(0.72) },
    { ...TALL, armGain: 1.1, finish: withDumbbells },
  ),
  tf_mach_a_march_hip_check_hands: both(
    { ...MARCH, dt: 0.9, contact: 0.96, says: cycle(0.9) },
    {
      ...TALL,
      arms: 'hips',
    },
  ),
  tf_mach_a_march_backward_posture: both(
    { ...MARCH, len: -0.3, says: cycle(0.8) },
    { ...TALL, lean: 0.08 },
  ),
  tf_mach_a_skip_double_tap_rhythm: both(
    { ...SKIP, says: cycle(0.64, [2, 3, 0, 1], [0, 0.16, 0.44, 0.66]) },
    TALL,
  ),
  tf_mach_a_skip_one_two_three_exchange: gait(
    [
      says({ ...SKIP, dt: 0.62 }, [0, 0]),
      says({ ...RUN_A, dt: 0.36 }, [0, 1]),
      says({ ...RUN_A, dt: 0.34 }, [0, 2]),
      says({ ...RUN_A, dt: 0.36 }, [0.12, 3]),
    ],
    TALL,
  ),
  tf_mach_a_skip_vertical_power_projection: both(
    {
      ...SKIP,
      dt: 0.92,
      len: 0.6,
      contact: 0.17,
      skip: 0.62,
      rise: 0.02,
      hop: 0.24,
      way: [
        [0.2, [0.09, 0.3, -0.05]],
        [0.6, [0.09, 0.52, 0.24]],
      ],
      says: cycle(0.92, [1, 2, 3, 0], [0, 0.12, 0.3, 0.66]),
    },
    { ...TALL, armGain: 1.3, land: 0.05 },
  ),
  tf_mach_a_skip_lateral_lane_travel: both(
    { ...SKIP, len: 0.2, width: 0.13, says: cycle(0.64, [2, 3, 0, 1]) },
    { ...TALL, sideways: true },
  ),
  tf_mach_a_march_to_skip_progression: gait(
    [
      says({ ...MARCH, dt: 0.72, contact: 0.55 }, [0, 0]),
      says({ ...MARCH, dt: 0.72, contact: 0.55 }, [0, 1]),
      says({ ...SKIP, dt: 0.64 }, [0, 2]),
      says({ ...SKIP, dt: 0.64 }, [0, 3]),
    ],
    TALL,
  ),
  tf_mach_a_skip_high_frequency_turnover: both(
    {
      ...SKIP,
      dt: 0.4,
      len: 0.24,
      contact: 0.08,
      skip: 0.2,
      rise: 0.02,
      hop: 0.02,
      way: [[0.5, [0.09, 0.38, 0.2]]],
      says: cycle(0.4, [3, 0, 1, 2]),
    },
    { ...TALL, armGain: 0.65 },
  ),
  tf_mach_a_run_continuous_piston: both(
    { ...RUN_A, says: cycle(0.3, [2, 3, 0, 1], [0, 0.4, 0.6, 0.8]) },
    { ...TALL, armGain: 1 },
  ),
  tf_mach_a_run_into_flying_stride: gait(
    quarters([
      ...times(2, { ...RUN_A, dt: 0.34, len: 0.4 }),
      { ...SPRINT, dt: 0.34, len: 0.68 },
      { ...SPRINT, dt: 0.32, len: 0.88 },
      ...times(2, { ...SPRINT, dt: 0.32, len: 1.0 }),
    ]),
    { ...TALL, armGain: 0.95 },
  ),
  tf_mach_a_run_stiff_ankle_rebound: both(
    {
      ...RUN_A,
      dt: 0.34,
      len: 0.28,
      contact: 0.09,
      rise: 0.1,
      ball: 0.34,
      way: [[0.55, [0.09, 0.44, 0.22]]],
      says: cycle(0.34, [1, 2, 3, 0], [0, 0.2, 0.42, 0.74]),
    },
    { ...TALL, height: 0.905, ball: 0.34 },
  ),
  tf_mach_a_run_isolated_left_piston: uneven(
    { way: A_RUN, says: cycle(0.32, [2, 3], [0, 0.5]) },
    { way: LOW, says: cycle(0.32, [0, 1], [0, 0.4]) },
    { ...RUN_A, dt: 0.32, len: 0.32, rise: 0.02 },
    TALL,
  ),
  tf_mach_a_run_isolated_right_piston: uneven(
    { way: LOW, says: cycle(0.32, [0, 1], [0, 0.4]) },
    { way: A_RUN, says: cycle(0.32, [2, 3], [0, 0.5]) },
    { ...RUN_A, dt: 0.32, len: 0.32, rise: 0.02 },
    TALL,
  ),
  tf_mach_a_skip_aerial_double_switch: gait(
    (['L', 'R'] as const).flatMap((side): Step[] => [
      {
        dt: 0.42,
        len: 0.2,
        contact: 0.2,
        side,
        rise: 0.02,
        way: [
          [0.42, KNEE],
          [0.8, [0.08, 0.06, 0]],
        ],
        says: [
          [0.18, 0],
          [0.32, 1],
          [0.52, 2],
        ],
      },
      {
        dt: 0.82,
        len: 0.2,
        contact: 0.22,
        side,
        rise: 0.27,
        way: [
          [0.27, [0.08, 0.1, -0.08]],
          [0.46, KNEE],
          [0.63, [0.08, 0.05, -0.05]],
          [0.8, KNEE],
        ],
        says: [[0, 3]],
      },
    ]),
    { ...TALL, land: 0.06 },
  ),

  // Mach B
  tf_mach_b_march_walking_pawback: both(
    {
      ...MARCH,
      dt: 1,
      len: 0.42,
      contact: 1.04,
      way: B,
      says: cycle(1, [3, 0, 1, 2], [0, 0.16, 0.44, 0.7]),
    },
    TALL,
  ),
  tf_mach_b_march_paused_chamber: both(
    {
      ...MARCH,
      dt: 1.6,
      len: 0.42,
      contact: 1.64,
      way: [
        [0.24, KNEE],
        [0.54, KNEE],
        [0.76, REACH],
      ],
      says: cycle(1.6, [3, 0, 1, 2], [0, 0.1, 0.52, 0.78]),
    },
    TALL,
  ),
  tf_mach_b_extension_iso_hold: onOneLeg([0.08, 0.5, 0.62]),
  tf_mach_b_skip_active_claw: both(
    {
      ...SKIP,
      dt: 0.72,
      skip: 0.34,
      len: 0.56,
      way: B,
      says: cycle(0.72, [3, 0, 1, 2], [0, 0.14, 0.42, 0.68]),
    },
    { ...TALL, armGain: 0.9 },
  ),
  tf_mach_b_skip_double_bounce_tempo: both(
    {
      ...SKIP,
      dt: 0.96,
      skip: 0.44,
      contact: 0.16,
      len: 0.4,
      hop: 0.09,
      way: [
        [0.32, KNEE],
        [0.62, REACH],
      ],
      says: cycle(0.96, [3, 0, 1, 2], [0, 0.2, 0.5, 0.76]),
    },
    TALL,
  ),
  tf_mach_b_skip_lateral_lane_line: both(
    {
      ...SKIP,
      dt: 0.74,
      skip: 0.34,
      len: 0.2,
      width: 0.13,
      way: B,
      says: cycle(0.74, [3, 0, 1, 2], [0, 0.14, 0.42, 0.68]),
    },
    { ...TALL, sideways: true },
  ),
  tf_mach_b_run_continuous_wheel: both(
    {
      ...RUN_A,
      dt: 0.34,
      len: 0.5,
      way: [
        [0.26, [0.08, 0.4, -0.18]],
        [0.52, KNEE],
        [0.76, REACH],
      ],
      says: cycle(0.34, [2, 3, 0, 1], [0, 0.25, 0.5, 0.75]),
    },
    { ...TALL, armGain: 1 },
  ),
  tf_mach_b_run_bleed_into_sprint: gait(
    quarters([
      ...times(2, {
        ...RUN_A,
        dt: 0.36,
        len: 0.52,
        way: [
          [0.26, [0.08, 0.4, -0.18]],
          [0.52, KNEE],
          [0.76, REACH],
        ],
      }),
      { ...SPRINT, dt: 0.34, len: 0.74 },
      { ...SPRINT, dt: 0.32, len: 0.92 },
      ...times(2, { ...SPRINT, dt: 0.32, len: 1.02 }),
    ]),
    { ...TALL, armGain: 0.95 },
  ),
  // One leg pumps straight up and down, the next one unfolds.
  tf_mach_a_to_b_alternating_combo_skip: uneven(
    {
      way: B,
      says: [
        [0.1, 0],
        [0.42, 1],
      ],
    },
    {
      way: A,
      says: [
        [0.1, 2],
        [0.46, 3],
      ],
    },
    { ...SKIP, dt: 0.72, skip: 0.34 },
    TALL,
  ),

  // Fast leg
  ...Object.fromEntries(
    (['left', 'right'] as const).flatMap((name) => {
      const side = name === 'left' ? 'L' : 'R';
      const off = name === 'left' ? 'R' : 'L';
      const quick: Step = { ...RUN_A, dt: 0.26, len: 0.3, rise: 0.02, way: LOW, says: undefined };
      return [
        [
          `tf_fast_leg_${name}_three_step_claw`,
          gait(
            [
              says({ ...quick, side: off, dt: 0.3 }, [0, 0]),
              { ...quick, side, way: CLAW },
              says({ ...quick, side: off }, [0, 1], [0.18, 2]),
              says({ ...quick, side, dt: 0.34 }, [0, 3]),
            ],
            TALL,
          ),
        ],
        [
          `tf_fast_leg_continuous_${name}_claw`,
          gait(
            [
              says({ ...quick, side: off, dt: 0.3, rise: 0.05 }, [0, 0], [0.1, 1], [0.24, 2]),
              says({ ...quick, side, dt: 0.34, way: CLAW }, [0, 3]),
            ],
            TALL,
          ),
        ],
      ] as const;
    }),
  ),
  tf_fast_leg_alternating_two_beat_snap: gait(
    [
      { ...RUN_A, dt: 0.34, len: 0.34, way: CLAW, says: [[0, 0]] },
      { ...RUN_A, dt: 0.34, len: 0.34, way: LOW, says: [[0, 1]] },
      { ...RUN_A, dt: 0.34, len: 0.34, way: CLAW, says: [[0, 2]] },
      { ...RUN_A, dt: 0.34, len: 0.34, way: LOW, says: [[0, 3]] },
    ],
    TALL,
  ),
  tf_frontside_heel_under_hip_recovery_run: both(
    {
      ...RUN_A,
      dt: 0.3,
      len: 0.55,
      way: [
        [0.3, [0.08, 0.5, -0.06]],
        [0.56, [0.08, 0.6, 0.12]],
        [0.76, [0.08, 0.42, 0.28]],
      ],
      says: cycle(0.3, [3, 0, 1, 2], [0, 0.35, 0.55, 0.78]),
    },
    { ...TALL, armGain: 1 },
  ),
  tf_track_warmup_quick_hip_carioca_stride: {
    seconds: 1,
    make: carioca({
      time: 0.25,
      reach: 0.5,
      lift: 0.09,
      turn: 0.8,
      phases: [
        [0, 0],
        [0.27, 1],
        [0.52, 2],
        [0.78, 3],
      ],
    }),
  },
  dance_cardio_syncopated_carioca_salsa_weave: {
    seconds: 2,
    make: carioca({
      time: 0.5,
      reach: 0.36,
      lift: 0.05,
      turn: 0.6,
      phases: [
        [0, 1],
        [0.55, 2],
        [1.05, 3],
        [1.55, 0],
      ],
    }),
  },

  // Straight legs
  tf_prime_time_stiff_leg_march: both(
    {
      ...MARCH,
      dt: 0.7,
      len: 0.42,
      contact: 0.74,
      way: stiff(0.34, 0.56),
      says: cycle(0.7, [3, 0, 1, 2]),
    },
    { ...TALL, height: 0.9 },
  ),
  tf_prime_time_low_amplitude_shuffle: both(
    {
      ...RUN_A,
      dt: 0.2,
      len: 0.24,
      contact: 0.11,
      rise: 0.015,
      way: stiff(0.1, 0.3),
      says: cycle(0.2, [2, 3, 0, 1]),
    },
    { ...TALL, height: 0.9, armGain: 0.55 },
  ),
  tf_prime_time_max_projection_bound: both(
    {
      ...RUN_A,
      dt: 0.48,
      len: 0.95,
      contact: 0.15,
      rise: 0.11,
      way: stiff(0.42, 0.62),
      says: cycle(0.48, [2, 3, 0, 1], [0, 0.3, 0.55, 0.78]),
    },
    { ...TALL, height: 0.9, lean: -0.02, armGain: 1.2 },
  ),
  tf_prime_time_dumbbell_arm_drive_bound: both(
    {
      ...RUN_A,
      dt: 0.42,
      len: 0.7,
      contact: 0.16,
      rise: 0.06,
      way: stiff(0.32, 0.56),
      says: cycle(0.42, [2, 3, 0, 1], [0, 0.3, 0.55, 0.78]),
    },
    { ...TALL, height: 0.9, armGain: 1.25, finish: withDumbbells },
  ),
  tf_prime_time_bleed_into_fly_sprint: gait(
    quarters([
      ...times(2, {
        ...RUN_A,
        dt: 0.38,
        len: 0.66,
        contact: 0.14,
        rise: 0.05,
        way: stiff(0.3, 0.54),
      }),
      { ...SPRINT, dt: 0.34, len: 0.82, way: over(0.34) },
      { ...SPRINT, dt: 0.32, len: 0.94 },
      ...times(2, { ...SPRINT, dt: 0.32, len: 1.02 }),
    ]),
    { ...TALL, armGain: 0.95 },
  ),
  tf_prime_time_iso_scissor_stance_hold: onOneLeg([0.08, 0.26, 0.62]),
  tf_prime_time_high_cadence_scissor_run: both(
    {
      ...RUN_A,
      dt: 0.28,
      len: 0.42,
      contact: 0.13,
      rise: 0.025,
      way: stiff(0.24, 0.5),
      says: cycle(0.28, [2, 3, 0, 1]),
    },
    { ...TALL, height: 0.9 },
  ),

  // Dribbles, by the height the foot steps over
  tf_dribble_ankle_height_micro_step: both(
    {
      ...RUN_A,
      dt: 0.2,
      len: 0.16,
      contact: 0.11,
      rise: 0.008,
      way: over(0.12),
      says: cycle(0.2, [1, 2, 3, 0], [0, 0.3, 0.55, 0.78]),
    },
    { ...TALL, armGain: 0.5 },
  ),
  tf_dribble_shin_height_stepover_run: both(
    {
      ...RUN_A,
      dt: 0.23,
      len: 0.24,
      contact: 0.12,
      rise: 0.014,
      way: over(0.22),
      says: cycle(0.23, [2, 3, 0, 1], [0, 0.3, 0.5, 0.75]),
    },
    { ...TALL, armGain: 0.6 },
  ),
  tf_dribble_calf_height_frequency_run: both(
    {
      ...RUN_A,
      dt: 0.25,
      len: 0.36,
      contact: 0.12,
      rise: 0.025,
      way: over(0.33),
      says: cycle(0.25, [2, 3, 0, 1], [0, 0.3, 0.5, 0.75]),
    },
    { ...TALL, armGain: 0.8 },
  ),
  tf_dribble_knee_height_max_velocity: both(
    {
      ...RUN_A,
      dt: 0.27,
      len: 0.6,
      contact: 0.12,
      rise: 0.04,
      way: over(0.5),
      says: cycle(0.27, [2, 3, 0, 1], [0, 0.3, 0.5, 0.75]),
    },
    { ...TALL, armGain: 1 },
  ),
  tf_dribble_progressive_ankle_calf_knee: gait(
    [0.14, 0.22, 0.32, 0.42, 0.5, 0.34].map((up, i) => ({
      ...RUN_A,
      dt: 0.32,
      len: 0.18 + up * 0.72,
      contact: 0.12,
      rise: up * 0.07,
      way: over(up),
      says: ([0, 2, 4, 5] as const).flatMap((from, k) =>
        from === i ? [[0, k as Label] as const] : [],
      ),
    })),
    { ...TALL, armGain: 0.8 },
  ),
  tf_ankling_circular_forefoot_claw_run: both(
    {
      ...RUN_A,
      dt: 0.3,
      len: 0.3,
      contact: 0.2,
      rise: 0.006,
      way: [
        [0.4, [0.08, 0.17, -0.14]],
        [0.74, [0.08, 0.11, 0.2]],
      ],
      says: cycle(0.3, [1, 2, 3, 0], [0, 0.45, 0.66, 0.85]),
    },
    { ...TALL, armGain: 0.6 },
  ),

  // Wickets
  tf_wicket_six_foot_upright_frequency_run: wickets({
    ...SPRINT,
    len: 0.9,
    way: over(0.48),
    says: cycle(0.25, [1, 2, 3, 0], [0, 0.4, 0.6, 0.8]),
  }),
  tf_wicket_progressive_acceleration_grid: wickets(
    { ...SPRINT, dt: 0.32 },
    {
      gaps: [0.64, 0.74, 0.86, 0.98, 1.04, 0.84],
      lean: [
        [0.2, 0.28],
        [1.1, 0.06],
        [1.6, 0.06],
      ],
      armGain: 1.0,
    },
  ),
  tf_wicket_flying_twenty_max_velocity: wickets(
    { ...SPRINT, len: 1.05 },
    {
      gaps: [0.95, 1, 1.05, 1.05, 1.05, 1.05, 1.05, 1.05, 1.05, 1.05],
      marked: [4, 10],
      armGain: 1.15,
    },
  ),
  tf_wicket_tall_pelvis_posture_run: wickets(
    {
      ...SPRINT,
      dt: 0.32,
      len: 0.72,
      rise: 0.05,
      way: over(0.5),
      says: cycle(0.32, [2, 3, 0, 1], [0, 0.4, 0.6, 0.8]),
    },
    { height: 0.91, lean: -0.01, armGain: 0.8 },
  ),
  tf_wicket_run_in_and_fly_out_retention: wickets(
    { ...SPRINT, len: 0.95 },
    { gaps: [0.95, 0.95, 0.95, 0.95, 0.95, 1, 1, 1, 1, 0.95], marked: [0, 5], armGain: 1.1 },
  ),
  tf_wicket_high_cadence_4_5_hz_lock: wickets(
    {
      ...SPRINT,
      dt: 0.21,
      len: 0.56,
      contact: 0.09,
      rise: 0.02,
      way: over(0.36),
      says: cycle(0.21, [2, 3, 0, 1], [0, 0.3, 0.5, 0.75]),
    },
    { armGain: 0.8 },
  ),
  tf_sprint_float_sprint_60m_gear_change: gears(
    [
      ...times(2, { ...SPRINT, dt: 0.3, len: 1.04 }),
      ...times(2, { ...SPRINT, dt: 0.38, len: 0.82, way: JOG_WAY, rise: 0.04 }),
      ...times(2, { ...SPRINT, dt: 0.3, len: 1.04 }),
    ],
    [
      [0.75, 0],
      [0.75, 2.2],
      [0.75, 4.0],
    ],
  ),

  // Hurdles at speed
  tf_hurdle_lead_leg_elastic_snapdown_skip: gait(
    [
      { ...SKIP, side: 'L', way: LEAD, len: 0.52, says: [[0, 3]] },
      {
        ...SKIP,
        side: 'R',
        dt: 0.62,
        len: 0.52,
        way: LOW,
        says: [
          [0, 0],
          [0.2, 1],
          [0.46, 2],
        ],
      },
    ],
    { ...TALL, hurdles: [0.76], aside: 0.42, tall: 1.35 },
  ),
  tf_hurdle_cut_step_takeoff_into_lead_snap: (() => {
    const { list, at } = hurdling(3, { cut: 0.52, stride: 0.95, flight: 1.8 });
    list[1] = says(list[1], [0.02, 0]);
    list[2] = says(list[2], [0.1, 1], [0.27, 2]);
    list[3] = says({ ...list[3], dt: 0.44, rise: 0.14 }, [0, 3]);
    return gait(list, { ...HIGH, hurdles: [at] });
  })(),
  tf_hurdle_three_step_discounted_sprint_rhythm: (() => {
    const { list, at } = hurdling(3, { dt: 0.23 });
    list[2] = says(list[2], [0.02, 0]);
    list[3] = says(list[3], [0, 1], [0.14, 2]);
    list[1] = says(list[1], [0.06, 3]);
    return gait(list, { ...HIGH, hurdles: [at] });
  })(),
  tf_hurdle_five_step_alternating_lead_rhythm: (() => {
    const { list, at } = hurdling(2, { stride: 0.92, dt: 0.32, flight: 1.65 });
    const length = list.reduce((sum, s) => sum + s.len, 0);
    const twice = [...list, ...list];
    twice[0] = says(twice[0], [0, 0]);
    twice[2] = says(twice[2], [0, 1]);
    twice[3] = says(twice[3], [0, 2]);
    twice[5] = says(twice[5], [0, 3]);
    return gait(twice, { ...HIGH, tall: 1.6, hurdles: [at, at + length] });
  })(),
  tf_hurdle_touchdown_getaway_first_stride_burst: (() => {
    const { list, at } = hurdling(3, { dt: 0.32 });
    const run: Step[] = times(2, { ...SPRINT, dt: 0.3, len: 0.96 });
    list[0] = { ...list[0], len: 0.92 };
    list[2] = says(list[2], [0.02, 0]);
    list[3] = says(list[3], [0, 1], [0.08, 2]);
    run[0] = says(run[0], [0.05, 3]);
    return gait([...list, ...run], { ...HIGH, lean: 0.18, tall: 1.6, hurdles: [at + 0.09] });
  })(),

  // Triple-jump bounds
  tf_tj_standing_hop_step_jump_three_phase: threeBounds(false, [0.95, 0.9, 1.05]),
  tf_tj_equal_ratio_35_30_35_cone_grid_bounds: threeBounds(true, [0.95, 0.85, 0.95]),
  tf_tj_step_step_hop_coordination_combo: gait(
    [
      {
        dt: 0.62,
        len: 0.88,
        contact: 0.16,
        side: 'L',
        rise: 0.12,
        way: [
          [0.32, [0.08, 0.36, -0.16]],
          [0.7, [0.08, 0.42, 0.22]],
        ],
        says: [
          [0, 3],
          [0.18, 1],
        ],
      },
      {
        dt: 0.62,
        len: 0.88,
        contact: 0.16,
        side: 'R',
        rise: 0.12,
        way: [
          [0.32, [0.08, 0.42, -0.14]],
          [0.68, [0.08, 0.42, 0.22]],
        ],
        says: [[0.18, 2]],
      },
      {
        dt: 0.62,
        len: 0.86,
        contact: 0.16,
        side: 'R',
        rise: 0.12,
        way: [
          [0.3, [0.08, 0.36, -0.16]],
          [0.7, [0.08, 0.42, 0.22]],
        ],
        says: [[0.18, 0]],
      },
    ],
    { height: 0.88, lean: 0.08, armGain: 1.05, land: 0.05 },
  ),
  track_speed_bounding_drive: both(
    {
      ...SPRINT,
      dt: 0.4,
      len: 1.2,
      contact: 0.14,
      rise: 0.08,
      way: [
        [0.32, [0.08, 0.36, -0.44]],
        [0.7, [0.08, 0.44, 0.32]],
      ],
      says: cycle(0.4, [0, 1, 2, 3], [0, 0.18, 0.4, 0.75]),
    },
    { lean: 0.16, armGain: 1.2 },
  ),

  // Distance and field running
  dist_run_180_spm_metronome_midfoot_stride: both(
    {
      ...JOG,
      dt: 0.333,
      len: 0.58,
      contact: 0.2,
      says: cycle(0.333, [0, 1, 2, 3], [0, 0.3, 0.6, 0.78]),
    },
    { lean: 0.08, armGain: 0.7 },
  ),
  dist_run_190_spm_bell_lap_kick_turnover: gears(
    [...times(2, { ...JOG, dt: 0.36, len: 0.66 }), ...times(4, { ...SPRINT, dt: 0.31, len: 0.92 })],
    undefined,
    { armGain: 1.05 },
  ),
  dist_run_100m_progressive_buildup_stride: gears(
    [
      { ...SPRINT, dt: 0.38, len: 0.68, contact: 0.16, way: JOG_WAY, rise: 0.02 },
      { ...SPRINT, dt: 0.35, len: 0.78, contact: 0.14, way: JOG_WAY, rise: 0.03 },
      ...times(2, { ...SPRINT, dt: 0.32, len: 0.96, contact: 0.12 }),
      { ...SPRINT, dt: 0.35, len: 0.8, contact: 0.14, way: JOG_WAY, rise: 0.03 },
      { ...SPRINT, dt: 0.38, len: 0.68, contact: 0.16, way: JOG_WAY, rise: 0.02 },
    ],
    [
      [0.75, 0],
      [0.75, 2.2],
      [0.75, 4.2],
    ],
  ),
  dist_run_uphill_ten_sec_alactic_forefoot_sprint: (() => {
    const flat = both(
      {
        ...SPRINT,
        dt: 0.27,
        len: 0.7,
        contact: 0.15,
        rise: 0.02,
        ball: 0.4,
        way: [
          [0.32, [0.08, 0.4, -0.3]],
          [0.66, [0.08, 0.5, 0.28]],
        ],
        says: cycle(0.27, [1, 2, 3, 0], [0, 0.35, 0.6, 0.85]),
      },
      { lean: 0.3, armGain: 1.25, height: 0.87 },
    );
    return { ...flat, make: onSlope(flat.make, 0.14) };
  })(),
  dist_run_uphill_lydiard_knee_lift_bounding: (() => {
    const flat = both(
      {
        ...SPRINT,
        dt: 0.56,
        len: 0.6,
        contact: 0.2,
        rise: 0.11,
        ball: 0.3,
        way: [
          [0.3, [0.08, 0.26, -0.26]],
          [0.68, [0.08, 0.5, 0.24]],
        ],
        says: cycle(0.56, [0, 1, 2, 3], [0, 0.16, 0.4, 0.8]),
      },
      { lean: 0.08, armGain: 1, land: 0.03 },
    );
    return { ...flat, make: onSlope(flat.make, 0.11) };
  })(),
  dist_run_billat_30_30_vvo2max_turf_repeats: gears(
    [
      { ...SPRINT, dt: 0.38, len: 0.68, contact: 0.16, way: JOG_WAY, rise: 0.02 },
      { ...SPRINT, dt: 0.35, len: 0.78, contact: 0.14, way: JOG_WAY, rise: 0.03 },
      ...times(2, { ...SPRINT, dt: 0.33, len: 0.92, contact: 0.12 }),
      { ...SPRINT, dt: 0.35, len: 0.78, contact: 0.14, way: JOG_WAY, rise: 0.03 },
      { ...SPRINT, dt: 0.38, len: 0.68, contact: 0.16, way: JOG_WAY, rise: 0.02 },
    ],
    [
      [0.75, 0],
      [-0.75, 0],
      [0.75, 3.8],
      [-0.75, 3.8],
    ],
  ),
  acft_sdc_stage5_closing_50m_lactate_sprint: {
    seconds: 4.2,
    make: () =>
      new Course([0, -1.25], 0)
        .label(1)
        .sprint(0, 1.2, { steps: 5, plant: 'L', plantYaw: 1.2 })
        .label(2)
        .sink(5, 5.8, 0.12, 0.12)
        .turnTo(Math.PI, 'left')
        .label(3)
        .sprint(0, -1.25, { steps: 5, plant: 'R', plantYaw: Math.PI + 1.2 })
        .label(0)
        .sink(11.2, 12, 0.12, 0.12)
        .turnTo(0, 'left')
        .build({
          cones: [
            [0.55, 1.45],
            [-0.55, 1.45],
            [0.55, -1.45],
            [-0.55, -1.45],
          ],
          armGain: 1.1,
        }),
  },
  rugby_goose_step_hitch_kick_acceleration: gait(
    [
      ...times(
        2,
        (i) =>
          ({
            ...SPRINT,
            dt: 0.32,
            len: 0.84,
            way:
              i === 1
                ? [
                    [0.36, KNEE],
                    [0.66, [0.08, 0.48, 0.56]],
                  ]
                : SPRINT_WAY,
            says: i === 0 ? [[0, 0] as const] : [[0.12, 1] as const],
          }) satisfies Step,
      ),
      { ...SPRINT, dt: 0.36, len: 0.68, contact: 0.18, way: SPRINT_WAY, says: [[0.14, 2]] },
      { ...SPRINT, dt: 0.46, len: 0.82, rise: 0.08, says: [[0, 3]] },
      ...times(2, { ...SPRINT, dt: 0.32, len: 0.92 }),
    ],
    {
      lean: [
        [0, 0.16],
        [0.7, 0.04],
        [1.0, 0.02],
        [1.5, 0.18],
      ],
      armGain: 0.95,
    },
  ),
  hockey_crossover_pushoff_drive: crossover(),
  off_ice_hockey_crossover_first_three_steps: crossoverBurst(),
  nordic_xc_ski_walking_hill_bounding_strides: (() => {
    const flat = both(
      {
        ...SPRINT,
        dt: 0.66,
        len: 1.05,
        contact: 0.24,
        rise: 0.09,
        way: [
          [0.3, [0.08, 0.2, -0.5]],
          [0.72, [0.08, 0.36, 0.34]],
        ],
        says: cycle(0.66, [0, 1, 2, 3], [0, 0.22, 0.42, 0.85]),
      },
      {
        lean: 0.28,
        land: 0.06,
        arms: 'loose',
      },
    );
    return { ...flat, make: onSlope(flat.make, 0.12) };
  })(),
  dance_cardio_bhangra_shoulder_bounce_high_knee: uneven(
    {
      says: [
        [0, 1],
        [0.2, 2],
      ],
    },
    {
      says: [
        [0, 3],
        [0.2, 0],
      ],
    },
    {
      dt: 0.56,
      len: 0,
      contact: 0.36,
      rise: 0.05,
      width: 0.1,
      way: [[0.5, [0.16, 0.48, 0.2], 0.5]],
    },
    {
      height: 0.86,
      lean: -0.02,
      land: 0.05,
      arms: 'swing',
      swing: [
        [0, 2.7],
        [0.28, 2.95],
        [0.56, 2.7],
        [0.84, 2.95],
      ],
      elbow: 0.5,
      spread: 0.55,
    },
  ),
};
