import * as THREE from 'three';
import type { Side } from '@/reboot/workout/studio3d/rigTypes';
import {
  mountHeldEquipment,
  placeAgilityCones,
  showTurfTrack,
} from '@/reboot/workout/studio3d/animations/builders/common';
import {
  act,
  type Key,
  type Pair,
  type V3,
} from '@/reboot/workout/studio3d/animations/builders/athletic/acts';
import { Course, type Point } from '@/reboot/workout/studio3d/animations/builders/athletic/course';
import { boxes } from '@/reboot/workout/studio3d/animations/builders/athletic/floor';
import { Stage } from '@/reboot/workout/studio3d/animations/builders/athletic/leaps';
import { gait, says } from '@/reboot/workout/studio3d/animations/builders/athletic/track/gait';
import { SPRINT } from '@/reboot/workout/studio3d/animations/builders/athletic/track/runs';
import {
  along,
  hold,
  openFloor,
  placeLeftWall,
  rotatePoseY,
  withDowel,
  withMedBall,
  withPlate,
  withSingleDumbbell,
  type TrackDrill,
  type TrackDrills,
} from '@/reboot/workout/studio3d/animations/builders/athletic/track/scene';

/** Long jump, triple jump, high jump, pole vault, shot put, discus, hammer, javelin & med-ball power throws. */

const other = (s: Side): Side => (s === 'L' ? 'R' : 'L');
const ball = ([x, y, z]: V3, yaw = 0, half = 0.15): Pair<V3> => {
  const [c, s] = [Math.cos(yaw) * half, Math.sin(yaw) * half];
  return { L: [x + c, y, z - s], R: [x - c, y, z + s] };
};

// ---------------------------------------------------------------------------
// Long jump, Triple jump, High jump, Pole vault
// ---------------------------------------------------------------------------

/** Penultimate sink into explosive single-leg vertical pop-up. */
const takeoffPop = (o: {
  takeoff: Side;
  approach?: number;
  cones?: boolean;
  style?: 'pop' | 'hang' | 'hitch' | 'telemark' | 'scissor' | 'rocker' | 'cross_knee' | 'dowel';
  hurdle?: boolean;
}): TrackDrill => {
  const { takeoff, approach = 0, cones = false, style = 'pop', hurdle = false } = o;
  const s = takeoff === 'L' ? 1 : -1;
  const free = other(takeoff);
  const total = approach ? 3.2 : 2.5;
  const travel = approach ? 2.4 : 1.1;
  const popStart = approach ? 1.15 : 0.65;
  const popEnd = popStart + 0.58;
  return {
    seconds: total,
    make: () => {
      const st = new Stage();
      if (approach) {
        const n = approach;
        for (let i = 0; i < n; i++) {
          const stepSide: Side = (n - i) % 2 === 1 ? free : takeoff;
          const sx = stepSide === 'L' ? 0.1 : -0.1;
          st.foot(0.25 + (i * (popStart - 0.35)) / n, stepSide, sx, (i * 0.9) / n, {
            swing: 0.28,
            lift: 0.14,
            rise: 0.015,
          });
        }
      } else {
        st.foot(0.28, free, -s * 0.1, -0.25, { swing: 0.26, lift: 0.08 });
        st.foot(0.55, takeoff, s * 0.1, 0.15, { swing: 0.25, lift: 0.08 });
      }
      const peakFree: V3 =
        style === 'hang'
          ? [-s * 0.12, 0.22, -0.34]
          : style === 'cross_knee'
            ? [s * 0.06, 0.52, 0.26]
            : style === 'scissor'
              ? [-s * 0.12, 0.54, 0.42]
              : [-s * 0.12, 0.5, 0.28];
      st.hang(popStart + 0.22, free, peakFree, 0.26);
      if (style === 'hitch') {
        st.hang(popStart + 0.44, free, [-s * 0.12, 0.24, -0.22], 0.2);
      }
      const landZ = travel;
      st.leap(popStart, popEnd, style === 'hang' || style === 'scissor' ? 0.34 : 0.28, 0, landZ, {
        load: style === 'rocker' ? 0.14 : 0.2,
        prep: 0.22,
        give: style === 'telemark' ? 0.24 : 0.18,
        soak: 0.22,
        hold: style === 'telemark' ? 0.45 : 0.2,
        ...(style === 'telemark' ? { one: free } : {}),
      });
      if (style === 'telemark') {
        st.foot(popEnd + 0.05, takeoff, s * 0.14, landZ - 0.38, { swing: 0.3, lift: 0.06 });
      }
      return st.build(total, {
        travel: [0, travel],
        props: along({
          travel,
          cones: cones
            ? [
                [0.65, 0.2],
                [-0.65, 0.2],
                [0.65, 1.15],
                [-0.65, 1.15],
              ]
            : undefined,
          hurdles: hurdle ? [1.5] : undefined,
          tall: hurdle ? 1.35 : 1,
        }),
        ...(style === 'dowel'
          ? {
              finish: (pose, { eq, beat }) => {
                const plant =
                  THREE.MathUtils.smoothstep(beat, popStart - 0.35, popStart + 0.05) *
                  (1 - THREE.MathUtils.smoothstep(beat, total - 0.55, total - 0.05));
                const up = pose.head.clone().sub(pose.ribcage).normalize();
                const top = pose.ribcage
                  .clone()
                  .addScaledVector(up, 0.28 + plant * 0.26)
                  .addScaledVector(pose.torsoForward, 0.32 - plant * 0.1);
                pose.handR.copy(top).addScaledVector(pose.torsoRight, 0.22);
                pose.handL
                  .copy(top)
                  .addScaledVector(pose.torsoRight, -0.24)
                  .addScaledVector(up, -0.06);
                pose.elbowPoleR.set(-0.7, 0.2, -0.5).normalize();
                pose.elbowPoleL.set(0.75, -0.35, -0.5).normalize();
                withDowel(pose, { eq });
              },
            }
          : {}),
        phases: [
          [0, 0],
          [popStart - 0.15, 1],
          [popStart + 0.1, 2],
          [popEnd, 3],
        ],
      });
    },
  };
};

