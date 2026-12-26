import { showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import {
  computeCurvedSpineMid,
  makeStandingBase,
  positionBandBetween,
  swingPhase,
  type AnimationFrameOutput,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import { showTurfTrack } from '@/reboot/workout/studio3d/animations/builders/common';
import {
  V_Y,
  V_Z,
  lerp,
  makeClinicalChair,
  mountClinicalHeldEquip,
  outClinical,
  v,
  type ClinicalEquipKind,
} from '@/reboot/workout/studio3d/animations/builders3/clinical/shared';

export type ErgoTravelKind =
  | 'ergo_desk_wrist_tendon_glide'
  | 'ergo_desk_thoracic_extension'
  | 'ergo_standing_hip_shift'
  | 'travel_seated_dvt_pump';

export type ErgoTravelStyle =
  // Desk thoracic
  | 'chair_temples_arch'
  | 'c7_t1_glide'
  // Desk wrist & hand
  | 'tendon_glide'
  | 'lsvt_starburst_spread'
  | 'table_flexion_slide'
  | 'band_wrist_distract'
  | 'band_elbow_traction'
  // Standing hip / rib / somatic
  | 'pelvic_circle'
  | 'lateral_shift'
  | 'sagittal_pelvic_align'
  | 'mdt_overpressure'
  | 'ribcage_iso_fig8'
  | 'bear_waist_stir'
  | 'swinging_tail'
  | 'ankle_crown_sway'
  // Seated travel & toe yoga
  | 'dvt_pump'
  | 'toe_yoga';

export type ErgoTravelArgs = {
  kind: ErgoTravelKind;
  style?: ErgoTravelStyle;
  equip: ClinicalEquipKind;
  rom: number;
  isHold: boolean;
  variant: number;
};

export function evalErgoAndTravel(
  ctx: ExerciseAnimContext,
  args: ErgoTravelArgs,
): AnimationFrameOutput {
  const { kind, equip, rom, isHold, variant } = args;
  const { phaseIndex, cycle01, eq } = ctx;
  const t = ((cycle01 % 1) + 1) % 1;
  const rad = t * Math.PI * 2;
  const sin = Math.sin(rad);
  const cos = Math.cos(rad);
  const wave = 0.5 - 0.5 * cos;

  // -------------------------------------------------------------------------
  // 1. DESK WRIST TENDON GLIDE, TABLE FLEXION SLIDE & BAND WRIST/ELBOW TRACTION
  // -------------------------------------------------------------------------
  if (kind === 'ergo_desk_wrist_tendon_glide') {
    const style: ErgoTravelStyle = args.style ?? 'tendon_glide';

    if (style === 'table_flexion_slide') {
      // Stage-1 frozen-shoulder table-supported forward flexion slide over studio counter!
      const counter = showOddPart(eq, 'counter');
      counter.position.set(0, 0, 0.34);
      const slide = isHold ? 0.9 : wave * rom;
      const pose = makeStandingBase(lerp(0.86, 0.78, slide), lerp(0.18, 0.68, slide), 0.18);
      pose.pelvis.z = -0.18 - slide * 0.14;
      pose.ribcage.z += pose.pelvis.z;
      pose.head.z += pose.pelvis.z;
      pose.footL.z = -0.22;
      pose.footR.z = -0.22;
      pose.handL.set(0.2, 0.94, lerp(0.36, 0.54, slide));
      pose.handR.set(-0.2, 0.94, lerp(0.36, 0.54, slide));
      pose.elbowPoleL.set(0.42, -0.78, -0.46).normalize();
      pose.elbowPoleR.set(-0.42, -0.78, -0.46).normalize();
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = V_Y.clone();
      pose.handPalmNormalR = V_Y.clone();
      return outClinical(ctx, pose, phaseIndex, 0.35 + 0.3 * slide);
    }

    const pose = makeClinicalChair(eq, {
      lean: 0.03,
      pelvisZ: 0.04,
      footZ: 0.46,
      stanceHalf: 0.17,
    });

    if (style === 'lsvt_starburst_spread') {
      const burst = isHold ? 0.94 : wave * rom;
      pose.handL.set(lerp(0.18, 0.46, burst), lerp(0.96, 1.18, burst), 0.42);
      pose.handR.set(-lerp(0.18, 0.46, burst), lerp(0.96, 1.18, burst), 0.42);
      pose.elbowPoleL.set(0.55, -0.68, -0.48).normalize();
      pose.elbowPoleR.set(-0.55, -0.68, -0.48).normalize();
      pose.handPostureL = burst > 0.3 ? 'flat' : 'grip';
      pose.handPostureR = burst > 0.3 ? 'flat' : 'grip';
      pose.handPalmNormalL = V_Z.clone();
      pose.handPalmNormalR = V_Z.clone();
      return outClinical(ctx, pose, phaseIndex, 0.45 + 0.5 * burst);
    }

    if (style === 'band_wrist_distract' || style === 'band_elbow_traction') {
      const pull = isHold ? 0.92 + 0.04 * sin : wave * rom;
      pose.handL.set(0.22, 0.96, 0.48 - pull * 0.06);
      pose.handR.set(-0.22, 0.96, 0.48 - pull * 0.06);
      pose.elbowPoleL.set(0.35, -0.86, -0.36).normalize();
      pose.elbowPoleR.set(-0.35, -0.86, -0.36).normalize();
      if (style === 'band_wrist_distract') {
        pose.knucklesL = v(0, 0.68 * pull, 0.74).normalize();
        pose.knucklesR = v(0, 0.68 * pull, 0.74).normalize();
      }
      const band = eq.use('resistanceBand');
      const anchorY = equip === 'band_floor' ? 0.16 : 0.96;
      positionBandBetween(band, [pose.handL.clone(), v(0, anchorY, 1.18), pose.handR.clone()]);
      return outClinical(ctx, pose, phaseIndex, 0.5 + 0.38 * pull);
    }

    const phaseR = variant === 1 ? -1 : 1;
    pose.handL.set(0.24, 0.98 + sin * 0.025 * rom, 0.44);
    pose.handR.set(-0.24, 0.98 + sin * phaseR * 0.025 * rom, 0.44);
    pose.elbowPoleL.set(0.35, -0.86, -0.36).normalize();
    pose.elbowPoleR.set(-0.35, -0.86, -0.36).normalize();
    const pitchL = sin * 0.72 * rom;
    const pitchR = sin * phaseR * 0.72 * rom;
    pose.knucklesL = v(0.04, pitchL, 0.96).normalize();
    pose.knucklesR = v(-0.04, pitchR, 0.96).normalize();
    pose.handRollL = cos * 1.1 * rom;
    pose.handRollR = -cos * phaseR * 1.1 * rom;
    pose.handPostureL = sin > 0 ? 'flat' : 'grip';
    pose.handPostureR = sin * phaseR > 0 ? 'flat' : 'grip';
    mountClinicalHeldEquip(eq, pose, equip, { grip: 'neutral' });
    return outClinical(ctx, pose, swingPhase(t), 0.45 + 0.35 * Math.abs(sin));
  }

  // -------------------------------------------------------------------------
  // 2. DESK THORACIC EXTENSION & C7-T1 JUNCTION GLIDE
  // -------------------------------------------------------------------------
  if (kind === 'ergo_desk_thoracic_extension') {
    const style: ErgoTravelStyle = args.style ?? 'chair_temples_arch';
    const arch = isHold ? 0.86 + 0.08 * sin : wave * rom;
    const lean = style === 'c7_t1_glide' ? 0.04 - arch * 0.28 : 0.04 - arch * 0.24;
    const pose = makeClinicalChair(eq, { lean, pelvisZ: 0.05, footZ: 0.46, stanceHalf: 0.17 });
    pose.pelvisForward = V_Z.clone();
    pose.spineMid = computeCurvedSpineMid(
      pose.pelvis,
      pose.ribcage,
      pose.torsoForward,
      (style === 'c7_t1_glide' ? 0.055 : 0.044) * arch,
    );
    if (style === 'c7_t1_glide') {
      // Fingertips cleanly at temples with wide open elbows + visible C7-T1 / upper-thoracic extension
      pose.head.z -= 0.02 * arch;
      pose.headForward = v(0, Math.sin(arch * 0.36), Math.cos(arch * 0.36)).normalize();
      pose.handL.set(0.17, pose.head.y + 0.01, pose.head.z + 0.02);
      pose.handR.set(-0.17, pose.head.y + 0.01, pose.head.z + 0.02);
      pose.elbowPoleL.set(0.95, 0.12 + arch * 0.22, 0.08 - arch * 0.38).normalize();
      pose.elbowPoleR.set(-0.95, 0.12 + arch * 0.22, 0.08 - arch * 0.38).normalize();
    } else {
      pose.headForward = v(0, Math.sin(arch * 0.34), Math.cos(arch * 0.34)).normalize();
      const openW = variant === 1 ? 0.21 : 0.18;
      pose.handL.set(openW, pose.head.y + 0.01, pose.head.z - 0.02);
      pose.handR.set(-openW, pose.head.y + 0.01, pose.head.z - 0.02);
      pose.elbowPoleL.set(0.95, 0.14 + arch * 0.18, 0.12 - arch * 0.34).normalize();
      pose.elbowPoleR.set(-0.95, 0.14 + arch * 0.18, 0.12 - arch * 0.34).normalize();
    }
    return outClinical(ctx, pose, phaseIndex, 0.4 + 0.45 * arch);
  }

  // -------------------------------------------------------------------------
  // 3. STANDING HIP SHIFT, RIBCAGE ISOLATION & SOMATIC SWAYS
  // -------------------------------------------------------------------------
  if (kind === 'ergo_standing_hip_shift') {
    showTurfTrack(eq, { showGrid: true, showLane: false });
    const style: ErgoTravelStyle =
      args.style ?? (variant === 1 ? 'lateral_shift' : 'pelvic_circle');

    if (style === 'ribcage_iso_fig8') {
      // Pelvis stays anchored while RIBCAGE glides in a smooth figure-8 isolation!
      const rx = sin * 0.085 * rom;
      const rz = Math.sin(rad * 2) * 0.04 * rom;
      const pose = makeStandingBase(0.875, 0.01, 0.2);
      pose.ribcage.set(rx, 1.315, rz);
      pose.head.set(rx * 0.45, 1.515, rz * 0.45);
      pose.handL.set(0.38, 1.06, 0.12);
      pose.handR.set(-0.38, 1.06, 0.12);
      return outClinical(ctx, pose, swingPhase(t), 0.45 + 0.3 * Math.abs(sin));
    }

    if (style === 'ankle_crown_sway') {
      // Subtle inverted-pendulum whole-body sway from ankles, arms relaxed!
      const swX = sin * 0.045 * rom;
      const swZ = cos * 0.045 * rom;
      const pose = makeStandingBase(0.88, swZ * 0.8, 0.16);
      pose.pelvis.set(swX, 0.88, swZ);
      pose.ribcage.set(swX * 1.45, 1.32, swZ * 1.45);
      pose.head.set(swX * 1.65, 1.52, swZ * 1.65);
      pose.handL.set(swX * 1.1 + 0.26, 0.86, swZ * 1.1 + 0.04);
      pose.handR.set(swX * 1.1 - 0.26, 0.86, swZ * 1.1 + 0.04);
      return outClinical(ctx, pose, swingPhase(t), 0.35);
    }

    if (style === 'sagittal_pelvic_align') {
      // Schroth sagittal pelvic-rim glide back over ankles with lumbar neutralization
      const glide = isHold ? 0.9 : wave;
      const hipZ = lerp(0.11, -0.04, glide);
      const pose = makeStandingBase(0.875, lerp(0.06, -0.02, glide), 0.18);
      pose.pelvis.set(0, 0.875, hipZ);
      pose.ribcage.set(0, 1.315, lerp(0.02, -0.02, glide));
      pose.head.set(0, 1.515, lerp(0.03, -0.02, glide));
      pose.spineMid = computeCurvedSpineMid(
        pose.pelvis,
        pose.ribcage,
        pose.torsoForward,
        lerp(0.035, -0.01, glide),
      );
      pose.footL.set(0.18, 0.014, 0.0);
      pose.footR.set(-0.18, 0.014, 0.0);
      pose.handL.set(0.2, pose.pelvis.y + 0.06, hipZ + 0.02);
      pose.handR.set(-0.2, pose.pelvis.y + 0.06, hipZ + 0.02);
      pose.elbowPoleL.set(0.95, 0.05, -0.3).normalize();
      pose.elbowPoleR.set(-0.95, 0.05, -0.3).normalize();
      return outClinical(ctx, pose, phaseIndex, 0.42 + 0.38 * glide);
    }

    const hipX = style === 'mdt_overpressure' ? wave * 0.1 * rom : sin * 0.105 * rom;
    const hipZ =
      style === 'pelvic_circle' || style === 'bear_waist_stir'
        ? 0.095 * cos * rom
        : 0.015 * sin * rom;
    const pelvisY = 0.875 - Math.abs(hipX) * 0.14;
    const pose = makeStandingBase(pelvisY, 0.01, 0.22);
    pose.pelvis.set(hipX, pelvisY, hipZ);
    const spineDir = v(-hipX * 0.16, 0.44, -hipZ * 0.14).normalize();
    pose.ribcage.copy(pose.pelvis).addScaledVector(spineDir, 0.44);
    pose.head.copy(pose.pelvis).addScaledVector(spineDir, 0.64);
    if (style === 'pelvic_circle') {
      pose.spineMid = computeCurvedSpineMid(
        pose.pelvis,
        pose.ribcage,
        pose.torsoForward,
        cos * 0.032 * rom,
      );
    }
    pose.footL.set(0.22, 0.014, 0.02);
    pose.footR.set(-0.22, 0.014, 0.02);

    if (style === 'bear_waist_stir') {
      // Hollow bear paws hovering gently in front of abdomen
      pose.handL.set(pose.pelvis.x + 0.24, pose.pelvis.y + 0.16, pose.pelvis.z + 0.26);
      pose.handR.set(pose.pelvis.x - 0.24, pose.pelvis.y + 0.16, pose.pelvis.z + 0.26);
      pose.elbowPoleL.set(0.75, -0.45, -0.48).normalize();
      pose.elbowPoleR.set(-0.75, -0.45, -0.48).normalize();
    } else if (style === 'mdt_overpressure') {
      // Right hand pressing firmly against lateral hip crest while left arm relaxes
      pose.handR.set(pose.pelvis.x - 0.19, pose.pelvis.y + 0.04, pose.pelvis.z + 0.02);
      pose.handL.set(pose.pelvis.x + 0.26, pose.pelvis.y - 0.02, pose.pelvis.z + 0.04);
      pose.elbowPoleR.set(-0.94, 0.1, -0.32).normalize();
    } else {
      pose.handL.set(pose.pelvis.x + 0.2, pose.pelvis.y + 0.07, pose.pelvis.z + 0.02);
      pose.handR.set(pose.pelvis.x - 0.2, pose.pelvis.y + 0.07, pose.pelvis.z + 0.02);
      pose.elbowPoleL.set(0.95, 0.05, -0.3).normalize();
      pose.elbowPoleR.set(-0.95, 0.05, -0.3).normalize();
    }
    if (style === 'swinging_tail') {
      pose.headForward = v(-sin * 0.48, -0.14, 0.87).normalize();
    }
    return outClinical(ctx, pose, swingPhase(t), 0.4 + 0.3 * Math.abs(sin));
  }

  // -------------------------------------------------------------------------
  // 4. TRAVEL SEATED DVT PUMP & CLINICAL TOE YOGA
  // -------------------------------------------------------------------------
  const style: ErgoTravelStyle = args.style ?? 'dvt_pump';
  const pose = makeClinicalChair(eq, { lean: 0.02, pelvisZ: 0.05, footZ: 0.48, stanceHalf: 0.17 });

  if (style === 'toe_yoga') {
    // Feet flat on floor with focused alternating hallux / 4-toe forefoot pitch!
    pose.footL.set(0.17, 0.008, 0.48);
    pose.footR.set(-0.17, 0.008, 0.48);
    pose.footForwardL = v(sin * 0.14, Math.max(0, sin) * 0.28 * rom, 0.96).normalize();
    pose.footForwardR = v(-sin * 0.14, Math.max(0, -sin) * 0.28 * rom, 0.96).normalize();
    pose.handL.set(0.22, 0.69, 0.32);
    pose.handR.set(-0.22, 0.69, 0.32);
    return outClinical(ctx, pose, swingPhase(t), 0.42 + 0.3 * Math.abs(sin));
  }

  const pumpL = isHold ? 0.8 + 0.1 * sin : Math.max(0, sin) ** 2 * rom;
  const pumpR = isHold ? 0 : Math.max(0, -sin) ** 2 * rom;
  const kneeLift = variant === 1 ? 0.055 : 0.125;
  pose.footL.set(0.18, 0.012 + pumpL * kneeLift + pumpR * 0.035, 0.48 + pumpL * 0.04);
  pose.footR.set(-0.18, 0.012 + pumpR * kneeLift + pumpL * 0.035, 0.48 + pumpR * 0.04);
  pose.footForwardL = v(0.04, pumpL * 0.52 - pumpR * 0.34, 0.92).normalize();
  pose.footForwardR = v(-0.04, pumpR * 0.52 - pumpL * 0.34, 0.92).normalize();
  pose.kneePoleL.set(0.1, 0.48, 0.87).normalize();
  pose.kneePoleR.set(-0.1, 0.48, 0.87).normalize();
  pose.shoulderLiftL = 0.02 * sin * rom;
  pose.shoulderLiftR = 0.02 * sin * rom;
  pose.handL.set(0.24, 0.72 + sin * 0.02, 0.32 + cos * 0.018);
  pose.handR.set(-0.24, 0.72 + sin * 0.02, 0.32 + cos * 0.018);
  pose.elbowPoleL.set(0.55, -0.62, -0.56).normalize();
  pose.elbowPoleR.set(-0.55, -0.62, -0.56).normalize();
  return outClinical(ctx, pose, swingPhase(t), 0.45 + 0.35 * (pumpL + pumpR));
}
