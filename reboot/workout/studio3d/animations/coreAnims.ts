import * as THREE from 'three';
import {
  makeDeclineBenchPose,
  makeQuadrupedPose,
  makeStandingBase,
  positionCableRope,
  positionCableStrands,
  positionLandmineTo,
  positionRingsAt,
  toTowerLocal,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';

export const CORE_ANIMS: Record<string, ExerciseEvaluator> = {
  // 1. Forearm Plank
  plank: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.015;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.34 + breathe, -0.02),
        ribcage: new THREE.Vector3(0, 0.36 + breathe, 0.42),
        head: new THREE.Vector3(0, 0.35 + breathe, 0.64),
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.14, 0.04, 0.66),
        handR: new THREE.Vector3(-0.14, 0.04, 0.66),
        footL: new THREE.Vector3(0.11, 0.03, -0.82),
        footR: new THREE.Vector3(-0.11, 0.03, -0.82),
        elbowPoleL: new THREE.Vector3(0.15, -0.85, -0.5).normalize(),
        elbowPoleR: new THREE.Vector3(-0.15, -0.85, -0.5).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        footForwardL: new THREE.Vector3(0, -0.82, 0.57).normalize(),
        footForwardR: new THREE.Vector3(0, -0.82, 0.57).normalize(),
        headForward: new THREE.Vector3(0, -0.96, 0.28).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: 0.72 + breathe * 10,
      cycle01,
    };
  },

  // 2. Side Plank
  side_plank: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.015;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.41 + breathe, 0),
        ribcage: new THREE.Vector3(0, 0.49 + breathe, 0.42),
        head: new THREE.Vector3(0, 0.54 + breathe, 0.62),
        torsoForward: new THREE.Vector3(1, 0, 0),
        torsoRight: new THREE.Vector3(0, -1, 0),
        handL: new THREE.Vector3(0, 1.08 + breathe, 0.42),
        handR: new THREE.Vector3(0.26, 0.04, 0.42),
        footL: new THREE.Vector3(0, 0.14, -0.78),
        footR: new THREE.Vector3(0, 0.04, -0.78),
        elbowPoleL: new THREE.Vector3(-0.2, 0, -0.95).normalize(),
        elbowPoleR: new THREE.Vector3(-0.62, -0.78, 0).normalize(),
        kneePoleL: new THREE.Vector3(1, 0, 0),
        kneePoleR: new THREE.Vector3(1, 0, 0),
        handPostureL: 'neutral',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: 0.75 + breathe * 8,
      cycle01,
    };
  },

  // 3. Dead Bug
  dead_bug: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const swing = Math.sin(cycle01 * Math.PI * 2);
    const extL = Math.max(0, swing);
    const extR = Math.max(0, -swing);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.12, 0.12),
        ribcage: new THREE.Vector3(0, 0.13, -0.32),
        head: new THREE.Vector3(0, 0.16, -0.54),
        torsoForward: new THREE.Vector3(0, 1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.2, 0.66 - extL * 0.48, -0.3 - extL * 0.42),
        handR: new THREE.Vector3(-0.2, 0.66 - extR * 0.48, -0.3 - extR * 0.42),
        footL: new THREE.Vector3(0.14, 0.5 - extR * 0.36, 0.44 + extR * 0.46),
        footR: new THREE.Vector3(-0.14, 0.5 - extL * 0.36, 0.44 + extL * 0.46),
        elbowPoleL: new THREE.Vector3(0.2, -0.5, 0.8).normalize(),
        elbowPoleR: new THREE.Vector3(-0.2, -0.5, 0.8).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
      },
      phaseIndex,
      contraction01: Math.abs(swing),
      cycle01,
    };
  },

  // 4. Hollow Body Hold (Articulated Spinal Dish!)
  hollow_body: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const rock = Math.sin(cycle01 * Math.PI * 2) * 0.08;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.12, 0.04),
        spineMid: new THREE.Vector3(0, 0.13 + rock * 0.4, -0.17),
        ribcage: new THREE.Vector3(0, 0.22 + rock, -0.38),
        head: new THREE.Vector3(0, 0.32 + rock * 1.4, -0.58),
        torsoForward: new THREE.Vector3(0, 0.94, 0.34).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.18, 0.42 + rock * 1.6, -0.84),
        handR: new THREE.Vector3(-0.18, 0.42 + rock * 1.6, -0.84),
        footL: new THREE.Vector3(0.1, 0.3 - rock * 1.6, 0.82),
        footR: new THREE.Vector3(-0.1, 0.3 - rock * 1.6, 0.82),
        elbowPoleL: new THREE.Vector3(0.3, -0.8, 0.3).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, -0.8, 0.3).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
      },
      phaseIndex,
      contraction01: 0.82,
      cycle01,
    };
  },

  // 5. Hanging Leg Raise
  hanging_leg_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.pullupRig.visible = true;
    const raise = 1 - depth;
    const pelvis = new THREE.Vector3(0, 1.18 + raise * 0.06, -0.02);
    const legAng = raise * 1.48;
    return {
      pose: {
        pelvis,
        ribcage: new THREE.Vector3(0, 1.62, -0.02),
        head: new THREE.Vector3(0, 1.82, -0.02),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.28, 2.22, 0),
        handR: new THREE.Vector3(-0.28, 2.22, 0),
        footL: new THREE.Vector3(0.11, pelvis.y - Math.cos(legAng) * 0.78, Math.sin(legAng) * 0.76),
        footR: new THREE.Vector3(
          -0.11,
          pelvis.y - Math.cos(legAng) * 0.78,
          Math.sin(legAng) * 0.76,
        ),
        elbowPoleL: new THREE.Vector3(0.4, 0, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, 0, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0, 0.5, 0.85).normalize(),
        kneePoleR: new THREE.Vector3(0, 0.5, 0.85).normalize(),
      },
      phaseIndex,
      contraction01: raise,
      cycle01,
    };
  },

  // 6. Russian Twist (Independent Pelvis vs Twisting Ribcage!)
  russian_twist: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const twist = Math.sin(cycle01 * Math.PI * 2);
    const yaw = twist * 0.82;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.14, -0.06),
        ribcage: new THREE.Vector3(0, 0.48, -0.32),
        head: new THREE.Vector3(0, 0.64, -0.44),
        pelvisForward: new THREE.Vector3(0, 0.55, 0.84).normalize(),
        pelvisRight: new THREE.Vector3(-1, 0, 0),
        torsoForward: new THREE.Vector3(Math.sin(yaw), 0.55, Math.cos(yaw)).normalize(),
        torsoRight: new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw)).normalize(),
        handL: new THREE.Vector3(Math.sin(yaw) * 0.44 + 0.06, 0.36, -0.1 + Math.cos(yaw) * 0.34),
        handR: new THREE.Vector3(Math.sin(yaw) * 0.44 - 0.06, 0.36, -0.1 + Math.cos(yaw) * 0.34),
        footL: new THREE.Vector3(0.13, 0.2, 0.58),
        footR: new THREE.Vector3(-0.13, 0.2, 0.58),
        elbowPoleL: new THREE.Vector3(0.4, -0.6, -0.6).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, -0.6, -0.6).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.9, 0.4).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.9, 0.4).normalize(),
      },
      phaseIndex,
      contraction01: Math.abs(twist),
      cycle01,
    };
  },

  // 7. Farmer Carry
  farmer_carry: ({ cycle01, phaseIndex, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const pose = makeStandingBase(0.88 + Math.abs(Math.sin(ph)) * 0.03, 0, 0.16);
    pose.footL.set(0.16, Math.max(0, Math.sin(ph)) * 0.14, Math.cos(ph) * 0.24);
    pose.footR.set(-0.16, Math.max(0, -Math.sin(ph)) * 0.14, -Math.cos(ph) * 0.24);
    pose.handL.set(0.28, 0.8, 0.04);
    pose.handR.set(-0.28, 0.8, 0.04);
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: 0.7, cycle01 };
  },

  // 8. Ab Wheel Rollout (Spinning Dual-Wheel Roller Extending Long!)
  ab_wheel_rollout: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const wheel = eq.use('abWheel');
    const roll = depth; // 0 = kneeling over wheel, 1 = long stretched rollout!
    const wheelZ = 0.24 + roll * 0.56;
    wheel.root.position.set(0, 0.095, wheelZ);
    wheel.wheel.rotation.x = roll * 7.2;
    const pelvis = new THREE.Vector3(0, 0.46 - roll * 0.24, -0.26 + roll * 0.34);
    const ribcage = new THREE.Vector3(0, 0.56 - roll * 0.32, 0.16 + roll * 0.28);
    const head = new THREE.Vector3(0, 0.6 - roll * 0.34, 0.36 + roll * 0.26);
    const ang = 1.32 + roll * 0.2;
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(ang), Math.cos(ang)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.13, 0.1, wheelZ),
        handR: new THREE.Vector3(-0.13, 0.1, wheelZ),
        footL: new THREE.Vector3(0.13, 0.06, -0.74),
        footR: new THREE.Vector3(-0.13, 0.06, -0.74),
        elbowPoleL: new THREE.Vector3(0.3, 0.15, -0.92).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, 0.15, -0.92).normalize(),
        kneePoleL: new THREE.Vector3(0, -0.95, 0.3).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.95, 0.3).normalize(),
        headForward: new THREE.Vector3(0, -0.88, 0.48).normalize(),
      },
      phaseIndex,
      contraction01: roll,
      cycle01,
    };
  },

  // 9. Swiss Ball Stir the Pot (Forearms Tracing Circles on Stability Ball!)
  stir_the_pot: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const ball = eq.use('swissBall');
    const ph = cycle01 * Math.PI * 2;
    const stirX = Math.cos(ph) * 0.08;
    const stirZ = Math.sin(ph) * 0.08;
    ball.root.position.set(stirX * 0.45, 0.32, 0.46 + stirZ * 0.45);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.56, -0.14),
        ribcage: new THREE.Vector3(0, 0.72, 0.28),
        head: new THREE.Vector3(0, 0.78, 0.48),
        torsoForward: new THREE.Vector3(0, -0.94, 0.34).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.14 + stirX, 0.62, 0.52 + stirZ),
        handR: new THREE.Vector3(-0.14 + stirX, 0.62, 0.52 + stirZ),
        footL: new THREE.Vector3(0.24, 0.04, -0.9),
        footR: new THREE.Vector3(-0.24, 0.04, -0.9),
        elbowPoleL: new THREE.Vector3(0.15, -0.88, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.15, -0.88, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        footForwardL: new THREE.Vector3(0, -0.8, 0.6).normalize(),
        footForwardR: new THREE.Vector3(0, -0.8, 0.6).normalize(),
        handPostureL: 'fist',
        handPostureR: 'fist',
      },
      phaseIndex,
      contraction01: 0.75 + Math.abs(Math.sin(ph)) * 0.25,
      cycle01,
    };
  },

  // 10. Stability Ball Pike
  swiss_ball_pike: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const ball = eq.use('swissBall');
    const pike = 1 - depth;
    const ballZ = -0.68 + pike * 0.54;
    ball.root.position.set(0, 0.32, ballZ);
    ball.root.rotation.x = pike * 1.6;
    const pelvis = new THREE.Vector3(0, 0.58 + pike * 0.56, -0.02 + pike * 0.36);
    const ribcage = new THREE.Vector3(0, 0.54 + pike * 0.1, 0.42 + pike * 0.06);
    const head = new THREE.Vector3(0, 0.5 - pike * 0.08, 0.6 - pike * 0.06);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -1 + pike * 0.7, -pike * 0.7).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, 0.03, 0.54),
        handR: new THREE.Vector3(-0.24, 0.03, 0.54),
        footL: new THREE.Vector3(0.11, 0.62, ballZ + 0.06),
        footR: new THREE.Vector3(-0.11, 0.62, ballZ + 0.06),
        elbowPoleL: new THREE.Vector3(0.35, 0.2, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, 0.2, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: pike,
      cycle01,
    };
  },

  // 11. Ring / TRX Body Saw
  trx_body_saw: ({ depth, phaseIndex, cycle01, eq }) => {
    const rings = eq.use('gymRings');
    rings.root.position.set(0, 0, -0.78);
    eq.floorMat.visible = true;
    const saw = depth * 0.26; // glides backward -Z!
    const footZ = -0.78 - saw * 0.8;
    positionRingsAt(
      rings,
      new THREE.Vector3(0.16, 0.24, -saw * 0.8),
      new THREE.Vector3(-0.16, 0.24, -saw * 0.8),
    );
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.35, -0.02 - saw),
        ribcage: new THREE.Vector3(0, 0.36, 0.42 - saw),
        head: new THREE.Vector3(0, 0.36, 0.62 - saw),
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.14, 0.04, 0.66),
        handR: new THREE.Vector3(-0.14, 0.04, 0.66),
        footL: new THREE.Vector3(0.14, 0.26, footZ),
        footR: new THREE.Vector3(-0.14, 0.26, footZ),
        elbowPoleL: new THREE.Vector3(0.15, -0.88, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.15, -0.88, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 12. Quadruped Bird-Dog
  bird_dog: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const wave = Math.sin(cycle01 * Math.PI * 2);
    const extL = Math.max(0, wave);
    const extR = Math.max(0, -wave);
    const pose = makeQuadrupedPose(0);
    // Left arm + Right leg extend cleanly horizontal!
    pose.handL.set(0.19, 0.03 + extL * 0.48, 0.24 + extL * 0.56);
    pose.footR.set(-0.13, 0.04 + extL * 0.42, -0.68 - extL * 0.34);
    // Right arm + Left leg extend on opposite half!
    pose.handR.set(-0.19, 0.03 + extR * 0.48, 0.24 + extR * 0.56);
    pose.footL.set(0.13, 0.04 + extR * 0.42, -0.68 - extR * 0.34);
    return { pose, phaseIndex, contraction01: Math.abs(wave), cycle01 };
  },

  // 13. High Plank Shoulder Tap
  plank_shoulder_tap: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const wave = Math.sin(cycle01 * Math.PI * 2);
    const tapL = Math.max(0, wave);
    const tapR = Math.max(0, -wave);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.35, -0.02),
        ribcage: new THREE.Vector3(0, 0.5, 0.4),
        head: new THREE.Vector3(0, 0.57, 0.6),
        torsoForward: new THREE.Vector3(0, -0.94, 0.34).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        // Left hand taps right shoulder (-0.18, 0.5, 0.4) and vice versa!
        handL: new THREE.Vector3(0.24 - tapL * 0.42, 0.04 + tapL * 0.46, 0.46 - tapL * 0.06),
        handR: new THREE.Vector3(-0.24 + tapR * 0.42, 0.04 + tapR * 0.46, 0.46 - tapR * 0.06),
        footL: new THREE.Vector3(0.24, 0.03, -0.8),
        footR: new THREE.Vector3(-0.24, 0.03, -0.8),
        elbowPoleL: new THREE.Vector3(0.45, 0.45, -0.75).normalize(),
        elbowPoleR: new THREE.Vector3(-0.45, 0.45, -0.75).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        footForwardL: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        footForwardR: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: Math.abs(wave),
      cycle01,
    };
  },

  // 14. Quadruped Bear Plank Hold (Knees Hovering 2 Inches Off Floor!)
  bear_plank_hold: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.012;
    const pose = makeQuadrupedPose(breathe);
    pose.pelvis.y = 0.5 + breathe;
    pose.ribcage.y = 0.52 + breathe;
    pose.head.y = 0.54 + breathe;
    pose.footL.set(0.14, 0.03, -0.52);
    pose.footR.set(-0.14, 0.03, -0.52);
    pose.footForwardL = new THREE.Vector3(0, -0.82, 0.57).normalize();
    pose.footForwardR = new THREE.Vector3(0, -0.82, 0.57).normalize();
    return { pose, phaseIndex, contraction01: 0.78 + breathe * 12, cycle01 };
  },

  // 15. Copenhagen Adductor Plank (Top Leg on Flat Bench!)
  copenhagen_plank: ({ cycle01, phaseIndex, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.rotation.y = Math.PI / 2;
    eq.flatBench.position.set(0, 0, -0.68);
    eq.floorMat.visible = true;
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.014;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.49 + breathe, -0.02),
        ribcage: new THREE.Vector3(0, 0.49 + breathe, 0.42),
        head: new THREE.Vector3(0, 0.51 + breathe, 0.62),
        torsoForward: new THREE.Vector3(1, 0, 0),
        torsoRight: new THREE.Vector3(0, -1, 0),
        handL: new THREE.Vector3(0, 1.07 + breathe, 0.42),
        handR: new THREE.Vector3(0.24, 0.04, 0.42),
        // Top leg rests cleanly atop flat bench (y=0.45), bottom leg hovers beneath!
        footL: new THREE.Vector3(0, 0.47, -0.74),
        footR: new THREE.Vector3(0, 0.24 + breathe, -0.7),
        elbowPoleL: new THREE.Vector3(-0.2, 0, -0.95).normalize(),
        elbowPoleR: new THREE.Vector3(-0.62, -0.78, 0).normalize(),
        kneePoleL: new THREE.Vector3(1, 0, 0),
        kneePoleR: new THREE.Vector3(1, 0, 0),
        handPostureL: 'neutral',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: 0.85 + breathe * 10,
      cycle01,
    };
  },

  // 16. Floor Abdominal Crunch (True Thoracic Flexion via SpineMid!)
  crunch: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const flex = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.11, 0.14);
    const spineMid = new THREE.Vector3(0, 0.12 + flex * 0.04, -0.08);
    const ribcage = new THREE.Vector3(0, 0.13 + flex * 0.24, -0.28 + flex * 0.1);
    const head = new THREE.Vector3(0, 0.16 + flex * 0.38, -0.48 + flex * 0.18);
    return {
      pose: {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 0.96 - flex * 0.32, 0.2 + flex * 0.62).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.14, head.y + 0.02, head.z + 0.04),
        handR: new THREE.Vector3(-0.14, head.y + 0.02, head.z + 0.04),
        footL: new THREE.Vector3(0.16, 0.02, 0.66),
        footR: new THREE.Vector3(-0.16, 0.02, 0.66),
        elbowPoleL: new THREE.Vector3(0.85, -0.2, -0.4).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, -0.2, -0.4).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.9, 0.4).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.9, 0.4).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: flex,
      cycle01,
    };
  },

  // 17. Bicycle Crunch (Alternating Thoracic Twist + Opposite Leg Extension!)
  bicycle_crunch: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const wave = Math.sin(cycle01 * Math.PI * 2);
    const yaw = wave * 0.68;
    const lIn = Math.max(0, wave);
    const rIn = Math.max(0, -wave);
    const pelvis = new THREE.Vector3(0, 0.12, 0.12);
    const ribcage = new THREE.Vector3(0, 0.28, -0.24);
    const head = new THREE.Vector3(0, 0.42, -0.38);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        pelvisForward: new THREE.Vector3(0, 1, 0),
        pelvisRight: new THREE.Vector3(-1, 0, 0),
        torsoForward: new THREE.Vector3(Math.sin(yaw) * 0.7, 0.72, 0.65).normalize(),
        torsoRight: new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw)).normalize(),
        handL: new THREE.Vector3(0.16, head.y + 0.02, head.z + 0.04),
        handR: new THREE.Vector3(-0.16, head.y + 0.02, head.z + 0.04),
        footL: new THREE.Vector3(0.14, 0.28 + lIn * 0.24, 0.84 - lIn * 0.56),
        footR: new THREE.Vector3(-0.14, 0.28 + rIn * 0.24, 0.84 - rIn * 0.56),
        elbowPoleL: new THREE.Vector3(0.8, 0.2, 0.5).normalize(),
        elbowPoleR: new THREE.Vector3(-0.8, 0.2, 0.5).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.95, 0.3).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.95, 0.3).normalize(),
      },
      phaseIndex,
      contraction01: Math.abs(wave),
      cycle01,
    };
  },

  // 18. Reverse Crunch (Posterior Pelvic Curl Off Mat!)
  reverse_crunch: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const curl = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.12 + curl * 0.22, 0.14 - curl * 0.14);
    const ribcage = new THREE.Vector3(0, 0.12, -0.3);
    const head = new THREE.Vector3(0, 0.15, -0.5);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.28, 0.04, 0.06),
        handR: new THREE.Vector3(-0.28, 0.04, 0.06),
        footL: new THREE.Vector3(0.13, 0.44 + curl * 0.26, 0.46 - curl * 0.52),
        footR: new THREE.Vector3(-0.13, 0.44 + curl * 0.26, 0.46 - curl * 0.52),
        elbowPoleL: new THREE.Vector3(0.85, 0.16, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.16, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, -0.2).normalize(),
        kneePoleR: new THREE.Vector3(0, 1, -0.2).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: curl,
      cycle01,
    };
  },

  // 19. Full V-Up (Simultaneous Jackknife Fold!)
  v_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const fold = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.12, 0.02);
    const torsoAng = 0.2 + fold * 0.94;
    const legAng = 0.22 + fold * 0.88;
    const ribcage = new THREE.Vector3(
      0,
      0.12 + Math.sin(torsoAng) * 0.44,
      -Math.cos(torsoAng) * 0.44,
    );
    const head = new THREE.Vector3(0, 0.12 + Math.sin(torsoAng) * 0.64, -Math.cos(torsoAng) * 0.64);
    const footY = 0.12 + Math.sin(legAng) * 0.8;
    const footZ = Math.cos(legAng) * 0.8;
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, Math.cos(torsoAng), Math.sin(torsoAng)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.14, 0.26 + fold * 0.62, -0.82 + fold * 1.12),
        handR: new THREE.Vector3(-0.14, 0.26 + fold * 0.62, -0.82 + fold * 1.12),
        footL: new THREE.Vector3(0.11, footY, footZ),
        footR: new THREE.Vector3(-0.11, footY, footZ),
        elbowPoleL: new THREE.Vector3(0.25, -0.8, 0.3).normalize(),
        elbowPoleR: new THREE.Vector3(-0.25, -0.8, 0.3).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: fold,
      cycle01,
    };
  },

  // 20. Supine Flutter Kicks
  flutter_kicks: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const kick = Math.sin(cycle01 * Math.PI * 2);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.12, 0.04),
        ribcage: new THREE.Vector3(0, 0.16, -0.38),
        head: new THREE.Vector3(0, 0.24, -0.58),
        torsoForward: new THREE.Vector3(0, 0.98, 0.2).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.22, 0.05, 0.04),
        handR: new THREE.Vector3(-0.22, 0.05, 0.04),
        footL: new THREE.Vector3(0.12, 0.32 + kick * 0.18, 0.8),
        footR: new THREE.Vector3(-0.12, 0.32 - kick * 0.18, 0.8),
        elbowPoleL: new THREE.Vector3(0.85, 0.16, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.16, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: 0.72 + Math.abs(kick) * 0.28,
      cycle01,
    };
  },

  // 21. Lying Straight-Leg Raise
  lying_leg_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const raise = 1 - depth;
    const ang = 0.14 + raise * 1.42;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.12, 0.06),
        ribcage: new THREE.Vector3(0, 0.12, -0.38),
        head: new THREE.Vector3(0, 0.15, -0.58),
        torsoForward: new THREE.Vector3(0, 1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.26, 0.04, 0.02),
        handR: new THREE.Vector3(-0.26, 0.04, 0.02),
        footL: new THREE.Vector3(0.11, 0.12 + Math.sin(ang) * 0.8, 0.06 + Math.cos(ang) * 0.8),
        footR: new THREE.Vector3(-0.11, 0.12 + Math.sin(ang) * 0.8, 0.06 + Math.cos(ang) * 0.8),
        elbowPoleL: new THREE.Vector3(0.85, 0.16, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.16, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: raise,
      cycle01,
    };
  },

  // 22. Decline Bench Sit-Up
  decline_sit_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('declineBench');
    const up = 1 - depth;
    const pose = makeDeclineBenchPose();
    const ang = -0.26 + up * 1.44;
    const pelvis = new THREE.Vector3(0, 0.58, 0.14);
    pose.pelvis.copy(pelvis);
    pose.ribcage.set(0, pelvis.y + Math.sin(ang) * 0.44, pelvis.z - Math.cos(ang) * 0.44);
    pose.head.set(0, pelvis.y + Math.sin(ang) * 0.64, pelvis.z - Math.cos(ang) * 0.64);
    pose.torsoForward.set(0, Math.cos(ang), Math.sin(ang)).normalize();
    pose.handL.set(0.12, pose.ribcage.y + 0.04, pose.ribcage.z + 0.16);
    pose.handR.set(-0.12, pose.ribcage.y + 0.04, pose.ribcage.z + 0.16);
    pose.elbowPoleL.set(0.7, -0.4, 0.5).normalize();
    pose.elbowPoleR.set(-0.7, -0.4, 0.5).normalize();
    return { pose, phaseIndex, contraction01: up, cycle01 };
  },

  // 23. Kneeling Cable Rope Crunch (Multi-Segment Spinal Flexion Against High Cable!)
  cable_kneeling_crunch: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.floorMat.visible = true;
    const crunch = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.48, -0.14);
    const lean = 0.18 + crunch * 1.12;
    const spineMid = new THREE.Vector3(
      0,
      pelvis.y + 0.22 * Math.cos(lean * 0.72) + crunch * 0.06,
      pelvis.z + 0.22 * Math.sin(lean * 0.72),
    );
    const ribcage = new THREE.Vector3(
      0,
      pelvis.y + 0.44 * Math.cos(lean),
      pelvis.z + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(
      0,
      pelvis.y + 0.62 * Math.cos(lean),
      pelvis.z + 0.62 * Math.sin(lean),
    );
    const handL = new THREE.Vector3(0.14, head.y - 0.02, head.z + 0.08);
    const handR = new THREE.Vector3(-0.14, head.y - 0.02, head.z + 0.08);
    const swivel = new THREE.Vector3(0, head.y + 0.16, head.z + 0.14);
    positionCableRope(eq, swivel, handL, handR);
    eq.cableStack.position.y = 0.54 + crunch * 0.42;
    positionCableStrands(eq.cableStrands, [new THREE.Vector3(0, 2.06, 0.76), swivel]);
    return {
      pose: {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(0.14, 0.05, -0.56),
        footR: new THREE.Vector3(-0.14, 0.05, -0.56),
        elbowPoleL: new THREE.Vector3(0.35, -0.65, 0.65).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, -0.65, 0.65).normalize(),
        kneePoleL: new THREE.Vector3(0, -0.95, 0.3).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.95, 0.3).normalize(),
      },
      phaseIndex,
      contraction01: crunch,
      cycle01,
    };
  },

  // 24. Toes-to-Bar (Full Straight-Leg Pike to Overhead Bar!)
  toes_to_bar: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.pullupRig.visible = true;
    const pike = 1 - depth;
    const pelvis = new THREE.Vector3(0, 1.18 + pike * 0.14, -0.04 - pike * 0.24);
    const ribcage = new THREE.Vector3(0, 1.62 + pike * 0.04, -0.02 - pike * 0.06);
    const head = new THREE.Vector3(0, 1.82, -0.04 - pike * 0.08);
    const legAng = pike * 2.86; // straight down -> all the way up tapping the overhead bar!
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, pike * 0.4, 1).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.28, 2.22, 0),
        handR: new THREE.Vector3(-0.28, 2.22, 0),
        footL: new THREE.Vector3(
          0.1,
          pelvis.y - Math.cos(legAng) * 0.8,
          pelvis.z + Math.sin(legAng) * 0.78,
        ),
        footR: new THREE.Vector3(
          -0.1,
          pelvis.y - Math.cos(legAng) * 0.8,
          pelvis.z + Math.sin(legAng) * 0.78,
        ),
        elbowPoleL: new THREE.Vector3(0.4, 0, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, 0, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0, 0.4, 0.9).normalize(),
        kneePoleR: new THREE.Vector3(0, 0.4, 0.9).normalize(),
      },
      phaseIndex,
      contraction01: pike,
      cycle01,
    };
  },

  // 25. Captain's Chair Leg Raise
  captains_chair_leg_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('captainsChair');
    const raise = depth; // 0 = hanging straight, 1 = crisp 90° horizontal L-raise!
    const pelvis = new THREE.Vector3(0, 1.06 + raise * 0.05, -0.04);
    const legAng = raise * 1.56;
    return {
      pose: {
        pelvis,
        ribcage: new THREE.Vector3(0, 1.5, -0.06),
        head: new THREE.Vector3(0, 1.7, -0.06),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.28, 1.38, 0.28),
        handR: new THREE.Vector3(-0.28, 1.38, 0.28),
        footL: new THREE.Vector3(0.12, pelvis.y - Math.cos(legAng) * 0.78, Math.sin(legAng) * 0.76),
        footR: new THREE.Vector3(
          -0.12,
          pelvis.y - Math.cos(legAng) * 0.78,
          Math.sin(legAng) * 0.76,
        ),
        elbowPoleL: new THREE.Vector3(0.18, -0.82, -0.54).normalize(),
        elbowPoleR: new THREE.Vector3(-0.18, -0.82, -0.54).normalize(),
        kneePoleL: new THREE.Vector3(0, 0.5, 0.85).normalize(),
        kneePoleR: new THREE.Vector3(0, 0.5, 0.85).normalize(),
      },
      phaseIndex,
      contraction01: raise,
      cycle01,
    };
  },

  // 26. Hanging Windshield Wiper (Elevated Legs Sweeping Side-to-Side Arc!)
  hanging_windshield_wiper: ({ cycle01, phaseIndex, eq }) => {
    eq.pullupRig.visible = true;
    const sweep = Math.sin(cycle01 * Math.PI * 2);
    const roll = sweep * 1.15;
    const pelvis = new THREE.Vector3(0, 1.44, -0.34);
    const fx = Math.sin(roll) * 0.72;
    const fy = 1.48 + Math.cos(roll) * 0.68;
    return {
      pose: {
        pelvis,
        ribcage: new THREE.Vector3(0, 1.66, -0.02),
        head: new THREE.Vector3(0, 1.82, 0.04),
        pelvisForward: new THREE.Vector3(Math.sin(roll) * 0.5, 0.6, 0.6).normalize(),
        torsoForward: new THREE.Vector3(0, 0.4, 0.92).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.3, 2.22, 0),
        handR: new THREE.Vector3(-0.3, 2.22, 0),
        footL: new THREE.Vector3(fx + 0.08, fy, 0.16),
        footR: new THREE.Vector3(fx - 0.08, fy, 0.16),
        elbowPoleL: new THREE.Vector3(0.4, -0.3, -0.85).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, -0.3, -0.85).normalize(),
        kneePoleL: new THREE.Vector3(0, 0.3, 0.95).normalize(),
        kneePoleR: new THREE.Vector3(0, 0.3, 0.95).normalize(),
      },
      phaseIndex,
      contraction01: 0.65 + Math.abs(sweep) * 0.35,
      cycle01,
    };
  },

  // 27. Bench Dragon Flag (Rigid Straight-Body Lever Off Upper Back!)
  dragon_flag: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    const ang = 1.24 - depth * 1.02; // steep candle (1.24 rad) down to horizontal lever (0.22 rad)!
    const shoulderY = 0.53;
    const shoulderZ = -0.32;
    const pelvis = new THREE.Vector3(
      0,
      shoulderY + Math.sin(ang) * 0.44,
      shoulderZ + Math.cos(ang) * 0.44,
    );
    const footY = shoulderY + Math.sin(ang) * 1.24;
    const footZ = shoulderZ + Math.cos(ang) * 1.24;
    return {
      pose: {
        pelvis,
        ribcage: new THREE.Vector3(0, shoulderY, shoulderZ),
        head: new THREE.Vector3(0, 0.52, -0.52),
        torsoForward: new THREE.Vector3(0, Math.cos(ang), -Math.sin(ang)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.18, 0.45, -0.56),
        handR: new THREE.Vector3(-0.18, 0.45, -0.56),
        footL: new THREE.Vector3(0.09, footY, footZ),
        footR: new THREE.Vector3(-0.09, footY, footZ),
        elbowPoleL: new THREE.Vector3(0.6, 0.4, -0.6).normalize(),
        elbowPoleR: new THREE.Vector3(-0.6, 0.4, -0.6).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 28. Parallel Bar L-Sit Hold
  l_sit_hold: ({ cycle01, phaseIndex, eq }) => {
    eq.dipBars.visible = true;
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.012;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 1.12 + breathe, -0.02),
        ribcage: new THREE.Vector3(0, 1.56 + breathe, -0.02),
        head: new THREE.Vector3(0, 1.76 + breathe, -0.02),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: -0.024,
        shoulderLiftR: -0.024,
        handL: new THREE.Vector3(0.3, 1.15, 0.02),
        handR: new THREE.Vector3(-0.3, 1.15, 0.02),
        footL: new THREE.Vector3(0.09, 1.12 + breathe, 0.78),
        footR: new THREE.Vector3(-0.09, 1.12 + breathe, 0.78),
        elbowPoleL: new THREE.Vector3(0.2, 0, -0.98).normalize(),
        elbowPoleR: new THREE.Vector3(-0.2, 0, -0.98).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
      },
      phaseIndex,
      contraction01: 0.88 + breathe * 10,
      cycle01,
    };
  },

  // 29. Cable Pallof Press (Sideways Anti-Rotation Press!)
  pallof_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = Math.PI / 2;
    const press = 1 - depth;
    const pose = makeStandingBase(0.84, 0.06, 0.22);
    const hz = 0.2 + press * 0.36;
    pose.handL.set(0.04, 1.18, hz);
    pose.handR.set(-0.04, 1.18, hz);
    pose.elbowPoleL.set(0.65, -0.5, -0.55).normalize();
    pose.elbowPoleR.set(-0.65, -0.5, -0.55).normalize();
    eq.cableStack.position.y = 0.54 + press * 0.22;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 1.46, 0.98),
      toTowerLocal(eq, new THREE.Vector3(0, 1.18, hz)),
    ]);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 30. High-to-Low Cable Woodchopper
  cable_woodchopper_high_low: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = Math.PI / 2;
    const chop = 1 - depth;
    const yaw = 0.65 - chop * 1.3;
    const pose = makeStandingBase(0.85, 0.08, 0.24);
    pose.pelvisForward = new THREE.Vector3(Math.sin(yaw * 0.4), 0, Math.cos(yaw * 0.4)).normalize();
    pose.pelvisRight = new THREE.Vector3(-Math.cos(yaw * 0.4), 0, Math.sin(yaw * 0.4)).normalize();
    pose.torsoForward.set(Math.sin(yaw), 0, Math.cos(yaw)).normalize();
    pose.torsoRight.set(-Math.cos(yaw), 0, Math.sin(yaw)).normalize();
    const hx = 0.38 - chop * 0.78;
    const hy = 1.56 - chop * 0.74;
    const hz = 0.36;
    pose.handL.set(hx + 0.04, hy, hz);
    pose.handR.set(hx - 0.04, hy, hz);
    eq.cableStack.position.y = 0.54 + chop * 0.46;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 2.06, 0.76),
      toTowerLocal(eq, new THREE.Vector3(hx, hy, hz)),
    ]);
    return { pose, phaseIndex, contraction01: chop, cycle01 };
  },

  // 31. Landmine Full-Contact Twist (Rainbow Arc Side-to-Side!)
  landmine_rotation: ({ cycle01, phaseIndex, eq }) => {
    const lm = eq.use('landmine');
    lm.root.rotation.y = Math.PI;
    lm.root.position.set(0, 0, 0.34);
    const sweep = Math.sin(cycle01 * Math.PI * 2); // -1..+1 rainbow arc!
    const yaw = sweep * 0.72;
    const pose = makeStandingBase(0.86, 0.06, 0.24);
    pose.pelvisForward = new THREE.Vector3(Math.sin(yaw * 0.4), 0, Math.cos(yaw * 0.4)).normalize();
    pose.pelvisRight = new THREE.Vector3(-Math.cos(yaw * 0.4), 0, Math.sin(yaw * 0.4)).normalize();
    pose.torsoForward.set(Math.sin(yaw), 0, Math.cos(yaw)).normalize();
    pose.torsoRight.set(-Math.cos(yaw), 0, Math.sin(yaw)).normalize();
    const tipX = sweep * 0.42;
    const tipY = 1.48 - sweep * sweep * 0.44;
    const tipZ = 0.36;
    pose.handL.set(tipX + 0.04, tipY, tipZ);
    pose.handR.set(tipX - 0.04, tipY, tipZ);
    const localTip = new THREE.Vector3(-tipX, tipY, 0.34 - tipZ);
    positionLandmineTo(lm, localTip);
    return { pose, phaseIndex, contraction01: Math.abs(sweep), cycle01 };
  },

  // 32. Single-Arm Suitcase Carry
  suitcase_carry: ({ cycle01, phaseIndex, eq }) => {
    eq.dumbbellR.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const pose = makeStandingBase(0.88 + Math.abs(Math.sin(ph)) * 0.03, 0, 0.16);
    pose.footL.set(0.16, Math.max(0, Math.sin(ph)) * 0.14, Math.cos(ph) * 0.24);
    pose.footR.set(-0.16, Math.max(0, -Math.sin(ph)) * 0.14, -Math.cos(ph) * 0.24);
    pose.handR.set(-0.28, 0.8, 0.04);
    pose.handL.set(0.32, 0.92, 0.06); // free arm braced slightly out for balance!
    pose.handPostureL = 'fist';
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: 0.78, cycle01 };
  },
};
