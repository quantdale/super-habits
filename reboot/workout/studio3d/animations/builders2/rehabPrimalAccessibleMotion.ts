import * as THREE from 'three';
import {
  makeQuadrupedPose,
  makeSeatedBase,
  makeStandingBase,
  positionBandBetween,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  mountHeldEquipment,
  showTurfTrack,
  transformPoseWorld,
  type HeldEquipKind,
} from '@/reboot/workout/studio3d/animations/builders/common';

export type RehabPrimalKind =
  // Animal Flow & Primal Movement Transitions
  | 'animal_loaded_beast'
  | 'animal_side_kickthrough'
  | 'animal_front_step'
  | 'animal_scorpion'
  | 'animal_crab_reach'
  | 'animal_underswitch'
  // Clinical Physical Therapy & Joint-Specific Prehab
  | 'rehab_cervical'
  | 'rehab_scapular'
  | 'rehab_elbow_wrist'
  | 'rehab_mcgill'
  | 'rehab_hip_glute'
  | 'rehab_knee_tke'
  | 'rehab_ankle_foot'
  | 'rehab_restorative'
  // Seated / Chair / Desk / Low-Impact Accessible Conditioning & Mobility
  | 'chair_lower'
  | 'chair_upper'
  | 'accessible_standing';

export type RehabPrimalSpec = {
  kind: RehabPrimalKind;
  equip?: HeldEquipKind;
  rom?: number;
  isHold?: boolean;
  variant?: number;
};

