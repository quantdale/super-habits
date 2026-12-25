import * as THREE from 'three';
import {
  computeCurvedSpineMid,
  makeSeatedBase,
  makeStandingBase,
  positionBandBetween,
  positionRingsAt,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  clampPoseArms,
  makeStraightPlankPose,
  mountHeldEquipment,
  type HeldEquipKind,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

export type PilatesSuspensionKind =
  // Pilates Props & Band-Simulated Reformer (9)
  | 'pilates_ring_chest_press'
  | 'pilates_ring_thigh_squeeze'
  | 'pilates_reformer_footwork'
  | 'pilates_reformer_straps_arms'
  | 'pilates_reformer_rowing'
  | 'pilates_reformer_long_box_pull'
  | 'pilates_spine_arc_swan'
  | 'pilates_roller_supine_march'
  | 'pilates_side_lying_clam_series'
  // Suspension Strap (TRX / Rings) Complete System (9)
  | 'trx_chest_press'
  | 'trx_clock_fly'
  | 'trx_ytw_row'
  | 'trx_power_pull'
  | 'trx_atomic_pike'
  | 'trx_sprinter_start'
  | 'trx_crossing_balance_lunge'
  | 'trx_hamstring_runner'
  | 'trx_side_plank_dip'
  // Floor Sliders & Swiss Ball Systems (8)
  | 'slider_body_saw'
  | 'slider_reverse_lunge'
  | 'slider_lateral_lunge'
  | 'slider_mountain_climber'
  | 'ball_stir_the_pot'
  | 'ball_hamstring_curl'
  | 'ball_jackknife_pike'
  | 'ball_wall_squat';

export type PilatesSuspensionSpec = {
  kind: PilatesSuspensionKind;
  equip?: HeldEquipKind;
  rom?: number;
  isHold?: boolean;
  variant?: number;
};

const UP = new THREE.Vector3(0, 1, 0);
const FWD_Z = new THREE.Vector3(0, 0, 1);

/**
 * Builds an orthonormal torso frame `(torsoForward, torsoRight)` strictly perpendicular to
 * `spineDir = normalize(ribcage - pelvis)` and rotated by `twistRad` around `spineDir`.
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

export function createPilatesSuspensionEvaluator(spec: PilatesSuspensionSpec): ExerciseEvaluator {
  const { kind, equip = 'none', rom = 1, isHold = false, variant = 0 } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const t = ((cycle01 % 1) + 1) % 1;
    const rad = t * Math.PI * 2;
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);
    const wave = 0.5 - 0.5 * cos;
    const pulse2 = 0.5 - 0.5 * Math.cos(rad * 2);
    const d = (isHold ? 0.82 + sin * 0.04 : depth) * rom;
    const drive = (isHold ? 0.82 + sin * 0.04 : 1 - depth) * rom;
    const br = sin * 0.012;

    // =======================================================================
    // 1. PILATES PROPS & BAND-SIMULATED REFORMER (9)
    // =======================================================================

    if (kind === 'pilates_ring_chest_press') {
      let pose: RigPose;
      if (variant === 1) {
        eq.flatBench.visible = true;
        pose = makeSeatedBase(0.56, 0.14, 0.02, 0.66, 0.24);
      } else {
        eq.floorMat.visible = true;
        pose = makeStandingBase(0.88 + br * 0.4, 0.02, 0.11);
        // Classical Pilates V-stance turnout
        pose.footForwardL = new THREE.Vector3(0.38, 0, 0.92).normalize();
        pose.footForwardR = new THREE.Vector3(-0.38, 0, 0.92).normalize();
      }
      // Pulsing hands inward around a ~36cm Pilates magic circle well clear of chest
      const squeeze = d * 0.055 + pulse2 * 0.018 * rom;
      const ringHalfW = 0.19 - squeeze;
      const handY = pose.ribcage.y - 0.04 + br;
      const handZ = pose.ribcage.z + 0.36;
      pose.handL.set(ringHalfW, handY, handZ);
      pose.handR.set(-ringHalfW, handY, handZ);
      pose.elbowPoleL.set(0.88, -0.22, 0.42).normalize();
      pose.elbowPoleR.set(-0.88, -0.22, 0.42).normalize();
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = new THREE.Vector3(-1, 0, 0);
      pose.handPalmNormalR = new THREE.Vector3(1, 0, 0);
      pose.handForwardL = FWD_Z.clone();
      pose.handForwardR = FWD_Z.clone();
      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
      return { pose, phaseIndex, contraction01: 0.6 + d * 0.35, cycle01 };
    }

    if (kind === 'pilates_ring_thigh_squeeze') {
      eq.floorMat.visible = true;
      const bridgeLift = variant === 1 ? 0.02 * d : 0.17 + 0.05 * d;
      const pelY = 0.125 + bridgeLift;
      const pelvis = new THREE.Vector3(0, pelY, 0.1);
      const ribcage = new THREE.Vector3(0, 0.135 + bridgeLift * 0.32, -0.34);
      const head = new THREE.Vector3(0, 0.165, -0.54);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      const squeeze = d * 0.13 + pulse2 * 0.035 * rom;
      const kx = Math.max(0.08, 0.24 - squeeze);
      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.01 * bridgeLift),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.3, 0.042, 0.04),
        handR: new THREE.Vector3(-0.3, 0.042, 0.04),
        footL: new THREE.Vector3(0.16, 0.028, 0.64),
        footR: new THREE.Vector3(-0.16, 0.028, 0.64),
        elbowPoleL: new THREE.Vector3(0.84, 0.18, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.84, 0.18, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(kx, 0.93, 0.32).normalize(),
        kneePoleR: new THREE.Vector3(-kx, 0.93, 0.32).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
      };
      if (equip !== 'none') mountHeldEquipment(eq, pose, equip);
      return { pose, phaseIndex, contraction01: 0.55 + d * 0.4, cycle01 };
    }

    if (kind === 'pilates_reformer_footwork') {
      eq.floorMat.visible = true;
      const press = d; // 0 = 90 deg tabletop, 1 = 45 deg reformer footbar extension
      const curl = variant === 1 ? 0.09 : 0;
      const pelvis = new THREE.Vector3(0, 0.13, -0.06);
      const ribcage = new THREE.Vector3(0, 0.145 + curl, -0.5 + curl * 0.12);
      const head = new THREE.Vector3(0, 0.175 + curl * 1.45, -0.7 + curl * 0.18);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      const footY = THREE.MathUtils.lerp(0.43, 0.64, press);
      const footZ = THREE.MathUtils.lerp(0.32, 0.52, press);
      const footX = variant === 1 ? 0.15 : 0.125;
      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -curl * 0.2),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.28, 0.045, -0.14),
        handR: new THREE.Vector3(-0.28, 0.045, -0.14),
        footL: new THREE.Vector3(footX, footY, footZ),
        footR: new THREE.Vector3(-footX, footY, footZ),
        elbowPoleL: new THREE.Vector3(0.84, 0.18, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.84, 0.18, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(
          variant === 1 ? 0.26 : 0.1,
          0.92,
          -0.36 * (1 - press * 0.6),
        ).normalize(),
        kneePoleR: new THREE.Vector3(
          variant === 1 ? -0.26 : -0.1,
          0.92,
          -0.36 * (1 - press * 0.6),
        ).normalize(),
        footForwardL: new THREE.Vector3(variant === 1 ? 0.24 : 0, 0.76, 0.62).normalize(),
        footForwardR: new THREE.Vector3(variant === 1 ? -0.24 : 0, 0.76, 0.62).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
      };
      const band = eq.use('resistanceBand');
      positionBandBetween(band, [
        new THREE.Vector3(footX + 0.045, footY - 0.01, footZ + 0.11),
        new THREE.Vector3(0.32, 0.035, 0.98),
        new THREE.Vector3(-0.32, 0.035, 0.98),
        new THREE.Vector3(-footX - 0.045, footY - 0.01, footZ + 0.11),
      ]);
      return { pose, phaseIndex, contraction01: 0.45 + press * 0.5, cycle01 };
    }

    if (kind === 'pilates_reformer_straps_arms') {
      eq.floorMat.visible = true;
      const pull = d; // 0 = arms vertical/90 deg, 1 = swept down beside hips
      const curl = (variant === 1 ? 0.13 : 0.04) * pull;
      const pelvis = new THREE.Vector3(0, 0.13, 0.06);
      const ribcage = new THREE.Vector3(0, 0.145 + curl, -0.38 + curl * 0.16);
      const head = new THREE.Vector3(0, 0.175 + curl * 1.4, -0.58 + curl * 0.22);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      // Sweep straight arms along sagittal/circular arc from 90 deg above shoulders down to hip sides
      const armAng = 0.04 + pull * 1.32;
      const armR = 0.49;
      const wide = variant === 1 ? Math.sin(pull * Math.PI) * 0.11 : 0;
      const handX = 0.25 + wide;
      const handY = Math.max(0.18, ribcage.y + Math.cos(armAng) * armR);
      const handZ = ribcage.z + Math.sin(armAng) * armR;
      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -curl * 0.18),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(handX, handY, handZ),
        handR: new THREE.Vector3(-handX, handY, handZ),
        footL: new THREE.Vector3(0.14, 0.48, 0.38),
        footR: new THREE.Vector3(-0.14, 0.48, 0.38),
        elbowPoleL: new THREE.Vector3(0.32, -0.86, -0.38).normalize(),
        elbowPoleR: new THREE.Vector3(-0.32, -0.86, -0.38).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.9, -0.42).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.9, -0.42).normalize(),
        handPostureL: 'grip',
        handPostureR: 'grip',
      };
      clampPoseArms(pose);
      const band = eq.use('resistanceBand');
      const anchorX = variant === 1 ? 0.64 : 0.56;
      positionBandBetween(band, [
        pose.handL,
        new THREE.Vector3(anchorX, 0.18, -0.94),
        new THREE.Vector3(-anchorX, 0.18, -0.94),
        pose.handR,
      ]);
      return { pose, phaseIndex, contraction01: 0.4 + pull * 0.55, cycle01 };
    }

    if (kind === 'pilates_reformer_rowing') {
      eq.floorMat.visible = true;
      const pull = d;
      const lean = THREE.MathUtils.lerp(0.24, variant === 1 ? 0.02 : -0.18, pull);
      const pelvis = new THREE.Vector3(0, 0.135, -0.16);
      const ribcage = new THREE.Vector3(
        0,
        pelvis.y + 0.44 * Math.cos(lean),
        pelvis.z + 0.44 * Math.sin(lean),
      );
      const head = new THREE.Vector3(
        0,
        pelvis.y + 0.64 * Math.cos(lean),
        pelvis.z + 0.64 * Math.sin(lean),
      );
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      const handX = THREE.MathUtils.lerp(0.18, variant === 1 ? 0.4 : 0.28, pull);
      const handY = THREE.MathUtils.lerp(0.46, variant === 1 ? 0.62 : 0.52, pull);
      const handZ = THREE.MathUtils.lerp(0.38, -0.08, pull);
      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.015 * pull),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(handX, handY, handZ),
        handR: new THREE.Vector3(-handX, handY, handZ),
        footL: new THREE.Vector3(0.26, 0.065, 0.68),
        footR: new THREE.Vector3(-0.26, 0.065, 0.68),
        elbowPoleL: new THREE.Vector3(0.65, -0.25, -0.72).normalize(),
        elbowPoleR: new THREE.Vector3(-0.65, -0.25, -0.72).normalize(),
        kneePoleL: new THREE.Vector3(0.14, 0.98, 0.14).normalize(),
        kneePoleR: new THREE.Vector3(-0.14, 0.98, 0.14).normalize(),
        footForwardL: new THREE.Vector3(0.16, 0.88, 0.44).normalize(),
        footForwardR: new THREE.Vector3(-0.16, 0.88, 0.44).normalize(),
        handPostureL: 'grip',
        handPostureR: 'grip',
      };
      clampPoseArms(pose);
      const band = eq.use('resistanceBand');
      positionBandBetween(band, [
        pose.handL,
        new THREE.Vector3(0.16, 0.12, 0.94),
        new THREE.Vector3(-0.16, 0.12, 0.94),
        pose.handR,
      ]);
      return { pose, phaseIndex, contraction01: 0.4 + pull * 0.55, cycle01 };
    }

    if (kind === 'pilates_reformer_long_box_pull') {
      eq.flatBench.visible = true;
      const pull = d;
      // Prone on flatBench pad (top surface y = 0.44, z = -0.63..+0.59); pelvis near rear so straight legs extend clear
      const pelvis = new THREE.Vector3(0, 0.6, -0.34);
      const pitch = 0.04 + pull * 0.28;
      const ribcage = new THREE.Vector3(
        0,
        pelvis.y + Math.sin(pitch) * 0.44,
        pelvis.z + Math.cos(pitch) * 0.44,
      );
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      const spineMid = computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.012 + pull * 0.032);
      const upperDir = new THREE.Vector3().subVectors(ribcage, spineMid).normalize();
      const head = ribcage.clone().addScaledVector(upperDir, 0.2);

      // Arms sweep outside bench pad from low-forward up and back alongside hips (or wide T-straps on variant 1)
      const handX = THREE.MathUtils.lerp(0.28, variant === 1 ? 0.5 : 0.29, pull);
      const handY = THREE.MathUtils.lerp(0.42, 0.64 + pull * 0.06, pull);
      const handZ = THREE.MathUtils.lerp(0.44, variant === 1 ? 0.06 : -0.32, pull);
      const pose: RigPose = {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(handX, handY, handZ),
        handR: new THREE.Vector3(-handX, handY, handZ),
        footL: new THREE.Vector3(0.14, 0.66 + pull * 0.06, -1.16),
        footR: new THREE.Vector3(-0.14, 0.66 + pull * 0.06, -1.16),
        elbowPoleL: new THREE.Vector3(0.68, 0.48, -0.55).normalize(),
        elbowPoleR: new THREE.Vector3(-0.68, 0.48, -0.55).normalize(),
        kneePoleL: new THREE.Vector3(0.14, 0.98, 0.14).normalize(),
        kneePoleR: new THREE.Vector3(-0.14, 0.98, 0.14).normalize(),
        footForwardL: new THREE.Vector3(0, -0.82, -0.57).normalize(),
        footForwardR: new THREE.Vector3(0, -0.82, -0.57).normalize(),
        headForward: new THREE.Vector3(0, -0.78 + pull * 0.36, 0.62 + pull * 0.24).normalize(),
        handPostureL: 'grip',
        handPostureR: 'grip',
      };
      clampPoseArms(pose);
      const band = eq.use('resistanceBand');
      positionBandBetween(band, [
        pose.handL,
        new THREE.Vector3(0.32, 0.36, 0.96),
        new THREE.Vector3(-0.32, 0.36, 0.96),
        pose.handR,
      ]);
      return { pose, phaseIndex, contraction01: 0.45 + pull * 0.5, cycle01 };
    }

    if (kind === 'pilates_spine_arc_swan') {
      eq.floorMat.visible = true;
      const roller = eq.use('foamRoller');
      // Transverse foam roller (radius 0.075m) resting on floorMat under mid-back (top surface y = 0.174m)
      roller.root.position.set(0, 0.099, -0.18);

      const ext = d; // 0 = supported curl-up, 1 = smooth thoracic swan arc over roller with hips on mat
      const pelvis = new THREE.Vector3(0, 0.145, 0.18);
      const pitch = 0.44 - ext * 0.22;
      const ribcage = new THREE.Vector3(
        0,
        pelvis.y + 0.44 * Math.sin(pitch),
        pelvis.z - 0.44 * Math.cos(pitch),
      );
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      const spineMid = computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.01 + ext * 0.055);
      const upperDir = new THREE.Vector3().subVectors(ribcage, spineMid).normalize();
      const head = ribcage.clone().addScaledVector(upperDir, 0.2);

      const handL =
        variant === 1
          ? new THREE.Vector3(0.22, Math.max(0.22, head.y + 0.12 - ext * 0.08), head.z - 0.32)
          : new THREE.Vector3(0.15, head.y - 0.01, head.z - 0.01);
      const handR =
        variant === 1
          ? new THREE.Vector3(-0.22, Math.max(0.22, head.y + 0.12 - ext * 0.08), head.z - 0.32)
          : new THREE.Vector3(-0.15, head.y - 0.01, head.z - 0.01);

      const pose: RigPose = {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL,
        handR,
        footL: new THREE.Vector3(0.16, 0.024, 0.7),
        footR: new THREE.Vector3(-0.16, 0.024, 0.7),
        elbowPoleL: new THREE.Vector3(0.84, 0.44, 0.24).normalize(),
        elbowPoleR: new THREE.Vector3(-0.84, 0.44, 0.24).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.92, 0.38).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.92, 0.38).normalize(),
        handPostureL: 'neutral',
        handPostureR: 'neutral',
      };
      return { pose, phaseIndex, contraction01: 0.4 + ext * 0.5, cycle01 };
    }

    if (kind === 'pilates_roller_supine_march') {
      eq.floorMat.visible = true;
      // Smooth C1 alternating tabletop knee march (L first half-cycle, R second half-cycle)
      const liftL = (t < 0.5 ? 0.5 - 0.5 * Math.cos(t * Math.PI * 4) : 0) * rom;
      const liftR = (t >= 0.5 ? 0.5 - 0.5 * Math.cos((t - 0.5) * Math.PI * 4) : 0) * rom;
      const pelvis = new THREE.Vector3(0, 0.13, 0.08);
      const ribcage = new THREE.Vector3(0, 0.14 + br * 0.4, -0.36);
      const head = new THREE.Vector3(0, 0.17, -0.56);

      const floatingArms = variant === 1;
      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward: UP.clone(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: floatingArms
          ? new THREE.Vector3(0.2, 0.62 + br, -0.32)
          : new THREE.Vector3(0.36, 0.042, 0.02),
        handR: floatingArms
          ? new THREE.Vector3(-0.2, 0.62 + br, -0.32)
          : new THREE.Vector3(-0.36, 0.042, 0.02),
        footL: new THREE.Vector3(0.15, 0.028 + liftL * 0.43, 0.62 - liftL * 0.24),
        footR: new THREE.Vector3(-0.15, 0.028 + liftR * 0.43, 0.62 - liftR * 0.24),
        elbowPoleL: new THREE.Vector3(0.84, 0.22, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.84, 0.22, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0.11, 0.92, 0.36 - liftL * 0.72).normalize(),
        kneePoleR: new THREE.Vector3(-0.11, 0.92, 0.36 - liftR * 0.72).normalize(),
        handPostureL: floatingArms ? 'neutral' : 'flat',
        handPostureR: floatingArms ? 'neutral' : 'flat',
        handPalmNormalL: floatingArms ? new THREE.Vector3(-1, 0, 0) : UP.clone(),
        handPalmNormalR: floatingArms ? new THREE.Vector3(1, 0, 0) : UP.clone(),
      };
      if (equip !== 'none') mountHeldEquipment(eq, pose, equip);
      return { pose, phaseIndex, contraction01: 0.55 + Math.max(liftL, liftR) * 0.35, cycle01 };
    }

    if (kind === 'pilates_side_lying_clam_series') {
      eq.floorMat.visible = true;
      const open = d;
      const pelvis = new THREE.Vector3(0, 0.225, 0.02);
      const ribcage = new THREE.Vector3(0, 0.285, -0.4);
      const head = new THREE.Vector3(0, 0.33, -0.6);
      const isLegLift = variant === 1;
      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(1, 0, 0),
        torsoRight: new THREE.Vector3(0, -1, 0),
        handL: new THREE.Vector3(0.28, 0.048, -0.22),
        handR: new THREE.Vector3(0.13, 0.24, -0.58),
        footL: isLegLift
          ? new THREE.Vector3(0.16, 0.24 + open * 0.32, 0.58)
          : new THREE.Vector3(0.08, 0.19 + open * 0.03, 0.46),
        footR: new THREE.Vector3(0.04, 0.11, 0.46),
        elbowPoleL: new THREE.Vector3(0.35, 0.72, -0.58).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, 0.4, -0.86).normalize(),
        kneePoleL: new THREE.Vector3(0.86 - open * 0.56, 0.26 + open * 0.7, 0.16).normalize(),
        kneePoleR: new THREE.Vector3(0.96, 0.08, 0.26).normalize(),
        handPostureL: 'flat',
        handPostureR: 'neutral',
        handPalmNormalL: UP.clone(),
      };
      return { pose, phaseIndex, contraction01: 0.45 + open * 0.5, cycle01 };
    }

    // =======================================================================
    // 2. SUSPENSION STRAP (TRX / RINGS) COMPLETE SYSTEM (9)
    // =======================================================================

    if (kind === 'trx_chest_press') {
      const ang = 0.62 - d * 0.16;
      const handW = THREE.MathUtils.lerp(0.38, 0.45, d);
      const handY = THREE.MathUtils.lerp(0.68, 0.62, d);
      const handZ = THREE.MathUtils.lerp(0.68, 0.56, d);
      const pose = makeStraightPlankPose({
        ang,
        surfaceY: 0.012,
        footZ: -0.66,
        stanceHalf: variant === 1 ? 0.08 : 0.16,
        handL: new THREE.Vector3(handW, handY, handZ),
        handR: new THREE.Vector3(-handW, handY, handZ),
        handPosture: 'grip',
        elbowPoleL: new THREE.Vector3(0.74, 0.32, -0.58).normalize(),
        elbowPoleR: new THREE.Vector3(-0.74, 0.32, -0.58).normalize(),
      });
      clampPoseArms(pose);
      positionRingsAt(eq.use('gymRings'), pose.handL, pose.handR);
      return { pose, phaseIndex, contraction01: 0.45 + drive * 0.5, cycle01 };
    }

    if (kind === 'trx_clock_fly') {
      const ang = 0.7 - d * 0.11;
      const isClock = variant === 1;
      const xL = THREE.MathUtils.lerp(0.26, isClock ? 0.48 : 0.54, d);
      const xR = THREE.MathUtils.lerp(0.26, 0.54, d);
      const yL = THREE.MathUtils.lerp(0.88, isClock ? 1.04 : 0.88, d);
      const yR = THREE.MathUtils.lerp(0.88, isClock ? 0.84 : 0.88, d);
      const zHand = THREE.MathUtils.lerp(0.68, 0.48, d);
      const pose = makeStraightPlankPose({
        ang,
        surfaceY: 0.012,
        footZ: -0.58,
        stanceHalf: 0.17,
        handL: new THREE.Vector3(xL, yL, zHand),
        handR: new THREE.Vector3(-xR, yR, zHand),
        handPosture: 'grip',
        elbowPoleL: new THREE.Vector3(0.38, -0.82, -0.43).normalize(),
        elbowPoleR: new THREE.Vector3(-0.38, -0.82, -0.43).normalize(),
      });
      clampPoseArms(pose);
      positionRingsAt(eq.use('gymRings'), pose.handL, pose.handR);
      return { pose, phaseIndex, contraction01: 0.45 + d * 0.5, cycle01 };
    }

    if (kind === 'trx_ytw_row') {
      const pull = drive;
      const ang = 0.82 + pull * 0.34;
      const footZ = 0.58;
      const sinA = Math.sin(ang);
      const cosA = Math.cos(ang);
      const pelvis = new THREE.Vector3(0, 0.1 + sinA * 0.8, footZ - cosA * 0.8);
      const ribcage = new THREE.Vector3(0, 0.1 + sinA * 1.24, footZ - cosA * 1.24);
      const head = new THREE.Vector3(0, 0.1 + sinA * 1.44, footZ - cosA * 1.44);

      // variant 0 = Y-raise, variant 1 = T-fly, variant >= 2 = W-row
      const targetX = variant === 1 ? 0.54 : variant >= 2 ? 0.44 : 0.4;
      const targetY = variant === 1 ? 1.24 : variant >= 2 ? 1.38 : 1.56;
      const targetZ = variant === 1 ? 0.04 : 0.02;
      const handX = THREE.MathUtils.lerp(0.2, targetX, pull);
      const handY = THREE.MathUtils.lerp(1.14, targetY, pull);
      const handZ = THREE.MathUtils.lerp(0.16, targetZ, pull);

      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, cosA, sinA).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(handX, handY, handZ),
        handR: new THREE.Vector3(-handX, handY, handZ),
        footL: new THREE.Vector3(0.15, 0.032, footZ),
        footR: new THREE.Vector3(-0.15, 0.032, footZ),
        elbowPoleL: new THREE.Vector3(0.58, -0.68, -0.44).normalize(),
        elbowPoleR: new THREE.Vector3(-0.58, -0.68, -0.44).normalize(),
        kneePoleL: new THREE.Vector3(0.06, 0.88, 0.46).normalize(),
        kneePoleR: new THREE.Vector3(-0.06, 0.88, 0.46).normalize(),
        footForwardL: new THREE.Vector3(0, 0.35, 0.94).normalize(),
        footForwardR: new THREE.Vector3(0, 0.35, 0.94).normalize(),
        handPostureL: 'grip',
        handPostureR: 'grip',
      };
      clampPoseArms(pose);
      const yaw = variant === 1 ? pull * 0.45 : 0;
      positionRingsAt(eq.use('gymRings'), pose.handL, pose.handR, -yaw, yaw);
      return { pose, phaseIndex, contraction01: 0.4 + pull * 0.55, cycle01 };
    }

    if (kind === 'trx_power_pull') {
      const pull = drive; // 0 = rotational reach back toward floor, 1 = row + high rotational reach
      const ang = 0.8 + pull * 0.36;
      const footZ = 0.58;
      const sinA = Math.sin(ang);
      const cosA = Math.cos(ang);
      const pelvis = new THREE.Vector3(0, 0.1 + sinA * 0.8, footZ - cosA * 0.8);
      const ribcage = new THREE.Vector3(0, 0.1 + sinA * 1.24, footZ - cosA * 1.24);
      const twist = THREE.MathUtils.lerp(-0.68, 0.32, pull);
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
        twist,
      );
      const head = ribcage.clone().addScaledVector(spineDir, 0.2);

      // Working left hand pulls ring cleanly to side of ribs; free right arm sweeps wide outward arc from rear reach up ahead
      const handL = new THREE.Vector3(
        THREE.MathUtils.lerp(0.22, 0.35, pull),
        THREE.MathUtils.lerp(1.16, 1.15, pull),
        THREE.MathUtils.lerp(0.2, 0.15, pull),
      );
      const arcOut = Math.sin(pull * Math.PI) * 0.26;
      const handR = new THREE.Vector3(
        THREE.MathUtils.lerp(-0.42, -0.18, pull) - arcOut,
        THREE.MathUtils.lerp(0.62, variant === 1 ? 1.44 : 1.56, pull),
        THREE.MathUtils.lerp(-0.46, 0.28, pull),
      );

      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        pelvisForward: new THREE.Vector3(0, cosA, sinA).normalize(),
        pelvisRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(0.19, 0.032, footZ),
        footR: new THREE.Vector3(-0.19, 0.032, footZ),
        elbowPoleL: new THREE.Vector3(0.55, -0.68, -0.48).normalize(),
        elbowPoleR: new THREE.Vector3(-0.82, -0.42, -0.38).normalize(),
        kneePoleL: new THREE.Vector3(0.06, 0.88, 0.46).normalize(),
        kneePoleR: new THREE.Vector3(-0.06, 0.88, 0.46).normalize(),
        footForwardL: new THREE.Vector3(0, 0.35, 0.94).normalize(),
        footForwardR: new THREE.Vector3(0, 0.35, 0.94).normalize(),
        handPostureL: 'grip',
        handPostureR: 'neutral',
      };
      clampPoseArms(pose);
      // Unused right ring hangs cleanly at rest on its gantry side
      positionRingsAt(eq.use('gymRings'), pose.handL, new THREE.Vector3(-0.56, 1.52, -0.02));
      return { pose, phaseIndex, contraction01: 0.4 + pull * 0.55, cycle01 };
    }

    if (kind === 'trx_atomic_pike') {
      eq.floorMat.visible = true;
      // variant 0 = crisp suspended pike/tuck compression; variant 1 = push-up + suspended knee tuck combo
      let pushPhase = 0;
      let pikePhase = d;
      if (variant === 1) {
        pushPhase = (t < 0.5 ? 0.5 - 0.5 * Math.cos(t * Math.PI * 4) : 0) * rom;
        pikePhase = (t >= 0.5 ? 0.5 - 0.5 * Math.cos((t - 0.5) * Math.PI * 4) : 0) * rom;
      }

      const ribY = 0.55 - pushPhase * 0.19;
      const ribZ = 0.42 - pikePhase * 0.04;
      const ribcage = new THREE.Vector3(0, ribY, ribZ);
      const pitch = 0.14 - pushPhase * 0.12 + pikePhase * 0.72;
      const pelvis = new THREE.Vector3(
        0,
        ribcage.y + Math.sin(pitch) * 0.44 - (variant === 1 ? 0 : 0.06 * (1 - pikePhase)),
        ribcage.z - Math.cos(pitch) * 0.44,
      );
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      const head = ribcage.clone().addScaledVector(spineDir, 0.2);
      const footZ = -0.82 + pikePhase * (variant === 1 ? 0.44 : 0.34);
      const footY = 0.28 + pikePhase * 0.04;

      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -pikePhase * 0.03),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.22, 0.032, 0.44),
        handR: new THREE.Vector3(-0.22, 0.032, 0.44),
        footL: new THREE.Vector3(0.14, footY, footZ),
        footR: new THREE.Vector3(-0.14, footY, footZ),
        elbowPoleL: new THREE.Vector3(0.56, 0.38, -0.73).normalize(),
        elbowPoleR: new THREE.Vector3(-0.56, 0.38, -0.73).normalize(),
        kneePoleL: new THREE.Vector3(0.06, -0.46, 0.88).normalize(),
        kneePoleR: new THREE.Vector3(-0.06, -0.46, 0.88).normalize(),
        footForwardL: new THREE.Vector3(0, -0.82, 0.57).normalize(),
        footForwardR: new THREE.Vector3(0, -0.82, 0.57).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
        handForwardL: FWD_Z.clone(),
        handForwardR: FWD_Z.clone(),
      };
      return { pose, phaseIndex, contraction01: Math.max(pushPhase, pikePhase, 0.45), cycle01 };
    }

    if (kind === 'trx_sprinter_start') {
      const surge = drive; // 0 = deep loaded rear-leg sprinter crouch, 1 = explosive high-knee drive
      const lean = 0.58 - surge * 0.14;
      const pelY = 0.68 + surge * 0.18;
      const pelZ = 0.06 + surge * 0.18;
      const pelvis = new THREE.Vector3(0, pelY, pelZ);
      const ribcage = new THREE.Vector3(
        0,
        pelY + 0.44 * Math.cos(lean),
        pelZ + 0.44 * Math.sin(lean),
      );
      const head = new THREE.Vector3(0, pelY + 0.64 * Math.cos(lean), pelZ + 0.64 * Math.sin(lean));
      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.39, ribcage.y - 0.16, ribcage.z + 0.16),
        handR: new THREE.Vector3(-0.39, ribcage.y - 0.16, ribcage.z + 0.16),
        footL: new THREE.Vector3(0.14, 0.008 + surge * 0.045, 0.08),
        footR: new THREE.Vector3(
          -0.15,
          THREE.MathUtils.lerp(0.03, 0.42, surge),
          THREE.MathUtils.lerp(-0.56, 0.34, surge),
        ),
        elbowPoleL: new THREE.Vector3(0.55, -0.35, -0.75).normalize(),
        elbowPoleR: new THREE.Vector3(-0.55, -0.35, -0.75).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.3, 0.95).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.4 + surge * 0.42, 0.88).normalize(),
        footForwardL: new THREE.Vector3(0, -surge * 0.36, 0.93).normalize(),
        footForwardR: new THREE.Vector3(0, -0.25, 0.97).normalize(),
        handPostureL: 'grip',
        handPostureR: 'grip',
      };
      clampPoseArms(pose);
      positionRingsAt(eq.use('gymRings'), pose.handL, pose.handR);
      return { pose, phaseIndex, contraction01: 0.45 + surge * 0.5, cycle01 };
    }

    if (kind === 'trx_crossing_balance_lunge') {
      const sink = d; // 0 = tall single-leg balance facing rings, 1 = deep hovered curtsy lunge
      const pelX = sink * 0.06;
      const pelY = 0.86 - sink * 0.28;
      const pelZ = -0.38 - sink * 0.08;
      const lean = 0.04 + sink * 0.18;
      const pelvis = new THREE.Vector3(pelX, pelY, pelZ);
      const ribcage = new THREE.Vector3(
        pelX * 0.6,
        pelY + 0.44 * Math.cos(lean),
        pelZ + 0.44 * Math.sin(lean),
      );
      const head = new THREE.Vector3(
        pelX * 0.4,
        pelY + 0.64 * Math.cos(lean),
        pelZ + 0.64 * Math.sin(lean),
      );
      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.26, 1.0 - sink * 0.12, -0.04),
        handR: new THREE.Vector3(-0.26, 1.0 - sink * 0.12, -0.04),
        footL: new THREE.Vector3(0.12, 0.004, -0.36),
        footR: new THREE.Vector3(
          THREE.MathUtils.lerp(-0.15, 0.22, sink),
          THREE.MathUtils.lerp(0.16, 0.085, sink),
          THREE.MathUtils.lerp(-0.42, -0.88, sink),
        ),
        elbowPoleL: new THREE.Vector3(0.45, -0.78, -0.42).normalize(),
        elbowPoleR: new THREE.Vector3(-0.45, -0.78, -0.42).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.32, 0.94).normalize(),
        kneePoleR: new THREE.Vector3(0.12 * sink - 0.1, -0.42, 0.88).normalize(),
        handPostureL: 'grip',
        handPostureR: 'grip',
      };
      clampPoseArms(pose);
      positionRingsAt(eq.use('gymRings'), pose.handL, pose.handR);
      return { pose, phaseIndex, contraction01: 0.45 + sink * 0.5, cycle01 };
    }

    if (kind === 'trx_hamstring_runner') {
      eq.floorMat.visible = true;
      const isBilateral = variant === 1;
      const curlL = isBilateral ? d : (0.5 + 0.5 * sin) * rom;
      const curlR = isBilateral ? d : (0.5 - 0.5 * sin) * rom;
      const bridge = isBilateral ? d : 0.65 + pulse2 * 0.2;
      const pelvis = new THREE.Vector3(0, 0.22 + bridge * 0.14, 0.04);
      const ribcage = new THREE.Vector3(0, 0.15 + bridge * 0.05, -0.38);
      const head = new THREE.Vector3(0, 0.165, -0.58);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.32, 0.042, -0.04),
        handR: new THREE.Vector3(-0.32, 0.042, -0.04),
        footL: new THREE.Vector3(0.14, 0.32 + curlL * 0.03, 0.84 - curlL * 0.36),
        footR: new THREE.Vector3(-0.14, 0.32 + curlR * 0.03, 0.84 - curlR * 0.36),
        elbowPoleL: new THREE.Vector3(0.84, 0.18, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.84, 0.18, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.94, 0.3 - curlL * 0.45).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.94, 0.3 - curlR * 0.45).normalize(),
        footForwardL: new THREE.Vector3(0, 0.92, 0.38).normalize(),
        footForwardR: new THREE.Vector3(0, 0.92, 0.38).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
      };
      return { pose, phaseIndex, contraction01: 0.55 + bridge * 0.4, cycle01 };
    }

    if (kind === 'trx_side_plank_dip') {
      eq.floorMat.visible = true;
      const dip = d; // 0 = high side-plank arch, 1 = controlled hip dip hovering above mat
      const pelY = THREE.MathUtils.lerp(0.56, 0.32, dip);
      const ribY = THREE.MathUtils.lerp(0.58, 0.555, dip);
      const headY = THREE.MathUtils.lerp(0.63, 0.605, dip);
      const pelvis = new THREE.Vector3(0, pelY, 0);
      const ribcage = new THREE.Vector3(0, ribY, 0.42);
      const head = new THREE.Vector3(0, headY, 0.62);
      const reachUp = variant === 1;
      const pose: RigPose = {
        pelvis,
        spineMid: new THREE.Vector3(0, (pelY + ribY) * 0.5 + (0.5 - dip) * 0.04, 0.21),
        ribcage,
        head,
        torsoForward: new THREE.Vector3(1, 0, 0),
        torsoRight: new THREE.Vector3(0, -1, 0),
        handL: reachUp
          ? new THREE.Vector3(0, ribY + 0.68, 0.42)
          : new THREE.Vector3(0.04, pelY + 0.14, 0.08),
        handR: new THREE.Vector3(0.25, 0.095, 0.42),
        footL: new THREE.Vector3(0, 0.24, -0.76),
        footR: new THREE.Vector3(0, 0.14, -0.76),
        elbowPoleL: reachUp
          ? new THREE.Vector3(-0.2, 0, -0.95).normalize()
          : new THREE.Vector3(-0.2, 0.85, -0.48).normalize(),
        elbowPoleR: new THREE.Vector3(-0.62, -0.78, 0).normalize(),
        kneePoleL: new THREE.Vector3(1, 0, 0),
        kneePoleR: new THREE.Vector3(1, 0, 0),
        handPostureL: 'neutral',
        handPostureR: 'flat',
        handPalmNormalR: UP.clone(),
        handForwardR: new THREE.Vector3(1, 0, 0),
      };
      return { pose, phaseIndex, contraction01: 0.55 + (1 - dip * 0.5) * 0.4, cycle01 };
    }

    // =======================================================================
    // 3. FLOOR SLIDERS & SWISS BALL SYSTEMS (8)
    // =======================================================================

    if (kind === 'slider_body_saw') {
      eq.floorMat.visible = true;
      const saw = d * 0.18; // Smooth 18cm horizontal glide back and forward
      const pose: RigPose = {
        pelvis: new THREE.Vector3(0, 0.345, 0.01 - saw),
        ribcage: new THREE.Vector3(0, 0.375, 0.45 - saw),
        head: new THREE.Vector3(0, 0.37, 0.65 - saw),
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.15, 0.04, 0.66),
        handR: new THREE.Vector3(-0.15, 0.04, 0.66),
        footL: new THREE.Vector3(0.13, 0.145, -0.84 - saw),
        footR: new THREE.Vector3(-0.13, 0.145, -0.84 - saw),
        elbowPoleL: new THREE.Vector3(0.16, -0.88, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.16, -0.88, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        footForwardL: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        footForwardR: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        headForward: new THREE.Vector3(0, -0.95, 0.3).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
        handForwardL: FWD_Z.clone(),
        handForwardR: FWD_Z.clone(),
      };
      return { pose, phaseIndex, contraction01: 0.55 + d * 0.4, cycle01 };
    }

    if (kind === 'slider_reverse_lunge') {
      eq.floorMat.visible = true;
      const slide = d;
      const pelY = 0.87 - slide * 0.31;
      const pelZ = 0.18 - slide * 0.18;
      const lean = 0.03 + slide * 0.22;
      const pose = makeStandingBase(pelY, lean, 0.15);
      pose.pelvis.set(0, pelY, pelZ);
      pose.ribcage.set(0, pelY + 0.44 * Math.cos(lean), pelZ + 0.44 * Math.sin(lean));
      pose.head.set(0, pelY + 0.64 * Math.cos(lean), pelZ + 0.64 * Math.sin(lean));
      pose.footL.set(0.15, 0.004, 0.22);
      // Rear foot glides continuously along floor on slider without lifting
      pose.footR.set(-0.15, 0.008 + slide * 0.025, THREE.MathUtils.lerp(0.2, -0.5, slide));
      pose.footForwardR = new THREE.Vector3(0, -slide * 0.5, 1).normalize();
      pose.kneePoleL.set(0.08, 0.3, 0.95).normalize();
      pose.kneePoleR.set(-0.08, -0.35 * slide + 0.15, 0.93).normalize();

      const ohReach = variant === 1;
      pose.handL.set(
        0.18,
        ohReach ? pose.ribcage.y + 0.06 + slide * 0.36 : pose.ribcage.y - 0.06,
        pose.ribcage.z + 0.14 + slide * (ohReach ? 0.08 : 0.22),
      );
      pose.handR.set(
        -0.18,
        ohReach ? pose.ribcage.y + 0.06 + slide * 0.36 : pose.ribcage.y - 0.06,
        pose.ribcage.z + 0.14 + slide * (ohReach ? 0.08 : 0.22),
      );
      pose.elbowPoleL.set(0.55, -0.65, -0.52).normalize();
      pose.elbowPoleR.set(-0.55, -0.65, -0.52).normalize();
      clampPoseArms(pose);
      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
      return { pose, phaseIndex, contraction01: 0.35 + slide * 0.6, cycle01 };
    }

    if (kind === 'slider_lateral_lunge') {
      eq.floorMat.visible = true;
      const slide = d;
      const pelX = -slide * 0.14;
      const pelY = 0.87 - slide * 0.31;
      const pelZ = 0.04 - slide * 0.14;
      const lean = 0.04 + slide * 0.34;
      const pose = makeStandingBase(pelY, lean, 0.16);
      pose.pelvis.set(pelX, pelY, pelZ);
      pose.ribcage.set(pelX, pelY + 0.44 * Math.cos(lean), pelZ + 0.44 * Math.sin(lean));
      pose.head.set(pelX, pelY + 0.64 * Math.cos(lean), pelZ + 0.64 * Math.sin(lean));
      // Left leg glides straight out laterally along floor while sitting back into right stance hip
      pose.footL.set(THREE.MathUtils.lerp(0.16, 0.56, slide), 0.006, 0.06);
      pose.footR.set(-0.16, 0.004, 0.06);
      pose.kneePoleL.set(0.26, 0.34, 0.9).normalize();
      pose.kneePoleR.set(-0.18, 0.26, 0.95).normalize();
      pose.handL.set(pelX + 0.17, pose.ribcage.y - 0.06, pose.ribcage.z + 0.14 + slide * 0.22);
      pose.handR.set(pelX - 0.17, pose.ribcage.y - 0.06, pose.ribcage.z + 0.14 + slide * 0.22);
      pose.elbowPoleL.set(0.55, -0.65, -0.52).normalize();
      pose.elbowPoleR.set(-0.55, -0.65, -0.52).normalize();
      clampPoseArms(pose);
      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
      return { pose, phaseIndex, contraction01: 0.35 + slide * 0.6, cycle01 };
    }

    if (kind === 'slider_mountain_climber') {
      eq.floorMat.visible = true;
      const isCross = variant === 1;
      // Sequential C1 half-cycles prevent cross-body knees from colliding at mid-stroke
      const glideL =
        (isCross ? (t < 0.5 ? 0.5 - 0.5 * Math.cos(t * Math.PI * 4) : 0) : 0.5 + 0.5 * sin) * rom;
      const glideR =
        (isCross
          ? t >= 0.5
            ? 0.5 - 0.5 * Math.cos((t - 0.5) * Math.PI * 4)
            : 0
          : 0.5 - 0.5 * sin) * rom;
      const cross = isCross ? 0.15 : 0;
      const pelvis = new THREE.Vector3(0, 0.48, -0.04);
      const ribcage = new THREE.Vector3(0, 0.56, 0.4);
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      const head = ribcage.clone().addScaledVector(spineDir, 0.2);
      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.21, 0.032, 0.44),
        handR: new THREE.Vector3(-0.21, 0.032, 0.44),
        footL: new THREE.Vector3(0.15 - glideL * cross, 0.11, -0.78 + glideL * 0.52),
        footR: new THREE.Vector3(-0.15 + glideR * cross, 0.11, -0.78 + glideR * 0.52),
        elbowPoleL: new THREE.Vector3(0.35, 0.15, -0.92).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, 0.15, -0.92).normalize(),
        kneePoleL: new THREE.Vector3(0.08 - glideL * cross * 2, -0.38, 0.92).normalize(),
        kneePoleR: new THREE.Vector3(-0.08 + glideR * cross * 2, -0.38, 0.92).normalize(),
        footForwardL: new THREE.Vector3(0, -0.76, 0.65).normalize(),
        footForwardR: new THREE.Vector3(0, -0.76, 0.65).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
        handForwardL: FWD_Z.clone(),
        handForwardR: FWD_Z.clone(),
      };
      return {
        pose,
        phaseIndex,
        contraction01: 0.65 + Math.max(glideL, glideR) * 0.3,
        cycle01,
      };
    }

    if (kind === 'ball_stir_the_pot') {
      eq.floorMat.visible = true;
      const ball = eq.use('swissBall');
      const dir = variant === 1 ? -1 : 1;
      const stirX = cos * 0.075 * rom * dir;
      const stirZ = sin * 0.075 * rom;
      // Swiss ball (radius 0.32m) positioned at z ~ 0.52; top surface at y = 0.64m
      ball.root.position.set(stirX * 0.55, 0.32, 0.52 + stirZ * 0.55);

      const pelvis = new THREE.Vector3(0, 0.48, -0.14);
      const ribcage = new THREE.Vector3(stirX * 0.2, 0.82, 0.18 + stirZ * 0.16);
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      const head = ribcage.clone().addScaledVector(spineDir, 0.2);

      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.11 + stirX, 0.7, 0.53 + stirZ),
        handR: new THREE.Vector3(-0.11 + stirX, 0.7, 0.53 + stirZ),
        footL: new THREE.Vector3(0.15, 0.135, -0.74),
        footR: new THREE.Vector3(-0.15, 0.135, -0.74),
        elbowPoleL: new THREE.Vector3(0.2, -0.88, -0.42).normalize(),
        elbowPoleR: new THREE.Vector3(-0.2, -0.88, -0.42).normalize(),
        kneePoleL: new THREE.Vector3(0.04, -0.94, 0.34).normalize(),
        kneePoleR: new THREE.Vector3(-0.04, -0.94, 0.34).normalize(),
        footForwardL: new THREE.Vector3(0, -0.52, -0.85).normalize(),
        footForwardR: new THREE.Vector3(0, -0.52, -0.85).normalize(),
        handPostureL: 'fist',
        handPostureR: 'fist',
      };
      return { pose, phaseIndex, contraction01: 0.72 + Math.abs(sin) * 0.24, cycle01 };
    }

    if (kind === 'ball_hamstring_curl') {
      eq.floorMat.visible = true;
      const ball = eq.use('swissBall');
      const curl = d; // 0 = bridged straight legs on ball, 1 = ball rolled in with hips bridged high
      const ballZ = THREE.MathUtils.lerp(0.8, 0.5, curl);
      ball.root.position.set(0, 0.32, ballZ);
      ball.root.rotation.x = -curl * 1.15;

      const pelvis = new THREE.Vector3(
        0,
        THREE.MathUtils.lerp(0.32, 0.46, curl),
        -0.02 + curl * 0.04,
      );
      const ribcage = new THREE.Vector3(0, 0.165 + curl * 0.04, -0.44);
      const head = new THREE.Vector3(0, 0.165, -0.64);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.34, 0.042, -0.08),
        handR: new THREE.Vector3(-0.34, 0.042, -0.08),
        footL: new THREE.Vector3(0.13, 0.675 + curl * 0.015, ballZ - 0.03),
        footR: new THREE.Vector3(-0.13, 0.675 + curl * 0.015, ballZ - 0.03),
        elbowPoleL: new THREE.Vector3(0.84, 0.18, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.84, 0.18, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.94, -0.32).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.94, -0.32).normalize(),
        footForwardL: new THREE.Vector3(0, 0.92, 0.38).normalize(),
        footForwardR: new THREE.Vector3(0, 0.92, 0.38).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
      };
      return { pose, phaseIndex, contraction01: 0.45 + curl * 0.5, cycle01 };
    }

    if (kind === 'ball_jackknife_pike') {
      eq.floorMat.visible = true;
      const ball = eq.use('swissBall');
      const pike = d;
      const isTuck = variant === 1;
      const ballZ = -0.84 + pike * (isTuck ? 0.3 : 0.26);
      ball.root.position.set(0, 0.32, ballZ);
      ball.root.rotation.x = pike * 1.35;

      const ribcage = new THREE.Vector3(0, 0.54, 0.43 - pike * 0.02);
      const pitch = 0.08 + pike * (isTuck ? 0.68 : 0.96);
      const pelvis = new THREE.Vector3(
        0,
        ribcage.y + Math.sin(pitch) * 0.44,
        ribcage.z - Math.cos(pitch) * 0.44,
      );
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        new THREE.Vector3(-1, 0, 0),
      );
      const head = ribcage.clone().addScaledVector(spineDir, 0.2);

      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.2, 0.032, 0.44),
        handR: new THREE.Vector3(-0.2, 0.032, 0.44),
        footL: new THREE.Vector3(0.12, 0.68 + pike * 0.02, ballZ + 0.01),
        footR: new THREE.Vector3(-0.12, 0.68 + pike * 0.02, ballZ + 0.01),
        elbowPoleL: new THREE.Vector3(0.35, 0.15, -0.92).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, 0.15, -0.92).normalize(),
        kneePoleL: new THREE.Vector3(
          0.06,
          isTuck ? -0.34 : -0.78,
          isTuck ? 0.94 : 0.62,
        ).normalize(),
        kneePoleR: new THREE.Vector3(
          -0.06,
          isTuck ? -0.34 : -0.78,
          isTuck ? 0.94 : 0.62,
        ).normalize(),
        footForwardL: new THREE.Vector3(0, -0.88, 0.47).normalize(),
        footForwardR: new THREE.Vector3(0, -0.88, 0.47).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
        handForwardL: FWD_Z.clone(),
        handForwardR: FWD_Z.clone(),
      };
      return { pose, phaseIndex, contraction01: 0.45 + pike * 0.5, cycle01 };
    }

    // 'ball_wall_squat'
    eq.use('studioWall');
    const ball = eq.use('swissBall');
    const drop = d * 0.34;
    const pelY = 0.88 - drop;
    // Wall front face is at z ~ -0.39; ball (radius 0.32m) at z = -0.07 sits flush against wall with front at z = +0.25
    ball.root.position.set(0, pelY + 0.18, -0.07);
    ball.root.rotation.x = -drop * 2.2;

    const pelZ = 0.385;
    const lean = 0.03;
    const pose = makeStandingBase(pelY, lean, 0.19);
    pose.pelvis.set(0, pelY, pelZ);
    pose.ribcage.set(0, pelY + 0.44 * Math.cos(lean), pelZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelY + 0.64 * Math.cos(lean), pelZ + 0.64 * Math.sin(lean));
    pose.footL.set(0.19, 0.004, 0.58);
    pose.footR.set(-0.19, 0.004, 0.58);
    pose.kneePoleL.set(0.1, 0.3, 0.95).normalize();
    pose.kneePoleR.set(-0.1, 0.3, 0.95).normalize();

    if (equip === 'dumbbells' || equip === 'kettlebell_dual') {
      pose.handL.set(0.33, pelY - 0.06, pelZ + 0.12);
      pose.handR.set(-0.33, pelY - 0.06, pelZ + 0.12);
      mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
    } else {
      pose.handL.set(0.18, pose.ribcage.y - 0.06, pose.ribcage.z + 0.16 + d * 0.24);
      pose.handR.set(-0.18, pose.ribcage.y - 0.06, pose.ribcage.z + 0.16 + d * 0.24);
      pose.elbowPoleL.set(0.55, -0.65, -0.52).normalize();
      pose.elbowPoleR.set(-0.55, -0.65, -0.52).normalize();
      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
    }
    return { pose, phaseIndex, contraction01: 0.4 + d * 0.55 + wave * 0.05, cycle01 };
  };
}
