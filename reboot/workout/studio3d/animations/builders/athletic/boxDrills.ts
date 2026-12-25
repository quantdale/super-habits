import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { Side } from '@/reboot/workout/studio3d/rigTypes';
import { placeMiniHurdles } from '@/reboot/workout/studio3d/animations/builders/common';
import { boxes, type BoxSpot } from '@/reboot/workout/studio3d/animations/builders/athletic/floor';
import type { FrameInfo } from '@/reboot/workout/studio3d/animations/builders/athletic/footwork';
import {
  Stage,
  turning,
  type Keys,
  type LeapOptions,
} from '@/reboot/workout/studio3d/animations/builders/athletic/leaps';

const G = 9.8;
const HALF = 0.13;
const BEHIND = [0.1, 0.24, -0.2] as const;
const KNEE_UP = [0.1, 0.44, 0.24] as const;

/** Boxes at places on the course; a hair lower than the feet, which land toes first. */
const on =
  (...spots: readonly BoxSpot[]) =>
  ({ eq, view }: FrameInfo) =>
    boxes(...spots.map(([x, z, top]) => [...view(x, z), top - 0.01] as const))(eq);

/** Leaps for `time` seconds along a true ballistic arc. */
const arc = (s: Stage, off: number, time: number, x: number, z: number, o: LeapOptions = {}) =>
  s.leap(off, off + time, (G * time * time) / 8, x, z, o);

/** Steps off a box, left foot leading, with next to no jump. Returns the touchdown time. */
const stepOff = (s: Stage, off: number, height: number, z: number, o: LeapOptions = {}) => {
  const time = 0.34;
  s.hang(off - 0.05, 'L', [0.12, 0.03, 0.24], 0.4);
  arc(s, off, time, 0, z, { from: height, load: 0.05, prep: 0.3, lift: 0.05, ...o });
  return off + time;
};

/** Turns left on the spot at (0, z), from one heading to the opposite one. */
const turnAbout = (s: Stage, t: number, z: number, from: number, y = 0) => {
  const place = (at: number, side: Side, yaw: number) => {
    const w = side === 'L' ? HALF : -HALF;
    s.foot(at, side, w * Math.cos(yaw), z - w * Math.sin(yaw), { yaw, y, swing: 0.5, lift: 0.08 });
  };
  place(t + 0.4, 'L', from + 1.2);
  place(t + 0.82, 'R', from + Math.PI);
  place(t + 1.22, 'L', from + Math.PI);
};

/**
 * Walks back to a box behind, climbs it and turns to face ahead again. Returns what the drill
 * needs to know about it: when it is over, the heading and the height under the body.
 */
const backOnto = (s: Stage, t: number, z: number, box: number, height: number) => {
  turnAbout(s, t, z + 0.06, 0);
  let at = t + 1.75;
  let side: Side = 'R';
  const x = (foot: Side) => (foot === 'L' ? -HALF : HALF);
  // Walk until the box is one step away.
  for (let here = z - 0.5; here > box + 0.42; here -= 0.5) {
    s.foot(at, side, x(side), here, { yaw: Math.PI, swing: 0.4 });
    side = side === 'L' ? 'R' : 'L';
    at += 0.42;
  }
  const up = { yaw: Math.PI, y: height, swing: 0.55, lift: 0.2 };
  const other: Side = side === 'L' ? 'R' : 'L';
  s.foot(at, side, x(side), box, up).foot(at + 0.62, other, x(other), box, up);
  const top = at + 0.8;
  turnAbout(s, top, box, Math.PI, height);
  return {
    total: top + 1.4,
    // The hips are on their way before the foot drops.
    smooth: 0.65,
    yaw: turning([
      [t + 0.1, 0],
      [t + 0.9, Math.PI],
      [top + 0.1, Math.PI],
      [top + 0.95, 2 * Math.PI],
    ]),
    floors: [
      [at - 0.05, 0],
      [at + 0.6, height],
    ] as Keys,
  };
};

type Up = {
  height: number;
  /** Box position; the jump starts at the origin. */
  x?: number;
  z?: number;
  one?: boolean;
};

