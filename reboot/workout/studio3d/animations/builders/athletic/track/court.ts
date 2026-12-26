import * as THREE from 'three';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import {
  mountHeldEquipment,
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
import { THROW_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/throwDrills';
import { Stage } from '@/reboot/workout/studio3d/animations/builders/athletic/leaps';
import {
  openFloor,
  placeLeftWall,
  rotatePoseY,
  withMedBall,
  type TrackDrill,
  type TrackDrills,
} from '@/reboot/workout/studio3d/animations/builders/athletic/track/scene';

/** Badminton, squash, basketball, volleyball, handball, netball & racquet court drills. */

const wrap = (seconds: number, make: () => ExerciseEvaluator): TrackDrill => ({ seconds, make });

/** Deep front-corner racquet/court lunge with rear balance arm (right or left lead). */
const cornerLunge = (
  o: {
    left?: boolean;
    deep?: boolean;
    pause?: boolean;
    pancake?: boolean;
  } = {},
): TrackDrill => {
  const { left = false, deep = false, pause = false, pancake = false } = o;
  const total = pause ? 2.6 : 2.1;
  const lowY = pancake ? 0.5 : deep ? 0.56 : 0.62;
  const reachHand: V3 = pancake ? [-0.04, 0.08, 0.78] : [-0.08, deep ? 0.72 : 1.08, 0.68];
  const raw: Key[] = [
    {
      t: 0,
      hips: [0, 0.78, -0.22],
      lean: 0.14,
      yaw: 0.72,
      hands: { L: [0.34, 1.12, -0.14], R: [-0.14, 1.08, 0.08] },
      elbows: { L: [0.15, -0.96, 0.22], R: [-0.65, -0.68, -0.32] },
      feet: { L: [0.16, 0, -0.44], R: [-0.14, 0, -0.02] },
    },
    {
      t: total * 0.45,
      hips: [0, lowY, 0.14],
      lean: pancake ? 0.82 : deep ? 0.34 : 0.18,
      yaw: 0.85,
      hands: { L: [0.38, lowY + 0.44, -0.34], R: reachHand },
      elbows: { L: [0.15, -0.96, 0.22], R: [-0.65, -0.68, -0.32] },
      feet: { L: [0.16, 0, -0.48], R: [-0.08, 0, 0.58] },
      heel: { L: 0.4, R: -0.08 },
    },
    ...(pause
      ? [
          {
            t: total * 0.68,
            hips: [0, lowY, 0.14] as V3,
            lean: pancake ? 0.82 : deep ? 0.34 : 0.18,
            yaw: 0.85,
            hands: { L: [0.38, lowY + 0.44, -0.34] as V3, R: reachHand },
            elbows: { L: [0.15, -0.96, 0.22] as V3, R: [-0.65, -0.68, -0.32] as V3 },
            feet: { L: [0.16, 0, -0.48] as V3, R: [-0.08, 0, 0.58] as V3 },
          },
        ]
      : []),
    {
      t: total * 0.85,
      hips: [0, 0.78, -0.22],
      lean: 0.14,
      yaw: 0.72,
      hands: { L: [0.34, 1.12, -0.14], R: [-0.14, 1.08, 0.08] },
      elbows: { L: [0.15, -0.96, 0.22], R: [-0.65, -0.68, -0.32] },
      feet: { L: [0.16, 0, -0.44], R: [-0.14, 0, -0.02] },
    },
  ];
  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys: left ? mirrored(raw) : raw,
        phases: [
          [0, 0],
          [total * 0.22, 1],
          [total * 0.45, 2],
          [total * 0.76, 3],
        ],
        props: ({ eq }) => openFloor(eq),
        finish: (pose) => {
          pose.handPostureR = pancake ? 'flat' : 'grip';
          pose.handPostureL = 'neutral';
        },
      }),
  };
};

