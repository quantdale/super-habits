import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  computeCurvedSpineMid,
  keyframes,
  makeStandingBase,
  type AnimationFrameOutput,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  clampPoseArms,
  mountHeldEquipment,
  placeAgilityCones,
  showTurfTrack,
  V_X,
  V_Y,
  type HeldEquipKind,
} from '@/reboot/workout/studio3d/animations/builders/common';

export type TennisPickleballProKind =
  // Pro-Tour Tennis Biomechanics (11)
  | 'tennis_split_step_react'
  | 'tennis_open_stance_forehand'
  | 'tennis_semi_open_forehand_drive'
  | 'tennis_mogul_defensive_forehand'
  | 'tennis_two_hand_backhand_drive'
  | 'tennis_one_hand_backhand_topspin'
  | 'tennis_slice_backhand_defensive_lunge'
  | 'tennis_serve_pinpoint_trophy_arabesque'
  | 'tennis_approach_hop_to_low_volley'
  | 'tennis_drop_step_overhead_smash'
  | 'tennis_spider_recovery_footwork'
  // Pro-Tour Pickleball Biomechanics (9)
  | 'pb_nvz_ready_dink_shuffle'
  | 'pb_wide_crosscourt_cossack_dink'
  | 'pb_two_hand_backhand_topspin_roll'
  | 'pb_nvz_hands_battle_firefight'
  | 'pb_transition_zone_split_reset'
  | 'pb_third_shot_drive_to_split'
  | 'pb_erne_corner_bypass_hop'
  | 'pb_atp_wide_lateral_sweep'
  | 'pb_scorpion_low_squat_counter'
  // Hard-Court Deceleration, Cutting & Rotational Power (6)
  | 'athletic_tall_to_low_snapdown'
  | 'athletic_lateral_bound_deadstop_stick'
  | 'athletic_45deg_plant_and_cut'
  | 'athletic_505_turnaround_brake'
  | 'athletic_rotational_medball_scoop_catch'
  | 'athletic_split_stance_anti_rotation_chop';

export type TennisPickleballProSpec = {
  kind: TennisPickleballProKind;
  equip?: HeldEquipKind;
  rom?: number;
  isHold?: boolean;
  variant?: number;
};

const HOLD_ANCHOR: Record<TennisPickleballProKind, number> = {
  tennis_split_step_react: 0.36,
  tennis_open_stance_forehand: 0.44,
  tennis_semi_open_forehand_drive: 0.62,
  tennis_mogul_defensive_forehand: 0.44,
  tennis_two_hand_backhand_drive: 0.62,
  tennis_one_hand_backhand_topspin: 0.66,
  tennis_slice_backhand_defensive_lunge: 0.56,
  tennis_serve_pinpoint_trophy_arabesque: 0.42,
  tennis_approach_hop_to_low_volley: 0.62,
  tennis_drop_step_overhead_smash: 0.64,
  tennis_spider_recovery_footwork: 0.38,
  pb_nvz_ready_dink_shuffle: 0.14,
  pb_wide_crosscourt_cossack_dink: 0.52,
  pb_two_hand_backhand_topspin_roll: 0.6,
  pb_nvz_hands_battle_firefight: 0.38,
  pb_transition_zone_split_reset: 0.56,
  pb_third_shot_drive_to_split: 0.68,
  pb_erne_corner_bypass_hop: 0.64,
  pb_atp_wide_lateral_sweep: 0.58,
  pb_scorpion_low_squat_counter: 0.56,
  athletic_tall_to_low_snapdown: 0.58,
  athletic_lateral_bound_deadstop_stick: 0.66,
  athletic_45deg_plant_and_cut: 0.46,
  athletic_505_turnaround_brake: 0.46,
  athletic_rotational_medball_scoop_catch: 0.22,
  athletic_split_stance_anti_rotation_chop: 0.56,
};

/** Smooth C1 raised-cosine bell on [0, 1] peaking at 1 when u = 0.5, zero slope at 0 and 1. */
function raisedBell01(u: number): number {
  const c = Math.max(0, Math.min(1, u));
  return 0.5 - 0.5 * Math.cos(c * Math.PI * 2);
}

/**
 * C1-periodic cubic Hermite spline across sorted `[t, value]` knots on `[0, 1)`.
 * Uses smoothly weighted central differences on the circle so fast court bursts and swings
 * carry fluid momentum through waypoints and wrap seamlessly across `0.999 -> 0.000`.
 */
function periodicSpline(t: number, knots: readonly (readonly [number, number])[]): number {
  const n = knots.length;
  const u = ((t % 1) + 1) % 1;
  let idx = n - 1;
  for (let i = 0; i < n; i++) {
    if (knots[i][0] <= u) idx = i;
    else break;
  }
  const i0 = (idx - 1 + n) % n;
  const i1 = idx;
  const i2 = (idx + 1) % n;
  const i3 = (idx + 2) % n;

  const span = (a: number, b: number) => {
    let dt = knots[b][0] - knots[a][0];
    if (dt <= 0) dt += 1;
    return dt;
  };

  const dtPrev = span(i0, i1);
  const dtSeg = span(i1, i2);
  const dtNext = span(i2, i3);

  let local = u - knots[i1][0];
  if (local < 0) local += 1;
  const s = THREE.MathUtils.clamp(local / dtSeg, 0, 1);

  const y0 = knots[i0][1];
  const y1 = knots[i1][1];
  const y2 = knots[i2][1];
  const y3 = knots[i3][1];

  const dPrev = (y1 - y0) / dtPrev;
  const dSeg = (y2 - y1) / dtSeg;
  const dNext = (y3 - y2) / dtNext;

  // Monotone-damped tangent slopes prevent overshoot at hard braking stops while preserving flow
  const safeSlope = (sA: number, sB: number, wA: number, wB: number) => {
    if (sA * sB <= 0) return 0;
    const raw = (sA * wB + sB * wA) / (wA + wB);
    const cap = 2.6 * Math.min(Math.abs(sA), Math.abs(sB));
    return THREE.MathUtils.clamp(raw, -cap, cap);
  };

  const m1 = safeSlope(dPrev, dSeg, dtPrev, dtSeg) * dtSeg;
  const m2 = safeSlope(dSeg, dNext, dtSeg, dtNext) * dtSeg;

  const s2 = s * s;
  const s3 = s2 * s;
  const h00 = 2 * s3 - 3 * s2 + 1;
  const h10 = s3 - 2 * s2 + s;
  const h01 = -2 * s3 + 3 * s2;
  const h11 = s3 - s2;
  return h00 * y1 + h10 * m1 + h01 * y2 + h11 * m2;
}

/** Maps cycle time `t` onto 4 explicit biomechanical phases `[0, t1, t2, t3]`. */
function phaseFromSplits(t: number, t1: number, t2: number, t3: number): 0 | 1 | 2 | 3 {
  if (t < t1) return 0;
  if (t < t2) return 1;
  if (t < t3) return 2;
  return 3;
}

/**
 * Guarantees shoe sole clearance above `turfTrack` (`y = 0.013m`, limit `1.2cm`) under any
 * forefoot plantarflexion (`footFwdY < 0`) or heel-strike dorsiflexion (`footFwdY > 0`).
 */
function setCourtFoot(
  foot: THREE.Vector3,
  pose: RigPose,
  side: 'L' | 'R',
  x: number,
  airLift: number,
  z: number,
  fwdX = 0,
  fwdY = 0,
  fwdZ = 1,
): void {
  const dir = new THREE.Vector3(fwdX, fwdY, fwdZ).normalize();
  const minSoleY = 0.008 + Math.max(0, -dir.y) * 0.184 + Math.max(0, dir.y) * 0.064;
  foot.set(x, minSoleY + Math.max(0, airLift), z);
  if (side === 'L') pose.footForwardL = dir;
  else pose.footForwardR = dir;
}

/**
 * Sets an orthonormal 0.44m trunk frame from `pose.pelvis` with independent hip yaw (`hipYawRad`)
 * and thoracic ribcage yaw (`chestYawRad`) to model authentic pelvis-before-ribcage X-factor separation.
 */
