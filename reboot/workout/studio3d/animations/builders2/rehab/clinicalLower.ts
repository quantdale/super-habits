import {
  makeStandingBase,
  positionBandBehindKnee,
  positionBandBetween,
  positionCableStrands,
  swingPhase,
  toTowerLocal,
  type AnimationFrameOutput,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  lerp,
  makeChairSeated,
  outFrame,
  placeFloorTowel,
  repWave,
  setMoveHold,
  v,
  type RehabEquipKind,
} from '@/reboot/workout/studio3d/animations/builders2/rehab/shared';

export type ClinicalLowerKind = 'rehab_knee_tke' | 'rehab_ankle_foot';

export type ClinicalLowerStyle =
  // Knee TKE
  | 'tke_bilateral'
  | 'tke_split'
  | 'tke_single_leg'
  | 'tke_heel_elevated'
  | 'tke_balance_pad'
  | 'tke_cable'
  // Ankle, Foot & Seated Tibial/Hip Rotation
  | 'supine_towel_quad'
  | 'seated_hip_ir'
  | 'seated_hip_er'
  | 'ankle_alphabet'
  | 'toe_focus'
  | 'tibialis_band_pull'
  | 'heel_toe_rock'
  | 'ankle_pumps'
  | 'tibial_rot_pails'
  | 'tibial_nerve_slider';

export type ClinicalLowerArgs = {
  kind: ClinicalLowerKind;
  style?: ClinicalLowerStyle;
  equip: RehabEquipKind;
  rom: number;
  isHold: boolean;
  variant: number;
};