/** Continuous single-side gallop bounds (right-roll -> left-pop, or vice versa). */
const gallopBound = (takeoff: Side): TrackDrill => {
  const free = other(takeoff);
  return gait(
    [
      says(
        {
          ...SPRINT,
          dt: 0.38,
          len: 0.68,
          contact: 0.22,
          side: free,
          way: [[0.5, [0.09, 0.28, 0.14]]],
        },
        [0, 0],
      ),
      says(
        {
          ...SPRINT,
          dt: 0.64,
          len: 1.25,
          contact: 0.18,
          rise: 0.22,
          side: takeoff,
          way: [
            [0.35, [0.09, 0.46, 0.26]],
            [0.72, [0.09, 0.28, -0.2]],
          ],
        },
        [0, 1],
        [0.24, 2],
        [0.48, 3],
      ),
    ],
    { height: 0.88, lean: 0.06, armGain: 1.2, land: 0.05 },
  );
};

/** Triple jump hop-hop-step bound (L-L-R or R-R-L). */
const hopHopStep = (lead: Side): TrackDrill => {
  const opp = other(lead);
  const lx = lead === 'L' ? 0.09 : -0.09;
  const ox = -lx;
  const total = 2.6;
  const dist = 3.0;
  return {
    seconds: total,
    make: () => {
      const s = new Stage();
      s.hang(0.25, opp, [ox, 0.38, 0.18], 0.22);
      s.leap(0.32, 0.82, 0.2, lx, 1.0, { one: lead, load: 0.12, prep: 0.2, give: 0.1, soak: 0.14 });
      s.hang(1.05, opp, [ox, 0.42, 0.22], 0.22);
      s.leap(1.12, 1.62, 0.2, lx, 2.0, {
        one: lead,
        load: 0.12,
        prep: 0.18,
        give: 0.1,
        soak: 0.14,
      });
      s.hang(1.85, lead, [lx, 0.44, 0.24], 0.22);
      s.leap(1.92, 2.42, 0.22, ox, dist, {
        one: opp,
        load: 0.12,
        prep: 0.18,
        give: 0.14,
        soak: 0.16,
      });
      return s.build(total, {
        travel: [0, dist],
        props: along({ travel: dist }),
        phases: [
          [0, 0],
          [0.72, 1],
          [1.12, 2],
          [1.92, 3],
        ],
      });
    },
  };
};

/** High-jump curve run (circle, figure-8, or J-arc skip). */
const hjCurve = (pattern: 'circle' | 'eight' | 'j_skip'): TrackDrill => {
  const arcPts = (r: number, from: number, to: number, n: number, cx = 0, cz = 0): Point[] =>
    Array.from({ length: n }, (_, i) => {
      const a = from + ((to - from) * (i + 1)) / n;
      return [cx + r * Math.sin(a), cz + r * Math.cos(a)];
    });
  return {
    seconds: pattern === 'eight' ? 4.8 : 4.4,
    make: () => {
      if (pattern === 'eight') {
        const c = new Course([0, 0], Math.atan2(1.2, 1.5));
        const eight = (from: number, to: number): Point[] =>
          Array.from({ length: to - from }, (_, i) => {
            const t = ((from + i + 1) / 16) * Math.PI * 2;
            return [1.2 * Math.sin(t), 0.75 * Math.sin(2 * t)];
          });
        c.label(0)
          .curve(eight(0, 7), { steps: 7, stance: { height: 0.85 } })
          .label(1)
          .curve(eight(7, 9), { steps: 2, stance: { height: 0.85 } })
          .label(2)
          .curve(eight(9, 15), { steps: 7, stance: { height: 0.85 } })
          .label(3)
          .curve(eight(15, 16), { steps: 2, stance: { height: 0.85 } });
        return c.build({
          cones: [
            [-0.55, 0],
            [0.55, 0],
          ],
          armGain: 0.55,
        });
      }
      const c = new Course([0.95, 0], 0);
      c.label(0)
        .curve(arcPts(0.95, Math.PI / 2, 0, 5), {
          steps: 5,
          step: pattern === 'j_skip' ? { rise: 0.025, lift: 0.2 } : {},
        })
        .label(1)
        .curve(arcPts(0.95, 0, -Math.PI / 2, 5), {
          steps: 5,
          step: pattern === 'j_skip' ? { rise: 0.025, lift: 0.2 } : {},
        })
        .label(2)
        .curve(arcPts(0.95, -Math.PI / 2, -Math.PI, 5), { steps: 5 })
        .label(3)
        .curve(arcPts(0.95, Math.PI, Math.PI / 2, 5), { steps: 5 });
      return c.build({
        cones: [
          [0, 0],
          [0, 0.45],
          [0, -0.45],
        ],
        sideLean: 0.2,
        armGain: 1.05,
      });
    },
  };
};

