import * as THREE from 'three';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import {
  act,
  around,
  type Key,
  type V3,
} from '@/reboot/workout/studio3d/animations/builders/athletic/acts';
import { Course } from '@/reboot/workout/studio3d/animations/builders/athletic/course';
import { showLane } from '@/reboot/workout/studio3d/animations/builders/athletic/floor';
import type { FrameInfo } from '@/reboot/workout/studio3d/animations/builders/athletic/footwork';

/** Footwork of basketball, volleyball and tennis. */

const smooth = (from: number, to: number, t: number) => THREE.MathUtils.smoothstep(t, from, to);
/** Rises over `ease` beats before `a`, stays until `b`, and fades again. */
const during = (t: number, a: number, b: number, ease = 1) =>
  smooth(a - ease, a, t) * (1 - smooth(b, b + ease, t));

/** The same in a loop of `beats`, also across its end. */
const looping =
  (beats: number) =>
  (t: number, a: number, b: number, ease = 1) =>
    Math.max(...[-beats, 0, beats].map((lap) => during(t + lap, a, b, ease)));

/** Draws a hand toward a place measured from its shoulder: to the left, up, ahead. */
const reach = (pose: RigPose, side: Side, yaw: number, [x, y, z]: V3, w: number) => {
  if (w <= 0) return;
  const { shoulder } = solveArm(pose, side);
  const to = new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  pose[`hand${side}`].lerp(shoulder.add(to), w);
  const down = new THREE.Vector3(side === 'L' ? 0.6 : -0.6, -0.75, -0.25);
  pose[`elbowPole${side}`]
    .normalize()
    .lerp(down.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).normalize(), w)
    .normalize();
};

// ---------------------------------------------------------------------------
// Basketball
// ---------------------------------------------------------------------------

const closeout = () => {
  const c = new Course([0, 0]);
  c.label(0).sprint(0, 1.15, { steps: 3 });
  const chop = c.steps.at;
  c.label(1);
  // Short, quick, wide steps under low hips.
  for (let i = 1; i <= 5; i++) {
    if (i === 3) c.label(2);
    const s = i % 2 ? -1 : 1;
    c.steps.step(s > 0 ? 'L' : 'R', s * 0.24, 1.2 + i * 0.075, {
      dt: 0.62,
      swing: 0.62,
      lift: 0.05,
      rise: 0,
    });
  }
  c.at([0, 1.55]);
  const set = c.steps.at;
  c.label(3).land({ dt: 0.7, half: 0.27, rise: 0, stagger: -0.08 }).hold(2.6, 0.05, 0.05);
  const end = c.steps.at;
  return c.build({
    travel: [0, 1.65],
    cones: [[0.55, 1.6]],
    height: (beat) => 0.86 - 0.13 * during(beat, chop + 1, end - 1.7, 1.5),
    guarded: (beat) => during(beat, chop + 0.8, end - 1.4, 1.2),
    lean: (beat) => 0.28 - 0.12 * during(beat, chop + 0.5, set, 1),
    finish: (pose, { beat, yaw }) => {
      // One hand up in the face of the shooter, the other low and wide.
      const w = during(beat, chop + 1.5, end - 1.6, 1.5);
      reach(pose, 'R', yaw, [-0.06, 0.46, 0.16], w);
      reach(pose, 'L', yaw, [0.36, -0.22, 0.24], w);
    },
  });
};

/** Middle of the pivot shoe while its ball stays put. */
const PIVOT = [0.24, 0.96] as const;
const STOP: Key = {
  t: 0,
  hips: [0, 0.68, 0.82],
  lean: 0.42,
  hands: [0.11, 1.0, 1.24],
  elbows: [0.95, -0.15, -0.2],
  feet: [0.24, 0, 0.9],
  toes: { L: 0.12, R: -0.12 },
  heel: 0.05,
};
/** The stop pose turned about the ball of the left foot. */
const pivoted = (t: number, yaw: number, o: Partial<Key> = {}) =>
  around({ ...STOP, ...o, t }, yaw, PIVOT);
/** Mid-pivot: the free foot passes close to the floor, the pivot heel is up. */
const swinging = (t: number, yaw: number) =>
  pivoted(t, yaw, {
    hips: [0.06, 0.7, 0.85],
    feet: { L: [0.24, 0, 0.9], R: [-0.17, 0.07, 0.92] },
    heel: { L: 0.3, R: 0.1 },
  });