/** Overhead scissor-kick smash / clear / jump serve / trophy-serve arc. */
const overheadScissor = (
  o: {
    left?: boolean;
    hop?: boolean;
    floatStop?: boolean;
  } = {},
): TrackDrill => {
  const { left = false, hop = true, floatStop = false } = o;
  const total = 2.2;
  const air = hop ? 0.18 : 0.02;
  const raw: Key[] = [
    {
      t: 0,
      hips: [0, 0.84, -0.14],
      lean: 0.06,
      yaw: -0.78,
      hands: { L: [0.24, 1.24, 0.24], R: [-0.26, 1.24, -0.04] },
      elbows: { L: [0.65, -0.3, 0.55], R: [-0.75, 0.2, -0.5] },
      feet: { L: [0.16, 0, 0.12], R: [-0.16, 0, -0.22] },
    },
    {
      t: 0.55,
      hips: [0, 0.78, -0.18],
      lean: -0.14,
      yaw: -0.96,
      hands: { L: [0.22, 1.56, 0.22], R: [-0.34, 1.44, -0.22] },
      elbows: { L: [0.65, 0.1, 0.65], R: [-0.85, 0.3, -0.4] },
      feet: { L: [0.16, 0, 0.12], R: [-0.16, 0, -0.24] },
    },
    {
      t: 1.05,
      hips: [0, 0.88 + air, 0.02],
      lean: 0.12,
      yaw: 0.22,
      hands: { L: [0.28, 1.06 + air, 0.18], R: [-0.12, 1.78 + air, 0.36] },
      elbows: { L: [0.7, -0.45, -0.4], R: [-0.75, 0.35, 0.45] },
      feet: { L: [0.16, air, -0.14], R: [-0.16, air, 0.22] },
    },
    {
      t: 1.52,
      hips: [0, 0.8, 0.12],
      lean: 0.18,
      yaw: 0.38,
      hands: {
        L: [0.28, 1.06, 0.14],
        R: floatStop ? [-0.08, 1.54, 0.44] : [0.12, 0.96, 0.42],
      },
      feet: { L: [0.16, 0, -0.16], R: [-0.16, 0, 0.24] },
    },
  ];
  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys: left ? mirrored(raw) : raw,
        phases: [
          [0, 0],
          [0.45, 1],
          [0.95, 2],
          [1.48, 3],
        ],
        props: ({ eq }) => openFloor(eq),
        finish: (pose) => {
          pose.handPostureR = floatStop ? 'flat' : 'grip';
          pose.handPostureL = 'neutral';
        },
      }),
  };
};

/** Mid-court flat-drive / open-stance rail / closed-stance backhand / glass-dig racquet shadow stroke. */
const racquetStroke = (backhand: boolean, low = false): TrackDrill => {
  const total = 2.0;
  const baseY = low ? 0.72 : 0.82;
  const raw: Key[] = [
    {
      t: 0,
      hips: [0, baseY, 0],
      lean: low ? 0.24 : 0.14,
      yaw: 0,
      hands: { L: [0.16, baseY + 0.28, 0.34], R: [-0.16, baseY + 0.28, 0.34] },
      elbows: [0.65, -0.6, -0.4],
      feet: [0.26, 0, 0],
    },
    {
      t: 0.56,
      hips: [-0.12, baseY - 0.06, -0.04],
      lean: low ? 0.3 : 0.18,
      yaw: -0.82,
      hands: { L: [0.12, baseY + 0.26, 0.32], R: [-0.44, baseY + 0.18, -0.08] },
      feet: { L: [0.24, 0, 0.04], R: [-0.34, 0, -0.06] },
    },
    {
      t: 1.18,
      hips: [0.06, baseY + 0.02, 0.06],
      lean: low ? 0.22 : 0.12,
      yaw: 0.62,
      hands: { L: [0.3, baseY + 0.34, 0.24], R: [0.14, baseY + 0.54, 0.42] },
      feet: { L: [0.26, 0, 0.1], R: [-0.26, 0, -0.02] },
    },
  ];
  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys: backhand ? mirrored(raw) : raw,
        phases: [
          [0, 0],
          [0.48, 1],
          [1.04, 2],
          [1.56, 3],
        ],
        props: ({ eq }) => openFloor(eq),
        finish: (pose) => {
          pose.handPostureL = 'grip';
          pose.handPostureR = 'grip';
        },
      }),
  };
};

