import * as THREE from 'three';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import {
  placeAgilityCones,
  showTurfTrack,
} from '@/reboot/workout/studio3d/animations/builders/common';
import {
  act,
  mirrored,
  type Key,
  type V3,
} from '@/reboot/workout/studio3d/animations/builders/athletic/acts';
import { CONE_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/coneDrills';
import { COURT_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/courtDrills';
import { DOT_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/dotDrills';
import { JUMP_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/jumpDrills';
import { LADDER_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/ladderDrills';
import { SLED_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/sledDrills';
import { THROW_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/throwDrills';
import {
  openFloor,
  withStick,
  type TrackDrill,
  type TrackDrills,
} from '@/reboot/workout/studio3d/animations/builders/athletic/track/scene';

/** Gridiron, rugby, lacrosse, field hockey, cricket, fencing, baseball, softball & soccer drills. */

const wrap = (seconds: number, make: () => ExerciseEvaluator): TrackDrill => ({ seconds, make });

/** Classical fencing en-garde arm-first lunge (right or left hand, optional balestra hop or deep hold). */
const fencingLunge = (
  o: { left?: boolean; balestra?: boolean; deep?: boolean } = {},
): TrackDrill => {
  const { left = false, balestra = false, deep = false } = o;
  const total = deep ? 2.6 : 2.2;
  const lungeY = deep ? 0.56 : 0.62;
  const raw: Key[] = [
    {
      t: 0,
      hips: [0, 0.76, -0.24],
      lean: 0.02,
      yaw: 1.24,
      hands: { L: [0.1, 1.44, -0.46], R: [-0.06, 1.12, 0.14] },
      elbows: { L: [0.35, -0.5, -0.78], R: [-0.35, -0.88, -0.3] },
      feet: { L: [0.06, 0, -0.5], R: [-0.04, 0, 0.06] },
      toes: { L: 1.45, R: 0 },
      knees: { L: [0.92, 0.3, -0.1], R: [-0.08, 0.3, 0.95] },
    },
    ...(balestra
      ? [
          {
            t: 0.36,
            hips: [0, 0.88, -0.1] as V3,
            yaw: 1.24,
            hands: { L: [0.1, 1.42, -0.34] as V3, R: [-0.06, 1.16, 0.32] as V3 },
            feet: { L: [0.06, 0.09, -0.34] as V3, R: [-0.04, 0.09, 0.2] as V3 },
          },
        ]
      : []),
    {
      t: total * 0.28,
      hips: [0, 0.74, -0.14],
      yaw: 1.24,
      hands: { L: [0.1, 1.4, -0.46], R: [-0.06, 1.2, 0.52] },
      feet: { L: [0.06, 0, -0.5], R: [-0.04, 0.04, 0.22] },
    },
    {
      t: total * 0.5,
      hips: [0, lungeY, 0.12],
      lean: 0.06,
      side: -0.06,
      yaw: 1.28,
      hands: { L: [0.08, 1.06, -0.62], R: [-0.06, 1.2, 0.66] },
      feet: { L: [0.06, 0, -0.5], R: [-0.04, 0, 0.58] },
    },
    {
      t: total * (deep ? 0.72 : 0.64),
      hips: [0, lungeY, 0.12],
      lean: 0.06,
      side: -0.06,
      yaw: 1.28,
      hands: { L: [0.08, 1.06, -0.62], R: [-0.06, 1.2, 0.66] },
      feet: { L: [0.06, 0, -0.5], R: [-0.04, 0, 0.58] },
    },
  ];
  return {
    seconds: total,
    make: () =>
      act({
        total,
        worldToes: true,
        keys: left ? mirrored(raw) : raw,
        phases: [
          [0, 0],
          [total * 0.24, 1],
          [total * 0.46, 2],
          [total * 0.72, 3],
        ],
        props: ({ eq }) => showTurfTrack(eq, { showLane: true, showGrid: false }),
        finish: (pose) => {
          pose.handPostureL = 'neutral';
          pose.handPostureR = 'grip';
          pose.headForward = new THREE.Vector3(0, 0, 1);
        },
      }),
  };
};

/** 3-point / 4-point lineman or rugby ruck low-pad get-off explosion. */
const linemanGetoff = (fourPoint = false, mirrorSide = false): TrackDrill => {
  const total = 2.4;
  const raw: Key[] = [
    {
      t: 0,
      hips: [0, 0.6, -0.28],
      lean: fourPoint ? 1.46 : 1.22,
      hands: fourPoint
        ? { L: [0.24, 0.036, 0.16], R: [-0.24, 0.036, 0.16] }
        : { L: [0.28, 0.56, 0.04], R: [-0.22, 0.036, 0.16] },
      elbows: [0.75, 0.15, -0.6],
      feet: { L: [0.26, 0, -0.2], R: [-0.26, 0, -0.38] },
      heel: { L: 0.2, R: 0.5 },
    },
    {
      t: 0.45,
      hips: [0, 0.6, -0.28],
      lean: fourPoint ? 1.46 : 1.22,
      hands: fourPoint
        ? { L: [0.24, 0.036, 0.16], R: [-0.24, 0.036, 0.16] }
        : { L: [0.28, 0.56, 0.04], R: [-0.22, 0.036, 0.16] },
      feet: { L: [0.26, 0, -0.2], R: [-0.26, 0, -0.38] },
    },
    {
      t: 1.18,
      hips: [0, 0.76, 0.16],
      lean: 0.6,
      hands: { L: [0.18, 1.08, 0.72], R: [-0.18, 1.08, 0.72] },
      elbows: [0.75, -0.45, -0.48],
      feet: { L: [0.26, 0, 0.12], R: [-0.26, 0, 0.26] },
      heel: { L: 0.12, R: 0.1 },
    },
    {
      t: 1.56,
      hips: [0, 0.76, 0.16],
      lean: 0.6,
      hands: { L: [0.18, 1.08, 0.72], R: [-0.18, 1.08, 0.72] },
      feet: { L: [0.26, 0, 0.12], R: [-0.26, 0, 0.26] },
    },
  ];
  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys: mirrorSide ? mirrored(raw) : raw,
        phases: [
          [0, 0],
          [0.48, 1],
          [1.08, 2],
          [1.68, 3],
        ],
        props: ({ eq }) => openFloor(eq),
        finish: (pose) => {
          pose.handPostureL = 'flat';
          pose.handPostureR = 'flat';
          pose.headForward = new THREE.Vector3(0, -0.15, 0.99).normalize();
        },
      }),
  };
};

/** Overhand rotational throwing / bowling whip (QB pocket, cricket fast bowler, SS throw). */
const overhandThrow = (o: { deepHole?: boolean; bowl?: boolean } = {}): TrackDrill => {
  const { deepHole = false, bowl = false } = o;
  const total = 2.4;
  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys: [
          {
            t: 0,
            hips: [deepHole ? -0.16 : 0, deepHole ? 0.74 : 0.84, -0.22],
            lean: -0.06,
            yaw: -1.1,
            hands: { L: [0.28, 1.34, 0.28], R: [-0.34, 1.38, -0.34] },
            elbows: { L: [0.82, -0.38, -0.2], R: [-0.75, 0.45, -0.35] },
            feet: { L: [0.18, 0, 0.14], R: [-0.2, 0, -0.26] },
          },
          {
            t: 0.75,
            hips: [0, 0.82, -0.04],
            lean: bowl ? -0.12 : 0.04,
            yaw: -0.95,
            hands: { L: [0.28, 1.44, 0.34], R: [-0.38, bowl ? 1.56 : 1.44, -0.28] },
            elbows: { L: [0.82, -0.38, -0.2], R: [-0.75, 0.45, -0.35] },
            feet: { L: [0.2, 0.06, 0.32], R: [-0.2, 0, -0.22] },
          },
          {
            t: 1.32,
            hips: [0.06, 0.84, 0.16],
            lean: 0.22,
            yaw: 0.34,
            hands: { L: [0.34, 1.06, 0.16], R: [-0.08, 1.48, 0.62] },
            elbows: { L: [0.82, -0.4, -0.24], R: [-0.7, 0.4, 0.42] },
            feet: { L: [0.22, 0, 0.44], R: [-0.2, 0, -0.08] },
            heel: { L: 0.02, R: 0.55 },
          },
          {
            t: 1.78,
            hips: [0.06, 0.82, 0.16],
            lean: 0.24,
            yaw: 0.42,
            hands: { L: [0.32, 1.04, 0.08], R: [0.18, 1.1, 0.54] },
            feet: { L: [0.22, 0, 0.44], R: [-0.2, 0, -0.08] },
          },
        ],
        phases: [
          [0, 0],
          [0.6, 1],
          [1.15, 2],
          [1.68, 3],
        ],
        props: ({ eq }) => openFloor(eq),
      }),
  };
};

/** Sport-specific stick/bat swings (lacrosse overhand crank, field hockey drag-flick, cricket cover drive). */
const dowelStickSwing = (mode: 'crank' | 'drag_flick' | 'cover_drive'): TrackDrill => {
  const total = 2.4;
  const keys: Key[] =
    mode === 'crank'
      ? [
          {
            t: 0,
            hips: [-0.14, 0.74, -0.14],
            lean: 0.16,
            yaw: -0.9,
            hands: { L: [-0.08, 1.38, 0.34], R: [-0.46, 1.62, 0.12] },
            elbows: { L: [0.55, -0.55, 0.6], R: [-0.75, 0.45, -0.45] },
            feet: { L: [0.18, 0.08, 0.06], R: [-0.28, 0, -0.18] },
          },
          {
            t: 0.65,
            hips: [-0.04, 0.72, 0],
            lean: 0.24,
            yaw: -0.16,
            hands: { L: [0.1, 1.24, 0.46], R: [-0.18, 1.56, 0.42] },
            elbows: { L: [0.6, -0.65, 0.4], R: [-0.7, 0.4, 0.4] },
            feet: { L: [0.24, 0, 0.32], R: [-0.28, 0, -0.18] },
          },
          {
            t: 1.24,
            hips: [0.12, 0.82, 0.16],
            lean: 0.28,
            yaw: 0.68,
            hands: { L: [0.34, 1.18, 0.44], R: [0.46, 0.96, 0.62] },
            elbows: { L: [0.75, -0.58, -0.25], R: [-0.55, -0.78, -0.22] },
            feet: { L: [0.24, 0, 0.32], R: [-0.26, 0, -0.14] },
            heel: { L: 0.02, R: 0.68 },
          },
          {
            t: 1.68,
            hips: [0.12, 0.82, 0.16],
            lean: 0.28,
            yaw: 0.68,
            hands: { L: [0.34, 1.18, 0.44], R: [0.46, 0.96, 0.62] },
            elbows: { L: [0.75, -0.58, -0.25], R: [-0.55, -0.78, -0.22] },
            feet: { L: [0.24, 0, 0.32], R: [-0.26, 0, -0.14] },
            heel: { L: 0.02, R: 0.68 },
          },
          {
            t: 2.04,
            hips: [0, 0.76, 0.02],
            lean: 0.22,
            yaw: -0.12,
            hands: { L: [0.14, 1.26, 0.46], R: [-0.14, 1.48, 0.42] },
            elbows: { L: [0.65, -0.6, 0.3], R: [-0.7, 0.3, 0.3] },
            feet: { L: [0.22, 0, 0.2], R: [-0.28, 0, -0.16] },
            heel: { L: 0.02, R: 0.2 },
          },
        ]
      : mode === 'drag_flick'
        ? [
            {
              t: 0,
              hips: [-0.16, 0.58, -0.1],
              lean: 0.56,
              yaw: -0.68,
              hands: { L: [-0.04, 0.82, 0.38], R: [-0.46, 0.6, 0.2] },
              elbows: [0.78, -0.35, -0.45],
              feet: { L: [0.3, 0, 0.22], R: [-0.36, 0, -0.22] },
            },
            {
              t: 0.7,
              hips: [0.02, 0.56, 0.08],
              lean: 0.54,
              yaw: -0.12,
              hands: { L: [0.18, 0.78, 0.46], R: [-0.16, 0.54, 0.52] },
              elbows: [0.72, -0.45, -0.42],
              feet: { L: [0.32, 0, 0.28], R: [-0.34, 0, -0.22] },
            },
            {
              t: 1.28,
              hips: [0.18, 0.78, 0.22],
              lean: 0.16,
              yaw: 0.64,
              hands: { L: [0.34, 1.18, 0.46], R: [0.5, 1.48, 0.6] },
              elbows: { L: [0.72, -0.62, -0.25], R: [-0.45, -0.65, 0.55] },
              feet: { L: [0.32, 0, 0.28], R: [-0.3, 0, -0.16] },
              heel: { L: 0.02, R: 0.64 },
            },
            {
              t: 1.72,
              hips: [0.18, 0.78, 0.22],
              lean: 0.16,
              yaw: 0.64,
              hands: { L: [0.34, 1.18, 0.46], R: [0.5, 1.48, 0.6] },
              elbows: { L: [0.72, -0.62, -0.25], R: [-0.45, -0.65, 0.55] },
              feet: { L: [0.32, 0, 0.28], R: [-0.3, 0, -0.16] },
              heel: { L: 0.02, R: 0.64 },
            },
            {
              t: 2.06,
              hips: [0, 0.62, 0.04],
              lean: 0.48,
              yaw: -0.12,
              hands: { L: [0.16, 0.82, 0.48], R: [-0.18, 0.62, 0.52] },
              elbows: [0.72, -0.45, -0.42],
              feet: { L: [0.3, 0, 0.24], R: [-0.34, 0, -0.2] },
              heel: { L: 0.02, R: 0.16 },
            },
          ]
        : [
            {
              t: 0,
              hips: [-0.08, 0.78, -0.14],
              lean: 0.28,
              yaw: -0.98,
              hands: { L: [-0.22, 1.24, 0.3], R: [-0.4, 1.38, 0.16] },
              elbows: { L: [0.5, -0.58, 0.6], R: [-0.82, 0.15, -0.5] },
              feet: { L: [0.14, 0, 0.08], R: [-0.18, 0, -0.22] },
            },
            {
              t: 0.7,
              hips: [0.02, 0.68, 0.1],
              lean: 0.36,
              yaw: -0.48,
              hands: { L: [0.16, 1.08, 0.5], R: [0.04, 0.88, 0.56] },
              elbows: { L: [0.68, 0.42, 0.58], R: [-0.72, -0.58, -0.35] },
              feet: { L: [0.2, 0, 0.42], R: [-0.18, 0, -0.22] },
            },
            {
              t: 1.28,
              hips: [0.08, 0.74, 0.18],
              lean: 0.22,
              yaw: 0.22,
              hands: { L: [0.3, 1.4, 0.52], R: [0.22, 1.2, 0.62] },
              elbows: { L: [0.65, 0.38, 0.62], R: [-0.62, -0.72, 0.28] },
              feet: { L: [0.2, 0, 0.42], R: [-0.18, 0, -0.18] },
              heel: { L: 0.02, R: 0.48 },
            },
            {
              t: 1.72,
              hips: [0.08, 0.74, 0.18],
              lean: 0.22,
              yaw: 0.22,
              hands: { L: [0.3, 1.4, 0.52], R: [0.22, 1.2, 0.62] },
              elbows: { L: [0.65, 0.38, 0.62], R: [-0.62, -0.72, 0.28] },
              feet: { L: [0.2, 0, 0.42], R: [-0.18, 0, -0.18] },
              heel: { L: 0.02, R: 0.48 },
            },
            {
              t: 2.06,
              hips: [0, 0.74, 0.04],
              lean: 0.32,
              yaw: -0.45,
              hands: { L: [0.1, 1.12, 0.5], R: [-0.08, 0.98, 0.54] },
              elbows: { L: [0.62, 0.2, 0.58], R: [-0.75, -0.5, -0.35] },
              feet: { L: [0.18, 0, 0.28], R: [-0.18, 0, -0.2] },
              heel: { L: 0.02, R: 0.12 },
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
          [0.58, 1],
          [1.15, 2],
          [1.68, 3],
        ],
        props: ({ eq }) => openFloor(eq),
        finish: withStick('R'),
      }),
  };
};

