import * as THREE from 'three';
import {
  computeCurvedSpineMid,
  easeInOut,
  makeSeatedBase,
  type AnimationFrameOutput,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  clampPoseArms,
  makeTallKneelingBase,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  FWD_Z,
  RIGHT_NEG_X,
  UP,
  buildOrthoTorsoFrame,
  mountYogaAuxProps,
  placeWallFace,
  placeYogaBlock,
  type YogaFrameTiming,
} from '@/reboot/workout/studio3d/animations/builders2/yoga/kit';
import type { YogaPilatesSpec } from '@/reboot/workout/studio3d/animations/builders2/yoga/types';

export function evaluateFloorYoga(
  spec: YogaPilatesSpec,
  timing: YogaFrameTiming,
  eq: EquipmentSet,
): AnimationFrameOutput | null {
  const {
    kind,
    equip = 'none',
    useYogaBlock = false,
    useStrap = false,
    variant = 0,
    prop = 'none',
    subStyle = 'default',
  } = spec;
  const { t, sin, wave, d, br, phaseIndex, cycle01 } = timing;

  const done = (
    pose: RigPose,
    contraction01: number,
    handledBlock = false,
  ): AnimationFrameOutput => {
    clampPoseArms(pose);
    mountYogaAuxProps(eq, pose, equip, prop, useYogaBlock && !handledBlock, useStrap);
    return {
      pose,
      phaseIndex,
      contraction01: THREE.MathUtils.clamp(contraction01, 0, 1),
      cycle01,
    };
  };

  // -------------------------------------------------------------------------
  // 1. BOAT POSE (NAVASANA) & VARIATIONS
  // -------------------------------------------------------------------------
  if (kind === 'yoga_boat') {
    eq.floorMat.visible = true;
    const isLow = subStyle === 'low_boat' || variant === 1;
    const isHighLow = subStyle === 'high_low_boat';
    const isBent = subStyle === 'bent_boat';
    const isStraddle = subStyle === 'straddle_boat';
    const isPike = subStyle === 'pike_boat';
    const isHeron = subStyle === 'heron';
    const isLolasanaFlow =
      subStyle === 'lolasana_flow' || (!spec.isHold && subStyle === 'default' && variant === 0);

    if (isLolasanaFlow) {
      // Ashtanga Navasana -> Crossed-Ankle Palm Plant -> Lolasana Pendant Seat Lift -> Return to Boat
      let tuckAmt: number;
      let liftAmt: number;
      let outPhase: 0 | 1 | 2 | 3;
      if (t < 0.22) {
        tuckAmt = 0;
        liftAmt = 0;
        outPhase = 0;
      } else if (t < 0.46) {
        tuckAmt = easeInOut((t - 0.22) / 0.24);
        liftAmt = 0;
        outPhase = 1;
      } else if (t < 0.72) {
        tuckAmt = 1;
        liftAmt = easeInOut((t - 0.46) / 0.26);
        outPhase = 2;
      } else {
        const u = easeInOut((t - 0.72) / 0.28);
        tuckAmt = 1 - u;
        liftAmt = 1 - u;
        outPhase = 3;
      }

      const pelY = 0.165 + 0.155 * liftAmt;
      const pelZ = -0.05 * liftAmt;
      const pelvis = new THREE.Vector3(0, pelY, pelZ);
      const ribcage = new THREE.Vector3(
        0,
        THREE.MathUtils.lerp(0.49, 0.58, tuckAmt) + 0.14 * liftAmt,
        THREE.MathUtils.lerp(-0.26, -0.08, tuckAmt) + 0.04 * liftAmt,
      );
      const head = new THREE.Vector3(
        0,
        THREE.MathUtils.lerp(0.67, 0.76, tuckAmt) + 0.14 * liftAmt,
        THREE.MathUtils.lerp(-0.36, -0.04, tuckAmt) + 0.04 * liftAmt,
      );
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage);

      const footL = new THREE.Vector3(
        THREE.MathUtils.lerp(0.12, -0.07, tuckAmt),
        THREE.MathUtils.lerp(0.68, 0.14, tuckAmt) + 0.12 * liftAmt,
        THREE.MathUtils.lerp(0.58, 0.24, tuckAmt) - 0.04 * liftAmt,
      );
      const footR = new THREE.Vector3(
        THREE.MathUtils.lerp(-0.12, 0.07, tuckAmt),
        THREE.MathUtils.lerp(0.68, 0.12, tuckAmt) + 0.12 * liftAmt,
        THREE.MathUtils.lerp(0.58, 0.26, tuckAmt) - 0.04 * liftAmt,
      );
      const handArc = Math.sin(tuckAmt * Math.PI) * 0.09;
      const handL = new THREE.Vector3(
        THREE.MathUtils.lerp(0.24, 0.34, tuckAmt) + handArc,
        THREE.MathUtils.lerp(0.52, 0.036, tuckAmt),
        THREE.MathUtils.lerp(0.32, 0.04, tuckAmt),
      );
      const handR = new THREE.Vector3(
        THREE.MathUtils.lerp(-0.24, -0.34, tuckAmt) - handArc,
        THREE.MathUtils.lerp(0.52, 0.036, tuckAmt),
        THREE.MathUtils.lerp(0.32, 0.04, tuckAmt),
      );

      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.035 * liftAmt),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL,
        handR,
        footL,
        footR,
        elbowPoleL: new THREE.Vector3(0.45, -0.35 + 0.5 * tuckAmt, -0.82).normalize(),
        elbowPoleR: new THREE.Vector3(-0.45, -0.35 + 0.5 * tuckAmt, -0.82).normalize(),
        kneePoleL: new THREE.Vector3(
          0.12 + 0.26 * tuckAmt,
          0.86,
          -0.48 + 0.88 * tuckAmt,
        ).normalize(),
        kneePoleR: new THREE.Vector3(
          -0.12 - 0.26 * tuckAmt,
          0.86,
          -0.48 + 0.88 * tuckAmt,
        ).normalize(),
        handPostureL: tuckAmt > 0.5 ? 'flat' : 'neutral',
        handPostureR: tuckAmt > 0.5 ? 'flat' : 'neutral',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
      };
      clampPoseArms(pose);
      mountYogaAuxProps(eq, pose, equip, prop, useYogaBlock, useStrap);
      return {
        pose,
        phaseIndex: outPhase,
        contraction01: THREE.MathUtils.clamp(0.74 + 0.22 * liftAmt, 0, 1),
        cycle01,
      };
    }

    if (isHeron) {
      // Krounchasana: left leg folded beside hip, right leg extended high skyward, hands gripping calf/foot
      const pelvis = new THREE.Vector3(0, 0.2, -0.08);
      const ribcage = new THREE.Vector3(0, 0.6, -0.2);
      const head = new THREE.Vector3(0, 0.8, -0.24);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage);
      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.06, 0.72 + br, 0.36),
        handR: new THREE.Vector3(-0.08, 0.72 + br, 0.36),
        footL: new THREE.Vector3(0.28, 0.1, -0.34),
        footR: new THREE.Vector3(-0.04, 0.82 + br * 0.5, 0.48),
        elbowPoleL: new THREE.Vector3(0.68, -0.35, -0.64).normalize(),
        elbowPoleR: new THREE.Vector3(-0.68, -0.35, -0.64).normalize(),
        kneePoleL: new THREE.Vector3(0.45, 0.38, 0.8).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.45, -0.89).normalize(),
      };
      return done(pose, 0.76);
    }

    const lowFactor = isLow ? 1 : isHighLow ? d : 0;
    const pelvis = new THREE.Vector3(0, THREE.MathUtils.lerp(0.165, 0.145, lowFactor), 0);
    const ribcage = new THREE.Vector3(
      0,
      THREE.MathUtils.lerp(0.49, 0.23, lowFactor) + br * 0.5,
      THREE.MathUtils.lerp(-0.26, -0.4, lowFactor),
    );
    const head = new THREE.Vector3(
      0,
      THREE.MathUtils.lerp(0.67, 0.33, lowFactor) + br * 0.5,
      THREE.MathUtils.lerp(-0.36, -0.58, lowFactor),
    );
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage);

    const footX = isStraddle ? 0.42 : 0.12;
    const footY = isBent ? 0.4 : isPike ? 0.82 : THREE.MathUtils.lerp(0.68, 0.22, lowFactor);
    const footZ = isBent ? 0.52 : isPike ? 0.42 : THREE.MathUtils.lerp(0.58, 0.8, lowFactor);

    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.025 * (1 - lowFactor)),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(
        isStraddle ? 0.36 : isPike ? 0.12 : 0.22,
        isPike ? 0.72 : THREE.MathUtils.lerp(0.52, 0.28, lowFactor) + br,
        isPike ? 0.34 : THREE.MathUtils.lerp(0.32, 0.12, lowFactor),
      ),
      handR: new THREE.Vector3(
        isStraddle ? -0.36 : isPike ? -0.12 : -0.22,
        isPike ? 0.72 : THREE.MathUtils.lerp(0.52, 0.28, lowFactor) + br,
        isPike ? 0.34 : THREE.MathUtils.lerp(0.32, 0.12, lowFactor),
      ),
      footL: new THREE.Vector3(footX, footY, footZ),
      footR: new THREE.Vector3(-footX, footY, footZ),
      elbowPoleL: new THREE.Vector3(0.48, -0.58, -0.66).normalize(),
      elbowPoleR: new THREE.Vector3(-0.48, -0.58, -0.66).normalize(),
      kneePoleL: new THREE.Vector3(isStraddle ? 0.55 : 0.1, 0.84, -0.52).normalize(),
      kneePoleR: new THREE.Vector3(isStraddle ? -0.55 : -0.1, 0.84, -0.52).normalize(),
    };
    return done(pose, 0.75 + wave * 0.2);
  }

  // -------------------------------------------------------------------------
  // 2. BRIDGE & FULL WHEEL (SETU BANDHA / URDHVA DHANURASANA)
  // -------------------------------------------------------------------------
  if (kind === 'yoga_wheel_bridge') {
    eq.floorMat.visible = true;
    const isWheel = subStyle === 'wheel_full' || subStyle === 'wheel_one_leg' || variant === 1;
    const isOneLeg = subStyle === 'wheel_one_leg';

    if (isWheel) {
      // Urdhva Dhanurasana: full inverted arch supported on planted palms & feet
      const arch = 0.75 + 0.25 * d;
      const pelvis = new THREE.Vector3(0, 0.66 + 0.08 * arch, 0.14);
      const ribcage = new THREE.Vector3(0, 0.62 + 0.07 * arch, -0.28);
      const head = new THREE.Vector3(0, 0.48 + 0.05 * arch, -0.44);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage);
      const handY = useYogaBlock ? 0.165 : 0.036;
      if (useYogaBlock) {
        placeYogaBlock(eq, 'yogaBlock', 0.24, 0.024, -0.48, false);
        placeYogaBlock(eq, 'yogaBlockR', -0.24, 0.024, -0.48, false);
      }
      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.075),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.24, handY, -0.48),
        handR: new THREE.Vector3(-0.24, handY, -0.48),
        footL: isOneLeg
          ? new THREE.Vector3(0.14, 1.24 + 0.16 * d, 0.28)
          : new THREE.Vector3(0.18, 0.024, 0.56),
        footR: new THREE.Vector3(-0.18, 0.024, 0.56),
        elbowPoleL: new THREE.Vector3(0.35, -0.25, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, -0.25, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.75, 0.65).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.75, 0.65).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
      };
      return done(pose, 0.86, true);
    }

    // Setu Bandha Sarvangasana (Bridge Pose) — shoulders rooted on mat, chest lifted, hands clasped or on blocks
    const lift = 0.26 + 0.14 * d;
    const pelvis = new THREE.Vector3(0, 0.14 + lift, 0.1);
    const ribcage = new THREE.Vector3(0, 0.16 + lift * 0.42, -0.34);
    const head = new THREE.Vector3(0, 0.165, -0.54);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage);
    if (useYogaBlock) {
      placeYogaBlock(eq, 'yogaBlock', 0.24, 0.024, -0.5, false);
      placeYogaBlock(eq, 'yogaBlockR', -0.24, 0.024, -0.5, false);
    }
    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.03),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(
        useYogaBlock ? 0.24 : 0.14,
        useYogaBlock ? 0.165 : 0.042,
        useYogaBlock ? -0.5 : 0.18,
      ),
      handR: new THREE.Vector3(
        useYogaBlock ? -0.24 : -0.14,
        useYogaBlock ? 0.165 : 0.042,
        useYogaBlock ? -0.5 : 0.18,
      ),
      footL: new THREE.Vector3(0.17, 0.024, 0.62),
      footR: new THREE.Vector3(-0.17, 0.024, 0.62),
      elbowPoleL: new THREE.Vector3(0.6, 0.35, -0.72).normalize(),
      elbowPoleR: new THREE.Vector3(-0.6, 0.35, -0.72).normalize(),
      kneePoleL: new THREE.Vector3(0.1, 0.92, 0.36).normalize(),
      kneePoleR: new THREE.Vector3(-0.1, 0.92, 0.36).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: UP.clone(),
      handPalmNormalR: UP.clone(),
    };
    return done(pose, 0.76, true);
  }

  // -------------------------------------------------------------------------
  // 3. CAMEL & GATE POSE (TALL KNEELING)
  // -------------------------------------------------------------------------
  if (kind === 'yoga_camel' || kind === 'yoga_gate_pose') {
    eq.floorMat.visible = true;

    if (kind === 'yoga_gate_pose') {
      const isCounter = subStyle === 'gate_counter' || variant === 1;
      const pose = makeTallKneelingBase(0.02);
      // Extended left leg straight out laterally with foot flat on floor
      pose.footL.set(0.68, 0.024, 0.04);
      pose.footForwardL = new THREE.Vector3(0.85, 0, 0.52).normalize();
      pose.kneePoleL.set(0.45, 0.85, 0.25).normalize();
      if (isCounter) {
        // Counter-side reach into full kneeling Modified Side Plank: bottom right palm flat under shoulder, top left arm long over ear
        const arc = d;
        pose.footL.set(0.74, 0.024, 0.04);
        pose.footR.set(-0.14, 0.095, -0.36);
        pose.kneePoleR.set(-0.08, -0.94, 0.32).normalize();
        const pelX = -0.12 * arc;
        const pelY = THREE.MathUtils.lerp(0.55, 0.565, arc);
        pose.pelvis.set(pelX, pelY, 0.02);
        const tiltRad = arc * 0.94; // leans cleanly into ~36-deg side-plank diagonal while right knee rests ON TOP of mat
        pose.ribcage.set(pelX - Math.sin(tiltRad) * 0.44, pelY + Math.cos(tiltRad) * 0.44, 0.02);
        pose.head.set(pelX - Math.sin(tiltRad) * 0.64, pelY + Math.cos(tiltRad) * 0.64, 0.02);
        const rightHint = new THREE.Vector3(-Math.cos(tiltRad), -Math.sin(tiltRad), 0).normalize();
        const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
          pose.pelvis,
          pose.ribcage,
          rightHint,
        );
        pose.torsoForward = torsoForward;
        pose.torsoRight = torsoRight;
        pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.015);
        // Bottom right palm plants flat on mat directly beneath right shoulder
        pose.handR.set(
          THREE.MathUtils.lerp(-0.28, -0.52, arc),
          THREE.MathUtils.lerp(0.62, 0.036, arc),
          0.04,
        );
        pose.elbowPoleR.set(-0.25, 0.15, -0.95).normalize();
        pose.handPostureR = 'flat';
        pose.handPalmNormalR = UP.clone();
        pose.handForwardR = new THREE.Vector3(-0.7, 0, 0.71).normalize();
        // Top left arm sweeps long over the ear with clear head clearance
        pose.handL.set(
          THREE.MathUtils.lerp(0.28, pose.head.x - 0.32, arc),
          THREE.MathUtils.lerp(0.64, pose.head.y + 0.34 + br, arc),
          0.1,
        );
        pose.elbowPoleL.set(0.35, 0.78, 0.52).normalize();
      } else {
        // Parighasana: side bend over extended left leg, right arm arcing overhead
        const bend = 0.24 * d;
        pose.ribcage.set(bend, pose.pelvis.y + 0.42 - bend * 0.2, 0.02);
        pose.head.set(bend * 1.45, pose.pelvis.y + 0.6 - bend * 0.32, 0.02);
        pose.handL.set(0.46 + bend * 0.4, 0.42, 0.06);
        pose.handR.set(bend * 1.35 - 0.06, pose.head.y + 0.3 + br, 0.08);
        pose.elbowPoleR.set(-0.55, 0.55, 0.62).normalize();
      }
      return done(pose, 0.68);
    }

    // Camel (Ustrasana), Half Camel, Seiza Lean-Back, Saddle Block Recline, Kapotasana Wall Walk
    const isHalfCamel = subStyle === 'half_camel';
    const isWall = subStyle === 'wall_backbend';
    const isSeiza = subStyle === 'seiza_lean';
    const isSaddle = subStyle === 'saddle_recline';

    if (isSaddle) {
      // Yin Saddle Thoracic-Block Recline: seated between heels, reclined back over cork block
      const pelvis = new THREE.Vector3(0, 0.21, 0.14);
      const ribcage = new THREE.Vector3(0, 0.31, -0.28);
      const head = new THREE.Vector3(0, 0.27, -0.48);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage);
      if (useYogaBlock) {
        placeYogaBlock(eq, 'yogaBlock', 0, 0.024, -0.26, false);
      }
      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.045),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.42, 0.08, -0.14),
        handR: new THREE.Vector3(-0.42, 0.08, -0.14),
        footL: new THREE.Vector3(0.32, 0.1, -0.16),
        footR: new THREE.Vector3(-0.32, 0.1, -0.16),
        elbowPoleL: new THREE.Vector3(0.85, 0.15, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.15, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0.24, 0.24, 0.94).normalize(),
        kneePoleR: new THREE.Vector3(-0.24, 0.24, 0.94).normalize(),
      };
      return done(pose, 0.62, true);
    }

    if (isWall) placeWallFace(eq, 'behind', -0.6);
    const leanBack = isSeiza ? -0.18 * d : -0.34 * d;
    const pose = makeTallKneelingBase(leanBack);
    if (isSeiza) {
      pose.pelvis.y = 0.26;
      pose.ribcage.set(0, 0.26 + 0.44 * Math.cos(leanBack), 0.44 * Math.sin(leanBack));
      pose.head.set(0, 0.26 + 0.64 * Math.cos(leanBack), 0.64 * Math.sin(leanBack));
      pose.footL.set(0.26, 0.1, -0.34);
      pose.footR.set(-0.26, 0.1, -0.34);
      pose.kneePoleL.set(0.22, 0.28, 0.93).normalize();
      pose.kneePoleR.set(-0.22, 0.28, 0.93).normalize();
      pose.handL.set(0.24, 0.042, -0.32);
      pose.handR.set(-0.24, 0.042, -0.32);
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = UP.clone();
      pose.handPalmNormalR = UP.clone();
      return done(pose, 0.6);
    }

    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.065 * d);
    pose.headForward = new THREE.Vector3(0, 0.38 * d, 0.92).normalize();
    if (isHalfCamel) {
      // Right hand reaches back to right heel; left arm sweeps high skyward
      pose.handR.set(-0.17, 0.26, -0.38);
      pose.handL.set(0.16, pose.head.y + 0.34 + br, pose.head.z - 0.06);
      pose.elbowPoleR.set(-0.55, 0.2, -0.8).normalize();
      pose.elbowPoleL.set(0.55, 0.2, 0.8).normalize();
    } else if (isWall) {
      // Kapotasana wall walk: hands reach overhead back onto the rear wall
      pose.handL.set(0.22, pose.head.y + 0.22, -0.54);
      pose.handR.set(-0.22, pose.head.y + 0.22, -0.54);
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = FWD_Z.clone();
      pose.handPalmNormalR = FWD_Z.clone();
    } else {
      // Full Camel: both hands reach back to clasp heels cleanly
      pose.handL.set(0.18, 0.25, -0.38);
      pose.handR.set(-0.18, 0.25, -0.38);
      pose.elbowPoleL.set(0.55, 0.2, -0.8).normalize();
      pose.elbowPoleR.set(-0.55, 0.2, -0.8).normalize();
    }
    return done(pose, 0.74);
  }

  // -------------------------------------------------------------------------
  // 4. BOW, LOCUST, SPHINX / SEAL / UPWARD-FACING DOG (PRONE BACKBENDS)
  // -------------------------------------------------------------------------
  if (kind === 'yoga_bow' || kind === 'yoga_locust' || kind === 'yoga_updog_sphinx') {
    eq.floorMat.visible = true;

    if (kind === 'yoga_updog_sphinx') {
      const isUpdog = subStyle === 'updog';
      const isSeal = subStyle === 'seal' || (subStyle === 'default' && variant === 1);
      const lift = isUpdog ? 0.34 : isSeal ? 0.36 : 0.22;
      const pelY = isUpdog ? 0.28 : 0.235;
      const pelvis = new THREE.Vector3(0, pelY, -0.1);
      const ribcage = new THREE.Vector3(0, pelY + lift, 0.3);
      const head = new THREE.Vector3(0, ribcage.y + 0.19, 0.38);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage);

      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.055),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        // Sphinx: forearms grounded flat ahead; Seal/Updog: palms planted under/ahead of shoulders
        handL: isUpdog
          ? new THREE.Vector3(0.22, 0.036, 0.26)
          : isSeal
            ? new THREE.Vector3(0.32, 0.036, 0.44)
            : new THREE.Vector3(0.18, 0.036, 0.62),
        handR: isUpdog
          ? new THREE.Vector3(-0.22, 0.036, 0.26)
          : isSeal
            ? new THREE.Vector3(-0.32, 0.036, 0.44)
            : new THREE.Vector3(-0.18, 0.036, 0.62),
        footL: new THREE.Vector3(0.14, 0.19, -0.92),
        footR: new THREE.Vector3(-0.14, 0.19, -0.92),
        elbowPoleL:
          isUpdog || isSeal
            ? new THREE.Vector3(0.35, 0.15, -0.92).normalize()
            : new THREE.Vector3(0.15, -0.92, -0.35).normalize(),
        elbowPoleR:
          isUpdog || isSeal
            ? new THREE.Vector3(-0.35, 0.15, -0.92).normalize()
            : new THREE.Vector3(-0.15, -0.92, -0.35).normalize(),
        // Prone straight legs rest cleanly ON TOP of mat
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        footForwardL: new THREE.Vector3(0, -0.5, -0.86).normalize(),
        footForwardR: new THREE.Vector3(0, -0.5, -0.86).normalize(),
        headForward: new THREE.Vector3(0, 0.12, 0.99).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
        handForwardL: FWD_Z.clone(),
        handForwardR: FWD_Z.clone(),
      };
      return done(pose, 0.68);
    }

    if (kind === 'yoga_bow') {
      const isHalfBow = subStyle === 'half_bow';
      const isFrog = subStyle === 'frog_press';
      const isSideBow = subStyle === 'side_bow';

      if (isSideBow) {
        // Ashtanga Parsva Dhanurasana: Bow shape rolled 90° onto outer right shoulder & hip (side-lying Bow)
        const kick = 0.05 * d;
        const pelvis = new THREE.Vector3(0.02, 0.255, -0.06);
        const ribcage = new THREE.Vector3(0.14 + kick, 0.275, 0.34);
        const head = new THREE.Vector3(0.12 + kick * 0.6, 0.295, 0.52);
        const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
          pelvis,
          ribcage,
          new THREE.Vector3(0, -1, 0),
        );
        const pose: RigPose = {
          pelvis,
          spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.065),
          ribcage,
          head,
          torsoForward,
          torsoRight,
          handL: new THREE.Vector3(-0.22 - kick, 0.405, -0.24),
          handR: new THREE.Vector3(-0.22 - kick, 0.195, -0.24),
          footL: new THREE.Vector3(-0.28 - kick, 0.415, -0.34),
          footR: new THREE.Vector3(-0.28 - kick, 0.175, -0.34),
          elbowPoleL: new THREE.Vector3(-0.48, 0.68, 0.55).normalize(),
          elbowPoleR: new THREE.Vector3(-0.48, -0.68, 0.55).normalize(),
          kneePoleL: new THREE.Vector3(0.55, 0.24, -0.8).normalize(),
          kneePoleR: new THREE.Vector3(0.55, -0.14, -0.82).normalize(),
          headForward: new THREE.Vector3(0.88, 0.1, 0.46).normalize(),
        };
        return done(pose, 0.8);
      }

      const arch = 0.22 + 0.14 * d;
      const pelvis = new THREE.Vector3(0, 0.245, -0.06);
      const ribcage = new THREE.Vector3(0, 0.3 + arch, 0.34);
      const head = new THREE.Vector3(0, 0.44 + arch * 1.15, 0.46);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage);

      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.065),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: isHalfBow
          ? new THREE.Vector3(0.18, 0.036, 0.64)
          : new THREE.Vector3(0.19, isFrog ? 0.52 : 0.58 + arch * 0.25, -0.34),
        handR: new THREE.Vector3(-0.19, isFrog ? 0.52 : 0.58 + arch * 0.25, -0.34),
        footL: isHalfBow
          ? new THREE.Vector3(0.14, 0.195, -0.88)
          : new THREE.Vector3(0.17, isFrog ? 0.54 : 0.62 + arch * 0.25, -0.46),
        footR: new THREE.Vector3(-0.17, isFrog ? 0.54 : 0.62 + arch * 0.25, -0.46),
        elbowPoleL: isHalfBow
          ? new THREE.Vector3(0.2, -0.92, -0.34).normalize()
          : new THREE.Vector3(0.42, 0.58, -0.7).normalize(),
        elbowPoleR: new THREE.Vector3(-0.42, 0.58, -0.7).normalize(),
        kneePoleL: new THREE.Vector3(
          0.12,
          isFrog ? -0.32 : -0.58,
          isFrog ? -0.94 : -0.81,
        ).normalize(),
        kneePoleR: new THREE.Vector3(
          -0.12,
          isFrog ? -0.32 : -0.58,
          isFrog ? -0.94 : -0.81,
        ).normalize(),
        headForward: new THREE.Vector3(0, 0.18, 0.98).normalize(),
      };
      return done(pose, 0.78);
    }

    // Locust Pose (Salabhasana A / B / C / Chaturanga Palms / Prone Single-Leg PT)
    const isClasped = subStyle === 'clasped_locust' || variant === 1;
    const isSuperman = subStyle === 'superman_locust' || variant === 2;
    const isChaturanga = subStyle === 'chaturanga_locust';
    const isSingleLeg = subStyle === 'single_leg_prone';
    const lift = isSingleLeg ? 0.06 : 0.22 * d;
    const pelvis = new THREE.Vector3(0, 0.21, -0.06);
    const ribcage = new THREE.Vector3(0, 0.24 + lift, 0.36);
    const head = new THREE.Vector3(0, 0.32 + lift * 1.25, 0.54);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage);

    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.045 * d),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: isSuperman
        ? new THREE.Vector3(0.22, 0.29 + lift * 1.15, 0.86)
        : isClasped
          ? new THREE.Vector3(0.08, 0.31 + lift * 0.9, -0.18)
          : isChaturanga
            ? new THREE.Vector3(0.24, 0.036, 0.28)
            : new THREE.Vector3(0.28, 0.27 + lift * 0.7, -0.2),
      handR: isSuperman
        ? new THREE.Vector3(-0.22, 0.29 + lift * 1.15, 0.86)
        : isClasped
          ? new THREE.Vector3(-0.08, 0.31 + lift * 0.9, -0.18)
          : isChaturanga
            ? new THREE.Vector3(-0.24, 0.036, 0.28)
            : new THREE.Vector3(-0.28, 0.27 + lift * 0.7, -0.2),
      footL: new THREE.Vector3(0.14, 0.16 + (isSingleLeg ? 0.2 * d : 0.22 * d), -0.88),
      footR: new THREE.Vector3(-0.14, 0.16 + (isSingleLeg ? 0 : 0.22 * d), -0.88),
      elbowPoleL: new THREE.Vector3(0.55, 0.52, -0.65).normalize(),
      elbowPoleR: new THREE.Vector3(-0.55, 0.52, -0.65).normalize(),
      kneePoleL: new THREE.Vector3(0, -1, 0),
      kneePoleR: new THREE.Vector3(0, -1, 0),
      footForwardL: new THREE.Vector3(0, -0.45, -0.89).normalize(),
      footForwardR: new THREE.Vector3(0, -0.45, -0.89).normalize(),
      headForward: new THREE.Vector3(0, -0.45, 0.89).normalize(),
    };
    return done(pose, 0.72 + wave * 0.2);
  }

  // -------------------------------------------------------------------------
  // 5. CROW / CRANE / LOLASANA & DOLPHIN
  // -------------------------------------------------------------------------
  if (kind === 'yoga_crow' || kind === 'yoga_dolphin') {
    eq.floorMat.visible = true;

    if (kind === 'yoga_crow') {
      const isCrane = subStyle === 'crane' || variant === 1;
      const isSideCrow = subStyle === 'side_crow' || variant === 2;
      const isLolasana = subStyle === 'lolasana' || subStyle === 'staff_press';

      if (isLolasana) {
        // Seated Pendant / Scale / Staff Press lift on palms or dual cork blocks
        const lift = 0.07 + 0.05 * wave;
        const pelvis = new THREE.Vector3(0, 0.24 + lift, -0.06);
        const ribcage = new THREE.Vector3(0, 0.64 + lift, 0.02);
        const head = new THREE.Vector3(0, 0.82 + lift, 0.08);
        const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage);
        const handY = useYogaBlock ? 0.165 : 0.036;
        if (useYogaBlock) {
          placeYogaBlock(eq, 'yogaBlock', 0.26, 0.024, 0.04, false);
          placeYogaBlock(eq, 'yogaBlockR', -0.26, 0.024, 0.04, false);
        }
        const isStaffPress = subStyle === 'staff_press';
        const pose: RigPose = {
          pelvis,
          spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.03),
          ribcage,
          head,
          torsoForward,
          torsoRight,
          handL: new THREE.Vector3(0.32, handY, 0.04),
          handR: new THREE.Vector3(-0.32, handY, 0.04),
          footL: isStaffPress
            ? new THREE.Vector3(0.14, 0.14 + lift * 0.5, 0.74)
            : new THREE.Vector3(0.08, 0.16 + lift, 0.24),
          footR: isStaffPress
            ? new THREE.Vector3(-0.14, 0.14 + lift * 0.5, 0.74)
            : new THREE.Vector3(-0.08, 0.16 + lift, 0.24),
          elbowPoleL: new THREE.Vector3(0.42, 0.15, -0.89).normalize(),
          elbowPoleR: new THREE.Vector3(-0.42, 0.15, -0.89).normalize(),
          kneePoleL: new THREE.Vector3(0.16, 0.88, 0.44).normalize(),
          kneePoleR: new THREE.Vector3(-0.16, 0.88, 0.44).normalize(),
          handPostureL: 'flat',
          handPostureR: 'flat',
          handPalmNormalL: UP.clone(),
          handPalmNormalR: UP.clone(),
        };
        return done(pose, 0.86, true);
      }

      // Kakasana (Crow) / Bakasana (Crane) / Parsva Bakasana (Side Crow)
      const lean = 0.04 * wave;
      const armHeight = isCrane ? 0.56 : 0.44;
      const pelvis = new THREE.Vector3(0, armHeight + 0.14, -0.1 + lean);
      const ribcage = new THREE.Vector3(0, armHeight + 0.02, 0.28 + lean);
      const head = new THREE.Vector3(0, armHeight - 0.02, 0.48 + lean);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pelvis,
        ribcage,
        RIGHT_NEG_X,
        isSideCrow ? 0.55 : 0,
      );
      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.045),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.21, 0.036, 0.24),
        handR: new THREE.Vector3(-0.21, 0.036, 0.24),
        // Knees tucked cleanly behind upper arms with heels drawn tightly toward glutes
        footL: isSideCrow
          ? new THREE.Vector3(-0.24, 0.44, -0.34)
          : new THREE.Vector3(0.14, 0.38, -0.18 + lean),
        footR: isSideCrow
          ? new THREE.Vector3(-0.36, 0.38, -0.42)
          : new THREE.Vector3(-0.14, 0.38, -0.18 + lean),
        elbowPoleL: new THREE.Vector3(0.35, 0.25, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, 0.25, -0.9).normalize(),
        kneePoleL: isSideCrow
          ? new THREE.Vector3(-0.82, -0.38, -0.42).normalize()
          : new THREE.Vector3(0.45, -0.28, 0.85).normalize(),
        kneePoleR: isSideCrow
          ? new THREE.Vector3(-0.84, -0.44, -0.32).normalize()
          : new THREE.Vector3(-0.45, -0.28, 0.85).normalize(),
        headForward: new THREE.Vector3(0, -0.45, 0.89).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
        handForwardL: FWD_Z.clone(),
        handForwardR: FWD_Z.clone(),
      };
      return done(pose, 0.9);
    }

    // Dolphin Pose (Ardha Pincha Mayurasana) & Dolphin Push-Up / Puppy Press Float
    const isPushup = subStyle === 'dolphin_pushup' || variant === 1;
    const isPuppyFloat = subStyle === 'puppy_float';
    const rock = isPushup ? d * 0.28 : isPuppyFloat ? d * 0.14 : sin * 0.04;

    const pelvis = new THREE.Vector3(
      0,
      isPushup ? THREE.MathUtils.lerp(0.84, 0.56, d) : 0.84 + (isPuppyFloat ? 0.08 * d : 0),
      -0.12 + rock,
    );
    const ribcage = new THREE.Vector3(0, 0.44 - (isPushup ? 0.06 * d : 0), 0.22 + rock);
    const head = new THREE.Vector3(0, 0.32 - (isPushup ? 0.06 * d : 0), 0.38 + rock);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage);

    if (useYogaBlock && isPuppyFloat) {
      placeYogaBlock(eq, 'yogaBlock', 0.16, 0.024, -0.54, false);
      placeYogaBlock(eq, 'yogaBlockR', -0.16, 0.024, -0.54, false);
    }

    const footY = isPuppyFloat ? 0.165 + 0.12 * d : 0.024;
    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward,
      torsoRight,
      // Forearms grounded on mat: hands forward at z=0.58, elbowPole pointing DOWN so elbows rest on mat!
      handL: new THREE.Vector3(0.17, 0.036, 0.58),
      handR: new THREE.Vector3(-0.17, 0.036, 0.58),
      footL: new THREE.Vector3(0.16, footY, -0.54 + (isPuppyFloat ? 0.1 * d : 0)),
      footR: new THREE.Vector3(-0.16, footY, -0.54 + (isPuppyFloat ? 0.1 * d : 0)),
      elbowPoleL: new THREE.Vector3(0.24, -0.92, -0.32).normalize(),
      elbowPoleR: new THREE.Vector3(-0.24, -0.92, -0.32).normalize(),
      kneePoleL: new THREE.Vector3(0.05, 0.25, 0.97).normalize(),
      kneePoleR: new THREE.Vector3(-0.05, 0.25, 0.97).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: UP.clone(),
      handPalmNormalR: UP.clone(),
      handForwardL: FWD_Z.clone(),
      handForwardR: FWD_Z.clone(),
    };
    return done(pose, 0.76 + wave * 0.16, true);
  }

  // -------------------------------------------------------------------------
  // 6. SHOULDERSTAND, PLOW, PILATES ROLL-OVER / JACKKNIFE / CONTROL BALANCE
  // -------------------------------------------------------------------------
  if (kind === 'yoga_plow_shoulderstand') {
    eq.floorMat.visible = true;
    const isPlow =
      subStyle === 'plow' ||
      subStyle === 'wide_plow' ||
      subStyle === 'ear_pressure' ||
      (subStyle === 'default' && variant === 1);
    const isWide = subStyle === 'wide_plow' || subStyle === 'roll_over_straddle';
    const isEar = subStyle === 'ear_pressure';
    const isInvertedLotus = subStyle === 'inverted_lotus';
    const isPindasana = subStyle === 'pindasana_fold';
    const isRoll = subStyle === 'roll_over' || subStyle === 'roll_over_straddle';
    const isJack = subStyle === 'jackknife';
    const isControl = subStyle === 'control_balance';

    const inv = isRoll || isJack ? d : 0.92 + 0.08 * d;
    const pelvis = new THREE.Vector3(
      0,
      THREE.MathUtils.lerp(0.18, isPlow || isPindasana ? 0.58 : 0.64, inv),
      THREE.MathUtils.lerp(0.08, isPlow || isPindasana ? -0.31 : -0.22, inv),
    );
    const ribcage = new THREE.Vector3(0, 0.21, -0.36);
    const head = new THREE.Vector3(0, 0.19, -0.56);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage);

    const spreadX = isWide ? 0.44 : 0.12;
    let footL: THREE.Vector3;
    let footR: THREE.Vector3;
    let kneePoleL = new THREE.Vector3(isWide || isEar ? 0.55 : 0.12, 0.3, 0.85).normalize();
    let kneePoleR = new THREE.Vector3(isWide || isEar ? -0.55 : -0.12, 0.3, 0.85).normalize();

    if (isControl) {
      // Control Balance: hips stay poised high while legs scissor cleanly overhead & skyward
      const sw = sin;
      footL = new THREE.Vector3(
        0.13,
        THREE.MathUtils.lerp(0.32, 1.38, 0.5 + 0.5 * sw),
        THREE.MathUtils.lerp(-0.88, -0.2, 0.5 + 0.5 * sw),
      );
      footR = new THREE.Vector3(
        -0.13,
        THREE.MathUtils.lerp(0.32, 1.38, 0.5 - 0.5 * sw),
        THREE.MathUtils.lerp(-0.88, -0.2, 0.5 - 0.5 * sw),
      );
      kneePoleL = new THREE.Vector3(0.14, 0.55, 0.82).normalize();
      kneePoleR = new THREE.Vector3(-0.14, 0.55, 0.82).normalize();
    } else if (isInvertedLotus) {
      // Ashtanga Urdhva Padmasana: knees bent wide & ankles/shins crossed compactly overhead in shoulderstand
      footL = new THREE.Vector3(-0.08, 0.92, -0.18);
      footR = new THREE.Vector3(0.08, 0.9, -0.22);
      kneePoleL = new THREE.Vector3(0.84, 0.44, 0.32).normalize();
      kneePoleR = new THREE.Vector3(-0.84, 0.44, 0.32).normalize();
    } else if (isPindasana) {
      // Ashtanga Pindasana: crossed lotus knees folded compactly down toward forehead/brow
      footL = new THREE.Vector3(-0.08, 0.59, -0.56);
      footR = new THREE.Vector3(0.08, 0.51, -0.64);
      kneePoleL = new THREE.Vector3(0.58, -0.32, -0.75).normalize();
      kneePoleR = new THREE.Vector3(-0.58, -0.32, -0.75).normalize();
    } else if (isEar) {
      // Karnapidasana: knees folded softly framing temples
      footL = new THREE.Vector3(0.2, 0.14, -0.88);
      footR = new THREE.Vector3(-0.2, 0.14, -0.88);
      kneePoleL = new THREE.Vector3(0.55, -0.28, -0.78).normalize();
      kneePoleR = new THREE.Vector3(-0.55, -0.28, -0.78).normalize();
    } else if (isPlow) {
      // Halasana & Supta Konasana: hinge hips further overhead so toes reach down to floor behind head
      const ang = THREE.MathUtils.lerp(0.65, Math.PI + 0.72, inv);
      const legR = isWide ? 0.68 : 0.76;
      footL = new THREE.Vector3(
        spreadX,
        Math.max(0.085, pelvis.y + Math.sin(ang) * legR),
        pelvis.z + Math.cos(ang) * legR,
      );
      footR = new THREE.Vector3(
        -spreadX,
        Math.max(0.085, pelvis.y + Math.sin(ang) * legR),
        pelvis.z + Math.cos(ang) * legR,
      );
      kneePoleL = new THREE.Vector3(isWide ? 0.52 : 0.08, 0.72, 0.68).normalize();
      kneePoleR = new THREE.Vector3(isWide ? -0.52 : -0.08, 0.72, 0.68).normalize();
    } else if (isRoll) {
      // Pilates Roll-Over: smooth sweep overhead past horizontal
      const ang = THREE.MathUtils.lerp(0.55, Math.PI + 0.35, inv);
      footL = new THREE.Vector3(
        spreadX,
        Math.max(0.16, pelvis.y + Math.sin(ang) * 0.74),
        pelvis.z + Math.cos(ang) * 0.74,
      );
      footR = new THREE.Vector3(
        -spreadX,
        Math.max(0.16, pelvis.y + Math.sin(ang) * 0.74),
        pelvis.z + Math.cos(ang) * 0.74,
      );
    } else {
      // Salamba Sarvangasana / Jackknife: vertical legs stacked skyward above shoulders
      const legY = THREE.MathUtils.lerp(0.72, 1.4, inv);
      const legZ = THREE.MathUtils.lerp(0.46, -0.22, inv);
      footL = new THREE.Vector3(0.12, legY, legZ);
      footR = new THREE.Vector3(-0.12, legY, legZ);
    }

    const handsOnMat = isRoll || isJack || isEar || (isPlow && !isWide);
    let handL: THREE.Vector3;
    let handR: THREE.Vector3;
    if (subStyle === 'wide_plow') {
      // Supta Konasana: reach both hands back toward the wide feet overhead
      handL = new THREE.Vector3(footL.x - 0.04, Math.max(0.1, footL.y + 0.02), footL.z + 0.04);
      handR = new THREE.Vector3(footR.x + 0.04, Math.max(0.1, footR.y + 0.02), footR.z + 0.04);
    } else if (isPindasana) {
      // Arms wrap around folded legs/knees
      handL = new THREE.Vector3(0.28, 0.44, -0.44);
      handR = new THREE.Vector3(-0.28, 0.44, -0.44);
    } else if (isControl) {
      // Frame hips laterally with elbows angled outward/forward clear of scissoring legs
      handL = new THREE.Vector3(0.28, Math.max(0.42, pelvis.y - 0.14), pelvis.z + 0.04);
      handR = new THREE.Vector3(-0.28, Math.max(0.42, pelvis.y - 0.14), pelvis.z + 0.04);
    } else if (handsOnMat) {
      handL = new THREE.Vector3(0.22, 0.048, 0.14);
      handR = new THREE.Vector3(-0.22, 0.048, 0.14);
    } else {
      handL = new THREE.Vector3(0.22, Math.max(0.34, pelvis.y - 0.1), pelvis.z - 0.04);
      handR = new THREE.Vector3(-0.22, Math.max(0.34, pelvis.y - 0.1), pelvis.z - 0.04);
    }

    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.02),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL,
      handR,
      footL,
      footR,
      elbowPoleL: (isControl
        ? new THREE.Vector3(0.86, -0.22, 0.46)
        : new THREE.Vector3(0.68, 0.12, -0.72)
      ).normalize(),
      elbowPoleR: (isControl
        ? new THREE.Vector3(-0.86, -0.22, 0.46)
        : new THREE.Vector3(-0.68, 0.12, -0.72)
      ).normalize(),
      kneePoleL,
      kneePoleR,
    };
    return done(pose, 0.78);
  }

  // -------------------------------------------------------------------------
  // 7. SEATED YOGA ASANAS & FORWARD FOLDS
  // -------------------------------------------------------------------------
  if (
    kind === 'yoga_seated_fold' ||
    kind === 'yoga_seated_asana' ||
    kind === 'yoga_janu_sirsasana'
  ) {
    eq.floorMat.visible = true;
    const onBlock = prop === 'block_seat';
    const seatY = onBlock ? 0.26 : 0.16;

    if (kind === 'yoga_seated_asana') {
      const isStaff = subStyle === 'staff';
      const isHero = subStyle === 'hero';
      const isCowFace = subStyle === 'cow_face' || variant === 1;
      const isGraham = subStyle === 'graham_curl';

      const lean = isGraham ? 0.12 - 0.28 * d : 0.02;
      const pose = makeSeatedBase(seatY, -0.06, lean, 0.56, 0.34);
      if (isGraham) {
        pose.spineMid = computeCurvedSpineMid(
          pose.pelvis,
          pose.ribcage,
          pose.torsoForward,
          -0.065 * d,
        );
      }

      if (isStaff) {
        // Dandasana: both legs straight forward, feet flexed, palms pressed beside hips
        pose.footL.set(0.13, 0.08, 0.76);
        pose.footR.set(-0.13, 0.08, 0.76);
        pose.footForwardL = new THREE.Vector3(0, 0.92, 0.38).normalize();
        pose.footForwardR = new THREE.Vector3(0, 0.92, 0.38).normalize();
        pose.kneePoleL.set(0.06, 0.98, 0.18).normalize();
        pose.kneePoleR.set(-0.06, 0.98, 0.18).normalize();
        pose.handL.set(0.24, 0.04, -0.04);
        pose.handR.set(-0.24, 0.04, -0.04);
        pose.handPostureL = 'flat';
        pose.handPostureR = 'flat';
        pose.handPalmNormalL = UP.clone();
        pose.handPalmNormalR = UP.clone();
      } else if (isHero) {
        // Virasana / Seiza: knees together forward, feet tucked beside hips on mat
        pose.pelvis.y = 0.24;
        pose.ribcage.y = 0.68;
        pose.head.y = 0.88;
        pose.footL.set(0.28, 0.1, -0.34);
        pose.footR.set(-0.28, 0.1, -0.34);
        pose.kneePoleL.set(0.22, 0.26, 0.94).normalize();
        pose.kneePoleR.set(-0.22, 0.26, 0.94).normalize();
        pose.handL.set(0.2, 0.36 + br, 0.22);
        pose.handR.set(-0.2, 0.36 + br, 0.22);
      } else if (isCowFace) {
        // Gomukhasana: stacked knees + authentic behind-back double-arm bind (left high, right low)
        pose.footL.set(-0.28, 0.24, 0.24);
        pose.footR.set(0.28, 0.08, 0.28);
        pose.kneePoleL.set(0.06, 0.82, 0.57).normalize();
        pose.kneePoleR.set(-0.08, 0.24, 0.97).normalize();
        pose.handL.set(0.05, pose.ribcage.y + 0.04, pose.ribcage.z - 0.15);
        pose.handR.set(-0.05, pose.ribcage.y - 0.1, pose.ribcage.z - 0.15);
        pose.elbowPoleL.set(0.28, 0.94, -0.2).normalize();
        pose.elbowPoleR.set(-0.62, -0.72, -0.32).normalize();
      } else {
        // Sukhasana (Easy Pose) / Shoelace / Somatic seated scan — knees relaxed low toward mat
        pose.footL.set(0.28, 0.08, 0.36);
        pose.footR.set(-0.28, 0.08, 0.36);
        pose.kneePoleL.set(0.86, 0.14, 0.49).normalize();
        pose.kneePoleR.set(-0.86, 0.14, 0.49).normalize();
        pose.handL.set(0.34, pose.pelvis.y + 0.32 + br, 0.32);
        pose.handR.set(-0.34, pose.pelvis.y + 0.32 + br, 0.32);
        pose.elbowPoleL.set(0.86, -0.22, -0.46).normalize();
        pose.elbowPoleR.set(-0.86, -0.22, -0.46).normalize();
      }
      return done(pose, 0.62, onBlock);
    }

    // Seated Forward Fold (Paschimottanasana, Caterpillar, Janu Sirsasana, Revolved Head-to-Knee, Chair Lumbar Unload)
    if (subStyle === 'chair_supported_flexion') {
      // Clinical Stenosis Seated Supported Lumbar Flexion Unload on chair with wide feet & forearms braced on thighs
      eq.floorMat.visible = false;
      showOddPart(eq, 'chair');
      const flex = 0.56 + 0.12 * d;
      const pelvis = new THREE.Vector3(0, 0.64, 0.06);
      const ribcage = new THREE.Vector3(
        0,
        pelvis.y + 0.44 * Math.cos(flex),
        pelvis.z + 0.44 * Math.sin(flex),
      );
      const head = new THREE.Vector3(
        0,
        pelvis.y + 0.64 * Math.cos(flex + 0.12),
        pelvis.z + 0.64 * Math.sin(flex + 0.12),
      );
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage);
      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.045),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        // Wide feet flat on floor; elbows braced squarely on thighs with forearms resting inward
        footL: new THREE.Vector3(0.28, 0.004, 0.48),
        footR: new THREE.Vector3(-0.28, 0.004, 0.48),
        kneePoleL: new THREE.Vector3(0.42, 0.38, 0.82).normalize(),
        kneePoleR: new THREE.Vector3(-0.42, 0.38, 0.82).normalize(),
        handL: new THREE.Vector3(0.08, 0.64, 0.45),
        handR: new THREE.Vector3(-0.08, 0.64, 0.45),
        elbowPoleL: new THREE.Vector3(0.28, -0.92, -0.28).normalize(),
        elbowPoleR: new THREE.Vector3(-0.28, -0.92, -0.28).normalize(),
        headForward: new THREE.Vector3(0, -0.62, 0.78).normalize(),
      };
      return done(pose, 0.45);
    }

    const isRevolved = subStyle === 'revolved' || (kind === 'yoga_janu_sirsasana' && variant === 1);
    const isHalfSaddle = subStyle === 'half_saddle';
    const isBound = subStyle === 'bound_fold';
    const isJanu = kind === 'yoga_janu_sirsasana';
    const lean = isHalfSaddle ? -0.14 * d : isRevolved ? 0.26 * d : 0.58 * d;
    const pose = makeSeatedBase(seatY, -0.14, lean, 0.56, 0.34);

    if (isHalfSaddle) {
      pose.pelvis.y = 0.22;
      pose.ribcage.y += 0.06;
      pose.head.y += 0.06;
      pose.footL.set(0.14, 0.08, 0.68);
      pose.footR.set(-0.28, 0.1, -0.44);
      pose.kneePoleR.set(-0.24, 0.26, 0.94).normalize();
      pose.handL.set(0.26, 0.04, -0.4);
      pose.handR.set(-0.26, 0.04, -0.4);
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = UP.clone();
      pose.handPalmNormalR = UP.clone();
      return done(pose, 0.58);
    }

    if (isJanu) {
      // Extended left leg straight ahead, right knee bent wide with right sole against inner left thigh
      pose.footL.set(0.14, 0.08, 0.68);
      pose.footR.set(-0.08, 0.08, 0.22);
      pose.kneePoleL.set(0.08, 0.96, 0.24).normalize();
      pose.kneePoleR.set(-0.88, 0.24, 0.42).normalize();
    } else {
      pose.footL.set(0.14, 0.08, 0.68);
      pose.footR.set(-0.14, 0.08, 0.68);
      pose.kneePoleL.set(0.08, 0.96, 0.24).normalize();
      pose.kneePoleR.set(-0.08, 0.96, 0.24).normalize();
    }

    if (isRevolved) {
      // Parivrtta Janu Sirsasana: lateral drape toward extended left leg, right arm arcing overhead
      pose.ribcage.x = 0.22 * d;
      pose.head.x = 0.32 * d;
      pose.torsoForward.set(-0.55, 0.12, 0.82).normalize();
      pose.torsoRight.set(-0.82, 0, -0.55).normalize();
      pose.handL.set(0.18, 0.18, 0.56);
      pose.handR.set(0.24 * d, pose.head.y + 0.22 + br, 0.38);
      pose.elbowPoleR.set(-0.35, 0.72, 0.6).normalize();
    } else if (isBound) {
      // Yogamudrasana: hands clasped behind low back bowing forward
      pose.handL.set(0.06, pose.pelvis.y + 0.24, pose.pelvis.z - 0.18);
      pose.handR.set(-0.06, pose.pelvis.y + 0.24, pose.pelvis.z - 0.18);
      pose.elbowPoleL.set(0.65, 0.45, -0.6).normalize();
      pose.elbowPoleR.set(-0.65, 0.45, -0.6).normalize();
    } else {
      pose.handL.set(0.16, Math.max(0.14, 0.32 - 0.14 * d), 0.44 + 0.2 * d);
      pose.handR.set(-0.16, Math.max(0.14, 0.32 - 0.14 * d), 0.44 + 0.2 * d);
      pose.elbowPoleL.set(0.68, -0.32, -0.66).normalize();
      pose.elbowPoleR.set(-0.68, -0.32, -0.66).normalize();
    }
    return done(pose, 0.64, prop === 'block_forehead');
  }

  return null;
}
