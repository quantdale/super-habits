import {
  computeCurvedSpineMid,
  keyframes,
  positionBandBetween,
  swingPhase,
  type AnimationFrameOutput,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  lerp,
  outFrame,
  placeWallFace,
  repWave,
  setMoveHold,
  v,
  type RehabEquipKind,
} from '@/reboot/workout/studio3d/animations/builders2/rehab/shared';

export type ClinicalCoreHipKind = 'rehab_mcgill' | 'rehab_hip_glute' | 'rehab_restorative';

export type ClinicalCoreHipStyle =
  // McGill & Supine Lumbar
  | 'mcgill_single_knee'
  | 'mcgill_elbows_lifted'
  | 'mcgill_iso_hold'
  | 'supine_chin_hover'
  | 'pelvic_clock'
  | 'posterior_tilt'
  // Side-lying Hip & Glute
  | 'side_slr'
  | 'side_slr_ir'
  | 'clamshell'
  | 'clamshell_elevated'
  | 'reverse_clamshell'
  | 'clamshell_kick'
  // Restorative Legs-Up-Wall
  | 'legs_up_wall'
  | 'legs_up_straddle'
  | 'wall_hamstring_floss'
  | 'wall_figure_four'
  | 'wall_heel_slide';

export type ClinicalCoreHipArgs = {
  kind: ClinicalCoreHipKind;
  style?: ClinicalCoreHipStyle;
  equip: RehabEquipKind;
  rom: number;
  isHold: boolean;
  variant: number;
};

/** Loops a mini-band cleanly around the lower thighs of a side-lying pose. */
function placeSideLyingThighBand(eq: ExerciseAnimContext['eq'], pose: RigPose): void {
  const rig = solveRig(pose);
  const pL = rig.L.hip.clone().lerp(rig.L.knee, 0.62);
  const pR = rig.R.hip.clone().lerp(rig.R.knee, 0.62);
  const sep = pL.clone().sub(pR);
  const u = sep.lengthSq() > 1e-4 ? sep.normalize() : v(0, 1, 0);
  const zOut = v(0, 0, 0.115);
  const band = eq.use('resistanceBand');
  positionBandBetween(band, [
    pL.clone().addScaledVector(u, 0.105),
    pL.clone().add(zOut),
    pR.clone().add(zOut),
    pR.clone().addScaledVector(u, -0.105),
    pR.clone().sub(zOut),
    pL.clone().sub(zOut),
    pL.clone().addScaledVector(u, 0.105),
  ]);
}

