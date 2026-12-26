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
import { BOX_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/boxDrills';
import { COMBAT_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/combatDrills';
import { CONE_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/coneDrills';
import { COURT_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/courtDrills';
import { JUMP_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/jumpDrills';
import { LADDER_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/ladderDrills';
import {
  hold,
  openFloor,
  withDowel,
  type TrackDrill,
  type TrackDrills,
} from '@/reboot/workout/studio3d/animations/builders/athletic/track/scene';

/** Slideboard, speed skating, off-ice hockey, dryland swimming EVF, archery, golf, snow, trail & dance cardio. */

const wrap = (seconds: number, make: () => ExerciseEvaluator): TrackDrill => ({ seconds, make });

// ---------------------------------------------------------------------------
// Slideboard & speed skating (using dedicated slideBoard prop!)
// ---------------------------------------------------------------------------

const slideBoardGlide = (
  o: {
    aeroTuck?: boolean;
    fast?: boolean;
    board?: boolean;
    skateV2?: boolean;
  } = {},
): TrackDrill => {
  const { aeroTuck = false, fast = false, board = true, skateV2 = false } = o;
  const total = fast ? 1.7 : 2.2;
  const half = total / 2;
  const span = 0.56;
  const tuckArms = (x: number): Key['hands'] => ({
    L: [x + 0.12, 0.72, -0.26],
    R: [x - 0.12, 0.72, -0.26],
  });
  const sweepArms = (x: number, s: 1 | -1): Key['hands'] => ({
    L: [x + 0.24 - s * 0.18, 0.88 - s * 0.08, 0.18 - s * 0.3],
    R: [x - 0.24 - s * 0.18, 0.88 + s * 0.08, 0.18 + s * 0.3],
  });
  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys: [
          {
            t: 0,
            hips: [span, 0.66, 0],
            lean: skateV2 ? 0.52 : 0.72,
            side: -0.1,
            yaw: 0.12,
            hands: aeroTuck ? tuckArms(span) : sweepArms(span, 1),
            elbows: aeroTuck ? [0.85, 0.3, -0.4] : [0.7, -0.35, -0.6],
            feet: { L: [span + 0.14, 0, 0.04], R: [span - 0.32, 0.05, -0.28] },
          },
          {
            t: half * 0.5,
            hips: [0, 0.71, 0],
            lean: skateV2 ? 0.48 : 0.68,
            side: 0,
            yaw: 0,
            hands: aeroTuck ? tuckArms(0) : sweepArms(0, 1),
            feet: { L: [0.16, 0, 0.04], R: [-0.16, 0, 0.04] },
          },
          {
            t: half,
            hips: [-span, 0.66, 0],
            lean: skateV2 ? 0.52 : 0.72,
            side: 0.1,
            yaw: -0.12,
            hands: aeroTuck ? tuckArms(-span) : sweepArms(-span, -1),
            feet: { L: [-span + 0.32, 0.05, -0.28], R: [-span - 0.14, 0, 0.04] },
          },
          {
            t: half * 1.5,
            hips: [0, 0.71, 0],
            lean: skateV2 ? 0.48 : 0.68,
            side: 0,
            yaw: 0,
            hands: aeroTuck ? tuckArms(0) : sweepArms(0, -1),
            feet: { L: [0.16, 0, 0.04], R: [-0.16, 0, 0.04] },
          },
        ],
        phases: [
          [0, 0],
          [total * 0.25, 1],
          [total * 0.5, 2],
          [total * 0.75, 3],
        ],
        props: ({ eq }) => {
          openFloor(eq);
          if (board) eq.use('slideBoard').root.position.set(0, 0, 0);
          else
            placeAgilityCones(eq, [
              [-0.9, 0.04],
              [0.9, 0.04],
            ]);
        },
      }),
  };
};

// ---------------------------------------------------------------------------
// Off-ice hockey slapshot / wrist shot & golf swings
// ---------------------------------------------------------------------------

const stickSwing = (
  o: {
    left?: boolean;
    band?: boolean;
    golf?: boolean;
  } = {},
): TrackDrill => {
  const { left = false, band = false, golf = false } = o;
  const total = 2.2;
  const baseY = golf ? 0.8 : 0.76;
  const raw: Key[] = [
    {
      t: 0,
      hips: [-0.08, baseY, -0.04],
      lean: golf ? 0.38 : 0.28,
      yaw: -0.66,
      hands: { L: [-0.1, baseY + 0.34, 0.42], R: [-0.38, baseY + 0.22, 0.4] },
      elbows: [0.8, -0.5, -0.15],
      feet: { L: [0.24, 0, 0.08], R: [-0.24, 0, -0.06] },
    },
    {
      t: 0.56,
      hips: [0, baseY - 0.04, 0],
      lean: golf ? 0.42 : 0.34,
      yaw: 0,
      hands: { L: [0.12, baseY + 0.08, 0.48], R: [-0.16, baseY, 0.48] },
      feet: { L: [0.24, 0, 0.08], R: [-0.24, 0, -0.06] },
    },
    {
      t: 1.15,
      hips: [0.08, baseY + 0.04, 0.04],
      lean: 0.22,
      yaw: 0.66,
      hands: { L: [0.38, baseY + 0.38, 0.5], R: [0.06, baseY + 0.4, 0.5] },
      elbows: [0.45, -0.88, -0.18],
      feet: { L: [0.24, 0, 0.08], R: [-0.24, 0, -0.06] },
      heel: { L: 0.02, R: 0.48 },
    },
    {
      t: 1.56,
      hips: [0.08, baseY + 0.04, 0.04],
      lean: 0.22,
      yaw: 0.66,
      hands: { L: [0.38, baseY + 0.38, 0.5], R: [0.06, baseY + 0.4, 0.5] },
      elbows: [0.45, -0.88, -0.18],
      feet: { L: [0.24, 0, 0.08], R: [-0.24, 0, -0.06] },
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
          [0.98, 2],
          [1.56, 3],
        ],
        props: ({ eq }) => openFloor(eq),
        finish: (pose, { eq }) => {
          if (band) {
            mountHeldEquipment(eq, pose, 'band_mid', {
              bandAnchor: new THREE.Vector3(left ? 1.15 : -1.15, 0.85, 0.28),
            });
          } else {
            withDowel(pose, { eq });
          }
        },
      }),
  };
};

// ---------------------------------------------------------------------------
// Dryland EVF swimming & Nordic diagonal poling
// ---------------------------------------------------------------------------

const swimEvf = (
  o: {
    bilateral?: boolean;
    highAnchor?: boolean;
    bodyRoll?: boolean;
    fast?: boolean;
    band?: boolean;
    backstroke?: boolean;
  } = {},
): TrackDrill => {
  const {
    bilateral = false,
    highAnchor = false,
    bodyRoll = false,
    fast = false,
    band = true,
    backstroke = false,
  } = o;
  const total = fast ? 1.5 : 2.2;
  const half = total / 2;
  const anchorY = highAnchor ? 1.48 : 0.96;
  const anchorZ = highAnchor ? 1.38 : 1.06;
  const lean = backstroke ? 0.52 : 1.02;
  const yEntry = backstroke ? 1.38 : 0.88;
  const yCatch = backstroke ? 1.02 : 0.68;
  const yFinish = backstroke ? 0.78 : 0.82;
  const zEntry = 0.56;
  const zCatch = 0.24;
  const zFinish = -0.14;
  const handX = highAnchor ? 0.32 : 0.24;
  const sideL = (y: number, z: number, x = handX): V3 => [x, y, z];
  const sideR = (y: number, z: number, x = handX): V3 => [-x, y, z];

  const keys: Key[] = bilateral
    ? [
        {
          t: 0,
          hips: [0, 0.8, -0.16],
          lean,
          hands: { L: sideL(yEntry, zEntry, 0.22), R: sideR(yEntry, zEntry, 0.22) },
          elbows: [0.76, 0.58, -0.25],
          feet: [0.2, 0, -0.12],
        },
        {
          t: total * 0.28,
          hips: [0, 0.79, -0.16],
          lean: lean + 0.06,
          hands: { L: sideL(yCatch, zCatch, 0.26), R: sideR(yCatch, zCatch, 0.26) },
          feet: [0.2, 0, -0.12],
        },
        {
          t: total * 0.56,
          hips: [0, 0.81, -0.16],
          lean: lean - 0.06,
          hands: { L: sideL(yFinish, zFinish, 0.24), R: sideR(yFinish, zFinish, 0.24) },
          feet: [0.2, 0, -0.12],
        },
        {
          t: total * 0.78,
          hips: [0, 0.8, -0.16],
          lean,
          hands: {
            L: sideL(yEntry - 0.04, zCatch + 0.14, 0.34),
            R: sideR(yEntry - 0.04, zCatch + 0.14, 0.34),
          },
          feet: [0.2, 0, -0.12],
        },
      ]
    : [
        {
          t: 0,
          hips: [0, 0.8, -0.16],
          lean,
          side: bodyRoll ? 0.16 : 0,
          hands: { L: sideL(yEntry, zEntry), R: sideR(yFinish, zFinish) },
          elbows: [0.76, 0.58, -0.25],
          feet: [0.2, 0, -0.12],
        },
        {
          t: half * 0.5,
          hips: [0, 0.8, -0.16],
          lean,
          side: 0,
          hands: { L: sideL(yCatch, zCatch), R: sideR(yEntry - 0.04, zCatch + 0.12, 0.34) },
          feet: [0.2, 0, -0.12],
        },
        {
          t: half,
          hips: [0, 0.8, -0.16],
          lean,
          side: bodyRoll ? -0.16 : 0,
          hands: { L: sideL(yFinish, zFinish), R: sideR(yEntry, zEntry) },
          feet: [0.2, 0, -0.12],
        },
        {
          t: half * 1.5,
          hips: [0, 0.8, -0.16],
          lean,
          side: 0,
          hands: { L: sideL(yEntry - 0.04, zCatch + 0.12, 0.34), R: sideR(yCatch, zCatch) },
          feet: [0.2, 0, -0.12],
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
          [total * 0.25, 1],
          [total * 0.5, 2],
          [total * 0.75, 3],
        ],
        props: ({ eq }) => openFloor(eq),
        finish: (pose, { eq }) => {
          pose.handPostureL = 'flat';
          pose.handPostureR = 'flat';
          if (band) {
            mountHeldEquipment(eq, pose, highAnchor ? 'band_high' : 'band_mid', {
              bandAnchor: new THREE.Vector3(0, anchorY, anchorZ),
            });
          }
        },
      }),
  };
};