// ---------------------------------------------------------------------------
// Throws: shot put, discus, hammer, javelin & med-ball rotational power
// ---------------------------------------------------------------------------

/** Rotational power throw / shot put / discus / braemar put using `act`. */
const powerPut = (o: {
  equip: 'none' | 'medicine_ball' | 'plate';
  style:
    'stand' | 'med_launch' | 'south_african' | 'glide' | 'spin' | 'xfactor' | 'discus' | 'braemar';
  cones?: boolean;
}): TrackDrill => {
  const { equip, style, cones = false } = o;
  const total = style === 'spin' || style === 'glide' || style === 'south_african' ? 3.2 : 2.6;
  const isDiscus = style === 'discus';
  const isTwoHand =
    equip === 'medicine_ball' &&
    (style === 'med_launch' || style === 'xfactor' || style === 'braemar');
  const startYaw =
    style === 'glide' || style === 'spin' ? -1.35 : style === 'south_african' ? -1.2 : -1.05;
  const coilHandR: V3 = isDiscus
    ? [-0.56, 0.96, 0.14]
    : isTwoHand
      ? [-0.46, 1.12, 0.24]
      : [-0.42, 1.18, 0.16];
  const putHandR: V3 = isDiscus ? [0.16, 1.46, 0.62] : [-0.04, 1.62, 0.58];
  const coilHandL: V3 = isTwoHand ? [-0.22, 1.12, 0.42] : [0.34, 1.08, 0.28];
  const putHandL: V3 = isTwoHand ? [0.22, 1.56, 0.56] : [0.38, 1.06, -0.08];
  const midHandR: V3 = [-0.44, 1.24, 0.44];
  const midHandL: V3 = isTwoHand ? [-0.14, 1.22, 0.52] : [0.34, 1.12, 0.28];

  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys: [
          {
            t: 0,
            hips: [-0.08, 0.78, style === 'glide' || style === 'spin' ? -0.26 : -0.12],
            lean: style === 'glide' ? 0.34 : 0.22,
            yaw: startYaw,
            hipTurn: style === 'xfactor' ? 0.3 : 0,
            hands: { L: coilHandL, R: coilHandR },
            elbows: { L: [0.78, -0.42, -0.45], R: [-0.88, 0.1, -0.45] },
            feet: { L: [0.2, 0, style === 'glide' ? -0.34 : 0.16], R: [-0.24, 0, -0.22] },
            heel: { L: 0.1, R: 0.08 },
          },
          {
            t: total * 0.28,
            hips: [-0.04, 0.74, -0.14],
            lean: 0.26,
            yaw: startYaw * 0.85,
            hipTurn: 0.26,
            hands: { L: coilHandL, R: coilHandR },
            elbows: { L: [0.78, -0.42, -0.45], R: [-0.88, 0.1, -0.45] },
            feet: { L: [0.22, 0.04, 0.08], R: [-0.22, 0, -0.18] },
            heel: { L: 0.1, R: 0.24 },
          },
          {
            t: total * 0.54,
            hips: [0.02, 0.88, 0.16],
            lean: -0.04,
            yaw: 0.32,
            hipTurn: 0.1,
            hands: { L: putHandL, R: putHandR },
            elbows: { L: [0.78, -0.4, -0.42], R: [-0.78, 0.2, -0.5] },
            feet: { L: [0.24, 0, 0.34], R: [-0.22, 0, -0.1] },
            heel: { L: 0.04, R: 0.62 },
          },
          {
            t: total * 0.7,
            hips: [0.02, 0.87, 0.16],
            lean: -0.02,
            yaw: 0.26,
            hands: { L: putHandL, R: putHandR },
            feet: { L: [0.24, 0, 0.34], R: [-0.22, 0, -0.1] },
            heel: { L: 0.04, R: 0.45 },
          },
          {
            t: total * 0.86,
            hips: [-0.04, 0.82, 0],
            lean: 0.14,
            yaw: -0.45,
            hands: { L: midHandL, R: midHandR },
            elbows: { L: [0.78, -0.42, -0.45], R: [-0.86, 0.15, -0.45] },
            feet: { L: [0.22, 0, 0.18], R: [-0.22, 0, -0.16] },
          },
        ],
        phases: [
          [0, 0],
          [total * 0.25, 1],
          [total * 0.45, 2],
          [total * 0.68, 3],
        ],
        props: ({ eq }) => {
          openFloor(eq);
          if (cones)
            placeAgilityCones(eq, [
              [-0.7, 0],
              [0.7, 0],
              [0, 0.75],
            ]);
        },
        finish: (pose, { eq }) => {
          if (equip === 'medicine_ball') {
            if (isTwoHand) withMedBall(pose, { eq });
            else mountHeldEquipment(eq, pose, 'medicine_ball', { activeSide: 'R' });
          } else if (equip === 'plate') {
            withPlate('R')(pose, { eq });
          } else {
            pose.handPostureR = 'fist';
          }
        },
      }),
  };
};

