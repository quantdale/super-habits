import * as THREE from 'three';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  SIDES,
  act,
  shifted,
  type Key,
} from '@/reboot/workout/studio3d/animations/builders/athletic/acts';
import { showLane, showLine } from '@/reboot/workout/studio3d/animations/builders/athletic/floor';

/** Open hands: fingers up while reaching overhead, flat on the floor below. */
const openHands = (pose: RigPose) => {
  for (const side of SIDES) {
    const y = pose[`hand${side}`].y;
    const tilt = THREE.MathUtils.clamp((y - 0.3) * 0.9, 0, 1.45);
    pose[`handPosture${side}`] = 'flat';
    pose[`handForward${side}`] = new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt));
    pose[`handPalmNormal${side}`] = new THREE.Vector3(0, Math.cos(tilt), -Math.sin(tilt));
  }
  pose.headForward = pose.torsoForward
    .clone()
    .lerp(new THREE.Vector3(0, 0, 1), 0.45)
    .normalize();
};

const HAND: Key['hands'] = [0.25, 0.028, 0.27];
const FLARE: Key['elbows'] = [0.7, 0.35, -0.62];
const HANG: Key['elbows'] = [0.6, -0.25, -0.75];
const WIDE = 0.3;
/** Feet set down beside the hands and shot back to the plank. */
const SQUAT = { hips: [0, 0.47, -0.27], lean: 1.25 } as const;
const PLANK = { hips: [0, 0.4, -0.2], lean: 1.25 } as const;
const DECK = { hips: [0, 0.135, -0.24], lean: 1.5 } as const;

/** Down to the floor and back into the crouch: hands planted from `t + .5` on. */
const toFloor = (chest: boolean): Key[] => {
  const down: Key[] = [
    { t: 0.5, ...SQUAT, hands: HAND, elbows: HANG, feet: [WIDE, 0, -0.02], heel: 0.02 },
    { t: 0.62, feet: [WIDE, 0, -0.02], heel: 0.3 },
    { t: 0.78, feet: [0.22, 0.1, -0.55], heel: 0.8 },
    { t: 0.95, ...PLANK, elbows: FLARE, feet: [0.15, 0, -1.0], heel: 0.98 },
  ];
  if (chest) {
    down.push(
      { t: 1.3, ...DECK, hands: HAND, elbows: FLARE, feet: [0.15, 0, -1.06], heel: 1.1 },
      { t: 1.42, ...DECK, feet: [0.15, 0, -1.06], heel: 1.1 },
      { t: 1.78, ...PLANK, elbows: FLARE, feet: [0.15, 0, -1.0], heel: 0.98 },
    );
  } else {
    down.push({ t: 1.2, ...PLANK, elbows: FLARE, feet: [0.15, 0, -1.0], heel: 0.98 });
  }
  const up = chest ? 1.78 : 1.2;
  down.push(
    { t: up + 0.18, feet: [0.24, 0.12, -0.5], heel: 0.7 },
    { t: up + 0.36, ...SQUAT, hands: HAND, elbows: HANG, feet: [WIDE, 0, -0.02], heel: 0.05 },
  );
  return down;
};

const STAND: Partial<Key> = {
  hips: [0, 0.83, -0.06],
  lean: 0.12,
  arms: [0.35, 0.5, 0.18],
  elbows: HANG,
};

const half = (): ExerciseEvaluator =>
  act({
    kneesOut: 0.65,
    total: 2.5,
    center: [0, -0.3],
    keys: [
      { t: 0, ...STAND, feet: [WIDE, 0, -0.02], heel: 0.05 },
      ...toFloor(false),
      { t: 1.68, feet: [WIDE, 0, -0.02], heel: 0.05 },
      // A small, straight hop.
      { t: 1.98, hips: [0, 0.87, -0.05], lean: 0.05, feet: [WIDE, 0, -0.02], heel: 0.35 },
      {
        t: 2.16,
        hips: [0, 0.98, -0.04],
        lean: 0,
        arms: [0.1, 0.2, 0.2],
        feet: [0.24, 0.1, -0.02],
        heel: 0.55,
      },
      { t: 2.34, feet: [WIDE, 0, -0.02], heel: 0.2 },
    ],
    phases: [
      [0, 0],
      [0.55, 1],
      [1.2, 2],
      [1.62, 3],
    ],
    finish: openHands,
  });

const chestToFloor = (): ExerciseEvaluator =>
  act({
    kneesOut: 0.65,
    total: 3.2,
    center: [0, -0.3],
    keys: [
      { t: 0, ...STAND, feet: [WIDE, 0, -0.02], heel: 0.05 },
      ...toFloor(true),
      { t: 2.26, feet: [WIDE, 0, -0.02], heel: 0.1 },
      {
        t: 2.52,
        hips: [0, 0.88, -0.05],
        lean: 0.05,
        arms: [2.2, 0.3, 0.25],
        elbows: [0.75, 0.1, -0.6],
        feet: [WIDE, 0, -0.02],
        heel: 0.5,
      },
      // Off the floor with the hands meeting overhead.
      {
        t: 2.74,
        hips: [0, 1.07, -0.04],
        lean: 0,
        hands: [0.09, 2.07, 0.02],
        elbows: [0.85, 0, -0.5],
        feet: [0.2, 0.19, -0.03],
        heel: 0.6,
      },
      { t: 2.96, hips: [0, 0.87, -0.05], feet: [WIDE, 0, -0.02], heel: 0.3 },
    ],
    phases: [
      [0, 0],
      [0.95, 1],
      [1.6, 2],
      [2.24, 3],
    ],
    finish: openHands,
  });

