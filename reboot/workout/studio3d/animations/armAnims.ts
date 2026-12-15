import * as THREE from 'three';
import {
  makeDeclineBenchPose,
  makeSeatedBase,
  makeStandingBase,
  makeSupineBenchPose,
  positionBarBetween,
  positionCableRope,
  positionCableStrands,
  positionCrossoverCables,
  toTowerLocal,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';

export const ARM_ANIMS: Record<string, ExerciseEvaluator> = {
  // 1. Barbell Curl
  barbell_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pose = makeStandingBase(0.88, 0, 0.16);
    const curl = 1 - depth;
    const ang = -1.35 + curl * 2.35;
    pose.handL.set(0.24, 1.04 + Math.sin(ang) * 0.27, 0.05 + Math.cos(ang) * 0.27);
    pose.handR.set(-0.24, 1.04 + Math.sin(ang) * 0.27, 0.05 + Math.cos(ang) * 0.27);
    pose.elbowPoleL.set(0.18, -0.5, -0.85).normalize();
    pose.elbowPoleR.set(-0.18, -0.5, -0.85).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 2. Dumbbell Curl
  dumbbell_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeStandingBase(0.88, 0, 0.16);
    const curl = 1 - depth;
    const ang = -1.35 + curl * 2.35;
    pose.handL.set(0.26, 1.04 + Math.sin(ang) * 0.27, 0.05 + Math.cos(ang) * 0.27);
    pose.handR.set(-0.26, 1.04 + Math.sin(ang) * 0.27, 0.05 + Math.cos(ang) * 0.27);
    pose.elbowPoleL.set(0.18, -0.5, -0.85).normalize();
    pose.elbowPoleR.set(-0.18, -0.5, -0.85).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, 0, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, 0, 0);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 3. Triceps Rope Pushdown
  triceps_pushdown: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    const pose = makeStandingBase(0.86, 0.12, 0.16);
    const ext = 1 - depth;
    const ang = 0.2 - ext * 1.45;
    const handY = 1.04 + Math.sin(ang) * 0.28;
    const handZ = 0.14 + Math.cos(ang) * 0.28;
    const spread = 0.1 + ext * 0.09;
    pose.handL.set(spread, handY, handZ);
    pose.handR.set(-spread, handY, handZ);
    pose.elbowPoleL.set(0.15, -0.2, -0.95).normalize();
    pose.elbowPoleR.set(-0.15, -0.2, -0.95).normalize();
    pose.headForward = new THREE.Vector3(0, -0.12, 0.99).normalize();
    const swivel = new THREE.Vector3(0, handY + 0.16, handZ + 0.08);
    positionCableRope(eq, swivel, pose.handL, pose.handR);
    eq.cableStack.position.y = 0.54 + ext * 0.36;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 2.06, 0.76),
      new THREE.Vector3(0, 2.06, swivel.z),
      swivel,
    ]);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 4. Overhead Dumbbell Triceps Extension
  overhead_triceps_ext: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    const pose = makeStandingBase(0.88, 0, 0.16);
    const ext = 1 - depth;
    const handY = 1.44 + ext * 0.42;
    const handZ = -0.14 + ext * 0.14;
    pose.handL.set(0.06, handY, handZ);
    pose.handR.set(-0.06, handY, handZ);
    pose.elbowPoleL.set(0.28, 0.55, 0.78).normalize();
    pose.elbowPoleR.set(-0.28, 0.55, 0.78).normalize();
    eq.dumbbellL.position.set(0, handY, handZ);
    eq.dumbbellL.rotation.set(0, 0, Math.PI / 2);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 5. Parallel Bar Dips
  dips: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dipBars.visible = true;
    const drop = depth * 0.34;
    const lean = 0.18 + depth * 0.14;
    const pelvis = new THREE.Vector3(0, 1.08 - drop, -0.06);
    const ribcage = new THREE.Vector3(
      0,
      1.08 - drop + 0.44 * Math.cos(lean),
      -0.06 + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(
      0,
      1.08 - drop + 0.64 * Math.cos(lean),
      -0.06 + 0.64 * Math.sin(lean),
    );
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.3, 1.15, 0.04),
        handR: new THREE.Vector3(-0.3, 1.15, 0.04),
        footL: new THREE.Vector3(0.11, 0.42 - drop * 0.75, -0.26),
        footR: new THREE.Vector3(-0.11, 0.42 - drop * 0.75, -0.26),
        elbowPoleL: new THREE.Vector3(0.32, 0.25, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.32, 0.25, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.1, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.1, 1).normalize(),
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 6. EZ-Bar Curl
  ez_bar_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    const ez = eq.use('ezBar');
    const pose = makeStandingBase(0.88, 0, 0.16);
    const curl = 1 - depth;
    const ang = -1.35 + curl * 2.38;
    pose.handL.set(0.22, 1.04 + Math.sin(ang) * 0.27, 0.06 + Math.cos(ang) * 0.27);
    pose.handR.set(-0.22, 1.04 + Math.sin(ang) * 0.27, 0.06 + Math.cos(ang) * 0.27);
    pose.handRollL = 0.28;
    pose.handRollR = -0.28;
    pose.elbowPoleL.set(0.18, -0.5, -0.85).normalize();
    pose.elbowPoleR.set(-0.18, -0.5, -0.85).normalize();
    positionBarBetween(ez.root, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 7. Dumbbell Hammer Curl (Neutral Vertical Grip!)
  hammer_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeStandingBase(0.88, 0, 0.16);
    const curl = 1 - depth;
    const ang = -1.35 + curl * 2.35;
    pose.handL.set(0.26, 1.04 + Math.sin(ang) * 0.27, 0.05 + Math.cos(ang) * 0.27);
    pose.handR.set(-0.26, 1.04 + Math.sin(ang) * 0.27, 0.05 + Math.cos(ang) * 0.27);
    pose.handRollL = Math.PI / 2;
    pose.handRollR = -Math.PI / 2;
    pose.elbowPoleL.set(0.15, -0.5, -0.85).normalize();
    pose.elbowPoleR.set(-0.15, -0.5, -0.85).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, ang * 0.85);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, ang * 0.85);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 8. Cross-Body Hammer Curl
  cross_body_hammer_curl: ({ cycle01, phaseIndex, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const wave = Math.sin(cycle01 * Math.PI * 2);
    const cL = Math.max(0, wave);
    const cR = Math.max(0, -wave);
    const pose = makeStandingBase(0.88, 0, 0.16);
    const aL = -1.32 + cL * 2.3;
    const aR = -1.32 + cR * 2.3;
    pose.handL.set(0.26 - cL * 0.26, 1.04 + Math.sin(aL) * 0.27, 0.06 + Math.cos(aL) * 0.27);
    pose.handR.set(-0.26 + cR * 0.26, 1.04 + Math.sin(aR) * 0.27, 0.06 + Math.cos(aR) * 0.27);
    pose.handRollL = Math.PI / 2;
    pose.handRollR = -Math.PI / 2;
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2 - cL * 0.8, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2 + cR * 0.8, 0);
    return { pose, phaseIndex, contraction01: Math.abs(wave), cycle01 };
  },

  // 9. Incline Dumbbell Curl (Arms Hanging Behind Reclined Torso!)
  incline_dumbbell_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const curl = 1 - depth;
    const ang = -1.42 + curl * 2.35;
    const elbowY = 0.62;
    const elbowZ = -0.22;
    const handL = new THREE.Vector3(
      0.28,
      elbowY + Math.sin(ang) * 0.27,
      elbowZ + Math.cos(ang) * 0.27,
    );
    const handR = new THREE.Vector3(
      -0.28,
      elbowY + Math.sin(ang) * 0.27,
      elbowZ + Math.cos(ang) * 0.27,
    );
    eq.dumbbellL.position.copy(handL);
    eq.dumbbellL.rotation.set(0, 0, 0);
    eq.dumbbellR.position.copy(handR);
    eq.dumbbellR.rotation.set(0, 0, 0);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.5, 0.2),
        ribcage: new THREE.Vector3(0, 0.82, -0.14),
        head: new THREE.Vector3(0, 0.98, -0.3),
        torsoForward: new THREE.Vector3(0, 0.72, 0.69).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(0.24, 0, 0.66),
        footR: new THREE.Vector3(-0.24, 0, 0.66),
        elbowPoleL: new THREE.Vector3(0.2, -0.6, -0.78).normalize(),
        elbowPoleR: new THREE.Vector3(-0.2, -0.6, -0.78).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.5, 0.85).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, 0.5, 0.85).normalize(),
      },
      phaseIndex,
      contraction01: curl,
      cycle01,
    };
  },

  // 10. EZ-Bar Preacher Curl
  preacher_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('preacherBench');
    const ez = eq.use('ezBar');
    const curl = 1 - depth;
    const pose = makeSeatedBase(0.52, -0.22, 0.22, 0.16, 0.22);
    // Elbows anchored cleanly onto 45° preacher pad at (y=0.84, z=0.20)
    const ang = -0.68 + curl * 2.15;
    pose.handL.set(0.2, 0.84 + Math.sin(ang) * 0.27, 0.2 + Math.cos(ang) * 0.27);
    pose.handR.set(-0.2, 0.84 + Math.sin(ang) * 0.27, 0.2 + Math.cos(ang) * 0.27);
    pose.elbowPoleL.set(0.1, -0.75, 0.65).normalize();
    pose.elbowPoleR.set(-0.1, -0.75, 0.65).normalize();
    positionBarBetween(ez.root, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 11. Incline Spider Curl (Prone on Incline Bench, Vertical Hanging Arms!)
  spider_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const curl = 1 - depth;
    const ang = -1.48 + curl * 2.25;
    const elbowY = 0.68;
    const elbowZ = -0.22;
    const handR = new THREE.Vector3(
      0.26,
      elbowY + Math.sin(ang) * 0.27,
      elbowZ - Math.cos(ang) * 0.27,
    );
    const handL = new THREE.Vector3(
      -0.26,
      elbowY + Math.sin(ang) * 0.27,
      elbowZ - Math.cos(ang) * 0.27,
    );
    eq.dumbbellL.position.copy(handL);
    eq.dumbbellL.rotation.set(0, 0, 0);
    eq.dumbbellR.position.copy(handR);
    eq.dumbbellR.rotation.set(0, 0, 0);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.58, 0.18),
        ribcage: new THREE.Vector3(0, 0.9, -0.14),
        head: new THREE.Vector3(0, 1.06, -0.3),
        torsoForward: new THREE.Vector3(0, -0.72, -0.69).normalize(),
        torsoRight: new THREE.Vector3(1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(-0.22, 0, 0.66),
        footR: new THREE.Vector3(0.22, 0, 0.66),
        elbowPoleL: new THREE.Vector3(-0.15, -0.4, 0.9).normalize(),
        elbowPoleR: new THREE.Vector3(0.15, -0.4, 0.9).normalize(),
        kneePoleL: new THREE.Vector3(0, -0.7, -0.7).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.7, -0.7).normalize(),
        headForward: new THREE.Vector3(0, -0.6, -0.8).normalize(),
      },
      phaseIndex,
      contraction01: curl,
      cycle01,
    };
  },

  // 12. Seated Concentration Curl (Elbow Braced Inside Thigh!)
  concentration_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.rotation.y = Math.PI / 2;
    eq.flatBench.position.set(0, 0, -0.08);
    eq.dumbbellR.visible = true;
    const curl = 1 - depth;
    const pose = makeSeatedBase(0.5, -0.04, 0.42, 0.44, 0.3);
    pose.handL.set(0.26, 0.58, 0.34);
    pose.handPostureL = 'flat';
    const ang = -1.35 + curl * 2.3;
    pose.handR.set(-0.18 + curl * 0.08, 0.56 + Math.sin(ang) * 0.27, 0.28 + Math.cos(ang) * 0.24);
    pose.elbowPoleR.set(-0.1, -0.6, -0.78).normalize();
    pose.headForward = new THREE.Vector3(0, -0.5, 0.86).normalize();
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, 0, 0);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 13. Bayesian Cable Curl (Facing Away from Low Pulley, Arm Stretched Behind Torso!)
  bayesian_cable_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = Math.PI;
    const curl = 1 - depth;
    const pose = makeStandingBase(0.88, 0.08, 0.18);
    pose.footL.z = 0.22;
    pose.footR.z = -0.14;
    const ang = -1.65 + curl * 2.45;
    pose.handR.set(-0.26, 1.04 + Math.sin(ang) * 0.27, -0.12 + Math.cos(ang) * 0.27);
    pose.handL.set(0.28, 0.88, 0.06);
    pose.handPostureL = 'neutral';
    pose.elbowPoleR.set(-0.15, -0.45, -0.88).normalize();
    eq.cableStack.position.y = 0.54 + curl * 0.34;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 0.2, 0.98),
      toTowerLocal(eq, pose.handR),
    ]);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 14. Low-Cable Straight-Bar Curl
  cable_bicep_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableHandle.visible = true;
    const curl = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.17);
    const ang = -1.25 + curl * 2.25;
    pose.handL.set(0.24, 1.04 + Math.sin(ang) * 0.27, 0.08 + Math.cos(ang) * 0.27);
    pose.handR.set(-0.24, 1.04 + Math.sin(ang) * 0.27, 0.08 + Math.cos(ang) * 0.27);
    pose.elbowPoleL.set(0.18, -0.5, -0.85).normalize();
    pose.elbowPoleR.set(-0.18, -0.5, -0.85).normalize();
    positionBarBetween(eq.cableHandle, pose.handR, pose.handL);
    eq.cableStack.position.y = 0.54 + curl * 0.36;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 0.24, 0.98),
      new THREE.Vector3(0, pose.handL.y, pose.handL.z),
    ]);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 15. High-Cable Double Biceps Curl
  high_cable_bicep_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    const cross = eq.use('cableCrossover');
    const curl = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.18);
    // Elbows stay high at shoulder height (y=1.32) while hands curl in toward temples!
    const ang = 0.06 + curl * 2.15;
    const hx = 0.46 + Math.cos(ang) * 0.26;
    const hy = 1.32 + Math.sin(ang) * 0.26;
    pose.handL.set(hx, hy, 0.04);
    pose.handR.set(-hx, hy, 0.04);
    pose.elbowPoleL.set(0.2, -0.92, -0.25).normalize();
    pose.elbowPoleR.set(-0.2, -0.92, -0.25).normalize();
    positionCrossoverCables(cross, 1.56, pose.handL, pose.handR);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 16. Zottman Curl (Supinated Curl Up -> Pronate Top -> Pronated Lower Down!)
  zottman_curl: ({ cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const t = ((cycle01 % 1) + 1) % 1;
    let curl: number;
    let roll: number;
    let phaseIndex: 0 | 1 | 2 | 3;
    if (t < 0.32) {
      curl = t / 0.32;
      curl = curl * curl * (3 - 2 * curl);
      roll = 0; // supinated up
      phaseIndex = 0;
    } else if (t < 0.48) {
      curl = 1;
      roll = ((t - 0.32) / 0.16) * Math.PI; // rotate palms down at top!
      phaseIndex = 1;
    } else if (t < 0.88) {
      const p = (t - 0.48) / 0.4;
      curl = 1 - p * p * (3 - 2 * p);
      roll = Math.PI; // slow pronated negative!
      phaseIndex = 2;
    } else {
      curl = 0;
      roll = (1 - (t - 0.88) / 0.12) * Math.PI; // supinate reset
      phaseIndex = 3;
    }
    const pose = makeStandingBase(0.88, 0, 0.16);
    const ang = -1.35 + curl * 2.35;
    pose.handL.set(0.26, 1.04 + Math.sin(ang) * 0.27, 0.05 + Math.cos(ang) * 0.27);
    pose.handR.set(-0.26, 1.04 + Math.sin(ang) * 0.27, 0.05 + Math.cos(ang) * 0.27);
    pose.handRollL = roll;
    pose.handRollR = -roll;
    pose.elbowPoleL.set(0.18, -0.5, -0.85).normalize();
    pose.elbowPoleR.set(-0.18, -0.5, -0.85).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, 0, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, 0, 0);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 17. Barbell Drag Curl (Elbows Pull Strictly Backward, Bar Slides Up Torso!)
  drag_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const curl = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.16);
    pose.handL.set(0.25, 0.78 + curl * 0.4, 0.14);
    pose.handR.set(-0.25, 0.78 + curl * 0.4, 0.14);
    // Strong backward elbow pole makes elbows glide cleanly behind torso!
    pose.elbowPoleL.set(0.12, 0.15, -0.98).normalize();
    pose.elbowPoleR.set(-0.12, 0.15, -0.98).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 18. Close-Grip Barbell Bench Press
  close_grip_bench_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.barbell.visible = true;
    eq.benchRack.visible = true;
    const pose = makeSupineBenchPose(0.48);
    const barY = 1.09 - depth * 0.4;
    const barZ = -0.22 + depth * 0.08;
    pose.handL.set(0.2, barY, barZ); // narrow shoulder-width grip!
    pose.handR.set(-0.2, barY, barZ);
    pose.elbowPoleL.set(0.22, -0.55, 0.8).normalize(); // elbows tucked tight!
    pose.elbowPoleR.set(-0.22, -0.55, 0.8).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 19. EZ-Bar Skull Crusher
  ez_bar_skull_crusher: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    const ez = eq.use('ezBar');
    const pose = makeSupineBenchPose(0.48);
    const ext = 1 - depth;
    // Upper arms angled slightly back (-Z) for constant long-head tension
    const ang = -0.32 + ext * 1.98;
    const elbowY = 0.84;
    const elbowZ = -0.34;
    pose.handL.set(0.16, elbowY + Math.sin(ang) * 0.27, elbowZ - Math.cos(ang) * 0.27);
    pose.handR.set(-0.16, elbowY + Math.sin(ang) * 0.27, elbowZ - Math.cos(ang) * 0.27);
    pose.elbowPoleL.set(0.15, 0.4, 0.9).normalize();
    pose.elbowPoleR.set(-0.15, 0.4, 0.9).normalize();
    positionBarBetween(ez.root, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 20. Dumbbell Skull Crusher
  dumbbell_skull_crusher: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeSupineBenchPose(0.48);
    const ext = 1 - depth;
    const ang = -0.45 + ext * 2.05;
    const elbowY = 0.84;
    const elbowZ = -0.34;
    pose.handL.set(0.22, elbowY + Math.sin(ang) * 0.27, elbowZ - Math.cos(ang) * 0.27);
    pose.handR.set(-0.22, elbowY + Math.sin(ang) * 0.27, elbowZ - Math.cos(ang) * 0.27);
    pose.elbowPoleL.set(0.18, 0.4, 0.9).normalize();
    pose.elbowPoleR.set(-0.18, 0.4, 0.9).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 21. Decline EZ-Bar Triceps Extension
  decline_skull_crusher: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('declineBench');
    const ez = eq.use('ezBar');
    const pose = makeDeclineBenchPose();
    const ext = 1 - depth;
    const ang = -0.36 + ext * 1.98;
    const elbowY = 0.72;
    const elbowZ = -0.34;
    pose.handL.set(0.16, elbowY + Math.sin(ang) * 0.27, elbowZ - Math.cos(ang) * 0.27);
    pose.handR.set(-0.16, elbowY + Math.sin(ang) * 0.27, elbowZ - Math.cos(ang) * 0.27);
    pose.elbowPoleL.set(0.15, 0.4, 0.9).normalize();
    pose.elbowPoleR.set(-0.15, 0.4, 0.9).normalize();
    positionBarBetween(ez.root, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 22. Overhead Cable Rope Triceps Extension
  overhead_cable_triceps_extension: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = Math.PI;
    const ext = 1 - depth;
    const pose = makeStandingBase(0.86, 0.28, 0.18);
    pose.footL.z = 0.26;
    pose.footR.z = -0.2;
    const hy = 1.46 + ext * 0.24;
    const hz = -0.02 + ext * 0.48;
    const spread = 0.08 + ext * 0.08;
    pose.handL.set(spread, hy, hz);
    pose.handR.set(-spread, hy, hz);
    pose.elbowPoleL.set(0.25, 0.68, 0.68).normalize();
    pose.elbowPoleR.set(-0.25, 0.68, 0.68).normalize();
    const swivelWorld = new THREE.Vector3(0, hy - 0.04, hz - 0.14);
    const swivelLocal = toTowerLocal(eq, swivelWorld);
    positionCableRope(eq, swivelLocal, toTowerLocal(eq, pose.handL), toTowerLocal(eq, pose.handR));
    eq.cableStack.position.y = 0.54 + ext * 0.36;
    positionCableStrands(eq.cableStrands, [new THREE.Vector3(0, 1.46, 0.98), swivelLocal]);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 23. Single-Arm Reverse-Grip Cable Pushdown
  single_arm_cable_pushdown: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    const ext = 1 - depth;
    const pose = makeStandingBase(0.86, 0.1, 0.16);
    const ang = 0.2 - ext * 1.45;
    pose.handR.set(-0.22, 1.04 + Math.sin(ang) * 0.28, 0.12 + Math.cos(ang) * 0.28);
    pose.handL.set(0.28, 0.94, 0.06);
    pose.handPostureL = 'neutral';
    pose.handRollR = Math.PI; // underhand reverse grip!
    pose.elbowPoleR.set(-0.15, -0.2, -0.95).normalize();
    eq.cableStack.position.y = 0.54 + ext * 0.32;
    positionCableStrands(eq.cableStrands, [new THREE.Vector3(0, 2.06, 0.76), pose.handR.clone()]);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 24. Straight-Bar Triceps Pushdown
  straight_bar_triceps_pushdown: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableHandle.visible = true;
    eq.cableHandle.scale.set(0.7, 1, 1);
    const ext = 1 - depth;
    const pose = makeStandingBase(0.86, 0.12, 0.16);
    const ang = 0.22 - ext * 1.46;
    const hy = 1.04 + Math.sin(ang) * 0.28;
    const hz = 0.14 + Math.cos(ang) * 0.28;
    pose.handL.set(0.2, hy, hz);
    pose.handR.set(-0.2, hy, hz);
    pose.elbowPoleL.set(0.15, -0.2, -0.95).normalize();
    pose.elbowPoleR.set(-0.15, -0.2, -0.95).normalize();
    positionBarBetween(eq.cableHandle, pose.handR, pose.handL);
    eq.cableStack.position.y = 0.54 + ext * 0.36;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 2.06, 0.76),
      new THREE.Vector3(0, 2.06, hz),
      new THREE.Vector3(0, hy + 0.02, hz),
    ]);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 25. Dumbbell Triceps Kickback
  triceps_kickback: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.dumbbellR.visible = true;
    const ext = 1 - depth;
    // Right upper arm held horizontal back along ribs; forearm swings from vertical down to straight back!
    const ang = -Math.PI / 2 + ext * 1.48;
    const elbowY = 0.84;
    const elbowZ = 0.04;
    const handR = new THREE.Vector3(
      -0.24,
      elbowY + Math.sin(ang) * 0.27,
      elbowZ - Math.cos(ang) * 0.27,
    );
    eq.dumbbellR.position.copy(handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return {
      pose: {
        pelvis: new THREE.Vector3(0.02, 0.78, -0.2),
        ribcage: new THREE.Vector3(0.02, 0.88, 0.24),
        head: new THREE.Vector3(0.02, 0.94, 0.44),
        torsoForward: new THREE.Vector3(0, -0.96, 0.28).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.07, 0.45, 0.36),
        handR,
        footL: new THREE.Vector3(0.06, 0.46, -0.58),
        footR: new THREE.Vector3(-0.34, 0, -0.24),
        elbowPoleL: new THREE.Vector3(0.2, 0.3, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.15, 0.88, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0, -0.95, 0.32).normalize(),
        kneePoleR: new THREE.Vector3(-0.2, 0.2, 1).normalize(),
        headForward: new THREE.Vector3(0, -0.82, 0.57).normalize(),
        handPostureL: 'flat',
      },
      phaseIndex,
      contraction01: ext,
      cycle01,
    };
  },

  // 26. Dumbbell Tate Press (Elbows Flared Wide, Bells Fold Inward to Sternum!)
  tate_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeSupineBenchPose(0.48);
    const ext = 1 - depth;
    pose.handL.set(0.09 + ext * 0.14, 0.68 + ext * 0.4, -0.22);
    pose.handR.set(-0.09 - ext * 0.14, 0.68 + ext * 0.4, -0.22);
    pose.elbowPoleL.set(0.95, 0.15, 0.2).normalize();
    pose.elbowPoleR.set(-0.95, 0.15, 0.2).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, 0, (1 - ext) * 0.9);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, 0, -(1 - ext) * 0.9);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 27. Diamond Push-Up (Close Triangle Hands Under Sternum!)
  diamond_push_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const ang = 0.34 - depth * 0.18;
    const pivotZ = -0.78;
    const footY = 0.04;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, footY + Math.sin(ang) * 0.82, pivotZ + Math.cos(ang) * 0.82),
        ribcage: new THREE.Vector3(0, footY + Math.sin(ang) * 1.26, pivotZ + Math.cos(ang) * 1.26),
        head: new THREE.Vector3(0, footY + Math.sin(ang) * 1.48, pivotZ + Math.cos(ang) * 1.48),
        torsoForward: new THREE.Vector3(0, -Math.cos(ang), Math.sin(ang)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.075, 0.042, 0.46), // diamond close hands!
        handR: new THREE.Vector3(-0.075, 0.042, 0.46),
        footL: new THREE.Vector3(0.11, 0.02, pivotZ),
        footR: new THREE.Vector3(-0.11, 0.02, pivotZ),
        elbowPoleL: new THREE.Vector3(0.42, 0.55, -0.72).normalize(),
        elbowPoleR: new THREE.Vector3(-0.42, 0.55, -0.72).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        footForwardL: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        footForwardR: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        headForward: new THREE.Vector3(0, -0.92, 0.38).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 28. Bench Triceps Dip
  bench_dip: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.rotation.y = Math.PI / 2;
    eq.flatBench.position.set(0, 0, -0.34);
    const drop = depth * 0.28;
    const pelvis = new THREE.Vector3(0, 0.44 - drop, 0.02);
    const ribcage = new THREE.Vector3(0, 0.86 - drop, -0.04);
    const head = new THREE.Vector3(0, 1.06 - drop, -0.04);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 0.14, 0.99).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, 0.45, -0.19),
        handR: new THREE.Vector3(-0.24, 0.45, -0.19),
        footL: new THREE.Vector3(0.13, 0.04, 0.78),
        footR: new THREE.Vector3(-0.13, 0.04, 0.78),
        elbowPoleL: new THREE.Vector3(0.25, 0.2, -0.94).normalize(),
        elbowPoleR: new THREE.Vector3(-0.25, 0.2, -0.94).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
        footForwardL: new THREE.Vector3(0, 0.9, 0.44).normalize(),
        footForwardR: new THREE.Vector3(0, 0.9, 0.44).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 29. Reverse EZ-Bar Curl (Pronated Forearm Builder!)
  reverse_barbell_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    const ez = eq.use('ezBar');
    const pose = makeStandingBase(0.88, 0, 0.16);
    const curl = 1 - depth;
    const ang = -1.35 + curl * 2.3;
    pose.handL.set(0.22, 1.04 + Math.sin(ang) * 0.27, 0.06 + Math.cos(ang) * 0.27);
    pose.handR.set(-0.22, 1.04 + Math.sin(ang) * 0.27, 0.06 + Math.cos(ang) * 0.27);
    pose.handRollL = Math.PI;
    pose.handRollR = -Math.PI;
    pose.elbowPoleL.set(0.18, -0.5, -0.85).normalize();
    pose.elbowPoleR.set(-0.18, -0.5, -0.85).normalize();
    positionBarBetween(ez.root, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 30. Seated Barbell Wrist Curl
  seated_wrist_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.rotation.y = Math.PI / 2;
    eq.flatBench.position.set(0, 0, -0.1);
    eq.barbell.visible = true;
    const curl = 1 - depth;
    const pose = makeSeatedBase(0.5, -0.04, 0.34, 0.42, 0.18);
    const wy = 0.46 + curl * 0.12;
    pose.handL.set(0.18, wy, 0.48);
    pose.handR.set(-0.18, wy, 0.48);
    pose.elbowPoleL.set(0.1, -0.8, -0.6).normalize();
    pose.elbowPoleR.set(-0.1, -0.8, -0.6).normalize();
    pose.headForward = new THREE.Vector3(0, -0.45, 0.89).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 31. Seated Reverse Wrist Curl
  reverse_wrist_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.rotation.y = Math.PI / 2;
    eq.flatBench.position.set(0, 0, -0.1);
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const ext = 1 - depth;
    const pose = makeSeatedBase(0.5, -0.04, 0.34, 0.42, 0.18);
    const wy = 0.45 + ext * 0.12;
    pose.handL.set(0.19, wy, 0.48);
    pose.handR.set(-0.19, wy, 0.48);
    pose.handRollL = Math.PI;
    pose.handRollR = -Math.PI;
    pose.elbowPoleL.set(0.1, -0.8, -0.6).normalize();
    pose.elbowPoleR.set(-0.1, -0.8, -0.6).normalize();
    pose.headForward = new THREE.Vector3(0, -0.45, 0.89).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, 0, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, 0, 0);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 32. Behind-the-Back Barbell Wrist Curl
  behind_back_wrist_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const curl = 1 - depth;
    const pose = makeStandingBase(0.88, 0.04, 0.17);
    const wy = 0.74 + curl * 0.1;
    pose.handL.set(0.25, wy, -0.16);
    pose.handR.set(-0.25, wy, -0.16);
    pose.elbowPoleL.set(0.2, 0.1, -0.95).normalize();
    pose.elbowPoleR.set(-0.2, 0.1, -0.95).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 33. Weight Plate Pinch Hold
  plate_pinch_hold: ({ cycle01, phaseIndex, eq }) => {
    const plate = eq.use('weightPlate');
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.012;
    const pose = makeStandingBase(0.88 + breathe, 0, 0.17);
    pose.handR.set(-0.29, 0.76 + breathe, 0.02);
    pose.handL.set(0.26, 0.82 + breathe, 0.02);
    pose.handPostureL = 'neutral';
    plate.root.position.set(-0.31, 0.59 + breathe, 0.02);
    plate.root.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: 0.78 + breathe * 12, cycle01 };
  },

  // 34. Thick-Grip Bar Hang
  towel_hang: ({ cycle01, phaseIndex, eq }) => {
    eq.pullupRig.visible = true;
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.015;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 1.16 + breathe, -0.02),
        ribcage: new THREE.Vector3(0, 1.6 + breathe, -0.02),
        head: new THREE.Vector3(0, 1.8 + breathe, -0.02),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: -0.02, // active depressed pack!
        shoulderLiftR: -0.02,
        handL: new THREE.Vector3(0.24, 2.22, 0),
        handR: new THREE.Vector3(-0.24, 2.22, 0),
        handPostureL: 'fist',
        handPostureR: 'fist',
        footL: new THREE.Vector3(0.1, 0.4 + breathe, -0.12),
        footR: new THREE.Vector3(-0.1, 0.4 + breathe, -0.12),
        elbowPoleL: new THREE.Vector3(0.45, -0.2, -0.85).normalize(),
        elbowPoleR: new THREE.Vector3(-0.45, -0.2, -0.85).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.1, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.1, 1).normalize(),
      },
      phaseIndex,
      contraction01: 0.82 + breathe * 10,
      cycle01,
    };
  },
};
