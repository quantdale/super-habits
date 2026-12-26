import * as THREE from 'three';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  SIDES,
  act,
  mirrored,
  trunkFrom,
  type ActFrame,
  type Key,
  type V3,
} from '@/reboot/workout/studio3d/animations/builders/athletic/acts';
import { COMBAT_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/combatDrills';
import {
  hold,
  openFloor,
  type TrackDrill,
  type TrackDrills,
} from '@/reboot/workout/studio3d/animations/builders/athletic/track/scene';

/** Boxing counters & footwork, wrestling low shots & sit-outs, MMA sprawls, BJJ escapes & ukemi. */

const wrap = (seconds: number, make: () => ExerciseEvaluator): TrackDrill => ({ seconds, make });

const onChest = (k: Key, [l, u, f]: V3): V3 => {
  const pose = trunkFrom(new THREE.Vector3(...k.hips!), {
    lean: k.lean ?? 0,
    side: k.side ?? 0,
    yaw: k.yaw ?? 0,
    turn: k.turn ?? 0,
    hipTurn: 0,
  });
  const up = pose.head.clone().sub(pose.ribcage).normalize();
  const { x, y, z } = pose.ribcage
    .clone()
    .addScaledVector(up, u)
    .addScaledVector(pose.torsoRight, -l)
    .addScaledVector(pose.torsoForward, f);
  return [x, y, z];
};

const fists = (pose: RigPose, { yaw }: ActFrame) => {
  pose.handPostureL = pose.handPostureR = 'fist';
  pose.headForward = new THREE.Vector3(Math.sin(yaw), -0.08, Math.cos(yaw)).normalize();
};

const onMat =
  (above: 'fist' | 'neutral') =>
  (pose: RigPose, { yaw }: ActFrame) => {
    for (const side of SIDES) {
      const low = pose[`hand${side}`].y < 0.14;
      pose[`handPosture${side}`] = low ? 'flat' : above;
      if (low) {
        pose[`handForward${side}`] = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
        pose[`handPalmNormal${side}`] = new THREE.Vector3(0, 1, 0);
      }
    }
  };

const GUARD_ELBOWS: Key['elbows'] = { L: [0.3, -0.9, 0.25], R: [-0.55, -0.8, -0.1] };
const FEET = { L: [0.14, 0, 0.22], R: [-0.18, 0, -0.22] } as const;
const STANCE: Partial<Key> = {
  feet: FEET,
  heel: { L: 0.06, R: 0.36 },
  toes: { L: -0.28, R: -0.85 },
};

const guard = (t: number, o: Partial<Key> = {}): Key => {
  const k: Key = {
    t,
    hips: [0, 0.8, -0.02],
    lean: 0.13,
    side: 0,
    yaw: 0,
    turn: -0.52,
    hipTurn: -0.42,
    elbows: GUARD_ELBOWS,
    ...o,
  };
  const own = (k.hands ?? {}) as { L?: V3; R?: V3 };
  return {
    ...k,
    hands: {
      L: own.L ?? onChest(k, [0.19, 0.12, 0.27]),
      R: own.R ?? onChest(k, [-0.02, 0.1, 0.21]),
    },
  };
};

const box = (
  total: number,
  keys: Key[],
  phases: readonly (readonly [number, 0 | 1 | 2 | 3])[],
): TrackDrill => ({
  seconds: total,
  make: () =>
    act({
      total,
      worldToes: true,
      kneesOut: 0.14,
      keys,
      phases,
      props: ({ eq }) => openFloor(eq),
      finish: fists,
    }),
});

/** Folkstyle short sit-out & turn-in (right or left side). */
const shortSitout = (mirrorSide = false): TrackDrill => {
  const total = 2.6;
  const BEAR: Partial<Key> = {
    hips: [0, 0.5, -0.28],
    lean: 1.32,
    side: 0,
    yaw: 0,
    hands: [0.22, 0.028, 0.22],
    elbows: [0.6, 0.1, -0.8],
    feet: [0.18, 0, -0.62],
    heel: 0.95,
    toes: { L: 0.1, R: -0.1 },
    knees: [0.24, -0.42, 0.87],
  };
  const POST: V3 = [0.22, 0.028, 0.22];
  const SPOT: V3 = [-0.18, 0, -0.62];
  const raw: Key[] = [
    { t: 0, ...BEAR },
    { t: 0.35, ...BEAR },
    {
      t: 0.78,
      hips: [0, 0.56, -0.26],
      yaw: -0.72,
      lean: 0.7,
      side: 0.76,
      hands: { L: POST, R: [-0.34, 0.48, 0.2] },
      elbows: { L: [0.6, 0, -0.8], R: [-0.7, 0.1, -0.5] },
      feet: { L: [-0.12, 0.12, -0.18], R: SPOT },
      heel: { L: 0.3, R: 0.7 },
      toes: { L: -1.0, R: -0.9 },
      knees: { L: [0.15, 0.85, 0.5], R: [-0.85, 0.45, 0.25] },
    },
    {
      t: 1.2,
      hips: [-0.06, 0.22, -0.2],
      yaw: -Math.PI / 2,
      lean: -0.4,
      side: 0.42,
      hands: { L: POST, R: [-0.38, 0.74, -0.02] },
      elbows: { L: [0.7, 0, 0.5], R: [-0.3, -0.7, -0.6] },
      feet: { L: [-0.8, 0, -0.1], R: [-0.46, 0, -0.52] },
      heel: { L: -0.3, R: 0.02 },
      toes: { L: -1.5, R: -1.7 },
      knees: { L: [-0.3, 0.95, 0], R: [-0.4, 0.9, -0.1] },
    },
    {
      t: 1.56,
      hips: [-0.06, 0.22, -0.2],
      yaw: -Math.PI / 2,
      lean: -0.42,
      side: 0.42,
      hands: { L: POST, R: [-0.38, 0.74, -0.02] },
      feet: { L: [-0.8, 0, -0.1], R: [-0.46, 0, -0.52] },
      heel: { L: -0.3, R: 0.02 },
      toes: { L: -1.5, R: -1.7 },
      knees: { L: [-0.3, 0.95, 0], R: [-0.4, 0.9, -0.1] },
    },
    {
      t: 2.02,
      hips: [0, 0.56, -0.26],
      yaw: -0.72,
      lean: 0.7,
      side: 0.76,
      hands: { L: POST, R: [-0.34, 0.48, 0.2] },
      elbows: { L: [0.6, 0, -0.8], R: [-0.7, 0.1, -0.5] },
      feet: { L: [-0.12, 0.12, -0.18], R: SPOT },
      heel: { L: 0.3, R: 0.7 },
      toes: { L: -1.0, R: -0.9 },
      knees: { L: [0.15, 0.85, 0.5], R: [-0.85, 0.45, 0.25] },
    },
    { t: 2.4, ...BEAR },
  ];
  return {
    seconds: total,
    make: () =>
      act({
        total,
        center: [0, -0.2],
        worldToes: true,
        keys: mirrorSide ? mirrored(raw) : raw,
        phases: [
          [0, 0],
          [0.5, 1],
          [1.1, 2],
          [1.8, 3],
        ],
        props: ({ eq }) => {
          eq.floorMat.visible = true;
        },
        finish: onMat('neutral'),
      }),
  };
};

export const COMBAT_TRACK_DRILLS: TrackDrills = {
  // Boxing & kickboxing (10)
  boxing_triple_jab_pressure: box(
    2.6,
    [
      guard(0, STANCE),
      guard(0.38, {
        hips: [0, 0.79, 0.08],
        turn: -0.92,
        hands: { L: [0.04, 1.31, 0.68] },
        feet: { L: [0.14, 0, 0.34], R: [-0.18, 0, -0.1] },
      }),
      guard(0.68, { hips: [0, 0.8, 0.08], feet: { L: [0.14, 0, 0.34], R: [-0.18, 0, -0.1] } }),
      guard(0.98, {
        hips: [0, 0.79, 0.2],
        turn: -0.95,
        hands: { L: [0.04, 1.32, 0.8] },
        feet: { L: [0.14, 0, 0.48], R: [-0.18, 0, 0.02] },
      }),
      guard(1.26, { hips: [0, 0.8, 0.2], feet: { L: [0.14, 0, 0.48], R: [-0.18, 0, 0.02] } }),
      guard(1.56, {
        hips: [0, 0.79, 0.3],
        turn: -0.96,
        hands: { L: [0.04, 1.31, 0.9] },
        feet: { L: [0.14, 0, 0.6], R: [-0.18, 0, 0.14] },
      }),
      guard(2.2, STANCE),
    ],
    [
      [0, 0],
      [0.72, 1],
      [1.3, 2],
      [1.9, 3],
    ],
  ),
  boxing_check_jab_exit_step: box(
    2.4,
    [
      guard(0, STANCE),
      guard(0.55, {
        hips: [0, 0.79, -0.22],
        turn: -0.95,
        hands: { L: [0.04, 1.31, 0.44] },
        feet: { L: [0.14, 0, 0.06], R: [-0.18, 0, -0.44] },
      }),
      guard(1.05, {
        hips: [0, 0.78, -0.28],
        feet: { L: [0.14, 0, -0.02], R: [-0.18, 0, -0.46] },
      }),
      guard(1.85, STANCE),
    ],
    [
      [0, 0],
      [0.4, 1],
      [0.95, 2],
      [1.6, 3],
    ],
  ),
  boxing_slip_left_counter_cross: box(
    2.4,
    [
      guard(0, STANCE),
      guard(0.56, { hips: [0.1, 0.73, 0], lean: 0.26, side: 0.3, turn: -0.15 }),
      guard(1.08, {
        hips: [0, 0.79, 0.08],
        lean: 0.2,
        turn: 0.56,
        hipTurn: 0.28,
        hands: { L: [0.16, 1.3, 0.26], R: [-0.02, 1.3, 0.68] },
        heel: { L: 0.06, R: 0.78 },
      }),
      guard(1.52, { hips: [0, 0.79, 0.04], heel: STANCE.heel }),
      guard(2.05, STANCE),
    ],
    [
      [0, 0],
      [0.35, 1],
      [0.85, 2],
      [1.55, 3],
    ],
  ),
  boxing_slip_inside_counter_hook: box(
    2.4,
    [
      guard(0, STANCE),
      guard(0.56, { hips: [-0.09, 0.73, -0.02], lean: 0.26, side: -0.3, turn: -0.88 }),
      guard(1.06, {
        hips: [0.02, 0.8, 0.04],
        turn: 0.35,
        hipTurn: 0.2,
        hands: { L: [-0.1, 1.3, 0.44], R: [-0.12, 1.28, 0.22] },
        elbows: { L: [0.85, 0.35, -0.15], R: [-0.55, -0.8, -0.1] },
      }),
      guard(1.5, STANCE),
      guard(2.05, STANCE),
    ],
    [
      [0, 0],
      [0.35, 1],
      [0.85, 2],
      [1.55, 3],
    ],
  ),
  boxing_roll_under_hook_cross: box(
    2.8,
    [
      guard(0, STANCE),
      guard(0.48, { hips: [-0.1, 0.58, -0.04], lean: 0.36, side: -0.22, turn: -0.7 }),
      guard(0.84, { hips: [0.02, 0.54, -0.02], lean: 0.4, side: 0.04, turn: -0.45 }),
      guard(1.24, {
        hips: [0.06, 0.79, 0.04],
        turn: 0.28,
        hands: { L: [-0.08, 1.3, 0.46], R: [-0.12, 1.28, 0.22] },
        elbows: { L: [0.85, 0.35, -0.15], R: [-0.55, -0.8, -0.1] },
      }),
      guard(1.72, {
        hips: [0, 0.79, 0.08],
        lean: 0.2,
        turn: 0.56,
        hipTurn: 0.28,
        hands: { L: [0.16, 1.3, 0.26], R: [-0.02, 1.3, 0.68] },
        heel: { L: 0.06, R: 0.78 },
      }),
      guard(2.35, STANCE),
    ],
    [
      [0, 0],
      [0.5, 1],
      [1.1, 2],
      [2.1, 3],
    ],
  ),
  boxing_pull_counter_cross: box(
    2.4,
    [
      guard(0, STANCE),
      guard(0.55, { hips: [0, 0.79, -0.18], lean: -0.16, turn: -0.62 }),
      guard(1.06, {
        hips: [0, 0.79, 0.1],
        lean: 0.22,
        turn: 0.58,
        hipTurn: 0.3,
        hands: { L: [0.16, 1.3, 0.26], R: [-0.02, 1.3, 0.7] },
        heel: { L: 0.06, R: 0.8 },
      }),
      guard(1.55, STANCE),
      guard(2.1, STANCE),
    ],
    [
      [0, 0],
      [0.35, 1],
      [0.85, 2],
      [1.55, 3],
    ],
  ),
  boxing_pendulum_step_rhythm: wrap(3.0, COMBAT_DRILLS.boxing_shadow_jab_cross_footwork),
  boxing_ring_cutting_step_drag: wrap(3.6, COMBAT_DRILLS.boxing_step_drag_footwork),
  kickboxing_high_tempo_bob_counter: box(
    2.4,
    [
      guard(0, STANCE),
      guard(0.52, { hips: [0.1, 0.68, 0.02], lean: 0.3, side: 0.28, turn: -0.2 }),
      guard(1.06, {
        hips: [0, 0.79, 0.1],
        lean: 0.2,
        turn: 0.56,
        hipTurn: 0.28,
        hands: { L: [0.16, 1.3, 0.26], R: [-0.02, 1.3, 0.68] },
        heel: { L: 0.06, R: 0.78 },
      }),
      guard(1.58, STANCE),
      guard(2.1, STANCE),
    ],
    [
      [0, 0],
      [0.35, 1],
      [0.85, 2],
      [1.55, 3],
    ],
  ),
  boxing_two_beat_in_out_combo: wrap(3.0, COMBAT_DRILLS.boxing_shadow_jab_cross_footwork),

  // Wrestling, MMA, BJJ & Ukemi (13)
  wrestling_ankle_pick_reach_drop: {
    seconds: 2.8,
    make: () =>
      act({
        total: 2.8,
        worldToes: true,
        keys: [
          {
            t: 0,
            hips: [0, 0.68, -0.12],
            lean: 0.68,
            hands: { L: [0.16, 0.96, 0.44], R: [-0.18, 0.78, 0.36] },
            elbows: [0.5, -0.7, -0.5],
            feet: { L: [0.18, 0, 0.18], R: [-0.2, 0, -0.18] },
            heel: { L: 0.04, R: 0.22 },
          },
          {
            t: 0.65,
            hips: [0, 0.46, 0.08],
            lean: 0.88,
            hands: { L: [0.14, 0.82, 0.52], R: [-0.14, 0.16, 0.62] },
            elbows: { L: [0.6, -0.5, -0.5], R: [-0.45, 0.15, -0.85] },
            feet: { L: [0.18, 0, 0.36], R: [-0.2, 0, -0.32] },
            heel: { L: 0.06, R: 0.88 },
          },
          {
            t: 1.35,
            hips: [0, 0.46, 0.24],
            lean: 0.72,
            hands: { L: [0.18, 0.86, 0.62], R: [-0.12, 0.32, 0.74] },
            feet: { L: [0.18, 0, 0.36], R: [-0.2, 0, -0.24] },
            heel: { L: 0.06, R: 0.88 },
          },
          {
            t: 2.1,
            hips: [0, 0.72, 0.04],
            lean: 0.56,
            hands: { L: [0.16, 0.96, 0.46], R: [-0.18, 0.82, 0.4] },
            feet: { L: [0.18, 0, 0.18], R: [-0.2, 0, -0.18] },
            heel: { L: 0.04, R: 0.22 },
          },
        ],
        phases: [
          [0, 0],
          [0.45, 1],
          [1.0, 2],
          [1.75, 3],
        ],
        props: ({ eq }) => {
          eq.floorMat.visible = true;
        },
        finish: onMat('neutral'),
      }),
  },
  wrestling_snap_down_front_headlock: wrap(3.8, COMBAT_DRILLS.wrestling_circle_stance_footwork),
  mma_heavy_hip_chest_sprawl_burst: wrap(2.7, COMBAT_DRILLS.mma_sprawl_to_stance),
  wrestling_granby_shoulder_roll_prep: wrap(4.4, COMBAT_DRILLS.bjj_hip_escape_shrimp),
  bjj_continuous_mat_shrimp_drill: wrap(4.4, COMBAT_DRILLS.bjj_hip_escape_shrimp),
  bjj_alternating_bridge_hip_escape: wrap(4.4, COMBAT_DRILLS.bjj_hip_escape_shrimp),
  bjj_upa_trap_and_roll_bridge: {
    seconds: 3.0,
    make: () =>
      act({
        total: 3.0,
        keys: [
          {
            t: 0,
            hips: [0, 0.13, 0],
            lean: -1.5,
            hands: { L: [0.18, 0.48, -0.24], R: [-0.18, 0.48, -0.24] },
            elbows: [0.85, 0.2, 0.45],
            feet: [0.18, 0, 0.36],
            heel: 0,
            knees: [0.1, 0.95, 0.3],
          },
          {
            t: 0.72,
            hips: [0.04, 0.42, 0.02],
            lean: -1.16,
            turn: 0.55,
            hipTurn: 0.55,
            hands: { L: [0.28, 0.64, -0.28], R: [0.08, 0.76, -0.26] },
            elbows: { L: [0.85, 0.2, 0.45], R: [-0.55, 0.65, 0.5] },
            feet: [0.18, 0, 0.36],
            heel: 0,
          },
          {
            t: 1.38,
            hips: [0.08, 0.46, 0.02],
            lean: -1.12,
            turn: 1.02,
            hipTurn: 0.88,
            hands: { L: [0.38, 0.62, -0.32], R: [0.22, 0.8, -0.3] },
            elbows: { L: [0.85, 0.2, 0.45], R: [-0.45, 0.75, 0.45] },
            feet: [0.18, 0, 0.36],
            heel: 0.12,
          },
          {
            t: 2.22,
            hips: [0, 0.14, 0],
            lean: -1.5,
            turn: 0,
            hipTurn: 0,
            hands: { L: [0.18, 0.48, -0.24], R: [-0.18, 0.48, -0.24] },
            elbows: [0.85, 0.2, 0.45],
            feet: [0.18, 0, 0.36],
            heel: 0,
          },
        ],
        phases: [
          [0, 0],
          [0.55, 1],
          [1.1, 2],
          [1.85, 3],
        ],
        props: ({ eq }) => {
          eq.floorMat.visible = true;
        },
        finish: onMat('neutral'),
      }),
  },
  wrestling_mat_short_sitout_turn_in_r: shortSitout(false),
  wrestling_mat_short_sitout_turn_in_l: shortSitout(true),
  wrestling_mat_continuous_hip_heist_flurry: wrap(
    5.4,
    COMBAT_DRILLS.wrestling_sit_out_escape_drill,
  ),
  wrestling_mat_inside_switch_reversal_r: shortSitout(false),
  wrestling_mat_tripod_post_seal_hold: hold(
    {
      hips: [-0.06, 0.24, -0.2],
      yaw: -Math.PI / 2,
      lean: -0.4,
      side: 0.42,
      hands: { L: [0.22, 0.028, 0.22], R: [-0.36, 0.72, -0.04] },
      elbows: { L: [0.7, 0, 0.5], R: [-0.3, -0.7, -0.6] },
      feet: { L: [-0.78, 0, -0.1], R: [-0.46, 0, -0.52] },
      heel: { L: -0.28, R: 0.02 },
      toes: { L: -1.5, R: -1.7 },
      knees: { L: [-0.3, 0.95, 0], R: [-0.4, 0.9, -0.1] },
    },
    {
      worldToes: true,
      center: [0, -0.2],
      props: ({ eq }) => {
        eq.floorMat.visible = true;
      },
      finish: onMat('neutral'),
    },
  ),
  ukemi_recovery_mae_mawari_kneeling_shoulder_roll: wrap(4.2, COMBAT_DRILLS.bjj_technical_stand_up),
};
