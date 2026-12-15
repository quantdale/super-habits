import * as THREE from 'three';
import {
  makeDeclineBenchPose,
  makeSeatedBase,
  makeStandingBase,
  makeSupineBenchPose,
  positionBarBetween,
  positionCableStrands,
  positionCrossoverCables,
  positionRingsAt,
  toTowerLocal,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';

export const CHEST_ANIMS: Record<string, ExerciseEvaluator> = {
  // 1. Flat Barbell Bench Press
  flat_barbell_bench: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.barbell.visible = true;
    eq.benchRack.visible = true;
    const pose = makeSupineBenchPose(0.48);
    const barY = 1.09 - depth * 0.4;
    const barZ = -0.26 + depth * 0.08;
    pose.handL.set(0.34, barY, barZ);
    pose.handR.set(-0.34, barY, barZ);
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 2. Flat Dumbbell Bench Press
  flat_dumbbell_bench: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeSupineBenchPose(0.48);
    const bellY = 1.08 - depth * 0.41;
    const bellX = 0.16 + depth * 0.21;
    const bellZ = -0.24 + depth * 0.05;
    pose.handL.set(bellX, bellY, bellZ);
    pose.handR.set(-bellX, bellY, bellZ);
    pose.elbowPoleL.set(0.7, -0.55, 0.45).normalize();
    pose.elbowPoleR.set(-0.7, -0.55, 0.45).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, -0.25, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, 0.25, 0);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 3. Incline Dumbbell Press
  incline_dumbbell_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pressY = 1.38 - depth * 0.42;
    const pressZ = -0.06 + depth * 0.04;
    const spreadX = 0.17 + depth * 0.18;
    const handL = new THREE.Vector3(spreadX, pressY, pressZ);
    const handR = new THREE.Vector3(-spreadX, pressY, pressZ);
    eq.dumbbellL.position.copy(handL);
    eq.dumbbellL.rotation.set(0, -0.2, 0);
    eq.dumbbellR.position.copy(handR);
    eq.dumbbellR.rotation.set(0, 0.2, 0);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.5, 0.2),
        ribcage: new THREE.Vector3(0, 0.8, -0.14),
        head: new THREE.Vector3(0, 0.96, -0.3),
        torsoForward: new THREE.Vector3(0, 0.72, 0.69).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(0.24, 0, 0.66),
        footR: new THREE.Vector3(-0.24, 0, 0.66),
        elbowPoleL: new THREE.Vector3(0.6, -0.7, 0.25).normalize(),
        elbowPoleR: new THREE.Vector3(-0.6, -0.7, 0.25).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.5, 0.85).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, 0.5, 0.85).normalize(),
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 4. Incline Barbell Press
  incline_barbell_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.barbell.visible = true;
    eq.benchRack.visible = true;
    eq.benchRack.position.set(0, 0, 0.14);
    const pressY = 1.38 - depth * 0.42;
    const pressZ = -0.06 + depth * 0.04;
    const handL = new THREE.Vector3(0.34, pressY, pressZ);
    const handR = new THREE.Vector3(-0.34, pressY, pressZ);
    positionBarBetween(eq.barbell, handR, handL);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.5, 0.2),
        ribcage: new THREE.Vector3(0, 0.8, -0.14),
        head: new THREE.Vector3(0, 0.96, -0.3),
        torsoForward: new THREE.Vector3(0, 0.72, 0.69).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(0.24, 0, 0.66),
        footR: new THREE.Vector3(-0.24, 0, 0.66),
        elbowPoleL: new THREE.Vector3(0.6, -0.7, 0.25).normalize(),
        elbowPoleR: new THREE.Vector3(-0.6, -0.7, 0.25).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.5, 0.85).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, 0.5, 0.85).normalize(),
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 5. Dumbbell Chest Fly
  dumbbell_chest_fly: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeSupineBenchPose(0.48);
    const angle = 0.18 + depth * 1.18;
    const armReach = 0.5;
    pose.handL.set(0.18 + Math.sin(angle) * armReach, 0.58 + Math.cos(angle) * armReach, -0.24);
    pose.handR.set(-0.18 - Math.sin(angle) * armReach, 0.58 + Math.cos(angle) * armReach, -0.24);
    pose.elbowPoleL.set(0.4, -0.9, 0.2).normalize();
    pose.elbowPoleR.set(-0.4, -0.9, 0.2).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 6. Push-Up
  push_up: ({ depth, phaseIndex, cycle01, eq }) => {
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
        handL: new THREE.Vector3(0.28, 0.042, 0.46),
        handR: new THREE.Vector3(-0.28, 0.042, 0.46),
        footL: new THREE.Vector3(0.11, 0.02, pivotZ),
        footR: new THREE.Vector3(-0.11, 0.02, pivotZ),
        elbowPoleL: new THREE.Vector3(0.62, 0.55, -0.56).normalize(),
        elbowPoleR: new THREE.Vector3(-0.62, 0.55, -0.56).normalize(),
        kneePoleL: new THREE.Vector3(0.1, -1, 0.2).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, -1, 0.2).normalize(),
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

  // 7. Incline Push-Up
  incline_push_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.rotation.y = Math.PI / 2;
    eq.flatBench.position.set(0, 0, 0.58);
    const ang = 0.52 - depth * 0.18;
    const pivotZ = -0.82;
    const footY = 0.04;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, footY + Math.sin(ang) * 0.82, pivotZ + Math.cos(ang) * 0.82),
        ribcage: new THREE.Vector3(0, footY + Math.sin(ang) * 1.26, pivotZ + Math.cos(ang) * 1.26),
        head: new THREE.Vector3(0, footY + Math.sin(ang) * 1.48, pivotZ + Math.cos(ang) * 1.48),
        torsoForward: new THREE.Vector3(0, -Math.cos(ang), Math.sin(ang)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.28, 0.45, 0.46),
        handR: new THREE.Vector3(-0.28, 0.45, 0.46),
        footL: new THREE.Vector3(0.11, 0.02, pivotZ),
        footR: new THREE.Vector3(-0.11, 0.02, pivotZ),
        elbowPoleL: new THREE.Vector3(0.62, 0.55, -0.56).normalize(),
        elbowPoleR: new THREE.Vector3(-0.62, 0.55, -0.56).normalize(),
        kneePoleL: new THREE.Vector3(0.1, -1, 0.2).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, -1, 0.2).normalize(),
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

  // 8. Decline Barbell Bench Press
  decline_barbell_bench_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('declineBench');
    eq.barbell.visible = true;
    eq.benchRack.visible = true;
    eq.benchRack.position.set(0, -0.04, -0.04);
    const pose = makeDeclineBenchPose();
    const barY = 0.99 - depth * 0.37;
    const barZ = -0.18 + depth * 0.06;
    pose.handL.set(0.34, barY, barZ);
    pose.handR.set(-0.34, barY, barZ);
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 9. Decline Dumbbell Press
  decline_dumbbell_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('declineBench');
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeDeclineBenchPose();
    const y = 0.98 - depth * 0.38;
    const x = 0.16 + depth * 0.2;
    const z = -0.18 + depth * 0.05;
    pose.handL.set(x, y, z);
    pose.handR.set(-x, y, z);
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, -0.25, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, 0.25, 0);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 10. Incline Dumbbell Fly
  incline_dumbbell_fly: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const ang = 0.16 + depth * 1.15;
    const reach = 0.48;
    const hx = 0.16 + Math.sin(ang) * reach;
    const hy = 0.88 + Math.cos(ang) * reach * 0.88;
    const hz = -0.06 + Math.cos(ang) * reach * 0.32;
    const handL = new THREE.Vector3(hx, hy, hz);
    const handR = new THREE.Vector3(-hx, hy, hz);
    eq.dumbbellL.position.copy(handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.5, 0.2),
        ribcage: new THREE.Vector3(0, 0.8, -0.14),
        head: new THREE.Vector3(0, 0.96, -0.3),
        torsoForward: new THREE.Vector3(0, 0.72, 0.69).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(0.24, 0, 0.66),
        footR: new THREE.Vector3(-0.24, 0, 0.66),
        elbowPoleL: new THREE.Vector3(0.45, -0.82, -0.3).normalize(),
        elbowPoleR: new THREE.Vector3(-0.45, -0.82, -0.3).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.5, 0.85).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, 0.5, 0.85).normalize(),
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 11. Decline Dumbbell Fly
  decline_dumbbell_fly: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('declineBench');
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeDeclineBenchPose();
    const ang = 0.16 + depth * 1.12;
    const reach = 0.48;
    pose.handL.set(0.17 + Math.sin(ang) * reach, 0.5 + Math.cos(ang) * reach, -0.18);
    pose.handR.set(-0.17 - Math.sin(ang) * reach, 0.5 + Math.cos(ang) * reach, -0.18);
    pose.elbowPoleL.set(0.4, -0.9, 0.2).normalize();
    pose.elbowPoleR.set(-0.4, -0.9, 0.2).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 12. Barbell Floor Press
  barbell_floor_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    eq.barbell.visible = true;
    const pose = makeSupineBenchPose(0.06);
    pose.footL.set(0.22, 0, 0.62);
    pose.footR.set(-0.22, 0, 0.62);
    // Floor stops elbows higher than a bench!
    const barY = 0.66 - depth * 0.28;
    const barZ = -0.24 + depth * 0.05;
    pose.handL.set(0.32, barY, barZ);
    pose.handR.set(-0.32, barY, barZ);
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 13. Dumbbell Floor Press
  dumbbell_floor_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeSupineBenchPose(0.06);
    pose.footL.set(0.22, 0, 0.62);
    pose.footR.set(-0.22, 0, 0.62);
    const y = 0.66 - depth * 0.29;
    const x = 0.17 + depth * 0.18;
    pose.handL.set(x, y, -0.23);
    pose.handR.set(-x, y, -0.23);
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, -0.35, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, 0.35, 0);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 14. Spoto Press (2" Hover Pause Above Mid-Chest!)
  spoto_press: ({ cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.barbell.visible = true;
    eq.benchRack.visible = true;
    const t = ((cycle01 % 1) + 1) % 1;
    let d: number;
    let phaseIndex: 0 | 1 | 2 | 3;
    if (t < 0.34) {
      d = t / 0.34;
      d = d * d * (3 - 2 * d);
      phaseIndex = 0;
    } else if (t < 0.62) {
      // Extended rock-solid 2-inch hover pause!
      d = 1;
      phaseIndex = 1;
    } else if (t < 0.86) {
      const p = (t - 0.62) / 0.24;
      d = 1 - p * p * (3 - 2 * p);
      phaseIndex = 2;
    } else {
      d = 0;
      phaseIndex = 3;
    }
    const pose = makeSupineBenchPose(0.48);
    // Stops cleanly ~6cm above sternum (y=0.76 vs 0.69 standard bench)
    const barY = 1.09 - d * 0.33;
    const barZ = -0.26 + d * 0.06;
    pose.handL.set(0.34, barY, barZ);
    pose.handR.set(-0.34, barY, barZ);
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: d, cycle01 };
  },

  // 15. Seated Machine Chest Press
  machine_chest_press: ({ depth, phaseIndex, cycle01, eq }) => {
    const mach = eq.use('seatedMachine');
    mach.backPad.visible = true;
    mach.chestPad.visible = false;
    const press = 1 - depth;
    const pose = makeSeatedBase(0.54, -0.02, -0.08, 0.46, 0.2);
    const hz = 0.06 + press * 0.42;
    const hx = 0.34 - press * 0.12;
    const hy = 0.96 + press * 0.04;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL.set(0.85, -0.35, -0.35).normalize();
    pose.elbowPoleR.set(-0.85, -0.35, -0.35).normalize();
    mach.armL.position.copy(pose.handL);
    mach.armR.position.copy(pose.handR);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 16. Pec Deck Machine Fly
  pec_deck_fly: ({ depth, phaseIndex, cycle01, eq }) => {
    const pd = eq.use('pecDeck');
    const squeeze = 1 - depth;
    const pose = makeSeatedBase(0.54, 0.14, 0, 0.56, 0.2);
    // Pivot arms sweep smoothly from wide out (angle = ±1.05) to front center (angle = ±0.16)
    const sweep = 1.02 - squeeze * 0.86;
    pd.armL.rotation.y = sweep;
    pd.armR.rotation.y = -sweep;
    // Exact handle world position from arm pivot (±0.26, 1.82, -0.02) + local (0, -0.72, 0.44)
    const r = 0.44;
    pose.handL.set(0.26 + Math.sin(sweep) * r, 1.04, -0.02 + Math.cos(sweep) * r);
    pose.handR.set(-0.26 - Math.sin(sweep) * r, 1.04, -0.02 + Math.cos(sweep) * r);
    pose.elbowPoleL.set(0.85, -0.3, -0.4).normalize();
    pose.elbowPoleR.set(-0.85, -0.3, -0.4).normalize();
    return { pose, phaseIndex, contraction01: squeeze, cycle01 };
  },

  // 17. Smith Machine Bench Press
  smith_machine_bench_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.position.set(0, 0, 0.22);
    const smith = eq.use('smithRack');
    const pose = makeSupineBenchPose(0.48);
    pose.pelvis.z += 0.22;
    pose.ribcage.z += 0.22;
    pose.head.z += 0.22;
    pose.footL.z += 0.22;
    pose.footR.z += 0.22;
    // Pure vertical rail travel at z = 0.04
    const barY = 1.09 - depth * 0.4;
    smith.bar.position.set(0, barY, 0.04);
    pose.handL.set(0.34, barY, 0.04);
    pose.handR.set(-0.34, barY, 0.04);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 18. High-to-Low Cable Crossover
  cable_crossover: ({ depth, phaseIndex, cycle01, eq }) => {
    const cross = eq.use('cableCrossover');
    const squeeze = 1 - depth;
    const pose = makeStandingBase(0.86, 0.22, 0.18);
    pose.footL.z = 0.26;
    pose.footR.z = -0.18;
    const hx = 0.68 - squeeze * 0.58;
    const hy = 1.44 - squeeze * 0.46;
    const hz = 0.08 + squeeze * 0.42;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL.set(0.65, 0.25, -0.7).normalize();
    pose.elbowPoleR.set(-0.65, 0.25, -0.7).normalize();
    positionCrossoverCables(cross, 1.92, pose.handL, pose.handR);
    return { pose, phaseIndex, contraction01: squeeze, cycle01 };
  },

  // 19. Mid-Height Cable Chest Fly
  mid_cable_chest_fly: ({ depth, phaseIndex, cycle01, eq }) => {
    const cross = eq.use('cableCrossover');
    const squeeze = 1 - depth;
    const pose = makeStandingBase(0.86, 0.14, 0.18);
    pose.footL.z = 0.24;
    pose.footR.z = -0.16;
    const hx = 0.68 - squeeze * 0.58;
    const hy = 1.24;
    const hz = 0.06 + squeeze * 0.48;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL.set(0.65, -0.1, -0.75).normalize();
    pose.elbowPoleR.set(-0.65, -0.1, -0.75).normalize();
    positionCrossoverCables(cross, 1.26, pose.handL, pose.handR);
    return { pose, phaseIndex, contraction01: squeeze, cycle01 };
  },

  // 20. Low-to-High Cable Fly
  low_to_high_cable_fly: ({ depth, phaseIndex, cycle01, eq }) => {
    const cross = eq.use('cableCrossover');
    const squeeze = 1 - depth;
    const pose = makeStandingBase(0.87, 0.06, 0.18);
    pose.footL.z = 0.22;
    pose.footR.z = -0.16;
    const hx = 0.62 - squeeze * 0.52;
    const hy = 0.78 + squeeze * 0.66;
    const hz = 0.06 + squeeze * 0.46;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL.set(0.55, -0.65, -0.5).normalize();
    pose.elbowPoleR.set(-0.55, -0.65, -0.5).normalize();
    positionCrossoverCables(cross, 0.28, pose.handL, pose.handR);
    return { pose, phaseIndex, contraction01: squeeze, cycle01 };
  },

  // 21. Single-Arm Cable Chest Press
  single_arm_cable_chest_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = Math.PI;
    const press = 1 - depth;
    const pose = makeStandingBase(0.86, 0.1, 0.18);
    pose.footL.z = 0.24;
    pose.footR.z = -0.22;
    pose.handR.set(-0.34 + press * 0.24, 1.22, 0.04 + press * 0.48);
    pose.handL.set(0.32, 0.96, 0.08);
    pose.handPostureL = 'neutral';
    pose.elbowPoleR.set(-0.78, -0.3, -0.55).normalize();
    eq.cableStack.position.y = 0.54 + press * 0.34;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 1.46, 0.98),
      toTowerLocal(eq, pose.handR),
    ]);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 22. Dumbbell Chest Pullover
  dumbbell_pullover: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.rotation.y = Math.PI / 2;
    eq.flatBench.position.set(0, 0, -0.24);
    eq.dumbbellL.visible = true;
    const pose = makeSupineBenchPose(0.48);
    pose.pelvis.y = 0.34; // hips dropped slightly below bench for deep rib stretch
    pose.pelvis.z = 0.24;
    pose.footL.set(0.22, 0, 0.68);
    pose.footR.set(-0.22, 0, 0.68);
    // Arc from over sternum (ang=0.1) back behind head (ang=1.65)
    const ang = 0.1 + depth * 1.55;
    const reach = 0.54;
    const hy = 0.56 + Math.cos(ang) * reach;
    const hz = -0.24 - Math.sin(ang) * reach;
    pose.handL.set(0.06, hy, hz);
    pose.handR.set(-0.06, hy, hz);
    pose.elbowPoleL.set(0.45, -0.8, 0.2).normalize();
    pose.elbowPoleR.set(-0.45, -0.8, 0.2).normalize();
    eq.dumbbellL.position.set(0, hy, hz);
    eq.dumbbellL.rotation.set(0, 0, Math.PI / 2);
    return { pose, phaseIndex, contraction01: 1 - depth, cycle01 };
  },

  // 23. Standing Plate Svend Press
  svend_press: ({ depth, phaseIndex, cycle01, eq }) => {
    const plate = eq.use('weightPlate');
    const ext = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.17);
    const z = 0.24 + ext * 0.36;
    pose.handL.set(0.04, 1.24, z);
    pose.handR.set(-0.04, 1.24, z);
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    pose.elbowPoleL.set(0.7, -0.5, -0.45).normalize();
    pose.elbowPoleR.set(-0.7, -0.5, -0.45).normalize();
    plate.root.position.set(0, 1.24, z);
    plate.root.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 24. Forward-Lean Chest Dips
  chest_dips: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dipBars.visible = true;
    const drop = depth * 0.36;
    const lean = 0.46 + depth * 0.18; // authentic forward chest lean!
    const pelvis = new THREE.Vector3(0, 1.06 - drop, -0.14);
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
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.3, 1.15, 0.08),
        handR: new THREE.Vector3(-0.3, 1.15, 0.08),
        footL: new THREE.Vector3(0.11, 0.44 - drop * 0.72, -0.42),
        footR: new THREE.Vector3(-0.11, 0.44 - drop * 0.72, -0.42),
        elbowPoleL: new THREE.Vector3(0.55, 0.25, -0.8).normalize(),
        elbowPoleR: new THREE.Vector3(-0.55, 0.25, -0.8).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.1, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.1, 1).normalize(),
        headForward: new THREE.Vector3(0, -0.25, 0.96).normalize(),
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 25. Decline Push-Up (Feet Elevated on Plyo Box)
  decline_push_up: ({ depth, phaseIndex, cycle01, eq }) => {
    const box = eq.use('plyoBox');
    box.root.position.set(0, 0, -0.84);
    eq.floorMat.visible = true;
    const footY = 0.51;
    const pivotZ = -0.74;
    const ang = -0.02 - depth * 0.2; // body slopes slightly downward toward hands!
    return {
      pose: {
        pelvis: new THREE.Vector3(0, footY + Math.sin(ang) * 0.82, pivotZ + Math.cos(ang) * 0.82),
        ribcage: new THREE.Vector3(0, footY + Math.sin(ang) * 1.26, pivotZ + Math.cos(ang) * 1.26),
        head: new THREE.Vector3(0, footY + Math.sin(ang) * 1.48, pivotZ + Math.cos(ang) * 1.48),
        torsoForward: new THREE.Vector3(0, -Math.cos(ang), Math.sin(ang)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.28, 0.04, 0.52),
        handR: new THREE.Vector3(-0.28, 0.04, 0.52),
        footL: new THREE.Vector3(0.13, footY, pivotZ),
        footR: new THREE.Vector3(-0.13, footY, pivotZ),
        elbowPoleL: new THREE.Vector3(0.62, 0.55, -0.56).normalize(),
        elbowPoleR: new THREE.Vector3(-0.62, 0.55, -0.56).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        footForwardL: new THREE.Vector3(0, -0.82, 0.57).normalize(),
        footForwardR: new THREE.Vector3(0, -0.82, 0.57).normalize(),
        headForward: new THREE.Vector3(0, -0.92, 0.38).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 26. Archer Push-Up (Alternating Side-to-Side Unilateral Shift)
  archer_push_up: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const wave = Math.sin(cycle01 * Math.PI * 2); // -1..+1 left/right shift
    const shiftX = wave * 0.28;
    const drop = Math.abs(wave);
    const ang = 0.34 - drop * 0.17;
    const pivotZ = -0.78;
    const footY = 0.04;
    return {
      pose: {
        pelvis: new THREE.Vector3(
          shiftX * 0.45,
          footY + Math.sin(ang) * 0.82,
          pivotZ + Math.cos(ang) * 0.82,
        ),
        ribcage: new THREE.Vector3(
          shiftX,
          footY + Math.sin(ang) * 1.26,
          pivotZ + Math.cos(ang) * 1.26,
        ),
        head: new THREE.Vector3(
          shiftX,
          footY + Math.sin(ang) * 1.48,
          pivotZ + Math.cos(ang) * 1.48,
        ),
        torsoForward: new THREE.Vector3(0, -Math.cos(ang), Math.sin(ang)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.52, 0.04, 0.46),
        handR: new THREE.Vector3(-0.52, 0.04, 0.46),
        footL: new THREE.Vector3(0.14, 0.02, pivotZ),
        footR: new THREE.Vector3(-0.14, 0.02, pivotZ),
        elbowPoleL: new THREE.Vector3(0.55, 0.55, -0.62).normalize(),
        elbowPoleR: new THREE.Vector3(-0.55, 0.55, -0.62).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        footForwardL: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        footForwardR: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        headForward: new THREE.Vector3(0, -0.92, 0.38).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: drop,
      cycle01,
    };
  },

  // 27. Gymnastic Ring Push-Up (Deep Stretch + RTO Lockout)
  ring_push_up: ({ depth, phaseIndex, cycle01, eq }) => {
    const rings = eq.use('gymRings');
    rings.root.position.set(0, 0, 0.44);
    const ang = 0.4 - depth * 0.22;
    const pivotZ = -0.82;
    const footY = 0.04;
    const hx = 0.24 + depth * 0.14; // rings drift slightly wider at bottom, squeeze in at top
    const handL = new THREE.Vector3(hx, 0.24, 0.44);
    const handR = new THREE.Vector3(-hx, 0.24, 0.44);
    // Rings rotate out (RTO) at top lockout!
    const rto = (1 - depth) * 0.55;
    positionRingsAt(
      rings,
      new THREE.Vector3(hx, 0.22, 0),
      new THREE.Vector3(-hx, 0.22, 0),
      rto,
      -rto,
    );
    return {
      pose: {
        pelvis: new THREE.Vector3(0, footY + Math.sin(ang) * 0.82, pivotZ + Math.cos(ang) * 0.82),
        ribcage: new THREE.Vector3(0, footY + Math.sin(ang) * 1.26, pivotZ + Math.cos(ang) * 1.26),
        head: new THREE.Vector3(0, footY + Math.sin(ang) * 1.48, pivotZ + Math.cos(ang) * 1.48),
        torsoForward: new THREE.Vector3(0, -Math.cos(ang), Math.sin(ang)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(0.11, 0.02, pivotZ),
        footR: new THREE.Vector3(-0.11, 0.02, pivotZ),
        elbowPoleL: new THREE.Vector3(0.65, 0.5, -0.56).normalize(),
        elbowPoleR: new THREE.Vector3(-0.65, 0.5, -0.56).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        footForwardL: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        footForwardR: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        headForward: new THREE.Vector3(0, -0.9, 0.42).normalize(),
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 28. Explosive Plyometric Push-Up (Airborne Launch + Hand Clap!)
  plyo_clap_push_up: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const t = ((cycle01 % 1) + 1) % 1;
    let ang: number;
    let handY = 0.042;
    let handX = 0.28;
    let phaseIndex: 0 | 1 | 2 | 3;
    let contr: number;
    if (t < 0.35) {
      const p = t / 0.35;
      ang = 0.34 - p * 0.19;
      phaseIndex = 0;
      contr = p * 0.5;
    } else if (t < 0.48) {
      ang = 0.15;
      phaseIndex = 1;
      contr = 0.7;
    } else if (t < 0.78) {
      const f = Math.sin(((t - 0.48) / 0.3) * Math.PI);
      ang = 0.34 + f * 0.26;
      handY = 0.042 + f * 0.46;
      handX = 0.28 - f * 0.22; // hands snap toward center clap at apex!
      phaseIndex = 2;
      contr = f;
    } else {
      const p = (t - 0.78) / 0.22;
      ang = 0.34 - Math.sin(p * Math.PI) * 0.08;
      phaseIndex = 3;
      contr = 0.4;
    }
    const pivotZ = -0.78;
    const footY = 0.04;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, footY + Math.sin(ang) * 0.82, pivotZ + Math.cos(ang) * 0.82),
        ribcage: new THREE.Vector3(0, footY + Math.sin(ang) * 1.26, pivotZ + Math.cos(ang) * 1.26),
        head: new THREE.Vector3(0, footY + Math.sin(ang) * 1.48, pivotZ + Math.cos(ang) * 1.48),
        torsoForward: new THREE.Vector3(0, -Math.cos(ang), Math.sin(ang)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(handX, handY, 0.46),
        handR: new THREE.Vector3(-handX, handY, 0.46),
        footL: new THREE.Vector3(0.12, 0.02, pivotZ),
        footR: new THREE.Vector3(-0.12, 0.02, pivotZ),
        elbowPoleL: new THREE.Vector3(0.62, 0.55, -0.56).normalize(),
        elbowPoleR: new THREE.Vector3(-0.62, 0.55, -0.56).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        footForwardL: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        footForwardR: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        headForward: new THREE.Vector3(0, -0.9, 0.42).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: contr,
      cycle01,
    };
  },
};