export function evalClinicalCoreHip(
  ctx: ExerciseAnimContext,
  args: ClinicalCoreHipArgs,
): AnimationFrameOutput {
  const { kind, equip, rom, isHold, variant } = args;
  const t = ((ctx.cycle01 % 1) + 1) % 1;
  const rad = t * Math.PI * 2;
  const sin = Math.sin(rad);
  const cos = Math.cos(rad);
  const { eq } = ctx;

  // -------------------------------------------------------------------------
  // 1. MCGILL CURL-UP, SUPINE CHIN HOVER & PELVIC CLOCK / TILT
  // -------------------------------------------------------------------------
  if (kind === 'rehab_mcgill') {
    eq.floorMat.visible = true;
    const style: ClinicalCoreHipStyle =
      args.style ?? (isHold ? 'mcgill_iso_hold' : 'mcgill_single_knee');

    if (style === 'pelvic_clock' || style === 'posterior_tilt') {
      const isClock = style === 'pelvic_clock';
      const arch = isClock ? cos * 0.028 * rom : sin * 0.03 * rom;
      const lat = isClock ? sin * 0.022 * rom : 0;
      const pose: RigPose = {
        pelvis: v(lat, 0.19, 0.06),
        ribcage: v(0, 0.21, -0.38),
        head: v(0, 0.23, -0.58),
        torsoForward: v(0, 1, 0),
        torsoRight: v(-1, 0, 0),
        handL: v(0.28, 0.1, -0.04),
        handR: v(-0.28, 0.1, -0.04),
        footL: v(0.16, 0.032, 0.56),
        footR: v(-0.16, 0.032, 0.56),
        elbowPoleL: v(0.92, 0.12, 0.36).normalize(),
        elbowPoleR: v(-0.92, 0.12, 0.36).normalize(),
        kneePoleL: v(0.05, 0.94, 0.33).normalize(),
        kneePoleR: v(-0.05, 0.94, 0.33).normalize(),
        headForward: v(0, 0.98, 0.2).normalize(),
      };
      pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, arch);
      return outFrame(
        ctx,
        pose,
        t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3,
        0.38 + 0.32 * Math.abs(sin),
      );
    }

    if (style === 'supine_chin_hover') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      const pose: RigPose = {
        pelvis: v(0, 0.19, 0.06),
        ribcage: v(0, 0.21, -0.38),
        head: v(0, 0.23 + amt * 0.055, -0.58 + amt * 0.015),
        torsoForward: v(0, 1, 0),
        torsoRight: v(-1, 0, 0),
        handL: v(0.28, 0.1, -0.04),
        handR: v(-0.28, 0.1, -0.04),
        footL: v(0.16, 0.032, 0.56),
        footR: v(-0.16, 0.032, 0.56),
        elbowPoleL: v(0.92, 0.12, 0.36).normalize(),
        elbowPoleR: v(-0.92, 0.12, 0.36).normalize(),
        kneePoleL: v(0.05, 0.94, 0.33).normalize(),
        kneePoleR: v(-0.05, 0.94, 0.33).normalize(),
        headForward: v(0, 0.94 - amt * 0.25, 0.34 + amt * 0.32).normalize(),
      };
      return outFrame(ctx, pose, phase, 0.4 + 0.4 * amt);
    }

    // McGill Modified Curl-Up (single knee bent, one straight, hands under lumbar arch)
    const { amt, phase } = setMoveHold(t, style === 'mcgill_iso_hold' || isHold, rom);
    const lift = amt * 0.085;
    const elbowsHover = style === 'mcgill_elbows_lifted';
    const pose: RigPose = {
      pelvis: v(0, 0.19, 0.08),
      ribcage: v(0, 0.215 + lift, -0.35),
      head: v(0, 0.245 + lift * 1.25, -0.54),
      torsoForward: v(0, 0.96, 0.28).normalize(),
      torsoRight: v(-1, 0, 0),
      handL: v(0.15, 0.13, -0.06),
      handR: v(-0.15, 0.13, -0.06),
      footL: v(0.16, 0.036, 0.56),
      footR: v(-0.16, 0.11, 0.86),
      elbowPoleL: v(0.82, elbowsHover ? 0.56 : 0.16, -0.22).normalize(),
      elbowPoleR: v(-0.82, elbowsHover ? 0.56 : 0.16, -0.22).normalize(),
      kneePoleL: v(0.08, 0.94, 0.33).normalize(),
      kneePoleR: v(-0.06, 0.94, 0.33).normalize(),
      footForwardR: v(0, 0.92, 0.39).normalize(),
      headForward: v(0, 0.95, 0.31).normalize(),
    };
    return outFrame(ctx, pose, phase, 0.48 + 0.45 * amt);
  }

  // -------------------------------------------------------------------------
  // 2. SIDE-LYING HIP & GLUTE REHAB (SLR, CLAMSHELLS, REVERSE IR, KICK)
  // -------------------------------------------------------------------------
  if (kind === 'rehab_hip_glute') {
    eq.floorMat.visible = true;
    const style: ClinicalCoreHipStyle = args.style ?? (variant === 1 ? 'side_slr' : 'clamshell');
    const { amt, phase } = setMoveHold(t, isHold, rom);

    if (style === 'side_slr' || style === 'side_slr_ir') {
      const liftY = 0.23 + amt * 0.38;
      const pose: RigPose = {
        pelvis: v(0, 0.21, 0.02),
        ribcage: v(0, 0.29, -0.38),
        head: v(0, 0.33, -0.58),
        torsoForward: v(1, 0, 0),
        torsoRight: v(0, -1, 0),
        handL: v(0.28, 0.14, -0.2),
        handR: v(0.14, 0.24, -0.58),
        footL: v(0.12, liftY, 0.8),
        footR: v(0.04, 0.12, 0.76),
        elbowPoleL: v(0.35, 0.72, -0.6).normalize(),
        elbowPoleR: v(-0.3, 0.42, -0.85).normalize(),
        kneePoleL: v(0.95, style === 'side_slr_ir' ? -0.22 : 0.08, 0.15).normalize(),
        kneePoleR: v(0.95, -0.05, 0.15).normalize(),
        footForwardL: v(0.92, style === 'side_slr_ir' ? -0.38 : 0.05, 0.1).normalize(),
        footForwardR: v(0.95, 0, 0.15).normalize(),
      };
      if (equip === 'band_thighs' || equip === ('bands' as never)) {
        placeSideLyingThighBand(eq, pose);
      }
      return outFrame(ctx, pose, phase, 0.45 + 0.48 * amt);
    }

    if (style === 'reverse_clamshell') {
      // Knees stay pinned/stacked together while TOP ANKLE lifts upward into hip internal rotation!
      const pose: RigPose = {
        pelvis: v(0, 0.21, 0.02),
        ribcage: v(0, 0.29, -0.38),
        head: v(0, 0.33, -0.58),
        torsoForward: v(1, 0, 0),
        torsoRight: v(0, -1, 0),
        handL: v(0.28, 0.14, -0.2),
        handR: v(0.14, 0.24, -0.58),
        footL: v(0.14 - amt * 0.08, 0.22 + amt * 0.34, 0.44 - amt * 0.06),
        footR: v(0.02, 0.13, 0.44),
        elbowPoleL: v(0.35, 0.72, -0.6).normalize(),
        elbowPoleR: v(-0.3, 0.42, -0.85).normalize(),
        kneePoleL: v(0.95, 0.04, 0.18).normalize(),
        kneePoleR: v(0.95, -0.08, 0.18).normalize(),
      };
      return outFrame(ctx, pose, phase, 0.45 + 0.45 * amt);
    }

    if (style === 'clamshell_kick') {
      // 0..0.3 open clamshell -> 0.3..0.6 extend knee straight -> 0.6..0.8 rebend -> 0.8..1 close
      const open =
        keyframes(t, [
          [0, 0],
          [0.28, 1],
          [0.72, 1],
          [0.95, 0],
        ]) * rom;
      const kick =
        keyframes(t, [
          [0, 0],
          [0.28, 0],
          [0.52, 1],
          [0.72, 0],
        ]) * rom;
      const pose: RigPose = {
        pelvis: v(0, 0.21, 0.02),
        ribcage: v(0, 0.29, -0.38),
        head: v(0, 0.33, -0.58),
        torsoForward: v(1, 0, 0),
        torsoRight: v(0, -1, 0),
        handL: v(0.28, 0.14, -0.2),
        handR: v(0.14, 0.24, -0.58),
        footL: v(lerp(0.14, 0.28, kick), lerp(0.22, 0.56, kick), lerp(0.44, 0.78, kick)),
        footR: v(0.02, 0.13, 0.44),
        elbowPoleL: v(0.35, 0.72, -0.6).normalize(),
        elbowPoleR: v(-0.3, 0.42, -0.85).normalize(),
        kneePoleL: v(0.84 - open * 0.52, 0.42 + open * 0.52, 0.16).normalize(),
        kneePoleR: v(0.95, -0.08, 0.18).normalize(),
      };
      placeSideLyingThighBand(eq, pose);
      const ph: 0 | 1 | 2 | 3 = t < 0.28 ? 0 : t < 0.55 ? 1 : t < 0.76 ? 2 : 3;
      return outFrame(ctx, pose, ph, 0.5 + 0.45 * Math.max(open, kick));
    }

    // Standard or elevated-feet clamshell (with optional mini-band around thighs)
    const elevated = style === 'clamshell_elevated';
    const footLift = elevated ? 0.18 : 0;
    const pose: RigPose = {
      pelvis: v(0, 0.21, 0.02),
      ribcage: v(0, 0.29, -0.38),
      head: v(0, 0.33, -0.58),
      torsoForward: v(1, 0, 0),
      torsoRight: v(0, -1, 0),
      handL: v(0.28, 0.14, -0.2),
      handR: v(0.14, 0.24, -0.58),
      footL: v(0.12, 0.22 + footLift, 0.44),
      footR: v(0.02, 0.13 + footLift, 0.44),
      elbowPoleL: v(0.35, 0.72, -0.6).normalize(),
      elbowPoleR: v(-0.3, 0.42, -0.85).normalize(),
      kneePoleL: v(0.86 - amt * 0.58, 0.44 + amt * 0.52, 0.14).normalize(),
      kneePoleR: v(0.95, -0.08, 0.14).normalize(),
    };
    if (equip === 'band_thighs' || equip === 'band_hands' || elevated || isHold) {
      placeSideLyingThighBand(eq, pose);
    }
    return outFrame(ctx, pose, phase, 0.45 + 0.48 * amt);
  }

  // -------------------------------------------------------------------------
  // 3. RESTORATIVE LEGS-UP-THE-WALL (STRADDLE, FLOSS, FIGURE-4, HEEL SLIDE)
  // -------------------------------------------------------------------------
  eq.floorMat.visible = true;
  placeWallFace(eq, 'behind', -0.3);
  const style: ClinicalCoreHipStyle =
    args.style ?? (variant === 1 ? 'legs_up_straddle' : 'legs_up_wall');
  const br = sin * 0.014;

  const base: RigPose = {
    pelvis: v(0, 0.19, -0.14),
    ribcage: v(0, 0.21 + br, 0.28),
    head: v(0, 0.22, 0.48),
    torsoForward: v(0, 1, 0),
    torsoRight: v(1, 0, 0),
    handL: v(-0.42, 0.14, 0.2),
    handR: v(0.42, 0.14, 0.2),
    footL: v(-0.14, 0.98, -0.22),
    footR: v(0.14, 0.98, -0.22),
    elbowPoleL: v(-0.85, 0.1, -0.4).normalize(),
    elbowPoleR: v(0.85, 0.1, -0.4).normalize(),
    kneePoleL: v(-0.08, 0.1, 0.99).normalize(),
    kneePoleR: v(0.08, 0.1, 0.99).normalize(),
    headForward: v(0, 0.98, -0.2).normalize(),
  };

  if (style === 'legs_up_straddle') {
    const spread = repWave(t, isHold, rom);
    const wide = 0.14 + spread * 0.42;
    const drop = spread * 0.14;
    base.footL.set(-wide, 0.98 - drop, -0.22);
    base.footR.set(wide, 0.98 - drop, -0.22);
    base.kneePoleL.set(-0.32, 0.18, 0.93).normalize();
    base.kneePoleR.set(0.32, 0.18, 0.93).normalize();
    return outFrame(ctx, base, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.35 + 0.25 * spread);
  }

  if (style === 'wall_hamstring_floss') {
    // Alternating ankle dorsiflexion / plantarflexion pumps up the wall
    base.footForwardL = v(0, -sin * 0.48 * rom, 0.88).normalize();
    base.footForwardR = v(0, sin * 0.48 * rom, 0.88).normalize();
    return outFrame(ctx, base, swingPhase(t), 0.48);
  }

  if (style === 'wall_figure_four') {
    // Pelvis slightly further from wall, right foot planted flat on wall (knee bent 90°),
    // left ankle crossed cleanly across right lower thigh!
    base.pelvis.z = 0.08;
    base.ribcage.z = 0.5;
    base.head.z = 0.7;
    base.handL.z = 0.42;
    base.handR.z = 0.42;
    base.footR.set(0.14, 0.58, -0.24);
    base.kneePoleR.set(0.08, 0.65, 0.75).normalize();
    base.footForwardR = v(0, 0.98, 0.18).normalize();
    // Cross left ankle across front of right distal thigh (note torsoRight is +X here so L is -X!)
    base.footL.set(0.12, 0.54, -0.02);
    base.kneePoleL.set(-0.88, 0.32, 0.35).normalize();
    return outFrame(ctx, base, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.45);
  }

  if (style === 'wall_heel_slide') {
    const { amt, phase } = setMoveHold(t, isHold, rom);
    // Left heel slides smoothly down the wall into knee flexion while right leg stays straight
    base.pelvis.z = 0.02;
    base.ribcage.z = 0.44;
    base.head.z = 0.64;
    base.handL.z = 0.36;
    base.handR.z = 0.36;
    base.footL.set(-0.14, lerp(0.98, 0.44, amt), -0.23);
    base.kneePoleL.set(-0.12, 0.42, 0.9).normalize();
    base.footR.set(0.14, 0.98, -0.23);
    return outFrame(ctx, base, phase, 0.42 + 0.3 * amt);
  }

  return outFrame(
    ctx,
    base,
    t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3,
    0.3 + 0.15 * Math.abs(sin),
  );
}
