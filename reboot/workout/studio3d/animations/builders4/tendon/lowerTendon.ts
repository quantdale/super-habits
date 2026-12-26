import * as THREE from 'three';
import {
  aimLeg,
  keyframes,
  makeSeatedBase,
  makeStandingBase,
  positionBandBehindKnee,
  positionBandBetween,
  syncDumbbellToGrip,
  type AnimationFrameOutput,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  clampPoseArms,
  mountHeldEquipment,
  transformPoseWorld,
  V_NX,
  V_X,
  V_Y,
  V_Z,
} from '@/reboot/workout/studio3d/animations/builders/common';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  buildOrthoTorsoFrame,
  placeBandPostAnchor,
  type TendonEvalContext,
} from '@/reboot/workout/studio3d/animations/builders4/tendon/shared';

export type LowerTendonKind =
  | 'tendon_spanish_squat_iso'
  | 'tendon_slant_board_decline_single_leg'
  | 'tendon_bent_knee_soleus_achilles'
  | 'tendon_rathleff_plantar_calf_raise'
  | 'tendon_ankle_4way_eversion_band'
  | 'tendon_short_foot_big_toe_iso'
  | 'tendon_copenhagen_adductor_plank'
  | 'tendon_single_leg_wall_sit_iso'
  | 'tendon_single_leg_hip_thrust_bridge';

