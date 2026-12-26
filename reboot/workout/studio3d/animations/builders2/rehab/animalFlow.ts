import * as THREE from 'three';
import {
  computeCurvedSpineMid,
  keyframes,
  makeQuadrupedPose,
  swingPhase,
  type AnimationFrameOutput,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  showTurfTrack,
  transformPoseWorld,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  V_Y,
  V_Z,
  altPulses,
  lerp,
  outFrame,
  repWave,
  setMoveHold,
  v,
} from '@/reboot/workout/studio3d/animations/builders2/rehab/shared';

export type AnimalFlowKind =
  | 'animal_loaded_beast'
  | 'animal_side_kickthrough'
  | 'animal_front_step'
  | 'animal_scorpion'
  | 'animal_crab_reach'
  | 'animal_underswitch';

export type AnimalFlowStyle =
  | 'static_beast'
  | 'beast_limb_lift'
  | 'beast_scap_push'
  | 'beast_wrist_rock'
  | 'loaded_beast'
  | 'beast_wave'
  | 'beast_crawl'
  | 'ape_to_beast'
  | 'kong_prep'
  | 'quad_rockback'
  | 'quad_concave_reach'
  | 'static_crab'
  | 'crab_wrist_load'
  | 'crab_limb_lift'
  | 'crab_toe_touch'
  | 'crab_reach'
  | 'crab_reach_alt'
  | 'crab_walk'
  | 'underswitch_to_crab_reach'
  | 'seated_behind_back_ext'
  | 'upward_plank'
  | 'ape_hop'
  | 'ape_bound'
  | 'front_step'
  | 'front_step_reach'
  | 'front_kickthrough'
  | 'three_legged_ext'
  | 'scorpion_bent'
  | 'scorpion_flip'
  | 'scorpion_to_crab'
  | 'side_kickthrough_uni'
  | 'side_kickthrough_alt'
  | 'side_kickthrough_jump'
  | 'lateral_ape_hop'
  | 'capoeira_au'
  | 'crab_to_beast'
  | 'beast_to_crab'
  | 'underswitch_360'
  | 'capoeira_role';

export type AnimalFlowArgs = {
  kind: AnimalFlowKind;
  style?: AnimalFlowStyle;
  rom: number;
  isHold: boolean;
  variant: number;
};

/** Hovering beast base (knees cleanly hovering above mat, toes tucked, hands planted flat). */
function makeHoverBeastBase(pelvisY = 0.51, pelvisZ = -0.24, ribY = 0.54, ribZ = 0.18): RigPose {
  const pose = makeQuadrupedPose(0);
  pose.pelvis.set(0, pelvisY, pelvisZ);
  pose.ribcage.set(0, ribY, ribZ);
  pose.head.set(0, ribY + 0.04, ribZ + 0.2);
  pose.handL.set(0.21, 0.036, 0.26);
  pose.handR.set(-0.21, 0.036, 0.26);
  pose.footL.set(0.17, 0.095, -0.54);
  pose.footR.set(-0.17, 0.095, -0.54);
  pose.kneePoleL.set(0.12, -0.92, 0.36).normalize();
  pose.kneePoleR.set(-0.12, -0.92, 0.36).normalize();
  pose.footForwardL = v(0, -0.58, 0.81).normalize();
  pose.footForwardR = v(0, -0.58, 0.81).normalize();
  pose.handPostureL = 'flat';
  pose.handPostureR = 'flat';
  pose.handPalmNormalL = V_Y.clone();
  pose.handPalmNormalR = V_Y.clone();
  pose.handForwardL = V_Z.clone();
  pose.handForwardR = V_Z.clone();
  pose.headForward = v(0, -0.68, 0.73).normalize();
  return pose;
}

/** Open-chest hovering Static Crab base (facing +Z, hands behind hips, feet ahead). */
function makeCrabBase(pelvisY = 0.3, pelvisZ = 0.02, lift = 0): RigPose {
  const py = pelvisY + lift * 0.3;
  const ry = py + 0.14 + lift * 0.06;
  const hy = ry + 0.14;
  return {
    pelvis: v(0, py, pelvisZ),
    ribcage: v(0, ry, pelvisZ - 0.34),
    head: v(0, hy, pelvisZ - 0.5),
    torsoForward: v(0, 0.92 + lift * 0.06, 0.38 - lift * 0.16).normalize(),
    torsoRight: v(-1, 0, 0),
    handL: v(0.24, 0.04, -0.44),
    handR: v(-0.24, 0.04, -0.44),
    footL: v(0.2, 0.012, 0.46),
    footR: v(-0.2, 0.012, 0.46),
    elbowPoleL: v(0.32, 0.18, -0.93).normalize(),
    elbowPoleR: v(-0.32, 0.18, -0.93).normalize(),
    kneePoleL: v(0.14, 0.9, 0.41).normalize(),
    kneePoleR: v(-0.14, 0.9, 0.41).normalize(),
    footForwardL: v(0.1, 0, 0.99).normalize(),
    footForwardR: v(-0.1, 0, 0.99).normalize(),
    headForward: v(0, 0.42 + lift * 0.4, 0.9 - lift * 0.25).normalize(),
    handPostureL: 'flat',
    handPostureR: 'flat',
    handPalmNormalL: V_Y.clone(),
    handPalmNormalR: V_Y.clone(),
    handForwardL: v(0.35, 0, -0.94).normalize(),
    handForwardR: v(-0.35, 0, -0.94).normalize(),
  };
}

