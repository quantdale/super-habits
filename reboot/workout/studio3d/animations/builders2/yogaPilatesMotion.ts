import * as THREE from 'three';
import {
  makeSeatedBase,
  makeStandingBase,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  makeTallKneelingBase,
  mountHeldEquipment,
  type HeldEquipKind,
} from '@/reboot/workout/studio3d/animations/builders/common';

export type YogaPilatesKind =
  // Standing & Balance Yoga Asanas
  | 'yoga_warrior_1'
  | 'yoga_warrior_2'
  | 'yoga_warrior_3'
  | 'yoga_side_angle'
  | 'yoga_triangle'
  | 'yoga_tree'
  | 'yoga_half_moon'
  | 'yoga_chair'
  | 'yoga_eagle'
  | 'yoga_dancer'
  | 'yoga_wide_fold'
  | 'yoga_crescent_lunge'
  // Floor, Backbend, Inversion & Seated Yoga Asanas
  | 'yoga_boat'
  | 'yoga_wheel_bridge'
  | 'yoga_camel'
  | 'yoga_bow'
  | 'yoga_locust'
  | 'yoga_crow'
  | 'yoga_dolphin'
  | 'yoga_plow_shoulderstand'
  | 'yoga_seated_fold'
  | 'yoga_seated_asana'
  | 'yoga_janu_sirsasana'
  | 'yoga_updog_sphinx'
  | 'yoga_gate_pose'
  // Classical Pilates Mat
  | 'pilates_hundred'
  | 'pilates_roll_up'
  | 'pilates_leg_stretch'
  | 'pilates_crisscross'
  | 'pilates_teaser'
  | 'pilates_swan'
  | 'pilates_swimming'
  | 'pilates_saw_twist'
  | 'pilates_side_kick'
  | 'pilates_bridge_march'
  | 'pilates_leg_circles'
  | 'pilates_mermaid'
  | 'pilates_rolling_ball';

export type YogaPilatesSpec = {
  kind: YogaPilatesKind;
  equip?: HeldEquipKind;
  rom?: number;
  isHold?: boolean;
  useYogaBlock?: boolean;
  useStrap?: boolean;
  /** Subtle pose variant (0..3, e.g. twisted, revolved, arms overhead, eagle bind) */
  variant?: number;
};

