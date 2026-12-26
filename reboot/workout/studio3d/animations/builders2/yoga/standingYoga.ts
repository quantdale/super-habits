import * as THREE from 'three';
import {
  aimLeg,
  computeCurvedSpineMid,
  easeInOut,
  makeStandingBase,
  type AnimationFrameOutput,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  clampPoseArms,
  transformPoseWorld,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  FWD_Z,
  UP,
  buildOrthoTorsoFrame,
  mountYogaAuxProps,
  placeWallFace,
  placeYogaBlock,
  type YogaFrameTiming,
} from '@/reboot/workout/studio3d/animations/builders2/yoga/kit';
import type { YogaPilatesSpec } from '@/reboot/workout/studio3d/animations/builders2/yoga/types';

export function evaluateStandingYoga(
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
  // 1. WARRIOR I & CRESCENT LUNGE
  // -------------------------------------------------------------------------
  if (kind === 'yoga_warrior_1' || kind === 'yoga_crescent_lunge') {
    eq.floorMat.visible = true;
    const isCrescent = kind === 'yoga_crescent_lunge';
    const isCactus = subStyle === 'cactus' || variant === 1;
    const isHalfSplit = subStyle === 'half_split_flow';
    const isDragon = subStyle === 'dragon_lunge';
    const isPyramidFlow =
      subStyle === 'pyramid_to_low_lunge' || (subStyle === 'low_lunge' && !isCactus);
    const isLowLunge = subStyle === 'low_lunge' && isCactus;

    if (isDragon) {
      // Yin Fire-Breathing Dragon: low lunge, rear knee resting on mat with tucked rear toes, deep hip sink, hands low framing front foot
      const sink = 0.04 * d;
      const pelY = 0.43 - sink;
      const pelZ = 0.12 + sink;
      const lean = 0.34;
      const pose = makeStandingBase(pelY, lean, 0.14);
      pose.pelvis.set(0, pelY, pelZ);
      pose.ribcage.set(0, pelY + 0.44 * Math.cos(lean), pelZ + 0.44 * Math.sin(lean));
      pose.head.set(0, pelY + 0.64 * Math.cos(lean), pelZ + 0.64 * Math.sin(lean));
      pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.02);
      pose.footL.set(0.16, 0.024, 0.56);
      pose.footForwardL = FWD_Z.clone();
      pose.kneePoleL.set(0.14, 0.28, 0.95).normalize();
      // Rear knee low/resting on mat with tucked toes pressing mat
      pose.footR.set(-0.14, 0.095, -0.58);
      pose.footForwardR = new THREE.Vector3(0, -0.78, 0.62).normalize();
      pose.kneePoleR.set(-0.06, -0.95, 0.3).normalize();
      pose.handL.set(0.28, 0.036, 0.46);
      pose.handR.set(-0.12, 0.036, 0.46);
      pose.elbowPoleL.set(0.45, 0.25, -0.86).normalize();
      pose.elbowPoleR.set(-0.45, 0.25, -0.86).normalize();
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = UP.clone();
      pose.handPalmNormalR = UP.clone();
      pose.handForwardL = FWD_Z.clone();
      pose.handForwardR = FWD_Z.clone();
      return done(pose, 0.66 + 0.12 * d);
    }

    if (isPyramidFlow) {
      // Moon Salutation Pyramid Fold -> soften front knee & lower rear knee -> Low Crescent Lunge -> return
      let lungeP: number;
      let armsUp: number;
      let outPhase: 0 | 1 | 2 | 3;
      if (t < 0.26) {
        // Phase 0: Pyramid forward fold over straight front leg
        lungeP = 0;
        armsUp = 0;
        outPhase = 0;
      } else if (t < 0.54) {
        // Phase 1-2: Soften front knee & lower rear knee gently onto mat
        const u = easeInOut((t - 0.26) / 0.28);
        lungeP = u;
        armsUp = 0;
        outPhase = u < 0.5 ? 1 : 2;
      } else if (t < 0.8) {
        // Phase 3: Low Crescent Lunge with arms sweeping skyward
        const u = easeInOut((t - 0.54) / 0.26);
        lungeP = 1;
        armsUp = u;
        outPhase = 3;
      } else {
        // Smooth return to Pyramid Fold
        const u = easeInOut((t - 0.8) / 0.2);
        lungeP = 1 - u;
        armsUp = 1 - u;
        outPhase = 0;
      }

      const pelY = THREE.MathUtils.lerp(0.81, 0.46, lungeP);
      const pelZ = THREE.MathUtils.lerp(0.02, 0.14, lungeP);
      const lean = THREE.MathUtils.lerp(1.36, -0.07 * armsUp + 0.12 * (1 - armsUp), lungeP);
      const pose = makeStandingBase(pelY, lean, 0.14);
      pose.pelvis.set(0, pelY, pelZ);
      pose.ribcage.set(0, pelY + 0.44 * Math.cos(lean), pelZ + 0.44 * Math.sin(lean));
      pose.head.set(0, pelY + 0.64 * Math.cos(lean), pelZ + 0.64 * Math.sin(lean));
      pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
      pose.spineMid = computeCurvedSpineMid(
        pose.pelvis,
        pose.ribcage,
        pose.torsoForward,
        THREE.MathUtils.lerp(-0.02, 0.035 * armsUp, lungeP),
      );
      pose.footL.set(0.13, 0.024, THREE.MathUtils.lerp(0.42, 0.5, lungeP));
      pose.footForwardL = FWD_Z.clone();
      pose.kneePoleL.set(0.08, 0.25, 0.96).normalize();

      pose.footR.set(
        -0.14,
        THREE.MathUtils.lerp(0.024, 0.085, lungeP),
        THREE.MathUtils.lerp(-0.32, -0.54, lungeP),
      );
      pose.footForwardR = new THREE.Vector3(
        0,
        THREE.MathUtils.lerp(0, -0.5, lungeP),
        THREE.MathUtils.lerp(1, -0.86, lungeP),
      ).normalize();
      pose.kneePoleR
        .set(
          -0.06,
          THREE.MathUtils.lerp(0.14, -0.94, lungeP),
          THREE.MathUtils.lerp(0.98, 0.32, lungeP),
        )
        .normalize();

      const lowHandY = THREE.MathUtils.lerp(0.12, 0.04, lungeP);
      const lowHandZ = THREE.MathUtils.lerp(0.42, 0.36, lungeP);
      const sweepArc = Math.sin(armsUp * Math.PI);
      const handX = THREE.MathUtils.lerp(0.22, 0.18, armsUp) + sweepArc * 0.08;
      const handY = THREE.MathUtils.lerp(lowHandY, pose.head.y + 0.32 + br, armsUp);
      const handZ = THREE.MathUtils.lerp(lowHandZ, pose.head.z - 0.02, armsUp) + sweepArc * 0.22;
      pose.handL.set(handX, handY, handZ);
      pose.handR.set(-handX, handY, handZ);
      const epX = THREE.MathUtils.lerp(0.52, 0.45, armsUp) + sweepArc * 0.25;
      const epY = THREE.MathUtils.lerp(0.18, -0.2, armsUp) - sweepArc * 0.55;
      const epZ = THREE.MathUtils.lerp(-0.84, 0.87, armsUp);
      pose.elbowPoleL.set(epX, epY, epZ).normalize();
      pose.elbowPoleR.set(-epX, epY, epZ).normalize();
      clampPoseArms(pose);
      mountYogaAuxProps(eq, pose, equip, prop, useYogaBlock, useStrap);
      return {
        pose,
        phaseIndex: outPhase,
        contraction01: THREE.MathUtils.clamp(0.55 + 0.3 * Math.max(lungeP, armsUp), 0, 1),
        cycle01,
      };
    }

    if (isHalfSplit) {
      // Smooth rocking flow: Low Lunge (d=0) -> Half-Split Ardha Hanumanasana (d=1)
      const rock = d;
      const pelY = THREE.MathUtils.lerp(0.47, 0.52, rock);
      const pelZ = THREE.MathUtils.lerp(0.18, -0.26, rock);
      const lean = THREE.MathUtils.lerp(0.08, 0.62, rock);
      const pose = makeStandingBase(pelY, lean, 0.14);
      pose.pelvis.set(0, pelY, pelZ);
      pose.ribcage.set(0, pelY + 0.44 * Math.cos(lean), pelZ + 0.44 * Math.sin(lean));
      pose.head.set(0, pelY + 0.64 * Math.cos(lean), pelZ + 0.64 * Math.sin(lean));
      pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.02);
      pose.footL.set(0.12, 0.026, 0.56);
      pose.footForwardL = new THREE.Vector3(0, rock * 0.72, 1 - rock * 0.25).normalize();
      pose.kneePoleL.set(0.08, 0.28, 0.96).normalize();
      pose.footR.set(-0.12, 0.082, -0.64);
      pose.footForwardR = new THREE.Vector3(0, -0.5, -0.86).normalize();
      pose.kneePoleR.set(-0.06, -0.92, 0.38).normalize();
      // Hands rest cleanly on twin tall yoga blocks framing front leg
      const handY = useYogaBlock ? 0.265 : 0.045;
      const handZ = THREE.MathUtils.lerp(0.28, 0.14, rock);
      pose.handL.set(0.28, handY, handZ);
      pose.handR.set(-0.28, handY, handZ);
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = UP.clone();
      pose.handPalmNormalR = UP.clone();
      if (useYogaBlock) {
        placeYogaBlock(eq, 'yogaBlock', 0.28, 0.024, handZ, true);
        placeYogaBlock(eq, 'yogaBlockR', -0.28, 0.024, handZ, true);
      }
      return done(pose, 0.55 + rock * 0.35, true);
    }

    if (isLowLunge) {
      const glide = d;
      const pelY = 0.51 - 0.05 * glide;
      const pelZ = 0.04 + 0.16 * glide;
      const lean = -0.06 * glide;
      const pose = makeStandingBase(pelY, lean, 0.14);
      pose.pelvis.set(0, pelY, pelZ);
      pose.ribcage.set(0, pelY + 0.44 * Math.cos(lean), pelZ + 0.44 * Math.sin(lean));
      pose.head.set(0, pelY + 0.64 * Math.cos(lean), pelZ + 0.64 * Math.sin(lean));
      pose.spineMid = computeCurvedSpineMid(
        pose.pelvis,
        pose.ribcage,
        pose.torsoForward,
        0.025 + 0.025 * glide,
      );
      pose.footL.set(0.13, 0.026, 0.48);
      pose.footR.set(-0.13, 0.082, -0.52);
      pose.footForwardR = new THREE.Vector3(0, -0.45, -0.89).normalize();
      pose.kneePoleR.set(-0.06, -0.94, 0.32).normalize();
      if (isCactus) {
        pose.handL.set(0.36 + 0.06 * glide, pose.ribcage.y + 0.28 + br, pose.ribcage.z - 0.04);
        pose.handR.set(-0.36 - 0.06 * glide, pose.ribcage.y + 0.28 + br, pose.ribcage.z - 0.04);
        pose.elbowPoleL.set(0.88, -0.45, -0.15).normalize();
        pose.elbowPoleR.set(-0.88, -0.45, -0.15).normalize();
      } else {
        pose.handL.set(0.18, pose.head.y + 0.32 + br, pose.head.z - 0.02);
        pose.handR.set(-0.18, pose.head.y + 0.32 + br, pose.head.z - 0.02);
      }
      return done(pose, 0.6 + glide * 0.28);
    }

    const sink = 0.25 * d;
    const arch = isCactus ? -0.07 * d : -0.03 * d;
    const pose = makeStandingBase(0.86 - sink, arch, 0.16);
    pose.spineMid = computeCurvedSpineMid(
      pose.pelvis,
      pose.ribcage,
      pose.torsoForward,
      0.022 + 0.03 * d,
    );
    pose.footL.set(0.14, 0.004, 0.45);
    pose.footForwardL = FWD_Z.clone();
    pose.kneePoleL.set(0.12, 0.16, 0.98).normalize();

    if (isCrescent) {
      // High Crescent Lunge: back heel lifted cleanly off floor on ball of foot
      pose.footR.set(-0.15, 0.044, -0.44);
      pose.footForwardR = new THREE.Vector3(0, -0.46, 0.89).normalize();
      pose.kneePoleR.set(-0.08, -0.22, 0.97).normalize();
    } else {
      // Warrior I: back heel anchored down, toes angled 45° outward
      pose.footR.set(-0.18, 0.004, -0.42);
      pose.footForwardR = new THREE.Vector3(-0.66, 0, 0.75).normalize();
      pose.kneePoleR.set(-0.52, 0.14, 0.84).normalize();
    }

    if (prop === 'block_hands' && useYogaBlock) {
      // Hands framing front leg on tall yoga blocks (Hanuman / split prep)
      pose.handL.set(0.28, 0.265, 0.12);
      pose.handR.set(-0.28, 0.265, 0.12);
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = UP.clone();
      pose.handPalmNormalR = UP.clone();
      placeYogaBlock(eq, 'yogaBlock', 0.28, 0.024, 0.12, true);
      placeYogaBlock(eq, 'yogaBlockR', -0.28, 0.024, 0.12, true);
      return done(pose, 0.65 + wave * 0.2, true);
    }

    if (isCactus) {
      const pull = d;
      pose.handL.set(
        THREE.MathUtils.lerp(0.18, 0.4, pull),
        THREE.MathUtils.lerp(pose.head.y + 0.32, pose.ribcage.y + 0.28, pull) + br,
        pose.ribcage.z + THREE.MathUtils.lerp(0.06, -0.04, pull),
      );
      pose.handR.set(
        THREE.MathUtils.lerp(-0.18, -0.4, pull),
        THREE.MathUtils.lerp(pose.head.y + 0.32, pose.ribcage.y + 0.28, pull) + br,
        pose.ribcage.z + THREE.MathUtils.lerp(0.06, -0.04, pull),
      );
      pose.elbowPoleL.set(0.86, -0.42, -0.28).normalize();
      pose.elbowPoleR.set(-0.86, -0.42, -0.28).normalize();
    } else {
      const halfSpan = prop === 'block_palms' ? 0.13 : 0.18;
      pose.handL.set(halfSpan, pose.head.y + 0.32 + br, pose.head.z + 0.04);
      pose.handR.set(-halfSpan, pose.head.y + 0.32 + br, pose.head.z + 0.04);
      pose.elbowPoleL.set(0.45, -0.2, 0.87).normalize();
      pose.elbowPoleR.set(-0.45, -0.2, 0.87).normalize();
      if (prop === 'block_palms') {
        pose.handPostureL = 'flat';
        pose.handPostureR = 'flat';
        pose.handPalmNormalL = new THREE.Vector3(-1, 0, 0);
        pose.handPalmNormalR = new THREE.Vector3(1, 0, 0);
      }
    }
    return done(pose, 0.66 + wave * 0.2, prop === 'block_palms');
  }

  // -------------------------------------------------------------------------
  // 2. WARRIOR II, REVERSE WARRIOR & CRESCENT OPEN TWIST
  // -------------------------------------------------------------------------
  if (kind === 'yoga_warrior_2') {
    eq.floorMat.visible = true;
    const isReverse = subStyle === 'reverse_warrior' || variant === 1;
    const isOpenTwist = subStyle === 'open_twist';
    const sink = isReverse ? 0.22 : 0.24 * d;
    const pose = makeStandingBase(0.85 - sink, 0.01, 0.16);
    pose.footL.set(0.11, 0.004, 0.48);
    pose.footForwardL = FWD_Z.clone();
    pose.kneePoleL.set(0.16, 0.14, 0.98).normalize();

    if (isOpenTwist) {
      pose.footR.set(-0.15, 0.042, -0.44);
      pose.footForwardR = new THREE.Vector3(0, -0.46, 0.89).normalize();
      const tw = 0.82 * d;
      pose.torsoForward.set(Math.sin(tw), 0, Math.cos(tw)).normalize();
      pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();
      pose.headForward = new THREE.Vector3(Math.sin(tw * 0.85), 0, Math.cos(tw * 0.85)).normalize();
      pose.handL.set(0.24 * Math.cos(tw) + 0.48 * Math.sin(tw), pose.ribcage.y + 0.04, -0.46 * d);
      pose.handR.set(-0.24 * Math.cos(tw) - 0.12 * d, pose.ribcage.y + 0.04, 0.56 * d);
      pose.elbowPoleL.set(0.4, -0.7, -0.58).normalize();
      pose.elbowPoleR.set(-0.4, -0.7, -0.58).normalize();
      return done(pose, 0.65 + d * 0.25);
    }

    // Authentic Warrior II open pelvis & turned-out 90° back foot
    pose.footR.set(-0.13, 0.004, -0.48);
    pose.footForwardR = new THREE.Vector3(-0.96, 0, 0.28).normalize();
    pose.kneePoleR.set(-0.85, 0.14, 0.5).normalize();
    pose.torsoForward.set(0.86, 0, 0.51).normalize();
    pose.torsoRight.set(-0.51, 0, 0.86).normalize();
    pose.pelvisForward = new THREE.Vector3(0.76, 0, 0.65).normalize();
    pose.pelvisRight = new THREE.Vector3(-0.65, 0, 0.76).normalize();
    pose.headForward = new THREE.Vector3(0.08, isReverse ? 0.25 * d : 0, 0.99).normalize();

    if (isReverse) {
      const arc = d;
      pose.ribcage.set(0.04, pose.pelvis.y + 0.44 - 0.03 * arc, -0.14 * arc);
      pose.head.set(0.05, pose.pelvis.y + 0.64 - 0.05 * arc, -0.22 * arc);
      pose.spineMid = computeCurvedSpineMid(
        pose.pelvis,
        pose.ribcage,
        pose.torsoForward,
        0.03 * arc,
      );
      // Front left arm sweeps skyward & slightly back; rear right hand rests softly on rear thigh
      pose.handL.set(
        0.14,
        THREE.MathUtils.lerp(pose.ribcage.y + 0.06, pose.head.y + 0.3, arc) + br,
        THREE.MathUtils.lerp(0.62, -0.14, arc),
      );
      pose.handR.set(
        -0.14,
        THREE.MathUtils.lerp(pose.ribcage.y + 0.04, pose.pelvis.y - 0.18, arc),
        THREE.MathUtils.lerp(-0.62, -0.34, arc),
      );
      pose.elbowPoleL.set(0.55, 0.1, 0.82).normalize();
      pose.elbowPoleR.set(-0.55, -0.5, -0.67).normalize();
    } else {
      // Arms extended long & level along the Z line of the stride
      pose.handL.set(0.12, pose.ribcage.y + 0.04 + br, 0.66);
      pose.handR.set(-0.12, pose.ribcage.y + 0.04 + br, -0.66);
      pose.elbowPoleL.set(0.35, -0.82, 0.45).normalize();
      pose.elbowPoleR.set(-0.35, -0.82, -0.45).normalize();
    }
    return done(pose, 0.68 + wave * 0.2);
  }

  // -------------------------------------------------------------------------
  // 3. EXTENDED SIDE ANGLE, HUMBLE WARRIOR, REVOLVED SIDE ANGLE & BINDS
  // -------------------------------------------------------------------------
  if (kind === 'yoga_side_angle') {
    eq.floorMat.visible = true;
    const isHumble = subStyle === 'humble_warrior';
    const isRevolved = subStyle === 'revolved_lunge';
    const isHalfBind = subStyle === 'half_bind' || (subStyle === 'default' && variant === 1);
    const isFullBind = subStyle === 'full_bind' || variant === 2;

    const sink = 0.24 * d;
    const pose = makeStandingBase(0.84 - sink, 0.18, 0.16);
    pose.footL.set(0.14, 0.004, 0.46);
    pose.footForwardL = FWD_Z.clone();
    pose.kneePoleL.set(0.14, 0.16, 0.98).normalize();
    pose.footR.set(-0.16, 0.004, -0.46);
    pose.footForwardR = new THREE.Vector3(-0.88, 0, 0.47).normalize();
    pose.kneePoleR.set(-0.72, 0.16, 0.67).normalize();

    if (isHumble) {
      // Humble Warrior: bow torso inside front thigh with clasped hands arching overhead
      const bow = 0.35 + 0.85 * d;
      pose.ribcage.set(-0.06 * d, pose.pelvis.y + 0.44 * Math.cos(bow), 0.44 * Math.sin(bow));
      pose.head.set(-0.08 * d, pose.pelvis.y + 0.64 * Math.cos(bow), 0.64 * Math.sin(bow));
      pose.torsoForward.set(0, -Math.sin(bow), Math.cos(bow)).normalize();
      pose.handL.set(0.06, pose.ribcage.y + 0.42, pose.ribcage.z - 0.18);
      pose.handR.set(-0.06, pose.ribcage.y + 0.42, pose.ribcage.z - 0.18);
      pose.elbowPoleL.set(0.45, 0.65, -0.6).normalize();
      pose.elbowPoleR.set(-0.45, 0.65, -0.6).normalize();
      return done(pose, 0.72);
    }

    if (isRevolved) {
      // Revolved Crescent / Side Angle: prayer palms hooked outside front thigh, chest spiraled
      pose.ribcage.set(0.04, pose.pelvis.y + 0.3, 0.3);
      pose.head.set(0.06, pose.pelvis.y + 0.44, 0.44);
      pose.torsoForward.set(0.82, -0.35, 0.45).normalize();
      pose.torsoRight.set(-0.48, 0, 0.88).normalize();
      pose.handL.set(0.18, pose.ribcage.y + 0.04, pose.ribcage.z + 0.24);
      pose.handR.set(0.14, pose.ribcage.y - 0.02, pose.ribcage.z + 0.26);
      pose.elbowPoleL.set(0.75, 0.58, -0.32).normalize();
      pose.elbowPoleR.set(-0.22, -0.62, 0.75).normalize();
      return done(pose, 0.74);
    }

    // Extended Side Angle (Utthita Parsvakonasana) — long diagonal torso over front thigh
    pose.ribcage.set(0.06, pose.pelvis.y + 0.3, 0.32);
    pose.head.set(0.08, pose.pelvis.y + 0.44, 0.47);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pose.pelvis,
      pose.ribcage,
      new THREE.Vector3(-0.35, 0, 0.94).normalize(),
      0.28,
    );
    pose.torsoForward = torsoForward;
    pose.torsoRight = torsoRight;

    if (useYogaBlock) {
      // Bottom hand presses cleanly onto tall cork block outside front ankle
      placeYogaBlock(eq, 'yogaBlock', 0.27, 0.024, 0.44, true);
      pose.handL.set(0.27, 0.265, 0.44);
      pose.handPostureL = 'flat';
      pose.handPalmNormalL = UP.clone();
    } else if (isFullBind) {
      pose.handL.set(0.06, pose.pelvis.y - 0.04, 0.22);
    } else {
      // Forearm/hand propped lightly on front thigh
      pose.handL.set(0.22, 0.48, 0.44);
    }
    pose.elbowPoleL.set(0.65, -0.45, -0.61).normalize();

    if (isHalfBind || isFullBind) {
      // Top right arm wraps cleanly behind low back opening top shoulder
      pose.handR.set(-0.08, pose.pelvis.y + 0.06, 0.06);
      pose.elbowPoleR.set(-0.82, 0.35, -0.45).normalize();
    } else {
      // Top right arm extends in one unbroken diagonal line over the ear
      pose.handR.set(-0.08, pose.head.y + 0.32 + br, pose.head.z + 0.24);
      pose.elbowPoleR.set(-0.52, 0.65, 0.55).normalize();
    }
    return done(pose, 0.72 + wave * 0.16, true);
  }

  // -------------------------------------------------------------------------
  // 4. WARRIOR III, HALF MOON & DANCER
  // -------------------------------------------------------------------------
  if (kind === 'yoga_warrior_3' || kind === 'yoga_half_moon' || kind === 'yoga_dancer') {
    eq.floorMat.visible = true;
    const tilt = d * 0.96;

    if (kind === 'yoga_dancer') {
      // Natarajasana: upright buoyant backbend, standing left leg, right hand clasping elevated right ankle
      const isWallDancer = prop === 'wall_front';
      const lean = 0.2 + 0.28 * tilt;
      const pose = makeStandingBase(0.86, lean, 0.1);
      pose.pelvis.set(0.04, 0.86, -0.04 * tilt);
      pose.ribcage.set(0.04, 0.86 + 0.44 * Math.cos(lean), pose.pelvis.z + 0.44 * Math.sin(lean));
      pose.head.set(0.04, 0.86 + 0.64 * Math.cos(lean), pose.pelvis.z + 0.64 * Math.sin(lean));
      pose.spineMid = computeCurvedSpineMid(
        pose.pelvis,
        pose.ribcage,
        pose.torsoForward,
        0.055 * tilt,
      );
      pose.headForward = new THREE.Vector3(0, 0.16, 0.98).normalize();
      pose.footL.set(0.06, 0.004, 0.02);
      pose.footR.set(-0.14, 0.46 + tilt * 0.58, -0.36 - tilt * 0.32);
      pose.kneePoleR.set(-0.12, -0.78, -0.61).normalize();
      pose.footForwardR = new THREE.Vector3(0, 0.65, -0.76).normalize();
      pose.handL.set(
        0.14,
        isWallDancer ? Math.max(1.48, pose.ribcage.y + 0.26) : pose.ribcage.y + 0.28 + br,
        isWallDancer ? 0.58 : pose.ribcage.z + 0.44,
      );
      pose.handR.set(-0.14, pose.footR.y + 0.04, pose.footR.z + 0.08);
      pose.elbowPoleL.set(0.55, -0.35, 0.75).normalize();
      pose.elbowPoleR.set(-0.62, 0.52, -0.58).normalize();
      if (isWallDancer) {
        pose.handPostureL = 'flat';
        pose.handPalmNormalL = new THREE.Vector3(0, 0, -1);
        pose.handForwardL = UP.clone();
        // Orient mannequin facing the FAR -Z wall so the +X/+Z 3/4 camera is never blocked
        transformPoseWorld(pose, 0, 0, 0, Math.PI);
        placeWallFace(eq, 'behind', pose.handL.z - 0.03);
      }
      return done(pose, 0.76);
    }

    const leanAngle = 0.16 + tilt * 1.24; // Reaches true horizontal T-line at peak
    const pose = makeStandingBase(0.86, leanAngle, 0.1);
    pose.pelvis.set(0.04, 0.86, -0.1 * tilt);
    pose.ribcage.set(
      0.04,
      0.86 + 0.44 * Math.cos(leanAngle),
      pose.pelvis.z + 0.44 * Math.sin(leanAngle),
    );
    pose.head.set(
      0.04,
      0.86 + 0.64 * Math.cos(leanAngle),
      pose.pelvis.z + 0.64 * Math.sin(leanAngle),
    );
    pose.footL.set(0.06, 0.004, 0.02);
    pose.footForwardL = FWD_Z.clone();
    pose.kneePoleL.set(0.08, 0.12, 0.99).normalize();

    // Rear right leg extends cleanly along horizontal line via aimLeg
    const rearPitch = 0.25 + tilt * 1.28;
    const legDir = new THREE.Vector3(-0.04, -Math.cos(rearPitch), -Math.sin(rearPitch)).normalize();
    if (kind === 'yoga_half_moon' && (subStyle === 'sugarcane' || variant === 1)) {
      // Sugarcane: top right knee bends back so top hand catches foot
      pose.footR.set(-0.14, 0.72 + tilt * 0.26, -0.46 - tilt * 0.18);
      pose.kneePoleR.set(-0.55, 0.22, -0.8).normalize();
    } else {
      aimLeg(
        pose,
        'R',
        legDir,
        legDir,
        new THREE.Vector3(kind === 'yoga_half_moon' ? -0.9 : 0, -0.9, -0.2).normalize(),
      );
      if (pose.footR.y < 0.06) pose.footR.y = 0.06;
    }

    if (kind === 'yoga_half_moon') {
      const isRevolved = subStyle === 'revolved' || variant === 2;
      if (prop === 'wall_back') placeWallFace(eq, 'right', -0.34);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pose.pelvis,
        pose.ribcage,
        isRevolved
          ? new THREE.Vector3(0.45, -0.85, 0.2).normalize()
          : new THREE.Vector3(0.15, 0.95, 0.2).normalize(),
      );
      pose.torsoForward = torsoForward;
      pose.torsoRight = torsoRight;

      const blockX = isRevolved ? -0.14 : 0.18;
      const blockZ = pose.ribcage.z + 0.08;
      const handFloorY = useYogaBlock ? 0.265 : 0.045;
      if (useYogaBlock) {
        placeYogaBlock(eq, 'yogaBlock', blockX, 0.024, blockZ, true);
      }

      if (isRevolved) {
        // Revolved Half Moon: right hand plants on block, left arm opens skyward
        pose.handR.set(blockX, handFloorY, blockZ);
        pose.handL.set(0.18, pose.ribcage.y + 0.52 + br, pose.ribcage.z);
        pose.handPostureR = 'flat';
        pose.handPalmNormalR = UP.clone();
      } else {
        // Classic Half Moon or Sugarcane: left hand on block/floor, right arm skyward or catching foot
        pose.handL.set(blockX, handFloorY, blockZ);
        pose.handPostureL = 'flat';
        pose.handPalmNormalL = UP.clone();
        if (subStyle === 'sugarcane' || variant === 1) {
          pose.handR.set(-0.14, pose.footR.y + 0.04, pose.footR.z + 0.08);
          pose.elbowPoleR.set(-0.6, 0.5, -0.6).normalize();
        } else {
          pose.handR.set(-0.12, pose.ribcage.y + 0.52 + br, pose.ribcage.z);
          pose.elbowPoleR.set(-0.45, 0.45, -0.77).normalize();
        }
      }
      return done(pose, 0.78, true);
    }

    // Warrior III (Virabhadrasana III)
    if (prop === 'wall_heel') placeWallFace(eq, 'behind', -0.96);
    pose.torsoForward.set(0, -Math.sin(leanAngle), Math.cos(leanAngle)).normalize();
    pose.headForward = new THREE.Vector3(0, -0.65, 0.76).normalize();
    if (subStyle === 'airplane' || variant === 1) {
      pose.handL.set(0.32, pose.ribcage.y + 0.06, pose.pelvis.z - 0.06);
      pose.handR.set(-0.32, pose.ribcage.y + 0.06, pose.pelvis.z - 0.06);
      pose.elbowPoleL.set(0.6, 0.5, -0.6).normalize();
      pose.elbowPoleR.set(-0.6, 0.5, -0.6).normalize();
    } else {
      pose.handL.set(0.16, pose.ribcage.y + 0.04, pose.ribcage.z + 0.48);
      pose.handR.set(-0.16, pose.ribcage.y + 0.04, pose.ribcage.z + 0.48);
      pose.elbowPoleL.set(0.4, -0.5, 0.76).normalize();
      pose.elbowPoleR.set(-0.4, -0.5, 0.76).normalize();
    }
    return done(pose, 0.76);
  }

  // -------------------------------------------------------------------------
  // 5. TRIANGLE & WIDE-LEGGED FORWARD FOLD
  // -------------------------------------------------------------------------
  if (kind === 'yoga_triangle' || kind === 'yoga_wide_fold') {
    eq.floorMat.visible = true;
    const fold = d;

    if (kind === 'yoga_wide_fold') {
      const isBehind = subStyle === 'hands_behind' || variant === 1;
      const isWaist = subStyle === 'hands_waist';
      const isRagdoll = subStyle === 'ragdoll';
      const isFlatT = subStyle === 'flat_back_t';
      const stance = isRagdoll ? 0.22 : 0.48;
      const pelY = isRagdoll ? 0.76 : 0.84;
      const lean = isFlatT ? 0.08 + fold * 1.38 : 0.28 + fold * 1.48;
      const pose = makeStandingBase(pelY, lean, stance);
      pose.pelvis.z = -0.16 * fold;
      pose.ribcage.set(0, pelY + 0.44 * Math.cos(lean), pose.pelvis.z + 0.44 * Math.sin(lean));
      pose.head.set(0, pelY + 0.64 * Math.cos(lean), pose.pelvis.z + 0.64 * Math.sin(lean));
      pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();

      if (isFlatT) {
        pose.handL.set(0.54 * fold + 0.22 * (1 - fold), pose.ribcage.y + 0.02, pose.ribcage.z);
        pose.handR.set(-0.54 * fold - 0.22 * (1 - fold), pose.ribcage.y + 0.02, pose.ribcage.z);
      } else if (isBehind) {
        // Prasarita C: hands clasped behind back rinsing over shoulders
        pose.handL.set(0.06, pose.ribcage.y + 0.44, pose.ribcage.z - 0.08);
        pose.handR.set(-0.06, pose.ribcage.y + 0.44, pose.ribcage.z - 0.08);
        pose.elbowPoleL.set(0.45, 0.7, -0.55).normalize();
        pose.elbowPoleR.set(-0.45, 0.7, -0.55).normalize();
      } else if (isWaist) {
        pose.handL.set(0.18, pose.pelvis.y + 0.06, pose.pelvis.z + 0.04);
        pose.handR.set(-0.18, pose.pelvis.y + 0.06, pose.pelvis.z + 0.04);
        pose.elbowPoleL.set(0.85, 0.4, -0.34).normalize();
        pose.elbowPoleR.set(-0.85, 0.4, -0.34).normalize();
      } else if (isRagdoll) {
        // Bent-knee Ragdoll holding opposite elbows softly in front of shins
        pose.handL.set(-0.12, Math.max(0.24, pose.head.y - 0.12), pose.head.z + 0.06);
        pose.handR.set(0.12, Math.max(0.24, pose.head.y - 0.12), pose.head.z + 0.06);
        pose.elbowPoleL.set(0.75, -0.5, 0.42).normalize();
        pose.elbowPoleR.set(-0.75, -0.5, 0.42).normalize();
      } else {
        pose.handL.set(0.24, Math.max(0.045, pose.ribcage.y - 0.42), pose.ribcage.z + 0.1);
        pose.handR.set(-0.24, Math.max(0.045, pose.ribcage.y - 0.42), pose.ribcage.z + 0.1);
        pose.handPostureL = 'flat';
        pose.handPostureR = 'flat';
        pose.handPalmNormalL = UP.clone();
        pose.handPalmNormalR = UP.clone();
      }
      return done(pose, 0.55 + fold * 0.35);
    }

    // Triangle Pose (Utthita Trikonasana & Parivrtta Trikonasana)
    const isRevolved = subStyle === 'revolved' || variant === 1;
    if (prop === 'wall_back') placeWallFace(eq, 'behind', -0.34);
    const side = 0.4 * fold;
    const pose = makeStandingBase(0.86, 0.08, 0.45);
    pose.footL.set(0.45, 0.004, 0.04);
    pose.footR.set(-0.45, 0.004, 0.02);
    pose.footForwardL = new THREE.Vector3(0.95, 0, 0.3).normalize();
    pose.footForwardR = new THREE.Vector3(-0.25, 0, 0.97).normalize();
    pose.kneePoleL.set(0.85, 0.12, 0.51).normalize();
    pose.kneePoleR.set(-0.25, 0.12, 0.96).normalize();

    pose.ribcage.set(side, 1.2 - fold * 0.24, 0.04);
    pose.head.set(side * 1.42, 1.32 - fold * 0.32, 0.05);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pose.pelvis,
      pose.ribcage,
      new THREE.Vector3(-0.25, -0.82, 0.5).normalize(),
      isRevolved ? -0.95 * fold : 0.18 * fold,
    );
    pose.torsoForward = torsoForward;
    pose.torsoRight = torsoRight;

    const blockX = isRevolved ? 0.36 : 0.52;
    const blockZ = 0.14;
    if (useYogaBlock) {
      placeYogaBlock(eq, 'yogaBlock', blockX, 0.024, blockZ, true);
    }

    if (isRevolved) {
      // Revolved Triangle: right hand crosses down to inside block, left arm opens skyward
      pose.handR.set(blockX, useYogaBlock ? 0.265 : 0.34, blockZ);
      pose.handL.set(side - 0.04, 1.56 + br, 0.06);
      pose.elbowPoleR.set(-0.3, 0.3, 0.9).normalize();
      pose.elbowPoleL.set(0.55, 0.35, -0.75).normalize();
    } else {
      // Extended Triangle: left hand rests on shin/block, right arm stacks skyward
      pose.handL.set(useYogaBlock ? blockX : side + 0.18, useYogaBlock ? 0.265 : 0.44, blockZ);
      pose.handR.set(side - 0.04, 1.62 + br, 0.06);
      pose.elbowPoleL.set(0.65, -0.4, -0.64).normalize();
      pose.elbowPoleR.set(-0.55, 0.35, -0.75).normalize();
    }
    return done(pose, 0.68, true);
  }

  // -------------------------------------------------------------------------
  // 6. TREE, CHAIR, EAGLE & STANDING BIG-TOE BALANCE
  // -------------------------------------------------------------------------
  if (kind === 'yoga_tree' || kind === 'yoga_chair' || kind === 'yoga_eagle') {
    eq.floorMat.visible = true;

    if (kind === 'yoga_chair') {
      const isRevolved = subStyle === 'revolved' || variant === 1;
      const isChairWarriorFlow = subStyle === 'chair_warrior_flow' || (!spec.isHold && !isRevolved);

      if (isChairWarriorFlow) {
        // Sun Salutation B Chair-to-Warrior I Flow: sink into Utkatasana -> step back into Warrior I -> return
        let chairAmt: number;
        let warriorAmt: number;
        let outPhase: 0 | 1 | 2 | 3;
        if (t < 0.28) {
          chairAmt = easeInOut(t / 0.28);
          warriorAmt = 0;
          outPhase = 0;
        } else if (t < 0.62) {
          const u = easeInOut((t - 0.28) / 0.34);
          chairAmt = 1 - u;
          warriorAmt = u;
          outPhase = u < 0.5 ? 1 : 2;
        } else if (t < 0.8) {
          chairAmt = 0;
          warriorAmt = 1;
          outPhase = 2;
        } else {
          const u = easeInOut((t - 0.8) / 0.2);
          chairAmt = 0;
          warriorAmt = 1 - u;
          outPhase = 3;
        }

        const pelY = 0.86 - 0.3 * chairAmt - 0.22 * warriorAmt;
        const lean = 0.38 * chairAmt - 0.04 * warriorAmt;
        const pose = makeStandingBase(pelY, lean, 0.13);
        pose.spineMid = computeCurvedSpineMid(
          pose.pelvis,
          pose.ribcage,
          pose.torsoForward,
          0.02 + 0.025 * warriorAmt,
        );
        pose.footL.set(0.13 + 0.01 * warriorAmt, 0.004, 0.02 + 0.4 * warriorAmt);
        pose.footForwardL = FWD_Z.clone();
        pose.kneePoleL.set(0.1, 0.16, 0.98).normalize();

        pose.footR.set(-0.13 - 0.05 * warriorAmt, 0.004, 0.02 - 0.44 * warriorAmt);
        pose.footForwardR = new THREE.Vector3(
          -0.64 * warriorAmt,
          0,
          Math.max(0.75, 1 - 0.25 * warriorAmt),
        ).normalize();
        pose.kneePoleR.set(-0.48 * warriorAmt - 0.08 * (1 - warriorAmt), 0.14, 0.88).normalize();

        const armUp = Math.max(chairAmt, warriorAmt);
        pose.handL.set(
          0.18,
          THREE.MathUtils.lerp(1.06, pose.head.y + 0.32 + br, armUp),
          THREE.MathUtils.lerp(0.14, pose.head.z + 0.22 * chairAmt + 0.04 * warriorAmt, armUp),
        );
        pose.handR.set(
          -0.18,
          THREE.MathUtils.lerp(1.06, pose.head.y + 0.32 + br, armUp),
          THREE.MathUtils.lerp(0.14, pose.head.z + 0.22 * chairAmt + 0.04 * warriorAmt, armUp),
        );
        pose.elbowPoleL.set(0.48, -0.22, 0.85).normalize();
        pose.elbowPoleR.set(-0.48, -0.22, 0.85).normalize();
        clampPoseArms(pose);
        mountYogaAuxProps(eq, pose, equip, prop, useYogaBlock, useStrap);
        return {
          pose,
          phaseIndex: outPhase,
          contraction01: THREE.MathUtils.clamp(0.55 + 0.35 * armUp, 0, 1),
          cycle01,
        };
      }

      const drop = 0.32 * d;
      const pose = makeStandingBase(0.86 - drop, 0.22 + drop * 0.55, 0.13);
      pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.02);
      if (isRevolved) {
        const tw = 0.66 * d;
        pose.torsoForward.set(Math.sin(tw), -0.22, Math.cos(tw)).normalize();
        pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();
        pose.handL.set(0.22, pose.ribcage.y + 0.1, 0.36);
        pose.handR.set(0.1, pose.ribcage.y - 0.02, 0.42);
        pose.elbowPoleL.set(0.75, 0.5, -0.42).normalize();
        pose.elbowPoleR.set(-0.25, -0.45, 0.86).normalize();
      } else {
        pose.handL.set(0.18, pose.head.y + 0.32 + br, pose.head.z + 0.24);
        pose.handR.set(-0.18, pose.head.y + 0.32 + br, pose.head.z + 0.24);
        pose.elbowPoleL.set(0.5, -0.25, 0.82).normalize();
        pose.elbowPoleR.set(-0.5, -0.25, 0.82).normalize();
      }
      return done(pose, 0.78, prop === 'block_thighs');
    }

    if (kind === 'yoga_eagle') {
      const isSleeping = subStyle === 'sleeping_eagle' || variant === 1;
      const isHalfLotus = subStyle === 'half_lotus_fold';
      const bow = isSleeping ? 0.1 + 0.75 * d : isHalfLotus ? 0.15 + 1.15 * d : 0.06;
      const pelY = isHalfLotus ? 0.84 : 0.74;
      const pose = makeStandingBase(pelY, bow, 0.1);
      pose.footL.set(0.06, 0.004, 0.02);

      if (isHalfLotus) {
        pose.footR.set(0.04, 0.66, 0.12);
        pose.kneePoleR.set(-0.85, -0.4, 0.34).normalize();
        pose.handL.set(0.16, Math.max(0.06, pose.ribcage.y - 0.4), pose.ribcage.z + 0.12);
        pose.handR.set(-0.16, Math.max(0.06, pose.ribcage.y - 0.4), pose.ribcage.z + 0.12);
        return done(pose, 0.72);
      }

      // Garudasana: wrapped right leg + bound midline eagle arms
      pose.footR.set(0.04, 0.22, 0.18);
      pose.kneePoleR.set(-0.16, 0.18, 0.97).normalize();
      pose.handL.set(0.03, pose.ribcage.y + 0.18 + br, pose.ribcage.z + 0.28);
      pose.handR.set(-0.03, pose.ribcage.y + 0.14 + br, pose.ribcage.z + 0.26);
      pose.elbowPoleL.set(0.14, -0.45, 0.88).normalize();
      pose.elbowPoleR.set(-0.14, -0.5, 0.85).normalize();
      return done(pose, 0.74);
    }

    // Tree Pose (Vrksasana) + Standing Hand-to-Big-Toe (Utthita Hasta Padangusthasana A / B)
    if (subStyle === 'big_toe_front' || subStyle === 'big_toe_side') {
      const isSide = subStyle === 'big_toe_side';
      const isWallHeel = prop === 'wall_front' && !isSide;
      const pose = makeStandingBase(0.86, 0.02, 0.1);
      const baseZ = isWallHeel ? -0.14 : 0;
      pose.pelvis.set(0.04, 0.86, baseZ);
      pose.ribcage.set(0.04, 1.3, baseZ + 0.01);
      pose.head.set(0.04, 1.5, baseZ + 0.01);
      pose.footL.set(0.06, 0.004, baseZ + 0.02);
      const liftDir = isSide
        ? new THREE.Vector3(-0.92, -0.1, 0.38).normalize()
        : new THREE.Vector3(-0.04, -0.02, 0.999).normalize();
      aimLeg(
        pose,
        'R',
        liftDir,
        liftDir,
        isWallHeel ? UP.clone() : new THREE.Vector3(isSide ? -0.8 : 0, 0.85, 0.5).normalize(),
      );
      if (pose.footR.y < 0.2) pose.footR.y = 0.2;
      pose.handL.set(0.22, pose.pelvis.y + 0.08, baseZ + 0.04);
      pose.elbowPoleL.set(0.88, -0.15, -0.45).normalize();
      if (isWallHeel) {
        // Both hands rest proudly on hips while lifted heel rests squarely on wall at hip height
        pose.handR.set(-0.22, pose.pelvis.y + 0.08, baseZ + 0.04);
        pose.elbowPoleR.set(-0.88, -0.15, -0.45).normalize();
        pose.headForward = FWD_Z.clone();
        // Rotate 180° around Y so mannequin faces FAR -Z wall (unobstructed +X/+Z 3/4 camera)
        transformPoseWorld(pose, 0, 0, 0, Math.PI);
        placeWallFace(eq, 'behind', pose.footR.z - 0.055);
      } else {
        pose.handR.set(
          isSide ? pose.footR.x * 0.72 : -0.1,
          pose.footR.y + 0.02,
          isSide ? pose.footR.z + 0.1 : Math.min(0.62, pose.footR.z - 0.12),
        );
        pose.headForward = isSide ? new THREE.Vector3(0.65, 0, 0.76).normalize() : FWD_Z.clone();
      }
      return done(pose, 0.74);
    }

    const isKickstand = subStyle === 'kickstand' || variant === 1;
    const isSwaying = subStyle === 'swaying';
    const sway = isSwaying ? sin * 0.18 : 0;
    const pose = makeStandingBase(0.88, 0.015, 0.1);
    pose.pelvis.x = 0.03;
    pose.ribcage.set(0.03 + sway, 1.32, 0.01);
    pose.head.set(0.03 + sway * 1.45, 1.52, 0.01);
    pose.footL.set(0.06, 0.004, 0.02);

    if (isKickstand) {
      pose.footR.set(-0.07, 0.04, 0.04);
      pose.kneePoleR.set(-0.88, 0.14, 0.45).normalize();
      pose.handL.set(0.04, 1.24 + br, 0.26);
      pose.handR.set(-0.04, 1.24 + br, 0.26);
      pose.elbowPoleL.set(0.82, -0.45, 0.35).normalize();
      pose.elbowPoleR.set(-0.82, -0.45, 0.35).normalize();
    } else {
      pose.footR.set(-0.055, 0.54, 0.04);
      pose.footForwardR = new THREE.Vector3(-0.18, -0.82, 0.54).normalize();
      pose.kneePoleR.set(-0.94, 0.14, 0.3).normalize();
      if (isSwaying) {
        pose.handR.set(-0.26 + sway * 0.6, 0.96, 0.08);
        pose.handL.set(
          Math.max(pose.head.x + 0.16, 0.18 + sway * 0.9),
          pose.head.y + 0.34 + br,
          0.12,
        );
      } else {
        pose.handL.set(0.24, 1.76 + br, 0.12);
        pose.handR.set(-0.24, 1.76 + br, 0.12);
      }
      pose.elbowPoleL.set(0.68, -0.2, 0.7).normalize();
      pose.elbowPoleR.set(-0.68, -0.2, 0.7).normalize();
    }
    return done(pose, 0.7);
  }

  return null;
}