/** Up onto a box, stand tall, step back down. */
const boxJump =
  ({ height, x = 0, z = 0, one = false }: Up) =>
  () => {
    const s = new Stage();
    const time = one ? 0.46 : 0.54;
    const spot = z ? z - 0.04 : 0;
    if (one) s.hang(0.1, 'L', BEHIND, 0.35);
    arc(s, 0.7, time, x, spot, {
      to: height,
      one: one ? 'R' : undefined,
      load: one ? 0.18 : 0.25,
      give: one ? 0.16 : 0.24,
      hold: one ? 0.5 : 0.1,
      lift: 0.24,
    });
    if (one) s.hang(0.95, 'L', KNEE_UP, 0.4).hang(1.6, 'L', BEHIND, 0.45);
    const down = one ? 3.1 : 2.75;
    if (one) s.foot(2.45, 'L', x + HALF, spot, { y: height, swing: 0.4, lift: 0.02 });
    s.foot(down, 'R', -HALF, 0, { swing: 0.55, lift: 0.08 });
    if (one) s.hang(down + 0.55, 'L', BEHIND, 0.5);
    else s.foot(down + 0.5, 'L', HALF, 0, { swing: 0.55, lift: 0.08 });
    return s.build(down + 0.95, {
      center: [x / 2, z / 2],
      floors: [
        [down - 0.7, height],
        [down + 0.02, 0],
      ],
      props: on([x, z, height]),
      peak: one ? 1.8 : 2.3,
      phases: [
        [0, 0],
        [0.66, 1],
        [0.65 + time, 2],
        [down - 0.55, 3],
        [down + 0.6, 0],
      ],
    });
  };

