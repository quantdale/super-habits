import * as THREE from 'three';
import {
  applyThumbGrip,
  computeCurvedSpineMid,
  keyframes,
  makeSeatedBase,
  makeStandingBase,
  positionBandBetween,
  swingPhase,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  V_Y,
  V_Z,
  makeHalfKneelingBase,
  makeStraightPlankPose,
  mountHeldEquipment,
  showTurfTrack,
  transformPoseWorld,
  type HeldEquipKind,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

export type ClinicalTacticalKind =
  // Otago Fall-Prevention, Neurological (LSVT-BIG), Postpartum & Schroth Clinical Rehab (11)
  | 'otago_tandem_walk'
  | 'otago_heel_toe_walk'
  | 'otago_side_step_turn'
  | 'lsvt_big_floor_to_sky'
  | 'lsvt_big_step_and_reach'
  | 'postpartum_knee_fallout'
  | 'postpartum_supine_heel_slide'
  | 'schroth_axial_wall_traction'
  | 'osteogenic_heel_drop'
  | 'frozen_shoulder_pendulum'
  | 'band_joint_distraction'
  // Tactical Athlete (ACFT/Rescue), Armlifting Grip, Highland & Occupational Micro-Breaks (13)
  | 'tactical_hand_release_pushup'
  | 'tactical_overhead_yeet_throw'
  | 'tactical_low_crawl'
  | 'tactical_casualty_drag'
  | 'tactical_ruck_step_march'
  | 'armlifting_hub_pinch_lift'
  | 'armlifting_thick_bar_hold'
  | 'highland_weight_over_bar'
  | 'highland_sheaf_fork_toss'
  | 'ergo_desk_wrist_tendon_glide'
  | 'ergo_desk_thoracic_extension'
  | 'ergo_standing_hip_shift'
  | 'travel_seated_dvt_pump';

export type ClinicalTacticalSpec = {
  kind: ClinicalTacticalKind;
  equip?: HeldEquipKind;
  rom?: number;
  isHold?: boolean;
  variant?: number;
};

function applyRotatedTrunk(
  pose: RigPose,
  pelvis: THREE.Vector3,
  leanRad: number,
  yawRad: number,
): void {
  const sinL = Math.sin(leanRad);
  const cosL = Math.cos(leanRad);
  const sinY = Math.sin(yawRad);
  const cosY = Math.cos(yawRad);
  const spineDir = new THREE.Vector3(sinY * sinL, cosL, cosY * sinL);
  pose.pelvis.copy(pelvis);
  pose.ribcage.copy(pelvis).addScaledVector(spineDir, 0.44);
  pose.head.copy(pelvis).addScaledVector(spineDir, 0.64);
  pose.torsoForward.set(sinY * cosL, -sinL, cosY * cosL).normalize();
  pose.torsoRight.set(-cosY, 0, sinY).normalize();
}

export function createClinicalTacticalEvaluator(spec: ClinicalTacticalSpec): ExerciseEvaluator {
  const { kind, equip = 'none', rom = 1, isHold = false, variant = 0 } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const t = ((cycle01 % 1) + 1) % 1;
    const rad = t * Math.PI * 2;
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);
    const wave = 0.5 - 0.5 * cos;

    switch (kind) {
      // ---------------------------------------------------------------------
      // 1. OTAGO FALL-PREVENTION, LSVT-BIG, POSTPARTUM & SCHROTH CLINICAL REHAB
      // ---------------------------------------------------------------------
      case 'otago_tandem_walk': {
        const dir: 1 | -1 = variant === 1 ? -1 : 1;
        showTurfTrack(eq, {
          scrollCycle: t,
          scrollDir: dir === 1 ? -1 : 1,
          showGrid: false,
          showLane: true,
        });
        const gait = dir * rad;
        const s = Math.sin(gait);
        const c = Math.cos(gait);
        const pulseL = isHold ? 0 : Math.max(0, c) ** 2;
        const pulseR = isHold ? 0 : Math.max(0, -c) ** 2;
        const swayX = -s * 0.022 * rom;
        const pelvisY = 0.878 - (pulseL + pulseR) * 0.012;
        const pose = makeStandingBase(pelvisY, dir === 1 ? 0.03 : 0.015, 0.055);
        pose.pelvis.x = swayX;
        pose.ribcage.x = swayX * 0.65;
        pose.head.x = swayX * 0.4;
        pose.footL.set(0.054 + pulseL * 0.05, 0.014 + pulseL * 0.075 * rom, s * 0.145 * rom);
        pose.footR.set(-0.054 - pulseR * 0.05, 0.014 + pulseR * 0.075 * rom, -s * 0.145 * rom);
        pose.handL.set(0.54 + swayX * 0.3, pelvisY + 0.22 + c * 0.025, 0.12 - s * 0.035);
        pose.handR.set(-0.54 + swayX * 0.3, pelvisY + 0.22 - c * 0.025, 0.12 + s * 0.035);
        pose.elbowPoleL.set(0.45, -0.75, -0.48).normalize();
        pose.elbowPoleR.set(-0.45, -0.75, -0.48).normalize();
        pose.handPostureL = 'flat';
        pose.handPostureR = 'flat';
        pose.handPalmNormalL = V_Y.clone();
        pose.handPalmNormalR = V_Y.clone();
        pose.handForwardL = new THREE.Vector3(0.86, 0, 0.5).normalize();
        pose.handForwardR = new THREE.Vector3(-0.86, 0, 0.5).normalize();
        pose.headForward = new THREE.Vector3(0, dir === 1 ? -0.22 : -0.1, 0.975).normalize();
        if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
        return {
          pose,
          phaseIndex: swingPhase(t),
          contraction01: 0.55 + 0.2 * (pulseL + pulseR),
          cycle01,
        };
      }

      case 'otago_heel_toe_walk': {
        showTurfTrack(eq, { scrollCycle: t, scrollDir: -1, showGrid: false, showLane: true });
        const pulseL = isHold ? 0 : Math.max(0, cos) ** 2;
        const pulseR = isHold ? 0 : Math.max(0, -cos) ** 2;
        const isHeelWalk = variant === 1;
        let pose: RigPose;
        if (isHeelWalk) {
          const pelvisY = 0.865 - 0.01 * (pulseL + pulseR);
          pose = makeStandingBase(pelvisY, 0.065, 0.15);
          pose.footL.set(0.15, 0.038 + pulseL * 0.065 * rom, sin * 0.15 * rom);
          pose.footR.set(-0.15, 0.038 + pulseR * 0.065 * rom, -sin * 0.15 * rom);
          const dorsiflex = new THREE.Vector3(0, 0.42 * rom, 0.91).normalize();
          pose.footForwardL = dorsiflex;
          pose.footForwardR = dorsiflex.clone();
        } else {
          const rise = 0.075 * rom;
          const pelvisY = 0.88 + rise - 0.01 * (pulseL + pulseR);
          pose = makeStandingBase(pelvisY, 0.025, 0.15);
          pose.footL.set(0.15, 0.016 + rise + pulseL * 0.065 * rom, sin * 0.15 * rom);
          pose.footR.set(-0.15, 0.016 + rise + pulseR * 0.065 * rom, -sin * 0.15 * rom);
          const plantar = new THREE.Vector3(0, -0.44 * rom, 0.9).normalize();
          pose.footForwardL = plantar;
          pose.footForwardR = plantar.clone();
        }
        pose.handL.set(0.36, pose.pelvis.y + 0.18, 0.18 - sin * 0.065);
        pose.handR.set(-0.36, pose.pelvis.y + 0.18, 0.18 + sin * 0.065);
        pose.elbowPoleL.set(0.62, -0.5, -0.6).normalize();
        pose.elbowPoleR.set(-0.62, -0.5, -0.6).normalize();
        if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
        return {
          pose,
          phaseIndex: swingPhase(t),
          contraction01: 0.62 + 0.2 * (pulseL + pulseR),
          cycle01,
        };
      }

      case 'otago_side_step_turn': {
        showTurfTrack(eq, { lateral: true, showGrid: true, showLane: true });
        const pL = isHold ? 0.8 + 0.06 * sin : t < 0.5 ? 0.5 - 0.5 * Math.cos(t * Math.PI * 4) : 0;
        const pR = isHold ? 0 : t >= 0.5 ? 0.5 - 0.5 * Math.cos((t - 0.5) * Math.PI * 4) : 0;
        const liftL = isHold ? 0 : t < 0.5 ? Math.sin(t * Math.PI * 4) ** 2 : 0;
        const liftR = isHold ? 0 : t >= 0.5 ? Math.sin((t - 0.5) * Math.PI * 4) ** 2 : 0;
        const shift = (pL - pR) * rom;
        const active = (pL + pR) * rom;
        const bodyX = shift * 0.2;
        const pelvisY = 0.875 - 0.028 * active;
        const yaw = shift * (variant === 1 ? 0.42 : 0.16);
        const pose = makeStandingBase(pelvisY, 0.035, 0.15);
        const worldFootLX = 0.15 + pL * 0.24 * rom - pR * 0.11 * rom;
        const worldFootRX = -0.15 - pR * 0.24 * rom + pL * 0.11 * rom;
        pose.footL.set(worldFootLX - bodyX, 0.014 + (liftL * 0.07 + liftR * 0.035) * rom, 0.02);
        pose.footR.set(worldFootRX - bodyX, 0.014 + (liftR * 0.07 + liftL * 0.035) * rom, 0.02);
        pose.handL.set(0.36, pelvisY + 0.18, 0.18);
        pose.handR.set(-0.36, pelvisY + 0.18, 0.18);
        pose.elbowPoleL.set(0.62, -0.5, -0.6).normalize();
        pose.elbowPoleR.set(-0.62, -0.5, -0.6).normalize();
        transformPoseWorld(pose, bodyX, 0, 0, yaw);
        if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
        return { pose, phaseIndex: swingPhase(t), contraction01: 0.55 + 0.25 * active, cycle01 };
      }

      case 'lsvt_big_floor_to_sky': {
        showTurfTrack(eq, { showGrid: true, showLane: false });
        const open = isHold ? 0.92 + 0.05 * sin : 1 - depth * rom;
        const hinge = 1 - open;
        const pelvisY = THREE.MathUtils.lerp(0.9, 0.69, hinge);
        const lean = THREE.MathUtils.lerp(-0.1, 0.74, hinge);
        const pose = makeStandingBase(pelvisY, lean, 0.3);
        const pelZ = -hinge * 0.14;
        pose.pelvis.z += pelZ;
        pose.ribcage.z += pelZ;
        pose.head.z += pelZ;
        pose.spineMid = computeCurvedSpineMid(
          pose.pelvis,
          pose.ribcage,
          pose.torsoForward,
          0.036 * open - 0.014 * hinge,
        );
        const sweepOut = Math.sin(open * Math.PI) * 0.15;
        const handX = THREE.MathUtils.lerp(0.36, variant === 1 ? 0.54 : 0.46, open) + sweepOut;
        const handY = THREE.MathUtils.lerp(0.38, 1.84, open);
        const handZ = THREE.MathUtils.lerp(0.28, 0.08, open) + sweepOut * 0.45;
        pose.handL.set(handX, handY, handZ);
        pose.handR.set(-handX, handY, handZ);
        pose.elbowPoleL.set(0.76, -0.35, -0.54).normalize();
        pose.elbowPoleR.set(-0.76, -0.35, -0.54).normalize();
        pose.kneePoleL.set(0.4, 0.15, 0.9).normalize();
        pose.kneePoleR.set(-0.4, 0.15, 0.9).normalize();
        pose.footL.y = 0.014;
        pose.footR.y = 0.014;
        pose.handPostureL = 'flat';
        pose.handPostureR = 'flat';
        pose.handPalmNormalL = new THREE.Vector3(0.25, -0.2 * open, -0.95).normalize();
        pose.handPalmNormalR = new THREE.Vector3(-0.25, -0.2 * open, -0.95).normalize();
        pose.headForward = new THREE.Vector3(
          0,
          THREE.MathUtils.lerp(-0.46, 0.34, open),
          0.9,
        ).normalize();
        if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
        return { pose, phaseIndex, contraction01: 0.45 + 0.5 * open, cycle01 };
      }

      case 'lsvt_big_step_and_reach': {
        showTurfTrack(eq, { showGrid: true, showLane: false });
        const pL = isHold
          ? 0.9 + 0.05 * sin
          : t < 0.5
            ? (0.5 - 0.5 * Math.cos(t * Math.PI * 4)) * rom
            : 0;
        const pR = isHold
          ? 0
          : t >= 0.5
            ? (0.5 - 0.5 * Math.cos((t - 0.5) * Math.PI * 4)) * rom
            : 0;
        const liftL = isHold ? 0 : t < 0.5 ? Math.sin(t * Math.PI * 4) ** 2 * 0.08 * rom : 0;
        const liftR = isHold
          ? 0
          : t >= 0.5
            ? Math.sin((t - 0.5) * Math.PI * 4) ** 2 * 0.08 * rom
            : 0;
        const reach = Math.min(1, pL + pR);
        const diagX = variant === 1 ? 0.34 : 0.2;
        const diagZ = variant === 1 ? 0.34 : 0.46;
        const pelX = (pL - pR) * diagX * 0.48;
        const pelZ = reach * diagZ * 0.48;
        const pelY = 0.88 - reach * 0.082;
        const lean = 0.04 - reach * 0.16;
        const pose = makeStandingBase(pelY, lean, 0.17);
        pose.pelvis.x += pelX;
        pose.pelvis.z += pelZ;
        pose.ribcage.x += pelX;
        pose.ribcage.z += pelZ;
        pose.head.x += pelX;
        pose.head.z += pelZ;
        pose.spineMid = computeCurvedSpineMid(
          pose.pelvis,
          pose.ribcage,
          pose.torsoForward,
          0.032 * reach,
        );
        pose.footL.set(0.17 + pL * diagX, 0.014 + liftL, 0.02 + pL * diagZ);
        pose.footR.set(-0.17 - pR * diagX, 0.014 + liftR, 0.02 + pR * diagZ);
        pose.kneePoleL.set(0.28, 0.15, 0.95).normalize();
        pose.kneePoleR.set(-0.28, 0.15, 0.95).normalize();
        const armX = THREE.MathUtils.lerp(0.24, 0.62, reach);
        const armY = THREE.MathUtils.lerp(1.06, 1.54, reach);
        const armZ = pose.ribcage.z + THREE.MathUtils.lerp(0.24, -0.05, reach);
        pose.handL.set(pelX + armX, armY, armZ);
        pose.handR.set(pelX - armX, armY, armZ);
        pose.elbowPoleL.set(0.55, -0.55, -0.62).normalize();
        pose.elbowPoleR.set(-0.55, -0.55, -0.62).normalize();
        pose.handPostureL = 'flat';
        pose.handPostureR = 'flat';
        pose.handPalmNormalL = new THREE.Vector3(0.25, -0.1, -0.96).normalize();
        pose.handPalmNormalR = new THREE.Vector3(-0.25, -0.1, -0.96).normalize();
        pose.headForward = new THREE.Vector3((pL - pR) * 0.18, 0.16 * reach, 0.97).normalize();
        if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
        return { pose, phaseIndex: swingPhase(t), contraction01: 0.45 + 0.5 * reach, cycle01 };
      }

      case 'postpartum_knee_fallout': {
        eq.floorMat.visible = true;
        const amt = isHold ? 0.9 + 0.06 * sin : wave * rom;
        const openL = variant === 1 ? 0 : amt;
        const openR = variant === 1 ? amt : 0;
        const maxRad = (35 * Math.PI) / 180;
        const angL = openL * maxRad;
        const angR = openR * maxRad;
        const pose: RigPose = {
          pelvis: new THREE.Vector3(0, 0.19, 0.06),
          ribcage: new THREE.Vector3(0, 0.21, -0.38),
          head: new THREE.Vector3(0, 0.23, -0.58),
          torsoForward: new THREE.Vector3(0, 1, 0),
          torsoRight: new THREE.Vector3(-1, 0, 0),
          handL: new THREE.Vector3(0.16, 0.315, 0.02),
          handR: new THREE.Vector3(-0.16, 0.315, 0.02),
          footL: new THREE.Vector3(0.16 + openL * 0.025, 0.032, 0.56),
          footR: new THREE.Vector3(-0.16 - openR * 0.025, 0.032, 0.56),
          elbowPoleL: new THREE.Vector3(0.92, 0.25, 0.28).normalize(),
          elbowPoleR: new THREE.Vector3(-0.92, 0.25, 0.28).normalize(),
          kneePoleL: new THREE.Vector3(
            0.02 + Math.sin(angL) * 0.94,
            Math.cos(angL) * 0.94,
            0.34,
          ).normalize(),
          kneePoleR: new THREE.Vector3(
            -0.02 - Math.sin(angR) * 0.94,
            Math.cos(angR) * 0.94,
            0.34,
          ).normalize(),
          headForward: new THREE.Vector3(0, 0.98, 0.2).normalize(),
        };
        return { pose, phaseIndex, contraction01: 0.35 + 0.45 * amt, cycle01 };
      }

      case 'postpartum_supine_heel_slide': {
        eq.floorMat.visible = true;
        const amt = isHold ? 0.92 + 0.04 * sin : wave * rom;
        const slideL = variant === 1 ? 0 : amt;
        const slideR = variant === 1 ? amt : 0;
        const pose: RigPose = {
          pelvis: new THREE.Vector3(0, 0.19, 0.02),
          ribcage: new THREE.Vector3(0, 0.21, -0.42),
          head: new THREE.Vector3(0, 0.23, -0.62),
          torsoForward: new THREE.Vector3(0, 1, 0),
          torsoRight: new THREE.Vector3(-1, 0, 0),
          handL: new THREE.Vector3(0.16, 0.315, -0.02),
          handR: new THREE.Vector3(-0.16, 0.315, -0.02),
          footL: new THREE.Vector3(
            0.15,
            THREE.MathUtils.lerp(0.032, 0.068, slideL),
            THREE.MathUtils.lerp(0.52, 0.8, slideL),
          ),
          footR: new THREE.Vector3(
            -0.15,
            THREE.MathUtils.lerp(0.032, 0.068, slideR),
            THREE.MathUtils.lerp(0.52, 0.8, slideR),
          ),
          elbowPoleL: new THREE.Vector3(0.92, 0.25, 0.28).normalize(),
          elbowPoleR: new THREE.Vector3(-0.92, 0.25, 0.28).normalize(),
          kneePoleL: new THREE.Vector3(0.04, 0.95, 0.3).normalize(),
          kneePoleR: new THREE.Vector3(-0.04, 0.95, 0.3).normalize(),
          footForwardL: new THREE.Vector3(
            0,
            THREE.MathUtils.lerp(0.15, 0.88, slideL),
            THREE.MathUtils.lerp(0.99, 0.47, slideL),
          ).normalize(),
          footForwardR: new THREE.Vector3(
            0,
            THREE.MathUtils.lerp(0.15, 0.88, slideR),
            THREE.MathUtils.lerp(0.99, 0.47, slideR),
          ).normalize(),
          headForward: new THREE.Vector3(0, 0.98, 0.2).normalize(),
        };
        return { pose, phaseIndex, contraction01: 0.4 + 0.45 * amt, cycle01 };
      }

      case 'schroth_axial_wall_traction': {
        eq.use('studioWall');
        const elong = isHold ? 0.86 + 0.08 * sin : wave * rom;
        const pose = makeStandingBase(0.875 + elong * 0.01, 0, 0.17);
        pose.pelvis.z = -0.18;
        pose.ribcage.z = -0.18;
        pose.head.z = -0.18;
        pose.ribcage.y += elong * 0.016;
        pose.head.y += elong * 0.028;
        pose.spineMid = computeCurvedSpineMid(
          pose.pelvis,
          pose.ribcage,
          pose.torsoForward,
          0.024 * elong,
        );
        pose.footL.set(0.17, 0.006, 0.02);
        pose.footR.set(-0.17, 0.006, 0.02);
        pose.handL.set(0.36 + elong * 0.1, 1.54 + elong * 0.24, -0.14);
        if (variant === 1) {
          pose.handR.set(-0.46 - elong * 0.06, 1.16 + elong * 0.08, -0.12);
        } else {
          pose.handR.set(-0.36 - elong * 0.1, 1.54 + elong * 0.24, -0.14);
        }
        pose.elbowPoleL.set(0.88, -0.44, 0.16).normalize();
        pose.elbowPoleR.set(-0.88, -0.44, 0.16).normalize();
        pose.handPostureL = 'flat';
        pose.handPostureR = 'flat';
        pose.handPalmNormalL = new THREE.Vector3(0.2, 0, -0.98).normalize();
        pose.handPalmNormalR = new THREE.Vector3(-0.2, 0, -0.98).normalize();
        pose.headForward = new THREE.Vector3(0, -0.05 * elong, 0.998).normalize();
        if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
        return { pose, phaseIndex, contraction01: 0.5 + 0.45 * elong, cycle01 };
      }

      case 'osteogenic_heel_drop': {
        showTurfTrack(eq, { showGrid: true, showLane: false });
        const rise = isHold
          ? 0.9 + 0.05 * sin
          : keyframes(t, [
              [0, 0],
              [0.5, 1],
              [0.62, 1],
              [0.76, 0],
              [0.86, 0],
            ]) * rom;
        const settle = isHold
          ? 0
          : keyframes(t, [
              [0, 0],
              [0.74, 0],
              [0.81, 1],
              [0.92, 0],
            ]) *
            0.015 *
            rom;
        const liftY = rise * 0.078;
        const pose = makeStandingBase(0.88 + liftY - settle, 0.015, 0.16);
        pose.footL.set(0.16, 0.014 + liftY, 0.02);
        pose.footR.set(-0.16, 0.014 + liftY, 0.02);
        const footFwd = new THREE.Vector3(0, -rise * 0.42, 1).normalize();
        pose.footForwardL = footFwd;
        pose.footForwardR = footFwd.clone();
        if (variant === 1) {
          pose.handL.set(0.2, pose.pelvis.y + 0.07, 0.04);
          pose.handR.set(-0.2, pose.pelvis.y + 0.07, 0.04);
          pose.elbowPoleL.set(0.95, 0.05, -0.3).normalize();
          pose.elbowPoleR.set(-0.95, 0.05, -0.3).normalize();
        } else {
          pose.handL.set(0.28, pose.pelvis.y + 0.08, 0.12);
          pose.handR.set(-0.28, pose.pelvis.y + 0.08, 0.12);
          pose.elbowPoleL.set(0.55, -0.45, -0.7).normalize();
          pose.elbowPoleR.set(-0.55, -0.45, -0.7).normalize();
        }
        if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
        const ph: 0 | 1 | 2 | 3 = t < 0.5 ? 0 : t < 0.64 ? 1 : t < 0.82 ? 2 : 3;
        return { pose, phaseIndex: ph, contraction01: 0.45 + 0.5 * rise, cycle01 };
      }

      case 'frozen_shoulder_pendulum': {
        eq.floorMat.visible = true;
        const s = variant === 1 ? -1 : 1;
        const rockX = cos * 0.018 * rom;
        const rockZ = sin * 0.018 * rom;
        const pose = makeStandingBase(0.78, 0.9, 0.2);
        pose.pelvis.set(rockX, 0.78, -0.06 + rockZ);
        pose.ribcage.x += rockX;
        pose.ribcage.z += -0.06 + rockZ;
        pose.head.x += rockX;
        pose.head.z += -0.06 + rockZ;
        const frontFoot = new THREE.Vector3(-s * 0.2, 0.028, 0.28);
        const rearFoot = new THREE.Vector3(s * 0.2, 0.028, -0.28);
        const pendHand = new THREE.Vector3(
          s * 0.24 + cos * 0.105 * rom,
          0.54,
          0.31 + sin * 0.105 * rom,
        );
        const braceHand = new THREE.Vector3(-s * 0.22, 0.58, 0.23);
        const pendPole = new THREE.Vector3(s * 0.55, 0.15, -0.82).normalize();
        const bracePole = new THREE.Vector3(-s * 0.88, 0.35, -0.32).normalize();
        if (s === 1) {
          pose.footL.copy(rearFoot);
          pose.footR.copy(frontFoot);
          pose.handL.copy(pendHand);
          pose.handR.copy(braceHand);
          pose.elbowPoleL.copy(pendPole);
          pose.elbowPoleR.copy(bracePole);
        } else {
          pose.footL.copy(frontFoot);
          pose.footR.copy(rearFoot);
          pose.handL.copy(braceHand);
          pose.handR.copy(pendHand);
          pose.elbowPoleL.copy(bracePole);
          pose.elbowPoleR.copy(pendPole);
        }
        pose.headForward = new THREE.Vector3(0, -0.78, 0.62).normalize();
        if (equip !== 'none') {
          mountHeldEquipment(eq, pose, equip, {
            activeSide: s === 1 ? 'L' : 'R',
            grip: 'neutral',
            kbMode: 'hang',
          });
        }
        return { pose, phaseIndex: swingPhase(t), contraction01: 0.32, cycle01 };
      }

      case 'band_joint_distraction': {
        eq.floorMat.visible = true;
        const band = eq.use('resistanceBand');
        const rock = isHold ? 0.86 + 0.08 * sin : wave * rom;
        const pose = makeHalfKneelingBase(0.08 + rock * 0.08, false);
        const fwd = rock * 0.14;
        const drop = rock * 0.024;
        pose.pelvis.z += fwd;
        pose.pelvis.y -= drop;
        pose.ribcage.z += fwd;
        pose.ribcage.y -= drop;
        pose.head.z += fwd;
        pose.head.y -= drop;
        pose.footL.set(0.18, 0.028, 0.42);
        pose.footR.set(-0.14, 0.105, -0.44);
        pose.handL.set(0.21, pose.pelvis.y + 0.08, pose.pelvis.z + 0.03);
        pose.handR.set(-0.21, pose.pelvis.y + 0.08, pose.pelvis.z + 0.03);
        pose.elbowPoleL.set(0.95, 0.08, -0.3).normalize();
        pose.elbowPoleR.set(-0.95, 0.08, -0.3).normalize();
        if (variant === 1) {
          const c = new THREE.Vector3(0.145, pose.pelvis.y - 0.025, pose.pelvis.z + 0.17);
          const anchor = new THREE.Vector3(0.74, 0.14, c.z - 0.26);
          positionBandBetween(band, [
            anchor,
            new THREE.Vector3(c.x + 0.115, c.y + 0.08, c.z - 0.01),
            new THREE.Vector3(c.x - 0.06, c.y + 0.11, c.z + 0.04),
            new THREE.Vector3(c.x - 0.085, c.y - 0.095, c.z - 0.01),
            anchor,
          ]);
        } else {
          const ankleZ = 0.42 + rock * 0.035;
          const anchor = new THREE.Vector3(0.36, 0.095, -0.68);
          positionBandBetween(band, [
            anchor,
            new THREE.Vector3(0.24, 0.125, ankleZ + 0.055),
            new THREE.Vector3(0.12, 0.125, ankleZ + 0.055),
            anchor,
          ]);
        }
        return { pose, phaseIndex, contraction01: 0.45 + 0.4 * rock, cycle01 };
      }

      // ---------------------------------------------------------------------
      // 2. TACTICAL ATHLETE (ACFT), ARMLIFTING, HIGHLAND & ERGO MICRO-BREAKS
      // ---------------------------------------------------------------------
      case 'tactical_hand_release_pushup': {
        eq.floorMat.visible = true;
        const press = isHold
          ? 0.04 + 0.02 * sin
          : keyframes(t, [
              [0, 1],
              [0.28, 0],
              [0.7, 0],
            ]);
        const sweep = isHold
          ? 0.95 + 0.05 * sin
          : keyframes(t, [
              [0, 0],
              [0.3, 0],
              [0.48, 1],
              [0.54, 1],
              [0.7, 0],
            ]) * rom;
        const ang = THREE.MathUtils.lerp(0.025, 0.29, press);
        const handX = 0.28 + sweep * 0.4;
        const handLiftArc = sweep * 0.068 + Math.sin(sweep * Math.PI) * 0.028;
        const handY = 0.034 + (1 - press) * handLiftArc;
        const handZ = 0.44 + sweep * (variant === 1 ? 0.07 : 0);
        const pose = makeStraightPlankPose({
          ang,
          surfaceY: 0.024,
          footZ: -0.82,
          stanceHalf: 0.12,
          handL: new THREE.Vector3(handX, handY, handZ),
          handR: new THREE.Vector3(-handX, handY, handZ),
          elbowPoleL: new THREE.Vector3(0.68, 0.58 - sweep * 0.34, -0.45).normalize(),
          elbowPoleR: new THREE.Vector3(-0.68, 0.58 - sweep * 0.34, -0.45).normalize(),
        });
        pose.handPalmNormalL = V_Y.clone();
        pose.handPalmNormalR = V_Y.clone();
        pose.handForwardL = V_Z.clone();
        pose.handForwardR = V_Z.clone();
        const ph: 0 | 1 | 2 | 3 = t < 0.28 ? 0 : t < 0.52 ? 1 : t < 0.72 ? 2 : 3;
        return { pose, phaseIndex: ph, contraction01: 0.65 + 0.35 * (1 - press), cycle01 };
      }

      case 'tactical_overhead_yeet_throw': {
        showTurfTrack(eq, { showGrid: true, showLane: true });
        const launch = isHold
          ? 0.92 + 0.04 * sin
          : keyframes(t, [
              [0, 0],
              [0.18, 0],
              [0.52, 1],
              [0.64, 1],
            ]) * rom;
        const heelLift = Math.max(0, (launch - 0.55) / 0.45) ** 2 * 0.055;
        const pelvisY = THREE.MathUtils.lerp(0.64, 0.92, launch) + heelLift;
        const lean = THREE.MathUtils.lerp(0.58, -0.18, launch);
        const pelvisZ = THREE.MathUtils.lerp(-0.1, 0.04, launch);
        const pose = makeStandingBase(pelvisY, lean, 0.3);
        pose.pelvis.z += pelvisZ;
        pose.ribcage.z += pelvisZ;
        pose.head.z += pelvisZ;
        pose.spineMid = computeCurvedSpineMid(
          pose.pelvis,
          pose.ribcage,
          pose.torsoForward,
          THREE.MathUtils.lerp(-0.01, 0.036, launch),
        );
        pose.footL.set(0.3, 0.014 + heelLift, 0.02);
        pose.footR.set(-0.3, 0.014 + heelLift, 0.02);
        pose.kneePoleL.set(0.52, 0.2, 0.83).normalize();
        pose.kneePoleR.set(-0.52, 0.2, 0.83).normalize();
        // Wide forward-to-high-overhead circular sweep keeping ball >= 18cm clear of head/face
        pose.shoulderLiftL = 0.048 * launch;
        pose.shoulderLiftR = 0.048 * launch;
        const arcZ = Math.sin(Math.pow(launch, 0.68) * Math.PI) * 0.46;
        const handY = THREE.MathUtils.lerp(0.48, 1.95, launch);
        const handZ = THREE.MathUtils.lerp(0.34, 0.06, launch) + arcZ;
        const gripX = variant === 1 ? 0.19 : 0.16;
        pose.handL.set(gripX, handY, handZ);
        pose.handR.set(-gripX, handY, handZ);
        pose.elbowPoleL.set(0.78, -0.35, -0.52).normalize();
        pose.elbowPoleR.set(-0.78, -0.35, -0.52).normalize();
        pose.headForward = new THREE.Vector3(
          0,
          THREE.MathUtils.lerp(-0.28, 0.45, launch),
          0.89,
        ).normalize();
        if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
        const ph: 0 | 1 | 2 | 3 = t < 0.2 ? 0 : t < 0.52 ? 1 : t < 0.68 ? 2 : 3;
        return { pose, phaseIndex: ph, contraction01: 0.5 + 0.5 * launch, cycle01 };
      }

      case 'tactical_low_crawl': {
        eq.floorMat.visible = true;
        const s = variant === 1 ? -sin : sin;
        const c = variant === 1 ? -cos : cos;
        const sway = s * 0.03 * rom;
        const liftArmL = isHold ? 0 : Math.max(0, c) ** 2 * 0.045 * rom;
        const liftArmR = isHold ? 0 : Math.max(0, -c) ** 2 * 0.045 * rom;
        const pose: RigPose = {
          pelvis: new THREE.Vector3(sway, 0.245, -0.18),
          ribcage: new THREE.Vector3(-sway * 0.6, 0.265, 0.26),
          head: new THREE.Vector3(-sway * 0.3, 0.305, 0.45),
          torsoForward: new THREE.Vector3(0, -0.995, 0.08).normalize(),
          torsoRight: new THREE.Vector3(-1, 0, 0),
          handL: new THREE.Vector3(0.28, 0.055 + liftArmL, 0.48 + s * 0.14 * rom),
          handR: new THREE.Vector3(-0.28, 0.055 + liftArmR, 0.48 - s * 0.14 * rom),
          footL: new THREE.Vector3(0.32, 0.08 + liftArmR * 0.5, -0.66 - s * 0.15 * rom),
          footR: new THREE.Vector3(-0.32, 0.08 + liftArmL * 0.5, -0.66 + s * 0.15 * rom),
          elbowPoleL: new THREE.Vector3(0.92, 0.16, -0.36).normalize(),
          elbowPoleR: new THREE.Vector3(-0.92, 0.16, -0.36).normalize(),
          kneePoleL: new THREE.Vector3(0.95, -0.06, 0.3).normalize(),
          kneePoleR: new THREE.Vector3(-0.95, -0.06, 0.3).normalize(),
          footForwardL: new THREE.Vector3(0.75, -0.42, -0.5).normalize(),
          footForwardR: new THREE.Vector3(-0.75, -0.42, -0.5).normalize(),
          headForward: new THREE.Vector3(0, -0.38, 0.92).normalize(),
          handPostureL: 'flat',
          handPostureR: 'flat',
          handPalmNormalL: V_Y.clone(),
          handPalmNormalR: V_Y.clone(),
          handForwardL: V_Z.clone(),
          handForwardR: V_Z.clone(),
        };
        return { pose, phaseIndex: swingPhase(t), contraction01: 0.78, cycle01 };
      }

      case 'tactical_casualty_drag': {
        showTurfTrack(eq, { scrollCycle: t, scrollDir: 1, showGrid: false, showLane: true });
        const s = -sin;
        const pulseL = isHold ? 0 : Math.max(0, cos) ** 2;
        const pulseR = isHold ? 0 : Math.max(0, -cos) ** 2;
        const pelvisY = 0.74 - 0.015 * (pulseL + pulseR);
        const pose = makeStandingBase(pelvisY, -0.16, 0.21);
        pose.footL.set(0.21, 0.014 + pulseL * 0.075 * rom, 0.1 + s * 0.17 * rom);
        pose.footR.set(-0.21, 0.014 + pulseR * 0.075 * rom, 0.1 - s * 0.17 * rom);
        const gripW = variant === 1 ? 0.16 : 0.22;
        pose.handL.set(gripW, pelvisY + 0.13, 0.28 - pulseL * 0.02);
        pose.handR.set(-gripW, pelvisY + 0.13, 0.28 - pulseR * 0.02);
        pose.elbowPoleL.set(0.58, -0.25, -0.77).normalize();
        pose.elbowPoleR.set(-0.58, -0.25, -0.77).normalize();
        pose.handPostureL = 'grip';
        pose.handPostureR = 'grip';
        pose.headForward = new THREE.Vector3(0, -0.24, 0.97).normalize();
        if (equip !== 'none') {
          mountHeldEquipment(eq, pose, equip, { grip: 'neutral', pulleyY: 0.42 });
        }
        return { pose, phaseIndex: swingPhase(t), contraction01: 0.84, cycle01 };
      }

      case 'tactical_ruck_step_march': {
        showTurfTrack(eq, { scrollCycle: t, scrollDir: -1, showGrid: false, showLane: true });
        const pulseL = isHold ? 0 : Math.max(0, cos) ** 2;
        const pulseR = isHold ? 0 : Math.max(0, -cos) ** 2;
        const stepH = (variant === 1 ? 0.19 : 0.125) * rom;
        const pelvisY =
          0.87 - 0.016 * Math.abs(sin) + (variant === 1 ? 0.018 * (pulseL + pulseR) : 0);
        const pose = makeStandingBase(pelvisY, 0.09, 0.17);
        pose.footL.set(0.17, 0.014 + pulseL * stepH, sin * 0.19 * rom);
        pose.footR.set(-0.17, 0.014 + pulseR * stepH, -sin * 0.19 * rom);
        // Grip imaginary pack straps at outer upper chest with elbows wide/down (>=15cm clear of chest)
        pose.handL.set(0.28, pose.ribcage.y - 0.05, pose.ribcage.z + 0.22);
        pose.handR.set(-0.28, pose.ribcage.y - 0.05, pose.ribcage.z + 0.22);
        pose.elbowPoleL.set(0.78, -0.6, -0.18).normalize();
        pose.elbowPoleR.set(-0.78, -0.6, -0.18).normalize();
        pose.handPostureL = 'grip';
        pose.handPostureR = 'grip';
        applyThumbGrip(pose, V_Y, V_Y);
        if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
        return {
          pose,
          phaseIndex: swingPhase(t),
          contraction01: 0.72 + 0.15 * (pulseL + pulseR),
          cycle01,
        };
      }

      case 'armlifting_hub_pinch_lift': {
        const s = variant === 1 ? -1 : 1;
        const activeSide: 'L' | 'R' = variant === 1 ? 'R' : 'L';
        const lift = isHold ? 0.92 + 0.03 * sin : 1 - depth * rom;
        const pelvisY = THREE.MathUtils.lerp(0.63, 0.88, lift);
        const lean = THREE.MathUtils.lerp(0.4, -0.02, lift);
        const pose = makeStandingBase(pelvisY, lean, 0.3);
        const pelZ = -(1 - lift) * 0.08;
        pose.pelvis.z += pelZ;
        pose.ribcage.z += pelZ;
        pose.head.z += pelZ;
        pose.kneePoleL.set(0.48, 0.18, 0.86).normalize();
        pose.kneePoleR.set(-0.48, 0.18, 0.86).normalize();
        pose.footForwardL = new THREE.Vector3(0.22, 0, 0.975).normalize();
        pose.footForwardR = new THREE.Vector3(-0.22, 0, 0.975).normalize();
        const workPos = new THREE.Vector3(s * 0.05, THREE.MathUtils.lerp(0.38, 0.84, lift), 0.22);
        const offPos = new THREE.Vector3(-s * (0.48 + (1 - lift) * 0.06), pelvisY + 0.24, 0.12);
        if (s === 1) {
          pose.handL.copy(workPos);
          pose.handR.copy(offPos);
          pose.elbowPoleL.set(0.55, 0.1, -0.82).normalize();
          pose.elbowPoleR.set(-0.65, -0.55, -0.52).normalize();
        } else {
          pose.handL.copy(offPos);
          pose.handR.copy(workPos);
          pose.elbowPoleL.set(0.65, -0.55, -0.52).normalize();
          pose.elbowPoleR.set(-0.55, 0.1, -0.82).normalize();
        }
        pose.handPostureL = 'grip';
        pose.handPostureR = 'grip';
        if (equip === 'plate') {
          const pl = eq.use('weightPlate');
          const activeHand = s === 1 ? pose.handL : pose.handR;
          pl.root.position.set(activeHand.x, activeHand.y - 0.19, activeHand.z);
          pl.root.rotation.set(0, Math.PI / 2, 0);
        } else if (equip !== 'none') {
          mountHeldEquipment(eq, pose, equip, {
            activeSide,
            grip: 'neutral',
            kbMode: 'hang',
          });
        }
        return { pose, phaseIndex, contraction01: 0.65 + 0.35 * lift, cycle01 };
      }

      case 'armlifting_thick_bar_hold': {
        const micro = sin * 0.007;
        const pull = !isHold && variant === 1 ? 1 - depth * 0.25 * rom : 1;
        const pelvisY = THREE.MathUtils.lerp(0.78, 0.88, pull) + micro;
        const lean = THREE.MathUtils.lerp(0.22, -0.035, pull) + cos * 0.006;
        const pose = makeStandingBase(pelvisY, lean, 0.2);
        pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.022);
        pose.shoulderLiftL = -0.015;
        pose.shoulderLiftR = -0.015;
        const barY = THREE.MathUtils.lerp(0.68, 0.84, pull) + micro;
        pose.handL.set(0.27, barY, 0.21);
        pose.handR.set(-0.27, barY, 0.21);
        pose.elbowPoleL.set(0.45, -0.1, -0.89).normalize();
        pose.elbowPoleR.set(-0.45, -0.1, -0.89).normalize();
        mountHeldEquipment(eq, pose, equip === 'none' ? 'barbell' : equip, { grip: 'pronated' });
        return { pose, phaseIndex, contraction01: 0.88 + 0.08 * wave, cycle01 };
      }

      case 'highland_weight_over_bar': {
        showTurfTrack(eq, { showGrid: true, showLane: false });
        const drive = isHold ? 0.92 + 0.04 * sin : 1 - depth * rom;
        const heelLift = Math.max(0, (drive - 0.6) / 0.4) ** 2 * 0.05;
        const pelvisY = THREE.MathUtils.lerp(0.65, 0.92, drive) + heelLift;
        const lean = THREE.MathUtils.lerp(0.64, -0.14, drive);
        const pelvisZ = -(1 - drive) * 0.11;
        const pose = makeStandingBase(pelvisY, lean, 0.31);
        pose.pelvis.z += pelvisZ;
        pose.ribcage.z += pelvisZ;
        pose.head.z += pelvisZ;
        pose.footL.set(0.31, 0.014 + heelLift, 0.02);
        pose.footR.set(-0.31, 0.014 + heelLift, 0.02);
        pose.kneePoleL.set(0.5, 0.2, 0.84).normalize();
        pose.kneePoleR.set(-0.5, 0.2, 0.84).normalize();
        const arcZ = Math.sin(drive * Math.PI) * 0.34;
        const handY = THREE.MathUtils.lerp(0.44, 1.88, drive);
        const handZ = THREE.MathUtils.lerp(0.22, 0.02, drive) + arcZ;
        if (variant === 1) {
          pose.handL.set(0.16, handY, handZ);
          pose.handR.set(-0.16, handY, handZ);
        } else {
          pose.handL.set(THREE.MathUtils.lerp(0.06, 0.2, drive), handY, handZ);
          pose.handR.set(-0.44, THREE.MathUtils.lerp(0.84, 1.32, drive), 0.16);
        }
        pose.elbowPoleL.set(0.75, -0.35, -0.56).normalize();
        pose.elbowPoleR.set(-0.75, -0.35, -0.56).normalize();
        pose.headForward = new THREE.Vector3(
          0,
          THREE.MathUtils.lerp(-0.25, 0.5, drive),
          0.86,
        ).normalize();
        if (equip !== 'none') {
          mountHeldEquipment(eq, pose, equip, {
            activeSide: variant === 1 ? 'both' : 'L',
            kbMode: 'hang',
          });
        }
        return { pose, phaseIndex, contraction01: 0.55 + 0.45 * drive, cycle01 };
      }

      case 'highland_sheaf_fork_toss': {
        showTurfTrack(eq, { showGrid: true, showLane: false });
        const s = variant === 1 ? -1 : 1;
        const toss = isHold ? 0.92 + 0.04 * sin : 1 - depth * rom;
        const pelvisX = s * THREE.MathUtils.lerp(-0.08, 0.07, toss);
        const pelvisY = THREE.MathUtils.lerp(0.72, 0.91, toss);
        const pelvisZ = THREE.MathUtils.lerp(-0.05, 0.02, toss);
        const lean = THREE.MathUtils.lerp(0.46, -0.1, toss);
        const yaw = s * THREE.MathUtils.lerp(-0.56, 0.5, toss);
        const pose = makeStandingBase(pelvisY, 0, 0.28);
        applyRotatedTrunk(pose, new THREE.Vector3(pelvisX, pelvisY, pelvisZ), lean, yaw);
        pose.footL.set(0.28, 0.014, s === 1 ? 0.08 : -0.05);
        pose.footR.set(-0.28, 0.014, s === 1 ? -0.05 : 0.08);
        pose.kneePoleL.set(0.35, 0.15, 0.92).normalize();
        pose.kneePoleR.set(-0.35, 0.15, 0.92).normalize();
        const arcZ = Math.sin(toss * Math.PI) * 0.28;
        const leadHand = new THREE.Vector3(
          s * THREE.MathUtils.lerp(-0.06, 0.42, toss),
          THREE.MathUtils.lerp(0.54, 1.78, toss),
          THREE.MathUtils.lerp(0.36, 0.18, toss) + arcZ,
        );
        const rearHand = new THREE.Vector3(
          s * THREE.MathUtils.lerp(-0.4, 0.04, toss),
          THREE.MathUtils.lerp(0.62, 1.64, toss),
          THREE.MathUtils.lerp(0.28, 0.22, toss) + arcZ,
        );
        if (s === 1) {
          pose.handL.copy(leadHand);
          pose.handR.copy(rearHand);
        } else {
          pose.handL.copy(rearHand);
          pose.handR.copy(leadHand);
        }
        pose.elbowPoleL.set(0.38, -0.82, -0.42).normalize();
        pose.elbowPoleR.set(-0.38, -0.82, -0.42).normalize();
        pose.headForward = new THREE.Vector3(
          Math.sin(yaw) * 0.7,
          THREE.MathUtils.lerp(-0.22, 0.42, toss),
          Math.cos(yaw) * 0.85,
        ).normalize();
        if (equip !== 'none') mountHeldEquipment(eq, pose, equip);
        return { pose, phaseIndex, contraction01: 0.5 + 0.5 * toss, cycle01 };
      }

      case 'ergo_desk_wrist_tendon_glide': {
        eq.flatBench.visible = true;
        const pose = makeSeatedBase(0.59, 0.35, 0.03, 0.8, 0.25);
        const phaseR = variant === 1 ? -1 : 1;
        pose.handL.set(0.24, 1.01 + sin * 0.025 * rom, 0.78);
        pose.handR.set(-0.24, 1.01 + sin * phaseR * 0.025 * rom, 0.78);
        pose.elbowPoleL.set(0.35, -0.86, -0.36).normalize();
        pose.elbowPoleR.set(-0.35, -0.86, -0.36).normalize();
        const pitchL = sin * 0.72 * rom;
        const pitchR = sin * phaseR * 0.72 * rom;
        pose.knucklesL = new THREE.Vector3(0.04, pitchL, 0.96).normalize();
        pose.knucklesR = new THREE.Vector3(-0.04, pitchR, 0.96).normalize();
        pose.handRollL = cos * 1.1 * rom;
        pose.handRollR = -cos * phaseR * 1.1 * rom;
        if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
        return {
          pose,
          phaseIndex: swingPhase(t),
          contraction01: 0.45 + 0.35 * Math.abs(sin),
          cycle01,
        };
      }

      case 'ergo_desk_thoracic_extension': {
        eq.flatBench.visible = true;
        const arch = isHold ? 0.86 + 0.08 * sin : wave * rom;
        const lean = 0.04 - arch * 0.26;
        const pose = makeSeatedBase(0.59, 0.35, lean, 0.8, 0.25);
        pose.pelvisForward = V_Z.clone();
        pose.spineMid = computeCurvedSpineMid(
          pose.pelvis,
          pose.ribcage,
          pose.torsoForward,
          0.044 * arch,
        );
        pose.headForward = new THREE.Vector3(
          0,
          Math.sin(arch * 0.34),
          Math.cos(arch * 0.34),
        ).normalize();
        // Keep hands outside ears/temples and elbows flared wide so forearms/hands NEVER clip head
        const openW = variant === 1 ? 0.21 : 0.18;
        pose.handL.set(openW, pose.head.y + 0.01, pose.head.z - 0.02);
        pose.handR.set(-openW, pose.head.y + 0.01, pose.head.z - 0.02);
        pose.elbowPoleL.set(0.95, 0.14 + arch * 0.18, 0.12 - arch * 0.34).normalize();
        pose.elbowPoleR.set(-0.95, 0.14 + arch * 0.18, 0.12 - arch * 0.34).normalize();
        return { pose, phaseIndex, contraction01: 0.4 + 0.45 * arch, cycle01 };
      }

      case 'ergo_standing_hip_shift': {
        showTurfTrack(eq, { showGrid: true, showLane: false });
        const hipX = sin * 0.105 * rom;
        const hipZ = (variant === 1 ? 0.015 * sin : 0.065 * cos) * rom;
        const pelvisY = 0.875 - Math.abs(sin) * 0.015;
        const pose = makeStandingBase(pelvisY, 0.01, 0.22);
        pose.pelvis.set(hipX, pelvisY, hipZ);
        const spineDir = new THREE.Vector3(-hipX * 0.16, 0.44, -hipZ * 0.14).normalize();
        pose.ribcage.copy(pose.pelvis).addScaledVector(spineDir, 0.44);
        pose.head.copy(pose.pelvis).addScaledVector(spineDir, 0.64);
        pose.footL.set(0.22, 0.014, 0.02);
        pose.footR.set(-0.22, 0.014, 0.02);
        pose.handL.set(pose.pelvis.x + 0.2, pose.pelvis.y + 0.07, pose.pelvis.z + 0.02);
        pose.handR.set(pose.pelvis.x - 0.2, pose.pelvis.y + 0.07, pose.pelvis.z + 0.02);
        pose.elbowPoleL.set(0.95, 0.05, -0.3).normalize();
        pose.elbowPoleR.set(-0.95, 0.05, -0.3).normalize();
        return {
          pose,
          phaseIndex: swingPhase(t),
          contraction01: 0.4 + 0.3 * Math.abs(sin),
          cycle01,
        };
      }

      case 'travel_seated_dvt_pump': {
        eq.flatBench.visible = true;
        // Seated near front third of flatBench so thighL/R stay cleanly above & forward of pad (0 clipping)
        const pose = makeSeatedBase(0.595, 0.36, 0.02, 0.8, 0.25);
        const pumpL = isHold ? 0.8 + 0.1 * sin : Math.max(0, sin) ** 2 * rom;
        const pumpR = isHold ? 0 : Math.max(0, -sin) ** 2 * rom;
        const kneeLift = variant === 1 ? 0.065 : 0.145;
        pose.footL.set(0.25, 0.014 + pumpL * kneeLift + pumpR * 0.045, 0.8 + pumpL * 0.04);
        pose.footR.set(-0.25, 0.014 + pumpR * kneeLift + pumpL * 0.045, 0.8 + pumpR * 0.04);
        pose.footForwardL = new THREE.Vector3(0.04, pumpL * 0.52 - pumpR * 0.34, 0.92).normalize();
        pose.footForwardR = new THREE.Vector3(-0.04, pumpR * 0.52 - pumpL * 0.34, 0.92).normalize();
        pose.kneePoleL.set(0.14, 0.48, 0.86).normalize();
        pose.kneePoleR.set(-0.14, 0.48, 0.86).normalize();
        pose.shoulderLiftL = 0.022 * sin * rom;
        pose.shoulderLiftR = 0.022 * sin * rom;
        pose.shoulderProtractL = 0.022 * cos * rom;
        pose.shoulderProtractR = 0.022 * cos * rom;
        pose.handL.set(0.29, 0.77 + sin * 0.022, 0.54 + cos * 0.018);
        pose.handR.set(-0.29, 0.77 + sin * 0.022, 0.54 + cos * 0.018);
        pose.elbowPoleL.set(0.62, -0.55, -0.56).normalize();
        pose.elbowPoleR.set(-0.62, -0.55, -0.56).normalize();
        return {
          pose,
          phaseIndex: swingPhase(t),
          contraction01: 0.45 + 0.35 * (pumpL + pumpR),
          cycle01,
        };
      }

      default: {
        const _exhaustive: never = kind;
        return _exhaustive;
      }
    }
  };
}
