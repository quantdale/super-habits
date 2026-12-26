import * as THREE from 'three';
import { showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import {
  aimArm,
  applyBarGrip,
  makeSeatedBase,
  makeStandingBase,
  positionBandBetween,
  positionBarBetween,
  positionKettlebellAtHand,
  syncDumbbellToGrip,
  type AnimationFrameOutput,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  clampPoseArms,
  makeTallKneelingBase,
  mountHeldEquipment,
  V_NX,
  V_X,
  V_Y,
  V_Z,
} from '@/reboot/workout/studio3d/animations/builders/common';
import {
  mountAxialLeverageStick,
  mountOffsetLeverageStick,
  mountPostAnchoredBand,
  type TendonEvalContext,
} from '@/reboot/workout/studio3d/animations/builders4/tendon/shared';

export type ForearmWristKind =
  | 'tendon_tyler_twist_eccentric'
  | 'tendon_offset_hammer_pronation_supination'
  | 'tendon_radial_ulnar_deviation_lever'
  | 'tendon_wrist_extensor_iso_eccentric'
  | 'tendon_nerve_glide_floss';

export function evaluateForearmWristTendon(
  kind: ForearmWristKind,
  ctx: TendonEvalContext,
): AnimationFrameOutput {
  const { depth, phaseIndex, cycle01, eq, equip, rom, isHold, variant, sin, wave, br, d, drive } =
    ctx;

  if (kind === 'tendon_tyler_twist_eccentric') {
    eq.floorMat.visible = true;
    const unroll = isHold ? 0.52 + sin * 0.03 : d;
    const isReverse = variant === 1;
    const pose = makeStandingBase(0.88 + br * 0.4, 0.03, 0.17);

    // Arms extend forward during the eccentric untwist phase
    const handZ = THREE.MathUtils.lerp(0.36, 0.49, unroll);
    const handY = THREE.MathUtils.lerp(1.19, 1.13, unroll) + br * 0.4;
    const tiltY = (1 - unroll) * 0.032 * (isReverse ? -1 : 1);

    pose.handL.set(0.135, handY - tiltY, handZ);
    pose.handR.set(-0.135, handY + tiltY, handZ);
    pose.elbowPoleL.set(0.74, -0.5, -0.45).normalize();
    pose.elbowPoleR.set(-0.74, -0.5, -0.45).normalize();

    // Standard Tyler Twist (pronated): right wrist starts cocked in extension (+0.62) and slowly unrolls to flexion (-0.54).
    // Reverse Tyler Twist (supinated): right wrist starts curled in flexion (+0.60, palm-up) and unrolls into extension (-0.54).
    const wristAngR = THREE.MathUtils.lerp(0.62, -0.54, unroll);
    const wristAngL = isReverse ? -0.36 + unroll * 0.14 : -0.32 + unroll * 0.12;
    pose.knucklesR = new THREE.Vector3(0, Math.sin(wristAngR), Math.cos(wristAngR)).normalize();
    pose.knucklesL = new THREE.Vector3(0, Math.sin(wristAngL), Math.cos(wristAngL)).normalize();
    pose.handRollR = (isReverse ? -1 : 1) * (0.28 - unroll * 0.56);
    pose.handRollL = (isReverse ? 1 : -1) * (0.18 * (1 - unroll));

    clampPoseArms(pose);
    if (equip === 'none' || equip === 'dowel') {
      const flexBar = eq.use('flexBar');
      positionBarBetween(flexBar.root, pose.handR, pose.handL);
      applyBarGrip(pose, isReverse ? 'supinated' : 'pronated');
    } else if (equip === 'band_hands') {
      const band = eq.use('resistanceBand');
      positionBandBetween(band, [pose.handL, pose.handR]);
      applyBarGrip(pose, isReverse ? 'supinated' : 'pronated');
    } else {
      mountHeldEquipment(eq, pose, equip, {
        grip: isReverse ? 'supinated' : 'pronated',
      });
    }
    return {
      pose,
      phaseIndex,
      contraction01: isHold ? 0.78 + Math.abs(sin) * 0.1 : 0.45 + unroll * 0.5,
      cycle01,
    };
  }

  if (kind === 'tendon_offset_hammer_pronation_supination') {
    // Chair-seated bilateral horizontal dowel pronation/supination twist (v=5)
    if (variant === 5) {
      showOddPart(eq, 'chair').position.set(0, 0, 0);
      const pose = makeSeatedBase(0.648, 0.04, 0.03, 0.46, 0.17);
      pose.footL.y = 0.004;
      pose.footR.y = 0.004;
      const twist = sin * 1.25 * rom;
      const tiltY = sin * 0.03 * rom;
      pose.handL.set(0.24, 0.98 + tiltY, 0.44);
      pose.handR.set(-0.24, 0.98 - tiltY, 0.44);
      pose.elbowPoleL.set(0.36, -0.86, -0.36).normalize();
      pose.elbowPoleR.set(-0.36, -0.86, -0.36).normalize();
      pose.handRollL = twist;
      pose.handRollR = -twist;
      pose.knucklesL = new THREE.Vector3(
        0,
        Math.sin(twist * 0.45),
        Math.cos(twist * 0.45),
      ).normalize();
      pose.knucklesR = new THREE.Vector3(
        0,
        -Math.sin(twist * 0.45),
        Math.cos(twist * 0.45),
      ).normalize();
      clampPoseArms(pose);
      const dowel = eq.use('mobilityDowel');
      dowel.root.scale.set(0.65, 1, 1);
      positionBarBetween(dowel.root, pose.handR, pose.handL);
      applyBarGrip(pose, 'pronated');
      return { pose, phaseIndex, contraction01: 0.45 + Math.abs(sin) * 0.45, cycle01 };
    }

    // Straight-arm banded pronation (v=3) or supination (v=4)
    if (variant === 3 || variant === 4) {
      eq.floorMat.visible = true;
      const isSup = variant === 4;
      const pose = makeStandingBase(0.88 + br * 0.3, 0.03, 0.17);
      pose.handL.set(0.24, 0.92, 0.08);
      pose.elbowPoleL.set(0.76, -0.34, -0.55).normalize();

      // Working right arm straight forward at chest/mid-rib height
      const armDir = new THREE.Vector3(-0.08, -0.14, 0.986).normalize();
      aimArm(pose, 'R', armDir, armDir);
      clampPoseArms(pose);

      // Pronation rotates palm-up (-1.15) -> palm-down (+1.15); Supination rotates palm-down (+1.15) -> palm-up (-1.15)
      const rotAngle = isSup
        ? THREE.MathUtils.lerp(1.15, -1.18, drive) * rom
        : THREE.MathUtils.lerp(-1.15, 1.18, drive) * rom;
      pose.handRollR = rotAngle;
      pose.handGripAxisR = new THREE.Vector3(Math.sin(rotAngle), Math.cos(rotAngle), 0).normalize();

      if (equip === 'band_mid' || equip === 'band_floor' || equip === 'none') {
        // Lateral post pulls against rotation direction
        const postX = isSup ? 0.56 : -0.82;
        mountPostAnchoredBand(eq, pose.handR, new THREE.Vector3(postX, 0, 0.54), 1.15);
      } else {
        mountHeldEquipment(eq, pose, equip, { activeSide: 'R', grip: 'neutral' });
      }
      return { pose, phaseIndex, contraction01: 0.45 + drive * 0.5, cycle01 };
    }

    eq.flatBench.visible = true;
    const pose = makeSeatedBase(0.615, 0.18, 0.1, 0.7, 0.25);
    pose.handL.set(0.24, 0.65, 0.48);
    pose.elbowPoleL.set(0.56, -0.48, -0.67).normalize();
    pose.handPostureL = 'flat';
    pose.handPalmNormalL = V_Y.clone();
    pose.handForwardL = V_Z.clone();

    pose.handR.set(-0.23, 0.73, 0.58);
    pose.elbowPoleR.set(-0.18, -0.88, -0.44).normalize();

    let rotAngle: number;
    if (variant === 1) {
      // Pronation-only: 12 o'clock (0) <-> 3 o'clock (+1.38 rad pronation) or pronation PAILs hold
      rotAngle = isHold ? (1.15 + sin * 0.06) * rom : THREE.MathUtils.lerp(0.05, 1.38, d) * rom;
    } else if (variant === 2) {
      // Supination-only: 12 o'clock (0) <-> 9 o'clock (-1.38 rad supination) or supination PAILs hold
      rotAngle = isHold ? (-1.18 + sin * 0.06) * rom : THREE.MathUtils.lerp(-0.05, -1.38, d) * rom;
    } else {
      // Full 160-180 deg windshield arc (or 45-deg pronator isometric hold)
      rotAngle = (isHold ? 0.82 + sin * 0.06 : sin * 1.4) * rom;
    }

    const thumbDir = new THREE.Vector3(Math.sin(rotAngle), Math.cos(rotAngle), 0).normalize();
    clampPoseArms(pose);

    if (equip === 'dowel' || equip === 'none') {
      const dowel = eq.use('mobilityDowel');
      mountOffsetLeverageStick(dowel.root, pose, 'R', thumbDir, 0.16);
    } else if (equip === 'dumbbell_single' || equip === 'dumbbells') {
      eq.dumbbellR.visible = true;
      syncDumbbellToGrip(pose, 'R', eq.dumbbellR, thumbDir);
    } else if (equip === 'kettlebell_single') {
      eq.kettlebell.visible = true;
      positionKettlebellAtHand(eq.kettlebell, pose.handR, thumbDir, V_Z);
      pose.handGripAxisR = thumbDir.clone();
    } else if (equip === 'band_floor') {
      const band = eq.use('resistanceBand');
      // Anchor under right forefoot (z ~ 0.68) slightly offset laterally to create rotational torque
      const anchorX = variant === 2 ? -0.1 : -0.34;
      positionBandBetween(band, [new THREE.Vector3(anchorX, 0.024, 0.68), pose.handR]);
      pose.handGripAxisR = thumbDir.clone();
    } else {
      mountHeldEquipment(eq, pose, equip, { activeSide: 'R', grip: 'neutral' });
    }
    pose.handRollR = rotAngle;
    return {
      pose,
      phaseIndex,
      contraction01: isHold
        ? 0.78 + Math.abs(sin) * 0.1
        : 0.45 + Math.abs(Math.sin(rotAngle)) * 0.5,
      cycle01,
    };
  }

  if (kind === 'tendon_radial_ulnar_deviation_lever') {
    const isRearUlnar = variant === 2;
    const isPendulum = variant === 1;
    const isMicroPulse = variant === 3;

    // Standing upright straight-arm rear-weighted ulnar deviation lever (v=2)
    if (isRearUlnar) {
      eq.floorMat.visible = true;
      const pose = makeStandingBase(0.88 + br * 0.3, 0.02, 0.17);
      pose.handL.set(0.25, 0.9, 0.06);
      pose.elbowPoleL.set(0.76, -0.34, -0.55).normalize();

      // Straight working right arm hanging beside right hip
      const armDir = new THREE.Vector3(-0.14, -0.985, 0.08).normalize();
      aimArm(pose, 'R', armDir, armDir);

      const devAngle = isHold
        ? (-0.28 + sin * 0.04) * rom
        : THREE.MathUtils.lerp(-0.5, 0.16, depth) * rom;
      pose.knucklesR = new THREE.Vector3(0, -Math.cos(devAngle), -Math.sin(devAngle)).normalize();
      const rearShaft = new THREE.Vector3(
        -0.12,
        -Math.sin(devAngle),
        -Math.cos(devAngle),
      ).normalize();
      clampPoseArms(pose);

      if (equip === 'kettlebell_single') {
        eq.kettlebell.visible = true;
        const kbUp = new THREE.Vector3(
          0,
          Math.cos(devAngle * 0.8),
          Math.sin(devAngle * 0.8),
        ).normalize();
        positionKettlebellAtHand(
          eq.kettlebell,
          pose.handR.clone().add(new THREE.Vector3(0, 0, -0.05)),
          kbUp,
          V_X,
        );
        pose.handGripAxisR = new THREE.Vector3(0, 0, -1);
      } else {
        const dowel = eq.use('mobilityDowel');
        mountAxialLeverageStick(dowel.root, pose, 'R', rearShaft, 0.28);
      }
      return {
        pose,
        phaseIndex,
        contraction01: isHold ? 0.78 + Math.abs(sin) * 0.1 : 0.45 + drive * 0.5,
        cycle01,
      };
    }

    eq.flatBench.visible = true;
    const pose = makeSeatedBase(0.615, 0.18, 0.1, 0.7, 0.25);
    pose.handL.set(0.24, 0.65, 0.48);
    pose.elbowPoleL.set(0.56, -0.48, -0.67).normalize();
    pose.handPostureL = 'flat';
    pose.handPalmNormalL = V_Y.clone();
    pose.handForwardL = V_Z.clone();

    let devAngle: number;
    if (isMicroPulse) {
      devAngle = Math.sin(cycle01 * Math.PI * 8) * 0.09 * rom;
    } else if (isHold) {
      devAngle = 0.24 + sin * 0.04 * rom;
    } else if (isPendulum) {
      // Full symmetric radial (+0.48) <-> ulnar (-0.46) pendulum
      devAngle = THREE.MathUtils.lerp(0.48, -0.46, depth) * rom;
    } else {
      // Front-weighted radial deviation: radial lift (+0.52) <-> neutral/slight ulnar (-0.18)
      devAngle = THREE.MathUtils.lerp(0.52, -0.18, depth) * rom;
    }

    pose.handR.set(-0.23, 0.735 + Math.sin(devAngle) * 0.018, 0.58);
    pose.elbowPoleR.set(-0.18, -0.88, -0.44).normalize();
    pose.knucklesR = new THREE.Vector3(0, Math.sin(devAngle), Math.cos(devAngle)).normalize();

    // True sagittal-plane lever axis that VISIBLY pitches up/down with devAngle
    const forwardShaft = new THREE.Vector3(0, Math.sin(devAngle), Math.cos(devAngle)).normalize();
    clampPoseArms(pose);

    if (equip === 'dowel' || equip === 'none') {
      const dowel = eq.use('mobilityDowel');
      mountAxialLeverageStick(dowel.root, pose, 'R', forwardShaft, 0.27);
    } else if (equip === 'dumbbell_single' || equip === 'dumbbells') {
      eq.dumbbellR.visible = true;
      // Offset dumbbell along sagittal lever axis so weighted bell visibly pitches in radial/ulnar deviation
      syncDumbbellToGrip(pose, 'R', eq.dumbbellR, forwardShaft);
      eq.dumbbellR.position.addScaledVector(forwardShaft, 0.055);
    } else if (equip === 'kettlebell_single') {
      eq.kettlebell.visible = true;
      const kbHandleUp = new THREE.Vector3(
        0,
        Math.cos(devAngle * 0.8),
        -Math.sin(devAngle * 0.8),
      ).normalize();
      positionKettlebellAtHand(
        eq.kettlebell,
        pose.handR.clone().add(new THREE.Vector3(0, 0, 0.045)),
        kbHandleUp,
        V_X,
      );
      pose.handGripAxisR = new THREE.Vector3(0, 1, 0);
    } else if (equip === 'band_floor') {
      const band = eq.use('resistanceBand');
      positionBandBetween(band, [new THREE.Vector3(-0.23, 0.024, 0.74), pose.handR]);
      pose.handGripAxisR = new THREE.Vector3(
        0,
        Math.cos(devAngle),
        -Math.sin(devAngle),
      ).normalize();
    } else {
      mountHeldEquipment(eq, pose, equip, { activeSide: 'R', grip: 'neutral' });
    }
    return {
      pose,
      phaseIndex,
      contraction01: isHold || isMicroPulse ? 0.78 + Math.abs(sin) * 0.1 : 0.45 + drive * 0.5,
      cycle01,
    };
  }

  if (kind === 'tendon_wrist_extensor_iso_eccentric') {
    const isStraightExt = variant === 3;
    const isStraightFlex = variant === 4;
    const isSupinatedSeated = variant === 2;
    const isNeutralOsc = variant === 5;

    // Straight-arm bench-supported eccentric/isometric wrist extension (v=3) or supinated wrist flexion (v=4)
    if (isStraightExt || isStraightFlex) {
      eq.floorMat.visible = true;
      eq.flatBench.visible = true;
      eq.setFlatBenchElevated(true);
      eq.flatBench.rotation.y = Math.PI / 2;
      eq.flatBench.position.set(0, 0, 0.4);

      const pose = makeTallKneelingBase(0.28);
      const pelY = 0.5 + br * 0.3;
      pose.pelvis.set(0, pelY, -0.14);
      pose.ribcage.set(0, pelY + 0.42, -0.02);
      pose.head.set(0, pelY + 0.61, 0.04);
      pose.footL.set(0.16, 0.085, -0.58);
      pose.footR.set(-0.16, 0.085, -0.58);
      pose.handL.set(0.24, 0.735, 0.38);
      pose.elbowPoleL.set(0.68, -0.42, -0.6).normalize();
      pose.handPostureL = 'flat';
      pose.handPalmNormalL = V_Y.clone();
      pose.handForwardL = V_Z.clone();

      // Working right arm straight forward with forearm supported across flatBench pad & wrist past edge
      const armDir = new THREE.Vector3(-0.04, -0.14, 0.989).normalize();
      aimArm(pose, 'R', armDir, armDir);

      const angle = isHold
        ? (isStraightFlex ? 0.22 : 0.48) + sin * 0.04 * rom
        : THREE.MathUtils.lerp(0.58, -0.5, depth) * rom;
      pose.knucklesR = new THREE.Vector3(0, Math.sin(angle), Math.cos(angle)).normalize();
      pose.handGripAxisR = isStraightFlex ? V_NX.clone() : V_X.clone();
      if (isStraightFlex) pose.handRollR = -Math.PI;

      clampPoseArms(pose);
      if (equip === 'dumbbell_single' || equip === 'none') {
        eq.dumbbellR.visible = true;
        syncDumbbellToGrip(pose, 'R', eq.dumbbellR, isStraightFlex ? V_NX : V_X);
      } else {
        mountHeldEquipment(eq, pose, equip, {
          activeSide: 'R',
          grip: isStraightFlex ? 'supinated' : 'pronated',
        });
      }
      return {
        pose,
        phaseIndex,
        contraction01: isHold ? 0.8 + sin * 0.08 : 0.45 + drive * 0.5,
        cycle01,
      };
    }

    eq.flatBench.visible = true;
    const pose = makeSeatedBase(0.615, 0.18, 0.1, 0.7, 0.25);
    pose.handL.set(0.24, 0.65, 0.48);
    pose.elbowPoleL.set(0.56, -0.48, -0.67).normalize();
    pose.handPostureL = 'flat';
    pose.handPalmNormalL = V_Y.clone();
    pose.handForwardL = V_Z.clone();

    const holdIso = isHold || variant === 1 || isNeutralOsc;
    let wristAngle: number;
    if (isNeutralOsc) {
      wristAngle = Math.sin(cycle01 * Math.PI * 8) * 0.08 * rom;
    } else if (holdIso) {
      wristAngle = (0.5 + sin * 0.04) * rom;
    } else {
      wristAngle = THREE.MathUtils.lerp(0.6, -0.5, depth) * rom;
    }

    // For ulnar-biased FCU wrist flexion (v=2), supinate palm UP and add slight ulnar bias
    const ulnarBiasX = isSupinatedSeated ? -0.025 * drive : 0;
    pose.handR.set(-0.23 + ulnarBiasX, 0.725 + Math.sin(wristAngle) * 0.016, 0.58);
    pose.elbowPoleR.set(-0.2, -0.88, -0.43).normalize();
    pose.knucklesR = new THREE.Vector3(
      ulnarBiasX * 4,
      Math.sin(wristAngle),
      Math.cos(wristAngle),
    ).normalize();
    const gripAxis = isSupinatedSeated ? V_NX.clone() : V_X.clone();
    pose.handGripAxisR = gripAxis;
    if (isSupinatedSeated) pose.handRollR = -Math.PI;

    clampPoseArms(pose);
    if (equip === 'band_floor') {
      const band = eq.use('resistanceBand');
      // Anchor directly beneath right forefoot on studio floor
      positionBandBetween(band, [new THREE.Vector3(-0.25, 0.024, 0.72), pose.handR]);
      pose.handGripAxisR = gripAxis;
    } else if (equip === 'kettlebell_single') {
      eq.kettlebell.visible = true;
      const kbUp = new THREE.Vector3(
        0,
        Math.cos(wristAngle * 0.6),
        -Math.sin(wristAngle * 0.6),
      ).normalize();
      positionKettlebellAtHand(eq.kettlebell, pose.handR, kbUp, V_Z);
      pose.handGripAxisR = gripAxis;
    } else if (equip === 'dumbbell_single' || equip === 'none') {
      eq.dumbbellR.visible = true;
      syncDumbbellToGrip(pose, 'R', eq.dumbbellR, gripAxis);
    } else {
      mountHeldEquipment(eq, pose, equip, {
        activeSide: 'R',
        grip: isSupinatedSeated ? 'supinated' : 'pronated',
      });
    }
    return {
      pose,
      phaseIndex,
      contraction01: holdIso ? 0.78 + Math.abs(sin) * 0.08 : 0.45 + drive * 0.5,
      cycle01,
    };
  }

  // 'tendon_nerve_glide_floss'
  const glide = isHold ? 0.74 + sin * 0.05 : wave * rom;

  // variant === 4: Bilateral seated workstation ulnar-nerve cubital-tunnel glide on chair
  if (variant === 4) {
    showOddPart(eq, 'chair').position.set(0, 0, 0);
    const pose = makeSeatedBase(0.648, 0.04, 0.03, 0.46, 0.17);
    pose.footL.y = 0.004;
    pose.footR.y = 0.004;

    const uDirR = new THREE.Vector3(-0.92, -0.06 + glide * 0.24, 0.34).normalize();
    const fDirR = new THREE.Vector3(
      THREE.MathUtils.lerp(-0.88, 0.44, glide),
      THREE.MathUtils.lerp(0.08, 0.84, glide),
      0.24,
    ).normalize();
    const uDirL = new THREE.Vector3(0.92, -0.06 + glide * 0.24, 0.34).normalize();
    const fDirL = new THREE.Vector3(
      THREE.MathUtils.lerp(0.88, -0.44, glide),
      THREE.MathUtils.lerp(0.08, 0.84, glide),
      0.24,
    ).normalize();
    aimArm(pose, 'R', uDirR, fDirR);
    aimArm(pose, 'L', uDirL, fDirL);
    pose.handPostureR = 'flat';
    pose.handPostureL = 'flat';
    pose.handPalmNormalR = new THREE.Vector3(-0.7, -0.5, 0.5).normalize();
    pose.handPalmNormalL = new THREE.Vector3(0.7, -0.5, 0.5).normalize();
    pose.handForwardR = new THREE.Vector3(0, 0.85, 0.52).normalize();
    pose.handForwardL = new THREE.Vector3(0, 0.85, 0.52).normalize();
    pose.headForward = new THREE.Vector3(0, 0.04 * glide, 0.99).normalize();
    return { pose, phaseIndex, contraction01: 0.38 + glide * 0.45, cycle01 };
  }

  eq.floorMat.visible = true;
  const pose = makeStandingBase(0.88 + br * 0.3, 0.02, 0.17);
  pose.handL.set(0.25, 0.91, 0.07);
  pose.elbowPoleL.set(0.76, -0.34, -0.55).normalize();

  if (variant === 3) {
    // Radial Nerve Waiter's-Tip Slider: arm low at ~35 deg abduction, gentle shoulder depression,
    // internal rotation + forearm pronation + wrist flexion ("waiter's tip") coupled with ipsilateral head tilt
    pose.shoulderLiftR = -0.028 * glide;
    const uDirR = new THREE.Vector3(
      -0.56 - glide * 0.1,
      -0.82 + glide * 0.08,
      -0.08 * glide,
    ).normalize();
    const fDirR = new THREE.Vector3(
      -0.48 - glide * 0.12,
      -0.84 + glide * 0.06,
      -0.22 * glide,
    ).normalize();
    aimArm(pose, 'R', uDirR, fDirR);
    pose.handPostureR = 'flat';
    // Palm turns backward & up into waiter's tip flexion as glide -> 1
    pose.handPalmNormalR = new THREE.Vector3(
      THREE.MathUtils.lerp(0.8, 0.25, glide),
      THREE.MathUtils.lerp(-0.2, 0.72, glide),
      THREE.MathUtils.lerp(0.55, -0.64, glide),
    ).normalize();
    pose.handForwardR = new THREE.Vector3(
      THREE.MathUtils.lerp(-0.45, -0.82, glide),
      THREE.MathUtils.lerp(-0.85, 0.32, glide),
      THREE.MathUtils.lerp(0.25, -0.48, glide),
    ).normalize();
    // Slider: head tilts toward right shoulder (-X) when wrist flexes into waiter's tip
    const headShift = (0.4 - glide) * 0.055;
    pose.head.x += headShift;
    pose.headForward = new THREE.Vector3(headShift * 4.2, 0.02, 0.98).normalize();
  } else if (variant === 2) {
    // Ulnar nerve OK-mask / cubital-tunnel glide: elbow flexes bringing hand to cheek/ear while head tilts
    const uDirR = new THREE.Vector3(-0.95, 0.06 + glide * 0.16, 0.22).normalize();
    const fDirR = new THREE.Vector3(
      THREE.MathUtils.lerp(-0.92, 0.48, glide),
      THREE.MathUtils.lerp(0.1, 0.85, glide),
      0.18,
    ).normalize();
    aimArm(pose, 'R', uDirR, fDirR);
    pose.handPostureR = 'flat';
    pose.handPalmNormalR = new THREE.Vector3(-0.82, -0.45, 0.35).normalize();
    pose.handForwardR = new THREE.Vector3(0, 0.88, 0.46).normalize();
    const tilt = (0.5 - glide) * 0.052;
    pose.head.x += tilt;
    pose.headForward = new THREE.Vector3(tilt * 4.5, 0.04, 0.98).normalize();
  } else {
    // Median nerve slider (v=0: ipsilateral head tilt on wrist extension) vs tensioner (v=1: contralateral tilt)
    const isTensioner = variant === 1;
    pose.shoulderLiftR = -0.024 * glide;
    const uDirR = new THREE.Vector3(-0.98, -0.06 + glide * 0.08, 0.14).normalize();
    const fDirR = new THREE.Vector3(-0.96, -0.04 + glide * 0.1, 0.18).normalize();
    aimArm(pose, 'R', uDirR, fDirR);

    const wristTilt = THREE.MathUtils.lerp(0.58, -0.88, glide);
    pose.handPostureR = 'flat';
    pose.handPalmNormalR = new THREE.Vector3(
      -Math.cos(wristTilt * 0.6),
      Math.sin(wristTilt) * 0.45,
      0.28,
    ).normalize();
    pose.handForwardR = new THREE.Vector3(
      -Math.cos(wristTilt) * 0.4,
      Math.sin(wristTilt),
      0.18,
    ).normalize();

    const headShift = (isTensioner ? glide : 0.5 - glide) * 0.055;
    pose.head.x += headShift;
    pose.headForward = new THREE.Vector3(headShift * 4.2, 0.03, 0.98).normalize();
  }

  if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { activeSide: 'R' });
  return { pose, phaseIndex, contraction01: 0.4 + glide * 0.5, cycle01 };
}