/** Javelin impulse crossover + overhead bow-and-whip delivery. */
const javelinDrill = (o: {
  equip: 'dowel' | 'dumbbell_single' | 'none';
  strides: 0 | 1 | 3 | 5;
}): TrackDrill => {
  const { equip, strides } = o;
  const total = strides >= 3 ? 3.2 : 2.5;
  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys: [
          {
            t: 0,
            hips: [0, 0.84, strides ? -0.38 : -0.18],
            lean: -0.04,
            yaw: -1.12,
            hands: { L: [0.28, 1.32, 0.24], R: [-0.46, 1.4, -0.34] },
            elbows: { L: [0.82, -0.35, -0.2], R: [-0.75, 0.45, -0.35] },
            feet: { L: [0.18, 0, strides ? -0.24 : 0.14], R: [-0.18, 0, strides ? -0.52 : -0.26] },
          },
          {
            t: total * 0.32,
            hips: [0, 0.81, -0.12],
            lean: -0.1,
            yaw: -0.96,
            hands: { L: [0.3, 1.36, 0.36], R: [-0.48, 1.44, -0.22] },
            elbows: { L: [0.82, -0.35, -0.2], R: [-0.75, 0.45, -0.35] },
            feet: { L: [0.2, 0.08, 0.18], R: [-0.18, 0, -0.22] },
          },
          {
            t: total * 0.56,
            hips: [0, 0.84, 0.16],
            lean: 0.18,
            yaw: 0.22,
            hands: { L: [0.36, 1.08, 0.18], R: [-0.26, 1.62, 0.54] },
            elbows: { L: [0.82, -0.4, -0.25], R: [-0.72, 0.45, 0.35] },
            feet: { L: [0.22, 0, 0.46], R: [-0.2, 0, -0.08] },
            heel: { L: 0.02, R: 0.52 },
          },
          {
            t: total * 0.72,
            hips: [0, 0.83, 0.16],
            lean: 0.2,
            yaw: 0.24,
            hands: { L: [0.36, 1.06, 0.14], R: [-0.3, 1.44, 0.56] },
            elbows: { L: [0.82, -0.4, -0.25], R: [-0.74, 0.4, 0.25] },
            feet: { L: [0.22, 0, 0.46], R: [-0.2, 0, -0.08] },
            heel: { L: 0.02, R: 0.42 },
          },
          {
            t: total * 0.86,
            hips: [0, 0.84, -0.04],
            lean: 0.06,
            yaw: -0.48,
            hands: { L: [0.32, 1.2, 0.2], R: [-0.46, 1.42, 0.12] },
            elbows: { L: [0.82, -0.38, -0.22], R: [-0.76, 0.42, -0.15] },
            feet: { L: [0.2, 0, 0.2], R: [-0.2, 0, -0.24] },
          },
        ],
        phases: [
          [0, 0],
          [total * 0.28, 1],
          [total * 0.48, 2],
          [total * 0.7, 3],
        ],
        props: ({ eq }) => showTurfTrack(eq, { showLane: true, showGrid: false }),
        finish: (pose, { eq }) => {
          if (equip === 'dowel') {
            mountHeldEquipment(eq, pose, 'dowel', { activeSide: 'R', grip: 'neutral' });
          } else if (equip === 'dumbbell_single') {
            withSingleDumbbell('R')(pose, { eq });
          }
        },
      }),
  };
};

