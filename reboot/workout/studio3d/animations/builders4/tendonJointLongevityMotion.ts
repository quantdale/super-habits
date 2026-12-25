import * as THREE from 'three';
import {
  aimArm,
  aimLeg,
  applyBarGrip,
  computeCurvedSpineMid,
  easeInOut,
  keyframes,
  makeSeatedBase,
  makeStandingBase,
  positionBandBehindKnee,
  positionBandBetween,
  positionBarBetween,
  positionLandmineTo,
  syncDualDumbbellsToGrip,
  syncDumbbellToGrip,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  clampPoseArms,
  makeHalfKneelingBase,
  makeTallKneelingBase,
  mountHeldEquipment,
  transformPoseWorld,
  V_NX,
  V_X,
  V_Y,
  V_Z,
  type HeldEquipKind,
} from '@/reboot/workout/studio3d/animations/builders/common';
import { solveArm, solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

export type TendonJointLongevityKind =
  // Racket Elbow, Forearm & Wrist Tendon Armor (5)
  | 'tendon_tyler_twist_eccentric'
  | 'tendon_offset_hammer_pronation_supination'
  | 'tendon_radial_ulnar_deviation_lever'
  | 'tendon_wrist_extensor_iso_eccentric'
  | 'tendon_nerve_glide_floss'
  // Rotator Cuff, Scapular & Posterior-Shoulder Deceleration Armor (5)
  | 'tendon_90_90_cuff_er_catch'
  | 'tendon_side_lying_sleeper_stretch'
  | 'tendon_side_lying_powell_er'
  | 'tendon_serratus_foam_wall_slide'
  | 'tendon_prone_incline_ytwl_cuff'
  // Knee (Patellar), Achilles (Gastroc + Soleus), Plantar, Ankle & Hip-Adductor Armor (9)
  | 'tendon_spanish_squat_iso'
  | 'tendon_slant_board_decline_single_leg'
  | 'tendon_bent_knee_soleus_achilles'
  | 'tendon_rathleff_plantar_calf_raise'
  | 'tendon_ankle_4way_eversion_band'
  | 'tendon_short_foot_big_toe_iso'
  | 'tendon_copenhagen_adductor_plank'
  | 'tendon_single_leg_wall_sit_iso'
  | 'tendon_single_leg_hip_thrust_bridge'
  // True Stance & Prop Defect-Repair Postures (5)
  | 'kneeling_true_half_kneel_press_pull'
  | 'kneeling_true_tall_kneel_rotation_mace'
  | 'stability_ball_supine_press_fly'
  | 'stability_ball_prone_hyper_extension'
  | 'floor_true_l_sit_v_sit_compression';

export type TendonJointLongevitySpec = {
  kind: TendonJointLongevityKind;
  equip?: HeldEquipKind;
  rom?: number;
  isHold?: boolean;
  variant?: number;
};

/**
 * Builds an orthonormal torso frame `(torsoForward, torsoRight)` strictly perpendicular to
 * `spineDir = normalize(ribcage - pelvis)` and rotated by `twistRad` around `spineDir`.
 */
function buildOrthoTorsoFrame(
  pelvis: THREE.Vector3,
  ribcage: THREE.Vector3,
  rightHint: THREE.Vector3,
  twistRad = 0,
): { spineDir: THREE.Vector3; torsoForward: THREE.Vector3; torsoRight: THREE.Vector3 } {
  const spineDir = new THREE.Vector3().subVectors(ribcage, pelvis);
  if (spineDir.lengthSq() < 1e-6) spineDir.set(0, 1, 0);
  else spineDir.normalize();

  const baseRight = rightHint.clone().addScaledVector(spineDir, -rightHint.dot(spineDir));
  if (baseRight.lengthSq() < 1e-5) baseRight.set(-1, 0, 0);
  baseRight.normalize();

  const baseFwd = new THREE.Vector3().crossVectors(spineDir, baseRight).normalize();
  const c = Math.cos(twistRad);
  const s = Math.sin(twistRad);
  const torsoForward = baseFwd.clone().multiplyScalar(c).addScaledVector(baseRight, -s).normalize();
  const torsoRight = baseRight.clone().multiplyScalar(c).addScaledVector(baseFwd, s).normalize();
  return { spineDir, torsoForward, torsoRight };
}

/** Positions a compact leverage stick (`mobilityDowel`) in one hand as an offset forearm hammer. */
function mountOffsetLeverageStick(
  dowelRoot: THREE.Object3D,
  pose: RigPose,
  side: 'L' | 'R',
  thumbDir: THREE.Vector3,
  offsetAlongThumb = 0.15,
): void {
  const { hand, handDir: forearmDir } = solveArm(pose, side);
  const shaft = thumbDir.clone().addScaledVector(forearmDir, -thumbDir.dot(forearmDir));
  if (shaft.lengthSq() < 1e-4) shaft.set(0, 1, 0);
  shaft.normalize();

  dowelRoot.scale.set(0.38, 1.15, 1.15);
  dowelRoot.quaternion.setFromUnitVectors(V_X, shaft);
  dowelRoot.position.copy(hand).addScaledVector(shaft, offsetAlongThumb);

  if (side === 'L') {
    pose.handGripAxisL = shaft.clone().negate();
  } else {
    pose.handGripAxisR = shaft.clone();
  }
}

export function createTendonJointLongevityEvaluator(
  spec: TendonJointLongevitySpec,
): ExerciseEvaluator {
  const { kind, equip = 'none', rom = 1, isHold = false, variant = 0 } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const t = ((cycle01 % 1) + 1) % 1;
    const rad = t * Math.PI * 2;
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);
    const wave = 0.5 - 0.5 * cos;
    const br = sin * 0.01;
    const d = (isHold ? 0.82 + sin * 0.04 : depth) * rom;
    const drive = (isHold ? 0.84 + sin * 0.04 : 1 - depth) * rom;

    // =======================================================================
    // 1. RACKET ELBOW, FOREARM & WRIST TENDON ARMOR (5)
    // =======================================================================

    if (kind === 'tendon_tyler_twist_eccentric') {
      eq.floorMat.visible = true;
      const unroll = d; // 0 = loaded twist in front of chest, 1 = extended eccentric wrist release
      const isReverse = variant === 1;
      const pose = makeStandingBase(0.88 + br * 0.4, 0.03, 0.17);
      const handZ = THREE.MathUtils.lerp(0.36, 0.48, unroll);
      const handY = THREE.MathUtils.lerp(1.18, 1.13, unroll) + br * 0.5;
      const tiltY = (1 - unroll) * 0.025 * (isReverse ? -1 : 1);

      pose.handL.set(0.14, handY - tiltY, handZ);
      pose.handR.set(-0.14, handY + tiltY, handZ);
      pose.elbowPoleL.set(0.72, -0.52, -0.46).normalize();
      pose.elbowPoleR.set(-0.72, -0.52, -0.46).normalize();

      // Working right wrist unrolls smoothly from loaded extension -> flexion (or reverse for medial epicondyle)
      const wristAngR = isReverse
        ? THREE.MathUtils.lerp(0.55, -0.48, unroll)
        : THREE.MathUtils.lerp(0.58, -0.46, unroll);
      const wristAngL = isReverse ? 0.34 - unroll * 0.12 : -0.28 + unroll * 0.1;
      pose.knucklesR = new THREE.Vector3(0, Math.sin(wristAngR), Math.cos(wristAngR)).normalize();
      pose.knucklesL = new THREE.Vector3(0, Math.sin(wristAngL), Math.cos(wristAngL)).normalize();

      clampPoseArms(pose);
      if (equip === 'none' || equip === 'dowel') {
        const flexBar = eq.use('mobilityDowel');
        flexBar.root.scale.set(0.31, 1.35, 1.35);
        positionBarBetween(flexBar.root, pose.handR, pose.handL);
        applyBarGrip(pose, isReverse ? 'supinated' : 'pronated');
      } else {
        mountHeldEquipment(eq, pose, equip, {
          grip: isReverse ? 'supinated' : 'pronated',
        });
      }
      return { pose, phaseIndex, contraction01: 0.45 + unroll * 0.5, cycle01 };
    }

    if (kind === 'tendon_offset_hammer_pronation_supination') {
      eq.flatBench.visible = true;
      const pose = makeSeatedBase(0.615, 0.18, 0.1, 0.7, 0.25);
      // Calm resting left hand above left knee
      pose.handL.set(0.24, 0.65, 0.48);
      pose.elbowPoleL.set(0.56, -0.48, -0.67).normalize();
      pose.handPostureL = 'flat';
      pose.handPalmNormalL = V_Y.clone();
      pose.handForwardL = V_Z.clone();

      // Working right forearm supported horizontally forward over right thigh
      pose.handR.set(-0.23, 0.73, 0.58);
      pose.elbowPoleR.set(-0.18, -0.88, -0.44).normalize();

      // 160-degree pronation (+1.40 rad, thumb +X) <-> supination (-1.40 rad, thumb -X) arc
      const rotAngle = (isHold ? 0.95 + sin * 0.08 : sin * 1.4) * rom;
      const thumbDir = new THREE.Vector3(Math.sin(rotAngle), Math.cos(rotAngle), 0).normalize();
      clampPoseArms(pose);

      if (equip === 'dowel' || equip === 'none') {
        const dowel = eq.use('mobilityDowel');
        mountOffsetLeverageStick(dowel.root, pose, 'R', thumbDir, 0.15);
      } else if (equip === 'dumbbell_single' || equip === 'dumbbells') {
        eq.dumbbellR.visible = true;
        syncDumbbellToGrip(pose, 'R', eq.dumbbellR, thumbDir);
      } else {
        mountHeldEquipment(eq, pose, equip, { activeSide: 'R', grip: 'neutral' });
      }
      pose.handRollR = rotAngle;
      return { pose, phaseIndex, contraction01: 0.45 + Math.abs(sin) * 0.5, cycle01 };
    }

    if (kind === 'tendon_radial_ulnar_deviation_lever') {
      eq.flatBench.visible = true;
      const pose = makeSeatedBase(0.615, 0.18, 0.1, 0.7, 0.25);
      pose.handL.set(0.24, 0.65, 0.48);
      pose.elbowPoleL.set(0.56, -0.48, -0.67).normalize();
      pose.handPostureL = 'flat';
      pose.handPalmNormalL = V_Y.clone();
      pose.handForwardL = V_Z.clone();

      // Neutral thumb-up posture tilting wrist up (radial) and down (ulnar)
      const devAngle = isHold
        ? (0.36 + sin * 0.05) * rom
        : THREE.MathUtils.lerp(0.46, -0.42, depth) * rom;
      pose.handR.set(-0.23, 0.73 + Math.sin(devAngle) * 0.016, 0.58);
      pose.elbowPoleR.set(-0.18, -0.88, -0.44).normalize();
      pose.knucklesR = new THREE.Vector3(0, Math.sin(devAngle), Math.cos(devAngle)).normalize();

      const thumbDir = new THREE.Vector3(0, Math.cos(devAngle), -Math.sin(devAngle)).normalize();
      clampPoseArms(pose);

      if (equip === 'dowel' || equip === 'none') {
        const dowel = eq.use('mobilityDowel');
        mountOffsetLeverageStick(dowel.root, pose, 'R', thumbDir, 0.14);
      } else if (equip === 'dumbbell_single' || equip === 'dumbbells') {
        eq.dumbbellR.visible = true;
        syncDumbbellToGrip(pose, 'R', eq.dumbbellR, thumbDir);
      } else {
        mountHeldEquipment(eq, pose, equip, { activeSide: 'R', grip: 'neutral' });
      }
      return { pose, phaseIndex, contraction01: 0.45 + drive * 0.5, cycle01 };
    }

    if (kind === 'tendon_wrist_extensor_iso_eccentric') {
      eq.flatBench.visible = true;
      const pose = makeSeatedBase(0.615, 0.18, 0.1, 0.7, 0.25);
      pose.handL.set(0.24, 0.65, 0.48);
      pose.elbowPoleL.set(0.56, -0.48, -0.67).normalize();
      pose.handPostureL = 'flat';
      pose.handPalmNormalL = V_Y.clone();
      pose.handForwardL = V_Z.clone();

      // 30-deg analgesic isometric hold or slow 3-1-3 wrist extension eccentric
      const holdIso = isHold || variant === 1;
      const extAngle = holdIso
        ? (0.52 + sin * 0.04) * rom
        : THREE.MathUtils.lerp(0.6, -0.5, depth) * rom;

      pose.handR.set(-0.23, 0.725 + Math.sin(extAngle) * 0.014, 0.58);
      pose.elbowPoleR.set(-0.2, -0.88, -0.43).normalize();
      pose.knucklesR = new THREE.Vector3(0, Math.sin(extAngle), Math.cos(extAngle)).normalize();
      pose.handGripAxisR = V_X.clone(); // pronated palm-down

      clampPoseArms(pose);
      if (equip === 'band_floor') {
        mountHeldEquipment(eq, pose, 'band_floor', {
          activeSide: 'R',
          bandAnchor: new THREE.Vector3(-0.23, 0.025, 0.9),
        });
        pose.handGripAxisR = V_X.clone();
      } else if (equip === 'dumbbell_single' || equip === 'none') {
        eq.dumbbellR.visible = true;
        syncDumbbellToGrip(pose, 'R', eq.dumbbellR, V_X);
      } else {
        mountHeldEquipment(eq, pose, equip, { activeSide: 'R', grip: 'pronated' });
      }
      return {
        pose,
        phaseIndex,
        contraction01: holdIso ? 0.78 + sin * 0.08 : 0.45 + drive * 0.5,
        cycle01,
      };
    }

    if (kind === 'tendon_nerve_glide_floss') {
      eq.floorMat.visible = true;
      const glide = isHold ? 0.75 + sin * 0.06 : wave * rom;
      const pose = makeStandingBase(0.88 + br * 0.3, 0.02, 0.17);
      // Calm resting left hand on left hip
      pose.handL.set(0.25, 0.91, 0.07);
      pose.elbowPoleL.set(0.76, -0.34, -0.55).normalize();

      if (variant >= 2) {
        // Ulnar nerve glide: elbow flexes laterally toward ear while head tilts away
        const uDirR = new THREE.Vector3(-0.96, 0.08 + glide * 0.12, 0.22).normalize();
        const fDirR = new THREE.Vector3(
          THREE.MathUtils.lerp(-0.92, 0.48, glide),
          THREE.MathUtils.lerp(0.12, 0.84, glide),
          0.18,
        ).normalize();
        aimArm(pose, 'R', uDirR, fDirR);
        pose.handPostureR = 'flat';
        pose.handPalmNormalR = new THREE.Vector3(-0.85, -0.45, 0.25).normalize();
        pose.handForwardR = new THREE.Vector3(0, 0.88, 0.46).normalize();
        const tilt = glide * 0.042;
        pose.head.x += tilt;
        pose.headForward = new THREE.Vector3(tilt * 4.5, 0.04, 0.98).normalize();
      } else {
        // Median / Radial nerve slider (variant 0: ipsilateral head tilt on wrist extension)
        // vs tensioner (variant 1: contralateral head tilt + shoulder depression on wrist extension)
        const isTensioner = variant === 1;
        pose.shoulderLiftR = -0.024 * glide;
        const uDirR = new THREE.Vector3(-0.98, -0.06 + glide * 0.08, 0.14).normalize();
        const fDirR = new THREE.Vector3(-0.96, -0.04 + glide * 0.1, 0.18).normalize();
        aimArm(pose, 'R', uDirR, fDirR);

        // Smoothly tilt open palm from flexed-up (+Y fingers, palm +Z/-Y) to extended-down (-Y fingers, palm -X)
        const wristTilt = THREE.MathUtils.lerp(0.55, -0.85, glide);
        pose.handPostureR = 'flat';
        pose.handPalmNormalR = new THREE.Vector3(
          -Math.cos(wristTilt * 0.6),
          Math.sin(wristTilt) * 0.45,
          0.25,
        ).normalize();
        pose.handForwardR = new THREE.Vector3(
          -Math.cos(wristTilt) * 0.4,
          Math.sin(wristTilt),
          0.18,
        ).normalize();

        // Slider tilts head TOWARD right arm (-X) during wrist extension; tensioner tilts AWAY (+X)
        const headShift = (isTensioner ? glide : 0.5 - glide) * 0.052;
        pose.head.x += headShift;
        pose.headForward = new THREE.Vector3(headShift * 4.2, 0.03, 0.98).normalize();
      }

      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { activeSide: 'R' });
      return { pose, phaseIndex, contraction01: 0.4 + glide * 0.5, cycle01 };
    }

    // =======================================================================
    // 2. ROTATOR CUFF, SCAPULAR & POSTERIOR-SHOULDER DECELERATION ARMOR (5)
    // =======================================================================

    if (kind === 'tendon_90_90_cuff_er_catch') {
      const workingSide: 'L' | 'R' = variant === 1 ? 'L' : 'R';
      const s = workingSide === 'L' ? 1 : -1;
      const pose = makeStandingBase(0.86 + br * 0.3, 0.05, 0.17);
      // Athletic split-stance (contralateral lead foot)
      pose.footL.set(0.17, 0.004, workingSide === 'R' ? 0.14 : -0.1);
      pose.footR.set(-0.17, 0.004, workingSide === 'R' ? -0.1 : 0.14);

      // Non-working hand stabilizes ribs/hip
      if (workingSide === 'R') {
        pose.handL.set(0.24, 0.94, 0.08);
        pose.elbowPoleL.set(0.76, -0.35, -0.54).normalize();
      } else {
        pose.handR.set(-0.24, 0.94, 0.08);
        pose.elbowPoleR.set(-0.76, -0.35, -0.54).normalize();
      }

      // 90-deg abducted upper arm in scapular plane, forearm rotating from 90-deg vertical ER down to horizontal catch
      const erAngle = isHold
        ? (0.28 + sin * 0.06) * rom
        : THREE.MathUtils.lerp(1.5, 0.06, depth * rom);
      const uDir = new THREE.Vector3(s * 0.985, 0.03, 0.17).normalize();
      const fwdPerp = new THREE.Vector3(-0.17 * s, 0, 0.985).normalize();
      const fDir = fwdPerp
        .clone()
        .multiplyScalar(Math.cos(erAngle))
        .addScaledVector(V_Y, Math.sin(erAngle))
        .normalize();
      aimArm(pose, workingSide, uDir, fDir);

      clampPoseArms(pose);
      if (equip === 'band_mid' || equip === 'band_high' || equip === 'band_floor') {
        mountHeldEquipment(eq, pose, equip, {
          activeSide: workingSide,
          bandAnchor: new THREE.Vector3(
            s * 0.46,
            equip === 'band_high' ? 1.85 : equip === 'band_floor' ? 0.06 : 1.26,
            0.96,
          ),
        });
      } else if (equip === 'cable_d') {
        mountHeldEquipment(eq, pose, 'cable_d', {
          activeSide: workingSide,
          pulleyY: 1.26,
          pulleyZ: 0.98,
          stackLift: drive,
        });
      } else if (equip === 'dumbbell_single' || equip === 'dumbbells') {
        const thumbIn = uDir.clone().negate();
        if (equip === 'dumbbells') {
          eq.dumbbellL.visible = true;
          eq.dumbbellR.visible = true;
          syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, thumbIn, thumbIn);
        } else {
          const db = workingSide === 'L' ? eq.dumbbellL : eq.dumbbellR;
          db.visible = true;
          syncDumbbellToGrip(pose, workingSide, db, thumbIn);
        }
      } else if (equip !== 'none') {
        mountHeldEquipment(eq, pose, equip, { activeSide: workingSide, grip: 'pronated' });
      }
      return { pose, phaseIndex, contraction01: 0.45 + drive * 0.5, cycle01 };
    }

    if (kind === 'tendon_side_lying_sleeper_stretch') {
      // TRUE bodyweight side-lying on floorMat — NEVER mount any dumbbell!
      eq.floorMat.visible = true;
      eq.dumbbellL.visible = false;
      eq.dumbbellR.visible = false;

      const stretch = isHold ? (0.72 + sin * 0.05) * rom : d;
      const pelvis = new THREE.Vector3(-0.04, 0.225, 0.14);
      const ribcage = new THREE.Vector3(-0.04, 0.275, -0.3);
      const head = new THREE.Vector3(-0.02, 0.31, -0.5);

      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward: V_X.clone(),
        torsoRight: new THREE.Vector3(0, -1, 0),
        handL: new THREE.Vector3(0.24, 0.36, -0.24),
        handR: new THREE.Vector3(0.24, 0.34, -0.24),
        footL: new THREE.Vector3(0.1, 0.19, 0.58),
        footR: new THREE.Vector3(0.1, 0.09, 0.58),
        elbowPoleL: new THREE.Vector3(0.2, 0.72, -0.66).normalize(),
        elbowPoleR: new THREE.Vector3(0.2, -0.2, -0.96).normalize(),
        kneePoleL: new THREE.Vector3(0.95, 0.1, 0.29).normalize(),
        kneePoleR: new THREE.Vector3(0.95, -0.06, 0.3).normalize(),
        headForward: new THREE.Vector3(0.92, -0.18, 0.34).normalize(),
        handPostureL: 'flat',
        handPostureR: 'neutral',
      };

      // Bottom right shoulder at ~(-0.04, 0.08, -0.30); right upper arm straight forward (+X), forearm rotating down in IR
      const irAngle = stretch * 0.94; // 0 rad (vertical) -> ~54 deg internal rotation toward mat
      const uDirR = new THREE.Vector3(0.992, 0.02, 0.12).normalize();
      const fDirR = new THREE.Vector3(-0.1, Math.cos(irAngle), Math.sin(irAngle)).normalize();
      aimArm(pose, 'R', uDirR, fDirR);

      // Top left hand reaches cleanly across to rest gently on the dorsal aspect of right wrist
      const solvedR = solveArm(pose, 'R');
      const guideOffset = new THREE.Vector3(
        0.015,
        0.038 * Math.cos(irAngle * 0.6),
        -0.02 - 0.025 * Math.sin(irAngle),
      );
      pose.handL.copy(solvedR.hand).add(guideOffset);
      pose.elbowPoleL.set(-0.15, 0.78, -0.6).normalize();
      pose.handPalmNormalL = new THREE.Vector3(
        0,
        -Math.sin(irAngle),
        -Math.cos(irAngle),
      ).normalize();
      pose.handForwardL = V_X.clone();

      return { pose, phaseIndex, contraction01: 0.4 + stretch * 0.5, cycle01 };
    }

    if (kind === 'tendon_side_lying_powell_er') {
      eq.floorMat.visible = true;
      const lift = drive;
      const pelvis = new THREE.Vector3(-0.02, 0.235, 0.14);
      const ribcage = new THREE.Vector3(-0.02, 0.345, -0.3);
      const head = new THREE.Vector3(0, 0.395, -0.5);

      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward: V_X.clone(),
        torsoRight: new THREE.Vector3(0, -1, 0),
        handL: new THREE.Vector3(0.24, 0.64, -0.1),
        // Bottom right arm braced cleanly on mat forward of chest with elbow elevated off floor
        handR: new THREE.Vector3(0.28, 0.055, -0.34),
        footL: new THREE.Vector3(0.11, 0.19, 0.6),
        footR: new THREE.Vector3(0.11, 0.088, 0.6),
        elbowPoleL: new THREE.Vector3(-0.25, 0.35, 0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.12, 0.18, -0.97).normalize(),
        kneePoleL: new THREE.Vector3(0.95, 0.1, 0.29).normalize(),
        kneePoleR: new THREE.Vector3(0.95, -0.06, 0.3).normalize(),
        handPostureR: 'flat',
        handPalmNormalR: V_Y.clone(),
        handForwardR: V_X.clone(),
      };

      const thumbHeadward = new THREE.Vector3(0, 0, -1);
      if (variant === 1) {
        // Straight-arm side-lying Powell rear-delt / posterior-cuff horizontal abduction arc
        const powellAng = THREE.MathUtils.lerp(0.14, 1.46, lift);
        const armDir = new THREE.Vector3(
          Math.cos(powellAng),
          Math.sin(powellAng),
          -0.06,
        ).normalize();
        aimArm(pose, 'L', armDir, armDir);
      } else {
        // Bent-elbow 30-deg-abducted side-lying external rotation
        const uDirL = new THREE.Vector3(0.06, 0.24, 0.968).normalize();
        const erAng = THREE.MathUtils.lerp(-0.28, 1.14, lift);
        const fDirL = new THREE.Vector3(Math.cos(erAng), Math.sin(erAng), -0.08).normalize();
        aimArm(pose, 'L', uDirL, fDirL);
      }

      clampPoseArms(pose);
      if (equip === 'dumbbell_single' || equip === 'dumbbells') {
        eq.dumbbellL.visible = true;
        syncDumbbellToGrip(pose, 'L', eq.dumbbellL, thumbHeadward);
      } else if (equip !== 'none') {
        mountHeldEquipment(eq, pose, equip, { activeSide: 'L', grip: 'neutral' });
      }
      return { pose, phaseIndex, contraction01: 0.45 + lift * 0.5, cycle01 };
    }

    if (kind === 'tendon_serratus_foam_wall_slide') {
      // Leave studioWall at default rear z ~ -0.39 and yaw athlete 180 deg so camera is 100% unobstructed!
      eq.use('studioWall');
      const roller = eq.use('foamRoller');
      const slide = d; // 0 = chest-level setup, 1 = high overhead serratus protraction V-slide

      // Build in local +Z-facing space, then yaw Math.PI to face rear wall at z = -0.39
      const pose = makeStandingBase(0.87 + br * 0.3, 0.04, 0.16);
      pose.pelvis.z = -0.15;
      pose.ribcage.z = -0.13;
      pose.head.z = -0.13;
      pose.footL.set(0.15, 0.004, -0.09);
      pose.footR.set(-0.15, 0.004, -0.22);

      pose.shoulderProtractL = 0.018 + slide * 0.026;
      pose.shoulderProtractR = 0.018 + slide * 0.026;
      pose.shoulderLiftL = slide * 0.028;
      pose.shoulderLiftR = slide * 0.028;

      const handY = THREE.MathUtils.lerp(1.27, 1.56, slide);
      const handX = THREE.MathUtils.lerp(0.17, 0.21, slide);
      // After yaw(Math.PI), local +Z becomes world -Z; local z = +0.195 -> world z = -0.195
      pose.handL.set(handX, handY, 0.195);
      pose.handR.set(-handX, handY, 0.195);
      pose.elbowPoleL.set(0.18, -0.92, -0.34).normalize();
      pose.elbowPoleR.set(-0.18, -0.92, -0.34).normalize();
      pose.handPostureL = 'flat';
      pose.handPostureR = 'flat';
      pose.handPalmNormalL = new THREE.Vector3(-1, 0, 0);
      pose.handPalmNormalR = new THREE.Vector3(1, 0, 0);
      pose.handForwardL = V_Y.clone();
      pose.handForwardR = V_Y.clone();

      transformPoseWorld(pose, 0, 0, 0, Math.PI);

      // Horizontal foamRoller (radius 0.075m) flush against rear wall (z = -0.39 -> center z = -0.313, front z = -0.238)
      roller.root.position.set(0, handY - 0.05, -0.313);
      roller.root.rotation.x = slide * 2.2;

      if (equip !== 'none') {
        mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
      }
      return { pose, phaseIndex, contraction01: 0.45 + slide * 0.5, cycle01 };
    }

    if (kind === 'tendon_prone_incline_ytwl_cuff') {
      eq.inclineBench.visible = true;
      const lift = drive;

      // Chest-supported prone trunk on inclineBench with wide straddled stance clearing the 32cm seat pad
      const pelvis = new THREE.Vector3(0, 0.665, 0.125);
      const ribcage = new THREE.Vector3(0, 0.94, -0.2);
      const head = new THREE.Vector3(0, 1.09, -0.34);
      const torsoForward = new THREE.Vector3(0, -0.76, -0.65).normalize();
      const torsoRight = V_X.clone();

      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        shoulderProtractL: 0.02 * (1 - lift) - 0.025 * lift,
        shoulderProtractR: 0.02 * (1 - lift) - 0.025 * lift,
        handL: new THREE.Vector3(-0.3, 0.44, -0.24),
        handR: new THREE.Vector3(0.3, 0.44, -0.24),
        footL: new THREE.Vector3(-0.42, 0.045, 0.56),
        footR: new THREE.Vector3(0.42, 0.045, 0.56),
        footForwardL: new THREE.Vector3(-0.18, -0.32, -0.93).normalize(),
        footForwardR: new THREE.Vector3(0.18, -0.32, -0.93).normalize(),
        elbowPoleL: new THREE.Vector3(-0.65, 0.35, 0.67).normalize(),
        elbowPoleR: new THREE.Vector3(0.65, 0.35, 0.67).normalize(),
        kneePoleL: new THREE.Vector3(-0.48, -0.64, -0.6).normalize(),
        kneePoleR: new THREE.Vector3(0.48, -0.64, -0.6).normalize(),
        headForward: torsoForward.clone(),
      };

      const downL = new THREE.Vector3(-0.16, -0.97, -0.14).normalize();
      const downR = new THREE.Vector3(0.16, -0.97, -0.14).normalize();

      if (variant === 1) {
        // Prone Incline T-Raise
        const topL = new THREE.Vector3(-0.96, 0.24, -0.14).normalize();
        const topR = new THREE.Vector3(0.96, 0.24, -0.14).normalize();
        const dirL = downL.clone().lerp(topL, lift).normalize();
        const dirR = downR.clone().lerp(topR, lift).normalize();
        aimArm(pose, 'L', dirL, dirL);
        aimArm(pose, 'R', dirR, dirR);
      } else if (variant >= 2) {
        // Prone Incline W / Cuban-L External Rotation
        const uTopL = new THREE.Vector3(-0.94, 0.24, 0.22).normalize();
        const uTopR = new THREE.Vector3(0.94, 0.24, 0.22).normalize();
        const fTopL = new THREE.Vector3(-0.22, 0.72, -0.66).normalize();
        const fTopR = new THREE.Vector3(0.22, 0.72, -0.66).normalize();
        const uL = downL.clone().lerp(uTopL, lift).normalize();
        const uR = downR.clone().lerp(uTopR, lift).normalize();
        const fL = downL.clone().lerp(fTopL, lift).normalize();
        const fR = downR.clone().lerp(fTopR, lift).normalize();
        aimArm(pose, 'L', uL, fL);
        aimArm(pose, 'R', uR, fR);
      } else {
        // Prone Incline Y-Raise (variant === 0)
        const topL = new THREE.Vector3(-0.56, 0.62, -0.55).normalize();
        const topR = new THREE.Vector3(0.56, 0.62, -0.55).normalize();
        const dirL = downL.clone().lerp(topL, lift).normalize();
        const dirR = downR.clone().lerp(topR, lift).normalize();
        aimArm(pose, 'L', dirL, dirL);
        aimArm(pose, 'R', dirR, dirR);
      }

      clampPoseArms(pose);
      if (equip === 'dumbbells') {
        eq.dumbbellL.visible = true;
        eq.dumbbellR.visible = true;
        const thumbUp = new THREE.Vector3(0, 0.76, 0.65).normalize();
        const thumbL = variant >= 2 ? new THREE.Vector3(1, 0, 0) : thumbUp;
        const thumbR = variant >= 2 ? new THREE.Vector3(-1, 0, 0) : thumbUp;
        syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, thumbL, thumbR);
      } else if (equip !== 'none') {
        mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
      }
      return { pose, phaseIndex, contraction01: 0.4 + lift * 0.55, cycle01 };
    }

    // =======================================================================
    // 3. KNEE (PATELLAR), ACHILLES, PLANTAR, ANKLE & HIP-ADDUCTOR ARMOR (9)
    // =======================================================================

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

      // Shins remain strictly vertical while pelvis sits back against heavy popliteal band
      pose.footL.set(isSingleLeg ? 0.12 : 0.16, 0.004, 0.22);
      pose.kneePoleL.set(0.06, 0.25, 0.96).normalize();

      if (isSingleLeg) {
        // TRUE Single-Leg Spanish Squat: right leg lifted cleanly forward off the floor
        pose.footR.set(-0.14, 0.25 + squat * 0.06, 0.6 + squat * 0.1);
        pose.kneePoleR.set(-0.08, 0.86, 0.5).normalize();
        pose.footForwardR = new THREE.Vector3(0, 0.38, 0.92).normalize();
      } else {
        pose.footR.set(-0.16, 0.004, 0.22);
        pose.kneePoleR.set(-0.06, 0.25, 0.96).normalize();
      }

      if (equip === 'kettlebell_goblet' || equip === 'plate' || equip === 'medicine_ball') {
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

      if (isSingleLeg) {
        positionBandBehindKnee(band, pose, 'L', new THREE.Vector3(0.12, 0.44, 0.96));
      } else {
        const solved = solveRig(pose);
        const kL = solved.L.knee;
        const kR = solved.R.knee;
        // Loop strap slightly below femoral condyles behind upper calves so thighs never clip at deep flexion
        const strapY = Math.min(kL.y, kR.y) - 0.055;
        positionBandBetween(band, [
          new THREE.Vector3(0.25, strapY, 0.96),
          new THREE.Vector3(kL.x + 0.075, strapY, kL.z - 0.068),
          new THREE.Vector3(kR.x - 0.075, strapY, kR.z - 0.068),
          new THREE.Vector3(-0.25, strapY, 0.96),
          new THREE.Vector3(0.25, strapY, 0.96),
        ]);
      }
      return { pose, phaseIndex, contraction01: 0.55 + squat * 0.4, cycle01 };
    }

    if (kind === 'tendon_slant_board_decline_single_leg') {
      const sb = eq.use('slantBoard');
      sb.root.position.set(0, 0, 0.01);
      const drop = d; // 0 = tall atop slant board on one leg, 1 = deep knee-over-toes Poliquin eccentric
      const s = variant === 1 ? -1 : 1; // +1 = Left working leg, -1 = Right working leg

      const pelY = THREE.MathUtils.lerp(0.95, 0.65, drop);
      const pelZ = THREE.MathUtils.lerp(-0.01, -0.05, drop);
      const pelX = s * 0.04;
      const lean = 0.05 + drop * 0.13;

      const pose = makeStandingBase(pelY, lean, 0.14);
      pose.pelvis.set(pelX, pelY, pelZ);
      pose.ribcage.set(pelX, pelY + 0.44 * Math.cos(lean), pelZ + 0.44 * Math.sin(lean));
      pose.head.set(pelX, pelY + 0.64 * Math.cos(lean), pelZ + 0.64 * Math.sin(lean));

      const stanceFoot = new THREE.Vector3(s * 0.06, 0.094, 0.01);
      const stanceFwd = new THREE.Vector3(0, -0.34, 0.94).normalize();
      const hoverFoot = new THREE.Vector3(
        -s * 0.14,
        THREE.MathUtils.lerp(0.18, 0.075, drop),
        THREE.MathUtils.lerp(0.36, 0.56, drop),
      );
      const hoverFwd = new THREE.Vector3(0, 0.44, 0.9).normalize();

      if (s > 0) {
        pose.footL.copy(stanceFoot);
        pose.footForwardL = stanceFwd;
        pose.kneePoleL.set(0.06, 0.28, 0.96).normalize();
        pose.footR.copy(hoverFoot);
        pose.footForwardR = hoverFwd;
        pose.kneePoleR.set(-0.08, 0.84, 0.54).normalize();
      } else {
        pose.footR.copy(stanceFoot);
        pose.footForwardR = stanceFwd;
        pose.kneePoleR.set(-0.06, 0.28, 0.96).normalize();
        pose.footL.copy(hoverFoot);
        pose.footForwardL = hoverFwd;
        pose.kneePoleL.set(0.08, 0.84, 0.54).normalize();
      }

      if (equip === 'dumbbells' || equip === 'kettlebell_dual') {
        pose.handL.set(pelX + 0.3, pelY - 0.02, pelZ + 0.1);
        pose.handR.set(pelX - 0.3, pelY - 0.02, pelZ + 0.1);
      } else if (equip === 'kettlebell_goblet' || equip === 'plate') {
        pose.handL.set(pelX + 0.09, pose.ribcage.y - 0.08, pose.ribcage.z + 0.18);
        pose.handR.set(pelX - 0.09, pose.ribcage.y - 0.08, pose.ribcage.z + 0.18);
      } else {
        pose.handL.set(
          pelX + 0.18,
          pose.ribcage.y - 0.08 + drop * 0.06,
          pose.ribcage.z + 0.16 + drop * 0.22,
        );
        pose.handR.set(
          pelX - 0.18,
          pose.ribcage.y - 0.08 + drop * 0.06,
          pose.ribcage.z + 0.16 + drop * 0.22,
        );
      }
      pose.elbowPoleL.set(0.55, -0.65, -0.52).normalize();
      pose.elbowPoleR.set(-0.55, -0.65, -0.52).normalize();

      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
      else clampPoseArms(pose);

      return { pose, phaseIndex, contraction01: 0.4 + drop * 0.55, cycle01 };
    }

    if (kind === 'tendon_bent_knee_soleus_achilles') {
      eq.floorMat.visible = true;
      const lift = drive;
      const isSingle = variant === 1;
      const heelLift = lift * 0.125;

      // Constant ~55-deg knee-flexed athletic soleus crouch; pelvis and ankle rise together
      const pelY = 0.675 + heelLift;
      const pelZ = -0.1;
      const pelX = isSingle ? 0.03 : 0;
      const lean = 0.18;

      const pose = makeStandingBase(pelY, lean, 0.16);
      pose.pelvis.set(pelX, pelY, pelZ);
      pose.ribcage.set(pelX, pelY + 0.44 * Math.cos(lean), pelZ + 0.44 * Math.sin(lean));
      pose.head.set(pelX, pelY + 0.64 * Math.cos(lean), pelZ + 0.64 * Math.sin(lean));

      const tiptoeFwd = new THREE.Vector3(0, -lift * 0.72, 1).normalize();
      pose.footL.set(isSingle ? 0.09 : 0.16, 0.024 + heelLift, 0.05);
      pose.footForwardL = tiptoeFwd;
      pose.kneePoleL.set(0.08, 0.24, 0.97).normalize();

      if (isSingle) {
        pose.footR.set(-0.14, 0.21 + heelLift * 0.6, -0.22);
        pose.footForwardR = new THREE.Vector3(0, -0.65, 0.76).normalize();
        pose.kneePoleR.set(-0.08, -0.28, 0.96).normalize();
      } else {
        pose.footR.set(-0.16, 0.024 + heelLift, 0.05);
        pose.footForwardR = tiptoeFwd.clone();
        pose.kneePoleR.set(-0.08, 0.24, 0.97).normalize();
      }

      if (equip === 'kettlebell_goblet' || equip === 'plate' || equip === 'medicine_ball') {
        pose.handL.set(pelX + 0.09, pose.ribcage.y - 0.1, pose.ribcage.z + 0.19);
        pose.handR.set(pelX - 0.09, pose.ribcage.y - 0.1, pose.ribcage.z + 0.19);
      } else if (
        equip === 'dumbbells' ||
        equip === 'dumbbell_single' ||
        equip === 'kettlebell_dual'
      ) {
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
      eq.calfBlock.visible = true;
      eq.calfBlock.position.set(0, 0.066, 0.17);

      // Rathleff protocol: sustained 3s top hold + slow eccentric lower below step edge
      const rathleffCurve = keyframes(t, [
        [0, 1],
        [0.26, 1],
        [0.74, 0],
      ]);
      const lift = (isHold ? 0.92 + sin * 0.04 : rathleffCurve) * rom;
      const useLeft = variant === 1;
      const pelvisY = 0.96 + lift * 0.14;

      const pose = makeStandingBase(pelvisY, 0.02, 0.12);
      pose.pelvis.z = -0.04;
      pose.ribcage.set(0, pelvisY + 0.44, -0.035);
      pose.head.set(0, pelvisY + 0.64, -0.03);

      const workFwd = new THREE.Vector3(0, 0.22 - lift * 0.62, 1).normalize();
      const tuckFwd = new THREE.Vector3(0, -0.65, 0.76).normalize();
      if (useLeft) {
        pose.footL.set(0.07, 0.122 + lift * 0.12, -0.04);
        pose.footForwardL = workFwd;
        pose.footR.set(-0.1, 0.24 + lift * 0.13, -0.24);
        pose.footForwardR = tuckFwd;
      } else {
        pose.footR.set(-0.07, 0.122 + lift * 0.12, -0.04);
        pose.footForwardR = workFwd;
        pose.footL.set(0.1, 0.24 + lift * 0.13, -0.24);
        pose.footForwardL = tuckFwd;
      }

      pose.handL.set(0.28, pelvisY - 0.04, -0.01);
      pose.handR.set(-0.28, pelvisY - 0.04, -0.01);
      pose.handPostureL = 'neutral';
      pose.handPostureR = 'neutral';

      if (equip !== 'none') {
        mountHeldEquipment(eq, pose, equip, {
          activeSide: useLeft ? 'L' : 'R',
          grip: 'neutral',
        });
      }
      return { pose, phaseIndex, contraction01: 0.4 + lift * 0.55, cycle01 };
    }

    if (kind === 'tendon_ankle_4way_eversion_band') {
      eq.floorMat.visible = true;
      const band = eq.use('resistanceBand');
      const sweep = drive;
      const isInversion = variant === 1;

      // Long-sitting tall on floorMat with hands planted beside hips and left knee bent clear of band line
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

      const footX = isInversion
        ? THREE.MathUtils.lerp(-0.19, -0.09, sweep)
        : THREE.MathUtils.lerp(-0.11, -0.21, sweep);
      const toeX = isInversion
        ? THREE.MathUtils.lerp(-0.18, 0.64, sweep)
        : THREE.MathUtils.lerp(0.16, -0.64, sweep);
      const footR = new THREE.Vector3(footX, 0.088, 0.58);
      const footFwdR = new THREE.Vector3(toeX, 0.78, 0.32).normalize();

      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.32, 0.036, -0.26),
        handR: new THREE.Vector3(-0.32, 0.036, -0.26),
        // Left knee comfortably bent with foot planted at z = 0.24 so z = 0.58 band path is 100% clear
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

      // Band looped around right forefoot out to medial (+X, eversion) or lateral (-X, inversion) anchor
      const forefoot = footR.clone().addScaledVector(footFwdR, 0.13);
      const anchor = isInversion
        ? new THREE.Vector3(-0.68, 0.11, 0.62)
        : new THREE.Vector3(0.54, 0.11, 0.62);
      const sideSign = isInversion ? -1 : 1;
      positionBandBetween(band, [
        anchor,
        forefoot.clone().add(new THREE.Vector3(sideSign * 0.048, 0.015, 0.02)),
        forefoot.clone().add(new THREE.Vector3(sideSign * 0.048, -0.015, -0.02)),
        anchor,
      ]);

      return { pose, phaseIndex, contraction01: 0.45 + sweep * 0.5, cycle01 };
    }

    if (kind === 'tendon_short_foot_big_toe_iso') {
      eq.use('balancePad');
      const dome = (isHold ? 0.8 + sin * 0.12 : wave) * rom;
      const isStaggered = variant === 1;

      const swayX = sin * 0.015 * rom;
      const swayZ = cos * 0.012 * rom;
      const archLift = dome * 0.014;
      const pelY = 0.89 + archLift;
      const lean = 0.06;

      const pose = makeStandingBase(pelY, lean, 0.15);
      pose.pelvis.set(0.03 + swayX, pelY, swayZ);
      pose.ribcage.set(
        0.02 + swayX * 0.7,
        pelY + 0.44 * Math.cos(lean),
        swayZ + 0.44 * Math.sin(lean),
      );
      pose.head.set(
        0.01 + swayX * 0.5,
        pelY + 0.64 * Math.cos(lean),
        swayZ + 0.64 * Math.sin(lean),
      );

      // Stance foot centered atop balancePad (top surface y = 0.056m) performing intrinsic arch doming
      pose.footL.set(isStaggered ? 0.08 : 0.04, 0.056 + archLift * 0.7, 0.01);
      pose.footForwardL = new THREE.Vector3(sin * 0.025, -dome * 0.07, 1).normalize();
      pose.kneePoleL.set(0.08, 0.28, 0.96).normalize();

      if (isStaggered) {
        pose.footR.set(-0.15, 0.02, -0.34);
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
      eq.flatBench.rotation.y = Math.PI / 2;
      const isShortLever = variant === 1;
      eq.flatBench.position.set(0, 0, isShortLever ? -0.54 : -0.76);

      const lift = drive;
      const pelY = THREE.MathUtils.lerp(isShortLever ? 0.52 : 0.48, 0.56, lift) + br * 0.4;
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
        footL: isShortLever
          ? new THREE.Vector3(-0.34, 0.515, -0.56)
          : new THREE.Vector3(0, 0.495, -0.83),
        // Bottom leg stays cleanly clear of floorMat (knee elevated via +Y kneePoleR) and flatBench (z > -0.38 on v=1)
        footR: isShortLever
          ? new THREE.Vector3(-0.22, THREE.MathUtils.lerp(0.16, 0.25, lift), -0.18)
          : new THREE.Vector3(0.02, THREE.MathUtils.lerp(0.11, 0.21, lift), -0.79),
        elbowPoleL: new THREE.Vector3(-0.2, 0, -0.95).normalize(),
        elbowPoleR: new THREE.Vector3(-0.62, -0.78, 0).normalize(),
        kneePoleL: isShortLever ? new THREE.Vector3(0.32, 0.05, -0.94).normalize() : V_X.clone(),
        kneePoleR: isShortLever ? new THREE.Vector3(0.88, 0.36, 0.3).normalize() : V_X.clone(),
        handPostureL: 'neutral',
        handPostureR: 'flat',
        handPalmNormalR: V_Y.clone(),
        handForwardR: V_X.clone(),
      };
      return { pose, phaseIndex, contraction01: 0.6 + lift * 0.35, cycle01 };
    }

    if (kind === 'tendon_single_leg_wall_sit_iso') {
      eq.use('studioWall');
      const s = variant === 1 ? -1 : 1; // +1 = Left stance leg + Right extended, -1 = mirrored
      const pelY = 0.5 + br;

      // 80-deg wall-sit backed cleanly against rear studioWall (front face z = -0.39)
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
        // Hands pressed flat against rear wall beside hips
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

    if (kind === 'tendon_single_leg_hip_thrust_bridge') {
      const lift = drive;
      const isFloorBridge = variant === 1;

      if (isFloorBridge) {
        // Supine on floorMat TRUE single-leg glute bridge
        eq.floorMat.visible = true;
        const pelvis = new THREE.Vector3(0, 0.13 + lift * 0.225, 0.06);
        const ribcage = new THREE.Vector3(0, 0.148 + lift * 0.038, -0.37);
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

        // Non-working right knee tucked cleanly at 90/90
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

      // variant === 0: Upper back on flatBench TRUE single-leg hip thrust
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

      // Non-working right knee tucked at 90/90; when barbell is loaded across hip crease, angle thigh slightly lower/wider so shaft stays 100% clear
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
        // Hold single dumbbell cleanly above working left hip crease clear of pelvis and flexing thigh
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

    // =======================================================================
    // 4. TRUE STANCE & PROP DEFECT-REPAIR POSTURES (5)
    // =======================================================================

    if (kind === 'kneeling_true_half_kneel_press_pull') {
      eq.floorMat.visible = true;
      // TRUE half-kneeling stance: rear knee resting on floorMat (y ~ 0.075 center, ~0.025 surface), pelvis.y ~ 0.52 <= 0.62!
      const pose = makeHalfKneelingBase(0.03, false);
      const pelY = 0.52 + br * 0.3;
      pose.pelvis.set(0, pelY, -0.04);
      pose.ribcage.set(0, pelY + 0.44, -0.025);
      pose.head.set(0, pelY + 0.64, -0.015);
      pose.footL.set(0.18, 0.024, 0.38);
      pose.footR.set(-0.14, 0.085, -0.46);
      pose.pelvisForward = V_Z.clone();
      pose.pelvisRight = V_NX.clone();

      const isTwoHandEquip =
        equip === 'cable_rope' ||
        equip === 'crossover' ||
        equip === 'dowel' ||
        equip === 'cable_bar' ||
        equip === 'medicine_ball' ||
        equip === 'plate';

      const mountHalfKneelLandmine = (gripPt: THREE.Vector3) => {
        const lm = eq.use('landmine');
        // Keep landmine floor pivot ~1.58m forward-and-down from gripPt so hand grips the 1.58m tip sleeve PAST the 1.44m bumper plate!
        const barFromPivot = new THREE.Vector3(0.02, 0.52, -0.854).normalize();
        const desiredBaseWorld = gripPt.clone().addScaledVector(barFromPivot, -1.58);
        desiredBaseWorld.y = 0.08;
        lm.root.position.set(
          desiredBaseWorld.x - lm.basePos.x,
          0,
          desiredBaseWorld.z - lm.basePos.z,
        );
        positionLandmineTo(lm, gripPt.clone().sub(lm.root.position));
      };

      if (variant === 1) {
        // High-to-low / low-to-high diagonal chop / lift with thoracic twist
        const chop = d;
        const twist = THREE.MathUtils.lerp(-0.42, 0.46, chop);
        const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
          pose.pelvis,
          pose.ribcage,
          V_NX,
          twist,
        );
        pose.torsoForward.copy(torsoForward);
        pose.torsoRight.copy(torsoRight);
        pose.headForward = torsoForward.clone();

        const cx = THREE.MathUtils.lerp(-0.24, 0.24, chop);
        const cy = THREE.MathUtils.lerp(1.22, 0.76, chop);
        const cz = THREE.MathUtils.lerp(0.32, 0.36, chop);

        if (isTwoHandEquip || equip === 'band_high' || equip === 'band_mid' || equip === 'none') {
          const halfW = equip === 'dowel' ? 0.24 : equip === 'crossover' ? 0.22 : 0.09;
          pose.handL.set(cx, cy, cz).addScaledVector(torsoRight, -halfW);
          pose.handR.set(cx, cy, cz).addScaledVector(torsoRight, halfW);
          if (equip === 'crossover') {
            pose.elbowPoleL.set(0.35, -0.88, -0.32).normalize();
            pose.elbowPoleR.set(-0.35, -0.88, -0.32).normalize();
          } else {
            pose.elbowPoleL.set(0.84, -0.36, -0.4).normalize();
            pose.elbowPoleR.set(-0.84, -0.36, -0.4).normalize();
          }
        } else {
          // Single-implement diagonal chop/lift in right hand, left hand stabilizing left hip
          pose.handR.set(cx, cy, cz);
          pose.elbowPoleR.set(-0.62, -0.55, -0.55).normalize();
          pose.handL.set(0.25, pelY + 0.14, 0.14);
          pose.elbowPoleL.set(0.75, -0.35, -0.55).normalize();
        }

        clampPoseArms(pose);
        if (equip === 'landmine') {
          mountHalfKneelLandmine(pose.handR);
        } else if (equip === 'band_high' || equip === 'band_mid') {
          const active = isTwoHandEquip ? 'both' : 'R';
          mountHeldEquipment(eq, pose, equip, {
            activeSide: active,
            bandAnchor: new THREE.Vector3(-0.56, equip === 'band_high' ? 1.92 : 1.05, 0.92),
          });
        } else if (equip !== 'none') {
          mountHeldEquipment(eq, pose, equip, {
            activeSide: isTwoHandEquip ? 'both' : 'R',
            pulleyY: equip === 'crossover' ? 1.92 : 1.65,
            grip: 'neutral',
            kbMode: 'hang',
          });
        }
        return { pose, phaseIndex, contraction01: 0.45 + chop * 0.5, cycle01 };
      }

      if (variant === 2) {
        // Lateral raise / face-pull / shoulder CARs / external rotation
        const lift = drive;
        if (isTwoHandEquip || equip === 'band_high' || equip === 'band_mid') {
          // Half-kneeling face-pull to 90/90 external rotation (or dowel overhead pass)
          const hx = THREE.MathUtils.lerp(equip === 'dowel' ? 0.34 : 0.16, 0.39, lift);
          const hy = THREE.MathUtils.lerp(0.96, 1.18, lift);
          const hz = THREE.MathUtils.lerp(0.46, 0.12, lift);
          pose.handL.set(hx, hy, hz);
          pose.handR.set(-hx, hy, hz);
          pose.elbowPoleL.set(0.86, -0.18, -0.48).normalize();
          pose.elbowPoleR.set(-0.86, -0.18, -0.48).normalize();
          mountHeldEquipment(eq, pose, equip, {
            pulleyY: 1.24,
            grip: 'pronated',
            bandAnchor: new THREE.Vector3(0, equip === 'band_high' ? 1.55 : 1.18, 0.96),
          });
        } else if (equip === 'none') {
          // Half-kneeling glenohumeral shoulder CARs (360-deg articular circle)
          pose.handL.set(0.08, pelY + 0.38, 0.16);
          pose.elbowPoleL.set(0.75, -0.45, -0.48).normalize();
          const carDir = new THREE.Vector3(
            -0.34 - Math.max(0, -sin) * 0.42,
            -cos * 0.88,
            sin * 0.78,
          ).normalize();
          aimArm(pose, 'R', carDir, carDir);
        } else if (equip === 'landmine') {
          // Half-kneeling landmine lateral/angled arc clear of hips and thighs
          pose.handL.set(0.23, pelY + 0.12, 0.24);
          pose.elbowPoleL.set(0.7, -0.42, -0.58).normalize();
          pose.handR.set(
            THREE.MathUtils.lerp(-0.26, -0.48, lift),
            THREE.MathUtils.lerp(0.92, 1.26, lift),
            THREE.MathUtils.lerp(0.26, 0.3, lift),
          );
          pose.elbowPoleR.set(-0.72, -0.55, -0.42).normalize();
          clampPoseArms(pose);
          mountHalfKneelLandmine(pose.handR);
        } else {
          // Unilateral half-kneeling scapular-plane lateral raise / ER
          pose.handL.set(0.22, pelY + 0.1, 0.28);
          pose.elbowPoleL.set(0.65, -0.45, -0.6).normalize();
          const ang = THREE.MathUtils.lerp(0.18, 1.48, lift);
          const latDir = new THREE.Vector3(
            -Math.sin(ang) * 0.96,
            -Math.cos(ang),
            0.22 * Math.sin(ang),
          ).normalize();
          aimArm(pose, 'R', latDir, latDir);
          mountHeldEquipment(eq, pose, equip, {
            activeSide: 'R',
            pulleyY: 0.32,
            grip: 'neutral',
            kbMode: 'hang',
          });
        }
        return { pose, phaseIndex, contraction01: 0.45 + lift * 0.5, cycle01 };
      }

      if (variant >= 3) {
        // Half-kneeling overhead bottoms-up KB / landmine / single-arm press
        const press = drive;
        if (isTwoHandEquip) {
          const hw = equip === 'dowel' ? 0.32 : equip === 'crossover' ? 0.24 : 0.18;
          const hz = equip === 'crossover' ? 0.3 : 0.16;
          pose.handL.set(hw, THREE.MathUtils.lerp(0.98, 1.42, press), hz);
          pose.handR.set(-hw, THREE.MathUtils.lerp(0.98, 1.42, press), hz);
          if (equip === 'crossover') {
            pose.elbowPoleL.set(0.42, -0.88, 0.22).normalize();
            pose.elbowPoleR.set(-0.42, -0.88, 0.22).normalize();
          } else {
            pose.elbowPoleL.set(0.82, -0.46, 0.34).normalize();
            pose.elbowPoleR.set(-0.82, -0.46, 0.34).normalize();
          }
          mountHeldEquipment(eq, pose, equip, {
            pulleyY: equip === 'crossover' ? 1.24 : 0.32,
            grip: 'pronated',
          });
        } else {
          pose.handL.set(0.24, pelY + 0.14, 0.18);
          pose.elbowPoleL.set(0.74, -0.35, -0.56).normalize();
          const hz =
            equip === 'landmine'
              ? THREE.MathUtils.lerp(0.24, 0.34, press)
              : equip === 'kettlebell_single'
                ? THREE.MathUtils.lerp(0.26, 0.2, press)
                : 0.18;
          const startX = equip === 'kettlebell_single' ? -0.29 : -0.24;
          const startY = equip === 'kettlebell_single' ? 1.03 : 0.98;
          pose.handR.set(
            THREE.MathUtils.lerp(startX, -0.22, press),
            THREE.MathUtils.lerp(startY, 1.46, press),
            hz,
          );
          pose.elbowPoleR.set(-0.66, -0.58, 0.48).normalize();
          clampPoseArms(pose);

          if (equip === 'landmine') {
            mountHalfKneelLandmine(pose.handR);
          } else if (equip !== 'none') {
            mountHeldEquipment(eq, pose, equip, {
              activeSide: 'R',
              pulleyY: 0.32,
              grip: 'neutral',
              kbMode: 'hang',
              bandAnchor: new THREE.Vector3(-0.22, 0.06, 0.18),
            });
          }
        }
        return { pose, phaseIndex, contraction01: 0.45 + press * 0.5, cycle01 };
      }

      // variant === 0: Unilateral / bilateral horizontal press, fly, or cable row
      const p = drive;
      if (equip === 'crossover') {
        const hx = THREE.MathUtils.lerp(0.52, 0.13, p);
        const hz = THREE.MathUtils.lerp(0.1, 0.46, p);
        pose.handL.set(hx, 0.94, hz);
        pose.handR.set(-hx, 0.94, hz);
        pose.elbowPoleL.set(0.78, -0.42, -0.46).normalize();
        pose.elbowPoleR.set(-0.78, -0.42, -0.46).normalize();
        mountHeldEquipment(eq, pose, 'crossover', { pulleyY: 0.98 });
      } else if (isTwoHandEquip) {
        const hw = equip === 'dowel' ? 0.28 : 0.16;
        const hz =
          equip === 'cable_rope' || equip === 'cable_bar'
            ? THREE.MathUtils.lerp(0.48, 0.18, p)
            : THREE.MathUtils.lerp(0.18, 0.48, p);
        pose.handL.set(hw, 0.93, hz);
        pose.handR.set(-hw, 0.93, hz);
        pose.elbowPoleL.set(0.68, -0.48, -0.55).normalize();
        pose.elbowPoleR.set(-0.68, -0.48, -0.55).normalize();
        mountHeldEquipment(eq, pose, equip, { pulleyY: 0.94, grip: 'neutral' });
      } else {
        pose.handL.set(0.23, pelY + 0.1, 0.28);
        pose.elbowPoleL.set(0.68, -0.42, -0.58).normalize();
        const isPull = equip === 'cable_d' || equip === 'band_high';
        const hz = isPull ? THREE.MathUtils.lerp(0.5, 0.16, p) : THREE.MathUtils.lerp(0.18, 0.5, p);
        pose.handR.set(-0.23 + p * 0.03, 0.93 + p * 0.03, hz);
        pose.elbowPoleR.set(-0.62, -0.52, -0.58).normalize();
        clampPoseArms(pose);

        if (equip === 'landmine') {
          mountHalfKneelLandmine(pose.handR);
        } else if (equip === 'band_mid') {
          // Anchor laterally outside right shoulder so band runs cleanly outside upper arm
          mountHeldEquipment(eq, pose, 'band_mid', {
            activeSide: 'R',
            bandAnchor: new THREE.Vector3(-0.52, 0.86, -0.78),
          });
        } else if (equip !== 'none') {
          mountHeldEquipment(eq, pose, equip, {
            activeSide: 'R',
            pulleyY: equip === 'band_high' ? 1.55 : 0.94,
            grip: 'neutral',
            kbMode: 'hang',
          });
        }
      }
      return { pose, phaseIndex, contraction01: 0.45 + p * 0.5, cycle01 };
    }

    if (kind === 'kneeling_true_tall_kneel_rotation_mace') {
      eq.floorMat.visible = true;
      // TRUE tall-kneeling on BOTH knees on floorMat with pelvis.y ~ 0.53 <= 0.62!
      const pose = makeTallKneelingBase(0.02);
      const pelY = 0.53 + br * 0.3;
      pose.pelvis.set(0, pelY, 0);
      pose.ribcage.set(0, pelY + 0.44, 0.01);
      pose.head.set(0, pelY + 0.64, 0.015);
      pose.footL.set(0.16, 0.085, -0.44);
      pose.footR.set(-0.16, 0.085, -0.44);
      pose.pelvisForward = V_Z.clone();
      pose.pelvisRight = V_NX.clone();

      if (variant === 1) {
        // Tall-kneeling steel-mace 360 overhead halo orbit with dowel (proven crown-clearing halo, 0 head/forearm clip!)
        const twist = -sin * 0.16 * rom;
        const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
          pose.pelvis,
          pose.ribcage,
          V_NX,
          twist,
        );
        pose.torsoForward.copy(torsoForward);
        pose.torsoRight.copy(torsoRight);

        const frontFactor = (1 + cos) * 0.5; // 1 in front, 0 behind head
        const cx = sin * 0.09 * rom;
        const cz = 0.03 + cos * 0.32 * rom;
        const cy = pelY + 0.47 + 0.46 * easeInOut(Math.min(1, (1 - frontFactor) * 1.7)) * rom;

        pose.handL.set(cx + 0.19, cy + sin * 0.025, cz);
        pose.handR.set(cx - 0.19, cy - sin * 0.025, cz);

        const poleX = THREE.MathUtils.lerp(0.84, 0.28, frontFactor);
        const elbowLift = THREE.MathUtils.lerp(0.65, -0.92, frontFactor);
        const elbowZ = THREE.MathUtils.lerp(-0.42, -0.28, frontFactor);
        pose.elbowPoleL.set(poleX, elbowLift, elbowZ).normalize();
        pose.elbowPoleR.set(-poleX, elbowLift, elbowZ).normalize();
        pose.headForward = V_Z.clone();

        clampPoseArms(pose);
        if (equip === 'none' || equip === 'dowel') {
          const mace = eq.use('mobilityDowel');
          mace.root.scale.set(0.34, 1.15, 1.15);
          positionBarBetween(mace.root, pose.handR, pose.handL);
          const barDir = new THREE.Vector3().subVectors(pose.handL, pose.handR).normalize();
          applyBarGrip(pose, 'pronated', barDir);
        } else {
          mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
        }
        return { pose, phaseIndex, contraction01: 0.55 + (1 - frontFactor) * 0.38, cycle01 };
      }

      if (variant >= 2) {
        // Tall-kneeling thoracic rotation CARs (axial twist + lateral flexion + flexion/extension circle)
        const twist = sin * 0.54 * rom;
        const flex = cos * 0.12 * rom;
        const lat = sin * 0.045 * rom;
        pose.ribcage.set(lat, pelY + 0.44 * Math.cos(flex), 0.44 * Math.sin(flex));
        const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
          pose.pelvis,
          pose.ribcage,
          V_NX,
          twist,
        );
        pose.torsoForward.copy(torsoForward);
        pose.torsoRight.copy(torsoRight);
        pose.head.copy(pose.ribcage).addScaledVector(spineDir, 0.2);
        pose.headForward = torsoForward.clone();

        // Hands held cleanly over upper chest/clavicles during thoracic CARs
        const chestCenter = pose.ribcage.clone().addScaledVector(torsoForward, 0.19);
        pose.handL.copy(chestCenter).addScaledVector(torsoRight, -0.11);
        pose.handR.copy(chestCenter).addScaledVector(torsoRight, 0.11);
        pose.elbowPoleL.set(0.84, -0.36, 0.38).normalize();
        pose.elbowPoleR.set(-0.84, -0.36, 0.38).normalize();

        if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
        else clampPoseArms(pose);

        return { pose, phaseIndex, contraction01: 0.5 + (0.5 - 0.5 * cos) * 0.4, cycle01 };
      }

      // variant === 0: Horizontal rotational cable / band / dowel twist
      const twist = (isHold ? 0.5 + sin * 0.05 : sin * 0.56) * rom;
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
        pose.pelvis,
        pose.ribcage,
        V_NX,
        twist,
      );
      pose.torsoForward.copy(torsoForward);
      pose.torsoRight.copy(torsoRight);
      pose.headForward = torsoForward.clone();

      const arcCenter = pose.ribcage.clone().addScaledVector(torsoForward, 0.36);
      arcCenter.y = pelY + 0.4;

      if (equip === 'cable_d' || equip === 'dumbbell_single' || equip === 'kettlebell_single') {
        pose.handR.copy(arcCenter);
        pose.handL.set(0.24, pelY + 0.12, 0.08);
        pose.elbowPoleR.set(-0.65, -0.5, -0.55).normalize();
        pose.elbowPoleL.set(0.75, -0.35, -0.55).normalize();
        mountHeldEquipment(eq, pose, equip, {
          activeSide: 'R',
          pulleyY: 0.94,
          grip: 'neutral',
          kbMode: 'rack',
        });
      } else {
        const halfW = equip === 'dowel' ? 0.28 : equip === 'crossover' ? 0.16 : 0.1;
        pose.handL.copy(arcCenter).addScaledVector(torsoRight, -halfW);
        pose.handR.copy(arcCenter).addScaledVector(torsoRight, halfW);
        pose.elbowPoleL.set(0.68, -0.48, -0.55).normalize();
        pose.elbowPoleR.set(-0.68, -0.48, -0.55).normalize();

        if (equip === 'band_mid' || equip === 'band_high') {
          mountHeldEquipment(eq, pose, equip, {
            activeSide: 'R',
            bandAnchor: new THREE.Vector3(-0.88, equip === 'band_high' ? 1.55 : 0.94, 0.34),
          });
        } else if (equip !== 'none') {
          mountHeldEquipment(eq, pose, equip, { pulleyY: 0.94, grip: 'neutral' });
        } else {
          clampPoseArms(pose);
        }
      }
      return { pose, phaseIndex, contraction01: 0.45 + Math.abs(sin) * 0.5, cycle01 };
    }

    if (kind === 'stability_ball_supine_press_fly') {
      const ball = eq.use('swissBall');
      const press = drive;
      // Upper back resting cleanly atop 65cm swissBall (center y=0.32, z=-0.18 -> top surface y=0.64)
      ball.root.position.set(0, 0.32, -0.18);
      if (variant >= 2) {
        ball.root.rotation.z = (1 - press) * 0.08;
      }

      const pelvis = new THREE.Vector3(0, 0.715 + br * 0.4, 0.26);
      const ribcage = new THREE.Vector3(0, 0.74 + br * 0.3, -0.18);
      const head = new THREE.Vector3(0, 0.75 + br * 0.3, -0.38);
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_NX);

      let handL: THREE.Vector3;
      let handR: THREE.Vector3;
      let poleL: THREE.Vector3;
      let poleR: THREE.Vector3;

      if (variant === 1) {
        // Swiss-ball supine chest fly (wide semicircular hug arc)
        const flyAng = THREE.MathUtils.lerp(1.24, 0.2, press);
        const radius = 0.49;
        const hx = Math.sin(flyAng) * radius + 0.07;
        const hy = ribcage.y + Math.cos(flyAng) * radius;
        handL = new THREE.Vector3(hx, hy, -0.15);
        handR = new THREE.Vector3(-hx, hy, -0.15);
        poleL = new THREE.Vector3(0.42, -0.84, 0.34).normalize();
        poleR = new THREE.Vector3(-0.42, -0.84, 0.34).normalize();
      } else if (variant >= 2) {
        // Single-arm Swiss-ball press: ONLY right arm moves while left arm holds steady!
        handL = new THREE.Vector3(0.21, 1.22, -0.16);
        handR = new THREE.Vector3(
          THREE.MathUtils.lerp(-0.39, -0.21, press),
          THREE.MathUtils.lerp(0.89, 1.22, press),
          -0.14,
        );
        poleL = new THREE.Vector3(0.68, -0.6, 0.42).normalize();
        poleR = new THREE.Vector3(-0.72, -0.56, 0.4).normalize();
      } else {
        // Bilateral Swiss-ball supine press (variant === 0)
        const hx = THREE.MathUtils.lerp(0.39, 0.21, press);
        const hy = THREE.MathUtils.lerp(0.89, 1.22, press);
        handL = new THREE.Vector3(hx, hy, -0.14);
        handR = new THREE.Vector3(-hx, hy, -0.14);
        poleL = new THREE.Vector3(0.72, -0.56, 0.4).normalize();
        poleR = new THREE.Vector3(-0.72, -0.56, 0.4).normalize();
      }

      const pose: RigPose = {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL,
        handR,
        footL: new THREE.Vector3(0.22, 0.004, 0.68),
        footR: new THREE.Vector3(-0.22, 0.004, 0.68),
        elbowPoleL: poleL,
        elbowPoleR: poleR,
        kneePoleL: new THREE.Vector3(0.14, 0.72, 0.68).normalize(),
        kneePoleR: new THREE.Vector3(-0.14, 0.72, 0.68).normalize(),
        footForwardL: V_Z.clone(),
        footForwardR: V_Z.clone(),
        handPostureL: 'grip',
        handPostureR: 'grip',
      };

      if (equip !== 'none') {
        mountHeldEquipment(eq, pose, equip, {
          activeSide: variant >= 2 && equip === 'dumbbell_single' ? 'R' : 'both',
          grip: variant === 1 ? 'neutral' : 'pronated',
        });
      } else {
        clampPoseArms(pose);
      }
      return { pose, phaseIndex, contraction01: 0.45 + press * 0.5, cycle01 };
    }

    if (kind === 'stability_ball_prone_hyper_extension') {
      eq.floorMat.visible = true;
      const ball = eq.use('swissBall');
      ball.root.position.set(0, 0.32, 0.04);

      if (variant >= 1) {
        // Swiss-ball reverse hyperextension: hands planted forward on floorMat, lifting straight legs behind
        const lift = drive;
        const pelvis = new THREE.Vector3(0, 0.725, 0.02);
        const ribcage = new THREE.Vector3(0, 0.515, 0.41);
        const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_NX);
        const spineMid = new THREE.Vector3(0, 0.68, 0.22);
        const head = ribcage.clone().addScaledVector(spineDir, 0.2);

        const pose: RigPose = {
          pelvis,
          spineMid,
          ribcage,
          head,
          torsoForward,
          torsoRight,
          handL: new THREE.Vector3(0.23, 0.034, 0.58),
          handR: new THREE.Vector3(-0.23, 0.034, 0.58),
          footL: new THREE.Vector3(0.14, 0.35, -0.76),
          footR: new THREE.Vector3(-0.14, 0.35, -0.76),
          elbowPoleL: new THREE.Vector3(0.55, 0.28, -0.78).normalize(),
          elbowPoleR: new THREE.Vector3(-0.55, 0.28, -0.78).normalize(),
          kneePoleL: new THREE.Vector3(0.05, -0.96, 0.25).normalize(),
          kneePoleR: new THREE.Vector3(-0.05, -0.96, 0.25).normalize(),
          headForward: new THREE.Vector3(0, -0.82, 0.57).normalize(),
          handPostureL: 'flat',
          handPostureR: 'flat',
          handPalmNormalL: V_Y.clone(),
          handPalmNormalR: V_Y.clone(),
          handForwardL: V_Z.clone(),
          handForwardR: V_Z.clone(),
        };

        const legAng = THREE.MathUtils.lerp(-0.48, 0.08, lift);
        const legDirL = new THREE.Vector3(0.06, Math.sin(legAng), -Math.cos(legAng)).normalize();
        const legDirR = new THREE.Vector3(-0.06, Math.sin(legAng), -Math.cos(legAng)).normalize();
        const toeDir = new THREE.Vector3(0, -Math.cos(legAng), -Math.sin(legAng)).normalize();
        aimLeg(pose, 'L', legDirL, legDirL, toeDir);
        aimLeg(pose, 'R', legDirR, legDirR, toeDir);

        return { pose, phaseIndex, contraction01: 0.45 + lift * 0.5, cycle01 };
      }

      // variant === 0: Feet anchored back in wide base, lifting chest into prone back extension over swissBall
      ball.root.position.set(0, 0.32, 0.16);
      const ext = drive;
      const pelvis = new THREE.Vector3(0, 0.695, -0.06);
      const pitch = THREE.MathUtils.lerp(0.02, 0.44, ext);
      const ribcage = new THREE.Vector3(
        0,
        pelvis.y + 0.44 * Math.sin(pitch),
        pelvis.z + 0.44 * Math.cos(pitch),
      );
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_NX);
      // Keep spineMid lifted cleanly above top surface of ball (y = 0.64) at all phases
      const spineMid = computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.032 + ext * 0.014);
      const upperDir = new THREE.Vector3().subVectors(ribcage, spineMid).normalize();
      const head = ribcage.clone().addScaledVector(upperDir, 0.2);

      const pose: RigPose = {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.21, head.y + 0.02, head.z - 0.02),
        handR: new THREE.Vector3(-0.21, head.y + 0.02, head.z - 0.02),
        footL: new THREE.Vector3(0.32, 0.13, -0.66),
        footR: new THREE.Vector3(-0.32, 0.13, -0.66),
        elbowPoleL: new THREE.Vector3(0.9, 0.28, -0.32).normalize(),
        elbowPoleR: new THREE.Vector3(-0.9, 0.28, -0.32).normalize(),
        kneePoleL: new THREE.Vector3(0.24, -0.93, -0.28).normalize(),
        kneePoleR: new THREE.Vector3(-0.24, -0.93, -0.28).normalize(),
        footForwardL: new THREE.Vector3(0, -0.82, 0.57).normalize(),
        footForwardR: new THREE.Vector3(0, -0.82, 0.57).normalize(),
        handPostureL: 'neutral',
        handPostureR: 'neutral',
      };

      if (equip !== 'none') {
        pose.handL.set(0.14, ribcage.y - 0.1, ribcage.z + 0.12);
        pose.handR.set(-0.14, ribcage.y - 0.1, ribcage.z + 0.12);
        mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
      }
      return { pose, phaseIndex, contraction01: 0.45 + ext * 0.5, cycle01 };
    }

    // 'floor_true_l_sit_v_sit_compression'
    // TRUE bodyweight hands planted directly on floorMat — NEVER show parallettes!
    eq.floorMat.visible = true;

    if (variant >= 2) {
      // Seated floor pike active leg-compression pulses
      const pulse = drive;
      const pelvis = new THREE.Vector3(0, 0.128, -0.18);
      const lean = 0.26 + pulse * 0.08;
      const ribcage = new THREE.Vector3(
        0,
        pelvis.y + 0.43 * Math.cos(lean),
        pelvis.z + 0.43 * Math.sin(lean),
      );
      const head = new THREE.Vector3(
        0,
        pelvis.y + 0.625 * Math.cos(lean),
        pelvis.z + 0.625 * Math.sin(lean),
      );
      const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_NX);

      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.02),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        shoulderLiftL: -0.02,
        shoulderLiftR: -0.02,
        handL: new THREE.Vector3(0.25, 0.034, 0.1),
        handR: new THREE.Vector3(-0.25, 0.034, 0.1),
        footL: new THREE.Vector3(0.11, 0.14, 0.64),
        footR: new THREE.Vector3(-0.11, 0.14, 0.64),
        elbowPoleL: new THREE.Vector3(0.42, 0.12, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.42, 0.12, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0.05, 0.98, -0.15).normalize(),
        kneePoleR: new THREE.Vector3(-0.05, 0.98, -0.15).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: V_Y.clone(),
        handPalmNormalR: V_Y.clone(),
        handForwardL: V_Z.clone(),
        handForwardR: V_Z.clone(),
      };

      const liftAng = THREE.MathUtils.lerp(0.02, 0.42, pulse);
      const dirL = new THREE.Vector3(0.05, Math.sin(liftAng), Math.cos(liftAng)).normalize();
      const dirR = new THREE.Vector3(-0.05, Math.sin(liftAng), Math.cos(liftAng)).normalize();
      const toeDir = new THREE.Vector3(0, 0.45, 0.89).normalize();
      aimLeg(pose, 'L', dirL, dirL, toeDir);
      aimLeg(pose, 'R', dirR, dirR, toeDir);

      return { pose, phaseIndex, contraction01: 0.45 + pulse * 0.5, cycle01 };
    }

    if (variant === 1) {
      // Floor high V-sit hold (hands flat on floorMat, hips levitated, straight legs piked at ~50 deg)
      const pelvis = new THREE.Vector3(0, 0.195 + br * 0.4, 0.04);
      const ribcage = new THREE.Vector3(0, 0.562 + br * 0.4, -0.155);
      const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_NX);
      const head = ribcage.clone().addScaledVector(spineDir, 0.195);

      const pose: RigPose = {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.015),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        shoulderLiftL: -0.035,
        shoulderLiftR: -0.035,
        handL: new THREE.Vector3(0.24, 0.034, 0.01),
        handR: new THREE.Vector3(-0.24, 0.034, 0.01),
        footL: new THREE.Vector3(0.11, 0.78, 0.56),
        footR: new THREE.Vector3(-0.11, 0.78, 0.56),
        elbowPoleL: new THREE.Vector3(0.25, 0.05, -0.96).normalize(),
        elbowPoleR: new THREE.Vector3(-0.25, 0.05, -0.96).normalize(),
        kneePoleL: new THREE.Vector3(0.06, 0.85, -0.52).normalize(),
        kneePoleR: new THREE.Vector3(-0.06, 0.85, -0.52).normalize(),
        headForward: V_Z.clone(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: V_Y.clone(),
        handPalmNormalR: V_Y.clone(),
        handForwardL: V_Z.clone(),
        handForwardR: V_Z.clone(),
      };

      const vAng = 0.76 + sin * 0.02 * rom;
      const dirL = new THREE.Vector3(0.05, Math.sin(vAng), Math.cos(vAng)).normalize();
      const dirR = new THREE.Vector3(-0.05, Math.sin(vAng), Math.cos(vAng)).normalize();
      const toeDir = new THREE.Vector3(0, 0.88, 0.47).normalize();
      aimLeg(pose, 'L', dirL, dirL, toeDir);
      aimLeg(pose, 'R', dirR, dirR, toeDir);

      return { pose, phaseIndex, contraction01: 0.86 + Math.abs(sin) * 0.1, cycle01 };
    }

    // variant === 0: Floor full L-sit hold (hands flat on floorMat, hips levitated, horizontal legs)
    const pelvis = new THREE.Vector3(0, 0.188 + br * 0.4, -0.05);
    const ribcage = new THREE.Vector3(0, 0.596 + br * 0.4, -0.08);
    const head = new THREE.Vector3(0, 0.794 + br * 0.4, -0.065);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(pelvis, ribcage, V_NX);

    const pose: RigPose = {
      pelvis,
      spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.015),
      ribcage,
      head,
      torsoForward,
      torsoRight,
      shoulderLiftL: -0.035,
      shoulderLiftR: -0.035,
      handL: new THREE.Vector3(0.24, 0.034, 0.02),
      handR: new THREE.Vector3(-0.24, 0.034, 0.02),
      footL: new THREE.Vector3(0.09, 0.2, 0.78),
      footR: new THREE.Vector3(-0.09, 0.2, 0.78),
      elbowPoleL: new THREE.Vector3(0.25, 0.05, -0.96).normalize(),
      elbowPoleR: new THREE.Vector3(-0.25, 0.05, -0.96).normalize(),
      kneePoleL: V_Y.clone(),
      kneePoleR: V_Y.clone(),
      headForward: V_Z.clone(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: V_Y.clone(),
      handPalmNormalR: V_Y.clone(),
      handForwardL: V_Z.clone(),
      handForwardR: V_Z.clone(),
    };

    const lDirL = new THREE.Vector3(0.04, 0.04 + sin * 0.014 * rom, 0.998).normalize();
    const lDirR = new THREE.Vector3(-0.04, 0.04 + sin * 0.014 * rom, 0.998).normalize();
    const toeDir = new THREE.Vector3(0, 0.38, 0.92).normalize();
    aimLeg(pose, 'L', lDirL, lDirL, toeDir);
    aimLeg(pose, 'R', lDirR, lDirR, toeDir);

    return { pose, phaseIndex, contraction01: 0.84 + Math.abs(sin) * 0.1, cycle01 };
  };
}
