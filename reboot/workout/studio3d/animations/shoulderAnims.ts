import * as THREE from 'three';
import {
  makeSeatedBase,
  makeStandingBase,
  positionBarBetween,
  positionCableRope,
  positionCableStrands,
  positionCrossoverCables,
  positionLandmineTo,
  toTowerLocal,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';

export const SHOULDER_ANIMS: Record<string, ExerciseEvaluator> = {
  // 1. Standing Overhead Barbell Press
  overhead_barbell_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pose = makeStandingBase(0.88, 0, 0.17);
    const press = 1 - depth;
    pose.handL.set(0.3, 1.38 + press * 0.46, 0.14 - press * 0.1);
    pose.handR.set(-0.3, 1.38 + press * 0.46, 0.14 - press * 0.1);
    pose.elbowPoleL.set(0.42, -0.72, 0.55).normalize();
    pose.elbowPoleR.set(-0.42, -0.72, 0.55).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 2. Standing Dumbbell Shoulder Press
  dumbbell_shoulder_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeStandingBase(0.88, 0, 0.17);
    const press = 1 - depth;
    const hx = 0.28 - press * 0.08;
    const hy = 1.38 + press * 0.46;
    const hz = 0.14 - press * 0.1;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL.set(0.42, -0.72, 0.55).normalize();
    pose.elbowPoleR.set(-0.42, -0.72, 0.55).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, -0.25, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, 0.25, 0);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 3. Standing Dumbbell Lateral Raise
  lateral_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeStandingBase(0.88, 0.04, 0.16);
    const lift = 1 - depth;
    const ang = 0.12 + lift * 1.38;
    const reach = 0.52;
    pose.handL.set(0.2 + Math.sin(ang) * reach, 1.32 - Math.cos(ang) * reach, 0.08 + lift * 0.08);
    pose.handR.set(-0.2 - Math.sin(ang) * reach, 1.32 - Math.cos(ang) * reach, 0.08 + lift * 0.08);
    pose.elbowPoleL.set(0.2, 0.35, -0.9).normalize();
    pose.elbowPoleR.set(-0.2, 0.35, -0.9).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 4. Cable Face Pull
  face_pull: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    const pose = makeStandingBase(0.86, -0.06, 0.18);
    pose.footR.z = -0.16;
    const pull = 1 - depth;
    const hz = 0.54 - pull * 0.36;
    const hx = 0.08 + pull * 0.24;
    const hy = 1.42 + pull * 0.08;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL.set(0.85, 0.14, -0.5).normalize();
    pose.elbowPoleR.set(-0.85, 0.14, -0.5).normalize();
    pose.headForward = new THREE.Vector3(0, 0.04, 1).normalize();
    const swivel = new THREE.Vector3(0, 1.44 + pull * 0.02, hz + 0.14 + (1 - pull) * 0.08);
    positionCableRope(eq, swivel, pose.handL, pose.handR);
    eq.cableStack.position.y = 0.54 + pull * 0.38;
    positionCableStrands(eq.cableStrands, [new THREE.Vector3(0, 1.46, 0.98), swivel]);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 5. Seated Barbell Overhead Press
  seated_barbell_overhead_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.barbell.visible = true;
    const press = 1 - depth;
    const pose = makeSeatedBase(0.5, 0.12, -0.14, 0.56, 0.22);
    const hy = 1.04 + press * 0.46;
    const hz = 0.16 - press * 0.14;
    pose.handL.set(0.32, hy, hz);
    pose.handR.set(-0.32, hy, hz);
    pose.elbowPoleL.set(0.45, -0.7, 0.55).normalize();
    pose.elbowPoleR.set(-0.45, -0.7, 0.55).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 6. Seated Dumbbell Shoulder Press
  seated_dumbbell_shoulder_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const press = 1 - depth;
    const pose = makeSeatedBase(0.5, 0.12, -0.14, 0.56, 0.22);
    const hx = 0.3 - press * 0.1;
    const hy = 1.04 + press * 0.45;
    const hz = 0.14 - press * 0.12;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL.set(0.55, -0.7, 0.45).normalize();
    pose.elbowPoleR.set(-0.55, -0.7, 0.45).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, -0.25, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, 0.25, 0);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 7. Arnold Press (180° Rotational Press from Palms-In Front Rack to Overhead!)
  arnold_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const press = 1 - depth;
    const pose = makeSeatedBase(0.5, 0.12, -0.12, 0.56, 0.22);
    // Start close in front of face -> open wide -> converge overhead!
    const arcX = 0.12 + Math.sin(press * Math.PI) * 0.22 + press * 0.08;
    const hy = 1.06 + press * 0.44;
    const hz = 0.24 - press * 0.2;
    pose.handL.set(arcX, hy, hz);
    pose.handR.set(-arcX, hy, hz);
    pose.handRollL = (1 - press) * Math.PI;
    pose.handRollR = -(1 - press) * Math.PI;
    pose.elbowPoleL.set(0.2 + press * 0.55, -0.7, 0.65 - press * 0.4).normalize();
    pose.elbowPoleR.set(-0.2 - press * 0.55, -0.7, 0.65 - press * 0.4).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, (1 - press) * 1.4, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, -(1 - press) * 1.4, 0);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 8. Barbell Push Press (Athletic Quarter-Squat Dip + Explosive Drive!)
  push_press: ({ cycle01, eq }) => {
    eq.barbell.visible = true;
    const t = ((cycle01 % 1) + 1) % 1;
    let dip = 0;
    let press = 0;
    let phaseIndex: 0 | 1 | 2 | 3;
    if (t < 0.22) {
      const p = t / 0.22;
      dip = Math.sin(p * Math.PI * 0.5);
      phaseIndex = 0;
    } else if (t < 0.45) {
      const p = (t - 0.22) / 0.23;
      dip = 1 - p;
      press = p * p;
      phaseIndex = 1;
    } else if (t < 0.72) {
      press = 1;
      phaseIndex = 2;
    } else {
      const p = (t - 0.72) / 0.28;
      press = 1 - p * p * (3 - 2 * p);
      phaseIndex = 3;
    }
    const pose = makeStandingBase(0.88 - dip * 0.14, 0.03 * dip, 0.18);
    const barY = pose.ribcage.y + 0.06 + press * 0.48;
    const barZ = 0.14 - press * 0.1;
    pose.handL.set(0.3, barY, barZ);
    pose.handR.set(-0.3, barY, barZ);
    pose.elbowPoleL.set(0.35, -0.7, 0.62).normalize();
    pose.elbowPoleR.set(-0.35, -0.7, 0.62).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 9. Seated Floor Z-Press (Strict Straight-Leg Floor Press)
  z_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    eq.barbell.visible = true;
    const press = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.12, -0.14);
    const ribcage = new THREE.Vector3(0, 0.56, -0.14);
    const head = new THREE.Vector3(0, 0.76, -0.14);
    const barY = 0.62 + press * 0.46;
    const barZ = 0.02 - press * 0.12;
    const handL = new THREE.Vector3(0.3, barY, barZ);
    const handR = new THREE.Vector3(-0.3, barY, barZ);
    positionBarBetween(eq.barbell, handR, handL);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(0.36, 0.05, 0.64),
        footR: new THREE.Vector3(-0.36, 0.05, 0.64),
        elbowPoleL: new THREE.Vector3(0.4, -0.7, 0.58).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, -0.7, 0.58).normalize(),
        kneePoleL: new THREE.Vector3(0.2, 1, 0).normalize(),
        kneePoleR: new THREE.Vector3(-0.2, 1, 0).normalize(),
        footForwardL: new THREE.Vector3(0.2, 0.95, 0.2).normalize(),
        footForwardR: new THREE.Vector3(-0.2, 0.95, 0.2).normalize(),
      },
      phaseIndex,
      contraction01: press,
      cycle01,
    };
  },

  // 10. Machine Shoulder Press
  machine_shoulder_press: ({ depth, phaseIndex, cycle01, eq }) => {
    const mach = eq.use('seatedMachine');
    mach.backPad.visible = true;
    mach.chestPad.visible = false;
    const press = 1 - depth;
    const pose = makeSeatedBase(0.54, -0.02, -0.08, 0.46, 0.2);
    const hx = 0.32 - press * 0.12;
    const hy = 1.04 + press * 0.44;
    const hz = 0.04;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL.set(0.65, -0.7, 0.25).normalize();
    pose.elbowPoleR.set(-0.65, -0.7, 0.25).normalize();
    mach.armL.position.copy(pose.handL);
    mach.armR.position.copy(pose.handR);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 11. Half-Kneeling Landmine Press
  half_kneeling_landmine_press: ({ depth, phaseIndex, cycle01, eq }) => {
    const lm = eq.use('landmine');
    lm.root.rotation.y = Math.PI;
    lm.root.position.set(0, 0, 0.3);
    eq.floorMat.visible = true;
    const press = 1 - depth;
    const handR = new THREE.Vector3(-0.18 + press * 0.08, 0.96 + press * 0.44, 0.14 + press * 0.26);
    const localTip = new THREE.Vector3(-handR.x, handR.y, 0.3 - handR.z);
    positionLandmineTo(lm, localTip);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.48, -0.06),
        ribcage: new THREE.Vector3(0, 0.92, -0.06),
        head: new THREE.Vector3(0, 1.12, -0.06),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.26, 0.62, 0.18),
        handR,
        handPostureL: 'neutral',
        footL: new THREE.Vector3(0.18, 0, 0.36),
        footR: new THREE.Vector3(-0.14, 0.04, -0.46),
        elbowPoleL: new THREE.Vector3(0.3, -0.5, -0.8).normalize(),
        elbowPoleR: new THREE.Vector3(-0.45, -0.7, 0.5).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.35, 0.93).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.9, 0.42).normalize(),
      },
      phaseIndex,
      contraction01: press,
      cycle01,
    };
  },

  // 12. Single-Arm Kettlebell Overhead Press
  kettlebell_overhead_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.kettlebell.visible = true;
    const press = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.18);
    pose.handR.set(
      -0.22 - Math.sin(press * Math.PI) * 0.1,
      1.34 + press * 0.52,
      0.16 - press * 0.12,
    );
    pose.handL.set(0.34, 1.0, 0.06);
    pose.handPostureL = 'fist';
    pose.elbowPoleR.set(-0.35 - press * 0.3, -0.7, 0.6 - press * 0.4).normalize();
    eq.kettlebell.position.set(pose.handR.x - 0.04, pose.handR.y - 0.02, pose.handR.z - 0.04);
    eq.kettlebell.rotation.set(0, 0, 0.25);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 13. Bottoms-Up Kettlebell Press (Inverted Bell Balanced Above Wrist!)
  bottoms_up_kb_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.kettlebell.visible = true;
    const press = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.18);
    pose.handR.set(-0.24, 1.38 + press * 0.44, 0.16 - press * 0.08);
    pose.handL.set(0.32, 0.98, 0.08);
    pose.handPostureL = 'fist';
    pose.elbowPoleR.set(-0.28, -0.78, 0.55).normalize();
    // Flip kettlebell 180° upside down sitting cleanly on top of gripping fist!
    eq.kettlebell.position.set(pose.handR.x, pose.handR.y + 0.04, pose.handR.z);
    eq.kettlebell.rotation.set(Math.PI, 0, 0);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 14. Pike Push-Up
  pike_push_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const pelvis = new THREE.Vector3(0, 0.8 - depth * 0.12, -0.1 + depth * 0.08);
    const ribcage = new THREE.Vector3(0, 0.5 - depth * 0.18, 0.22 + depth * 0.1);
    const head = new THREE.Vector3(0, 0.34 - depth * 0.2, 0.36 + depth * 0.12);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.72, -0.69).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, 0.03, 0.34),
        handR: new THREE.Vector3(-0.24, 0.03, 0.34),
        footL: new THREE.Vector3(0.16, 0.03, -0.56),
        footR: new THREE.Vector3(-0.16, 0.03, -0.56),
        elbowPoleL: new THREE.Vector3(0.55, 0.35, -0.75).normalize(),
        elbowPoleR: new THREE.Vector3(-0.55, 0.35, -0.75).normalize(),
        kneePoleL: new THREE.Vector3(0, 0.2, 0.98).normalize(),
        kneePoleR: new THREE.Vector3(0, 0.2, 0.98).normalize(),
        footForwardL: new THREE.Vector3(0, -0.5, 0.86).normalize(),
        footForwardR: new THREE.Vector3(0, -0.5, 0.86).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 15. Wall Handstand Push-Up (Inverted Against Studio Wall!)
  handstand_push_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('studioWall');
    eq.floorMat.visible = true;
    const drop = depth * 0.32;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 1.06 - drop, -0.22),
        ribcage: new THREE.Vector3(0, 0.62 - drop, -0.18),
        head: new THREE.Vector3(0, 0.42 - drop, -0.16),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(1, 0, 0), // inverted facing +Z -> right arm is at +X!
        handL: new THREE.Vector3(-0.28, 0.03, -0.14),
        handR: new THREE.Vector3(0.28, 0.03, -0.14),
        footL: new THREE.Vector3(-0.12, 1.88 - drop, -0.34),
        footR: new THREE.Vector3(0.12, 1.88 - drop, -0.34),
        elbowPoleL: new THREE.Vector3(-0.6, 0.3, -0.7).normalize(),
        elbowPoleR: new THREE.Vector3(0.6, 0.3, -0.7).normalize(),
        kneePoleL: new THREE.Vector3(0, 0, 1),
        kneePoleR: new THREE.Vector3(0, 0, 1),
        footForwardL: new THREE.Vector3(0, 0.4, 0.9).normalize(),
        footForwardR: new THREE.Vector3(0, 0.4, 0.9).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 16. Behind-the-Back Cable Lateral Raise
  cable_lateral_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = Math.PI / 2;
    const lift = 1 - depth;
    const pose = makeStandingBase(0.88, 0.03, 0.16);
    const ang = -0.16 + lift * 1.62;
    const reach = 0.52;
    pose.handR.set(-0.2 - Math.sin(ang) * reach, 1.32 - Math.cos(ang) * reach, 0.04 + lift * 0.08);
    pose.handL.set(0.24, 0.88, 0.04);
    pose.handPostureL = 'neutral';
    pose.elbowPoleR.set(-0.2, 0.35, -0.9).normalize();
    eq.cableStack.position.y = 0.54 + lift * 0.34;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 0.2, 0.98),
      toTowerLocal(eq, pose.handR),
    ]);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 17. Leaning Single-Arm Lateral Raise (Holding Rack Upright at 20° Angle!)
  leaning_db_lateral_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    const rack = eq.use('smithRack');
    rack.bar.visible = false;
    eq.dumbbellR.visible = true;
    const lift = 1 - depth;
    // Lean ~18° away from left upright (+0.66)
    const pelvis = new THREE.Vector3(0.32, 0.85, 0);
    const ribcage = new THREE.Vector3(0.16, 1.26, 0);
    const head = new THREE.Vector3(0.09, 1.45, 0);
    const ang = 0.12 + lift * 1.44;
    const reach = 0.52;
    const handR = new THREE.Vector3(
      -0.04 - Math.sin(ang) * reach,
      1.28 - Math.cos(ang) * reach,
      0.08,
    );
    eq.dumbbellR.position.copy(handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-0.95, -0.32, 0).normalize(),
        handL: new THREE.Vector3(0.62, 1.18, 0.04),
        handR,
        footL: new THREE.Vector3(0.54, 0, 0.02),
        footR: new THREE.Vector3(0.42, 0, 0.02),
        elbowPoleL: new THREE.Vector3(0.2, -0.5, -0.8).normalize(),
        elbowPoleR: new THREE.Vector3(-0.2, 0.35, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0, 0.1, 1),
        kneePoleR: new THREE.Vector3(0, 0.1, 1),
      },
      phaseIndex,
      contraction01: lift,
      cycle01,
    };
  },

  // 18. Seated Dumbbell Lateral Raise
  seated_db_lateral_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const lift = 1 - depth;
    const pose = makeSeatedBase(0.5, 0.1, 0.05, 0.54, 0.18);
    const ang = 0.15 + lift * 1.36;
    const reach = 0.52;
    pose.handL.set(0.2 + Math.sin(ang) * reach, 0.94 - Math.cos(ang) * reach, 0.18 + lift * 0.08);
    pose.handR.set(-0.2 - Math.sin(ang) * reach, 0.94 - Math.cos(ang) * reach, 0.18 + lift * 0.08);
    pose.elbowPoleL.set(0.2, 0.35, -0.9).normalize();
    pose.elbowPoleR.set(-0.2, 0.35, -0.9).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 19. Full-Arc Lu Raise (0° -> 180° Overhead!)
  lu_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const lift = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.17);
    const ang = 0.14 + lift * 2.75; // full 160°+ sweep up to overhead touch!
    const reach = 0.53;
    pose.handL.set(0.2 + Math.sin(ang) * reach, 1.32 - Math.cos(ang) * reach, 0.08);
    pose.handR.set(-0.2 - Math.sin(ang) * reach, 1.32 - Math.cos(ang) * reach, 0.08);
    pose.elbowPoleL.set(0.2, 0.25, -0.9).normalize();
    pose.elbowPoleR.set(-0.2, 0.25, -0.9).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, ang * 0.5);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, -ang * 0.5);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 20. Alternating Dumbbell Front Raise
  dumbbell_front_raise: ({ cycle01, phaseIndex, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const wave = Math.sin(cycle01 * Math.PI * 2);
    const lLift = Math.max(0, wave);
    const rLift = Math.max(0, -wave);
    const pose = makeStandingBase(0.88, 0, 0.16);
    const reach = 0.53;
    const aL = 0.12 + lLift * 1.48;
    const aR = 0.12 + rLift * 1.48;
    pose.handL.set(0.22, 1.32 - Math.cos(aL) * reach, Math.sin(aL) * reach);
    pose.handR.set(-0.22, 1.32 - Math.cos(aR) * reach, Math.sin(aR) * reach);
    pose.elbowPoleL.set(0.2, -0.4, -0.88).normalize();
    pose.elbowPoleR.set(-0.2, -0.4, -0.88).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, 0, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, 0, 0);
    return { pose, phaseIndex, contraction01: Math.abs(wave), cycle01 };
  },

  // 21. Weight Plate Front Raise
  plate_front_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    const plate = eq.use('weightPlate');
    const lift = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.17);
    const ang = 0.22 + lift * 1.38;
    const reach = 0.52;
    const hy = 1.32 - Math.cos(ang) * reach;
    const hz = Math.sin(ang) * reach;
    pose.handL.set(0.18, hy, hz);
    pose.handR.set(-0.18, hy, hz);
    pose.elbowPoleL.set(0.3, -0.5, -0.8).normalize();
    pose.elbowPoleR.set(-0.3, -0.5, -0.8).normalize();
    plate.root.position.set(0, hy, hz);
    plate.root.rotation.set(Math.PI / 2 - ang, 0, 0);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 22. Low-Cable Rope Front Raise
  cable_front_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = Math.PI;
    const lift = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.22);
    const ang = 0.14 + lift * 1.44;
    const reach = 0.52;
    const hy = 1.32 - Math.cos(ang) * reach;
    const hz = Math.sin(ang) * reach;
    pose.handL.set(0.11, hy, hz);
    pose.handR.set(-0.11, hy, hz);
    const swivelLocal = toTowerLocal(eq, new THREE.Vector3(0, hy - 0.08, hz - 0.1));
    positionCableRope(eq, swivelLocal, toTowerLocal(eq, pose.handL), toTowerLocal(eq, pose.handR));
    eq.cableStack.position.y = 0.54 + lift * 0.36;
    positionCableStrands(eq.cableStrands, [new THREE.Vector3(0, 0.2, 0.98), swivelLocal]);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 23. Bent-Over Dumbbell Rear Delt Fly
  bent_over_rear_delt_fly: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const lift = 1 - depth;
    const pose = makeStandingBase(0.82, 1.24, 0.18);
    pose.pelvis.z = -0.2;
    pose.ribcage.set(0, 0.96, 0.22);
    pose.head.set(0, 1.04, 0.42);
    pose.torsoForward.set(0, -0.94, 0.34).normalize();
    pose.headForward = new THREE.Vector3(0, -0.75, 0.66).normalize();
    const ang = 0.12 + lift * 1.4;
    const reach = 0.52;
    pose.handL.set(0.18 + Math.sin(ang) * reach, 0.94 - Math.cos(ang) * reach, 0.18);
    pose.handR.set(-0.18 - Math.sin(ang) * reach, 0.94 - Math.cos(ang) * reach, 0.18);
    pose.elbowPoleL.set(0.2, 0.55, -0.8).normalize();
    pose.elbowPoleR.set(-0.2, 0.55, -0.8).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 24. Reverse Pec Deck Fly (Facing Pad, Sweeping Arms Backward!)
  reverse_pec_deck: ({ depth, phaseIndex, cycle01, eq }) => {
    const pd = eq.use('pecDeck');
    const pull = 1 - depth;
    // Athlete sits facing -Z (chest pressed to backPad)
    const sweep = 0.22 + pull * 1.28;
    pd.armL.rotation.y = Math.PI - sweep;
    pd.armR.rotation.y = -Math.PI + sweep;
    const r = 0.44;
    const handR = new THREE.Vector3(0.26 + Math.sin(sweep) * r, 1.04, -0.02 - Math.cos(sweep) * r);
    const handL = new THREE.Vector3(-0.26 - Math.sin(sweep) * r, 1.04, -0.02 - Math.cos(sweep) * r);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.54, 0.18),
        ribcage: new THREE.Vector3(0, 0.98, 0.12),
        head: new THREE.Vector3(0, 1.18, 0.08),
        torsoForward: new THREE.Vector3(0, 0, -1),
        torsoRight: new THREE.Vector3(1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(-0.22, 0, -0.18),
        footR: new THREE.Vector3(0.22, 0, -0.18),
        elbowPoleL: new THREE.Vector3(-0.6, -0.2, 0.78).normalize(),
        elbowPoleR: new THREE.Vector3(0.6, -0.2, 0.78).normalize(),
        kneePoleL: new THREE.Vector3(-0.15, 0.35, -0.92).normalize(),
        kneePoleR: new THREE.Vector3(0.15, 0.35, -0.92).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 25. Cross-Cable Rear Delt Fly
  cable_rear_delt_fly: ({ depth, phaseIndex, cycle01, eq }) => {
    const cross = eq.use('cableCrossover');
    const pull = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.18);
    // Start crossed in front -> sweep wide & back!
    const hx = -0.12 + pull * 0.82;
    const hy = 1.3 - pull * 0.08;
    const hz = 0.44 - pull * 0.42;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL.set(0.35, -0.1, -0.9).normalize();
    pose.elbowPoleR.set(-0.35, -0.1, -0.9).normalize();
    // Crossed routing: left pulley connects to right hand & vice versa!
    positionCrossoverCables(cross, 1.42, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 26. Wide-Grip Barbell Upright Row
  barbell_upright_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pull = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.17);
    const barY = 0.76 + pull * 0.48;
    pose.handL.set(0.26, barY, 0.16);
    pose.handR.set(-0.26, barY, 0.16);
    pose.elbowPoleL.set(0.82, 0.56, -0.1).normalize();
    pose.elbowPoleR.set(-0.82, 0.56, -0.1).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 27. Dumbbell Cuban Press (3-Phase Upright Row -> External Rotation -> Overhead Press!)
  cuban_press: ({ cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const t = ((cycle01 % 1) + 1) % 1;
    const pose = makeStandingBase(0.88, 0, 0.17);
    let hx = 0.34;
    let hy = 0.92;
    let hz = 0.14;
    let phaseIndex: 0 | 1 | 2 | 3;
    let contr: number;
    if (t < 0.25) {
      const p = t / 0.25;
      hy = 0.88 + p * 0.22;
      hx = 0.26 + p * 0.14;
      phaseIndex = 0;
      contr = p * 0.4;
    } else if (t < 0.5) {
      const p = (t - 0.25) / 0.25;
      // Rotate forearms up around 90° scarecrow elbows
      const ang = -1.35 + p * 2.7;
      hy = 1.3 + Math.sin(ang) * 0.26;
      hz = 0.08 + Math.cos(ang) * 0.26;
      hx = 0.44;
      phaseIndex = 1;
      contr = 0.4 + p * 0.35;
    } else if (t < 0.75) {
      const p = (t - 0.5) / 0.25;
      hy = 1.56 + p * 0.28;
      hx = 0.44 - p * 0.22;
      hz = 0.06;
      phaseIndex = 2;
      contr = 0.75 + p * 0.25;
    } else {
      const p = (t - 0.75) / 0.25;
      hy = 1.84 - p * 0.96;
      hx = 0.22 + p * 0.04;
      hz = 0.14;
      phaseIndex = 3;
      contr = 1 - p;
    }
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL.set(0.88, 0.1, -0.45).normalize();
    pose.elbowPoleR.set(-0.88, 0.1, -0.45).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, 0, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, 0, 0);
    return { pose, phaseIndex, contraction01: contr, cycle01 };
  },

  // 28. Chest-Supported Incline Y-Raise
  incline_y_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const lift = 1 - depth;
    const ang = -0.15 + lift * 1.95;
    const reach = 0.52;
    const hx = 0.22 + lift * 0.24;
    const hy = 0.86 - Math.cos(ang) * reach;
    const hz = -0.18 - Math.sin(ang) * reach;
    const handL = new THREE.Vector3(-hx, hy, hz);
    const handR = new THREE.Vector3(hx, hy, hz);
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
        handL,
        handR,
        footL: new THREE.Vector3(-0.22, 0, 0.66),
        footR: new THREE.Vector3(0.22, 0, 0.66),
        elbowPoleL: new THREE.Vector3(-0.4, -0.4, 0.8).normalize(),
        elbowPoleR: new THREE.Vector3(0.4, -0.4, 0.8).normalize(),
        kneePoleL: new THREE.Vector3(0, -0.7, -0.7).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.7, -0.7).normalize(),
        headForward: new THREE.Vector3(0, -0.5, -0.86).normalize(),
      },
      phaseIndex,
      contraction01: lift,
      cycle01,
    };
  },
};
