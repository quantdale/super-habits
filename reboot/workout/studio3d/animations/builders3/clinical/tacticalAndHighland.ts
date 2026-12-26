import { showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import {
  applyThumbGrip,
  computeCurvedSpineMid,
  keyframes,
  makeStandingBase,
  positionBandBetween,
  positionBarBetween,
  positionKettlebellAtHand,
  swingPhase,
  type AnimationFrameOutput,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  makeStraightPlankPose,
  placeAgilityCones,
  showTurfTrack,
  transformPoseWorld,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  V_X,
  V_Y,
  V_Z,
  applyRotatedTrunk,
  lerp,
  mountClinicalHeldEquip,
  outClinical,
  v,
  wearRucksack,
  type ClinicalEquipKind,
} from '@/reboot/workout/studio3d/animations/builders3/clinical/shared';

export type TacticalHighlandKind =
  | 'tactical_hand_release_pushup'
  | 'tactical_overhead_yeet_throw'
  | 'tactical_low_crawl'
  | 'tactical_casualty_drag'
  | 'tactical_ruck_step_march'
  | 'armlifting_hub_pinch_lift'
  | 'armlifting_thick_bar_hold'
  | 'highland_weight_over_bar'
  | 'highland_sheaf_fork_toss';

export type TacticalHighlandStyle =
  // Overhead Throw / Slam
  | 'yeet_throw'
  | 'overhead_slam'
  | 'rainbow_slam'
  | 'fake_slam_brake'
  | 'javelin_bow_throw'
  // Casualty Drag
  | 'sled_drag'
  | 'sled_anchor_hold'
  | 'sandbag_drag'
  // Ruck March
  | 'ruck_march'
  | 'ruck_high_step'
  | 'ruck_single_leg_hold'
  | 'ruck_shuffle'
  | 'trekking_pole_hike'
  // Armlifting
  | 'hub_lift'
  | 'hub_paused_knee'
  | 'pinch_block_lift'
  | 'yoga_block_pinch'
  | 'plate_flip_catch'
  | 'kb_dome_claw'
  | 'axle_hold'
  | 'euro_pinch'
  | 'dowel_torque_wring'
  | 'thick_bar'
  // Highland
  | 'sheaf_toss'
  | 'dead_stop_scoop'
  | 'pivot_180_throw'
  | 'discus_dowel_orbit'
  | 'hammer_three_turn'
  | 'wfd_cone_entry';

export type TacticalHighlandArgs = {
  kind: TacticalHighlandKind;
  style?: TacticalHighlandStyle;
  equip: ClinicalEquipKind;
  rom: number;
  isHold: boolean;
  variant: number;
};

export function evalTacticalAndHighland(
  ctx: ExerciseAnimContext,
  args: TacticalHighlandArgs,
): AnimationFrameOutput {
  const { kind, equip, rom, isHold, variant } = args;
  const { depth, phaseIndex, cycle01, eq } = ctx;
  const t = ((cycle01 % 1) + 1) % 1;
  const rad = t * Math.PI * 2;
  const sin = Math.sin(rad);
  const cos = Math.cos(rad);
  const wave = 0.5 - 0.5 * cos;

  // -------------------------------------------------------------------------
  // 1. TACTICAL HAND-RELEASE PUSH-UP
  // -------------------------------------------------------------------------
  if (kind === 'tactical_hand_release_pushup') {
    eq.floorMat.visible = true;
    // Full ACFT rep: chest-on-mat hand-release/T-sweep (0..0.38) -> crisp full plank lockout (0.56..0.78) -> controlled eccentric lower (0.78..1.0)
    const press = isHold
      ? 0.04 + 0.02 * sin
      : keyframes(t, [
          [0, 0],
          [0.36, 0],
          [0.56, 1],
          [0.76, 1],
          [0.96, 0],
        ]);
    const sweep = isHold
      ? 0.95 + 0.05 * sin
      : keyframes(t, [
          [0, 0],
          [0.08, 0.25],
          [0.18, 1],
          [0.28, 1],
          [0.36, 0],
        ]) * rom;
    const ang = lerp(0.025, 0.34, press);
    const handX = 0.28 + sweep * (variant === 1 ? 0.44 : 0.08);
    const handLiftArc = sweep * 0.072 + Math.sin(sweep * Math.PI) * 0.026;
    const handY = 0.034 + (1 - press) * handLiftArc;
    const handZ = 0.44 + sweep * (variant === 1 ? 0.06 : 0);
    const pose = makeStraightPlankPose({
      ang,
      surfaceY: 0.024,
      footZ: -0.82,
      stanceHalf: 0.12,
      handL: v(handX, handY, handZ),
      handR: v(-handX, handY, handZ),
      elbowPoleL: v(0.68, 0.58 - sweep * 0.34, -0.45).normalize(),
      elbowPoleR: v(-0.68, 0.58 - sweep * 0.34, -0.45).normalize(),
    });
    pose.handPalmNormalL = V_Y.clone();
    pose.handPalmNormalR = V_Y.clone();
    pose.handForwardL = V_Z.clone();
    pose.handForwardR = V_Z.clone();
    const ph: 0 | 1 | 2 | 3 = t < 0.36 ? 0 : t < 0.56 ? 1 : t < 0.78 ? 2 : 3;
    return outClinical(ctx, pose, ph, 0.5 + 0.5 * Math.max(press, sweep));
  }

  // -------------------------------------------------------------------------
  // 2. TACTICAL OVERHEAD YEET THROW, SLAMS & JAVELIN BOW THROW
  // -------------------------------------------------------------------------
  if (kind === 'tactical_overhead_yeet_throw') {
    showTurfTrack(eq, { showGrid: true, showLane: true });
    const style: TacticalHighlandStyle = args.style ?? 'yeet_throw';

    if (style === 'javelin_bow_throw') {
      // Start overhead in arched thoracic bow (whip=0) and whip explosively forward downfield (whip=1)
      const whip = isHold
        ? 0.06 + 0.04 * sin
        : keyframes(t, [
            [0, 0],
            [0.22, 0],
            [0.54, 1],
            [0.72, 1],
            [0.96, 0],
          ]) * rom;
      const rearHeel = Math.max(0, whip - 0.35) * 0.08;
      const pelvisY = lerp(0.89, 0.84, whip);
      const lean = lerp(-0.34, 0.46, whip);
      const pose = makeStandingBase(pelvisY, lean, 0.18);
      pose.pelvis.z = lerp(-0.08, 0.12, whip);
      pose.ribcage.z += pose.pelvis.z;
      pose.head.z += pose.pelvis.z;
      pose.spineMid = computeCurvedSpineMid(
        pose.pelvis,
        pose.ribcage,
        pose.torsoForward,
        lerp(0.065, -0.025, whip),
      );
      pose.footL.set(0.18, 0.014, 0.34);
      pose.footR.set(-0.18, 0.014 + rearHeel, -0.32);
      const arcY = Math.sin(whip * Math.PI) * 0.24;
      const handY = lerp(1.88, 1.24, whip) + arcY;
      const handZ = lerp(-0.22, 0.64, whip);
      pose.handL.set(0.16, handY, handZ);
      pose.handR.set(-0.16, handY, handZ);
      pose.elbowPoleL.set(0.75, 0.15 - whip * 0.5, -0.58).normalize();
      pose.elbowPoleR.set(-0.75, 0.15 - whip * 0.5, -0.58).normalize();
      pose.headForward = v(0, lerp(0.32, -0.18, whip), 0.94).normalize();
      mountClinicalHeldEquip(eq, pose, equip, { grip: 'neutral' });
      const ph: 0 | 1 | 2 | 3 = t < 0.22 ? 0 : t < 0.54 ? 1 : t < 0.72 ? 2 : 3;
      return outClinical(ctx, pose, ph, 0.5 + 0.5 * whip);
    }

    if (style === 'rainbow_slam') {
      // Side-to-side pivoting rainbow overhead arc slam!
      const side = sin * rom;
      const apex = Math.cos(rad);
      const high = Math.max(0, apex);
      const pelvisY = lerp(0.66, 0.91, high);
      const lean = lerp(0.5, -0.08, high);
      const yaw = side * 0.52;
      const pose = makeStandingBase(pelvisY, 0, 0.28);
      applyRotatedTrunk(pose, v(side * 0.12, pelvisY, -0.06 * (1 - high)), lean, yaw);
      pose.footL.set(0.28, 0.014, 0.02);
      pose.footR.set(-0.28, 0.014, 0.02);
      const ballX = side * 0.42;
      const ballY = lerp(0.56, 1.9, high);
      const ballZ = lerp(0.36, 0.16, high) + Math.sin(high * Math.PI) * 0.26;
      pose.handL.set(ballX + 0.15, ballY, ballZ);
      pose.handR.set(ballX - 0.15, ballY, ballZ);
      pose.elbowPoleL.set(0.75, -0.35, -0.56).normalize();
      pose.elbowPoleR.set(-0.75, -0.35, -0.56).normalize();
      mountClinicalHeldEquip(eq, pose, equip, { grip: 'neutral' });
      return outClinical(ctx, pose, swingPhase(t), 0.55 + 0.42 * (1 - high));
    }

    const launch =
      style === 'fake_slam_brake'
        ? keyframes(t, [
            [0, 1],
            [0.25, 0.32],
            [0.72, 0.32],
            [0.95, 1],
          ])
        : style === 'overhead_slam'
          ? keyframes(t, [
              [0, 0.15],
              [0.36, 1],
              [0.54, 0],
              [0.82, 0.15],
            ]) * rom
          : isHold
            ? 0.92 + 0.04 * sin
            : keyframes(t, [
                [0, 0],
                [0.18, 0],
                [0.52, 1],
                [0.64, 1],
              ]) * rom;

    const heelLift = Math.max(0, (launch - 0.55) / 0.45) ** 2 * 0.055;
    const pelvisY = lerp(0.64, 0.92, launch) + heelLift;
    const lean = lerp(0.58, -0.18, launch);
    const pelvisZ = lerp(-0.1, 0.04, launch);
    const pose = makeStandingBase(pelvisY, lean, 0.3);
    pose.pelvis.z += pelvisZ;
    pose.ribcage.z += pelvisZ;
    pose.head.z += pelvisZ;
    pose.spineMid = computeCurvedSpineMid(
      pose.pelvis,
      pose.ribcage,
      pose.torsoForward,
      lerp(-0.01, 0.04, launch),
    );
    pose.footL.set(0.3, 0.014 + heelLift, 0.02);
    pose.footR.set(-0.3, 0.014 + heelLift, 0.02);
    pose.kneePoleL.set(0.52, 0.2, 0.83).normalize();
    pose.kneePoleR.set(-0.52, 0.2, 0.83).normalize();
    pose.shoulderLiftL = 0.048 * launch;
    pose.shoulderLiftR = 0.048 * launch;
    const arcZ = Math.sin(Math.pow(Math.max(0, launch), 0.68) * Math.PI) * 0.46;
    const handY = lerp(0.48, 1.95, launch);
    const handZ = lerp(0.34, 0.06, launch) + arcZ;
    const gripX = variant === 1 ? 0.19 : 0.16;
    pose.handL.set(gripX, handY, handZ);
    pose.handR.set(-gripX, handY, handZ);
    pose.elbowPoleL.set(0.78, -0.35, -0.52).normalize();
    pose.elbowPoleR.set(-0.78, -0.35, -0.52).normalize();
    pose.headForward = v(0, lerp(-0.28, 0.45, launch), 0.89).normalize();
    mountClinicalHeldEquip(eq, pose, equip, { grip: 'neutral' });
    const ph: 0 | 1 | 2 | 3 = t < 0.22 ? 0 : t < 0.52 ? 1 : t < 0.72 ? 2 : 3;
    return outClinical(ctx, pose, ph, 0.5 + 0.5 * launch);
  }

  // -------------------------------------------------------------------------
  // 3. TACTICAL LOW CRAWL
  // -------------------------------------------------------------------------
  if (kind === 'tactical_low_crawl') {
    eq.floorMat.visible = true;
    const s = variant === 1 ? -sin : sin;
    const c = variant === 1 ? -cos : cos;
    const sway = s * 0.03 * rom;
    const liftArmL = isHold ? 0 : Math.max(0, c) ** 2 * 0.045 * rom;
    const liftArmR = isHold ? 0 : Math.max(0, -c) ** 2 * 0.045 * rom;
    const pose: RigPose = {
      pelvis: v(sway, 0.245, -0.18),
      ribcage: v(-sway * 0.6, 0.265, 0.26),
      head: v(-sway * 0.3, 0.305, 0.45),
      torsoForward: v(0, -0.995, 0.08).normalize(),
      torsoRight: v(-1, 0, 0),
      handL: v(0.28, 0.055 + liftArmL, 0.48 + s * 0.14 * rom),
      handR: v(-0.28, 0.055 + liftArmR, 0.48 - s * 0.14 * rom),
      footL: v(0.32, 0.08 + liftArmR * 0.5, -0.66 - s * 0.15 * rom),
      footR: v(-0.32, 0.08 + liftArmL * 0.5, -0.66 + s * 0.15 * rom),
      elbowPoleL: v(0.92, 0.16, -0.36).normalize(),
      elbowPoleR: v(-0.92, 0.16, -0.36).normalize(),
      kneePoleL: v(0.95, -0.06, 0.3).normalize(),
      kneePoleR: v(-0.95, -0.06, 0.3).normalize(),
      footForwardL: v(0.75, -0.42, -0.5).normalize(),
      footForwardR: v(-0.75, -0.42, -0.5).normalize(),
      headForward: v(0, -0.38, 0.92).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: V_Y.clone(),
      handPalmNormalR: V_Y.clone(),
      handForwardL: V_Z.clone(),
      handForwardR: V_Z.clone(),
    };
    return outClinical(ctx, pose, swingPhase(t), 0.78);
  }

  // -------------------------------------------------------------------------
  // 4. TACTICAL CASUALTY DRAG & BACKWARD SLED HAUL
  // -------------------------------------------------------------------------
  if (kind === 'tactical_casualty_drag') {
    const style: TacticalHighlandStyle =
      args.style ??
      (isHold
        ? 'sled_anchor_hold'
        : equip === 'sandbag' && variant === 1
          ? 'sandbag_drag'
          : 'sled_drag');
    const isAnchor = style === 'sled_anchor_hold' || isHold;
    showTurfTrack(eq, {
      scrollCycle: isAnchor ? 0 : t,
      scrollDir: 1,
      showGrid: isAnchor,
      showLane: true,
    });
    const s = isAnchor ? 0 : -sin;
    const pulseL = isAnchor ? 0 : Math.max(0, cos) ** 2;
    const pulseR = isAnchor ? 0 : Math.max(0, -cos) ** 2;
    const pelvisY = 0.74 - 0.015 * (pulseL + pulseR) + (isAnchor ? sin * 0.008 : 0);
    const pose = makeStandingBase(pelvisY, -0.18, 0.21);
    pose.footL.set(0.21, 0.014 + pulseL * 0.075 * rom, 0.1 + s * 0.17 * rom);
    pose.footR.set(-0.21, 0.014 + pulseR * 0.075 * rom, 0.1 - s * 0.17 * rom);
    const gripW = variant === 1 ? 0.16 : 0.22;
    pose.handL.set(gripW, pelvisY + 0.13, 0.3 - pulseL * 0.02);
    pose.handR.set(-gripW, pelvisY + 0.13, 0.3 - pulseR * 0.02);
    pose.elbowPoleL.set(0.58, -0.25, -0.77).normalize();
    pose.elbowPoleR.set(-0.58, -0.25, -0.77).normalize();
    pose.handPostureL = 'grip';
    pose.handPostureR = 'grip';
    pose.headForward = v(0, -0.22, 0.97).normalize();

    if (style === 'sandbag_drag') {
      mountClinicalHeldEquip(eq, pose, 'sandbag', { grip: 'neutral' });
    } else {
      // Real weighted prowler sled ahead with webbing drag straps connecting hands to sled!
      const sled = eq.use('prowlerSled');
      sled.root.position.set(0, 0, 1.32);
      sled.root.rotation.set(0, 0, 0);
      const band = eq.use('resistanceBand');
      positionBandBetween(band, [
        pose.handL.clone(),
        v(0.24, 0.09, 0.92),
        v(-0.24, 0.09, 0.92),
        pose.handR.clone(),
      ]);
    }
    return outClinical(ctx, pose, isAnchor ? 2 : swingPhase(t), 0.84);
  }

  // -------------------------------------------------------------------------
  // 5. TACTICAL RUCK MARCH, SINGLE-LEG STANCE HOLD & TREKKING POLE HIKE
  // -------------------------------------------------------------------------
  if (kind === 'tactical_ruck_step_march') {
    const style: TacticalHighlandStyle =
      args.style ??
      (isHold
        ? 'ruck_single_leg_hold'
        : equip === 'dowel'
          ? 'trekking_pole_hike'
          : variant === 1
            ? 'ruck_high_step'
            : 'ruck_march');

    if (style === 'ruck_single_leg_hold') {
      // Static single-leg chambered knee march hold wearing rucksack pack!
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const micro = sin * 0.008;
      const pose = makeStandingBase(0.875 + micro, 0.04, 0.16);
      pose.footL.set(0.16, 0.34, 0.14);
      pose.kneePoleL.set(0.08, 0.42, 0.9).normalize();
      pose.footR.set(-0.16, 0.014, 0.02);
      pose.handL.set(0.24, pose.ribcage.y - 0.04, pose.ribcage.z + 0.22);
      pose.handR.set(-0.24, pose.ribcage.y - 0.04, pose.ribcage.z + 0.22);
      pose.elbowPoleL.set(0.78, -0.58, -0.22).normalize();
      pose.elbowPoleR.set(-0.78, -0.58, -0.22).normalize();
      pose.handPostureL = 'grip';
      pose.handPostureR = 'grip';
      wearRucksack(eq, pose);
      return outClinical(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.76);
    }

    showTurfTrack(eq, { scrollCycle: t, scrollDir: -1, showGrid: false, showLane: true });
    const pulseL = Math.max(0, cos) ** 2;
    const pulseR = Math.max(0, -cos) ** 2;
    const stepH =
      (style === 'ruck_shuffle' ? 0.055 : style === 'ruck_high_step' ? 0.21 : 0.125) * rom;
    const pelvisY =
      0.87 - 0.016 * Math.abs(sin) + (style === 'ruck_high_step' ? 0.018 * (pulseL + pulseR) : 0);
    const pose = makeStandingBase(pelvisY, 0.09, 0.17);
    pose.footL.set(0.17, 0.014 + pulseL * stepH, sin * 0.19 * rom);
    pose.footR.set(-0.17, 0.014 + pulseR * stepH, -sin * 0.19 * rom);

    if (equip === 'dumbbells') {
      pose.handL.set(0.32, pelvisY - 0.04, 0.06 - sin * 0.08);
      pose.handR.set(-0.32, pelvisY - 0.04, 0.06 + sin * 0.08);
      pose.elbowPoleL.set(0.45, -0.65, -0.6).normalize();
      pose.elbowPoleR.set(-0.45, -0.65, -0.6).normalize();
      wearRucksack(eq, pose);
      mountClinicalHeldEquip(eq, pose, 'dumbbells', { grip: 'neutral' });
    } else if (style === 'trekking_pole_hike' || equip === 'dowel') {
      // Planted uphill trekking pole held diagonally from turf ground through lead hand
      pose.handL.set(0.34, pelvisY + 0.22, 0.28 - sin * 0.16);
      pose.handR.set(-0.34, pelvisY + 0.18, 0.22 + sin * 0.16);
      pose.elbowPoleL.set(0.55, -0.55, -0.62).normalize();
      pose.elbowPoleR.set(-0.55, -0.55, -0.62).normalize();
      pose.handPostureL = 'grip';
      pose.handPostureR = 'grip';
      applyThumbGrip(pose, V_Y, V_Y);
      const pole = eq.use('mobilityDowel');
      const tip = v(0.36, 0.015, 0.36 - sin * 0.14);
      const poleDir = pose.handL.clone().sub(tip).normalize();
      pole.root.scale.set(0.84, 0.78, 0.78);
      pole.root.quaternion.setFromUnitVectors(V_X, poleDir);
      pole.root.position.copy(tip).addScaledVector(poleDir, 0.58);
    } else {
      // Grip pack straps cleanly in front of outer upper chest wearing the rucksack pack
      pose.handL.set(0.28, pose.ribcage.y - 0.05, pose.ribcage.z + 0.22);
      pose.handR.set(-0.28, pose.ribcage.y - 0.05, pose.ribcage.z + 0.22);
      pose.elbowPoleL.set(0.78, -0.6, -0.18).normalize();
      pose.elbowPoleR.set(-0.78, -0.6, -0.18).normalize();
      pose.handPostureL = 'grip';
      pose.handPostureR = 'grip';
      applyThumbGrip(pose, V_Y, V_Y);
      wearRucksack(eq, pose);
    }
    return outClinical(ctx, pose, swingPhase(t), 0.72 + 0.15 * (pulseL + pulseR));
  }

  // -------------------------------------------------------------------------
  // 6. ARMLIFTING HUB, PINCH BLOCK, PLATE FLIP & ROLLING HANDLE
  // -------------------------------------------------------------------------
  if (kind === 'armlifting_hub_pinch_lift') {
    const style: TacticalHighlandStyle =
      args.style ??
      (equip === 'yoga_block'
        ? 'yoga_block_pinch'
        : equip === 'pinch_block'
          ? 'pinch_block_lift'
          : 'hub_lift');
    const s = variant === 1 ? -1 : 1;
    const activeSide: 'L' | 'R' = variant === 1 ? 'R' : 'L';
    const lift = isHold
      ? 0.92 + 0.03 * sin
      : style === 'hub_paused_knee'
        ? keyframes(t, [
            [0, 0],
            [0.24, 0.48],
            [0.44, 0.48],
            [0.66, 1],
            [0.78, 1],
            [0.98, 0],
          ]) * rom
        : style === 'plate_flip_catch'
          ? keyframes(t, [
              [0, 0.65],
              [0.35, 1],
              [0.58, 0.78],
              [0.82, 0.78],
            ]) * rom
          : 1 - depth * rom;

    if (style === 'plate_flip_catch') {
      // Standing vertical plate toss with full 180° aerial flip and crisp grip catch
      const dip = keyframes(t, [
        [0, 0],
        [0.18, 1],
        [0.32, 0],
        [0.74, 0.35],
        [0.92, 0],
      ]);
      const toss = keyframes(t, [
        [0, 0],
        [0.18, 0],
        [0.32, 1],
        [0.7, 0.45],
        [0.92, 0],
      ]);
      const airU = t > 0.3 && t < 0.72 ? (t - 0.3) / 0.42 : 0;
      const inAir = t > 0.3 && t < 0.72;
      const pelvisY = 0.87 - dip * 0.055;
      const pose = makeStandingBase(pelvisY, 0.03 + dip * 0.08, 0.2);
      const handY = lerp(0.92, 1.18, toss) - dip * 0.08;
      const workHand = v(s * 0.24, handY, 0.36);
      const offHand = v(-s * 0.3, pelvisY + 0.04, 0.12);
      if (s === 1) {
        pose.handL.copy(workHand);
        pose.handR.copy(offHand);
        pose.elbowPoleL.set(0.55, -0.72, -0.42).normalize();
        pose.elbowPoleR.set(-0.65, -0.55, -0.52).normalize();
        pose.handPostureL = inAir ? 'flat' : 'grip';
      } else {
        pose.handL.copy(offHand);
        pose.handR.copy(workHand);
        pose.elbowPoleL.set(0.65, -0.55, -0.52).normalize();
        pose.elbowPoleR.set(-0.55, -0.72, -0.42).normalize();
        pose.handPostureR = inAir ? 'flat' : 'grip';
      }
      const pl = eq.use('weightPlate');
      const arcY = inAir ? Math.sin(airU * Math.PI) * 0.36 : 0;
      const flipAngle = inAir ? airU * Math.PI : t >= 0.72 ? Math.PI : 0;
      pl.root.position.set(workHand.x, workHand.y - 0.04 + arcY, workHand.z + 0.19);
      pl.root.rotation.set(flipAngle, Math.PI / 2, 0);
      const ph: 0 | 1 | 2 | 3 = t < 0.25 ? 0 : t < 0.52 ? 1 : t < 0.75 ? 2 : 3;
      return outClinical(ctx, pose, ph, 0.55 + 0.4 * Math.max(toss, inAir ? 0.8 : 0));
    }

    const pelvisY = lerp(0.63, 0.88, lift);
    const lean = lerp(0.4, -0.02, lift);
    const pose = makeStandingBase(pelvisY, lean, 0.18);
    const pelZ = -(1 - lift) * 0.08;
    pose.pelvis.z += pelZ;
    pose.ribcage.z += pelZ;
    pose.head.z += pelZ;
    pose.kneePoleL.set(0.1, 0.18, 0.98).normalize();
    pose.kneePoleR.set(-0.1, 0.18, 0.98).normalize();
    pose.footForwardL = v(0.12, 0, 0.99).normalize();
    pose.footForwardR = v(-0.12, 0, 0.99).normalize();
    // Clearly offset working hand suitcase-style outside the narrow thigh/knee/shin
    const isPinchBlock = style === 'pinch_block_lift' || equip === 'pinch_block';
    const workX = isPinchBlock ? 0.35 : 0.32;
    const workZ = isPinchBlock ? 0.22 : 0.22;
    const workPos = v(s * workX, lerp(isPinchBlock ? 0.48 : 0.42, 0.84, lift), workZ);
    const offPos = v(-s * (0.48 + (1 - lift) * 0.06), pelvisY + 0.24, 0.12);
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
    const activeHand = s === 1 ? pose.handL : pose.handR;

    if (style === 'yoga_block_pinch' || equip === 'yoga_block') {
      const blk = eq.use('yogaBlock');
      blk.root.scale.set(0.75, 0.95, 0.85);
      blk.root.rotation.set(0, Math.PI / 2, 0);
      blk.root.position.set(activeHand.x, activeHand.y - 0.14, activeHand.z);
    } else if (style === 'pinch_block_lift' || equip === 'pinch_block') {
      showOddPart(eq, 'pinchBlock').position.copy(activeHand);
    } else if (style === 'kb_dome_claw') {
      // Inverted kettlebell: rounded cannonball dome gripped from above by wide clawing palm, handle hanging below
      pose.bottomsUp = true;
      if (s === 1) {
        pose.handPostureL = 'flat';
        pose.handPalmNormalL = v(0, -1, 0);
      } else {
        pose.handPostureR = 'flat';
        pose.handPalmNormalR = v(0, -1, 0);
      }
      eq.kettlebell.visible = true;
      positionKettlebellAtHand(
        eq.kettlebell,
        activeHand.clone().add(v(0, -0.216, 0)),
        v(0, -1, 0),
        V_Z,
      );
    } else if (equip === 'plate') {
      const pl = eq.use('weightPlate');
      pl.root.position.set(activeHand.x, activeHand.y - 0.19, activeHand.z);
      pl.root.rotation.set(0, Math.PI / 2, 0);
    } else {
      mountClinicalHeldEquip(eq, pose, equip, { activeSide, grip: 'neutral', kbMode: 'hang' });
    }
    const ph: 0 | 1 | 2 | 3 =
      style === 'hub_paused_knee' ? (t < 0.24 ? 0 : t < 0.48 ? 1 : t < 0.78 ? 2 : 3) : phaseIndex;
    return outClinical(ctx, pose, ph, 0.65 + 0.35 * lift);
  }

  // -------------------------------------------------------------------------
  // 7. ARMLIFTING THICK BAR / AXLE / EURO PINCH / DOWEL WRING
  // -------------------------------------------------------------------------
  if (kind === 'armlifting_thick_bar_hold') {
    const style: TacticalHighlandStyle =
      args.style ??
      (equip === 'axle' ? 'axle_hold' : equip === 'dowel' ? 'dowel_torque_wring' : 'thick_bar');
    const micro = sin * 0.007;
    const isEuro = style === 'euro_pinch';
    const pull =
      !isHold && (variant === 1 || isEuro) ? 1 - depth * (isEuro ? 0.72 : 0.28) * rom : 1;
    const pelvisY = lerp(isEuro ? 0.64 : 0.76, 0.88, pull) + micro;
    const lean = lerp(isEuro ? 0.46 : 0.24, -0.035, pull) + cos * 0.006;
    const pose = makeStandingBase(pelvisY, lean, isEuro ? 0.26 : 0.2);
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.022);
    pose.shoulderLiftL = -0.015;
    pose.shoulderLiftR = -0.015;
    const barY = lerp(isEuro ? 0.42 : 0.66, 0.84, pull) + micro;
    const gripX = isEuro ? 0.12 : 0.27;
    pose.handL.set(gripX, barY, 0.22);
    pose.handR.set(-gripX, barY, 0.22);
    pose.elbowPoleL.set(0.45, -0.1, -0.89).normalize();
    pose.elbowPoleR.set(-0.45, -0.1, -0.89).normalize();

    if (isEuro) {
      // Mount oddProps.pinchBlock (NOT full barbell!) for authentic Two-Hand Euro Pinch Block Deadlift
      const pb = showOddPart(eq, 'pinchBlock');
      pb.position.set(0, barY, 0.22);
      pb.scale.set(1.35, 1.0, 1.0);
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
    } else if (style === 'dowel_torque_wring') {
      pose.knucklesL = v(0, 0.42, 0.91).normalize();
      pose.knucklesR = v(0, -0.42, 0.91).normalize();
      mountClinicalHeldEquip(eq, pose, 'dowel', { grip: 'pronated' });
    } else if (style === 'axle_hold' || equip === 'axle') {
      const axle = showOddPart(eq, 'axle');
      positionBarBetween(axle, pose.handL, pose.handR);
    } else {
      mountClinicalHeldEquip(eq, pose, equip === 'none' ? 'barbell' : equip, { grip: 'pronated' });
    }
    return outClinical(ctx, pose, phaseIndex, 0.88 + 0.08 * wave);
  }

  // -------------------------------------------------------------------------
  // 8. HIGHLAND WEIGHT OVER BAR
  // -------------------------------------------------------------------------
  if (kind === 'highland_weight_over_bar') {
    showTurfTrack(eq, { showGrid: true, showLane: false });
    const drive = isHold ? 0.92 + 0.04 * sin : 1 - depth * rom;
    const heelLift = Math.max(0, (drive - 0.6) / 0.4) ** 2 * 0.05;
    const pelvisY = lerp(0.65, 0.92, drive) + heelLift;
    const lean = lerp(0.64, -0.14, drive);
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
    const handY = lerp(0.44, 1.88, drive);
    const handZ = lerp(0.22, 0.02, drive) + arcZ;
    if (variant === 1) {
      pose.handL.set(0.16, handY, handZ);
      pose.handR.set(-0.16, handY, handZ);
    } else {
      pose.handL.set(lerp(0.06, 0.2, drive), handY, handZ);
      pose.handR.set(-0.44, lerp(0.84, 1.32, drive), 0.16);
    }
    pose.elbowPoleL.set(0.75, -0.35, -0.56).normalize();
    pose.elbowPoleR.set(-0.75, -0.35, -0.56).normalize();
    pose.headForward = v(0, lerp(-0.25, 0.5, drive), 0.86).normalize();
    mountClinicalHeldEquip(eq, pose, equip, {
      activeSide: variant === 1 ? 'both' : 'L',
      kbMode: 'hang',
    });
    return outClinical(ctx, pose, phaseIndex, 0.55 + 0.45 * drive);
  }

  // -------------------------------------------------------------------------
  // 9. HIGHLAND SHEAF FORK TOSS, SCOOP THROWS, DISCUS & HAMMER TURNS
  // -------------------------------------------------------------------------
  showTurfTrack(eq, { showGrid: true, showLane: false });
  const style: TacticalHighlandStyle = args.style ?? 'sheaf_toss';

  if (style === 'pivot_180_throw') {
    // Start facing away (-Z, yaw = PI) and execute explosive 180° pivot throw forward (+Z, yaw = 0)!
    const pivot = isHold
      ? 0.92 + 0.04 * sin
      : keyframes(t, [
          [0, 0],
          [0.18, 0],
          [0.58, 1],
          [0.74, 1],
          [0.98, 0],
        ]) * rom;
    const pelvisY = lerp(0.76, 0.89, pivot);
    const lean = lerp(0.28, 0.08, pivot);
    const pose = makeStandingBase(pelvisY, lean, 0.26);
    pose.footL.set(0.24, 0.014, lerp(-0.08, 0.22, pivot));
    pose.footR.set(-0.24, 0.014, lerp(0.08, -0.18, pivot));
    const handY = lerp(0.82, 1.32, pivot);
    const handZ = lerp(0.24, 0.62, pivot);
    pose.handL.set(0.15, handY, handZ);
    pose.handR.set(-0.15, handY, handZ);
    pose.elbowPoleL.set(0.78, -0.35, -0.52).normalize();
    pose.elbowPoleR.set(-0.78, -0.35, -0.52).normalize();
    // Full 180-degree world yaw rotation from facing away (PI) to forward release (0)
    transformPoseWorld(pose, 0, 0, 0, lerp(Math.PI, 0, pivot));
    mountClinicalHeldEquip(eq, pose, equip === 'none' ? 'medicine_ball' : equip, {
      grip: 'neutral',
    });
    const ph: 0 | 1 | 2 | 3 = t < 0.2 ? 0 : t < 0.58 ? 1 : t < 0.76 ? 2 : 3;
    return outClinical(ctx, pose, ph, 0.5 + 0.5 * pivot);
  }

  if (style === 'wfd_cone_entry' || equip === 'cones') {
    placeAgilityCones(eq, [
      [0.55, 0.52],
      [-0.55, 0.52],
      [0.55, -0.45],
      [-0.55, -0.45],
    ]);
  }
  const s = variant === 1 ? -1 : 1;
  const toss = isHold
    ? 0.92 + 0.04 * sin
    : style === 'dead_stop_scoop'
      ? keyframes(t, [
          [0, 0],
          [0.34, 0],
          [0.64, 1],
          [0.76, 1],
          [0.98, 0],
        ]) * rom
      : 1 - depth * rom;

  const pelvisX = s * lerp(-0.08, 0.07, toss);
  const pelvisY = lerp(0.72, 0.91, toss);
  const pelvisZ = lerp(-0.05, 0.02, toss);
  const lean = lerp(0.46, -0.1, toss);
  const yaw = style === 'hammer_three_turn' ? sin * 1.15 : s * lerp(-0.56, 0.5, toss);
  const pose = makeStandingBase(pelvisY, 0, 0.28);
  applyRotatedTrunk(pose, v(pelvisX, pelvisY, pelvisZ), lean, yaw);
  pose.footL.set(0.28, 0.014, s === 1 ? 0.08 : -0.05);
  pose.footR.set(-0.28, 0.014, s === 1 ? -0.05 : 0.08);
  pose.kneePoleL.set(0.35, 0.15, 0.92).normalize();
  pose.kneePoleR.set(-0.35, 0.15, 0.92).normalize();

  if (style === 'discus_dowel_orbit') {
    const orbit = sin * 0.42;
    pose.handL.set(0.46, 1.36 + orbit * 0.24, 0.38 - orbit * 0.1);
    pose.handR.set(-0.46, 1.36 - orbit * 0.24, 0.38 + orbit * 0.1);
    pose.elbowPoleL.set(0.55, -0.55, -0.62).normalize();
    pose.elbowPoleR.set(-0.55, -0.55, -0.62).normalize();
  } else {
    const arcZ = Math.sin(toss * Math.PI) * 0.28;
    const leadHand = v(
      s * lerp(-0.06, 0.42, toss),
      lerp(0.54, 1.78, toss),
      lerp(0.36, 0.18, toss) + arcZ,
    );
    const rearHand = v(
      s * lerp(-0.4, 0.04, toss),
      lerp(0.62, 1.64, toss),
      lerp(0.28, 0.22, toss) + arcZ,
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
  }
  pose.headForward = v(
    Math.sin(yaw) * 0.7,
    lerp(-0.22, 0.42, toss),
    Math.cos(yaw) * 0.85,
  ).normalize();
  mountClinicalHeldEquip(eq, pose, equip);
  return outClinical(ctx, pose, phaseIndex, 0.5 + 0.5 * toss);
}