/** Feint / rocker-step / catcher-block athletic stance shift. */
const fieldStanceShift = (
  mode: 'rocker' | 'face_dodge' | 'catcher_block' | 'infield_creep',
): TrackDrill => {
  const total = 2.2;
  const lowY = mode === 'catcher_block' ? 0.54 : 0.74;
  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys: [
          {
            t: 0,
            hips: [0, lowY, -0.06],
            lean: mode === 'catcher_block' ? 0.42 : 0.26,
            hands:
              mode === 'catcher_block'
                ? { L: [0.14, 0.44, 0.42], R: [-0.14, 0.44, 0.42] }
                : { L: [0.2, lowY + 0.26, 0.34], R: [-0.2, lowY + 0.26, 0.34] },
            elbows: [0.7, -0.5, -0.4],
            feet: [0.26, 0, 0],
          },
          {
            t: 0.62,
            hips: [-0.22, lowY - 0.06, 0.04],
            lean: mode === 'catcher_block' ? 0.48 : 0.3,
            yaw: -0.32,
            hands:
              mode === 'face_dodge'
                ? { L: [0.14, 1.12, 0.44], R: [-0.14, 1.06, 0.46] }
                : { L: [-0.04, lowY + 0.14, 0.4], R: [-0.34, lowY + 0.14, 0.38] },
            elbows: [0.8, -0.5, -0.3],
            feet: { L: [0.14, 0, 0.02], R: [-0.46, 0, 0.18] },
          },
          {
            t: 1.25,
            hips: [0.2, lowY + 0.06, 0.14],
            lean: 0.22,
            yaw: 0.32,
            hands: { L: [0.34, lowY + 0.32, 0.36], R: [0.04, lowY + 0.28, 0.38] },
            feet: { L: [0.42, 0, 0.24], R: [-0.12, 0, -0.04] },
          },
        ],
        phases: [
          [0, 0],
          [0.52, 1],
          [1.12, 2],
          [1.7, 3],
        ],
        props: ({ eq }) => openFloor(eq),
      }),
  };
};

