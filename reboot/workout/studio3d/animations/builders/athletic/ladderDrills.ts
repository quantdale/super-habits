import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import {
  BOX,
  ladder,
  runningLane,
  showLine,
} from '@/reboot/workout/studio3d/animations/builders/athletic/floor';
import {
  Steps,
  runDrill,
  type Drill,
  type StepOptions,
} from '@/reboot/workout/studio3d/animations/builders/athletic/footwork';

/** Feet inside a box, next to each other. */
const IN = 0.075;
/** A foot planted outside a rail. */
const OUT = 0.42;

const run = (drill: Omit<Drill, 'props'> & Partial<Pick<Drill, 'props'>>) => () =>
  runDrill({ props: ladder(), ...drill });

type Label = 0 | 1 | 2 | 3;

/** Repeats `[beat, value]` keys every `beats` beats until `total`. */
export const every = <V extends number = Label>(
  beats: number,
  total: number,
  pattern: readonly (readonly [number, V])[],
) => {
  const out: [number, V][] = [];
  for (let b = 0; b < total; b += beats) for (const [t, v] of pattern) out.push([b + t, v]);
  return out;
};

const quick: StepOptions = { swing: 0.95, lift: 0.08 };
const low = { height: 0.76, lean: 0.3, arms: 'ready' } as const;

/** One foot per box, forward (dir 1) or backward (dir -1). */
const oneIn = (dir: 1 | -1) => {
  const s = new Steps({ swing: 1.35, lift: dir > 0 ? 0.2 : 0.12, rise: 0.02 });
  for (let k = 1; k <= 6; k++) s.step(k % 2 ? 'L' : 'R', k % 2 ? IN : -IN, dir * k * BOX);
  return s;
};

/** Left then right in every box, forward, backward or toward the left. */
const twoIn = (boxes: number, o: StepOptions, dir: 1 | -1 | 'left' = 1) => {
  const s = new Steps(o);
  for (let k = 1; k <= boxes; k++) {
    const [x, z] = dir === 'left' ? [k * BOX, 0] : [0, dir * k * BOX];
    s.step('L', x + IN, z).step('R', x - IN, z);
  }
  return s;
};

/** In, in, out; switching the outside foot at every box. */
const icky = (dir: 1 | -1) => {
  const s = new Steps({ swing: 1.05, lift: 0.1 });
  for (let k = 1; k <= 4; k++) {
    const [a, b, side] = k % 2 ? (['R', 'L', -1] as const) : (['L', 'R', 1] as const);
    const z = dir * k * BOX;
    s.step(a, side * IN, z - 0.03)
      .step(b, -side * IN, z + 0.03)
      .step(a, side * OUT, z + dir * 0.06, { swing: 0.9 });
  }
  return s;
};

const scissors = () => {
  const s = new Steps({ swing: 0.5, lift: 0.05, rise: 0.05 });
  for (let k = 1; k <= 2; k++) {
    const z = k * BOX;
    const f = k % 2 ? 0.08 : -0.08;
    s.both(IN, z + f, -IN, z - f)
      .both(IN, z - f, -IN, z + f)
      .both(OUT, z + 0.1, -OUT, z + 0.1);
  }
  return s;
};

const hops = (n: number, step: number, o: StepOptions) => {
  const s = new Steps(o);
  for (let k = 1; k <= n; k++) s.hop(0, k * step);
  return s;
};

/** Two-footed ski hops from one side of the ladder to the other. */
const skiHops = (n: number, x: number, dz: number, o: StepOptions) => {
  const s = new Steps(o);
  for (let k = 1; k <= n; k++) s.hop(k % 2 ? x : -x, k * dz, { half: 0.055 });
  return s;
};

/** Hops on the right leg through the given places, the left foot tucked behind. */
export const oneLegHops = (
  places: readonly (readonly [number, number])[],
  o: StepOptions = {},
  tucked: readonly [number, number, number] = [0.1, 0.3, -0.24],
) => {
  const s = new Steps({ swing: 0.52, lift: 0.03, rise: 0.1, ...o });
  s.hang('L', tucked);
  for (const [x, z] of places) s.step('R', x, z);
  return s;
};