export function evaluateLowerTendon(
  kind: LowerTendonKind,
  ctx: TendonEvalContext,
): AnimationFrameOutput {
  const { phaseIndex, cycle01, eq, equip, rom, isHold, variant, t, sin, cos, wave, br, d, drive } =
    ctx;

  if (kind === 'tendon_spanish_squat_iso') {
    const band = eq.use('resistanceBand');
    const squat = isHold ? (0.88 + sin * 0.035) * rom : d;
    const isSingleLeg = variant === 1;

    const pelY = THREE.MathUtils.lerp(0.84, 0.525, squat);
    const pelZ = THREE.MathUtils.lerp(0.04, -0.16, squat);
    const lean = 0.05 + squat * 0.05;
    const pelX = isSingleLeg ? 0.03 : 0;

    const pose = makeStandingBase(pelY, lean, 0.16);
    pose.pelvis.set(pelX, pelY, pelZ);
    pose.ribcage.set(pelX, pelY + 0.44 * Math.cos(lean), pelZ + 0.44 * Math.sin(lean));
    pose.head.set(pelX, pelY + 0.64 * Math.cos(lean), pelZ + 0.64 * Math.sin(lean));

    pose.footL.set(isSingleLeg ? 0.12 : 0.16, 0.004, 0.22);
    pose.kneePoleL.set(0.06, 0.25, 0.96).normalize();

    if (isSingleLeg) {
      pose.footR.set(-0.14, 0.25 + squat * 0.06, 0.6 + squat * 0.1);
      pose.kneePoleR.set(-0.08, 0.86, 0.5).normalize();
      pose.footForwardR = new THREE.Vector3(0, 0.38, 0.92).normalize();
    } else {
      pose.footR.set(-0.16, 0.004, 0.22);
      pose.kneePoleR.set(-0.06, 0.25, 0.96).normalize();
    }

    if (equip === 'plate') {
      // Front-plate counterbalance reached forward at chest height
      pose.handL.set(pelX + 0.12, pose.ribcage.y - 0.05, pose.ribcage.z + 0.34);
      pose.handR.set(pelX - 0.12, pose.ribcage.y - 0.05, pose.ribcage.z + 0.34);
    } else if (equip === 'kettlebell_goblet' || equip === 'medicine_ball') {
      pose.handL.set(pelX + 0.09, pose.ribcage.y - 0.08, pose.ribcage.z + 0.19);
      pose.handR.set(pelX - 0.09, pose.ribcage.y - 0.08, pose.ribcage.z + 0.19);
    } else if (equip === 'dumbbells' || equip === 'kettlebell_dual') {
      pose.handL.set(pelX + 0.32, pelY + 0.02, pelZ + 0.12);
      pose.handR.set(pelX - 0.32, pelY + 0.02, pelZ + 0.12);
    } else {
      pose.handL.set(pelX + 0.16, pose.ribcage.y - 0.05, pose.ribcage.z + 0.34);
      pose.handR.set(pelX - 0.16, pose.ribcage.y - 0.05, pose.ribcage.z + 0.34);
    }
    pose.elbowPoleL.set(0.55, -0.68, -0.48).normalize();
    pose.elbowPoleR.set(-0.55, -0.68, -0.48).normalize();

    if (equip !== 'none') {
      mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
    } else {
      clampPoseArms(pose);
    }

    const solved = solveRig(pose);
    const kL = solved.L.knee;
    const kR = solved.R.knee;
    const strapY = isSingleLeg ? kL.y - 0.04 : Math.min(kL.y, kR.y) - 0.055;
    const ring = placeBandPostAnchor(
      eq,
      new THREE.Vector3(isSingleLeg ? 0.12 : 0, 0, 1.04),
      strapY,
      new THREE.Vector3(pelX, strapY, 0.2),
    );

    if (isSingleLeg) {
      positionBandBehindKnee(band, pose, 'L', ring);
    } else {
      positionBandBetween(band, [
        ring,
        new THREE.Vector3(kL.x + 0.075, strapY, kL.z - 0.068),
        new THREE.Vector3(kR.x - 0.075, strapY, kR.z - 0.068),
        ring,
      ]);
    }
    return { pose, phaseIndex, contraction01: 0.55 + squat * 0.4, cycle01 };
  }

  if (kind === 'tendon_slant_board_decline_single_leg') {
    const sb = eq.use('slantBoard');
    sb.root.position.set(0, 0, 0.01);
    const drop = d;
    const isPistol = variant === 2;
    const s = variant === 1 ? -1 : 1; // +1 = Left working leg, -1 = Right working leg

    const pelY = isPistol
      ? THREE.MathUtils.lerp(0.95, 0.48, drop)
      : THREE.MathUtils.lerp(0.95, 0.65, drop);
    const pelZ = isPistol
      ? THREE.MathUtils.lerp(-0.01, -0.14, drop)
      : THREE.MathUtils.lerp(-0.01, -0.05, drop);
    const pelX = s * 0.04;
    const lean = isPistol ? 0.06 + drop * 0.28 : 0.05 + drop * 0.13;

    const pose = makeStandingBase(pelY, lean, 0.14);
    pose.pelvis.set(pelX, pelY, pelZ);
    pose.ribcage.set(pelX, pelY + 0.44 * Math.cos(lean), pelZ + 0.44 * Math.sin(lean));
    pose.head.set(pelX, pelY + 0.64 * Math.cos(lean), pelZ + 0.64 * Math.sin(lean));

    const stanceFoot = new THREE.Vector3(s * 0.06, 0.094, 0.01);
    const stanceFwd = new THREE.Vector3(0, -0.34, 0.94).normalize();

    if (s > 0) {
      pose.footL.copy(stanceFoot);
      pose.footForwardL = stanceFwd;
      pose.kneePoleL.set(0.06, 0.28, 0.96).normalize();
      if (isPistol) {
        // Straight free right leg extended parallel to floor for authentic pistol squat
        const pistolDir = new THREE.Vector3(-0.06, -0.18 + drop * 0.24, 0.98).normalize();
        aimLeg(pose, 'R', pistolDir, pistolDir, new THREE.Vector3(0, 0.62, 0.78).normalize());
      } else {
        pose.footR.set(
          -0.14,
          THREE.MathUtils.lerp(0.28, 0.16, drop),
          THREE.MathUtils.lerp(0.36, 0.56, drop),
        );
        pose.footForwardR = new THREE.Vector3(0, 0.44, 0.9).normalize();
        pose.kneePoleR.set(-0.08, 0.84, 0.54).normalize();
      }
    } else {
      pose.footR.copy(stanceFoot);
      pose.footForwardR = stanceFwd;
      pose.kneePoleR.set(-0.06, 0.28, 0.96).normalize();
      pose.footL.set(
        0.14,
        THREE.MathUtils.lerp(0.28, 0.16, drop),
        THREE.MathUtils.lerp(0.36, 0.56, drop),
      );
      pose.footForwardL = new THREE.Vector3(0, 0.44, 0.9).normalize();
      pose.kneePoleL.set(0.08, 0.84, 0.54).normalize();
    }

    if (equip === 'dumbbells' || equip === 'kettlebell_dual') {
      pose.handL.set(pelX + 0.3, pelY - 0.02, pelZ + 0.1);
      pose.handR.set(pelX - 0.3, pelY - 0.02, pelZ + 0.1);
    } else if (equip === 'kettlebell_goblet' || equip === 'plate') {
      pose.handL.set(pelX + 0.09, pose.ribcage.y - 0.08, pose.ribcage.z + 0.18);
      pose.handR.set(pelX - 0.09, pose.ribcage.y - 0.08, pose.ribcage.z + 0.18);
    } else {
      const reachZ = isPistol ? 0.2 + drop * 0.32 : 0.16 + drop * 0.22;
      pose.handL.set(pelX + 0.18, pose.ribcage.y - 0.08 + drop * 0.06, pose.ribcage.z + reachZ);
      pose.handR.set(pelX - 0.18, pose.ribcage.y - 0.08 + drop * 0.06, pose.ribcage.z + reachZ);
    }
    pose.elbowPoleL.set(0.55, -0.65, -0.52).normalize();
    pose.elbowPoleR.set(-0.55, -0.65, -0.52).normalize();

    if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
    else clampPoseArms(pose);

    return { pose, phaseIndex, contraction01: 0.4 + drop * 0.55, cycle01 };
  }

  if (kind === 'tendon_bent_knee_soleus_achilles') {
    const isSlantSoleus = variant === 2;
    const isSingle = variant === 1 || isSlantSoleus;
    const lift = drive;
    const heelLift = lift * 0.125;

    if (isSlantSoleus) {
      // Reversed slantBoard (toes uphill +Z, heel low -Z) for deep bent-knee soleus eccentric
      const sb = eq.use('slantBoard');
      sb.root.position.set(0, 0, 0.08);
      sb.root.rotation.y = Math.PI;
    } else {
      eq.floorMat.visible = true;
    }

    const baseFootY = isSlantSoleus ? 0.1 : 0.024;
    const pelY = (isSlantSoleus ? 0.745 : 0.675) + heelLift;
    const pelZ = -0.1;
    const pelX = isSingle ? 0.03 : 0;
    const lean = 0.18;

    const pose = makeStandingBase(pelY, lean, 0.16);
    pose.pelvis.set(pelX, pelY, pelZ);
    pose.ribcage.set(pelX, pelY + 0.44 * Math.cos(lean), pelZ + 0.44 * Math.sin(lean));
    pose.head.set(pelX, pelY + 0.64 * Math.cos(lean), pelZ + 0.64 * Math.sin(lean));

    const tiptoeFwd = isSlantSoleus
      ? new THREE.Vector3(0, 0.32 - lift * 0.85, 0.94).normalize()
      : new THREE.Vector3(0, -lift * 0.72, 1).normalize();
    pose.footL.set(isSingle ? 0.08 : 0.16, baseFootY + heelLift, 0.05);
    pose.footForwardL = tiptoeFwd;
    pose.kneePoleL.set(0.08, 0.24, 0.97).normalize();

    if (isSingle) {
      pose.footR.set(-0.14, baseFootY + 0.3 + heelLift * 0.6, -0.3);
      pose.footForwardR = new THREE.Vector3(0, -0.65, 0.76).normalize();
      pose.kneePoleR.set(-0.08, -0.28, 0.96).normalize();
    } else {
      pose.footR.set(-0.16, baseFootY + heelLift, 0.05);
      pose.footForwardR = tiptoeFwd.clone();
      pose.kneePoleR.set(-0.08, 0.24, 0.97).normalize();
    }

    if (equip === 'kettlebell_goblet' || equip === 'plate' || equip === 'medicine_ball') {
      pose.handL.set(pelX + 0.09, pose.ribcage.y - 0.1, pose.ribcage.z + 0.19);
      pose.handR.set(pelX - 0.09, pose.ribcage.y - 0.1, pose.ribcage.z + 0.19);
    } else if (equip === 'dumbbell_single') {
      // Working right hand holds DB cleanly at side; left hand balances on hip
      pose.handR.set(pelX - 0.31, pelY + 0.02, pelZ + 0.1);
      pose.handL.set(pelX + 0.23, pelY + 0.12, pelZ + 0.08);
    } else if (equip === 'dumbbells' || equip === 'kettlebell_dual') {
      pose.handL.set(pelX + 0.31, pelY + 0.02, pelZ + 0.1);
      pose.handR.set(pelX - 0.31, pelY + 0.02, pelZ + 0.1);
    } else {
      pose.handL.set(pelX + 0.2, pose.ribcage.y - 0.12, pose.ribcage.z + 0.2);
      pose.handR.set(pelX - 0.2, pose.ribcage.y - 0.12, pose.ribcage.z + 0.2);
    }
    pose.elbowPoleL.set(0.58, -0.62, -0.52).normalize();
    pose.elbowPoleR.set(-0.58, -0.62, -0.52).normalize();

    if (equip !== 'none') {
      mountHeldEquipment(eq, pose, equip, {
        grip: 'neutral',
        activeSide: equip === 'dumbbell_single' ? 'R' : 'both',
      });
    } else {
      clampPoseArms(pose);
    }
    return { pose, phaseIndex, contraction01: 0.45 + lift * 0.5, cycle01 };
  }

  if (kind === 'tendon_rathleff_plantar_calf_raise') {
    const isBilateral = variant === 2;
    const isSlantAchilles = variant === 3;
    const isFlatGroundIso = variant === 4;
    const useLeft = variant === 1;

    // Rathleff protocol: sustained top windlass hold + slow eccentric lower
    const rathleffCurve = keyframes(t, [
      [0, 1],
      [0.26, 1],
      [0.74, 0],
    ]);
    const lift = (isHold ? (isFlatGroundIso ? 0.55 : 0.92) + sin * 0.04 : rathleffCurve) * rom;

    if (isSlantAchilles) {
      // Straight-knee mid-portion Achilles eccentric on reversed slantBoard (toes uphill)
      const sb = eq.use('slantBoard');
      sb.root.position.set(0, 0, 0.08);
      sb.root.rotation.y = Math.PI;

      const pelvisY = 0.955 + lift * 0.11;
      const pose = makeStandingBase(pelvisY, 0.03, 0.12);
      pose.pelvis.z = -0.02;
      pose.ribcage.set(0, pelvisY + 0.44, -0.01);
      pose.head.set(0, pelvisY + 0.64, -0.005);

      pose.footR.set(-0.07, 0.105 + lift * 0.1, 0.01);
      pose.footForwardR = new THREE.Vector3(0, 0.34 - lift * 0.8, 0.94).normalize();
      pose.footL.set(0.12, 0.34 + lift * 0.1, -0.3);
      pose.footForwardL = new THREE.Vector3(0, -0.65, 0.76).normalize();
      pose.handL.set(0.28, pelvisY - 0.04, 0.01);
      pose.handR.set(-0.28, pelvisY - 0.04, 0.01);
      return { pose, phaseIndex, contraction01: 0.42 + lift * 0.52, cycle01 };
    }

    if (isFlatGroundIso) {
      // Flat-ground unilateral plantar-fascia mid-range windlass isometric hold with rolled towel under toes
      eq.floorMat.visible = true;
      const towel = eq.use('rolledTowel');
      towel.root.position.set(-0.07, 0.024, 0.185);
      towel.root.scale.set(1, 0.65, 0.85);

      const pelvisY = 0.91 + lift * 0.09;
      const pose = makeStandingBase(pelvisY, 0.02, 0.12);
      pose.pelvis.z = -0.04;
      pose.ribcage.set(0, pelvisY + 0.44, -0.035);
      pose.head.set(0, pelvisY + 0.64, -0.03);

      pose.footR.set(-0.07, 0.03 + lift * 0.09, -0.04);
      pose.footForwardR = new THREE.Vector3(0, -lift * 0.55, 1).normalize();
      pose.footL.set(0.11, 0.22 + lift * 0.08, -0.22);
      pose.footForwardL = new THREE.Vector3(0, -0.65, 0.76).normalize();
      pose.handL.set(0.27, pelvisY - 0.04, -0.01);
      pose.handR.set(-0.27, pelvisY - 0.04, -0.01);
      return { pose, phaseIndex, contraction01: 0.75 + Math.abs(sin) * 0.12, cycle01 };
    }

    eq.calfBlock.visible = true;
    eq.calfBlock.position.set(0, 0.066, 0.17);
    // Compact rolled towel at the front toe-line of the step block for the Rathleff hallux windlass
    const towel = eq.use('rolledTowel');
    towel.root.position.set(0, 0.118, 0.22);

    const pelvisY = 0.96 + lift * 0.14;
    const pose = makeStandingBase(pelvisY, 0.02, 0.12);
    pose.pelvis.z = -0.04;
    pose.ribcage.set(0, pelvisY + 0.44, -0.035);
    pose.head.set(0, pelvisY + 0.64, -0.03);

    const workFwd = new THREE.Vector3(0, 0.22 - lift * 0.62, 1).normalize();
    const tuckFwd = new THREE.Vector3(0, -0.65, 0.76).normalize();

    if (isBilateral) {
      pose.footL.set(0.11, 0.122 + lift * 0.12, -0.04);
      pose.footForwardL = workFwd;
      pose.footR.set(-0.11, 0.122 + lift * 0.12, -0.04);
      pose.footForwardR = workFwd.clone();
    } else if (useLeft) {
      pose.footL.set(0.07, 0.122 + lift * 0.12, -0.04);
      pose.footForwardL = workFwd;
      pose.footR.set(-0.1, 0.34 + lift * 0.12, -0.32);
      pose.footForwardR = tuckFwd;
    } else {
      pose.footR.set(-0.07, 0.122 + lift * 0.12, -0.04);
      pose.footForwardR = workFwd;
      pose.footL.set(0.1, 0.34 + lift * 0.12, -0.32);
      pose.footForwardL = tuckFwd;
    }

    pose.handL.set(0.28, pelvisY - 0.04, -0.01);
    pose.handR.set(-0.28, pelvisY - 0.04, -0.01);
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';

    if (equip !== 'none') {
      mountHeldEquipment(eq, pose, equip, {
        activeSide: isBilateral ? 'both' : useLeft ? 'L' : 'R',
        grip: 'neutral',
      });
    }
    return { pose, phaseIndex, contraction01: 0.4 + lift * 0.55, cycle01 };
  }

  if (kind === 'tendon_ankle_4way_eversion_band') {
    eq.floorMat.visible = true;
    const band = eq.use('resistanceBand');
    const isInversion = variant === 1;
    const isCompass = variant === 2;

    const lean = -0.14;
    const pelvis = new THREE.Vector3(0, 0.135, -0.22);
    const ribcage = new THREE.Vector3(
      0,
      pelvis.y + 0.44 * Math.cos(lean),
      pelvis.z + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(
      0,
      pelvis.y + 0.64 * Math.cos(lean),
      pelvis.z + 0.64 * Math.sin(lean),
    );
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_NX);

    let footX: number;
    let footFwdR: THREE.Vector3;
    let compassPhase = phaseIndex;

    if (isCompass) {
      // 4-Way Compass: Q0 Dorsiflexion, Q1 Plantarflexion, Q2 Inversion, Q3 Eversion
      const rad4 = t * Math.PI * 2;
      const df = Math.max(0, Math.sin(rad4));
      const pf = Math.max(0, -Math.sin(rad4));
      const inv = Math.max(0, Math.cos(rad4));
      const ev = Math.max(0, -Math.cos(rad4));
      footX = -0.15 + (inv - ev) * 0.05;
      footFwdR = new THREE.Vector3(
        (inv - ev) * 0.62,
        0.74 + df * 0.22 - pf * 0.58,
        0.34 + pf * 0.65 - df * 0.2,
      ).normalize();
      compassPhase = Math.min(3, Math.floor(t * 4)) as 0 | 1 | 2 | 3;
    } else {
      const sweep = drive;
      footX = isInversion
        ? THREE.MathUtils.lerp(-0.19, -0.09, sweep)
        : THREE.MathUtils.lerp(-0.11, -0.21, sweep);
      const toeX = isInversion
        ? THREE.MathUtils.lerp(-0.18, 0.64, sweep)
        : THREE.MathUtils.lerp(0.16, -0.64, sweep);
      footFwdR = new THREE.Vector3(toeX, 0.78, 0.32).normalize();
    }

    const footR = new THREE.Vector3(footX, 0.088, 0.58);
    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(0.32, 0.036, -0.26),
      handR: new THREE.Vector3(-0.32, 0.036, -0.26),
      footL: new THREE.Vector3(0.24, 0.028, 0.24),
      footR,
      elbowPoleL: new THREE.Vector3(0.55, 0.25, -0.79).normalize(),
      elbowPoleR: new THREE.Vector3(-0.55, 0.25, -0.79).normalize(),
      kneePoleL: new THREE.Vector3(0.2, 0.92, 0.34).normalize(),
      kneePoleR: new THREE.Vector3(-0.06, 0.98, 0.18).normalize(),
      footForwardL: V_Z.clone(),
      footForwardR: footFwdR,
      headForward: new THREE.Vector3(-0.08, -0.36, 0.93).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: V_Y.clone(),
      handPalmNormalR: V_Y.clone(),
    };

    const forefoot = footR.clone().addScaledVector(footFwdR, 0.13);
    const postPos = isCompass
      ? new THREE.Vector3(-0.15, 0, 1.15)
      : isInversion
        ? new THREE.Vector3(-0.78, 0, 0.62)
        : new THREE.Vector3(0.64, 0, 0.62);
    const anchor = placeBandPostAnchor(eq, postPos, 0.18, forefoot);
    const sideSign = isInversion ? -1 : 1;
    positionBandBetween(band, [
      anchor,
      forefoot.clone().add(new THREE.Vector3(isCompass ? 0.03 : sideSign * 0.048, 0.015, 0.02)),
      forefoot.clone().add(new THREE.Vector3(isCompass ? -0.03 : sideSign * 0.048, -0.015, -0.02)),
      anchor,
    ]);

    return { pose, phaseIndex: compassPhase, contraction01: 0.45 + drive * 0.5, cycle01 };
  }

  if (kind === 'tendon_short_foot_big_toe_iso') {
    const isFlatFloor = variant === 2 || variant === 3;
    const isStaggered = variant === 1 || variant === 3;
    if (isFlatFloor) {
      eq.floorMat.visible = true;
    } else {
      eq.use('balancePad');
    }

    const dome = (isHold ? 0.8 + sin * 0.12 : wave) * rom;
    const swayX = sin * (isFlatFloor ? 0.008 : 0.015) * rom;
    const swayZ = cos * (isFlatFloor ? 0.006 : 0.012) * rom;
    const archLift = dome * 0.014;
    const surfaceY = isFlatFloor ? 0.024 : 0.056;
    const pelY = (isFlatFloor ? 0.86 : 0.89) + archLift;
    const lean = 0.06;

    const pose = makeStandingBase(pelY, lean, 0.15);
    pose.pelvis.set(0.03 + swayX, pelY, swayZ);
    pose.ribcage.set(
      0.02 + swayX * 0.7,
      pelY + 0.44 * Math.cos(lean),
      swayZ + 0.44 * Math.sin(lean),
    );
    pose.head.set(0.01 + swayX * 0.5, pelY + 0.64 * Math.cos(lean), swayZ + 0.64 * Math.sin(lean));

    pose.footL.set(isStaggered ? 0.08 : 0.04, surfaceY + archLift * 0.7, 0.01);
    pose.footForwardL = new THREE.Vector3(sin * 0.025, -dome * 0.07, 1).normalize();
    pose.kneePoleL.set(0.08, 0.28, 0.96).normalize();

    if (isStaggered) {
      pose.footR.set(-0.15, isFlatFloor ? 0.024 : 0.02, -0.34);
      pose.footForwardR = new THREE.Vector3(0, -0.55, 0.84).normalize();
      pose.kneePoleR.set(-0.08, 0.2, 0.98).normalize();
    } else {
      pose.footR.set(-0.15, 0.22 + cos * 0.018, 0.12);
      pose.footForwardR = new THREE.Vector3(0, -0.25, 0.97).normalize();
      pose.kneePoleR.set(-0.08, 0.55, 0.83).normalize();
    }

    pose.handL.set(0.33, pelY + 0.08 + cos * 0.018, 0.12);
    pose.handR.set(-0.33, pelY + 0.08 - cos * 0.018, 0.12);
    pose.elbowPoleL.set(0.74, -0.45, -0.5).normalize();
    pose.elbowPoleR.set(-0.74, -0.45, -0.5).normalize();

    if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
    else clampPoseArms(pose);

    return { pose, phaseIndex, contraction01: 0.62 + dome * 0.3, cycle01 };
  }

  if (kind === 'tendon_copenhagen_adductor_plank') {
    eq.floorMat.visible = true;
    eq.flatBench.visible = true;
    const isShortLever = variant === 1;
    const isTopPulse = variant === 2;
    const benchLocalZ = isShortLever ? -0.44 : -0.76;

    const lift = isTopPulse ? 0.82 + 0.18 * (0.5 + 0.5 * Math.sin(t * Math.PI * 4)) : drive;
    const pelY = THREE.MathUtils.lerp(isShortLever ? 0.52 : 0.48, 0.565, lift) + br * 0.4;
    const ribY = THREE.MathUtils.lerp(0.55, 0.57, lift) + br * 0.4;
    const headY = THREE.MathUtils.lerp(0.575, 0.595, lift) + br * 0.4;

    const pelvis = new THREE.Vector3(0, pelY, -0.01);
    const ribcage = new THREE.Vector3(0, ribY, 0.43);
    const head = new THREE.Vector3(0, headY, 0.63);

    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward: V_X.clone(),
      torsoRight: new THREE.Vector3(0, -1, 0),
      handL: new THREE.Vector3(0, ribY + 0.73, 0.43),
      handR: new THREE.Vector3(0.25, 0.095, 0.43),
      // Short-lever bends both top knee (resting on bench) and bottom knee (~90 deg tucked behind)
      footL: isShortLever
        ? new THREE.Vector3(-0.38, 0.505, -0.44)
        : new THREE.Vector3(0, 0.495, -0.83),
      footR: isShortLever
        ? new THREE.Vector3(-0.32, THREE.MathUtils.lerp(0.15, 0.24, lift), -0.34)
        : new THREE.Vector3(0.02, THREE.MathUtils.lerp(0.11, 0.21, lift), -0.79),
      elbowPoleL: new THREE.Vector3(-0.2, 0, -0.95).normalize(),
      elbowPoleR: new THREE.Vector3(-0.62, -0.78, 0).normalize(),
      kneePoleL: isShortLever ? new THREE.Vector3(0.95, 0.15, -0.26).normalize() : V_X.clone(),
      kneePoleR: isShortLever ? new THREE.Vector3(0.95, 0.14, 0.26).normalize() : V_X.clone(),
      handPostureL: 'neutral',
      handPostureR: 'flat',
      handPalmNormalR: V_Y.clone(),
      handForwardR: V_X.clone(),
    };
    // Rotate sideways along X so chest faces +Z toward the 3/4 camera (never looking straight down skull)
    transformPoseWorld(pose, 0, 0, 0, -Math.PI / 2);
    eq.flatBench.rotation.y = 0;
    eq.flatBench.position.set(-benchLocalZ, 0, 0);
    return { pose, phaseIndex, contraction01: 0.6 + lift * 0.35, cycle01 };
  }

  if (kind === 'tendon_single_leg_wall_sit_iso') {
    eq.use('studioWall');
    const s = variant === 1 ? -1 : 1;
    const pelY = 0.5 + br;

    const pose = makeSeatedBase(pelY, -0.268, 0, 0.15, 0.13);
    if (s > 0) {
      pose.footL.set(0.12, 0.004, 0.15);
      pose.kneePoleL.set(0.06, 0.25, 0.96).normalize();
      const extDir = new THREE.Vector3(-0.05, -0.04 + sin * 0.014 * rom, 0.998).normalize();
      aimLeg(pose, 'R', extDir, extDir, new THREE.Vector3(0, 0.95, 0.31).normalize());
    } else {
      pose.footR.set(-0.12, 0.004, 0.15);
      pose.kneePoleR.set(-0.06, 0.25, 0.96).normalize();
      const extDir = new THREE.Vector3(0.05, -0.04 + sin * 0.014 * rom, 0.998).normalize();
      aimLeg(pose, 'L', extDir, extDir, new THREE.Vector3(0, 0.95, 0.31).normalize());
    }

    if (equip !== 'none') {
      pose.handL.set(0.11, pose.ribcage.y - 0.08, pose.ribcage.z + 0.2);
      pose.handR.set(-0.11, pose.ribcage.y - 0.08, pose.ribcage.z + 0.2);
      pose.elbowPoleL.set(0.65, -0.68, 0.32).normalize();
      pose.elbowPoleR.set(-0.65, -0.68, 0.32).normalize();
      mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
    } else {
      pose.handL.set(0.28, 0.58 + br, -0.34);
      pose.handR.set(-0.28, 0.58 + br, -0.34);
      pose.elbowPoleL.set(0.75, -0.58, 0.3).normalize();
      pose.elbowPoleR.set(-0.75, -0.58, 0.3).normalize();
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = V_Z.clone();
      pose.handPalmNormalR = V_Z.clone();
    }
    return { pose, phaseIndex, contraction01: 0.82 + Math.abs(sin) * 0.12, cycle01 };
  }

  // 'tendon_single_leg_hip_thrust_bridge'
  const isFloorBridge = variant === 1 || variant === 2;
  const isCookLift = variant === 2;
  const isKasTopRange = variant === 3;
  const lift = isKasTopRange ? 0.58 + 0.42 * drive : drive;

  if (isFloorBridge) {
    eq.floorMat.visible = true;
    const pelvis = new THREE.Vector3(0, 0.13 + lift * (isCookLift ? 0.19 : 0.225), 0.06);
    const ribcage = new THREE.Vector3(0, 0.148 + lift * 0.036, -0.37);
    const head = new THREE.Vector3(0, 0.168, -0.57);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_NX);

    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL: new THREE.Vector3(0.34, 0.042, -0.06),
      handR: new THREE.Vector3(-0.34, 0.042, -0.06),
      footL: new THREE.Vector3(0.11, 0.026, 0.56),
      footR: new THREE.Vector3(-0.14, 0.44, 0.34),
      elbowPoleL: new THREE.Vector3(0.84, 0.18, -0.45).normalize(),
      elbowPoleR: new THREE.Vector3(-0.84, 0.18, -0.45).normalize(),
      kneePoleL: new THREE.Vector3(0.08, 0.92, 0.38).normalize(),
      kneePoleR: new THREE.Vector3(-0.1, 0.85, -0.5).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: V_Y.clone(),
      handPalmNormalR: V_Y.clone(),
    };

    if (isCookLift) {
      // Gray Cook Hip Lift: right knee hugged tightly toward chest with BOTH hands locking lumbar spine
      const thighDirR = torsoForward
        .clone()
        .multiplyScalar(0.86)
        .add(new THREE.Vector3(-0.08, 0.18, -0.46))
        .normalize();
      const shinDirR = new THREE.Vector3(-0.06, -0.18, 0.98).normalize();
      aimLeg(pose, 'R', thighDirR, shinDirR, new THREE.Vector3(0, 0.92, 0.38).normalize());

      const solved = solveRig(pose);
      const kneeR = solved.R.knee;
      // Both hands clasp gently around top/sides of the tucked right shin/knee
      pose.handL.copy(kneeR).add(new THREE.Vector3(0.09, 0.05, 0.04));
      pose.handR.copy(kneeR).add(new THREE.Vector3(-0.09, 0.05, 0.04));
      pose.elbowPoleL.set(0.86, 0.12, -0.48).normalize();
      pose.elbowPoleR.set(-0.86, 0.12, -0.48).normalize();
      pose.handPostureL = 'grip';
      pose.handPostureR = 'grip';
      clampPoseArms(pose);

      if (equip === 'band_hands' || equip === 'band_floor' || equip === 'band_mid') {
        const band = eq.use('resistanceBand');
        // Resistance band arched visibly across hip crease to studio floor anchors
        positionBandBetween(band, [
          new THREE.Vector3(0.42, 0.03, 0.08),
          pelvis.clone().add(new THREE.Vector3(0.14, 0.19, 0.02)),
          pelvis.clone().add(new THREE.Vector3(-0.14, 0.19, 0.02)),
          new THREE.Vector3(-0.42, 0.03, 0.08),
        ]);
      }
      return { pose, phaseIndex, contraction01: 0.48 + lift * 0.48, cycle01 };
    }

    const thighDirR = torsoForward
      .clone()
      .multiplyScalar(0.88)
      .add(new THREE.Vector3(-0.12, 0, 0.44))
      .normalize();
    const shinDirR = new THREE.Vector3(-0.08, 0.36 + lift * 0.12, 0.92).normalize();
    aimLeg(pose, 'R', thighDirR, shinDirR, new THREE.Vector3(0, 0.92, 0.38).normalize());

    if (equip === 'dumbbell_single') {
      const spineUp = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
      pose.handL
        .copy(pelvis)
        .addScaledVector(torsoForward, 0.21)
        .addScaledVector(spineUp, 0.06)
        .add(new THREE.Vector3(0.12, 0, 0));
      pose.elbowPoleL.set(0.78, -0.25, -0.56).normalize();
      pose.handPostureL = 'grip';
      clampPoseArms(pose);
      eq.dumbbellL.visible = true;
      syncDumbbellToGrip(pose, 'L', eq.dumbbellL, V_X);
    } else if (equip !== 'none') {
      const loadPt = pelvis.clone().addScaledVector(torsoForward, 0.16);
      pose.handL.set(0.28, loadPt.y, loadPt.z - 0.03);
      pose.handR.set(-0.28, loadPt.y, loadPt.z - 0.03);
      pose.handPostureL = 'grip';
      pose.handPostureR = 'grip';
      mountHeldEquipment(eq, pose, equip);
    }
    return { pose, phaseIndex, contraction01: 0.45 + lift * 0.5, cycle01 };
  }

  // variant === 0 (or 3 = Kas): Upper back on flatBench single-leg hip thrust
  eq.flatBench.visible = true;
  eq.flatBench.rotation.y = Math.PI / 2;
  eq.flatBench.position.set(0, 0, -0.34);

  const ribcage = new THREE.Vector3(0, 0.525, -0.14);
  const torsoAng = -0.56 + lift * 0.62;
  const pelvis = new THREE.Vector3(
    0,
    ribcage.y + 0.44 * Math.sin(torsoAng),
    ribcage.z + 0.44 * Math.cos(torsoAng),
  );
  const spine = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
  const torsoRight = V_NX.clone();
  const torsoForward = new THREE.Vector3().crossVectors(spine, torsoRight).normalize();
  const head = ribcage.clone().addScaledVector(spine, 0.19).addScaledVector(torsoForward, 0.08);

  const pose: RigPose = {
    pelvis,
    ribcage,
    head,
    torsoForward,
    torsoRight,
    handL: new THREE.Vector3(0.4, 0.58, -0.3),
    handR: new THREE.Vector3(-0.4, 0.58, -0.3),
    footL: new THREE.Vector3(0.11, 0.004, 0.55),
    footR: new THREE.Vector3(-0.16, 0.5, 0.45),
    elbowPoleL: new THREE.Vector3(0.88, 0.22, -0.42).normalize(),
    elbowPoleR: new THREE.Vector3(-0.88, 0.22, -0.42).normalize(),
    kneePoleL: new THREE.Vector3(0.08, 0.85, 0.52).normalize(),
    kneePoleR: new THREE.Vector3(-0.14, 0.85, -0.5).normalize(),
    footForwardL: V_Z.clone(),
    handPostureL: 'flat',
    handPostureR: 'flat',
    handPalmNormalL: V_Y.clone(),
    handPalmNormalR: V_Y.clone(),
  };

  const hasBar = equip === 'barbell' || equip === 'ez_bar';
  const thighDirR = hasBar
    ? torsoForward
        .clone()
        .multiplyScalar(0.54)
        .add(new THREE.Vector3(-0.22, 0, 0.81))
        .normalize()
    : torsoForward
        .clone()
        .multiplyScalar(0.82)
        .add(new THREE.Vector3(-0.14, 0, 0.55))
        .normalize();
  const shinDirR = new THREE.Vector3(-0.12, -0.1 + lift * 0.28, 0.95).normalize();
  aimLeg(pose, 'R', thighDirR, shinDirR, new THREE.Vector3(0, 0.9, 0.43).normalize());

  if (hasBar) {
    const barCenter = pelvis
      .clone()
      .addScaledVector(torsoForward, 0.145)
      .addScaledVector(spine, 0.04);
    pose.handL.set(0.3, barCenter.y, barCenter.z);
    pose.handR.set(-0.3, barCenter.y, barCenter.z);
    pose.elbowPoleL.set(0.68, -0.5, -0.52).normalize();
    pose.elbowPoleR.set(-0.68, -0.5, -0.52).normalize();
    pose.handPostureL = 'grip';
    pose.handPostureR = 'grip';
    mountHeldEquipment(eq, pose, equip, { grip: 'pronated' });
  } else if (equip === 'dumbbell_single') {
    const dbPos = pelvis
      .clone()
      .addScaledVector(torsoForward, 0.21)
      .addScaledVector(spine, 0.07)
      .add(new THREE.Vector3(0.12, 0, 0));
    pose.handL.copy(dbPos);
    pose.elbowPoleL.set(0.78, -0.35, -0.52).normalize();
    pose.handPostureL = 'grip';
    clampPoseArms(pose);
    eq.dumbbellL.visible = true;
    syncDumbbellToGrip(pose, 'L', eq.dumbbellL, V_X);
  } else if (equip === 'band_hands' || equip === 'band_floor' || equip === 'band_mid') {
    // Anchored band stretched visibly above hip crease down to studio floor pegs
    const band = eq.use('resistanceBand');
    const hipTop = pelvis.clone().addScaledVector(torsoForward, 0.185);
    pose.handL.set(0.22, hipTop.y, hipTop.z);
    pose.handR.set(-0.22, hipTop.y, hipTop.z);
    pose.elbowPoleL.set(0.72, -0.45, -0.52).normalize();
    pose.elbowPoleR.set(-0.72, -0.45, -0.52).normalize();
    pose.handPostureL = 'grip';
    pose.handPostureR = 'grip';
    clampPoseArms(pose);
    positionBandBetween(band, [
      new THREE.Vector3(0.46, 0.025, 0.2),
      pose.handL,
      hipTop.clone().add(new THREE.Vector3(0, 0.02, 0)),
      pose.handR,
      new THREE.Vector3(-0.46, 0.025, 0.2),
    ]);
  } else if (equip !== 'none') {
    const loadCenter = pelvis
      .clone()
      .addScaledVector(torsoForward, 0.145)
      .addScaledVector(spine, 0.03);
    pose.handL.set(0.18, loadCenter.y, loadCenter.z);
    pose.handR.set(-0.18, loadCenter.y, loadCenter.z);
    pose.handPostureL = 'grip';
    pose.handPostureR = 'grip';
    mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
  }
  return { pose, phaseIndex, contraction01: 0.45 + lift * 0.5, cycle01 };
}