const jumpStop = () =>
  act({
    total: 4.2,
    travel: [0, 0, 0.9],
    center: [0.02, 0.35],
    worldToes: true,
    keys: [
      { ...STOP, t: 0, hips: [0, 0.68, -0.08], hands: [0.11, 1.0, 0.34], feet: [0.24, 0, 0] },
      // One long step, then a low hop onto both feet at once.
      { t: 0.2, feet: { R: [-0.24, 0, 0] }, hips: [0.02, 0.72, 0.02], yaw: 0 },
      { t: 0.36, feet: { R: [-0.16, 0.13, 0.22] }, heel: { R: 0.3 } },
      { t: 0.54, feet: { R: [-0.1, 0, 0.5] }, heel: { R: 0 } },
      { t: 0.4, feet: { L: [0.24, 0, 0] }, heel: { L: 0.3 } },
      { t: 0.52, hips: [0.0, 0.78, 0.34], lean: 0.3, hands: [0.11, 1.12, 0.68] },
      { t: 0.68, feet: { L: [0.17, 0.12, 0.25], R: [-0.1, 0, 0.5] }, heel: { L: 0.6, R: 0.45 } },
      { t: 0.86, feet: [0.23, 0.07, 0.8], heel: 0.2 },
      { t: 0.8, hips: [0, 0.83, 0.66], hands: [0.11, 1.17, 1.02] },
      { t: 0.98, feet: [0.24, 0, 0.9], heel: 0.12 },
      { ...STOP, t: 1.14, hips: [0, 0.62, 0.8], lean: 0.48, hands: [0.11, 0.94, 1.22], yaw: 0 },
      { ...STOP, t: 1.6, yaw: 0 },
      swinging(1.86, Math.PI / 4),
      pivoted(2.12, Math.PI / 2),
      pivoted(2.7, Math.PI / 2),
      swinging(2.96, Math.PI / 4),
      pivoted(3.22, 0),
      pivoted(4.05, 0),
    ],
    phases: [
      [0, 0],
      [0.72, 1],
      [1.62, 2],
      [2.72, 3],
      [3.7, 0],
    ],
    props: ({ eq, t }) => showLane(eq, false, (-0.9 * t) / 4.2, 0.9),
  });

// ---------------------------------------------------------------------------
// Volleyball
// ---------------------------------------------------------------------------

const block = () => {
  const c = new Course([-0.8, 0]);
  const jumps: number[] = [];
  for (const s of [1, -1] as const) {
    c.label(0).shuffle(s * 0.62, 0, { pairs: 2, half: 0.17, open: true });
    c.label(1);
    c.steps.step(s > 0 ? 'R' : 'L', s * 0.62 - s * 0.17, 0, { dt: 0.9, swing: 0.85, lift: 0.05 });
    c.hold(0.7, 0.12, 0.12).label(2);
    c.land({ dt: 2.3, swing: 1.6, half: 0.19, rise: 0.3, lift: 0.06 });
    jumps.push(c.steps.at);
    c.label(3).hold(1.1, 0.1, 0.12);
  }
  const beats = c.steps.at;
  const within = looping(beats);
  return c.build({
    cones: [
      [-1.05, 0.1],
      [1.05, 0.1],
    ],
    lean: (beat) => 0.24 - 0.2 * Math.max(...jumps.map((j) => within(beat, j - 1.7, j - 0.2, 0.8))),
    finish: (pose, f: FrameInfo) => {
      // Hands stay high at the shoulders, then press straight up over the net.
      const up = Math.max(...jumps.map((j) => within(f.beat, j - 1.5, j - 0.5, 0.75)));
      for (const side of ['L', 'R'] as const) {
        const s = side === 'L' ? 1 : -1;
        reach(pose, side, f.yaw, [s * 0.05, 0.06, 0.26], 1);
        reach(pose, side, f.yaw, [s * 0.02, 0.52, 0.1], up);
        pose[`elbowPole${side}`].set(s * 0.8, -0.4, 0.1);
        pose[`handPosture${side}`] = 'flat';
        pose[`handForward${side}`] = new THREE.Vector3(0, 1, 0);
        pose[`handPalmNormal${side}`] = new THREE.Vector3(0, 0, -1);
      }
    },
    beats,
  });
};

// ---------------------------------------------------------------------------
// Tennis, for a right-handed player facing the net
// ---------------------------------------------------------------------------

