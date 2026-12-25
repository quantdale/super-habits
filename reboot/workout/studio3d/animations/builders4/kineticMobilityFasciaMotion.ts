import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  aimArm,
  aimLeg,
  computeCurvedSpineMid,
  makeQuadrupedPose,
  makeStandingBase,
  positionBandBetween,
  positionSegmentBetween,
  swingPhase,
  type AnimationFrameOutput,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  clampPoseArms,
  mountHeldEquipment,
  V_NX,
  V_X,
  V_Y,
  V_Z,
  type HeldEquipKind,
} from '@/reboot/workout/studio3d/animations/builders/common';

export type KineticMobilityFasciaKind =
  | 'mob_90_90_hip_switch_liftoff'
  | 'mob_hip_airplane_rotation'
  | 'mob_worlds_greatest_lunge_thoracic'
  | 'mob_side_lying_open_book_windmill'
  | 'mob_quadruped_thoracic_reach_through'
  | 'mob_bretzel_rotational_stretch'
  | 'mob_ankle_knee_to_wall_glide'
  | 'mob_cossack_active_pry_shift'
  | 'mob_couch_quad_hip_flexor'
  | 'mob_active_pigeon_hands_free_hinge'
  | 'mob_standing_hip_cars_controlled'
  | 'mob_standing_shoulder_cars_controlled'
  | 'mob_wrist_quadruped_rock_circles'
  | 'mob_fascial_spiral_windmill_reach'
  | 'mob_fascial_elastic_pogo_hops'
  | 'mob_foam_roller_thoracic_fulcrum'
  | 'mob_foam_roller_it_tfl_glute_glide'
  | 'mob_lacrosse_plantar_foot_roll'
  | 'mob_lacrosse_posterior_cuff_wall'
  | 'mob_dynamic_inchworm_to_cobra_walkout';

export type KineticMobilityFasciaSpec = {
  kind: KineticMobilityFasciaKind;
  equip?: HeldEquipKind;
  rom?: number;
  isHold?: boolean;
  variant?: number;
};

function smoothstep01(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Exact 4-point C-infinity periodic Fourier interpolant hitting `v0, v1, v2, v3`
 * at `t = 0.00, 0.25, 0.50, 0.75` and wrapping seamlessly back to `v0` at `t = 1.00`.
 */
function fourier4(
  cos: number,
  sin: number,
  cos2: number,
  v0: number,
  v1: number,
  v2: number,
  v3: number,
): number {
  const a0 = (v0 + v1 + v2 + v3) * 0.25;
  const a1 = (v0 - v2) * 0.5;
  const b1 = (v1 - v3) * 0.5;
  const a2 = (v0 - v1 + v2 - v3) * 0.25;
  return a0 + a1 * cos + b1 * sin + a2 * cos2;
}

/**
 * Periodic C1 Catmull-Rom spline over `N` uniformly spaced loop samples `vals[0..N-1]`.
 * Guarantees smooth continuous velocity across every waypoint AND across the `0.99 -> 0.00` wrap.
 */
function periodicSpline(cycle01: number, vals: readonly number[]): number {
  const n = vals.length;
  const u = (((cycle01 % 1) + 1) % 1) * n;
  const i1 = Math.floor(u) % n;
  const f = u - Math.floor(u);
  const i0 = (i1 + n - 1) % n;
  const i2 = (i1 + 1) % n;
  const i3 = (i1 + 2) % n;
  const p0 = vals[i0];
  const p1 = vals[i1];
  const p2 = vals[i2];
  const p3 = vals[i3];
  const f2 = f * f;
  const f3 = f2 * f;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * f +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * f2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * f3)
  );
}

/**
 * Builds a strictly orthonormal torso basis (`torsoForward`, `torsoRight`) perpendicular to
 * `spineDir = normalize(ribcage - pelvis)`, rotated by `twistRad` around `spineDir`.
 */
function buildOrthoTorsoFrame(
  pelvis: THREE.Vector3,
  ribcage: THREE.Vector3,
  rightHint: THREE.Vector3,
  twistRad = 0,
): { spineDir: THREE.Vector3; torsoForward: THREE.Vector3; torsoRight: THREE.Vector3 } {
  const spineDir = new THREE.Vector3().subVectors(ribcage, pelvis);
  if (spineDir.lengthSq() < 1e-6) spineDir.set(0, 1, 0);
  else spineDir.normalize();

  const baseRight = rightHint.clone().addScaledVector(spineDir, -rightHint.dot(spineDir));
  if (baseRight.lengthSq() < 1e-5) baseRight.set(-1, 0, 0);
  baseRight.normalize();

  const baseFwd = new THREE.Vector3().crossVectors(spineDir, baseRight).normalize();
  const c = Math.cos(twistRad);
  const s = Math.sin(twistRad);
  const torsoForward = baseFwd.clone().multiplyScalar(c).addScaledVector(baseRight, -s).normalize();
  const torsoRight = baseRight.clone().multiplyScalar(c).addScaledVector(baseFwd, s).normalize();
  return { spineDir, torsoForward, torsoRight };
}

/** Mirrors a RigPose across the sagittal X=0 plane so `variant === 1` showcases the opposite side. */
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

/**
 * Attaches optional resistance bands or held props cleanly outside the body's collision envelope
 * so floor, supine, side-lying, and wall mobility postures never suffer cross-midline band clipping.
 */
function mountMobilityEquipment(
  eq: EquipmentSet,
  pose: RigPose,
  equip: HeldEquipKind,
  opts: {
    activeSide?: 'L' | 'R' | 'both';
    bandAnchor?: THREE.Vector3;
  } = {},
): void {
  if (equip === 'none') return;
  const { activeSide = 'both', bandAnchor } = opts;

  if (equip === 'band_floor') {
    clampPoseArms(pose);
    const band = eq.use('resistanceBand');
    for (const seg of band.segments) seg.visible = false;

    if (bandAnchor && activeSide !== 'both') {
      const hand = activeSide === 'L' ? pose.handL : pose.handR;
      positionBandBetween(band, [bandAnchor, hand]);
      return;
    }

    if (activeSide === 'L') {
      const anchorL = new THREE.Vector3(
        Math.max(0.64, pose.handL.x + 0.26),
        0.03,
        pose.ribcage.z - 0.16,
      );
      positionSegmentBetween(band.segments[0], anchorL, pose.handL);
    } else if (activeSide === 'R') {
      const anchorR = new THREE.Vector3(
        Math.min(-0.64, pose.handR.x - 0.26),
        0.03,
        pose.ribcage.z - 0.16,
      );
      positionSegmentBetween(band.segments[0], anchorR, pose.handR);
    } else {
      const anchorL = new THREE.Vector3(
        Math.max(0.66, pose.handL.x + 0.26),
        0.03,
        pose.ribcage.z - 0.18,
      );
      const anchorR = new THREE.Vector3(
        Math.min(-0.66, pose.handR.x - 0.26),
        0.03,
        pose.ribcage.z - 0.18,
      );
      positionSegmentBetween(band.segments[0], anchorL, pose.handL);
      positionSegmentBetween(band.segments[1], anchorR, pose.handR);
    }
    return;
  }

  mountHeldEquipment(eq, pose, equip, { activeSide, bandAnchor });
}