/** Deep Ape squat base (heels planted wide, knees flared cleanly outside arms, torso upright). */
function makeDeepApePose(reachUp = 0, shiftX = 0, shiftZ = 0): RigPose {
  const pelvisY = 0.38 + reachUp * 0.12;
  const lean = lerp(0.42, 0.16, reachUp);
  const sinL = Math.sin(lean);
  const cosL = Math.cos(lean);
  const pelvis = v(shiftX, pelvisY, shiftZ - 0.08);
  const ribcage = v(shiftX, pelvisY + 0.44 * cosL, pelvis.z + 0.44 * sinL);
  const head = v(shiftX, pelvisY + 0.64 * cosL, pelvis.z + 0.64 * sinL);
  return {
    pelvis,
    ribcage,
    head,
    torsoForward: v(0, -sinL, cosL).normalize(),
    torsoRight: v(-1, 0, 0),
    handL: v(shiftX + lerp(0.14, 0.34, reachUp), lerp(0.14, 1.04, reachUp), shiftZ + 0.44),
    handR: v(shiftX - lerp(0.14, 0.34, reachUp), lerp(0.14, 1.04, reachUp), shiftZ + 0.44),
    footL: v(shiftX + 0.39, 0.014, shiftZ + 0.02),
    footR: v(shiftX - 0.39, 0.014, shiftZ + 0.02),
    elbowPoleL: v(0.32, -0.65, -0.68).normalize(),
    elbowPoleR: v(-0.32, -0.65, -0.68).normalize(),
    kneePoleL: v(0.84, 0.22, 0.49).normalize(),
    kneePoleR: v(-0.84, 0.22, 0.49).normalize(),
    footForwardL: v(0.5, 0, 0.86).normalize(),
    footForwardR: v(-0.5, 0, 0.86).normalize(),
    headForward: v(0, lerp(-0.18, 0.18, reachUp), 0.96).normalize(),
    handPostureL: 'flat',
    handPostureR: 'flat',
  };
}