// ---------------------------------------------------------------------------
// Archery band draw & scapular retraction
// ---------------------------------------------------------------------------

const archeryDraw = (
  o: {
    equip: 'band_hands' | 'band_mid' | 'band_high';
    highStart?: boolean;
  } = { equip: 'band_hands' },
): TrackDrill => {
  const { equip, highStart = false } = o;
  const total = 3.2;
  const startY = highStart ? 1.54 : 1.32;
  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys: [
          {
            t: 0,
            hips: [0, 0.87, 0],
            lean: 0,
            yaw: -1.14,
            hands: { L: [-0.22, startY, 0.64], R: [-0.22, startY, 0.48] },
            elbows: { L: [0.35, -0.88, -0.3], R: [-0.25, 0.35, -0.9] },
            feet: { L: [0.06, 0, 0.22], R: [-0.06, 0, -0.22] },
          },
          {
            t: 1.2,
            hips: [0, 0.87, 0],
            yaw: -1.14,
            hands: { L: [-0.22, 1.32, 0.64], R: [-0.2, 1.36, 0.02] },
            feet: { L: [0.06, 0, 0.22], R: [-0.06, 0, -0.22] },
          },
          {
            t: 2.1,
            hips: [0, 0.87, 0],
            yaw: -1.14,
            hands: { L: [-0.22, 1.32, 0.64], R: [-0.2, 1.36, 0.02] },
            feet: { L: [0.06, 0, 0.22], R: [-0.06, 0, -0.22] },
          },
        ],
        phases: [
          [0, 0],
          [0.5, 1],
          [1.1, 2],
          [2.05, 3],
        ],
        props: ({ eq }) => openFloor(eq),
        finish: (pose, { eq }) => {
          pose.headForward = new THREE.Vector3(-0.1, 0.02, 0.99).normalize();
          mountHeldEquipment(eq, pose, equip, {
            bandAnchor: new THREE.Vector3(-0.22, highStart ? 1.62 : 1.32, 1.06),
          });
        },
      }),
  };
};