function applyKineticTrunk(
  pose: RigPose,
  hipYawRad: number,
  chestYawRad: number,
  pitchForwardRad: number,
  lateralTiltRad = 0,
  archOffset = 0.014,
): { spineUp: THREE.Vector3; chestFwd: THREE.Vector3; chestRight: THREE.Vector3 } {
  const hCy = Math.cos(hipYawRad);
  const hSy = Math.sin(hipYawRad);
  pose.pelvisForward = new THREE.Vector3(hSy, 0, hCy).normalize();
  pose.pelvisRight = new THREE.Vector3(-hCy, 0, hSy).normalize();

  const cy = Math.cos(chestYawRad);
  const sy = Math.sin(chestYawRad);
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

/** Converts ribcage-local coordinates `(rightX, upY, fwdZ)` into world space. */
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

/** Sets torso-relative elbow poles pointing cleanly outward/forward to keep elbows off the ribcage. */
function setAthleticElbowPoles(
  pose: RigPose,
  spineUp: THREE.Vector3,
  outR = 0.72,
  upR = -0.48,
  fwdR = 0.28,
  outL = 0.72,
  upL = -0.48,
  fwdL = 0.28,
): void {
  pose.elbowPoleR
    .copy(pose.torsoRight)
    .multiplyScalar(outR)
    .addScaledVector(spineUp, upR)
    .addScaledVector(pose.torsoForward, fwdR)
    .normalize();
  pose.elbowPoleL
    .copy(pose.torsoRight)
    .multiplyScalar(-outL)
    .addScaledVector(spineUp, upL)
    .addScaledVector(pose.torsoForward, fwdL)
    .normalize();
}

/** Reflects a complete RigPose across X = 0 for left-handed / southpaw (`variant === 1`) execution. */
function mirrorPoseAcrossX(pose: RigPose): void {
  const flipX = (v?: THREE.Vector3) => {
    if (v) v.x = -v.x;
  };
  const swapVec = (a: THREE.Vector3, b: THREE.Vector3) => {
    const tx = a.x;
    const ty = a.y;
    const tz = a.z;
    a.set(-b.x, b.y, b.z);
    b.set(-tx, ty, tz);
  };
  const swapOptVec = (
    keyL: 'footForwardL' | 'knucklesL' | 'handForwardL' | 'handPalmNormalL' | 'handGripAxisL',
    keyR: 'footForwardR' | 'knucklesR' | 'handForwardR' | 'handPalmNormalR' | 'handGripAxisR',
  ) => {
    const l = pose[keyL];
    const r = pose[keyR];
    pose[keyL] = r ? new THREE.Vector3(-r.x, r.y, r.z) : undefined;
    pose[keyR] = l ? new THREE.Vector3(-l.x, l.y, l.z) : undefined;
  };

  flipX(pose.pelvis);
  flipX(pose.ribcage);
  flipX(pose.head);
  flipX(pose.spineMid);
  flipX(pose.torsoForward);
  flipX(pose.pelvisForward);
  flipX(pose.headForward);

  pose.torsoRight.set(pose.torsoRight.x, -pose.torsoRight.y, -pose.torsoRight.z);
  if (pose.pelvisRight) {
    pose.pelvisRight.set(pose.pelvisRight.x, -pose.pelvisRight.y, -pose.pelvisRight.z);
  }

  swapVec(pose.handL, pose.handR);
  swapVec(pose.footL, pose.footR);
  swapVec(pose.elbowPoleL, pose.elbowPoleR);
  swapVec(pose.kneePoleL, pose.kneePoleR);

  swapOptVec('footForwardL', 'footForwardR');
  swapOptVec('knucklesL', 'knucklesR');
  swapOptVec('handForwardL', 'handForwardR');
  swapOptVec('handPalmNormalL', 'handPalmNormalR');
  swapOptVec('handGripAxisL', 'handGripAxisR');

  const postL = pose.handPostureL;
  pose.handPostureL = pose.handPostureR;
  pose.handPostureR = postL;

  const liftL = pose.shoulderLiftL;
  pose.shoulderLiftL = pose.shoulderLiftR;
  pose.shoulderLiftR = liftL;

  const protL = pose.shoulderProtractL;
  pose.shoulderProtractL = pose.shoulderProtractR;
  pose.shoulderProtractR = protL;
}

/** Places court marker cones and mirrors their X coordinate when `mirrorX === true`. */
function placeCourtCones(
  eq: EquipmentSet,
  coords: readonly (readonly [number, number])[],
  mirrorX: boolean,
): void {
  const s = mirrorX ? -1 : 1;
  placeAgilityCones(
    eq,
    coords.map(([x, z]) => [x * s, z] as const),
  );
}

/**
 * Mounts racket/paddle training dowels (scaled cleanly to 27" tennis or 16" pickleball length
 * extending outward from the hitting palm so a 1.36m cross-body bar never stabs the chest) or
 * standard athletic resistance props (`medicine_ball`, `band_mid`, `cable_d`, etc.).
 */
function mountRacketOrAthleticProp(
  eq: EquipmentSet,
  pose: RigPose,
  equip: HeldEquipKind,
  opts: {
    isRacketOrPaddle: boolean;
    isPickleball?: boolean;
    dominantSide: 'L' | 'R';
    activeSideOverride?: 'L' | 'R' | 'both';
    twoHanded?: boolean;
    pulleyY?: number;
    bandAnchor?: THREE.Vector3;
    stackLift?: number;
  },
): void {
  if (equip === 'none') return;

  const {
    isRacketOrPaddle,
    isPickleball = false,
    dominantSide,
    activeSideOverride,
    twoHanded = false,
    pulleyY = 1.2,
    bandAnchor,
    stackLift = 0.35,
  } = opts;

  if (equip === 'dowel' && isRacketOrPaddle) {
    clampPoseArms(pose);
    const dowel = eq.use('mobilityDowel');
    const lenScale = isPickleball ? 0.3 : 0.48;
    const halfLen = 0.682 * lenScale;
    dowel.root.scale.set(lenScale, 1, 1);

    const solvedDom = solveArm(pose, dominantSide);
    const domHand = solvedDom.hand;
    const forearmDir = new THREE.Vector3().subVectors(solvedDom.hand, solvedDom.elbow).normalize();

    const bodyCore = pose.ribcage.clone().lerp(pose.pelvis, 0.35);
    const awayFromBody = new THREE.Vector3().subVectors(domHand, bodyCore);
    if (awayFromBody.lengthSq() < 1e-4) awayFromBody.copy(pose.torsoForward);
    awayFromBody.y = Math.max(-0.08, awayFromBody.y);
    awayFromBody.normalize();

    const shaftDir = forearmDir.clone().multiplyScalar(0.66).addScaledVector(awayFromBody, 0.78);
    // Keep tip clear of floor/turf when reaching low
    const minTipY = 0.085;
    const rawTipY = domHand.y + shaftDir.clone().normalize().y * (halfLen * 2);
    if (rawTipY < minTipY) {
      shaftDir.y += (minTipY - rawTipY) / (halfLen * 1.6);
    }
    shaftDir.normalize();

    if (twoHanded) {
      const offKey = dominantSide === 'R' ? 'handL' : 'handR';
      pose[offKey].copy(domHand).addScaledVector(shaftDir, 0.085);
      clampPoseArms(pose);
    }

    dowel.root.quaternion.setFromUnitVectors(V_X, shaftDir);
    // Start butt-cap 2.4cm ahead of grip center (inside closed palm) so it never grazes the wrist/forearm
    dowel.root.position.copy(domHand).addScaledVector(shaftDir, halfLen + 0.024);

    if (dominantSide === 'R') {
      pose.handGripAxisR = shaftDir.clone();
      if (twoHanded) pose.handGripAxisL = shaftDir.clone();
    } else {
      pose.handGripAxisL = shaftDir.clone();
      if (twoHanded) pose.handGripAxisR = shaftDir.clone();
    }
    return;
  }

  if (equip === 'dowel' && !isRacketOrPaddle) {
    // Ensure clean >= 0.44m two-hand grip width on full-length mobility dowel so shaft clears both forearms
    const mid = new THREE.Vector3().lerpVectors(pose.handL, pose.handR, 0.5);
    const span = new THREE.Vector3().subVectors(pose.handL, pose.handR);
    if (span.length() < 0.44) {
      const axis = span.lengthSq() > 1e-4 ? span.normalize() : pose.torsoRight.clone().negate();
      pose.handL.copy(mid).addScaledVector(axis, 0.22);
      pose.handR.copy(mid).addScaledVector(axis, -0.22);
    }
  }

  if (
    equip === 'cable_d' ||
    equip === 'cable_rope' ||
    equip === 'cable_bar' ||
    equip === 'cable_v'
  ) {
    // Place cableTower on -X at z = +0.76 so cable pulls from front-side (strictly +Z ahead of forearms, 0 (+X,+Z) camera occlusion!)
    eq.cableTower.position.set(0, 0, 0.76);
    eq.cableTower.rotation.y = -Math.PI / 2;
  }

  if (equip === 'medicine_ball') {
    // If hands were authored wide/independent (e.g. snap-down or skater bound), couple them cleanly in front of torso
    const spineUp = new THREE.Vector3().subVectors(pose.ribcage, pose.pelvis).normalize();
    let mid = new THREE.Vector3().lerpVectors(pose.handL, pose.handR, 0.5);
    const relFwd = new THREE.Vector3().subVectors(mid, pose.ribcage).dot(pose.torsoForward);
    const rawSpan = pose.handL.distanceTo(pose.handR);
    if (rawSpan > 0.36 || relFwd < 0.34) {
      const relUp = THREE.MathUtils.clamp(
        new THREE.Vector3().subVectors(mid, pose.ribcage).dot(spineUp),
        -0.2,
        0.34,
      );
      const relRight = THREE.MathUtils.clamp(
        new THREE.Vector3().subVectors(mid, pose.ribcage).dot(pose.torsoRight),
        -0.24,
        0.24,
      );
      mid = torsoPoint(pose, spineUp, relRight, relUp, Math.max(0.43, relFwd));
      pose.handR.copy(mid).addScaledVector(pose.torsoRight, 0.14);
      pose.handL.copy(mid).addScaledVector(pose.torsoRight, -0.14);
      setAthleticElbowPoles(pose, spineUp, 0.78, -0.44, 0.36, 0.78, -0.44, 0.36);
    }
    clampPoseArms(pose);
    const clampedMid = new THREE.Vector3().lerpVectors(pose.handL, pose.handR, 0.5);
    const spanVec = new THREE.Vector3().subVectors(pose.handL, pose.handR);
    if (spanVec.length() < 0.26) {
      const axis =
        spanVec.lengthSq() > 1e-4 ? spanVec.normalize() : pose.torsoRight.clone().negate();
      pose.handL.copy(clampedMid).addScaledVector(axis, 0.135);
      pose.handR.copy(clampedMid).addScaledVector(axis, -0.135);
      clampPoseArms(pose);
    }
    const newMid = new THREE.Vector3().lerpVectors(pose.handL, pose.handR, 0.5);
    const mb = eq.use('medicineBall');
    mb.root.position.copy(newMid).addScaledVector(pose.torsoForward, 0.105);
    return;
  }

  const resolvedBandAnchor =
    bandAnchor ??
    (isRacketOrPaddle && (equip === 'band_mid' || equip === 'band_high' || equip === 'band_floor')
      ? new THREE.Vector3(dominantSide === 'R' ? -0.92 : 0.92, 0.78, 0.82)
      : undefined);

  mountHeldEquipment(eq, pose, equip, {
    grip: equip === 'dumbbells' || equip === 'dumbbell_single' ? 'neutral' : 'pronated',
    activeSide: activeSideOverride ?? (twoHanded ? 'both' : dominantSide),
    pulleyY,
    pulleyZ: 0.98,
    bandAnchor: resolvedBandAnchor,
    stackLift,
  });
}

export function createTennisPickleballProEvaluator(
  spec: TennisPickleballProSpec,
): ExerciseEvaluator {
  const { kind, rom = 1, isHold = false, variant = 0 } = spec;
  const rScale = THREE.MathUtils.clamp(rom, 0.65, 1.2);
  const defaultEquip: HeldEquipKind =
    kind === 'athletic_rotational_medball_scoop_catch'
      ? 'medicine_ball'
      : kind === 'athletic_split_stance_anti_rotation_chop'
        ? 'band_mid'
        : 'none';
  const equip: HeldEquipKind = spec.equip ?? defaultEquip;
  const isSouthpaw = variant === 1;
  const isRacketOrPaddle = kind.startsWith('tennis_') || kind.startsWith('pb_');
  const isPickleball = kind.startsWith('pb_');

  return ({ phaseIndex: ctxPhase, cycle01, eq }) => {
    const rawT = ((cycle01 % 1) + 1) % 1;
    const rawRad = rawT * Math.PI * 2;
    const t = isHold ? (((HOLD_ANCHOR[kind] + Math.sin(rawRad) * 0.012) % 1) + 1) % 1 : rawT;

    const finalize = (
      pose: RigPose,
      computedPhase: 0 | 1 | 2 | 3,
      contraction01: number,
      opts: {
        mirror?: boolean;
        twoHanded?: boolean;
        activeSideOverride?: 'L' | 'R' | 'both';
        pulleyY?: number;
        bandAnchor?: THREE.Vector3;
        stackLift?: number;
        skipAutoEquip?: boolean;
      } = {},
    ): AnimationFrameOutput => {
      const doMirror = opts.mirror ?? isSouthpaw;
      if (doMirror) {
        mirrorPoseAcrossX(pose);
      }
      if (!opts.skipAutoEquip && equip !== 'none') {
        mountRacketOrAthleticProp(eq, pose, equip, {
          isRacketOrPaddle,
          isPickleball,
          dominantSide: doMirror ? 'L' : 'R',
          activeSideOverride: opts.activeSideOverride,
          twoHanded: opts.twoHanded,
          pulleyY: opts.pulleyY,
          bandAnchor: opts.bandAnchor,
          stackLift: opts.stackLift,
        });
      }
      return {
        pose,
        phaseIndex: isHold ? ctxPhase : computedPhase,
        contraction01: THREE.MathUtils.clamp(contraction01, 0, 1),
        cycle01,
      };
    };

    // =========================================================================
    // A. PRO-TOUR TENNIS BIOMECHANICS (11)
    // =========================================================================

    // 1. Elastic Airborne Split-Step -> Hip Pivot & Lateral Crossover First-Step Burst
    if (kind === 'tennis_split_step_react') {
      showTurfTrack(eq, { showGrid: true, showLane: true });
      placeCourtCones(
        eq,
        [
          [-0.86, -0.44],
          [0.86, -0.44],
        ],
        isSouthpaw,
      );

      const outPhase = phaseFromSplits(t, 0.24, 0.46, 0.78);
      const splitAir = t < 0.24 ? raisedBell01(t / 0.24) * 0.068 * rScale : 0;
      const pelX =
        periodicSpline(t, [
          [0, 0],
          [0.24, 0],
          [0.44, -0.02],
          [0.72, -0.32],
          [0.88, -0.14],
        ]) * rScale;
      const pelY = periodicSpline(t, [
        [0, 0.78],
        [0.12, 0.85],
        [0.25, 0.77],
        [0.42, 0.68],
        [0.68, 0.71],
        [0.86, 0.75],
      ]);
      const pelZ = periodicSpline(t, [
        [0, 0],
        [0.44, 0.02],
        [0.72, 0.08],
      ]);

      const hipYaw = periodicSpline(t, [
        [0, 0],
        [0.4, 0],
        [0.66, -0.82],
        [0.84, -0.34],
      ]);
      const chestYaw = periodicSpline(t, [
        [0, 0],
        [0.4, 0],
        [0.68, -1.04],
        [0.85, -0.38],
      ]);
      const pitch = periodicSpline(t, [
        [0, 0.2],
        [0.42, 0.28],
        [0.7, 0.3],
      ]);

      const pose = makeStandingBase(pelY, pitch, 0.24);
      pose.pelvis.set(pelX, pelY, pelZ);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, 0, 0.014);
      pose.headForward = new THREE.Vector3(-0.18 * Math.max(0, -chestYaw), -0.06, 0.98).normalize();

      // Feet widen in air -> forefoot split-step land -> left leg crosses cleanly IN FRONT of right leg along +Z
      const footLX =
        periodicSpline(t, [
          [0, 0.22],
          [0.24, 0.3],
          [0.44, 0.31],
          [0.72, -0.14],
          [0.88, 0.1],
        ]) * rScale;
      const footLZ = periodicSpline(t, [
        [0, 0.02],
        [0.44, 0.04],
        [0.6, 0.22],
        [0.74, 0.24],
        [0.9, 0.1],
      ]);
      const crossLiftL = t >= 0.44 && t < 0.74 ? raisedBell01((t - 0.44) / 0.3) * 0.085 : 0;

      const footRX =
        periodicSpline(t, [
          [0, -0.22],
          [0.24, -0.3],
          [0.44, -0.31],
          [0.72, -0.52],
          [0.88, -0.32],
        ]) * rScale;
      const footRZ = periodicSpline(t, [
        [0, 0.02],
        [0.44, 0.02],
        [0.72, -0.08],
      ]);
      const stepLiftR = t >= 0.76 ? raisedBell01((t - 0.76) / 0.24) * 0.05 : 0;

      setCourtFoot(
        pose.footL,
        pose,
        'L',
        footLX,
        splitAir + crossLiftL,
        footLZ,
        Math.sin(hipYaw * 0.7),
        -0.22,
        Math.cos(hipYaw * 0.7),
      );
      setCourtFoot(
        pose.footR,
        pose,
        'R',
        footRX,
        splitAir + stepLiftR,
        footRZ,
        Math.sin(hipYaw * 0.9),
        -0.22,
        Math.cos(hipYaw * 0.9),
      );
      pose.kneePoleL.set(0.18 + Math.sin(hipYaw) * 0.45, 0.35, 0.88).normalize();
      pose.kneePoleR.set(-0.26 + Math.sin(hipYaw) * 0.55, 0.35, 0.85).normalize();

      // Alert sternum ready hands snapping into early unit-turn racquet prep on crossover burst
      const turn01 = keyframes(t, [
        [0, 0],
        [0.42, 0],
        [0.72, 1],
        [0.96, 0.15],
      ]);
      const readyR = torsoPoint(pose, spineUp, 0.08, -0.1, 0.35);
      const prepR = torsoPoint(pose, spineUp, 0.26, 0.02, 0.26);
      pose.handR.lerpVectors(readyR, prepR, turn01);

      const readyL = torsoPoint(pose, spineUp, -0.12, -0.08, 0.35);
      const prepL = torsoPoint(pose, spineUp, -0.04, 0.04, 0.34);
      pose.handL.lerpVectors(readyL, prepL, turn01);

      setAthleticElbowPoles(pose, spineUp, 0.74, -0.52, 0.22, 0.74, -0.52, 0.22);
      pose.handPostureR = 'grip';
      pose.handPostureL = 'grip';

      return finalize(pose, outPhase, 0.45 + Math.max(splitAir * 5, turn01 * 0.5));
    }

    // 2. Open-Stance Forehand (45 deg hip-shoulder coil, outside-leg load, hip-first windshield-wiper whip)
    if (kind === 'tennis_open_stance_forehand') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      placeCourtCones(eq, [[-0.88, 0.08]], isSouthpaw);

      const outPhase = phaseFromSplits(t, 0.26, 0.5, 0.78);
      const pelX =
        periodicSpline(t, [
          [0, 0],
          [0.26, -0.18],
          [0.46, -0.25],
          [0.64, -0.15],
          [0.82, -0.06],
        ]) * rScale;
      const pelY = periodicSpline(t, [
        [0, 0.78],
        [0.26, 0.73],
        [0.46, 0.66],
        [0.64, 0.8],
        [0.82, 0.77],
      ]);

      // Hips fire open ~0.07 cycle BEFORE ribcage (authentic 45-deg X-factor stretch-shortening whip!)
      const hipYaw = periodicSpline(t, [
        [0, 0],
        [0.26, -0.44],
        [0.44, -0.6],
        [0.58, 0.22],
        [0.72, 0.44],
        [0.88, 0.14],
      ]);
      const chestYaw = periodicSpline(t, [
        [0, 0],
        [0.28, -0.92],
        [0.48, -1.38],
        [0.61, -0.12],
        [0.75, 0.74],
        [0.9, 0.2],
      ]);
      const pitch = periodicSpline(t, [
        [0, 0.18],
        [0.46, 0.22],
        [0.64, 0.12],
        [0.8, 0.16],
      ]);
      const tilt = periodicSpline(t, [
        [0, 0],
        [0.46, 0.08],
        [0.66, -0.1],
        [0.84, 0],
      ]);

      const pose = makeStandingBase(pelY, pitch, 0.24);
      pose.pelvis.set(pelX, pelY, 0.02);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, tilt, 0.016);
      pose.headForward = new THREE.Vector3(0, -0.05, 1).normalize();

      const footRX =
        periodicSpline(t, [
          [0, -0.23],
          [0.28, -0.48],
          [0.66, -0.46],
          [0.88, -0.26],
        ]) * rScale;
      const stepR = t >= 0.04 && t < 0.28 ? raisedBell01((t - 0.04) / 0.24) * 0.05 : 0;
      const recovR = t >= 0.74 ? raisedBell01((t - 0.74) / 0.24) * 0.045 : 0;
      const pivotHeelR = t >= 0.5 && t < 0.8 ? raisedBell01((t - 0.5) / 0.3) * 0.38 : 0;

      const footLX = periodicSpline(t, [
        [0, 0.22],
        [0.44, 0.12],
        [0.68, 0.16],
        [0.9, 0.22],
      ]);
      const footLZ = periodicSpline(t, [
        [0, 0.02],
        [0.46, 0.08],
        [0.7, 0.12],
      ]);

      setCourtFoot(pose.footL, pose, 'L', footLX, 0, footLZ, 0.12, -0.12, 0.98);
      setCourtFoot(
        pose.footR,
        pose,
        'R',
        footRX,
        stepR + recovR,
        -0.02,
        -0.28 + pivotHeelR * 0.45,
        -0.14 - pivotHeelR,
        0.92,
      );
      pose.kneePoleL.set(0.24, 0.35, 0.9).normalize();
      pose.kneePoleR.set(-0.34 + pivotHeelR * 0.45, 0.35, 0.88).normalize();

      // Dominant hitting hand: ready -> high loop takeback -> slot lag drop -> out-front contact -> windshield-wiper finish past left shoulder
      const domRight = periodicSpline(t, [
        [0, 0.08],
        [0.26, 0.36],
        [0.48, 0.42],
        [0.61, 0.26],
        [0.76, -0.22],
        [0.9, -0.04],
      ]);
      const domUp = periodicSpline(t, [
        [0, -0.1],
        [0.26, -0.02],
        [0.48, -0.2],
        [0.61, -0.04],
        [0.76, 0.18],
        [0.9, 0.02],
      ]);
      const domFwd = periodicSpline(t, [
        [0, 0.35],
        [0.26, 0.22],
        [0.48, 0.06],
        [0.61, 0.46],
        [0.76, 0.38],
        [0.9, 0.36],
      ]);
      pose.handR.copy(torsoPoint(pose, spineUp, domRight, domUp, domFwd));

      // Windshield-wiper forearm pronation across contact into follow-through
      const wiper = keyframes(t, [
        [0, 0],
        [0.52, 0],
        [0.74, 1],
        [0.94, 0],
      ]);
      pose.knucklesR = pose.torsoForward
        .clone()
        .multiplyScalar(0.65)
        .addScaledVector(pose.torsoRight, -0.55 * wiper)
        .addScaledVector(spineUp, -0.35 * wiper)
        .normalize();

      // Non-hitting left arm extends cleanly across toward sideline in coil, then clears forward-left to catch/balance
      const offRight = periodicSpline(t, [
        [0, -0.1],
        [0.28, 0.06],
        [0.48, 0.14],
        [0.64, -0.32],
        [0.8, -0.3],
      ]);
      const offUp = periodicSpline(t, [
        [0, -0.08],
        [0.46, 0.04],
        [0.66, 0.0],
        [0.8, 0.06],
      ]);
      const offFwd = periodicSpline(t, [
        [0, 0.35],
        [0.46, 0.38],
        [0.66, 0.34],
        [0.8, 0.32],
      ]);
      pose.handL.copy(torsoPoint(pose, spineUp, offRight, offUp, offFwd));

      setAthleticElbowPoles(
        pose,
        spineUp,
        0.74,
        -0.56 + wiper * 0.32,
        -0.24 + wiper * 0.68,
        0.72,
        -0.48,
        0.42,
      );
      pose.handPostureR = 'grip';
      pose.handPostureL = 'neutral';

      return finalize(pose, outPhase, 0.38 + Math.abs(chestYaw) * 0.42);
    }

    // 3. Semi-Open Forehand Drive (diagonal step-in weight transfer from rear leg through front hip)
    if (kind === 'tennis_semi_open_forehand_drive') {
      showTurfTrack(eq, { showGrid: true, showLane: true });

      const outPhase = phaseFromSplits(t, 0.25, 0.48, 0.78);
      const pelX = periodicSpline(t, [
        [0, 0],
        [0.26, -0.1],
        [0.48, -0.06],
        [0.68, 0.04],
        [0.86, 0.02],
      ]);
      const pelY = periodicSpline(t, [
        [0, 0.79],
        [0.26, 0.72],
        [0.46, 0.68],
        [0.68, 0.81],
        [0.86, 0.78],
      ]);
      const pelZ =
        periodicSpline(t, [
          [0, -0.08],
          [0.26, -0.16],
          [0.48, -0.04],
          [0.72, 0.18],
          [0.88, 0.06],
        ]) * rScale;

      const hipYaw = periodicSpline(t, [
        [0, 0],
        [0.26, -0.68],
        [0.44, -0.76],
        [0.6, 0.18],
        [0.74, 0.42],
        [0.9, 0.12],
      ]);
      const chestYaw = periodicSpline(t, [
        [0, 0],
        [0.28, -1.02],
        [0.48, -1.36],
        [0.62, -0.08],
        [0.76, 0.72],
        [0.9, 0.18],
      ]);
      const pitch = periodicSpline(t, [
        [0, 0.18],
        [0.46, 0.24],
        [0.7, 0.16],
      ]);

      const pose = makeStandingBase(pelY, pitch, 0.22);
      pose.pelvis.set(pelX, pelY, pelZ);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, 0, 0.016);
      pose.headForward = new THREE.Vector3(0, -0.04, 1).normalize();

      // Rear right foot loads at z = -0.22 then pivots onto ball of foot as front left foot steps diagonally in to z = +0.28
      const stepInL = keyframes(t, [
        [0, 0],
        [0.22, 0],
        [0.48, 1],
        [0.8, 1],
      ]);
      const stepAirL =
        (t >= 0.22 && t < 0.48 ? raisedBell01((t - 0.22) / 0.26) * 0.065 : 0) +
        (t >= 0.8 ? raisedBell01((t - 0.8) / 0.2) * 0.05 : 0);
      const rearPivot = keyframes(t, [
        [0, 0],
        [0.48, 0],
        [0.72, 1],
        [0.84, 0.6],
      ]);

      setCourtFoot(
        pose.footL,
        pose,
        'L',
        THREE.MathUtils.lerp(0.22, 0.08, stepInL),
        stepAirL,
        THREE.MathUtils.lerp(-0.04, 0.28 * rScale, stepInL),
        0.08,
        -0.08,
        0.99,
      );
      setCourtFoot(
        pose.footR,
        pose,
        'R',
        -0.22,
        0,
        THREE.MathUtils.lerp(-0.14, -0.22, stepInL) + rearPivot * 0.08,
        -0.26 + rearPivot * 0.32,
        -0.12 - rearPivot * 0.38,
        0.94,
      );
      pose.kneePoleL.set(0.18, 0.35, 0.92).normalize();
      pose.kneePoleR.set(-0.22 + rearPivot * 0.3, 0.35, 0.9).normalize();

      // Long high-extension topspin drive path
      const domRight = periodicSpline(t, [
        [0, 0.08],
        [0.26, 0.32],
        [0.48, 0.36],
        [0.62, 0.22],
        [0.76, -0.22],
        [0.9, -0.06],
      ]);
      const domUp = periodicSpline(t, [
        [0, -0.1],
        [0.26, 0.1],
        [0.48, -0.2],
        [0.62, 0.02],
        [0.76, 0.26],
        [0.9, 0.04],
      ]);
      const domFwd = periodicSpline(t, [
        [0, 0.35],
        [0.26, 0.14],
        [0.48, -0.06],
        [0.62, 0.48],
        [0.76, 0.38],
        [0.9, 0.36],
      ]);
      pose.handR.copy(torsoPoint(pose, spineUp, domRight, domUp, domFwd));

      const offRight = periodicSpline(t, [
        [0, -0.1],
        [0.46, 0.12],
        [0.64, -0.32],
        [0.8, -0.26],
      ]);
      const offUp = periodicSpline(t, [
        [0, -0.08],
        [0.46, 0.04],
        [0.76, 0.1],
      ]);
      pose.handL.copy(torsoPoint(pose, spineUp, offRight, offUp, 0.36));

      setAthleticElbowPoles(pose, spineUp, 0.68, -0.36, 0.48, 0.72, -0.45, 0.42);
      pose.handPostureR = 'grip';
      pose.handPostureL = 'neutral';

      return finalize(pose, outPhase, 0.4 + Math.max(stepInL * 0.3, rearPivot * 0.55));
    }

    // 4. Mogul Defensive Forehand (0.55m lateral sprint -> deep outside-leg mogul squat brake & whip -> crossover recovery)
    if (kind === 'tennis_mogul_defensive_forehand') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      placeCourtCones(eq, [[-0.96, -0.16]], isSouthpaw);

      const outPhase = phaseFromSplits(t, 0.28, 0.52, 0.78);
      const pelX =
        periodicSpline(t, [
          [0, 0.08],
          [0.28, -0.42],
          [0.46, -0.48],
          [0.68, -0.26],
          [0.86, -0.04],
        ]) * rScale;
      const pelY = periodicSpline(t, [
        [0, 0.76],
        [0.16, 0.79],
        [0.32, 0.66],
        [0.46, 0.58],
        [0.66, 0.78],
        [0.84, 0.75],
      ]);

      const hipYaw = periodicSpline(t, [
        [0, -0.15],
        [0.26, -0.95],
        [0.46, -0.68],
        [0.66, 0.36],
        [0.86, 0.08],
      ]);
      const chestYaw = periodicSpline(t, [
        [0, -0.2],
        [0.28, -1.18],
        [0.48, -1.32],
        [0.68, 0.62],
        [0.86, 0.14],
      ]);
      const pitch = periodicSpline(t, [
        [0, 0.22],
        [0.28, 0.3],
        [0.48, 0.24],
        [0.68, 0.14],
      ]);
      const tilt = periodicSpline(t, [
        [0, 0],
        [0.46, 0.16],
        [0.68, -0.08],
      ]);

      const pose = makeStandingBase(pelY, pitch, 0.25);
      pose.pelvis.set(pelX, pelY, 0.02);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, tilt, 0.015);
      pose.headForward = new THREE.Vector3(0, -0.04, 1).normalize();

      // Wide 0.55m pursuit stride -> deep outside right foot brake at x = -0.68 -> forceful push-off crossover recovery
      const footRX =
        periodicSpline(t, [
          [0, -0.14],
          [0.28, -0.68],
          [0.56, -0.68],
          [0.78, -0.34],
        ]) * rScale;
      const footLX =
        periodicSpline(t, [
          [0, 0.28],
          [0.28, -0.14],
          [0.48, -0.1],
          [0.72, 0.08],
          [0.88, 0.24],
        ]) * rScale;
      const footLZ = periodicSpline(t, [
        [0, 0.02],
        [0.28, 0.12],
        [0.52, 0.1],
        [0.74, 0.18],
      ]);
      const sprintAirR =
        (t >= 0.04 && t < 0.28 ? raisedBell01((t - 0.04) / 0.24) * 0.075 : 0) +
        (t >= 0.62 && t < 0.88 ? raisedBell01((t - 0.62) / 0.26) * 0.07 : 0);
      const sprintAirL =
        (t < 0.22 ? raisedBell01(t / 0.22) * 0.055 : 0) +
        (t >= 0.52 && t < 0.78 ? raisedBell01((t - 0.52) / 0.26) * 0.075 : 0);

      setCourtFoot(pose.footL, pose, 'L', footLX, sprintAirL, footLZ, 0.1, -0.18, 0.98);
      setCourtFoot(pose.footR, pose, 'R', footRX, sprintAirR, -0.04, -0.34, -0.16, 0.92);
      pose.kneePoleL.set(0.22, 0.35, 0.91).normalize();
      pose.kneePoleR.set(-0.42, 0.35, 0.84).normalize();

      // Steep low-to-high defensive lasso/buggy-whip topspin finish clearing high above shoulder/head
      const domRight = periodicSpline(t, [
        [0, 0.1],
        [0.28, 0.28],
        [0.48, 0.36],
        [0.62, 0.22],
        [0.76, -0.16],
        [0.9, 0.02],
      ]);
      const domUp = periodicSpline(t, [
        [0, -0.08],
        [0.28, -0.06],
        [0.48, -0.24],
        [0.62, 0.06],
        [0.76, 0.34],
        [0.9, 0.06],
      ]);
      const domFwd = periodicSpline(t, [
        [0, 0.34],
        [0.28, 0.22],
        [0.48, 0.02],
        [0.62, 0.44],
        [0.76, 0.36],
        [0.9, 0.35],
      ]);
      pose.handR.copy(torsoPoint(pose, spineUp, domRight, domUp, domFwd));

      const offRight = periodicSpline(t, [
        [0, -0.12],
        [0.46, -0.36],
        [0.68, -0.32],
        [0.86, -0.16],
      ]);
      const offUp = periodicSpline(t, [
        [0, -0.06],
        [0.46, 0.1],
        [0.72, 0.04],
      ]);
      pose.handL.copy(torsoPoint(pose, spineUp, offRight, offUp, 0.32));

      setAthleticElbowPoles(pose, spineUp, 0.72, -0.25, 0.52, 0.74, -0.45, 0.35);
      pose.handPostureR = 'grip';
      pose.handPostureL = 'neutral';

      return finalize(pose, outPhase, 0.52 + (0.78 - pelY) * 2.2);
    }

    // 5. Two-Hand Backhand Drive (split-step -> unit turn near left hip -> front-leg brace & high finish, elbows >= 16cm clear!)
    if (kind === 'tennis_two_hand_backhand_drive') {
      showTurfTrack(eq, { showGrid: true, showLane: false });

      const outPhase = phaseFromSplits(t, 0.22, 0.48, 0.78);
      const splitHop = t < 0.2 ? raisedBell01(t / 0.2) * 0.055 * rScale : 0;

      const pelX = periodicSpline(t, [
        [0, 0],
        [0.44, 0.1],
        [0.68, 0.02],
        [0.86, 0],
      ]);
      const pelY =
        periodicSpline(t, [
          [0, 0.78],
          [0.22, 0.74],
          [0.46, 0.68],
          [0.68, 0.78],
          [0.86, 0.77],
        ]) + splitHop;
      const pelZ = periodicSpline(t, [
        [0, -0.04],
        [0.44, -0.06],
        [0.72, 0.12],
      ]);

      // Unit turn toward +X (left/backhand side for righty) -> pelvis-led uncoil through contact
      const hipYaw = periodicSpline(t, [
        [0, 0],
        [0.24, 0.38],
        [0.44, 0.74],
        [0.6, 0.04],
        [0.74, -0.22],
        [0.9, -0.06],
      ]);
      const chestYaw = periodicSpline(t, [
        [0, 0],
        [0.26, 0.72],
        [0.46, 1.28],
        [0.62, 0.18],
        [0.76, -0.44],
        [0.9, -0.1],
      ]);
      const pitch = periodicSpline(t, [
        [0, 0.18],
        [0.46, 0.24],
        [0.7, 0.16],
      ]);

      const pose = makeStandingBase(pelY, pitch, 0.24);
      pose.pelvis.set(pelX, pelY, pelZ);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, 0, 0.014);
      pose.headForward = new THREE.Vector3(0, -0.04, 1).normalize();

      // Rear left foot anchors at (x = +0.26, z = -0.10) while front right foot steps across-forward to (x = +0.02, z = +0.28)
      const stepAcross = keyframes(t, [
        [0, 0],
        [0.22, 0],
        [0.5, 1],
        [0.8, 1],
      ]);
      const stepAirR =
        (t >= 0.22 && t < 0.5 ? raisedBell01((t - 0.22) / 0.28) * 0.065 : 0) +
        (t >= 0.8 ? raisedBell01((t - 0.8) / 0.2) * 0.05 : 0);
      const rearPivotL = keyframes(t, [
        [0, 0],
        [0.5, 0],
        [0.74, 1],
        [0.86, 0.5],
      ]);

      setCourtFoot(
        pose.footL,
        pose,
        'L',
        0.26,
        splitHop * 0.85,
        -0.1,
        0.24 - rearPivotL * 0.28,
        -0.12 - rearPivotL * 0.34,
        0.95,
      );
      setCourtFoot(
        pose.footR,
        pose,
        'R',
        THREE.MathUtils.lerp(-0.24, 0.02, stepAcross),
        splitHop * 0.85 + stepAirR,
        THREE.MathUtils.lerp(0.02, 0.28 * rScale, stepAcross),
        0.04,
        -0.08,
        0.99,
      );
      pose.kneePoleL.set(0.24 - rearPivotL * 0.22, 0.35, 0.91).normalize();
      pose.kneePoleR.set(-0.14, 0.35, 0.93).normalize();

      // Coupled two-hand grip arc kept strictly >= 0.39m in front of sternum so elbows stay >= 16cm clear of chest!
      const gripRight = periodicSpline(t, [
        [0, 0],
        [0.26, -0.18],
        [0.46, -0.27],
        [0.62, -0.02],
        [0.76, 0.26],
        [0.9, 0.1],
      ]);
      const gripUp = periodicSpline(t, [
        [0, -0.1],
        [0.26, -0.04],
        [0.46, -0.18],
        [0.62, -0.02],
        [0.76, 0.2],
        [0.9, 0.02],
      ]);
      const gripFwd = periodicSpline(t, [
        [0, 0.38],
        [0.46, 0.39],
        [0.62, 0.46],
        [0.76, 0.4],
      ]);

      const gripCenter = torsoPoint(pose, spineUp, gripRight, gripUp, gripFwd);
      // Right hand bottom grip, left hand top grip (~9.5cm apart, clean V-forearm spacing)
      pose.handR
        .copy(gripCenter)
        .addScaledVector(pose.torsoRight, 0.046)
        .addScaledVector(spineUp, -0.024);
      pose.handL
        .copy(gripCenter)
        .addScaledVector(pose.torsoRight, -0.046)
        .addScaledVector(spineUp, 0.028);

      // Push both elbow poles strongly forward & laterally outward away from chest
      setAthleticElbowPoles(pose, spineUp, 0.56, -0.32, 0.76, 0.56, -0.32, 0.76);
      pose.handPostureR = 'grip';
      pose.handPostureL = 'grip';

      return finalize(pose, outPhase, 0.42 + Math.abs(gripRight) * 1.9, { twoHanded: true });
    }

    // 6. One-Hand Backhand Topspin (side-on throat cradle -> sweeping low-to-high right-arm whip + symmetrical counter-wing!)
    if (kind === 'tennis_one_hand_backhand_topspin') {
      showTurfTrack(eq, { showGrid: true, showLane: true });

      const outPhase = phaseFromSplits(t, 0.24, 0.48, 0.8);
      const pelX = periodicSpline(t, [
        [0, 0],
        [0.44, 0.08],
        [0.72, 0.02],
      ]);
      const pelY = periodicSpline(t, [
        [0, 0.79],
        [0.24, 0.74],
        [0.46, 0.67],
        [0.72, 0.82],
        [0.88, 0.79],
      ]);
      const pelZ = periodicSpline(t, [
        [0, -0.06],
        [0.46, -0.04],
        [0.74, 0.14],
      ]);

      // Classic side-on poise: torso coils deeply (+1.38 rad) and stays side-on (+0.48 rad) at finish!
      const hipYaw = periodicSpline(t, [
        [0, 0],
        [0.24, 0.72],
        [0.46, 1.08],
        [0.68, 0.52],
        [0.8, 0.44],
        [0.92, 0.16],
      ]);
      const chestYaw = periodicSpline(t, [
        [0, 0],
        [0.24, 1.08],
        [0.46, 1.42],
        [0.66, 0.62],
        [0.8, 0.48],
        [0.92, 0.18],
      ]);
      const pitch = periodicSpline(t, [
        [0, 0.16],
        [0.46, 0.24],
        [0.72, 0.1],
      ]);

      const pose = makeStandingBase(pelY, pitch, 0.22);
      pose.pelvis.set(pelX, pelY, pelZ);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, 0, 0.018);
      pose.headForward = new THREE.Vector3(0, -0.03, 1).normalize();

      const stepInR = keyframes(t, [
        [0, 0],
        [0.2, 0],
        [0.48, 1],
        [0.82, 1],
      ]);
      const stepAirR =
        (t >= 0.2 && t < 0.48 ? raisedBell01((t - 0.2) / 0.28) * 0.065 : 0) +
        (t >= 0.82 ? raisedBell01((t - 0.82) / 0.18) * 0.045 : 0);

      setCourtFoot(pose.footL, pose, 'L', 0.26, 0, -0.14, 0.55, -0.14, 0.82);
      setCourtFoot(
        pose.footR,
        pose,
        'R',
        THREE.MathUtils.lerp(-0.22, 0.04, stepInR),
        stepAirR,
        THREE.MathUtils.lerp(0.02, 0.28 * rScale, stepInR),
        0.16,
        -0.06,
        0.98,
      );
      pose.kneePoleL.set(0.38, 0.35, 0.86).normalize();
      pose.kneePoleR.set(-0.08, 0.35, 0.94).normalize();

      // Right hitting arm: throat cradle loop -> low pocket outside left thigh -> sweeping majestic high finish
      const domRight = periodicSpline(t, [
        [0, 0.06],
        [0.24, -0.16],
        [0.46, -0.24],
        [0.62, 0.22],
        [0.76, 0.42],
        [0.9, 0.18],
      ]);
      const domUp = periodicSpline(t, [
        [0, -0.1],
        [0.24, 0.1],
        [0.46, -0.22],
        [0.62, 0.08],
        [0.76, 0.36],
        [0.9, 0.08],
      ]);
      const domFwd = periodicSpline(t, [
        [0, 0.36],
        [0.24, 0.34],
        [0.46, 0.34],
        [0.62, 0.46],
        [0.76, 0.24],
        [0.9, 0.34],
      ]);
      pose.handR.copy(torsoPoint(pose, spineUp, domRight, domUp, domFwd));

      // Left non-hitting arm cradles throat through 0.46 then spreads symmetrically backward like wings!
      const offRight = periodicSpline(t, [
        [0, -0.06],
        [0.24, -0.24],
        [0.46, -0.32],
        [0.64, -0.4],
        [0.78, -0.46],
        [0.9, -0.2],
      ]);
      const offUp = periodicSpline(t, [
        [0, -0.08],
        [0.24, 0.12],
        [0.46, -0.18],
        [0.64, 0.02],
        [0.78, 0.12],
        [0.9, -0.02],
      ]);
      const offFwd = periodicSpline(t, [
        [0, 0.36],
        [0.24, 0.34],
        [0.46, 0.32],
        [0.64, 0.04],
        [0.78, -0.14],
        [0.9, 0.24],
      ]);
      pose.handL.copy(torsoPoint(pose, spineUp, offRight, offUp, offFwd));

      setAthleticElbowPoles(pose, spineUp, 0.68, -0.3, 0.62, 0.78, -0.38, -0.25);
      pose.handPostureR = 'grip';
      pose.handPostureL = t >= 0.5 && t < 0.88 ? 'neutral' : 'grip';

      return finalize(pose, outPhase, 0.42 + Math.max(0, domUp + 0.1) * 1.2);
    }

    // 7. Defensive Slice Backhand Lunge (deep low forward-diagonal lunge + high-to-low underspin slice + long rear leg)
    if (kind === 'tennis_slice_backhand_defensive_lunge') {
      showTurfTrack(eq, { showGrid: true, showLane: true });
      placeCourtCones(eq, [[0.88, 0.28]], isSouthpaw);

      const outPhase = phaseFromSplits(t, 0.24, 0.52, 0.78);
      const lunge = keyframes(t, [
        [0, 0],
        [0.2, 0.15],
        [0.5, 1],
        [0.74, 0.92],
      ]);

      const pelX = THREE.MathUtils.lerp(0, 0.18 * rScale, lunge);
      const pelY = periodicSpline(t, [
        [0, 0.79],
        [0.24, 0.75],
        [0.52, 0.59],
        [0.72, 0.62],
        [0.88, 0.74],
      ]);
      const pelZ = THREE.MathUtils.lerp(-0.08, 0.12 * rScale, lunge);

      const hipYaw = periodicSpline(t, [
        [0, 0],
        [0.24, 0.88],
        [0.52, 1.08],
        [0.74, 0.72],
        [0.9, 0.22],
      ]);
      const chestYaw = periodicSpline(t, [
        [0, 0],
        [0.24, 1.22],
        [0.52, 1.28],
        [0.74, 0.68],
        [0.9, 0.24],
      ]);
      const pitch = THREE.MathUtils.lerp(0.18, 0.28, lunge);

      const pose = makeStandingBase(pelY, pitch, 0.22);
      pose.pelvis.set(pelX, pelY, pelZ);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, 0, 0.015);
      pose.headForward = new THREE.Vector3(0.16 * lunge, -0.08, 0.98).normalize();

      // Front right leg lunges deep to (x = +0.16, z = +0.42), rear left leg extends long behind at (x = +0.34, z = -0.34)
      const lungeAirR =
        (t >= 0.18 && t < 0.5 ? raisedBell01((t - 0.18) / 0.32) * 0.07 : 0) +
        (t >= 0.76 ? raisedBell01((t - 0.76) / 0.24) * 0.055 : 0);

      setCourtFoot(
        pose.footL,
        pose,
        'L',
        THREE.MathUtils.lerp(0.24, 0.34, lunge),
        0,
        THREE.MathUtils.lerp(-0.08, -0.34 * rScale, lunge),
        0.42,
        -0.14 - lunge * 0.34,
        0.86,
      );
      setCourtFoot(
        pose.footR,
        pose,
        'R',
        THREE.MathUtils.lerp(-0.22, 0.14, lunge),
        lungeAirR,
        THREE.MathUtils.lerp(0.02, 0.42 * rScale, lunge),
        0.16,
        -0.04,
        0.98,
      );
      pose.kneePoleL.set(0.32, 0.32, 0.89).normalize();
      pose.kneePoleR.set(-0.06, 0.36, 0.93).normalize();

      // High-shoulder slice chamber -> knifing high-to-low underspin cut -> poised forward-extended finish
      const domRight = periodicSpline(t, [
        [0, 0.06],
        [0.26, -0.18],
        [0.44, -0.22],
        [0.6, 0.24],
        [0.76, 0.42],
        [0.9, 0.18],
      ]);
      const domUp = periodicSpline(t, [
        [0, -0.08],
        [0.26, 0.22],
        [0.44, 0.18],
        [0.6, -0.12],
        [0.76, -0.02],
        [0.9, -0.06],
      ]);
      const domFwd = periodicSpline(t, [
        [0, 0.36],
        [0.26, 0.34],
        [0.44, 0.34],
        [0.6, 0.46],
        [0.76, 0.28],
        [0.9, 0.34],
      ]);
      pose.handR.copy(torsoPoint(pose, spineUp, domRight, domUp, domFwd));

      const offRight = periodicSpline(t, [
        [0, -0.08],
        [0.26, -0.26],
        [0.44, -0.3],
        [0.64, -0.44],
        [0.78, -0.46],
        [0.9, -0.2],
      ]);
      const offUp = periodicSpline(t, [
        [0, -0.08],
        [0.26, 0.22],
        [0.44, 0.16],
        [0.66, 0.08],
        [0.9, -0.04],
      ]);
      const offFwd = periodicSpline(t, [
        [0, 0.36],
        [0.44, 0.32],
        [0.68, -0.14],
        [0.9, 0.22],
      ]);
      pose.handL.copy(torsoPoint(pose, spineUp, offRight, offUp, offFwd));

      setAthleticElbowPoles(pose, spineUp, 0.66, -0.35, 0.64, 0.78, -0.36, -0.28);
      pose.handPostureR = 'grip';
      pose.handPostureL = t >= 0.46 && t < 0.88 ? 'neutral' : 'grip';

      return finalize(pose, outPhase, 0.45 + lunge * 0.5);
    }

    // 8. Pinpoint Trophy Serve & Single-Leg Arabesque Landing (4-phase ATP/WTA Tour Serve!)
    if (kind === 'tennis_serve_pinpoint_trophy_arabesque') {
      showTurfTrack(eq, { showGrid: true, showLane: true });
      placeCourtCones(eq, [[-0.82, -0.38]], isSouthpaw);

      const outPhase = phaseFromSplits(t, 0.24, 0.5, 0.74);
      const jumpBell = t >= 0.48 && t < 0.76 ? raisedBell01((t - 0.48) / 0.28) : 0;
      const arabesque = t >= 0.7 && t < 0.96 ? raisedBell01((t - 0.7) / 0.26) : 0;

      const pelY =
        periodicSpline(t, [
          [0, 0.83],
          [0.2, 0.81],
          [0.42, 0.69],
          [0.61, 0.93],
          [0.78, 0.74],
          [0.92, 0.8],
        ]) +
        jumpBell * 0.34 * rScale;
      const pelZ = periodicSpline(t, [
        [0, -0.06],
        [0.42, 0.08],
        [0.62, 0.16],
        [0.8, 0.24],
        [0.94, 0.04],
      ]);

      const hipYaw = periodicSpline(t, [
        [0, -0.92],
        [0.42, -1.04],
        [0.6, -0.06],
        [0.76, 0.18],
        [0.92, -0.58],
      ]);
      const chestYaw = periodicSpline(t, [
        [0, -1.08],
        [0.44, -1.24],
        [0.62, 0.08],
        [0.76, 0.36],
        [0.92, -0.68],
      ]);
      const pitch = periodicSpline(t, [
        [0, 0.06],
        [0.42, -0.18],
        [0.62, 0.04],
        [0.8, 0.34],
        [0.94, 0.14],
      ]);
      const tilt = periodicSpline(t, [
        [0, 0],
        [0.44, -0.24],
        [0.61, -0.28],
        [0.78, 0.04],
      ]);

      const pose = makeStandingBase(pelY, 0.08, 0.18);
      pose.pelvis.set(0, pelY, pelZ);
      const { spineUp } = applyKineticTrunk(
        pose,
        hipYaw,
        chestYaw,
        pitch,
        tilt,
        0.022 - arabesque * 0.012,
      );

      const lookUp = t >= 0.2 && t < 0.66 ? raisedBell01((t - 0.2) / 0.46) : 0;
      pose.headForward = new THREE.Vector3(0, 0.62 * lookUp - 0.12 * arabesque, 0.84).normalize();

      // Pinpoint slide-up of rear right foot -> explosive dual-leg launch -> front-left single-leg court landing + rear-right Arabesque kick!
      const footLX = periodicSpline(t, [
        [0, 0.14],
        [0.42, 0.13],
        [0.78, 0.1],
      ]);
      const footLZ = periodicSpline(t, [
        [0, 0.06],
        [0.42, 0.08],
        [0.62, 0.18],
        [0.8, 0.26],
        [0.94, 0.12],
      ]);
      const footLAir = jumpBell * 0.35 * rScale;

      const footRX = periodicSpline(t, [
        [0, -0.2],
        [0.36, -0.11],
        [0.46, -0.11],
        [0.8, -0.14],
        [0.94, -0.18],
      ]);
      const footRZ = periodicSpline(t, [
        [0, -0.24],
        [0.38, -0.08],
        [0.48, -0.08],
        [0.62, -0.14],
        [0.8, -0.44],
        [0.94, -0.28],
      ]);
      const pinpointSlideAir = t >= 0.16 && t < 0.36 ? raisedBell01((t - 0.16) / 0.2) * 0.035 : 0;
      const footRAir = pinpointSlideAir + jumpBell * 0.34 * rScale + arabesque * 0.32 * rScale;

      setCourtFoot(
        pose.footL,
        pose,
        'L',
        footLX,
        footLAir,
        footLZ,
        -0.45 * (1 - arabesque),
        -0.24 * jumpBell,
        0.88,
      );
      setCourtFoot(
        pose.footR,
        pose,
        'R',
        footRX,
        footRAir,
        footRZ,
        -0.65 * (1 - arabesque),
        -0.38 * Math.max(jumpBell, arabesque),
        0.74,
      );
      pose.kneePoleL.set(0.12, 0.35, 0.93).normalize();
      pose.kneePoleR.set(-0.26, 0.35 - arabesque * 0.55, 0.9 - arabesque * 0.35).normalize();

      // Elevate hitting shoulder at peak reach so handR reaches ~2.22m overhead smoothly within anatomical reach!
      const reachPeak = t >= 0.52 && t < 0.7 ? raisedBell01((t - 0.52) / 0.18) : 0;
      pose.shoulderLiftR = reachPeak * 0.05;

      // Hitting hand: calm front prep -> down-back sweep -> 90-deg Trophy Pose outside ear -> tall 2.22m pronation reach -> cross-hip finish
      const domRight = periodicSpline(t, [
        [0, 0.02],
        [0.18, 0.26],
        [0.42, 0.34],
        [0.61, 0.19],
        [0.76, -0.22],
        [0.9, -0.06],
      ]);
      const domUp = periodicSpline(t, [
        [0, -0.14],
        [0.18, -0.24],
        [0.42, 0.24],
        [0.61, 0.52],
        [0.76, -0.16],
        [0.9, -0.12],
      ]);
      const domFwd = periodicSpline(t, [
        [0, 0.34],
        [0.18, 0.04],
        [0.42, -0.06],
        [0.61, 0.08],
        [0.76, 0.36],
        [0.9, 0.34],
      ]);
      pose.handR.copy(torsoPoint(pose, spineUp, domRight, domUp, domFwd));

      const pronate = keyframes(t, [
        [0, 0],
        [0.54, 0],
        [0.64, 1],
        [0.84, 0],
      ]);
      pose.knucklesR = pose.torsoRight
        .clone()
        .multiplyScalar(0.75 * pronate)
        .addScaledVector(pose.torsoForward, 0.65)
        .normalize();

      // Left tossing arm: down-together -> vertical straight-arm ball toss -> tucked ribcage rotational brake!
      const tossRight = periodicSpline(t, [
        [0, -0.1],
        [0.16, -0.16],
        [0.42, -0.16],
        [0.64, -0.22],
        [0.8, -0.26],
      ]);
      const tossUp = periodicSpline(t, [
        [0, -0.12],
        [0.16, -0.2],
        [0.42, 0.46],
        [0.64, -0.04],
        [0.8, -0.08],
      ]);
      const tossFwd = periodicSpline(t, [
        [0, 0.34],
        [0.16, 0.32],
        [0.42, 0.24],
        [0.64, 0.32],
        [0.8, 0.32],
      ]);
      pose.handL.copy(torsoPoint(pose, spineUp, tossRight, tossUp, tossFwd));

      const trophy01 = t >= 0.24 && t < 0.64 ? raisedBell01((t - 0.24) / 0.4) : 0;
      setAthleticElbowPoles(
        pose,
        spineUp,
        0.86,
        -0.35 + trophy01 * 0.65,
        0.38,
        0.78,
        -0.38 + trophy01 * 0.55,
        0.42,
      );
      pose.handPostureR = 'grip';
      pose.handPostureL = t >= 0.2 && t < 0.56 ? 'neutral' : 'fist';

      return finalize(pose, outPhase, 0.4 + Math.max(trophy01 * 0.35, jumpBell * 0.6));
    }

    // 9. Forward Approach Hop -> Low Bent-Knee Punch Volley (quiet wrist, compact out-front punch!)
    if (kind === 'tennis_approach_hop_to_low_volley') {
      showTurfTrack(eq, { showGrid: true, showLane: true });
      placeCourtCones(
        eq,
        [
          [-0.86, 0.24],
          [0.86, 0.24],
        ],
        isSouthpaw,
      );

      const outPhase = phaseFromSplits(t, 0.28, 0.48, 0.76);
      const splitHop = t >= 0.26 && t < 0.46 ? raisedBell01((t - 0.26) / 0.2) * 0.055 * rScale : 0;

      const pelX = periodicSpline(t, [
        [0, 0],
        [0.46, 0],
        [0.66, -0.06],
        [0.86, -0.02],
      ]);
      const pelY =
        periodicSpline(t, [
          [0, 0.79],
          [0.26, 0.77],
          [0.46, 0.7],
          [0.66, 0.62],
          [0.86, 0.75],
        ]) + splitHop;
      const pelZ =
        periodicSpline(t, [
          [0, -0.34],
          [0.28, -0.02],
          [0.46, 0.06],
          [0.68, 0.2],
          [0.88, -0.14],
        ]) * rScale;

      const hipYaw = periodicSpline(t, [
        [0, 0],
        [0.44, 0],
        [0.66, -0.44],
        [0.86, -0.12],
      ]);
      const chestYaw = periodicSpline(t, [
        [0, 0],
        [0.44, 0],
        [0.66, -0.54],
        [0.86, -0.14],
      ]);
      const pitch = periodicSpline(t, [
        [0, 0.2],
        [0.46, 0.24],
        [0.66, 0.28],
        [0.88, 0.22],
      ]);

      const pose = makeStandingBase(pelY, pitch, 0.24);
      pose.pelvis.set(pelX, pelY, pelZ);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, 0, 0.014);
      pose.headForward = new THREE.Vector3(0, -0.1, 0.99).normalize();

      // 2-step approach -> wide split-step -> left front leg steps diagonally across-forward to (x = 0.00, z = +0.42)
      const footLX = periodicSpline(t, [
        [0, 0.18],
        [0.28, 0.22],
        [0.44, 0.27],
        [0.66, 0.02],
        [0.86, 0.18],
      ]);
      const footLZ =
        periodicSpline(t, [
          [0, -0.32],
          [0.16, -0.12],
          [0.34, 0.06],
          [0.46, 0.08],
          [0.68, 0.42],
          [0.88, -0.1],
        ]) * rScale;
      const stepL =
        (t < 0.2 ? raisedBell01(t / 0.2) * 0.06 : 0) +
        (t >= 0.46 && t < 0.68 ? raisedBell01((t - 0.46) / 0.22) * 0.06 : 0) +
        (t >= 0.78 ? raisedBell01((t - 0.78) / 0.22) * 0.05 : 0);

      const footRX = periodicSpline(t, [
        [0, -0.18],
        [0.28, -0.22],
        [0.44, -0.27],
        [0.68, -0.26],
        [0.88, -0.2],
      ]);
      const footRZ =
        periodicSpline(t, [
          [0, -0.38],
          [0.26, 0.02],
          [0.46, 0.06],
          [0.68, -0.02],
          [0.88, -0.22],
        ]) * rScale;
      const stepR =
        (t >= 0.12 && t < 0.3 ? raisedBell01((t - 0.12) / 0.18) * 0.06 : 0) +
        (t >= 0.76 && t < 0.96 ? raisedBell01((t - 0.76) / 0.2) * 0.05 : 0);

      setCourtFoot(pose.footL, pose, 'L', footLX, splitHop + stepL, footLZ, 0, -0.1, 0.99);
      setCourtFoot(pose.footR, pose, 'R', footRX, splitHop + stepR, footRZ, -0.2, -0.18, 0.96);
      pose.kneePoleL.set(0.14, 0.35, 0.93).normalize();
      pose.kneePoleR.set(-0.26, 0.35, 0.9).normalize();

      // Compact out-front volley punch (zero swing behind shoulder!) + poised left balance arm
      const domRight = periodicSpline(t, [
        [0, 0.08],
        [0.46, 0.12],
        [0.56, 0.22],
        [0.7, 0.12],
        [0.88, 0.08],
      ]);
      const domUp = periodicSpline(t, [
        [0, -0.08],
        [0.46, -0.1],
        [0.56, -0.06],
        [0.7, -0.18],
        [0.88, -0.1],
      ]);
      const domFwd = periodicSpline(t, [
        [0, 0.35],
        [0.46, 0.36],
        [0.56, 0.32],
        [0.7, 0.48],
        [0.88, 0.36],
      ]);
      pose.handR.copy(torsoPoint(pose, spineUp, domRight, domUp, domFwd));

      const offRight = periodicSpline(t, [
        [0, -0.1],
        [0.46, -0.14],
        [0.68, -0.34],
        [0.88, -0.14],
      ]);
      const offUp = periodicSpline(t, [
        [0, -0.08],
        [0.68, 0.04],
        [0.88, -0.06],
      ]);
      pose.handL.copy(torsoPoint(pose, spineUp, offRight, offUp, 0.32));

      setAthleticElbowPoles(pose, spineUp, 0.72, -0.46, 0.38, 0.76, -0.44, 0.28);
      pose.handPostureR = 'grip';
      pose.handPostureL = t >= 0.52 && t < 0.82 ? 'neutral' : 'grip';

      return finalize(pose, outPhase, 0.42 + (0.79 - pelY) * 2.2);
    }

    // 10. Drop-Step Overhead Smash (side-on pivot & overhead tracking -> crossover retreat -> scissor-kick smash!)
    if (kind === 'tennis_drop_step_overhead_smash') {
      showTurfTrack(eq, { showGrid: true, showLane: true });

      const outPhase = phaseFromSplits(t, 0.24, 0.52, 0.78);
      const scissorAir =
        t >= 0.52 && t < 0.76 ? raisedBell01((t - 0.52) / 0.24) * 0.19 * rScale : 0;

      const pelY =
        periodicSpline(t, [
          [0, 0.78],
          [0.24, 0.76],
          [0.5, 0.7],
          [0.64, 0.83],
          [0.8, 0.74],
          [0.92, 0.77],
        ]) + scissorAir;
      const pelZ =
        periodicSpline(t, [
          [0, 0.22],
          [0.24, 0.08],
          [0.52, -0.24],
          [0.76, -0.18],
          [0.92, 0.08],
        ]) * rScale;

      const hipYaw = periodicSpline(t, [
        [0, 0],
        [0.2, -1.16],
        [0.5, -1.24],
        [0.68, 0.18],
        [0.84, 0.12],
      ]);
      const chestYaw = periodicSpline(t, [
        [0, 0],
        [0.22, -1.28],
        [0.5, -1.36],
        [0.68, 0.28],
        [0.84, 0.16],
      ]);
      const pitch = periodicSpline(t, [
        [0, 0.16],
        [0.48, -0.16],
        [0.68, 0.2],
        [0.86, 0.18],
      ]);
      const tilt = periodicSpline(t, [
        [0, 0],
        [0.48, -0.18],
        [0.68, 0.02],
      ]);

      const pose = makeStandingBase(pelY, 0.12, 0.2);
      pose.pelvis.set(0, pelY, pelZ);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, tilt, 0.018);

      const trackUp = t >= 0.12 && t < 0.66 ? raisedBell01((t - 0.12) / 0.54) : 0;
      pose.headForward = new THREE.Vector3(0, 0.58 * trackUp, 0.85).normalize();

      // Side-on retreat with clean X-channel separation (footL at x=+0.16, footR at x=-0.18) + airborne scissor kick!
      const footLZ =
        periodicSpline(t, [
          [0, 0.24],
          [0.24, 0.16],
          [0.44, -0.16],
          [0.54, -0.18],
          [0.72, -0.06],
          [0.9, 0.12],
        ]) * rScale;
      const footRZ =
        periodicSpline(t, [
          [0, 0.22],
          [0.22, -0.04],
          [0.5, -0.34],
          [0.68, -0.38],
          [0.8, -0.28],
          [0.92, 0.04],
        ]) * rScale;
      const retreatAirL = t >= 0.22 && t < 0.46 ? raisedBell01((t - 0.22) / 0.24) * 0.07 : 0;
      const retreatAirR = t >= 0.06 && t < 0.28 ? raisedBell01((t - 0.06) / 0.22) * 0.065 : 0;

      setCourtFoot(
        pose.footL,
        pose,
        'L',
        0.16,
        retreatAirL + scissorAir * 0.82,
        footLZ,
        Math.sin(hipYaw * 0.5),
        -0.24 * Math.min(1, scissorAir * 5),
        Math.cos(hipYaw * 0.5),
      );
      setCourtFoot(
        pose.footR,
        pose,
        'R',
        -0.18,
        retreatAirR + scissorAir * 1.15,
        footRZ,
        Math.sin(hipYaw * 0.7),
        -0.3 * Math.min(1, scissorAir * 5),
        Math.cos(hipYaw * 0.7),
      );
      pose.kneePoleL.set(0.14, 0.35, 0.93).normalize();
      pose.kneePoleR.set(-0.2, 0.35, 0.91).normalize();

      const reachPeak = t >= 0.52 && t < 0.7 ? raisedBell01((t - 0.52) / 0.18) : 0;
      pose.shoulderLiftR = reachPeak * 0.036;

      // Direct overhead trophy prep -> high smash extension -> crisp cross-body snap
      const domRight = periodicSpline(t, [
        [0, 0.08],
        [0.24, 0.32],
        [0.48, 0.34],
        [0.63, 0.14],
        [0.78, -0.18],
        [0.92, 0.02],
      ]);
      const domUp = periodicSpline(t, [
        [0, -0.08],
        [0.24, 0.24],
        [0.48, 0.26],
        [0.63, 0.48],
        [0.78, -0.14],
        [0.92, -0.08],
      ]);
      const domFwd = periodicSpline(t, [
        [0, 0.35],
        [0.24, -0.04],
        [0.48, -0.08],
        [0.63, 0.16],
        [0.78, 0.36],
        [0.92, 0.35],
      ]);
      pose.handR.copy(torsoPoint(pose, spineUp, domRight, domUp, domFwd));

      const guideRight = periodicSpline(t, [
        [0, -0.1],
        [0.24, -0.18],
        [0.48, -0.18],
        [0.68, -0.24],
        [0.86, -0.14],
      ]);
      const guideUp = periodicSpline(t, [
        [0, -0.08],
        [0.24, 0.42],
        [0.48, 0.44],
        [0.68, -0.06],
        [0.86, -0.08],
      ]);
      pose.handL.copy(torsoPoint(pose, spineUp, guideRight, guideUp, 0.3));

      setAthleticElbowPoles(
        pose,
        spineUp,
        0.84,
        -0.2 + trackUp * 0.55,
        0.4,
        0.78,
        -0.28 + trackUp * 0.48,
        0.44,
      );
      pose.handPostureR = 'grip';
      pose.handPostureL = trackUp > 0.25 ? 'neutral' : 'grip';

      return finalize(pose, outPhase, 0.45 + Math.max(trackUp * 0.35, scissorAir * 2.5));
    }

    // 11. Spider Recovery Footwork (low diagonal sprint -> brake & corner line touch -> diagonal crossover recovery)
    if (kind === 'tennis_spider_recovery_footwork') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      placeCourtCones(
        eq,
        [
          [-0.88, 0.62],
          [0.88, 0.62],
          [-0.88, -0.58],
          [0.88, -0.58],
        ],
        isSouthpaw,
      );

      const outPhase = phaseFromSplits(t, 0.26, 0.46, 0.76);
      const pelX =
        periodicSpline(t, [
          [0, 0],
          [0.24, -0.38],
          [0.38, -0.44],
          [0.58, 0.04],
          [0.74, 0.36],
          [0.9, 0.14],
        ]) * rScale;
      const pelZ =
        periodicSpline(t, [
          [0, -0.18],
          [0.24, 0.22],
          [0.38, 0.28],
          [0.58, -0.1],
          [0.74, -0.24],
          [0.9, -0.2],
        ]) * rScale;
      const pelY = periodicSpline(t, [
        [0, 0.71],
        [0.14, 0.75],
        [0.38, 0.56],
        [0.58, 0.73],
        [0.74, 0.58],
        [0.9, 0.7],
      ]);

      const hipYaw = periodicSpline(t, [
        [0, 0],
        [0.24, -0.64],
        [0.38, -0.52],
        [0.58, 0.28],
        [0.74, 0.68],
        [0.9, 0.18],
      ]);
      const chestYaw = periodicSpline(t, [
        [0, 0],
        [0.24, -0.72],
        [0.38, -0.62],
        [0.58, 0.34],
        [0.74, 0.78],
        [0.9, 0.2],
      ]);
      const pitch = periodicSpline(t, [
        [0, 0.26],
        [0.38, 0.44],
        [0.58, 0.28],
        [0.74, 0.4],
        [0.9, 0.28],
      ]);

      const pose = makeStandingBase(pelY, pitch, 0.24);
      pose.pelvis.set(pelX, pelY, pelZ);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, 0, 0.012);
      pose.headForward = new THREE.Vector3(0, -0.14, 0.99).normalize();

      // Footwork stays strictly inside |x| <= 0.60, |z| <= 0.34 (>= 34cm clear of all 4 corner cones!)
      const footRX =
        periodicSpline(t, [
          [0, -0.24],
          [0.26, -0.58],
          [0.42, -0.58],
          [0.6, -0.14],
          [0.76, 0.12],
          [0.9, -0.08],
        ]) * rScale;
      const footRZ =
        periodicSpline(t, [
          [0, -0.16],
          [0.26, 0.3],
          [0.42, 0.32],
          [0.6, -0.06],
          [0.76, -0.18],
          [0.9, -0.18],
        ]) * rScale;
      const footLX =
        periodicSpline(t, [
          [0, 0.24],
          [0.26, -0.14],
          [0.42, -0.16],
          [0.6, 0.26],
          [0.76, 0.56],
          [0.9, 0.34],
        ]) * rScale;
      const footLZ =
        periodicSpline(t, [
          [0, -0.16],
          [0.26, 0.06],
          [0.42, 0.06],
          [0.6, -0.14],
          [0.76, -0.28],
          [0.9, -0.22],
        ]) * rScale;

      const strideWave = Math.sin(t * Math.PI * 8);
      const brake1 = t >= 0.28 && t < 0.46 ? raisedBell01((t - 0.28) / 0.18) : 0;
      const brake2 = t >= 0.66 && t < 0.84 ? raisedBell01((t - 0.66) / 0.18) : 0;
      const runGate = Math.max(0, 1 - brake1 - brake2);

      setCourtFoot(
        pose.footL,
        pose,
        'L',
        footLX,
        Math.max(0, strideWave) * 0.055 * runGate,
        footLZ,
        0.14,
        -0.16,
        0.98,
      );
      setCourtFoot(
        pose.footR,
        pose,
        'R',
        footRX,
        Math.max(0, -strideWave) * 0.055 * runGate,
        footRZ,
        -0.14,
        -0.16,
        0.98,
      );
      pose.kneePoleL.set(0.28, 0.35, 0.89).normalize();
      pose.kneePoleR.set(-0.28, 0.35, 0.89).normalize();

      // Right hand reaches low at front-right corner turnaround; left hand reaches low at back-left turnaround
      pose.handR.copy(
        torsoPoint(
          pose,
          spineUp,
          0.22 + brake1 * 0.06,
          -0.14 - brake1 * 0.26 + brake2 * 0.08,
          0.28 + brake1 * 0.14,
        ),
      );
      pose.handL.copy(
        torsoPoint(
          pose,
          spineUp,
          -0.22 - brake2 * 0.06,
          -0.14 - brake2 * 0.26 + brake1 * 0.08,
          0.28 + brake2 * 0.14,
        ),
      );
      setAthleticElbowPoles(pose, spineUp, 0.72, -0.45, 0.3, 0.72, -0.45, 0.3);
      pose.handPostureR = brake1 > 0.35 ? 'flat' : 'fist';
      pose.handPostureL = brake2 > 0.35 ? 'flat' : 'fist';

      return finalize(pose, outPhase, 0.5 + (0.75 - pelY) * 2.4);
    }

    // =========================================================================
    // B. PRO-TOUR PICKLEBALL BIOMECHANICS (9)
    //    Distinctly lower NVZ center-of-gravity, compact shoulder-pendulum
    //    paddle control, sternum ready shield, zero wild tennis backswing!
    // =========================================================================

    // 12. NVZ Ready Stance -> Crisp Lateral Shuffle -> Gentle Shoulder-Pendulum Lift Dink -> Return
    if (kind === 'pb_nvz_ready_dink_shuffle') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      placeCourtCones(
        eq,
        [
          [-0.9, 0.4],
          [0.9, 0.4],
        ],
        isSouthpaw,
      );

      const outPhase = phaseFromSplits(t, 0.24, 0.48, 0.74);
      const pelX =
        periodicSpline(t, [
          [0, 0],
          [0.2, 0],
          [0.46, -0.32],
          [0.7, -0.3],
          [0.92, -0.04],
        ]) * rScale;
      // Sustained low ~110-deg knee hinged NVZ posture (never popping upright!)
      const pelY = periodicSpline(t, [
        [0, 0.67],
        [0.22, 0.66],
        [0.46, 0.61],
        [0.68, 0.68],
        [0.88, 0.66],
      ]);

      const hipYaw = periodicSpline(t, [
        [0, 0],
        [0.22, 0],
        [0.48, -0.22],
        [0.7, -0.14],
        [0.9, 0],
      ]);
      const chestYaw = periodicSpline(t, [
        [0, 0],
        [0.22, 0],
        [0.48, -0.32],
        [0.7, -0.18],
        [0.9, 0],
      ]);
      const pitch = periodicSpline(t, [
        [0, 0.28],
        [0.46, 0.33],
        [0.68, 0.26],
      ]);

      const pose = makeStandingBase(pelY, pitch, 0.27);
      pose.pelvis.set(pelX, pelY, 0.02);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, 0, 0.014);
      pose.headForward = new THREE.Vector3(0, -0.18, 0.98).normalize();

      // Lateral shuffle without crossing feet
      const footRX =
        periodicSpline(t, [
          [0, -0.27],
          [0.2, -0.27],
          [0.44, -0.58],
          [0.72, -0.58],
          [0.94, -0.29],
        ]) * rScale;
      const footLX =
        periodicSpline(t, [
          [0, 0.27],
          [0.24, 0.25],
          [0.48, -0.06],
          [0.7, -0.06],
          [0.92, 0.25],
        ]) * rScale;
      const shufR =
        (t >= 0.2 && t < 0.44 ? raisedBell01((t - 0.2) / 0.24) * 0.04 : 0) +
        (t >= 0.74 && t < 0.96 ? raisedBell01((t - 0.74) / 0.22) * 0.038 : 0);
      const shufL =
        (t >= 0.26 && t < 0.48 ? raisedBell01((t - 0.26) / 0.22) * 0.04 : 0) +
        (t >= 0.72 && t < 0.92 ? raisedBell01((t - 0.72) / 0.2) * 0.04 : 0);

      setCourtFoot(pose.footL, pose, 'L', footLX, shufL, 0.04, 0.08, -0.1, 0.99);
      setCourtFoot(pose.footR, pose, 'R', footRX, shufR, 0.04, -0.14, -0.1, 0.98);
      pose.kneePoleL.set(0.28, 0.35, 0.89).normalize();
      pose.kneePoleR.set(-0.32, 0.35, 0.88).normalize();

      // Compact sternum-shield ready -> pure gentle shoulder-pendulum dip & lift out in front (zero backswing behind body!)
      const domRight = periodicSpline(t, [
        [0, 0.06],
        [0.22, 0.08],
        [0.48, 0.24],
        [0.68, 0.14],
        [0.88, 0.06],
      ]);
      const domUp = periodicSpline(t, [
        [0, -0.04],
        [0.22, -0.04],
        [0.48, -0.28],
        [0.68, -0.06],
        [0.88, -0.04],
      ]);
      const domFwd = periodicSpline(t, [
        [0, 0.36],
        [0.22, 0.36],
        [0.48, 0.34],
        [0.68, 0.46],
        [0.88, 0.36],
      ]);
      pose.handR.copy(torsoPoint(pose, spineUp, domRight, domUp, domFwd));

      const offRight = periodicSpline(t, [
        [0, -0.14],
        [0.48, -0.24],
        [0.7, -0.22],
        [0.9, -0.14],
      ]);
      pose.handL.copy(torsoPoint(pose, spineUp, offRight, -0.06, 0.32));

      setAthleticElbowPoles(pose, spineUp, 0.68, -0.52, 0.36, 0.7, -0.52, 0.34);
      pose.handPostureR = 'grip';
      pose.handPostureL = 'neutral';

      return finalize(pose, outPhase, 0.48 + (0.69 - pelY) * 3.2);
    }

    // 13. Wide Cross-Court Cossack Dink (deep lateral Cossack side-lunge outside kitchen line, level spine, outside-heel drive)
    if (kind === 'pb_wide_crosscourt_cossack_dink') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      placeCourtCones(
        eq,
        [
          [-0.96, 0.4],
          [0.88, 0.4],
        ],
        isSouthpaw,
      );

      const outPhase = phaseFromSplits(t, 0.22, 0.52, 0.76);
      const lunge = keyframes(t, [
        [0, 0],
        [0.18, 0.08],
        [0.48, 1],
        [0.7, 0.88],
      ]);

      const pelX = THREE.MathUtils.lerp(0, -0.4 * rScale, lunge);
      const pelY = periodicSpline(t, [
        [0, 0.67],
        [0.2, 0.65],
        [0.5, 0.53],
        [0.68, 0.56],
        [0.88, 0.65],
      ]);
      const hipYaw = -0.22 * lunge;
      const chestYaw = periodicSpline(t, [
        [0, 0],
        [0.48, -0.34],
        [0.7, -0.12],
        [0.9, 0],
      ]);
      // Proud level spine (deep hip/knee flexion rather than collapsing chest over waist)
      const pitch = THREE.MathUtils.lerp(0.28, 0.32, lunge);

      const pose = makeStandingBase(pelY, pitch, 0.28);
      pose.pelvis.set(pelX, pelY, 0.04);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, 0.08 * lunge, 0.015);
      pose.headForward = new THREE.Vector3(-0.18 * lunge, -0.18, 0.96).normalize();

      // Right foot lunges wide to x = -0.68; left trail foot stays anchored at x = +0.16 pivoting onto heel as left leg extends
      const stepOutAirR =
        (t >= 0.16 && t < 0.44 ? raisedBell01((t - 0.16) / 0.28) * 0.05 : 0) +
        (t >= 0.74 ? raisedBell01((t - 0.74) / 0.24) * 0.045 : 0);

      setCourtFoot(
        pose.footL,
        pose,
        'L',
        THREE.MathUtils.lerp(0.27, 0.18, lunge),
        0,
        0.04,
        0.16,
        0.26 * lunge,
        0.95,
      );
      setCourtFoot(
        pose.footR,
        pose,
        'R',
        THREE.MathUtils.lerp(-0.27, -0.68 * rScale, lunge),
        stepOutAirR,
        0.06,
        -0.38 * lunge,
        0,
        0.92,
      );
      pose.kneePoleL.set(0.18, 0.45, 0.87).normalize();
      pose.kneePoleR.set(-0.48, 0.35, 0.8).normalize();

      // Low cross-court scoop lift in front of right shin toward center-left
      const domRight = periodicSpline(t, [
        [0, 0.06],
        [0.48, 0.18],
        [0.7, 0.04],
        [0.9, 0.06],
      ]);
      const domUp = periodicSpline(t, [
        [0, -0.04],
        [0.48, -0.36],
        [0.7, -0.14],
        [0.9, -0.04],
      ]);
      const domFwd = periodicSpline(t, [
        [0, 0.36],
        [0.48, 0.44],
        [0.7, 0.48],
        [0.9, 0.36],
      ]);
      pose.handR.copy(torsoPoint(pose, spineUp, domRight, domUp, domFwd));

      pose.handL.copy(
        torsoPoint(
          pose,
          spineUp,
          THREE.MathUtils.lerp(-0.14, -0.36, lunge),
          -0.06 + lunge * 0.08,
          0.3,
        ),
      );
      setAthleticElbowPoles(pose, spineUp, 0.72, -0.45, 0.38, 0.76, -0.42, 0.28);
      pose.handPostureR = 'grip';
      pose.handPostureL = 'neutral';

      return finalize(pose, outPhase, 0.5 + lunge * 0.45);
    }

    // 14. Pickleball Two-Hand Backhand Topspin Roll (compact knee drop below ball, compact brush, staying low!)
    if (kind === 'pb_two_hand_backhand_topspin_roll') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      placeCourtCones(
        eq,
        [
          [-0.88, 0.4],
          [0.88, 0.4],
        ],
        isSouthpaw,
      );

      const outPhase = phaseFromSplits(t, 0.24, 0.5, 0.78);
      const pelX = periodicSpline(t, [
        [0, 0],
        [0.46, 0.08],
        [0.7, 0.02],
      ]);
      // Drops with the knees from 0.67 -> 0.58 and stays disciplined at <= 0.65 through the brush!
      const pelY = periodicSpline(t, [
        [0, 0.67],
        [0.24, 0.65],
        [0.48, 0.58],
        [0.72, 0.64],
        [0.9, 0.66],
      ]);

      const hipYaw = periodicSpline(t, [
        [0, 0],
        [0.24, 0.1],
        [0.48, 0.28],
        [0.72, -0.1],
        [0.9, -0.02],
      ]);
      const chestYaw = periodicSpline(t, [
        [0, 0],
        [0.24, 0.24],
        [0.48, 0.6],
        [0.72, -0.18],
        [0.9, -0.04],
      ]);
      const pitch = periodicSpline(t, [
        [0, 0.28],
        [0.48, 0.32],
        [0.72, 0.27],
      ]);

      const pose = makeStandingBase(pelY, pitch, 0.28);
      pose.pelvis.set(pelX, pelY, 0.03);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, 0, 0.014);
      pose.headForward = new THREE.Vector3(0, -0.16, 0.99).normalize();

      // Compact semi-open NVZ base with slight right-foot diagonal step-in (x = -0.16, z = +0.14)
      const stepIn = keyframes(t, [
        [0, 0],
        [0.22, 0],
        [0.48, 1],
        [0.8, 1],
      ]);
      const stepAirR =
        (t >= 0.22 && t < 0.46 ? raisedBell01((t - 0.22) / 0.24) * 0.035 : 0) +
        (t >= 0.8 ? raisedBell01((t - 0.8) / 0.18) * 0.03 : 0);

      setCourtFoot(pose.footL, pose, 'L', 0.28, 0, 0.02, 0.16, -0.08, 0.98);
      setCourtFoot(
        pose.footR,
        pose,
        'R',
        THREE.MathUtils.lerp(-0.27, -0.14, stepIn),
        stepAirR,
        THREE.MathUtils.lerp(0.04, 0.16, stepIn),
        0.04,
        -0.08,
        0.99,
      );
      pose.kneePoleL.set(0.28, 0.35, 0.89).normalize();
      pose.kneePoleR.set(-0.2, 0.35, 0.91).normalize();

      // Compact 4th-shot roll: dip paddle slightly below ball in front of left thigh -> crisp low-to-high wiper roll in front of chest!
      const gripRight = periodicSpline(t, [
        [0, 0],
        [0.24, -0.1],
        [0.48, -0.2],
        [0.66, 0.02],
        [0.78, 0.16],
        [0.92, 0.04],
      ]);
      const gripUp = periodicSpline(t, [
        [0, -0.04],
        [0.24, -0.1],
        [0.48, -0.24],
        [0.66, -0.04],
        [0.78, 0.1],
        [0.92, -0.02],
      ]);
      const gripFwd = periodicSpline(t, [
        [0, 0.38],
        [0.48, 0.39],
        [0.66, 0.45],
        [0.8, 0.4],
      ]);

      const gripCenter = torsoPoint(pose, spineUp, gripRight, gripUp, gripFwd);
      pose.handR
        .copy(gripCenter)
        .addScaledVector(pose.torsoRight, 0.045)
        .addScaledVector(spineUp, -0.022);
      pose.handL
        .copy(gripCenter)
        .addScaledVector(pose.torsoRight, -0.045)
        .addScaledVector(spineUp, 0.025);

      setAthleticElbowPoles(pose, spineUp, 0.58, -0.34, 0.74, 0.58, -0.34, 0.74);
      pose.handPostureR = 'grip';
      pose.handPostureL = 'grip';

      return finalize(pose, outPhase, 0.52 + (0.68 - pelY) * 3.5, { twoHanded: true });
    }

    // 15. NVZ Hands Battle Firefight (ultra-compact kitchen crouch + rapid chest-front BH/FH counter-punch blocks, zero backswing!)
    if (kind === 'pb_nvz_hands_battle_firefight') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      placeCourtCones(
        eq,
        [
          [-0.88, 0.36],
          [0.88, 0.36],
        ],
        isSouthpaw,
      );

      const outPhase = phaseFromSplits(t, 0.25, 0.5, 0.76);
      // Tiny reactive hip dodges while locked in an ultra-low wide 0.63m firefight stance
      const pelX =
        periodicSpline(t, [
          [0, 0],
          [0.14, 0.03],
          [0.38, -0.05],
          [0.64, 0.06],
          [0.86, 0],
        ]) * rScale;
      const pelY = periodicSpline(t, [
        [0, 0.64],
        [0.14, 0.62],
        [0.38, 0.63],
        [0.64, 0.6],
        [0.86, 0.64],
      ]);

      const chestYaw = periodicSpline(t, [
        [0, 0],
        [0.14, 0.18],
        [0.38, -0.24],
        [0.64, 0.14],
        [0.86, 0],
      ]);
      const hipYaw = chestYaw * 0.4;
      const pitch = 0.3;

      const pose = makeStandingBase(pelY, pitch, 0.29);
      pose.pelvis.set(pelX, pelY, 0.04);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, 0, 0.014);
      pose.headForward = new THREE.Vector3(0, -0.14, 0.99).normalize();

      // Active forefoot micro-split bounce on balls of feet
      const microBounce = Math.abs(Math.sin(t * Math.PI * 3)) * 0.012;
      setCourtFoot(pose.footL, pose, 'L', 0.29, microBounce, 0.04, 0.06, -0.18, 0.98);
      setCourtFoot(pose.footR, pose, 'R', -0.29, microBounce, 0.04, -0.06, -0.18, 0.98);
      pose.kneePoleL.set(0.32, 0.35, 0.88).normalize();
      pose.kneePoleR.set(-0.32, 0.35, 0.88).normalize();

      // Rapid 3-volley chest-shield sequence: (1) Backhand chest punch -> (2) Forehand shoulder counter -> (3) Body-jam belly block -> (4) Sternum shield!
      const domRight = periodicSpline(t, [
        [0, 0.02],
        [0.14, -0.04],
        [0.26, 0.08],
        [0.38, 0.22],
        [0.52, 0.02],
        [0.64, -0.06],
        [0.84, 0.02],
      ]);
      const domUp = periodicSpline(t, [
        [0, 0.0],
        [0.14, 0.04],
        [0.26, 0.02],
        [0.38, 0.08],
        [0.52, -0.04],
        [0.64, -0.1],
        [0.84, 0.0],
      ]);
      const domFwd = periodicSpline(t, [
        [0, 0.35],
        [0.14, 0.47],
        [0.26, 0.34],
        [0.38, 0.48],
        [0.52, 0.34],
        [0.64, 0.45],
        [0.84, 0.35],
      ]);
      pose.handR.copy(torsoPoint(pose, spineUp, domRight, domUp, domFwd));

      const offRight = periodicSpline(t, [
        [0, -0.15],
        [0.14, -0.22],
        [0.38, -0.24],
        [0.64, -0.24],
        [0.84, -0.15],
      ]);
      pose.handL.copy(torsoPoint(pose, spineUp, offRight, -0.06, 0.32));

      setAthleticElbowPoles(pose, spineUp, 0.68, -0.46, 0.48, 0.72, -0.48, 0.38);
      pose.handPostureR = 'grip';
      pose.handPostureL = 'neutral';

      return finalize(pose, outPhase, 0.65 + (domFwd - 0.34) * 2.4);
    }

    // 16. Transition-Zone Split Reset (0.45m forward advance -> slamming brakes into low wide split-squat dead-stop + soft hands reset!)
    if (kind === 'pb_transition_zone_split_reset') {
      showTurfTrack(eq, { showGrid: true, showLane: true });
      placeCourtCones(
        eq,
        [
          [-0.88, -0.32],
          [-0.88, 0.42],
          [0.88, 0.42],
        ],
        isSouthpaw,
      );

      const outPhase = phaseFromSplits(t, 0.3, 0.54, 0.78);
      // Crisp advance 0.45m forward -> dead-stop freeze from t=0.34..0.76 -> controlled retreat
      const advance = keyframes(t, [
        [0, 0],
        [0.32, 1],
        [0.76, 1],
      ]);
      const brakeHop = t >= 0.22 && t < 0.38 ? raisedBell01((t - 0.22) / 0.16) * 0.045 : 0;
      const deadStop = keyframes(t, [
        [0, 0],
        [0.26, 0],
        [0.38, 1],
        [0.74, 1],
      ]);

      const pelZ = THREE.MathUtils.lerp(-0.34, 0.11, advance) * rScale;
      const pelY = THREE.MathUtils.lerp(0.76, 0.61, deadStop) + brakeHop;
      const pitch = THREE.MathUtils.lerp(0.22, 0.33, deadStop);

      const pose = makeStandingBase(pelY, pitch, 0.28);
      pose.pelvis.set(0, pelY, pelZ);
      const { spineUp } = applyKineticTrunk(pose, 0, -0.08 * deadStop, pitch, 0, 0.014);
      pose.headForward = new THREE.Vector3(0, -0.18, 0.98).normalize();

      const stanceX = THREE.MathUtils.lerp(0.19, 0.29, deadStop);
      const walkStride =
        t < 0.26
          ? Math.sin((t / 0.26) * Math.PI * 2) * 0.14
          : t >= 0.78
            ? Math.sin(((t - 0.78) / 0.22) * Math.PI * 2) * 0.12
            : 0;
      const walkLiftL = Math.max(0, walkStride) * 0.32 + brakeHop * 0.85;
      const walkLiftR = Math.max(0, -walkStride) * 0.32 + brakeHop * 0.85;

      setCourtFoot(
        pose.footL,
        pose,
        'L',
        stanceX,
        walkLiftL,
        pelZ + 0.03 + walkStride,
        0.08,
        -0.12,
        0.99,
      );
      setCourtFoot(
        pose.footR,
        pose,
        'R',
        -stanceX,
        walkLiftR,
        pelZ + 0.03 - walkStride,
        -0.08,
        -0.12,
        0.99,
      );
      pose.kneePoleL.set(0.32, 0.35, 0.88).normalize();
      pose.kneePoleR.set(-0.32, 0.35, 0.88).normalize();

      // Soft absorbing out-front paddle reset while lower body stays dead-still
      const softAbsorb = t >= 0.5 && t < 0.76 ? raisedBell01((t - 0.5) / 0.26) : 0;
      pose.handR.copy(
        torsoPoint(
          pose,
          spineUp,
          0.08,
          -0.08 - deadStop * 0.18 + softAbsorb * 0.06,
          0.36 + deadStop * 0.08 - softAbsorb * 0.04,
        ),
      );
      pose.handL.copy(torsoPoint(pose, spineUp, -0.18 - deadStop * 0.06, -0.06, 0.32));

      setAthleticElbowPoles(pose, spineUp, 0.7, -0.5, 0.36, 0.72, -0.5, 0.32);
      pose.handPostureR = 'grip';
      pose.handPostureL = 'neutral';

      return finalize(pose, outPhase, 0.45 + deadStop * 0.48);
    }

    // 17. Third-Shot Drive to Transition Split (compact baseline topspin drive -> immediate 2-step forward sprint -> low split-step freeze!)
    if (kind === 'pb_third_shot_drive_to_split') {
      showTurfTrack(eq, { showGrid: true, showLane: true });
      placeCourtCones(
        eq,
        [
          [-0.88, -0.38],
          [0.88, 0.28],
        ],
        isSouthpaw,
      );

      const outPhase = phaseFromSplits(t, 0.24, 0.46, 0.78);
      const sprintFwd = keyframes(t, [
        [0, 0],
        [0.42, 0],
        [0.68, 1],
        [0.82, 1],
      ]);
      const splitFreeze = keyframes(t, [
        [0, 0],
        [0.58, 0],
        [0.7, 1],
        [0.82, 1],
      ]);
      const splitHop = t >= 0.58 && t < 0.72 ? raisedBell01((t - 0.58) / 0.14) * 0.045 : 0;

      const pelZ = THREE.MathUtils.lerp(-0.34, 0.2, sprintFwd) * rScale;
      const pelY =
        periodicSpline(t, [
          [0, 0.74],
          [0.2, 0.69],
          [0.38, 0.77],
          [0.56, 0.76],
          [0.72, 0.63],
          [0.82, 0.63],
        ]) + splitHop;

      const hipYaw = periodicSpline(t, [
        [0, -0.1],
        [0.2, -0.52],
        [0.38, 0.3],
        [0.56, 0],
        [0.82, 0],
      ]);
      const chestYaw = periodicSpline(t, [
        [0, -0.14],
        [0.22, -0.92],
        [0.4, 0.48],
        [0.58, 0],
        [0.82, 0],
      ]);
      const pitch = periodicSpline(t, [
        [0, 0.22],
        [0.2, 0.26],
        [0.4, 0.18],
        [0.72, 0.31],
        [0.82, 0.31],
      ]);

      const pose = makeStandingBase(pelY, pitch, 0.26);
      pose.pelvis.set(0, pelY, pelZ);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, 0, 0.014);
      pose.headForward = new THREE.Vector3(0, -0.12, 0.99).normalize();

      const stanceX = THREE.MathUtils.lerp(0.22, 0.28, splitFreeze);
      const sprintGait =
        t >= 0.42 && t < 0.64
          ? Math.sin(((t - 0.42) / 0.22) * Math.PI * 2) * 0.15
          : t >= 0.84
            ? Math.sin(((t - 0.84) / 0.16) * Math.PI * 2) * 0.12
            : 0;

      setCourtFoot(
        pose.footL,
        pose,
        'L',
        stanceX,
        Math.max(0, sprintGait) * 0.34 + splitHop * 0.85,
        pelZ + 0.04 + sprintGait,
        0.06,
        -0.12,
        0.99,
      );
      setCourtFoot(
        pose.footR,
        pose,
        'R',
        -stanceX,
        Math.max(0, -sprintGait) * 0.34 + splitHop * 0.85,
        pelZ - 0.02 - sprintGait,
        -0.08,
        -0.14,
        0.99,
      );
      pose.kneePoleL.set(0.26, 0.35, 0.9).normalize();
      pose.kneePoleR.set(-0.26, 0.35, 0.9).normalize();

      // Compact baseline pickleball drive (t=0..0.44) -> immediate sternum paddle shield during sprint & split-step freeze!
      const domRight = periodicSpline(t, [
        [0, 0.08],
        [0.22, 0.3],
        [0.34, 0.2],
        [0.44, -0.16],
        [0.6, 0.04],
        [0.82, 0.04],
      ]);
      const domUp = periodicSpline(t, [
        [0, -0.08],
        [0.22, -0.2],
        [0.34, -0.04],
        [0.44, 0.14],
        [0.6, -0.04],
        [0.82, -0.04],
      ]);
      const domFwd = periodicSpline(t, [
        [0, 0.35],
        [0.22, 0.12],
        [0.34, 0.44],
        [0.44, 0.36],
        [0.6, 0.36],
        [0.82, 0.36],
      ]);
      pose.handR.copy(torsoPoint(pose, spineUp, domRight, domUp, domFwd));

      const offRight = periodicSpline(t, [
        [0, -0.12],
        [0.22, 0.08],
        [0.42, -0.24],
        [0.62, -0.14],
        [0.82, -0.14],
      ]);
      pose.handL.copy(torsoPoint(pose, spineUp, offRight, -0.06, 0.33));

      setAthleticElbowPoles(pose, spineUp, 0.7, -0.44, 0.42, 0.72, -0.48, 0.36);
      pose.handPostureR = 'grip';
      pose.handPostureL = 'neutral';

      return finalize(
        pose,
        outPhase,
        0.45 + Math.max(Math.abs(chestYaw) * 0.45, splitFreeze * 0.48),
      );
    }

    // 18. Erne Corner-Bypass Hop (coiled sideline setup -> explosive lateral-forward hop clearing NVZ corner -> balanced sideline punch volley stick!)
    if (kind === 'pb_erne_corner_bypass_hop') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      // Cones frame the NVZ kitchen corner cleanly >= 38cm clear of the sideline hop arc!
      placeCourtCones(
        eq,
        [
          [0.14, 0.38],
          [-0.96, 0.56],
        ],
        isSouthpaw,
      );

      const outPhase = phaseFromSplits(t, 0.24, 0.52, 0.78);
      const hopAir = t >= 0.22 && t < 0.5 ? raisedBell01((t - 0.22) / 0.28) * 0.16 * rScale : 0;
      const returnAir = t >= 0.8 && t < 0.98 ? raisedBell01((t - 0.8) / 0.18) * 0.065 : 0;

      const erneProg = keyframes(t, [
        [0, 0],
        [0.2, 0],
        [0.5, 1],
        [0.78, 1],
      ]);

      const pelX = THREE.MathUtils.lerp(-0.18, -0.5, erneProg) * rScale;
      const pelZ = THREE.MathUtils.lerp(-0.14, 0.28, erneProg) * rScale;
      const pelY =
        periodicSpline(t, [
          [0, 0.67],
          [0.2, 0.62],
          [0.36, 0.75],
          [0.52, 0.62],
          [0.76, 0.63],
          [0.9, 0.68],
        ]) + hopAir;

      // Turning chest slightly inward (+0.28 rad toward court center) on landing for sideline punch put-away!
      const hipYaw = periodicSpline(t, [
        [0, 0],
        [0.22, -0.18],
        [0.52, 0.22],
        [0.76, 0.24],
        [0.92, 0],
      ]);
      const chestYaw = periodicSpline(t, [
        [0, 0],
        [0.22, -0.24],
        [0.52, 0.3],
        [0.76, 0.34],
        [0.92, 0],
      ]);
      const pitch = periodicSpline(t, [
        [0, 0.28],
        [0.36, 0.2],
        [0.54, 0.31],
        [0.76, 0.3],
      ]);

      const pose = makeStandingBase(pelY, pitch, 0.24);
      pose.pelvis.set(pelX, pelY, pelZ);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, 0, 0.014);
      pose.headForward = new THREE.Vector3(0.22 * erneProg, -0.14, 0.96).normalize();

      setCourtFoot(
        pose.footL,
        pose,
        'L',
        THREE.MathUtils.lerp(0.06, -0.28, erneProg) * rScale,
        hopAir * 0.92 + returnAir,
        THREE.MathUtils.lerp(-0.14, 0.22, erneProg) * rScale,
        0.16 * erneProg,
        -0.16,
        0.97,
      );
      setCourtFoot(
        pose.footR,
        pose,
        'R',
        THREE.MathUtils.lerp(-0.38, -0.68, erneProg) * rScale,
        hopAir * 0.92 + returnAir,
        THREE.MathUtils.lerp(-0.12, 0.32, erneProg) * rScale,
        0.12 * erneProg,
        -0.16,
        0.98,
      );
      pose.kneePoleL.set(0.24, 0.35, 0.9).normalize();
      pose.kneePoleR.set(-0.28, 0.35, 0.89).normalize();

      // Controlled downward-forward sideline Erne punch volley stick on landing (t=0.52..0.76)
      const punch = keyframes(t, [
        [0, 0],
        [0.46, 0],
        [0.62, 1],
        [0.78, 0.8],
      ]);
      pose.handR.copy(
        torsoPoint(
          pose,
          spineUp,
          0.1 - punch * 0.14,
          -0.02 + hopAir * 0.4 - punch * 0.1,
          0.35 + punch * 0.14,
        ),
      );
      pose.handL.copy(
        torsoPoint(pose, spineUp, -0.16 - erneProg * 0.16, -0.04 + erneProg * 0.08, 0.28),
      );

      setAthleticElbowPoles(pose, spineUp, 0.72, -0.4, 0.44, 0.76, -0.45, 0.28);
      pose.handPostureR = 'grip';
      pose.handPostureL = 'neutral';

      return finalize(pose, outPhase, 0.48 + Math.max(hopAir * 2.6, punch * 0.48));
    }

    // 19. Around-the-Post (ATP) Wide Lateral Sweep (0.6m lateral chase past net-post cone -> ultra-low flat sideline winner!)
    if (kind === 'pb_atp_wide_lateral_sweep') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      // Net-post cone at [-0.22, 0.56] & opposite post at [0.86, 0.56]: athlete chases wide past x=-0.22 out to x=-0.56 and sweeps OUTSIDE the post!
      placeCourtCones(
        eq,
        [
          [-0.22, 0.56],
          [0.86, 0.56],
        ],
        isSouthpaw,
      );

      const outPhase = phaseFromSplits(t, 0.28, 0.52, 0.78);
      const chase = keyframes(t, [
        [0, 0],
        [0.34, 1],
        [0.74, 0.94],
      ]);

      const pelX = THREE.MathUtils.lerp(0.06, -0.54, chase) * rScale;
      const pelZ = THREE.MathUtils.lerp(-0.08, 0.12, chase) * rScale;
      const pelY = periodicSpline(t, [
        [0, 0.68],
        [0.16, 0.72],
        [0.34, 0.62],
        [0.52, 0.54],
        [0.7, 0.61],
        [0.88, 0.67],
      ]);

      const hipYaw = periodicSpline(t, [
        [0, 0],
        [0.28, -0.68],
        [0.5, -0.44],
        [0.72, 0.08],
        [0.9, 0],
      ]);
      const chestYaw = periodicSpline(t, [
        [0, 0],
        [0.28, -0.86],
        [0.5, -0.58],
        [0.72, 0.18],
        [0.9, 0],
      ]);
      const pitch = periodicSpline(t, [
        [0, 0.26],
        [0.52, 0.36],
        [0.74, 0.28],
      ]);

      const pose = makeStandingBase(pelY, pitch, 0.26);
      pose.pelvis.set(pelX, pelY, pelZ);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, 0.1 * chase, 0.014);
      pose.headForward = new THREE.Vector3(0.08 * chase, -0.14, 0.98).normalize();

      const chaseAirR =
        (t >= 0.06 && t < 0.32 ? raisedBell01((t - 0.06) / 0.26) * 0.065 : 0) +
        (t >= 0.76 ? raisedBell01((t - 0.76) / 0.22) * 0.055 : 0);
      const chaseAirL =
        (t >= 0.14 && t < 0.36 ? raisedBell01((t - 0.14) / 0.22) * 0.06 : 0) +
        (t >= 0.72 && t < 0.94 ? raisedBell01((t - 0.72) / 0.22) * 0.06 : 0);

      setCourtFoot(
        pose.footL,
        pose,
        'L',
        THREE.MathUtils.lerp(0.3, -0.24, chase) * rScale,
        chaseAirL,
        THREE.MathUtils.lerp(-0.06, 0.04, chase),
        0.06,
        -0.14,
        0.98,
      );
      setCourtFoot(
        pose.footR,
        pose,
        'R',
        THREE.MathUtils.lerp(-0.2, -0.74, chase) * rScale,
        chaseAirR,
        THREE.MathUtils.lerp(-0.06, 0.18, chase),
        -0.28,
        -0.12,
        0.95,
      );
      pose.kneePoleL.set(0.24, 0.35, 0.9).normalize();
      pose.kneePoleR.set(-0.42, 0.35, 0.84).normalize();

      // Low flat sideline ATP sweep staying well below net-cord height outside x = -0.68!
      const domRight = periodicSpline(t, [
        [0, 0.08],
        [0.3, 0.24],
        [0.5, 0.32],
        [0.68, 0.24],
        [0.82, 0.12],
      ]);
      const domUp = periodicSpline(t, [
        [0, -0.06],
        [0.3, -0.18],
        [0.5, -0.4],
        [0.68, -0.26],
        [0.82, -0.14],
      ]);
      const domFwd = periodicSpline(t, [
        [0, 0.36],
        [0.3, 0.24],
        [0.5, 0.16],
        [0.68, 0.48],
        [0.82, 0.38],
      ]);
      pose.handR.copy(torsoPoint(pose, spineUp, domRight, domUp, domFwd));

      pose.handL.copy(
        torsoPoint(
          pose,
          spineUp,
          THREE.MathUtils.lerp(-0.14, -0.34, chase),
          -0.04 + chase * 0.12,
          0.3,
        ),
      );

      setAthleticElbowPoles(pose, spineUp, 0.76, -0.38, 0.36, 0.76, -0.42, 0.28);
      pose.handPostureR = 'grip';
      pose.handPostureL = 'neutral';

      return finalize(pose, outPhase, 0.52 + (0.7 - pelY) * 2.8);
    }

    // 20. Scorpion Low Squat Counter (vertical elevator drop into deep upright-chest squat + high overhead-to-downward counter-punch!)
    if (kind === 'pb_scorpion_low_squat_counter') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      placeCourtCones(
        eq,
        [
          [-0.88, 0.38],
          [0.88, 0.38],
        ],
        isSouthpaw,
      );

      const outPhase = phaseFromSplits(t, 0.22, 0.48, 0.76);
      const drop = keyframes(t, [
        [0, 0],
        [0.18, 0],
        [0.4, 1],
        [0.74, 0.95],
      ]);

      // Pure vertical elevator drop into deep 0.50m upright-chest squat without retreating off the kitchen line!
      const pelY = THREE.MathUtils.lerp(0.69, 0.5 * (2 - rScale), drop);
      const pitch = THREE.MathUtils.lerp(0.26, 0.15, drop);
      const chestYaw = periodicSpline(t, [
        [0, 0],
        [0.42, -0.22],
        [0.64, 0.14],
        [0.86, 0],
      ]);

      const pose = makeStandingBase(pelY, pitch, 0.29);
      pose.pelvis.set(0, pelY, 0.04);
      const { spineUp } = applyKineticTrunk(pose, chestYaw * 0.35, chestYaw, pitch, 0, 0.016);
      pose.headForward = new THREE.Vector3(0, 0.1 * drop, 0.99).normalize();

      const stanceX = THREE.MathUtils.lerp(0.27, 0.31, drop);
      setCourtFoot(pose.footL, pose, 'L', stanceX, 0, 0.04, 0.18, 0, 0.98);
      setCourtFoot(pose.footR, pose, 'R', -stanceX, 0, 0.04, -0.18, 0, 0.98);
      pose.kneePoleL.set(0.38, 0.35, 0.86).normalize();
      pose.kneePoleR.set(-0.38, 0.35, 0.86).normalize();

      // Scorpion tail cocked high above lowered shoulder (>= 18cm clear of head) -> crisp downward-forward counter-punch!
      const domRight = periodicSpline(t, [
        [0, 0.06],
        [0.2, 0.1],
        [0.44, 0.28],
        [0.64, 0.18],
        [0.84, 0.08],
      ]);
      const domUp = periodicSpline(t, [
        [0, -0.04],
        [0.2, 0.02],
        [0.44, 0.28],
        [0.64, 0.08],
        [0.84, -0.02],
      ]);
      const domFwd = periodicSpline(t, [
        [0, 0.36],
        [0.2, 0.34],
        [0.44, 0.24],
        [0.64, 0.48],
        [0.84, 0.36],
      ]);
      pose.handR.copy(torsoPoint(pose, spineUp, domRight, domUp, domFwd));

      pose.handL.copy(torsoPoint(pose, spineUp, -0.14 - drop * 0.12, -0.06 + drop * 0.08, 0.32));

      setAthleticElbowPoles(pose, spineUp, 0.84, -0.25 + drop * 0.45, 0.42, 0.74, -0.45, 0.34);
      pose.handPostureR = 'grip';
      pose.handPostureL = 'neutral';

      return finalize(pose, outPhase, 0.48 + drop * 0.5);
    }

    // =========================================================================
    // C. HARD-COURT DECELERATION, CUTTING & ROTATIONAL POWER (6)
    // =========================================================================

    // 21. Tall-to-Low Snap-Down (tiptoe overhead extension -> instantaneous snap into locked braking stance; variant 1 = single-leg!)
    if (kind === 'athletic_tall_to_low_snapdown') {
      showTurfTrack(eq, { showGrid: true, showLane: false });

      const outPhase = phaseFromSplits(t, 0.28, 0.46, 0.78);
      const tall = keyframes(t, [
        [0, 0.32],
        [0.2, 1],
        [0.34, 0],
        [0.84, 0],
      ]);
      const snapHold = keyframes(t, [
        [0, 0],
        [0.24, 0],
        [0.38, 1],
        [0.76, 1],
      ]);
      const singleLeg = variant === 1;

      const pelX = singleLeg ? -0.07 * snapHold : 0;
      const pelY = 0.83 + tall * 0.1 * rScale - snapHold * (singleLeg ? 0.19 : 0.22) * rScale;
      const pitch = 0.1 - tall * 0.08 + snapHold * 0.26;

      const pose = makeStandingBase(pelY, pitch, 0.18);
      pose.pelvis.set(pelX, pelY, 0.02);
      const { spineUp } = applyKineticTrunk(
        pose,
        0,
        0,
        pitch,
        singleLeg ? 0.05 * snapHold : 0,
        0.015,
      );
      pose.headForward = new THREE.Vector3(0, 0.06 * tall - 0.06 * snapHold, 0.99).normalize();

      const tiptoePitch = -0.44 * tall;
      if (singleLeg) {
        // Variant 1: rises on both tiptoes then snaps cleanly onto single planted RIGHT leg while LEFT leg chambers clear!
        setCourtFoot(
          pose.footR,
          pose,
          'R',
          THREE.MathUtils.lerp(-0.15, -0.1, snapHold),
          0,
          0.02,
          0,
          tiptoePitch,
          1,
        );
        setCourtFoot(
          pose.footL,
          pose,
          'L',
          THREE.MathUtils.lerp(0.15, 0.2, snapHold),
          snapHold * 0.16,
          THREE.MathUtils.lerp(0.02, -0.12, snapHold),
          0,
          tiptoePitch - snapHold * 0.28,
          0.96,
        );
      } else {
        const stanceX = THREE.MathUtils.lerp(0.15, 0.26, snapHold);
        setCourtFoot(pose.footL, pose, 'L', stanceX, 0, 0.02, 0.1 * snapHold, tiptoePitch, 0.99);
        setCourtFoot(pose.footR, pose, 'R', -stanceX, 0, 0.02, -0.1 * snapHold, tiptoePitch, 0.99);
      }
      pose.kneePoleL.set(0.22, 0.35, 0.91).normalize();
      pose.kneePoleR.set(-0.22, 0.35, 0.91).normalize();

      // Arms reach tall overhead then rip violently down-and-back into locked sprinter-brake readiness
      pose.shoulderLiftL = tall * 0.032;
      pose.shoulderLiftR = tall * 0.032;

      const swingOutArc = Math.sin(tall * Math.PI) * 0.16;
      const recoveryArc = t >= 0.76 ? raisedBell01((t - 0.76) / 0.24) * 0.24 : 0;
      const armRight =
        THREE.MathUtils.lerp(0.28, 0.31, snapHold) + swingOutArc * 0.35 + recoveryArc * 0.25;
      const armUp = 0.04 + tall * 0.45 * rScale - snapHold * 0.28;
      const armFwd = 0.26 + swingOutArc + recoveryArc - tall * 0.08 - snapHold * 0.34;

      pose.handR.copy(torsoPoint(pose, spineUp, armRight, armUp, armFwd));
      pose.handL.copy(
        torsoPoint(
          pose,
          spineUp,
          -armRight,
          singleLeg ? armUp + snapHold * 0.24 : armUp,
          singleLeg ? armFwd + snapHold * 0.46 : armFwd,
        ),
      );

      setAthleticElbowPoles(
        pose,
        spineUp,
        0.72,
        -0.38 + tall * 0.5,
        -0.42 + tall * 0.7,
        0.72,
        -0.38 + tall * 0.5,
        -0.42 + tall * 0.7,
      );
      pose.handPostureL = tall > 0.3 ? 'neutral' : 'fist';
      pose.handPostureR = tall > 0.3 ? 'neutral' : 'fist';

      // Do NOT mirror variant 1 across X because variant 1 is specifically Single-Leg Snap-Down!
      return finalize(pose, outPhase, 0.38 + snapHold * 0.58, { mirror: false });
    }

    // 22. Lateral Bound to Dead-Stop Stick (0.60m lateral skater push-off -> soft eccentric catch -> motionless outer-hip single-leg hold!)
    if (kind === 'athletic_lateral_bound_deadstop_stick') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      placeCourtCones(
        eq,
        [
          [0.72, -0.36],
          [-0.72, -0.36],
        ],
        isSouthpaw,
      );

      const outPhase = phaseFromSplits(t, 0.2, 0.46, 0.78);
      const flight = t >= 0.18 && t < 0.46 ? raisedBell01((t - 0.18) / 0.28) * 0.16 * rScale : 0;
      const returnFlight = t >= 0.8 && t < 0.98 ? raisedBell01((t - 0.8) / 0.18) * 0.08 : 0;

      const boundProg = keyframes(t, [
        [0, 0],
        [0.18, 0],
        [0.46, 1],
        [0.78, 1],
      ]);
      const stickSettle = keyframes(t, [
        [0, 0],
        [0.42, 0],
        [0.56, 1],
        [0.78, 1],
      ]);

      const pelX = THREE.MathUtils.lerp(0.26, -0.34, boundProg) * rScale;
      const pelY =
        periodicSpline(t, [
          [0, 0.69],
          [0.16, 0.64],
          [0.32, 0.78],
          [0.48, 0.68],
          [0.58, 0.63],
          [0.78, 0.63],
          [0.9, 0.73],
        ]) + flight;
      const pitch = 0.26 + stickSettle * 0.06;

      const pose = makeStandingBase(pelY, pitch, 0.22);
      pose.pelvis.set(pelX, pelY, 0.04);
      const { spineUp } = applyKineticTrunk(
        pose,
        -0.1 * stickSettle,
        -0.18 * stickSettle,
        pitch,
        0.06 * stickSettle,
        0.014,
      );
      pose.headForward = new THREE.Vector3(0, -0.08, 1).normalize();

      // Left leg pushes off at x=+0.32 then hovers cleanly behind/inside right stance leg at (x=-0.06, y=0.16, z=-0.16)
      const footLX = THREE.MathUtils.lerp(0.32, -0.06, boundProg) * rScale;
      const footLZ = THREE.MathUtils.lerp(0.04, -0.16, boundProg);
      const footLAir = flight * 0.85 + boundProg * 0.16 + returnFlight * 0.4;

      // Right leg hovers inside during Phase 0 load (x=+0.08, y=0.14, z=-0.12) then lands & sticks solidly at x=-0.38!
      const footRX = THREE.MathUtils.lerp(0.08, -0.38, boundProg) * rScale;
      const footRZ = THREE.MathUtils.lerp(-0.12, 0.04, boundProg);
      const footRAir = (1 - boundProg) * 0.14 + flight * 0.85 + returnFlight * 0.5;

      setCourtFoot(pose.footL, pose, 'L', footLX, footLAir, footLZ, 0, -0.25 * boundProg, 0.97);
      setCourtFoot(
        pose.footR,
        pose,
        'R',
        footRX,
        footRAir,
        footRZ,
        0,
        -0.25 * (1 - boundProg),
        0.97,
      );
      pose.kneePoleL.set(0.18, 0.35, 0.92).normalize();
      pose.kneePoleR.set(-0.22, 0.35, 0.91).normalize();

      // Sprinter/skater counterbalance arms locking motionless on the stick!
      pose.handL.copy(
        torsoPoint(
          pose,
          spineUp,
          THREE.MathUtils.lerp(-0.26, 0.12, boundProg),
          THREE.MathUtils.lerp(-0.16, -0.02, boundProg),
          THREE.MathUtils.lerp(-0.12, 0.34, boundProg),
        ),
      );
      pose.handR.copy(
        torsoPoint(
          pose,
          spineUp,
          THREE.MathUtils.lerp(-0.1, 0.28, boundProg),
          THREE.MathUtils.lerp(-0.02, -0.16, boundProg),
          THREE.MathUtils.lerp(0.32, -0.14, boundProg),
        ),
      );

      setAthleticElbowPoles(pose, spineUp, 0.68, -0.45, -0.35, 0.68, -0.45, 0.35);
      pose.handPostureL = 'fist';
      pose.handPostureR = 'fist';

      return finalize(pose, outPhase, 0.48 + Math.max(flight * 2.5, stickSettle * 0.48));
    }

    // 23. 45-Degree Plant & Cut (forward acceleration -> lowered-COM outside-foot 45-deg plant with inward torso lean -> sharp re-acceleration!)
    if (kind === 'athletic_45deg_plant_and_cut') {
      showTurfTrack(eq, { showGrid: true, showLane: true });
      placeCourtCones(
        eq,
        [
          [-0.82, 0.46],
          [0.72, 0.74],
        ],
        isSouthpaw,
      );

      const outPhase = phaseFromSplits(t, 0.28, 0.54, 0.8);
      const pelX =
        periodicSpline(t, [
          [0, 0.04],
          [0.26, -0.16],
          [0.44, -0.22],
          [0.76, 0.3],
          [0.9, 0.16],
        ]) * rScale;
      const pelZ =
        periodicSpline(t, [
          [0, -0.36],
          [0.26, 0.04],
          [0.44, 0.14],
          [0.76, 0.42],
          [0.9, -0.06],
        ]) * rScale;
      const pelY = periodicSpline(t, [
        [0, 0.78],
        [0.26, 0.72],
        [0.44, 0.61],
        [0.74, 0.76],
        [0.9, 0.77],
      ]);

      const hipYaw = periodicSpline(t, [
        [0, -0.12],
        [0.28, -0.26],
        [0.46, 0.36],
        [0.74, 0.62],
        [0.9, 0.18],
      ]);
      const chestYaw = periodicSpline(t, [
        [0, -0.14],
        [0.28, -0.3],
        [0.46, 0.48],
        [0.74, 0.68],
        [0.9, 0.2],
      ]);
      const pitch = periodicSpline(t, [
        [0, 0.24],
        [0.44, 0.34],
        [0.74, 0.28],
      ]);
      // Aggressive inward lean toward the new +X/+Z cut direction during the outside-right-foot braking plant!
      const plantBell = t >= 0.26 && t < 0.6 ? raisedBell01((t - 0.26) / 0.34) : 0;
      const tilt = -0.24 * plantBell;

      const pose = makeStandingBase(pelY, pitch, 0.22);
      pose.pelvis.set(pelX, pelY, pelZ);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, tilt, 0.014);
      pose.headForward = new THREE.Vector3(
        Math.sin(chestYaw),
        -0.06,
        Math.cos(chestYaw),
      ).normalize();

      const footRX =
        periodicSpline(t, [
          [0, -0.14],
          [0.28, -0.44],
          [0.5, -0.44],
          [0.76, 0.12],
          [0.9, -0.04],
        ]) * rScale;
      const footRZ =
        periodicSpline(t, [
          [0, -0.38],
          [0.28, 0.22],
          [0.5, 0.24],
          [0.76, 0.34],
          [0.9, -0.12],
        ]) * rScale;
      const footLX =
        periodicSpline(t, [
          [0, 0.22],
          [0.28, 0.02],
          [0.46, 0.04],
          [0.74, 0.42],
          [0.9, 0.28],
        ]) * rScale;
      const footLZ =
        periodicSpline(t, [
          [0, -0.32],
          [0.28, 0.06],
          [0.46, 0.12],
          [0.74, 0.48],
          [0.9, 0.04],
        ]) * rScale;

      const gait = Math.sin(t * Math.PI * 6) * (1 - plantBell * 0.85);
      setCourtFoot(
        pose.footL,
        pose,
        'L',
        footLX,
        Math.max(0, gait) * 0.07,
        footLZ,
        Math.sin(hipYaw),
        -0.18,
        Math.cos(hipYaw),
      );
      setCourtFoot(
        pose.footR,
        pose,
        'R',
        footRX,
        Math.max(0, -gait) * 0.07,
        footRZ,
        Math.sin(hipYaw * 0.5),
        -0.14,
        Math.cos(hipYaw * 0.5),
      );
      pose.kneePoleL.set(0.24 + Math.sin(hipYaw) * 0.35, 0.35, 0.88).normalize();
      pose.kneePoleR.set(-0.26 + Math.sin(hipYaw) * 0.35, 0.35, 0.88).normalize();

      const armDrive = Math.sin(t * Math.PI * 4);
      pose.handL.copy(
        torsoPoint(
          pose,
          spineUp,
          -0.24,
          -0.1 + armDrive * 0.12,
          0.14 + armDrive * 0.2 + plantBell * 0.12,
        ),
      );
      pose.handR.copy(
        torsoPoint(
          pose,
          spineUp,
          0.24,
          -0.1 - armDrive * 0.12,
          0.14 - armDrive * 0.2 + plantBell * 0.08,
        ),
      );

      setAthleticElbowPoles(pose, spineUp, 0.68, -0.45, -0.4, 0.68, -0.45, -0.4);
      pose.handPostureL = 'fist';
      pose.handPostureR = 'fist';

      return finalize(pose, outPhase, 0.45 + plantBell * 0.52);
    }

    // 24. 5-0-5 Turnaround Brake (sprint into deep low 180-deg lateral plant-and-reach line brake -> drive out opposite way!)
    if (kind === 'athletic_505_turnaround_brake') {
      showTurfTrack(eq, { showGrid: true, showLane: false, lateral: true });
      placeCourtCones(
        eq,
        [
          [-0.66, -0.54],
          [-0.66, 0.54],
        ],
        isSouthpaw,
      );

      const outPhase = phaseFromSplits(t, 0.28, 0.54, 0.82);
      const pelX =
        periodicSpline(t, [
          [0, 0.36],
          [0.26, -0.22],
          [0.44, -0.34],
          [0.78, 0.38],
          [0.92, 0.4],
        ]) * rScale;
      const pelY = periodicSpline(t, [
        [0, 0.75],
        [0.24, 0.67],
        [0.44, 0.56],
        [0.76, 0.75],
        [0.92, 0.76],
      ]);

      // Sprinting toward -X (-1.08 rad) -> open lateral plant facing +Z (0 rad) -> exploding 180 deg back toward +X (+1.12 rad)!
      const hipYaw = periodicSpline(t, [
        [0, -0.92],
        [0.26, -0.78],
        [0.44, -0.06],
        [0.68, 1.04],
        [0.82, 0.86],
        [0.94, -0.32],
      ]);
      const chestYaw = periodicSpline(t, [
        [0, -1.04],
        [0.26, -0.88],
        [0.44, -0.08],
        [0.68, 1.14],
        [0.82, 0.92],
        [0.94, -0.38],
      ]);
      const brakeBell = t >= 0.26 && t < 0.58 ? raisedBell01((t - 0.26) / 0.32) : 0;
      const pitch = 0.26 + brakeBell * 0.14;
      const tilt = -0.24 * brakeBell;

      const pose = makeStandingBase(pelY, pitch, 0.24);
      pose.pelvis.set(pelX, pelY, 0.02);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, tilt, 0.014);
      pose.headForward = new THREE.Vector3(
        Math.sin(chestYaw * 0.85),
        -0.12,
        Math.cos(chestYaw * 0.85),
      ).normalize();

      // Penultimate inside left foot brakes at x=-0.12 while outside right foot plants wide on line x=-0.60!
      const footRX =
        periodicSpline(t, [
          [0, 0.2],
          [0.28, -0.58],
          [0.5, -0.6],
          [0.78, 0.22],
          [0.92, 0.24],
        ]) * rScale;
      const footRZ = periodicSpline(t, [
        [0, -0.04],
        [0.44, -0.04],
        [0.72, -0.08],
      ]);
      const footLX =
        periodicSpline(t, [
          [0, 0.52],
          [0.26, -0.12],
          [0.48, -0.1],
          [0.78, 0.54],
          [0.92, 0.54],
        ]) * rScale;
      const footLZ = periodicSpline(t, [
        [0, 0.06],
        [0.44, 0.08],
        [0.64, 0.18],
        [0.82, 0.08],
      ]);

      const strideR =
        (t >= 0.04 && t < 0.28 ? raisedBell01((t - 0.04) / 0.24) * 0.065 : 0) +
        (t >= 0.54 && t < 0.8 ? raisedBell01((t - 0.54) / 0.26) * 0.075 : 0);
      const strideL =
        (t < 0.24 ? raisedBell01(t / 0.24) * 0.065 : 0) +
        (t >= 0.5 && t < 0.78 ? raisedBell01((t - 0.5) / 0.28) * 0.075 : 0);

      setCourtFoot(
        pose.footL,
        pose,
        'L',
        footLX,
        strideL,
        footLZ,
        Math.sin(hipYaw * 0.7),
        -0.16,
        Math.cos(hipYaw * 0.7),
      );
      setCourtFoot(
        pose.footR,
        pose,
        'R',
        footRX,
        strideR,
        footRZ,
        Math.sin(hipYaw * 0.45),
        -0.14,
        Math.cos(hipYaw * 0.45),
      );
      pose.kneePoleL.set(0.24, 0.35, 0.9).normalize();
      pose.kneePoleR.set(-0.34, 0.35, 0.88).normalize();

      // Outside right hand reaches crisply toward turnaround line during brake while left arm counterbalances
      pose.handR.copy(
        torsoPoint(
          pose,
          spineUp,
          0.22 + brakeBell * 0.1,
          -0.12 - brakeBell * 0.26,
          0.22 + brakeBell * 0.16,
        ),
      );
      pose.handL.copy(
        torsoPoint(
          pose,
          spineUp,
          -0.24 - brakeBell * 0.08,
          -0.08 + brakeBell * 0.14,
          0.22 - brakeBell * 0.08,
        ),
      );

      setAthleticElbowPoles(pose, spineUp, 0.72, -0.45, 0.28, 0.72, -0.45, -0.25);
      pose.handPostureR = brakeBell > 0.35 ? 'flat' : 'fist';
      pose.handPostureL = 'fist';

      return finalize(pose, outPhase, 0.48 + brakeBell * 0.5);
    }

    // 25. Rotational Medicine-Ball Scoop Throw & Eccentric Back-Hip Catch (ball >= 16cm clear of chest/head!)
    if (kind === 'athletic_rotational_medball_scoop_catch') {
      showTurfTrack(eq, { showGrid: true, showLane: false });

      const outPhase = phaseFromSplits(t, 0.24, 0.48, 0.74);
      // 4-phase throw & catch:
      // 0.00..0.24: Deep open-stance right-hip scoop load
      // 0.24..0.48: Hip-first rotational scoop throw & release flight
      // 0.48..0.74: Outstretched rebound catch meeting ball softly out in front
      // 0.74..1.00: Decelerative eccentric catch absorbing rotational force smoothly back into right hip!
      const pelX =
        periodicSpline(t, [
          [0, -0.15],
          [0.2, -0.18],
          [0.44, 0.1],
          [0.64, 0.08],
          [0.88, -0.12],
        ]) * rScale;
      const pelY = periodicSpline(t, [
        [0, 0.68],
        [0.2, 0.65],
        [0.44, 0.81],
        [0.64, 0.78],
        [0.88, 0.69],
      ]);

      const hipYaw = periodicSpline(t, [
        [0, -0.52],
        [0.2, -0.6],
        [0.4, 0.38],
        [0.62, 0.36],
        [0.88, -0.44],
      ]);
      const chestYaw = periodicSpline(t, [
        [0, -0.96],
        [0.22, -1.08],
        [0.44, 0.58],
        [0.64, 0.54],
        [0.88, -0.82],
      ]);
      const pitch = periodicSpline(t, [
        [0, 0.24],
        [0.22, 0.28],
        [0.44, 0.14],
        [0.64, 0.16],
        [0.88, 0.24],
      ]);

      const pose = makeStandingBase(pelY, pitch, 0.32);
      pose.pelvis.set(pelX, pelY, 0.02);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, 0, 0.015);
      pose.headForward = new THREE.Vector3(
        Math.sin(chestYaw * 0.7),
        -0.04,
        Math.cos(chestYaw * 0.7),
      ).normalize();

      const pivotHeelR = t >= 0.32 && t < 0.72 ? raisedBell01((t - 0.32) / 0.4) * 0.38 : 0;
      setCourtFoot(pose.footL, pose, 'L', 0.3, 0, 0.1, 0.22, -0.06, 0.97);
      setCourtFoot(
        pose.footR,
        pose,
        'R',
        -0.34,
        0,
        -0.04,
        -0.22 + pivotHeelR * 0.48,
        -0.08 - pivotHeelR,
        0.95,
      );
      pose.kneePoleL.set(0.32, 0.35, 0.88).normalize();
      pose.kneePoleR.set(-0.32 + pivotHeelR * 0.42, 0.35, 0.88).normalize();

      // Scoop path kept >= 0.42m out from spine/pelvis so the 0.145m ball stays >= 18cm clear of chest, head, belly & thigh!
      const ballRight = periodicSpline(t, [
        [0, 0.22],
        [0.22, 0.26],
        [0.44, -0.08],
        [0.64, -0.06],
        [0.88, 0.18],
      ]);
      const ballUp = periodicSpline(t, [
        [0, -0.22],
        [0.22, -0.25],
        [0.44, 0.04],
        [0.64, 0.02],
        [0.88, -0.18],
      ]);
      const ballFwd = periodicSpline(t, [
        [0, 0.42],
        [0.22, 0.41],
        [0.44, 0.47],
        [0.64, 0.46],
        [0.88, 0.42],
      ]);

      const cradleCenter = torsoPoint(pose, spineUp, ballRight, ballUp, ballFwd);
      // 0.28m wide bilateral hand cradle keeps wrists/forearms outside the 0.145m medicine ball sphere!
      pose.handR.copy(cradleCenter).addScaledVector(pose.torsoRight, 0.14);
      pose.handL.copy(cradleCenter).addScaledVector(pose.torsoRight, -0.14);

      setAthleticElbowPoles(pose, spineUp, 0.78, -0.46, 0.36, 0.78, -0.46, 0.36);
      pose.handPostureR = 'flat';
      pose.handPostureL = 'flat';

      // Mirror pose BEFORE mounting the flying/cradled medicine ball so left-handed variant works identically
      if (isSouthpaw) {
        mirrorPoseAcrossX(pose);
      }

      if (equip === 'medicine_ball') {
        clampPoseArms(pose);
        const mid = new THREE.Vector3().lerpVectors(pose.handL, pose.handR, 0.5);
        const flightArc =
          t >= 0.42 && t < 0.62 ? raisedBell01((t - 0.42) / 0.2) * 0.34 * rScale : 0;
        const mb = eq.use('medicineBall');
        mb.root.position
          .copy(mid)
          .addScaledVector(pose.torsoForward, 0.105 + flightArc)
          .addScaledVector(V_Y, flightArc * 0.14);

        const spreadDir = new THREE.Vector3().subVectors(pose.handL, pose.handR).normalize();
        pose.handPalmNormalL = spreadDir.clone().negate();
        pose.handPalmNormalR = spreadDir.clone();
        pose.handForwardL = pose.torsoForward.clone();
        pose.handForwardR = pose.torsoForward.clone();
      } else if (equip !== 'none') {
        mountRacketOrAthleticProp(eq, pose, equip, {
          isRacketOrPaddle: false,
          dominantSide: isSouthpaw ? 'L' : 'R',
          twoHanded: true,
        });
      }

      return finalize(pose, outPhase, 0.45 + Math.abs(chestYaw) * 0.42, {
        mirror: false,
        skipAutoEquip: true,
      });
    }

    // 26. Split-Stance Anti-Rotation Chop / Lift (rock-solid split lower body + crisp diagonal cable/band power chop/lift!)
    {
      showTurfTrack(eq, { showGrid: true, showLane: false });

      const outPhase = phaseFromSplits(t, 0.24, 0.5, 0.68);
      // Variant 0 = High-to-Low Chop (anchor at -X high y=1.84); Variant 1 = Low-to-High Lift (anchor at -X low y=0.32, zero camera occlusion!)
      const isLift = variant === 1;
      const drive = keyframes(t, [
        [0, 0],
        [0.2, 0],
        [0.5, 1],
        [0.66, 1],
      ]);

      // Lower body stays ROCK-SOLID in low athletic split stance (only tiny 2-deg isometric core brace!)
      const pelY = 0.68 - Math.sin(drive * Math.PI) * 0.015;
      const hipYaw = -0.04 + drive * 0.08;
      const chestYaw = THREE.MathUtils.lerp(-0.56, 0.6, drive) * rScale;
      const pitch = 0.16;

      const pose = makeStandingBase(pelY, pitch, 0.19);
      pose.pelvis.set(0, pelY, -0.01);
      const { spineUp } = applyKineticTrunk(pose, hipYaw, chestYaw, pitch, 0, 0.015);
      pose.headForward = new THREE.Vector3(
        Math.sin(chestYaw * 0.65),
        0,
        Math.cos(chestYaw * 0.65),
      ).normalize();

      if (!isLift) {
        // High-to-Low Chop: left leg forward (+Z), right leg back (-Z) on ball of foot
        setCourtFoot(pose.footL, pose, 'L', 0.19, 0, 0.32, 0, 0, 1);
        setCourtFoot(pose.footR, pose, 'R', -0.19, 0, -0.34, 0, -0.34, 0.94);
      } else {
        // Low-to-High Lift: right leg forward (+Z), left leg back (-Z) on ball of foot
        setCourtFoot(pose.footR, pose, 'R', -0.19, 0, 0.32, 0, 0, 1);
        setCourtFoot(pose.footL, pose, 'L', 0.19, 0, -0.34, 0, -0.34, 0.94);
      }
      pose.kneePoleL.set(0.14, 0.35, 0.93).normalize();
      pose.kneePoleR.set(-0.14, 0.35, 0.93).normalize();

      // Diagonal arc strictly >= 0.41m in front of rotating sternum so cable strand, band & arms stay completely clear of chest!
      const localRight = THREE.MathUtils.lerp(0.22, -0.22, drive);
      const localUp = isLift
        ? THREE.MathUtils.lerp(-0.26, 0.32 * rScale, drive)
        : THREE.MathUtils.lerp(0.3 * rScale, -0.24, drive);
      const localFwd = 0.41 + Math.sin(drive * Math.PI) * 0.05;

      const handleCenter = torsoPoint(pose, spineUp, localRight, localUp, localFwd);
      if (equip === 'cable_d') {
        // Outside hand (L, +X shoulder) grips D-handle at z+0.03 while inside hand (R) supports cleanly 5cm behind cable plane!
        pose.handL
          .copy(handleCenter)
          .addScaledVector(pose.torsoRight, -0.04)
          .addScaledVector(pose.torsoForward, 0.03);
        pose.handR
          .copy(handleCenter)
          .addScaledVector(pose.torsoRight, 0.05)
          .addScaledVector(pose.torsoForward, -0.04)
          .addScaledVector(spineUp, -0.02);
      } else {
        const handHalfSpan = equip === 'medicine_ball' ? 0.14 : 0.052;
        pose.handR
          .copy(handleCenter)
          .addScaledVector(pose.torsoRight, handHalfSpan)
          .addScaledVector(spineUp, -0.02);
        pose.handL
          .copy(handleCenter)
          .addScaledVector(pose.torsoRight, -handHalfSpan)
          .addScaledVector(spineUp, 0.02);
      }

      setAthleticElbowPoles(
        pose,
        spineUp,
        equip === 'cable_d' ? 0.76 : 0.62,
        equip === 'cable_d' ? -0.58 : -0.38,
        equip === 'cable_d' ? -0.48 : 0.68,
        equip === 'cable_d' ? 0.84 : 0.62,
        equip === 'cable_d' ? -0.48 : -0.38,
        equip === 'cable_d' ? -0.48 : 0.68,
      );
      pose.handPostureR = 'grip';
      pose.handPostureL = 'grip';

      const pulleyY = isLift ? 0.32 : 1.84;
      const bandAnchor = new THREE.Vector3(-0.96, pulleyY, 0.56);

      return finalize(pose, outPhase, 0.5 + drive * 0.45, {
        mirror: false,
        activeSideOverride: equip === 'cable_d' ? 'L' : undefined,
        twoHanded:
          equip !== 'cable_d' && equip !== 'dumbbell_single' && equip !== 'kettlebell_single',
        pulleyY,
        bandAnchor,
        stackLift: drive * 0.85,
      });
    }
  };
}