/** Triple-threat jab-step & low knee rip-through (bodyweight or medicine ball, left or right pivot). */
const tripleThreatJab = (
  o: { left?: boolean; medBall?: boolean; wideDig?: boolean } = {},
): TrackDrill => {
  const { left = false, medBall = false, wideDig = false } = o;
  const total = 2.0;
  const raw: Key[] = [
    {
      t: 0,
      hips: [0.04, wideDig ? 0.68 : 0.76, -0.04],
      lean: wideDig ? 0.34 : 0.26,
      yaw: 0.2,
      hands: { L: [0.04, 0.94, 0.4], R: [-0.26, 0.94, 0.38] },
      elbows: [0.82, -0.48, -0.28],
      feet: { L: [0.24, 0, -0.04], R: [-0.24, 0, 0.02] },
    },
    {
      t: 0.52,
      hips: [-0.06, wideDig ? 0.62 : 0.7, 0.06],
      lean: wideDig ? 0.4 : 0.32,
      yaw: -0.08,
      hands: { L: [0.15, 0.78, 0.46], R: [-0.15, 0.78, 0.46] },
      elbows: [0.82, -0.48, -0.28],
      feet: { L: [0.24, 0, -0.04], R: [-0.38, 0.04, 0.24] },
    },
    {
      t: 1.0,
      hips: [-0.1, wideDig ? 0.62 : 0.7, 0.12],
      lean: 0.32,
      yaw: -0.32,
      hands: { L: [0.3, 0.94, 0.44], R: [0.0, 0.94, 0.46] },
      elbows: [0.82, -0.48, -0.28],
      feet: { L: [0.24, 0, -0.04], R: [-0.42, 0, 0.34] },
    },
    {
      t: 1.56,
      hips: [0.04, wideDig ? 0.68 : 0.76, -0.04],
      lean: wideDig ? 0.34 : 0.26,
      yaw: 0.2,
      hands: { L: [0.04, 0.94, 0.4], R: [-0.26, 0.94, 0.38] },
      elbows: [0.82, -0.48, -0.28],
      feet: { L: [0.24, 0, -0.04], R: [-0.24, 0, 0.02] },
    },
  ];
  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys: left ? mirrored(raw) : raw,
        phases: [
          [0, 0],
          [0.45, 1],
          [0.95, 2],
          [1.48, 3],
        ],
        props: ({ eq }) => openFloor(eq),
        ...(medBall ? { finish: withMedBall } : {}),
      }),
  };
};

/** Single-leg alternating / pin-approach takeoff pop (Mikan, volleyball slide, handball jump shot). */
const courtTakeoffPop = (side: 'L' | 'R', alternating = false): TrackDrill => {
  const total = alternating ? 2.2 : 2.0;
  return {
    seconds: total,
    make: () => {
      const s = new Stage();
      if (alternating) {
        s.hang(0.28, 'R', [-0.12, 0.48, 0.22], 0.2);
        s.leap(0.32, 0.82, 0.28, 0.22, 0, {
          one: 'L',
          load: 0.14,
          prep: 0.2,
          give: 0.14,
          soak: 0.16,
        });
        s.hang(1.38, 'L', [0.12, 0.48, 0.22], 0.2);
        s.leap(1.42, 1.92, 0.28, -0.22, 0, {
          one: 'R',
          load: 0.14,
          prep: 0.2,
          give: 0.14,
          soak: 0.16,
        });
      } else {
        const sx = side === 'L' ? 0.12 : -0.12;
        const free = side === 'L' ? 'R' : 'L';
        s.foot(0.26, free, -sx, -0.3, { swing: 0.24, lift: 0.08 });
        s.foot(0.52, side, sx, 0.05, { swing: 0.24, lift: 0.08 });
        s.hang(0.84, free, [-sx, 0.52, 0.28], 0.24);
        s.leap(0.62, 1.24, 0.34, 0, 0.45, {
          load: 0.18,
          prep: 0.22,
          give: 0.2,
          soak: 0.22,
          hold: 0.22,
        });
        s.foot(1.72, free, -sx, -0.25, { swing: 0.3, lift: 0.08 });
      }
      return s.build(total, {
        floor: openFloor,
        peak: 2.8,
        phases: [
          [0, 0],
          [total * 0.26, 1],
          [total * 0.52, 2],
          [total * 0.78, 3],
        ],
      });
    },
  };
};