/** Medicine-ball rotational throw / chop / slam drills. */
const medBallRotThrow = (
  mode: 'pivot' | 'step_behind' | 'drop_step' | 'rebound' | 'lunge_chop' | 'side_slam',
): TrackDrill => {
  const total = mode === 'rebound' ? 1.8 : 2.6;
  const wall = mode === 'rebound';
  const keys: Key[] =
    mode === 'lunge_chop'
      ? [
          {
            t: 0,
            hips: [0, 0.86, 0],
            lean: 0.05,
            hands: ball([0.24, 1.62, 0.28], 0.35),
            elbows: [0.7, -0.2, -0.4],
            feet: { L: [0.18, 0, 0.08], R: [-0.18, 0, -0.06] },
          },
          {
            t: 0.75,
            hips: [0, 0.64, -0.12],
            lean: 0.14,
            turn: 0.4,
            hands: ball([0.32, 1.56, 0.22], 0.4),
            feet: { L: [0.18, 0, 0.18], R: [-0.18, 0, -0.48] },
            heel: { L: 0.02, R: 0.75 },
          },
          {
            t: 1.32,
            hips: [0, 0.6, -0.06],
            lean: 0.38,
            turn: -0.45,
            hands: ball([-0.34, 0.44, 0.44], -0.4),
            feet: { L: [0.18, 0, 0.18], R: [-0.18, 0, -0.48] },
            heel: { L: 0.02, R: 0.78 },
          },
          {
            t: 2.05,
            hips: [0, 0.86, 0],
            lean: 0.06,
            turn: 0,
            hands: ball([0, 1.24, 0.36]),
            feet: { L: [0.18, 0, 0.08], R: [-0.18, 0, -0.06] },
            heel: 0.02,
          },
        ]
      : mode === 'side_slam'
        ? [
            {
              t: 0,
              hips: [0, 0.74, -0.06],
              lean: 0.36,
              turn: 0.42,
              hands: ball([0.34, 0.66, 0.38], 0.4),
              elbows: [0.8, -0.4, -0.3],
              feet: [0.24, 0, 0],
            },
            {
              t: 0.68,
              hips: [0, 0.9, 0.02],
              lean: -0.04,
              turn: 0,
              hands: ball([0, 1.72, 0.24]),
              feet: [0.24, 0, 0],
              heel: 0.38,
            },
            {
              t: 1.28,
              hips: [0, 0.64, -0.06],
              lean: 0.48,
              turn: -0.48,
              hands: ball([-0.36, 0.38, 0.44], -0.4),
              feet: [0.24, 0, 0],
              heel: 0.02,
            },
            {
              t: 1.92,
              hips: [0, 0.74, -0.06],
              lean: 0.36,
              turn: 0.42,
              hands: ball([0.34, 0.66, 0.38], 0.4),
              feet: [0.24, 0, 0],
            },
          ]
        : [
            {
              t: 0,
              hips: [-0.08, 0.78, -0.06],
              lean: 0.18,
              yaw: -0.78,
              hands: ball([-0.36, 0.96, 0.26], -0.75),
              elbows: [0.75, -0.45, -0.4],
              feet:
                mode === 'step_behind'
                  ? { L: [0.16, 0, 0.14], R: [-0.28, 0, -0.2] }
                  : { L: [0.24, 0, 0.12], R: [-0.24, 0, -0.14] },
            },
            {
              t: total * 0.32,
              hips: [-0.1, 0.73, -0.08],
              lean: 0.22,
              yaw: -0.92,
              hands: ball([-0.42, 0.9, 0.2], -0.88),
              feet:
                mode === 'drop_step'
                  ? { L: [0.26, 0, 0.18], R: [-0.28, 0, -0.28] }
                  : { L: [0.26, 0, 0.16], R: [-0.26, 0, -0.16] },
            },
            {
              t: total * 0.58,
              hips: [0.12, 0.84, 0.08],
              lean: 0.12,
              yaw: 0.48,
              hands: ball([0.46, 1.18, 0.52], 0.45),
              feet: { L: [0.26, 0, 0.18], R: [-0.24, 0, -0.1] },
              heel: { L: 0.02, R: 0.62 },
            },
            {
              t: total * 0.78,
              hips: [0.06, 0.82, 0.04],
              lean: 0.14,
              yaw: 0.24,
              hands: ball([0.28, 1.12, 0.46], 0.25),
              feet: { L: [0.26, 0, 0.16], R: [-0.24, 0, -0.12] },
              heel: 0.02,
            },
          ];

  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys,
        phases: [
          [0, 0],
          [total * 0.28, 1],
          [total * 0.52, 2],
          [total * 0.76, 3],
        ],
        props: ({ eq }) => {
          openFloor(eq);
          if (wall) placeLeftWall(eq, -0.94);
        },
        finish: (pose, frame) => {
          if (wall) rotatePoseY(pose, -Math.PI / 2);
          withMedBall(pose, frame);
        },
      }),
  };
};

