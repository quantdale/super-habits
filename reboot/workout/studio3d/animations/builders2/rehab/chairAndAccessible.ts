import {
  computeCurvedSpineMid,
  keyframes,
  makeSeatedBase,
  makeStandingBase,
  positionBandBetween,
  swingPhase,
  type AnimationFrameOutput,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import {
  showTurfTrack,
  transformPoseWorld,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  V_Y,
  altPulses,
  lerp,
  makeBehindChairStanding,
  makeChairSeated,
  mountStandardEquip,
  outFrame,
  placeBandAroundFeet,
  placeBandAroundKnees,
  placeFloorTowel,
  placeRehabBandPost,
  placeYogaBlockAt,
  repWave,
  setMoveHold,
  v,
  type RehabEquipKind,
} from '@/reboot/workout/studio3d/animations/builders2/rehab/shared';

export type ChairAccessibleKind = 'chair_lower' | 'chair_upper' | 'accessible_standing';

export type ChairAccessibleStyle =
  // chair_lower
  | 'sit_to_stand'
  | 'sit_to_stand_crossed'
  | 'sit_to_stand_staggered'
  | 'sit_to_stand_heel_raise'
  | 'short_arc_quad'
  | 'seated_knee_ext'
  | 'seated_knee_ext_uni'
  | 'seated_knee_ext_assisted'
  | 'seated_slr'
  | 'seated_march'
  | 'seated_heel_slide'
  | 'seated_step_out'
  | 'seated_band_abduction'
  | 'seated_block_adduction'
  | 'seated_sciatic_slider'
  | 'seated_hamstring_reach'
  | 'patellar_glide'
  // chair_upper
  | 'chest_press'
  | 'chest_fly'
  | 'svend_press'
  | 'band_row'
  | 'band_row_high'
  | 'rotational_row'
  | 'scap_retraction'
  | 'scap_depression'
  | 'pull_apart'
  | 'overhead_lat_pull'
  | 'w_retraction'
  | 'overhead_press'
  | 'scaption_y_raise'
  | 'diagonal_reach'
  | 'bicep_curl'
  | 'under_thigh_curl'
  | 'triceps_kickback'
  | 'triceps_pressdown'
  | 'iso_triceps_press'
  | 'block_crush'
  | 'plate_transfer'
  | 'core_brace'
  | 'torso_twist'
  | 'pallof_press'
  | 'side_bend'
  | 'overhead_side_bend'
  | 'speed_punch'
  | 'cross_punch'
  | 'thoracic_chair_arch'
  | 'seated_cat_cow'
  | 'thread_needle'
  | 'knee_propped_er'
  | 'cable_lateral'
  | 'rear_delt_x_pull'
  | 'seated_floor_to_sky'
  // accessible_standing
  | 'standing_march'
  | 'toe_splay'
  | 'heel_dig'
  | 'lateral_step_touch'
  | 'lateral_step_reach'
  | 'chair_calf_raise'
  | 'chair_hip_abduction'
  | 'chair_hamstring_curl';

export type ChairAccessibleArgs = {
  kind: ChairAccessibleKind;
  style?: ChairAccessibleStyle;
  equip: RehabEquipKind;
  rom: number;
  isHold: boolean;
  variant: number;
};

export function evalChairAccessible(
  ctx: ExerciseAnimContext,
  args: ChairAccessibleArgs,
): AnimationFrameOutput {
  const { kind, equip, rom, isHold, variant } = args;
  const t = ((ctx.cycle01 % 1) + 1) % 1;
  const rad = t * Math.PI * 2;
  const sin = Math.sin(rad);
  const cos = Math.cos(rad);
  const { eq } = ctx;

  // -------------------------------------------------------------------------
  // 1. CHAIR LOWER BODY (30 ENTRIES)
  // -------------------------------------------------------------------------
  if (kind === 'chair_lower') {
    const style: ChairAccessibleStyle =
      args.style ?? (variant === 1 ? 'sit_to_stand' : 'seated_march');

    if (style === 'short_arc_quad') {
      eq.floorMat.visible = true;
      const { amt, phase } = setMoveHold(t, isHold, rom);
      // Long-sit / semi-reclined on mat with foam roller bolstered beneath left knee!
      const roller = eq.use('foamRoller');
      roller.root.position.set(0.16, 0.088, 0.34);
      roller.root.rotation.set(0, 0, 0);
      const pose: RigPose = {
        pelvis: v(0, 0.16, -0.08),
        ribcage: v(0, 0.56, -0.24),
        head: v(0, 0.75, -0.28),
        torsoForward: v(0, 0.34, 0.94).normalize(),
        torsoRight: v(-1, 0, 0),
        handL: v(0.24, 0.04, -0.34),
        handR: v(-0.24, 0.04, -0.34),
        footL: v(0.16, lerp(0.036, 0.24, amt), lerp(0.68, 0.74, amt)),
        footR: v(-0.16, 0.032, 0.42),
        elbowPoleL: v(0.35, 0.25, -0.9).normalize(),
        elbowPoleR: v(-0.35, 0.25, -0.9).normalize(),
        kneePoleL: v(0.04, 0.95, 0.3).normalize(),
        kneePoleR: v(-0.08, 0.94, 0.33).normalize(),
        footForwardL: v(0, 0.85, 0.52).normalize(),
        headForward: v(0, -0.18, 0.98).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      };
      return outFrame(ctx, pose, phase, 0.45 + 0.5 * amt);
    }

    if (style === 'patellar_glide') {
      eq.floorMat.visible = true;
      const glide = sin * 0.028 * rom;
      const pose: RigPose = {
        pelvis: v(0, 0.16, -0.18),
        ribcage: v(0.05, 0.53, 0.02),
        head: v(0.05, 0.69, 0.11),
        torsoForward: v(0, -0.4, 0.92).normalize(),
        torsoRight: v(-1, 0, 0),
        handL: v(0.16, 0.2, 0.26),
        handR: v(0.08, 0.2, 0.26),
        footL: v(0.14, 0.075, 0.68),
        footR: v(-0.34, 0.068, 0.66),
        elbowPoleL: v(0.68, 0.24, -0.68).normalize(),
        elbowPoleR: v(-0.55, 0.74, -0.39).normalize(),
        kneePoleL: v(0.04, 0.95, 0.3).normalize(),
        kneePoleR: v(-0.28, 0.88, 0.38).normalize(),
        footForwardL: v(0, 0.9, 0.44).normalize(),
        headForward: v(0.1, -0.58, 0.81).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: v(0, -1, 0),
        handPalmNormalR: v(0, -1, 0),
      };
      // Place both hands directly contacting the solved superior/inferior patellar borders
      const rig = solveRig(pose);
      const patella = rig.L.knee;
      pose.handL.copy(patella).add(v(0.042, 0.06, 0.022 + glide));
      pose.handR.copy(patella).add(v(-0.042, 0.065, -0.022 + glide));
      return outFrame(ctx, pose, swingPhase(t), 0.35);
    }

    if (
      style === 'sit_to_stand' ||
      style === 'sit_to_stand_crossed' ||
      style === 'sit_to_stand_staggered' ||
      style === 'sit_to_stand_heel_raise'
    ) {
      const stand =
        keyframes(t, [
          [0, 0],
          [0.14, 0],
          [0.44, 1],
          [0.64, 1],
          [0.92, 0],
        ]) * rom;
      const heelRise =
        style === 'sit_to_stand_heel_raise'
          ? keyframes(t, [
              [0, 0],
              [0.44, 0],
              [0.54, 1],
              [0.64, 0],
            ]) * 0.068
          : 0;
      const hingePeak = Math.sin(stand * Math.PI) * 0.34;
      const pelvisY = lerp(0.648, 0.885, stand) + heelRise;
      const pelvisZ = lerp(0.04, 0.36, stand);
      const lean = 0.06 + hingePeak;
      const pose = makeChairSeated(eq, {
        pelvisY,
        pelvisZ,
        lean,
        footZ: 0.4,
        stanceHalf: 0.16,
      });
      if (style === 'sit_to_stand_staggered') {
        pose.footL.set(0.16, 0.004, 0.34);
        pose.footR.set(-0.16, 0.004, 0.52);
      } else {
        pose.footL.set(0.16, 0.004 + heelRise, 0.4);
        pose.footR.set(-0.16, 0.004 + heelRise, 0.4);
        if (heelRise > 0.005) {
          pose.footForwardL = v(0, -heelRise * 5.2, 0.92).normalize();
          pose.footForwardR = v(0, -heelRise * 5.2, 0.92).normalize();
        }
      }
      if (style === 'sit_to_stand_crossed') {
        pose.handL.set(-0.1, pose.ribcage.y - 0.04, pose.ribcage.z + 0.18);
        pose.handR.set(0.1, pose.ribcage.y - 0.08, pose.ribcage.z + 0.15);
        pose.elbowPoleL.set(0.55, -0.78, 0.28).normalize();
        pose.elbowPoleR.set(-0.55, -0.78, 0.28).normalize();
      } else {
        // Hands push gently off thighs/seat then float cleanly forward for counterbalance
        pose.handL.set(
          0.24,
          lerp(0.68, pose.pelvis.y + 0.06, stand),
          lerp(0.28, pose.pelvis.z + 0.18, stand),
        );
        pose.handR.set(
          -0.24,
          lerp(0.68, pose.pelvis.y + 0.06, stand),
          lerp(0.28, pose.pelvis.z + 0.18, stand),
        );
        pose.elbowPoleL.set(0.5, -0.68, -0.53).normalize();
        pose.elbowPoleR.set(-0.5, -0.68, -0.53).normalize();
      }
      const ph: 0 | 1 | 2 | 3 = t < 0.18 ? 0 : t < 0.46 ? 1 : t < 0.68 ? 2 : 3;
      return outFrame(ctx, pose, ph, 0.42 + 0.52 * stand);
    }

    const pose = makeChairSeated(eq, { lean: 0.03, pelvisZ: 0.04, footZ: 0.46, stanceHalf: 0.17 });
    pose.handL.set(0.24, 0.66, 0.24);
    pose.handR.set(-0.24, 0.66, 0.24);
    pose.elbowPoleL.set(0.45, -0.75, -0.48).normalize();
    pose.elbowPoleR.set(-0.45, -0.75, -0.48).normalize();

    if (
      style === 'seated_knee_ext' ||
      style === 'seated_knee_ext_uni' ||
      style === 'seated_knee_ext_assisted' ||
      style === 'seated_slr'
    ) {
      const isAlt = style === 'seated_knee_ext';
      const { l, r, phase } = isAlt
        ? altPulses(t, isHold, rom)
        : (() => {
            const r2 = setMoveHold(t, isHold, rom);
            return { l: r2.amt, r: 0, phase: r2.phase };
          })();
      const extraLift = style === 'seated_slr' ? 0.18 : 0;
      if (style === 'seated_knee_ext_assisted') {
        // Sound right foot hooks & cradles directly underneath working left ankle throughout full lift
        pose.footL.set(0.12, lerp(0.085, 0.48, l), lerp(0.47, 0.84, l));
        pose.footR.set(0.11, lerp(0.01, 0.4, l), lerp(0.45, 0.82, l));
        pose.kneePoleL.set(0.04, 0.55, 0.83).normalize();
        pose.kneePoleR.set(-0.04, 0.58, 0.81).normalize();
        pose.footForwardL = v(0, lerp(0.1, 0.86, l), lerp(0.99, 0.51, l)).normalize();
        pose.footForwardR = v(0.06, lerp(0.28, 0.88, l), lerp(0.96, 0.47, l)).normalize();
      } else {
        pose.footL.set(0.17, lerp(0.01, 0.46 + extraLift, l), lerp(0.46, 0.84, l));
        pose.footR.set(-0.17, lerp(0.01, 0.46 + extraLift, r), lerp(0.46, 0.84, r));
        pose.footForwardL = v(0, lerp(0.02, 0.86, l), lerp(0.99, 0.51, l)).normalize();
        pose.footForwardR = v(0, lerp(0.02, 0.86, r), lerp(0.99, 0.51, r)).normalize();
      }
      if (equip === 'band_ankle' || equip === 'band_floor') {
        const band = eq.use('resistanceBand');
        const rig = solveRig(pose);
        const legAnchor = v(0.2, 0.14, -0.2);
        positionBandBetween(band, [
          legAnchor,
          rig.L.ankle.clone().add(v(0.05, 0.03, 0.02)),
          rig.L.ankle.clone().add(v(-0.05, 0.03, 0.02)),
          legAnchor,
        ]);
      }
      return outFrame(ctx, pose, phase, 0.45 + 0.5 * Math.max(l, r));
    }

    if (style === 'seated_heel_slide') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      // Slide left heel back underneath chair seat cleanly inside the chair legs
      pose.footL.set(0.11, 0.014, lerp(0.56, 0.24, amt));
      pose.footR.set(-0.17, 0.004, 0.46);
      pose.kneePoleL.set(0.06, 0.48, 0.87).normalize();
      return outFrame(ctx, pose, phase, 0.45 + 0.4 * amt);
    }

    if (style === 'seated_step_out') {
      const { l, r, phase } = altPulses(t, isHold, rom);
      pose.footL.set(0.17 + l * 0.28, 0.006 + Math.sin(l * Math.PI) * 0.06, 0.46);
      pose.footR.set(-0.17 - r * 0.28, 0.006 + Math.sin(r * Math.PI) * 0.06, 0.46);
      return outFrame(ctx, pose, phase, 0.48 + 0.35 * Math.max(l, r));
    }

    if (style === 'seated_band_abduction') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      pose.pelvis.y += 0.016;
      pose.ribcage.y += 0.016;
      pose.head.y += 0.016;
      pose.footL.set(0.17 + amt * 0.06, 0.004, 0.46);
      pose.footR.set(-0.17 - amt * 0.06, 0.004, 0.46);
      pose.kneePoleL.set(0.14 + amt * 0.52, 0.42, 0.78).normalize();
      pose.kneePoleR.set(-0.14 - amt * 0.52, 0.42, 0.78).normalize();
      placeBandAroundKnees(eq, pose, 0.62);
      return outFrame(ctx, pose, phase, 0.45 + 0.5 * amt);
    }

    if (style === 'seated_block_adduction') {
      const squeeze = repWave(t, isHold, rom);
      const kneeSep = lerp(0.155, 0.125, squeeze);
      pose.footL.set(kneeSep, 0.004, 0.46);
      pose.footR.set(-kneeSep, 0.004, 0.46);
      pose.kneePoleL.set(0.02, 0.36, 0.93).normalize();
      pose.kneePoleR.set(-0.02, 0.36, 0.93).normalize();
      const rig = solveRig(pose);
      const midKnee = rig.L.knee.clone().lerp(rig.R.knee, 0.5);
      placeYogaBlockAt(eq, midKnee, 0, Math.PI / 2, 0, [0.95, 0.95, lerp(1.0, 0.84, squeeze)]);
      return outFrame(
        ctx,
        pose,
        t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3,
        0.65 + 0.25 * squeeze,
      );
    }

    if (style === 'seated_sciatic_slider') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      // Extend knee + look up vs bend knee + slump torso & look down
      const slump = 1 - amt;
      const p2 = makeChairSeated(eq, { lean: 0.04 + slump * 0.14, pelvisZ: 0.04, footZ: 0.46 });
      p2.spineMid = computeCurvedSpineMid(p2.pelvis, p2.ribcage, p2.torsoForward, -0.04 * slump);
      p2.footL.set(0.17, lerp(0.01, 0.44, amt), lerp(0.46, 0.82, amt));
      p2.footForwardL = v(0, lerp(-0.12, 0.72, amt), 0.75).normalize();
      p2.headForward = v(0, lerp(-0.42, 0.24, amt), 0.92).normalize();
      p2.handL.set(0.24, 0.68, 0.24);
      p2.handR.set(-0.24, 0.68, 0.24);
      return outFrame(ctx, p2, phase, 0.42 + 0.35 * amt);
    }

    if (style === 'seated_hamstring_reach') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      const p2 = makeChairSeated(eq, { lean: 0.08 + amt * 0.44, pelvisZ: 0.15, footZ: 0.48 });
      p2.footL.set(0.15, 0.065, 0.86);
      p2.footForwardL = v(0, 0.82, 0.57).normalize();
      p2.kneePoleL.set(0.05, 0.8, 0.6).normalize();
      p2.footR.set(-0.17, 0.004, 0.46);
      // Hands rest lightly on opposite thigh while hinging tall spine
      p2.handL.set(0.14, 0.74, 0.36);
      p2.handR.set(-0.16, 0.74, 0.36);
      p2.headForward = v(0, -0.25, 0.96).normalize();
      return outFrame(ctx, p2, phase, 0.45 + 0.35 * amt);
    }

    // Seated high-knee marching (optional mini-band around shoes)
    const { l, r, phase } = altPulses(t, isHold, rom);
    pose.footL.set(0.17, 0.008 + l * 0.24, 0.46 + l * 0.05);
    pose.footR.set(-0.17, 0.008 + r * 0.24, 0.46 + r * 0.05);
    pose.kneePoleL.set(0.08, 0.48, 0.87).normalize();
    pose.kneePoleR.set(-0.08, 0.48, 0.87).normalize();
    if (equip === 'band_feet') {
      placeBandAroundFeet(eq, pose);
    }
    return outFrame(ctx, pose, phase, 0.5 + 0.35 * Math.max(l, r));
  }

  // -------------------------------------------------------------------------
  // 2. CHAIR UPPER BODY (53 ENTRIES)
  // -------------------------------------------------------------------------
  if (kind === 'chair_upper') {
    const style: ChairAccessibleStyle =
      args.style ??
      (variant === 2 ? 'torso_twist' : variant === 1 ? 'chest_press' : 'overhead_press');

    if (style === 'seated_floor_to_sky') {
      const open = repWave(t, isHold, rom);
      const lean = lerp(0.68, -0.08, open);
      const pose = makeChairSeated(eq, { lean, pelvisZ: 0.08, footZ: 0.48, stanceHalf: 0.26 });
      const hx = lerp(0.16, 0.48, open);
      const hy = lerp(0.28, 1.56, open);
      const hz = lerp(0.48, 0.14, open);
      pose.handL.set(hx, hy, hz);
      pose.handR.set(-hx, hy, hz);
      pose.elbowPoleL.set(0.75, -0.35, -0.56).normalize();
      pose.elbowPoleR.set(-0.75, -0.35, -0.56).normalize();
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.headForward = v(0, lerp(-0.42, 0.32, open), 0.9).normalize();
      return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.45 + 0.5 * open);
    }

    if (style === 'seated_cat_cow') {
      const arch = sin * rom;
      const pose = makeChairSeated(eq, { lean: 0.04 - arch * 0.14, pelvisZ: 0.04 });
      pose.spineMid = computeCurvedSpineMid(
        pose.pelvis,
        pose.ribcage,
        pose.torsoForward,
        arch * 0.055,
      );
      pose.handL.set(0.2, 0.68, 0.36);
      pose.handR.set(-0.2, 0.68, 0.36);
      pose.elbowPoleL.set(0.55, -0.62, -0.56).normalize();
      pose.elbowPoleR.set(-0.55, -0.62, -0.56).normalize();
      pose.headForward = v(0, arch * 0.35, 0.94).normalize();
      return outFrame(ctx, pose, swingPhase(t), 0.4 + 0.35 * Math.abs(arch));
    }

    if (style === 'thoracic_chair_arch') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      const pose = makeChairSeated(eq, { lean: 0.04 - amt * 0.24, pelvisZ: 0.04 });
      pose.spineMid = computeCurvedSpineMid(
        pose.pelvis,
        pose.ribcage,
        pose.torsoForward,
        amt * 0.048,
      );
      pose.handL.set(0.18, pose.head.y + 0.01, pose.head.z - 0.03);
      pose.handR.set(-0.18, pose.head.y + 0.01, pose.head.z - 0.03);
      pose.elbowPoleL.set(0.92, 0.14, 0.16 - amt * 0.3).normalize();
      pose.elbowPoleR.set(-0.92, 0.14, 0.16 - amt * 0.3).normalize();
      pose.headForward = v(0, amt * 0.32, 0.95).normalize();
      return outFrame(ctx, pose, phase, 0.45 + 0.4 * amt);
    }

    if (style === 'thread_needle') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      const pose = makeChairSeated(eq, { lean: 0.48, pelvisZ: 0.06, stanceHalf: 0.26 });
      const tw = amt * 0.68;
      pose.torsoForward.set(Math.sin(tw), -0.42, Math.cos(tw)).normalize();
      pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();
      pose.handR.set(-0.04, 0.32, 0.46);
      pose.elbowPoleR.set(-0.55, 0.15, -0.82).normalize();
      pose.handL.set(lerp(0.12, 0.42, amt), lerp(0.54, 1.48, amt), lerp(0.46, 0.24, amt));
      pose.elbowPoleL.set(0.65, 0.1, -0.75).normalize();
      pose.headForward = v(Math.sin(tw) * 0.65, amt * 0.35, 0.85).normalize();
      return outFrame(ctx, pose, phase, 0.48 + 0.42 * amt);
    }

    if (style === 'knee_propped_er') {
      // Poliquin seated knee-propped DB external rotation: seated on flatBench, right foot perched on bench, right elbow propped on inner right knee, 1 DB!
      eq.flatBench.visible = true;
      eq.flatBench.position.set(0, 0, 0);
      const { amt, phase } = setMoveHold(t, isHold, rom);
      const bPose = makeSeatedBase(0.56, 0.02, 0.08, 0.54, 0.18);
      bPose.footL.set(0.24, 0.004, 0.52);
      // Right foot perched cleanly on front edge of flatBench pad (pad top y = 0.44)
      bPose.footR.set(-0.02, 0.445, 0.47);
      bPose.kneePoleR.set(-0.04, 0.88, 0.47).normalize();
      bPose.handL.set(0.24, 0.62, 0.3);
      bPose.elbowPoleL.set(0.45, -0.75, -0.48).normalize();
      // Right elbow propped cleanly atop outer/inner right knee, forearm rotating 1 DB through ER
      const erAng = lerp(0.08, 1.48, amt);
      bPose.handR.set(-0.22, 0.875 + Math.sin(erAng) * 0.3, 0.44 + Math.cos(erAng) * 0.3);
      bPose.elbowPoleR.set(-0.36, -0.87, 0.33).normalize();
      mountStandardEquip(eq, bPose, 'dumbbell_single', { activeSide: 'R', grip: 'neutral' });
      return outFrame(ctx, bPose, phase, 0.45 + 0.48 * amt);
    }

    const pose = makeChairSeated(eq, { lean: 0.03, pelvisZ: 0.05, footZ: 0.46, stanceHalf: 0.17 });

    if (style === 'chest_press') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      const w = equip === 'medicine_ball' ? 0.13 : 0.28;
      const z = lerp(0.34, 0.64, amt);
      pose.handL.set(w, 1.08, z);
      pose.handR.set(-w, 1.08, z);
      pose.elbowPoleL.set(0.76, -0.15, -0.63).normalize();
      pose.elbowPoleR.set(-0.76, -0.15, -0.63).normalize();
      if (equip === 'band_mid' || equip === 'band_high' || equip === 'band_floor') {
        // 4 points = 3 segments (within ResistanceBand 4-segment limit) wrapped cleanly around chair backrest
        const band = eq.use('resistanceBand');
        positionBandBetween(band, [
          pose.handL.clone(),
          v(0.32, 0.92, -0.22),
          v(-0.32, 0.92, -0.22),
          pose.handR.clone(),
        ]);
      } else {
        mountStandardEquip(eq, pose, equip, { grip: 'neutral' });
      }
      return outFrame(ctx, pose, phase, 0.45 + 0.5 * amt);
    }

    if (style === 'chest_fly') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      const x = lerp(0.56, 0.14, amt);
      const z = lerp(0.22, 0.6, amt);
      pose.handL.set(x, 1.08, z);
      pose.handR.set(-x, 1.08, z);
      pose.elbowPoleL.set(0.68, -0.12, -0.72).normalize();
      pose.elbowPoleR.set(-0.68, -0.12, -0.72).normalize();
      const band = eq.use('resistanceBand');
      positionBandBetween(band, [
        pose.handL.clone(),
        v(0.32, 0.92, -0.22),
        v(-0.32, 0.92, -0.22),
        pose.handR.clone(),
      ]);
      return outFrame(ctx, pose, phase, 0.45 + 0.5 * amt);
    }

    if (style === 'svend_press' || style === 'block_crush') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      const isCrush = style === 'block_crush';
      const sep = isCrush ? 0.115 : 0.045;
      const z = isCrush ? 0.38 : lerp(0.32, 0.6, amt);
      pose.handL.set(sep, 0.98, z);
      pose.handR.set(-sep, 0.98, z);
      pose.elbowPoleL.set(0.84, -0.36, -0.4).normalize();
      pose.elbowPoleR.set(-0.84, -0.36, -0.4).normalize();
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = v(-1, 0, 0);
      pose.handPalmNormalR = v(1, 0, 0);
      if (isCrush) {
        placeYogaBlockAt(eq, v(0, 0.98, z), 0, 0, 0, [0.95, 0.95, 0.95]);
      } else if (equip === 'band_hands' || equip === 'band_mid') {
        const band = eq.use('resistanceBand');
        positionBandBetween(band, [
          pose.handL.clone(),
          v(0.32, 0.9, -0.22),
          v(-0.32, 0.9, -0.22),
          pose.handR.clone(),
        ]);
      }
      return outFrame(ctx, pose, phase, 0.62 + 0.3 * amt);
    }

    if (style === 'band_row' || style === 'band_row_high') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      const isHigh = style === 'band_row_high';
      const handY = isHigh ? lerp(1.32, 0.98, amt) : lerp(0.88, 0.86, amt);
      const handZ = lerp(0.58, 0.24, amt);
      pose.handL.set(0.24, handY, handZ);
      pose.handR.set(-0.24, handY, handZ);
      pose.elbowPoleL.set(0.45, -0.42, -0.78).normalize();
      pose.elbowPoleR.set(-0.45, -0.42, -0.78).normalize();
      const anchorY = isHigh ? 1.66 : equip === 'band_floor' ? 0.2 : 0.92;
      const ring = placeRehabBandPost(eq, v(0, 0, 1.14), anchorY, pose.ribcage);
      const band = eq.use('resistanceBand');
      positionBandBetween(band, [pose.handL.clone(), ring, pose.handR.clone()]);
      return outFrame(ctx, pose, phase, 0.45 + 0.5 * amt);
    }

    if (style === 'rotational_row') {
      const { l, r, phase } = altPulses(t, isHold, rom);
      const tw = (l - r) * 0.42;
      pose.torsoForward.set(Math.sin(tw), 0, Math.cos(tw)).normalize();
      pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();
      pose.handL.set(0.24 + l * 0.08, 0.92, lerp(0.56, 0.18, l));
      pose.handR.set(-0.24 - r * 0.08, 0.92, lerp(0.56, 0.18, r));
      pose.elbowPoleL.set(0.55, -0.35, -0.75).normalize();
      pose.elbowPoleR.set(-0.55, -0.35, -0.75).normalize();
      const ring = placeRehabBandPost(eq, v(0, 0, 1.14), 0.92, pose.ribcage);
      const band = eq.use('resistanceBand');
      positionBandBetween(band, [pose.handL.clone(), ring, pose.handR.clone()]);
      return outFrame(ctx, pose, phase, 0.5 + 0.45 * Math.max(l, r));
    }

    if (style === 'scap_retraction' || style === 'scap_depression') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      if (style === 'scap_depression') {
        // Palms planted flat on outer seat edges, pushing scapulae smoothly downward!
        pose.handL.set(0.24, 0.52, 0.12);
        pose.handR.set(-0.24, 0.52, 0.12);
        pose.shoulderLiftL = -0.03 * amt;
        pose.shoulderLiftR = -0.03 * amt;
        pose.handPostureL = 'flat';
        pose.handPostureR = 'flat';
        pose.handPalmNormalL = V_Y.clone();
        pose.handPalmNormalR = V_Y.clone();
      } else {
        pose.handL.set(0.27 + amt * 0.06, 0.72, 0.12 - amt * 0.1);
        pose.handR.set(-0.27 - amt * 0.06, 0.72, 0.12 - amt * 0.1);
        pose.elbowPoleL.set(0.35, -0.45, -0.82).normalize();
        pose.elbowPoleR.set(-0.35, -0.45, -0.82).normalize();
        pose.shoulderProtractL = -0.025 * amt;
        pose.shoulderProtractR = -0.025 * amt;
      }
      return outFrame(ctx, pose, phase, 0.45 + 0.45 * amt);
    }

    if (style === 'pull_apart' || style === 'w_retraction') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      const isW = style === 'w_retraction';
      const x = isW ? lerp(0.2, 0.46, amt) : lerp(0.22, 0.62, amt);
      const z = isW ? lerp(0.38, 0.2, amt) : lerp(0.56, 0.24, amt);
      pose.handL.set(x, isW ? 0.98 : 1.0, z);
      pose.handR.set(-x, isW ? 0.98 : 1.0, z);
      pose.elbowPoleL.set(0.55, isW ? -0.78 : -0.35, -0.58).normalize();
      pose.elbowPoleR.set(-0.55, isW ? -0.78 : -0.35, -0.58).normalize();
      if (equip === 'dowel') {
        mountStandardEquip(eq, pose, 'dowel', { grip: 'pronated' });
      } else {
        mountStandardEquip(eq, pose, 'band_hands', { grip: 'neutral' });
      }
      return outFrame(ctx, pose, phase, 0.48 + 0.45 * amt);
    }

    if (style === 'overhead_lat_pull') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      const x = lerp(0.24, 0.48, amt);
      const y = lerp(1.56, 1.04, amt);
      pose.handL.set(x, y, 0.24);
      pose.handR.set(-x, y, 0.24);
      pose.elbowPoleL.set(0.75, -0.55, -0.36).normalize();
      pose.elbowPoleR.set(-0.75, -0.55, -0.36).normalize();
      mountStandardEquip(eq, pose, 'band_hands', { grip: 'pronated' });
      return outFrame(ctx, pose, phase, 0.45 + 0.5 * amt);
    }

    if (style === 'overhead_press') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      const startY = equip === 'dowel' ? 0.72 : 1.04;
      const startZ = equip === 'dowel' ? 0.42 : 0.26;
      const y = lerp(startY, 1.58, amt);
      const z = lerp(startZ, 0.22, amt);
      pose.handL.set(0.28, y, z);
      pose.handR.set(-0.28, y, z);
      pose.elbowPoleL.set(0.66, -0.55, -0.5).normalize();
      pose.elbowPoleR.set(-0.66, -0.55, -0.5).normalize();
      mountStandardEquip(eq, pose, equip, { grip: equip === 'dowel' ? 'pronated' : 'neutral' });
      return outFrame(ctx, pose, phase, 0.45 + 0.5 * amt);
    }

    if (style === 'scaption_y_raise' || style === 'diagonal_reach') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      const isDiag = style === 'diagonal_reach';
      const x = isDiag ? lerp(0.12, 0.48, amt) : lerp(0.28, 0.54, amt);
      const y = isDiag ? lerp(0.84, 1.54, amt) : lerp(0.74, 1.38, amt);
      const z = isDiag ? lerp(0.46, 0.34, amt) : lerp(0.22, 0.44, amt);
      pose.handL.set(x, y, z);
      pose.handR.set(-x, y, z);
      pose.elbowPoleL.set(0.68, -0.45, -0.58).normalize();
      pose.elbowPoleR.set(-0.68, -0.45, -0.58).normalize();
      if (equip === 'band_floor') {
        const band = eq.use('resistanceBand');
        positionBandBetween(band, [
          pose.handL.clone(),
          v(0.28, 0.04, 0.62),
          v(-0.28, 0.04, 0.62),
          pose.handR.clone(),
        ]);
      } else {
        mountStandardEquip(eq, pose, equip, { grip: 'neutral', pulleyY: 0.42 });
      }
      return outFrame(ctx, pose, phase, 0.45 + 0.5 * amt);
    }

    if (style === 'bicep_curl' || style === 'under_thigh_curl') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      if (style === 'under_thigh_curl') {
        // Palms pressed up under thighs (or gripping towel under thigh)
        pose.handL.set(0.2, 0.64, 0.34);
        pose.handR.set(-0.2, 0.64, 0.34);
        pose.elbowPoleL.set(0.45, -0.75, -0.48).normalize();
        pose.elbowPoleR.set(-0.45, -0.75, -0.48).normalize();
        if (equip === 'towel') {
          placeFloorTowel(eq, 0, 0.58, 0.34, 0.8);
        }
        return outFrame(ctx, pose, phase, 0.74);
      }
      pose.handL.set(0.28, lerp(0.74, 1.12, amt), lerp(0.34, 0.4, amt));
      pose.handR.set(-0.28, lerp(0.74, 1.12, amt), lerp(0.34, 0.4, amt));
      pose.elbowPoleL.set(0.35, -0.88, -0.32).normalize();
      pose.elbowPoleR.set(-0.35, -0.88, -0.32).normalize();
      if (equip === 'band_floor') {
        const band = eq.use('resistanceBand');
        positionBandBetween(band, [
          pose.handL.clone(),
          v(0.3, 0.04, 0.58),
          v(-0.3, 0.04, 0.58),
          pose.handR.clone(),
        ]);
      } else {
        mountStandardEquip(eq, pose, equip, { grip: 'supinated' });
      }
      return outFrame(ctx, pose, phase, 0.45 + 0.5 * amt);
    }

    if (style === 'triceps_kickback') {
      const p2 = makeChairSeated(eq, { lean: 0.36, pelvisZ: 0.06, footZ: 0.46 });
      const { amt, phase } = setMoveHold(t, isHold, rom);
      p2.handL.set(0.26, lerp(0.74, 0.84, amt), lerp(0.36, -0.08, amt));
      p2.handR.set(-0.26, lerp(0.74, 0.84, amt), lerp(0.36, -0.08, amt));
      p2.elbowPoleL.set(0.35, 0.32, -0.88).normalize();
      p2.elbowPoleR.set(-0.35, 0.32, -0.88).normalize();
      if (equip === 'band_floor' || equip === 'band_mid') {
        const band = eq.use('resistanceBand');
        positionBandBetween(band, [
          p2.handL.clone(),
          v(0.2, 0.03, 0.48),
          v(-0.2, 0.03, 0.48),
          p2.handR.clone(),
        ]);
      } else {
        mountStandardEquip(eq, p2, equip, { grip: 'neutral' });
      }
      return outFrame(ctx, p2, phase, 0.45 + 0.5 * amt);
    }

    if (style === 'triceps_pressdown' || style === 'iso_triceps_press') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      if (style === 'iso_triceps_press') {
        pose.handL.set(0.22, 0.64, 0.32);
        pose.handR.set(-0.22, 0.64, 0.32);
        pose.handPostureL = 'flat';
        pose.handPostureR = 'flat';
        pose.handPalmNormalL = v(0, -1, 0);
        pose.handPalmNormalR = v(0, -1, 0);
        return outFrame(ctx, pose, phase, 0.74);
      }
      // Left hand anchors band at sternum while right arm presses smoothly downward!
      pose.handL.set(0.06, 1.06, 0.28);
      pose.handR.set(-0.24, lerp(0.98, 0.6, amt), lerp(0.34, 0.3, amt));
      pose.elbowPoleL.set(0.55, -0.65, -0.52).normalize();
      pose.elbowPoleR.set(-0.35, -0.78, -0.52).normalize();
      const band = eq.use('resistanceBand');
      positionBandBetween(band, [
        pose.handL.clone().add(v(0, 0.015, 0.02)),
        pose.handR.clone().add(v(0, 0.015, 0.02)),
        pose.handR.clone().add(v(0, -0.015, 0.02)),
        pose.handL.clone().add(v(0, -0.015, 0.02)),
        pose.handL.clone().add(v(0, 0.015, 0.02)),
      ]);
      return outFrame(ctx, pose, phase, 0.48 + 0.48 * amt);
    }

    if (style === 'plate_transfer') {
      const pass = sin;
      const sideX = pass * 0.28 * rom;
      pose.handL.set(Math.max(0.04, sideX + 0.08), 0.94, 0.44);
      pose.handR.set(Math.min(-0.04, sideX - 0.08), 0.94, 0.44);
      pose.elbowPoleL.set(0.48, -0.72, -0.5).normalize();
      pose.elbowPoleR.set(-0.48, -0.72, -0.5).normalize();
      const pl = eq.use('weightPlate');
      pl.root.position.set(sideX, 0.88, 0.44);
      pl.root.rotation.set(0, Math.PI / 2, 0);
      return outFrame(ctx, pose, swingPhase(t), 0.6);
    }

    if (style === 'core_brace') {
      const br = sin * 0.012;
      pose.ribcage.y += br;
      pose.handL.set(0.22, 0.88, 0.22);
      pose.handR.set(-0.22, 0.88, 0.22);
      pose.elbowPoleL.set(0.88, -0.32, -0.35).normalize();
      pose.elbowPoleR.set(-0.88, -0.32, -0.35).normalize();
      return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.68);
    }

    if (style === 'pallof_press') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      const z = lerp(0.3, 0.62, amt);
      pose.handL.set(0.05, 0.98, z);
      pose.handR.set(-0.05, 0.98, z);
      pose.elbowPoleL.set(0.7, -0.45, -0.55).normalize();
      pose.elbowPoleR.set(-0.7, -0.45, -0.55).normalize();
      const midHands = v(0, 0.98, z);
      const ring = placeRehabBandPost(eq, v(-0.84, 0, 0.46), 0.98, midHands);
      const band = eq.use('resistanceBand');
      positionBandBetween(band, [ring, midHands]);
      return outFrame(ctx, pose, phase, 0.55 + 0.4 * amt);
    }

    if (style === 'side_bend' || style === 'overhead_side_bend') {
      const isOH = style === 'overhead_side_bend';
      const bend = isOH ? repWave(t, isHold, rom) : sin * rom;
      pose.ribcage.x = bend * 0.14;
      pose.ribcage.y -= Math.abs(bend) * 0.04;
      pose.head.x = bend * 0.22;
      pose.head.y -= Math.abs(bend) * 0.06;
      if (isOH) {
        // Left hand anchored on seat edge, right arm arcs cleanly overhead toward left!
        pose.handL.set(0.24, 0.54, 0.14);
        pose.handR.set(lerp(-0.26, 0.16, bend), lerp(1.06, 1.54, bend), 0.16);
        pose.elbowPoleR.set(-0.65, 0.45, -0.6).normalize();
      } else {
        pose.handL.set(0.28 + bend * 0.08, 0.68 - Math.max(0, bend) * 0.18, 0.16);
        pose.handR.set(-0.28 + bend * 0.08, 0.68 - Math.max(0, -bend) * 0.18, 0.16);
      }
      return outFrame(
        ctx,
        pose,
        isOH ? (t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3) : swingPhase(t),
        0.48 + 0.38 * Math.abs(bend),
      );
    }

    if (style === 'speed_punch' || style === 'cross_punch') {
      const isCross = style === 'cross_punch';
      const pL = Math.max(0, sin) * rom;
      const pR = Math.max(0, -sin) * rom;
      const tw = (pL - pR) * (isCross ? 0.44 : 0.16);
      pose.torsoForward.set(Math.sin(tw), 0, Math.cos(tw)).normalize();
      pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();
      pose.handL.set(lerp(0.22, isCross ? -0.1 : 0.16, pL), 1.06, lerp(0.28, 0.66, pL));
      pose.handR.set(lerp(-0.22, isCross ? 0.1 : -0.16, pR), 1.06, lerp(0.28, 0.66, pR));
      pose.elbowPoleL.set(0.62, -0.5, -0.6).normalize();
      pose.elbowPoleR.set(-0.62, -0.5, -0.6).normalize();
      return outFrame(ctx, pose, swingPhase(t), 0.55 + 0.4 * Math.abs(sin));
    }

    if (style === 'cable_lateral' || style === 'rear_delt_x_pull') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      const isRear = style === 'rear_delt_x_pull';
      const x = isRear ? lerp(0.08, 0.56, amt) : lerp(0.1, 0.64, amt);
      const y = isRear ? lerp(1.26, 0.96, amt) : lerp(0.74, 1.24, amt);
      const z = isRear ? lerp(0.52, 0.24, amt) : lerp(0.42, 0.26, amt);
      pose.handL.set(x, y, z);
      pose.handR.set(-x, y, z);
      pose.elbowPoleL.set(0.65, -0.45, -0.6).normalize();
      pose.elbowPoleR.set(-0.65, -0.45, -0.6).normalize();
      mountStandardEquip(eq, pose, 'crossover', {
        grip: 'neutral',
        pulleyY: isRear ? 1.62 : 0.34,
      });
      return outFrame(ctx, pose, phase, 0.48 + 0.48 * amt);
    }

    // Seated torso twist / T-spine open-book shoulder opener / med-ball twist
    const isOpenBook = equip === 'none' && !isHold;
    const tw = isHold ? 0.52 * rom : sin * (isOpenBook ? 0.78 : 0.54) * rom;
    pose.torsoForward.set(Math.sin(tw), 0, Math.cos(tw)).normalize();
    pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();
    pose.headForward = v(Math.sin(tw * 1.15), 0.04, Math.cos(tw * 1.15)).normalize();
    if (isOpenBook) {
      const openL = Math.max(0, sin) * rom;
      const openR = Math.max(0, -sin) * rom;
      pose.handL.set(lerp(0.16, 0.64, openL), lerp(0.96, 1.16, openL), lerp(0.42, -0.18, openL));
      pose.handR.set(lerp(-0.16, -0.64, openR), lerp(0.96, 1.16, openR), lerp(0.42, -0.18, openR));
      pose.elbowPoleL.set(0.78, -0.25, -0.58).normalize();
      pose.elbowPoleR.set(-0.78, -0.25, -0.58).normalize();
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
    } else {
      const reach = equip === 'medicine_ball' ? 0.46 : 0.38;
      const sep = equip === 'medicine_ball' ? 0.13 : 0.16;
      pose.handL.set(
        Math.sin(tw) * reach + Math.cos(tw) * sep,
        0.96,
        0.05 + Math.cos(tw) * reach - Math.sin(tw) * sep,
      );
      pose.handR.set(
        Math.sin(tw) * reach - Math.cos(tw) * sep,
        0.96,
        0.05 + Math.cos(tw) * reach + Math.sin(tw) * sep,
      );
      pose.elbowPoleL.set(0.55, -0.6, -0.58).normalize();
      pose.elbowPoleR.set(-0.55, -0.6, -0.58).normalize();
      mountStandardEquip(eq, pose, equip, { grip: 'neutral' });
    }
    return outFrame(ctx, pose, isHold ? 2 : swingPhase(t), 0.5 + 0.4 * Math.abs(tw));
  }

  // -------------------------------------------------------------------------
  // 3. ACCESSIBLE STANDING (13 ENTRIES)
  // -------------------------------------------------------------------------
  const style: ChairAccessibleStyle =
    args.style ?? (variant === 1 ? 'lateral_step_touch' : 'standing_march');

  if (style === 'chair_calf_raise') {
    const { amt, phase } = setMoveHold(t, isHold, rom);
    const rise = amt * 0.072;
    const pose = makeBehindChairStanding(eq, 0.88 + rise, 0.02, 0.15);
    pose.footL.set(0.15, 0.008 + rise, 0.02);
    pose.footR.set(-0.15, 0.008 + rise, 0.02);
    const plantar = v(0, -rise * 5.2, 0.92).normalize();
    pose.footForwardL = plantar;
    pose.footForwardR = plantar.clone();
    return outFrame(ctx, pose, phase, 0.45 + 0.5 * amt);
  }

  if (style === 'chair_hip_abduction') {
    const { amt, phase } = setMoveHold(t, isHold, rom);
    const pose = makeBehindChairStanding(eq, 0.88, 0.02, 0.15);
    pose.footL.set(0.15 + amt * 0.42, 0.008 + amt * 0.18, 0.02);
    pose.footR.set(-0.15, 0.004, 0.02);
    pose.kneePoleL.set(0.28, 0.1, 0.95).normalize();
    return outFrame(ctx, pose, phase, 0.45 + 0.5 * amt);
  }

  if (style === 'chair_hamstring_curl') {
    const { amt, phase } = setMoveHold(t, isHold, rom);
    const pose = makeBehindChairStanding(eq, 0.88, 0.02, 0.15);
    pose.footL.set(0.15, 0.008 + amt * 0.42, 0.02 - amt * 0.34);
    pose.footR.set(-0.15, 0.004, 0.02);
    pose.kneePoleL.set(0.08, -0.1, 0.99).normalize();
    return outFrame(ctx, pose, phase, 0.45 + 0.5 * amt);
  }

  if (style === 'toe_splay') {
    const amt = repWave(t, isHold, rom);
    const pose = makeStandingBase(0.88, 0, 0.16);
    pose.footL.set(0.16, 0.006 + amt * 0.014, 0.02);
    pose.footR.set(-0.16, 0.006 + amt * 0.014, 0.02);
    pose.footForwardL = v(0.08 * amt, amt * 0.22, 0.97).normalize();
    pose.footForwardR = v(-0.08 * amt, amt * 0.22, 0.97).normalize();
    pose.handL.set(0.24, 0.92, 0.04);
    pose.handR.set(-0.24, 0.92, 0.04);
    return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.4 + 0.35 * amt);
  }

  showTurfTrack(eq, { showGrid: true, showLane: false });

  if (style === 'heel_dig') {
    const { l, r, phase } = altPulses(t, isHold, rom);
    const pose = makeStandingBase(0.86, 0.06, 0.16);
    pose.footL.set(0.16, 0.02 + l * 0.03, 0.02 + l * 0.34);
    pose.footR.set(-0.16, 0.02 + r * 0.03, 0.02 + r * 0.34);
    pose.footForwardL = v(0, l * 0.55, 0.9).normalize();
    pose.footForwardR = v(0, r * 0.55, 0.9).normalize();
    pose.handL.set(0.28, 1.04 + r * 0.14, 0.22);
    pose.handR.set(-0.28, 1.04 + l * 0.14, 0.22);
    pose.elbowPoleL.set(0.55, -0.6, -0.58).normalize();
    pose.elbowPoleR.set(-0.55, -0.6, -0.58).normalize();
    return outFrame(ctx, pose, phase, 0.5 + 0.35 * Math.max(l, r));
  }

  if (style === 'lateral_step_touch' || style === 'lateral_step_reach') {
    const step = sin * rom;
    const reach = style === 'lateral_step_reach' ? Math.abs(step) : 0;
    const pose = makeStandingBase(0.87 - Math.abs(step) * 0.025, 0.02, 0.18);
    pose.footL.set(0.18 + Math.max(0, step) * 0.16, 0.008 + Math.max(0, -cos) * 0.05, 0.02);
    pose.footR.set(-0.18 - Math.max(0, -step) * 0.16, 0.008 + Math.max(0, cos) * 0.05, 0.02);
    if (style === 'lateral_step_reach') {
      pose.handL.set(0.28 + reach * 0.12, lerp(1.16, 1.72, reach), 0.18);
      pose.handR.set(-0.28 - reach * 0.12, lerp(1.16, 1.72, reach), 0.18);
    } else {
      pose.handL.set(0.32, 1.06, 0.22);
      pose.handR.set(-0.32, 1.06, 0.22);
    }
    pose.elbowPoleL.set(0.62, -0.45, -0.64).normalize();
    pose.elbowPoleR.set(-0.62, -0.45, -0.64).normalize();
    transformPoseWorld(pose, step * 0.3, 0, 0, 0);
    mountStandardEquip(eq, pose, equip, { grip: 'neutral' });
    return outFrame(ctx, pose, swingPhase(t), 0.52 + 0.32 * Math.abs(step));
  }

  // Accessible standing march (optional mini-band around feet)
  const { l, r, phase } = altPulses(t, isHold, rom);
  const pose = makeStandingBase(0.88, 0.02, 0.17);
  pose.footL.set(0.17, 0.008 + l * 0.24, 0.04 + l * 0.08);
  pose.footR.set(-0.17, 0.008 + r * 0.24, 0.04 + r * 0.08);
  pose.handL.set(0.28, 1.06 + r * 0.2, 0.22);
  pose.handR.set(-0.28, 1.06 + l * 0.2, 0.22);
  pose.elbowPoleL.set(0.62, -0.45, -0.64).normalize();
  pose.elbowPoleR.set(-0.62, -0.45, -0.64).normalize();
  if (equip === 'band_feet') {
    placeBandAroundFeet(eq, pose);
  } else {
    mountStandardEquip(eq, pose, equip, { grip: 'neutral' });
  }
  return outFrame(ctx, pose, phase, 0.52 + 0.32 * Math.max(l, r));
}