const AXIS_Y = new THREE.Vector3(0, 1, 0);

/** Rotates a +Z wall-ahead med-ball throw by -90 deg so the wall sits cleanly at -X (unobstructed). */
const wallThrowLeft =
  (make: () => ExerciseEvaluator, wallDist: number) => (): ExerciseEvaluator => {
    const run = make();
    return (ctx) => {
      const out = run(ctx);
      rotatePoseY(out.pose, -Math.PI / 2);
      ctx.eq.built.medicineBall?.root.position.applyAxisAngle(AXIS_Y, -Math.PI / 2);
      placeLeftWall(ctx.eq, -wallDist);
      return out;
    };
  };

/** Quick aerial scissor foot switch dropping into a deep split-stance athletic brake (L then R). */
const reactiveSplitDropSwitch: TrackDrill = {
  seconds: 2.2,
  make: () =>
    act({
      total: 2.2,
      keys: [
        {
          t: 0,
          hips: [0, 0.86, 0],
          lean: 0.08,
          hands: { L: [0.26, 1.06, 0.24], R: [-0.26, 1.06, 0.24] },
          elbows: [0.65, -0.55, -0.52],
          feet: { L: [0.16, 0, 0], R: [-0.16, 0, 0] },
          heel: 0.04,
        },
        {
          t: 0.26,
          hips: [0, 1.03, 0],
          lean: 0.1,
          hands: { L: [0.28, 1.12, -0.06], R: [-0.28, 1.32, 0.34] },
          feet: { L: [0.16, 0.2, 0.24], R: [-0.16, 0.18, -0.24] },
          heel: 0.45,
        },
        {
          t: 0.52,
          hips: [0, 0.56, -0.02],
          lean: 0.24,
          hands: { L: [0.28, 0.72, -0.04], R: [-0.24, 0.94, 0.34] },
          feet: { L: [0.18, 0, 0.44], R: [-0.18, 0, -0.46] },
          heel: { L: 0.02, R: 0.72 },
        },
        {
          t: 0.94,
          hips: [0, 0.56, -0.02],
          lean: 0.24,
          hands: { L: [0.28, 0.72, -0.04], R: [-0.24, 0.94, 0.34] },
          feet: { L: [0.18, 0, 0.44], R: [-0.18, 0, -0.46] },
          heel: { L: 0.02, R: 0.72 },
        },
        {
          t: 1.24,
          hips: [0, 1.03, 0],
          lean: 0.1,
          hands: { L: [0.28, 1.32, 0.34], R: [-0.28, 1.12, -0.06] },
          feet: { L: [0.16, 0.18, -0.24], R: [-0.16, 0.2, 0.24] },
          heel: 0.45,
        },
        {
          t: 1.5,
          hips: [0, 0.56, -0.02],
          lean: 0.24,
          hands: { L: [0.24, 0.94, 0.34], R: [-0.28, 0.72, -0.04] },
          feet: { L: [0.18, 0, -0.46], R: [-0.18, 0, 0.44] },
          heel: { L: 0.72, R: 0.02 },
        },
        {
          t: 1.92,
          hips: [0, 0.56, -0.02],
          lean: 0.24,
          hands: { L: [0.24, 0.94, 0.34], R: [-0.28, 0.72, -0.04] },
          feet: { L: [0.18, 0, -0.46], R: [-0.18, 0, 0.44] },
          heel: { L: 0.72, R: 0.02 },
        },
      ],
      phases: [
        [0, 0],
        [0.24, 1],
        [0.52, 2],
        [1.18, 3],
      ],
      props: ({ eq }) => openFloor(eq),
    }),
};