const aliShuffle = () => {
  const s = new Steps({ swing: 0.55, lift: 0.05, rise: 0.035 });
  for (let k = 1; k <= 6; k++) {
    const x = Math.ceil(k / 2) * BOX;
    const [front, back] = [-0.05, -0.43];
    s.both(x + 0.08, k % 2 ? front : back, x - 0.08, k % 2 ? back : front);
  }
  return s;
};

/** Travels left: the right foot crosses in front (or behind) into one box, the left opens. */
const crossover = (behind: boolean) => {
  const s = new Steps({ swing: 1.1, lift: behind ? 0.08 : 0.14 });
  for (let k = 1; k <= 4; k += 2) {
    s.step('R', k * BOX, behind ? -0.12 : 0.12).step('L', (k + 1) * BOX, behind ? 0.08 : -0.11);
  }
  return s;
};

const slalom = () => {
  const s = new Steps({ swing: 1.25, lift: 0.14, rise: 0.05 });
  for (let k = 1; k <= 4; k++) s.step(k % 2 ? 'L' : 'R', k % 2 ? 0.46 : -0.46, k * BOX);
  return s;
};

const centipede = () => {
  const s = new Steps(quick);
  const z = BOX;
  s.step('L', IN, z).step('R', -IN, z);
  s.step('L', 0.56, z + 0.05).step('R', 0.36, z + 0.05);
  s.step('R', -IN, 2 * z).step('L', IN, 2 * z);
  s.step('R', -0.56, 2 * z + 0.05).step('L', -0.36, 2 * z + 0.05);
  return s;
};

const doubleTapStick = () => {
  const s = new Steps({ swing: 0.95, lift: 0.09 });
  for (const k of [1, 2]) {
    const [a, b, side] = k % 2 ? (['L', 'R', 1] as const) : (['R', 'L', -1] as const);
    const z = k * BOX;
    s.step(a, side * IN, z).step(b, -side * IN, z);
    s.step(a, side * 0.46, z + 0.06, { swing: 0.9, rise: 0.04 });
    s.hang(b, [-side * 0.12, 0.3, -0.2], { swing: 0.75 });
    s.wait(2);
  }
  return s;
};

const squatOut = () => {
  const s = new Steps({ swing: 0.9, lift: 0.08 });
  for (const k of [1, 2]) {
    const [a, b, side] = k % 2 ? (['L', 'R', 1] as const) : (['R', 'L', -1] as const);
    const z = k * BOX;
    s.step(a, side * IN, z).step(b, -side * IN, z);
    s.both(OUT, z, -OUT, z, { dt: 1.1, swing: 0.55, rise: 0.05 });
    s.wait(0.9);
  }
  return s;
};

const twistHops = () => {
  const s = new Steps({ swing: 0.62, lift: 0.04, rise: 0.16, spin: true, dt: 1.5 });
  return s.hop(0, BOX, { yaw: Math.PI }).hop(0, 2 * BOX, { yaw: 0 });
};

const splitStep = () => {
  const s = new Steps({ swing: 0.6, lift: 0.05, rise: 0.03 });
  for (let k = 1; k <= 4; k++) {
    const z = k * BOX;
    if (k % 2) s.both(IN, z, -0.36, z - 0.34);
    else s.both(0.36, z - 0.34, -IN, z);
  }
  return s;
};

/** Wide outside the rails beside a rung, then both feet into the next box. */
const hopscotch = () => {
  const s = new Steps({ swing: 0.58, lift: 0.04, rise: 0.09 });
  for (let k = 1; k <= 3; k++) {
    s.both(OUT, (k - 0.5) * BOX, -OUT, (k - 0.5) * BOX).hop(0, k * BOX, { half: 0.08 });
  }
  return s;
};

const sideStraddle = () => {
  const s = new Steps({ swing: 0.55, lift: 0.04, rise: 0.07 });
  for (let k = 1; k <= 3; k++) {
    s.hop(k * BOX, 0, { half: 0.08 }).both(k * BOX + 0.2, 0.37, k * BOX + 0.1, -0.37);
  }
  return s;
};

