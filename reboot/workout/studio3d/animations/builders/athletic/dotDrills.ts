import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { Side } from '@/reboot/workout/studio3d/rigTypes';
import { showTurfTrack } from '@/reboot/workout/studio3d/animations/builders/common';
import {
  runningLane,
  showLine,
  showQuarters,
} from '@/reboot/workout/studio3d/animations/builders/athletic/floor';
import {
  Steps,
  runDrill,
  type Drill,
  type StepOptions,
} from '@/reboot/workout/studio3d/animations/builders/athletic/footwork';
import { every } from '@/reboot/workout/studio3d/animations/builders/athletic/ladderDrills';

type Place = readonly [x: number, z: number];

/** Distance of the corner dots from the middle of the mat. */
const D = 0.36;
/** Distance of the four outer dots of the compass. */
const FAR = 0.6;
/** Half the distance between feet kept together. */
const TOGETHER = 0.06;
const FIVE = [0, 1, 2, 3, 4];
const COMPASS = [0, 5, 6, 7, 8];

/** The dot mat with only the dots this drill uses. */
const dots = (which?: readonly number[]) => (eq: EquipmentSet) =>
  eq.use('dotMat').dots.forEach((dot, i) => {
    dot.visible = !which || which.includes(i);
  });

const run = (floor: (eq: EquipmentSet) => void, drill: Drill) => () =>
  runDrill({ land: 0.04, height: 0.85, arms: 'hop', props: ({ eq }) => floor(eq), ...drill });

const hop: StepOptions = { swing: 0.55, lift: 0.03, rise: 0.05 };

/** Lands the feet on the pair of dots `z` ahead of the middle. */
const split = (s: Steps, z: number, o?: StepOptions) => s.both(D, z, -D, z, o);

/** Hops on one leg through the places while the other foot stays tucked behind. */
const onOneFoot = (side: Side, places: readonly Place[], o: StepOptions = {}) => {
  const s = new Steps({ swing: 0.52, lift: 0.03, rise: 0.08, ...o });
  s.hang(side === 'L' ? 'R' : 'L', [side === 'L' ? -0.1 : 0.1, 0.3, -0.24]);
  for (const [x, z] of places) s.step(side, x, z);
  return s;
};

const together = (places: readonly Place[], o: StepOptions = hop) => {
  const s = new Steps(o);
  for (const [x, z] of places) s.hop(x, z, { half: TOGETHER });
  return s;
};

/** Out along each spoke and back to the middle. */
const spokes = (ends: readonly Place[]) => ends.flatMap((end): Place[] => [end, [0, 0]]);

const oneFootDots = (side: Side) => {
  const x = side === 'L' ? D : -D;
  return run(dots(FIVE), {
    // Own rear corner, middle, far front corner, across the front, middle, across the back.
    steps: onOneFoot(side, [
      [x, -D],
      [0, 0],
      [-x, D],
      [x, D],
      [0, 0],
      [-x, -D],
    ]),
    phases: [
      [0, 0],
      [1, 1],
      [2, 2],
      [4, 3],
    ],
  });
};

const spinHops = () => {
  const s = new Steps(hop);
  const spin = { dt: 1.5, swing: 0.7, rise: 0.17, spin: true };
  // Middle, straddle, half turn in the air; then the same facing the other way.
  s.hop(0, 0, { half: TOGETHER });
  split(s, D).both(-D, D, D, D, { ...spin, yaw: Math.PI });
  s.wait(0.3);
  s.both(-TOGETHER, 0, TOGETHER, 0, { yaw: Math.PI })
    .both(-D, -D, D, -D, { yaw: Math.PI })
    .both(D, -D, -D, -D, { ...spin, yaw: 0 });
  return s.wait(0.3);
};

const switches = () => {
  const s = new Steps({ swing: 0.6, lift: 0.05, rise: 0.05 });
  for (let k = 0; k < 4; k++) {
    const z = k % 2 ? 0.3 : -0.3;
    s.both(0.3, z, -0.3, -z);
  }
  return s;
};

const crossHops = () => {
  const s = new Steps({ swing: 0.6, lift: 0.04, rise: 0.06 });
  for (const f of [1, -1]) {
    s.both(-0.09, f * 0.14, 0.09, f * -0.14).both(0.32, 0, -0.32, 0);
  }
  return s;
};

/** Fast feet on the spot, a hop to load on the cue, a burst to one side and back. */
const chop = () => {
  const s = new Steps({ swing: 0.5, lift: 0.045, rise: 0 });
  const phases: [number, 0 | 1 | 2 | 3][] = [];
  for (const [lead, trail, out] of [
    ['L', 'R', 1],
    ['R', 'L', -1],
  ] as const) {
    phases.push([s.at, 0]);
    for (let k = 0; k < 6; k++) {
      const side = k % 2 ? lead : trail;
      s.step(side, side === 'L' ? 0.17 : -0.17, 0, { dt: 0.55 });
    }
    phases.push([s.at, 1]);
    s.both(0.23, 0, -0.23, 0, { dt: 0.9, swing: 0.5, rise: 0.04 });
    phases.push([s.at + 0.2, 2]);
    const burst = { swing: 0.95, lift: 0.08, rise: 0.02 };
    s.step(lead, out * 0.72, 0, burst).step(trail, out * 0.3, 0, burst);
    phases.push([s.at + 0.3, 3]);
    s.step(trail, out * -0.17, 0, { ...burst, dt: 1.3 }).step(lead, out * 0.17, 0, burst);
  }
  return { steps: s, phases };
};