export function createRehabPrimalEvaluator(spec: RehabPrimalSpec): ExerciseEvaluator {
  const { kind, equip = 'none', rom = 1, isHold = false, variant = 0 } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const t = ((cycle01 % 1) + 1) % 1;
    const rad = t * Math.PI * 2;
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);
    const wave = 0.5 - 0.5 * cos;
    void depth;
    void isHold;

    // -----------------------------------------------------------------------
    // 1. ANIMAL FLOW & PRIMAL MOVEMENT TRANSITIONS
    // -----------------------------------------------------------------------
    if (kind.startsWith('animal_')) {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      if (kind === 'animal_loaded_beast') {
        const surge = wave;
        const pose = makeQuadrupedPose(0);
        pose.pelvis.set(0, 0.44 + surge * 0.14, -0.44 + surge * 0.36);
        pose.ribcage.set(0, 0.44 + surge * 0.14, 0.0 + surge * 0.36);
        pose.head.set(0, 0.46 + surge * 0.14, 0.2 + surge * 0.36);
        pose.handL.set(0.22, 0.04, 0.38);
        pose.handR.set(-0.22, 0.04, 0.38);
        pose.footL.set(0.18, 0.12, -0.56);
        pose.footR.set(-0.18, 0.12, -0.56);
        return { pose, phaseIndex, contraction01: surge, cycle01 };
      }

      if (kind === 'animal_crab_reach') {
        const reach = wave;
        const pose = {
          pelvis: new THREE.Vector3(0, 0.36 + reach * 0.34, 0.04),
          ribcage: new THREE.Vector3(0, 0.48 + reach * 0.32, -0.34),
          head: new THREE.Vector3(0, 0.6 + reach * 0.28, -0.5),
          torsoForward: new THREE.Vector3(0, 0.94, 0.34).normalize(),
          torsoRight: new THREE.Vector3(-1, 0, 0),
          handL: new THREE.Vector3(0.24 - reach * 0.16, 0.05 + reach * 1.18, -0.44 - reach * 0.22),
          handR: new THREE.Vector3(-0.24, 0.05, -0.44),
          footL: new THREE.Vector3(0.2, 0.004, 0.44),
          footR: new THREE.Vector3(-0.2, 0.004, 0.44),
          elbowPoleL: new THREE.Vector3(0.45, 0.35, -0.82).normalize(),
          elbowPoleR: new THREE.Vector3(-0.25, 0.2, -0.95).normalize(),
          kneePoleL: new THREE.Vector3(0.12, 0.9, 0.42).normalize(),
          kneePoleR: new THREE.Vector3(-0.12, 0.9, 0.42).normalize(),
          handPostureL: 'flat' as const,
          handPostureR: 'flat' as const,
        };
        return { pose, phaseIndex, contraction01: reach, cycle01 };
      }

      if (
        kind === 'animal_side_kickthrough' ||
        kind === 'animal_front_step' ||
        kind === 'animal_underswitch'
      ) {
        const kick = sin;
        const pose = makeQuadrupedPose(0);
        pose.pelvis.set(kick * 0.14, 0.58, -0.18);
        pose.ribcage.set(kick * 0.08, 0.62, 0.22);
        pose.head.set(kick * 0.06, 0.7, 0.4);
        pose.torsoForward.set(kick * 0.65, -0.75, 0.12).normalize();
        pose.handL.set(0.26, 0.05 + Math.max(0, kick) * 0.52, 0.28);
        pose.handR.set(-0.26, 0.05 + Math.max(0, -kick) * 0.52, 0.28);
        pose.footL.set(
          0.26 + Math.max(0, -kick) * 0.44,
          0.18 + Math.max(0, -kick) * 0.14,
          -0.46 + Math.max(0, -kick) * 0.62,
        );
        pose.footR.set(
          -0.26 - Math.max(0, kick) * 0.44,
          0.18 + Math.max(0, kick) * 0.14,
          -0.46 + Math.max(0, kick) * 0.62,
        );
        pose.kneePoleL.set(0.45, -0.5, 0.74).normalize();
        pose.kneePoleR.set(-0.45, -0.5, 0.74).normalize();
        return { pose, phaseIndex, contraction01: Math.abs(kick), cycle01 };
      }

      // Animal scorpion reach
      const open = wave;
      const pose = {
        pelvis: new THREE.Vector3(0, 0.84, -0.06),
        ribcage: new THREE.Vector3(0, 0.52, 0.24),
        head: new THREE.Vector3(0, 0.38, 0.38),
        torsoForward: new THREE.Vector3(0, -0.7, -0.71).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, 0.04, 0.58),
        handR: new THREE.Vector3(-0.24, 0.04, 0.58),
        footL: new THREE.Vector3(0.16, 0.004, -0.54),
        footR: new THREE.Vector3(0.12 * open - 0.16, 0.48 + open * 0.68, -0.56 - open * 0.16),
        elbowPoleL: new THREE.Vector3(0.4, 0.6, -0.6).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, 0.6, -0.6).normalize(),
        kneePoleL: new THREE.Vector3(0, 0.3, 0.95).normalize(),
        kneePoleR: new THREE.Vector3(-0.55, 0.4, 0.72).normalize(),
        handPostureL: 'flat' as const,
        handPostureR: 'flat' as const,
      };
      return { pose, phaseIndex, contraction01: open, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 2. CLINICAL PHYSICAL THERAPY & JOINT-SPECIFIC PREHAB
    // -----------------------------------------------------------------------
    if (kind === 'rehab_cervical') {
      const pose = makeStandingBase(0.88, 0.02, 0.16);
      const tuck = wave * 0.045;
      pose.head.z -= tuck;
      pose.headForward = new THREE.Vector3(
        variant === 1 ? sin * 0.52 : 0,
        -tuck * 4,
        0.95,
      ).normalize();
      pose.handL.set(0.26, 0.96, 0.06);
      pose.handR.set(-0.26, 0.96, 0.06);
      return { pose, phaseIndex, contraction01: wave, cycle01 };
    }

    if (kind === 'rehab_scapular') {
      eq.use('studioWall');
      const pose = makeStandingBase(0.86, 0, 0.17);
      pose.pelvis.z = -0.12;
      pose.ribcage.z = -0.12;
      pose.head.z = -0.12;
      pose.footL.z = 0.04;
      pose.footR.z = 0.04;
      const slide = wave * 0.38 * rom;
      if (equip === 'medicine_ball') {
        const cx = cos * 0.1 * rom;
        const cy = sin * 0.1 * rom;
        pose.handL.set(0.14 + cx, 1.32 + cy, 0.48);
        pose.handR.set(-0.14 + cx, 1.32 + cy, 0.48);
        pose.elbowPoleL.set(0.6, -0.5, -0.6).normalize();
        pose.elbowPoleR.set(-0.6, -0.5, -0.6).normalize();
      } else {
        pose.handL.set(0.36 - slide * 0.05, 1.34 + slide, -0.26);
        pose.handR.set(-0.36 + slide * 0.05, 1.34 + slide, -0.26);
        pose.elbowPoleL.set(0.9, -0.4, -0.15).normalize();
        pose.elbowPoleR.set(-0.9, -0.4, -0.15).normalize();
      }
      if (equip !== 'none') mountHeldEquipment(eq, pose, equip);
      return { pose, phaseIndex, contraction01: wave, cycle01 };
    }

    if (kind === 'rehab_elbow_wrist') {
      eq.flatBench.visible = true;
      const pose = makeSeatedBase(0.56, 0.16, 0.14, 0.64, 0.28);
      const flex = sin * 0.12 * rom;
      pose.handL.set(0.3, 0.74 + flex, 0.54);
      pose.handR.set(-0.3, 0.74 - (variant === 1 ? flex : -flex), 0.54);
      pose.handRollL = sin * 0.85;
      pose.handRollR = -sin * 0.85;
      pose.elbowPoleL.set(0.22, -0.84, 0.48).normalize();
      pose.elbowPoleR.set(-0.22, -0.84, 0.48).normalize();
      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
      return { pose, phaseIndex, contraction01: Math.abs(sin), cycle01 };
    }

    if (kind === 'rehab_mcgill') {
      eq.floorMat.visible = true;
      const lift = wave * 0.14;
      const pose = {
        pelvis: new THREE.Vector3(0, 0.19, 0.08),
        ribcage: new THREE.Vector3(0, 0.22 + lift, -0.34),
        head: new THREE.Vector3(0, 0.28 + lift * 1.3, -0.52),
        torsoForward: new THREE.Vector3(0, 0.94, 0.34).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.18, 0.14, -0.06),
        handR: new THREE.Vector3(-0.18, 0.14, -0.06),
        footL: new THREE.Vector3(0.16, 0.04, 0.56),
        footR: new THREE.Vector3(-0.16, 0.16, 0.84),
        elbowPoleL: new THREE.Vector3(0.85, 0.2, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.2, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0.12, 0.94, 0.32).normalize(),
        kneePoleR: new THREE.Vector3(-0.12, 0.94, 0.32).normalize(),
      };
      return { pose, phaseIndex, contraction01: wave, cycle01 };
    }

    if (kind === 'rehab_hip_glute') {
      eq.floorMat.visible = true;
      const open = wave;
      const pose = {
        pelvis: new THREE.Vector3(0, 0.22, 0.02),
        ribcage: new THREE.Vector3(0, 0.3, -0.36),
        head: new THREE.Vector3(0, 0.34, -0.56),
        torsoForward: new THREE.Vector3(1, 0, 0),
        torsoRight: new THREE.Vector3(0, -1, 0),
        handL: new THREE.Vector3(0.28, 0.16, -0.22),
        handR: new THREE.Vector3(0.14, 0.24, -0.56),
        footL: new THREE.Vector3(
          0.16,
          variant === 1 ? 0.24 + open * 0.34 : 0.22,
          variant === 1 ? 0.78 : 0.44,
        ),
        footR: new THREE.Vector3(0.02, 0.14, variant === 1 ? 0.78 : 0.44),
        elbowPoleL: new THREE.Vector3(0.35, 0.7, -0.6).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, 0.4, -0.85).normalize(),
        kneePoleL: new THREE.Vector3(0.75 - open * 0.45, 0.65 + open * 0.35, 0.12).normalize(),
        kneePoleR: new THREE.Vector3(0.95, -0.1, 0.1).normalize(),
      };
      return { pose, phaseIndex, contraction01: open, cycle01 };
    }

    if (kind === 'rehab_knee_tke') {
      const ext = wave;
      const pose = makeStandingBase(0.86, 0.04, 0.16);
      pose.footL.set(0.16, 0.004, 0.06 - ext * 0.04);
      pose.footR.set(-0.16, 0.004, -0.04);
      pose.kneePoleL.set(0.05, 0.1, 0.99).normalize();
      pose.handL.set(0.28, 0.98, 0.12);
      pose.handR.set(-0.28, 0.98, 0.12);
      const band = eq.use('resistanceBand');
      positionBandBetween(band, [
        new THREE.Vector3(0.16, 0.45, 0.22),
        new THREE.Vector3(0.16, 0.45, 0.96),
      ]);
      return { pose, phaseIndex, contraction01: ext, cycle01 };
    }

    if (kind === 'rehab_ankle_foot') {
      eq.flatBench.visible = true;
      const pose = makeSeatedBase(0.6, 0.22, 0.04, 0.76, 0.28);
      pose.footL.set(0.24, 0.16, 0.78);
      pose.footR.set(-0.24, 0.004, 0.74);
      pose.footForwardL = new THREE.Vector3(sin * 0.45, cos * 0.35, 0.84).normalize();
      pose.handL.set(0.28, 0.7, 0.48);
      pose.handR.set(-0.28, 0.7, 0.48);
      return { pose, phaseIndex, contraction01: 0.6, cycle01 };
    }

    if (kind === 'rehab_restorative') {
      eq.floorMat.visible = true;
      eq.use('studioWall');
      const br = sin * 0.018;
      const pose = {
        pelvis: new THREE.Vector3(0, 0.19, -0.14),
        ribcage: new THREE.Vector3(0, 0.21 + br, 0.28),
        head: new THREE.Vector3(0, 0.22, 0.48),
        torsoForward: new THREE.Vector3(0, 1, 0),
        torsoRight: new THREE.Vector3(1, 0, 0),
        handL: new THREE.Vector3(-0.34, 0.18, 0.22),
        handR: new THREE.Vector3(0.34, 0.18, 0.22),
        footL: new THREE.Vector3(-0.14, 0.96, -0.22),
        footR: new THREE.Vector3(0.14, 0.96, -0.22),
        elbowPoleL: new THREE.Vector3(-0.85, 0.1, -0.4).normalize(),
        elbowPoleR: new THREE.Vector3(0.85, 0.1, -0.4).normalize(),
        kneePoleL: new THREE.Vector3(-0.08, 0.1, 0.99).normalize(),
        kneePoleR: new THREE.Vector3(0.08, 0.1, 0.99).normalize(),
      };
      return { pose, phaseIndex, contraction01: 0.3 + wave * 0.25, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 3. SEATED / CHAIR / DESK / LOW-IMPACT ACCESSIBLE CONDITIONING & MOBILITY
    // -----------------------------------------------------------------------
    if (kind === 'chair_lower' || kind === 'chair_upper') {
      eq.flatBench.visible = true;
      if (kind === 'chair_lower') {
        const stand = variant === 1 ? wave : 0;
        const pose = makeSeatedBase(0.6 + stand * 0.28, 0.22, 0.06, 0.76, 0.28);
        if (variant !== 1) {
          pose.footL.set(0.26, 0.004 + Math.max(0, sin) * 0.28, 0.76 + Math.max(0, sin) * 0.14);
          pose.footR.set(-0.26, 0.004 + Math.max(0, -sin) * 0.28, 0.76 + Math.max(0, -sin) * 0.14);
        }
        pose.handL.set(0.28, pose.ribcage.y - 0.12, 0.52);
        pose.handR.set(-0.28, pose.ribcage.y - 0.12, 0.52);
        return { pose, phaseIndex, contraction01: 0.65, cycle01 };
      }
      const pose = makeSeatedBase(
        variant === 2 ? 0.65 : 0.6,
        variant === 2 ? 0.26 : 0.22,
        0.02,
        0.78,
        variant === 2 ? 0.3 : 0.28,
      );
      const lift = wave * 0.44 * rom;
      const tw = variant === 2 ? sin * 0.52 : 0;
      if (variant === 2) {
        pose.torsoForward.set(Math.sin(tw), 0, Math.cos(tw)).normalize();
        pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();
      }
      pose.handL.set(0.32, 0.98 + lift, 0.46 + (variant === 1 ? lift * 0.3 : 0));
      pose.handR.set(-0.32, 0.98 + lift, 0.46 + (variant === 1 ? lift * 0.3 : 0));
      pose.elbowPoleL.set(0.55, -0.55, -0.62).normalize();
      pose.elbowPoleR.set(-0.55, -0.55, -0.62).normalize();
      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral', pulleyY: 0.96 });
      return { pose, phaseIndex, contraction01: wave, cycle01 };
    }

    // Accessible low-impact standing march / step-touch
    showTurfTrack(eq, { showGrid: true, showLane: false });
    const step = sin;
    const liftL = Math.max(0, step) * 0.22;
    const liftR = Math.max(0, -step) * 0.22;
    const pose = makeStandingBase(0.88, 0.02, 0.18);
    pose.footL.set(0.16, 0.004 + liftL, 0.04 + liftL * 0.3);
    pose.footR.set(-0.16, 0.004 + liftR, 0.04 + liftR * 0.3);
    pose.handL.set(0.28, 1.06 + liftR * 0.8, 0.22);
    pose.handR.set(-0.28, 1.06 + liftL * 0.8, 0.22);
    pose.elbowPoleL.set(0.62, -0.45, -0.64).normalize();
    pose.elbowPoleR.set(-0.62, -0.45, -0.64).normalize();
    transformPoseWorld(pose, variant === 1 ? step * 0.34 : 0, 0, 0, 0);
    if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip: 'neutral' });
    return { pose, phaseIndex, contraction01: 0.55 + Math.abs(step) * 0.25, cycle01 };
  };
}