export const FIELD_DRILLS: TrackDrills = {
  // Gridiron / American Football (10)
  gridiron_lineman_heavy_turf_sled_drive: wrap(1.44, SLED_DRILLS.low_handle_prowler_sled_sprint),
  gridiron_rb_three_cone_l_drill_combine_cut: wrap(4.6, CONE_DRILLS.cone_three_cone_l_drill),
  gridiron_db_low_backpedal_45_w_break_left: wrap(4.2, CONE_DRILLS.cone_w_drill_backpedal_sprint),
  gridiron_db_low_backpedal_45_w_break_right: wrap(
    4.2,
    CONE_DRILLS.football_backpedal_break_on_ball,
  ),
  gridiron_db_t_step_90_flat_route_plant_drive: wrap(
    4.0,
    CONE_DRILLS.cone_backpedal_hip_flip_left_right,
  ),
  gridiron_ol_three_point_run_block_getoff_right: linemanGetoff(false, false),
  gridiron_dl_four_point_sprinter_pass_rush_burst: linemanGetoff(true, false),
  gridiron_wr_rocker_step_press_release_burst: fieldStanceShift('rocker'),
  gridiron_wr_top_of_route_sink_hips_curl_break: wrap(
    3.2,
    COURT_DRILLS.basketball_closeout_and_chop,
  ),
  gridiron_qb_drop_back_hitch_step_overhand_drive: overhandThrow(),

  // Rugby (4)
  rugby_scrum_maul_sustained_turf_sled_push: wrap(1.5, SLED_DRILLS.high_handle_heavy_sled_push),
  rugby_spin_pass_on_the_run_rotational_sweep: wrap(
    2.4,
    THROW_DRILLS.med_ball_rotational_chest_pass,
  ),
  rugby_lineout_jumper_two_foot_sky_extension: wrap(2.2, JUMP_DRILLS.countermovement_vertical_jump),
  rugby_ruck_clear_out_low_bind_leg_drive: linemanGetoff(false, true),

  // Lacrosse (3)
  lacrosse_roll_dodge_inside_foot_seal_pivot: wrap(2.2, JUMP_DRILLS.rotational_180_jump),
  lacrosse_face_dodge_jab_step_stick_tuck: fieldStanceShift('face_dodge'),
  lacrosse_time_and_room_crow_hop_overhand_crank: dowelStickSwing('crank'),

  // Field Hockey (4)
  field_hockey_indian_dribble_lateral_low_weave: wrap(4.6, CONE_DRILLS.cone_three_cone_l_drill),
  field_hockey_penalty_corner_drag_flick_whip: dowelStickSwing('drag_flick'),
  field_hockey_left_hand_jab_tackle_poke_lunge: fencingLunge({ left: true }),
  field_hockey_block_tackle_low_wide_crouch_stop: wrap(
    3.2,
    COURT_DRILLS.basketball_closeout_and_chop,
  ),

  // Cricket (2)
  cricket_fast_bowler_delivery_stride_front_brace: overhandThrow({ bowl: true }),
  cricket_batter_front_foot_cover_drive_stride: dowelStickSwing('cover_drive'),

  // Fencing (7)
  fencing_passe_avant_rear_cross_advance_footwork: wrap(
    1.8,
    LADDER_DRILLS.ladder_crossover_carioca,
  ),
  fencing_five_dot_en_garde_distance_micro_hops: wrap(2.8, DOT_DRILLS.five_dot_rapid_split_switch),
  fencing_right_hand_en_garde_classical_lunge: fencingLunge(),
  fencing_left_hand_en_garde_classical_lunge: fencingLunge({ left: true }),
  fencing_balestra_forward_hop_to_explosive_lunge: fencingLunge({ balestra: true }),
  fencing_fleche_crossover_sprint_blitz_attack: fencingLunge({ balestra: true, deep: false }),
  fencing_deep_lunge_eccentric_deceleration_rebound: fencingLunge({ deep: true }),

  // Baseball & Softball (8)
  baseball_step_behind_med_ball_throw: wrap(2.5, THROW_DRILLS.baseball_rotational_scoop_toss),
  baseball_infield_pre_pitch_creep_hop_forehand_break: fieldStanceShift('infield_creep'),
  baseball_shortstop_backhand_slide_plant_throw: overhandThrow({ deepHole: true }),
  baseball_first_base_bag_stretch_split_lunge: fencingLunge({ left: true, deep: true }),
  baseball_outfield_hip_flip_drop_step_warning_track: wrap(
    3.8,
    CONE_DRILLS.baseball_first_step_crossover_drop,
  ),
  baseball_secondary_lead_two_shuffle_steal_break: {
    seconds: 2.2,
    make: () =>
      act({
        total: 2.2,
        keys: [
          {
            t: 0,
            hips: [-0.36, 0.74, 0],
            lean: 0.28,
            arms: [0.5, 1.2, 0.2],
            feet: { L: [-0.14, 0, 0], R: [-0.58, 0, 0] },
          },
          {
            t: 0.55,
            hips: [0.02, 0.78, 0],
            lean: 0.24,
            feet: { L: [0.24, 0.06, 0], R: [-0.22, 0, 0] },
          },
          { t: 1.1, hips: [0.38, 0.74, 0], lean: 0.28, feet: { L: [0.6, 0, 0], R: [0.16, 0, 0] } },
          { t: 1.65, hips: [0, 0.76, 0], lean: 0.26, feet: { L: [0.24, 0, 0], R: [-0.24, 0, 0] } },
        ],
        phases: [
          [0, 0],
          [0.5, 1],
          [1.05, 2],
          [1.6, 3],
        ],
        props: ({ eq }) => {
          openFloor(eq);
          placeAgilityCones(eq, [
            [-0.84, 0.06],
            [0.84, 0.06],
          ]);
        },
      }),
  },
  baseball_tag_up_bag_stance_sprinter_launch: linemanGetoff(false, true),
  softball_catcher_block_and_recover_lateral_pop: fieldStanceShift('catcher_block'),

  // Soccer (4)
  soccer_standing_vertical_header_jump: wrap(2.4, JUMP_DRILLS.soccer_header_approach_jump),
  soccer_goalkeeper_set_micro_hop: wrap(2.6, DOT_DRILLS.reactive_mirror_footwork_chop),
  soccer_backpedal_to_wing_sprint: wrap(4.0, CONE_DRILLS.cone_backpedal_hip_flip_left_right),
  soccer_box_to_box_tempo_shuttle: wrap(4.4, CONE_DRILLS.cone_suicides_line_shuttle),
};
