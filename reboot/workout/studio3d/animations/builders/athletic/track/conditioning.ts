import * as THREE from 'three';
import {
  positionBandBetween,
  positionSegmentBetween,
  syncDumbbellToGrip,
  updateLinePoints,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import { clampPoseArms, showTurfTrack } from '@/reboot/workout/studio3d/animations/builders/common';
import { SIDES, act, type Key } from '@/reboot/workout/studio3d/animations/builders/athletic/acts';
import { ERG_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/ergDrills';
import { LIFT_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/liftDrills';
import { JUMP_ROPE_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/ropeDrills';
import { SLED_DRILLS } from '@/reboot/workout/studio3d/animations/builders/athletic/sledDrills';
import { Legs } from '@/reboot/workout/studio3d/animations/builders/athletic/legs';
import { drill } from '@/reboot/workout/studio3d/animations/builders/athletic/sprintDrills';
import { showLane } from '@/reboot/workout/studio3d/animations/builders/athletic/floor';
import {
  openFloor,
  withMedBall,
  type TrackDrill,
  type TrackDrills,
} from '@/reboot/workout/studio3d/animations/builders/athletic/track/scene';

/** Conditioning ergs, battle ropes, jump ropes, sleds, Olympic complexes & burpee/sprawl complexes. */

const wrap = (seconds: number, make: () => ExerciseEvaluator): TrackDrill => ({ seconds, make });
const TAU = Math.PI * 2;
const STAND = -0.35;

/** Draws battle ropes from anchored front post to the figure's hands with animated wave sag. */
const drawBattleRopes = (
  eq: Parameters<ExerciseEvaluator>[0]['eq'],
  pose: RigPose,
  cycle: number,
  amp: number,
  phaseDiff: number,
  lateral = 0,
) => {
  const ropes = eq.use('battleRopes');
  const anchorZ = 1.45;
  for (const [side, s] of [
    ['L', 1],
    ['R', -1],
  ] as const) {
    const segs = side === 'L' ? ropes.ropeL : ropes.ropeR;
    const hand = pose[`hand${side}`];
    const anchor = new THREE.Vector3(s * 0.14, 0.04, anchorZ);
    const n = segs.length;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const wave =
        Math.sin(u * Math.PI) *
        Math.sin(cycle * TAU * 2 - u * 5.2 + (side === 'R' ? phaseDiff : 0));
      const p = hand.clone().lerp(anchor, u);
      p.y = Math.max(0.025, p.y + wave * amp * (1 - 0.35 * u) - 0.12 * Math.sin(u * Math.PI));
      p.x += wave * lateral;
      pts.push(p);
    }
    for (let i = 0; i < n; i++) {
      segs[i].visible = true;
      positionSegmentBetween(segs[i], pts[i], pts[i + 1]);
    }
    pose[`handPosture${side}`] = 'grip';
  }
};

/** Battle-rope custom drills (grappler hip throws, split stance, reverse lunge, side whips, jump slam). */
const ropeAct = (
  total: number,
  keys: Key[],
  phases: readonly (readonly [number, 0 | 1 | 2 | 3])[],
  waveAmp = 0.2,
  phaseDiff = Math.PI,
  lateral = 0,
): TrackDrill => ({
  seconds: total,
  make: () =>
    act({
      total,
      center: [0, STAND],
      keys,
      phases,
      props: ({ eq }) => openFloor(eq),
      finish: (pose, { eq, t }) => {
        drawBattleRopes(eq, pose, t / total, waveAmp, phaseDiff, lateral);
      },
    }),
});

/** Custom jump-rope drill (side swing, backward turn, heel-toe shuffle, crossover double-under). */
const jumpRopeCustom = (mode: 'heel_toe' | 'cross_du' | 'side_swing' | 'backward'): TrackDrill => {
  const hop = mode === 'cross_du' ? 0.62 : 0.42;
  const hops = mode === 'side_swing' ? 3 : 2;
  const total = hop * hops;
  return {
    seconds: total,
    make: () => {
      const legs = new Legs();
      for (let k = 1; k <= hops; k++) {
        const t = k * hop;
        const air = mode === 'cross_du' ? 0.38 : 0.22;
        const rise = mode === 'cross_du' ? 0.15 : 0.055;
        if (mode === 'heel_toe') {
          const isL = k % 2 === 1;
          legs
            .foot(t, isL ? 'L' : 'R', isL ? 0.09 : -0.09, 0.22, { swing: air, lift: 0.04, rise })
            .foot(t, isL ? 'R' : 'L', isL ? -0.09 : 0.09, -0.08, { swing: air, lift: 0.02, rise });
        } else {
          legs
            .foot(t, 'L', 0.08, 0, { swing: air, lift: 0.02, rise })
            .foot(t, 'R', -0.08, 0, { swing: air, lift: 0.02, rise });
        }
      }
      return legs.run(total, {
        height: 0.88,
        land: 0.03,
        lean: 0.04,
        smooth: 0.55 * hop,
        drive: 0,
        ball: 0.3,
        phases: [
          [0, 0],
          [total * 0.25, 1],
          [total * 0.5, 2],
          [total * 0.75, 3],
        ],
        props: ({ eq }) => openFloor(eq),
        finish: (pose, { beat, eq, air: up }) => {
          const dir = mode === 'backward' ? -1 : 1;
          const mult = mode === 'cross_du' ? 2 : 1;
          const turn = dir * ((beat + 0.12) / hop) * mult * TAU;
          const cross = mode === 'cross_du' ? Math.max(0, Math.sin((beat / total) * TAU)) : 0;
          const swingSide = mode === 'side_swing' ? Math.sin((beat / total) * TAU) * 0.26 : 0;
          const y = pose.pelvis.y - up * 0.45 + 0.09;
          const ends: Record<Side, THREE.Vector3> = { L: pose.handL, R: pose.handR };
          for (const [side, s] of [
            ['L', 1],
            ['R', -1],
          ] as const) {
            const xBase =
              mode === 'side_swing'
                ? swingSide + s * 0.14
                : s * THREE.MathUtils.lerp(0.35, -0.12, cross);
            pose[`hand${side}`].set(
              xBase,
              y - 0.025 * Math.cos(turn) - 0.04 * cross,
              pose.pelvis.z +
                (mode === 'side_swing' ? 0.36 : 0.24) -
                0.02 * Math.sin(turn) +
                cross * (s > 0 ? 0.18 : 0.1),
            );
            pose[`elbowPole${side}`]
              .set(s * (0.42 + cross * 0.45), -0.42, -0.8 + cross * 0.3)
              .normalize();
            const handle = side === 'L' ? eq.jumpRopeHandleL : eq.jumpRopeHandleR;
            handle.visible = true;
            handle.position.copy(pose[`hand${side}`]);
            handle.rotation.set(0, s > 0 ? 0 : Math.PI, 0);
            ends[side] = pose[`hand${side}`].clone();
            ends[side].x += s * 0.09;
            if (mode === 'side_swing') ends[side].z += 0.06;
          }
          eq.jumpRopeLine.visible = true;
          const mid = ends.L.clone().lerp(ends.R, 0.5);
          const pts: THREE.Vector3[] = [];
          for (let i = 0; i <= 24; i++) {
            const u = i / 24;
            const bow = Math.pow(Math.sin(u * Math.PI), 0.62);
            const reach = Math.max(0.42, mid.y - 0.018);
            const sideBias = mode === 'side_swing' ? swingSide * 2.1 * bow : 0;
            const zLoop =
              mode === 'side_swing'
                ? mid.z + 0.34 * bow - Math.sin(turn) * bow * 0.28
                : mid.z - 0.12 * bow - Math.sin(turn) * bow * 0.82;
            pts.push(
              new THREE.Vector3(
                mid.x +
                  (THREE.MathUtils.lerp(ends.L.x, ends.R.x, u) - mid.x) * (1 + 0.35 * bow) +
                  sideBias,
                mid.y - Math.cos(turn) * bow * reach,
                zLoop,
              ),
            );
          }
          updateLinePoints(eq.jumpRopeLine, pts);
        },
      });
    },
  };
};

/** Hand-over-hand athletic low-stance sled rope pull from a distance with thick braided tether rope. */
const sledHandOverHand: TrackDrill = {
  seconds: 1.8,
  make: () =>
    act({
      total: 1.8,
      center: [0, 0.08],
      keys: [
        {
          t: 0,
          hips: [0, 0.58, -0.78],
          lean: 0.52,
          turn: 0.28,
          hands: { L: [0.06, 0.78, -0.02], R: [-0.24, 0.72, -0.66] },
          elbows: { L: [0.55, -0.65, -0.5], R: [-0.68, -0.25, -0.68] },
          feet: { L: [0.28, 0, -0.56], R: [-0.28, 0, -0.86] },
          heel: { L: 0.04, R: 0.16 },
        },
        {
          t: 0.45,
          hips: [0, 0.56, -0.82],
          lean: 0.36,
          turn: -0.26,
          hands: { L: [0.24, 0.72, -0.66], R: [-0.06, 0.78, -0.02] },
          elbows: { L: [0.68, -0.25, -0.68], R: [-0.55, -0.65, -0.5] },
          feet: { L: [0.28, 0, -0.56], R: [-0.28, 0, -0.86] },
          heel: { L: 0.04, R: 0.16 },
        },
        {
          t: 0.9,
          hips: [0, 0.58, -0.78],
          lean: 0.52,
          turn: 0.28,
          hands: { L: [0.06, 0.78, -0.02], R: [-0.24, 0.72, -0.66] },
          elbows: { L: [0.55, -0.65, -0.5], R: [-0.68, -0.25, -0.68] },
          feet: { L: [0.28, 0, -0.56], R: [-0.28, 0, -0.86] },
          heel: { L: 0.04, R: 0.16 },
        },
        {
          t: 1.35,
          hips: [0, 0.56, -0.82],
          lean: 0.36,
          turn: -0.26,
          hands: { L: [0.24, 0.72, -0.66], R: [-0.06, 0.78, -0.02] },
          elbows: { L: [0.68, -0.25, -0.68], R: [-0.55, -0.65, -0.5] },
          feet: { L: [0.28, 0, -0.56], R: [-0.28, 0, -0.86] },
          heel: { L: 0.04, R: 0.16 },
        },
      ],
      phases: [
        [0, 0],
        [0.45, 1],
        [0.9, 2],
        [1.35, 3],
      ],
      props: ({ eq }) => showTurfTrack(eq, { showLane: true, showGrid: false }),
      finish: (pose, { eq }) => {
        const sledZ = 1.36;
        const sled = eq.use('prowlerSled');
        sled.root.position.set(0, 0, sledZ);
        sled.root.rotation.y = 0;

        const ropes = eq.use('battleRopes');
        // Tuck battleRopes base neatly inside the prowler sled's center deck & weight horn
        ropes.root.position.set(0, 0, sledZ + 0.06 - 1.48);
        for (const seg of ropes.ropeR) seg.visible = false;

        const frontHand = pose.handL.z >= pose.handR.z ? pose.handL : pose.handR;
        const backHand = pose.handL.z >= pose.handR.z ? pose.handR : pose.handL;
        const sledEye = new THREE.Vector3(0, 0.12, sledZ - 0.36);
        const sideSign = backHand.x >= 0 ? 1 : -1;
        const outerDrop = new THREE.Vector3(sideSign * 0.46, 0.28, backHand.z - 0.04);
        const tailMid = new THREE.Vector3(sideSign * 0.52, 0.03, -0.96);
        const tailEnd = new THREE.Vector3(sideSign * 0.44, 0.025, -1.24);

        const segs = ropes.ropeL;
        const toLocal = (v: THREE.Vector3) => v.clone().sub(ropes.root.position);
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 6; i++) {
          const u = i / 6;
          const p = sledEye.clone().lerp(frontHand, u);
          p.y = Math.max(0.03, p.y - 0.04 * Math.sin(u * Math.PI));
          pts.push(toLocal(p));
        }
        pts.push(toLocal(frontHand.clone().lerp(backHand, 0.5)));
        pts.push(toLocal(backHand));
        pts.push(toLocal(outerDrop));
        pts.push(toLocal(tailMid));
        pts.push(toLocal(tailEnd));

        for (let i = 0; i < segs.length; i++) {
          if (i + 1 < pts.length) {
            segs[i].visible = true;
            positionSegmentBetween(segs[i], pts[i], pts[i + 1]);
          } else {
            segs[i].visible = false;
          }
        }
        pose.handPostureL = 'grip';
        pose.handPostureR = 'grip';
      },
    }),
};

/** Clean 45-degree athletic speed-push sled drive with chest-height hands on the high prowler poles. */
const sledSpeedPushTempo: TrackDrill = {
  seconds: 1.3,
  make: drill(
    {
      time: 0.42,
      contact: 0.24,
      length: 0.56,
      rise: 0,
      width: 0.1,
      through: [[0.3, [0.1, 0.2, 0.16]]],
    },
    {
      offset: [0, -0.65],
      height: 0.76,
      hipShift: 0.28,
      lean: 0.78,
      ball: 0.45,
      drive: 0,
      phases: [
        [0, 0],
        [0.14, 1],
        [0.42, 2],
        [0.64, 3],
      ],
      finish: (pose, { eq }) => {
        const z = -0.65 + 0.92;
        const { root } = eq.use('prowlerSled');
        root.position.set(0, 0, z + 0.34);
        root.rotation.y = 0;
        const down = new THREE.Vector3(0, -1, 0);
        for (const [side, s] of [
          ['L', 1],
          ['R', -1],
        ] as const) {
          pose[`hand${side}`].set(s * 0.26, 0.84, z);
          pose[`elbowPole${side}`].set(s * 0.5, -0.8, -0.3).normalize();
          pose[`handPosture${side}`] = 'grip';
          pose[`handGripAxis${side}`] = down.clone().multiplyScalar(s);
        }
        pose.headForward = new THREE.Vector3(0, -0.32, 0.95).normalize();
        clampPoseArms(pose);
      },
    },
  ),
};

/** Low-hip deep-flexion backward sled drag for quad hypertrophy. */
const lowHipReverseSled: TrackDrill = {
  seconds: 1.5,
  make: drill(
    {
      time: 0.75,
      contact: 0.85,
      length: -0.34,
      width: 0.14,
      through: [[0.3, [0.14, 0.1, -0.08]]],
    },
    {
      offset: [0, -0.35],
      height: 0.62,
      hipShift: -0.32,
      lean: -0.14,
      ball: 0.05,
      drive: 0,
      props: ({ eq, cycle01 }) => showLane(eq, false, 0.68 * cycle01, 0.68),
      phases: [
        [0, 0],
        [0.35, 1],
        [0.75, 2],
        [1.1, 3],
      ],
      finish: (pose, { eq }) => {
        const sled = eq.use('prowlerSled');
        sled.root.position.set(0, 0, 1.06);
        sled.root.rotation.y = 0;
        const { z } = pose.pelvis;
        for (const [side, s] of [
          ['L', 1],
          ['R', -1],
        ] as const) {
          pose[`hand${side}`].set(s * 0.22, 0.78, z + 0.38);
          pose[`elbowPole${side}`].set(s * 0.4, -0.9, -0.2).normalize();
        }
        clampPoseArms(pose);
        positionBandBetween(eq.use('resistanceBand'), [
          pose.handL,
          new THREE.Vector3(0.24, 0.05, 0.6),
          new THREE.Vector3(-0.24, 0.05, 0.6),
          pose.handR,
        ]);
      },
    },
  ),
};

export const CONDITIONING_DRILLS: TrackDrills = {
  // Sleds (9)
  sled_explosive_chest_press_drive: wrap(2.4, SLED_DRILLS.sled_chest_press_push),
  sled_low_drive_10m_acceleration: wrap(1.44, SLED_DRILLS.low_handle_prowler_sled_sprint),
  sled_backward_high_knee_quad_drag: wrap(1.4, SLED_DRILLS.reverse_sled_quad_drag),
  sled_lateral_shuffle_pull: wrap(1.6, SLED_DRILLS.lateral_crossover_sled_drag),
  sled_hand_over_hand_rope_pull: sledHandOverHand,
  sled_speed_push_tempo_intervals: sledSpeedPushTempo,
  tactical_low_hip_deep_knee_backward_sled_drag: lowHipReverseSled,
  tactical_lateral_crossover_rescue_sled_drag: wrap(1.6, SLED_DRILLS.lateral_crossover_sled_drag),
  tactical_heavy_breach_low_prowler_leg_drive: wrap(1.5, SLED_DRILLS.high_handle_heavy_sled_push),

  // Ergs: Treadmill, Air Bike, Stationary Bike, Rower, SkiErg (18)
  treadmill_steep_incline_power_hike: wrap(1.1, ERG_DRILLS.treadmill_hill_walk_intervals),
  treadmill_lactate_threshold_tempo: wrap(0.7, ERG_DRILLS.treadmill_recovery_jog),
  treadmill_fartlek_surge_intervals: wrap(0.62, ERG_DRILLS.treadmill_sprint_intervals),
  treadmill_thirty_thirty_vo2_sprints: wrap(0.56, ERG_DRILLS.treadmill_sprint_intervals),
  dist_run_180_spm_treadmill_cadence_lock: wrap(0.67, ERG_DRILLS.treadmill_recovery_jog),
  dist_run_uphill_8pct_threshold_forefoot_repeat: wrap(
    0.95,
    ERG_DRILLS.treadmill_hill_walk_intervals,
  ),
  dist_run_mona_fartlek_90_60_30_15_protocol: wrap(0.64, ERG_DRILLS.treadmill_sprint_intervals),
  air_bike_tabata_20_10_sprints: wrap(0.95, ERG_DRILLS.assault_bike_max_watt_sprint),
  air_bike_legs_only_quad_flush: wrap(1.05, ERG_DRILLS.stationary_bike_tabata_sprint),
  air_bike_zone2_aerobic_ride: wrap(1.3, ERG_DRILLS.assault_bike_max_watt_sprint),
  stationary_bike_high_cadence_spinups: wrap(0.85, ERG_DRILLS.stationary_bike_tabata_sprint),
  stationary_bike_heavy_seated_grinder: wrap(1.35, ERG_DRILLS.stationary_bike_standing_climb),
  rower_2k_race_pace_intervals: wrap(2.2, ERG_DRILLS.rowing_machine_500m_pace_drive),
  rower_low_stroke_power_pulls: wrap(3.1, ERG_DRILLS.rowing_machine_power_10_strokes),
  rower_250m_anaerobic_sprint_repeats: wrap(1.9, ERG_DRILLS.rowing_machine_500m_pace_drive),
  skierg_100m_max_power_sprint: wrap(1.5, ERG_DRILLS.ski_erg_double_poling_sprint),
  skierg_split_stance_pull: wrap(1.8, ERG_DRILLS.ski_erg_split_stance_pull),
  skierg_steady_aerobic_endurance: wrap(2.2, ERG_DRILLS.ski_erg_double_poling_sprint),

  // Jump Rope (5)
  jump_rope_heel_to_toe_shuffle: jumpRopeCustom('heel_toe'),
  jump_rope_crossover_double_under: wrap(1.0, JUMP_ROPE_DRILLS.jump_rope_criss_cross),
  jump_rope_side_swing_rhythm: jumpRopeCustom('side_swing'),
  jump_rope_backward_turn_conditioning: jumpRopeCustom('backward'),
  jump_rope_running_in_place_sprint: wrap(0.56, JUMP_ROPE_DRILLS.jump_rope_alternate_foot_run),

  // Battle Ropes (5)
  battle_rope_grappler_hip_throws: ropeAct(
    2.2,
    [
      {
        t: 0,
        hips: [0.06, 0.74, STAND],
        lean: 0.24,
        turn: 0.45,
        hands: { L: [0.42, 0.82, STAND + 0.36], R: [0.22, 0.84, STAND + 0.4] },
        elbows: [0.7, -0.5, -0.5],
        feet: [0.26, 0, STAND],
      },
      {
        t: 0.55,
        hips: [0, 0.86, STAND],
        lean: 0.08,
        turn: 0,
        hands: { L: [0.1, 1.54, STAND + 0.34], R: [-0.1, 1.54, STAND + 0.34] },
        feet: [0.26, 0, STAND],
      },
      {
        t: 1.1,
        hips: [-0.06, 0.74, STAND],
        lean: 0.24,
        turn: -0.45,
        hands: { L: [-0.22, 0.84, STAND + 0.4], R: [-0.42, 0.82, STAND + 0.36] },
        feet: [0.26, 0, STAND],
      },
      {
        t: 1.65,
        hips: [0, 0.86, STAND],
        lean: 0.08,
        turn: 0,
        hands: { L: [0.1, 1.54, STAND + 0.34], R: [-0.1, 1.54, STAND + 0.34] },
        feet: [0.26, 0, STAND],
      },
    ],
    [
      [0, 0],
      [0.55, 1],
      [1.1, 2],
      [1.65, 3],
    ],
    0.26,
    0,
    0.12,
  ),
  battle_rope_split_stance_waves: ropeAct(
    1.0,
    [
      {
        t: 0,
        hips: [0, 0.7, STAND - 0.04],
        lean: 0.26,
        hands: { L: [0.24, 1.06, STAND + 0.38], R: [-0.24, 0.7, STAND + 0.38] },
        elbows: [0.55, -0.65, -0.5],
        feet: { L: [0.18, 0, STAND + 0.34], R: [-0.18, 0, STAND - 0.36] },
        heel: { L: 0.02, R: 0.62 },
      },
      {
        t: 0.5,
        hips: [0, 0.7, STAND - 0.04],
        lean: 0.26,
        hands: { L: [0.24, 0.7, STAND + 0.38], R: [-0.24, 1.06, STAND + 0.38] },
        feet: { L: [0.18, 0, STAND + 0.34], R: [-0.18, 0, STAND - 0.36] },
        heel: { L: 0.02, R: 0.62 },
      },
    ],
    [
      [0, 0],
      [0.2, 1],
      [0.5, 2],
      [0.8, 3],
    ],
    0.18,
    Math.PI,
  ),
  battle_rope_reverse_lunge_waves: ropeAct(
    3.2,
    [
      {
        t: 0,
        hips: [0, 0.84, STAND],
        lean: 0.14,
        hands: { L: [0.24, 1.06, STAND + 0.38], R: [-0.24, 0.8, STAND + 0.38] },
        elbows: [0.55, -0.65, -0.5],
        feet: [0.18, 0, STAND],
      },
      {
        t: 0.8,
        hips: [0, 0.58, STAND - 0.14],
        lean: 0.18,
        hands: { L: [0.24, 0.76, STAND + 0.26], R: [-0.24, 1.02, STAND + 0.26] },
        feet: { L: [0.18, 0, STAND + 0.12], R: [-0.18, 0, STAND - 0.52] },
        heel: { L: 0.02, R: 0.78 },
      },
      {
        t: 1.6,
        hips: [0, 0.84, STAND],
        lean: 0.14,
        hands: { L: [0.24, 1.06, STAND + 0.38], R: [-0.24, 0.8, STAND + 0.38] },
        feet: [0.18, 0, STAND],
        heel: 0.02,
      },
      {
        t: 2.4,
        hips: [0, 0.58, STAND - 0.14],
        lean: 0.18,
        hands: { L: [0.24, 1.02, STAND + 0.26], R: [-0.24, 0.76, STAND + 0.26] },
        feet: { L: [0.18, 0, STAND - 0.52], R: [-0.18, 0, STAND + 0.12] },
        heel: { L: 0.78, R: 0.02 },
      },
    ],
    [
      [0, 0],
      [0.6, 1],
      [1.4, 2],
      [2.2, 3],
    ],
    0.16,
    Math.PI,
  ),
  battle_rope_side_to_side_whips: ropeAct(
    1.6,
    [
      {
        t: 0,
        hips: [0.06, 0.74, STAND],
        lean: 0.26,
        turn: 0.36,
        hands: { L: [0.42, 0.9, STAND + 0.38], R: [0.14, 0.9, STAND + 0.4] },
        elbows: [0.65, -0.55, -0.5],
        feet: [0.26, 0, STAND],
      },
      {
        t: 0.8,
        hips: [-0.06, 0.74, STAND],
        lean: 0.26,
        turn: -0.36,
        hands: { L: [-0.14, 0.9, STAND + 0.4], R: [-0.42, 0.9, STAND + 0.38] },
        feet: [0.26, 0, STAND],
      },
    ],
    [
      [0, 0],
      [0.4, 1],
      [0.8, 2],
      [1.2, 3],
    ],
    0.14,
    0,
    0.22,
  ),
  battle_rope_double_jump_slam: ropeAct(
    1.8,
    [
      {
        t: 0,
        hips: [0, 0.68, STAND],
        lean: 0.34,
        hands: [0.24, 0.76, STAND + 0.4],
        elbows: [0.6, -0.55, -0.55],
        feet: [0.22, 0, STAND],
      },
      {
        t: 0.45,
        hips: [0, 1.06, STAND],
        lean: 0.02,
        hands: [0.24, 1.72, STAND + 0.32],
        feet: [0.2, 0.2, STAND],
        heel: 0.45,
      },
      {
        t: 0.92,
        hips: [0, 0.58, STAND],
        lean: 0.48,
        hands: [0.24, 0.56, STAND + 0.44],
        feet: [0.24, 0, STAND],
        heel: 0.04,
      },
      {
        t: 1.38,
        hips: [0, 0.72, STAND],
        lean: 0.28,
        hands: [0.24, 0.82, STAND + 0.38],
        feet: [0.22, 0, STAND],
      },
    ],
    [
      [0, 0],
      [0.35, 1],
      [0.78, 2],
      [1.18, 3],
    ],
    0.32,
    0,
  ),

  // Olympic & conditioning complexes (5)
  barbell_hang_clean_to_front_squat: wrap(3.6, LIFT_DRILLS.barbell_hang_clean_to_front_squat),
  dumbbell_squat_clean_thruster_cycle: {
    seconds: 3.0,
    make: () =>
      act({
        total: 3.0,
        keys: [
          {
            t: 0,
            hips: [0, 0.62, -0.14],
            lean: 0.44,
            hands: [0.38, 0.58, 0.16],
            elbows: [0.75, -0.35, -0.55],
            feet: [0.18, 0, 0],
          },
          {
            t: 0.72,
            hips: [0, 0.52, -0.14],
            lean: 0.22,
            hands: [0.28, 1.04, 0.14],
            elbows: [0.6, -0.5, 0.62],
            feet: [0.24, 0, 0],
          },
          {
            t: 1.56,
            hips: [0, 0.89, 0],
            lean: 0,
            hands: [0.3, 1.84, 0.04],
            elbows: [0.85, -0.1, -0.45],
            feet: [0.22, 0, 0],
          },
          {
            t: 2.02,
            hips: [0, 0.88, 0],
            lean: 0.02,
            hands: [0.3, 1.84, 0.04],
            feet: [0.22, 0, 0],
          },
          {
            t: 2.52,
            hips: [0, 0.82, -0.04],
            lean: 0.12,
            hands: [0.28, 1.24, 0.14],
            elbows: [0.65, -0.55, 0.5],
            feet: [0.22, 0, 0],
          },
        ],
        phases: [
          [0, 0],
          [0.58, 1],
          [1.2, 2],
          [1.6, 3],
        ],
        finish: (pose, { eq }) => {
          eq.dumbbellL.visible = true;
          eq.dumbbellR.visible = true;
          syncDumbbellToGrip(pose, 'L', eq.dumbbellL, new THREE.Vector3(0, 0, 1));
          syncDumbbellToGrip(pose, 'R', eq.dumbbellR, new THREE.Vector3(0, 0, 1));
        },
      }),
  },
  dumbbell_devils_press_conditioning: {
    seconds: 3.6,
    make: () =>
      act({
        total: 3.6,
        center: [0, -0.25],
        kneesOut: 0.65,
        keys: [
          {
            t: 0,
            hips: [0, 0.52, -0.24],
            lean: 1.12,
            hands: [0.22, 0.09, 0.28],
            elbows: [0.65, 0.15, -0.72],
            feet: [0.4, 0, -0.06],
          },
          {
            t: 0.58,
            hips: [0, 0.34, -0.28],
            lean: 1.36,
            hands: [0.22, 0.09, 0.28],
            elbows: [0.75, 0.3, -0.58],
            feet: [0.2, 0, -1.04],
            heel: 1.0,
          },
          {
            t: 1.18,
            hips: [0, 0.58, -0.24],
            lean: 0.94,
            hands: [0.2, 0.28, 0.2],
            elbows: [0.65, -0.25, -0.7],
            feet: [0.4, 0, -0.04],
            heel: 0.04,
          },
          {
            t: 1.68,
            hips: [0, 0.84, -0.04],
            lean: 0.26,
            hands: [0.28, 0.94, 0.34],
            elbows: [0.7, -0.4, -0.55],
            feet: [0.34, 0, 0],
          },
          {
            t: 2.25,
            hips: [0, 0.89, 0],
            lean: 0,
            hands: [0.32, 1.84, 0.06],
            elbows: [0.85, -0.1, -0.45],
            feet: [0.26, 0, 0],
          },
          {
            t: 2.65,
            hips: [0, 0.88, 0],
            lean: 0.02,
            hands: [0.32, 1.84, 0.06],
            elbows: [0.85, -0.1, -0.45],
            feet: [0.26, 0, 0],
          },
          {
            t: 3.15,
            hips: [0, 0.68, -0.18],
            lean: 0.78,
            hands: [0.28, 0.64, 0.34],
            elbows: [0.75, -0.35, -0.55],
            feet: [0.38, 0, -0.06],
          },
        ],
        phases: [
          [0, 0],
          [0.95, 1],
          [1.5, 2],
          [2.1, 3],
        ],
        finish: (pose, { eq }) => {
          eq.dumbbellL.visible = true;
          eq.dumbbellR.visible = true;
          syncDumbbellToGrip(pose, 'L', eq.dumbbellL, new THREE.Vector3(0, 0, 1));
          syncDumbbellToGrip(pose, 'R', eq.dumbbellR, new THREE.Vector3(0, 0, 1));
        },
      }),
  },
  med_ball_burpee_overhead_slam: {
    seconds: 3.4,
    make: () =>
      act({
        total: 3.4,
        center: [0, -0.25],
        kneesOut: 0.6,
        keys: [
          {
            t: 0,
            hips: [0, 0.9, 0],
            lean: -0.04,
            hands: { L: [0.15, 1.84, 0.26], R: [-0.15, 1.84, 0.26] },
            elbows: [0.8, -0.1, -0.4],
            feet: [0.22, 0, 0],
            heel: 0.35,
          },
          {
            t: 0.58,
            hips: [0, 0.54, -0.24],
            lean: 1.05,
            hands: { L: [0.16, 0.22, 0.34], R: [-0.16, 0.22, 0.34] },
            elbows: [0.75, -0.25, -0.6],
            feet: [0.28, 0, -0.02],
            heel: 0.04,
          },
          {
            t: 1.2,
            hips: [0, 0.42, -0.2],
            lean: 1.24,
            hands: { L: [0.16, 0.26, 0.34], R: [-0.16, 0.26, 0.34] },
            elbows: [0.7, 0.1, -0.7],
            feet: [0.16, 0, -1.0],
            heel: 1.0,
          },
          {
            t: 1.75,
            hips: [0, 0.42, -0.2],
            lean: 1.24,
            hands: { L: [0.16, 0.26, 0.34], R: [-0.16, 0.26, 0.34] },
            feet: [0.16, 0, -1.0],
            heel: 1.0,
          },
          {
            t: 2.35,
            hips: [0, 0.54, -0.24],
            lean: 1.05,
            hands: { L: [0.16, 0.24, 0.34], R: [-0.16, 0.24, 0.34] },
            feet: [0.28, 0, -0.02],
            heel: 0.04,
          },
          {
            t: 2.95,
            hips: [0, 0.88, 0],
            lean: 0,
            hands: { L: [0.15, 1.56, 0.22], R: [-0.15, 1.56, 0.22] },
            feet: [0.22, 0, 0],
          },
        ],
        phases: [
          [0, 0],
          [0.45, 1],
          [1.05, 2],
          [2.2, 3],
        ],
        finish: withMedBall,
      }),
  },
  bodyweight_sprawl_to_tuck_jump: {
    seconds: 2.8,
    make: () =>
      act({
        total: 2.8,
        center: [0, -0.25],
        kneesOut: 0.82,
        keys: [
          {
            t: 0,
            hips: [0, 0.8, -0.04],
            lean: 0.16,
            arms: [0.4, 0.8, 0.16],
            feet: [0.26, 0, -0.02],
          },
          {
            t: 0.42,
            hips: [0, 0.54, -0.26],
            lean: 1.0,
            hands: [0.18, 0.04, 0.34],
            elbows: [0.65, 0.1, -0.75],
            feet: [0.4, 0, -0.06],
          },
          {
            t: 0.92,
            hips: [0, 0.32, -0.22],
            lean: 0.86,
            hands: [0.24, 0.04, 0.28],
            elbows: [0.65, 0.15, -0.72],
            feet: [0.26, 0, -1.04],
            heel: 1.02,
          },
          {
            t: 1.48,
            hips: [0, 0.56, -0.18],
            lean: 0.82,
            hands: [0.26, 0.62, -0.16],
            feet: [0.26, 0, -0.02],
            heel: 0.06,
          },
          {
            t: 1.96,
            hips: [0, 1.14, -0.02],
            lean: 0.2,
            hands: [0.26, 1.38, 0.3],
            elbows: [0.65, -0.4, -0.6],
            feet: [0.16, 0.62, 0.08],
            heel: 0.4,
            knees: [0.16, 0.65, 0.74],
          },
          {
            t: 2.38,
            hips: [0, 0.66, -0.08],
            lean: 0.34,
            hands: [0.26, 0.96, 0.24],
            feet: [0.26, 0, -0.02],
            heel: 0.06,
          },
        ],
        phases: [
          [0, 0],
          [1.2, 1],
          [1.75, 2],
          [2.25, 3],
        ],
        finish: (pose) => {
          for (const side of SIDES) {
            pose[`handPosture${side}`] = pose[`hand${side}`].y < 0.12 ? 'flat' : 'fist';
          }
        },
      }),
  },
};
