import * as THREE from 'three';
import {
  positionBandBetween,
  positionCableDHandle,
  positionCableStrands,
  toTowerLocal,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import { showTurfTrack } from '@/reboot/workout/studio3d/animations/builders/common';
import {
  act,
  mirrored,
  type ActFrame,
  type Key,
  type Pair,
  type V3,
} from '@/reboot/workout/studio3d/animations/builders/athletic/acts';
import { anchorBandPost } from '@/reboot/workout/studio3d/animations/builders/athletic/track/scene';

/** Golf turns and swimming strokes against a cable or band. */

/** Both hands on one handle at `at`, the right one lower, for a chest that faces `yaw`. */
const handle = ([x, y, z]: V3, yaw = 0): Pair<V3> => {
  const [c, s] = [Math.cos(yaw) * 0.045, Math.sin(yaw) * 0.045];
  return { L: [x + c, y + 0.02, z - s], R: [x - c, y - 0.02, z + s] };
};
const LONG: Key['elbows'] = [0.7, -0.35, -0.6];

/** Target to the figure's right; the resistance pulls from the trail side, on its left. */
const cableSwing = () =>
  act({
    total: 3.4,
    center: [0.25, 0.1],
    keys: [
      { t: 0, feet: [0.23, 0, 0], heel: 0.02, toes: { L: 0.1, R: -0.35 } },
      {
        t: 0,
        hips: [0, 0.8, -0.14],
        lean: 0.5,
        turn: 0,
        hipTurn: 0,
        hands: handle([0, 0.74, 0.36]),
        elbows: LONG,
      },
      {
        t: 0.35,
        hips: [0, 0.8, -0.14],
        lean: 0.5,
        turn: 0,
        hipTurn: 0,
        hands: handle([0, 0.74, 0.36]),
      },
      {
        t: 1.1,
        hips: [0.07, 0.79, -0.13],
        lean: 0.48,
        turn: 0.95,
        hipTurn: 0.45,
        hands: handle([0.52, 0.98, 0.2], 0.95),
        elbows: { L: [0.3, -0.6, -0.7], R: [0.1, -0.8, 0.4] },
        heel: { L: 0.02 },
        toes: { L: 0.1 },
      },
      { t: 1.25, turn: 0.95, hands: handle([0.52, 0.98, 0.2], 0.95) },
      // Hips clear first, then the arms come through.
      {
        t: 1.5,
        hips: [-0.02, 0.8, -0.1],
        lean: 0.46,
        turn: 0.2,
        hipTurn: -0.5,
        hands: handle([0.18, 0.76, 0.4], 0.2),
        heel: { L: 0.25 },
        toes: { L: -0.3 },
      },
      {
        t: 1.72,
        hips: [-0.08, 0.82, -0.06],
        lean: 0.36,
        turn: -0.7,
        hipTurn: -1.0,
        hands: handle([-0.32, 0.86, 0.42], -0.7),
        elbows: { L: [0.5, -0.8, -0.2], R: [-0.6, -0.6, -0.3] },
      },
      {
        t: 2.0,
        hips: [-0.14, 0.87, -0.02],
        lean: 0.06,
        turn: -1.0,
        hipTurn: -1.25,
        hands: handle([-0.32, 1.42, 0.47], -0.8),
        elbows: { L: [0.35, -0.9, 0], R: [-0.6, -0.7, -0.3] },
        heel: { L: 1.0 },
        toes: { L: -1.2 },
      },
      {
        t: 2.35,
        hips: [-0.14, 0.87, -0.02],
        lean: 0.06,
        turn: -1.0,
        hipTurn: -1.25,
        hands: handle([-0.32, 1.42, 0.47], -0.8),
        heel: { L: 1.0 },
        toes: { L: -1.2 },
      },
      {
        t: 2.85,
        hips: [-0.05, 0.82, -0.09],
        lean: 0.34,
        turn: -0.5,
        hipTurn: -0.45,
        hands: handle([-0.26, 0.9, 0.42], -0.5),
        elbows: LONG,
        heel: { L: 0.3 },
        toes: { L: -0.4 },
      },
    ],
    phases: [
      [0, 0],
      [0.4, 1],
      [1.28, 2],
      [1.8, 3],
      [2.7, 0],
    ],
    props: ({ eq }) => {
      showTurfTrack(eq, { showLane: false, showGrid: true });
      eq.cableTower.visible = true;
      eq.cableTower.rotation.y = Math.PI / 2;
      eq.cableTower.position.set(0.02, 0, 0.46);
    },
    finish: (pose, { eq }) => {
      eq.cableStack.position.y = 0.57;
      const grip = pose.handL.clone().lerp(pose.handR, 0.5);
      positionCableDHandle(eq, new THREE.Vector3(0, 1.3, 0.98), toTowerLocal(eq, grip));
      pose.handPostureL = pose.handPostureR = 'grip';
    },
  });

/** Hands stay in front of the breastbone: the hips and trunk do the turning. */
const bandTurn = () => {
  const chestHigh = (yaw: number, x = 0): Pair<V3> =>
    handle([x + 0.37 * Math.sin(yaw), 1.06, -0.02 + 0.37 * Math.cos(yaw)], yaw);
  const elbows: Key['elbows'] = [0.6, -0.8, -0.05];
  const back: Partial<Key> = {
    hips: [0.05, 0.8, -0.08],
    lean: 0.2,
    turn: 0.75,
    hipTurn: 0.45,
    hands: chestHigh(0.75, 0.05),
    elbows,
    heel: { L: 0.02 },
    toes: { L: 0.1 },
  };
  const through: Partial<Key> = {
    hips: [-0.05, 0.84, -0.04],
    lean: 0.12,
    turn: -1.05,
    hipTurn: -1.1,
    hands: chestHigh(-1.05, -0.05),
    elbows,
    heel: { L: 0.85 },
    toes: { L: -1.0 },
  };
  return act({
    total: 2.8,
    center: [0.25, 0.1],
    keys: [
      { t: 0, feet: [0.23, 0, 0], heel: 0.02, toes: { R: -0.35 } },
      { t: 0, ...back },
      { t: 0.4, ...back },
      // Sits into the ground, hips already opening while the hands wait.
      {
        t: 0.7,
        hips: [0, 0.76, -0.08],
        lean: 0.22,
        turn: 0.55,
        hipTurn: -0.25,
        hands: chestHigh(0.55),
        elbows,
        heel: { L: 0.15 },
        toes: { L: -0.15 },
      },
      { t: 1.05, ...through },
      { t: 1.35, ...through },
      {
        t: 2.0,
        hips: [0, 0.81, -0.07],
        lean: 0.17,
        turn: -0.05,
        hipTurn: -0.2,
        hands: chestHigh(-0.05),
        heel: { L: 0.25 },
        toes: { L: -0.3 },
      },
      { t: 2.55, ...back },
    ],
    phases: [
      [0, 0],
      [0.42, 1],
      [0.74, 2],
      [1.4, 3],
      [2.55, 0],
    ],
    finish: (pose, { eq }) => {
      const mid = pose.handL.clone().lerp(pose.handR, 0.5);
      const ring = anchorBandPost(eq, 0.96, 1.04, 0.52);
      positionBandBetween(eq.use('resistanceBand'), [ring, mid]);
      pose.handPostureL = pose.handPostureR = 'grip';
    },
  });
};

// ---------------------------------------------------------------------------
// Swimming: hinged over, pulling past the hips against a line from ahead
// ---------------------------------------------------------------------------

const PULLEY = new THREE.Vector3(0, 0.74, 0.98);
const HINGE: Key = {
  t: 0,
  hips: [0, 0.8, -0.34],
  lean: 1.24,
  feet: [0.17, 0, -0.18],
  heel: 0.02,
};
const down = (pose: RigPose) => {
  pose.headForward = new THREE.Vector3(0, -0.85, 0.5).normalize();
  pose.handPostureL = pose.handPostureR = 'grip';
};

/** One arm at a time: reach, bend with the elbow high, press past the hip, swing back over. */
const freestyle = () => {
  const total = 2.4;
  const stroke: Key[] = [
    { t: 0, hands: { L: [0.17, 1.0, 0.56] }, elbows: { L: [0.7, 0.6, -0.4] }, turn: -0.2 },
    { t: 0.18, hands: { L: [0.17, 0.95, 0.56] } },
    { t: 0.5, hands: { L: [0.2, 0.62, 0.33] }, elbows: { L: [0.75, 0.65, 0] } },
    { t: 0.78, hands: { L: [0.19, 0.6, 0.02] }, elbows: { L: [0.8, 0.55, -0.2] } },
    { t: 1.1, hands: { L: [0.24, 0.76, -0.4] }, elbows: { L: [0.5, 0.7, -0.5] } },
    { t: 1.24, hands: { L: [0.25, 0.79, -0.42] } },
    // Recovery: elbow leads, the hand hangs below it.
    { t: 1.62, hands: { L: [0.4, 0.86, -0.08] }, elbows: { L: [0.6, 0.8, -0.1] } },
    { t: 1.95, hands: { L: [0.34, 0.95, 0.33] }, elbows: { L: [0.7, 0.7, -0.1] } },
  ];
  const other = mirrored(stroke, total / 2).map((k) => ({ ...k, t: k.t % total }));
  return act({
    total,
    center: [0, 0.12],
    keys: [{ ...HINGE, t: 0.001 }, ...stroke, ...other],
    phases: [
      [0, 0],
      [0.24, 1],
      [0.74, 2],
      [1.14, 3],
      [1.24, 0],
      [1.44, 1],
      [1.94, 2],
      [2.34, 3],
    ],
    props: ({ eq }) => {
      eq.cableTower.visible = true;
      eq.cableTower.position.z = 0.16;
    },
    finish: (pose, { eq }) => {
      down(pose);
      // One line runs through the pulley from hand to hand.
      positionCableStrands(eq.cableStrands, [
        toTowerLocal(eq, pose.handL),
        PULLEY,
        toTowerLocal(eq, pose.handR),
      ]);
    },
  });
};

/** Both arms together, wide at the catch and close at the hips, with a small wave of the trunk. */
const butterfly = () =>
  act({
    total: 2.5,
    center: [0, 0.12],
    keys: [
      { ...HINGE, feet: [0.2, 0, -0.18] },
      { t: 0, lean: 1.2, hands: [0.23, 1.04, 0.52], elbows: [0.75, 0.55, -0.35] },
      { t: 0.35, lean: 1.2, hands: [0.23, 1.04, 0.52] },
      { t: 0.68, lean: 1.27, hands: [0.31, 0.68, 0.34], elbows: [0.8, 0.6, 0] },
      { t: 0.92, hands: [0.13, 0.56, 0.04], elbows: [0.9, 0.4, -0.15] },
      { t: 1.2, lean: 1.3, hands: [0.23, 0.78, -0.42], elbows: [0.45, 0.7, -0.55] },
      { t: 1.4, lean: 1.3, hands: [0.23, 0.79, -0.42] },
      { t: 1.85, hands: [0.36, 0.72, -0.02], elbows: [0.75, 0.6, -0.25] },
      { t: 2.25, hands: [0.31, 0.92, 0.38], elbows: [0.75, 0.6, -0.3] },
    ],
    phases: [
      [0, 0],
      [0.38, 1],
      [0.88, 2],
      [1.42, 3],
      [2.35, 0],
    ],
    props: ({ eq }: ActFrame) => showTurfTrack(eq, { showLane: false, showGrid: true }),
    finish: (pose, { eq }) => {
      down(pose);
      const ring = anchorBandPost(eq, -0.22, 0.78, 1.06);
      positionBandBetween(eq.use('resistanceBand'), [pose.handL, ring, pose.handR]);
    },
  });

export const PULL_DRILLS: Record<string, () => ExerciseEvaluator> = {
  golf_cable_backswing_follow_through: cableSwing,
  golf_banded_rotary_hip_turn: bandTurn,
  swimming_dryland_freestyle_cable: freestyle,
  swimming_dryland_butterfly_band: butterfly,
};