const JUMP = 1.0;
const broadJump = (): ExerciseEvaluator =>
  act({
    kneesOut: 0.65,
    total: 3.3,
    travel: [0, 0, JUMP],
    center: [0, -0.3],
    keys: [
      { t: 0, hips: [0, 0.74, -0.14], lean: 0.5, arms: [0.7, 0.4, 0.2], elbows: HANG },
      { t: 0.12, feet: [WIDE, 0, -0.02], heel: 0.03 },
      ...toFloor(true),
      // Arms back, then throw them ahead with the jump.
      {
        t: 2.44,
        hips: [0, 0.62, -0.1],
        lean: 0.85,
        arms: [-0.75, 0.15, 0.16],
        feet: [WIDE, 0, -0.02],
        heel: 0.08,
      },
      { t: 2.66, hips: [0, 0.84, 0.2], lean: 0.5, feet: [WIDE, 0, -0.02], heel: 0.75 },
      {
        t: 2.88,
        hips: [0, 0.98, 0.58],
        lean: 0.3,
        arms: [1.7, 0.25, 0.2],
        feet: [0.25, 0.24, 0.52],
        heel: 0.35,
      },
      { t: 3.14, hips: [0, 0.78, 0.86], lean: 0.45, feet: [WIDE, 0, JUMP - 0.02], heel: -0.05 },
    ],
    phases: [
      [0, 0],
      [1.6, 1],
      [2.2, 2],
      [3.05, 3],
    ],
    props: ({ eq, t }) => showLane(eq, false, (-JUMP * t) / 3.3, JUMP),
    finish: openHands,
  });

const ASIDE = 0.4;
const apart = (half: number, x: number, y: number, z: number): Key['feet'] => ({
  L: [x + half, y, z],
  R: [x - half, y, z],
});
/** Burpee beside the line at `x`, then over it. */
const besideLine = (x: number, later: number): Key[] =>
  shifted(
    [
      { t: 0, ...STAND, hips: [0, 0.76, -0.1], lean: 0.35, feet: [0.2, 0, -0.02], heel: 0.05 },
      ...toFloor(true).map((k) => ({
        ...k,
        ...(k.feet && { feet: [0.22, (k.feet as number[])[1], (k.feet as number[])[2]] as const }),
      })),
      {
        t: 2.44,
        hips: [-0.35 * x, 0.74, -0.08],
        lean: 0.4,
        arms: [0.4, 1.1, 0.25],
        feet: [0.16, 0, -0.02],
        heel: 0.45,
      },
      {
        t: 2.68,
        hips: [-x, 0.96, -0.06],
        lean: 0.2,
        arms: [0.7, 1.2, 0.35],
        feet: apart(0.13, -x, 0.26, -0.06),
        heel: 0.5,
      },
      { t: 2.9, feet: apart(0.18, -2 * x, 0, -0.02), heel: 0.15 },
    ],
    later,
    [x, 0, 0],
  );

const lateralHop = (): ExerciseEvaluator =>
  act({
    kneesOut: 0.65,
    total: 6.2,
    center: [0, -0.3],
    keys: [...besideLine(ASIDE, 0), ...besideLine(-ASIDE, 3.1)],
    phases: [
      [0, 0],
      [1.6, 1],
      [2.4, 2],
      [2.95, 3],
      [4.7, 1],
      [5.5, 2],
      [6.05, 0],
    ],
    props: ({ eq }) => showLine(eq, true),
    finish: openHands,
  });

/** One knee after the other drives under the body toward the opposite elbow. */
const crossClimber = (): ExerciseEvaluator => {
  const back = [0.13, 0, -1.0] as const;
  const toe = 0.98;
  const climb = (t: number, side: 'L' | 'R'): Key[] => {
    const s = side === 'L' ? 1 : -1;
    const at = (x: number, y: number, z: number) => ({ [side]: [s * x, y, z] as const });
    return [
      { t, feet: at(...back), heel: { [side]: toe } },
      { t: t + 0.12, feet: at(0.1, 0.1, -0.75), heel: { [side]: 0.9 } },
      { t: t + 0.34, feet: at(-0.14, 0.14, -0.36), heel: { [side]: 0.75 }, turn: -s * 0.12 },
      { t: t + 0.42, feet: at(-0.14, 0.14, -0.36), heel: { [side]: 0.75 }, hipTurn: -s * 0.42 },
      { t: t + 0.66, feet: at(0.1, 0.1, -0.78), heel: { [side]: 0.9 } },
      { t: t + 0.78, feet: at(...back), heel: { [side]: toe } },
    ];
  };
  return act({
    total: 1.7,
    center: [0, -0.35],
    keys: [
      { t: 0, ...PLANK, hips: [0, 0.42, -0.2], lean: 1.24, hands: HAND, elbows: FLARE },
      ...climb(0.05, 'L'),
      ...climb(0.9, 'R'),
    ],
    phases: [
      [0, 0],
      [0.12, 1],
      [0.62, 2],
      [0.98, 3],
      [1.55, 0],
    ],
    props: ({ eq }) => {
      eq.floorMat.visible = true;
    },
    finish: openHands,
  });
};

export const BURPEE_DRILLS: Record<string, () => ExerciseEvaluator> = {
  half_burpee_no_push_up: half,
  chest_to_floor_burpee: chestToFloor,
  broad_jump_burpee: broadJump,
  lateral_hop_burpee: lateralHop,
  cross_body_mountain_climber: crossClimber,
};
