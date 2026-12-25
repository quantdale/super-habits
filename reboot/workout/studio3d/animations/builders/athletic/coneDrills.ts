import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  setArm,
  type FrameInfo,
} from '@/reboot/workout/studio3d/animations/builders/athletic/footwork';
import { Course, type Point } from '@/reboot/workout/studio3d/animations/builders/athletic/course';

const LEFT = Math.PI / 2;
const RIGHT = -Math.PI / 2;
const BACKWARD = Math.PI;

/** Defender's arms: both out wide, palms toward the opponent. */
const wideHands = (raise: number, flex: number, out: number) => (pose: RigPose, f: FrameInfo) => {
  const bob = Math.sin(f.beat * Math.PI) * 0.12;
  setArm(pose, 'L', f.yaw, raise + bob, flex, out, -0.35);
  setArm(pose, 'R', f.yaw, raise - bob, flex, out, -0.35);
};

const box = (w: number, d: number): Point[] => [
  [-w, -d],
  [-w, d],
  [w, d],
  [w, -d],
];

const eight = (a: number, b: number, from: number, to: number): Point[] =>
  Array.from({ length: to - from }, (_, i) => {
    const t = ((from + i + 1) / 16) * Math.PI * 2;
    return [a * Math.sin(t), b * Math.sin(2 * t)];
  });

const arc = (r: number, from: number, to: number, n: number, z0 = 0): Point[] =>
  Array.from({ length: n }, (_, i) => {
    const t = from + ((to - from) * (i + 1)) / n;
    return [r * Math.sin(t), z0 + r * Math.cos(t)];
  });

/** Laps of a figure 8: loop left, cross, loop right, cross back. */
const figureEight = (a: number, b: number, steps: readonly number[], height: number) => {
  const c = new Course([0, 0], Math.atan2(a, 2 * b));
  const cuts = [0, 7, 9, 15, 16];
  steps.forEach((n, i) => {
    c.label(i as 0 | 1 | 2 | 3).curve(eight(a, b, cuts[i], cuts[i + 1]), {
      steps: n,
      stance: { height },
      half: a < 1 ? 0.15 : undefined,
      step: a < 1 ? { lift: 0.1 } : {},
    });
  });
  return c;
};

