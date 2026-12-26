import {
  computeCurvedSpineMid,
  makeStandingBase,
  positionBandBetween,
  swingPhase,
  type AnimationFrameOutput,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import {
  makeHalfKneelingBase,
  transformPoseWorld,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  V_Y,
  lerp,
  mountClinicalHeldEquip,
  outClinical,
  placeClinicalBandPost,
  placeWallFace,
  v,
  type ClinicalEquipKind,
} from '@/reboot/workout/studio3d/animations/builders3/clinical/shared';

export type RehabPostureKind =
  | 'postpartum_knee_fallout'
  | 'postpartum_supine_heel_slide'
  | 'schroth_axial_wall_traction'
  | 'frozen_shoulder_pendulum'
  | 'band_joint_distraction';

export type RehabPostureStyle =
  // Postpartum & Supine
  | 'knee_fallout'
  | 'tva_corset_hold'
  | 'banded_knee_fallout'
  | 'reclined_butterfly'
  | 'heel_slide'
  | 'roller_heel_slide'
  | 'morning_yawn_hug'
  | 'heel_prop_extension'
  | 'acl_quad_set'
  | 'single_foot_pelvic_tilt'
  // Schroth & Wall Axial
  | 'wall_axial'
  | 'wall_puppy_melt'
  | 'wall_pelvic_clock'
  | 'heaven_earth_press'
  | 'overhead_band_lat_bully'
  // Shoulder Pendulum
  | 'pendulum_cw'
  | 'pendulum_ccw'
  | 'pendulum_sagittal'
  | 'pendulum_band'
  // Band Joint Distraction & Camel Strap
  | 'ankle_talocrural'
  | 'hip_lateral'
  | 'hip_anterior'
  | 'hip_posterior'
  | 'hip_pigeon_er'
  | 'hip_90_90_ir'
  | 'camel_thigh_strap';

export type RehabPostureArgs = {
  kind: RehabPostureKind;
  style?: RehabPostureStyle;
  equip: ClinicalEquipKind;
  rom: number;
  isHold: boolean;
  variant: number;
};

export function evalRehabPosture(
  ctx: ExerciseAnimContext,
  args: RehabPostureArgs,
): AnimationFrameOutput {
  const { kind, equip, rom, isHold, variant } = args;
  const { phaseIndex, cycle01, eq } = ctx;
  const t = ((cycle01 % 1) + 1) % 1;
  const rad = t * Math.PI * 2;
  const sin = Math.sin(rad);
  const cos = Math.cos(rad);
  const wave = 0.5 - 0.5 * cos;

  // -------------------------------------------------------------------------
  // 1. POSTPARTUM KNEE FALLOUT, TVA CORSET & RECLINED BUTTERFLY
  // -------------------------------------------------------------------------
  if (kind === 'postpartum_knee_fallout') {
    eq.floorMat.visible = true;
    const style: RehabPostureStyle =
      args.style ??
      (equip === 'band_knees'
        ? 'banded_knee_fallout'
        : isHold && rom < 0.3
          ? 'tva_corset_hold'
          : 'knee_fallout');

    if (style === 'tva_corset_hold') {
      const br = sin * 0.014;
      const pose: RigPose = {
        pelvis: v(0, 0.19, 0.06),
        ribcage: v(0, 0.21 + br, -0.38),
        head: v(0, 0.23, -0.58),
        torsoForward: v(0, 1, 0),
        torsoRight: v(-1, 0, 0),
        handL: v(0.14, 0.31, 0.02),
        handR: v(-0.14, 0.31, 0.02),
        footL: v(0.16, 0.032, 0.56),
        footR: v(-0.16, 0.032, 0.56),
        elbowPoleL: v(0.92, 0.22, 0.32).normalize(),
        elbowPoleR: v(-0.92, 0.22, 0.32).normalize(),
        kneePoleL: v(0.04, 0.94, 0.33).normalize(),
        kneePoleR: v(-0.04, 0.94, 0.33).normalize(),
        headForward: v(0, 0.98, 0.2).normalize(),
      };
      return outClinical(ctx, pose, phaseIndex, 0.52 + 0.2 * Math.abs(sin));
    }

    if (style === 'reclined_butterfly') {
      // Bilateral knees opened wide into passive diamond butterfly hold, arms relaxed wide!
      const br = sin * 0.012;
      const openRad = (62 * Math.PI) / 180;
      const pose: RigPose = {
        pelvis: v(0, 0.19, 0.06),
        ribcage: v(0, 0.21 + br, -0.38),
        head: v(0, 0.23, -0.58),
        torsoForward: v(0, 1, 0),
        torsoRight: v(-1, 0, 0),
        handL: v(0.46, 0.12, -0.14),
        handR: v(-0.46, 0.12, -0.14),
        footL: v(0.055, 0.045, 0.54),
        footR: v(-0.055, 0.045, 0.54),
        elbowPoleL: v(0.88, -0.18, 0.44).normalize(),
        elbowPoleR: v(-0.88, -0.18, 0.44).normalize(),
        kneePoleL: v(Math.sin(openRad), Math.cos(openRad), 0.28).normalize(),
        kneePoleR: v(-Math.sin(openRad), Math.cos(openRad), 0.28).normalize(),
        headForward: v(0, 0.98, 0.2).normalize(),
      };
      return outClinical(ctx, pose, phaseIndex, 0.36);
    }

    const amt = isHold ? 0.9 + 0.06 * sin : wave * rom;
    const openL = variant === 1 ? 0 : amt;
    const openR = variant === 1 ? amt : 0;
    const maxRad = (36 * Math.PI) / 180;
    const angL = openL * maxRad;
    const angR = openR * maxRad;
    const pose: RigPose = {
      pelvis: v(0, 0.19, 0.06),
      ribcage: v(0, 0.21, -0.38),
      head: v(0, 0.23, -0.58),
      torsoForward: v(0, 1, 0),
      torsoRight: v(-1, 0, 0),
      handL: v(0.16, 0.315, 0.02),
      handR: v(-0.16, 0.315, 0.02),
      footL: v(0.16 + openL * 0.025, 0.032, 0.56),
      footR: v(-0.16 - openR * 0.025, 0.032, 0.56),
      elbowPoleL: v(0.92, 0.25, 0.28).normalize(),
      elbowPoleR: v(-0.92, 0.25, 0.28).normalize(),
      kneePoleL: v(0.02 + Math.sin(angL) * 0.94, Math.cos(angL) * 0.94, 0.34).normalize(),
      kneePoleR: v(-0.02 - Math.sin(angR) * 0.94, Math.cos(angR) * 0.94, 0.34).normalize(),
      headForward: v(0, 0.98, 0.2).normalize(),
    };
    if (style === 'banded_knee_fallout' || equip === 'band_knees') {
      const rig = solveRig(pose);
      const pL = rig.L.hip.clone().lerp(rig.L.knee, 0.8);
      const pR = rig.R.hip.clone().lerp(rig.R.knee, 0.8);
      const band = eq.use('resistanceBand');
      positionBandBetween(band, [
        pL.clone().add(v(0.095, 0.085, 0)),
        pR.clone().add(v(-0.095, 0.085, 0)),
        pR.clone().add(v(-0.095, -0.085, 0)),
        pL.clone().add(v(0.095, -0.085, 0)),
        pL.clone().add(v(0.095, 0.085, 0)),
      ]);
    }
    return outClinical(ctx, pose, phaseIndex, 0.38 + 0.45 * amt);
  }

  // -------------------------------------------------------------------------
  // 2. SUPINE HEEL SLIDE, LONGITUDINAL FOAM ROLLER, MORNING YAWN & HEEL PROP
  // -------------------------------------------------------------------------
  if (kind === 'postpartum_supine_heel_slide') {
    eq.floorMat.visible = true;
    const style: RehabPostureStyle =
      args.style ?? (equip === 'foam_roller' ? 'roller_heel_slide' : 'heel_slide');

    if (style === 'morning_yawn_hug') {
      // Full-body overhead axial stretch (0) <-> double knee hug (1)!
      const hug = wave * rom;
      const pose: RigPose = {
        pelvis: v(0, 0.19, 0.04),
        ribcage: v(0, 0.21, -0.4),
        head: v(0, 0.23, -0.6),
        torsoForward: v(0, 1, 0),
        torsoRight: v(-1, 0, 0),
        handL: v(lerp(0.24, 0.18, hug), lerp(0.14, 0.46, hug), lerp(-0.88, 0.06, hug)),
        handR: v(lerp(-0.24, -0.18, hug), lerp(0.14, 0.46, hug), lerp(-0.88, 0.06, hug)),
        footL: v(0.15, lerp(0.07, 0.32, hug), lerp(0.84, 0.34, hug)),
        footR: v(-0.15, lerp(0.07, 0.32, hug), lerp(0.84, 0.34, hug)),
        elbowPoleL: v(0.75, lerp(0.1, 0.35, hug), lerp(-0.65, 0.56, hug)).normalize(),
        elbowPoleR: v(-0.75, lerp(0.1, 0.35, hug), lerp(-0.65, 0.56, hug)).normalize(),
        kneePoleL: v(0.12, 0.94, 0.32).normalize(),
        kneePoleR: v(-0.12, 0.94, 0.32).normalize(),
        headForward: v(0, 0.98, 0.2).normalize(),
      };
      return outClinical(ctx, pose, phaseIndex, 0.35 + 0.35 * hug);
    }

    const onRoller = style === 'roller_heel_slide';
    const liftY = onRoller ? 0.15 : 0;
    if (onRoller) {
      const roller = eq.use('foamRoller');
      roller.root.rotation.set(0, Math.PI / 2, 0);
      roller.root.scale.set(1.65, 1, 1);
      roller.root.position.set(0, 0.088, -0.26);
    }

    if (style === 'single_foot_pelvic_tilt') {
      // Feldenkrais one-leg-long asymmetric pelvic clock: left foot presses into mat rolling left hip diagonally up & right
      const roll = wave * rom;
      const rollRad = roll * 0.36;
      const pose: RigPose = {
        pelvis: v(-roll * 0.045, 0.19 + roll * 0.065, 0.02),
        ribcage: v(-roll * 0.015, 0.21 + roll * 0.015, -0.42),
        head: v(0, 0.23, -0.62),
        torsoForward: v(0, 1, 0),
        torsoRight: v(-1, 0, 0),
        pelvisForward: v(-Math.sin(rollRad), Math.cos(rollRad), 0).normalize(),
        pelvisRight: v(-Math.cos(rollRad), -Math.sin(rollRad), 0).normalize(),
        handL: v(0.32, 0.1, -0.08),
        handR: v(-0.32, 0.1, -0.08),
        footL: v(0.18, 0.032, 0.54),
        footR: v(-0.18, 0.068, 0.84),
        elbowPoleL: v(0.92, 0.12, 0.36).normalize(),
        elbowPoleR: v(-0.92, 0.12, 0.36).normalize(),
        kneePoleL: v(0.06 - roll * 0.18, 0.94, 0.32).normalize(),
        kneePoleR: v(-0.04, 0.95, 0.3).normalize(),
        footForwardL: v(0, 0.18, 0.98).normalize(),
        footForwardR: v(0, 0.88, 0.47).normalize(),
        headForward: v(0, 0.98, 0.2).normalize(),
      };
      pose.spineMid = computeCurvedSpineMid(
        pose.pelvis,
        pose.ribcage,
        pose.torsoForward,
        0.025 * roll,
      );
      return outClinical(ctx, pose, phaseIndex, 0.38 + 0.4 * roll);
    }

    if (style === 'heel_prop_extension' || style === 'acl_quad_set') {
      const pulse = 0.92 + 0.05 * sin;
      const isProp = style === 'heel_prop_extension';
      if (isProp) {
        // Real cork yogaBlock elevating the distal left heel for low-load passive terminal extension
        const blk = eq.use('yogaBlock');
        blk.root.scale.set(0.9, 0.88, 0.9);
        blk.root.rotation.set(0, 0, 0);
        blk.root.position.set(0.15, 0.024, 0.8);
      }
      const pose: RigPose = {
        pelvis: v(0, 0.19, 0.02),
        ribcage: v(0, 0.21, -0.42),
        head: v(0, 0.23, -0.62),
        torsoForward: v(0, 1, 0),
        torsoRight: v(-1, 0, 0),
        handL: v(0.28, 0.12, -0.06),
        handR: v(-0.28, 0.12, -0.06),
        footL: v(0.15, isProp ? 0.185 : 0.075, 0.8),
        footR: v(-0.15, 0.032, 0.54),
        elbowPoleL: v(0.9, 0.15, 0.4).normalize(),
        elbowPoleR: v(-0.9, 0.15, 0.4).normalize(),
        kneePoleL: v(0.04, 0.95, 0.3).normalize(),
        kneePoleR: v(-0.04, 0.95, 0.3).normalize(),
        footForwardL: v(0, 0.92 * pulse, 0.38).normalize(),
        headForward: v(0, 0.98, 0.2).normalize(),
      };
      return outClinical(ctx, pose, phaseIndex, isProp ? 0.35 : 0.72);
    }

    const amt = isHold ? 0.92 + 0.04 * sin : wave * rom;
    const slideL = variant === 1 ? 0 : amt;
    const slideR = variant === 1 ? amt : 0;
    const pose: RigPose = {
      pelvis: v(0, 0.19 + liftY, 0.02),
      ribcage: v(0, 0.21 + liftY, -0.42),
      head: v(0, 0.23 + liftY, -0.62),
      torsoForward: v(0, 1, 0),
      torsoRight: v(-1, 0, 0),
      handL: onRoller ? v(0.36, 0.045, -0.08) : v(0.16, 0.315, -0.02),
      handR: onRoller ? v(-0.36, 0.045, -0.08) : v(-0.16, 0.315, -0.02),
      footL: v(0.15, lerp(0.032, 0.068, slideL), lerp(0.52, 0.8, slideL)),
      footR: v(-0.15, lerp(0.032, 0.068, slideR), lerp(0.52, 0.8, slideR)),
      elbowPoleL: v(0.92, onRoller ? 0.08 : 0.25, 0.28).normalize(),
      elbowPoleR: v(-0.92, onRoller ? 0.08 : 0.25, 0.28).normalize(),
      kneePoleL: v(0.04, 0.95, 0.3).normalize(),
      kneePoleR: v(-0.04, 0.95, 0.3).normalize(),
      footForwardL: v(0, lerp(0.15, 0.88, slideL), lerp(0.99, 0.47, slideL)).normalize(),
      footForwardR: v(0, lerp(0.15, 0.88, slideR), lerp(0.99, 0.47, slideR)).normalize(),
      headForward: v(0, 0.98, 0.2).normalize(),
    };
    return outClinical(ctx, pose, phaseIndex, 0.42 + 0.45 * amt);
  }

  // -------------------------------------------------------------------------
  // 3. SCHROTH AXIAL WALL TRACTION, WALL PUPPY, PRENATAL CLOCK & HEAVEN-EARTH
  // -------------------------------------------------------------------------
  if (kind === 'schroth_axial_wall_traction') {
    const style: RehabPostureStyle =
      args.style ?? (equip === 'band_high' ? 'overhead_band_lat_bully' : 'wall_axial');

    if (style === 'wall_puppy_melt') {
      // Unobstructed far-side wall on -Z; athlete faces -Z with palms high on wall melting chest down
      placeWallFace(eq, 'behind', -0.66);
      const melt = isHold ? 0.92 + 0.04 * sin : wave * rom;
      const lean = lerp(0.32, 1.24, melt);
      const pose = makeStandingBase(lerp(0.87, 0.82, melt), lean, 0.18);
      pose.pelvis.z = -0.34;
      pose.ribcage.z += -0.34;
      pose.head.z += -0.34;
      pose.footL.set(0.18, 0.006, -0.34);
      pose.footR.set(-0.18, 0.006, -0.34);
      pose.handL.set(0.24, lerp(1.52, 1.26, melt), 0.62);
      pose.handR.set(-0.24, lerp(1.52, 1.26, melt), 0.62);
      pose.elbowPoleL.set(0.45, -0.78, -0.42).normalize();
      pose.elbowPoleR.set(-0.45, -0.78, -0.42).normalize();
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = v(0, 0, -1);
      pose.handPalmNormalR = v(0, 0, -1);
      pose.headForward = v(0, -0.68 * melt, 0.73).normalize();
      transformPoseWorld(pose, 0, 0, 0, Math.PI);
      return outClinical(ctx, pose, phaseIndex, 0.42 + 0.35 * melt);
    }

    if (style === 'wall_pelvic_clock') {
      // Unobstructed far-side wall on -Z; athlete faces -Z with forearms braced on wall circling pelvis
      placeWallFace(eq, 'behind', -0.56);
      const hipX = sin * 0.065 * rom;
      const hipZ = cos * 0.045 * rom;
      const pose = makeStandingBase(0.85, 0.1, 0.24);
      pose.pelvis.set(hipX, 0.85, -0.06 + hipZ);
      pose.ribcage.set(hipX * 0.25, 1.29, 0.0);
      pose.head.set(hipX * 0.15, 1.49, 0.02);
      pose.footL.set(0.24, 0.006, -0.06);
      pose.footR.set(-0.24, 0.006, -0.06);
      pose.handL.set(0.22, 1.32, 0.52);
      pose.handR.set(-0.22, 1.32, 0.52);
      pose.elbowPoleL.set(0.32, -0.72, 0.62).normalize();
      pose.elbowPoleR.set(-0.32, -0.72, 0.62).normalize();
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = v(0, 0, -1);
      pose.handPalmNormalR = v(0, 0, -1);
      transformPoseWorld(pose, 0, 0, 0, Math.PI);
      return outClinical(ctx, pose, swingPhase(t), 0.42);
    }

    if (style === 'heaven_earth_press') {
      // Open-space Ba Duan Jin #3: one palm presses skyward while opposite palm presses earthward!
      const press = sin * rom;
      const lUp = Math.max(0, press);
      const rUp = Math.max(0, -press);
      const pose = makeStandingBase(0.88, 0, 0.2);
      pose.handL.set(0.24, lerp(1.16, 1.84, lUp) - rUp * 0.34, 0.16);
      pose.handR.set(-0.24, lerp(1.16, 1.84, rUp) - lUp * 0.34, 0.16);
      pose.elbowPoleL.set(0.62, -0.5, -0.6).normalize();
      pose.elbowPoleR.set(-0.62, -0.5, -0.6).normalize();
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = v(0, lUp >= rUp ? 1 : -1, 0);
      pose.handPalmNormalR = v(0, rUp >= lUp ? 1 : -1, 0);
      return outClinical(ctx, pose, swingPhase(t), 0.5 + 0.35 * Math.abs(press));
    }

    if (style === 'overhead_band_lat_bully') {
      const rock = isHold ? 0.9 + 0.05 * sin : wave * rom;
      const lean = 0.2 + rock * 0.44;
      const pose = makeStandingBase(0.86 - rock * 0.04, lean, 0.2);
      pose.pelvis.z = -rock * 0.12;
      pose.ribcage.z += pose.pelvis.z;
      pose.head.z += pose.pelvis.z;
      pose.handL.set(0.22, 1.76 - rock * 0.16, 0.34 + rock * 0.14);
      if (variant === 1) {
        pose.handR.set(-0.26, pose.pelvis.y + 0.08, pose.pelvis.z + 0.08);
      } else {
        pose.handR.set(-0.22, 1.76 - rock * 0.16, 0.34 + rock * 0.14);
      }
      pose.elbowPoleL.set(0.45, -0.65, -0.6).normalize();
      pose.elbowPoleR.set(-0.45, -0.65, -0.6).normalize();
      const post = eq.use('bandPost');
      post.root.position.set(0, 0, 1.05);
      const band = eq.use('resistanceBand');
      const anchor = v(0, 2.02, 1.02);
      if (variant === 1) {
        positionBandBetween(band, [anchor, pose.handL.clone()]);
      } else {
        positionBandBetween(band, [pose.handL.clone(), anchor, pose.handR.clone()]);
      }
      return outClinical(ctx, pose, phaseIndex, 0.48 + 0.4 * rock);
    }

    // Back-to-wall Schroth axial elongation (symmetric or concave-asymmetric)
    placeWallFace(eq, 'behind', -0.22);
    const elong = isHold ? 0.88 + 0.06 * sin : wave * rom;
    const pose = makeStandingBase(0.875 + elong * 0.01, 0, 0.17);
    pose.pelvis.z = -0.06;
    pose.ribcage.z = -0.06;
    pose.head.z = -0.06;
    pose.ribcage.y += elong * 0.016;
    pose.head.y += elong * 0.028;
    pose.spineMid = computeCurvedSpineMid(
      pose.pelvis,
      pose.ribcage,
      pose.torsoForward,
      0.024 * elong,
    );
    pose.footL.set(0.17, 0.006, 0.1);
    pose.footR.set(-0.17, 0.006, 0.1);
    pose.handL.set(0.36 + elong * 0.08, 1.54 + elong * 0.24, -0.14);
    if (variant === 1) {
      pose.handR.set(-0.46 - elong * 0.06, 1.16 + elong * 0.08, -0.12);
    } else {
      pose.handR.set(-0.36 - elong * 0.08, 1.54 + elong * 0.24, -0.14);
    }
    pose.elbowPoleL.set(0.88, -0.44, 0.16).normalize();
    pose.elbowPoleR.set(-0.88, -0.44, 0.16).normalize();
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    pose.handPalmNormalL = v(0.2, 0, -0.98).normalize();
    pose.handPalmNormalR = v(-0.2, 0, -0.98).normalize();
    pose.headForward = v(0, -0.05 * elong, 0.998).normalize();
    mountClinicalHeldEquip(eq, pose, equip, { grip: 'neutral' });
    return outClinical(ctx, pose, phaseIndex, 0.5 + 0.45 * elong);
  }

  // -------------------------------------------------------------------------
  // 4. CODMAN FROZEN-SHOULDER PENDULUM (CW, CCW, SAGITTAL & BAND TRACTION)
  // -------------------------------------------------------------------------
  if (kind === 'frozen_shoulder_pendulum') {
    eq.floorMat.visible = true;
    const style: RehabPostureStyle = args.style ?? (variant === 1 ? 'pendulum_ccw' : 'pendulum_cw');
    const s = variant === 1 ? -1 : 1;
    const isSagittal = style === 'pendulum_sagittal';
    const dirSign = style === 'pendulum_ccw' ? -1 : 1;
    const rockX = isSagittal ? 0 : cos * 0.02 * rom * dirSign;
    const rockZ = sin * 0.024 * rom;
    const pose = makeStandingBase(0.78, 0.9, 0.2);
    pose.pelvis.set(rockX, 0.78, -0.06 + rockZ);
    pose.ribcage.x += rockX;
    pose.ribcage.z += -0.06 + rockZ;
    pose.head.x += rockX;
    pose.head.z += -0.06 + rockZ;
    const frontFoot = v(-s * 0.2, 0.028, 0.28);
    const rearFoot = v(s * 0.2, 0.028, -0.28);
    // Hanging working pendulum arm hangs straight & low (~y=0.38) while non-working arm braces clearly higher on front thigh (~y=0.66)
    const pendHand = v(
      s * 0.24 + (isSagittal ? 0 : cos * 0.14 * rom * dirSign),
      0.38,
      0.34 + sin * (isSagittal ? 0.18 : 0.14) * rom,
    );
    const braceHand = v(-s * 0.2, 0.66, 0.22);
    const pendPole = v(s * 0.18, 0.05, -0.98).normalize();
    const bracePole = v(-s * 0.86, 0.36, -0.35).normalize();
    if (s === 1) {
      pose.footL.copy(rearFoot);
      pose.footR.copy(frontFoot);
      pose.handL.copy(pendHand);
      pose.handR.copy(braceHand);
      pose.elbowPoleL.copy(pendPole);
      pose.elbowPoleR.copy(bracePole);
      pose.handPostureR = 'flat';
      pose.handPalmNormalR = V_Y.clone();
    } else {
      pose.footL.copy(frontFoot);
      pose.footR.copy(rearFoot);
      pose.handL.copy(braceHand);
      pose.handR.copy(pendHand);
      pose.elbowPoleL.copy(bracePole);
      pose.elbowPoleR.copy(pendPole);
      pose.handPostureL = 'flat';
      pose.handPalmNormalL = V_Y.clone();
    }
    pose.headForward = v(0, -0.78, 0.62).normalize();
    if (style === 'pendulum_band' || equip === 'band_high') {
      const band = eq.use('resistanceBand');
      const activeHand = s === 1 ? pose.handL : pose.handR;
      positionBandBetween(band, [activeHand.clone(), v(activeHand.x, 0.04, activeHand.z)]);
    } else {
      mountClinicalHeldEquip(eq, pose, equip, {
        activeSide: s === 1 ? 'L' : 'R',
        grip: 'neutral',
        kbMode: 'hang',
      });
    }
    return outClinical(ctx, pose, swingPhase(t), 0.32);
  }

  // -------------------------------------------------------------------------
  // 5. BAND JOINT DISTRACTION & YOGA-STRAP CAMEL POSE
  // -------------------------------------------------------------------------
  eq.floorMat.visible = true;
  const style: RehabPostureStyle =
    args.style ?? (variant === 1 ? 'hip_lateral' : 'ankle_talocrural');

  if (style === 'camel_thigh_strap') {
    // Tall-kneeling Camel Pose (Ustrasana) with thigh-loop yoga strap & open chest backbend!
    const arch = isHold ? 0.9 + 0.05 * sin : wave * rom;
    const pose: RigPose = {
      pelvis: v(0, 0.52, 0.04 + arch * 0.06),
      ribcage: v(0, 0.94 - arch * 0.04, 0.02 - arch * 0.14),
      head: v(0, 1.12 - arch * 0.08, 0.0 - arch * 0.24),
      torsoForward: v(0, 0.42 * arch, 0.9).normalize(),
      torsoRight: v(-1, 0, 0),
      handL: v(0.18, lerp(0.56, 0.48, arch), lerp(-0.1, -0.22, arch)),
      handR: v(-0.18, lerp(0.56, 0.48, arch), lerp(-0.1, -0.22, arch)),
      footL: v(0.15, 0.08, -0.44),
      footR: v(-0.15, 0.08, -0.44),
      elbowPoleL: v(0.55, -0.2, -0.81).normalize(),
      elbowPoleR: v(-0.55, -0.2, -0.81).normalize(),
      kneePoleL: v(0.06, -0.96, 0.26).normalize(),
      kneePoleR: v(-0.06, -0.96, 0.26).normalize(),
      footForwardL: v(0, -0.35, -0.94).normalize(),
      footForwardR: v(0, -0.35, -0.94).normalize(),
      headForward: v(0, 0.45 * arch, 0.89).normalize(),
    };
    pose.spineMid = computeCurvedSpineMid(
      pose.pelvis,
      pose.ribcage,
      pose.torsoForward,
      0.055 * arch,
    );
    const rig = solveRig(pose);
    const pL = rig.L.hip.clone().lerp(rig.L.knee, 0.55);
    const pR = rig.R.hip.clone().lerp(rig.R.knee, 0.55);
    const band = eq.use('resistanceBand');
    positionBandBetween(band, [
      pL.clone().add(v(0.06, 0, 0.06)),
      pR.clone().add(v(-0.06, 0, 0.06)),
      pR.clone().add(v(-0.06, 0, -0.06)),
      pL.clone().add(v(0.06, 0, -0.06)),
      pL.clone().add(v(0.06, 0, 0.06)),
    ]);
    return outClinical(ctx, pose, phaseIndex, 0.55 + 0.35 * arch);
  }

  if (style === 'hip_pigeon_er') {
    // True floor Pigeon external-rotation hip capsule pry with lateral bandPost distraction
    const rock = isHold ? 0.86 + 0.06 * sin : wave * rom;
    const pelY = lerp(0.25, 0.21, rock);
    const lean = lerp(0.45, 0.9, rock);
    const sinL = Math.sin(lean);
    const cosL = Math.cos(lean);
    const pelvis = v(0, pelY, 0.02);
    const ribcage = v(0, pelY + 0.44 * cosL, 0.02 + 0.44 * sinL);
    const head = v(0, pelY + 0.64 * cosL, 0.02 + 0.64 * sinL);
    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward: v(0, -sinL, cosL).normalize(),
      torsoRight: v(-1, 0, 0),
      handL: v(0.35, 0.036, 0.6),
      handR: v(-0.35, 0.036, 0.6),
      // Front left shin folded horizontally across in pigeon ER; rear right leg extended long on top of mat
      footL: v(-0.18, 0.055, 0.34),
      footR: v(-0.14, 0.11, -0.82),
      elbowPoleL: v(0.72, 0.24, -0.65).normalize(),
      elbowPoleR: v(-0.72, 0.24, -0.65).normalize(),
      kneePoleL: v(0.92, 0.12, 0.37).normalize(),
      kneePoleR: v(-0.08, 0.28, -0.95).normalize(),
      footForwardL: v(-0.92, 0.15, 0.36).normalize(),
      footForwardR: v(0, -0.15, -0.988).normalize(),
      headForward: v(0, -0.55, 0.83).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: V_Y.clone(),
      handPalmNormalR: V_Y.clone(),
    };
    const rig = solveRig(pose);
    const thighOuter = rig.L.hip
      .clone()
      .lerp(rig.L.knee, 0.22)
      .add(v(0.115, 0.035, -0.04));
    const ring = placeClinicalBandPost(eq, v(0.84, 0, -0.12), 0.28, thighOuter);
    const band = eq.use('resistanceBand');
    positionBandBetween(band, [
      ring,
      thighOuter.clone().add(v(0, 0.045, 0.02)),
      thighOuter.clone().add(v(0, -0.045, -0.02)),
      ring,
    ]);
    return outClinical(ctx, pose, phaseIndex, 0.48 + 0.4 * rock);
  }

  if (style === 'hip_90_90_ir') {
    // True floor 90/90 internal-rotation hip capsule traction with anchored anterior-lateral bandPost
    const rock = isHold ? 0.86 + 0.06 * sin : wave * rom;
    const tw = lerp(0.12, -0.34, rock);
    const pelvis = v(0, 0.16, 0.0);
    const ribcage = v(-0.04 * rock, 0.59, 0.06 + rock * 0.08);
    const head = v(-0.05 * rock, 0.79, 0.09 + rock * 0.1);
    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward: v(Math.sin(tw), -0.15, Math.cos(tw)).normalize(),
      torsoRight: v(-Math.cos(tw), 0, Math.sin(tw)).normalize(),
      handL: v(0.32, 0.036, 0.22),
      handR: v(-0.32, 0.036, -0.18),
      // Front left leg bent 90° ahead; trail right leg bent 90° out to the side in internal rotation
      footL: v(-0.14, 0.045, 0.42),
      footR: v(-0.52, 0.045, -0.44),
      elbowPoleL: v(0.55, 0.15, -0.82).normalize(),
      elbowPoleR: v(-0.55, 0.15, -0.82).normalize(),
      kneePoleL: v(0.88, 0.16, 0.44).normalize(),
      kneePoleR: v(-0.88, 0.14, 0.45).normalize(),
      footForwardL: v(-0.92, 0.12, 0.37).normalize(),
      footForwardR: v(-0.42, 0.15, -0.89).normalize(),
      headForward: v(Math.sin(tw), -0.22, Math.cos(tw)).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: V_Y.clone(),
      handPalmNormalR: V_Y.clone(),
    };
    const rig = solveRig(pose);
    const thighFront = rig.R.hip
      .clone()
      .lerp(rig.R.knee, 0.28)
      .add(v(0, 0.085, 0.095));
    const ring = placeClinicalBandPost(eq, v(-0.76, 0, 0.68), 0.32, thighFront);
    const band = eq.use('resistanceBand');
    positionBandBetween(band, [
      ring,
      thighFront.clone().add(v(0.03, 0.035, 0)),
      thighFront.clone().add(v(-0.03, -0.035, 0)),
      ring,
    ]);
    return outClinical(ctx, pose, phaseIndex, 0.48 + 0.4 * rock);
  }

  const band = eq.use('resistanceBand');
  const rock = isHold ? 0.86 + 0.08 * sin : wave * rom;
  const pose = makeHalfKneelingBase(0.08 + rock * 0.1, false);
  const fwd = rock * 0.2;
  const drop = rock * 0.038;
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

  if (style === 'ankle_talocrural') {
    const anklePt = v(0.18, 0.125, 0.44 + rock * 0.04);
    const ring = placeClinicalBandPost(eq, v(0.28, 0, -0.78), 0.18, anklePt);
    positionBandBetween(band, [
      ring,
      anklePt.clone().add(v(0.055, 0.01, 0.035)),
      anklePt.clone().add(v(-0.055, 0.01, 0.035)),
      ring,
    ]);
  } else if (style === 'hip_anterior') {
    const c = v(-0.18, pose.pelvis.y - 0.06, pose.pelvis.z + 0.08);
    const ring = placeClinicalBandPost(eq, v(-0.46, 0, 0.88), 0.42, c);
    positionBandBetween(band, [
      ring,
      v(c.x - 0.1, c.y + 0.05, c.z + 0.04),
      v(c.x - 0.03, c.y + 0.08, c.z + 0.1),
      ring,
    ]);
  } else {
    const rig = solveRig(pose);
    const thighPt = rig.L.hip.clone().lerp(rig.L.knee, 0.28);
    const postPos =
      style === 'hip_posterior' ? v(0.46, 0, thighPt.z - 0.72) : v(0.84, 0, thighPt.z);
    const ring = placeClinicalBandPost(eq, postPos, 0.46, thighPt);
    const outDir = v(ring.x - thighPt.x, 0, ring.z - thighPt.z).normalize();
    const outerSurf = thighPt.clone().addScaledVector(outDir, 0.11);
    positionBandBetween(band, [
      ring,
      outerSurf.clone().add(v(0, 0.06, 0.02)),
      outerSurf.clone().add(v(0, -0.06, -0.02)),
      ring,
    ]);
  }
  return outClinical(ctx, pose, phaseIndex, 0.45 + 0.4 * rock);
}