export function evalClinicalLower(
  ctx: ExerciseAnimContext,
  args: ClinicalLowerArgs,
): AnimationFrameOutput {
  const { kind, equip, rom, isHold, variant } = args;
  const t = ((ctx.cycle01 % 1) + 1) % 1;
  const rad = t * Math.PI * 2;
  const sin = Math.sin(rad);
  const { eq } = ctx;

  // -------------------------------------------------------------------------
  // 1. TERMINAL KNEE EXTENSION (TKE)
  // -------------------------------------------------------------------------
  if (kind === 'rehab_knee_tke') {
    const style: ClinicalLowerStyle =
      args.style ??
      (equip === 'balance_pad'
        ? 'tke_balance_pad'
        : equip === 'cable_ankle' || equip === 'cable_d'
          ? 'tke_cable'
          : 'tke_split');

    const { amt: lock, phase } = setMoveHold(t, isHold, rom);
    const bend = 1 - lock;

    if (style === 'tke_bilateral') {
      const pelvisY = lerp(0.875, 0.81, bend);
      const pose = makeStandingBase(pelvisY, 0.04 + bend * 0.06, 0.16);
      pose.footL.set(0.16, 0.006, 0.02);
      pose.footR.set(-0.16, 0.006, 0.02);
      pose.handL.set(0.24, pelvisY + 0.06, 0.04);
      pose.handR.set(-0.24, pelvisY + 0.06, 0.04);
      pose.elbowPoleL.set(0.92, 0.05, -0.38).normalize();
      pose.elbowPoleR.set(-0.92, 0.05, -0.38).normalize();
      const post = eq.use('bandPost');
      post.root.position.set(0, 0, 0.92);
      const rig = solveRig(pose);
      const band = eq.use('resistanceBand');
      const anchor = v(0, 0.46, 0.9);
      positionBandBetween(band, [
        anchor,
        rig.L.knee.clone().add(v(0.06, 0, -0.06)),
        rig.R.knee.clone().add(v(-0.06, 0, -0.06)),
        anchor,
      ]);
      return outFrame(ctx, pose, phase, 0.45 + 0.5 * lock);
    }

    const onPad = style === 'tke_balance_pad';
    const onSlant = style === 'tke_heel_elevated';
    const footBaseY = onPad ? 0.06 : onSlant ? 0.105 : 0.006;

    if (onPad) {
      const pad = eq.use('balancePad');
      pad.root.position.set(0.16, 0, 0.04);
    } else if (onSlant) {
      const board = eq.use('slantBoard');
      board.root.position.set(0.16, 0, 0.04);
    }

    const pelvisY = lerp(0.875, 0.82, bend) + (onPad ? 0.04 : onSlant ? 0.07 : 0);
    const pose = makeStandingBase(pelvisY, 0.04 + bend * 0.04, 0.16);
    pose.footL.set(0.16, footBaseY, 0.04);
    if (onSlant) {
      pose.footForwardL = v(0, -0.32, 0.95).normalize();
    }
    if (style === 'tke_single_leg') {
      pose.footR.set(-0.18, 0.24, -0.26);
      pose.kneePoleR.set(-0.08, 0.15, 0.98).normalize();
    } else {
      pose.footR.set(-0.16, 0.006, -0.18);
    }
    pose.pelvis.z = bend * 0.04;
    pose.ribcage.z += bend * 0.04;
    pose.head.z += bend * 0.04;
    pose.handL.set(0.24, pelvisY + 0.06, pose.pelvis.z + 0.04);
    pose.handR.set(-0.24, pelvisY + 0.06, pose.pelvis.z + 0.04);
    pose.elbowPoleL.set(0.92, 0.05, -0.38).normalize();
    pose.elbowPoleR.set(-0.92, 0.05, -0.38).normalize();

    if (style === 'tke_cable') {
      eq.cableTower.visible = true;
      eq.cableTower.position.set(0, 0, 0);
      eq.cableTower.rotation.y = Math.PI;
      const rig = solveRig(pose);
      const kneeOut = rig.L.knee.clone().add(v(0.08, 0, 0.04));
      positionCableStrands(eq.cableStrands, [
        toTowerLocal(eq, v(0, 0.45, 1.02)),
        toTowerLocal(eq, kneeOut),
      ]);
    } else {
      const post = eq.use('bandPost');
      post.root.position.set(0.16, 0, 0.94);
      const band = eq.use('resistanceBand');
      positionBandBehindKnee(band, pose, 'L', v(0.16, 0.45, 0.92));
    }
    return outFrame(ctx, pose, phase, 0.45 + 0.5 * lock);
  }

  // -------------------------------------------------------------------------
  // 2. ANKLE, FOOT & SEATED TIBIAL / HIP ROTATION REHAB
  // -------------------------------------------------------------------------
  const style: ClinicalLowerStyle = args.style ?? 'ankle_alphabet';

  if (style === 'supine_towel_quad') {
    eq.floorMat.visible = true;
    const pulse = repWave(t, isHold, rom);
    const pose: RigPose = {
      pelvis: v(0, 0.19, 0.02),
      ribcage: v(0, 0.21, -0.42),
      head: v(0, 0.23, -0.62),
      torsoForward: v(0, 1, 0),
      torsoRight: v(-1, 0, 0),
      handL: v(0.28, 0.1, -0.08),
      handR: v(-0.28, 0.1, -0.08),
      footL: v(0.15, 0.075, 0.82),
      footR: v(-0.15, 0.032, 0.54),
      elbowPoleL: v(0.92, 0.12, 0.36).normalize(),
      elbowPoleR: v(-0.92, 0.12, 0.36).normalize(),
      kneePoleL: v(0.04, 0.95, 0.3).normalize(),
      kneePoleR: v(-0.04, 0.95, 0.3).normalize(),
      footForwardL: v(0, 0.92 + pulse * 0.06, 0.36 - pulse * 0.1).normalize(),
      headForward: v(0, 0.98, 0.2).normalize(),
    };
    // Rolled towel tucked cleanly under the left knee!
    placeFloorTowel(eq, 0.15, 0.02, 0.42, 0.9, Math.PI / 2);
    return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.62 + 0.28 * pulse);
  }

  const pose = makeChairSeated(eq, { lean: 0.03, pelvisZ: 0.04, footZ: 0.46, stanceHalf: 0.18 });
  pose.handL.set(0.24, 0.69, 0.32);
  pose.handR.set(-0.24, 0.69, 0.32);
  pose.elbowPoleL.set(0.42, -0.78, -0.45).normalize();
  pose.elbowPoleR.set(-0.42, -0.78, -0.45).normalize();

  if (style === 'seated_hip_ir' || style === 'seated_hip_er') {
    const { amt, phase } = setMoveHold(t, isHold, rom);
    const isIR = style === 'seated_hip_ir';
    // Left shin pivots laterally outward (IR) or medially inward (ER) while femur stays vertical
    const sweepX = isIR ? 0.18 + amt * 0.24 : 0.18 - amt * 0.22;
    const liftY = 0.06 + amt * 0.05;
    pose.footL.set(sweepX, liftY, 0.52);
    pose.footR.set(-0.22, 0.004, 0.36);
    pose.kneePoleL.set(0.06, 0.4, 0.91).normalize();
    const band = eq.use('resistanceBand');
    const anchorX = isIR ? -0.58 : 0.76;
    positionBandBetween(band, [v(anchorX, 0.12, 0.54), pose.footL.clone().add(v(0, 0.05, 0.02))]);
    return outFrame(ctx, pose, phase, 0.48 + 0.45 * amt);
  }

  if (style === 'tibialis_band_pull') {
    const { amt, phase } = setMoveHold(t, isHold, rom);
    // Perched near front chair edge so extended leg clears seat cleanly while ankle dorsiflexes
    const p2 = makeChairSeated(eq, { lean: 0.03, pelvisZ: 0.14, footZ: 0.48, stanceHalf: 0.18 });
    p2.handL.set(0.24, 0.72, 0.34);
    p2.handR.set(-0.24, 0.72, 0.34);
    p2.footL.set(0.16, 0.065, 0.78);
    p2.footR.set(-0.18, 0.004, 0.48);
    p2.kneePoleL.set(0.05, 0.78, 0.62).normalize();
    p2.footForwardL = v(0, lerp(-0.22, 0.74, amt), lerp(0.97, 0.67, amt)).normalize();
    const band = eq.use('resistanceBand');
    const toePt = p2.footL.clone().add(v(0, 0.06, 0.1));
    positionBandBetween(band, [v(0.16, 0.08, 1.26), toePt]);
    return outFrame(ctx, p2, phase, 0.45 + 0.5 * amt);
  }

  if (style === 'ankle_alphabet') {
    pose.footL.set(0.18, 0.16, 0.66);
    pose.footR.set(-0.18, 0.004, 0.46);
    pose.kneePoleL.set(0.06, 0.65, 0.75).normalize();
    // Smooth figure-8 / multi-planar letter tracing with the ankle
    const yaw = sin * 0.52 * rom;
    const pitch = Math.sin(rad * 2) * 0.42 * rom;
    pose.footForwardL = v(yaw, pitch, 0.86).normalize();
    return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.52);
  }

  if (style === 'tibial_rot_pails') {
    const rot = repWave(t, isHold, rom);
    const dir = variant === 1 ? 1 : -1;
    pose.footL.set(0.18, 0.012, 0.46);
    pose.footR.set(-0.18, 0.004, 0.46);
    pose.footForwardL = v(dir * rot * 0.48, 0.06, 0.88).normalize();
    pose.handL.set(0.21, 0.64, 0.38);
    return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.65);
  }

  if (style === 'tibial_nerve_slider') {
    const { amt, phase } = setMoveHold(t, isHold, rom);
    // Knee extends + foot dorsiflexes as head looks up; knee bends + foot relaxes as head nods down
    pose.footL.set(0.18, lerp(0.02, 0.44, amt), lerp(0.46, 0.8, amt));
    pose.footR.set(-0.18, 0.004, 0.46);
    pose.kneePoleL.set(0.06, 0.7, 0.71).normalize();
    pose.footForwardL = v(0.18 * amt, lerp(-0.18, 0.68, amt), 0.76).normalize();
    pose.headForward = v(0, lerp(-0.34, 0.24, amt), 0.94).normalize();
    return outFrame(ctx, pose, phase, 0.42 + 0.38 * amt);
  }

  if (style === 'heel_toe_rock' || style === 'ankle_pumps') {
    const isAlt = style === 'ankle_pumps' && variant === 1;
    const pL = isAlt ? sin * rom : sin * rom;
    const pR = isAlt ? -sin * rom : sin * rom;
    const heelL = Math.max(0, pL);
    const toeL = Math.max(0, -pL);
    const heelR = Math.max(0, pR);
    const toeR = Math.max(0, -pR);
    pose.footL.set(0.18, 0.008 + heelL * 0.065 + toeL * 0.018, 0.48);
    pose.footR.set(-0.18, 0.008 + heelR * 0.065 + toeR * 0.018, 0.48);
    pose.footForwardL = v(0, toeL * 0.52 - heelL * 0.42, 0.9).normalize();
    pose.footForwardR = v(0, toeR * 0.52 - heelR * 0.42, 0.9).normalize();
    return outFrame(ctx, pose, swingPhase(t), 0.45 + 0.35 * Math.abs(sin));
  }

  // Intrinsic foot / toe splay / hallux press / short-foot doming
  const amt = repWave(t, isHold, rom);
  pose.footL.set(0.18, 0.006 + amt * 0.014, 0.48);
  pose.footR.set(-0.18, 0.006 + (variant === 1 ? 0 : amt * 0.014), 0.48);
  pose.footForwardL = v(0.05 * amt, amt * 0.24, 0.97).normalize();
  pose.footForwardR = v(-0.05 * amt, (variant === 1 ? 0 : amt) * 0.24, 0.97).normalize();
  return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.42 + 0.35 * amt);
}