export const CONE_DRILLS: Record<string, () => ExerciseEvaluator> = {
  cone_pro_agility_5_10_5: () =>
    new Course([0, 0])
      .label(0)
      .sprint(-0.9, 0, { plant: 'R', plantYaw: -0.3 })
      .label(1)
      .touch('R', [-1.25, 0], 0.9)
      .label(2)
      .sprint(0.9, 0, { plant: 'L', plantYaw: 0.3 })
      .touch('L', [1.25, 0], 0.9)
      .label(3)
      .sprint(0, 0)
      .turnTo(0)
      .land({ dt: 1.2 })
      .build({
        cones: [
          [-1.25, 0],
          [0, -0.45],
          [1.25, 0],
        ],
      }),
  cone_standard_t_drill: () =>
    new Course([0, -1])
      .label(0)
      .sprint(0, 0.45, { steps: 2 })
      .label(1)
      .shuffle(0.85, 0.45, { open: true })
      .touch('L', [1.15, 0.75], 0.5)
      .label(2)
      .shuffle(-0.85, 0.45, { open: true })
      .touch('R', [-1.15, 0.75], 0.5)
      .shuffle(0, 0.45)
      .label(3)
      .back(0, -1, { first: 'L' })
      .build({
        cones: [
          [0.4, -1],
          [0, 0.85],
          [1.15, 0.75],
          [-1.15, 0.75],
        ],
      }),
  cone_modified_t_drill_sprint: () =>
    new Course([0, -1])
      .label(0)
      .sprint(0, 0.4, { plant: 'R', plantYaw: 0.6 })
      .label(1)
      .sprint(0.85, 0.45, { plant: 'L', plantYaw: 0.2 })
      .label(2)
      .sprint(-0.85, 0.45, { plant: 'R', plantYaw: -0.2, turn: 'right' })
      .sprint(0, 0.4, { plant: 'L', plantYaw: 2.4, turn: 'left' })
      .label(3)
      .sprint(0, -1, { plant: 'R', plantYaw: -2 })
      .turnTo(0, 'left')
      .land({ dt: 1.3, half: 0.12 })
      .build({
        cones: [
          [0.45, -1],
          [0, 0.85],
          [1.2, 0.5],
          [-1.2, 0.5],
        ],
      }),
  cone_reverse_t_drill: () =>
    new Course([0, 1])
      .label(0)
      .back(0, -0.5, { steps: 2 })
      .label(1)
      .shuffle(0.85, -0.5, { open: true })
      .label(2)
      .shuffle(-0.85, -0.5, { open: true })
      .shuffle(0, -0.5)
      .label(3)
      .sprint(0, 1)
      .land({ dt: 1 })
      .build({
        cones: [
          [0.4, 1],
          [0, -0.95],
          [1.28, -0.5],
          [-1.28, -0.5],
        ],
      }),
  cone_three_cone_l_drill: () =>
    new Course([-0.5, -0.95])
      .label(0)
      .sprint(-0.5, 0.1, { plant: 'R', plantYaw: 0.9 })
      .label(1)
      .touch('L', [-0.75, 0.45], 0.4)
      .sprint(-0.5, -0.85, { plant: 'R', plantYaw: -2.2, turn: 'left' })
      .turnTo(0.1, 'left')
      .label(2)
      .curve(
        [
          [-0.35, 0.05],
          [0.2, 0.2],
          [0.95, 0.1],
          [1.25, 0.5],
          [0.9, 0.9],
          [0.2, 0.75],
        ],
        { steps: 8 },
      )
      .label(3)
      .curve(
        [
          [-0.3, 0.3],
          [-0.5, -0.4],
          [-0.5, -0.95],
        ],
        { steps: 4 },
      )
      .turnTo(0, 'left')
      .land({ dt: 1.4, half: 0.12 })
      .build({
        ball: 0.3,
        cones: [
          [-0.95, -0.95],
          [-0.8, 0.5],
          [0.8, 0.5],
        ],
      }),
  cone_four_cone_box_drill: () =>
    new Course([-0.65, -0.7])
      .label(0)
      .sprint(-0.65, 0.65)
      .label(1)
      .shuffle(0.65, 0.65, { face: 0 })
      .label(2)
      .back(0.65, -0.7)
      .label(3)
      .shuffle(-0.65, -0.7)
      .build({ cones: box(1, 1) }),
  basketball_lane_agility_drill: () =>
    new Course([0.5, -0.9])
      .label(0)
      .sprint(0.5, 0.75)
      .label(1)
      .shuffle(-0.5, 0.75, { face: 0, stance: { height: 0.69 } })
      .label(2)
      .back(-0.5, -0.9)
      .label(3)
      .shuffle(0.5, -0.9, { stance: { height: 0.69 } })
      .build({ drive: 0.2, cones: box(0.95, 1.1), finish: wideHands(0.75, 0.55, 0.75) }),
  cone_four_cone_diagonal_x: () =>
    new Course([-0.7, -0.75])
      .label(0)
      .sprint(0.65, 0.7, { steps: 3, first: 'R', plant: 'R' })
      .label(1)
      .shuffle(-0.65, 0.7, { face: 0, open: true })
      .label(2)
      .sprint(0.65, -0.75, { turn: 'left', plantYaw: 1.3 })
      .turnTo(0)
      .hold(0.6, 0.04)
      .label(3)
      .shuffle(-0.7, -0.75, { face: 0 })
      .build({ cones: box(1.05, 1.05) }),
  cone_slalom_zigzag_weave: () =>
    new Course([0, 0])
      .label(0)
      .curve(
        [
          [0.3, 0.3],
          [0.3, 0.6],
        ],
        { steps: 2 },
      )
      .label(1)
      .curve([[0, 0.9]], { steps: 1 })
      .label(2)
      .curve(
        [
          [-0.3, 1.2],
          [-0.3, 1.5],
        ],
        { steps: 2 },
      )
      .label(3)
      .curve([[0, 1.8]], { steps: 1 })
      .build({
        cones: [
          [0, 0.45],
          [0, 1.35],
        ],
        travel: [0, 1.8],
        drive: 0.5,
      }),
  cone_tight_figure_8: () =>
    figureEight(0.8, 0.46, [6, 2, 5, 1], 0.84).build({
      cones: [
        [0.45, 0],
        [-0.45, 0],
      ],
      drive: 0.45,
    }),
  cone_wide_figure_8: () =>
    figureEight(1.2, 0.75, [7, 2, 7, 2], 0.85).build({
      armGain: 0.6,
      cones: [
        [0.75, 0],
        [-0.75, 0],
      ],
      drive: 0.3,
    }),
  cone_five_cone_star_touch: () =>
    new Course([0, -0.05])
      .label(0)
      .sprint(0, 0.5, { steps: 2, stance: { height: 0.82 } })
      .touch('R', [-0.05, 1], 0.4)
      .back(0, -0.05, { steps: 2, stance: { height: 0.82 } })
      .label(1)
      .shuffle(-0.6, -0.05, { pairs: 1, open: true })
      .touch('R', [-1.05, 0], 0.4)
      .shuffle(0, -0.05, { pairs: 1 })
      .label(2)
      .sprint(0, -0.55, { steps: 2, stance: { height: 0.82 }, turn: 'left' })
      .touch('R', [0.05, -1.05], 0.4)
      .back(0, -0.05, { steps: 2, stance: { height: 0.82 } })
      .label(3)
      .shuffle(0.6, -0.05, { face: 0, pairs: 1, open: true })
      .touch('L', [1.05, 0], 0.4)
      .shuffle(0, -0.05, { pairs: 1 })
      .build({
        drive: 0.2,
        cones: [
          [0, 1.05],
          [-1.1, 0],
          [0, -1.1],
          [1.1, 0],
          [0.4, 0.4],
        ],
      }),
  cone_compass_touch_sprint: () =>
    new Course([0, 0])
      .label(0)
      .sprint(0, 0.75, { steps: 2, stance: { height: 0.82 } })
      .back(0, 0, { steps: 2, stance: { height: 0.82 } })
      .label(1)
      .sprint(-0.75, 0, { steps: 2, stance: { height: 0.82 } })
      .back(0, 0, { steps: 2, stance: { height: 0.82 } })
      .label(2)
      .sprint(0, -0.75, { steps: 2, stance: { height: 0.82 }, turn: 'right' })
      .back(0, 0, { steps: 2, stance: { height: 0.82 } })
      .label(3)
      .sprint(0.75, 0, { steps: 2, stance: { height: 0.82 }, turn: 'right' })
      .back(0, 0, { steps: 2, stance: { height: 0.82 } })
      .turnTo(0, 'right')
      .build({
        drive: 0.12,
        ball: 0.3,
        cones: [
          [0, 1.15],
          [-1.15, 0],
          [0, -1.15],
          [1.15, 0],
        ],
      }),
  cone_y_cut_reactive: () => {
    const c = new Course([0, -1]);
    for (const s of [1, -1] as const) {
      c.label(0).sprint(0, -0.2, { steps: 2 });
      c.label(1).hold(0.3, 0.09);
      c.label(2)
        .sprint(s * 0.4, 0.25, { steps: 1 })
        .label(3);
      c.sprint(s * 0.8, 0.7, { steps: 2 }).back(0, -1, { face: 0, steps: 4 });
    }
    return c.build({
      cones: [
        [0, 0.2],
        [0.5, 1.05],
        [1.15, 0.5],
        [-0.5, 1.05],
        [-1.15, 0.5],
      ],
    });
  },
  cone_w_drill_backpedal_sprint: () => {
    const c = new Course([1.1, 0.6]);
    const top = [0, -1.1, 0, 1.1];
    const low = [0.55, -0.55, -0.55, 0.55];
    top.forEach((x, i) => {
      c.label(0).back(low[i], -0.55, { face: 0, steps: 2 });
      c.label(1).hold(0.3, 0.07);
      c.label(2).sprint(x, 0.6, { steps: 2 }).label(3).hold(0.3, 0.05);
    });
    return c.build({
      armGain: 0.7,
      cones: [
        [1.1, 0.95],
        [0.55, -0.95],
        [0, 0.95],
        [-0.55, -0.95],
        [-1.1, 0.95],
      ],
    });
  },
  cone_m_drill_weave: () => {
    const c = new Course([-1, -0.8]);
    for (const s of [-1, 1] as const) {
      c.label(0).sprint(s, 0.6, { steps: 3, step: { lift: 0.1, swing: 1.4 } });
      c.label(1).back(s * 0.1, -0.1, { face: 0, steps: 2 });
      c.label(2).sprint(-s, 0.65, { steps: 2 });
      c.label(3).back(-s, -0.8, { face: 0, steps: 3, step: { lift: 0.08 } });
    }
    return c.build({
      cones: [
        [-1, -1.1],
        [-1, 1],
        [0, -0.45],
        [1, 1],
        [1, -1.1],
      ],
    });
  },
  cone_two_cone_lateral_touch: () =>
    new Course([0.75, 0])
      .label(0)
      .shuffle(-0.75, 0, { open: true, stance: { height: 0.72 } })
      .label(1)
      .touch('R', [-1.15, 0.05], 0.8)
      .label(2)
      .shuffle(0.75, 0, { open: true, stance: { height: 0.72 } })
      .label(3)
      .touch('L', [1.15, 0.05], 0.8)
      .build({
        cones: [
          [-1.15, 0.05],
          [1.15, 0.05],
        ],
      }),
  cone_mirror_lateral_shuffle: () =>
    new Course([0, 0])
      .label(0)
      .land({ dt: 1 })
      .hold(1, 0.02, 0)
      .label(1)
      .shuffle(-0.7, 0, { open: true })
      .label(2)
      .hold(0.4, 0.05)
      .label(3)
      .shuffle(-0.35, 0, { pairs: 1, open: true })
      .label(1)
      .shuffle(-0.7, 0, { pairs: 1, open: true })
      .label(2)
      .hold(0.4, 0.05)
      .label(3)
      .shuffle(0.8, 0, { open: true })
      .hold(0.4, 0.05)
      .shuffle(0, 0)
      .build({
        cones: [
          [-1.2, 0],
          [1.2, 0],
        ],
        finish: wideHands(0.55, 0.75, 0.6),
      }),
  cone_low_center_defensive_slide: () =>
    new Course([0.8, 0])
      .label(0)
      .hold(0.8, 0.02, 0)
      .label(1)
      .shuffle(-0.8, 0, { half: 0.24, pairs: 4, open: true, stance: { height: 0.6, lean: 0.46 } })
      .label(2)
      .hold(0.8, 0.02, 0)
      .label(3)
      .shuffle(0.8, 0, { half: 0.24, pairs: 4, open: true, stance: { height: 0.6, lean: 0.46 } })
      .build({
        cones: [
          [-1.3, 0],
          [1.3, 0],
        ],
        kneesOut: 0.35,
        finish: wideHands(0.5, 0.45, 0.7),
      }),
  basketball_defensive_slide_shuttle: () =>
    new Course([-0.8, 0])
      .label(0)
      .hold(0.6, 0.03, 0)
      .label(1)
      .shuffle(0.8, 0, { half: 0.21, pairs: 4, open: true, stance: { height: 0.68 } })
      .label(2)
      .hold(0.6, 0.03, 0)
      .label(3)
      .shuffle(-0.8, 0, { half: 0.21, pairs: 4, open: true, stance: { height: 0.68 } })
      .build({
        cones: [
          [-1.25, 0.4],
          [-1.25, -0.4],
          [1.25, 0.4],
          [1.25, -0.4],
        ],
        kneesOut: 0.3,
        // The hand on the side of the slide traces the ball low, the other contests high.
        finish: (pose, f) => {
          const s = Math.sin(f.beat * Math.PI) * 0.12;
          const left = Math.sin(((f.beat - 1) / 15.2) * Math.PI * 2) * 0.55;
          setArm(pose, 'L', f.yaw, 1.05 - left + s, 0.5, 0.65, -0.5);
          setArm(pose, 'R', f.yaw, 1.05 + left - s, 0.5, 0.65, -0.5);
        },
      }),
  cone_shuffle_shuffle_stick: () => {
    const c = new Course([-0.6, 0]);
    for (const s of [1, -1] as const) {
      const lead = s > 0 ? 'L' : 'R';
      const trail = s > 0 ? 'R' : 'L';
      c.label(0).shuffle(s * 0.3, 0, { pairs: 2 });
      c.label(1);
      c.steps.step(lead, s * 0.78, 0, { swing: 0.95, lift: 0.08, rise: 0.03, yaw: s * 0.1 });
      c.lift(trail, [-0.02, 0.24, -0.22]);
      c.label(2).hold(1.9, 0.07, 0.02).label(3);
      c.steps.wait(0.7);
      c.at([s * 0.6, 0]);
    }
    return c.build({
      cones: [
        [-1.2, 0],
        [1.2, 0],
      ],
    });
  },
  soccer_lateral_shuffling_recovery: () =>
    new Course([-0.7, 0.45])
      .label(0)
      .shuffle(0.6, -0.3, { face: -0.7, open: true })
      .label(1)
      .hold(0.3)
      .label(2)
      .shuffle(-0.6, -0.95, { face: 0.7 })
      .label(3)
      .sprint(-0.7, 0.45, { steps: 3 })
      .build({
        cones: [
          [1.1, -0.35],
          [-1.1, -0.95],
          [-1.15, 0.6],
        ],
      }),
  baseball_lateral_fielding_shuffle: () =>
    new Course([-0.7, 0])
      .label(0)
      .land({ dt: 1.2, half: 0.26, rise: 0.06 })
      .label(1)
      .shuffle(0.45, 0, { stance: { height: 0.7 } })
      .label(2)
      .land({ dt: 1.1, half: 0.36, rise: 0.02 })
      .touch('L', [0.5, 0.42], 1.4, { y: 0.12, dip: 0.24, lean: 0.72 })
      .label(3)
      .shuffle(0.75, 0.05, { face: -1.2, pairs: 1, stance: { height: 0.82, lean: 0.12 } })
      .hold(0.8, 0, 0)
      .shuffle(-0.7, 0, { face: 0, pairs: 3 })
      .build({
        cones: [
          [-1.15, 0.2],
          [1.2, 0.2],
        ],
        kneesOut: 0.3,
        finish: (pose, f) => {
          // The bare hand follows the glove to the ball, then both gather to throw.
          const together = Math.max(0, 1 - Math.abs(f.beat - 9.5) / 2.8);
          const near = pose.handL.clone().addScaledVector(pose.torsoRight, 0.13);
          near.y += 0.03;
          pose.handR.lerp(near, Math.min(1, together * 1.8));
        },
      }),
  cone_two_cone_crossover_shuttle: () => {
    const c = new Course([0.85, 0]);
    for (const s of [-1, 1] as const) {
      c.label(0).turnTo(0).hold(0.9, 0.06);
      c.label(1).sprint(s * 0.3, 0, { first: s < 0 ? 'L' : 'R', steps: 2 });
      c.label(2).sprint(s * 0.85, 0, { steps: 2, plantYaw: s * 0.2, stance: { height: 0.78 } });
      c.label(3).hold(0.5, 0.08);
    }
    return c.build({
      cones: [
        [-1.3, 0],
        [1.3, 0],
      ],
    });
  },
  tennis_baseline_recovery_shuffle: () => {
    const c = new Course([0, 0]);
    for (const s of [1, -1] as const) {
      c.label(s > 0 ? 0 : 3).sprint(s * 0.9, 0, {
        first: s > 0 ? 'R' : 'L',
        steps: 3,
        plantYaw: s * 0.5,
      });
      c.label(1).turnTo(0).hold(0.8, 0.09);
      c.label(2).shuffle(0, 0, { face: 0 });
    }
    return c.build({
      cones: [
        [-1.3, 0],
        [0, 0.45],
        [1.3, 0],
      ],
    });
  },
  cone_two_cone_backpedal_turn: () =>
    new Course([0, -0.9])
      .label(0)
      .sprint(0, 0.8)
      .label(1)
      .hold(0.6, 0.12)
      .label(2)
      .back(0, -0.9)
      .label(3)
      .hold(0.6, 0.08)
      .build({
        cones: [
          [0.4, -0.95],
          [0.4, 1],
        ],
      }),
  cone_deceleration_stick_brake: () =>
    new Course([0, 0])
      .label(0)
      .sprint(0, 1.9, { steps: 4 })
      .label(1)
      .sprint(0, 2.4, { steps: 2, stance: { height: 0.76, lean: 0.12 } })
      .label(2)
      .land({ dt: 1, rise: 0.02, stance: { height: 0.72, lean: 0.4 } })
      .label(3)
      .hold(2.6, 0.06)
      .build({ cones: [[0.42, 2.5]], travel: [0, 2.7] }),
  reactive_whistle_stop_deceleration: () =>
    new Course([0, 0])
      .label(0)
      .sprint(0, 2.3, { steps: 5 })
      .label(1)
      .sprint(0, 2.75, { steps: 2, stance: { height: 0.74, lean: 0.06 }, step: { lift: 0.08 } })
      .label(2)
      .hold(0.8, 0.08)
      .label(3)
      .hold(2.4, 0.08)
      .build({
        cones: [
          [0.45, 1.4],
          [-0.45, 1.4],
        ],
        travel: [0, 2.8],
      }),
  cone_505_change_of_direction: () =>
    new Course([0, -0.95])
      .label(0)
      .sprint(0, 0.3, { steps: 3 })
      .label(1)
      .sprint(0, 0.75, {
        steps: 1,
        first: 'R',
        plantYaw: 1.4,
        stance: { height: 0.77, lean: 0.05 },
      })
      .label(2)
      .hold(0.6, 0.12)
      .label(3)
      .sprint(0, -0.95, { turn: 'left', plant: 'R', plantYaw: -1.7 })
      .turnTo(0, 'left')
      .land({ dt: 1.4, half: 0.14 })
      .build({
        cones: [
          [0, 1.15],
          [0.5, -0.2],
          [-0.5, -0.2],
        ],
      }),
  soccer_deceleration_check_off: () =>
    new Course([0, -0.8])
      .label(0)
      .sprint(0, 0.5, { steps: 3 })
      .label(1)
      .hold(0.8, 0.13)
      .label(2)
      .sprint(0, -0.35, { turn: 'right', steps: 2 })
      .label(3)
      .land({ dt: 1, half: 0.18, stagger: 0.15 })
      .hold(1.4, 0.03)
      .sprint(0, -0.8, { steps: 1 })
      .turnTo(0, 'right')
      .land({ dt: 1.4, half: 0.12 })
      .build({ cones: [[0, 0.95]] }),
  cone_backpedal_hip_flip_left_right: () =>
    new Course([0, 1])
      .label(0)
      .back(0, 0.35, { steps: 2 })
      .label(1)
      .back(0, -0.25, { face: 1.05, steps: 2 })
      .label(2)
      .back(0, -0.85, { face: -1.05, steps: 2 })
      .label(3)
      .hold(0.4, 0.08)
      .sprint(0, 1, { steps: 4 })
      .build({
        cones: [
          [0.45, 1],
          [0, -1.25],
        ],
      }),
  football_backpedal_break_on_ball: () =>
    new Course([0.55, 0.85])
      .label(0)
      .back(0.55, -0.7, { steps: 4 })
      .label(1)
      .hold(0.4, 0.09)
      .label(2)
      .open('R', [0.45, -0.85], -0.8)
      .label(3)
      .sprint(-0.7, 0.45, { steps: 3 })
      .shuffle(0.55, 0.85, { face: 0, pairs: 2, stance: { height: 0.82, lean: 0.2 } })
      .build({
        cones: [
          [0.95, 0.85],
          [0.55, -1.2],
          [-0.95, 0.75],
        ],
      }),
  reactive_split_step_forward_burst: () =>
    new Course([0, 0])
      .label(0)
      .land({ dt: 1.3, half: 0.24, rise: 0.09 })
      .label(1)
      .hold(0.4, 0.07, 0.2)
      .label(2)
      .sprint(0, 1.75, { steps: 4, stance: { height: 0.8, lean: 0.46 } })
      .label(3)
      .sprint(0, 2.2, { steps: 2, stance: { height: 0.78, lean: 0.1 } })
      .build({
        cones: [
          [0.45, 0],
          [-0.45, 0],
        ],
        travel: [0, 2.2],
      }),
  reactive_split_step_lateral_burst: () => {
    const c = new Course([-0.6, 0]);
    for (const s of [1, -1] as const) {
      c.label(0).land({ dt: 1.3, half: 0.27, rise: 0.09 });
      c.label(1).hold(0.5, 0.08);
      c.label(2).sprint(s * 0.6, 0, { first: s > 0 ? 'L' : 'R', steps: 3, plantYaw: s * 0.3 });
      c.label(3).turnTo(0).hold(1.2, 0.1);
    }
    return c.build({
      cones: [
        [-1.1, 0],
        [1.1, 0],
      ],
    });
  },
  cone_curved_arc_sprint: () => {
    const c = new Course([0, 0.95], LEFT);
    for (const l of [0, 1, 2, 3] as const) {
      c.label(l).curve(arc(0.95, l * LEFT, (l + 1) * LEFT, 3), { steps: 3 });
    }
    return c.build({ cones: arc(0.55, 0, Math.PI * 2, 5), drive: 0.45 });
  },
  cone_crescent_arc_deceleration: () => {
    const c = new Course([-1, -0.35], 0);
    for (const s of [1, -1] as const) {
      const way = (a: number, b: number, n: number) =>
        arc(1, a, b, n, -0.35).map(([x, z]): Point => [s * x, z]);
      c.label(0).curve(way(-LEFT, -0.7, 2), { steps: 2 });
      c.label(1).curve(way(-0.7, 0.8, 3), { steps: 3 });
      c.label(2).curve(way(0.8, LEFT, 2), { steps: 2, stance: { height: 0.77, lean: 0.1 } });
      c.label(3).land({ dt: 1 }).hold(1.8, 0.05);
      c.turnTo(0, s > 0 ? 'right' : 'left');
    }
    return c.build({
      armGain: 0.6,
      cones: [...arc(0.6, -LEFT, LEFT, 4, -0.35), [-0.6, -0.35]],
      drive: 0.45,
    });
  },
  cone_half_turn_open_hip_cut: () =>
    new Course([0, 0])
      .label(0)
      .back(0, -1.3, { steps: 4 })
      .label(1)
      .hold(0.3, 0.07)
      .label(2)
      .sprint(0, -1.8, { turn: 'left', steps: 1 })
      .label(3)
      .sprint(0, -2.7, { steps: 3 })
      .turnTo(0, 'left')
      .build({ cones: [[0.45, -1.4]], travel: [0, -2.7] }),
  reactive_drop_step_turn: () =>
    new Course([0, 0.75])
      .label(0)
      .land({ dt: 1 })
      .hold(0.8, 0.03)
      .label(1)
      .open('L', [0.35, 0.45], 2.3)
      .label(2)
      .sprint(0.85, -0.3, { steps: 2, first: 'R', step: { swing: 1.2 } })
      .label(3)
      .curve(
        [
          [0.95, -0.7],
          [0.55, -1],
          [0.05, -0.4],
          [0, 0.75],
        ],
        { steps: 6 },
      )
      .turnTo(0)
      .build({
        cones: [
          [0.5, 1],
          [0.5, -0.5],
        ],
      }),
  cone_triangle_reaction_drill: () =>
    new Course([-0.85, -0.7])
      .label(0)
      .sprint(0, 0.65)
      .label(1)
      .back(0.85, -0.7, { face: 0 })
      .label(2)
      .shuffle(-0.85, -0.7)
      .label(3)
      .hold(0.8, 0.04)
      .build({
        cones: [
          [0, 1.05],
          [1.2, -0.85],
          [-1.2, -0.85],
        ],
      }),
  cone_diamond_weave: () =>
    new Course([0, -0.95])
      .label(0)
      .sprint(0.95, 0, { plant: 'L', plantYaw: 0 })
      .label(1)
      .hold(0.3, 0.09)
      .label(2)
      .sprint(0, 0.95, { plant: 'L', plantYaw: 0 })
      .label(3)
      .back(-0.95, 0, { face: 0 })
      .back(0, -0.95)
      .build({
        cones: [
          [0.35, -1.1],
          [0.6, 0],
          [0, 0.4],
          [-0.6, 0],
        ],
      }),
  cone_suicides_line_shuttle: () =>
    new Course([0, -1])
      .label(0)
      .sprint(0, -0.35, { steps: 2, plantYaw: 0.9 })
      .touch('R', [-0.05, 0.05], 0.4)
      .label(1)
      .sprint(0, -0.95, { turn: 'left', steps: 2, plantYaw: -2.2 })
      .touch('L', [0, -1.35], 0.4)
      .label(2)
      .sprint(0, 0.75, { turn: 'left', steps: 3, plantYaw: 0.9 })
      .touch('R', [-0.05, 1.15], 0.4)
      .label(3)
      .sprint(0, -1, { turn: 'left', steps: 3, plantYaw: -2.2 })
      .turnTo(0, 'left')
      .land({ dt: 1.4, half: 0.12 })
      .build({
        cones: [
          [0.4, -1.3],
          [-0.35, 0.05],
          [-0.35, 1.2],
        ],
      }),
  cone_single_leg_plant_cut: () => {
    const c = new Course([0, 0]).label(0).sprint(-0.4, 0.95, { steps: 2, first: 'R' });
    c.label(1);
    c.steps.step('R', -0.52, 1.25, { swing: 1.2, lift: 0.12, yaw: 0.25 });
    c.lift('L', [0.06, 0.26, -0.18]);
    c.hold(1.8, 0.12, 0.12).label(2).hold(0.4, 0.1, 0.1);
    return c
      .at([-0.4, 1.25])
      .label(3)
      .sprint(0.35, 1.95, { first: 'L', steps: 2 })
      .sprint(0, 2.6, { steps: 2 })
      .build({ cones: [[-0.05, 1.3]], travel: [0, 2.6] });
  },
  cone_lateral_shuffle_forward_burst: () =>
    new Course([-0.7, -0.8])
      .label(0)
      .shuffle(0.6, -0.8)
      .label(1)
      .hold(0.4, 0.09)
      .label(2)
      .sprint(0.6, -0.3, { first: 'L', steps: 1, stance: { height: 0.8, lean: 0.46 } })
      .label(3)
      .sprint(0.6, 0.95, { steps: 3 })
      .back(-0.7, -0.8, { face: 0, steps: 5 })
      .build({
        cones: [
          [-1.1, -0.8],
          [1.05, -0.8],
          [1, 1],
        ],
      }),
  cone_forward_sprint_90_cut: () =>
    new Course([-0.75, -0.95])
      .label(0)
      .sprint(-0.75, 0.2, { steps: 3, first: 'R' })
      .label(1)
      .sprint(-0.75, 0.55, { steps: 1, stance: { height: 0.76, lean: 0.08 } })
      .label(2)
      .open('R', [-0.88, 0.6], 0.8)
      .hold(0.4, 0.09)
      .label(3)
      .sprint(0.95, 0.6, { steps: 3 })
      .back(-0.75, -0.95, { face: 0.3, steps: 5, stance: { height: 0.82, lean: 0.2 } })
      .turnTo(0)
      .build({
        cones: [
          [-1.1, -1],
          [-0.75, 1],
          [1.2, 0.95],
        ],
      }),
  cone_illinois_agility_weave: () =>
    new Course([-0.95, 0.9], BACKWARD)
      .label(0)
      .curve(
        [
          [-0.95, -0.8],
          [-0.65, -1.2],
          [-0.25, -0.95],
        ],
        { steps: 5 },
      )
      .label(1)
      .curve(
        [
          [0.36, -0.3],
          [-0.36, 0.3],
          [0, 1],
        ],
        { steps: 4 },
      )
      .label(2)
      .curve(
        [
          [0.32, 0.85],
          [0.36, 0.3],
          [-0.36, -0.3],
          [0.2, -1.05],
        ],
        { steps: 5 },
      )
      .label(3)
      .curve(
        [
          [0.7, -1.1],
          [0.95, -0.6],
          [0.95, 0.7],
          [0.55, 1.3],
          [-0.55, 1.3],
          [-0.95, 0.9],
        ],
        { steps: 8 },
      )
      .build({
        cones: [
          [-0.6, -0.75],
          [0, -0.32],
          [0, 0.32],
          [0.6, -0.75],
        ],
      }),
  cone_crossover_to_sprint_break: () =>
    new Course([0, 0])
      .label(0)
      .land({ dt: 1, rise: 0, half: 0.24 })
      .hold(1, 0.02)
      .label(1)
      .sprint(0.55, 0, { first: 'R', steps: 1, stance: { height: 0.79, lean: 0.46 } })
      .label(2)
      .sprint(2, 0, { steps: 3 })
      .label(3)
      .sprint(2.6, 0, { steps: 2, plantYaw: 0.5, stance: { height: 0.77, lean: 0.08 } })
      .turnTo(0)
      .build({ cones: [[1.9, 0.45]], travel: [2.6, 0] }),
  baseball_first_step_crossover_drop: () =>
    new Course([0, 0])
      .label(0)
      .land({ dt: 1, rise: 0, half: 0.3, stance: { height: 0.7, lean: 0.5 } })
      .hold(1.2, 0.02)
      .label(1)
      .open('R', [-0.42, -0.12], RIGHT)
      .label(2)
      .sprint(-1, -0.1, { first: 'L', steps: 1, stance: { height: 0.76, lean: 0.55 } })
      .label(3)
      .sprint(-2.6, 0, { steps: 4, plant: 'R', plantYaw: -0.6 })
      .turnTo(0)
      .build({ cones: [[0.5, 0.45]], travel: [-2.6, 0] }),
  cone_zigzag_shuffle_cut: () =>
    new Course([-0.45, 0])
      .label(0)
      .shuffle(0.45, -0.9, { face: 0.5, pairs: 3, open: true })
      .label(1)
      .hold(0.4, 0.05)
      .label(2)
      .shuffle(-0.45, -1.8, { face: -0.5, pairs: 3, open: true })
      .label(3)
      .hold(0.4, 0.05)
      .build({
        cones: [
          [0.85, -0.95],
          [-0.85, -1.85],
        ],
        travel: [0, -1.8],
        finish: wideHands(0.7, 0.6, 0.6),
      }),
  cone_reactive_gate_sprint: () => {
    const c = new Course([0, -0.8]);
    for (const x of [0.75, 0, -0.75]) {
      c.label(0).land({ dt: 1.1, rise: 0.08, half: 0.22 });
      c.label(1).hold(0.3, 0.06);
      c.label(2).sprint(x, 0.7, { steps: 2 });
      c.label(3).back(0, -0.8, { face: 0, steps: 3 });
    }
    return c.build({
      smooth: 0.9,
      cones: [
        [1.15, 0.65],
        [0.4, 0.8],
        [-0.4, 0.8],
        [-1.15, 0.65],
      ],
    });
  },
  soccer_cutting_acceleration_weave: () =>
    new Course([-0.25, 0])
      .label(0)
      .sprint(0.42, 0.7, { steps: 3, first: 'L' })
      .label(1)
      .hold(0.3, 0.13, 0.05)
      .label(2)
      .sprint(-0.05, 1.05, { steps: 1 })
      .label(3)
      .sprint(-0.5, 1.7, { steps: 2 })
      .label(1)
      .hold(0.3, 0.13, 0.05)
      .label(2)
      .sprint(-0.25, 2.2, { steps: 2 })
      .build({
        cones: [
          [0, 0.6],
          [-0.05, 1.75],
        ],
        travel: [0, 2.2],
        drive: 0.45,
      }),
};