const buzzFeet = () => {
  const s = new Steps({ swing: 0.95, lift: 0.045 });
  for (let k = 1; k <= 3; k++) {
    const x = k * BOX;
    s.step('L', x + 0.09, 0.02).step('R', x - 0.09, 0.02);
    s.step('L', x + 0.09, -0.02).step('R', x - 0.09, -0.02);
  }
  return s;
};

/** Two boxes forward, one back: a net gain of one box. */
const jabStep = () => {
  const s = new Steps({ swing: 1, lift: 0.1 });
  for (const k of [1, 2]) {
    s.step('L', IN, k * BOX).step('R', -IN, k * BOX);
    s.step('L', IN, (k + 1) * BOX).step('R', -IN, (k + 1) * BOX);
    s.step('L', IN, k * BOX + 0.03).step('R', -IN, k * BOX - 0.03);
  }
  return s;
};

const inInOutOut = () => {
  const s = new Steps({ swing: 1, lift: 0.09 });
  for (let k = 1; k <= 3; k++) {
    const x = k * BOX;
    s.step('L', x + IN, 0).step('R', x - IN, 0);
    s.step('L', x + 0.12, -OUT).step('R', x - 0.1, -OUT);
  }
  return s;
};

/** Behind, wide, switch: the outside foot crosses behind the standing leg into the box. */
const riverdance = () => {
  const s = new Steps({ swing: 1, lift: 0.1 });
  for (const k of [1, 2]) {
    const [a, b, side] = k % 2 ? (['R', 'L', 1] as const) : (['L', 'R', -1] as const);
    const z = k * BOX;
    s.step(a, side * 0.12, z - 0.1);
    s.step(b, side * OUT, z + 0.04);
    s.step(a, side * 0.05, z + BOX + 0.07, { swing: 0.9 });
  }
  return s;
};

const lateral = { travel: [3 * BOX, 0], props: ladder(true) } as const;