export const DOT_DRILLS: Record<string, () => ExerciseEvaluator> = {
  five_dot_up_and_back: run(dots(FIVE), {
    steps: (() => {
      const s = new Steps({ ...hop, rise: 0.035 });
      split(s, -D).hop(0, 0, { half: TOGETHER });
      return split(s, D).hop(0, 0, { half: TOGETHER });
    })(),
    arms: 'ready',
    height: 0.82,
    lean: 0.2,
    phases: every(4, 4, [
      [0, 0],
      [1, 1],
      [2, 2],
      [3, 3],
    ]),
  }),
  five_dot_split_straddle_hop: run(dots(FIVE), {
    // The same dots in an even, higher bounce that sinks into every landing.
    steps: (() => {
      const s = new Steps({ swing: 0.6, lift: 0.03, rise: 0.13 });
      split(s.hop(0, 0, { half: TOGETHER }), D);
      return split(s.hop(0, 0, { half: TOGETHER }), -D);
    })(),
    land: 0.1,
    phases: every(4, 4, [
      [0, 0],
      [1, 1],
      [2, 2],
      [3, 3],
    ]),
  }),
  five_dot_right_foot_hop: oneFootDots('R'),
  five_dot_left_foot_hop: oneFootDots('L'),
  five_dot_both_feet_figure_8: run(dots(FIVE), {
    steps: together([
      [0, 0],
      [-D, D],
      [D, D],
      [0, 0],
      [-D, -D],
      [D, -D],
    ]),
    phases: [
      [0, 0],
      [2, 1],
      [3, 2],
      [5, 3],
    ],
  }),
  five_dot_180_spin_hop: run(dots(FIVE), {
    steps: spinHops(),
    yaw: [
      [0, 0],
      [2.8, 0],
      [3.5, Math.PI],
      [6.6, Math.PI],
      [7.3, 0],
    ],
    land: 0.08,
    phases: every(3.8, 7, [
      [0, 1],
      [1, 2],
      [2.1, 3],
      [3.5, 0],
    ]),
  }),
  five_dot_rapid_split_switch: run(dots(FIVE), {
    steps: switches(),
    arms: 'pump',
    armGain: 0.7,
    height: 0.8,
    phases: every(2, 4, [
      [0, 2],
      [0.35, 3],
      [1, 0],
      [1.35, 1],
    ]),
  }),
  compass_four_way_center_hops: run(dots(COMPASS), {
    drive: 0.08,
    steps: together(
      spokes([
        [0, FAR],
        [-FAR, 0],
        [0, -FAR],
        [FAR, 0],
      ]),
      { ...hop, swing: 0.7 },
    ),
    phases: [
      [0, 0],
      [2, 1],
      [4, 2],
      [6, 3],
    ],
  }),
  compass_eight_way_star_hops: run(dots(), {
    drive: 0.06,
    armGain: 0.5,
    steps: together(
      spokes([
        [0, FAR],
        [-D, D],
        [D, D],
        [-FAR, 0],
        [FAR, 0],
        [0, -FAR],
        [-D, -D],
        [D, -D],
      ]),
      { ...hop, swing: 0.9 },
    ),
    phases: [
      [0, 0],
      [6, 1],
      [10, 2],
      [15, 3],
    ],
  }),
  single_leg_compass_hops: run(dots(COMPASS), {
    drive: 0.08,
    steps: onOneFoot(
      'R',
      spokes([
        [0, 0.5],
        [-0.5, 0],
        [0, -0.5],
        [0.5, 0],
      ]),
      { rise: 0.09, swing: 0.7 },
    ),
    land: 0.06,
    phases: [
      [0, 0],
      [2, 1],
      [4, 2],
      [6, 3],
    ],
  }),
  quadrant_quick_hops: run(showQuarters, {
    steps: together(
      [
        [0.22, 0.22],
        [-0.22, 0.22],
        [-0.22, -0.22],
        [0.22, -0.22],
      ],
      { ...hop, rise: 0.06 },
    ),
    phases: every(4, 4, [
      [0, 0],
      [1, 1],
      [2, 2],
      [3, 3],
    ]),
  }),
  cross_pattern_jump_footwork: run((eq) => showLine(eq, true), {
    steps: crossHops(),
    arms: 'ready',
    height: 0.83,
    phases: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
    ],
  }),
  reactive_mirror_footwork_chop: run(
    (eq) => showTurfTrack(eq, { showLane: false, showGrid: true }),
    { ...chop(), height: 0.74, lean: 0.36, arms: 'ready' },
  ),
  single_leg_hop_and_stick_stabilization: run(() => undefined, {
    steps: onOneFoot('R', [[0, 0.55]], { dt: 1.5, swing: 0.55, rise: 0.12 }).wait(3.5),
    travel: [0, 0.55],
    // Loads, hops, sinks into the landing and holds it still for three seconds.
    dip: [
      [0, 0.09],
      [0.75, 0.14],
      [0.95, 0.02],
      [1.5, 0.02],
      [2, 0.09],
    ],
    lean: 0.24,
    arms: 'swing',
    swing: [
      [0, 0.7],
      [0.6, -0.5],
      [1.2, 0.9],
      [2, 0.7],
    ],
    elbow: 0.7,
    props: runningLane(0.55),
    phases: [
      [0, 0],
      [0.9, 1],
      [1.5, 2],
      [2.05, 3],
    ],
  }),
};
