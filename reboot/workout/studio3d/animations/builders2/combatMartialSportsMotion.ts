import * as THREE from 'three';
import { makeStandingBase, type ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import {
  makeStraightPlankPose,
  mountHeldEquipment,
  showTurfTrack,
  transformPoseWorld,
  type HeldEquipKind,
} from '@/reboot/workout/studio3d/animations/builders/common';

export type CombatSportsKind =
  // Boxing, Kickboxing & Muay Thai
  | 'combat_boxing_combo'
  | 'combat_boxing_pivot'
  | 'combat_teep_kick'
  | 'combat_roundhouse_kick'
  | 'combat_side_kick'
  | 'combat_knee_strike'
  | 'combat_elbow_strike'
  | 'combat_check_counter'
  // Grappling (Wrestling, BJJ, Judo) & Capoeira
  | 'combat_penetration_step'
  | 'combat_technical_standup'
  | 'combat_sit_out'
  | 'combat_judo_entry'
  | 'combat_capoeira_ginga'
  // Expanded Sport-Specific Conditioning & Biomechanics
  | 'sport_soccer_drill'
  | 'sport_throw_mechanics'
  | 'sport_volleyball_drill'
  | 'sport_climbing_drill'
  | 'sport_paddle_stroke'
  | 'sport_surf_popup'
  | 'sport_ski_mogul'
  | 'sport_track_hurdle'
  | 'sport_parkour_drill';

export type CombatSportsSpec = {
  kind: CombatSportsKind;
  equip?: HeldEquipKind;
  span?: number;
  variant?: number;
};

export function createCombatSportsEvaluator(spec: CombatSportsSpec): ExerciseEvaluator {
  const { kind, equip = 'none', span = 1, variant = 0 } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const t = ((cycle01 % 1) + 1) % 1;
    const rad = t * Math.PI * 2;
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);
    const wave = 0.5 - 0.5 * cos;

    // -----------------------------------------------------------------------
    // 1. BOXING, MUAY THAI, KICKBOXING & CAPOEIRA
    // -----------------------------------------------------------------------
    if (
      kind === 'combat_boxing_combo' ||
      kind === 'combat_boxing_pivot' ||
      kind === 'combat_elbow_strike' ||
      kind === 'combat_capoeira_ginga'
    ) {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const bob = Math.abs(sin) * (kind === 'combat_capoeira_ginga' ? 0.16 : 0.08);
      const pose = makeStandingBase(0.84 - bob, 0.12, 0.22);
      const stepZ = kind === 'combat_capoeira_ginga' ? sin * 0.36 : 0.22;
      pose.footL.set(0.18, 0.004, stepZ);
      pose.footR.set(-0.2, 0.004, -stepZ);
      const tw = sin * 0.56;
      pose.torsoForward.set(Math.sin(tw), 0, Math.cos(tw)).normalize();
      pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();

      const pL = Math.max(0, sin);
      const pR = Math.max(0, -sin);
      if (kind === 'combat_elbow_strike') {
        pose.handL.set(0.14 - pL * 0.26, 1.32, 0.26 + pL * 0.14);
        pose.handR.set(-0.14 + pR * 0.26, 1.32, 0.26 + pR * 0.14);
        pose.elbowPoleL.set(0.88, 0.12, 0.46).normalize();
        pose.elbowPoleR.set(-0.88, 0.12, 0.46).normalize();
      } else {
        const reach = variant === 1 ? 0.34 : 0.46;
        const hookY = variant === 2 ? 0.18 : 0;
        pose.handL.set(
          0.18 - pL * (variant === 1 ? 0.16 : 0),
          1.32 - hookY * pL,
          0.22 + pL * reach,
        );
        pose.handR.set(
          -0.18 + pR * (variant === 1 ? 0.16 : 0),
          1.32 - hookY * pR,
          0.22 + pR * reach,
        );
        pose.elbowPoleL.set(0.55, -0.5, -0.66).normalize();
        pose.elbowPoleR.set(-0.55, -0.5, -0.66).normalize();
      }
      const xShift =
        kind === 'combat_boxing_pivot' || kind === 'combat_capoeira_ginga'
          ? sin * 0.38 * span
          : sin * 0.12;
      const yaw = kind === 'combat_boxing_pivot' ? sin * 0.62 : sin * 0.18;
      transformPoseWorld(pose, xShift, 0, cos * 0.12, yaw);
      if (equip !== 'none') mountHeldEquipment(eq, pose, equip);
      return { pose, phaseIndex, contraction01: 0.65 + Math.abs(sin) * 0.3, cycle01 };
    }

    if (
      kind === 'combat_teep_kick' ||
      kind === 'combat_roundhouse_kick' ||
      kind === 'combat_side_kick' ||
      kind === 'combat_knee_strike' ||
      kind === 'combat_check_counter'
    ) {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const strike = Math.pow(wave, 1.2);
      const pose = makeStandingBase(
        0.86,
        kind === 'combat_knee_strike' ? -0.14 * strike : 0.04,
        0.16,
      );
      pose.footL.set(0.12, 0.004, 0.02);
      if (kind === 'combat_knee_strike' || kind === 'combat_check_counter') {
        pose.footR.set(-0.14, 0.04 + strike * 0.46, -0.1 + strike * 0.38);
        pose.kneePoleR.set(-0.12, 0.65, 0.75).normalize();
        pose.handL.set(0.16, 1.38 - strike * 0.26, 0.32 - strike * 0.08);
        pose.handR.set(-0.16, 1.38 - strike * 0.26, 0.32 - strike * 0.08);
      } else if (kind === 'combat_roundhouse_kick' || kind === 'combat_side_kick') {
        const ang = strike * 1.35;
        pose.torsoForward.set(0.48 * strike, 0, Math.cos(strike * 0.5)).normalize();
        pose.footR.set(-0.28 - Math.sin(ang) * 0.34, 0.04 + strike * 0.72, -0.06 + strike * 0.44);
        pose.kneePoleR.set(-0.78, 0.48, 0.4).normalize();
        pose.handL.set(0.22, 1.34, 0.22);
        pose.handR.set(-0.28, 1.26, 0.16);
      } else {
        // Front teep / push kick
        pose.torsoForward.set(0, 0.18 * strike, 0.98).normalize();
        pose.footR.set(-0.12, 0.04 + strike * 0.68, -0.12 + strike * 0.78);
        pose.kneePoleR.set(-0.08, 0.72, 0.68).normalize();
        pose.handL.set(0.2, 1.34, 0.24);
        pose.handR.set(-0.24, 1.24, 0.18);
      }
      return { pose, phaseIndex, contraction01: strike, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 2. GRAPPLING (WRESTLING, BJJ, JUDO)
    // -----------------------------------------------------------------------
    if (kind === 'combat_penetration_step' || kind === 'combat_judo_entry') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const drive = wave;
      const drop = kind === 'combat_penetration_step' ? drive * 0.34 : drive * 0.24;
      const pose = makeStandingBase(0.84 - drop, 0.2 + drive * 0.24, 0.22);
      if (kind === 'combat_judo_entry') {
        const yaw = drive * 1.35;
        pose.handL.set(0.24, 1.26, 0.36);
        pose.handR.set(-0.18, 1.16, 0.32);
        transformPoseWorld(pose, drive * 0.2, 0, drive * 0.26 - 0.12, yaw);
      } else {
        pose.footL.set(0.18, 0.004, 0.16 + drive * 0.32);
        pose.footR.set(-0.18, 0.004 + drive * 0.02, -0.2 - drive * 0.1);
        pose.handL.set(0.26, pose.pelvis.y + 0.18, 0.32 + drive * 0.22);
        pose.handR.set(-0.26, pose.pelvis.y + 0.18, 0.32 + drive * 0.22);
        transformPoseWorld(pose, 0, 0, drive * 0.38 - 0.18, 0);
      }
      return { pose, phaseIndex, contraction01: drive, cycle01 };
    }

    if (kind === 'combat_technical_standup' || kind === 'combat_sit_out') {
      eq.floorMat.visible = true;
      const up = wave;
      const pose = {
        pelvis: new THREE.Vector3(sin * 0.16, 0.26 + up * 0.28, -0.06),
        ribcage: new THREE.Vector3(sin * 0.1, 0.64 + up * 0.26, -0.18 + up * 0.16),
        head: new THREE.Vector3(sin * 0.08, 0.84 + up * 0.26, -0.22 + up * 0.18),
        torsoForward: new THREE.Vector3(sin * 0.45, 0.35, 0.82).normalize(),
        torsoRight: new THREE.Vector3(-0.88, 0, 0.45).normalize(),
        handL: new THREE.Vector3(0.24, 0.88 + up * 0.26, 0.26),
        handR: new THREE.Vector3(-0.28, 0.05, -0.34),
        footL: new THREE.Vector3(0.2, 0.04, 0.36),
        footR: new THREE.Vector3(-0.26, 0.12 + up * 0.14, 0.48 - up * 0.62),
        elbowPoleL: new THREE.Vector3(0.65, -0.35, -0.66).normalize(),
        elbowPoleR: new THREE.Vector3(-0.45, 0.25, -0.86).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.92, 0.36).normalize(),
        kneePoleR: new THREE.Vector3(-0.45, 0.82, 0.36).normalize(),
        handPostureR: 'flat' as const,
      };
      return { pose, phaseIndex, contraction01: up, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 3. EXPANDED SPORT-SPECIFIC BIOMECHANICS
    // -----------------------------------------------------------------------
    if (kind === 'sport_climbing_drill') {
      eq.pullupRig.visible = true;
      const lock = wave;
      const shiftX = sin * 0.24;
      const ribY = 1.66 + lock * 0.42;
      const pelY = ribY - 0.44;
      const pose = {
        pelvis: new THREE.Vector3(shiftX * 0.65, pelY, -0.24),
        ribcage: new THREE.Vector3(shiftX, ribY, -0.24),
        head: new THREE.Vector3(shiftX, ribY + 0.2, -0.24),
        torsoForward: new THREE.Vector3(0, 0.08, 0.99).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.32, 2.22, 0),
        handR: new THREE.Vector3(
          -0.32,
          variant === 1 ? 2.22 - Math.max(0, sin) * 0.36 : 2.22,
          variant === 1 ? -0.06 : 0,
        ),
        footL: new THREE.Vector3(shiftX * 0.4 + 0.18, Math.max(0.2, pelY - 0.68), -0.3),
        footR: new THREE.Vector3(shiftX * 0.4 - 0.26, Math.max(0.24, pelY - 0.56), -0.24),
        elbowPoleL: new THREE.Vector3(0.65, -0.45, -0.6).normalize(),
        elbowPoleR: new THREE.Vector3(-0.65, -0.45, -0.6).normalize(),
        kneePoleL: new THREE.Vector3(0.45, 0.2, 0.87).normalize(),
        kneePoleR: new THREE.Vector3(-0.45, 0.2, 0.87).normalize(),
      };
      return { pose, phaseIndex, contraction01: lock, cycle01 };
    }

    if (kind === 'sport_surf_popup') {
      eq.floorMat.visible = true;
      const up = 1 - depth;
      const pose = makeStraightPlankPose({
        ang: 0.16 + up * 0.64,
        surfaceY: 0.024,
        footZ: -0.78 + up * 0.64,
        stanceHalf: 0.2,
        handL: new THREE.Vector3(0.26, 0.04 + up * 1.02, 0.38 - up * 0.18),
        handR: new THREE.Vector3(-0.26, 0.04 + up * 0.94, 0.38 - up * 0.26),
      });
      return { pose, phaseIndex, contraction01: up, cycle01 };
    }

    if (kind === 'sport_paddle_stroke') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const tw = sin * 0.68;
      const pose = makeStandingBase(0.84, 0.18, 0.22);
      pose.torsoForward.set(Math.sin(tw), -0.18, Math.cos(tw)).normalize();
      pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();
      pose.handL.set(0.32 + sin * 0.26, 1.12 + cos * 0.16, 0.4 + sin * 0.14);
      pose.handR.set(-0.32 + sin * 0.26, 1.12 - cos * 0.16, 0.4 - sin * 0.14);
      pose.elbowPoleL.set(0.75, -0.4, -0.52).normalize();
      pose.elbowPoleR.set(-0.75, -0.4, -0.52).normalize();
      mountHeldEquipment(eq, pose, equip === 'none' ? 'dowel' : equip, {
        pulleyY: 1.1,
        pulleyZ: 0.98,
      });
      return { pose, phaseIndex, contraction01: Math.abs(sin), cycle01 };
    }

    if (kind === 'sport_throw_mechanics') {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const tw = sin * 0.72;
      const pose = makeStandingBase(0.84, 0.08, 0.24);
      pose.footL.set(0.18, 0.004, 0.24);
      pose.footR.set(-0.2, 0.004, -0.24);
      pose.torsoForward.set(Math.sin(tw), 0, Math.cos(tw)).normalize();
      pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();
      pose.handR.set(-0.36 + tw * 0.34, 1.46 + cos * 0.18, 0.08 + tw * 0.36);
      pose.handL.set(0.28 - tw * 0.14, 1.24, 0.28);
      pose.elbowPoleR.set(-0.82, 0.28, -0.48).normalize();
      pose.elbowPoleL.set(0.65, -0.45, -0.6).normalize();
      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { activeSide: 'R' });
      return { pose, phaseIndex, contraction01: Math.abs(sin), cycle01 };
    }

    if (
      kind === 'sport_ski_mogul' ||
      kind === 'sport_parkour_drill' ||
      kind === 'sport_volleyball_drill'
    ) {
      showTurfTrack(eq, { showGrid: true, showLane: false });
      const air =
        kind === 'sport_ski_mogul' ? Math.pow(Math.abs(cos), 1.4) * 0.16 : Math.max(0, sin) * 0.34;
      const crouch = kind === 'sport_ski_mogul' ? 0.24 : Math.max(0, -sin) * 0.26;
      const x = kind === 'sport_ski_mogul' ? sin * 0.56 * span : sin * 0.32 * span;
      const z = kind === 'sport_parkour_drill' ? cos * 0.42 * span : 0;
      const pose = makeStandingBase(0.86 - crouch + air, 0.18 + crouch * 0.4, 0.15);
      pose.footL.set(0.13, 0.004 + air, 0.02);
      pose.footR.set(-0.13, 0.004 + air, 0.02);
      const armUp = kind === 'sport_volleyball_drill' ? Math.max(0, sin) * 0.62 : air * 0.7;
      pose.handL.set(0.28, pose.ribcage.y + 0.04 + armUp, 0.24);
      pose.handR.set(-0.28, pose.ribcage.y + 0.04 + armUp, 0.24);
      pose.elbowPoleL.set(0.62, -0.45, -0.64).normalize();
      pose.elbowPoleR.set(-0.62, -0.45, -0.64).normalize();
      transformPoseWorld(pose, x, 0, z, 0);
      return { pose, phaseIndex, contraction01: 0.65 + air * 1.2, cycle01 };
    }

    // Soccer footwork/strike & Track hurdle trail/lead leg
    showTurfTrack(eq, {
      showGrid: true,
      showLane: kind === 'sport_track_hurdle',
      scrollCycle: t * 2,
      scrollDir: -1,
    });
    const swing = sin;
    const lift = Math.max(0, swing) * 0.44;
    const pose = makeStandingBase(0.86, 0.1, 0.16);
    pose.footL.set(0.14, 0.004, 0.02);
    pose.footR.set(
      kind === 'sport_track_hurdle' ? -0.26 - lift * 0.35 : -0.14 + swing * 0.18,
      0.04 + lift,
      swing * 0.48,
    );
    pose.handL.set(0.28, 1.12 + swing * 0.16, 0.2 + swing * 0.14);
    pose.handR.set(-0.28, 1.12 - swing * 0.16, 0.2 - swing * 0.14);
    pose.elbowPoleL.set(0.62, -0.45, -0.64).normalize();
    pose.elbowPoleR.set(-0.62, -0.45, -0.64).normalize();
    return { pose, phaseIndex, contraction01: 0.6 + Math.abs(swing) * 0.35, cycle01 };
  };
}