export function evalAnimalFlow(
  ctx: ExerciseAnimContext,
  args: AnimalFlowArgs,
): AnimationFrameOutput {
  const { kind, rom, isHold, variant } = args;
  const t = ((ctx.cycle01 % 1) + 1) % 1;
  const rad = t * Math.PI * 2;
  const sin = Math.sin(rad);
  const cos = Math.cos(rad);
  const { eq } = ctx;

  const style: AnimalFlowStyle =
    args.style ??
    (kind === 'animal_loaded_beast'
      ? isHold
        ? 'static_beast'
        : variant === 2
          ? 'beast_wave'
          : 'loaded_beast'
      : kind === 'animal_crab_reach'
        ? isHold
          ? 'static_crab'
          : variant === 1
            ? 'crab_reach_alt'
            : 'crab_reach'
        : kind === 'animal_front_step'
          ? variant === 2
            ? 'front_kickthrough'
            : variant === 1
              ? 'front_step_reach'
              : 'front_step'
          : kind === 'animal_scorpion'
            ? variant === 2
              ? 'scorpion_to_crab'
              : variant === 1
                ? 'scorpion_flip'
                : 'scorpion_bent'
            : kind === 'animal_side_kickthrough'
              ? variant === 2
                ? 'side_kickthrough_jump'
                : variant === 0
                  ? 'side_kickthrough_uni'
                  : 'side_kickthrough_alt'
              : variant === 1
                ? 'beast_to_crab'
                : 'crab_to_beast');

  // -------------------------------------------------------------------------
  // A. BEAST, QUADRUPED & PRIMAL GROUND FLOWS
  // -------------------------------------------------------------------------
  if (style === 'static_beast') {
    eq.floorMat.visible = true;
    const breath = sin * 0.01;
    const pose = makeHoverBeastBase(0.51 + breath, -0.24, 0.54 + breath, 0.18);
    return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.78);
  }

  if (style === 'beast_scap_push') {
    eq.floorMat.visible = true;
    const { amt, phase } = setMoveHold(t, isHold, rom);
    // Retract (chest drops 4cm) -> Protract (chest pushes up 4cm)
    const ribShift = lerp(-0.04, 0.04, amt);
    const pose = makeHoverBeastBase(0.51, -0.24, 0.54 + ribShift, 0.19);
    pose.shoulderProtractL = lerp(-0.025, 0.032, amt);
    pose.shoulderProtractR = lerp(-0.025, 0.032, amt);
    pose.spineMid = computeCurvedSpineMid(
      pose.pelvis,
      pose.ribcage,
      pose.torsoForward,
      -0.025 * amt,
    );
    return outFrame(ctx, pose, phase, 0.65 + 0.25 * amt);
  }

  if (style === 'beast_wrist_rock') {
    eq.floorMat.visible = true;
    const { amt, phase } = setMoveHold(t, isHold, rom);
    const fwd = amt * 0.14;
    const pose = makeHoverBeastBase(0.52 + amt * 0.03, -0.24 + fwd, 0.55 + amt * 0.02, 0.19 + fwd);
    pose.handL.set(0.21, 0.036, 0.22);
    pose.handR.set(-0.21, 0.036, 0.22);
    return outFrame(ctx, pose, phase, 0.6 + 0.3 * amt);
  }

  if (style === 'beast_limb_lift') {
    eq.floorMat.visible = true;
    const { l, r, phase } = altPulses(t, isHold, rom);
    const pose = makeHoverBeastBase(0.52, -0.24, 0.55, 0.19);
    // Contralateral hover: Left hand + Right foot lift together, then Right hand + Left foot
    pose.handL.set(0.21, 0.036 + l * 0.11, 0.26 + l * 0.06);
    pose.footR.set(-0.17, 0.095 + l * 0.09, -0.54 - l * 0.04);
    pose.handR.set(-0.21, 0.036 + r * 0.11, 0.26 + r * 0.06);
    pose.footL.set(0.17, 0.095 + r * 0.09, -0.54 - r * 0.04);
    pose.pelvis.x = (r - l) * 0.025;
    pose.ribcage.x = (r - l) * 0.02;
    return outFrame(ctx, pose, phase, 0.72 + 0.2 * Math.max(l, r));
  }

  if (style === 'loaded_beast') {
    showTurfTrack(eq, { showGrid: true, showLane: false });
    const surge = repWave(t, isHold, rom);
    // Coiled hips low back over heels -> drive forward to crisp high plank
    const pose = makeHoverBeastBase(
      lerp(0.38, 0.56, surge),
      lerp(-0.46, -0.14, surge),
      lerp(0.36, 0.62, surge),
      lerp(-0.04, 0.28, surge),
    );
    pose.handL.set(0.22, 0.038, 0.38);
    pose.handR.set(-0.22, 0.038, 0.38);
    pose.footL.set(0.18, 0.095, -0.62);
    pose.footR.set(-0.18, 0.095, -0.62);
    pose.head.set(0, pose.ribcage.y + 0.03, pose.ribcage.z + 0.2);
    pose.headForward = v(0, lerp(-0.82, -0.42, surge), lerp(0.57, 0.9, surge)).normalize();
    const ph: 0 | 1 | 2 | 3 = t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3;
    return outFrame(ctx, pose, ph, 0.55 + 0.4 * surge);
  }

  if (style === 'beast_wave') {
    showTurfTrack(eq, { showGrid: true, showLane: false });
    // Segmental wave: 0 coiled beast -> 0.35 rounded pike ripple -> 0.55 open-chest plank -> 0.85 reverse -> 1 coiled
    const surge = keyframes(t, [
      [0, 0],
      [0.32, 0.55],
      [0.54, 1],
      [0.64, 1],
      [0.92, 0],
    ]);
    const pikePeak = keyframes(t, [
      [0, 0],
      [0.28, 1],
      [0.52, 0],
      [0.78, 0.7],
      [0.96, 0],
    ]);
    const archCurve = lerp(-0.065, 0.045, surge * (1 - pikePeak));
    const pose = makeHoverBeastBase(
      lerp(0.38, 0.52, surge) + pikePeak * 0.2,
      lerp(-0.46, -0.16, surge),
      lerp(0.36, 0.62, surge) + pikePeak * 0.08,
      lerp(-0.04, 0.26, surge),
    );
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, archCurve);
    pose.handL.set(0.22, 0.038, 0.38);
    pose.handR.set(-0.22, 0.038, 0.38);
    pose.footL.set(0.18, 0.095, -0.62);
    pose.footR.set(-0.18, 0.095, -0.62);
    pose.head.set(0, pose.ribcage.y + 0.04 - pikePeak * 0.08, pose.ribcage.z + 0.2);
    pose.headForward = v(0, lerp(-0.82, 0.12, surge * (1 - pikePeak)), 0.85).normalize();
    const ph: 0 | 1 | 2 | 3 = t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.72 ? 2 : 3;
    return outFrame(ctx, pose, ph, 0.55 + 0.4 * Math.max(surge, pikePeak));
  }

  if (style === 'beast_crawl') {
    showTurfTrack(eq, { scrollCycle: t, scrollDir: -1, showGrid: false, showLane: true });
    const liftL = Math.max(0, cos) ** 2;
    const liftR = Math.max(0, -cos) ** 2;
    const pose = makeHoverBeastBase(0.52, -0.22, 0.55, 0.2);
    pose.pelvis.x = sin * 0.025;
    pose.handL.set(0.21, 0.036 + liftL * 0.08, 0.26 + sin * 0.13 * rom);
    pose.handR.set(-0.21, 0.036 + liftR * 0.08, 0.26 - sin * 0.13 * rom);
    pose.footL.set(0.17, 0.095 + liftR * 0.08, -0.54 - sin * 0.13 * rom);
    pose.footR.set(-0.17, 0.095 + liftL * 0.08, -0.54 + sin * 0.13 * rom);
    return outFrame(ctx, pose, swingPhase(t), 0.74);
  }

  if (style === 'ape_to_beast' || style === 'ape_hop' || style === 'ape_bound') {
    showTurfTrack(eq, {
      scrollCycle: style === 'ape_bound' ? t : 0,
      scrollDir: -1,
      showGrid: style !== 'ape_bound',
      showLane: style === 'ape_bound',
    });
    const toBeast = repWave(t, isHold, rom);
    const hopArc = Math.sin(toBeast * Math.PI) * 0.16;
    const ape = makeDeepApePose(style === 'ape_to_beast' ? 0.85 * (1 - toBeast) : 0.25);
    if (style === 'ape_bound') {
      const forwardPlant = keyframes(t, [
        [0, 0],
        [0.35, 1],
        [0.65, 1],
        [0.95, 0],
      ]);
      const air = Math.sin(
        keyframes(t, [
          [0, 0],
          [0.35, 0],
          [0.55, 1],
          [0.78, 0],
        ]) * Math.PI,
      );
      ape.pelvis.y += air * 0.16;
      ape.ribcage.y += air * 0.12;
      ape.head.y += air * 0.12;
      ape.handL.set(0.22, lerp(0.28, 0.04, forwardPlant), lerp(0.28, 0.44, forwardPlant));
      ape.handR.set(-0.22, lerp(0.28, 0.04, forwardPlant), lerp(0.28, 0.44, forwardPlant));
      ape.footL.set(0.3, 0.014 + air * 0.18, lerp(-0.12, 0.16, forwardPlant));
      ape.footR.set(-0.3, 0.014 + air * 0.18, lerp(-0.12, 0.16, forwardPlant));
      const ph: 0 | 1 | 2 | 3 = t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3;
      return outFrame(ctx, ape, ph, 0.65 + 0.3 * air);
    }
    const beast = makeHoverBeastBase(0.39, -0.44, 0.39, -0.02);
    beast.handL.set(0.22, 0.038, 0.36);
    beast.handR.set(-0.22, 0.038, 0.36);
    beast.footL.set(0.2, 0.09, -0.58);
    beast.footR.set(-0.2, 0.09, -0.58);
    const pose: RigPose = {
      pelvis: ape.pelvis
        .clone()
        .lerp(beast.pelvis, toBeast)
        .add(v(0, hopArc * 0.5, 0)),
      ribcage: ape.ribcage.clone().lerp(beast.ribcage, toBeast),
      head: ape.head.clone().lerp(beast.head, toBeast),
      torsoForward: ape.torsoForward.clone().lerp(beast.torsoForward, toBeast).normalize(),
      torsoRight: v(-1, 0, 0),
      handL: ape.handL.clone().lerp(beast.handL, toBeast),
      handR: ape.handR.clone().lerp(beast.handR, toBeast),
      footL: ape.footL
        .clone()
        .lerp(beast.footL, toBeast)
        .add(v(0, hopArc, 0)),
      footR: ape.footR
        .clone()
        .lerp(beast.footR, toBeast)
        .add(v(0, hopArc, 0)),
      elbowPoleL: ape.elbowPoleL.clone().lerp(beast.elbowPoleL, toBeast).normalize(),
      elbowPoleR: ape.elbowPoleR.clone().lerp(beast.elbowPoleR, toBeast).normalize(),
      kneePoleL: ape.kneePoleL.clone().lerp(beast.kneePoleL, toBeast).normalize(),
      kneePoleR: ape.kneePoleR.clone().lerp(beast.kneePoleR, toBeast).normalize(),
      footForwardL: ape.footForwardL!.clone().lerp(beast.footForwardL!, toBeast).normalize(),
      footForwardR: ape.footForwardR!.clone().lerp(beast.footForwardR!, toBeast).normalize(),
      headForward: ape.headForward!.clone().lerp(beast.headForward!, toBeast).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
    };
    const ph: 0 | 1 | 2 | 3 = t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3;
    return outFrame(ctx, pose, ph, 0.6 + 0.35 * hopArc * 5);
  }

  if (style === 'kong_prep') {
    showTurfTrack(eq, { showGrid: true, showLane: true });
    const tuck = keyframes(t, [
      [0, 0],
      [0.3, 0.15],
      [0.56, 1],
      [0.72, 0.85],
      [0.95, 0],
    ]);
    const pose = makeHoverBeastBase(
      lerp(0.52, 0.88, tuck),
      lerp(-0.34, -0.06, tuck),
      lerp(0.56, 0.64, tuck),
      lerp(0.12, 0.34, tuck),
    );
    pose.handL.set(0.24, 0.038, 0.38);
    pose.handR.set(-0.24, 0.038, 0.38);
    pose.footL.set(0.24, 0.09 + tuck * 0.24, lerp(-0.68, -0.28, tuck));
    pose.footR.set(-0.24, 0.09 + tuck * 0.24, lerp(-0.68, -0.28, tuck));
    pose.kneePoleL.set(0.42, -0.62, 0.66).normalize();
    pose.kneePoleR.set(-0.42, -0.62, 0.66).normalize();
    const ph: 0 | 1 | 2 | 3 = t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3;
    return outFrame(ctx, pose, ph, 0.65 + 0.35 * tuck);
  }

  if (style === 'quad_rockback') {
    eq.floorMat.visible = true;
    const { amt, phase } = setMoveHold(t, isHold, rom);
    const backZ = amt * 0.2;
    const dropY = amt * 0.03;
    const pose = makeQuadrupedPose(0);
    pose.pelvis.set(0, 0.53 - dropY, -0.22 - backZ);
    pose.ribcage.set(0, 0.54 - dropY * 0.75, 0.22 - backZ);
    pose.head.set(0, 0.56 - dropY * 0.65, 0.42 - backZ);
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.008);
    pose.handL.set(0.2, 0.034, 0.24);
    pose.handR.set(-0.2, 0.034, 0.24);
    pose.footL.set(0.14, 0.085, -0.66);
    pose.footR.set(-0.14, 0.085, -0.66);
    return outFrame(ctx, pose, phase, 0.45 + 0.3 * amt);
  }

  if (style === 'quad_concave_reach') {
    eq.floorMat.visible = true;
    const { amt, phase } = setMoveHold(t, isHold, rom);
    const reach = Math.min(1, amt / Math.max(0.5, rom));
    const pose = makeQuadrupedPose(0.01);
    pose.pelvis.y = 0.53;
    pose.ribcage.set(0.025 * reach, 0.55, 0.22);
    pose.head.set(0.025 * reach, 0.57, 0.42);
    pose.spineMid = computeCurvedSpineMid(
      pose.pelvis,
      pose.ribcage,
      pose.torsoForward,
      0.015 * reach,
    );
    pose.footL.set(0.14, 0.085, -0.66);
    pose.footR.set(-0.14, 0.085, -0.66);
    pose.handL.set(0.2, lerp(0.034, 0.68, reach), lerp(0.24, 0.84, reach));
    pose.handR.set(-0.2, 0.034, 0.24);
    pose.handPostureL = 'flat';
    pose.elbowPoleL.set(0.45, -0.65, -0.6).normalize();
    return outFrame(ctx, pose, phase, 0.5 + 0.38 * reach);
  }

  // -------------------------------------------------------------------------
  // B. CRAB, UPWARD PLANK & BEHIND-BACK EXTENSION
  // -------------------------------------------------------------------------
  if (style === 'static_crab' || style === 'crab_wrist_load') {
    eq.floorMat.visible = true;
    const amt = repWave(t, style === 'static_crab' ? true : isHold, rom);
    const shiftBack = style === 'crab_wrist_load' ? amt * 0.08 : 0;
    const pose = makeCrabBase(0.32, 0.04 - shiftBack, 0.08);
    return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.65 + 0.15 * amt);
  }

  if (style === 'crab_limb_lift') {
    eq.floorMat.visible = true;
    const { l, r, phase } = altPulses(t, isHold, rom);
    const pose = makeCrabBase(0.32, 0.04, 0.1);
    pose.handL.set(0.24, 0.04 + l * 0.16, -0.44 + l * 0.08);
    pose.footR.set(-0.2, 0.012 + l * 0.14, 0.46 + l * 0.06);
    pose.handR.set(-0.24, 0.04 + r * 0.16, -0.44 + r * 0.08);
    pose.footL.set(0.2, 0.012 + r * 0.14, 0.46 + r * 0.06);
    return outFrame(ctx, pose, phase, 0.72 + 0.2 * Math.max(l, r));
  }

  if (style === 'crab_toe_touch') {
    eq.floorMat.visible = true;
    const { l, r, phase } = altPulses(t, isHold, rom);
    const pose = makeCrabBase(0.38, 0.02, 0.22);
    // Left hand reaches across to touch lifted Right foot (l), then Right hand touches Left foot (r)
    pose.footR.set(lerp(-0.2, -0.02, l), lerp(0.012, 0.84, l), lerp(0.46, 0.5, l));
    pose.handL.set(lerp(0.24, -0.02, l), lerp(0.04, 0.82, l), lerp(-0.44, 0.42, l));
    pose.elbowPoleL.set(lerp(0.32, 0.55, l), lerp(0.18, 0.5, l), lerp(-0.93, 0.66, l)).normalize();
    pose.kneePoleR.set(lerp(-0.14, -0.08, l), 0.9, lerp(0.41, 0.46, l)).normalize();

    pose.footL.set(lerp(0.2, 0.02, r), lerp(0.012, 0.84, r), lerp(0.46, 0.5, r));
    pose.handR.set(lerp(-0.24, 0.02, r), lerp(0.04, 0.82, r), lerp(-0.44, 0.42, r));
    pose.elbowPoleR
      .set(lerp(-0.32, -0.55, r), lerp(0.18, 0.5, r), lerp(-0.93, 0.66, r))
      .normalize();
    pose.kneePoleL.set(lerp(0.14, 0.08, r), 0.9, lerp(0.41, 0.46, r)).normalize();
    return outFrame(ctx, pose, phase, 0.68 + 0.28 * Math.max(l, r));
  }

  if (
    style === 'crab_reach' ||
    style === 'crab_reach_alt' ||
    style === 'underswitch_to_crab_reach'
  ) {
    showTurfTrack(eq, { showGrid: true, showLane: false });
    const isAlt = style === 'crab_reach_alt';
    const { l, r, phase }: { l: number; r: number; phase: 0 | 1 | 2 | 3 } = isAlt
      ? altPulses(t, isHold, rom)
      : {
          l: repWave(t, isHold, rom),
          r: 0,
          phase: t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3,
        };
    const active = Math.max(l, r);
    const pose = makeCrabBase(0.32, 0.04, active);
    const twist = (l - r) * 0.28;
    pose.torsoForward.set(Math.sin(twist) * 0.4, 0.92, Math.cos(twist) * 0.36).normalize();
    pose.spineMid = computeCurvedSpineMid(
      pose.pelvis,
      pose.ribcage,
      pose.torsoForward,
      0.045 * active,
    );
    pose.handL.set(lerp(0.24, 0.2, l), lerp(0.04, 1.24, l), lerp(-0.44, -0.5, l));
    pose.elbowPoleL
      .set(lerp(0.32, 0.68, l), lerp(0.18, 0.35, l), lerp(-0.93, -0.64, l))
      .normalize();
    pose.handR.set(lerp(-0.24, -0.2, r), lerp(0.04, 1.24, r), lerp(-0.44, -0.5, r));
    pose.elbowPoleR
      .set(lerp(-0.32, -0.68, r), lerp(0.18, 0.35, r), lerp(-0.93, -0.64, r))
      .normalize();
    return outFrame(ctx, pose, phase, 0.55 + 0.42 * active);
  }

  if (style === 'crab_walk') {
    showTurfTrack(eq, { scrollCycle: t, scrollDir: -1, showGrid: false, showLane: true });
    const liftL = Math.max(0, cos) ** 2;
    const liftR = Math.max(0, -cos) ** 2;
    const pose = makeCrabBase(0.34, 0.02, 0.14);
    pose.handL.set(0.24, 0.04 + liftL * 0.08, -0.44 + sin * 0.12 * rom);
    pose.handR.set(-0.24, 0.04 + liftR * 0.08, -0.44 - sin * 0.12 * rom);
    pose.footL.set(0.2, 0.012 + liftR * 0.08, 0.46 - sin * 0.12 * rom);
    pose.footR.set(-0.2, 0.012 + liftL * 0.08, 0.46 + sin * 0.12 * rom);
    return outFrame(ctx, pose, swingPhase(t), 0.72);
  }

  if (style === 'seated_behind_back_ext') {
    eq.floorMat.visible = true;
    const br = sin * 0.015;
    const pose: RigPose = {
      pelvis: v(0, 0.15, 0.04),
      ribcage: v(0, 0.54 + br, -0.1),
      head: v(0, 0.73 + br, -0.14),
      torsoForward: v(0, 0.3, 0.95).normalize(),
      torsoRight: v(-1, 0, 0),
      handL: v(0.24, 0.04, -0.46),
      handR: v(-0.24, 0.04, -0.46),
      footL: v(0.18, 0.014, 0.54),
      footR: v(-0.18, 0.014, 0.54),
      elbowPoleL: v(0.25, 0.1, -0.96).normalize(),
      elbowPoleR: v(-0.25, 0.1, -0.96).normalize(),
      kneePoleL: v(0.1, 0.92, 0.38).normalize(),
      kneePoleR: v(-0.1, 0.92, 0.38).normalize(),
      footForwardL: v(0.08, 0, 0.99).normalize(),
      footForwardR: v(-0.08, 0, 0.99).normalize(),
      headForward: v(0, 0.08, 0.99).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: V_Y.clone(),
      handPalmNormalR: V_Y.clone(),
      handForwardL: v(0.2, 0, -0.98).normalize(),
      handForwardR: v(-0.2, 0, -0.98).normalize(),
    };
    return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.75);
  }

  if (style === 'upward_plank') {
    eq.floorMat.visible = true;
    const lift = repWave(t, isHold, rom);
    // Straight-body Purvottanasana: pelvis drives high along straight shoulder-hip-ankle line
    const pose: RigPose = {
      pelvis: v(0, lerp(0.18, 0.47, lift), 0.04),
      ribcage: v(0, lerp(0.46, 0.64, lift), -0.36),
      head: v(0, lerp(0.62, 0.66, lift), -0.54),
      torsoForward: v(0, 0.92, 0.39).normalize(),
      torsoRight: v(-1, 0, 0),
      handL: v(0.21, 0.038, -0.38),
      handR: v(-0.21, 0.038, -0.38),
      footL: v(0.11, 0.036, 0.78),
      footR: v(-0.11, 0.036, 0.78),
      elbowPoleL: v(0.2, 0.1, -0.97).normalize(),
      elbowPoleR: v(-0.2, 0.1, -0.97).normalize(),
      kneePoleL: v(0.04, 0.95, 0.3).normalize(),
      kneePoleR: v(-0.04, 0.95, 0.3).normalize(),
      footForwardL: v(0, -0.66, 0.75).normalize(),
      footForwardR: v(0, -0.66, 0.75).normalize(),
      headForward: v(0, 0.85, -0.52).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: V_Y.clone(),
      handPalmNormalR: V_Y.clone(),
      handForwardL: V_Z.clone(),
      handForwardR: V_Z.clone(),
    };
    return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.65 + 0.3 * lift);
  }

  // -------------------------------------------------------------------------
  // C. FRONT STEP & FRONT KICKTHROUGH
  // -------------------------------------------------------------------------
  if (style === 'front_step' || style === 'front_step_reach') {
    showTurfTrack(eq, { showGrid: true, showLane: false });
    const { amt, phase } = setMoveHold(t, isHold, rom);
    const pelvis = v(0, lerp(0.51, 0.54, amt), lerp(-0.36, -0.14, amt));
    const spinePitch = lerp(0.06, 0.82, amt);
    const spineDir = v(0, Math.sin(spinePitch), Math.cos(spinePitch)).normalize();
    const pose = makeHoverBeastBase(pelvis.y, pelvis.z, pelvis.y + 0.03, pelvis.z + 0.44);
    pose.pelvis.copy(pelvis);
    pose.ribcage.copy(pelvis).addScaledVector(spineDir, 0.44);
    pose.head.copy(pelvis).addScaledVector(spineDir, 0.64);
    pose.torsoForward.set(0, -Math.cos(spinePitch), Math.sin(spinePitch)).normalize();
    pose.headForward = v(0, lerp(-0.55, 0.14, amt), 0.92).normalize();
    // Left foot steps forward cleanly outside left hand while right knee stays hovered clear of floor!
    pose.footL.set(
      lerp(0.2, 0.4, amt),
      lerp(0.095, 0.014, amt) + Math.sin(amt * Math.PI) * 0.1,
      lerp(-0.56, 0.36, amt),
    );
    pose.footR.set(-0.18, 0.1, -0.58);
    pose.kneePoleL.set(0.76, lerp(-0.5, 0.45, amt), 0.48).normalize();
    pose.handR.set(-0.24, 0.038, 0.34);
    if (style === 'front_step_reach') {
      pose.handL.set(lerp(0.22, 0.38, amt), lerp(0.038, 1.38, amt), lerp(0.34, 0.24, amt));
      pose.elbowPoleL.set(0.75, -0.1, -0.65).normalize();
      pose.handPostureL = 'flat';
    } else {
      pose.handL.set(lerp(0.22, 0.42, amt), lerp(0.038, 0.92, amt), lerp(0.34, 0.34, amt));
      pose.elbowPoleL.set(0.78, -0.4, -0.48).normalize();
    }
    return outFrame(ctx, pose, phase, 0.6 + 0.35 * amt);
  }

  if (style === 'front_kickthrough') {
    showTurfTrack(eq, { showGrid: true, showLane: false });
    const { amt, phase } = setMoveHold(t, isHold, rom);
    const pelvis = v(0, lerp(0.54, 0.44, amt), lerp(-0.34, -0.04, amt));
    // Smoothly pitch spine from horizontal forward up through vertical to open kickthrough
    const spinePitch = lerp(0.24, 1.98, amt);
    const spineDir = v(0, Math.sin(spinePitch), Math.cos(spinePitch)).normalize();
    const pose = makeHoverBeastBase(pelvis.y, pelvis.z, pelvis.y + 0.03, pelvis.z + 0.44);
    pose.spineMid = undefined;
    pose.pelvis.copy(pelvis);
    pose.ribcage.copy(pelvis).addScaledVector(spineDir, 0.44);
    pose.head.copy(pelvis).addScaledVector(spineDir, 0.64);
    pose.torsoForward.set(0, -Math.cos(spinePitch), Math.sin(spinePitch)).normalize();
    // Right foot anchors wide, Left leg shoots straight forward ahead of torso!
    pose.footR.set(-0.32, 0.014, lerp(-0.56, 0.16, amt));
    pose.footL.set(lerp(0.22, 0.24, amt), lerp(0.095, 0.18, amt), lerp(-0.56, 0.72, amt));
    pose.kneePoleL.set(0.32, lerp(-0.4, 0.85, amt), 0.72).normalize();
    pose.kneePoleR.set(-0.55, lerp(-0.4, 0.72, amt), 0.62).normalize();
    pose.handR.set(-0.36, 0.04, lerp(0.34, -0.26, amt));
    pose.handL.set(0.42, lerp(0.04, 0.94, amt), lerp(0.34, 0.04, amt));
    pose.elbowPoleL.set(0.82, -0.32, -0.48).normalize();
    return outFrame(ctx, pose, phase, 0.65 + 0.32 * amt);
  }

  // -------------------------------------------------------------------------
  // D. SCORPION REACHES & THREE-LEGGED EXTENSION
  // -------------------------------------------------------------------------
  if (
    style === 'three_legged_ext' ||
    style === 'scorpion_bent' ||
    style === 'scorpion_flip' ||
    style === 'scorpion_to_crab'
  ) {
    showTurfTrack(eq, { showGrid: true, showLane: false });
    const { amt, phase } = setMoveHold(t, isHold, rom);
    if (style === 'scorpion_to_crab') {
      // Orthonormal axial rotation from Scorpion (chest down) to Crab (chest up)
      const yaw = amt * Math.PI;
      const pelvisY = lerp(0.76, 0.42, amt) + Math.sin(yaw) * 0.1;
      const spineTilt = lerp(-0.62, 0.34, amt);
      const pelvis = v(0, pelvisY, 0);
      const spineDir = v(
        Math.sin(yaw) * Math.cos(spineTilt),
        Math.sin(spineTilt),
        Math.cos(yaw) * Math.cos(spineTilt),
      ).normalize();
      const chestHint = v(0, -Math.cos(yaw), Math.sin(yaw));
      const torsoForward = chestHint
        .clone()
        .addScaledVector(spineDir, -chestHint.dot(spineDir))
        .normalize();
      const torsoRight = new THREE.Vector3().crossVectors(torsoForward, spineDir).normalize();
      const ribcage = pelvis.clone().addScaledVector(spineDir, 0.44);
      const head = pelvis.clone().addScaledVector(spineDir, 0.64);
      const leftOut = torsoRight.clone().negate();
      const handBase = ribcage.clone().addScaledVector(spineDir, 0.12);
      const handL = handBase.clone().addScaledVector(leftOut, 0.28).setY(0.04);
      const handRFloor = handBase.clone().addScaledVector(torsoRight, 0.32).setY(0.04);
      const handRAir = ribcage
        .clone()
        .addScaledVector(torsoRight, 0.56)
        .addScaledVector(torsoForward, 0.22);
      const handR = handRFloor.lerp(handRAir, Math.sin(yaw));
      const hipBase = pelvis.clone().addScaledVector(spineDir, -0.48);
      const footL = hipBase.clone().addScaledVector(leftOut, 0.22).setY(0.014);
      const footR = hipBase
        .clone()
        .addScaledVector(torsoRight, 0.26 + Math.sin(yaw) * 0.18)
        .setY(lerp(0.92, 0.014, amt));
      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL,
        handR,
        footL,
        footR,
        elbowPoleL: leftOut
          .clone()
          .multiplyScalar(0.8)
          .add(v(0, 0.4, 0))
          .normalize(),
        elbowPoleR: torsoRight
          .clone()
          .multiplyScalar(0.8)
          .add(v(0, 0.4, 0))
          .normalize(),
        kneePoleL: torsoForward
          .clone()
          .add(v(0, 0.45, 0))
          .normalize(),
        kneePoleR: torsoForward
          .clone()
          .add(v(0, 0.45, 0))
          .normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      };
      return outFrame(ctx, pose, phase, 0.68 + 0.26 * amt);
    }
    const rollRad =
      style === 'scorpion_flip' ? amt * 1.45 : style === 'scorpion_bent' ? amt * 0.42 : 0;
    const chestFwdBase = v(0, -0.72, -0.69).normalize();
    const chestRightBase = v(-1, 0, 0);
    const spineAxis = v(0, -0.55, 0.83).normalize();
    const qRoll = new THREE.Quaternion().setFromAxisAngle(spineAxis, rollRad);
    const torsoForward = chestFwdBase.applyQuaternion(qRoll).normalize();
    const torsoRight = chestRightBase.applyQuaternion(qRoll).normalize();
    const pose: RigPose = {
      pelvis: v(0, lerp(0.76, 0.84, amt), -0.06),
      ribcage: v(0, 0.52 + (style === 'scorpion_flip' ? amt * 0.16 : 0), 0.24),
      head: v(0, 0.39 + (style === 'scorpion_flip' ? amt * 0.24 : 0), 0.38),
      torsoForward,
      torsoRight,
      handL: v(0.24, 0.04, 0.56),
      handR:
        style === 'scorpion_flip'
          ? v(-0.38, 0.04 + amt * 1.12, 0.48 - amt * 0.16)
          : v(-0.24, 0.04, 0.56),
      footL: v(0.16, 0.014, -0.52),
      footR:
        style === 'three_legged_ext'
          ? v(-0.16, lerp(0.12, 1.36, amt), lerp(-0.52, -0.66, amt))
          : style === 'scorpion_flip'
            ? v(
                lerp(-0.16, 0.34, amt),
                lerp(0.24, 0.14, amt) + Math.sin(amt * Math.PI) * 0.52,
                lerp(-0.54, -0.26, amt),
              )
            : v(lerp(-0.16, 0.16, amt), lerp(0.32, 1.04, amt), lerp(-0.56, -0.66, amt)),
      elbowPoleL: v(0.4, 0.55, -0.72).normalize(),
      elbowPoleR:
        style === 'scorpion_flip'
          ? v(-0.88, 0.36, -0.32).normalize()
          : v(-0.4, 0.55, -0.72).normalize(),
      kneePoleL: v(0.05, 0.25, 0.96).normalize(),
      kneePoleR:
        style === 'three_legged_ext'
          ? v(-0.1, 0.25, 0.96).normalize()
          : v(-0.48, 0.58, 0.65).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
    };
    return outFrame(ctx, pose, phase, 0.6 + 0.36 * amt);
  }

  // -------------------------------------------------------------------------
  // E. SIDE KICKTHROUGHS, LATERAL APE & CAPOEIRA AÚ
  // -------------------------------------------------------------------------
  if (style === 'lateral_ape_hop') {
    showTurfTrack(eq, { lateral: true, showGrid: true, showLane: false });
    const shiftX = sin * 0.32 * rom;
    const hop = Math.abs(cos) ** 2 * 0.12;
    const pose = makeDeepApePose(0.18, shiftX, 0);
    pose.pelvis.y += hop;
    pose.ribcage.y += hop;
    pose.head.y += hop;
    pose.handL.set(shiftX + 0.28, 0.04 + (1 - Math.abs(cos)) * 0.14, 0.26);
    pose.handR.set(shiftX - 0.28, 0.04 + (1 - Math.abs(cos)) * 0.14, 0.26);
    pose.footL.y = 0.014 + hop * 1.1;
    pose.footR.y = 0.014 + hop * 1.1;
    return outFrame(ctx, pose, swingPhase(t), 0.65 + 0.3 * (hop / 0.12));
  }

  if (style === 'capoeira_au') {
    showTurfTrack(eq, { lateral: true, showGrid: true, showLane: false });
    const swing = sin * rom;
    const inv = Math.abs(swing);
    const pose = makeHoverBeastBase(0.54 + inv * 0.38, -0.1, 0.58 - inv * 0.08, 0.24);
    pose.pelvis.x = swing * 0.24;
    pose.ribcage.x = swing * 0.12;
    pose.head.x = swing * 0.08;
    pose.handL.set(0.26 + swing * 0.12, 0.04, 0.26);
    pose.handR.set(-0.26 + swing * 0.12, 0.04, 0.26);
    pose.footL.set(0.24 + swing * 0.26, 0.02 + Math.max(0, swing) * 0.56, -0.44);
    pose.footR.set(-0.24 + swing * 0.26, 0.02 + Math.max(0, -swing) * 0.56, -0.44);
    return outFrame(ctx, pose, swingPhase(t), 0.72 + 0.22 * inv);
  }

  if (
    style === 'side_kickthrough_uni' ||
    style === 'side_kickthrough_alt' ||
    style === 'side_kickthrough_jump'
  ) {
    showTurfTrack(eq, { showGrid: true, showLane: false });
    const isUni = style === 'side_kickthrough_uni';
    const kick = isUni ? repWave(t, isHold, rom) : sin * rom;
    const mag = Math.abs(kick);
    const jumpAir = style === 'side_kickthrough_jump' ? Math.max(0, 1 - mag * 2) * 0.12 : 0;
    const pose = makeHoverBeastBase(0.54 + jumpAir, -0.2, 0.6 + jumpAir, 0.18);
    pose.pelvis.x = kick * 0.14;
    pose.ribcage.x = kick * 0.08;
    pose.head.x = kick * 0.06;
    pose.torsoForward.set(kick * 0.78, -0.62, 0.12).normalize();
    pose.torsoRight.set(-Math.cos(kick * 0.85), Math.sin(kick * 0.85) * 0.5, 0).normalize();
    pose.handL.set(0.3, 0.04 + Math.max(0, kick) * 0.62, 0.34);
    pose.handR.set(-0.3, 0.04 + Math.max(0, -kick) * 0.62, 0.34);
    pose.elbowPoleL.set(0.55, 0.25, -0.78).normalize();
    pose.elbowPoleR.set(-0.55, 0.25, -0.78).normalize();
    pose.footL.set(
      0.22 + Math.max(0, -kick) * 0.58,
      0.095 + Math.max(0, -kick) * 0.16,
      -0.5 + Math.max(0, -kick) * 0.52,
    );
    pose.footR.set(
      -0.22 - Math.max(0, kick) * 0.58,
      0.095 + Math.max(0, kick) * 0.16,
      -0.5 + Math.max(0, kick) * 0.52,
    );
    pose.kneePoleL.set(0.45, -0.35 + Math.max(0, -kick) * 1.0, 0.76).normalize();
    pose.kneePoleR.set(-0.45, -0.35 + Math.max(0, kick) * 1.0, 0.76).normalize();
    const ph: 0 | 1 | 2 | 3 = isUni
      ? t < 0.25
        ? 0
        : t < 0.5
          ? 1
          : t < 0.75
            ? 2
            : 3
      : swingPhase(t);
    return outFrame(ctx, pose, ph, 0.55 + 0.4 * mag);
  }

  // -------------------------------------------------------------------------
  // F. UNDERSWITCHES & CAPOEIRA ROLÊ (ORTHONORMAL BEAST <-> CRAB ROTATION)
  // -------------------------------------------------------------------------
  showTurfTrack(eq, { showGrid: true, showLane: false });
  const spinAmt = style === 'underswitch_360' ? t : repWave(t, isHold, rom);
  const progress = style === 'crab_to_beast' ? 1 - spinAmt : spinAmt;
  const blend = style === 'underswitch_360' ? 0.5 - 0.5 * Math.cos(t * Math.PI * 2) : progress;
  const yaw = blend * Math.PI;
  const pivotLift = Math.sin(yaw) * 0.12;
  const pelvisY = lerp(0.52, 0.4, blend) + pivotLift;
  const pelvis = v(0, pelvisY, lerp(-0.18, 0.04, blend));
  const spineDir = v(
    Math.sin(yaw) * 0.94,
    lerp(0.08, 0.34, blend),
    Math.cos(yaw) * 0.94,
  ).normalize();
  const chestHint = v(0, -Math.cos(yaw), Math.sin(yaw));
  const torsoForward = chestHint
    .clone()
    .addScaledVector(spineDir, -chestHint.dot(spineDir))
    .normalize();
  const torsoRight = new THREE.Vector3().crossVectors(torsoForward, spineDir).normalize();
  const ribcage = pelvis.clone().addScaledVector(spineDir, 0.44);
  const head = pelvis.clone().addScaledVector(spineDir, 0.64);
  const leftOut = torsoRight.clone().negate();
  const shoulderBase = ribcage.clone().addScaledVector(spineDir, 0.1);
  const hipBase = pelvis.clone().addScaledVector(spineDir, -0.48);
  const handRFloor = shoulderBase.clone().addScaledVector(torsoRight, 0.28).setY(0.04);
  const handRAir = ribcage
    .clone()
    .addScaledVector(torsoRight, 0.54)
    .addScaledVector(torsoForward, 0.24);
  const pose: RigPose = {
    pelvis,
    ribcage,
    head,
    torsoForward,
    torsoRight,
    handL: shoulderBase.clone().addScaledVector(leftOut, 0.26).setY(0.04),
    handR: handRFloor.lerp(handRAir, Math.sin(yaw)),
    footL: hipBase
      .clone()
      .addScaledVector(leftOut, 0.24 + Math.sin(yaw) * 0.22)
      .setY(lerp(0.095, 0.014, blend) + pivotLift * 1.4),
    footR: hipBase
      .clone()
      .addScaledVector(torsoRight, 0.24)
      .setY(lerp(0.095, 0.014, blend)),
    elbowPoleL: spineDir.clone().multiplyScalar(-0.85).addScaledVector(leftOut, 0.52).normalize(),
    elbowPoleR: spineDir
      .clone()
      .multiplyScalar(-0.85)
      .addScaledVector(torsoRight, 0.52)
      .normalize(),
    kneePoleL: torsoForward.clone().addScaledVector(leftOut, 0.25).normalize(),
    kneePoleR: torsoForward.clone().addScaledVector(torsoRight, 0.25).normalize(),
    handPostureL: 'flat',
    handPostureR: 'flat',
  };
  if (style === 'capoeira_role') {
    transformPoseWorld(pose, 0, 0, 0, blend * Math.PI * 0.5);
  }
  const ph: 0 | 1 | 2 | 3 = t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3;
  return outFrame(ctx, pose, ph, 0.65 + 0.3 * Math.sin(yaw));
}