export const JUMPS_THROWS_DRILLS: TrackDrills = {
  // Long Jump
  tf_lj_penultimate_pop_left_takeoff: takeoffPop({ takeoff: 'L' }),
  tf_lj_penultimate_pop_right_takeoff: takeoffPop({ takeoff: 'R' }),
  tf_lj_three_stride_short_approach_pop: takeoffPop({ takeoff: 'L', approach: 3, cones: true }),
  tf_lj_five_stride_rolling_penultimate_pop: takeoffPop({ takeoff: 'R', approach: 5, cones: true }),
  tf_lj_gallop_continuous_left_takeoff_bounds: gallopBound('L'),
  tf_lj_gallop_continuous_right_takeoff_bounds: gallopBound('R'),
  tf_lj_active_flat_foot_board_paw_drill: takeoffPop({ takeoff: 'L', style: 'rocker' }),
  tf_lj_hang_style_thoracic_arch_pop: takeoffPop({ takeoff: 'L', style: 'hang' }),
  tf_lj_hitch_kick_single_cycle_air_pop: takeoffPop({ takeoff: 'L', style: 'hitch' }),
  tf_lj_telemark_split_stance_landing_stick: takeoffPop({ takeoff: 'L', style: 'telemark' }),
  tf_lj_takeoff_knee_block_isometric_hold: hold({
    hips: [0.04, 0.92, 0],
    lean: -0.02,
    feet: { L: [0.08, 0, 0], R: [-0.1, 0.52, 0.26] },
    heel: { L: 0.48, R: -0.12 },
    arms: { L: [1.55, 1.35, 0.14], R: [-0.7, 1.35, 0.16] },
  }),
  tf_lj_short_approach_takeoff_onto_plyo_box: {
    seconds: 3.0,
    make: () => {
      const s = new Stage();
      s.foot(0.32, 'R', -0.1, -0.85, { swing: 0.26, lift: 0.12 });
      s.foot(0.62, 'L', 0.1, -0.35, { swing: 0.26, lift: 0.12 });
      s.leap(0.8, 1.32, 0.34, 0, 0.32, {
        to: 0.42,
        load: 0.14,
        prep: 0.2,
        give: 0.14,
        soak: 0.22,
        hold: 0.3,
      });
      s.foot(2.15, 'L', 0.12, -0.35, { y: 0, swing: 0.42, lift: 0.12 });
      s.foot(2.55, 'R', -0.12, -0.85, { y: 0, swing: 0.42, lift: 0.1 });
      return s.build(3.0, {
        floor: boxes([0, 0.36, 0.41]),
        floors: [
          [1.8, 0.42],
          [2.45, 0],
        ],
        phases: [
          [0, 0],
          [0.72, 1],
          [1.32, 2],
          [2.05, 3],
        ],
      });
    },
  },
  tf_lj_double_leg_pike_landing_absorption: {
    seconds: 2.6,
    make: () => {
      const s = new Stage();
      s.feet(0.2, 0, -0.55, { half: 0.14, swing: 0.25 });
      s.leap(0.55, 1.15, 0.34, 0, 0.55, {
        half: 0.14,
        load: 0.24,
        prep: 0.24,
        give: 0.28,
        soak: 0.24,
        hold: 0.28,
      });
      s.foot(1.9, 'L', 0.14, 0, { swing: 0.36, lift: 0.08 });
      s.foot(2.25, 'R', -0.14, -0.55, { swing: 0.36, lift: 0.08 });
      s.foot(2.5, 'L', 0.14, -0.55, { swing: 0.28, lift: 0.08 });
      return s.build(2.6, {
        floor: openFloor,
        phases: [
          [0, 0],
          [0.55, 1],
          [0.95, 2],
          [1.22, 3],
        ],
      });
    },
  },

  // Triple Jump
  tf_tj_hop_hop_step_left_lead_bound: hopHopStep('L'),
  tf_tj_hop_hop_step_right_lead_bound: hopHopStep('R'),
  tf_tj_three_stride_rolling_hop_step_jump: {
    seconds: 4.0,
    make: () => {
      const s = new Stage();
      const dist = 4.2;
      s.foot(0.36, 'R', -0.09, 0.45, { swing: 0.38, lift: 0.14 });
      s.foot(0.72, 'L', 0.09, 1.0, { swing: 0.36, lift: 0.14 });
      s.hang(1.0, 'R', [-0.09, 0.42, 0.2], 0.24);
      s.leap(1.05, 1.52, 0.18, 0.08, 2.05, { one: 'L', load: 0.12, prep: 0.2 });
      s.hang(1.78, 'L', [0.09, 0.46, 0.26], 0.24);
      s.leap(1.82, 2.32, 0.18, -0.08, 3.1, { one: 'R', load: 0.12 });
      s.leap(2.58, 3.15, 0.24, 0, dist, { load: 0.14, give: 0.24, soak: 0.24, hold: 0.35 });
      return s.build(4.0, {
        travel: [0, dist],
        swing: [
          [0, 0.2],
          [0.9, -0.5],
          [1.3, 1.4],
          [1.65, -0.4],
          [2.1, 1.5],
          [2.45, -0.5],
          [2.9, 1.8],
          [3.5, 0.2],
        ],
        props: along({
          travel: dist,
          cones: [
            [0.65, 1.0],
            [-0.65, 1.0],
            [0.65, 2.05],
            [-0.65, 2.05],
          ],
        }),
        phases: [
          [0, 0],
          [1.02, 1],
          [1.8, 2],
          [2.56, 3],
        ],
      });
    },
  },
  tf_tj_step_to_jump_final_phase_conversion: {
    seconds: 2.8,
    make: () => {
      const s = new Stage();
      const dist = 2.2;
      s.hang(0.32, 'L', [0.09, 0.44, 0.24], 0.24);
      s.leap(0.38, 0.92, 0.2, -0.08, 1.05, { one: 'R', load: 0.14, prep: 0.2 });
      s.leap(1.22, 1.82, 0.28, 0, dist, { load: 0.14, give: 0.24, soak: 0.22, hold: 0.35 });
      return s.build(2.8, {
        travel: [0, dist],
        swing: [
          [0, -0.4],
          [0.65, 1.4],
          [1.05, -0.5],
          [1.55, 1.8],
          [2.2, 0.1],
        ],
        props: along({ travel: dist }),
        phases: [
          [0, 0],
          [0.92, 1],
          [1.22, 2],
          [1.55, 3],
        ],
      });
    },
  },
  tf_tj_hop_phase_same_leg_cycling_bounds: {
    seconds: 1.76,
    make: () => {
      const s = new Stage();
      const dist = 2.1;
      s.hang(0.05, 'R', [-0.09, 0.36, 0.18], 0.22);
      s.leap(0.24, 0.72, 0.24, 0.08, 1.05, {
        one: 'L',
        load: 0.12,
        prep: 0.18,
        give: 0.1,
        soak: 0.12,
      });
      s.hang(0.92, 'R', [-0.09, 0.38, 0.2], 0.22);
      s.leap(1.12, 1.6, 0.24, 0.08, dist, {
        one: 'L',
        load: 0.12,
        prep: 0.18,
        give: 0.1,
        soak: 0.12,
      });
      return s.build(1.76, {
        travel: [0, dist],
        props: along({ travel: dist, hurdles: [0.54, 1.58], tall: 0.95 }),
        phases: [
          [0, 0],
          [0.36, 1],
          [0.54, 2],
          [0.72, 3],
          [1.24, 1],
          [1.42, 2],
          [1.6, 3],
        ],
      });
    },
  },
  tf_tj_double_arm_gather_sweep_bound: {
    seconds: 1.8,
    make: () => {
      const s = new Stage();
      const dist = 2.2;
      s.hang(0.22, 'R', [-0.09, 0.44, 0.26], 0.22);
      s.leap(0.28, 0.78, 0.22, 0.08, 1.1, {
        one: 'L',
        load: 0.12,
        prep: 0.18,
        give: 0.1,
        soak: 0.14,
      });
      s.hang(1.12, 'L', [0.09, 0.44, 0.26], 0.22);
      s.leap(1.18, 1.68, 0.22, -0.08, dist, {
        one: 'R',
        load: 0.12,
        prep: 0.18,
        give: 0.1,
        soak: 0.14,
      });
      return s.build(1.8, {
        travel: [0, dist],
        props: along({ travel: dist }),
        peak: 2.4,
        back: -1.0,
        phases: [
          [0, 0],
          [0.24, 1],
          [0.45, 2],
          [0.65, 3],
          [1.14, 1],
          [1.35, 2],
          [1.55, 3],
        ],
      });
    },
  },
  tf_tj_low_box_drop_into_hop_step_rebound: {
    seconds: 3.4,
    make: () => {
      const s = new Stage();
      s.feet(0.15, 0, -0.58, { y: 0.34, half: 0.13, swing: 0.2 });
      s.leap(0.45, 0.85, 0.12, 0.08, 0.06, {
        from: 0.34,
        to: 0,
        one: 'L',
        load: 0.06,
        prep: 0.2,
        give: 0.12,
        soak: 0.14,
      });
      s.hang(0.95, 'R', [-0.12, 0.42, 0.16], 0.32);
      s.leap(1.12, 1.64, 0.24, -0.08, 0.88, {
        one: 'R',
        load: 0.12,
        prep: 0.16,
        give: 0.18,
        soak: 0.2,
        hold: 0.25,
      });
      s.foot(2.45, 'L', 0.12, 0.0, { swing: 0.38, lift: 0.1 });
      s.foot(2.85, 'R', -0.12, -0.58, { y: 0.34, swing: 0.38, lift: 0.22 });
      s.foot(3.18, 'L', 0.12, -0.58, { y: 0.34, swing: 0.34, lift: 0.22 });
      return s.build(3.4, {
        floor: boxes([0, -0.58, 0.3]),
        floors: [
          [0, 0.34],
          [0.8, 0],
          [2.75, 0.34],
        ],
        swing: [
          [0, 0.2],
          [0.45, 0.4],
          [0.95, -0.5],
          [1.42, 1.6],
          [2.1, 0.2],
          [2.9, 0.3],
        ],
        phases: [
          [0, 0],
          [0.85, 1],
          [1.12, 2],
          [1.64, 3],
        ],
      });
    },
  },
  tf_tj_stiff_ankle_active_paw_pogo_rebounds: {
    seconds: 1.0,
    make: () => {
      const s = new Stage();
      s.leap(0.14, 0.42, 0.15, 0, 0, { half: 0.11, load: 0.05, prep: 0.12, give: 0.05, soak: 0.1 });
      s.leap(0.64, 0.92, 0.15, 0, 0, { half: 0.11, load: 0.05, prep: 0.12, give: 0.05, soak: 0.1 });
      return s.build(1.0, {
        floor: openFloor,
        peak: 1.1,
        back: -0.35,
        phases: [
          [0, 0],
          [0.14, 1],
          [0.28, 2],
          [0.42, 3],
          [0.64, 1],
          [0.78, 2],
          [0.92, 3],
        ],
      });
    },
  },

  // High Jump & Pole Vault
  tf_hj_full_circle_centripetal_lean_run: hjCurve('circle'),
  tf_hj_figure_eight_alternating_curve_lean: hjCurve('eight'),
  tf_hj_curved_arc_elastic_skip_gallop: hjCurve('j_skip'),
  tf_hj_five_step_j_curve_pop_left_takeoff: takeoffPop({
    takeoff: 'L',
    approach: 4,
    cones: true,
    style: 'cross_knee',
  }),
  tf_hj_five_step_j_curve_pop_right_takeoff: takeoffPop({
    takeoff: 'R',
    approach: 4,
    cones: true,
    style: 'cross_knee',
  }),
  tf_hj_three_step_curve_cross_body_knee_drive: takeoffPop({
    takeoff: 'L',
    approach: 3,
    style: 'cross_knee',
  }),
  tf_hj_curved_approach_scissor_takeoff_pop: takeoffPop({
    takeoff: 'L',
    approach: 3,
    style: 'scissor',
    hurdle: true,
  }),
  tf_hj_heel_to_toe_rock_plant_conversion: takeoffPop({ takeoff: 'L', style: 'rocker' }),
  tf_hj_double_arm_gather_vertical_block_jump: {
    seconds: 2.2,
    make: () => {
      const s = new Stage();
      s.feet(0.18, 0, 0, { half: 0.14, swing: 0.2 });
      s.leap(0.55, 1.12, 0.36, 0, 0, {
        half: 0.14,
        load: 0.24,
        prep: 0.24,
        give: 0.22,
        soak: 0.24,
        hold: 0.3,
      });
      return s.build(2.2, {
        floor: openFloor,
        peak: 2.85,
        back: -1.1,
        phases: [
          [0, 0],
          [0.45, 1],
          [0.82, 2],
          [1.18, 3],
        ],
      });
    },
  },
  tf_pv_three_stride_dowel_plant_takeoff_pop: takeoffPop({
    takeoff: 'L',
    approach: 3,
    style: 'dowel',
  }),

  // Shot Put, Discus, Hammer, Javelin & Highland
  tf_shot_power_position_stand_throw: powerPut({ equip: 'none', style: 'stand' }),
  tf_shot_power_position_med_ball_launch: powerPut({ equip: 'medicine_ball', style: 'med_launch' }),
  tf_shot_south_african_half_turn_drill: powerPut({ equip: 'none', style: 'south_african' }),
  tf_shot_linear_unseated_a_frame_glide: powerPut({ equip: 'none', style: 'glide' }),
  tf_shot_rotational_full_wheel_spin_footwork: powerPut({
    equip: 'none',
    style: 'spin',
    cones: true,
  }),
  tf_shot_hip_to_shoulder_separation_med_ball_put: powerPut({
    equip: 'medicine_ball',
    style: 'xfactor',
  }),
  tf_discus_power_position_non_reverse_sling: powerPut({ equip: 'plate', style: 'discus' }),
  tf_discus_south_african_sprint_step_turn: powerPut({ equip: 'plate', style: 'south_african' }),
  tf_discus_double_support_hip_lead_med_ball_whip: powerPut({
    equip: 'medicine_ball',
    style: 'xfactor',
  }),
  tf_discus_straight_arm_rotational_med_ball_sling: powerPut({
    equip: 'medicine_ball',
    style: 'med_launch',
  }),
  highland_braemar_standing_stone_power_put: powerPut({ equip: 'medicine_ball', style: 'braemar' }),

  // Hammer standing two-count entry winds (dowel swept in low-right to high-left orbits)
  tf_hammer_standing_two_count_entry_winds: {
    seconds: 2.4,
    make: () =>
      act({
        total: 2.4,
        keys: [
          {
            t: 0,
            hips: [0, 0.78, 0],
            lean: 0.14,
            turn: -0.4,
            hands: { L: [-0.22, 0.96, 0.44], R: [-0.42, 0.92, 0.38] },
            elbows: [0.75, -0.45, -0.45],
            feet: [0.3, 0, 0],
          },
          {
            t: 0.3,
            hips: [0, 0.82, 0],
            lean: 0.08,
            turn: 0.34,
            hands: { L: [0.34, 1.56, 0.34], R: [0.14, 1.58, 0.38] },
            feet: [0.3, 0, 0],
          },
          {
            t: 0.6,
            hips: [0, 0.82, 0],
            lean: 0.06,
            turn: 0.1,
            hands: { L: [0.12, 1.76, 0.28], R: [-0.12, 1.76, 0.28] },
            feet: [0.3, 0, 0],
          },
          {
            t: 0.9,
            hips: [0, 0.78, 0],
            lean: 0.14,
            turn: -0.4,
            hands: { L: [-0.26, 1.16, 0.42], R: [-0.46, 1.1, 0.36] },
            feet: [0.3, 0, 0],
          },
          {
            t: 1.2,
            hips: [0, 0.78, 0],
            lean: 0.14,
            turn: -0.4,
            hands: { L: [-0.22, 0.96, 0.44], R: [-0.42, 0.92, 0.38] },
            feet: [0.3, 0, 0],
          },
          {
            t: 1.5,
            hips: [0, 0.82, 0],
            lean: 0.08,
            turn: 0.34,
            hands: { L: [0.34, 1.56, 0.34], R: [0.14, 1.58, 0.38] },
            feet: [0.3, 0, 0],
          },
          {
            t: 1.8,
            hips: [0, 0.82, 0],
            lean: 0.06,
            turn: 0.1,
            hands: { L: [0.12, 1.76, 0.28], R: [-0.12, 1.76, 0.28] },
            feet: [0.3, 0, 0],
          },
          {
            t: 2.1,
            hips: [0, 0.78, 0],
            lean: 0.14,
            turn: -0.4,
            hands: { L: [-0.26, 1.16, 0.42], R: [-0.46, 1.1, 0.36] },
            feet: [0.3, 0, 0],
          },
        ],
        phases: [
          [0, 0],
          [0.6, 1],
          [1.2, 2],
          [1.8, 3],
        ],
        finish: withDowel,
      }),
  },

  // Javelin
  tf_javelin_standing_power_position_bow_whip: javelinDrill({ equip: 'dowel', strides: 0 }),
  tf_javelin_one_step_front_block_plant_whip: javelinDrill({ equip: 'dowel', strides: 1 }),
  tf_javelin_three_stride_impulse_crossover: javelinDrill({ equip: 'dowel', strides: 3 }),
  tf_javelin_five_stride_rhythm_runway_delivery: javelinDrill({ equip: 'dowel', strides: 5 }),
  tf_javelin_delayed_shoulder_light_db_pull: javelinDrill({ equip: 'dumbbell_single', strides: 1 }),
  thrower_prematch_javelin_crossover_lat_pec_whip: javelinDrill({ equip: 'none', strides: 3 }),

  // Med-ball rotational throws & slams
  ath_racket_rot_medball_kinetic_chain_pivot_throw: medBallRotThrow('pivot'),
  mb_rot_crossover_step_behind_shotput: medBallRotThrow('step_behind'),
  mb_rot_drop_step_coil_shotput_throw: medBallRotThrow('drop_step'),
  mb_rot_reactive_rebound_shotput_punch: medBallRotThrow('rebound'),
  slamball_core_step_back_lunge_chop_slam: medBallRotThrow('lunge_chop'),
  slamball_core_dead_ball_side_pocket_slam: medBallRotThrow('side_slam'),
};