/** Forehand to the right with an open stance, backhand to the left with a closed one. */
const wideBall = (backhand: boolean) => () => {
  const s = backhand ? 1 : -1;
  const outside: Side = backhand ? 'L' : 'R';
  const inside: Side = backhand ? 'R' : 'L';
  const c = new Course([-s * 0.55, 0]);
  c.label(0).land({ dt: 1.4, half: 0.25, rise: 0.12 }).hold(0.35, 0.08);
  c.label(1).sprint(s * 0.42, 0.02, { first: inside, steps: 3 });
  c.label(2);
  if (backhand) {
    // Outside foot plants, the inside foot steps across toward the net.
    c.steps.step('L', 0.62, -0.06, { dt: 1, swing: 1.1, lift: 0.1, yaw: 1.0 });
    c.steps.step('R', 0.72, 0.36, { dt: 1, swing: 0.95, lift: 0.08, yaw: 0.9 });
    c.at([0.64, 0.12]).turnTo(1.05, undefined, c.steps.at - 1.4, 1.2);
  } else {
    c.steps.step(outside, -0.78, 0, { dt: 1, swing: 1.1, lift: 0.1, yaw: -0.5 });
    c.steps.step(inside, -0.34, 0.06, { dt: 0.95, swing: 0.9, lift: 0.07, yaw: -0.1 });
    c.at([-0.56, 0]).turnTo(-0.35, undefined, c.steps.at - 1.4, 1.2);
  }
  const set = c.steps.at;
  c.hold(2.8, 0.07, 0.04);
  const hit = set + 1.4;
  c.label(3).turnTo(0);
  // Pushes back off the outside foot, square to the net.
  for (let i = 1; i <= 2; i++) {
    const x = s * (0.58 - 0.56 * i);
    c.steps.step(inside, x - s * 0.2, 0, { dt: 1, swing: 0.95, lift: 0.06, yaw: 0 });
    c.steps.step(outside, x + s * 0.2, 0, { dt: 0.9, swing: 0.85, lift: 0.06, yaw: 0 });
  }
  c.at([-s * 0.55, 0]);
  return c.build({
    cones: [
      [-s * 0.55, -0.5],
      [s * 1.15, 0.2],
    ],
    chestTurn: (beat) => {
      const back = during(beat, set - 0.2, hit - 0.7, 1.5);
      const through = during(beat, hit + 0.5, hit + 1, 1.2);
      return s * (0.75 * back - 0.75 * through);
    },
    finish: (pose, { beat, yaw }) => {
      const back = during(beat, set - 0.2, hit - 0.7, 1.5);
      const through = during(beat, hit + 0.5, hit + 1, 1.2);
      if (backhand) {
        // Two hands, from beside the left hip to over the right shoulder.
        reach(pose, 'L', yaw, [0.16, -0.36, 0.22], back);
        reach(pose, 'R', yaw, [0.4, -0.3, 0.26], back);
        reach(pose, 'L', yaw, [-0.42, 0.02, 0.28], through);
        reach(pose, 'R', yaw, [-0.12, 0.1, 0.34], through);
      } else {
        reach(pose, 'R', yaw, [-0.42, -0.12, -0.12], back);
        reach(pose, 'L', yaw, [-0.14, -0.04, 0.42], back);
        reach(pose, 'R', yaw, [0.36, 0.08, 0.34], through);
        reach(pose, 'L', yaw, [0.1, -0.12, 0.24], through);
      }
    },
  });
};

const volley = () => {
  const c = new Course([0, -1]);
  const hits: { at: number; s: number }[] = [];
  for (const s of [-1, 1] as const) {
    c.label(0).sprint(0, -0.2, { steps: 2, step: { dt: 1.2, swing: 1.8, lift: 0.12 } });
    c.label(1).land({ dt: 1.7, swing: 1.45, half: 0.24, rise: 0.1 }).hold(0.4, 0.08);
    c.label(2);
    // A long, low lunge across with the foot opposite the racket.
    const near: Side = s > 0 ? 'L' : 'R';
    const far: Side = s > 0 ? 'R' : 'L';
    c.steps.step(near, s * 0.36, 0.16, { dt: 1.2, swing: 1.15, lift: 0.08, yaw: s * 0.6 });
    c.steps.step(far, s * 0.55, 0.78, { dt: 1.6, swing: 1.6, lift: 0.1, yaw: s * 0.45 });
    c.at([s * 0.4, 0.45]).turnTo(s * 0.6, undefined, c.steps.at - 1.4, 1.3);
    hits.push({ at: c.steps.at, s });
    c.hold(1.7, 0.12, 0.15);
    c.label(3);
    c.steps.step(far, s * 0.3, 0.1, { dt: 1.5, swing: 1.45, lift: 0.08, yaw: 0 });
    c.at([s * 0.3, 0.1]).back(0, -1, {
      face: 0,
      first: near,
      steps: 2,
      step: { dt: 1.2, swing: 1.7 },
    });
  }
  return c.build({
    height: 0.8,
    cones: [
      [-0.95, 0.85],
      [0.95, 0.85],
      [0.5, -1],
      [-0.5, -1],
    ],
    finish: (pose, { beat, yaw }) => {
      for (const { at, s } of hits) {
        const back = during(beat, at - 0.9, at - 0.5, 1.2);
        const punch = during(beat, at + 0.5, at + 1, 1.1);
        // Racket hand: out on its own side for the forehand, across for the backhand.
        reach(pose, 'R', yaw, s < 0 ? [-0.3, 0.02, 0.1] : [0.28, 0.02, 0.18], back);
        reach(pose, 'R', yaw, s < 0 ? [-0.16, -0.02, 0.5] : [0.12, -0.02, 0.5], punch);
        reach(pose, 'L', yaw, [0.24, -0.12, 0.34], back);
      }
    },
  });
};

export const COURT_DRILLS: Record<string, () => ExerciseEvaluator> = {
  basketball_closeout_and_chop: closeout,
  basketball_jump_stop_pivot: jumpStop,
  volleyball_lateral_shuffle_to_block: block,
  tennis_split_step_forehand_burst: wideBall(false),
  tennis_split_step_backhand_burst: wideBall(true),
  tennis_diagonal_volley_approach: volley,
};
