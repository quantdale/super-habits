import * as THREE from 'three';
import {
  computeCurvedSpineMid,
  keyframes,
  makeStandingBase,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  mountHeldEquipment,
  placeAgilityCones,
  placeMiniHurdles,
  showTurfTrack,
  transformPoseWorld,
  V_NZ,
  V_Y,
  V_Z,
  type HeldEquipKind,
} from '@/reboot/workout/studio3d/animations/builders/common';

export type TrackCourtMartialKind =
  // Track & Field Athletics (9)
  | 'track_mach_a_skip'
  | 'track_mach_b_skip'
  | 'track_straight_leg_bound'
  | 'track_block_start'
  | 'track_wall_sprint_switch'
  | 'track_hurdle_walkover'
  | 'track_long_jump_pop'
  | 'track_shot_put_glide'
  | 'track_javelin_crossover'
  // Racquet, Court, Field, Ice, Aquatic & Fencing Sports (11)
  | 'racquet_split_forehand'
  | 'racquet_two_hand_backhand'
  | 'racquet_overhead_smash'
  | 'court_closeout_chop'
  | 'court_triple_threat_jab'
  | 'field_db_backpedal_break'
  | 'field_lineman_getoff'
  | 'ice_slideboard_skater'
  | 'ice_hockey_slapshot'
  | 'fencing_en_garde_lunge'
  | 'archery_draw_anchor'
  // Traditional Martial Arts Kihon, Kicks & Grappling Chains (8)
  | 'martial_horse_stance_punch'
  | 'martial_zenkutsu_lunge_punch'
  | 'martial_side_kick_yoko'
  | 'martial_back_kick_ushiro'
  | 'martial_axe_crescent_kick'
  | 'judo_uchikomi_turn_in'
  | 'wrestling_sitout_hip_heist'
  | 'swim_stroke_catch_pull';

export type TrackCourtMartialSpec = {
  kind: TrackCourtMartialKind;
  equip?: HeldEquipKind;
  rom?: number;
  isHold?: boolean;
  variant?: number;
};

const HOLD_ANCHOR: Record<TrackCourtMartialKind, number> = {
  track_mach_a_skip: 0.25,
  track_mach_b_skip: 0.24,
  track_straight_leg_bound: 0.25,
  track_block_start: 0.56,
  track_wall_sprint_switch: 0.25,
  track_hurdle_walkover: 0.125,
  track_long_jump_pop: 0.48,
  track_shot_put_glide: 0.56,
  track_javelin_crossover: 0.56,
  racquet_split_forehand: 0.64,
  racquet_two_hand_backhand: 0.64,
  racquet_overhead_smash: 0.56,
  court_closeout_chop: 0.54,
  court_triple_threat_jab: 0.5,
  field_db_backpedal_break: 0.62,
  field_lineman_getoff: 0.56,
  ice_slideboard_skater: 0.25,
  ice_hockey_slapshot: 0.52,
  fencing_en_garde_lunge: 0.52,
  archery_draw_anchor: 0.5,
  martial_horse_stance_punch: 0.25,
  martial_zenkutsu_lunge_punch: 0.5,
  martial_side_kick_yoko: 0.5,
  martial_back_kick_ushiro: 0.5,
  martial_axe_crescent_kick: 0.46,
  judo_uchikomi_turn_in: 0.5,
  wrestling_sitout_hip_heist: 0.5,
  swim_stroke_catch_pull: 0.25,
};

/** Sets an orthonormal 0.44m trunk frame from pelvis with yaw, forward pitch, and lateral tilt. */
function applyTorsoOrientation(
  pose: RigPose,
  yawRad: number,
  pitchForwardRad: number,
  lateralTiltRad = 0,
  archOffset = 0.012,
): { spineUp: THREE.Vector3; chestFwd: THREE.Vector3; chestRight: THREE.Vector3 } {
  const cy = Math.cos(yawRad);
  const sy = Math.sin(yawRad);
  const horizFwd = new THREE.Vector3(sy, 0, cy);
  const horizRight = new THREE.Vector3(-cy, 0, sy);

  const cp = Math.cos(pitchForwardRad);
  const sp = Math.sin(pitchForwardRad);
  const ct = Math.cos(lateralTiltRad);
  const st = Math.sin(lateralTiltRad);

  const spineUp = new THREE.Vector3()
    .addScaledVector(V_Y, cp * ct)
    .addScaledVector(horizFwd, sp * ct)
    .addScaledVector(horizRight, st)
    .normalize();

  const chestRight = horizRight
    .clone()
    .addScaledVector(spineUp, -horizRight.dot(spineUp))
    .normalize();
  const chestFwd = new THREE.Vector3().crossVectors(spineUp, chestRight).normalize();

  pose.ribcage.copy(pose.pelvis).addScaledVector(spineUp, 0.44);
  pose.head.copy(pose.ribcage).addScaledVector(spineUp, 0.2);
  pose.torsoForward.copy(chestFwd);
  pose.torsoRight.copy(chestRight);
  pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, chestFwd, archOffset);
  return { spineUp, chestFwd, chestRight };
}

/** Converts torso-local offsets (rightX, upY, fwdZ) relative to ribcage into world coordinates. */
function torsoPoint(
  pose: RigPose,
  spineUp: THREE.Vector3,
  rightX: number,
  upY: number,
  fwdZ: number,
): THREE.Vector3 {
  return pose.ribcage
    .clone()
    .addScaledVector(pose.torsoRight, rightX)
    .addScaledVector(spineUp, upY)
    .addScaledVector(pose.torsoForward, fwdZ);
}

/** Smooth C1 raised-cosine window on [0, 1] peaking at 1 when u = 0.5, with zero slope at 0 and 1. */
function raisedBell01(u: number): number {
  const c = Math.max(0, Math.min(1, u));
  return 0.5 - 0.5 * Math.cos(c * Math.PI * 2);
}

/** Smooth C1 half-cosine step from 0 to 1 on [0, 1]. */
function cosineStep01(u: number): number {
  const c = Math.max(0, Math.min(1, u));
  return 0.5 - 0.5 * Math.cos(c * Math.PI);
}

