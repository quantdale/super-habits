import { showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import {
  computeCurvedSpineMid,
  keyframes,
  makeStandingBase,
  positionKettlebellAtHand,
  positionKettlebellRackOrOverhead,
  swingPhase,
  type AnimationFrameOutput,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import {
  showTurfTrack,
  transformPoseWorld,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  V_Y,
  V_Z,
  lerp,
  mountClinicalHeldEquip,
  outClinical,
  v,
  type ClinicalEquipKind,
} from '@/reboot/workout/studio3d/animations/builders3/clinical/shared';

export type OtagoNeuroKind =
  | 'otago_tandem_walk'
  | 'otago_heel_toe_walk'
  | 'otago_side_step_turn'
  | 'lsvt_big_floor_to_sky'
  | 'lsvt_big_step_and_reach'
  | 'osteogenic_heel_drop';

export type OtagoNeuroStyle =
  // Tandem
  | 'tandem_walk'
  | 'tandem_hold'
  | 'tandem_supported_hold'
  | 'semi_tandem_hold'
  | 'tandem_kb_rack_suitcase'
  // Heel/Toe Walk
  | 'toe_walk'
  | 'heel_walk'
  | 'backward_heel_walk'
  | 'heel_hold'
  | 'toe_hold'
  | 'acl_heel_roll_gait'
  // Side Step & Turn
  | 'side_step'
  | 'turn_180'
  | 'four_square'
  | 'side_step_horizon_reach'
  | 'side_step_chest_turn'
  // Floor-to-sky & expressive folds
  | 'star_reach'
  | 'needle_sea_bottom'
  | 'segmental_roll_down'
  | 'yin_squat_dangle'
  | 'ballet_cambre'
  // Step & Reach
  | 'step_reach_fwd'
  | 'step_reach_diag'
  | 'step_reach_back'
  | 'mambo_cha_cha'
  | 'monkey_pluck'
  | 'psoas_lunge_overhead'
  // Osteogenic Heel Drop
  | 'heel_drop'
  | 'heel_drop_split'
  | 'heel_to_toe_rocker'
  | 'elastic_rebound_pulse'
  | 'lsvt_heel_rise_star';

export type OtagoNeuroArgs = {
  kind: OtagoNeuroKind;
  style?: OtagoNeuroStyle;
  equip: ClinicalEquipKind;
  rom: number;
  isHold: boolean;
  variant: number;
};

export function evalOtagoAndNeuro(
  ctx: ExerciseAnimContext,
  args: OtagoNeuroArgs,
): AnimationFrameOutput {
  const { kind, equip, rom, isHold, variant } = args;
  const { depth, phaseIndex, cycle01, eq } = ctx;
  const t = ((cycle01 % 1) + 1) % 1;
  const rad = t * Math.PI * 2;
  const sin = Math.sin(rad);
  const cos = Math.cos(rad);

  // -------------------------------------------------------------------------
  // 1. OTAGO TANDEM WALK & STATIC TANDEM HOLDS
  // -------------------------------------------------------------------------
  if (kind === 'otago_tandem_walk') {
    const style: OtagoNeuroStyle =
      args.style ??
      (isHold
        ? variant === 1
          ? 'semi_tandem_hold'
          : 'tandem_hold'
        : equip === 'kettlebell_dual'
          ? 'tandem_kb_rack_suitcase'
          : 'tandem_walk');

    if (
      style === 'tandem_hold' ||
      style === 'tandem_supported_hold' ||
      style === 'semi_tandem_hold'
    ) {
      // Static inline tandem / semi-tandem hold — feet stay STILL and turf stays STILL!
      showTurfTrack(eq, { showGrid: true, showLane: true });
      const microX = sin * 0.012;
      const pose = makeStandingBase(0.88, 0.01, 0.055);
      pose.pelvis.x = microX;
      pose.ribcage.x = microX * 0.7;
      pose.head.x = microX * 0.4;
      const isSemi = style === 'semi_tandem_hold';
      pose.footL.set(isSemi ? 0.07 : 0.025, 0.012, isSemi ? 0.1 : 0.145);
      pose.footR.set(isSemi ? -0.07 : -0.025, 0.012, isSemi ? -0.06 : -0.145);
      if (style === 'tandem_supported_hold') {
        const chair = showOddPart(eq, 'chair');
        chair.position.set(0.42, 0, 0.24);
        pose.handL.set(0.32, 0.96, 0.04);
        pose.handR.set(-0.34, 0.96, 0.08);
        pose.elbowPoleL.set(0.55, -0.7, -0.45).normalize();
        pose.elbowPoleR.set(-0.55, -0.7, -0.45).normalize();
      } else {
        pose.handL.set(0.46 + microX * 0.3, 1.06 + cos * 0.018, 0.1);
        pose.handR.set(-0.46 + microX * 0.3, 1.06 - cos * 0.018, 0.1);
        pose.elbowPoleL.set(0.45, -0.75, -0.48).normalize();
        pose.elbowPoleR.set(-0.45, -0.75, -0.48).normalize();
      }
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.headForward = V_Z.clone();
      return outClinical(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.56);
    }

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
    const pulseL = Math.max(0, c) ** 2;
    const pulseR = Math.max(0, -c) ** 2;
    const swayX = -s * 0.02 * rom;
    const pelvisY = 0.878 - (pulseL + pulseR) * 0.012;
    const pose = makeStandingBase(pelvisY, dir === 1 ? 0.03 : 0.015, 0.055);
    pose.pelvis.x = swayX;
    pose.ribcage.x = swayX * 0.65;
    pose.head.x = swayX * 0.4;
    pose.footL.set(0.054 + pulseL * 0.05, 0.014 + pulseL * 0.075 * rom, s * 0.145 * rom);
    pose.footR.set(-0.054 - pulseR * 0.05, 0.014 + pulseR * 0.075 * rom, -s * 0.145 * rom);

    if (style === 'tandem_kb_rack_suitcase') {
      // Left KB in StrongFirst front rack clear of chest/shoulder, Right KB in suitcase hang!
      pose.handL.set(0.26 + swayX * 0.4, 1.22, 0.28);
      pose.elbowPoleL.set(0.35, -0.86, 0.36).normalize();
      pose.handR.set(-0.34 + swayX * 0.4, 0.78, 0.04);
      pose.elbowPoleR.set(-0.4, -0.78, -0.48).normalize();
      pose.handPostureL = 'grip';
      pose.handPostureR = 'grip';
      const armL = solveArm(pose, 'L');
      eq.kettlebell.visible = true;
      positionKettlebellRackOrOverhead(eq.kettlebell, armL.hand, armL.handDir, V_Z, v(1, 0, 0));
      const kbR = eq.use('kettlebellR').root;
      positionKettlebellAtHand(kbR, pose.handR, V_Y, V_Z);
      return outClinical(ctx, pose, swingPhase(t), 0.72 + 0.15 * (pulseL + pulseR));
    }

    pose.handL.set(0.54 + swayX * 0.3, pelvisY + 0.22 + c * 0.025, 0.12 - s * 0.035);
    pose.handR.set(-0.54 + swayX * 0.3, pelvisY + 0.22 - c * 0.025, 0.12 + s * 0.035);
    pose.elbowPoleL.set(0.45, -0.75, -0.48).normalize();
    pose.elbowPoleR.set(-0.45, -0.75, -0.48).normalize();
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    pose.handPalmNormalL = V_Y.clone();
    pose.handPalmNormalR = V_Y.clone();
    pose.handForwardL = v(0.86, 0, 0.5).normalize();
    pose.handForwardR = v(-0.86, 0, 0.5).normalize();
    pose.headForward = v(0, dir === 1 ? -0.18 : -0.08, 0.98).normalize();
    mountClinicalHeldEquip(eq, pose, equip, { grip: 'neutral' });
    return outClinical(ctx, pose, swingPhase(t), 0.55 + 0.2 * (pulseL + pulseR));
  }

  // -------------------------------------------------------------------------
  // 2. OTAGO HEEL / TOE WALKS & HOLDS + ACL GAIT ROLL-THROUGH
  // -------------------------------------------------------------------------
  if (kind === 'otago_heel_toe_walk') {
    const style: OtagoNeuroStyle =
      args.style ??
      (isHold
        ? variant === 1
          ? 'heel_hold'
          : 'toe_hold'
        : variant === 1
          ? 'heel_walk'
          : 'toe_walk');

    if (style === 'heel_hold' || style === 'toe_hold') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const isHeel = style === 'heel_hold';
      const rise = isHeel ? 0 : 0.075 * rom;
      const pose = makeStandingBase(
        (isHeel ? 0.865 : 0.88 + rise) + sin * 0.005,
        isHeel ? 0.055 : 0.015,
        0.15,
      );
      pose.footL.set(0.15, isHeel ? 0.036 : 0.014 + rise, 0.02);
      pose.footR.set(-0.15, isHeel ? 0.036 : 0.014 + rise, 0.02);
      const pitch = v(0, isHeel ? 0.42 * rom : -0.44 * rom, 0.9).normalize();
      pose.footForwardL = pitch;
      pose.footForwardR = pitch.clone();
      pose.handL.set(0.38, pose.pelvis.y + 0.16, 0.16);
      pose.handR.set(-0.38, pose.pelvis.y + 0.16, 0.16);
      pose.elbowPoleL.set(0.62, -0.5, -0.6).normalize();
      pose.elbowPoleR.set(-0.62, -0.5, -0.6).normalize();
      return outClinical(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.68);
    }

    const isBack = style === 'backward_heel_walk';
    showTurfTrack(eq, {
      scrollCycle: t,
      scrollDir: isBack ? 1 : -1,
      showGrid: false,
      showLane: true,
    });
    const s = isBack ? -sin : sin;
    const c = isBack ? -cos : cos;
    const pulseL = Math.max(0, c) ** 2;
    const pulseR = Math.max(0, -c) ** 2;

    let pose: RigPose;
    if (style === 'acl_heel_roll_gait') {
      const pelvisY = 0.875 - 0.012 * (pulseL + pulseR);
      pose = makeStandingBase(pelvisY, 0.03, 0.15);
      pose.footL.set(0.15, 0.014 + pulseL * 0.06 * rom, s * 0.2 * rom);
      pose.footR.set(-0.15, 0.014 + pulseR * 0.06 * rom, -s * 0.2 * rom);
      // Pronounced heel-strike dorsiflexion when foot leads forward, plantar push-off when trailing!
      pose.footForwardL = v(0, s * 0.42 * rom, 0.91).normalize();
      pose.footForwardR = v(0, -s * 0.42 * rom, 0.91).normalize();
    } else if (style === 'heel_walk' || isBack) {
      const pelvisY = 0.865 - 0.01 * (pulseL + pulseR);
      pose = makeStandingBase(pelvisY, 0.06, 0.15);
      pose.footL.set(0.15, 0.038 + pulseL * 0.065 * rom, s * 0.15 * rom);
      pose.footR.set(-0.15, 0.038 + pulseR * 0.065 * rom, -s * 0.15 * rom);
      const dorsiflex = v(0, 0.42 * rom, 0.91).normalize();
      pose.footForwardL = dorsiflex;
      pose.footForwardR = dorsiflex.clone();
    } else {
      const rise = 0.075 * rom;
      const pelvisY = 0.88 + rise - 0.01 * (pulseL + pulseR);
      pose = makeStandingBase(pelvisY, 0.025, 0.15);
      pose.footL.set(0.15, 0.016 + rise + pulseL * 0.065 * rom, s * 0.15 * rom);
      pose.footR.set(-0.15, 0.016 + rise + pulseR * 0.065 * rom, -s * 0.15 * rom);
      const plantar = v(0, -0.44 * rom, 0.9).normalize();
      pose.footForwardL = plantar;
      pose.footForwardR = plantar.clone();
    }
    pose.handL.set(0.36, pose.pelvis.y + 0.16, 0.18 - s * 0.08);
    pose.handR.set(-0.36, pose.pelvis.y + 0.16, 0.18 + s * 0.08);
    pose.elbowPoleL.set(0.62, -0.5, -0.6).normalize();
    pose.elbowPoleR.set(-0.62, -0.5, -0.6).normalize();
    mountClinicalHeldEquip(eq, pose, equip, { grip: 'neutral' });
    return outClinical(ctx, pose, swingPhase(t), 0.62 + 0.2 * (pulseL + pulseR));
  }

  // -------------------------------------------------------------------------
  // 3. OTAGO SIDE STEP, 4-SQUARE, 180 TURN & LSVT HORIZON REACH
  // -------------------------------------------------------------------------
  if (kind === 'otago_side_step_turn') {
    const style: OtagoNeuroStyle = args.style ?? (variant === 1 ? 'turn_180' : 'side_step');

    if (style === 'four_square') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      // Smooth 4-quadrant orbit over center crosshairs: forward -> right -> back -> left
      const ox = sin * 0.22 * rom;
      const oz = cos * 0.22 * rom;
      const stepPulse = Math.abs(Math.sin(rad * 2));
      const pose = makeStandingBase(0.875 - 0.018 * stepPulse, 0.03, 0.15);
      pose.footL.set(0.15, 0.014 + Math.max(0, Math.sin(rad * 2)) * 0.08, 0.02);
      pose.footR.set(-0.15, 0.014 + Math.max(0, -Math.sin(rad * 2)) * 0.08, 0.02);
      pose.handL.set(0.38, 1.05, 0.16);
      pose.handR.set(-0.38, 1.05, 0.16);
      transformPoseWorld(pose, ox, 0, oz, 0);
      return outClinical(
        ctx,
        pose,
        t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3,
        0.6 + 0.2 * stepPulse,
      );
    }

    showTurfTrack(eq, { lateral: true, showGrid: true, showLane: true });
    const pL = isHold ? 0.8 + 0.06 * sin : t < 0.5 ? 0.5 - 0.5 * Math.cos(t * Math.PI * 4) : 0;
    const pR = isHold ? 0 : t >= 0.5 ? 0.5 - 0.5 * Math.cos((t - 0.5) * Math.PI * 4) : 0;
    const liftL = isHold ? 0 : t < 0.5 ? Math.sin(t * Math.PI * 4) ** 2 : 0;
    const liftR = isHold ? 0 : t >= 0.5 ? Math.sin((t - 0.5) * Math.PI * 4) ** 2 : 0;
    const shift = (pL - pR) * rom;
    const active = (pL + pR) * rom;
    const bodyX = shift * 0.22;
    const pelvisY = 0.875 - 0.03 * active;
    const yaw =
      style === 'turn_180'
        ? shift * 0.68
        : style === 'side_step_chest_turn'
          ? shift * 0.52
          : shift * 0.14;
    const pose = makeStandingBase(pelvisY, 0.035, 0.15);
    const worldFootLX = 0.15 + pL * 0.25 * rom - pR * 0.1 * rom;
    const worldFootRX = -0.15 - pR * 0.25 * rom + pL * 0.1 * rom;
    pose.footL.set(worldFootLX - bodyX, 0.014 + (liftL * 0.08 + liftR * 0.035) * rom, 0.02);
    pose.footR.set(worldFootRX - bodyX, 0.014 + (liftR * 0.08 + liftL * 0.035) * rom, 0.02);
    if (style === 'side_step_horizon_reach' || style === 'side_step_chest_turn') {
      const span = lerp(0.32, 0.66, active);
      pose.handL.set(span, pelvisY + 0.36 + active * 0.12, 0.12);
      pose.handR.set(-span, pelvisY + 0.36 + active * 0.12, 0.12);
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
    } else {
      pose.handL.set(0.36, pelvisY + 0.18, 0.18);
      pose.handR.set(-0.36, pelvisY + 0.18, 0.18);
    }
    pose.elbowPoleL.set(0.62, -0.5, -0.6).normalize();
    pose.elbowPoleR.set(-0.62, -0.5, -0.6).normalize();
    transformPoseWorld(pose, bodyX, 0, 0, yaw);
    mountClinicalHeldEquip(eq, pose, equip, { grip: 'neutral' });
    return outClinical(ctx, pose, swingPhase(t), 0.55 + 0.28 * active);
  }

  // -------------------------------------------------------------------------
  // 4. LSVT-BIG FLOOR-TO-SKY, SEGMENTAL ROLL-DOWN, NEEDLE & YIN SQUAT-DANGLE
  // -------------------------------------------------------------------------
  if (kind === 'lsvt_big_floor_to_sky') {
    showTurfTrack(eq, { showGrid: true, showLane: false });
    const style: OtagoNeuroStyle = args.style ?? 'star_reach';

    if (style === 'needle_sea_bottom') {
      // Unilateral Tai Chi empty stance: rear right knee bent, front left toe lightly ahead,
      // right hand diving steeply downward like a needle while left hand guards beside hip/ear!
      const dive = 0.5 - 0.5 * cos;
      const pelvisY = lerp(0.86, 0.66, dive);
      const lean = lerp(0.06, 0.72, dive);
      const pose = makeStandingBase(pelvisY, lean, 0.18);
      pose.footL.set(0.14, 0.014, 0.34);
      pose.footR.set(-0.18, 0.014, -0.18);
      pose.pelvis.z = -0.12 * dive;
      pose.ribcage.z += pose.pelvis.z;
      pose.head.z += pose.pelvis.z;
      pose.handR.set(-0.08, lerp(1.18, 0.32, dive), lerp(0.24, 0.38, dive));
      pose.handL.set(0.24, lerp(1.24, 0.94, dive), lerp(0.18, 0.06, dive));
      pose.elbowPoleL.set(0.65, -0.4, -0.64).normalize();
      pose.elbowPoleR.set(-0.55, -0.3, -0.78).normalize();
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      return outClinical(
        ctx,
        pose,
        t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3,
        0.45 + 0.4 * dive,
      );
    }

    if (style === 'yin_squat_dangle') {
      // Alternating deep Yogi squat (0) -> standing forward-fold dangle (1)
      const fold = 0.5 - 0.5 * cos;
      const pelvisY = lerp(0.38, 0.82, fold);
      const lean = lerp(0.34, 1.48, fold);
      const pose = makeStandingBase(pelvisY, lean, 0.26);
      pose.pelvis.z = -0.1;
      pose.ribcage.z += -0.1;
      pose.head.z += -0.1;
      pose.spineMid = computeCurvedSpineMid(
        pose.pelvis,
        pose.ribcage,
        pose.torsoForward,
        -0.055 * fold,
      );
      pose.handL.set(lerp(0.14, 0.22, fold), lerp(0.46, 0.24, fold), lerp(0.32, 0.28, fold));
      pose.handR.set(lerp(-0.14, -0.22, fold), lerp(0.46, 0.24, fold), lerp(0.32, 0.28, fold));
      pose.kneePoleL.set(0.58, 0.22, 0.78).normalize();
      pose.kneePoleR.set(-0.58, 0.22, 0.78).normalize();
      pose.headForward = v(0, lerp(-0.18, -0.92, fold), lerp(0.98, 0.38, fold)).normalize();
      return outClinical(
        ctx,
        pose,
        t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3,
        0.42 + 0.35 * fold,
      );
    }

    if (style === 'segmental_roll_down') {
      // Smooth segmental standing roll-down into loose forward hang & restack upright!
      const roll = 0.5 - 0.5 * cos;
      const pelvisY = lerp(0.88, 0.81, roll);
      const lean = lerp(0.02, 1.38 * rom, roll);
      const pose = makeStandingBase(pelvisY, lean, 0.16);
      pose.pelvis.z = -0.08 * roll;
      pose.ribcage.z += pose.pelvis.z;
      pose.head.z += pose.pelvis.z;
      pose.spineMid = computeCurvedSpineMid(
        pose.pelvis,
        pose.ribcage,
        pose.torsoForward,
        -0.065 * roll,
      );
      pose.handL.set(0.22, lerp(0.86, 0.24, roll), lerp(0.06, 0.34, roll));
      pose.handR.set(-0.22, lerp(0.86, 0.24, roll), lerp(0.06, 0.34, roll));
      pose.elbowPoleL.set(0.45, -0.4, -0.8).normalize();
      pose.elbowPoleR.set(-0.45, -0.4, -0.8).normalize();
      pose.headForward = v(0, lerp(0, -0.92, roll), lerp(1, 0.38, roll)).normalize();
      return outClinical(
        ctx,
        pose,
        t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3,
        0.4 + 0.38 * roll,
      );
    }

    const open = isHold ? 0.92 + 0.05 * sin : 1 - depth * rom;
    const hinge = 1 - open;
    const pelvisY = lerp(0.9, 0.69, hinge);
    const lean = lerp(style === 'ballet_cambre' ? -0.18 : -0.1, 0.74, hinge);
    const pose = makeStandingBase(pelvisY, lean, style === 'ballet_cambre' ? 0.16 : 0.3);
    const pelZ = -hinge * 0.14;
    pose.pelvis.z += pelZ;
    pose.ribcage.z += pelZ;
    pose.head.z += pelZ;
    pose.spineMid = computeCurvedSpineMid(
      pose.pelvis,
      pose.ribcage,
      pose.torsoForward,
      0.04 * open - 0.014 * hinge,
    );
    const sweepOut = Math.sin(open * Math.PI) * 0.15;
    const handX = lerp(0.34, variant === 1 ? 0.54 : 0.46, open) + sweepOut;
    const handY = lerp(0.38, 1.84, open);
    const handZ = lerp(0.28, 0.08, open) + sweepOut * 0.45;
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
    pose.handPalmNormalL = v(0.25, -0.2 * open, -0.95).normalize();
    pose.handPalmNormalR = v(-0.25, -0.2 * open, -0.95).normalize();
    pose.headForward = v(0, lerp(-0.46, 0.34, open), 0.9).normalize();
    mountClinicalHeldEquip(eq, pose, equip, { grip: 'neutral' });
    return outClinical(ctx, pose, phaseIndex, 0.45 + 0.5 * open);
  }

  // -------------------------------------------------------------------------
  // 5. LSVT-BIG STEP & REACH, BACKWARD STEP, MAMBO, MONKEY PLUCK, PSOAS LUNGE
  // -------------------------------------------------------------------------
  if (kind === 'lsvt_big_step_and_reach') {
    showTurfTrack(eq, { showGrid: true, showLane: false });
    const style: OtagoNeuroStyle =
      args.style ?? (variant === 1 ? 'step_reach_diag' : 'step_reach_fwd');

    const pL = isHold
      ? 0.9 + 0.05 * sin
      : t < 0.5
        ? (0.5 - 0.5 * Math.cos(t * Math.PI * 4)) * rom
        : 0;
    const pR = isHold ? 0 : t >= 0.5 ? (0.5 - 0.5 * Math.cos((t - 0.5) * Math.PI * 4)) * rom : 0;
    const liftL = isHold ? 0 : t < 0.5 ? Math.sin(t * Math.PI * 4) ** 2 * 0.08 * rom : 0;
    const liftR = isHold ? 0 : t >= 0.5 ? Math.sin((t - 0.5) * Math.PI * 4) ** 2 * 0.08 * rom : 0;
    const reach = Math.min(1, pL + pR);

    const stepDirZ = style === 'step_reach_back' ? -1 : 1;
    const diagX = style === 'step_reach_diag' ? 0.34 : 0.16;
    const diagZ = style === 'psoas_lunge_overhead' ? 0.5 : style === 'mambo_cha_cha' ? 0.3 : 0.44;
    const pelX = (pL - pR) * diagX * 0.45;
    const pelZ = reach * diagZ * 0.45 * stepDirZ;
    const pelY = 0.88 - reach * (style === 'psoas_lunge_overhead' ? 0.16 : 0.085);
    const lean = 0.04 - reach * 0.14;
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
    pose.footL.set(0.17 + pL * diagX, 0.014 + liftL, 0.02 + pL * diagZ * stepDirZ);
    pose.footR.set(-0.17 - pR * diagX, 0.014 + liftR, 0.02 + pR * diagZ * stepDirZ);
    pose.kneePoleL.set(0.26, 0.15, 0.95).normalize();
    pose.kneePoleR.set(-0.26, 0.15, 0.95).normalize();

    if (style === 'monkey_pluck') {
      // Unilateral alternating high branch pluck with soft hook hand!
      pose.handL.set(
        pelX + lerp(0.24, 0.28, pL),
        lerp(1.06, 1.82, pL),
        pose.ribcage.z + lerp(0.2, 0.28, pL),
      );
      pose.handR.set(
        pelX - lerp(0.24, 0.28, pR),
        lerp(1.06, 1.82, pR),
        pose.ribcage.z + lerp(0.2, 0.28, pR),
      );
    } else if (style === 'psoas_lunge_overhead' || style === 'step_reach_back') {
      const armX = lerp(0.24, 0.34, reach);
      const armY = lerp(1.04, 1.86, reach);
      pose.handL.set(pelX + armX, armY, pose.ribcage.z + 0.06);
      pose.handR.set(pelX - armX, armY, pose.ribcage.z + 0.06);
    } else {
      const armX = lerp(0.24, 0.62, reach);
      const armY = lerp(1.06, 1.54, reach);
      const armZ = pose.ribcage.z + lerp(0.24, -0.05, reach);
      pose.handL.set(pelX + armX, armY, armZ);
      pose.handR.set(pelX - armX, armY, armZ);
    }
    pose.elbowPoleL.set(0.55, -0.55, -0.62).normalize();
    pose.elbowPoleR.set(-0.55, -0.55, -0.62).normalize();
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    pose.headForward = v((pL - pR) * 0.18, 0.16 * reach, 0.97).normalize();
    mountClinicalHeldEquip(eq, pose, equip, { grip: 'neutral' });
    return outClinical(ctx, pose, swingPhase(t), 0.45 + 0.5 * reach);
  }

  // -------------------------------------------------------------------------
  // 6. OSTEOGENIC HEEL DROP, SPLIT HEEL DROP, ANKLE ROCKER & ELASTIC PULSE
  // -------------------------------------------------------------------------
  showTurfTrack(eq, { showGrid: true, showLane: false });
  const style: OtagoNeuroStyle =
    args.style ?? (variant === 1 && !isHold ? 'heel_drop_split' : 'heel_drop');

  if (style === 'heel_to_toe_rocker') {
    const rock = sin * rom;
    const fwd = Math.max(0, rock);
    const back = Math.max(0, -rock);
    const liftY = fwd * 0.068;
    const pose = makeStandingBase(0.88 + liftY, back * 0.04 - fwd * 0.02, 0.16);
    pose.footL.set(0.16, 0.014 + liftY + back * 0.022, 0.02);
    pose.footR.set(-0.16, 0.014 + liftY + back * 0.022, 0.02);
    const pitch = v(0, back * 0.38 - fwd * 0.38, 0.92).normalize();
    pose.footForwardL = pitch;
    pose.footForwardR = pitch.clone();
    pose.handL.set(0.32, pose.pelvis.y + 0.12, 0.12);
    pose.handR.set(-0.32, pose.pelvis.y + 0.12, 0.12);
    return outClinical(ctx, pose, swingPhase(t), 0.45 + 0.4 * Math.abs(rock));
  }

  if (style === 'elastic_rebound_pulse') {
    // Rapid grounded Achilles SSC spring pulses (heels rebound 1cm above floor without resting)
    const bounce = (0.5 + 0.5 * Math.sin(rad * 2)) * rom;
    const liftY = 0.025 + bounce * 0.055;
    const pose = makeStandingBase(0.88 + liftY, 0.02, 0.15);
    pose.footL.set(0.15, 0.014 + liftY, 0.02);
    pose.footR.set(-0.15, 0.014 + liftY, 0.02);
    const footFwd = v(0, -liftY * 5.2, 0.92).normalize();
    pose.footForwardL = footFwd;
    pose.footForwardR = footFwd.clone();
    pose.handL.set(0.28, pose.pelvis.y + 0.14, 0.16);
    pose.handR.set(-0.28, pose.pelvis.y + 0.14, 0.16);
    return outClinical(
      ctx,
      pose,
      t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3,
      0.65 + 0.3 * bounce,
    );
  }

  const rise = isHold
    ? 0.92 + 0.04 * sin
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
  if (style === 'heel_drop_split') {
    // 70/30 asymmetric staggered split stance!
    pose.footL.set(0.16, 0.014 + liftY, 0.16);
    pose.footR.set(-0.16, 0.014 + liftY, -0.14);
  } else {
    pose.footL.set(0.16, 0.014 + liftY, 0.02);
    pose.footR.set(-0.16, 0.014 + liftY, 0.02);
  }
  const footFwd = v(0, -rise * 0.42, 1).normalize();
  pose.footForwardL = footFwd;
  pose.footForwardR = footFwd.clone();

  if (style === 'lsvt_heel_rise_star') {
    pose.handL.set(lerp(0.28, 0.54, rise), lerp(1.04, 1.88, rise), 0.08);
    pose.handR.set(-lerp(0.28, 0.54, rise), lerp(1.04, 1.88, rise), 0.08);
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
  } else if (equip === 'kettlebell_goblet') {
    pose.handL.set(0.11, pose.ribcage.y - 0.02, pose.ribcage.z + 0.24);
    pose.handR.set(-0.11, pose.ribcage.y - 0.02, pose.ribcage.z + 0.24);
    pose.elbowPoleL.set(0.55, -0.78, -0.28).normalize();
    pose.elbowPoleR.set(-0.55, -0.78, -0.28).normalize();
  } else if (variant === 1) {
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
  mountClinicalHeldEquip(eq, pose, equip, { grip: 'neutral' });
  const ph: 0 | 1 | 2 | 3 = t < 0.5 ? 0 : t < 0.64 ? 1 : t < 0.82 ? 2 : 3;
  return outClinical(ctx, pose, ph, 0.45 + 0.5 * rise);
}
