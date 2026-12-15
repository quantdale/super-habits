import * as THREE from 'three';
import {
  makeSeatedBase,
  makeStandingBase,
  positionBandBetween,
  positionBarBetween,
  positionCableRope,
  positionCableStrands,
  positionLandmineTo,
  toTowerLocal,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';

export const LEG_ANIMS: Record<string, ExerciseEvaluator> = {
  // 1. Barbell Back Squat
  back_squat: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pelvisY = 0.87 - depth * 0.42;
    const pelvisZ = -depth * 0.22;
    const lean = 0.06 + depth * 0.42;
    const pose = makeStandingBase(pelvisY, lean, 0.21);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.22, 0, 0.04);
    pose.footR.set(-0.22, 0, 0.04);
    pose.footForwardL = new THREE.Vector3(0.26, 0, 0.96).normalize();
    pose.footForwardR = new THREE.Vector3(-0.26, 0, 0.96).normalize();
    pose.headForward = new THREE.Vector3(0, -0.05, 1).normalize();
    pose.kneePoleL.set(0.28, 0.15, 0.95).normalize();
    pose.kneePoleR.set(-0.28, 0.15, 0.95).normalize();
    const barY = pose.ribcage.y + 0.1;
    const barZ = pose.ribcage.z - 0.1;
    pose.handL.set(0.36, barY, barZ);
    pose.handR.set(-0.36, barY, barZ);
    pose.elbowPoleL.set(0.35, -0.78, -0.52).normalize();
    pose.elbowPoleR.set(-0.35, -0.78, -0.52).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 2. Front Squat
  front_squat: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pelvisY = 0.87 - depth * 0.43;
    const pelvisZ = -depth * 0.2;
    const lean = 0.04 + depth * 0.2;
    const pose = makeStandingBase(pelvisY, lean, 0.21);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.22, 0, 0.04);
    pose.footR.set(-0.22, 0, 0.04);
    pose.footForwardL = new THREE.Vector3(0.26, 0, 0.96).normalize();
    pose.footForwardR = new THREE.Vector3(-0.26, 0, 0.96).normalize();
    pose.headForward = new THREE.Vector3(0, 0, 1);
    pose.kneePoleL.set(0.28, 0.15, 0.95).normalize();
    pose.kneePoleR.set(-0.28, 0.15, 0.95).normalize();
    const barY = pose.ribcage.y + 0.08;
    const barZ = pose.ribcage.z + 0.12;
    pose.handL.set(0.24, barY, barZ);
    pose.handR.set(-0.24, barY, barZ);
    pose.elbowPoleL.set(0.18, 0.05, 0.98).normalize();
    pose.elbowPoleR.set(-0.18, 0.05, 0.98).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 3. Goblet Squat
  goblet_squat: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.kettlebell.visible = true;
    const pelvisY = 0.87 - depth * 0.43;
    const pelvisZ = -depth * 0.21;
    const lean = 0.04 + depth * 0.22;
    const pose = makeStandingBase(pelvisY, lean, 0.22);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.22, 0, 0.04);
    pose.footR.set(-0.22, 0, 0.04);
    pose.footForwardL = new THREE.Vector3(0.26, 0, 0.96).normalize();
    pose.footForwardR = new THREE.Vector3(-0.26, 0, 0.96).normalize();
    pose.headForward = new THREE.Vector3(0, 0, 1);
    pose.kneePoleL.set(0.28, 0.15, 0.95).normalize();
    pose.kneePoleR.set(-0.28, 0.15, 0.95).normalize();
    const kbY = pose.ribcage.y - 0.02;
    const kbZ = pose.ribcage.z + 0.24;
    pose.handL.set(0.11, kbY, kbZ);
    pose.handR.set(-0.11, kbY, kbZ);
    pose.elbowPoleL.set(0.25, -0.85, 0.45).normalize();
    pose.elbowPoleR.set(-0.25, -0.85, 0.45).normalize();
    eq.kettlebell.position.set(0, kbY + 0.03, kbZ);
    eq.kettlebell.rotation.set(0, 0, 0);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 4. Romanian Deadlift
  romanian_deadlift: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pelvisY = 0.87 - depth * 0.09;
    const pelvisZ = -depth * 0.25;
    const lean = 0.04 + depth * 1.16;
    const pose = makeStandingBase(pelvisY, lean, 0.16);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.headForward = new THREE.Vector3(
      0,
      -Math.sin(lean * 0.65),
      Math.cos(lean * 0.65),
    ).normalize();
    const barY = 0.74 - depth * 0.36;
    const barZ = 0.13 + depth * 0.03;
    pose.handL.set(0.27, barY, barZ);
    pose.handR.set(-0.27, barY, barZ);
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 5. Conventional Deadlift
  conventional_deadlift: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pelvisY = 0.87 - depth * 0.33;
    const pelvisZ = -depth * 0.27;
    const lean = 0.04 + depth * 0.98;
    const pose = makeStandingBase(pelvisY, lean, 0.16);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.headForward = new THREE.Vector3(
      0,
      -Math.sin(lean * 0.65),
      Math.cos(lean * 0.65),
    ).normalize();
    const barY = 0.74 - depth * 0.53;
    const barZ = 0.13 + depth * 0.04;
    pose.handL.set(0.27, barY, barZ);
    pose.handR.set(-0.27, barY, barZ);
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 6. Walking Lunge
  lunge: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const drop = depth * 0.36;
    const pose = makeStandingBase(0.84 - drop, 0.08 + depth * 0.1, 0.16);
    pose.footL.set(0.15, 0, 0.42);
    pose.footR.set(-0.15, 0.02, -0.44);
    pose.footForwardR = new THREE.Vector3(0, -0.55, 0.83).normalize();
    pose.headForward = new THREE.Vector3(0, 0, 1);
    pose.handL.set(0.26, pose.ribcage.y - 0.5, 0.04);
    pose.handR.set(-0.26, pose.ribcage.y - 0.5, 0.04);
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 7. Bulgarian Split Squat
  bulgarian_split_squat: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.rotation.y = Math.PI / 2;
    eq.flatBench.position.set(0, 0, -0.56);
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const drop = depth * 0.36;
    const pose = makeStandingBase(0.84 - drop, 0.08 + depth * 0.1, 0.16);
    pose.footL.set(0.15, 0, 0.42);
    pose.footR.set(-0.15, 0.46, -0.44);
    pose.footForwardR = new THREE.Vector3(0, -0.42, 0.91).normalize();
    pose.headForward = new THREE.Vector3(0, 0, 1);
    pose.handL.set(0.26, pose.ribcage.y - 0.5, 0.04);
    pose.handR.set(-0.26, pose.ribcage.y - 0.5, 0.04);
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 8. Barbell Hip Thrust
  hip_thrust: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.rotation.y = Math.PI / 2;
    eq.flatBench.position.set(0, 0, -0.34);
    eq.barbell.visible = true;
    const lift = 1 - depth;
    const pelvisY = 0.22 + lift * 0.34;
    const pelvisZ = 0.24 + lift * 0.04;
    const pelvis = new THREE.Vector3(0, pelvisY, pelvisZ);
    const ribcage = new THREE.Vector3(0, 0.48, -0.14);
    const head = new THREE.Vector3(0, 0.63, -0.32);
    const spine = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);
    const torsoForward = new THREE.Vector3().crossVectors(torsoRight, spine).normalize();
    const handL = new THREE.Vector3(0.28, pelvisY + 0.09, pelvisZ + 0.02);
    const handR = new THREE.Vector3(-0.28, pelvisY + 0.09, pelvisZ + 0.02);
    positionBarBetween(eq.barbell, handR, handL);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL,
        handR,
        footL: new THREE.Vector3(0.2, 0, pelvisZ + 0.42),
        footR: new THREE.Vector3(-0.2, 0, pelvisZ + 0.42),
        elbowPoleL: new THREE.Vector3(0.85, 0.16, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.16, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.85, 0.5).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, 0.85, 0.5).normalize(),
        headForward: new THREE.Vector3(0, 0.46, 0.89).normalize(),
      },
      phaseIndex,
      contraction01: lift,
      cycle01,
    };
  },

  // 9. Glute Bridge
  glute_bridge: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const lift = 1 - depth;
    const pelvisY = 0.12 + lift * 0.26;
    const pelvisZ = 0.08 + lift * 0.04;
    const pelvis = new THREE.Vector3(0, pelvisY, pelvisZ);
    const ribcage = new THREE.Vector3(0, 0.12, -0.34);
    const head = new THREE.Vector3(0, 0.16, -0.52);
    const spine = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);
    const torsoForward = new THREE.Vector3().crossVectors(torsoRight, spine).normalize();
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.26, 0.04, 0.02),
        handR: new THREE.Vector3(-0.26, 0.04, 0.02),
        footL: new THREE.Vector3(0.2, 0, pelvisZ + 0.42),
        footR: new THREE.Vector3(-0.2, 0, pelvisZ + 0.42),
        elbowPoleL: new THREE.Vector3(0.85, 0.16, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.16, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.85, 0.5).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, 0.85, 0.5).normalize(),
        headForward: new THREE.Vector3(0, 0.92, 0.38).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: lift,
      cycle01,
    };
  },

  // 10. Leg Press
  leg_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.legPress.visible = true;
    const ext = 1 - depth;
    const sledDist = 0.54 + ext * 0.34;
    const footY = 0.34 + sledDist * 0.7;
    const footZ = 0.04 + sledDist * 0.72;
    eq.legPressSled.position.set(0, footY + 0.04, footZ + 0.06);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.3, 0.04),
        ribcage: new THREE.Vector3(0, 0.62, -0.26),
        head: new THREE.Vector3(0, 0.78, -0.4),
        torsoForward: new THREE.Vector3(0, 0.72, 0.69).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.28, 0.36, 0.06),
        handR: new THREE.Vector3(-0.28, 0.36, 0.06),
        footL: new THREE.Vector3(0.18, footY, footZ),
        footR: new THREE.Vector3(-0.18, footY, footZ),
        elbowPoleL: new THREE.Vector3(0.6, -0.5, -0.6).normalize(),
        elbowPoleR: new THREE.Vector3(-0.6, -0.5, -0.6).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.9, 0.25).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, 0.9, 0.25).normalize(),
        footForwardL: new THREE.Vector3(0, 1, -0.4),
        footForwardR: new THREE.Vector3(0, 1, -0.4),
      },
      phaseIndex,
      contraction01: ext,
      cycle01,
    };
  },

  // 11. Lying Leg Curl
  lying_leg_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.legCurlStation.visible = true;
    const curl = 1 - depth;
    const by = 0.52;
    const shinAng = curl * 1.92;
    const footY = by - 0.04 + Math.sin(shinAng) * 0.4;
    const footZ = -0.46 - Math.cos(shinAng) * 0.4;
    eq.legCurlArm.rotation.x = shinAng;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, by, -0.06),
        ribcage: new THREE.Vector3(0, by + 0.04, 0.36),
        head: new THREE.Vector3(0, by + 0.08, 0.58),
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.22, 0.38, 0.46),
        handR: new THREE.Vector3(-0.22, 0.38, 0.46),
        footL: new THREE.Vector3(0.12, footY, footZ),
        footR: new THREE.Vector3(-0.12, footY, footZ),
        elbowPoleL: new THREE.Vector3(0.8, 0.2, 0.2).normalize(),
        elbowPoleR: new THREE.Vector3(-0.8, 0.2, 0.2).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        footForwardL: new THREE.Vector3(0, -Math.cos(shinAng), -Math.sin(shinAng)).normalize(),
        footForwardR: new THREE.Vector3(0, -Math.cos(shinAng), -Math.sin(shinAng)).normalize(),
        headForward: new THREE.Vector3(0, -0.82, 0.57).normalize(),
      },
      phaseIndex,
      contraction01: curl,
      cycle01,
    };
  },

  // 12. Standing Calf Raise
  calf_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.calfBlock.visible = true;
    const lift = 1 - depth;
    const pose = makeStandingBase(0.96 + lift * 0.14, 0, 0.14);
    pose.footL.set(0.14, 0.095 + lift * 0.11, -0.02);
    pose.footR.set(-0.14, 0.095 + lift * 0.11, -0.02);
    pose.footForwardL = new THREE.Vector3(0, 0.32 - lift * 0.68, 1).normalize();
    pose.footForwardR = new THREE.Vector3(0, 0.32 - lift * 0.68, 1).normalize();
    pose.handL.set(0.24, pose.pelvis.y - 0.02, 0.04);
    pose.handR.set(-0.24, pose.pelvis.y - 0.02, 0.04);
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 13. Kettlebell Swing
  kettlebell_swing: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.kettlebell.visible = true;
    const snap = 1 - depth;
    const lean = (1 - snap) * 1.05;
    const pelvisY = 0.88 - (1 - snap) * 0.14;
    const pelvisZ = -(1 - snap) * 0.26;
    const pose = makeStandingBase(pelvisY, lean, 0.24);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    const kbY = 0.48 + snap * 0.78;
    const kbZ = -0.14 + snap * 0.72;
    pose.handL.set(0.08, kbY, kbZ);
    pose.handR.set(-0.08, kbY, kbZ);
    eq.kettlebell.position.set(0, kbY, kbZ + 0.04);
    eq.kettlebell.rotation.set(-snap * 1.2 + 0.4, 0, 0);
    return { pose, phaseIndex, contraction01: snap, cycle01 };
  },

  // 14. Bodyweight Air Squat (Arms Counterbalance Forward!)
  bodyweight_squat: ({ depth, phaseIndex, cycle01 }) => {
    const pelvisY = 0.87 - depth * 0.44;
    const pelvisZ = -depth * 0.22;
    const lean = 0.04 + depth * 0.34;
    const pose = makeStandingBase(pelvisY, lean, 0.21);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.handL.set(0.22, pose.ribcage.y - 0.4 + depth * 0.44, 0.06 + depth * 0.48);
    pose.handR.set(-0.22, pose.ribcage.y - 0.4 + depth * 0.44, 0.06 + depth * 0.48);
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    pose.kneePoleL.set(0.28, 0.15, 0.95).normalize();
    pose.kneePoleR.set(-0.28, 0.15, 0.95).normalize();
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 15. Dumbbell Sumo Squat (Wide Flared Stance + Vertical DB Between Legs)
  sumo_squat: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    const pelvisY = 0.82 - depth * 0.38;
    const lean = 0.04 + depth * 0.24;
    const pose = makeStandingBase(pelvisY, lean, 0.38);
    pose.footL.set(0.38, 0, 0.04);
    pose.footR.set(-0.38, 0, 0.04);
    pose.footForwardL = new THREE.Vector3(0.64, 0, 0.77).normalize();
    pose.footForwardR = new THREE.Vector3(-0.64, 0, 0.77).normalize();
    pose.kneePoleL.set(0.65, 0.15, 0.74).normalize();
    pose.kneePoleR.set(-0.65, 0.15, 0.74).normalize();
    const hy = pelvisY - 0.12;
    pose.handL.set(0.06, hy, 0.12);
    pose.handR.set(-0.06, hy, 0.12);
    eq.dumbbellL.position.set(0, hy - 0.06, 0.12);
    eq.dumbbellL.rotation.set(0, 0, Math.PI / 2);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 16. Zercher Squat (Barbell Cradled in Elbow Crooks!)
  zercher_squat: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pelvisY = 0.87 - depth * 0.42;
    const pelvisZ = -depth * 0.2;
    const lean = 0.04 + depth * 0.24;
    const pose = makeStandingBase(pelvisY, lean, 0.22);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    const barY = pose.ribcage.y - 0.14;
    const barZ = pose.ribcage.z + 0.2;
    // Hands clasped up toward chest while elbows cradle the barbell!
    pose.handL.set(0.09, barY + 0.16, barZ + 0.06);
    pose.handR.set(-0.09, barY + 0.16, barZ + 0.06);
    pose.handPostureL = 'fist';
    pose.handPostureR = 'fist';
    pose.elbowPoleL.set(0.18, -0.78, 0.6).normalize();
    pose.elbowPoleR.set(-0.18, -0.78, 0.6).normalize();
    positionBarBetween(
      eq.barbell,
      new THREE.Vector3(-0.24, barY, barZ),
      new THREE.Vector3(0.24, barY, barZ),
    );
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 17. Barbell Box Squat (Sit Back Onto Plyo Box with Dead-Stop Pause!)
  box_squat: ({ depth, phaseIndex, cycle01, eq }) => {
    const box = eq.use('plyoBox');
    box.root.position.set(0, 0, -0.46);
    eq.barbell.visible = true;
    const pelvisY = 0.87 - depth * 0.34;
    const pelvisZ = -depth * 0.36;
    const lean = 0.06 + depth * 0.32;
    const pose = makeStandingBase(pelvisY, lean, 0.26);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.28, 0, 0.1);
    pose.footR.set(-0.28, 0, 0.1);
    pose.handL.set(0.36, pose.ribcage.y + 0.1, pose.ribcage.z - 0.1);
    pose.handR.set(-0.36, pose.ribcage.y + 0.1, pose.ribcage.z - 0.1);
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 18. Machine Hack Squat (45° Linear Sled!)
  hack_squat: ({ depth, phaseIndex, cycle01, eq }) => {
    const hack = eq.use('hackSquat');
    const slide = depth * 0.46;
    const dy = slide * 0.72;
    const dz = slide * 0.68;
    hack.sled.position.set(0, 0.86 - dy, -0.16 + dz);
    const pelvis = new THREE.Vector3(0, 0.76 - dy, 0.02 + dz);
    const ribcage = new THREE.Vector3(0, 1.08 - dy, -0.26 + dz);
    const head = new THREE.Vector3(0, 1.24 - dy, -0.4 + dz);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 0.68, 0.73).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, ribcage.y + 0.12, ribcage.z + 0.18),
        handR: new THREE.Vector3(-0.24, ribcage.y + 0.12, ribcage.z + 0.18),
        footL: new THREE.Vector3(0.18, 0.24, 0.62),
        footR: new THREE.Vector3(-0.18, 0.24, 0.62),
        elbowPoleL: new THREE.Vector3(0.55, -0.6, 0.55).normalize(),
        elbowPoleR: new THREE.Vector3(-0.55, -0.6, 0.55).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.85, 0.5).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, 0.85, 0.5).normalize(),
        footForwardL: new THREE.Vector3(0, 0.65, 0.76).normalize(),
        footForwardR: new THREE.Vector3(0, 0.65, 0.76).normalize(),
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 19. Bodyweight Sissy Squat (Hips Locked Straight, Knees Forward, Torso Leaning Back!)
  pendulum_sissy_squat: ({ depth, phaseIndex, cycle01 }) => {
    const leanBack = -depth * 0.78; // straight knee-hip-shoulder line leaning backward!
    const pelvisY = 0.88 - depth * 0.34;
    const pelvisZ = depth * 0.18;
    const pose = makeStandingBase(pelvisY, leanBack, 0.16);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(leanBack), pelvisZ + 0.44 * Math.sin(leanBack));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(leanBack), pelvisZ + 0.64 * Math.sin(leanBack));
    pose.torsoForward.set(0, -Math.sin(leanBack), Math.cos(leanBack)).normalize();
    pose.footL.set(0.16, depth * 0.08, -0.1);
    pose.footR.set(-0.16, depth * 0.08, -0.1);
    pose.footForwardL = new THREE.Vector3(0, -depth * 0.55, 1).normalize();
    pose.footForwardR = new THREE.Vector3(0, -depth * 0.55, 1).normalize();
    pose.handL.set(0.24, pose.ribcage.y - 0.1, pose.ribcage.z + 0.42);
    pose.handR.set(-0.24, pose.ribcage.y - 0.1, pose.ribcage.z + 0.42);
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 20. Seated Leg Extension Machine
  leg_extension: ({ depth, phaseIndex, cycle01, eq }) => {
    const legM = eq.use('legExtMachine');
    legM.lapPad.visible = false;
    const ext = 1 - depth;
    const pose = makeSeatedBase(0.56, -0.02, -0.2, 0.28, 0.14);
    const shinAng = -1.52 + ext * 1.48; // -1.52 hanging straight down -> -0.04 horizontal locked!
    const kneeY = 0.54;
    const kneeZ = 0.25;
    pose.footL.set(0.13, kneeY + Math.sin(shinAng) * 0.4, kneeZ + Math.cos(shinAng) * 0.4);
    pose.footR.set(-0.13, kneeY + Math.sin(shinAng) * 0.4, kneeZ + Math.cos(shinAng) * 0.4);
    pose.handL.set(0.26, 0.56, 0.06);
    pose.handR.set(-0.26, 0.56, 0.06);
    pose.footForwardL = new THREE.Vector3(0, Math.cos(shinAng), -Math.sin(shinAng)).normalize();
    pose.footForwardR = new THREE.Vector3(0, Math.cos(shinAng), -Math.sin(shinAng)).normalize();
    legM.arm.rotation.x = -(shinAng + Math.PI / 2);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 21. Smith Machine Squat (Feet Slightly Ahead, Vertical Rail Track!)
  smith_machine_squat: ({ depth, phaseIndex, cycle01, eq }) => {
    const smith = eq.use('smithRack');
    const pelvisY = 0.87 - depth * 0.44;
    const pelvisZ = -depth * 0.04;
    const lean = 0.04 + depth * 0.12;
    const pose = makeStandingBase(pelvisY, lean, 0.2);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.2, 0, 0.24);
    pose.footR.set(-0.2, 0, 0.24);
    const barY = pose.ribcage.y + 0.08;
    smith.bar.position.set(0, barY, 0.04);
    pose.handL.set(0.36, barY, 0.04);
    pose.handR.set(-0.36, barY, 0.04);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 22. Landmine Front Squat
  landmine_squat: ({ depth, phaseIndex, cycle01, eq }) => {
    const lm = eq.use('landmine');
    lm.root.rotation.y = Math.PI;
    lm.root.position.set(0, 0, 0.34);
    const pelvisY = 0.87 - depth * 0.43;
    const pelvisZ = -depth * 0.18;
    const lean = 0.08 + depth * 0.18;
    const pose = makeStandingBase(pelvisY, lean, 0.22);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    const tip = new THREE.Vector3(0, pose.ribcage.y - 0.04, pose.ribcage.z + 0.26);
    pose.handL.set(0.08, tip.y, tip.z);
    pose.handR.set(-0.08, tip.y, tip.z);
    const localTip = new THREE.Vector3(0, tip.y, 0.34 - tip.z);
    positionLandmineTo(lm, localTip);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 23. Dumbbell Reverse Lunge (Active Backward Step!)
  reverse_lunge: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const drop = depth * 0.36;
    const pose = makeStandingBase(0.86 - drop, 0.08 + depth * 0.12, 0.16);
    pose.footL.set(0.15, 0, 0.22);
    pose.footR.set(-0.15, 0.02, 0.06 - depth * 0.66); // actively steps backward!
    pose.footForwardR = new THREE.Vector3(0, -depth * 0.55, 1).normalize();
    pose.handL.set(0.26, pose.ribcage.y - 0.5, 0.06);
    pose.handR.set(-0.26, pose.ribcage.y - 0.5, 0.06);
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 24. Lateral Side Lunge
  lateral_lunge: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const shiftX = depth * 0.36;
    const pelvisY = 0.87 - depth * 0.34;
    const lean = 0.06 + depth * 0.4;
    const pose = makeStandingBase(pelvisY, lean, 0.22);
    pose.pelvis.set(shiftX, pelvisY, -depth * 0.18);
    pose.ribcage.set(
      shiftX,
      pelvisY + 0.44 * Math.cos(lean),
      -depth * 0.18 + 0.44 * Math.sin(lean),
    );
    pose.head.set(shiftX, pelvisY + 0.64 * Math.cos(lean), -depth * 0.18 + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.18 + depth * 0.42, 0, 0.04);
    pose.footR.set(-0.28, 0, 0.04);
    pose.handL.set(shiftX + 0.22, pose.ribcage.y - 0.44, pose.ribcage.z + 0.06);
    pose.handR.set(shiftX - 0.22, pose.ribcage.y - 0.44, pose.ribcage.z + 0.06);
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 25. Curtsy Lunge (Diagonal Rear Cross-Step!)
  curtsy_lunge: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const drop = depth * 0.34;
    const pose = makeStandingBase(0.86 - drop, 0.08 + depth * 0.1, 0.16);
    pose.footL.set(0.14, 0, 0.24);
    // Right foot crosses diagonally behind left heel (+X, -Z)!
    pose.footR.set(-0.14 + depth * 0.44, 0.02, -0.02 - depth * 0.56);
    pose.footForwardR = new THREE.Vector3(0.25, -depth * 0.5, 0.85).normalize();
    pose.handL.set(0.26, pose.ribcage.y - 0.5, 0.04);
    pose.handR.set(-0.26, pose.ribcage.y - 0.5, 0.04);
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 26. Weighted Box Step-Up
  step_up: ({ depth, phaseIndex, cycle01, eq }) => {
    const box = eq.use('plyoBox');
    box.root.position.set(0, 0, 0.36);
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const rise = 1 - depth;
    const pelvisY = 0.82 + rise * 0.52;
    const pelvisZ = -0.1 + rise * 0.42;
    const lean = 0.28 * (1 - rise);
    const pose = makeStandingBase(pelvisY, lean, 0.16);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.14, 0.51, 0.34); // working foot anchored cleanly atop plyo box!
    pose.footR.set(-0.14, rise * 0.51, -0.26 + rise * 0.58);
    pose.handL.set(0.26, pose.ribcage.y - 0.5, pose.ribcage.z + 0.02);
    pose.handR.set(-0.26, pose.ribcage.y - 0.5, pose.ribcage.z + 0.02);
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: rise, cycle01 };
  },

  // 27. Single-Leg Pistol Squat
  pistol_squat: ({ depth, phaseIndex, cycle01 }) => {
    const pelvisY = 0.87 - depth * 0.46;
    const pelvisZ = -depth * 0.22;
    const lean = 0.06 + depth * 0.36;
    const pose = makeStandingBase(pelvisY, lean, 0.14);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.1, 0, 0.02); // standing leg planted
    // Free right leg extended straight ahead!
    pose.footR.set(-0.14, 0.24 - depth * 0.06, 0.58 + depth * 0.14);
    pose.footForwardR = new THREE.Vector3(0, 0.9, 0.44).normalize();
    pose.kneePoleR.set(0, 1, 0);
    pose.handL.set(0.2, pose.ribcage.y - 0.12, pose.ribcage.z + 0.48);
    pose.handR.set(-0.2, pose.ribcage.y - 0.12, pose.ribcage.z + 0.48);
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 28. Isometric Wall Sit
  wall_sit: ({ cycle01, phaseIndex, eq }) => {
    eq.use('studioWall');
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.01;
    const pose = makeSeatedBase(0.46 + breathe, -0.29, 0, 0.15, 0.18);
    pose.handL.set(0.24, 0.72 + breathe, -0.2);
    pose.handR.set(-0.24, 0.72 + breathe, -0.2);
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    return { pose, phaseIndex, contraction01: 0.8 + breathe * 12, cycle01 };
  },

  // 29. Sumo Barbell Deadlift (Wide Stance, Flared Toes, Arms Inside Knees!)
  sumo_deadlift: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pelvisY = 0.82 - depth * 0.34;
    const pelvisZ = -depth * 0.2;
    const lean = 0.04 + depth * 0.62; // much more upright than conventional!
    const pose = makeStandingBase(pelvisY, lean, 0.44);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.44, 0, 0.04);
    pose.footR.set(-0.44, 0, 0.04);
    pose.footForwardL = new THREE.Vector3(0.64, 0, 0.77).normalize();
    pose.footForwardR = new THREE.Vector3(-0.64, 0, 0.77).normalize();
    pose.kneePoleL.set(0.68, 0.15, 0.72).normalize();
    pose.kneePoleR.set(-0.68, 0.15, 0.72).normalize();
    const barY = 0.72 - depth * 0.51;
    pose.handL.set(0.2, barY, 0.12); // narrow grip inside knees!
    pose.handR.set(-0.2, barY, 0.12);
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 30. Trap Bar Deadlift (Standing Inside Hex Frame!)
  trap_bar_deadlift: ({ depth, phaseIndex, cycle01, eq }) => {
    const trap = eq.use('trapBar');
    const pelvisY = 0.87 - depth * 0.36;
    const pelvisZ = -depth * 0.22;
    const lean = 0.04 + depth * 0.68;
    const pose = makeStandingBase(pelvisY, lean, 0.18);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    const barY = 0.72 - depth * 0.51;
    pose.handL.set(0.34, barY, 0.02);
    pose.handR.set(-0.34, barY, 0.02);
    pose.handRollL = Math.PI / 2;
    pose.handRollR = -Math.PI / 2;
    trap.root.position.set(0, barY - 0.085, 0.02);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 31. Dumbbell Romanian Deadlift
  dumbbell_rdl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pelvisY = 0.87 - depth * 0.09;
    const pelvisZ = -depth * 0.25;
    const lean = 0.04 + depth * 1.16;
    const pose = makeStandingBase(pelvisY, lean, 0.16);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    const y = 0.74 - depth * 0.36;
    pose.handL.set(0.24, y, 0.12);
    pose.handR.set(-0.24, y, 0.12);
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, 0.3, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, -0.3, 0);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 32. Single-Leg Dumbbell RDL (Crisp Horizontal T-Balance!)
  single_leg_rdl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellR.visible = true;
    const lean = 0.05 + depth * 1.38;
    const pelvisY = 0.87 - depth * 0.06;
    const pose = makeStandingBase(pelvisY, lean, 0.14);
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.08, 0, 0.02); // planted standing leg
    // Right leg sweeps cleanly behind in exact alignment with torso!
    pose.footR.set(-0.1, pelvisY - 0.8 * Math.cos(lean), -0.8 * Math.sin(lean));
    pose.handR.set(-0.2, pose.ribcage.y - 0.52, pose.ribcage.z + 0.02);
    pose.handL.set(0.32, pose.ribcage.y - 0.32, pose.ribcage.z - 0.04);
    pose.handPostureL = 'neutral';
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, 0, 0);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 33. Stiff-Leg Barbell Deadlift (High Hips, Deep Floor Reach!)
  stiff_leg_deadlift: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pelvisY = 0.88 - depth * 0.05;
    const pelvisZ = -depth * 0.2;
    const lean = 0.04 + depth * 1.44;
    const pose = makeStandingBase(pelvisY, lean, 0.15);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    const barY = 0.74 - depth * 0.52;
    pose.handL.set(0.26, barY, 0.16);
    pose.handR.set(-0.26, barY, 0.16);
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 34. Barbell Good Morning
  barbell_good_morning: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pelvisY = 0.87 - depth * 0.09;
    const pelvisZ = -depth * 0.26;
    const lean = 0.05 + depth * 1.24;
    const pose = makeStandingBase(pelvisY, lean, 0.19);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    const upDir = new THREE.Vector3(0, Math.cos(lean), Math.sin(lean));
    const backDir = new THREE.Vector3(0, Math.sin(lean), -Math.cos(lean));
    const barCenter = pose.ribcage
      .clone()
      .addScaledVector(upDir, 0.06)
      .addScaledVector(backDir, 0.11);
    pose.handL.set(0.36, barCenter.y, barCenter.z);
    pose.handR.set(-0.36, barCenter.y, barCenter.z);
    pose.elbowPoleL.set(0.45, -0.5, -0.7).normalize();
    pose.elbowPoleR.set(-0.45, -0.5, -0.7).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 35. Seated Machine Leg Curl
  seated_leg_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    const legM = eq.use('legExtMachine');
    legM.lapPad.visible = true;
    const curl = 1 - depth;
    const pose = makeSeatedBase(0.56, -0.02, -0.14, 0.28, 0.14);
    // Start straight forward (ang = -0.12) -> curl heels back under seat (ang = -1.92)!
    const shinAng = -0.12 - curl * 1.76;
    const kneeY = 0.54;
    const kneeZ = 0.25;
    pose.footL.set(0.13, kneeY + Math.sin(shinAng) * 0.4, kneeZ + Math.cos(shinAng) * 0.4);
    pose.footR.set(-0.13, kneeY + Math.sin(shinAng) * 0.4, kneeZ + Math.cos(shinAng) * 0.4);
    pose.handL.set(0.26, 0.56, 0.06);
    pose.handR.set(-0.26, 0.56, 0.06);
    legM.arm.rotation.x = -(shinAng + Math.PI / 2);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 36. Nordic Hamstring Curl (Rigid Kneeling Slow Eccentric Forward Lean!)
  nordic_hamstring_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const ang = 0.08 + depth * 1.15; // 0 = tall kneel -> 1.23 = deep straight-hip forward fall!
    const kneeY = 0.07;
    const kneeZ = -0.18;
    const pelvis = new THREE.Vector3(0, kneeY + Math.cos(ang) * 0.42, kneeZ + Math.sin(ang) * 0.42);
    const ribcage = new THREE.Vector3(
      0,
      kneeY + Math.cos(ang) * 0.86,
      kneeZ + Math.sin(ang) * 0.86,
    );
    const head = new THREE.Vector3(0, kneeY + Math.cos(ang) * 1.06, kneeZ + Math.sin(ang) * 1.06);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(ang), Math.cos(ang)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.22, ribcage.y - 0.14, ribcage.z + 0.26),
        handR: new THREE.Vector3(-0.22, ribcage.y - 0.14, ribcage.z + 0.26),
        handPostureL: 'flat',
        handPostureR: 'flat',
        footL: new THREE.Vector3(0.13, 0.05, -0.58),
        footR: new THREE.Vector3(-0.13, 0.05, -0.58),
        elbowPoleL: new THREE.Vector3(0.5, -0.5, -0.7).normalize(),
        elbowPoleR: new THREE.Vector3(-0.5, -0.5, -0.7).normalize(),
        kneePoleL: new THREE.Vector3(0, -0.9, 0.44).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.9, 0.44).normalize(),
        footForwardL: new THREE.Vector3(0, -0.2, -0.98).normalize(),
        footForwardR: new THREE.Vector3(0, -0.2, -0.98).normalize(),
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 37. Glute-Ham Raise (GHD)
  glute_ham_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('romanChair');
    const curl = 1 - depth;
    const kneeY = 0.68;
    const kneeZ = 0.08;
    const ang = 1.48 - curl * 1.38; // horizontal -> upright kneel!
    const pelvis = new THREE.Vector3(0, kneeY + Math.cos(ang) * 0.34, kneeZ + Math.sin(ang) * 0.34);
    const ribcage = new THREE.Vector3(
      0,
      kneeY + Math.cos(ang) * 0.78,
      kneeZ + Math.sin(ang) * 0.78,
    );
    const head = new THREE.Vector3(0, kneeY + Math.cos(ang) * 0.98, kneeZ + Math.sin(ang) * 0.98);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(ang), Math.cos(ang)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.14, ribcage.y - 0.08, ribcage.z + 0.16),
        handR: new THREE.Vector3(-0.14, ribcage.y - 0.08, ribcage.z + 0.16),
        footL: new THREE.Vector3(0.13, 0.32, -0.42),
        footR: new THREE.Vector3(-0.13, 0.32, -0.42),
        elbowPoleL: new THREE.Vector3(0.6, -0.6, 0.4).normalize(),
        elbowPoleR: new THREE.Vector3(-0.6, -0.6, 0.4).normalize(),
        kneePoleL: new THREE.Vector3(0, -0.9, 0.4).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.9, 0.4).normalize(),
      },
      phaseIndex,
      contraction01: curl,
      cycle01,
    };
  },

  // 38. Stability Ball Hamstring Curl
  swiss_ball_leg_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const ball = eq.use('swissBall');
    const curl = 1 - depth;
    const ballZ = 0.76 - curl * 0.36;
    ball.root.position.set(0, 0.32, ballZ);
    ball.root.rotation.x = -curl * 1.1;
    const pelvisY = 0.34 + curl * 0.12;
    const pelvis = new THREE.Vector3(0, pelvisY, 0.04);
    const ribcage = new THREE.Vector3(0, 0.14, -0.38);
    const head = new THREE.Vector3(0, 0.16, -0.58);
    const spine = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);
    const torsoForward = new THREE.Vector3().crossVectors(torsoRight, spine).normalize();
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.32, 0.04, -0.1),
        handR: new THREE.Vector3(-0.32, 0.04, -0.1),
        footL: new THREE.Vector3(0.12, 0.62, ballZ),
        footR: new THREE.Vector3(-0.12, 0.62, ballZ),
        elbowPoleL: new THREE.Vector3(0.85, 0.16, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.16, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.9, 0.4).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.9, 0.4).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: curl,
      cycle01,
    };
  },

  // 39. Single-Leg Glute Bridge
  single_leg_glute_bridge: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const lift = 1 - depth;
    const pelvisY = 0.12 + lift * 0.28;
    const pelvisZ = 0.08 + lift * 0.04;
    const pelvis = new THREE.Vector3(0, pelvisY, pelvisZ);
    const ribcage = new THREE.Vector3(0, 0.12, -0.34);
    const head = new THREE.Vector3(0, 0.16, -0.52);
    const spine = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);
    const torsoForward = new THREE.Vector3().crossVectors(torsoRight, spine).normalize();
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.28, 0.04, 0.02),
        handR: new THREE.Vector3(-0.28, 0.04, 0.02),
        footL: new THREE.Vector3(0.18, 0, pelvisZ + 0.42),
        // Free right leg extended straight at 45°!
        footR: new THREE.Vector3(-0.16, pelvisY + 0.56, pelvisZ + 0.56),
        elbowPoleL: new THREE.Vector3(0.85, 0.16, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.16, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.85, 0.5).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.8, 0.6).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: lift,
      cycle01,
    };
  },

  // 40. Cable Pull-Through
  cable_pull_through: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = Math.PI;
    const snap = 1 - depth;
    const lean = (1 - snap) * 1.06;
    const pelvisY = 0.88 - (1 - snap) * 0.14;
    const pelvisZ = -(1 - snap) * 0.24;
    const pose = makeStandingBase(pelvisY, lean, 0.26);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    const hy = 0.46 + snap * 0.28;
    const hz = -0.18 + snap * 0.3;
    pose.handL.set(0.08, hy, hz);
    pose.handR.set(-0.08, hy, hz);
    const swivelLocal = toTowerLocal(eq, new THREE.Vector3(0, hy - 0.04, hz - 0.16));
    positionCableRope(eq, swivelLocal, toTowerLocal(eq, pose.handL), toTowerLocal(eq, pose.handR));
    eq.cableStack.position.y = 0.54 + snap * 0.4;
    positionCableStrands(eq.cableStrands, [new THREE.Vector3(0, 0.2, 0.98), swivelLocal]);
    return { pose, phaseIndex, contraction01: snap, cycle01 };
  },

  // 41. Cable Glute Kickback
  cable_glute_kickback: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    const kick = 1 - depth;
    const pose = makeStandingBase(0.86, 0.34, 0.14);
    pose.footL.set(0.12, 0, 0.04);
    const legAng = kick * 0.92;
    pose.footR.set(-0.14, 0.84 - Math.cos(legAng) * 0.8, -Math.sin(legAng) * 0.8);
    pose.handL.set(0.28, 1.15, 0.62);
    pose.handR.set(-0.28, 1.15, 0.62);
    eq.cableStack.position.y = 0.54 + kick * 0.32;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 0.2, 0.98),
      pose.footR.clone().add(new THREE.Vector3(0, 0.06, 0)),
    ]);
    return { pose, phaseIndex, contraction01: kick, cycle01 };
  },

  // 42. Seated Hip Abduction Machine
  hip_abduction_machine: ({ depth, phaseIndex, cycle01, eq }) => {
    const hipM = eq.use('hipMachine');
    const open = 1 - depth;
    const ang = 0.1 + open * 0.52;
    hipM.armL.rotation.y = ang;
    hipM.armR.rotation.y = -ang;
    const pose = makeSeatedBase(0.54, -0.18, -0.14, 0.3, 0.16);
    pose.footL.set(0.18 + Math.sin(ang) * 0.4, 0.22, -0.06 + Math.cos(ang) * 0.4);
    pose.footR.set(-0.18 - Math.sin(ang) * 0.4, 0.22, -0.06 + Math.cos(ang) * 0.4);
    pose.kneePoleL.set(Math.sin(ang), 0.3, Math.cos(ang)).normalize();
    pose.kneePoleR.set(-Math.sin(ang), 0.3, Math.cos(ang)).normalize();
    pose.handL.set(0.28, 0.56, -0.14);
    pose.handR.set(-0.28, 0.56, -0.14);
    return { pose, phaseIndex, contraction01: open, cycle01 };
  },

  // 43. Seated Hip Adduction Machine
  hip_adduction_machine: ({ depth, phaseIndex, cycle01, eq }) => {
    const hipM = eq.use('hipMachine');
    const squeeze = 1 - depth;
    const ang = 0.62 - squeeze * 0.52;
    hipM.armL.rotation.y = ang;
    hipM.armR.rotation.y = -ang;
    const pose = makeSeatedBase(0.54, -0.18, -0.14, 0.3, 0.16);
    pose.footL.set(0.18 + Math.sin(ang) * 0.4, 0.22, -0.06 + Math.cos(ang) * 0.4);
    pose.footR.set(-0.18 - Math.sin(ang) * 0.4, 0.22, -0.06 + Math.cos(ang) * 0.4);
    pose.kneePoleL.set(Math.sin(ang), 0.3, Math.cos(ang)).normalize();
    pose.kneePoleR.set(-Math.sin(ang), 0.3, Math.cos(ang)).normalize();
    pose.handL.set(0.28, 0.56, -0.14);
    pose.handR.set(-0.28, 0.56, -0.14);
    return { pose, phaseIndex, contraction01: squeeze, cycle01 };
  },

  // 44. Banded Clamshell
  banded_clamshell: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const band = eq.use('resistanceBand');
    const open = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.19, -0.06);
    const ribcage = new THREE.Vector3(0, 0.21, 0.36);
    const head = new THREE.Vector3(0, 0.24, 0.56);
    const kTop = new THREE.Vector3(0.32, 0.2 + open * 0.32, -0.26);
    const kBot = new THREE.Vector3(0.32, 0.12, -0.26);
    positionBandBetween(band, [kBot, kTop]);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(1, 0, 0),
        torsoRight: new THREE.Vector3(0, -1, 0),
        handL: new THREE.Vector3(0.22, 0.06, 0.26),
        handR: new THREE.Vector3(0.08, 0.16, 0.62),
        footL: new THREE.Vector3(0.06, 0.14, -0.58),
        footR: new THREE.Vector3(0.06, 0.07, -0.58),
        elbowPoleL: new THREE.Vector3(0.3, 0.85, -0.4).normalize(),
        elbowPoleR: new THREE.Vector3(0.82, 0.2, 0.5).normalize(),
        kneePoleL: new THREE.Vector3(Math.cos(open * 0.9), Math.sin(open * 0.9), 0).normalize(),
        kneePoleR: new THREE.Vector3(1, 0, 0),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: open,
      cycle01,
    };
  },

  // 45. Seated Calf Raise Machine
  seated_calf_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    const calf = eq.use('seatedCalf');
    const lift = 1 - depth;
    calf.arm.rotation.x = -0.08 + lift * 0.24;
    const pose = makeSeatedBase(0.52, -0.26, 0.08, 0.22, 0.14);
    pose.footL.set(0.14, 0.14 + lift * 0.1, 0.2);
    pose.footR.set(-0.14, 0.14 + lift * 0.1, 0.2);
    pose.footForwardL = new THREE.Vector3(0, 0.32 - lift * 0.68, 1).normalize();
    pose.footForwardR = new THREE.Vector3(0, 0.32 - lift * 0.68, 1).normalize();
    pose.handL.set(0.18, 0.64, 0.2);
    pose.handR.set(-0.18, 0.64, 0.2);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 46. Single-Leg Dumbbell Calf Raise
  single_leg_calf_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.calfBlock.visible = true;
    eq.dumbbellR.visible = true;
    const lift = 1 - depth;
    const pose = makeStandingBase(0.96 + lift * 0.14, 0, 0.12);
    pose.footR.set(-0.08, 0.095 + lift * 0.11, -0.02);
    pose.footForwardR = new THREE.Vector3(0, 0.32 - lift * 0.68, 1).normalize();
    // Free left foot tucked neatly behind standing ankle!
    pose.footL.set(0.12, 0.26 + lift * 0.11, -0.22);
    pose.handR.set(-0.26, pose.pelvis.y - 0.08, 0.04);
    pose.handL.set(0.26, pose.pelvis.y + 0.08, 0.08);
    pose.handPostureL = 'neutral';
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 47. Donkey Calf Raise (90° Hinged Straight-Leg Gastrocnemius Stretch!)
  donkey_calf_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.calfBlock.visible = true;
    eq.calfBlock.position.set(0, 0.066, -0.32);
    eq.flatBench.visible = true;
    eq.flatBench.rotation.y = Math.PI / 2;
    eq.flatBench.position.set(0, 0, 0.5);
    const lift = 1 - depth;
    const pelvisY = 0.94 + lift * 0.12;
    const pelvis = new THREE.Vector3(0, pelvisY, -0.34);
    const ribcage = new THREE.Vector3(0, pelvisY - 0.04, 0.1);
    const head = new THREE.Vector3(0, pelvisY - 0.02, 0.3);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.22, 0.46, 0.44),
        handR: new THREE.Vector3(-0.22, 0.46, 0.44),
        handPostureL: 'flat',
        handPostureR: 'flat',
        footL: new THREE.Vector3(0.13, 0.095 + lift * 0.11, -0.38),
        footR: new THREE.Vector3(-0.13, 0.095 + lift * 0.11, -0.38),
        footForwardL: new THREE.Vector3(0, 0.34 - lift * 0.7, 1).normalize(),
        footForwardR: new THREE.Vector3(0, 0.34 - lift * 0.7, 1).normalize(),
        elbowPoleL: new THREE.Vector3(0.2, 0.2, -0.95).normalize(),
        elbowPoleR: new THREE.Vector3(-0.2, 0.2, -0.95).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0, 1).normalize(),
      },
      phaseIndex,
      contraction01: lift,
      cycle01,
    };
  },

  // 48. Wall Tibialis Raise (Leaning Against Studio Wall, Pulling Toes Skyward!)
  tibialis_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('studioWall');
    const lift = 1 - depth;
    const pose = makeStandingBase(0.84, -0.18, 0.14);
    pose.pelvis.z = -0.26;
    pose.ribcage.set(0, 1.27, -0.3);
    pose.head.set(0, 1.47, -0.31);
    pose.footL.set(0.14, 0.02, 0.22);
    pose.footR.set(-0.14, 0.02, 0.22);
    // Crisp anterior shin dorsiflexion!
    pose.footForwardL = new THREE.Vector3(0, 0.06 + lift * 0.62, 1).normalize();
    pose.footForwardR = new THREE.Vector3(0, 0.06 + lift * 0.62, 1).normalize();
    pose.handL.set(0.26, 0.84, -0.26);
    pose.handR.set(-0.26, 0.84, -0.26);
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },
};
