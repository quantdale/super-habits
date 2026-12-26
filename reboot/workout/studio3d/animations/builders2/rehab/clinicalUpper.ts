import { showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import {
  makeStandingBase,
  positionBandBetween,
  swingPhase,
  type AnimationFrameOutput,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  V_Y,
  V_Z,
  lerp,
  makeChairSeated,
  mountStandardEquip,
  outFrame,
  placeWallFace,
  repWave,
  setMoveHold,
  v,
  type RehabEquipKind,
} from '@/reboot/workout/studio3d/animations/builders2/rehab/shared';

export type ClinicalUpperKind = 'rehab_cervical' | 'rehab_scapular' | 'rehab_elbow_wrist';

export type ClinicalUpperStyle =
  // Cervical, TMJ, Vestibular
  | 'tadasana'
  | 'wall_chin_tuck'
  | 'seated_iso_flexion'
  | 'seated_iso_extension'
  | 'seated_vor'
  | 'brachial_slider'
  | 'first_rib_depress'
  | 'tmj_nod'
  | 'c1_c2_rotation'
  | 'vestibular_narrow_scan'
  | 'desk_cervical_nod'
  | 'desk_cervical_scan'
  // Scapular & Wall Shoulder
  | 'wall_pushup_plus'
  | 'wall_forearm_slide'
  | 'wall_back_slide'
  | 'wall_clock'
  | 'wall_ball_wash'
  | 'wall_finger_walk_front'
  | 'wall_finger_walk_side'
  | 'wall_overhead_pails'
  | 'floor_back_angel'
  | 'tennis_90_90_catch'
  // Elbow, Wrist & Hand
  | 'wrist_cars'
  | 'prayer_reverse'
  | 'self_resisted_ext'
  | 'tendon_glide'
  | 'pronation_supination'
  | 'band_finger_spread'
  | 'dowel_tfcc_hold'
  | 'dowel_figure_eight'
  | 'band_drju_hold'
  | 'lacrosse_release'
  | 'table_bow_flexion';

export type ClinicalUpperArgs = {
  kind: ClinicalUpperKind;
  style?: ClinicalUpperStyle;
  equip: RehabEquipKind;
  rom: number;
  isHold: boolean;
  variant: number;
};

export function evalClinicalUpper(
  ctx: ExerciseAnimContext,
  args: ClinicalUpperArgs,
): AnimationFrameOutput {
  const { kind, equip, rom, isHold, variant } = args;
  const t = ((ctx.cycle01 % 1) + 1) % 1;
  const rad = t * Math.PI * 2;
  const sin = Math.sin(rad);
  const cos = Math.cos(rad);
  const { eq } = ctx;

  // -------------------------------------------------------------------------
  // 1. CERVICAL, TMJ & VESTIBULAR
  // -------------------------------------------------------------------------
  if (kind === 'rehab_cervical') {
    const style: ClinicalUpperStyle =
      args.style ?? (variant === 1 ? 'c1_c2_rotation' : isHold ? 'tadasana' : 'tmj_nod');

    if (style === 'tadasana') {
      const br = sin * 0.008;
      const pose = makeStandingBase(0.88 + br, 0, 0.14);
      pose.ribcage.y += br * 1.4;
      pose.head.y += br * 1.8;
      pose.handL.set(0.28, 0.84, 0.05);
      pose.handR.set(-0.28, 0.84, 0.05);
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = v(0.25, 0, 0.97).normalize();
      pose.handPalmNormalR = v(-0.25, 0, 0.97).normalize();
      pose.headForward = V_Z.clone();
      return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.45);
    }

    if (style === 'wall_chin_tuck') {
      placeWallFace(eq, 'behind', -0.2);
      const { amt, phase } = setMoveHold(t, isHold, rom);
      const pose = makeStandingBase(0.88, 0, 0.15);
      pose.pelvis.z = -0.06;
      pose.ribcage.z = -0.06;
      pose.head.z = -0.05 - amt * 0.04;
      pose.head.y += amt * 0.012;
      pose.headForward = v(0, -amt * 0.16, 0.985).normalize();
      pose.footL.z = 0.08;
      pose.footR.z = 0.08;
      pose.handL.set(0.26, 0.86, 0.0);
      pose.handR.set(-0.26, 0.86, 0.0);
      return outFrame(ctx, pose, phase, 0.4 + 0.4 * amt);
    }

    if (style === 'seated_iso_flexion' || style === 'seated_iso_extension') {
      const pose = makeChairSeated(eq, { lean: 0.02 });
      const pulse = 0.9 + 0.08 * sin;
      if (style === 'seated_iso_flexion') {
        // Right palm pressed gently against forehead, left hand relaxed on thigh
        pose.handR.set(-0.02, pose.head.y + 0.04, pose.head.z + 0.14);
        pose.elbowPoleR.set(-0.62, -0.55, 0.56).normalize();
        pose.handPostureR = 'flat';
        pose.handPalmNormalR = v(0, 0, -1);
        pose.handL.set(0.24, 0.69, 0.34);
      } else {
        // Both hands lightly cradling back of skull, wide elbows (clear of head)
        pose.handL.set(0.14, pose.head.y + 0.02, pose.head.z - 0.09);
        pose.handR.set(-0.14, pose.head.y + 0.02, pose.head.z - 0.09);
        pose.elbowPoleL.set(0.92, -0.1, 0.38).normalize();
        pose.elbowPoleR.set(-0.92, -0.1, 0.38).normalize();
        pose.handPostureL = 'flat';
        pose.handPostureR = 'flat';
      }
      pose.head.z -= 0.012 * pulse;
      pose.headForward = V_Z.clone();
      return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.72);
    }

    if (style === 'seated_vor') {
      const pose = makeChairSeated(eq, { lean: 0.02 });
      // Right arm extended straight ahead with thumb at eye level while head rotates left/right
      pose.handR.set(0, pose.head.y - 0.03, pose.head.z + 0.52);
      pose.elbowPoleR.set(-0.35, -0.85, -0.38).normalize();
      pose.handL.set(0.24, 0.69, 0.34);
      pose.headForward = v(sin * 0.56 * rom, -0.02, Math.cos(sin * 0.56 * rom)).normalize();
      return outFrame(ctx, pose, swingPhase(t), 0.52);
    }

    if (style === 'brachial_slider') {
      const pose = makeStandingBase(0.88, 0.01, 0.16);
      // Left arm extends out as head tilts LEFT (slackening proximal); bends as head tilts RIGHT
      const open = repWave(t, isHold, rom);
      pose.handL.set(lerp(0.28, 0.64, open), lerp(1.18, 1.06, open), 0.08);
      pose.elbowPoleL.set(0.45, -0.78, -0.42).normalize();
      pose.handR.set(-0.26, 0.88, 0.05);
      const tilt = lerp(-0.24, 0.24, open);
      pose.head.x = tilt * 0.14;
      pose.headForward = v(tilt * 0.2, -0.06, 0.98).normalize();
      return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.45 + 0.25 * open);
    }

    if (style === 'first_rib_depress') {
      const pose = makeChairSeated(eq, { lean: 0.02 });
      const { amt, phase } = setMoveHold(t, isHold, rom);
      pose.handL.set(0.22, 0.68, 0.34);
      pose.handR.set(-0.22, 0.68, 0.34);
      pose.shoulderLiftL = -0.022 * amt;
      pose.head.x = 0.03 * amt;
      pose.headForward = v(0.18 * amt, -0.1 * amt, 0.98).normalize();
      return outFrame(ctx, pose, phase, 0.42 + 0.3 * amt);
    }

    if (style === 'vestibular_narrow_scan') {
      const pose = makeStandingBase(0.88, 0, 0.075);
      pose.handL.set(0.26, 0.88, 0.05);
      pose.handR.set(-0.26, 0.88, 0.05);
      const turn = sin * 0.58 * rom;
      pose.headForward = v(Math.sin(turn), 0, Math.cos(turn)).normalize();
      return outFrame(ctx, pose, swingPhase(t), 0.5);
    }

    if (style === 'desk_cervical_nod' || style === 'desk_cervical_scan') {
      const pose = makeChairSeated(eq, { lean: 0.02 });
      pose.handL.set(0.24, 0.69, 0.34);
      pose.handR.set(-0.24, 0.69, 0.34);
      if (style === 'desk_cervical_scan') {
        const turn = sin * 0.56 * rom;
        pose.head.z -= 0.028;
        pose.headForward = v(Math.sin(turn), -0.04, Math.cos(turn)).normalize();
        return outFrame(ctx, pose, swingPhase(t), 0.48);
      }
      const { amt, phase } = setMoveHold(t, isHold, rom);
      pose.head.z -= 0.04 * amt;
      pose.headForward = v(0, -0.22 * amt, 0.97).normalize();
      return outFrame(ctx, pose, phase, 0.42 + 0.3 * amt);
    }

    // Default TMJ nod or C1-C2 horizontal axial rotation (standing tall)
    const pose = makeStandingBase(0.88, 0.01, 0.16);
    pose.handL.set(0.26, 0.88, 0.06);
    pose.handR.set(-0.26, 0.88, 0.06);
    if (style === 'c1_c2_rotation') {
      const turn = sin * 0.5 * rom;
      pose.head.z -= 0.024;
      pose.headForward = v(Math.sin(turn), -0.1, Math.cos(turn)).normalize();
      return outFrame(ctx, pose, swingPhase(t), 0.46);
    }
    const { amt, phase } = setMoveHold(t, isHold, rom);
    pose.head.z -= 0.036 * amt;
    pose.headForward = v(0, -0.22 * amt, 0.97).normalize();
    return outFrame(ctx, pose, phase, 0.4 + 0.3 * amt);
  }

  // -------------------------------------------------------------------------
  // 2. SCAPULAR & WALL SHOULDER REHAB
  // -------------------------------------------------------------------------
  if (kind === 'rehab_scapular') {
    const style: ClinicalUpperStyle =
      args.style ?? (equip === 'medicine_ball' ? 'wall_ball_wash' : 'wall_back_slide');

    if (style === 'floor_back_angel') {
      eq.floorMat.visible = true;
      const { amt, phase } = setMoveHold(t, isHold, rom);
      // Supine hook-lying on floor mat, arms gliding W <-> Y cleanly above mat
      const pose: RigPose = {
        pelvis: v(0, 0.19, 0.08),
        ribcage: v(0, 0.21, -0.36),
        head: v(0, 0.23, -0.56),
        torsoForward: v(0, 1, 0),
        torsoRight: v(-1, 0, 0),
        handL: v(lerp(0.46, 0.34, amt), 0.11, lerp(-0.34, -0.78, amt)),
        handR: v(-lerp(0.46, 0.34, amt), 0.11, lerp(-0.34, -0.78, amt)),
        footL: v(0.16, 0.032, 0.56),
        footR: v(-0.16, 0.032, 0.56),
        elbowPoleL: v(0.88, -0.32, 0.35).normalize(),
        elbowPoleR: v(-0.88, -0.32, 0.35).normalize(),
        kneePoleL: v(0.06, 0.94, 0.33).normalize(),
        kneePoleR: v(-0.06, 0.94, 0.33).normalize(),
        headForward: v(0, 0.98, 0.2).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: V_Y.clone(),
        handPalmNormalR: V_Y.clone(),
      };
      return outFrame(ctx, pose, phase, 0.45 + 0.4 * amt);
    }

    if (style === 'tennis_90_90_catch') {
      const pulse = Math.sin(rad * 2) * 0.05 * rom;
      const pose = makeStandingBase(0.87, 0.03, 0.2);
      pose.footL.set(0.2, 0.006, 0.16);
      pose.footR.set(-0.2, 0.006, -0.14);
      // Right arm in 90/90 overhead throwing deceleration zone catching medicine ball
      pose.handR.set(-0.46, 1.56 + pulse, 0.16 + Math.abs(pulse) * 0.8);
      pose.elbowPoleR.set(-0.92, -0.22, -0.32).normalize();
      pose.handL.set(0.32, 1.12, 0.24);
      pose.elbowPoleL.set(0.6, -0.6, -0.52).normalize();
      const mb = eq.use('medicineBall');
      mb.root.position.copy(pose.handR).add(v(0, 0.02, 0.14));
      return outFrame(ctx, pose, swingPhase(t), 0.65 + 0.25 * Math.abs(sin));
    }

    if (style === 'wall_pushup_plus') {
      placeWallFace(eq, 'front', 0.62);
      const { amt, phase } = setMoveHold(t, isHold, rom);
      // Lean toward wall (amt=1 lower chest toward wall) -> press back & protract (amt=0)
      const lean = lerp(0.14, 0.36, amt);
      const pose = makeStandingBase(0.87, lean, 0.16);
      pose.pelvis.z = lerp(-0.08, 0.02, amt);
      pose.ribcage.z += pose.pelvis.z;
      pose.head.z += pose.pelvis.z;
      pose.shoulderProtractL = lerp(0.036, -0.016, amt);
      pose.shoulderProtractR = lerp(0.036, -0.016, amt);
      pose.handL.set(0.26, 1.28, 0.58);
      pose.handR.set(-0.26, 1.28, 0.58);
      pose.elbowPoleL.set(0.68, -0.58, -0.45).normalize();
      pose.elbowPoleR.set(-0.68, -0.58, -0.45).normalize();
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = v(0, 0, -1);
      pose.handPalmNormalR = v(0, 0, -1);
      pose.handForwardL = V_Y.clone();
      pose.handForwardR = V_Y.clone();
      return outFrame(ctx, pose, phase, 0.5 + 0.45 * (1 - amt));
    }

    if (style === 'wall_forearm_slide') {
      placeWallFace(eq, 'front', 0.46);
      const { amt, phase } = setMoveHold(t, isHold, rom);
      const liftOff = variant === 1 && amt > 0.78 ? (amt - 0.78) * 0.22 : 0;
      const pose = makeStandingBase(0.87, 0.08, 0.16);
      pose.pelvis.z = -0.06;
      pose.ribcage.z += -0.06;
      pose.head.z += -0.06;
      pose.shoulderProtractL = 0.026 * (1 - liftOff * 3);
      pose.shoulderProtractR = 0.026 * (1 - liftOff * 3);
      const handX = lerp(0.2, 0.32, amt);
      const handY = lerp(1.36, 1.76, amt);
      const handZ = 0.42 - liftOff;
      pose.handL.set(handX, handY, handZ);
      pose.handR.set(-handX, handY, handZ);
      pose.elbowPoleL.set(0.25, -0.78, 0.56).normalize();
      pose.elbowPoleR.set(-0.25, -0.78, 0.56).normalize();
      mountStandardEquip(eq, pose, equip, { grip: 'neutral' });
      return outFrame(ctx, pose, phase, 0.52 + 0.4 * amt);
    }

    if (style === 'wall_clock') {
      placeWallFace(eq, 'front', 0.54);
      const pose = makeStandingBase(0.87, 0.1, 0.17);
      pose.pelvis.z = -0.06;
      pose.ribcage.z += -0.06;
      pose.head.z += -0.06;
      // Right hand planted steadily on wall, Left hand taps 12 -> 3 -> 9 clock points!
      pose.handR.set(-0.22, 1.32, 0.5);
      pose.elbowPoleR.set(-0.45, -0.75, -0.48).normalize();
      const ang = rad;
      pose.handL.set(0.24 + Math.sin(ang) * 0.2 * rom, 1.38 + Math.cos(ang) * 0.22 * rom, 0.5);
      pose.elbowPoleL.set(0.58, -0.6, -0.55).normalize();
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = v(0, 0, -1);
      pose.handPalmNormalR = v(0, 0, -1);
      mountStandardEquip(eq, pose, equip, { grip: 'neutral' });
      return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.62);
    }

    if (style === 'wall_ball_wash') {
      placeWallFace(eq, 'front', 0.66);
      const pose = makeStandingBase(0.87, 0.06, 0.17);
      pose.pelvis.z = -0.06;
      pose.ribcage.z += -0.06;
      pose.head.z += -0.06;
      const radius = isHold ? 0.02 : 0.085 * rom;
      const cx = cos * radius;
      const cy = sin * radius;
      const uni = variant === 1;
      const ballX = (uni ? 0.16 : 0) + cx;
      const ballY = 1.38 + cy;
      const ballZ = 0.51;
      if (uni) {
        pose.handL.set(ballX, ballY, ballZ - 0.11);
        pose.elbowPoleL.set(0.45, -0.78, -0.42).normalize();
        pose.handR.set(-0.26, 0.92, 0.05);
      } else {
        pose.handL.set(ballX + 0.13, ballY, ballZ - 0.06);
        pose.handR.set(ballX - 0.13, ballY, ballZ - 0.06);
        pose.elbowPoleL.set(0.55, -0.65, -0.52).normalize();
        pose.elbowPoleR.set(-0.55, -0.65, -0.52).normalize();
      }
      const mb = eq.use('medicineBall');
      mb.root.position.set(ballX, ballY, ballZ);
      return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.66);
    }

    if (style === 'wall_finger_walk_front' || style === 'wall_finger_walk_side') {
      const { amt, phase } = setMoveHold(t, isHold, rom);
      if (style === 'wall_finger_walk_side') {
        placeWallFace(eq, 'left', 0.54);
        const pose = makeStandingBase(0.87, 0.01, 0.17);
        // Left arm climbs laterally up wall to the left (+X), right hand relaxed
        pose.handL.set(0.5, lerp(1.18, 1.84, amt), 0.06);
        pose.elbowPoleL.set(0.08, -0.78, 0.62).normalize();
        pose.handR.set(-0.26, 0.88, 0.05);
        pose.handPostureL = 'flat';
        pose.handPalmNormalL = v(-1, 0, 0);
        pose.handForwardL = V_Y.clone();
        return outFrame(ctx, pose, phase, 0.45 + 0.35 * amt);
      }
      placeWallFace(eq, 'front', 0.48);
      const pose = makeStandingBase(0.87, 0.03, 0.17);
      pose.handL.set(0.2, lerp(1.18, 1.82, amt), 0.44);
      pose.elbowPoleL.set(0.35, -0.8, -0.48).normalize();
      pose.handR.set(-0.26, 0.88, 0.05);
      pose.handPostureL = 'flat';
      pose.handPalmNormalL = v(0, 0, -1);
      pose.handForwardL = V_Y.clone();
      return outFrame(ctx, pose, phase, 0.45 + 0.35 * amt);
    }

    if (style === 'wall_overhead_pails') {
      placeWallFace(eq, 'front', 0.46);
      const pulse = 0.92 + 0.06 * sin;
      const pose = makeStandingBase(0.87, 0.04, 0.17);
      pose.handL.set(0.26, 1.82, 0.42 - (1 - pulse) * 0.04);
      pose.handR.set(-0.26, 1.82, 0.42 - (1 - pulse) * 0.04);
      pose.elbowPoleL.set(0.55, -0.55, -0.62).normalize();
      pose.elbowPoleR.set(-0.55, -0.55, -0.62).normalize();
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = v(0, 0, -1);
      pose.handPalmNormalR = v(0, 0, -1);
      return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.78);
    }

    // Back-to-wall classic W-to-Y / depression scapular slide
    placeWallFace(eq, 'behind', -0.22);
    const { amt, phase } = setMoveHold(t, isHold, rom);
    const pose = makeStandingBase(0.86, 0, 0.17);
    pose.pelvis.z = -0.06;
    pose.ribcage.z = -0.06;
    pose.head.z = -0.06;
    pose.footL.z = 0.12;
    pose.footR.z = 0.12;
    const handX = lerp(0.38, 0.3, amt);
    const handY = lerp(1.36, 1.76, amt);
    pose.handL.set(handX, handY, -0.14);
    pose.handR.set(-handX, handY, -0.14);
    pose.elbowPoleL.set(0.92, -0.36, 0.12).normalize();
    pose.elbowPoleR.set(-0.92, -0.36, 0.12).normalize();
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    pose.handPalmNormalL = V_Z.clone();
    pose.handPalmNormalR = V_Z.clone();
    mountStandardEquip(eq, pose, equip, { grip: 'neutral' });
    return outFrame(ctx, pose, phase, 0.48 + 0.42 * amt);
  }

  // -------------------------------------------------------------------------
  // 3. ELBOW, WRIST & HAND REHAB
  // -------------------------------------------------------------------------
  const style: ClinicalUpperStyle =
    args.style ??
    (equip === 'dowel'
      ? isHold
        ? 'dowel_tfcc_hold'
        : 'dowel_figure_eight'
      : equip === 'lacrosse_ball'
        ? 'lacrosse_release'
        : equip === 'band_mid'
          ? 'band_drju_hold'
          : equip === 'band_hands'
            ? 'band_finger_spread'
            : variant === 1
              ? 'pronation_supination'
              : 'tendon_glide');

  if (style === 'table_bow_flexion') {
    const counter = showOddPart(eq, 'counter');
    counter.position.set(0, 0, 0.42);
    const { amt, phase } = setMoveHold(t, isHold, rom);
    const lean = lerp(0.14, 0.78, amt);
    const pose = makeStandingBase(lerp(0.87, 0.78, amt), lean, 0.18);
    const backZ = -amt * 0.24;
    pose.pelvis.z = backZ;
    pose.ribcage.z += backZ;
    pose.head.z += backZ;
    pose.footL.z = -0.16;
    pose.footR.z = -0.16;
    // Left hand stays parked passively on counter top (y = 0.935, z = 0.46) as trunk bows back
    pose.handL.set(0.18, 0.94, 0.46);
    pose.elbowPoleL.set(0.45, -0.78, -0.42).normalize();
    pose.handR.set(-0.22, pose.pelvis.y + 0.08, pose.pelvis.z + 0.08);
    pose.elbowPoleR.set(-0.7, -0.4, -0.58).normalize();
    pose.handPostureL = 'flat';
    pose.handPalmNormalL = V_Y.clone();
    pose.handForwardL = V_Z.clone();
    return outFrame(ctx, pose, phase, 0.35 + 0.25 * amt);
  }

  // All remaining elbow/wrist drills sit cleanly on the studio chair!
  const pose = makeChairSeated(eq, { lean: 0.04, pelvisZ: 0.04, footZ: 0.46, stanceHalf: 0.17 });

  if (style === 'prayer_reverse') {
    const flip = sin;
    const isPrayer = flip >= 0;
    const depth = Math.abs(flip) * rom;
    const y = 1.04 - flip * 0.1 * rom;
    pose.handL.set(0.032, y, 0.34);
    pose.handR.set(-0.032, y, 0.34);
    pose.elbowPoleL.set(0.86, -0.35 * flip, -0.34).normalize();
    pose.elbowPoleR.set(-0.86, -0.35 * flip, -0.34).normalize();
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    pose.handPalmNormalL = v(isPrayer ? -1 : 1, 0, 0);
    pose.handPalmNormalR = v(isPrayer ? 1 : -1, 0, 0);
    pose.handForwardL = v(0, isPrayer ? 1 : -1, 0.15).normalize();
    pose.handForwardR = v(0, isPrayer ? 1 : -1, 0.15).normalize();
    return outFrame(ctx, pose, swingPhase(t), 0.45 + 0.35 * depth);
  }

  if (style === 'self_resisted_ext') {
    // Left forearm extended forward, right palm pressing down onto back of left hand (isometric hold)
    const micro = sin * 0.008;
    pose.handL.set(0.08, 0.94 + micro, 0.42);
    pose.handR.set(0.04, 1.0 + micro, 0.44);
    pose.elbowPoleL.set(0.42, -0.82, -0.38).normalize();
    pose.elbowPoleR.set(-0.65, -0.58, 0.48).normalize();
    pose.handPostureL = 'grip';
    pose.handPostureR = 'flat';
    pose.handPalmNormalR = v(0, -1, 0);
    return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.78);
  }

  if (style === 'lacrosse_release') {
    // Left forearm resting over left thigh, right hand rolling lacrosse ball along left forearm!
    const roll = sin * 0.08 * rom;
    pose.handL.set(0.18, 0.76, 0.46);
    pose.elbowPoleL.set(0.42, -0.82, -0.38).normalize();
    pose.handPostureL = variant === 1 ? 'grip' : 'flat';
    pose.knucklesL = v(0, sin * 0.45, 0.89).normalize();
    const ballPos = v(0.18, 0.81, 0.34 + roll);
    pose.handR.set(0.16, 0.87, 0.34 + roll);
    pose.elbowPoleR.set(-0.45, -0.55, 0.7).normalize();
    const ball = eq.use('lacrosseBall');
    ball.root.position.set(ballPos.x, ballPos.y - 0.033, ballPos.z);
    return outFrame(ctx, pose, swingPhase(t), 0.52);
  }

  if (style === 'dowel_tfcc_hold' || style === 'dowel_figure_eight') {
    const isFig8 = style === 'dowel_figure_eight';
    const dx = isFig8 ? sin * 0.08 * rom : 0;
    const dy = isFig8 ? Math.sin(rad * 2) * 0.06 * rom : sin * 0.008;
    pose.handL.set(0.18 + dx, 0.96 + dy, 0.44);
    pose.handR.set(-0.18 + dx, 0.96 - dy, 0.44);
    pose.elbowPoleL.set(0.32, -0.88, -0.35).normalize();
    pose.elbowPoleR.set(-0.32, -0.88, -0.35).normalize();
    mountStandardEquip(eq, pose, 'dowel', { grip: 'neutral' });
    return outFrame(ctx, pose, swingPhase(t), isFig8 ? 0.58 : 0.76);
  }

  if (style === 'band_drju_hold') {
    // Unilateral left wrist isometric hold resisting lateral band tension
    const micro = sin * 0.006;
    pose.handL.set(0.22 + micro, 0.94, 0.42);
    pose.handR.set(-0.22, 0.7, 0.34);
    pose.elbowPoleL.set(0.32, -0.88, -0.35).normalize();
    pose.elbowPoleR.set(-0.45, -0.78, -0.42).normalize();
    const band = eq.use('resistanceBand');
    positionBandBetween(band, [pose.handL.clone(), v(0.86, 0.94, 0.42)]);
    return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.76);
  }

  if (style === 'band_finger_spread') {
    const spread = repWave(t, isHold, rom);
    pose.handL.set(0.22 + spread * 0.035, 0.96, 0.44);
    pose.handR.set(-0.22 - spread * 0.035, 0.96, 0.44);
    pose.elbowPoleL.set(0.32, -0.88, -0.35).normalize();
    pose.elbowPoleR.set(-0.32, -0.88, -0.35).normalize();
    pose.handPostureL = spread > 0.35 ? 'flat' : 'grip';
    pose.handPostureR = spread > 0.35 ? 'flat' : 'grip';
    mountStandardEquip(eq, pose, 'band_hands', { grip: 'neutral' });
    return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.5 + 0.38 * spread);
  }

  if (style === 'wrist_cars') {
    pose.handL.set(0.23, 0.96, 0.44);
    pose.handR.set(-0.23, 0.96, 0.44);
    pose.elbowPoleL.set(0.32, -0.88, -0.35).normalize();
    pose.elbowPoleR.set(-0.32, -0.88, -0.35).normalize();
    pose.knucklesL = v(cos * 0.48 * rom, sin * 0.72 * rom, 0.85).normalize();
    pose.knucklesR = v(-cos * 0.48 * rom, sin * 0.72 * rom, 0.85).normalize();
    return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.58);
  }

  if (style === 'pronation_supination') {
    pose.handL.set(0.23, 0.96, 0.44);
    pose.handR.set(-0.23, 0.96, 0.44);
    pose.elbowPoleL.set(0.32, -0.88, -0.35).normalize();
    pose.elbowPoleR.set(-0.32, -0.88, -0.35).normalize();
    pose.handRollL = sin * 1.35 * rom;
    pose.handRollR = -sin * 1.35 * rom;
    return outFrame(ctx, pose, swingPhase(t), 0.56);
  }

  // Tendon glide / finger wave / fist-to-palm flash
  const open = repWave(t, isHold, rom);
  pose.handL.set(0.23, 0.98 + sin * 0.02 * rom, 0.44);
  pose.handR.set(-0.23, 0.98 + sin * 0.02 * rom, 0.44);
  pose.elbowPoleL.set(0.32, -0.88, -0.35).normalize();
  pose.elbowPoleR.set(-0.32, -0.88, -0.35).normalize();
  pose.handPostureL = open > 0.45 ? 'flat' : 'grip';
  pose.handPostureR = open > 0.45 ? 'flat' : 'grip';
  pose.knucklesL = v(0.04, (open - 0.5) * 0.55 * rom, 0.92).normalize();
  pose.knucklesR = v(-0.04, (open - 0.5) * 0.55 * rom, 0.92).normalize();
  return outFrame(ctx, pose, t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.75 ? 2 : 3, 0.45 + 0.35 * open);
}