export const LADDER_DRILLS: Record<string, () => ExerciseEvaluator> = {
  ladder_one_foot_run: run({
    steps: oneIn(1),
    travel: [0, 6 * BOX],
    lean: 0.14,
    phases: every(2, 6, [
      [0, 3],
      [0.95, 0],
      [1.3, 1],
      [1.95, 2],
    ]),
  }),
  ladder_two_feet_run: run({
    steps: twoIn(4, quick),
    travel: [0, 4 * BOX],
    height: 0.82,
    lean: 0.16,
    phases: every(2, 8, [
      [0, 2],
      [0.6, 0],
      [1.6, 1],
    ]),
  }),
  ladder_high_knee_run: run({
    steps: twoIn(3, { swing: 1.4, lift: 0.42, rise: 0.02 }),
    travel: [0, 3 * BOX],
    height: 0.88,
    lean: 0.04,
    phases: every(2, 6, [
      [0, 0],
      [0.75, 1],
      [1, 2],
      [1.75, 3],
    ]),
  }),
  ladder_lateral_high_knee_run: run({
    ...lateral,
    steps: twoIn(3, { swing: 1.4, lift: 0.42, rise: 0.02 }, 'left'),
    height: 0.88,
    lean: 0.04,
    phases: every(2, 6, [
      [0, 0],
      [0.8, 1],
      [1.1, 2],
      [1.8, 3],
    ]),
  }),
  ladder_lateral_two_in_shuffle: run({
    ...low,
    steps: twoIn(4, { swing: 0.95, lift: 0.07 }, 'left'),
    travel: [4 * BOX, 0],
    props: ladder(true),
    phases: every(2, 8, [
      [0, 2],
      [0.4, 0],
      [1.2, 1],
    ]),
  }),
  ladder_in_out_scissors: run({
    steps: scissors(),
    travel: [0, 2 * BOX],
    height: 0.8,
    land: 0.03,
    phases: every(3, 6, [
      [0, 3],
      [0.6, 0],
      [1.5, 1],
      [2.4, 2],
    ]),
  }),
  ladder_backward_one_in_run: run({
    steps: oneIn(-1),
    travel: [0, -6 * BOX],
    height: 0.82,
    lean: 0.32,
    phases: every(2, 6, [
      [0, 0],
      [0.85, 1],
      [1.2, 2],
      [1.85, 3],
    ]),
  }),
  ladder_backward_two_in_run: run({
    steps: twoIn(4, { swing: 1, lift: 0.08 }, -1),
    travel: [0, -4 * BOX],
    height: 0.79,
    lean: 0.36,
    armGain: 0.7,
    phases: every(2, 8, [
      [0, 2],
      [0.4, 0],
      [1.2, 1],
    ]),
  }),
  ladder_backward_icky_shuffle: run({
    steps: icky(-1),
    travel: [0, -4 * BOX],
    height: 0.77,
    lean: 0.34,
    arms: 'ready',
    phases: every(3, 12, [
      [0, 3],
      [0.5, 0],
      [1.3, 1],
      [2.2, 2],
    ]),
  }),
  ladder_linear_bunny_hops: run({
    steps: hops(4, BOX, { swing: 0.55, lift: 0.02, rise: 0.1 }),
    travel: [0, 4 * BOX],
    land: 0.05,
    height: 0.87,
    arms: 'hop',
    phases: every(1, 4, [
      [0, 2],
      [0.22, 3],
      [0.42, 0],
      [0.6, 1],
    ]),
  }),
  ladder_lateral_ski_hops: run({
    steps: skiHops(4, 0.37, BOX, { swing: 0.6, lift: 0.03, rise: 0.12 }),
    travel: [0, 4 * BOX],
    land: 0.08,
    height: 0.85,
    arms: 'hop',
    phases: every(2, 4, [
      [0, 3],
      [0.35, 0],
      [0.95, 1],
      [1.35, 2],
    ]),
  }),
  ladder_single_leg_linear_hops: run({
    steps: oneLegHops([1, 2, 3, 4].map((k) => [-0.02, k * BOX] as const)),
    travel: [0, 4 * BOX],
    land: 0.06,
    arms: 'hop',
    phases: every(1, 4, [
      [0, 2],
      [0.24, 3],
      [0.44, 0],
      [0.62, 1],
    ]),
  }),
  ladder_single_leg_zigzag_hops: run({
    steps: oneLegHops(
      [1, 2, 3, 4].map((k) => [k % 2 ? 0.38 : -0.38, k * BOX] as const),
      { swing: 0.62, rise: 0.12 },
    ),
    travel: [0, 4 * BOX],
    land: 0.09,
    arms: 'hop',
    phases: every(2, 4, [
      [0, 3],
      [0.38, 0],
      [0.98, 1],
      [1.38, 2],
    ]),
  }),
  ladder_ali_shuffle: run({
    steps: aliShuffle(),
    travel: [3 * BOX, 0],
    props: ladder(true),
    height: 0.84,
    lean: 0.06,
    arms: 'guard',
    phases: every(2, 6, [
      [0, 1],
      [0.6, 0],
      [1.2, 2],
      [1.7, 3],
    ]),
  }),
  ladder_crossover_carioca: run({
    steps: crossover(false),
    travel: [4 * BOX, 0],
    props: ladder(true),
    height: 0.84,
    hipTurn: [
      [0, -0.2],
      [1, 0.6],
      [2, -0.2],
      [3, 0.6],
    ],
    arms: 'wide',
    phases: every(2, 4, [
      [0, 3],
      [0.3, 0],
      [1, 1],
      [1.4, 2],
    ]),
  }),
  ladder_reverse_crossover: run({
    steps: crossover(true),
    travel: [4 * BOX, 0],
    props: ladder(true),
    height: 0.8,
    lean: 0.2,
    hipTurn: [
      [0, 0.15],
      [1, -0.6],
      [2, 0.15],
      [3, -0.6],
    ],
    arms: 'wide',
    phases: every(2, 4, [
      [0, 0],
      [0.45, 1],
      [1.1, 2],
      [1.7, 3],
    ]),
  }),
  ladder_slalom_cut: run({
    steps: slalom(),
    travel: [0, 4 * BOX],
    height: 0.76,
    lean: 0.24,
    drive: 0.5,
    phases: every(2, 4, [
      [0, 3],
      [0.3, 0],
      [0.95, 1],
      [1.35, 2],
    ]),
  }),
  ladder_centipede: run({
    steps: centipede(),
    travel: [0, 2 * BOX],
    height: 0.77,
    lean: 0.22,
    arms: 'ready',
    phases: [
      [0, 3],
      [0.3, 0],
      [2.3, 1],
      [4.3, 2],
      [6.3, 3],
    ],
  }),
  ladder_double_tap_stick: run({
    steps: doubleTapStick(),
    travel: [0, 2 * BOX],
    height: 0.82,
    dip: [
      [0, 0],
      [2, 0],
      [3.3, 0.08],
      [4.6, 0.08],
      [5, 0],
      [7, 0],
      [8.3, 0.08],
      [9.6, 0.08],
    ],
    lean: 0.18,
    phases: every(5, 10, [
      [0, 3],
      [0.4, 0],
      [1.3, 1],
      [2.4, 2],
    ]),
  }),
  ladder_squat_out_in_out: run({
    steps: squatOut(),
    travel: [0, 2 * BOX],
    height: 0.84,
    dip: every<number>(4, 8, [
      [0, 0.04],
      [2.7, 0.03],
      [3.5, 0.26],
    ]),
    lean: every<number>(4, 8, [
      [0, 0.12],
      [2.7, 0.12],
      [3.5, 0.42],
    ]),
    kneesOut: 0.3,
    arms: 'ready',
    phases: every(4, 8, [
      [0, 3],
      [0.4, 0],
      [2.4, 1],
      [3.6, 2],
    ]),
  }),
  ladder_hopscotch: run({
    steps: hopscotch(),
    travel: [0, 3 * BOX],
    land: 0.06,
    arms: 'hop',
    phases: every(2, 6, [
      [0, 3],
      [0.4, 0],
      [1, 1],
      [1.35, 2],
    ]),
  }),
  ladder_180_twist_hops: run({
    steps: twistHops(),
    travel: [0, 2 * BOX],
    yaw: [
      [0, 0],
      [0.85, 0],
      [1.5, Math.PI],
      [2.35, Math.PI],
    ],
    land: 0.12,
    arms: 'hop',
    phases: [
      [0, 0],
      [0.9, 1],
      [1.45, 2],
      [2.35, 3],
    ],
  }),
  ladder_rapid_split_step: run({
    steps: splitStep(),
    travel: [0, 4 * BOX],
    height: 0.83,
    phases: every(2, 4, [
      [0, 3],
      [0.5, 0],
      [1.2, 1],
      [1.6, 2],
    ]),
  }),
  ladder_side_straddle_hop: run({
    steps: sideStraddle(),
    ...lateral,
    land: 0.04,
    height: 0.8,
    arms: 'hop',
    phases: [
      ...every(2, 6, [
        [0, 2],
        [0.5, 0],
        [1.4, 1],
      ]),
      [5.7, 3],
    ],
  }),
  ladder_quick_feet_lateral_shuffle: run({
    ...low,
    steps: buzzFeet(),
    ...lateral,
    height: 0.72,
    lean: 0.38,
    phases: every(4, 12, [
      [0, 3],
      [0.4, 0],
      [1.5, 1],
      [2.4, 2],
    ]),
  }),
  ladder_forward_backward_jab_step: run({
    steps: jabStep(),
    travel: [0, 2 * BOX],
    height: 0.82,
    drive: 0.55,
    phases: every(6, 12, [
      [0, 3],
      [0.8, 0],
      [3.4, 1],
      [4.3, 2],
    ]),
  }),
  ladder_single_leg_in_out_hop: run({
    steps: oneLegHops([
      [-0.02, BOX],
      [-0.42, BOX],
      [-0.02, 2 * BOX],
      [-0.42, 2 * BOX],
    ]),
    travel: [0, 2 * BOX],
    land: 0.07,
    arms: 'hop',
    phases: every(2, 4, [
      [0, 3],
      [0.4, 0],
      [1, 1],
      [1.4, 2],
    ]),
  }),
  ladder_forward_icky_shuffle: run({
    steps: icky(1),
    travel: [0, 4 * BOX],
    height: 0.82,
    lean: 0.18,
    phases: every(3, 12, [
      [0, 3],
      [0.5, 0],
      [1.3, 1],
      [2.2, 2],
    ]),
  }),
  ladder_lateral_in_in_out_out: run({
    ...low,
    steps: inInOutOut(),
    ...lateral,
    height: 0.79,
    phases: every(4, 12, [
      [0, 3],
      [0.4, 0],
      [1.3, 1],
      [2.3, 2],
    ]),
  }),
  ladder_heel_toe_riverdance: run({
    steps: riverdance(),
    travel: [0, 2 * BOX],
    height: 0.82,
    hipTurn: [
      [0, -0.2],
      [1, -0.5],
      [2, 0.1],
      [3, 0.2],
      [4, 0.5],
      [5, -0.1],
    ],
    arms: 'wide',
    phases: every(3, 6, [
      [0, 3],
      [0.3, 0],
      [1.1, 1],
      [1.6, 2],
      [2.4, 3],
    ]),
  }),
  ladder_broad_hop_pause: run({
    steps: hops(2, 2 * BOX, { dt: 3, swing: 0.75, lift: 0.05, rise: 0.12 }),
    travel: [0, 4 * BOX],
    height: 0.87,
    dip: [
      [0, 0.15],
      [0.7, 0.13],
      [1.4, 0.02],
      [2, 0.2],
      [2.35, 0],
      [3, 0.15],
      [3.7, 0.13],
      [4.4, 0.02],
      [5, 0.2],
      [5.35, 0],
    ],
    lean: [
      [0, 0.32],
      [0.7, 0.32],
      [1.4, 0.05],
      [2, 0.55],
      [2.4, 0.2],
      [3, 0.32],
      [3.7, 0.32],
      [4.4, 0.05],
      [5, 0.55],
      [5.4, 0.2],
    ],
    arms: 'swing',
    swing: [
      [0, 0.6],
      [0.7, 0.4],
      [1.2, 0.1],
      [1.9, -0.8],
      [2.6, 1.1],
      [3, 0.6],
      [3.7, 0.4],
      [4.3, 0.1],
      [4.9, -0.8],
      [5.6, 1.1],
    ],
    phases: every(3, 6, [
      [0, 2],
      [0.8, 3],
      [1.4, 0],
      [2.1, 1],
    ]),
  }),
  rapid_line_lateral_hops: run({
    steps: skiHops(4, 0.16, 0, { swing: 0.6, lift: 0.03, rise: 0.05 }),
    land: 0.035,
    height: 0.86,
    arms: 'hop',
    props: ({ eq }) => showLine(eq, true),
    phases: every(2, 4, [
      [0, 3],
      [0.4, 0],
      [1, 1],
      [1.4, 2],
    ]),
  }),
  single_leg_line_lateral_hops: run({
    steps: oneLegHops(
      [
        [0.15, 0],
        [-0.15, 0],
        [0.15, 0],
        [-0.15, 0],
      ],
      { rise: 0.07 },
    ),
    land: 0.055,
    arms: 'hop',
    props: ({ eq }) => showLine(eq, true),
    phases: every(2, 4, [
      [0, 1],
      [0.4, 2],
      [1, 3],
      [1.4, 0],
    ]),
  }),
  backward_run_mechanics: run({
    steps: (() => {
      const s = new Steps({ swing: 1.35, lift: 0.2, rise: 0.02 });
      for (let k = 1; k <= 4; k++) s.step(k % 2 ? 'L' : 'R', k % 2 ? 0.08 : -0.08, -k * 0.6);
      return s;
    })(),
    travel: [0, -2.4],
    height: 0.83,
    lean: 0.28,
    props: runningLane(-2.4),
    phases: every(2, 4, [
      [0, 0],
      [0.5, 1],
      [0.95, 2],
      [1.4, 3],
    ]),
  }),
};