export function createTrackCourtMartialEvaluator(spec: TrackCourtMartialSpec): ExerciseEvaluator {
  const { kind, equip = 'none', rom = 1, isHold = false, variant = 0 } = spec;
  const rScale = THREE.MathUtils.clamp(rom, 0.65, 1.2);

  return ({ phaseIndex, cycle01, eq }) => {
    const rawT = ((cycle01 % 1) + 1) % 1;
    const rawRad = rawT * Math.PI * 2;
    const t = isHold ? (((HOLD_ANCHOR[kind] + Math.sin(rawRad) * 0.012) % 1) + 1) % 1 : rawT;
    const rad = t * Math.PI * 2;
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);
    const wave = 0.5 - 0.5 * cos;

    // =========================================================================
    // A. TRACK & FIELD ATHLETICS (9)
    // =========================================================================

    if (kind === 'track_mach_a_skip' || kind === 'track_mach_b_skip') {
      showTurfTrack(eq, {
        scrollCycle: isHold ? 0 : rawT * 2,
        scrollDir: -1,
        showLane: true,
        showGrid: false,
      });

      const isL = t < 0.5;
      const u = isL ? t * 2 : (t - 0.5) * 2;
      const bell = raisedBell01(u);
      const isMarch = variant === 1 && kind === 'track_mach_a_skip';
      const skipBounce = isMarch
        ? 0.012 * bell
        : Math.pow(Math.max(0, Math.sin(t * Math.PI * 4)), 1.2) * 0.075 * rScale;

      const pose = makeStandingBase(0.86 + skipBounce, 0.07, 0.15);
      const zDrift = sin * 0.07 * rScale;

      let liftL = 0;
      let liftR = 0;
      let zFootL = 0.02;
      let zFootR = 0.02;

      if (kind === 'track_mach_a_skip') {
        if (isL) {
          liftL = bell * 0.31 * rScale;
          zFootL = 0.02 + bell * 0.13 * rScale;
          zFootR = 0.02 - bell * 0.06;
        } else {
          liftR = bell * 0.31 * rScale;
          zFootR = 0.02 + bell * 0.13 * rScale;
          zFootL = 0.02 - bell * 0.06;
        }
      } else {
        // Mach B-Skip: chamber knee high -> extend lower leg forward -> active claw/paw back under CoM
        const pawExtension =
          bell * (0.14 + 0.28 * Math.sin(THREE.MathUtils.clamp((u - 0.18) / 0.72, 0, 1) * Math.PI));
        const pawHeight = bell * (0.3 - 0.06 * cosineStep01((u - 0.45) / 0.45)) * rScale;
        if (isL) {
          liftL = pawHeight;
          zFootL = 0.02 + pawExtension * rScale;
          zFootR = 0.02 - bell * 0.08;
        } else {
          liftR = pawHeight;
          zFootR = 0.02 + pawExtension * rScale;
          zFootL = 0.02 - bell * 0.08;
        }
      }

      pose.footL.set(0.15, 0.006 + skipBounce * 0.45 + liftL, zFootL);
      pose.footR.set(-0.15, 0.006 + skipBounce * 0.45 + liftR, zFootR);
      pose.kneePoleL.set(0.08, 0.42, 0.9).normalize();
      pose.kneePoleR.set(-0.08, 0.42, 0.9).normalize();
      pose.footForwardL = new THREE.Vector3(0, liftL > 0.08 ? 0.22 : 0, 1).normalize();
      pose.footForwardR = new THREE.Vector3(0, liftR > 0.08 ? 0.22 : 0, 1).normalize();

      // Opposite sprinter cheek-to-hip-pocket arm drive
      const armSwing = (isL ? 1 : -1) * bell * rScale;
      pose.handL.set(0.26, 1.04 - armSwing * 0.18, 0.08 - armSwing * 0.24);
      pose.handR.set(-0.26, 1.04 + armSwing * 0.18, 0.08 + armSwing * 0.24);
      pose.elbowPoleL.set(0.58, -0.45, -0.68).normalize();
      pose.elbowPoleR.set(-0.58, -0.45, -0.68).normalize();
      pose.handPostureL = 'fist';
      pose.handPostureR = 'fist';

      transformPoseWorld(pose, 0, 0, zDrift, 0);
      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
      return { pose, phaseIndex, contraction01: 0.55 + bell * 0.4, cycle01 };
    }

    if (kind === 'track_straight_leg_bound') {
      showTurfTrack(eq, {
        scrollCycle: isHold ? 0 : rawT * 2,
        scrollDir: -1,
        showLane: true,
        showGrid: false,
      });

      // Prime-time scissor straight-leg bounds: stiff hip flexion/extension with minimal knee bend
      const scissor = sin * rScale;
      const flight = Math.pow(Math.abs(sin), 1.3) * 0.075 * rScale;
      const pose = makeStandingBase(0.84 + flight, 0.06, 0.15);

      const angL = scissor * 0.46;
      const angR = -scissor * 0.46;
      const legR = 0.775;
      const yL = Math.max(
        0.006,
        pose.pelvis.y - 0.058 - Math.cos(angL) * legR + Math.max(0, scissor) * 0.05,
      );
      const yR = Math.max(
        0.006,
        pose.pelvis.y - 0.058 - Math.cos(angR) * legR + Math.max(0, -scissor) * 0.05,
      );

      pose.footL.set(0.15, yL, Math.sin(angL) * legR);
      pose.footR.set(-0.15, yR, Math.sin(angR) * legR);
      pose.kneePoleL.set(0.08, 0.18, 0.98).normalize();
      pose.kneePoleR.set(-0.08, 0.18, 0.98).normalize();
      pose.footForwardL = new THREE.Vector3(0, Math.max(0, scissor) * 0.28, 1).normalize();
      pose.footForwardR = new THREE.Vector3(0, Math.max(0, -scissor) * 0.28, 1).normalize();

      const armPump = variant === 1 ? 0.34 : 0.28;
      pose.handL.set(0.27, 1.06 - scissor * armPump * 0.55, 0.12 - scissor * armPump);
      pose.handR.set(-0.27, 1.06 + scissor * armPump * 0.55, 0.12 + scissor * armPump);
      pose.elbowPoleL.set(0.56, -0.45, -0.7).normalize();
      pose.elbowPoleR.set(-0.56, -0.45, -0.7).normalize();
      pose.handPostureL = 'fist';
      pose.handPostureR = 'fist';

      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
      return { pose, phaseIndex, contraction01: 0.6 + Math.abs(sin) * 0.35, cycle01 };
    }

    if (kind === 'track_block_start') {
      showTurfTrack(eq, { showGrid: true, showLane: true });
      const drive =
        keyframes(t, [
          [0, 0],
          [0.16, 0],
          [0.54, 1],
          [0.7, 1],
        ]) * rScale;

      const pose = makeStandingBase(0.62 + drive * 0.18, 0.6, 0.16);
      pose.pelvis.set(0, 0.61 + drive * 0.18, -0.42 + drive * 0.5);
      // Set crouch pitch (~96 deg forward-down) exploding into 45-deg acceleration lean (~0.78 rad)
      const pitch = THREE.MathUtils.lerp(1.56, 0.76, drive);
      const { spineUp } = applyTorsoOrientation(pose, 0, pitch, 0, 0.01);
      pose.head.copy(pose.ribcage).addScaledVector(spineUp, 0.19);
      pose.headForward = new THREE.Vector3(0, -0.55 + drive * 0.35, 0.84).normalize();

      // Front block leg (L) drives into full triple-extension while rear leg (R) punches through
      pose.footL.set(0.16, 0.02 + drive * 0.01, -0.34);
      pose.footR.set(
        -0.16,
        THREE.MathUtils.lerp(0.035, 0.28, drive),
        THREE.MathUtils.lerp(-0.66, 0.34, drive),
      );
      pose.kneePoleL.set(0.12, 0.25, 0.96).normalize();
      pose.kneePoleR.set(-0.12, 0.45, 0.88).normalize();
      pose.footForwardL = new THREE.Vector3(0, -0.45, 0.89).normalize();
      pose.footForwardR = new THREE.Vector3(0, -0.3 + drive * 0.45, 0.95).normalize();

      // 4-point fingertip bridge (variant 0) vs 3-point start (variant 1) ripping into sprint arms
      const startHandL =
        variant === 1 ? new THREE.Vector3(0.28, 0.66, -0.46) : new THREE.Vector3(0.26, 0.038, 0.02);
      const endHandL = new THREE.Vector3(0.26, 1.24, 0.56);
      const startHandR = new THREE.Vector3(-0.26, 0.038, 0.02);
      const endHandR = new THREE.Vector3(-0.28, 0.86, -0.14);

      pose.handL.lerpVectors(startHandL, endHandL, drive);
      pose.handR.lerpVectors(startHandR, endHandR, drive);
      pose.elbowPoleL.set(0.72, 0.22 - drive * 0.5, -0.65).normalize();
      pose.elbowPoleR.set(-0.72, 0.22 - drive * 0.4, -0.65).normalize();
      pose.handPostureL = drive < 0.25 && variant !== 1 ? 'flat' : 'fist';
      pose.handPostureR = drive < 0.25 ? 'flat' : 'fist';

      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
      return { pose, phaseIndex, contraction01: 0.4 + drive * 0.6, cycle01 };
    }

    if (kind === 'track_wall_sprint_switch') {
      const wall = eq.use('studioWall');
      wall.root.position.set(0, 0, 0);
      showTurfTrack(eq, { showGrid: false, showLane: true });

      // Author facing +Z, then yaw 180 deg so athlete faces studioWall at z = -0.395 unobstructed!
      const driveL =
        (variant === 1 ? raisedBell01((t * 2) % 1) * (t < 0.5 ? 1 : 0) : Math.max(0, sin)) * rScale;
      const driveR =
        (variant === 1 ? raisedBell01((t * 2) % 1) * (t >= 0.5 ? 1 : 0) : Math.max(0, -sin)) *
        rScale;

      const pose = makeStandingBase(0.76, 0.72, 0.15);
      pose.pelvis.set(0, 0.75, -0.35);
      applyTorsoOrientation(pose, 0, 0.73, 0, 0.008);

      // Hands braced cleanly on front face of studioWall (z = -0.395 after Math.PI yaw -> local z = +0.362)
      pose.handL.set(0.24, 1.13, 0.362);
      pose.handR.set(-0.24, 1.13, 0.362);
      pose.elbowPoleL.set(0.58, -0.76, -0.28).normalize();
      pose.elbowPoleR.set(-0.58, -0.76, -0.28).normalize();
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handForwardL = V_Y.clone();
      pose.handForwardR = V_Y.clone();
      pose.handPalmNormalL = V_NZ.clone();
      pose.handPalmNormalR = V_NZ.clone();

      // Straight posterior plank line from rear ball-of-foot (-0.66) with snappy high-knee drive
      pose.footL.set(0.15, 0.032 + driveL * 0.29, -0.66 + driveL * 0.48);
      pose.footR.set(-0.15, 0.032 + driveR * 0.29, -0.66 + driveR * 0.48);
      pose.kneePoleL.set(0.08, 0.38, 0.92).normalize();
      pose.kneePoleR.set(-0.08, 0.38, 0.92).normalize();
      pose.footForwardL = new THREE.Vector3(0, -0.45 + driveL * 0.65, 0.89).normalize();
      pose.footForwardR = new THREE.Vector3(0, -0.45 + driveR * 0.65, 0.89).normalize();

      transformPoseWorld(pose, 0, 0, 0, Math.PI);
      return { pose, phaseIndex, contraction01: 0.55 + Math.max(driveL, driveR) * 0.4, cycle01 };
    }

    if (kind === 'track_hurdle_walkover') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      // Center mini-hurdle oriented along Z at x = 0 (bar height y = 0.21m, width x in [-0.08, +0.08])
      // Optional flanking visual mini-hurdle well behind athlete for variant 1
      placeMiniHurdles(
        eq,
        variant === 1
          ? [
              [0, 0.02, Math.PI / 2],
              [0, -0.82, Math.PI / 2],
            ]
          : [[0, 0.02, Math.PI / 2]],
      );

      // 4-beat uncrossed lateral lead & trail hip-abducted hurdle walkover across x = 0:
      // Foot lifts vertically BEFORE crossing x = 0 (u in [0.18..0.82]) so shoes clear the 0.21m bar by >22cm!
      let footLX = 0.38;
      let footRX = 0.2;
      let footLY = 0.006;
      let footRY = 0.006;
      let footLZ = 0.02;
      let footRZ = 0.02;
      let pelX = 0.28;
      let abdL = 0;
      let abdR = 0;

      const hurdleArc = (u: number) => {
        const b = raisedBell01(u);
        return b * (1.42 - 0.42 * b);
      };
      const hurdleCrossStep = (u: number) =>
        cosineStep01(THREE.MathUtils.clamp((u - 0.18) / 0.64, 0, 1));

      if (t < 0.25) {
        const u = t / 0.25;
        const s = hurdleCrossStep(u);
        const arc = hurdleArc(u);
        footRX = THREE.MathUtils.lerp(0.2, -0.38, s);
        footRY = 0.006 + arc * 0.48 * rScale;
        footRZ = 0.02 + arc * 0.08;
        footLX = 0.38;
        pelX = THREE.MathUtils.lerp(0.28, -0.01, cosineStep01(u));
        abdR = arc;
      } else if (t < 0.5) {
        const u = (t - 0.25) / 0.25;
        const s = hurdleCrossStep(u);
        const arc = hurdleArc(u);
        footRX = -0.38;
        footLX = THREE.MathUtils.lerp(0.38, -0.2, s);
        footLY = 0.006 + arc * 0.48 * rScale;
        footLZ = 0.02 + arc * 0.1;
        pelX = THREE.MathUtils.lerp(-0.01, -0.28, cosineStep01(u));
        abdL = arc;
      } else if (t < 0.75) {
        const u = (t - 0.5) / 0.25;
        const s = hurdleCrossStep(u);
        const arc = hurdleArc(u);
        footRX = -0.38;
        footLX = THREE.MathUtils.lerp(-0.2, 0.38, s);
        footLY = 0.006 + arc * 0.48 * rScale;
        footLZ = 0.02 + arc * 0.1;
        pelX = THREE.MathUtils.lerp(-0.28, 0.01, cosineStep01(u));
        abdL = arc;
      } else {
        const u = (t - 0.75) / 0.25;
        const s = hurdleCrossStep(u);
        const arc = hurdleArc(u);
        footLX = 0.38;
        footRX = THREE.MathUtils.lerp(-0.38, 0.2, s);
        footRY = 0.006 + arc * 0.48 * rScale;
        footRZ = 0.02 + arc * 0.08;
        pelX = THREE.MathUtils.lerp(0.01, 0.28, cosineStep01(u));
        abdR = arc;
      }

      const activeArc = Math.max(abdL, abdR);
      const pose = makeStandingBase(0.79, 0.08, 0.16);
      pose.pelvis.x = pelX;
      applyTorsoOrientation(pose, 0, 0.08, 0, 0.012);

      pose.footL.set(footLX, footLY, footLZ);
      pose.footR.set(footRX, footRY, footRZ);
      pose.kneePoleL.set(0.18 + abdL * 0.58, 0.45 + abdL * 0.2, 0.85 - abdL * 0.35).normalize();
      pose.kneePoleR.set(-0.18 - abdR * 0.58, 0.45 + abdR * 0.2, 0.85 - abdR * 0.35).normalize();

      // Sprinter balance arms cleanly above hip/hurdle height
      pose.handL.set(pelX + 0.27, 1.08 + abdR * 0.18, 0.16 + abdR * 0.14);
      pose.handR.set(pelX - 0.27, 1.08 + abdL * 0.18, 0.16 + abdL * 0.14);
      pose.elbowPoleL.set(0.62, -0.45, -0.64).normalize();
      pose.elbowPoleR.set(-0.62, -0.45, -0.64).normalize();

      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
      return { pose, phaseIndex, contraction01: 0.5 + activeArc * 0.45, cycle01 };
    }

    if (kind === 'track_long_jump_pop') {
      showTurfTrack(eq, { showGrid: true, showLane: true });
      const mirror = variant === 1 ? -1 : 1;

      // Penultimate sink (t ~ 0.18) -> explosive single-leg vertical pop (t ~ 0.48) -> soft land & reset
      const sink = t < 0.34 ? raisedBell01(t / 0.34) : 0;
      const pop = t >= 0.26 && t < 0.76 ? raisedBell01((t - 0.26) / 0.5) : 0;
      const forwardProg = keyframes(t, [
        [0, 0],
        [0.24, 0.28],
        [0.62, 1],
        [0.74, 1],
      ]);

      const air = pop * 0.28 * rScale;
      const pelZ = THREE.MathUtils.lerp(-0.26, 0.22, forwardProg) * rScale;
      const pose = makeStandingBase(0.85 - sink * 0.13 + air, 0.14 + sink * 0.14 - pop * 0.1, 0.16);
      pose.pelvis.z = pelZ;
      applyTorsoOrientation(pose, 0, 0.12 + sink * 0.14 - pop * 0.08, 0, 0.015);

      const takeoffFoot = new THREE.Vector3(
        mirror * 0.14,
        0.006 + air * 0.92,
        pelZ + 0.04 - pop * 0.06,
      );
      const driveFoot = new THREE.Vector3(
        -mirror * 0.15,
        0.006 + air + pop * 0.34 * rScale,
        pelZ - 0.12 * (1 - pop) + pop * 0.26,
      );

      if (mirror === 1) {
        pose.footL.copy(takeoffFoot);
        pose.footR.copy(driveFoot);
      } else {
        pose.footR.copy(takeoffFoot);
        pose.footL.copy(driveFoot);
      }
      pose.kneePoleL.set(0.1, 0.4, 0.91).normalize();
      pose.kneePoleR.set(-0.1, 0.4, 0.91).normalize();

      // Double-arm gather back during penultimate sink -> opposite high overhead punch on takeoff
      const punchHand = new THREE.Vector3(
        mirror * 0.24,
        pose.ribcage.y - 0.18 - sink * 0.1 + pop * 0.56,
        pelZ + 0.1 - sink * 0.22 + pop * 0.2,
      );
      const blockHand = new THREE.Vector3(
        -mirror * 0.26,
        pose.ribcage.y - 0.18 - sink * 0.1 + pop * 0.24,
        pelZ + 0.1 - sink * 0.2 + pop * 0.16,
      );
      if (mirror === 1) {
        pose.handL.copy(punchHand);
        pose.handR.copy(blockHand);
      } else {
        pose.handR.copy(punchHand);
        pose.handL.copy(blockHand);
      }
      pose.elbowPoleL.set(0.62, -0.45, -0.64).normalize();
      pose.elbowPoleR.set(-0.62, -0.45, -0.64).normalize();
      pose.handPostureL = 'fist';
      pose.handPostureR = 'fist';

      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
      return { pose, phaseIndex, contraction01: 0.45 + pop * 0.55, cycle01 };
    }

    if (kind === 'track_shot_put_glide') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const drive = keyframes(t, [
        [0, 0],
        [0.18, 0],
        [0.56, 1],
        [0.7, 1],
      ]);

      // Coiled back-facing crouch (-145 deg yaw at z = -0.22) exploding 180 deg into 40-deg high put (+0.32 yaw)
      const yaw = THREE.MathUtils.lerp(-2.52, 0.34, drive);
      const pelZ = THREE.MathUtils.lerp(-0.22, 0.16, drive) * rScale;
      const pelY = THREE.MathUtils.lerp(0.71, 0.89, drive);
      const pitch = THREE.MathUtils.lerp(0.42, -0.08, drive);

      const pose = makeStandingBase(pelY, 0.1, 0.22);
      pose.pelvis.set(0, pelY, pelZ);
      const { spineUp } = applyTorsoOrientation(pose, yaw, pitch, 0, 0.018);

      // Hips lead shoulders during rotational snap
      const hipYaw = yaw + Math.sin(drive * Math.PI) * 0.24;
      pose.pelvisForward = new THREE.Vector3(Math.sin(hipYaw), 0, Math.cos(hipYaw)).normalize();
      pose.pelvisRight = new THREE.Vector3(-Math.cos(hipYaw), 0, Math.sin(hipYaw)).normalize();

      pose.footR.set(-0.18, 0.006, pelZ - 0.12);
      pose.footL.set(
        THREE.MathUtils.lerp(0.14, 0.22, drive),
        0.006 + Math.sin(drive * Math.PI) * 0.04,
        pelZ + THREE.MathUtils.lerp(-0.32, 0.26, drive),
      );
      pose.kneePoleL.set(0.22, 0.35, 0.91).normalize();
      pose.kneePoleR.set(-0.22, 0.35, 0.91).normalize();

      // Right shot hand tucked cleanly outside right shoulder/jaw -> punching skyward at 40 deg!
      const extraClear = equip !== 'none' ? 0.08 : 0;
      const coilR = torsoPoint(pose, spineUp, 0.25 + extraClear, 0.12, 0.14 + extraClear);
      const putR = torsoPoint(pose, spineUp, 0.16, 0.36 * rScale, 0.44 * rScale);
      pose.handR.lerpVectors(coilR, putR, drive);

      // Left non-throwing arm wraps in front then sweeps wide-back as rotational block!
      const coilL = torsoPoint(pose, spineUp, -0.14, 0.04, 0.32);
      const blockL = torsoPoint(pose, spineUp, -0.36, -0.02, -0.08);
      pose.handL.lerpVectors(coilL, blockL, drive);

      pose.elbowPoleR
        .copy(pose.torsoRight)
        .multiplyScalar(0.9)
        .addScaledVector(V_Y, 0.25)
        .addScaledVector(pose.torsoForward, -0.35)
        .normalize();
      pose.elbowPoleL
        .copy(pose.torsoRight)
        .multiplyScalar(-0.85)
        .addScaledVector(V_Y, -0.35)
        .addScaledVector(pose.torsoForward, -0.38)
        .normalize();
      pose.handPostureR = 'fist';
      pose.handPostureL = 'neutral';

      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { activeSide: 'R' });
      return { pose, phaseIndex, contraction01: 0.35 + drive * 0.65, cycle01 };
    }

    if (kind === 'track_javelin_crossover') {
      showTurfTrack(eq, { showGrid: true, showLane: true });
      const throwPhase = keyframes(t, [
        [0, 0],
        [0.32, 0.28],
        [0.62, 1],
        [0.74, 1],
      ]);

      // Side-on impulse stride (-1.15 rad) planting front block leg and whipping chest open (+0.22 rad)
      const yaw = THREE.MathUtils.lerp(-1.15, 0.22, cosineStep01((throwPhase - 0.15) / 0.85));
      const pelZ = THREE.MathUtils.lerp(-0.28, 0.14, throwPhase) * rScale;
      const pelY = 0.83 - Math.sin(throwPhase * Math.PI) * 0.06;
      const pitch = THREE.MathUtils.lerp(-0.08, 0.22, cosineStep01((throwPhase - 0.3) / 0.7));

      const pose = makeStandingBase(pelY, 0.1, 0.2);
      pose.pelvis.set(0, pelY, pelZ);
      const { spineUp } = applyTorsoOrientation(pose, yaw, pitch, 0, 0.02);

      // Clean Z-separated crossover impulse step into firm front left block plant (zero leg collision!)
      pose.footR.set(-0.18, 0.006, pelZ - 0.14);
      pose.footL.set(
        0.18,
        0.006 + Math.sin(Math.min(1, throwPhase * 1.8) * Math.PI) * 0.07,
        pelZ + THREE.MathUtils.lerp(0.14, 0.38, throwPhase),
      );
      pose.kneePoleL.set(0.15, 0.3, 0.94).normalize();
      pose.kneePoleR.set(-0.25, 0.3, 0.92).normalize();

      // Long straight rear-arm javelin draw -> high overhead whip -> forward release follow-through
      const whipArc = Math.sin(throwPhase * Math.PI);
      const drawR = torsoPoint(pose, spineUp, 0.38, 0.14, -0.22);
      const releaseR = torsoPoint(pose, spineUp, 0.18, 0.22, 0.46);
      pose.handR.lerpVectors(drawR, releaseR, throwPhase);
      pose.handR.y += whipArc * 0.24 * rScale;
      pose.handR.addScaledVector(pose.torsoRight, whipArc * 0.08);

      const aimL = torsoPoint(pose, spineUp, -0.22, 0.2, 0.36);
      const blockL = torsoPoint(pose, spineUp, -0.32, -0.06, 0.12);
      pose.handL.lerpVectors(aimL, blockL, throwPhase);

      pose.elbowPoleR
        .copy(pose.torsoRight)
        .multiplyScalar(0.85)
        .addScaledVector(V_Y, 0.45)
        .addScaledVector(pose.torsoForward, 0.25)
        .normalize();
      pose.elbowPoleL
        .copy(pose.torsoRight)
        .multiplyScalar(-0.8)
        .addScaledVector(V_Y, -0.45)
        .addScaledVector(pose.torsoForward, -0.4)
        .normalize();
      pose.handPostureR = 'grip';

      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { activeSide: 'R' });
      return { pose, phaseIndex, contraction01: 0.4 + throwPhase * 0.6, cycle01 };
    }

    // =========================================================================
    // B. RACQUET, COURT, FIELD, ICE, AQUATIC & FENCING SPORTS (11)
    // =========================================================================

    if (kind === 'racquet_split_forehand') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const mirror = variant === 1 ? -1 : 1;

      // Phase 1 (0..0.24): Bouncy wide split-step
      // Phase 2 (0.24..0.50): Open-stance load + unit turn
      // Phase 3 (0.50..0.82): Low-to-high topspin forehand sweep across opposite shoulder
      const splitHop = t < 0.24 ? raisedBell01(t / 0.24) * 0.085 * rScale : 0;
      const coil = t >= 0.2 && t < 0.56 ? raisedBell01((t - 0.2) / 0.36) : 0;
      const swing = keyframes(t, [
        [0, 0],
        [0.42, 0],
        [0.68, 1],
        [0.78, 1],
      ]);

      const yaw = mirror * (-coil * 0.92 + swing * 0.68);
      const latShift = -mirror * (coil * 0.16 + swing * 0.08) * rScale;
      const pelY = 0.84 + splitHop - coil * 0.1 + swing * 0.03;

      const pose = makeStandingBase(pelY, 0.14, 0.24);
      pose.pelvis.set(latShift, pelY, 0);
      const { spineUp } = applyTorsoOrientation(pose, yaw, 0.14, 0, 0.014);

      pose.footL.set(0.24 + latShift * 0.45, 0.006 + splitHop * 0.85, 0.08 * swing);
      pose.footR.set(-0.24 + latShift * 1.15, 0.006 + splitHop * 0.85, 0.02);
      pose.kneePoleL.set(0.22, 0.35, 0.91).normalize();
      pose.kneePoleR.set(-0.22, 0.35, 0.91).normalize();

      // Forehand racquet path stays well out in front of chest (fwdZ >= 0.34) at follow-through!
      const readyDom = torsoPoint(pose, spineUp, mirror * 0.18, -0.1, 0.32);
      const backDom = torsoPoint(pose, spineUp, mirror * 0.38, -0.16, -0.04);
      const finishDom = torsoPoint(pose, spineUp, -mirror * 0.16, 0.18, 0.35);

      const domPos = readyDom.clone().lerp(backDom, coil).lerp(finishDom, swing);
      // Outward contact arc peak at mid-swing
      const contactArc = Math.sin(swing * Math.PI);
      domPos.addScaledVector(pose.torsoForward, contactArc * 0.12);
      domPos.addScaledVector(pose.torsoRight, mirror * contactArc * 0.14);

      const offReady = torsoPoint(pose, spineUp, -mirror * 0.18, -0.1, 0.32);
      const offBalance = torsoPoint(pose, spineUp, -mirror * 0.26, 0.02, 0.32);
      const offPos = offReady.clone().lerp(offBalance, Math.max(coil, swing));

      if (mirror === 1) {
        pose.handR.copy(domPos);
        pose.handL.copy(offPos);
      } else {
        pose.handL.copy(domPos);
        pose.handR.copy(offPos);
      }
      pose.elbowPoleR
        .copy(pose.torsoRight)
        .multiplyScalar(0.68)
        .addScaledVector(V_Y, -0.7)
        .addScaledVector(pose.torsoForward, -0.18)
        .normalize();
      pose.elbowPoleL
        .copy(pose.torsoRight)
        .multiplyScalar(-0.68)
        .addScaledVector(V_Y, -0.7)
        .addScaledVector(pose.torsoForward, -0.18)
        .normalize();
      pose.handPostureL = 'grip';
      pose.handPostureR = 'grip';

      if (equip !== 'none') {
        mountHeldEquipment(eq, pose, equip, { activeSide: mirror === 1 ? 'R' : 'L' });
      }
      return { pose, phaseIndex, contraction01: 0.4 + Math.max(coil, swing) * 0.55, cycle01 };
    }

    if (kind === 'racquet_two_hand_backhand') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const mirror = variant === 1 ? -1 : 1;

      // Coiled two-hand backhand unit turn -> stepping across -> diagonal high finish (elbows strictly clear of chest!)
      const sw = keyframes(t, [
        [0, 0],
        [0.34, -1],
        [0.68, 1],
        [0.8, 1],
      ]);
      const coil01 = Math.max(0, -sw);
      const drive01 = Math.max(0, sw);

      const yaw = mirror * (-sw * 0.88);
      const pelY = 0.83 - Math.abs(sw) * 0.08;
      const pose = makeStandingBase(pelY, 0.16, 0.22);
      pose.pelvis.set(mirror * coil01 * 0.08, pelY, drive01 * 0.08);
      const { spineUp } = applyTorsoOrientation(pose, yaw, 0.16, 0, 0.012);

      // Lead foot steps forward-across with generous 0.34m Z separation so shins never touch
      const stepProg = keyframes(t, [
        [0, 0],
        [0.24, 0],
        [0.58, 1],
        [0.76, 1],
      ]);
      if (mirror === 1) {
        pose.footL.set(0.22, 0.006, -0.1);
        pose.footR.set(
          THREE.MathUtils.lerp(-0.22, -0.02, stepProg),
          0.006,
          THREE.MathUtils.lerp(-0.04, 0.26, stepProg),
        );
      } else {
        pose.footR.set(-0.22, 0.006, -0.1);
        pose.footL.set(
          THREE.MathUtils.lerp(0.22, 0.02, stepProg),
          0.006,
          THREE.MathUtils.lerp(-0.04, 0.26, stepProg),
        );
      }
      pose.kneePoleL.set(0.2, 0.35, 0.91).normalize();
      pose.kneePoleR.set(-0.2, 0.35, 0.91).normalize();

      // Coupled two-hand grip arc computed strictly at local fwdZ >= 0.36m in front of chest!
      const localRight = mirror * (sw * 0.26);
      const localUp = -0.1 - coil01 * 0.08 + drive01 * 0.26;
      const localFwd = 0.36 + (1 - Math.abs(sw)) * 0.08;

      const gripBase = torsoPoint(pose, spineUp, localRight, localUp, localFwd);
      pose.handL
        .copy(gripBase)
        .addScaledVector(pose.torsoRight, -0.045)
        .addScaledVector(spineUp, mirror === 1 ? 0.035 : -0.02);
      pose.handR
        .copy(gripBase)
        .addScaledVector(pose.torsoRight, 0.045)
        .addScaledVector(spineUp, mirror === 1 ? -0.02 : 0.035);

      // Push both elbow poles forward + laterally away from sternum so elbows stay 10cm+ off chest!
      pose.elbowPoleL
        .copy(pose.torsoForward)
        .multiplyScalar(0.82)
        .addScaledVector(pose.torsoRight, -0.45)
        .addScaledVector(V_Y, -0.35)
        .normalize();
      pose.elbowPoleR
        .copy(pose.torsoForward)
        .multiplyScalar(0.82)
        .addScaledVector(pose.torsoRight, 0.45)
        .addScaledVector(V_Y, -0.35)
        .normalize();
      pose.handPostureL = 'grip';
      pose.handPostureR = 'grip';

      if (equip !== 'none') mountHeldEquipment(eq, pose, equip);
      return { pose, phaseIndex, contraction01: 0.45 + Math.abs(sw) * 0.5, cycle01 };
    }

    if (kind === 'racquet_overhead_smash') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const mirror = variant === 1 ? -1 : 1;

      const trophy = t < 0.52 ? raisedBell01(t / 0.52) : 0;
      const smash = keyframes(t, [
        [0, 0],
        [0.36, 0],
        [0.64, 1],
        [0.76, 1],
      ]);
      const hop = t >= 0.34 && t < 0.74 ? raisedBell01((t - 0.34) / 0.4) * 0.15 * rScale : 0;

      const yaw = mirror * (-trophy * 0.98 + smash * 0.35);
      const pitch = -trophy * 0.14 + smash * 0.2;
      const pelY = 0.85 - trophy * 0.06 + hop;
      const pelZ = -trophy * 0.12 + smash * 0.08;

      const pose = makeStandingBase(pelY, 0.1, 0.19);
      pose.pelvis.set(0, pelY, pelZ);
      const { spineUp } = applyTorsoOrientation(pose, yaw, pitch, 0, 0.02 - smash * 0.02);
      pose.headForward = new THREE.Vector3(0, 0.52 * trophy - 0.1 * smash, 0.85).normalize();

      // Athletic scissor step in air with clean ±0.17m X separation
      const scis = Math.sin(smash * Math.PI) * 0.18;
      pose.footL.set(0.17, 0.006 + hop * 0.9, pelZ + 0.12 - scis);
      pose.footR.set(-0.17, 0.006 + hop * 0.9, pelZ - 0.14 + scis);
      pose.kneePoleL.set(0.14, 0.35, 0.93).normalize();
      pose.kneePoleR.set(-0.14, 0.35, 0.93).normalize();

      // Trophy rack behind/outside ear -> tall overhead smash reach -> snap down-forward
      const reachPeak = Math.sin(smash * Math.PI);
      const readyH = torsoPoint(pose, spineUp, mirror * 0.22, -0.06, 0.28);
      const trophyH = torsoPoint(pose, spineUp, mirror * 0.32, 0.24, -0.08);
      const finishH = torsoPoint(pose, spineUp, -mirror * 0.08, -0.14, 0.38);
      const hitHand = readyH.clone().lerp(trophyH, trophy).lerp(finishH, smash);
      hitHand.y += reachPeak * 0.42 * rScale;
      hitHand.addScaledVector(pose.torsoRight, mirror * reachPeak * 0.08);

      const guideReady = torsoPoint(pose, spineUp, -mirror * 0.2, -0.06, 0.28);
      const guideTrophy = torsoPoint(pose, spineUp, -mirror * 0.18, 0.38 * rScale, 0.26);
      const guideTuck = torsoPoint(pose, spineUp, -mirror * 0.26, -0.12, 0.24);
      const guideHand = guideReady.clone().lerp(guideTrophy, trophy).lerp(guideTuck, smash);

      if (mirror === 1) {
        pose.handR.copy(hitHand);
        pose.handL.copy(guideHand);
      } else {
        pose.handL.copy(hitHand);
        pose.handR.copy(guideHand);
      }
      pose.elbowPoleR
        .copy(pose.torsoRight)
        .multiplyScalar(0.85)
        .addScaledVector(V_Y, 0.3)
        .addScaledVector(pose.torsoForward, 0.42)
        .normalize();
      pose.elbowPoleL
        .copy(pose.torsoRight)
        .multiplyScalar(-0.85)
        .addScaledVector(V_Y, 0.2)
        .addScaledVector(pose.torsoForward, 0.48)
        .normalize();
      pose.handPostureL = 'grip';
      pose.handPostureR = 'grip';

      if (equip !== 'none') {
        mountHeldEquipment(eq, pose, equip, { activeSide: mirror === 1 ? 'R' : 'L' });
      }
      return {
        pose,
        phaseIndex,
        contraction01: 0.45 + Math.max(trophy * 0.5, smash) * 0.55,
        cycle01,
      };
    }

    if (kind === 'court_closeout_chop') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      placeAgilityCones(eq, [
        [-0.56, -0.38],
        [0.56, 0.42],
      ]);

      // Sprint forward 0.46m -> low wide choppy deceleration defense stance with active contest hands
      const surge = keyframes(t, [
        [0, 0],
        [0.36, 1],
        [0.72, 1],
      ]);
      const chopWindow = t >= 0.32 && t < 0.74 ? raisedBell01((t - 0.32) / 0.42) : 0;
      const sprintWindow = 1 - chopWindow;

      const pelZ = THREE.MathUtils.lerp(-0.24, 0.22, surge) * rScale;
      const crouch = chopWindow * 0.14 + 0.04;
      const pose = makeStandingBase(0.85 - crouch, 0.22 + chopWindow * 0.08, 0.22);
      pose.pelvis.set(0, 0.85 - crouch, pelZ);
      applyTorsoOrientation(pose, 0, 0.22 + chopWindow * 0.08, 0, 0.012);

      const chopFreq = Math.sin(t * Math.PI * 12) * chopWindow;
      const strideFreq = Math.sin(t * Math.PI * 6) * sprintWindow;
      const stanceX = THREE.MathUtils.lerp(0.16, 0.28, chopWindow);

      pose.footL.set(
        stanceX,
        0.006 + Math.max(0, chopFreq) * 0.045 + Math.max(0, strideFreq) * 0.1,
        pelZ + strideFreq * 0.18 + chopFreq * 0.04,
      );
      pose.footR.set(
        -stanceX,
        0.006 + Math.max(0, -chopFreq) * 0.045 + Math.max(0, -strideFreq) * 0.1,
        pelZ - strideFreq * 0.18 - chopFreq * 0.04,
      );
      pose.kneePoleL.set(0.32, 0.35, 0.88).normalize();
      pose.kneePoleR.set(-0.32, 0.35, 0.88).normalize();

      // Active wide closeout hands: high shot-contest hand + wide passing-lane hand (or double high contest for variant 1)
      const highContestY = pose.ribcage.y + 0.34 * chopWindow;
      const wideLaneY = variant === 1 ? highContestY : pose.ribcage.y - 0.06;
      pose.handL.set(
        THREE.MathUtils.lerp(0.26, 0.38, chopWindow),
        THREE.MathUtils.lerp(1.06 - strideFreq * 0.12, highContestY, chopWindow),
        pelZ + 0.22 - strideFreq * 0.14,
      );
      pose.handR.set(
        THREE.MathUtils.lerp(-0.26, -0.44, chopWindow),
        THREE.MathUtils.lerp(1.06 + strideFreq * 0.12, wideLaneY, chopWindow),
        pelZ + 0.22 + strideFreq * 0.14,
      );
      pose.elbowPoleL.set(0.72, -0.48, -0.5).normalize();
      pose.elbowPoleR.set(-0.72, -0.48, -0.5).normalize();
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = V_Z.clone();
      pose.handPalmNormalR = V_Z.clone();
      pose.handForwardL = V_Y.clone();
      pose.handForwardR = V_Y.clone();

      if (equip !== 'none') mountHeldEquipment(eq, pose, equip);
      return { pose, phaseIndex, contraction01: 0.5 + chopWindow * 0.45, cycle01 };
    }

    if (kind === 'court_triple_threat_jab') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const mirror = variant === 1 ? -1 : 1;
      const jab = wave * rScale;

      // Low coiled basketball triple-threat stance executing crisp jab-step + low rip-through sweep across knees
      const pelX = -mirror * jab * 0.1;
      const pelZ = jab * 0.12;
      const pelY = 0.76 - jab * 0.06;
      const pose = makeStandingBase(pelY, 0.28 + jab * 0.08, 0.22);
      pose.pelvis.set(pelX, pelY, pelZ);
      const { spineUp } = applyTorsoOrientation(
        pose,
        mirror * (0.24 - jab * 0.52),
        0.28 + jab * 0.08,
        0,
        0.01,
      );

      // Anchored pivot foot + snappy diagonal jab foot
      const pivotFoot = new THREE.Vector3(mirror * 0.21, 0.006, -0.04);
      const jabFoot = new THREE.Vector3(
        -mirror * (0.21 + jab * 0.16),
        0.006 + Math.sin(jab * Math.PI) * 0.045,
        0.02 + jab * 0.3,
      );
      if (mirror === 1) {
        pose.footL.copy(pivotFoot);
        pose.footR.copy(jabFoot);
      } else {
        pose.footR.copy(pivotFoot);
        pose.footL.copy(jabFoot);
      }
      pose.kneePoleL.set(0.28, 0.35, 0.89).normalize();
      pose.kneePoleR.set(-0.28, 0.35, 0.89).normalize();

      // Low rip-through sweep in front of knees (fwdZ >= 0.36m clears thighs & chest!)
      const ripSweep = -1 + jab * 2; // -1 (right pocket) -> 0 (low below knees) -> +1 (left pocket)
      const sweepDip = Math.sin(jab * Math.PI);
      const ballCenter = torsoPoint(
        pose,
        spineUp,
        -mirror * ripSweep * 0.22,
        -0.12 - sweepDip * 0.16,
        0.34 + sweepDip * 0.08,
      );
      pose.handL.copy(ballCenter).addScaledVector(pose.torsoRight, -0.1);
      pose.handR.copy(ballCenter).addScaledVector(pose.torsoRight, 0.1);
      pose.elbowPoleL
        .copy(pose.torsoRight)
        .multiplyScalar(-0.82)
        .addScaledVector(V_Y, -0.25)
        .addScaledVector(pose.torsoForward, 0.5)
        .normalize();
      pose.elbowPoleR
        .copy(pose.torsoRight)
        .multiplyScalar(0.82)
        .addScaledVector(V_Y, -0.25)
        .addScaledVector(pose.torsoForward, 0.5)
        .normalize();

      if (equip !== 'none') mountHeldEquipment(eq, pose, equip);
      return { pose, phaseIndex, contraction01: 0.45 + jab * 0.5, cycle01 };
    }

    if (kind === 'field_db_backpedal_break') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const mirror = variant === 1 ? -1 : 1;
      placeAgilityCones(eq, [
        [0, -0.78],
        [-0.86, 0.64],
        [0.86, 0.64],
      ]);

      // Smooth C1 closed DB route:
      // 0.00..0.40: Low DB backpedal from (0, +0.24) back to T-step plant at (0, -0.34)
      // 0.40..0.80: Explosive 45-degree plant-and-drive break to (-0.36 * mirror, +0.24)
      // 0.80..1.00: Smooth lateral reset back to (0, +0.24)
      const px =
        keyframes(t, [
          [0, 0],
          [0.4, 0],
          [0.8, -0.36 * mirror],
        ]) * rScale;
      const pz =
        keyframes(t, [
          [0, 0.24],
          [0.4, -0.34],
          [0.8, 0.24],
        ]) * rScale;
      const yaw = keyframes(t, [
        [0, 0],
        [0.38, 0],
        [0.58, -0.62 * mirror],
        [0.82, 0],
      ]);
      const crouch = keyframes(t, [
        [0, 0.13],
        [0.4, 0.18],
        [0.62, 0.1],
        [0.82, 0.13],
      ]);
      const pitch = keyframes(t, [
        [0, 0.34],
        [0.4, 0.38],
        [0.8, 0.34],
      ]);
      const stride = Math.sin(t * Math.PI * 8);
      const pose = makeStandingBase(0.86 - crouch, pitch, 0.18);
      pose.footL.set(0.17, 0.006 + Math.max(0, stride) * 0.09, -stride * 0.18);
      pose.footR.set(-0.17, 0.006 + Math.max(0, -stride) * 0.09, stride * 0.18);
      pose.handL.set(0.27, pose.ribcage.y - 0.18 + stride * 0.12, 0.22 + stride * 0.18);
      pose.handR.set(-0.27, pose.ribcage.y - 0.18 - stride * 0.12, 0.22 - stride * 0.18);
      pose.elbowPoleL.set(0.64, -0.45, -0.62).normalize();
      pose.elbowPoleR.set(-0.64, -0.45, -0.62).normalize();
      pose.handPostureL = 'fist';
      pose.handPostureR = 'fist';

      transformPoseWorld(pose, px, 0, pz, yaw);
      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
      return { pose, phaseIndex, contraction01: 0.6 + Math.abs(stride) * 0.35, cycle01 };
    }

    if (kind === 'field_lineman_getoff') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const mirror = variant === 1 ? -1 : 1;
      const drive =
        keyframes(t, [
          [0, 0],
          [0.18, 0],
          [0.54, 1],
          [0.7, 1],
        ]) * rScale;

      // Wide 3-point lineman stance firing forward into low-pad-level double inside-hand punch!
      const pelZ = THREE.MathUtils.lerp(-0.28, 0.14, drive);
      const pelY = THREE.MathUtils.lerp(0.6, 0.76, drive);
      const pitch = THREE.MathUtils.lerp(1.24, 0.62, drive);

      const pose = makeStandingBase(pelY, pitch, 0.27);
      pose.pelvis.set(0, pelY, pelZ);
      applyTorsoOrientation(pose, 0, pitch, 0, 0.015);
      pose.headForward = new THREE.Vector3(0, -0.15, 0.99).normalize();

      pose.footL.set(0.27, 0.006, THREE.MathUtils.lerp(-0.2, 0.1, drive));
      pose.footR.set(
        -0.27,
        0.006 + Math.sin(drive * Math.PI) * 0.05,
        THREE.MathUtils.lerp(-0.36, 0.24, drive),
      );
      pose.kneePoleL.set(0.32, 0.35, 0.88).normalize();
      pose.kneePoleR.set(-0.32, 0.35, 0.88).normalize();

      // Down hand planted at line of scrimmage + off-hand cocked outside thigh -> violent double punch
      const downStart = new THREE.Vector3(-mirror * 0.22, 0.036, 0.15);
      const offStart = new THREE.Vector3(mirror * 0.3, 0.56, 0.04);
      const punchL = new THREE.Vector3(0.18, 1.08, 0.74);
      const punchR = new THREE.Vector3(-0.18, 1.08, 0.74);

      if (mirror === 1) {
        pose.handR.lerpVectors(downStart, punchR, drive);
        pose.handL.lerpVectors(offStart, punchL, drive);
      } else {
        pose.handL.lerpVectors(downStart, punchL, drive);
        pose.handR.lerpVectors(offStart, punchR, drive);
      }
      pose.elbowPoleL.set(0.78, 0.15 - drive * 0.55, -0.6).normalize();
      pose.elbowPoleR.set(-0.78, 0.15 - drive * 0.55, -0.6).normalize();
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = V_Z.clone();
      pose.handPalmNormalR = V_Z.clone();
      pose.handForwardL = V_Y.clone();
      pose.handForwardR = V_Y.clone();

      if (equip !== 'none') mountHeldEquipment(eq, pose, equip);
      return { pose, phaseIndex, contraction01: 0.4 + drive * 0.6, cycle01 };
    }

    if (kind === 'ice_slideboard_skater') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      placeAgilityCones(eq, [
        [-0.88, 0.04],
        [0.88, 0.04],
      ]);

      // Low aerodynamic speed-skater torso gliding ±0.55m across slideboard with rhythmic leg & arm sweep
      const glide = sin * 0.55 * rScale;
      const pushL = Math.max(0, -sin); // gliding right -> L leg trails behind
      const pushR = Math.max(0, sin); // gliding left -> R leg trails behind
      const pelY = 0.69 - Math.abs(sin) * 0.045;

      const pose = makeStandingBase(pelY, 0.72, 0.16);
      pose.pelvis.set(glide, pelY, 0);
      const { spineUp } = applyTorsoOrientation(pose, sin * 0.14, 0.72, -sin * 0.08, 0.012);
      pose.headForward = new THREE.Vector3(sin * 0.12, -0.22, 0.97).normalize();

      pose.footL.set(glide + 0.15 + pushL * 0.22, 0.006 + pushL * 0.06, 0.04 - pushL * 0.3);
      pose.footR.set(glide - 0.15 - pushR * 0.22, 0.006 + pushR * 0.06, 0.04 - pushR * 0.3);
      pose.kneePoleL.set(0.24, 0.35, 0.9).normalize();
      pose.kneePoleR.set(-0.24, 0.35, 0.9).normalize();

      if (variant === 1) {
        // Hands-behind-back aerodynamic Olympic speed-skater tuck (strictly clear behind sacrum!)
        pose.handL.copy(torsoPoint(pose, spineUp, -0.1, -0.34, -0.2));
        pose.handR.copy(torsoPoint(pose, spineUp, 0.1, -0.34, -0.2));
        pose.elbowPoleL.set(0.85, 0.35, -0.38).normalize();
        pose.elbowPoleR.set(-0.85, 0.35, -0.38).normalize();
      } else {
        // Dynamic speed-skater rhythmic arm sweep (lead hand ahead of knee, trail hand high-back!)
        pose.handL.set(glide + 0.24 - sin * 0.22, pelY + 0.22 - sin * 0.08, 0.18 - sin * 0.36);
        pose.handR.set(glide - 0.24 - sin * 0.22, pelY + 0.22 + sin * 0.08, 0.18 + sin * 0.36);
        pose.elbowPoleL.set(0.7, -0.35, -0.62).normalize();
        pose.elbowPoleR.set(-0.7, -0.35, -0.62).normalize();
      }

      if (equip !== 'none') mountHeldEquipment(eq, pose, equip);
      return { pose, phaseIndex, contraction01: 0.6 + Math.abs(sin) * 0.35, cycle01 };
    }

    if (kind === 'ice_hockey_slapshot') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const mirror = variant === 1 ? -1 : 1;

      // Coiling stick high on right (-1) -> sweeping slap-shot contact (0) -> high rotational follow-through (+1)
      const sw = keyframes(t, [
        [0, -1],
        [0.22, -1],
        [0.54, 1],
        [0.7, 1],
      ]);
      const contactDip = 1 - Math.abs(sw);

      const yaw = mirror * sw * 0.68;
      const pelY = 0.76 - contactDip * 0.05;
      const pitch = 0.28 + contactDip * 0.1;

      const pose = makeStandingBase(pelY, pitch, 0.25);
      pose.pelvis.set(mirror * sw * 0.07, pelY, sw * 0.05);
      applyTorsoOrientation(pose, yaw, pitch, 0, 0.014);

      pose.footL.set(0.25, 0.006, mirror === 1 ? 0.1 : -0.06);
      pose.footR.set(-0.25, 0.006, mirror === 1 ? -0.06 : 0.1);
      pose.kneePoleL.set(0.28, 0.35, 0.89).normalize();
      pose.kneePoleR.set(-0.28, 0.35, 0.89).normalize();

      // Calibrated 1.36m dowel stick trajectory kept strictly in front (z >= 0.38) & above ice (zero leg/shoe clip!)
      const midX = mirror * sw * 0.28 * rScale;
      const midY = 0.86 + sw * sw * 0.28;
      const midZ = 0.44 - sw * sw * 0.06;
      const halfGrip = 0.18;

      // Top hand & lower shaft hand oriented diagonally along hockey shaft
      const shaftVec = new THREE.Vector3(
        mirror * (0.72 + sw * 0.12),
        0.52 * sw + 0.35,
        -0.12 * sw,
      ).normalize();

      if (mirror === 1) {
        pose.handL.set(
          midX + shaftVec.x * halfGrip,
          midY + shaftVec.y * halfGrip,
          midZ + shaftVec.z * halfGrip,
        );
        pose.handR.set(
          midX - shaftVec.x * halfGrip,
          midY - shaftVec.y * halfGrip,
          midZ - shaftVec.z * halfGrip,
        );
      } else {
        pose.handR.set(
          midX + shaftVec.x * halfGrip,
          midY + shaftVec.y * halfGrip,
          midZ + shaftVec.z * halfGrip,
        );
        pose.handL.set(
          midX - shaftVec.x * halfGrip,
          midY - shaftVec.y * halfGrip,
          midZ - shaftVec.z * halfGrip,
        );
      }
      pose.elbowPoleL.set(0.84, -0.52, 0.14).normalize();
      pose.elbowPoleR.set(-0.84, -0.52, 0.14).normalize();

      mountHeldEquipment(eq, pose, equip === 'none' ? 'dowel' : equip, { grip: 'pronated' });
      return { pose, phaseIndex, contraction01: 0.45 + Math.max(0, sw) * 0.5, cycle01 };
    }

    if (kind === 'fencing_en_garde_lunge') {
      showTurfTrack(eq, { showGrid: true, showLane: true });
      const mirror = variant === 1 ? -1 : 1;

      const lunge =
        keyframes(t, [
          [0, 0],
          [0.15, 0],
          [0.5, 1],
          [0.64, 1],
        ]) * rScale;
      // Classical fencing tempo: sword arm extends slightly ahead of front foot lunge!
      const armExtend =
        keyframes(t, [
          [0, 0],
          [0.1, 0],
          [0.4, 1],
          [0.66, 1],
        ]) * rScale;

      // Side-on fencing profile lunging along +Z while chest faces +X (mirror=1) toward viewer
      const pelZ = THREE.MathUtils.lerp(-0.22, 0.12, lunge);
      const pelY = THREE.MathUtils.lerp(0.76, 0.62, lunge);
      const pose = makeStandingBase(pelY, 0, 0.18);
      pose.pelvis.set(0, pelY, pelZ);
      applyTorsoOrientation(pose, mirror * 1.28, 0.06 * lunge, -mirror * 0.08 * lunge, 0.016);
      pose.headForward = new THREE.Vector3(0, 0, 1);

      const leadFoot = new THREE.Vector3(
        -mirror * 0.04,
        0.006 + Math.sin(lunge * Math.PI) * 0.05,
        THREE.MathUtils.lerp(0.06, 0.56, lunge),
      );
      const rearFoot = new THREE.Vector3(mirror * 0.06, 0.006, -0.5);

      if (mirror === 1) {
        pose.footR.copy(leadFoot);
        pose.footL.copy(rearFoot);
        pose.footForwardR = V_Z.clone();
        pose.footForwardL = new THREE.Vector3(1, 0, 0);
        pose.kneePoleR.set(-0.08, 0.3, 0.95).normalize();
        pose.kneePoleL.set(0.95, 0.28, -0.12).normalize();

        // Pinpoint right sword arm extension + sweeping left rear counter-arm
        pose.handR.set(
          -0.06,
          THREE.MathUtils.lerp(1.12, 1.2, armExtend),
          THREE.MathUtils.lerp(0.16, 0.64, armExtend),
        );
        pose.handL.set(
          0.08,
          THREE.MathUtils.lerp(1.46, 1.06, lunge),
          THREE.MathUtils.lerp(-0.48, -0.62, lunge),
        );
        pose.elbowPoleR.set(-0.35, -0.88, -0.32).normalize();
        pose.elbowPoleL.set(0.35, -0.55, -0.75).normalize();
      } else {
        pose.footL.copy(leadFoot);
        pose.footR.copy(rearFoot);
        pose.footForwardL = V_Z.clone();
        pose.footForwardR = new THREE.Vector3(-1, 0, 0);
        pose.kneePoleL.set(0.08, 0.3, 0.95).normalize();
        pose.kneePoleR.set(-0.95, 0.28, -0.12).normalize();

        pose.handL.set(
          0.06,
          THREE.MathUtils.lerp(1.12, 1.2, armExtend),
          THREE.MathUtils.lerp(0.16, 0.64, armExtend),
        );
        pose.handR.set(
          -0.08,
          THREE.MathUtils.lerp(1.46, 1.06, lunge),
          THREE.MathUtils.lerp(-0.48, -0.62, lunge),
        );
        pose.elbowPoleL.set(0.35, -0.88, -0.32).normalize();
        pose.elbowPoleR.set(-0.35, -0.55, -0.75).normalize();
      }
      pose.handPostureL = 'grip';
      pose.handPostureR = 'grip';

      if (equip !== 'none') {
        mountHeldEquipment(eq, pose, equip, { activeSide: mirror === 1 ? 'R' : 'L' });
      }
      return { pose, phaseIndex, contraction01: 0.4 + lunge * 0.6, cycle01 };
    }

    if (kind === 'archery_draw_anchor') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const mirror = variant === 1 ? -1 : 1;
      const draw =
        keyframes(t, [
          [0, 0],
          [0.42, 1],
          [0.64, 1],
        ]) * rScale;

      // Side-on upright archery stance: chest faces -X/+Z (mirror=1) so left bow-arm aims +Z toward target
      const pose = makeStandingBase(0.87, 0, 0.2);
      applyTorsoOrientation(pose, -mirror * 1.15, 0, 0, 0.014);
      pose.headForward = new THREE.Vector3(-mirror * 0.12, 0.02, 0.99).normalize();

      pose.footL.set(mirror * 0.06, 0.006, mirror === 1 ? 0.22 : -0.22);
      pose.footR.set(-mirror * 0.06, 0.006, mirror === 1 ? -0.22 : 0.22);
      pose.footForwardL = new THREE.Vector3(-mirror * 0.94, 0, 0.34).normalize();
      pose.footForwardR = new THREE.Vector3(-mirror * 0.94, 0, 0.34).normalize();
      pose.kneePoleL.copy(pose.footForwardL);
      pose.kneePoleR.copy(pose.footForwardR);

      // Lead bow arm locked straight toward +Z; rear string hand draws cleanly outside chest to cheek anchor
      const bowHand = new THREE.Vector3(-mirror * 0.22, 1.31, 0.64);
      const stringHand = new THREE.Vector3(
        -mirror * THREE.MathUtils.lerp(0.22, 0.19, draw),
        THREE.MathUtils.lerp(1.3, 1.36, draw),
        THREE.MathUtils.lerp(0.48, 0.02, draw),
      );

      if (mirror === 1) {
        pose.handL.copy(bowHand);
        pose.handR.copy(stringHand);
        pose.elbowPoleL.set(0.35, -0.88, -0.3).normalize();
        pose.elbowPoleR.set(-0.25, 0.35, -0.9).normalize();
      } else {
        pose.handR.copy(bowHand);
        pose.handL.copy(stringHand);
        pose.elbowPoleR.set(-0.35, -0.88, -0.3).normalize();
        pose.elbowPoleL.set(0.25, 0.35, -0.9).normalize();
      }
      pose.handPostureL = 'grip';
      pose.handPostureR = 'grip';

      mountHeldEquipment(eq, pose, equip === 'none' ? 'band_hands' : equip);
      return { pose, phaseIndex, contraction01: 0.35 + draw * 0.65, cycle01 };
    }

    // =========================================================================
    // C. TRADITIONAL MARTIAL ARTS KIHON, KICKS & GRAPPLING CHAINS (8)
    // =========================================================================

    if (kind === 'martial_horse_stance_punch') {
      showTurfTrack(eq, { showGrid: true, showLane: false });

      // Deep wide Ma-Bu / Kiba-Dachi horse stance firing crisp C1-smooth alternating straight punches
      const pL = (t < 0.5 ? raisedBell01(t * 2) : 0) * rScale;
      const pR = (t >= 0.5 ? raisedBell01((t - 0.5) * 2) : 0) * rScale;
      const targetOffsetY = variant === 1 ? 0.1 : -0.02; // variant 1 = Jodan high punch, variant 0 = Chudan punch

      const pelY = 0.69 - Math.max(pL, pR) * 0.02;
      const pose = makeStandingBase(pelY, 0.03, 0.36);
      applyTorsoOrientation(pose, (pR - pL) * 0.22, 0.03, 0, 0.015);

      pose.footL.set(0.36, 0.006, 0.02);
      pose.footR.set(-0.36, 0.006, 0.02);
      pose.kneePoleL.set(0.72, 0.25, 0.65).normalize();
      pose.kneePoleR.set(-0.72, 0.25, 0.65).normalize();

      // Tight Hikite hip chamber -> centerline snap punch
      pose.handL.set(
        THREE.MathUtils.lerp(0.26, 0.06, pL),
        THREE.MathUtils.lerp(pelY + 0.22, pose.ribcage.y + targetOffsetY, pL),
        THREE.MathUtils.lerp(0.06, 0.56, pL),
      );
      pose.handR.set(
        THREE.MathUtils.lerp(-0.26, -0.06, pR),
        THREE.MathUtils.lerp(pelY + 0.22, pose.ribcage.y + targetOffsetY, pR),
        THREE.MathUtils.lerp(0.06, 0.56, pR),
      );
      pose.elbowPoleL.set(0.45, -0.42, -0.78).normalize();
      pose.elbowPoleR.set(-0.45, -0.42, -0.78).normalize();
      pose.handPostureL = 'fist';
      pose.handPostureR = 'fist';

      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'pronated' });
      return { pose, phaseIndex, contraction01: 0.55 + Math.max(pL, pR) * 0.45, cycle01 };
    }

    if (kind === 'martial_zenkutsu_lunge_punch') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const isReversePunch = variant === 1; // 0 = Oi-Zuki lunge punch, 1 = Gyaku-Zuki reverse punch
      const step =
        keyframes(t, [
          [0, 0],
          [0.14, 0],
          [0.5, 1],
          [0.68, 1],
        ]) * rScale;

      const pelZ = THREE.MathUtils.lerp(-0.16, 0.06, step);
      const pelY = THREE.MathUtils.lerp(0.84, 0.72, step);
      const yaw = isReversePunch ? step * 0.34 : -step * 0.22;

      const pose = makeStandingBase(pelY, 0.08, 0.2);
      pose.pelvis.set(0, pelY, pelZ);
      applyTorsoOrientation(pose, yaw, 0.08, 0, 0.015);
      pose.headForward = V_Z.clone();

      // Crescent C-step into long Zenkutsu-Dachi front stance (straight rear leg, bent front knee)
      const cArc = Math.sin(step * Math.PI) * 0.07;
      pose.footL.set(
        0.2 - cArc,
        0.006 + Math.sin(step * Math.PI) * 0.04,
        THREE.MathUtils.lerp(-0.02, 0.42, step),
      );
      pose.footR.set(-0.18, 0.006, -0.34);
      pose.footForwardR = new THREE.Vector3(-0.38, 0, 0.92).normalize();
      pose.kneePoleL.set(0.15, 0.3, 0.94).normalize();
      pose.kneePoleR.set(-0.28, 0.3, 0.91).normalize();

      const punchPos = new THREE.Vector3(
        isReversePunch ? -0.05 : 0.05,
        pose.ribcage.y - 0.02,
        pelZ + 0.54,
      );
      const hikiteL = new THREE.Vector3(0.26, pelY + 0.22, pelZ + 0.04);
      const hikiteR = new THREE.Vector3(-0.26, pelY + 0.22, pelZ + 0.04);
      const guardL = new THREE.Vector3(0.18, pose.ribcage.y - 0.04, pelZ + 0.34);

      if (isReversePunch) {
        pose.handR.lerpVectors(hikiteR, punchPos, step);
        pose.handL.lerpVectors(guardL, hikiteL, step);
      } else {
        pose.handL.lerpVectors(hikiteL, punchPos, step);
        pose.handR.lerpVectors(guardL.clone().setX(-0.18), hikiteR, step);
      }
      pose.elbowPoleL.set(0.45, -0.45, -0.77).normalize();
      pose.elbowPoleR.set(-0.45, -0.45, -0.77).normalize();
      pose.handPostureL = 'fist';
      pose.handPostureR = 'fist';

      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'pronated' });
      return { pose, phaseIndex, contraction01: 0.4 + step * 0.6, cycle01 };
    }

    if (kind === 'martial_side_kick_yoko') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const mirror = variant === 1 ? -1 : 1;

      const chamber = t < 0.86 ? raisedBell01(Math.min(1, t / 0.86)) : 0;
      const thrust =
        keyframes(t, [
          [0, 0],
          [0.24, 0],
          [0.48, 1],
          [0.6, 1],
          [0.82, 0],
        ]) * rScale;

      // Counter-balanced lateral torso lean away from side-kick thrust
      const pose = makeStandingBase(0.86, 0, 0.16);
      pose.pelvis.set(mirror * chamber * 0.06, 0.86, 0);
      applyTorsoOrientation(
        pose,
        mirror * chamber * 0.95,
        0,
        -mirror * (chamber * 0.24 + thrust * 0.34),
        0.012,
      );
      pose.headForward = new THREE.Vector3(-mirror * 0.78, 0.04, 0.62).normalize();

      const plantFoot = new THREE.Vector3(mirror * 0.1, 0.006, 0);
      const restFoot = new THREE.Vector3(-mirror * 0.2, 0.006, -0.18);
      const chamberFoot = new THREE.Vector3(-mirror * 0.12, 0.56, 0.1);
      const thrustFoot = new THREE.Vector3(-mirror * 0.68, 0.96, 0.32);

      const kickFoot = restFoot.clone().lerp(chamberFoot, chamber).lerp(thrustFoot, thrust);
      if (mirror === 1) {
        pose.footL.copy(plantFoot);
        pose.footR.copy(kickFoot);
        pose.footForwardL = new THREE.Vector3(0.75, 0, 0.66).normalize();
        pose.footForwardR = new THREE.Vector3(0.35, 0.88, -0.32).normalize();
        pose.kneePoleL.set(0.55, 0.3, 0.78).normalize();
        pose.kneePoleR.set(-0.25, 0.82, 0.52).normalize();
      } else {
        pose.footR.copy(plantFoot);
        pose.footL.copy(kickFoot);
        pose.footForwardR = new THREE.Vector3(-0.75, 0, 0.66).normalize();
        pose.footForwardL = new THREE.Vector3(-0.35, 0.88, -0.32).normalize();
        pose.kneePoleR.set(-0.55, 0.3, 0.78).normalize();
        pose.kneePoleL.set(0.25, 0.82, 0.52).normalize();
      }

      // Tight martial counter-guard fists clear of torso and kicking thigh
      pose.handL.set(pose.ribcage.x + 0.24, pose.ribcage.y + 0.04, 0.22);
      pose.handR.set(pose.ribcage.x - 0.24, pose.ribcage.y + 0.04, 0.22);
      pose.elbowPoleL.set(0.65, -0.5, -0.57).normalize();
      pose.elbowPoleR.set(-0.65, -0.5, -0.57).normalize();
      pose.handPostureL = 'fist';
      pose.handPostureR = 'fist';

      return {
        pose,
        phaseIndex,
        contraction01: 0.35 + Math.max(chamber * 0.5, thrust) * 0.65,
        cycle01,
      };
    }

    if (kind === 'martial_back_kick_ushiro') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const mirror = variant === 1 ? -1 : 1;

      // Spin 160 deg away from +Z target, look over shoulder toward +Z, and thrust powerful straight Ushiro-Geri back kick!
      const pivot = keyframes(t, [
        [0, 0],
        [0.34, 1],
        [0.68, 1],
      ]);
      const thrust =
        keyframes(t, [
          [0, 0],
          [0.24, 0],
          [0.48, 1],
          [0.6, 1],
          [0.82, 0],
        ]) * rScale;

      const yaw = mirror * pivot * 2.74;
      const pitch = pivot * (0.34 + thrust * 0.22);
      const pose = makeStandingBase(0.85, 0.1, 0.16);
      pose.pelvis.set(mirror * 0.04 * pivot, 0.85 - thrust * 0.03, 0.02);
      const { spineUp } = applyTorsoOrientation(pose, yaw, pitch, 0, 0.01);
      // Look sharply back over kicking shoulder toward +Z target!
      pose.headForward = new THREE.Vector3(-mirror * 0.28, -0.06, 0.96).normalize();

      const plantFoot = new THREE.Vector3(mirror * 0.12, 0.006, 0.04);
      const startFoot = new THREE.Vector3(-mirror * 0.18, 0.006, -0.22);
      const chamberFoot = new THREE.Vector3(-mirror * 0.16, 0.42, 0.06);
      const kickFoot = new THREE.Vector3(-mirror * 0.14, 0.88, 0.72);

      const activeFoot = startFoot.clone().lerp(chamberFoot, pivot).lerp(kickFoot, thrust);
      if (mirror === 1) {
        pose.footL.copy(plantFoot);
        pose.footR.copy(activeFoot);
        pose.kneePoleL.set(0.15, 0.3, -0.94 * pivot + 0.4 * (1 - pivot)).normalize();
        pose.kneePoleR.set(-0.22, -0.75 * thrust + 0.45 * (1 - thrust), -0.6).normalize();
        pose.footForwardR = new THREE.Vector3(0, -0.9, -0.44).normalize();
      } else {
        pose.footR.copy(plantFoot);
        pose.footL.copy(activeFoot);
        pose.kneePoleR.set(-0.15, 0.3, -0.94 * pivot + 0.4 * (1 - pivot)).normalize();
        pose.kneePoleL.set(0.22, -0.75 * thrust + 0.45 * (1 - thrust), -0.6).normalize();
        pose.footForwardL = new THREE.Vector3(0, -0.9, -0.44).normalize();
      }

      // Guard hands stay safely in front of chest in torso-local frame
      pose.handL.copy(torsoPoint(pose, spineUp, -0.2, -0.06, 0.28));
      pose.handR.copy(torsoPoint(pose, spineUp, 0.2, -0.06, 0.28));
      pose.elbowPoleL
        .copy(pose.torsoRight)
        .multiplyScalar(-0.7)
        .addScaledVector(V_Y, -0.5)
        .addScaledVector(pose.torsoForward, -0.5)
        .normalize();
      pose.elbowPoleR
        .copy(pose.torsoRight)
        .multiplyScalar(0.7)
        .addScaledVector(V_Y, -0.5)
        .addScaledVector(pose.torsoForward, -0.5)
        .normalize();
      pose.handPostureL = 'fist';
      pose.handPostureR = 'fist';

      return {
        pose,
        phaseIndex,
        contraction01: 0.35 + Math.max(pivot * 0.4, thrust) * 0.65,
        cycle01,
      };
    }

    if (kind === 'martial_axe_crescent_kick') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const mirror = variant === 1 ? -1 : 1;

      // Smooth outside-to-inside straight-leg crescent sweep rising high out in front and chopping down!
      const active = t < 0.88 ? raisedBell01(t / 0.88) : 0;
      const u = THREE.MathUtils.clamp(t / 0.88, 0, 1);
      const outsideSweep = active * Math.sin((1 - u) * Math.PI) * 0.22;
      const peakLift = active * rScale;

      const pose = makeStandingBase(0.86, -peakLift * 0.14, 0.16);
      applyTorsoOrientation(pose, mirror * peakLift * 0.16, -peakLift * 0.14, 0, 0.01);

      const plantFoot = new THREE.Vector3(mirror * 0.14, 0.006, 0);
      const kickX =
        THREE.MathUtils.lerp(-mirror * 0.18, -mirror * 0.08, active) - mirror * outsideSweep;
      const kickY = 0.006 + peakLift * 1.18;
      const kickZ = THREE.MathUtils.lerp(-0.24, 0.68, Math.pow(active, 0.72));

      if (mirror === 1) {
        pose.footL.copy(plantFoot);
        pose.footR.set(kickX, kickY, kickZ);
        pose.kneePoleR.set(-0.18, 0.78, 0.6).normalize();
        pose.footForwardR = new THREE.Vector3(0, 0.55 * peakLift, 1).normalize();
      } else {
        pose.footR.copy(plantFoot);
        pose.footL.set(kickX, kickY, kickZ);
        pose.kneePoleL.set(0.18, 0.78, 0.6).normalize();
        pose.footForwardL = new THREE.Vector3(0, 0.55 * peakLift, 1).normalize();
      }

      // Wide framed guard fists clear laterally so high straight-leg arc passes cleanly in front
      pose.handL.set(0.34, 1.24, 0.12);
      pose.handR.set(-0.34, 1.24, 0.12);
      pose.elbowPoleL.set(0.78, -0.45, -0.44).normalize();
      pose.elbowPoleR.set(-0.78, -0.45, -0.44).normalize();
      pose.handPostureL = 'fist';
      pose.handPostureR = 'fist';

      return { pose, phaseIndex, contraction01: 0.35 + peakLift * 0.65, cycle01 };
    }

    if (kind === 'judo_uchikomi_turn_in') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const isUchiMata = variant === 1;
      const entry =
        keyframes(t, [
          [0, 0],
          [0.12, 0],
          [0.48, 1],
          [0.64, 1],
        ]) * rScale;

      // Author Tai-Sabaki throw entry in local +Z frame, then rotate entire stance 154 deg via transformPoseWorld!
      const yaw = entry * 2.68;
      const pelZ = THREE.MathUtils.lerp(-0.18, 0.1, entry);
      const pelY = isUchiMata
        ? THREE.MathUtils.lerp(0.86, 0.78, entry)
        : THREE.MathUtils.lerp(0.86, 0.68, entry);
      const pitch = isUchiMata ? 0.12 + entry * 0.6 : 0.08 + entry * 0.36;

      const pose = makeStandingBase(pelY, pitch, 0.18);
      const { spineUp } = applyTorsoOrientation(pose, 0, pitch, 0, 0.015);

      pose.footL.set(0.18, 0.006, THREE.MathUtils.lerp(-0.08, 0.02, entry));
      if (isUchiMata) {
        // Reaping right leg sweeps high behind in athlete's local -Z (becomes +Z world after 154-deg pivot!)
        pose.footR.set(-0.16, 0.006 + entry * 0.56, THREE.MathUtils.lerp(0.08, -0.48, entry));
        pose.kneePoleR.set(-0.22, 0.35 - entry * 0.55, 0.85).normalize();
      } else {
        pose.footR.set(
          -0.18,
          0.006 + Math.sin(entry * Math.PI) * 0.04,
          THREE.MathUtils.lerp(0.08, 0.02, entry),
        );
        pose.kneePoleR.set(-0.22, 0.35, 0.91).normalize();
      }
      pose.kneePoleL.set(0.22, 0.35, 0.91).normalize();

      // Sleeve (Hikite L) & high lapel (Tsurite R) pull cleanly over shoulder
      pose.handL.copy(
        torsoPoint(pose, spineUp, -0.22, THREE.MathUtils.lerp(-0.04, 0.08, entry), 0.34),
      );
      pose.handR.copy(
        torsoPoint(
          pose,
          spineUp,
          THREE.MathUtils.lerp(0.18, 0.14, entry),
          THREE.MathUtils.lerp(0.06, 0.2, entry),
          0.32,
        ),
      );
      pose.elbowPoleL.set(-0.82, 0.25, 0.5).normalize();
      pose.elbowPoleR.set(0.82, 0.35, 0.45).normalize();
      pose.handPostureL = 'grip';
      pose.handPostureR = 'grip';

      transformPoseWorld(pose, 0, 0, pelZ, yaw);
      if (equip !== 'none') mountHeldEquipment(eq, pose, equip);
      return { pose, phaseIndex, contraction01: 0.35 + entry * 0.65, cycle01 };
    }

    if (kind === 'wrestling_sitout_hip_heist') {
      eq.floorMat.visible = true;
      const mirror = variant === 1 ? -1 : 1;
      const heist = wave * rScale;

      // Compact referee's quadruped hover base -> shooting inside leg cleanly through midline into sit-out tripod!
      const pelvis = new THREE.Vector3(
        mirror * heist * 0.04,
        THREE.MathUtils.lerp(0.46, 0.3, heist),
        THREE.MathUtils.lerp(-0.22, 0.08, heist),
      );
      const ribcage = new THREE.Vector3(
        -mirror * heist * 0.08,
        THREE.MathUtils.lerp(0.52, 0.61, heist),
        THREE.MathUtils.lerp(0.21, -0.22, heist),
      );
      const spineDir = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
      const head = ribcage.clone().addScaledVector(spineDir, 0.2);

      const rawFwd = new THREE.Vector3(
        mirror * Math.sin(heist * 1.15) * 0.55,
        THREE.MathUtils.lerp(-0.96, 0.45, heist),
        THREE.MathUtils.lerp(0.28, 0.78, heist),
      ).normalize();
      const torsoForward = rawFwd
        .clone()
        .addScaledVector(spineDir, -rawFwd.dot(spineDir))
        .normalize();
      const torsoRight = new THREE.Vector3().crossVectors(torsoForward, spineDir).normalize();

      // Post hand stays planted wide-back (-0.36x, z -> -0.14) while inside leg threads cleanly along midline (+0.02x)!
      const postHand = new THREE.Vector3(
        -mirror * THREE.MathUtils.lerp(0.28, 0.36, heist),
        0.035,
        THREE.MathUtils.lerp(0.2, -0.16, heist),
      );
      const freeHand = new THREE.Vector3(
        mirror * THREE.MathUtils.lerp(0.26, 0.32, heist),
        THREE.MathUtils.lerp(0.035, 0.66, heist),
        THREE.MathUtils.lerp(0.2, 0.06, heist),
      );

      const baseFoot = new THREE.Vector3(
        mirror * THREE.MathUtils.lerp(0.22, 0.32, heist),
        THREE.MathUtils.lerp(0.052, 0.032, heist),
        THREE.MathUtils.lerp(-0.56, 0.12, heist),
      );
      const shootFoot = new THREE.Vector3(
        THREE.MathUtils.lerp(-mirror * 0.15, mirror * 0.02, heist),
        THREE.MathUtils.lerp(0.052, 0.08, heist) + Math.sin(heist * Math.PI) * 0.04,
        THREE.MathUtils.lerp(-0.56, 0.58, heist),
      );

      // Base knee flares wide outward (+mirror), while shooting knee tucks cleanly inward/upward (+mirror) away from post elbow!
      const baseKneePole = new THREE.Vector3(
        mirror * 0.75,
        0.48 * heist - 0.32 * (1 - heist),
        0.52,
      ).normalize();
      const shootKneePole = new THREE.Vector3(
        mirror * (0.28 * heist - 0.12 * (1 - heist)),
        0.72 * heist - 0.38 * (1 - heist),
        0.65,
      ).normalize();

      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.012),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: mirror === 1 ? freeHand : postHand,
        handR: mirror === 1 ? postHand : freeHand,
        footL: mirror === 1 ? baseFoot : shootFoot,
        footR: mirror === 1 ? shootFoot : baseFoot,
        elbowPoleL: new THREE.Vector3(0.84, 0.28, -0.46).normalize(),
        elbowPoleR: new THREE.Vector3(-0.84, 0.28, -0.46).normalize(),
        kneePoleL: mirror === 1 ? baseKneePole : shootKneePole,
        kneePoleR: mirror === 1 ? shootKneePole : baseKneePole,
        handPostureL: mirror === 1 && heist > 0.2 ? 'fist' : 'flat',
        handPostureR: mirror === -1 && heist > 0.2 ? 'fist' : 'flat',
        headForward: new THREE.Vector3(mirror * 0.2 * heist, -0.5 + heist * 0.65, 0.84).normalize(),
      };
      return { pose, phaseIndex, contraction01: 0.4 + heist * 0.6, cycle01 };
    }

    // 28. 'swim_stroke_catch_pull' — Hinged dryland swim stance executing High-Elbow EVF catch-to-hip pull!
    showTurfTrack(eq, { showGrid: true, showLane: false });
    const isButterfly = variant === 1;

    const pose = makeStandingBase(0.8, 1.04, 0.2);
    pose.pelvis.set(0, 0.8, -0.16);
    const bodyRoll = isButterfly ? 0 : sin * 0.24;
    const undulate = isButterfly ? sin * 0.04 : 0;
    applyTorsoOrientation(pose, 0, 1.06 + undulate * 1.2, bodyRoll, 0.014);
    pose.headForward = new THREE.Vector3(0, -0.82, 0.57).normalize();

    pose.footL.set(0.2, 0.006, -0.12);
    pose.footR.set(-0.2, 0.006, -0.12);
    pose.kneePoleL.set(0.14, 0.25, 0.96).normalize();
    pose.kneePoleR.set(-0.14, 0.25, 0.96).normalize();

    // High-Elbow Early Vertical Forearm (EVF) stroke loop kept below shoulder plane so dir never crosses pole:
    // phase 0 -> streamline entry (+0.58z), 0.25 -> EVF catch, 0.5 -> hip finish (-0.08z), 0.75 -> wide recovery
    const evalSwimHand = (sideSign: 1 | -1, strokeRad: number) => {
      const s = Math.sin(strokeRad); // +1 = underwater pull, -1 = wide recovery
      const c = Math.cos(strokeRad); // +1 = front entry, -1 = rear hip exit
      const pull01 = Math.max(0, s);
      const recov01 = Math.max(0, -s);

      const x = sideSign * (0.21 + pull01 * 0.04 + recov01 * 0.11);
      const y = 0.82 + c * 0.08 - pull01 * 0.14 + recov01 * 0.05;
      const z = 0.24 + c * 0.34 * rScale;
      return new THREE.Vector3(x, y, z);
    };

    const radL = rad;
    const radR = isButterfly ? rad : rad + Math.PI;
    pose.handL.copy(evalSwimHand(1, radL));
    pose.handR.copy(evalSwimHand(-1, radR));

    // High-elbow EVF pole points strongly UP (+Y) & laterally, orthogonal to downward arm reach
    pose.elbowPoleL.set(0.76, 0.6, -0.24).normalize();
    pose.elbowPoleR.set(-0.76, 0.6, -0.24).normalize();
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    pose.handPalmNormalL = V_NZ.clone();
    pose.handPalmNormalR = V_NZ.clone();
    pose.handForwardL = new THREE.Vector3(0, -1, 0);
    pose.handForwardR = new THREE.Vector3(0, -1, 0);

    mountHeldEquipment(eq, pose, equip === 'none' ? 'band_mid' : equip, {
      bandAnchor: new THREE.Vector3(0, 0.94, 1.06),
    });
    return {
      pose,
      phaseIndex,
      contraction01: isButterfly ? 0.5 + 0.45 * Math.max(0, sin) : 0.65 + 0.3 * Math.abs(sin),
      cycle01,
    };
  };
}