export function createYogaPilatesEvaluator(spec: YogaPilatesSpec): ExerciseEvaluator {
  const { kind, equip = 'none', rom = 1, isHold = false, useYogaBlock = false, variant = 0 } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const t = ((cycle01 % 1) + 1) % 1;
    const rad = t * Math.PI * 2;
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);
    const wave = 0.5 - 0.5 * cos;
    const d = isHold ? 0.85 + sin * 0.05 : depth * rom;
    const br = sin * 0.018;

    if (useYogaBlock) {
      const yb = eq.use('yogaBlock');
      yb.root.position.set(0.32, 0, 0.24);
    }

    // -----------------------------------------------------------------------
    // 1. STANDING & BALANCING YOGA ASANAS
    // -----------------------------------------------------------------------
    if (
      kind === 'yoga_warrior_1' ||
      kind === 'yoga_warrior_2' ||
      kind === 'yoga_crescent_lunge' ||
      kind === 'yoga_side_angle'
    ) {
      eq.floorMat.visible = true;
      const sink = 0.24 * d;
      const pose = makeStandingBase(0.84 - sink, kind === 'yoga_side_angle' ? 0.28 : 0.04, 0.16);
      pose.footL.set(0.14, 0.004, 0.44);
      pose.footR.set(-0.16, 0.004, -0.44);
      if (kind === 'yoga_warrior_2') {
        pose.torsoForward.set(0.72, 0, 0.69).normalize();
        pose.torsoRight.set(-0.69, 0, 0.72).normalize();
        pose.handL.set(0.16, pose.ribcage.y + 0.06 + br, 0.66);
        pose.handR.set(-0.16, pose.ribcage.y + 0.06 + br, -0.66);
      } else if (kind === 'yoga_side_angle') {
        pose.ribcage.set(0.08, pose.pelvis.y + 0.36, 0.2);
        pose.head.set(0.12, pose.pelvis.y + 0.54, 0.3);
        pose.handL.set(0.28, 0.46, 0.42);
        pose.handR.set(-0.18, pose.ribcage.y + 0.46, 0.46);
      } else {
        const armOpen = variant === 1 ? 0.42 : 0.18;
        pose.handL.set(armOpen, pose.head.y + 0.32 + br, 0.06);
        pose.handR.set(-armOpen, pose.head.y + 0.32 + br, 0.06);
      }
      return { pose, phaseIndex, contraction01: 0.65 + wave * 0.2, cycle01 };
    }

    if (kind === 'yoga_warrior_3' || kind === 'yoga_half_moon' || kind === 'yoga_dancer') {
      eq.floorMat.visible = true;
      const tilt = d * 0.92;
      const pose = makeStandingBase(0.84, 0.12 + tilt * 0.92, 0.12);
      pose.pelvis.z = -0.14 * tilt;
      pose.ribcage.set(
        0,
        0.84 + 0.44 * Math.cos(tilt * 1.35),
        pose.pelvis.z + 0.44 * Math.sin(tilt * 1.35),
      );
      pose.head.set(
        0,
        0.84 + 0.64 * Math.cos(tilt * 1.35),
        pose.pelvis.z + 0.64 * Math.sin(tilt * 1.35),
      );
      pose.torsoForward
        .set(kind === 'yoga_half_moon' ? 0.7 : 0, -Math.sin(tilt * 1.25), Math.cos(tilt * 1.25))
        .normalize();
      pose.footL.set(0.06, 0.004, 0.02);
      pose.footR.set(-0.08, 0.14 + tilt * 0.72, -0.16 - tilt * 0.66);
      if (kind === 'yoga_half_moon') {
        pose.handL.set(0.22, Math.max(0.16, pose.ribcage.y - 0.56), pose.ribcage.z + 0.06);
        pose.handR.set(-0.22, pose.ribcage.y + 0.54, pose.ribcage.z);
      } else if (kind === 'yoga_dancer') {
        pose.handL.set(0.14, pose.head.y + 0.22, pose.head.z + 0.34);
        pose.handR.set(-0.12, pose.footR.y + 0.06, pose.footR.z + 0.08);
      } else {
        pose.handL.set(0.18, pose.ribcage.y + 0.04, pose.ribcage.z + 0.52);
        pose.handR.set(-0.18, pose.ribcage.y + 0.04, pose.ribcage.z + 0.52);
      }
      return { pose, phaseIndex, contraction01: 0.72, cycle01 };
    }

    if (kind === 'yoga_triangle' || kind === 'yoga_wide_fold') {
      eq.floorMat.visible = true;
      const fold = d;
      if (kind === 'yoga_wide_fold') {
        const lean = 0.25 + fold * 1.35;
        const pose = makeStandingBase(0.82, lean, 0.48);
        pose.pelvis.z = -0.18 * fold;
        pose.ribcage.set(0, 0.82 + 0.44 * Math.cos(lean), pose.pelvis.z + 0.44 * Math.sin(lean));
        pose.head.set(0, 0.82 + 0.64 * Math.cos(lean), pose.pelvis.z + 0.64 * Math.sin(lean));
        pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
        pose.handL.set(0.28, Math.max(0.12, pose.ribcage.y - 0.46), pose.ribcage.z + 0.14);
        pose.handR.set(-0.28, Math.max(0.12, pose.ribcage.y - 0.46), pose.ribcage.z + 0.14);
        return { pose, phaseIndex, contraction01: fold, cycle01 };
      }
      const side = 0.38 * fold;
      const pose = makeStandingBase(0.84, 0.12, 0.42);
      pose.ribcage.set(side, 1.18 - fold * 0.14, 0.04);
      pose.head.set(side * 1.4, 1.34 - fold * 0.18, 0.04);
      pose.torsoForward.set(variant === 1 ? -0.55 : 0.45, 0, 0.85).normalize();
      pose.handL.set(side + 0.26, 0.54, 0.22);
      pose.handR.set(side - 0.12, 1.66, 0.08);
      pose.elbowPoleL.set(0.85, 0.1, -0.5).normalize();
      return { pose, phaseIndex, contraction01: 0.65, cycle01 };
    }

    if (kind === 'yoga_tree' || kind === 'yoga_chair' || kind === 'yoga_eagle') {
      eq.floorMat.visible = true;
      if (kind === 'yoga_chair') {
        const drop = 0.34 * d;
        const tw = variant === 1 ? 0.58 : 0;
        const pose = makeStandingBase(0.86 - drop, 0.24 + drop * 0.5, 0.13);
        if (tw > 0) {
          pose.torsoForward.set(Math.sin(tw), -0.2, Math.cos(tw)).normalize();
          pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();
          pose.handL.set(0.24, pose.ribcage.y + 0.16, 0.36);
          pose.handR.set(0.06, pose.ribcage.y - 0.02, 0.44);
          pose.elbowPoleR.set(-0.35, -0.3, 0.88).normalize();
        } else {
          pose.handL.set(0.2, pose.head.y + 0.34, 0.24);
          pose.handR.set(-0.2, pose.head.y + 0.34, 0.24);
        }
        return { pose, phaseIndex, contraction01: 0.78, cycle01 };
      }
      const pose = makeStandingBase(kind === 'yoga_eagle' ? 0.74 : 0.88, 0.03, 0.1);
      pose.footL.set(0.06, 0.004, 0.02);
      pose.footR.set(
        kind === 'yoga_eagle' ? -0.06 : -0.06,
        kind === 'yoga_eagle' ? 0.26 : 0.52,
        kind === 'yoga_eagle' ? 0.28 : 0.04,
      );
      pose.kneePoleR
        .set(kind === 'yoga_eagle' ? -0.22 : -0.92, 0.15, kind === 'yoga_eagle' ? 0.96 : 0.32)
        .normalize();
      if (kind === 'yoga_eagle') {
        pose.handL.set(0.04, 1.38 + br, 0.3);
        pose.handR.set(-0.04, 1.34 + br, 0.28);
      } else {
        pose.handL.set(variant === 1 ? 0.06 : 0.24, variant === 1 ? 1.24 : 1.76 + br, 0.16);
        pose.handR.set(variant === 1 ? -0.06 : -0.24, variant === 1 ? 1.24 : 1.76 + br, 0.16);
      }
      return { pose, phaseIndex, contraction01: 0.68, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 2. FLOOR, BACKBEND, INVERSION & SEATED YOGA ASANAS
    // -----------------------------------------------------------------------
    eq.floorMat.visible = true;

    if (kind === 'yoga_boat' || kind === 'pilates_teaser') {
      const lift = 0.55 + 0.45 * d;
      const pose = {
        pelvis: new THREE.Vector3(0, 0.18, 0),
        ribcage: new THREE.Vector3(0, 0.46 + lift * 0.1, -0.24),
        head: new THREE.Vector3(0, 0.64 + lift * 0.1, -0.34),
        torsoForward: new THREE.Vector3(0, 0.45, 0.89).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, 0.54 + lift * 0.12, 0.34),
        handR: new THREE.Vector3(-0.24, 0.54 + lift * 0.12, 0.34),
        footL: new THREE.Vector3(0.14, 0.32 + lift * 0.34, 0.62),
        footR: new THREE.Vector3(-0.14, 0.32 + lift * 0.34, 0.62),
        elbowPoleL: new THREE.Vector3(0.45, -0.6, -0.65).normalize(),
        elbowPoleR: new THREE.Vector3(-0.45, -0.6, -0.65).normalize(),
        kneePoleL: new THREE.Vector3(0.12, 0.85, -0.5).normalize(),
        kneePoleR: new THREE.Vector3(-0.12, 0.85, -0.5).normalize(),
      };
      return { pose, phaseIndex, contraction01: lift, cycle01 };
    }

    if (kind === 'yoga_wheel_bridge' || kind === 'pilates_bridge_march') {
      const lift = kind === 'pilates_bridge_march' ? 0.36 : 0.36 + 0.24 * d;
      const marchL = kind === 'pilates_bridge_march' ? Math.max(0, sin) * 0.32 : 0;
      const marchR = kind === 'pilates_bridge_march' ? Math.max(0, -sin) * 0.32 : 0;
      const pose = {
        pelvis: new THREE.Vector3(0, 0.19 + lift, 0.08),
        ribcage: new THREE.Vector3(0, 0.22 + lift * 0.72, -0.34),
        head: new THREE.Vector3(0, 0.22 + lift * 0.4, -0.54),
        torsoForward: new THREE.Vector3(0, 0.96, 0.26).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(
          0.24,
          kind === 'yoga_wheel_bridge' ? 0.05 : 0.14,
          kind === 'yoga_wheel_bridge' ? -0.58 : 0.04,
        ),
        handR: new THREE.Vector3(
          -0.24,
          kind === 'yoga_wheel_bridge' ? 0.05 : 0.14,
          kind === 'yoga_wheel_bridge' ? -0.58 : 0.04,
        ),
        footL: new THREE.Vector3(0.18, 0.04 + marchL, 0.62 + marchL * 0.22),
        footR: new THREE.Vector3(-0.18, 0.04 + marchR, 0.62 + marchR * 0.22),
        elbowPoleL: new THREE.Vector3(0.6, 0.65, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.6, 0.65, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0.12, 0.92, 0.36).normalize(),
        kneePoleR: new THREE.Vector3(-0.12, 0.92, 0.36).normalize(),
      };
      return { pose, phaseIndex, contraction01: 0.75, cycle01 };
    }

    if (kind === 'yoga_camel' || kind === 'yoga_gate_pose') {
      const pose = makeTallKneelingBase(kind === 'yoga_camel' ? -0.26 * d : 0.06);
      pose.pelvis.y += 0.06;
      pose.ribcage.y += 0.06;
      pose.head.y += 0.06;
      pose.footL.y += 0.06;
      pose.footR.y += 0.06;
      if (kind === 'yoga_camel') {
        pose.handL.set(0.22, 0.42, -0.32);
        pose.handR.set(-0.22, 0.42, -0.32);
      } else {
        pose.footL.set(0.56, 0.04, 0.04);
        pose.ribcage.x = 0.14 * d;
        pose.head.x = 0.22 * d;
        pose.handL.set(0.46, 0.46, 0.06);
        pose.handR.set(0.06 * d - 0.18, 1.54, 0.14);
      }
      return { pose, phaseIndex, contraction01: 0.65, cycle01 };
    }

    if (
      kind === 'yoga_bow' ||
      kind === 'yoga_locust' ||
      kind === 'yoga_updog_sphinx' ||
      kind === 'pilates_swan' ||
      kind === 'pilates_swimming'
    ) {
      const arch = kind === 'yoga_updog_sphinx' ? 0.34 : 0.26 * d;
      const sw = kind === 'pilates_swimming' ? sin * 0.14 : 0;
      const pose = {
        pelvis: new THREE.Vector3(0, 0.21, -0.06),
        ribcage: new THREE.Vector3(0, 0.26 + arch, 0.34),
        head: new THREE.Vector3(0, 0.38 + arch * 1.3, 0.48),
        torsoForward: new THREE.Vector3(0, -0.7 + arch * 0.9, 0.7).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL:
          kind === 'pilates_swimming'
            ? new THREE.Vector3(0.24, 0.34 + sw, 0.84)
            : kind === 'yoga_bow'
              ? new THREE.Vector3(0.2, 0.48 + arch * 0.4, -0.26)
              : kind === 'yoga_locust'
                ? new THREE.Vector3(0.28, 0.36 + arch * 0.5, -0.24)
                : new THREE.Vector3(0.24, 0.06, 0.38),
        handR:
          kind === 'pilates_swimming'
            ? new THREE.Vector3(-0.24, 0.34 - sw, 0.84)
            : kind === 'yoga_bow'
              ? new THREE.Vector3(-0.2, 0.48 + arch * 0.4, -0.26)
              : kind === 'yoga_locust'
                ? new THREE.Vector3(-0.28, 0.36 + arch * 0.5, -0.24)
                : new THREE.Vector3(-0.24, 0.06, 0.38),
        footL: new THREE.Vector3(
          0.15,
          kind === 'yoga_bow' ? 0.54 + arch * 0.3 : 0.18 + arch * 0.5 - sw,
          kind === 'yoga_bow' ? -0.46 : -0.84,
        ),
        footR: new THREE.Vector3(
          -0.15,
          kind === 'yoga_bow' ? 0.54 + arch * 0.3 : 0.18 + arch * 0.5 + sw,
          kind === 'yoga_bow' ? -0.46 : -0.84,
        ),
        elbowPoleL: new THREE.Vector3(0.55, 0.4, -0.7).normalize(),
        elbowPoleR: new THREE.Vector3(-0.55, 0.4, -0.7).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
        handPostureL: 'flat' as const,
        handPostureR: 'flat' as const,
      };
      return { pose, phaseIndex, contraction01: 0.65 + wave * 0.25, cycle01 };
    }

    if (kind === 'yoga_crow' || kind === 'yoga_dolphin') {
      if (kind === 'yoga_crow') {
        const lean = 0.06 * wave;
        const pose = {
          pelvis: new THREE.Vector3(0, 0.62, -0.14 + lean),
          ribcage: new THREE.Vector3(0, 0.48, 0.24 + lean),
          head: new THREE.Vector3(0, 0.42, 0.44 + lean),
          torsoForward: new THREE.Vector3(0, -0.95, 0.3).normalize(),
          torsoRight: new THREE.Vector3(-1, 0, 0),
          handL: new THREE.Vector3(0.22, 0.04, 0.24),
          handR: new THREE.Vector3(-0.22, 0.04, 0.24),
          footL: new THREE.Vector3(0.18, 0.34, -0.34),
          footR: new THREE.Vector3(-0.18, 0.34, -0.34),
          elbowPoleL: new THREE.Vector3(0.45, 0.35, -0.82).normalize(),
          elbowPoleR: new THREE.Vector3(-0.45, 0.35, -0.82).normalize(),
          kneePoleL: new THREE.Vector3(0.55, -0.15, 0.82).normalize(),
          kneePoleR: new THREE.Vector3(-0.55, -0.15, 0.82).normalize(),
          handPostureL: 'flat' as const,
          handPostureR: 'flat' as const,
        };
        return { pose, phaseIndex, contraction01: 0.88, cycle01 };
      }
      const rock = sin * 0.08;
      const pose = {
        pelvis: new THREE.Vector3(0, 0.84, -0.08 + rock),
        ribcage: new THREE.Vector3(0, 0.46, 0.26 + rock),
        head: new THREE.Vector3(0, 0.34, 0.42 + rock),
        torsoForward: new THREE.Vector3(0, -0.72, -0.69).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.18, 0.04, 0.66),
        handR: new THREE.Vector3(-0.18, 0.04, 0.66),
        footL: new THREE.Vector3(0.16, 0.004, -0.54),
        footR: new THREE.Vector3(-0.16, 0.004, -0.54),
        elbowPoleL: new THREE.Vector3(0.35, -0.75, -0.55).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, -0.75, -0.55).normalize(),
        kneePoleL: new THREE.Vector3(0.05, 0.3, 0.95).normalize(),
        kneePoleR: new THREE.Vector3(-0.05, 0.3, 0.95).normalize(),
        handPostureL: 'flat' as const,
        handPostureR: 'flat' as const,
      };
      return { pose, phaseIndex, contraction01: 0.72, cycle01 };
    }

    if (kind === 'yoga_plow_shoulderstand') {
      const lift = 0.55 + 0.45 * d;
      const legAng = 1.45 + (variant === 1 ? 0.52 * d : 0);
      const pose = {
        pelvis: new THREE.Vector3(0, 0.36 + lift * 0.28, -0.06),
        ribcage: new THREE.Vector3(0, 0.22, -0.34),
        head: new THREE.Vector3(0, 0.2, -0.54),
        torsoForward: new THREE.Vector3(0, 0.65, 0.76).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, 0.34, -0.14),
        handR: new THREE.Vector3(-0.24, 0.34, -0.14),
        footL: new THREE.Vector3(
          0.14,
          0.46 + Math.sin(legAng) * 0.72,
          -0.06 + Math.cos(legAng) * 0.72,
        ),
        footR: new THREE.Vector3(
          -0.14,
          0.46 + Math.sin(legAng) * 0.72,
          -0.06 + Math.cos(legAng) * 0.72,
        ),
        elbowPoleL: new THREE.Vector3(0.65, -0.7, -0.25).normalize(),
        elbowPoleR: new THREE.Vector3(-0.65, -0.7, -0.25).normalize(),
        kneePoleL: new THREE.Vector3(0.12, 0.2, 0.96).normalize(),
        kneePoleR: new THREE.Vector3(-0.12, 0.2, 0.96).normalize(),
      };
      return { pose, phaseIndex, contraction01: 0.75, cycle01 };
    }

    if (
      kind === 'yoga_seated_fold' ||
      kind === 'yoga_seated_asana' ||
      kind === 'yoga_janu_sirsasana' ||
      kind === 'pilates_saw_twist' ||
      kind === 'pilates_mermaid' ||
      kind === 'pilates_rolling_ball'
    ) {
      const lean = kind === 'yoga_seated_fold' || kind === 'yoga_janu_sirsasana' ? 0.48 * d : 0.04;
      const pose = makeSeatedBase(0.18, -0.06, lean, 0.56, 0.34);
      if (kind === 'pilates_saw_twist') {
        const tw = sin * 0.72;
        pose.torsoForward.set(Math.sin(tw), -0.15, Math.cos(tw)).normalize();
        pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();
        pose.footL.set(0.38, 0.08, 0.68);
        pose.footR.set(-0.38, 0.08, 0.68);
        pose.handL.set(Math.cos(tw) * 0.52, 0.54, Math.sin(tw) * 0.52);
        pose.handR.set(-Math.cos(tw) * 0.52, 0.54, -Math.sin(tw) * 0.52);
      } else if (kind === 'pilates_mermaid') {
        const bend = sin * 0.24;
        pose.ribcage.x = bend;
        pose.head.x = bend * 1.45;
        pose.footL.set(0.32, 0.08, 0.48);
        pose.footR.set(-0.32, 0.08, 0.48);
        pose.handL.set(0.42 + bend, 0.22, 0.04);
        pose.handR.set(bend * 1.4 - 0.14, 0.96, 0.06);
      } else if (kind === 'pilates_rolling_ball') {
        const rock = sin * 0.22;
        pose.pelvis.set(0, 0.22 + Math.abs(rock) * 0.16, rock);
        pose.ribcage.set(0, 0.52 - rock * 0.35, -0.16 + rock * 0.8);
        pose.head.set(0, 0.68 - rock * 0.45, -0.22 + rock * 0.8);
        pose.footL.set(0.26, 0.24, 0.36 + rock * 0.6);
        pose.footR.set(-0.26, 0.24, 0.36 + rock * 0.6);
        pose.kneePoleL.set(0.48, 0.8, 0.35).normalize();
        pose.kneePoleR.set(-0.48, 0.8, 0.35).normalize();
        pose.handL.set(0.42, 0.36, 0.28 + rock * 0.6);
        pose.handR.set(-0.42, 0.36, 0.28 + rock * 0.6);
        pose.elbowPoleL.set(0.85, 0.2, -0.45).normalize();
        pose.elbowPoleR.set(-0.85, 0.2, -0.45).normalize();
      } else if (kind === 'yoga_seated_asana') {
        pose.footL.set(0.34, 0.08, 0.48);
        pose.footR.set(-0.34, 0.08, 0.48);
        pose.kneePoleL.set(0.6, 0.72, 0.34).normalize();
        pose.kneePoleR.set(-0.6, 0.72, 0.34).normalize();
        pose.handL.set(0.3, 0.42 + br, 0.28);
        pose.handR.set(-0.3, 0.42 + br, 0.28);
      } else {
        pose.footL.set(0.16, 0.08, 0.72);
        pose.footR.set(
          kind === 'yoga_janu_sirsasana' ? -0.34 : -0.16,
          0.08,
          kind === 'yoga_janu_sirsasana' ? 0.38 : 0.72,
        );
        pose.handL.set(0.2, 0.34, 0.48 + d * 0.18);
        pose.handR.set(-0.2, 0.34, 0.48 + d * 0.18);
      }
      return { pose, phaseIndex, contraction01: 0.6, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 3. CLASSICAL PILATES MAT (HUNDRED, ROLL-UP, LEG STRETCH, CRISSCROSS, SIDE-KICK, LEG CIRCLES)
    // -----------------------------------------------------------------------
    if (kind === 'pilates_side_kick') {
      const kickZ = sin * 0.42;
      const liftY = 0.22 + wave * 0.34;
      const pose = {
        pelvis: new THREE.Vector3(0, 0.22, 0.02),
        ribcage: new THREE.Vector3(0, 0.3, -0.36),
        head: new THREE.Vector3(0, 0.34, -0.56),
        torsoForward: new THREE.Vector3(1, 0, 0),
        torsoRight: new THREE.Vector3(0, -1, 0),
        handL: new THREE.Vector3(0.28, 0.14, -0.22),
        handR: new THREE.Vector3(0.14, 0.24, -0.56),
        footL: new THREE.Vector3(
          0.18,
          variant === 1 ? liftY : 0.28,
          0.78 + (variant === 1 ? 0 : kickZ),
        ),
        footR: new THREE.Vector3(0.02, 0.14, 0.78),
        elbowPoleL: new THREE.Vector3(0.35, 0.7, -0.6).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, 0.4, -0.85).normalize(),
        kneePoleL: new THREE.Vector3(0.95, 0.25, 0.1).normalize(),
        kneePoleR: new THREE.Vector3(0.95, -0.1, 0.1).normalize(),
      };
      return { pose, phaseIndex, contraction01: 0.7, cycle01 };
    }

    // Supine Pilates: Hundred, Roll-Up, Leg Stretch, Crisscross, Leg Circles
    const isRoll = kind === 'pilates_roll_up';
    const isHundred = kind === 'pilates_hundred';
    const isCircles = kind === 'pilates_leg_circles';
    const isCross = kind === 'pilates_crisscross';
    const curl = isRoll ? d * 0.56 : 0.22;
    const pump = isHundred ? Math.sin(rad * 4) * 0.08 : 0;
    const altL = kind === 'pilates_leg_stretch' || isCross ? 0.5 + 0.5 * sin : 1;
    const altR = kind === 'pilates_leg_stretch' || isCross ? 0.5 - 0.5 * sin : 1;

    const legAngL = isCircles ? 1.25 + sin * 0.24 : 0.65;
    const legR = 0.74;
    const pose = {
      pelvis: new THREE.Vector3(0, 0.19, 0.06),
      ribcage: new THREE.Vector3(0, 0.21 + curl * 0.62, -0.34 + curl * 0.28),
      head: new THREE.Vector3(0, 0.28 + curl * 0.74, -0.52 + curl * 0.34),
      torsoForward: new THREE.Vector3(isCross ? sin * 0.52 : 0, 0.88, 0.47).normalize(),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL: isRoll
        ? new THREE.Vector3(0.2, 0.34 + curl * 0.6, -0.5 + curl * 1.1)
        : isCross
          ? new THREE.Vector3(0.22, 0.44, -0.34)
          : new THREE.Vector3(0.26, 0.32 + pump, 0.18),
      handR: isRoll
        ? new THREE.Vector3(-0.2, 0.34 + curl * 0.6, -0.5 + curl * 1.1)
        : isCross
          ? new THREE.Vector3(-0.22, 0.44, -0.34)
          : new THREE.Vector3(-0.26, 0.32 + pump, 0.18),
      footL: isRoll
        ? new THREE.Vector3(0.15, 0.16, 0.82)
        : isCircles
          ? new THREE.Vector3(
              0.14 + cos * 0.22,
              0.19 + Math.sin(legAngL) * legR,
              0.06 + Math.cos(legAngL) * legR,
            )
          : new THREE.Vector3(0.14, 0.24 + altL * 0.38, 0.34 + altL * 0.42),
      footR:
        isRoll || isCircles
          ? new THREE.Vector3(-0.15, 0.16, 0.82)
          : new THREE.Vector3(-0.14, 0.24 + altR * 0.38, 0.34 + altR * 0.42),
      elbowPoleL: new THREE.Vector3(0.75, 0.35, -0.55).normalize(),
      elbowPoleR: new THREE.Vector3(-0.75, 0.35, -0.55).normalize(),
      kneePoleL: new THREE.Vector3(0.14, 0.88, -0.45).normalize(),
      kneePoleR: new THREE.Vector3(-0.14, 0.88, -0.45).normalize(),
    };
    if (equip !== 'none') mountHeldEquipment(eq, pose, equip);
    return { pose, phaseIndex, contraction01: 0.72, cycle01 };
  };
}
