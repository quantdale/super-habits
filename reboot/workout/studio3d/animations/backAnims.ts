import * as THREE from 'three';
import {
  makeSeatedBase,
  makeStandingBase,
  positionBarBetween,
  positionCableStrands,
  positionLandmineTo,
  positionRingsAt,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';

export const BACK_ANIMS: Record<string, ExerciseEvaluator> = {
  // 1. Barbell Row
  barbell_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pose = makeStandingBase(0.84, 0.88, 0.17);
    pose.pelvis.z = -0.14;
    pose.ribcage.set(0, 1.1, 0.2);
    pose.head.set(0, 1.24, 0.36);
    pose.torsoForward.set(0, -0.68, 0.73).normalize();
    const pull = 1 - depth;
    const barY = 0.56 + pull * 0.34;
    const barZ = 0.24 - pull * 0.09;
    pose.handL.set(0.3, barY, barZ);
    pose.handR.set(-0.3, barY, barZ);
    pose.elbowPoleL.set(0.32, 0.65, -0.7).normalize();
    pose.elbowPoleR.set(-0.32, 0.65, -0.7).normalize();
    pose.headForward = new THREE.Vector3(0, -0.45, 0.89).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 2. Single-Arm Dumbbell Row
  single_arm_db_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.dumbbellR.visible = true;
    const pull = 1 - depth;
    const handR = new THREE.Vector3(-0.26, 0.34 + pull * 0.42, 0.2 - pull * 0.16);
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
        elbowPoleR: new THREE.Vector3(-0.25, 0.75, -0.6).normalize(),
        kneePoleL: new THREE.Vector3(0, -0.95, 0.32).normalize(),
        kneePoleR: new THREE.Vector3(-0.2, 0.2, 1).normalize(),
        headForward: new THREE.Vector3(0, -0.82, 0.57).normalize(),
        handPostureL: 'flat',
        handPostureR: 'grip',
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 3. Lat Pulldown
  lat_pulldown: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableHandle.visible = true;
    eq.latThighPad.visible = true;
    eq.flatBench.visible = true;
    const pull = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.5, 0.08);
    const lean = -0.14 - pull * 0.08;
    const ribcage = new THREE.Vector3(0, 0.94, 0.08 + Math.sin(lean) * 0.44);
    const head = new THREE.Vector3(0, 1.14, 0.08 + Math.sin(lean) * 0.64);
    const barY = 1.56 - pull * 0.52;
    const barZ = 0.24 - pull * 0.08;
    const handL = new THREE.Vector3(0.36, barY, barZ);
    const handR = new THREE.Vector3(-0.36, barY, barZ);
    positionBarBetween(eq.cableHandle, handR, handL);
    eq.cableStack.position.y = 0.54 + pull * 0.48;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 2.06, 0.76),
      new THREE.Vector3(0, 2.06, barZ),
      new THREE.Vector3(0, barY + 0.03, barZ),
    ]);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(0.18, 0, 0.48),
        footR: new THREE.Vector3(-0.18, 0, 0.48),
        elbowPoleL: new THREE.Vector3(0.75, -0.5, -0.35).normalize(),
        elbowPoleR: new THREE.Vector3(-0.75, -0.5, -0.35).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.3, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.3, 1).normalize(),
        headForward: new THREE.Vector3(0, 0.14, 0.99).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 4. Seated Cable Row
  cable_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableVGrip.visible = true;
    eq.cableFootPlate.visible = true;
    eq.flatBench.visible = true;
    const pull = 1 - depth;
    const lean = 0.14 - pull * 0.22;
    const pelvis = new THREE.Vector3(0, 0.49, -0.16);
    const ribcage = new THREE.Vector3(
      0,
      0.49 + 0.44 * Math.cos(lean),
      -0.16 + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(0, 0.49 + 0.64 * Math.cos(lean), -0.16 + 0.64 * Math.sin(lean));
    const handleZ = 0.44 - pull * 0.44;
    const handleY = 0.72 - pull * 0.04;
    const handL = new THREE.Vector3(0.095, handleY, handleZ);
    const handR = new THREE.Vector3(-0.095, handleY, handleZ);
    eq.cableVGrip.position.set(0, handleY, handleZ);
    eq.cableVGrip.rotation.set(0, 0, 0);
    eq.cableStack.position.y = 0.54 + pull * 0.42;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 0.72, 0.98),
      new THREE.Vector3(0, handleY, handleZ + 0.13),
    ]);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(0.155, 0.21, 0.57),
        footR: new THREE.Vector3(-0.155, 0.21, 0.57),
        elbowPoleL: new THREE.Vector3(0.35, -0.2, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, -0.2, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.8, 0.6).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.8, 0.6).normalize(),
        footForwardL: new THREE.Vector3(0, 0.91, 0.42).normalize(),
        footForwardR: new THREE.Vector3(0, 0.91, 0.42).normalize(),
        headForward: new THREE.Vector3(0, 0, 1),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 5. Pull-Up
  pull_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.pullupRig.visible = true;
    const pull = 1 - depth;
    const rise = pull * 0.48;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 1.15 + rise, -0.02),
        ribcage: new THREE.Vector3(0, 1.59 + rise, -0.02),
        head: new THREE.Vector3(0, 1.79 + rise, -0.02),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.34, 2.22, 0),
        handR: new THREE.Vector3(-0.34, 2.22, 0),
        footL: new THREE.Vector3(0.11, 0.42 + rise, -0.18),
        footR: new THREE.Vector3(-0.11, 0.42 + rise, -0.18),
        elbowPoleL: new THREE.Vector3(0.65, -0.65, 0.35).normalize(),
        elbowPoleR: new THREE.Vector3(-0.65, -0.65, 0.35).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.1, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.1, 1).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 6. Underhand Chin-Up (Supinated shoulder-width grip, elbows forward!)
  chin_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.pullupRig.visible = true;
    const pull = 1 - depth;
    const rise = pull * 0.5;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 1.14 + rise, -0.03),
        ribcage: new THREE.Vector3(0, 1.58 + rise, -0.02),
        head: new THREE.Vector3(0, 1.78 + rise, -0.02),
        torsoForward: new THREE.Vector3(0, 0.08, 0.99).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.21, 2.22, 0),
        handR: new THREE.Vector3(-0.21, 2.22, 0),
        handRollL: Math.PI,
        handRollR: -Math.PI,
        footL: new THREE.Vector3(0.1, 0.42 + rise, -0.18),
        footR: new THREE.Vector3(-0.1, 0.42 + rise, -0.18),
        elbowPoleL: new THREE.Vector3(0.18, -0.45, 0.87).normalize(),
        elbowPoleR: new THREE.Vector3(-0.18, -0.45, 0.87).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.1, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.1, 1).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 7. Neutral-Grip Pull-Up (Parallel Front Horns!)
  neutral_grip_pull_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.pullupRig.visible = true;
    const pull = 1 - depth;
    const rise = pull * 0.48;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 1.15 + rise, 0.08),
        ribcage: new THREE.Vector3(0, 1.59 + rise, 0.08),
        head: new THREE.Vector3(0, 1.79 + rise, 0.08),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.22, 2.22, 0.12),
        handR: new THREE.Vector3(-0.22, 2.22, 0.12),
        handRollL: Math.PI / 2,
        handRollR: -Math.PI / 2,
        footL: new THREE.Vector3(0.1, 0.42 + rise, -0.1),
        footR: new THREE.Vector3(-0.1, 0.42 + rise, -0.1),
        elbowPoleL: new THREE.Vector3(0.3, -0.5, 0.8).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, -0.5, 0.8).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.1, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.1, 1).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 8. Wide-Grip Pull-Up
  wide_grip_pull_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.pullupRig.visible = true;
    const pull = 1 - depth;
    const rise = pull * 0.44;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 1.18 + rise, -0.02),
        ribcage: new THREE.Vector3(0, 1.62 + rise, -0.02),
        head: new THREE.Vector3(0, 1.82 + rise, -0.02),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.5, 2.22, 0),
        handR: new THREE.Vector3(-0.5, 2.22, 0),
        footL: new THREE.Vector3(0.11, 0.45 + rise, -0.16),
        footR: new THREE.Vector3(-0.11, 0.45 + rise, -0.16),
        elbowPoleL: new THREE.Vector3(0.88, -0.45, 0.15).normalize(),
        elbowPoleR: new THREE.Vector3(-0.88, -0.45, 0.15).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.1, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.1, 1).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 9. Commando Pull-Up (Perpendicular Side-to-Side Pull)
  commando_pull_up: ({ cycle01, phaseIndex, eq }) => {
    eq.pullupRig.visible = true;
    const s = Math.sin(cycle01 * Math.PI * 2);
    const pull = Math.abs(s);
    const sideShift = Math.sign(s || 1) * pull * 0.16;
    const rise = pull * 0.46;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 1.14 + rise, sideShift),
        ribcage: new THREE.Vector3(0, 1.58 + rise, sideShift),
        head: new THREE.Vector3(0, 1.78 + rise, sideShift),
        torsoForward: new THREE.Vector3(1, 0, 0),
        torsoRight: new THREE.Vector3(0, 0, 1),
        handL: new THREE.Vector3(0.14, 2.22, 0),
        handR: new THREE.Vector3(-0.14, 2.22, 0),
        footL: new THREE.Vector3(-0.14, 0.42 + rise, sideShift + 0.1),
        footR: new THREE.Vector3(-0.14, 0.42 + rise, sideShift - 0.1),
        elbowPoleL: new THREE.Vector3(0.4, -0.6, 0.65).normalize(),
        elbowPoleR: new THREE.Vector3(0.4, -0.6, -0.65).normalize(),
        kneePoleL: new THREE.Vector3(1, 0.1, 0).normalize(),
        kneePoleR: new THREE.Vector3(1, 0.1, 0).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 10. Archer Pull-Up (Unilateral Side-to-Side Pull with Straight Assist Arm!)
  archer_pull_up: ({ cycle01, phaseIndex, eq }) => {
    eq.pullupRig.visible = true;
    const wave = Math.sin(cycle01 * Math.PI * 2);
    const pull = Math.abs(wave);
    const shiftX = wave * 0.28;
    const rise = pull * 0.42;
    return {
      pose: {
        pelvis: new THREE.Vector3(shiftX * 0.85, 1.16 + rise, -0.02),
        ribcage: new THREE.Vector3(shiftX, 1.6 + rise, -0.02),
        head: new THREE.Vector3(shiftX, 1.8 + rise, -0.02),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.54, 2.22, 0),
        handR: new THREE.Vector3(-0.54, 2.22, 0),
        footL: new THREE.Vector3(shiftX * 0.8 + 0.1, 0.42 + rise, -0.14),
        footR: new THREE.Vector3(shiftX * 0.8 - 0.1, 0.42 + rise, -0.14),
        elbowPoleL: new THREE.Vector3(0.7, -0.6, 0.35).normalize(),
        elbowPoleR: new THREE.Vector3(-0.7, -0.6, 0.35).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.1, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.1, 1).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 11. Scapular Pull-Up (Straight Arms, Pure Scapular Elevation -> Depression!)
  scapular_pull_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.pullupRig.visible = true;
    const depress = 1 - depth;
    const lift = depress * 0.09;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 1.12 + lift, -0.02),
        ribcage: new THREE.Vector3(0, 1.56 + lift, -0.02),
        head: new THREE.Vector3(0, 1.76 + lift, -0.02),
        torsoForward: new THREE.Vector3(0, 0.06 * depress, 1).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: 0.04 - depress * 0.068,
        shoulderLiftR: 0.04 - depress * 0.068,
        handL: new THREE.Vector3(0.28, 2.22, 0),
        handR: new THREE.Vector3(-0.28, 2.22, 0),
        footL: new THREE.Vector3(0.1, 0.34 + lift, -0.04),
        footR: new THREE.Vector3(-0.1, 0.34 + lift, -0.04),
        elbowPoleL: new THREE.Vector3(0.5, 0, -0.85).normalize(),
        elbowPoleR: new THREE.Vector3(-0.5, 0, -0.85).normalize(),
        kneePoleL: new THREE.Vector3(0.05, 0, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.05, 0, 1).normalize(),
      },
      phaseIndex,
      contraction01: depress,
      cycle01,
    };
  },

  // 12. Bar Dead Hang
  dead_hang: ({ cycle01, phaseIndex, eq }) => {
    eq.pullupRig.visible = true;
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.015;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 1.11 + breathe, -0.01),
        ribcage: new THREE.Vector3(0, 1.55 + breathe, -0.01),
        head: new THREE.Vector3(0, 1.75 + breathe, -0.01),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: 0.042,
        shoulderLiftR: 0.042,
        handL: new THREE.Vector3(0.27, 2.22, 0),
        handR: new THREE.Vector3(-0.27, 2.22, 0),
        footL: new THREE.Vector3(0.1, 0.32 + breathe, -0.02),
        footR: new THREE.Vector3(-0.1, 0.32 + breathe, -0.02),
        elbowPoleL: new THREE.Vector3(0.4, 0, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, 0, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0.05, 0, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.05, 0, 1).normalize(),
      },
      phaseIndex,
      contraction01: 0.55 + breathe * 12,
      cycle01,
    };
  },

  // 13. Bar Muscle-Up (High Pull -> Transition Over Bar -> Straight-Bar Dip!)
  bar_muscle_up: ({ cycle01, eq }) => {
    eq.pullupRig.visible = true;
    const t = ((cycle01 % 1) + 1) % 1;
    let rise: number;
    let zShift: number;
    let lean: number;
    let phaseIndex: 0 | 1 | 2 | 3;
    if (t < 0.32) {
      const p = t / 0.32;
      rise = p * 0.65;
      zShift = -0.14 * Math.sin(p * Math.PI);
      lean = 0.08 * p;
      phaseIndex = 0;
    } else if (t < 0.5) {
      const p = (t - 0.32) / 0.18;
      rise = 0.65 + p * 0.32;
      zShift = -0.04 + p * 0.06;
      lean = 0.38 * Math.sin(p * Math.PI);
      phaseIndex = 1;
    } else if (t < 0.72) {
      const p = (t - 0.5) / 0.22;
      rise = 0.97 + p * 0.26;
      zShift = 0.02 - p * 0.04;
      lean = 0.18 * (1 - p);
      phaseIndex = 2;
    } else {
      const p = (t - 0.72) / 0.28;
      rise = 1.23 * (1 - p);
      zShift = -0.02;
      lean = 0;
      phaseIndex = 3;
    }
    const pelvisY = 1.14 + rise;
    const pelvis = new THREE.Vector3(0, pelvisY, zShift);
    const ribcage = new THREE.Vector3(
      0,
      pelvisY + 0.44 * Math.cos(lean),
      zShift + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(
      0,
      pelvisY + 0.64 * Math.cos(lean),
      zShift + 0.64 * Math.sin(lean),
    );
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.3, 2.22, 0),
        handR: new THREE.Vector3(-0.3, 2.22, 0),
        footL: new THREE.Vector3(0.1, pelvisY - 0.78, zShift + (t < 0.32 ? 0.16 : -0.08)),
        footR: new THREE.Vector3(-0.1, pelvisY - 0.78, zShift + (t < 0.32 ? 0.16 : -0.08)),
        elbowPoleL: new THREE.Vector3(0.45, t > 0.35 && t < 0.75 ? 0.45 : -0.65, -0.6).normalize(),
        elbowPoleR: new THREE.Vector3(-0.45, t > 0.35 && t < 0.75 ? 0.45 : -0.65, -0.6).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.1, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.1, 1).normalize(),
      },
      phaseIndex,
      contraction01: Math.min(1, rise / 1.1),
      cycle01,
    };
  },

  // 14. Inverted Bodyweight Row (Suspended Under Low Smith Rack Bar)
  inverted_row: ({ depth, phaseIndex, cycle01, eq }) => {
    const smith = eq.use('smithRack');
    smith.bar.position.set(0, 0.96, 0.04);
    const pull = 1 - depth;
    const pivotZ = 0.86;
    const ang = 0.24 + pull * 0.28;
    const pelvis = new THREE.Vector3(0, 0.06 + Math.sin(ang) * 0.78, pivotZ - Math.cos(ang) * 0.78);
    const ribcage = new THREE.Vector3(
      0,
      0.06 + Math.sin(ang) * 1.22,
      pivotZ - Math.cos(ang) * 1.22,
    );
    const head = new THREE.Vector3(0, 0.06 + Math.sin(ang) * 1.44, pivotZ - Math.cos(ang) * 1.44);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, Math.cos(ang), Math.sin(ang)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.32, 0.96, 0.04),
        handR: new THREE.Vector3(-0.32, 0.96, 0.04),
        footL: new THREE.Vector3(0.13, 0.04, pivotZ),
        footR: new THREE.Vector3(-0.13, 0.04, pivotZ),
        elbowPoleL: new THREE.Vector3(0.55, -0.65, 0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.55, -0.65, 0.45).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
        footForwardL: new THREE.Vector3(0, 0.9, 0.44).normalize(),
        footForwardR: new THREE.Vector3(0, 0.9, 0.44).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 15. Gymnastic Ring Row
  ring_row: ({ depth, phaseIndex, cycle01, eq }) => {
    const rings = eq.use('gymRings');
    const pull = 1 - depth;
    const pivotZ = 0.74;
    const ang = 0.44 + pull * 0.34;
    const pelvis = new THREE.Vector3(0, 0.06 + Math.sin(ang) * 0.78, pivotZ - Math.cos(ang) * 0.78);
    const ribcage = new THREE.Vector3(
      0,
      0.06 + Math.sin(ang) * 1.22,
      pivotZ - Math.cos(ang) * 1.22,
    );
    const head = new THREE.Vector3(0, 0.06 + Math.sin(ang) * 1.44, pivotZ - Math.cos(ang) * 1.44);
    const handL = new THREE.Vector3(0.24 + pull * 0.06, 1.04 - pull * 0.04, 0.04 - pull * 0.1);
    const handR = new THREE.Vector3(-0.24 - pull * 0.06, 1.04 - pull * 0.04, 0.04 - pull * 0.1);
    positionRingsAt(rings, handL, handR, pull * 0.45, -pull * 0.45);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, Math.cos(ang), Math.sin(ang)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(0.14, 0.04, pivotZ),
        footR: new THREE.Vector3(-0.14, 0.04, pivotZ),
        elbowPoleL: new THREE.Vector3(0.45, -0.6, 0.65).normalize(),
        elbowPoleR: new THREE.Vector3(-0.45, -0.6, 0.65).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
        footForwardL: new THREE.Vector3(0, 0.9, 0.44).normalize(),
        footForwardR: new THREE.Vector3(0, 0.9, 0.44).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 16. Pendlay Row (Strict Parallel Torso + Dead-Stop Floor Plates!)
  pendlay_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pull = 1 - depth;
    const pose = makeStandingBase(0.78, 1.46, 0.2);
    pose.pelvis.z = -0.24;
    pose.ribcage.set(0, 0.84, 0.2);
    pose.head.set(0, 0.88, 0.4);
    pose.torsoForward.set(0, -0.98, 0.18).normalize();
    pose.headForward = new THREE.Vector3(0, -0.78, 0.62).normalize();
    const barY = 0.21 + pull * 0.56;
    const barZ = 0.2;
    pose.handL.set(0.32, barY, barZ);
    pose.handR.set(-0.32, barY, barZ);
    pose.elbowPoleL.set(0.35, 0.85, -0.35).normalize();
    pose.elbowPoleR.set(-0.35, 0.85, -0.35).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 17. Underhand Yates Row (30° Upright Torso + Supinated Grip)
  yates_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pull = 1 - depth;
    const pose = makeStandingBase(0.86, 0.52, 0.17);
    pose.pelvis.z = -0.1;
    pose.ribcage.set(0, 1.24, 0.12);
    pose.head.set(0, 1.42, 0.22);
    pose.torsoForward.set(0, -0.48, 0.88).normalize();
    pose.headForward = new THREE.Vector3(0, -0.25, 0.96).normalize();
    const barY = 0.64 + pull * 0.24;
    const barZ = 0.2 - pull * 0.12;
    pose.handL.set(0.28, barY, barZ);
    pose.handR.set(-0.28, barY, barZ);
    pose.handRollL = Math.PI;
    pose.handRollR = -Math.PI;
    pose.elbowPoleL.set(0.2, 0.35, -0.9).normalize();
    pose.elbowPoleR.set(-0.2, 0.35, -0.9).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 18. Landmine T-Bar Row
  t_bar_row: ({ depth, phaseIndex, cycle01, eq }) => {
    const lm = eq.use('landmine');
    const pull = 1 - depth;
    const pose = makeStandingBase(0.82, 0.92, 0.22);
    pose.pelvis.z = -0.1;
    pose.ribcage.set(0, 1.08, 0.24);
    pose.head.set(0, 1.22, 0.4);
    pose.torsoForward.set(0, -0.72, 0.69).normalize();
    pose.headForward = new THREE.Vector3(0, -0.42, 0.91).normalize();
    const tip = new THREE.Vector3(0, 0.48 + pull * 0.44, 0.38 - pull * 0.14);
    pose.handL.set(0.11, tip.y, tip.z);
    pose.handR.set(-0.11, tip.y, tip.z);
    pose.elbowPoleL.set(0.38, 0.68, -0.62).normalize();
    pose.elbowPoleR.set(-0.38, 0.68, -0.62).normalize();
    positionLandmineTo(lm, tip);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 19. Meadows Row (Perpendicular Single-Arm Landmine Row)
  meadows_row: ({ depth, phaseIndex, cycle01, eq }) => {
    const lm = eq.use('landmine');
    lm.root.rotation.y = Math.PI / 2;
    lm.root.position.set(0, 0, 0.15);
    const pull = 1 - depth;
    const pose = makeStandingBase(0.8, 0.95, 0.2);
    pose.pelvis.z = -0.14;
    pose.ribcage.set(0, 1.04, 0.22);
    pose.head.set(0, 1.18, 0.38);
    pose.footL.set(0.2, 0, 0.26);
    pose.footR.set(-0.2, 0, -0.2);
    pose.torsoForward.set(0, -0.74, 0.67).normalize();
    pose.headForward = new THREE.Vector3(0, -0.45, 0.89).normalize();
    // Left forearm braced on front thigh, right hand rows landmine sleeve high!
    pose.handL.set(0.18, 0.56, 0.26);
    pose.handPostureL = 'flat';
    const handR = new THREE.Vector3(-0.26, 0.42 + pull * 0.44, 0.26 - pull * 0.14);
    pose.handR.copy(handR);
    pose.elbowPoleR.set(-0.45, 0.78, -0.42).normalize();
    // Convert world tip into rotated landmine local frame
    const localTip = new THREE.Vector3(0.15 - handR.z, handR.y, handR.x);
    positionLandmineTo(lm, localTip);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 20. Chest-Supported Seal Row (Prone on Flat Bench)
  seal_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.position.set(0, 0.14, 0); // elevated seal-row bench
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pull = 1 - depth;
    const by = 0.64;
    const hy = 0.22 + pull * 0.38;
    const handL = new THREE.Vector3(0.28, hy, 0.18 - pull * 0.1);
    const handR = new THREE.Vector3(-0.28, hy, 0.18 - pull * 0.1);
    eq.dumbbellL.position.copy(handL);
    eq.dumbbellL.rotation.set(0, 0, 0);
    eq.dumbbellR.position.copy(handR);
    eq.dumbbellR.rotation.set(0, 0, 0);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, by, -0.2),
        ribcage: new THREE.Vector3(0, by + 0.03, 0.22),
        head: new THREE.Vector3(0, by + 0.06, 0.44),
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(0.14, by - 0.12, -0.96),
        footR: new THREE.Vector3(-0.14, by - 0.12, -0.96),
        elbowPoleL: new THREE.Vector3(0.55, 0.75, -0.35).normalize(),
        elbowPoleR: new THREE.Vector3(-0.55, 0.75, -0.35).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        headForward: new THREE.Vector3(0, -0.82, 0.57).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 21. Chest-Supported Incline DB Row
  chest_supported_db_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pull = 1 - depth;
    const hy = 0.46 + pull * 0.36;
    const hz = -0.24 + pull * 0.18;
    const handL = new THREE.Vector3(0.28, hy, hz);
    const handR = new THREE.Vector3(-0.28, hy, hz);
    eq.dumbbellL.position.copy(handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.58, 0.18),
        ribcage: new THREE.Vector3(0, 0.9, -0.14),
        head: new THREE.Vector3(0, 1.06, -0.3),
        torsoForward: new THREE.Vector3(0, -0.72, -0.69).normalize(),
        torsoRight: new THREE.Vector3(1, 0, 0),
        handL: handR,
        handR: handL,
        footL: new THREE.Vector3(-0.22, 0, 0.66),
        footR: new THREE.Vector3(0.22, 0, 0.66),
        elbowPoleL: new THREE.Vector3(-0.4, 0.7, 0.55).normalize(),
        elbowPoleR: new THREE.Vector3(0.4, 0.7, 0.55).normalize(),
        kneePoleL: new THREE.Vector3(0, -0.7, -0.7).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.7, -0.7).normalize(),
        headForward: new THREE.Vector3(0, -0.45, -0.89).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 22. Plate-Loaded Chest-Supported Machine Row
  chest_supported_machine_row: ({ depth, phaseIndex, cycle01, eq }) => {
    const mach = eq.use('seatedMachine');
    mach.backPad.visible = false;
    mach.chestPad.visible = true;
    const pull = 1 - depth;
    const pose = makeSeatedBase(0.54, 0.0, 0.1, 0.44, 0.22);
    const hz = 0.48 - pull * 0.34;
    const hx = 0.24 + pull * 0.1;
    pose.handL.set(hx, 0.94, hz);
    pose.handR.set(-hx, 0.94, hz);
    pose.elbowPoleL.set(0.55, -0.2, -0.8).normalize();
    pose.elbowPoleR.set(-0.55, -0.2, -0.8).normalize();
    mach.armL.position.copy(pose.handL);
    mach.armR.position.copy(pose.handR);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 23. Kettlebell Gorilla Row (Alternating Dual-KB Floor Row)
  gorilla_row: ({ cycle01, phaseIndex, eq }) => {
    eq.kettlebell.visible = true;
    const kbR = eq.use('kettlebellR');
    const wave = Math.sin(cycle01 * Math.PI * 2);
    const pullL = Math.max(0, wave);
    const pullR = Math.max(0, -wave);
    const pose = makeStandingBase(0.7, 1.15, 0.34);
    pose.pelvis.z = -0.2;
    pose.ribcage.set(0, 0.9, 0.2);
    pose.head.set(0, 1.0, 0.38);
    pose.torsoForward.set(0, -0.88, 0.46).normalize();
    pose.headForward = new THREE.Vector3(0, -0.6, 0.8).normalize();
    pose.handL.set(0.16, 0.24 + pullL * 0.48, 0.22 - pullL * 0.14);
    pose.handR.set(-0.16, 0.24 + pullR * 0.48, 0.22 - pullR * 0.14);
    pose.elbowPoleL.set(0.3, 0.8, -0.5).normalize();
    pose.elbowPoleR.set(-0.3, 0.8, -0.5).normalize();
    eq.kettlebell.position.set(pose.handL.x, pose.handL.y - 0.02, pose.handL.z);
    eq.kettlebell.rotation.set(0, 0, 0);
    kbR.root.position.set(pose.handR.x, pose.handR.y - 0.02, pose.handR.z);
    return { pose, phaseIndex, contraction01: Math.abs(wave), cycle01 };
  },

  // 24. Dumbbell Renegade Row (Plank Alternating DB Row)
  renegade_row: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const wave = Math.sin(cycle01 * Math.PI * 2);
    const pullL = Math.max(0, wave);
    const pullR = Math.max(0, -wave);
    const handL = new THREE.Vector3(0.24, 0.09 + pullL * 0.38, 0.44 - pullL * 0.18);
    const handR = new THREE.Vector3(-0.24, 0.09 + pullR * 0.38, 0.44 - pullR * 0.18);
    eq.dumbbellL.position.copy(handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.34, -0.02),
        ribcage: new THREE.Vector3(0, 0.49, 0.4),
        head: new THREE.Vector3(0, 0.56, 0.6),
        torsoForward: new THREE.Vector3(0, -0.94, 0.34).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(0.24, 0.03, -0.8),
        footR: new THREE.Vector3(-0.24, 0.03, -0.8),
        elbowPoleL: new THREE.Vector3(0.25, 0.78, -0.56).normalize(),
        elbowPoleR: new THREE.Vector3(-0.25, 0.78, -0.56).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        footForwardL: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        footForwardR: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        headForward: new THREE.Vector3(0, -0.88, 0.47).normalize(),
      },
      phaseIndex,
      contraction01: Math.abs(wave),
      cycle01,
    };
  },

  // 25. Close-Grip V-Bar Lat Pulldown
  close_grip_lat_pulldown: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableVGrip.visible = true;
    eq.latThighPad.visible = true;
    eq.flatBench.visible = true;
    const pull = 1 - depth;
    const lean = -0.12 - pull * 0.1;
    const pelvis = new THREE.Vector3(0, 0.5, 0.08);
    const ribcage = new THREE.Vector3(0, 0.94, 0.08 + Math.sin(lean) * 0.44);
    const head = new THREE.Vector3(0, 1.14, 0.08 + Math.sin(lean) * 0.64);
    const hy = 1.48 - pull * 0.46;
    const hz = 0.2 - pull * 0.04;
    const handL = new THREE.Vector3(0.095, hy, hz);
    const handR = new THREE.Vector3(-0.095, hy, hz);
    eq.cableVGrip.position.set(0, hy, hz);
    eq.cableVGrip.rotation.set(-Math.PI / 2, 0, 0);
    eq.cableStack.position.y = 0.54 + pull * 0.48;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 2.06, 0.76),
      new THREE.Vector3(0, 2.06, hz),
      new THREE.Vector3(0, hy + 0.12, hz),
    ]);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(0.18, 0, 0.48),
        footR: new THREE.Vector3(-0.18, 0, 0.48),
        elbowPoleL: new THREE.Vector3(0.25, -0.55, 0.78).normalize(),
        elbowPoleR: new THREE.Vector3(-0.25, -0.55, 0.78).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.3, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.3, 1).normalize(),
        headForward: new THREE.Vector3(0, 0.12, 0.99).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 26. Single-Arm Cable Lat Pulldown (Half-Kneeling Iliac Pull)
  single_arm_lat_pulldown: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.floorMat.visible = true;
    const pull = 1 - depth;
    const handR = new THREE.Vector3(-0.24, 1.44 - pull * 0.52, 0.28 - pull * 0.16);
    eq.cableStack.position.y = 0.54 + pull * 0.44;
    positionCableStrands(eq.cableStrands, [new THREE.Vector3(0, 2.06, 0.76), handR.clone()]);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.48, -0.04),
        ribcage: new THREE.Vector3(0, 0.92, -0.02),
        head: new THREE.Vector3(0, 1.12, -0.02),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.26, 0.56, 0.22),
        handR,
        handPostureL: 'neutral',
        footL: new THREE.Vector3(0.18, 0, 0.34),
        footR: new THREE.Vector3(-0.14, 0.04, -0.46),
        elbowPoleL: new THREE.Vector3(0.4, -0.4, -0.8).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, -0.78, -0.5).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.35, 0.93).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.9, 0.42).normalize(),
        headForward: new THREE.Vector3(0, 0.14, 0.99).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 27. Straight-Arm Cable Pulldown
  straight_arm_pulldown: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableHandle.visible = true;
    const pull = 1 - depth;
    const pose = makeStandingBase(0.86, 0.36, 0.18);
    pose.pelvis.z = -0.22;
    pose.ribcage.set(0, 1.24, -0.06);
    pose.head.set(0, 1.42, 0.04);
    pose.torsoForward.set(0, -0.35, 0.93).normalize();
    const ang = 0.25 - pull * 1.45; // high arc down to thighs!
    const reach = 0.52;
    const hy = 1.2 + Math.sin(ang) * reach;
    const hz = -0.04 + Math.cos(ang) * reach;
    pose.handL.set(0.28, hy, hz);
    pose.handR.set(-0.28, hy, hz);
    pose.elbowPoleL.set(0.3, -0.5, -0.8).normalize();
    pose.elbowPoleR.set(-0.3, -0.5, -0.8).normalize();
    positionBarBetween(eq.cableHandle, pose.handR, pose.handL);
    eq.cableStack.position.y = 0.54 + pull * 0.44;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 2.06, 0.76),
      new THREE.Vector3(0, hy + 0.02, hz),
    ]);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 28. Wide-Grip Seated Cable Row (Elbows Flared High to Upper Chest)
  wide_grip_cable_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableHandle.visible = true;
    eq.cableFootPlate.visible = true;
    eq.flatBench.visible = true;
    const pull = 1 - depth;
    const lean = 0.1 - pull * 0.16;
    const pelvis = new THREE.Vector3(0, 0.49, -0.16);
    const ribcage = new THREE.Vector3(
      0,
      0.49 + 0.44 * Math.cos(lean),
      -0.16 + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(0, 0.49 + 0.64 * Math.cos(lean), -0.16 + 0.64 * Math.sin(lean));
    const hz = 0.46 - pull * 0.42;
    const hy = 0.88;
    const handL = new THREE.Vector3(0.32, hy, hz);
    const handR = new THREE.Vector3(-0.32, hy, hz);
    positionBarBetween(eq.cableHandle, handR, handL);
    eq.cableStack.position.y = 0.54 + pull * 0.42;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 0.72, 0.98),
      new THREE.Vector3(0, hy, hz + 0.02),
    ]);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(0.155, 0.21, 0.57),
        footR: new THREE.Vector3(-0.155, 0.21, 0.57),
        elbowPoleL: new THREE.Vector3(0.85, 0.1, -0.52).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.1, -0.52).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.8, 0.6).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.8, 0.6).normalize(),
        footForwardL: new THREE.Vector3(0, 0.91, 0.42).normalize(),
        footForwardR: new THREE.Vector3(0, 0.91, 0.42).normalize(),
        headForward: new THREE.Vector3(0, 0, 1),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 29. Single-Arm Rotational Standing Cable Row
  single_arm_standing_cable_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    const pull = 1 - depth;
    const yaw = 0.22 - pull * 0.48;
    const pose = makeStandingBase(0.86, 0.08, 0.2);
    pose.footL.z = 0.26;
    pose.footR.z = -0.22;
    pose.pelvisForward = new THREE.Vector3(0, 0, 1);
    pose.pelvisRight = new THREE.Vector3(-1, 0, 0);
    pose.torsoForward.set(Math.sin(yaw), 0, Math.cos(yaw)).normalize();
    pose.torsoRight.set(-Math.cos(yaw), 0, Math.sin(yaw)).normalize();
    pose.handR.set(-0.18 - pull * 0.12, 1.06, 0.56 - pull * 0.5);
    pose.handL.set(0.28, 0.96, 0.12);
    pose.handPostureL = 'neutral';
    pose.elbowPoleR.set(-0.35, -0.15, -0.92).normalize();
    eq.cableStack.position.y = 0.54 + pull * 0.36;
    positionCableStrands(eq.cableStrands, [new THREE.Vector3(0, 1.08, 0.98), pose.handR.clone()]);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 30. Rack Pull (Knee-Height Power Rack Partial Deadlift)
  rack_pull: ({ depth, phaseIndex, cycle01, eq }) => {
    const smith = eq.use('smithRack');
    const barY = 0.78 - depth * 0.24; // stops cleanly at safety blocks y = 0.54!
    smith.bar.position.set(0, barY, 0.04);
    const pelvisY = 0.88 - depth * 0.14;
    const pelvisZ = -0.12 - depth * 0.16;
    const lean = 0.04 + depth * 0.62;
    const pose = makeStandingBase(pelvisY, lean, 0.17);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.z = -0.1;
    pose.footR.z = -0.1;
    pose.handL.set(0.28, barY, 0.04);
    pose.handR.set(-0.28, barY, 0.04);
    return { pose, phaseIndex, contraction01: 1 - depth, cycle01 };
  },

  // 31. Barbell Shrug (Visible Clavicular/Trapezius Elevation!)
  barbell_shrug: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const shrug = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.17);
    pose.shoulderLiftL = -0.015 + shrug * 0.068;
    pose.shoulderLiftR = -0.015 + shrug * 0.068;
    const barY = 0.72 + shrug * 0.072;
    pose.handL.set(0.27, barY, 0.13);
    pose.handR.set(-0.27, barY, 0.13);
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: shrug, cycle01 };
  },

  // 32. Dumbbell Shrug
  dumbbell_shrug: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const shrug = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.16);
    pose.shoulderLiftL = -0.015 + shrug * 0.068;
    pose.shoulderLiftR = -0.015 + shrug * 0.068;
    const y = 0.72 + shrug * 0.072;
    pose.handL.set(0.27, y, 0.02);
    pose.handR.set(-0.27, y, 0.02);
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: shrug, cycle01 };
  },

  // 33. 45° Back Extension (Roman Chair)
  back_extension: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('romanChair');
    const ext = 1 - depth;
    // Pelvis braced on 45° pad at (0, 0.78, 0.14); legs angled down-back to ankles at (0, 0.24, -0.44)
    const pelvis = new THREE.Vector3(0, 0.78, 0.12);
    // Hinge angle from 0.78 rad (aligned 45° neutral) down to 2.05 rad (folded forward)
    const torsoAng = 0.72 + depth * 1.24;
    const ribcage = new THREE.Vector3(
      0,
      pelvis.y + 0.44 * Math.cos(torsoAng),
      pelvis.z + 0.44 * Math.sin(torsoAng),
    );
    const head = new THREE.Vector3(
      0,
      pelvis.y + 0.64 * Math.cos(torsoAng),
      pelvis.z + 0.64 * Math.sin(torsoAng),
    );
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(torsoAng), Math.cos(torsoAng)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.14, ribcage.y - 0.06, ribcage.z + 0.14),
        handR: new THREE.Vector3(-0.14, ribcage.y - 0.06, ribcage.z + 0.14),
        footL: new THREE.Vector3(0.13, 0.22, -0.44),
        footR: new THREE.Vector3(-0.13, 0.22, -0.44),
        elbowPoleL: new THREE.Vector3(0.6, -0.6, 0.4).normalize(),
        elbowPoleR: new THREE.Vector3(-0.6, -0.6, 0.4).normalize(),
        kneePoleL: new THREE.Vector3(0, -0.7, 0.7).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.7, 0.7).normalize(),
        footForwardL: new THREE.Vector3(0, -0.7, -0.7).normalize(),
        footForwardR: new THREE.Vector3(0, -0.7, -0.7).normalize(),
        handPostureL: 'neutral',
        handPostureR: 'neutral',
      },
      phaseIndex,
      contraction01: ext,
      cycle01,
    };
  },

  // 34. Prone Superman Hold / Extension (Multi-Segment Spinal Arch!)
  superman_hold: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const arch = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.14, -0.06);
    const spineMid = new THREE.Vector3(0, 0.15 + arch * 0.04, 0.14);
    const ribcage = new THREE.Vector3(0, 0.17 + arch * 0.18, 0.36);
    const head = new THREE.Vector3(0, 0.19 + arch * 0.26, 0.56);
    return {
      pose: {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.96, 0.28 + arch * 0.3).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, 0.12 + arch * 0.32, 0.84),
        handR: new THREE.Vector3(-0.24, 0.12 + arch * 0.32, 0.84),
        footL: new THREE.Vector3(0.14, 0.08 + arch * 0.24, -0.84),
        footR: new THREE.Vector3(-0.14, 0.08 + arch * 0.24, -0.84),
        elbowPoleL: new THREE.Vector3(0.55, 0.35, -0.7).normalize(),
        elbowPoleR: new THREE.Vector3(-0.55, 0.35, -0.7).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        headForward: new THREE.Vector3(0, -0.85, 0.52).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: arch,
      cycle01,
    };
  },
};
