import * as THREE from 'three';
import {
  makeStandingBase,
  positionBattleRopes,
  positionSkiErgCables,
  updateLinePoints,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  makeStraightPlankPose,
  mountHeldEquipment,
  placeAgilityCones,
  placeMiniHurdles,
  showTurfTrack,
  transformPoseWorld,
  type HeldEquipKind,
} from '@/reboot/workout/studio3d/animations/builders/common';
import { CONE_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/coneDrills';
import { DOT_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/dotDrills';
import { JUMP_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/jumpDrills';
import { BOX_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/boxDrills';
import { SPRINT_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/sprintDrills';
import {
  BATTLE_ROPE_DRILLS,
  JUMP_ROPE_DRILLS,
} from '@/reboot/workout/studio3d/animations/builders/athletic/ropeDrills';
import { BURPEE_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/burpeeDrills';
import { SLED_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/sledDrills';
import { ERG_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/ergDrills';
import { LIFT_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/liftDrills';
import { THROW_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/throwDrills';
import { COURT_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/courtDrills';
import { LADDER_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/ladderDrills';

export type SpatialAthleticKind =
  // Agility Ladder patterns (with 3D agilityLadder + turfTrack)
  | 'ladder_1_in'
  | 'ladder_2_in'
  | 'ladder_icky_shuffle'
  | 'ladder_in_in_out_out'
  | 'ladder_lateral_high_knees'
  | 'ladder_hopscotch'
  | 'ladder_ski_hops'
  | 'ladder_crossover'
  | 'ladder_single_leg_hop'
  | 'ladder_backward_run'
  // Cone Courses (with 3D agilityCones + turfTrack grid + real translation & yaw rotation!)
  | 'cone_pro_shuttle'
  | 'cone_t_drill'
  | 'cone_box_drill'
  | 'cone_slalom_weave'
  | 'cone_figure_8'
  | 'cone_l_drill'
  | 'cone_star_touch'
  | 'cone_backpedal_sprint'
  | 'cone_defensive_slide'
  | 'cone_curved_sprint'
  // Mini-Hurdle & Plyometric Jumps / Bounds (parabolic flight arcs + hurdles/box/grid!)
  | 'hurdle_linear_hops'
  | 'hurdle_lateral_hops'
  | 'hurdle_single_leg'
  | 'hurdle_wicket_run'
  | 'plyo_vertical_jump'
  | 'plyo_tuck_jump'
  | 'plyo_broad_jump'
  | 'plyo_skater_bound'
  | 'plyo_box_jump'
  | 'plyo_depth_jump'
  | 'plyo_split_jump'
  | 'plyo_pogo_hops'
  | 'plyo_180_jump'
  | 'plyo_star_jump'
  | 'plyo_med_ball_slam'
  | 'plyo_med_ball_rotational'
  | 'plyo_med_ball_chest_pass'
  // 5-Dot & Reaction Footwork (with 3D dotMat)
  | 'dot_five_pattern'
  | 'dot_compass_hops'
  | 'dot_split_step_react'
  | 'dot_single_leg_hops'
  // Track Sprinting & Running Mechanics (scrolling turfTrack!)
  | 'sprint_a_skip'
  | 'sprint_b_skip'
  | 'sprint_high_knees'
  | 'sprint_butt_kicks'
  | 'sprint_wall_drive'
  | 'sprint_bounding'
  | 'sprint_carioca'
  | 'sprint_straight_leg_scissors'
  // Sport-Specific Drills
  | 'sport_boxing_footwork'
  | 'sport_boxing_slip_roll'
  | 'sport_mma_sprawl'
  | 'sport_wrestling_shot'
  | 'sport_bjj_shrimp'
  | 'sport_tennis_split_step'
  | 'sport_basketball_closeout'
  | 'sport_golf_baseball_swing'
  | 'sport_swim_dryland_pull'
  // Conditioning Ergs, Ropes, Sleds, Olympic Ballistics & HIIT
  | 'olympic_pull_clean'
  | 'olympic_snatch'
  | 'olympic_thruster'
  | 'sled_push_turf'
  | 'sled_reverse_drag_turf'
  | 'sled_lateral_drag_turf'
  | 'battle_ropes_variant'
  | 'jump_rope_variant'
  | 'burpee_variant'
  | 'mountain_climber_variant'
  | 'erg_treadmill'
  | 'erg_bike'
  | 'erg_air_bike'
  | 'erg_rower'
  | 'erg_ski';

export type SpatialAthleticSpec = {
  kind: SpatialAthleticKind | (string & {});
  equip?: HeldEquipKind;
  /** Intensity / travel span multiplier (0.7..1.25) */
  span?: number;
  /** Jump height multiplier */
  jumpHeight?: number;
  /** Single-leg mode where applicable */
  singleLeg?: boolean;
  /** Lateral orientation toggle */
  lateral?: boolean;
  /** Rope/wave pattern variant index (0..3) */
  variant?: number;
};

/** Smoothly samples a closed loop of [x, z] waypoints with smooth tangent yaw. */
function sampleClosedWaypoints(
  waypoints: readonly (readonly [number, number])[],
  cycle01: number,
): { x: number; z: number; yaw: number; speed01: number } {
  const n = waypoints.length;
  const scaled = (((cycle01 % 1) + 1) % 1) * n;
  const idx = Math.floor(scaled) % n;
  const next = (idx + 1) % n;
  const localT = scaled - Math.floor(scaled);
  const s = localT * localT * (3 - 2 * localT);
  const [x0, z0] = waypoints[idx];
  const [x1, z1] = waypoints[next];
  const x = x0 + (x1 - x0) * s;
  const z = z0 + (z1 - z0) * s;

  // Smooth heading yaw using central finite difference along the path
  const eps = 0.015;
  const aheadScaled = ((((cycle01 + eps) % 1) + 1) % 1) * n;
  const aIdx = Math.floor(aheadScaled) % n;
  const aNext = (aIdx + 1) % n;
  const aT = aheadScaled - Math.floor(aheadScaled);
  const aS = aT * aT * (3 - 2 * aT);
  const ax = waypoints[aIdx][0] + (waypoints[aNext][0] - waypoints[aIdx][0]) * aS;
  const az = waypoints[aIdx][1] + (waypoints[aNext][1] - waypoints[aIdx][1]) * aS;
  const dx = ax - x;
  const dz = az - z;
  const yaw = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : 0;
  return { x, z, yaw, speed01: Math.sin(localT * Math.PI) };
}

/** Builds an athletic running/shuffling stride pose at origin, ready for world transform. */
function makeStridePose(phaseRad: number, crouch = 0.08, armPump = 0.24, highKnee = 0.14) {
  const s = Math.sin(phaseRad);
  const c = Math.cos(phaseRad);
  const liftL = Math.max(0, c) * highKnee;
  const liftR = Math.max(0, -c) * highKnee;
  const pose = makeStandingBase(0.86 - crouch + Math.abs(s) * 0.025, 0.16 + crouch * 0.8, 0.16);
  pose.footL.set(0.15, 0.004 + liftL, s * 0.34);
  pose.footR.set(-0.15, 0.004 + liftR, -s * 0.34);
  pose.handL.set(0.27, pose.ribcage.y - 0.18 - s * armPump * 0.42, 0.22 - s * armPump * 0.62);
  pose.handR.set(-0.27, pose.ribcage.y - 0.18 + s * armPump * 0.42, 0.22 + s * armPump * 0.62);
  pose.elbowPoleL.set(0.64, -0.45, -0.62).normalize();
  pose.elbowPoleR.set(-0.64, -0.45, -0.62).normalize();
  return pose;
}

const DRILLS: Record<string, () => ExerciseEvaluator> = {
  ...LADDER_DRILLS,
  ...CONE_DRILLS,
  ...DOT_DRILLS,
  ...JUMP_DRILLS,
  ...BOX_DRILLS,
  ...SPRINT_DRILLS,
  ...JUMP_ROPE_DRILLS,
  ...BATTLE_ROPE_DRILLS,
  ...BURPEE_DRILLS,
  ...SLED_DRILLS,
  ...ERG_DRILLS,
  ...LIFT_DRILLS,
  ...THROW_DRILLS,
  ...COURT_DRILLS,
};

export function createSpatialAthleticEvaluator(spec: SpatialAthleticSpec): ExerciseEvaluator {
  const drill = DRILLS[spec.kind];
  if (drill) return drill();
  const {
    kind,
    equip = 'none',
    span = 1,
    jumpHeight = 1,
    singleLeg = false,
    lateral = false,
    variant = 0,
  } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const t = ((cycle01 % 1) + 1) % 1;
    const rad = t * Math.PI * 2;
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);

    // -----------------------------------------------------------------------
    // 1. AGILITY LADDER DRILLS (3D agilityLadder + turfTrack + real stepping!)
    // -----------------------------------------------------------------------
    if (kind.startsWith('ladder_')) {
      const isLat =
        lateral ||
        kind === 'ladder_lateral_high_knees' ||
        kind === 'ladder_in_in_out_out' ||
        kind === 'ladder_crossover';
      showTurfTrack(eq, {
        scrollCycle: t * 2,
        scrollDir: kind === 'ladder_backward_run' ? 1 : -1,
        lateral: isLat,
      });
      const lad = eq.use('agilityLadder');
      lad.root.rotation.y = isLat ? Math.PI / 2 : 0;
      const slide = ((t * 2) % 1) * 0.42 - 0.21;
      if (isLat) lad.root.position.set(-slide, 0, 0);
      else lad.root.position.set(0, 0, kind === 'ladder_backward_run' ? slide : -slide);

      const strideRad = t * Math.PI * 4;
      const s2 = Math.sin(strideRad);
      const c2 = Math.cos(strideRad);
      const pose = makeStandingBase(0.82, 0.14, 0.15);

      if (kind === 'ladder_icky_shuffle') {
        const xShift = sin * 0.28;
        pose.footL.set(0.12 + xShift, 0.004 + Math.max(0, c2) * 0.12, s2 * 0.14);
        pose.footR.set(-0.12 + xShift, 0.004 + Math.max(0, -c2) * 0.12, -s2 * 0.14);
        transformPoseWorld(pose, xShift * 0.65, 0, 0, 0);
      } else if (kind === 'ladder_in_in_out_out') {
        const wide = 0.5 - 0.5 * cos;
        pose.footL.set(0.11 + wide * 0.24, 0.004 + Math.max(0, sin) * 0.09, s2 * 0.12);
        pose.footR.set(-0.11 - wide * 0.24, 0.004 + Math.max(0, -sin) * 0.09, -s2 * 0.12);
      } else if (
        kind === 'ladder_ski_hops' ||
        kind === 'ladder_hopscotch' ||
        kind === 'ladder_single_leg_hop'
      ) {
        const hop = Math.abs(sin) * 0.16 * jumpHeight;
        const sideX = kind === 'ladder_ski_hops' ? cos * 0.34 : 0;
        const spread = kind === 'ladder_hopscotch' ? 0.185 + cos * 0.095 : 0.12;
        pose.pelvis.y = 0.8 + hop;
        pose.ribcage.y = 1.24 + hop;
        pose.head.y = 1.44 + hop;
        pose.footL.set(spread, 0.004 + hop, 0.02);
        pose.footR.set(
          -spread,
          kind === 'ladder_single_leg_hop' || singleLeg ? 0.28 + hop : 0.004 + hop,
          kind === 'ladder_single_leg_hop' || singleLeg ? -0.14 : 0.02,
        );
        transformPoseWorld(pose, sideX, 0, 0, 0);
      } else {
        const high = kind === 'ladder_lateral_high_knees' ? 0.26 : 0.15;
        const sPose = makeStridePose(strideRad, 0.06, 0.22, high);
        transformPoseWorld(sPose, isLat ? sin * 0.24 : 0, 0, isLat ? 0 : sin * 0.18, 0);
        return { pose: sPose, phaseIndex, contraction01: Math.abs(s2), cycle01 };
      }
      pose.handL.set(pose.pelvis.x + 0.28, pose.pelvis.y + 0.2, pose.pelvis.z + 0.18);
      pose.handR.set(pose.pelvis.x - 0.28, pose.pelvis.y + 0.2, pose.pelvis.z + 0.18);
      return { pose, phaseIndex, contraction01: Math.abs(sin), cycle01 };
    }

    // -----------------------------------------------------------------------
    // 2. CONE COURSES (REAL MULTI-DIRECTIONAL TRANSLATION + HEADING YAW + CONES!)
    // -----------------------------------------------------------------------
    if (kind.startsWith('cone_')) {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const s = 0.9 * span;
      let cones: [number, number][] = [];
      let waypoints: [number, number][] = [];
      let faceForwardAlways = false;

      switch (kind) {
        case 'cone_pro_shuttle':
          cones = [
            [-s - 0.18, 0.42],
            [0, 0.42],
            [s + 0.18, 0.42],
          ];
          waypoints = [
            [0, -0.04],
            [s - 0.14, -0.04],
            [-s + 0.14, -0.04],
          ];
          break;
        case 'cone_t_drill':
          cones = [
            [0.34, -0.92],
            [0, 0.88],
            [-1.08, 0.88],
            [1.08, 0.88],
          ];
          waypoints = [
            [0, -0.62],
            [0, 0.44],
            [0.72, 0.44],
            [-0.72, 0.44],
            [0, 0.44],
          ];
          faceForwardAlways = true;
          break;
        case 'cone_box_drill':
          cones = [
            [-0.98, -0.98],
            [0.98, -0.98],
            [0.98, 0.98],
            [-0.98, 0.98],
          ];
          waypoints = [
            [-0.54, -0.54],
            [-0.54, 0.54],
            [0.54, 0.54],
            [0.54, -0.54],
          ];
          faceForwardAlways = true;
          break;
        case 'cone_slalom_weave':
          cones = [
            [0, -0.68],
            [0, 0],
            [0, 0.68],
          ];
          waypoints = [
            [-0.64, -0.98],
            [0.64, -0.34],
            [-0.64, 0.34],
            [0.64, 0.98],
            [-0.64, 0.34],
            [0.64, -0.34],
          ];
          break;
        case 'cone_figure_8':
          cones = [
            [0, -0.56],
            [0, 0.56],
          ];
          waypoints = [
            [0.56, -0.56],
            [0, -1.04],
            [-0.56, -0.56],
            [0, 0],
            [0.56, 0.56],
            [0, 1.04],
            [-0.56, 0.56],
            [0, 0],
          ];
          break;
        case 'cone_l_drill':
          cones = [
            [-0.86, -0.88],
            [-0.86, 0.88],
            [0.88, 0.88],
          ];
          waypoints = [
            [-0.36, -0.56],
            [-0.36, 0.42],
            [0.48, 0.42],
            [-0.36, 0.42],
          ];
          break;
        case 'cone_star_touch':
          cones = [
            [0.52, 0.52],
            [0, 1.08],
            [1.08, 0],
            [0, -1.08],
            [-1.08, 0],
          ];
          waypoints = [
            [-0.1, -0.1],
            [0, 0.58],
            [-0.1, -0.1],
            [0.58, 0],
            [-0.1, -0.1],
            [0, -0.58],
            [-0.1, -0.1],
            [-0.58, 0],
          ];
          break;
        case 'cone_defensive_slide':
          cones = [
            [-1.12, 0.34],
            [1.12, 0.34],
          ];
          waypoints = [
            [-0.68, -0.04],
            [0.68, -0.04],
          ];
          faceForwardAlways = true;
          break;
        case 'cone_curved_sprint':
          cones = [
            [0, 0],
            [0.34, -0.32],
            [0.34, 0.32],
          ];
          waypoints = [
            [-0.72, -0.72],
            [-0.92, 0],
            [-0.72, 0.72],
            [0, 0.94],
            [0.72, 0.72],
            [0.92, 0],
            [0.72, -0.72],
            [0, -0.94],
          ];
          break;
        case 'cone_backpedal_sprint':
        default:
          cones = [
            [0.32, -0.88],
            [0.32, 0.88],
          ];
          waypoints = [
            [0, -0.74],
            [0, 0.74],
          ];
          faceForwardAlways = true;
          break;
      }

      placeAgilityCones(eq, cones);
      const crouch = kind === 'cone_defensive_slide' ? 0.24 : 0.1;
      if (kind === 'cone_curved_sprint') {
        const pose = makeStridePose(rad * 2, crouch, 0.22, 0.16);
        const cx = Math.cos(rad) * 0.92;
        const cz = Math.sin(rad) * 0.92;
        const smoothYaw = Math.atan2(-Math.sin(rad), Math.cos(rad));
        transformPoseWorld(pose, cx, 0, cz, smoothYaw);
        return { pose, phaseIndex, contraction01: 0.85, cycle01 };
      }
      const pt = sampleClosedWaypoints(waypoints, t);
      const pose = makeStridePose(t * Math.PI * 8, crouch, 0.24, 0.16);
      // Smooth continuous athletic heading yaw (avoids discontinuous 180-deg snaps at sharp cone cuts)
      const smoothYaw = faceForwardAlways ? 0 : Math.sin(rad) * 0.52;
      transformPoseWorld(pose, pt.x, 0, pt.z, smoothYaw);
      return { pose, phaseIndex, contraction01: 0.65 + pt.speed01 * 0.3, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 3. MINI-HURDLES & PLYOMETRICS (PARABOLIC FLIGHT + HURDLES/BOX/GRID!)
    // -----------------------------------------------------------------------
    if (kind.startsWith('hurdle_') || kind.startsWith('plyo_')) {
      if (kind.startsWith('hurdle_')) {
        showTurfTrack(eq, { showGrid: true, showLane: false });
        if (kind === 'hurdle_lateral_hops' || kind === 'hurdle_single_leg') {
          placeMiniHurdles(eq, [[0, 0, Math.PI / 2]]);
          const x = sin * 0.42;
          const air = Math.pow(Math.max(0, Math.abs(cos)), 0.75) * 0.38 * jumpHeight;
          const crouch = Math.pow(Math.abs(sin), 2) * 0.18;
          const pose = makeStandingBase(0.86 - crouch + air, 0.12, 0.12);
          pose.footL.set(0.11, 0.004 + air * 1.18, 0.02);
          pose.footR.set(
            -0.11,
            kind === 'hurdle_single_leg' || singleLeg ? 0.34 + air : 0.004 + air * 1.18,
            0.02,
          );
          pose.handL.set(0.28, pose.pelvis.y + 0.18 + air * 0.3, 0.18);
          pose.handR.set(-0.28, pose.pelvis.y + 0.18 + air * 0.3, 0.18);
          transformPoseWorld(pose, x, 0, 0, 0);
          return { pose, phaseIndex, contraction01: Math.min(1, air * 2.5), cycle01 };
        }
        // Linear hurdle hops & wicket run
        showTurfTrack(eq, { scrollCycle: t * 2, scrollDir: -1 });
        placeMiniHurdles(eq, [
          [0, -0.78, 0],
          [0, 0.0, 0],
          [0, 0.78, 0],
        ]);
        const hop = Math.pow(Math.abs(cos), 0.75) * 0.42 * jumpHeight;
        const z = sin * 0.36;
        const pose =
          kind === 'hurdle_wicket_run'
            ? makeStridePose(t * Math.PI * 4, 0.04, 0.28, 0.36)
            : makeStandingBase(0.84 + hop, 0.12, 0.14);
        if (kind !== 'hurdle_wicket_run') {
          pose.footL.set(0.13, 0.004 + hop * 1.15, 0.02);
          pose.footR.set(-0.13, 0.004 + hop * 1.15, 0.02);
          transformPoseWorld(pose, 0, 0, z, 0);
        }
        return { pose, phaseIndex, contraction01: Math.min(1, hop * 2.5), cycle01 };
      }

      if (
        kind === 'plyo_med_ball_slam' ||
        kind === 'plyo_med_ball_rotational' ||
        kind === 'plyo_med_ball_chest_pass'
      ) {
        showTurfTrack(eq, { showGrid: true, showLane: false });
        const drive = 1 - depth;
        const lean = kind === 'plyo_med_ball_rotational' ? 0.14 : depth * 0.34;
        const pose = makeStandingBase(0.86 - depth * 0.2, lean, 0.22);
        if (kind === 'plyo_med_ball_rotational') {
          const tw = sin * 0.68;
          pose.torsoForward.set(Math.sin(tw), 0, Math.cos(tw)).normalize();
          pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();
          pose.handL.set(sin * 0.44 + 0.16, 1.08, 0.48);
          pose.handR.set(sin * 0.44 - 0.16, 1.08, 0.48);
          pose.elbowPoleL.set(0.75, -0.5, -0.42).normalize();
          pose.elbowPoleR.set(-0.75, -0.5, -0.42).normalize();
        } else if (kind === 'plyo_med_ball_chest_pass') {
          pose.handL.set(0.14, 1.14, 0.34 + drive * 0.32);
          pose.handR.set(-0.14, 1.14, 0.34 + drive * 0.32);
        } else {
          pose.handL.set(0.16, 0.62 + drive * 1.12, 0.48 - drive * 0.08);
          pose.handR.set(-0.16, 0.62 + drive * 1.12, 0.48 - drive * 0.08);
          pose.elbowPoleL.set(0.75, -0.45, -0.48).normalize();
          pose.elbowPoleR.set(-0.75, -0.45, -0.48).normalize();
        }
        mountHeldEquipment(eq, pose, 'medicine_ball');
        return { pose, phaseIndex, contraction01: drive, cycle01 };
      }

      if (kind === 'plyo_box_jump' || kind === 'plyo_depth_jump') {
        const box = eq.use('plyoBox');
        box.root.position.set(0, 0, 0.44);
        const smoothUp =
          t < 0.28
            ? 0.5 - 0.5 * Math.cos((t / 0.28) * Math.PI)
            : t < 0.68
              ? 1
              : 0.5 + 0.5 * Math.cos(((t - 0.68) / 0.32) * Math.PI);
        const arc =
          t < 0.28
            ? Math.sin((t / 0.28) * Math.PI) * 0.36
            : t > 0.68
              ? Math.sin(((t - 0.68) / 0.32) * Math.PI) * 0.28
              : 0;
        const z = THREE.MathUtils.lerp(-0.42, 0.44, smoothUp);
        const baseY = THREE.MathUtils.lerp(0.004, 0.538, smoothUp);
        const crouch = (1 - Math.min(1, arc / 0.16)) * (1 - smoothUp) * 0.18 + 0.04;
        const pose = makeStandingBase(0.86 + baseY - crouch + arc, 0.16, 0.18);
        pose.footL.set(0.16, baseY + arc * 0.85, 0.02);
        pose.footR.set(-0.16, baseY + arc * 0.85, 0.02);
        pose.handL.set(0.28, pose.ribcage.y + 0.12 + arc * 0.4, 0.2);
        pose.handR.set(-0.28, pose.ribcage.y + 0.12 + arc * 0.4, 0.2);
        transformPoseWorld(pose, 0, 0, z, 0);
        return { pose, phaseIndex, contraction01: Math.min(1, 0.4 + arc * 1.4), cycle01 };
      }

      if (kind === 'plyo_skater_bound') {
        showTurfTrack(eq, { showGrid: true, showLane: false });
        const x = sin * 0.72 * span;
        const air = Math.pow(Math.abs(cos), 1.4) * 0.22 * jumpHeight;
        const crouch = Math.pow(Math.abs(sin), 1.6) * 0.22;
        const pose = makeStandingBase(0.84 - crouch + air, 0.28, 0.18);
        const trailL = Math.max(0, -sin);
        const trailR = Math.max(0, sin);
        pose.footL.set(0.12, 0.004 + air + trailL * 0.14, 0.04 - trailL * 0.36);
        pose.footR.set(-0.12, 0.004 + air + trailR * 0.14, 0.04 - trailR * 0.36);
        pose.handL.set(0.32 - sin * 0.14, pose.pelvis.y + 0.2, 0.34);
        pose.handR.set(-0.32 - sin * 0.14, pose.pelvis.y + 0.2, 0.34);
        transformPoseWorld(pose, x, 0, 0, 0);
        return { pose, phaseIndex, contraction01: Math.min(1, 0.5 + air * 2), cycle01 };
      }

      if (kind === 'plyo_broad_jump') {
        showTurfTrack(eq, { showGrid: true, showLane: true, scrollCycle: t, scrollDir: -1 });
        const jumpPhase =
          t < 0.55
            ? 0.5 - 0.5 * Math.cos((t / 0.55) * Math.PI)
            : 0.5 + 0.5 * Math.cos(((t - 0.55) / 0.45) * Math.PI);
        const air = t < 0.55 ? Math.sin((t / 0.55) * Math.PI) * 0.34 * jumpHeight : 0;
        const z = THREE.MathUtils.lerp(-0.52, 0.52, jumpPhase);
        const crouch = Math.pow(Math.max(0, 1 - air / 0.16), 2) * 0.18 + 0.05;
        const pose = makeStandingBase(0.86 - crouch + air, 0.22, 0.18);
        pose.footL.set(0.16, 0.004 + air * 0.9, 0.02);
        pose.footR.set(-0.16, 0.004 + air * 0.9, 0.02);
        pose.handL.set(0.24, pose.ribcage.y + 0.1 + air * 0.6, 0.24 + air * 0.4);
        pose.handR.set(-0.24, pose.ribcage.y + 0.1 + air * 0.6, 0.24 + air * 0.4);
        transformPoseWorld(pose, 0, 0, z, 0);
        return { pose, phaseIndex, contraction01: Math.min(1, 0.4 + air * 2), cycle01 };
      }

      // Vertical, Tuck, Pogo, Split, 180, Star jumps
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const air = Math.max(0, sin) * (kind === 'plyo_pogo_hops' ? 0.18 : 0.38) * jumpHeight;
      const crouch = Math.max(0, -sin) * (kind === 'plyo_pogo_hops' ? 0.08 : 0.28);
      const yaw = kind === 'plyo_180_jump' ? sin * Math.PI : 0;
      const pose = makeStandingBase(0.86 - crouch + air, 0.12 + crouch * 0.4, 0.18);
      const tuckLift = kind === 'plyo_tuck_jump' ? air * 0.95 : 0;
      const starOut = kind === 'plyo_star_jump' ? air * 1.15 : 0;
      const splitZ = kind === 'plyo_split_jump' ? cos * 0.38 : 0;
      pose.footL.set(0.16 + starOut, 0.004 + air + tuckLift, splitZ);
      pose.footR.set(-0.16 - starOut, singleLeg ? 0.28 + air : 0.004 + air + tuckLift, -splitZ);
      pose.handL.set(0.28 + starOut * 1.3, pose.ribcage.y + 0.08 + air * 1.1, 0.16);
      pose.handR.set(-0.28 - starOut * 1.3, pose.ribcage.y + 0.08 + air * 1.1, 0.16);
      if (equip !== 'none') mountHeldEquipment(eq, pose, equip);
      transformPoseWorld(pose, 0, 0, 0, yaw);
      return { pose, phaseIndex, contraction01: Math.min(1, 0.45 + air * 1.8), cycle01 };
    }

    // -----------------------------------------------------------------------
    // 4. 5-DOT & COMPASS REACTION FOOTWORK (3D dotMat)
    // -----------------------------------------------------------------------
    if (kind.startsWith('dot_')) {
      eq.use('dotMat');
      const waypoints: [number, number][] =
        kind === 'dot_compass_hops'
          ? [
              [0, 0],
              [0, 0.56],
              [0, 0],
              [0.56, 0],
              [0, 0],
              [0, -0.56],
              [0, 0],
              [-0.56, 0],
            ]
          : [
              [-0.32, -0.32],
              [0, 0],
              [0.32, 0.32],
              [-0.32, 0.32],
              [0, 0],
              [0.32, -0.32],
            ];
      const pt = sampleClosedWaypoints(waypoints, t);
      const hop = Math.abs(Math.sin(t * Math.PI * waypoints.length)) * 0.14 * jumpHeight;
      const pose = makeStandingBase(0.82 + hop, 0.14, 0.13);
      pose.footL.set(0.12, 0.004 + hop, 0.02);
      pose.footR.set(
        -0.12,
        kind === 'dot_single_leg_hops' || singleLeg ? 0.28 + hop : 0.004 + hop,
        0.02,
      );
      pose.handL.set(0.28, pose.pelvis.y + 0.18, 0.18);
      pose.handR.set(-0.28, pose.pelvis.y + 0.18, 0.18);
      transformPoseWorld(pose, pt.x, 0, pt.z, 0);
      return { pose, phaseIndex, contraction01: 0.6 + hop * 2, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 5. TRACK SPRINT MECHANICS & RUNNING DRILLS (SCROLLING TURF TRACK!)
    // -----------------------------------------------------------------------
    if (kind.startsWith('sprint_')) {
      if (kind === 'sprint_wall_drive') {
        eq.use('studioWall');
        const lift = Math.max(0, sin) * 0.42;
        const pose = makeStandingBase(0.84, 0.48, 0.15);
        pose.pelvis.z = 0.06;
        pose.ribcage.set(0, 1.22, -0.14);
        pose.head.set(0, 1.4, -0.22);
        pose.handL.set(0.24, 1.32, -0.38);
        pose.handR.set(-0.24, 1.32, -0.38);
        pose.footL.set(0.14, 0.004 + lift, 0.38 - lift * 0.6);
        pose.footR.set(-0.14, 0.004 + Math.max(0, -sin) * 0.42, 0.38 - Math.max(0, -sin) * 0.25);
        return { pose, phaseIndex, contraction01: Math.abs(sin), cycle01 };
      }

      const isCarioca = kind === 'sprint_carioca';
      showTurfTrack(eq, { scrollCycle: t * 2, scrollDir: -1, lateral: isCarioca });
      const highKnee =
        kind === 'sprint_high_knees' || kind === 'sprint_a_skip' || kind === 'sprint_b_skip'
          ? 0.34
          : kind === 'sprint_bounding'
            ? 0.28
            : 0.18;
      const pose = makeStridePose(rad * 2, 0.06, 0.28, highKnee);
      if (isCarioca) {
        const tw = sin * 0.65;
        pose.pelvisForward = new THREE.Vector3(Math.sin(tw), 0, Math.cos(tw)).normalize();
        pose.pelvisRight = new THREE.Vector3(-Math.cos(tw), 0, Math.sin(tw)).normalize();
        transformPoseWorld(pose, sin * 0.45, 0, 0, 0);
      } else if (kind === 'sprint_butt_kicks') {
        pose.footL.set(0.14, 0.004 + Math.max(0, cos) * 0.42, -Math.max(0, cos) * 0.36);
        pose.footR.set(-0.14, 0.004 + Math.max(0, -cos) * 0.42, -Math.max(0, -cos) * 0.36);
      }
      return { pose, phaseIndex, contraction01: 0.65 + Math.abs(sin) * 0.3, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 6. SPORT-SPECIFIC DRILLS (BOXING, MMA, WRESTLING, TENNIS, BASKETBALL, GOLF/BASEBALL, SWIM)
    // -----------------------------------------------------------------------
    if (kind.startsWith('sport_')) {
      if (kind === 'sport_mma_sprawl' || kind === 'sport_bjj_shrimp') {
        eq.floorMat.visible = true;
        if (kind === 'sport_bjj_shrimp') {
          const scoot = sin * 0.34;
          const pose = {
            pelvis: new THREE.Vector3(scoot, 0.22, -0.05),
            ribcage: new THREE.Vector3(scoot * 0.5, 0.3, 0.34),
            head: new THREE.Vector3(scoot * 0.35, 0.36, 0.54),
            torsoForward: new THREE.Vector3(1, 0, 0),
            torsoRight: new THREE.Vector3(0, -1, 0),
            handL: new THREE.Vector3(0.32, 0.34, 0.44),
            handR: new THREE.Vector3(0.24, 0.24, 0.46),
            footL: new THREE.Vector3(0.42, 0.05, -0.4),
            footR: new THREE.Vector3(-0.04, 0.05, -0.58),
            elbowPoleL: new THREE.Vector3(0.4, 0.6, -0.6).normalize(),
            elbowPoleR: new THREE.Vector3(-0.3, -0.7, 0.5).normalize(),
            kneePoleL: new THREE.Vector3(0.9, 0.4, 0.1).normalize(),
            kneePoleR: new THREE.Vector3(0.9, 0.2, 0.1).normalize(),
          };
          return { pose, phaseIndex, contraction01: Math.abs(sin), cycle01 };
        }
        // Sprawl drop & pop up
        const drop = depth;
        const pose = makeStraightPlankPose({
          ang: 0.12 + (1 - drop) * 0.68,
          surfaceY: 0.024,
          footZ: -0.82 + (1 - drop) * 0.52,
          stanceHalf: 0.24,
          handL: new THREE.Vector3(0.28, 0.04 + (1 - drop) * 0.92, 0.42),
          handR: new THREE.Vector3(-0.28, 0.04 + (1 - drop) * 0.92, 0.42),
        });
        return { pose, phaseIndex, contraction01: drop, cycle01 };
      }

      showTurfTrack(eq, { showGrid: true, showLane: false });
      if (kind === 'sport_boxing_footwork' || kind === 'sport_boxing_slip_roll') {
        const bob = kind === 'sport_boxing_slip_roll' ? Math.abs(sin) * 0.22 : Math.abs(sin) * 0.06;
        const slipX = sin * 0.26;
        const punch = Math.max(0, cos) * 0.44;
        const pose = makeStandingBase(0.84 - bob, 0.12, 0.2);
        pose.footL.set(0.18, 0.004, 0.22);
        pose.footR.set(-0.2, 0.004, -0.22);
        pose.handL.set(0.18, pose.head.y - 0.08, 0.24 + punch);
        pose.handR.set(-0.18, pose.head.y - 0.1, 0.22 + Math.max(0, -cos) * 0.42);
        transformPoseWorld(pose, slipX, 0, cos * 0.22, sin * 0.28);
        return { pose, phaseIndex, contraction01: 0.65 + Math.abs(cos) * 0.3, cycle01 };
      }

      if (kind === 'sport_wrestling_shot') {
        const shoot = 0.5 - 0.5 * cos;
        const pose = makeStandingBase(0.8 - shoot * 0.32, 0.28 + shoot * 0.2, 0.2);
        pose.footL.set(0.18, 0.004, 0.18 + shoot * 0.32);
        pose.footR.set(-0.2, 0.02 + shoot * 0.04, -0.22 - shoot * 0.08);
        pose.handL.set(0.24, pose.pelvis.y + 0.18, 0.28 + shoot * 0.26);
        pose.handR.set(-0.24, pose.pelvis.y + 0.18, 0.28 + shoot * 0.26);
        transformPoseWorld(pose, 0, 0, shoot * 0.34 - 0.16, 0);
        return { pose, phaseIndex, contraction01: shoot, cycle01 };
      }

      if (kind === 'sport_golf_baseball_swing') {
        const sw = sin * 0.72;
        const pose = makeStandingBase(0.84, 0.22, 0.24);
        pose.torsoForward.set(Math.sin(sw), -0.2, Math.cos(sw)).normalize();
        pose.torsoRight.set(-Math.cos(sw), 0, Math.sin(sw)).normalize();
        pose.handL.set(sw * 0.38 + 0.2, 1.14 + Math.abs(sw) * 0.14, 0.46);
        pose.handR.set(sw * 0.38 - 0.2, 1.14 + Math.abs(sw) * 0.14, 0.46);
        pose.elbowPoleL.set(0.82, -0.42, -0.38).normalize();
        pose.elbowPoleR.set(-0.82, -0.42, -0.38).normalize();
        mountHeldEquipment(eq, pose, equip === 'none' ? 'dowel' : equip, {
          pulleyY: 1.1,
          pulleyZ: 0.98,
        });
        return { pose, phaseIndex, contraction01: Math.abs(sin), cycle01 };
      }

      if (kind === 'sport_swim_dryland_pull') {
        const pose = makeStandingBase(0.82, 0.88, 0.18);
        pose.pelvis.z = -0.14;
        pose.ribcage.set(0, 1.08, 0.22);
        pose.head.set(0, 1.2, 0.38);
        pose.torsoForward.set(0, -0.76, 0.65).normalize();
        const strokeL = 0.5 + 0.5 * sin;
        const strokeR = 0.5 - 0.5 * sin;
        pose.handL.set(0.24, 0.96 - strokeL * 0.22, 0.62 - strokeL * 0.78);
        pose.handR.set(-0.24, 0.96 - strokeR * 0.22, 0.62 - strokeR * 0.78);
        mountHeldEquipment(eq, pose, equip === 'none' ? 'band_mid' : equip, {
          bandAnchor: new THREE.Vector3(0, 1.05, 0.96),
        });
        return { pose, phaseIndex, contraction01: Math.abs(sin), cycle01 };
      }

      // Tennis split-step & Basketball closeout
      const x = sin * 0.62;
      const z = kind === 'sport_basketball_closeout' ? cos * 0.58 : Math.abs(cos) * 0.32;
      const pose = makeStridePose(rad * 2, 0.18, 0.22, 0.14);
      if (kind === 'sport_basketball_closeout') {
        const u = Math.max(0, Math.min(1, (cos - 0.1) / 0.8));
        const blend = u * u * (3 - 2 * u);
        pose.handL.lerp(new THREE.Vector3(0.26, 1.72, 0.18), blend);
        pose.handR.lerp(new THREE.Vector3(-0.26, 1.72, 0.18), blend);
      }
      transformPoseWorld(pose, x, 0, z, 0);
      return { pose, phaseIndex, contraction01: 0.72, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 7. CONDITIONING: SLEDS, BATTLE ROPES, JUMP ROPE, OLYMPIC, BURPEE & ERGS
    // -----------------------------------------------------------------------
    if (
      kind === 'sled_push_turf' ||
      kind === 'sled_reverse_drag_turf' ||
      kind === 'sled_lateral_drag_turf'
    ) {
      const isRev = kind === 'sled_reverse_drag_turf';
      const isLat = kind === 'sled_lateral_drag_turf';
      showTurfTrack(eq, { scrollCycle: t * 2, scrollDir: isRev ? 1 : -1, lateral: isLat });
      const sled = eq.use('prowlerSled');
      sled.root.position.set(0, 0, 0.88);
      const pose = makeStridePose(rad * 2, 0.14, 0.08, 0.16);
      if (isRev) {
        pose.torsoForward.set(0, 0.22, 0.97).normalize();
        pose.handL.set(0.24, 0.86, 0.48);
        pose.handR.set(-0.24, 0.86, 0.48);
      } else {
        pose.torsoForward.set(0, -0.52, 0.85).normalize();
        pose.handL.set(0.26, 0.84, 0.54);
        pose.handR.set(-0.26, 0.84, 0.54);
      }
      return { pose, phaseIndex, contraction01: 0.85, cycle01 };
    }

    if (kind === 'battle_ropes_variant') {
      const ropes = eq.use('battleRopes');
      const pose = makeStandingBase(0.76, 0.24, 0.24);
      const phase = rad * 2;
      const sync = variant === 1;
      const yL = 0.86 + Math.sin(phase) * 0.28;
      const yR = 0.86 + Math.sin(sync ? phase : phase + Math.PI) * 0.28;
      pose.handL.set(0.28, yL, 0.34);
      pose.handR.set(-0.28, yR, 0.34);
      positionBattleRopes(ropes, pose.handL, pose.handR, phase);
      return { pose, phaseIndex, contraction01: 0.82, cycle01 };
    }

    if (kind === 'jump_rope_variant') {
      eq.jumpRopeLine.visible = true;
      eq.jumpRopeHandleL.visible = true;
      eq.jumpRopeHandleR.visible = true;
      // Jump peak coincides with cos(rad) = +1 when the rope passes underneath the shoes
      const hop = Math.pow(Math.max(0, cos), 0.75) * 0.16 * jumpHeight;
      const pose = makeStandingBase(0.86 + hop, 0.04, 0.12);
      pose.footL.set(0.1, 0.004 + hop + (variant === 1 ? Math.max(0, sin) * 0.12 : 0), 0.02);
      pose.footR.set(-0.1, 0.004 + hop + (variant === 1 ? Math.max(0, -sin) * 0.12 : 0), 0.02);
      pose.handL.set(0.42, 0.88 + hop, 0.22);
      pose.handR.set(-0.42, 0.88 + hop, 0.22);
      eq.jumpRopeHandleL.position.copy(pose.handL);
      eq.jumpRopeHandleR.position.copy(pose.handR);
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 14; i++) {
        const u = i / 14;
        const arch = Math.sin(u * Math.PI);
        pts.push(
          new THREE.Vector3(
            THREE.MathUtils.lerp(pose.handL.x, pose.handR.x, u) * (1 + arch * 0.55),
            0.9 - Math.cos(rad) * arch * 0.88,
            0.26 + Math.sin(rad) * arch * 0.92,
          ),
        );
      }
      updateLinePoints(eq.jumpRopeLine, pts);
      return { pose, phaseIndex, contraction01: 0.7, cycle01 };
    }

    if (kind === 'olympic_pull_clean' || kind === 'olympic_snatch' || kind === 'olympic_thruster') {
      const drive = 1 - depth;
      const crouch = depth * 0.34;
      const pose = makeStandingBase(0.86 - crouch, depth * 0.45, 0.21);
      const topY = kind === 'olympic_snatch' || kind === 'olympic_thruster' ? 1.88 : 1.38;
      const lowY = kind === 'olympic_thruster' ? 0.96 : 0.48;
      const w = kind === 'olympic_snatch' ? 0.42 : 0.28;
      pose.handL.set(w, THREE.MathUtils.lerp(lowY, topY, drive), 0.26 - drive * 0.06);
      pose.handR.set(-w, THREE.MathUtils.lerp(lowY, topY, drive), 0.26 - drive * 0.06);
      mountHeldEquipment(eq, pose, equip === 'none' ? 'barbell' : equip);
      return { pose, phaseIndex, contraction01: drive, cycle01 };
    }

    if (kind === 'erg_ski') {
      const ski = eq.use('skiErg');
      const pull = 1 - depth;
      const pose = makeStandingBase(0.86 - pull * 0.2, pull * 0.56, 0.19);
      pose.handL.set(0.22, 1.82 - pull * 1.15, 0.48 - pull * 0.26);
      pose.handR.set(-0.22, 1.82 - pull * 1.15, 0.48 - pull * 0.26);
      positionSkiErgCables(ski, pose.handL, pose.handR);
      return { pose, phaseIndex, contraction01: pull, cycle01 };
    }

    if (kind === 'erg_treadmill') {
      eq.treadmill.visible = true;
      for (let i = 0; i < eq.treadmillStripes.length; i++) {
        let z = -0.58 + i * 0.35 - t * 0.35;
        if (z < -0.68) z += 1.4;
        eq.treadmillStripes[i].position.set(0, 0.114, z);
      }
      const pose = makeStridePose(rad * 2, 0.04, 0.24, 0.18);
      transformPoseWorld(pose, 0, 0.19, 0, 0);
      return { pose, phaseIndex, contraction01: 0.72, cycle01 };
    }

    if (kind === 'erg_bike' || kind === 'erg_air_bike') {
      const isAir = kind === 'erg_air_bike';
      if (isAir) {
        const ab = eq.use('assaultBike');
        ab.cranks.rotation.x = rad;
        ab.fan.rotation.x = rad * 3;
        ab.armL.rotation.x = sin * 0.32;
        ab.armR.rotation.x = -sin * 0.32;
      } else {
        eq.bike.visible = true;
        eq.bikeCranks.rotation.x = rad;
        eq.bikeWheel.rotation.x = rad * 2;
      }
      const pose = makeStandingBase(0.96, 0.32, 0.16);
      pose.pelvis.set(0, 0.96, -0.2);
      pose.ribcage.set(0, 1.34, -0.02);
      pose.head.set(0, 1.52, 0.08);
      pose.handL.set(0.28, 1.14, 0.32 + (isAir ? sin * 0.12 : 0));
      pose.handR.set(-0.28, 1.14, 0.32 - (isAir ? sin * 0.12 : 0));
      pose.footL.set(0.22, 0.44 + sin * 0.14, 0.08 + cos * 0.14);
      pose.footR.set(-0.22, 0.44 - sin * 0.14, 0.08 - cos * 0.14);
      return { pose, phaseIndex, contraction01: 0.74, cycle01 };
    }

    if (kind === 'erg_rower') {
      eq.rower.visible = true;
      const drive = 1 - depth;
      const seatZ = 0.14 - drive * 0.44;
      eq.rowerSeat.position.set(0, 0.355, seatZ);
      const pose = makeStandingBase(0.49, 0.22 - drive * 0.44, 0.16);
      pose.pelvis.set(0, 0.49, seatZ);
      pose.ribcage.set(0, 0.9, seatZ + (0.14 - drive * 0.28));
      pose.head.set(0, 1.1, seatZ + (0.2 - drive * 0.36));
      pose.footL.set(0.16, 0.28, 0.54);
      pose.footR.set(-0.16, 0.28, 0.54);
      pose.handL.set(0.18, 0.84, 0.52 - drive * 0.62);
      pose.handR.set(-0.18, 0.84, 0.52 - drive * 0.62);
      eq.rowerHandle.position.set(0, 0.84, 0.52 - drive * 0.62);
      return { pose, phaseIndex, contraction01: drive, cycle01 };
    }

    // Burpee & Mountain Climber variants
    eq.floorMat.visible = true;
    if (kind === 'mountain_climber_variant') {
      const kneeL = Math.max(0, sin) * 0.46;
      const kneeR = Math.max(0, -sin) * 0.46;
      const cross = variant === 1 ? 0.18 : 0;
      const pose = makeStraightPlankPose({
        ang: 0.28,
        surfaceY: 0.024,
        footZ: -0.82,
        stanceHalf: 0.15,
        handL: new THREE.Vector3(0.24, 0.036, 0.42),
        handR: new THREE.Vector3(-0.24, 0.036, 0.42),
      });
      pose.footL.set(0.15 - kneeL * cross, 0.14, -0.82 + kneeL);
      pose.footR.set(-0.15 + kneeR * cross, 0.14, -0.82 + kneeR);
      return { pose, phaseIndex, contraction01: Math.abs(sin), cycle01 };
    }

    // Burpee variant
    const down = depth;
    const pose = makeStraightPlankPose({
      ang: 0.18 + (1 - down) * 0.62,
      surfaceY: 0.024,
      footZ: -0.82 + (1 - down) * 0.68,
      stanceHalf: 0.16,
      handL: new THREE.Vector3(0.26, 0.036 + (1 - down) * 1.68, 0.38 - (1 - down) * 0.24),
      handR: new THREE.Vector3(-0.26, 0.036 + (1 - down) * 1.68, 0.38 - (1 - down) * 0.24),
    });
    return { pose, phaseIndex, contraction01: 1 - down, cycle01 };
  };
}