export const BOX_DRILLS: Record<string, () => ExerciseEvaluator> = {
  single_leg_box_jump: boxJump({ height: 0.28, z: 0.6, one: true }),
  lateral_box_jump: boxJump({ height: 0.45, x: 0.64 }),
  single_leg_lateral_box_jump: boxJump({ height: 0.25, x: 0.58, one: true }),
  seated_box_jump: () => {
    const s = new Stage();
    arc(s, 1.5, 0.54, 0, 0.58, { to: 0.45, give: 0.24, hold: 0.1, lift: 0.24 });
    s.foot(3.4, 'R', -HALF, 0, { swing: 0.55, lift: 0.08 });
    s.foot(3.85, 'L', HALF, 0, { swing: 0.55, lift: 0.08 });
    return s.build(5, {
      center: [0, 0.12],
      points: [
        [0, -0.335],
        [1.2, -0.335],
        [2.28, -0.24],
        [2.75, 0],
        [4, 0],
        [4.8, -0.335],
      ],
      // Weight on the seat behind the feet until the drive begins.
      hipShift: [
        [0, -0.36],
        [1.15, -0.36],
        [1.5, 0],
        [4, 0],
        [4.8, -0.36],
      ],
      lean: [
        [0, 0.1],
        [0.7, 0.1],
        [1.2, 0.5],
        [1.52, 0.1],
        [2, 0.14],
        [2.28, 0.42],
        [2.8, 0.08],
        [4, 0.12],
        [4.5, 0.5],
        [4.85, 0.1],
      ],
      swing: [
        [0, 0.35],
        [0.7, 0.35],
        [1.15, -0.7],
        [1.5, 1.3],
        [1.8, 2.2],
        [2.3, 0.9],
        [2.8, 0.1],
        [4.8, 0.35],
      ],
      drive: 0,
      floors: [
        [2.75, 0.45],
        [3.42, 0],
      ],
      props: on([0, -0.44, 0.42], [0, 0.62, 0.45]),
      phases: [
        [0, 0],
        [1.15, 1],
        [2, 2],
        [2.85, 3],
        [4.4, 0],
      ],
    });
  },
  rebound_box_jump_touch_and_go: () => {
    const s = new Stage();
    const height = 0.38;
    const o = { load: 0.08, half: 0.11 };
    arc(s, 0.55, 0.42, 0, 0, { ...o, from: height, load: 0.15, give: 0.08 });
    arc(s, 1.14, 0.5, 0, 0.56, { ...o, to: height, give: 0.15, lift: 0.18 });
    return s.build(1.7, {
      center: [0, 0.28],
      peak: 0.8,
      back: 0.05,
      elbow: 0.8,
      props: on([0, 0.6, height]),
      phases: [
        [0, 3],
        [0.5, 0],
        [0.95, 1],
        [1.16, 2],
        [1.6, 3],
      ],
    });
  },
  depth_drop_altitude_landing: () => {
    const s = new Stage();
    const height = 0.45;
    const down = stepOff(s, 0.8, height, 0.1, { give: 0.27, hold: 2 });
    const { total, ...back } = backOnto(s, down + 2.6, 0.1, -0.32, height);
    return s.build(total, {
      ...back,
      center: [0, -0.15],
      elbow: 0.25,
      peak: 0.2,
      back: 0.1,
      props: on([0, -0.4, height]),
      phases: [
        [0, 0],
        [0.8, 1],
        [down - 0.02, 2],
        [down + 0.35, 3],
      ],
    });
  },
  single_leg_depth_drop_landing: () => {
    const s = new Stage();
    const height = 0.25;
    const down = stepOff(s, 0.8, height, 0.1, { one: 'R', give: 0.2, hold: 2 });
    s.hang(1.45, 'L', BEHIND, 0.45).foot(3.6, 'L', HALF, 0.1, { swing: 0.4 });
    const { total, ...back } = backOnto(s, 3.65, 0.1, -0.32, height);
    return s.build(total, {
      ...back,
      center: [0, -0.15],
      elbow: 0.25,
      peak: 0.4,
      back: 0.1,
      spread: 0.45,
      props: on([0, -0.4, height]),
      phases: [
        [0, 0],
        [0.76, 1],
        [down - 0.03, 2],
        [1.35, 3],
      ],
    });
  },
  depth_jump_vertical_rebound: () => {
    const s = new Stage();
    const height = 0.45;
    const down = stepOff(s, 0.8, height, 0.1, { give: 0.09 });
    arc(s, down + 0.2, 0.62, 0, 0.12, { load: 0.09, prep: 0.1, give: 0.24, hold: 0.15 });
    const land = down + 0.82;
    const { total, ...back } = backOnto(s, land + 0.7, 0.12, -0.32, height);
    return s.build(total, {
      ...back,
      center: [0, -0.15],
      elbow: 0.25,
      swing: [
        [0.5, 0.1],
        [down + 0.02, -0.5],
        [down + 0.3, 1.5],
        [down + 0.55, 2.7],
        [land, 1.2],
        [land + 0.4, 0.1],
      ],
      props: on([0, -0.4, height]),
      phases: [
        [0, 0],
        [down - 0.03, 1],
        [down + 0.18, 2],
        [land - 0.05, 3],
      ],
    });
  },
  depth_jump_broad_jump: () => {
    const s = new Stage();
    const height = 0.4;
    const down = stepOff(s, 0.8, height, 0, { give: 0.1 });
    arc(s, down + 0.22, 0.5, 0, 1.15, { load: 0.1, prep: 0.1, give: 0.26, hold: 0.5 });
    const land = down + 0.72;
    const { total, ...back } = backOnto(s, land + 1, 1.15, -0.42, height);
    return s.build(total, {
      ...back,
      center: [0, 0.2],
      swing: [
        [0.5, 0.1],
        [down + 0.02, -0.7],
        [down + 0.35, 1.2],
        [down + 0.55, 1.5],
        [land + 0.1, 0.8],
        [land + 0.4, 0.4],
        [land + 1.4, 0.05],
      ],
      props: on([0, -0.5, height]),
      phases: [
        [0, 0],
        [down - 0.03, 1],
        [down + 0.2, 2],
        [land - 0.05, 3],
      ],
    });
  },
  depth_jump_to_box_jump: () => {
    const s = new Stage();
    const [low, high] = [0.3, 0.48];
    const down = stepOff(s, 0.8, low, 0, { give: 0.09 });
    arc(s, down + 0.2, 0.55, 0, 0.66, { to: high, load: 0.09, prep: 0.1, give: 0.22, lift: 0.24 });
    const land = down + 0.75;
    s.foot(land + 1.35, 'R', -HALF, -0.06, { swing: 0.55, lift: 0.08 });
    s.foot(land + 1.85, 'L', 0.18, -0.06, { swing: 0.55, lift: 0.08 });
    const { total, yaw, floors, smooth } = backOnto(s, land + 1.95, 0, -0.42, low);
    return s.build(total, {
      yaw,
      smooth,
      floors: [[land + 0.7, high], [land + 1.38, 0], ...floors],
      swing: [
        [0.5, 0.1],
        [down + 0.04, -0.25],
        [down + 0.45, 1.1],
        [down + 0.65, 1.1],
        [land + 0.1, 0.9],
        [land + 0.6, 0.1],
      ],
      props: on([0, -0.5, low], [0, 0.7, high]),
      phases: [
        [0, 0],
        [down - 0.03, 1],
        [down + 0.18, 2],
        [land - 0.05, 3],
      ],
    });
  },
  box_step_off_lateral_bound: () => {
    const s = new Stage();
    const height = 0.3;
    const down = stepOff(s, 0.8, height, 0, { give: 0.13 });
    const off = down + 0.26;
    const land = off + 0.42;
    s.leap(off, land, 0.14, 0.85, 0, { one: 'L', load: 0.13, prep: 0.13, give: 0.22, hold: 1 });
    s.hang(land + 0.2, 'R', [-0.32, 0.16, -0.24], 0.55);
    // Side-steps back in front of the box.
    s.foot(land + 1.65, 'R', 0.35, 0).foot(land + 2, 'L', 0.55, 0);
    s.foot(land + 2.35, 'R', -HALF, 0).foot(land + 2.7, 'L', HALF, 0);
    const { total, ...back } = backOnto(s, land + 2.75, 0, -0.42, height);
    return s.build(total, {
      ...back,
      center: [0.3, -0.2],
      drive: 0.12,
      swing: [
        [0.7, 0.1],
        [down + 0.1, -0.25],
        [off + 0.4, 0.35],
        [land + 0.2, 0.35],
        [land + 1.3, 0.35],
        [land + 1.8, 0.1],
      ],
      elbow: 0.6,
      spread: 0.35,
      props: on([0, -0.5, height]),
      phases: [
        [0, 0],
        [down - 0.03, 1],
        [off - 0.02, 2],
        [land - 0.04, 3],
      ],
    });
  },
  hurdle_hop_to_box_jump: () => {
    const s = new Stage();
    const height = 0.45;
    arc(s, 0.7, 0.5, 0, 0.8, { load: 0.2, give: 0.09, lift: 0.4, half: 0.11 });
    arc(s, 1.38, 0.54, 0, 1.38, { to: height, load: 0.09, prep: 0.1, give: 0.24, lift: 0.24 });
    s.foot(3.3, 'R', -HALF, 0.68, { swing: 0.6, lift: 0.1 });
    s.foot(3.75, 'L', 0.34, 0.68, { swing: 0.5, lift: 0.08 });
    // Walks back round the end of the hurdle.
    const walk = { swing: 0.42, lift: 0.06 };
    s.foot(4.15, 'R', 0.12, 0.64, walk).foot(4.5, 'L', 0.62, 0.5, walk);
    s.foot(4.85, 'R', 0.4, 0.3, walk).foot(5.2, 'L', 0.62, 0.12, walk);
    s.foot(5.55, 'R', 0.2, 0, walk).foot(5.9, 'L', 0.35, 0, walk);
    s.foot(6.25, 'R', -HALF, 0, walk).foot(6.6, 'L', HALF, 0, walk);
    const box = on([0, 1.42, height]);
    return s.build(6.9, {
      center: [0, 0.7],
      floors: [
        [2.55, height],
        [3.32, 0],
      ],
      swing: [
        [0, 0.1],
        [0.45, -0.7],
        [0.8, 0.9],
        [1.2, 0.1],
        [1.65, 1.7],
        [2.15, 0.7],
        [2.6, 0.1],
      ],
      props: (frame) => {
        box(frame);
        placeMiniHurdles(frame.eq, [[...frame.view(0, 0.4), 0]]);
      },
      phases: [
        [0, 0],
        [1.18, 1],
        [1.36, 2],
        [1.88, 3],
      ],
    });
  },
};