/** Explosive off-ice hockey / swim block start burst. */
const offIceStart = (rightLead = false): TrackDrill => {
  const total = 2.4;
  const raw: Key[] = [
    {
      t: 0,
      hips: [0, 0.68, -0.28],
      lean: 0.95,
      hands: { L: [0.24, 0.84, 0.16], R: [-0.24, 0.72, -0.24] },
      elbows: [0.65, -0.5, -0.55],
      feet: { L: [0.16, 0, -0.1], R: [-0.16, 0, -0.46] },
      heel: { L: 0.2, R: 0.55 },
    },
    {
      t: 0.75,
      hips: [0, 0.8, 0.12],
      lean: 0.56,
      hands: { L: [0.24, 0.92, -0.14], R: [-0.24, 1.24, 0.56] },
      feet: { L: [0.16, 0, -0.1], R: [-0.16, 0.18, 0.34] },
      heel: { L: 0.6, R: 0.1 },
    },
    {
      t: 1.32,
      hips: [0, 0.84, 0.36],
      lean: 0.42,
      hands: { L: [0.24, 1.22, 0.66], R: [-0.24, 0.92, 0.06] },
      feet: { L: [0.16, 0.14, 0.48], R: [-0.16, 0, 0.32] },
    },
  ];
  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys: rightLead ? mirrored(raw) : raw,
        phases: [
          [0, 0],
          [0.45, 1],
          [0.88, 2],
          [1.45, 3],
        ],
        props: ({ eq }) => showTurfTrack(eq, { showLane: true, showGrid: false }),
      }),
  };
};