export function createKineticMobilityFasciaEvaluator(
  spec: KineticMobilityFasciaSpec,
): ExerciseEvaluator {
  const { kind, equip = 'none', rom = 1, isHold = false, variant = 0 } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const t = ((cycle01 % 1) + 1) % 1;
    const rad = t * Math.PI * 2;
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);
    const cos2 = Math.cos(rad * 2);
    const wave = 0.5 - 0.5 * cos;
    const romClamped = THREE.MathUtils.clamp(rom, 0.35, 1.2);
    const d = isHold ? (0.84 + sin * 0.05) * romClamped : depth * romClamped;
    const d01 = THREE.MathUtils.clamp(d, 0, 1);
    const br = sin * 0.015;

    const finish = (
      pose: RigPose,
      contraction01: number,
      outPhase: 0 | 1 | 2 | 3 = phaseIndex,
      equipOpts: {
        activeSide?: 'L' | 'R' | 'both';
        bandAnchor?: THREE.Vector3;
        skipDefaultEquip?: boolean;
      } = {},
    ): AnimationFrameOutput => {
      if (!equipOpts.skipDefaultEquip && equip !== 'none') {
        mountMobilityEquipment(eq, pose, equip, equipOpts);
      }
      return {
        pose,
        phaseIndex: outPhase,
        contraction01: THREE.MathUtils.clamp(contraction01, 0, 1),
        cycle01,
      };
    };

    // =========================================================================
    // 1. SEATED 90/90 HIP SWITCH & TRAIL-LEG INTERNAL ROTATION LIFTOFF
    // =========================================================================
    if (kind === 'mob_90_90_hip_switch_liftoff') {
      eq.floorMat.visible = true;

      if (variant === 1) {
        // Seated 90/90 leaning tall over lead shin while actively lifting rear ankle/shin into hip IR
        const lift = 0.19 * d01;
        const lean = 0.15 + 0.08 * d01;
        const yaw = 0.22;
        const pelvis = new THREE.Vector3(0.03, 0.15, -0.06);
        const ribcage = new THREE.Vector3(
          pelvis.x + Math.sin(yaw) * 0.44 * Math.sin(lean),
          pelvis.y + 0.44 * Math.cos(lean),
          pelvis.z + Math.cos(yaw) * 0.44 * Math.sin(lean),
        );
        const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
          pelvis,
          ribcage,
          new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw)),
          0,
        );
        const head = ribcage.clone().addScaledVector(spineDir, 0.2);

        const pose: RigPose = {
          pelvis,
          spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.02),
          ribcage,
          head,
          torsoForward,
          torsoRight,
          pelvisForward: new THREE.Vector3(0.18, 0, 0.98).normalize(),
          pelvisRight: new THREE.Vector3(-0.98, 0, 0.18).normalize(),
          // Irradiated hands-free guard held cleanly 26cm in front of sternum
          handL: ribcage
            .clone()
            .addScaledVector(torsoRight, -0.14)
            .addScaledVector(torsoForward, 0.28)
            .addScaledVector(spineDir, -0.04),
          handR: ribcage
            .clone()
            .addScaledVector(torsoRight, 0.14)
            .addScaledVector(torsoForward, 0.28)
            .addScaledVector(spineDir, -0.04),
          footL: new THREE.Vector3(0.02, 0.082, 0.42),
          footR: new THREE.Vector3(-0.46, 0.086 + lift, -0.34 + 0.04 * d01),
          elbowPoleL: new THREE.Vector3(0.86, -0.34, 0.38).normalize(),
          elbowPoleR: new THREE.Vector3(-0.86, -0.34, 0.38).normalize(),
          kneePoleL: new THREE.Vector3(0.88, 0.18, 0.44).normalize(),
          // Keep trail knee anchored low toward mat while ankle lifts into hip internal rotation
          kneePoleR: new THREE.Vector3(-0.74, -0.08 - 0.36 * d01, 0.66).normalize(),
          footForwardL: new THREE.Vector3(-0.86, 0.1, 0.5).normalize(),
          footForwardR: new THREE.Vector3(-0.25, 0.12, -0.96).normalize(),
          handPostureL: 'fist',
          handPostureR: 'fist',
        };
        return finish(pose, 0.68 + 0.3 * d01);
      }

      // Variant 0: Tall hands-free chest-up windshield-wiper 90/90 hip rotational switch
      // Heels stay forward (z = 0.18..0.48) pivoting in place while hips sit at z = -0.14 (0 arm-knee clip!)
      const sw = isHold ? 0.88 + 0.05 * sin : cos * THREE.MathUtils.clamp(romClamped, 0.5, 1.05);
      const wL = smoothstep01(sw);
      const wR = smoothstep01(-sw);
      const wC = 1 - wL - wR;

      const yaw = (wL - wR) * 0.38;
      const pelvis = new THREE.Vector3((wL - wR) * 0.03, 0.15 + 0.012 * wC, -0.14);
      const ribcage = new THREE.Vector3(
        pelvis.x + Math.sin(yaw) * 0.02,
        pelvis.y + 0.438,
        pelvis.z - 0.02,
      );
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw)),
        0,
      );
      const head = ribcage.clone().addScaledVector(spineDir, 0.2);

      // Pivoting-heel windshield-wiper feet stay comfortably ahead of hips across the entire switch
      const footL = new THREE.Vector3(0.3, 0.082, 0.46)
        .multiplyScalar(wC)
        .addScaledVector(new THREE.Vector3(0.14, 0.082, 0.48), wL)
        .addScaledVector(new THREE.Vector3(0.38, 0.085, 0.18), wR);

      const footR = new THREE.Vector3(-0.3, 0.082, 0.46)
        .multiplyScalar(wC)
        .addScaledVector(new THREE.Vector3(-0.38, 0.085, 0.18), wL)
        .addScaledVector(new THREE.Vector3(-0.14, 0.082, 0.48), wR);

      const kneePoleL = new THREE.Vector3(0.36, 0.88, 0.31)
        .multiplyScalar(wC)
        .addScaledVector(new THREE.Vector3(0.92, 0.15, 0.36), wL)
        .addScaledVector(new THREE.Vector3(-0.72, 0.18, 0.67), wR)
        .normalize();

      const kneePoleR = new THREE.Vector3(-0.36, 0.88, 0.31)
        .multiplyScalar(wC)
        .addScaledVector(new THREE.Vector3(0.72, 0.18, 0.67), wL)
        .addScaledVector(new THREE.Vector3(-0.92, 0.15, 0.36), wR)
        .normalize();

      const footForwardL = new THREE.Vector3(0.22, 0.14, 0.96)
        .multiplyScalar(wC)
        .addScaledVector(new THREE.Vector3(0.55, 0.12, 0.83), wL)
        .addScaledVector(new THREE.Vector3(0.68, 0.14, 0.72), wR)
        .normalize();

      const footForwardR = new THREE.Vector3(-0.22, 0.14, 0.96)
        .multiplyScalar(wC)
        .addScaledVector(new THREE.Vector3(-0.68, 0.14, 0.72), wL)
        .addScaledVector(new THREE.Vector3(-0.55, 0.12, 0.83), wR)
        .normalize();

      const pelYaw = (wL - wR) * 0.3;
      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.02),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        pelvisForward: new THREE.Vector3(Math.sin(pelYaw), 0, Math.cos(pelYaw)).normalize(),
        pelvisRight: new THREE.Vector3(-Math.cos(pelYaw), 0, Math.sin(pelYaw)).normalize(),
        handL: ribcage
          .clone()
          .addScaledVector(torsoRight, -0.22)
          .addScaledVector(torsoForward, 0.24)
          .addScaledVector(spineDir, 0.05 + br * 0.3),
        handR: ribcage
          .clone()
          .addScaledVector(torsoRight, 0.22)
          .addScaledVector(torsoForward, 0.24)
          .addScaledVector(spineDir, 0.05 + br * 0.3),
        footL,
        footR,
        elbowPoleL: torsoRight
          .clone()
          .multiplyScalar(-0.9)
          .addScaledVector(spineDir, -0.15)
          .addScaledVector(torsoForward, 0.4)
          .normalize(),
        elbowPoleR: torsoRight
          .clone()
          .multiplyScalar(0.9)
          .addScaledVector(spineDir, -0.15)
          .addScaledVector(torsoForward, 0.4)
          .normalize(),
        kneePoleL,
        kneePoleR,
        footForwardL,
        footForwardR,
        handPostureL: 'fist',
        handPostureR: 'fist',
      };

      if (equip === 'band_floor') {
        clampPoseArms(pose);
        const band = eq.use('resistanceBand');
        for (const seg of band.segments) seg.visible = false;
        positionSegmentBetween(band.segments[0], new THREE.Vector3(0.28, 0.035, 0.84), pose.handL);
        positionSegmentBetween(band.segments[1], new THREE.Vector3(-0.28, 0.035, 0.84), pose.handR);
        return finish(pose, 0.58 + 0.32 * (wL + wR), swingPhase(t), { skipDefaultEquip: true });
      }
      return finish(pose, 0.58 + 0.32 * (wL + wR), swingPhase(t));
    }

    // =========================================================================
    // 2. HIP AIRPLANE (SINGLE-LEG RDL PELVIC EXTERNAL 40° / INTERNAL 25° ROTATION)
    // =========================================================================
    if (kind === 'mob_hip_airplane_rotation') {
      eq.floorMat.visible = true;

      // Smoothly sweep between -25° (-0.436 rad) closed hip IR and +40° (+0.698 rad) skyward hip ER
      const sweep01 = isHold ? 0.88 + 0.05 * sin : wave;
      const rollRad =
        THREE.MathUtils.lerp(-0.436, 0.698, sweep01) * THREE.MathUtils.clamp(romClamped, 0.5, 1.1);

      const pelvis = new THREE.Vector3(0.05, 0.81, -0.04);
      const ribcage = new THREE.Vector3(0.05, 0.88, 0.395);
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        V_NX,
        -rollRad,
      );
      const head = ribcage.clone().addScaledVector(spineDir, 0.2);

      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.018),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        pelvisForward: torsoForward.clone(),
        pelvisRight: torsoRight.clone(),
        handL: new THREE.Vector3(),
        handR: new THREE.Vector3(),
        footL: new THREE.Vector3(0.06, 0.004, 0.04),
        footR: new THREE.Vector3(),
        elbowPoleL: new THREE.Vector3(),
        elbowPoleR: new THREE.Vector3(),
        kneePoleL: new THREE.Vector3(0.14, 0.16, 0.98).normalize(),
        kneePoleR: new THREE.Vector3(-0.2, -0.9, -0.38).normalize(),
        footForwardL: new THREE.Vector3(0.05, 0, 1).normalize(),
        headForward: torsoForward.clone().addScaledVector(spineDir, 0.28).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      };

      // Open airplane wings rotating as a single unit with the ribcage & pelvis
      const wingL = torsoRight
        .clone()
        .multiplyScalar(-0.96)
        .addScaledVector(torsoForward, 0.16)
        .addScaledVector(spineDir, -0.08)
        .normalize();
      const wingR = torsoRight
        .clone()
        .multiplyScalar(0.96)
        .addScaledVector(torsoForward, 0.16)
        .addScaledVector(spineDir, -0.08)
        .normalize();
      aimArm(pose, 'L', wingL, wingL);
      aimArm(pose, 'R', wingR, wingR);
      pose.elbowPoleL = spineDir.clone().negate();
      pose.elbowPoleR = spineDir.clone().negate();

      // Rear leg extended straight behind along -Z rotating toes with pelvic roll
      const legDir = new THREE.Vector3(
        -0.08 * Math.sin(rollRad),
        0.04 + 0.1 * Math.max(0, rollRad),
        -0.99,
      ).normalize();
      const toeDir = torsoForward.clone().addScaledVector(spineDir, -0.18).normalize();
      aimLeg(pose, 'R', legDir, legDir, toeDir);
      pose.kneePoleR.copy(torsoForward);

      if (variant === 1) mirrorPoseAcrossX(pose);
      return finish(pose, 0.68 + 0.26 * sweep01, phaseIndex, {
        activeSide: variant === 1 ? 'L' : 'R',
      });
    }

    // =========================================================================
    // 3. WORLD'S GREATEST SPIDERMAN LUNGE + THORACIC ROTATION
    // =========================================================================
    if (kind === 'mob_worlds_greatest_lunge_thoracic') {
      eq.floorMat.visible = true;

      // open01 = 0: inside elbow tucked low toward front instep; open01 = 1: sweeping tall skyward
      const open01 = d01;
      const pelvis = new THREE.Vector3(0, 0.46 + 0.03 * open01, -0.08);
      const ribcage = new THREE.Vector3(0.02 * (1 - open01), 0.51 + 0.08 * open01, 0.34);
      const twist = -0.14 + open01 * 1.28;
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        V_NX,
        twist,
      );
      const head = ribcage.clone().addScaledVector(spineDir, 0.2);

      // Smooth sweep from bent inside-elbow hover beside front instep up to locked skyward reach
      const approxShL = ribcage
        .clone()
        .addScaledVector(spineDir, -0.022)
        .addScaledVector(torsoRight, -0.196);
      const arcFwd = Math.sin(open01 * Math.PI) * 0.24;
      const handL = new THREE.Vector3(
        THREE.MathUtils.lerp(0.1, approxShL.x + 0.12, open01),
        THREE.MathUtils.lerp(0.135, approxShL.y + 0.49, open01),
        THREE.MathUtils.lerp(0.42, approxShL.z + 0.04, open01) + arcFwd,
      );
      const elbowPoleL = new THREE.Vector3(
        THREE.MathUtils.lerp(0.08, 0.65, open01),
        THREE.MathUtils.lerp(-0.88, -0.25, open01),
        THREE.MathUtils.lerp(-0.46, -0.68, open01),
      ).normalize();

      const headFwd = buildOrthoTorsoFrame(pelvis, ribcage, V_NX, twist * 0.9).torsoForward;

      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.015 + 0.02 * open01),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        pelvisForward: new THREE.Vector3(0, -0.82, 0.57).normalize(),
        pelvisRight: V_NX.clone(),
        handL,
        handR: new THREE.Vector3(-0.2, 0.034, 0.35),
        footL: new THREE.Vector3(0.4, 0.024, 0.38),
        footR: new THREE.Vector3(-0.15, 0.155, -0.86),
        elbowPoleL,
        elbowPoleR: new THREE.Vector3(-0.42, 0.2, -0.88).normalize(),
        kneePoleL: new THREE.Vector3(0.66, 0.5, 0.56).normalize(),
        kneePoleR: new THREE.Vector3(-0.04, -0.2, 0.98).normalize(),
        footForwardL: new THREE.Vector3(0.14, 0, 0.99).normalize(),
        footForwardR: new THREE.Vector3(0, -0.88, 0.47).normalize(),
        headForward: headFwd,
        shoulderLiftL: open01 * 0.03,
        handPostureL: 'flat',
        handPostureR: 'flat',
        handForwardR: V_Z.clone(),
        handPalmNormalR: V_Y.clone(),
      };

      if (variant === 1) mirrorPoseAcrossX(pose);
      return finish(pose, 0.55 + 0.4 * open01, phaseIndex, {
        activeSide: variant === 1 ? 'R' : 'L',
        bandAnchor: new THREE.Vector3(variant === 1 ? -0.12 : 0.12, 0.035, 0.8),
      });
    }

    // =========================================================================
    // 4. SIDE-LYING OPEN-BOOK & OVERHEAD WINDMILL ON YOGA BLOCK
    // =========================================================================
    if (kind === 'mob_side_lying_open_book_windmill') {
      eq.floorMat.visible = true;
      const block = eq.use('yogaBlock');
      // Cork block supports top flexed knee at y_top = 0.162m so lumbar pelvis stays locked
      block.root.position.set(0.33, 0.022, 0.15);

      const open01 = d01;
      const rot = open01 * 1.46;
      const pelvis = new THREE.Vector3(-0.04, 0.215, 0.12);
      const ribcage = new THREE.Vector3(-0.04 - 0.05 * open01, 0.285 - 0.095 * open01, -0.31);
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        V_Y,
        -rot,
      );
      const head = ribcage.clone().addScaledVector(spineDir, 0.2);

      const approxShR = ribcage
        .clone()
        .addScaledVector(spineDir, -0.022)
        .addScaledVector(torsoRight, 0.196);

      const handR = new THREE.Vector3();
      if (variant === 1) {
        // 180° overhead floor-skimming windmill arc sweeping around crown (-Z) from +X to -X
        const wmAng = open01 * Math.PI * 0.96;
        handR.set(
          approxShR.x + Math.cos(wmAng) * 0.48,
          0.18 + Math.sin(wmAng) * 0.14,
          approxShR.z - Math.sin(wmAng) * 0.49,
        );
      } else {
        // Lush 180° vertical open-book arc over the chest from stacked palms (+X) to open floor (-X)
        const obAng = open01 * Math.PI * 0.91;
        handR.set(
          approxShR.x + Math.cos(obAng) * 0.49,
          Math.max(0.14, approxShR.y + Math.sin(obAng) * 0.48),
          -0.31,
        );
      }

      const headFwd = buildOrthoTorsoFrame(pelvis, ribcage, V_Y, -rot * 0.85).torsoForward;

      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        pelvisForward: V_X.clone(),
        pelvisRight: V_Y.clone(),
        handL: new THREE.Vector3(0.45, 0.088, -0.31),
        handR,
        footL: new THREE.Vector3(-0.02, 0.095, 0.88),
        footR: new THREE.Vector3(0.29, 0.115, 0.54),
        elbowPoleL: new THREE.Vector3(0, 0.15, 0.99).normalize(),
        elbowPoleR: new THREE.Vector3(0, 0.25, 0.97).normalize(),
        kneePoleL: new THREE.Vector3(0.95, 0.08, 0.3).normalize(),
        kneePoleR: new THREE.Vector3(0.94, -0.08, -0.32).normalize(),
        footForwardL: new THREE.Vector3(0.96, 0.1, 0.26).normalize(),
        footForwardR: new THREE.Vector3(0.92, 0.08, 0.38).normalize(),
        headForward: headFwd,
        handPostureL: 'flat',
        handPostureR: 'flat',
        handForwardL: V_X.clone(),
        handPalmNormalL: V_Y.clone(),
      };

      if (equip === 'band_floor') {
        // Authentic banded open-book: band pinned by bottom handL arcing cleanly above chest to sweeping handR
        clampPoseArms(pose);
        const band = eq.use('resistanceBand');
        const mid = new THREE.Vector3().lerpVectors(pose.handL, pose.handR, 0.5);
        mid.y = Math.max(pose.handL.y, pose.handR.y, 0.34) + 0.16 * open01;
        positionBandBetween(band, [pose.handL, mid, pose.handR]);
        return finish(pose, 0.45 + 0.5 * open01, phaseIndex, { skipDefaultEquip: true });
      }

      return finish(pose, 0.45 + 0.5 * open01);
    }

    // =========================================================================
    // 5. QUADRUPED THORACIC REACH-THROUGH TO SKYWARD UNCOIL
    // =========================================================================
    if (kind === 'mob_quadruped_thoracic_reach_through') {
      eq.floorMat.visible = true;

      // open01 = 0: working hand threaded deep across under ribs; open01 = 1: uncoiled high skyward
      const open01 = d01;
      const twist = -0.78 + open01 * 1.82;
      const pelvis = new THREE.Vector3(0, 0.51, -0.24);
      const ribcage = new THREE.Vector3(
        -0.04 + 0.08 * open01,
        0.425 + 0.135 * open01,
        0.19 + 0.02 * open01,
      );
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        V_NX,
        twist,
      );
      const head = ribcage.clone().addScaledVector(spineDir, 0.2);

      const approxShL = ribcage
        .clone()
        .addScaledVector(spineDir, -0.022)
        .addScaledVector(torsoRight, -0.196);
      const armAng = -Math.PI * 0.84 + open01 * Math.PI * 1.28;
      const handL = new THREE.Vector3(
        approxShL.x + Math.cos(armAng) * 0.47,
        Math.max(0.09, approxShL.y + Math.sin(armAng) * 0.47),
        THREE.MathUtils.lerp(0.07, 0.22, open01),
      );

      const headFwd = buildOrthoTorsoFrame(pelvis, ribcage, V_NX, twist * 0.88).torsoForward;

      const pose: RigPose = {
        pelvis,
        spineMid: new THREE.Vector3().lerpVectors(pelvis, ribcage, 0.5),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        pelvisForward: new THREE.Vector3(0, -1, 0),
        pelvisRight: V_NX.clone(),
        handL,
        handR: new THREE.Vector3(-0.21, 0.034, 0.25),
        footL: new THREE.Vector3(0.14, 0.155, -0.66),
        footR: new THREE.Vector3(-0.14, 0.155, -0.66),
        elbowPoleL: new THREE.Vector3(0.25 * open01, 0.15, -0.96).normalize(),
        elbowPoleR: new THREE.Vector3(-0.38, 0.22, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0.05, -0.98, 0.18).normalize(),
        kneePoleR: new THREE.Vector3(-0.05, -0.98, 0.18).normalize(),
        footForwardL: new THREE.Vector3(0, -0.86, 0.51).normalize(),
        footForwardR: new THREE.Vector3(0, -0.86, 0.51).normalize(),
        headForward: headFwd,
        handPostureL: 'flat',
        handPostureR: 'flat',
        handForwardR: V_Z.clone(),
        handPalmNormalR: V_Y.clone(),
      };

      if (variant === 1) mirrorPoseAcrossX(pose);
      return finish(pose, 0.52 + 0.44 * open01, phaseIndex, {
        activeSide: variant === 1 ? 'R' : 'L',
      });
    }

    // =========================================================================
    // 6. BRETZEL ROTATIONAL FASCIAL BIND STRETCH
    // =========================================================================
    if (kind === 'mob_bretzel_rotational_stretch') {
      eq.floorMat.visible = true;

      // Gentle diaphragmatic thoracic melt toward supine while holding the opposing double-leg bind
      const melt = 0.45 + 0.55 * d01;
      const rot = 0.78 + 0.58 * melt;

      const pelvis = new THREE.Vector3(-0.02, 0.185, 0.12);
      const ribcage = new THREE.Vector3(-0.04 - 0.04 * melt, 0.225 - 0.065 * melt, -0.31);
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-0.24, 0.97, 0).normalize(),
        -rot,
      );
      const head = ribcage.clone().addScaledVector(spineDir, 0.2);
      const headFwd = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-0.24, 0.97, 0).normalize(),
        -rot * 1.05,
      ).torsoForward;

      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.016 * melt),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        pelvisForward: new THREE.Vector3(0.96, 0.28, 0).normalize(),
        pelvisRight: new THREE.Vector3(-0.28, 0.96, 0).normalize(),
        // Bottom left hand anchors top of flexed right knee cleanly above thigh; top right hand binds bottom bent left instep
        handL: new THREE.Vector3(0.33, 0.26 + br * 0.2, 0.12),
        handR: new THREE.Vector3(-0.34, 0.145, 0.15),
        footL: new THREE.Vector3(-0.35, 0.115, 0.19),
        footR: new THREE.Vector3(0.26, 0.105, 0.5),
        elbowPoleL: new THREE.Vector3(0.76, 0.52, -0.38).normalize(),
        elbowPoleR: new THREE.Vector3(-0.92, 0.22, -0.32).normalize(),
        kneePoleL: new THREE.Vector3(0.24, -0.05, 0.97).normalize(),
        kneePoleR: new THREE.Vector3(0.92, -0.16, -0.35).normalize(),
        footForwardL: new THREE.Vector3(-0.85, 0.15, -0.5).normalize(),
        footForwardR: new THREE.Vector3(0.9, 0.1, 0.42).normalize(),
        headForward: headFwd,
        handPostureL: 'flat',
        handPostureR: 'grip',
      };

      if (variant === 1) mirrorPoseAcrossX(pose);
      return finish(pose, 0.6 + 0.32 * melt, phaseIndex, {
        activeSide: variant === 1 ? 'L' : 'R',
        bandAnchor: new THREE.Vector3(variant === 1 ? 0.64 : -0.64, 0.035, 0.18),
      });
    }

    // =========================================================================
    // 7. ANKLE KNEE-TO-WALL DORSIFLEXION GLIDE (+ TALOCRURAL BAND JOINT MOB)
    // =========================================================================
    if (kind === 'mob_ankle_knee_to_wall_glide') {
      // Keep rear studioWall at its default rear z ~ -0.395 (never occluding the 3/4 camera!)
      const wall = eq.use('studioWall');
      wall.root.position.set(0, 0, 0);
      eq.floorMat.visible = true;

      // Athlete faces -Z toward rear wall; front leg drives knee 12cm forward over glued heel without touching hard wall
      const glide = d01;
      const pelvis = new THREE.Vector3(0, 0.53 - glide * 0.045, 0.28 - glide * 0.175);
      const ribcage = new THREE.Vector3(0, pelvis.y + 0.435, pelvis.z - 0.05 - glide * 0.035);
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_X, 0);
      const head = ribcage.clone().addScaledVector(spineDir, 0.2);

      // Hands apply active downward/forward overpressure atop front distal thigh
      const kneeLoadZ = -0.1 - glide * 0.12;
      const kneeLoadY = 0.56 - glide * 0.05;

      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.015),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handR: new THREE.Vector3(0.22, kneeLoadY, kneeLoadZ + 0.04),
        handL: new THREE.Vector3(0.11, kneeLoadY + 0.01, kneeLoadZ + 0.04),
        footR: new THREE.Vector3(0.18, 0.024, -0.11),
        footL: new THREE.Vector3(-0.18, 0.17, 0.62),
        elbowPoleR: new THREE.Vector3(0.65, -0.45, 0.61).normalize(),
        elbowPoleL: new THREE.Vector3(-0.65, -0.45, 0.61).normalize(),
        kneePoleR: new THREE.Vector3(0.04, 0.15, -0.988).normalize(),
        kneePoleL: new THREE.Vector3(-0.04, -0.98, -0.18).normalize(),
        footForwardR: new THREE.Vector3(0, 0, -1),
        footForwardL: new THREE.Vector3(0, -0.88, -0.47).normalize(),
        headForward: new THREE.Vector3(0.05, -0.34, -0.94).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: V_Y.clone(),
        handPalmNormalR: V_Y.clone(),
        handForwardL: new THREE.Vector3(0, -0.25, -0.97).normalize(),
        handForwardR: new THREE.Vector3(0, -0.25, -0.97).normalize(),
      };

      const frontSide: 'L' | 'R' = variant === 1 ? 'L' : 'R';
      if (variant === 1) mirrorPoseAcrossX(pose);

      if (equip === 'band_floor') {
        // Posteriorly anchored joint-mobilization band pulling anterior talocrural crease
        const band = eq.use('resistanceBand');
        const ankle = solveRig(pose)[frontSide].ankle;
        const anchor = new THREE.Vector3(ankle.x, 0.045, 0.68);
        positionBandBetween(band, [
          anchor,
          new THREE.Vector3(ankle.x + 0.05, ankle.y + 0.005, ankle.z - 0.014),
          new THREE.Vector3(ankle.x, ankle.y + 0.006, ankle.z - 0.048),
          new THREE.Vector3(ankle.x - 0.05, ankle.y + 0.005, ankle.z - 0.014),
          anchor,
        ]);
        return finish(pose, 0.55 + 0.42 * glide, phaseIndex, { skipDefaultEquip: true });
      }

      return finish(pose, 0.55 + 0.42 * glide);
    }

    // =========================================================================
    // 8. COSSACK ACTIVE PRY LATERAL SHIFT (LOW TUNNEL + PROUD UPRIGHT CHEST)
    // =========================================================================
    if (kind === 'mob_cossack_active_pry_shift') {
      eq.floorMat.visible = true;

      const dirSign = variant === 1 ? -1 : 1;
      const side = isHold
        ? dirSign * (0.88 + 0.04 * sin)
        : dirSign * cos * THREE.MathUtils.clamp(romClamped, 0.5, 1.05);

      // Stay low across the horizontal adductor tunnel (0.41m at sides, 0.46m at center pass)
      const pelvisX = side * 0.31;
      const pelvisY = 0.465 - 0.055 * (side * side);
      const lean = 0.16;
      const pose = makeStandingBase(pelvisY, lean, 0.5);
      pose.pelvis.set(pelvisX, pelvisY, -0.08);
      pose.ribcage.set(
        pelvisX * 0.96,
        pelvisY + 0.44 * Math.cos(lean),
        -0.08 + 0.44 * Math.sin(lean),
      );
      pose.head.set(pelvisX * 0.95, pelvisY + 0.64 * Math.cos(lean), -0.08 + 0.64 * Math.sin(lean));
      pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.024);

      // C1-smooth heel pivot into toes-up dorsiflexion on the straight trailing leg
      const rUp = smoothstep01((side - 0.04) / 0.82);
      const lUp = smoothstep01((-side - 0.04) / 0.82);

      pose.footL.set(0.5, 0.024 + lUp * 0.042, 0.04);
      pose.footR.set(-0.5, 0.024 + rUp * 0.042, 0.04);
      pose.footForwardL = new THREE.Vector3(
        0.38 * (1 - lUp * 0.6),
        lUp * 0.86,
        0.92 - lUp * 0.46,
      ).normalize();
      pose.footForwardR = new THREE.Vector3(
        -0.38 * (1 - rUp * 0.6),
        rUp * 0.86,
        0.92 - rUp * 0.46,
      ).normalize();
      pose.kneePoleL.set(0.58 * (1 - lUp * 0.7), 0.25 + lUp * 0.68, 0.77 - lUp * 0.45).normalize();
      pose.kneePoleR.set(-0.58 * (1 - rUp * 0.7), 0.25 + rUp * 0.68, 0.77 - rUp * 0.45).normalize();

      const handSpread = variant === 1 ? 0.16 : 0.08;
      const handZ = variant === 1 ? 0.44 : 0.31;
      pose.handL.set(pelvisX + handSpread, pose.ribcage.y - 0.05 + br * 0.3, handZ);
      pose.handR.set(pelvisX - handSpread, pose.ribcage.y - 0.05 + br * 0.3, handZ);
      pose.elbowPoleL.set(0.84, -0.35, 0.41).normalize();
      pose.elbowPoleR.set(-0.84, -0.35, 0.41).normalize();
      pose.handPostureL = 'fist';
      pose.handPostureR = 'fist';

      if (equip === 'band_floor') {
        clampPoseArms(pose);
        const band = eq.use('resistanceBand');
        for (const seg of band.segments) seg.visible = false;
        positionSegmentBetween(
          band.segments[0],
          new THREE.Vector3(pose.handL.x, 0.035, 0.78),
          pose.handL,
        );
        positionSegmentBetween(
          band.segments[1],
          new THREE.Vector3(pose.handR.x, 0.035, 0.78),
          pose.handR,
        );
        return finish(pose, 0.64 + 0.32 * Math.abs(side), isHold ? phaseIndex : swingPhase(t), {
          skipDefaultEquip: true,
        });
      }

      return finish(pose, 0.64 + 0.32 * Math.abs(side), isHold ? phaseIndex : swingPhase(t));
    }

    // =========================================================================
    // 9. REAR-WALL COUCH QUAD & HIP FLEXOR STRETCH + OVERHEAD IPSILATERAL REACH
    // =========================================================================
    if (kind === 'mob_couch_quad_hip_flexor') {
      const wall = eq.use('studioWall');
      wall.root.position.set(0, 0, 0);
      eq.floorMat.visible = true;

      // Tall posterior-pelvic-tilt glute squeeze + ipsilateral overhead & slight side-bend reach
      const reach = d01;
      const sideTilt = 0.065 * reach;
      const pelvis = new THREE.Vector3(0, 0.495 - 0.02 * reach, -0.08 + 0.055 * reach);
      const ribcage = new THREE.Vector3(sideTilt, pelvis.y + 0.44, pelvis.z + 0.01);
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_NX, 0);
      const head = ribcage.clone().addScaledVector(spineDir, 0.2);

      const armAng = -0.25 + reach * 1.88;
      const shY = ribcage.y - 0.022;
      const handR = new THREE.Vector3(
        -0.2 + reach * 0.14,
        shY + Math.sin(armAng) * 0.5,
        ribcage.z + 0.08 + Math.cos(armAng) * 0.44,
      );

      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.02 * reach),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.2, 0.56, 0.3),
        handR,
        footL: new THREE.Vector3(0.18, 0.024, 0.44),
        // Rear foot elevated cleanly against rear wall (z = -0.395) with zero hard-wall shoe clip
        footR: new THREE.Vector3(-0.15, 0.45, -0.275),
        elbowPoleL: new THREE.Vector3(0.65, -0.45, -0.61).normalize(),
        elbowPoleR: new THREE.Vector3(-0.78, -0.2, 0.59).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.28, 0.96).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.96, 0.28).normalize(),
        footForwardL: V_Z.clone(),
        footForwardR: new THREE.Vector3(0, 0.97, -0.24).normalize(),
        shoulderLiftR: reach * 0.032,
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: V_Y.clone(),
        handForwardL: V_Z.clone(),
      };

      if (variant === 1) mirrorPoseAcrossX(pose);
      return finish(pose, 0.65 + 0.32 * reach, phaseIndex, {
        activeSide: variant === 1 ? 'L' : 'R',
        bandAnchor: new THREE.Vector3(variant === 1 ? 0.36 : -0.36, 0.035, 0.58),
      });
    }

    // =========================================================================
    // 10. ACTIVE PIGEON HANDS-FREE HIP HINGE
    // =========================================================================
    if (kind === 'mob_active_pigeon_hands_free_hinge') {
      eq.floorMat.visible = true;

      const hinge = d01;
      const lean = 0.08 + hinge * 0.78;
      const pelvis = new THREE.Vector3(0, 0.205, -0.05);
      const ribcage = new THREE.Vector3(
        0,
        pelvis.y + 0.44 * Math.cos(lean),
        pelvis.z + 0.44 * Math.sin(lean),
      );
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_NX, 0);
      const spineMid = computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.024);
      const head = ribcage.clone().addScaledVector(spineDir, 0.2);

      // Variant 0: Prisoner hands wide beside temples (wide elbows = 0 head clip); Variant 1: wide chest guard
      const handL =
        variant === 1
          ? ribcage.clone().addScaledVector(torsoRight, -0.22).addScaledVector(torsoForward, 0.24)
          : head
              .clone()
              .addScaledVector(torsoRight, -0.18)
              .addScaledVector(spineDir, 0.01)
              .addScaledVector(torsoForward, -0.01);
      const handR =
        variant === 1
          ? ribcage.clone().addScaledVector(torsoRight, 0.22).addScaledVector(torsoForward, 0.24)
          : head
              .clone()
              .addScaledVector(torsoRight, 0.18)
              .addScaledVector(spineDir, 0.01)
              .addScaledVector(torsoForward, -0.01);

      const elbowPoleL =
        variant === 1
          ? new THREE.Vector3(0.88, -0.25, 0.4).normalize()
          : torsoRight
              .clone()
              .multiplyScalar(-0.94)
              .addScaledVector(torsoForward, 0.34)
              .normalize();
      const elbowPoleR =
        variant === 1
          ? new THREE.Vector3(-0.88, -0.25, 0.4).normalize()
          : torsoRight.clone().multiplyScalar(0.94).addScaledVector(torsoForward, 0.34).normalize();

      const pose: RigPose = {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL,
        handR,
        footL: new THREE.Vector3(-0.14, 0.08, 0.23),
        footR: new THREE.Vector3(-0.11, 0.145, -0.91),
        elbowPoleL,
        elbowPoleR,
        kneePoleL: new THREE.Vector3(0.76, 0.12, 0.64).normalize(),
        // Horizontal-lateral knee pole keeps extended rear leg flush above mat with 0 floor clip
        kneePoleR: new THREE.Vector3(-0.88, 0.12, 0.45).normalize(),
        footForwardL: new THREE.Vector3(-0.92, 0.1, 0.38).normalize(),
        footForwardR: new THREE.Vector3(0, -0.52, -0.85).normalize(),
        headForward: torsoForward.clone().addScaledVector(spineDir, 0.18).normalize(),
        handPostureL: variant === 1 ? 'fist' : 'flat',
        handPostureR: variant === 1 ? 'fist' : 'flat',
      };

      if (equip === 'band_floor') {
        clampPoseArms(pose);
        const band = eq.use('resistanceBand');
        for (const seg of band.segments) seg.visible = false;
        positionSegmentBetween(band.segments[0], new THREE.Vector3(0.24, 0.035, 0.82), pose.handL);
        positionSegmentBetween(band.segments[1], new THREE.Vector3(-0.24, 0.035, 0.82), pose.handR);
        return finish(pose, 0.62 + 0.35 * hinge, phaseIndex, { skipDefaultEquip: true });
      }

      return finish(pose, 0.62 + 0.35 * hinge);
    }

    // =========================================================================
    // 11. STANDING CONTROLLED ARTICULAR HIP CARs (3D MAXIMAL CIRCLE)
    // =========================================================================
    if (kind === 'mob_standing_hip_cars_controlled') {
      eq.floorMat.visible = true;

      const carT = isHold ? 0.44 + 0.015 * sin : t;
      const carRad = carT * Math.PI * 2;
      const c1 = Math.cos(carRad);
      const s1 = Math.sin(carRad);
      const c2 = Math.cos(carRad * 2);

      const pose = makeStandingBase(0.88, 0.01, 0.11);
      pose.pelvis.x = 0.04;
      pose.ribcage.x = 0.04;
      pose.head.x = 0.04;
      pose.footL.set(0.1, 0.004, 0.02);
      pose.kneePoleL.set(0.16, 0.14, 0.98).normalize();

      // 4-phase 3D Hip CARs: Neutral (0) -> Chest Flexion (0.25) -> Lateral Abduction (0.5) -> Hurdle IR Extension (0.75)
      const scale = THREE.MathUtils.clamp(romClamped, 0.5, 1.08);
      const fx = -0.15 + fourier4(c1, s1, c2, 0, 0.01, -0.33, -0.23) * scale;
      const fy = 0.055 + fourier4(c1, s1, c2, 0, 0.42, 0.41, 0.37) * scale;
      const fz = fourier4(c1, s1, c2, 0.04, 0.25, 0.02, -0.35) * scale;
      pose.footR.set(fx, Math.max(0.045, fy), fz);

      const kx = fourier4(c1, s1, c2, -0.18, -0.14, -0.94, -0.62);
      const ky = fourier4(c1, s1, c2, 0.25, 0.82, 0.28, -0.46);
      const kz = fourier4(c1, s1, c2, 0.95, 0.55, 0.18, -0.63);
      pose.kneePoleR.set(kx, ky, kz).normalize();

      const tfx = fourier4(c1, s1, c2, -0.1, -0.08, -0.82, 0.38);
      const tfy = fourier4(c1, s1, c2, 0, -0.2, -0.18, 0.28);
      const tfz = fourier4(c1, s1, c2, 0.99, 0.97, 0.54, -0.88);
      pose.footForwardR = new THREE.Vector3(tfx, tfy, tfz).normalize();

      // Irradiated full-body tension fists held wide & clear of working hip
      pose.handL.set(0.36, 1.12 + br * 0.2, 0.18);
      pose.handR.set(-0.36, 1.12 + br * 0.2, 0.18);
      pose.elbowPoleL.set(0.86, -0.44, -0.25).normalize();
      pose.elbowPoleR.set(-0.86, -0.44, -0.25).normalize();
      pose.handPostureL = 'fist';
      pose.handPostureR = 'fist';

      if (variant === 1) mirrorPoseAcrossX(pose);
      const outPh: 0 | 1 | 2 | 3 = carT < 0.25 ? 0 : carT < 0.5 ? 1 : carT < 0.75 ? 2 : 3;
      return finish(pose, 0.72 + 0.2 * (0.5 - 0.5 * c1), isHold ? phaseIndex : outPh, {
        // Keep optional floor band on stance-leg side so abducted CARs leg stays 100% unobstructed
        activeSide: variant === 1 ? 'R' : 'L',
      });
    }

    // =========================================================================
    // 12. STANDING GLENOHUMERAL SHOULDER CARs (OFF-HAND >= 17CM CLEAR OF CHEST)
    // =========================================================================
    if (kind === 'mob_standing_shoulder_cars_controlled') {
      eq.floorMat.visible = true;

      const carT = isHold ? 0.38 + 0.015 * sin : t;
      const carRad = carT * Math.PI * 2;
      const c1 = Math.cos(carRad);
      const s1 = Math.sin(carRad);
      const c2 = Math.cos(carRad * 2);

      const pose = makeStandingBase(0.88, 0, 0.17);
      pose.footL.set(0.17, 0.004, 0.02);
      pose.footR.set(-0.17, 0.004, 0.02);

      // Off-hand (L) monitors sternum stiffness at z = 0.27 (17cm clear of chest front z = 0.10 -> 0 forearm/chest clip!)
      pose.handL.set(0.06, 1.24, 0.27);
      pose.elbowPoleL.set(0.86, -0.34, 0.38).normalize();
      pose.handPostureL = 'flat';
      pose.handPalmNormalL = new THREE.Vector3(0, 0, -1);
      pose.handForwardL = V_NX.clone();

      // Working straight arm (R) traces maximal flexion -> overhead -> axial IR -> behind-hip extension circle
      const dx = fourier4(c1, s1, c2, -0.1, -0.18, -0.54, -0.3);
      const dy = fourier4(c1, s1, c2, -0.88, 0.96, 0.14, -0.86);
      const dz = fourier4(c1, s1, c2, 0.46, 0.22, -0.83, -0.41);
      const armDir = new THREE.Vector3(dx, dy, dz).normalize();

      pose.shoulderLiftR = Math.max(0, armDir.y) * 0.036;
      aimArm(pose, 'R', armDir, armDir);
      pose.elbowPoleR.set(-0.92, -0.25, -0.3).normalize();

      // Visible axial internal/external rotation of open palm throughout the CARs cone
      const axialRot = 0.5 - 0.5 * c1;
      pose.handPostureR = 'flat';
      pose.handPalmNormalR = new THREE.Vector3(
        THREE.MathUtils.lerp(0.95, -0.85, axialRot),
        0.1,
        THREE.MathUtils.lerp(0.25, -0.52, axialRot),
      ).normalize();

      if (variant === 1) mirrorPoseAcrossX(pose);
      const outPh: 0 | 1 | 2 | 3 = carT < 0.25 ? 0 : carT < 0.5 ? 1 : carT < 0.75 ? 2 : 3;
      return finish(pose, 0.68 + 0.25 * axialRot, isHold ? phaseIndex : outPh, {
        activeSide: variant === 1 ? 'L' : 'R',
      });
    }

    // =========================================================================
    // 13. QUADRUPED 360° WRIST ROCK CIRCLES
    // =========================================================================
    if (kind === 'mob_wrist_quadruped_rock_circles') {
      eq.floorMat.visible = true;

      const pose = makeQuadrupedPose(0);
      const radX = 0.095 * romClamped;
      const radZ = 0.115 * romClamped;
      const ox = isHold ? 0.045 + 0.015 * cos : sin * radX;
      const oz = isHold ? 0.095 + 0.015 * sin : -cos * radZ;

      const dropY = 0.018 * ((ox * ox) / 0.01 + (oz * oz) / 0.014);
      pose.pelvis.set(ox * 0.58, 0.51 - dropY * 0.4, -0.23 + oz * 0.78);
      pose.ribcage.set(ox, 0.525 - dropY, 0.21 + oz);
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pose.pelvis,
        pose.ribcage,
        V_NX,
        0,
      );
      pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, torsoForward, -0.012);
      pose.head.copy(pose.ribcage).addScaledVector(spineDir, 0.2);
      pose.torsoForward = torsoForward;
      pose.torsoRight = torsoRight;

      // Palms stay glued stationary on mat while shoulders orbit 360° over wrists
      pose.handL.set(0.2, 0.032, 0.24);
      pose.handR.set(-0.2, 0.032, 0.24);
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = V_Y.clone();
      pose.handPalmNormalR = V_Y.clone();
      if (variant === 1) {
        // Externally rotated palms loading deep wrist flexor & radial/ulnar ranges
        pose.handForwardL = new THREE.Vector3(0.85, 0, -0.52).normalize();
        pose.handForwardR = new THREE.Vector3(-0.85, 0, -0.52).normalize();
      } else {
        pose.handForwardL = V_Z.clone();
        pose.handForwardR = V_Z.clone();
      }

      pose.footL.set(0.14, 0.155, -0.66);
      pose.footR.set(-0.14, 0.155, -0.66);
      pose.footForwardL = new THREE.Vector3(0, -0.86, 0.51).normalize();
      pose.footForwardR = new THREE.Vector3(0, -0.86, 0.51).normalize();
      pose.elbowPoleL.set(0.35, 0.15, -0.92).normalize();
      pose.elbowPoleR.set(-0.35, 0.15, -0.92).normalize();

      const outPh: 0 | 1 | 2 | 3 = t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3;
      return finish(pose, 0.58 + 0.32 * wave, isHold ? phaseIndex : outPh);
    }

    // =========================================================================
    // 14. FASCIAL SPIRAL-LINE WINDMILL DIAGONAL REACH
    // =========================================================================
    if (kind === 'mob_fascial_spiral_windmill_reach') {
      eq.floorMat.visible = true;

      // u = 0: coiled cross-body opposite-ankle reach; u = 1: expansive diagonal spiral backbend/side-bend
      const u = d01;
      const pelvis = new THREE.Vector3(
        THREE.MathUtils.lerp(0.08, -0.06, u),
        THREE.MathUtils.lerp(0.76, 0.87, u),
        THREE.MathUtils.lerp(-0.1, 0.04, u),
      );
      const lean = THREE.MathUtils.lerp(1.12, -0.22, u);
      const sideBendX = THREE.MathUtils.lerp(-0.04, -0.14, u);
      const ribcage = new THREE.Vector3(
        pelvis.x + sideBendX,
        pelvis.y + 0.44 * Math.cos(lean),
        pelvis.z + 0.44 * Math.sin(lean),
      );
      const twist = THREE.MathUtils.lerp(-0.82, 0.58, u);
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        V_NX,
        twist,
      );
      const spineMid = computeCurvedSpineMid(
        pelvis,
        ribcage,
        torsoForward,
        THREE.MathUtils.lerp(-0.02, 0.045, u),
      );
      const head = ribcage.clone().addScaledVector(spineDir, 0.2);

      // Wide sweeping arc clears thighs, chest, and head throughout the diagonal rebound
      const arcFront = Math.sin(u * Math.PI) * 0.28;
      const arcOut = Math.sin(u * Math.PI) * 0.2;
      const handL = new THREE.Vector3(
        THREE.MathUtils.lerp(-0.24, 0.24, u) + arcOut,
        THREE.MathUtils.lerp(0.24, 1.76, u),
        THREE.MathUtils.lerp(0.24, -0.06, u) + arcFront,
      );
      const handR = new THREE.Vector3(
        THREE.MathUtils.lerp(-0.42, -0.34, u),
        THREE.MathUtils.lerp(0.84, 0.88, u),
        THREE.MathUtils.lerp(-0.22, 0.14, u),
      );

      const headFwd = buildOrthoTorsoFrame(pelvis, ribcage, V_NX, twist * 0.9).torsoForward;

      const pose: RigPose = {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL,
        handR,
        footL: new THREE.Vector3(0.42, 0.004, 0.04),
        footR: new THREE.Vector3(-0.42, 0.004, 0.04),
        elbowPoleL: new THREE.Vector3(0.82, -0.25, 0.51).normalize(),
        elbowPoleR: new THREE.Vector3(-0.84, -0.28, -0.46).normalize(),
        kneePoleL: new THREE.Vector3(0.32, 0.16, 0.93).normalize(),
        kneePoleR: new THREE.Vector3(-0.36, 0.2, 0.91).normalize(),
        footForwardL: new THREE.Vector3(0.28, 0, 0.96).normalize(),
        footForwardR: new THREE.Vector3(-0.28, 0, 0.96).normalize(),
        headForward: headFwd,
        shoulderLiftL: u * 0.034,
        handPostureL: 'flat',
        handPostureR: 'neutral',
      };

      if (variant === 1) mirrorPoseAcrossX(pose);
      return finish(pose, 0.52 + 0.44 * u, phaseIndex, {
        activeSide: variant === 1 ? 'R' : 'L',
      });
    }

    // =========================================================================
    // 15. FASCIAL ELASTIC FOREFOOT ACHILLES POGO HOPS
    // =========================================================================
    if (kind === 'mob_fascial_elastic_pogo_hops') {
      eq.floorMat.visible = true;

      const lateralX = variant === 1 && !isHold ? 0.11 * sin : 0;
      const pelvisY = isHold
        ? 0.91 + 0.015 * sin
        : fourier4(cos, sin, cos2, 0.845, 0.965, 1.055, 0.965);
      const footY = isHold
        ? 0.042 + 0.006 * sin
        : fourier4(cos, sin, cos2, 0.024, 0.088, 0.155, 0.088);
      // Crisp ankle plantarflexion at liftoff/apex while knees remain spring-stiff
      const ankleSnap = isHold ? 0.22 : fourier4(cos, sin, cos2, -0.1, -0.42, -0.26, -0.18);

      const pose = makeStandingBase(pelvisY, 0.03, 0.13);
      pose.pelvis.x = lateralX;
      pose.ribcage.x = lateralX * 0.92;
      pose.head.x = lateralX * 0.88;

      pose.footL.set(lateralX + 0.13, Math.max(0.022, footY), 0.02);
      pose.footR.set(lateralX - 0.13, Math.max(0.022, footY), 0.02);
      pose.footForwardL = new THREE.Vector3(0.06, ankleSnap, 0.96).normalize();
      pose.footForwardR = new THREE.Vector3(-0.06, ankleSnap, 0.96).normalize();
      pose.kneePoleL.set(0.12, 0.12, 0.98).normalize();
      pose.kneePoleR.set(-0.12, 0.12, 0.98).normalize();

      // Relaxed athletic shoulders with soft elastic bent-elbow counter-rhythm
      const armBounce = isHold ? br : -0.03 * cos;
      pose.handL.set(lateralX + 0.26, pose.ribcage.y - 0.22 + armBounce, 0.18);
      pose.handR.set(lateralX - 0.26, pose.ribcage.y - 0.22 + armBounce, 0.18);
      pose.elbowPoleL.set(0.76, -0.42, -0.5).normalize();
      pose.elbowPoleR.set(-0.76, -0.42, -0.5).normalize();
      pose.shoulderLiftL = -0.012;
      pose.shoulderLiftR = -0.012;

      return finish(pose, isHold ? 0.65 : 0.55 + 0.4 * (1 - wave));
    }

    // =========================================================================
    // 16. FOAM ROLLER THORACIC FULCRUM EXTENSION (WIDE ELBOWS = 0 HEAD CLIP)
    // =========================================================================
    if (kind === 'mob_foam_roller_thoracic_fulcrum') {
      eq.floorMat.visible = true;
      const roller = eq.use('foamRoller');
      const segShiftZ = variant === 1 ? 0.035 * sin : 0;
      // Roller radius = 0.075m resting on floorMat (top surface y = 0.173m) under mid-thoracic spine
      roller.root.position.set(0, 0.098, -0.18 + segShiftZ);

      const ext = d01;
      const pelvis = new THREE.Vector3(0, 0.126, 0.2 + segShiftZ * 0.4);
      const ribcage = new THREE.Vector3(
        0,
        THREE.MathUtils.lerp(0.305, 0.266, ext),
        THREE.MathUtils.lerp(-0.21, -0.24, ext) + segShiftZ * 0.4,
      );
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_NX, 0);
      const spineMid = new THREE.Vector3(
        0,
        THREE.MathUtils.lerp(0.215, 0.252, ext),
        -0.01 + segShiftZ * 0.4,
      );
      const upperDir = new THREE.Vector3().subVectors(ribcage, spineMid).normalize();
      const head = ribcage
        .clone()
        .addScaledVector(upperDir, 0.19)
        .add(new THREE.Vector3(0, -0.045 * ext, -0.015 * ext));

      const pose: RigPose = {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        // Hands cradle wide beside temples (|x| = 0.18) with wide lateral butterfly elbows (0 head clip!)
        handL: new THREE.Vector3(0.18, head.y + 0.015, head.z + 0.02),
        handR: new THREE.Vector3(-0.18, head.y + 0.015, head.z + 0.02),
        // Supine hook-lying feet >= 0.06 so solved ankle.y never dips below 0
        footL: new THREE.Vector3(0.17, 0.062, 0.68),
        footR: new THREE.Vector3(-0.17, 0.062, 0.68),
        elbowPoleL: new THREE.Vector3(0.95, 0.24, 0.18).normalize(),
        elbowPoleR: new THREE.Vector3(-0.95, 0.24, 0.18).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.92, 0.38).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.92, 0.38).normalize(),
        footForwardL: V_Z.clone(),
        footForwardR: V_Z.clone(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      };

      return finish(pose, 0.52 + 0.42 * ext);
    }

    // =========================================================================
    // 17. FOAM ROLLER IT-BAND / TFL / GLUTE-MEDIUS FOREARM SIDE-PLANK GLIDE
    // =========================================================================
    if (kind === 'mob_foam_roller_it_tfl_glute_glide') {
      eq.floorMat.visible = true;
      const roller = eq.use('foamRoller');

      // 14cm relative back-and-forth glide across outer hip / TFL / glute-medius
      const glide = isHold ? 0.04 + 0.015 * sin : 0.07 * sin * romClamped;
      roller.root.position.set(0, 0.098, 0.1 - glide * 0.25);

      const zP = 0.06 + glide * 0.75;
      // Calibrated pelvis height (0.362m) puts outer hip/thigh ball flush at y = 0.182m; ribcage 0.52m keeps planted forearm above mat clip limit
      const pelvis = new THREE.Vector3(0, 0.362, zP);
      const ribcage = new THREE.Vector3(0, 0.52, zP - 0.42);
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_Y, 0);
      const head = ribcage.clone().addScaledVector(spineDir, 0.2);

      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        // Bottom forearm props torso up cleanly on mat; top hand braces on mat in front of chest to offload IT/TFL pressure
        handL: new THREE.Vector3(0.25, 0.082, zP - 0.41),
        handR: new THREE.Vector3(0.28, 0.085, zP - 0.18),
        // Bottom leg hovers long off roller; top foot steps over in front on mat to drive the 14cm roll
        footL: new THREE.Vector3(0.02, 0.185, zP + 0.79),
        footR: new THREE.Vector3(0.28, 0.068, 0.24),
        elbowPoleL: new THREE.Vector3(-0.15, -0.96, -0.22).normalize(),
        elbowPoleR: new THREE.Vector3(-0.22, 0.92, -0.32).normalize(),
        kneePoleL: new THREE.Vector3(0.96, 0.12, 0.25).normalize(),
        kneePoleR: new THREE.Vector3(0.52, 0.84, -0.15).normalize(),
        footForwardL: new THREE.Vector3(0.96, 0.1, 0.25).normalize(),
        footForwardR: new THREE.Vector3(0.85, 0, 0.52).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handForwardL: V_X.clone(),
        handForwardR: V_X.clone(),
        handPalmNormalL: V_Y.clone(),
        handPalmNormalR: V_Y.clone(),
      };

      if (variant === 1) mirrorPoseAcrossX(pose);
      return finish(pose, 0.66 + 0.24 * Math.abs(sin), isHold ? phaseIndex : swingPhase(t), {
        activeSide: variant === 1 ? 'L' : 'R',
        bandAnchor: new THREE.Vector3(variant === 1 ? -0.64 : 0.64, 0.035, zP - 0.18),
      });
    }

    // =========================================================================
    // 18. LACROSSE BALL PLANTAR FOOT ARCH MYOFASCIAL ROLL
    // =========================================================================
    if (kind === 'mob_lacrosse_plantar_foot_roll') {
      const ball = eq.use('lacrosseBall');
      const sideSign = variant === 1 ? -1 : 1;
      // Lacrosse sphere (radius 0.033m, center y = 0.033m -> top y = 0.066m) stays anchored at z = 0.22
      ball.root.position.set(sideSign * 0.15, 0, 0.22);

      // Deliberate 10cm heel-to-metatarsal plantar arch glide directly atop the ball without shoe clipping
      const archRoll = isHold ? 0.155 + 0.012 * sin : 0.155 + 0.05 * sin * romClamped;
      const pose = makeStandingBase(0.875, 0.05, 0.15);
      pose.pelvis.x = 0.03;
      pose.ribcage.x = 0.03;
      pose.head.x = 0.03;

      pose.footR.set(-0.15, 0.004, -0.02);
      pose.footL.set(0.15, 0.065, archRoll);
      pose.footForwardL = V_Z.clone();
      pose.footForwardR = new THREE.Vector3(-0.08, 0, 1).normalize();
      pose.kneePoleL.set(0.12, 0.25, 0.96).normalize();
      pose.kneePoleR.set(-0.12, 0.12, 0.98).normalize();
      pose.headForward = new THREE.Vector3(0.08, -0.36, 0.93).normalize();

      // Hands relaxed on outer hips clear of pelvis
      pose.handL.set(0.25, 0.95 + br * 0.2, 0.06);
      pose.handR.set(-0.21, 0.95 + br * 0.2, 0.06);
      pose.elbowPoleL.set(0.94, -0.15, -0.3).normalize();
      pose.elbowPoleR.set(-0.94, -0.15, -0.3).normalize();

      if (variant === 1) mirrorPoseAcrossX(pose);
      return finish(pose, 0.55 + 0.25 * wave, isHold ? phaseIndex : swingPhase(t));
    }

    // =========================================================================
    // 19. LACROSSE BALL POSTERIOR CUFF / SCAPULA PIN & OVERHEAD ARM SWEEP
    // =========================================================================
    if (kind === 'mob_lacrosse_posterior_cuff_wall') {
      const wall = eq.use('studioWall');
      wall.root.position.set(0, 0, 0);
      const ball = eq.use('lacrosseBall');

      const sideSign = variant === 1 ? 1 : -1;
      const microRollY = 0.022 * sin;
      // Pin 6.6cm lacrosse ball flush against rear wall (z = -0.395 -> ball center z = -0.362, front = -0.329)
      ball.root.position.set(sideSign * 0.165, 1.24 + microRollY * 0.5 - 0.033, -0.362);

      // Stand backed near wall so posterior shoulder compresses ball while torso stays >= 5cm clear of hard wall
      const pose = makeStandingBase(0.855 + microRollY, 0, 0.17);
      pose.pelvis.set(0, 0.855 + microRollY, -0.215);
      pose.ribcage.set(0, 1.295 + microRollY, -0.242);
      pose.head.set(0, 1.495 + microRollY, -0.232);
      pose.footL.set(0.17, 0.004, -0.05);
      pose.footR.set(-0.17, 0.004, -0.05);

      // Off-hand rests on hip; working arm sweeps smoothly across front of chest and up into overhead flexion
      pose.handL.set(0.25, 0.94 + microRollY, -0.1);
      pose.elbowPoleL.set(0.92, -0.18, -0.35).normalize();

      const u = d01;
      const midArcZ = Math.sin(u * Math.PI) * 0.28;
      pose.handR.set(
        THREE.MathUtils.lerp(0.08, -0.24, u),
        1.14 + microRollY + u * 0.62,
        THREE.MathUtils.lerp(0.06, -0.16, u) + midArcZ,
      );
      pose.elbowPoleR.set(-0.84, -0.36, 0.4).normalize();
      pose.shoulderLiftR = u * 0.032;
      pose.handPostureR = 'flat';

      if (variant === 1) mirrorPoseAcrossX(pose);
      return finish(pose, 0.6 + 0.35 * u, phaseIndex, {
        activeSide: variant === 1 ? 'L' : 'R',
        bandAnchor: new THREE.Vector3(variant === 1 ? 0.36 : -0.36, 0.035, 0.52),
      });
    }

    // =========================================================================
    // 20. DYNAMIC INCHWORM WALKOUT TO UPWARD-DOG CHEST OPENER & HIGH PIKE
    // =========================================================================
    eq.floorMat.visible = true;

    // Angular spine-pitch spline prevents Cartesian midpoint whipsaw & guarantees uniform <0.05m frame deltas
    const spT = isHold ? 0.5 + 0.012 * sin : t;

    const pelY = periodicSpline(spT, [0.86, 0.84, 0.76, 0.52, 0.24, 0.77, 0.81, 0.84]);
    const pelZ = periodicSpline(spT, [-0.64, -0.68, -0.58, -0.18, 0.04, -0.32, -0.62, -0.66]);
    const lean = periodicSpline(spT, [0.06, 1.18, 2.14, 1.44, 0.74, 2.16, 2.04, 1.06]);
    const spineArch = periodicSpline(
      spT,
      [0.015, -0.025, -0.03, 0.01, 0.055, 0.015, -0.025, -0.02],
    );

    const pelvis = new THREE.Vector3(0, pelY, pelZ);
    const ribcage = new THREE.Vector3(
      0,
      pelY + 0.44 * Math.cos(lean),
      pelZ + 0.44 * Math.sin(lean),
    );
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_NX, 0);
    const spineMid = computeCurvedSpineMid(pelvis, ribcage, torsoForward, spineArch);
    const upperDir = new THREE.Vector3().subVectors(ribcage, spineMid).normalize();
    const head = ribcage.clone().addScaledVector(upperDir, 0.2);

    const cobraLift = periodicSpline(spT, [0, 0, 0, 0.1, 0.42, -0.08, 0, 0]);
    const headForward = torsoForward.clone().addScaledVector(upperDir, cobraLift).normalize();

    const baseHandY = periodicSpline(spT, [0.78, 0.38, 0.036, 0.035, 0.035, 0.035, 0.042, 0.42]);
    const baseHandZ = periodicSpline(spT, [-0.52, -0.4, -0.18, 0.27, 0.29, 0.22, -0.2, -0.42]);
    const walkGate = periodicSpline(spT, [0, 0.2, 0.9, 0.3, 0, 0.2, 0.9, 0.2]);
    const stepAlt = isHold ? 0 : Math.sin(spT * Math.PI * 6) * 0.026 * Math.max(0, walkGate);

    const footY = periodicSpline(spT, [0.024, 0.024, 0.055, 0.135, 0.145, 0.045, 0.028, 0.024]);
    const footZ = periodicSpline(spT, [-0.66, -0.67, -0.7, -0.77, -0.78, -0.71, -0.68, -0.67]);
    const heelLift = THREE.MathUtils.clamp((footY - 0.024) / 0.12, 0, 1);
    const footFwd = new THREE.Vector3(0, -0.82 * heelLift, 1 - 0.36 * heelLift).normalize();

    const onFloor01 = THREE.MathUtils.clamp((0.25 - baseHandY) / 0.2, 0, 1);
    const handPitch = onFloor01 * (Math.PI * 0.5);
    const handFwd = new THREE.Vector3(0, -Math.cos(handPitch), Math.sin(handPitch)).normalize();
    const handNorm = new THREE.Vector3(0, Math.sin(handPitch), Math.cos(handPitch)).normalize();

    const handSpan = variant === 1 ? 0.24 : 0.21;
    const pose: RigPose = {
      pelvis,
      spineMid,
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(
        handSpan,
        Math.max(0.034, baseHandY + Math.max(0, stepAlt)),
        baseHandZ + stepAlt,
      ),
      handR: new THREE.Vector3(
        -handSpan,
        Math.max(0.034, baseHandY + Math.max(0, -stepAlt)),
        baseHandZ - stepAlt,
      ),
      footL: new THREE.Vector3(0.16, footY, footZ),
      footR: new THREE.Vector3(-0.16, footY, footZ),
      elbowPoleL: new THREE.Vector3(0.85, 0.12, -0.51).normalize(),
      elbowPoleR: new THREE.Vector3(-0.85, 0.12, -0.51).normalize(),
      kneePoleL: new THREE.Vector3(0.08, 0.05, 0.99).normalize(),
      kneePoleR: new THREE.Vector3(-0.08, 0.05, 0.99).normalize(),
      footForwardL: footFwd,
      footForwardR: footFwd.clone(),
      headForward,
      handPostureL: 'flat',
      handPostureR: 'flat',
      handForwardL: handFwd,
      handForwardR: handFwd.clone(),
      handPalmNormalL: handNorm,
      handPalmNormalR: handNorm.clone(),
    };

    const outPh: 0 | 1 | 2 | 3 = spT < 0.35 ? 0 : spT < 0.58 ? 1 : spT < 0.78 ? 2 : 3;
    return finish(pose, 0.55 + 0.4 * Math.max(0, cobraLift * 2), isHold ? phaseIndex : outPh);
  };
}