export const COURT_TRACK_DRILLS: TrackDrills = {
  // Athletic deceleration & court closeouts (7)
  ath_racket_dec_reactive_split_stance_drop_switch: reactiveSplitDropSwitch,
  ath_racket_dec_mini_hurdle_single_leg_lateral_stick: wrap(
    2.2,
    JUMP_DRILLS.single_leg_lateral_mini_hurdle_hops,
  ),
  ath_racket_dec_net_closeout_stutter_brake: wrap(3.2, COURT_DRILLS.basketball_closeout_and_chop),
  basketball_closeout_to_defensive_slide: wrap(3.2, COURT_DRILLS.basketball_closeout_and_chop),
  basketball_high_hands_stutter_closeout_contest: wrap(
    3.2,
    COURT_DRILLS.basketball_closeout_and_chop,
  ),
  basketball_short_corner_fly_by_control_closeout: wrap(
    3.2,
    COURT_DRILLS.basketball_closeout_and_chop,
  ),
  volleyball_setter_base_to_net_release_footwork: wrap(
    3.2,
    COURT_DRILLS.basketball_closeout_and_chop,
  ),
  volleyball_libero_perimeter_read_chop_shuffle: wrap(
    3.2,
    COURT_DRILLS.basketball_closeout_and_chop,
  ),

  // Badminton (17)
  badminton_china_jump_forehand_round_line_hop: wrap(2.2, JUMP_DRILLS.lateral_skater_bound_stick),
  badminton_four_corner_shadow_footwork_circuit: wrap(4.6, CONE_DRILLS.cone_five_cone_star_touch),
  badminton_doubles_front_back_rotation_shuttle: wrap(
    4.2,
    CONE_DRILLS.cone_two_cone_backpedal_turn,
  ),
  badminton_sideline_chasse_dive_recovery_hop: wrap(4.6, CONE_DRILLS.cone_standard_t_drill),
  badminton_two_foot_vertical_block_jump_smash: wrap(
    2.2,
    JUMP_DRILLS.countermovement_vertical_jump,
  ),
  badminton_fast_feet_center_base_split_dots: wrap(3.0, DOT_DRILLS.five_dot_up_and_back),
  badminton_ladder_crossover_rear_court_retreat: wrap(
    1.8,
    LADDER_DRILLS.ladder_backward_one_in_run,
  ),
  badminton_forehand_front_corner_chasse_lunge: cornerLunge({ deep: true }),
  badminton_backhand_front_corner_thumb_lunge: cornerLunge({ left: true, deep: true }),
  badminton_round_the_head_scissor_jump_smash: overheadScissor({ hop: true }),
  badminton_forehand_rear_corner_scissor_clear: overheadScissor({ hop: true }),
  badminton_lefty_scissor_kick_jump_smash: overheadScissor({ left: true, hop: true }),
  badminton_split_step_flat_drive_defense_crouch: racquetStroke(false, true),
  badminton_smash_defense_low_dig_split_react: tripleThreatJab({ wideDig: true }),
  badminton_net_kill_pounce_split_burst: cornerLunge({ deep: false }),
  badminton_malaysian_step_backhand_rear_turn: overheadScissor({ left: true, hop: true }),
  badminton_deceptive_hold_flick_lunge_pause: cornerLunge({ deep: true, pause: true }),

  // Squash (15)
  squash_six_point_star_t_ghosting_intervals: wrap(4.6, CONE_DRILLS.cone_five_cone_star_touch),
  squash_front_wall_boast_diagonal_sprint_dig: wrap(4.6, CONE_DRILLS.cone_three_cone_l_drill),
  squash_lateral_t_shuffle_hip_drop_ghost: wrap(3.6, CONE_DRILLS.cone_mirror_lateral_shuffle),
  squash_figure_eight_court_sweep_ghosting: wrap(4.6, CONE_DRILLS.cone_wide_figure_8),
  squash_service_box_box_drill_ghosting: wrap(4.6, CONE_DRILLS.cone_four_cone_box_drill),
  squash_hurdle_lateral_t_rebound_hops: wrap(
    1.8,
    JUMP_DRILLS.lateral_mini_hurdle_continuous_rebound,
  ),
  squash_rapid_split_step_dot_mat_reactions: wrap(2.8, DOT_DRILLS.five_dot_rapid_split_switch),
  squash_t_zone_front_forehand_ghosting_lunge: cornerLunge({ deep: true }),
  squash_t_zone_front_backhand_ghosting_lunge: cornerLunge({ left: true, deep: true }),
  squash_back_corner_glass_dig_rotational_lunge: racquetStroke(true, true),
  squash_open_stance_forehand_rail_drive_ghost: racquetStroke(false, false),
  squash_closed_stance_backhand_length_drive: racquetStroke(true, false),
  squash_volley_hunt_high_t_intercept_hop: overheadScissor({ hop: true }),
  squash_lob_retreat_back_corner_overhead_boast: overheadScissor({ left: true, hop: true }),
  squash_split_step_nick_pickup_explosive_lunge: cornerLunge({ deep: true }),

  // Basketball (15)
  basketball_jab_step_first_step_burst: wrap(4.2, CONE_DRILLS.cone_pro_agility_5_10_5),
  basketball_two_foot_dunk_approach: wrap(2.6, JUMP_DRILLS.broad_jump_to_vertical_jump),
  basketball_single_leg_layup_takeoff: courtTakeoffPop('L'),
  basketball_court_line_touch_shuttle: wrap(4.4, CONE_DRILLS.cone_suicides_line_shuttle),
  basketball_power_mikan_two_foot_rim_rebounds: wrap(
    1.8,
    JUMP_DRILLS.lateral_mini_hurdle_continuous_rebound,
  ),
  basketball_pro_hop_two_foot_paint_split_land: wrap(2.6, COURT_DRILLS.basketball_jump_stop_pivot),
  basketball_spin_move_180_gather_jump_stop: wrap(2.2, JUMP_DRILLS.rotational_180_jump),
  basketball_ladder_quick_chop_perimeter_feet: wrap(
    1.8,
    LADDER_DRILLS.ladder_lateral_in_in_out_out,
  ),
  basketball_second_jump_pogo_tip_out_conditioning: wrap(
    1.8,
    JUMP_DRILLS.basketball_rebound_tip_jumps,
  ),
  basketball_outlet_chest_pass_stride_drive: wrap(
    2.3,
    wallThrowLeft(THROW_DRILLS.med_ball_chest_pass, 1.0),
  ),
  basketball_defensive_slide_to_drop_step_hip_turn: wrap(
    4.0,
    CONE_DRILLS.cone_backpedal_hip_flip_left_right,
  ),
  basketball_box_out_forearm_contact_hip_seal: tripleThreatJab({ wideDig: true }),
  basketball_triple_threat_cross_jab_rip_through: tripleThreatJab(),
  basketball_left_pivot_step_back_separation_jab: tripleThreatJab({ left: true }),
  basketball_med_ball_triple_threat_rip_sweep: tripleThreatJab({ medBall: true }),
  basketball_mikan_alternating_inside_foot_finishes: courtTakeoffPop('L', true),

  // Volleyball (12)
  volleyball_split_step_platform_shuffle: wrap(2.6, DOT_DRILLS.reactive_mirror_footwork_chop),
  volleyball_back_row_pipe_attack_leap: wrap(2.6, JUMP_DRILLS.volleyball_three_step_approach_jump),
  volleyball_middle_quick_one_tempo_hop_jump: wrap(2.0, JUMP_DRILLS.volleyball_block_jump_rebounds),
  volleyball_seam_block_shuffle_eye_work_hops: wrap(
    3.2,
    COURT_DRILLS.volleyball_lateral_shuffle_to_block,
  ),
  volleyball_broad_jump_to_vertical_block_conversion: wrap(
    2.6,
    JUMP_DRILLS.broad_jump_to_vertical_jump,
  ),
  volleyball_left_side_goof_foot_slide_approach: courtTakeoffPop('R'),
  volleyball_slide_attack_single_leg_broad_leap: courtTakeoffPop('L'),
  volleyball_pancake_flat_hand_extension_lunge: cornerLunge({ pancake: true }),
  volleyball_jump_float_serve_compact_hop_strike: overheadScissor({ hop: true, floatStop: true }),
  volleyball_topspin_jump_serve_broad_approach: overheadScissor({ left: true, hop: true }),
  volleyball_bow_and_arrow_draw_scapular_cuff_decel: {
    seconds: 3.4,
    make: () =>
      act({
        total: 3.4,
        keys: [
          {
            t: 0,
            hips: [0, 0.87, 0],
            lean: 0.02,
            yaw: -1.1,
            hands: { L: [-0.2, 1.32, 0.62], R: [-0.22, 1.32, 0.48] },
            elbows: { L: [0.35, -0.85, -0.3], R: [-0.3, 0.35, -0.88] },
            feet: { L: [0.08, 0, 0.22], R: [-0.08, 0, -0.22] },
          },
          {
            t: 1.0,
            hips: [0, 0.87, 0],
            yaw: -1.12,
            hands: { L: [-0.2, 1.32, 0.64], R: [-0.22, 1.38, 0.02] },
            feet: { L: [0.08, 0, 0.22], R: [-0.08, 0, -0.22] },
          },
          {
            t: 2.0,
            hips: [0, 0.87, 0],
            yaw: -1.12,
            hands: { L: [-0.2, 1.32, 0.64], R: [-0.22, 1.38, 0.02] },
            feet: { L: [0.08, 0, 0.22], R: [-0.08, 0, -0.22] },
          },
        ],
        phases: [
          [0, 0],
          [0.65, 1],
          [1.15, 2],
          [2.15, 3],
        ],
        props: ({ eq }) => openFloor(eq),
        finish: (pose, { eq }) => {
          pose.headForward = new THREE.Vector3(0, 0.02, 1);
          mountHeldEquipment(eq, pose, 'band_mid', {
            bandAnchor: new THREE.Vector3(-0.22, 1.32, 1.05),
          });
        },
      }),
  },

  // Handball, Netball & Racquet Pre-Match (7)
  handball_three_step_backcourt_jump_shot_takeoff: courtTakeoffPop('L'),
  handball_wing_corner_high_hang_angle_leap: courtTakeoffPop('L'),
  handball_one_two_body_feint_crossover_drive: tripleThreatJab(),
  netball_single_leg_hurdle_hop_and_stick_acl: wrap(
    2.2,
    JUMP_DRILLS.single_leg_lateral_mini_hurdle_hops,
  ),
  netball_preliminary_double_dodge_lead_sprint: {
    seconds: 2.2,
    make: () =>
      act({
        total: 2.2,
        keys: [
          {
            t: 0,
            hips: [-0.34, 0.72, 0],
            lean: 0.28,
            side: -0.1,
            arms: [0.6, 1.2, 0.2],
            feet: { L: [-0.14, 0, 0.06], R: [-0.54, 0, -0.06] },
          },
          {
            t: 0.55,
            hips: [0.34, 0.72, 0],
            lean: 0.28,
            side: 0.1,
            arms: [0.6, 1.2, 0.2],
            feet: { L: [0.54, 0, -0.06], R: [0.14, 0, 0.06] },
          },
          {
            t: 1.1,
            hips: [-0.34, 0.72, 0],
            lean: 0.28,
            side: -0.1,
            feet: { L: [-0.14, 0, 0.06], R: [-0.54, 0, -0.06] },
          },
          {
            t: 1.65,
            hips: [0.22, 0.82, 0.32],
            lean: 0.2,
            arms: [0.55, 1.15, 0.32],
            feet: { L: [0.34, 0.14, 0.42], R: [0.04, 0, 0.14] },
          },
        ],
        phases: [
          [0, 0],
          [0.52, 1],
          [1.08, 2],
          [1.56, 3],
        ],
        props: ({ eq }) => {
          showTurfTrack(eq, { showLane: false, showGrid: true });
          placeAgilityCones(eq, [
            [-0.78, 0.06],
            [0.78, 0.06],
          ]);
        },
      }),
  },
  netball_outside_foot_plant_roll_dodge_turn: tripleThreatJab({ left: true }),
  racquet_prematch_serve_trophy_overhead_arc_warmup: overheadScissor({ hop: false }),
};