export const WINTER_WATER_DRILLS: TrackDrills = {
  // Slideboard & speed skating (7)
  slideboard_short_track_tempo_glides: slideBoardGlide({ board: true }),
  slideboard_long_track_aero_tuck_strides: slideBoardGlide({ board: true, aeroTuck: true }),
  slideboard_arm_sweep_sprint_intervals: slideBoardGlide({ board: true, fast: true }),
  slideboard_isometric_90_deg_tuck_freeze: hold(
    {
      hips: [0.28, 0.64, 0],
      lean: 0.76,
      side: -0.08,
      hands: { L: [0.4, 0.7, -0.26], R: [0.16, 0.7, -0.26] },
      elbows: [0.85, 0.3, -0.4],
      feet: { L: [0.42, 0, 0.04], R: [-0.04, 0.04, -0.28] },
    },
    {
      props: ({ eq }) => {
        openFloor(eq);
        eq.use('slideBoard').root.position.set(0, 0, 0);
      },
    },
  ),
  off_ice_speed_skater_dry_imitation_swings: slideBoardGlide({ board: false, aeroTuck: true }),
  off_ice_short_track_corner_lean_tuck_hold: hold(
    {
      hips: [0.26, 0.64, 0],
      lean: 0.74,
      side: -0.14,
      hands: { L: [0.38, 0.7, -0.26], R: [0.14, 0.7, -0.26] },
      elbows: [0.85, 0.3, -0.4],
      feet: { L: [0.4, 0, 0.04], R: [-0.06, 0.04, -0.28] },
    },
    {
      props: ({ eq }) => {
        openFloor(eq);
        placeAgilityCones(eq, [
          [-0.86, 0.04],
          [0.86, 0.04],
        ]);
      },
    },
  ),
  speed_skater_low_tuck_bounds: wrap(2.2, JUMP_DRILLS.continuous_lateral_skater_bounds),

  // Off-ice hockey & goalie (14)
  off_ice_hockey_ladder_underpush_crossovers: wrap(1.8, LADDER_DRILLS.ladder_crossover_carioca),
  off_ice_hockey_stick_in_hand_skate_bounds: wrap(2.2, JUMP_DRILLS.hockey_lateral_push_off_glide),
  off_ice_hockey_triple_extension_skate_bound: wrap(2.2, JUMP_DRILLS.diagonal_45_skater_bound),
  off_ice_mohawk_180_rotational_edge_switch: wrap(2.2, JUMP_DRILLS.rotational_180_jump),
  hockey_goalie_crease_t_push_lateral_shuffle: wrap(3.6, CONE_DRILLS.cone_mirror_lateral_shuffle),
  hockey_goalie_butterfly_drop_sprawl_recovery: wrap(2.7, COMBAT_DRILLS.mma_sprawl_to_stance),
  off_ice_hockey_left_over_right_blue_line_start: offIceStart(true),
  off_ice_hockey_right_over_left_breakout_start: offIceStart(false),
  off_ice_defenseman_backpedal_to_mohawk_pivot_r: wrap(
    4.0,
    CONE_DRILLS.cone_backpedal_hip_flip_left_right,
  ),
  off_ice_defenseman_backpedal_to_mohawk_pivot_l: wrap(
    4.0,
    CONE_DRILLS.cone_backpedal_hip_flip_left_right,
  ),
  off_ice_gap_control_backpedal_closeout_chop: wrap(3.2, COURT_DRILLS.basketball_closeout_and_chop),
  off_ice_hockey_right_handed_slapshot_drive: stickSwing(),
  off_ice_hockey_left_handed_slapshot_drive: stickSwing({ left: true }),
  off_ice_hockey_banded_wrist_shot_snap_release: stickSwing({ band: true }),

  // Dryland swimming EVF & starts (14)
  dryland_evf_high_elbow_alternating_band_lat_pull: swimEvf(),
  dryland_evf_high_elbow_bilateral_band_lat_pull: swimEvf({ bilateral: true }),
  dryland_evf_high_anchor_freestyle_lat_sweep: swimEvf({ highAnchor: true }),
  dryland_evf_high_anchor_butterfly_lat_sweep: swimEvf({ bilateral: true, highAnchor: true }),
  dryland_evf_catch_phase_isometric_lat_hold: hold(
    {
      hips: [0, 0.8, -0.16],
      lean: 1.04,
      hands: { L: [0.24, 0.72, 0.34], R: [-0.24, 0.72, 0.34] },
      elbows: [0.76, 0.6, -0.24],
      feet: [0.2, 0, -0.12],
    },
    {
      finish: (pose, { eq }) => {
        pose.handPostureL = 'flat';
        pose.handPostureR = 'flat';
        mountHeldEquipment(eq, pose, 'band_mid', { bandAnchor: new THREE.Vector3(0, 0.96, 1.06) });
      },
    },
  ),
  dryland_evf_body_roll_rotational_band_lat_pull: swimEvf({ bodyRoll: true }),
  swim_freestyle_evf_high_elbow_tempo_band: swimEvf({ bodyRoll: true }),
  swim_freestyle_sprint_50m_cadence_band_pull: swimEvf({ fast: true, bodyRoll: true }),
  swim_butterfly_double_arm_evf_keyhole_band: swimEvf({ bilateral: true }),
  swim_backstroke_body_roll_alternating_cord: swimEvf({ backstroke: true, bodyRoll: true }),
  swim_premeet_high_elbow_catch_dryland_flow: swimEvf({ bodyRoll: true, band: false }),
  swim_flip_turn_rapid_knee_tuck_snap_jumps: wrap(2.0, JUMP_DRILLS.continuous_tuck_jump),
  swim_wall_push_off_horizontal_streamline_bound: wrap(
    2.6,
    JUMP_DRILLS.swimming_streamline_block_start,
  ),
  swim_track_start_rear_foot_drive_explosion: wrap(
    2.6,
    JUMP_DRILLS.swimming_streamline_block_start,
  ),

  // Archery & shoulder band draw (5)
  archery_band_right_rhomboid_bow_draw_pull: archeryDraw({ equip: 'band_hands' }),
  archery_full_anchor_right_lower_trap_hold: hold(
    {
      hips: [0, 0.87, 0],
      lean: 0,
      yaw: -1.14,
      hands: { L: [-0.22, 1.32, 0.64], R: [-0.2, 1.36, 0.02] },
      elbows: { L: [0.35, -0.88, -0.3], R: [-0.25, 0.35, -0.9] },
      feet: { L: [0.06, 0, 0.22], R: [-0.06, 0, -0.22] },
    },
    {
      finish: (pose, { eq }) => {
        pose.headForward = new THREE.Vector3(-0.1, 0.02, 0.99).normalize();
        mountHeldEquipment(eq, pose, 'band_hands');
      },
    },
  ),
  archery_anchored_wall_band_right_scapular_draw: archeryDraw({ equip: 'band_mid' }),
  archery_high_anchor_band_right_lower_trap_draw: archeryDraw({
    equip: 'band_high',
    highStart: true,
  }),
  band_distract_shoulder_cross_body_scapular_draw_glide: archeryDraw({ equip: 'band_mid' }),

  // Golf (3)
  golf_xfactor_pelvis_thorax_separation: stickSwing({ golf: true }),
  golf_overspeed_stick_swings: stickSwing({ golf: true }),
  golf_banded_downswing_acceleration: stickSwing({ golf: true, band: true }),

  // Nordic ski, winter alpine, snowboard & trail (8)
  nordic_xc_classic_diagonal_stride_band_pull: swimEvf({ bodyRoll: false }),
  nordic_xc_v2_one_skate_flat_tempo_glides: slideBoardGlide({ board: false, skateV2: true }),
  mogul_trough_to_crest_hurdle_lateral_rebounds: wrap(
    1.8,
    JUMP_DRILLS.lateral_mini_hurdle_continuous_rebound,
  ),
  slalom_flush_gate_agility_ladder_ski_hops: wrap(1.8, LADDER_DRILLS.ladder_lateral_ski_hops),
  freeride_chute_drop_stick_and_stabilize_hop: wrap(3.2, BOX_DRILLS.depth_drop_altitude_landing),
  snowboard_frontside_backside_180_switch_pops: wrap(2.2, JUMP_DRILLS.rotational_180_jump),
  trail_running_technical_talus_rock_hop_weave: wrap(1.8, LADDER_DRILLS.ladder_two_feet_run),
  trail_downhill_quad_braking_quick_cadence_steps: wrap(1.6, LADDER_DRILLS.ladder_one_foot_run),

  // Dance cardio & step aerobics (7)
  dance_cardio_four_corner_jazz_box_step: wrap(4.2, CONE_DRILLS.cone_four_cone_box_drill),
  dance_cardio_cha_cha_lateral_chasse_shuffle: wrap(1.8, LADDER_DRILLS.ladder_forward_icky_shuffle),
  dance_cardio_wide_v_step_out_out_in_in_pump: wrap(
    1.8,
    LADDER_DRILLS.ladder_lateral_in_in_out_out,
  ),
  dance_cardio_1920s_charleston_kick_tap_swing: wrap(1.8, LADDER_DRILLS.ladder_hopscotch),
  step_aerobics_over_the_top_lateral_step_over: wrap(
    1.8,
    JUMP_DRILLS.lateral_mini_hurdle_double_hops,
  ),
  step_aerobics_straddle_down_straddle_up_rhythm: wrap(
    1.8,
    LADDER_DRILLS.ladder_lateral_in_in_out_out,
  ),
  step_aerobics_power_propulsion_box_rebound: wrap(2.8, BOX_DRILLS.rebound_box_jump_touch_and_go),
};
