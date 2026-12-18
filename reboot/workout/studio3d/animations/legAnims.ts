import * as THREE from 'three';
import { RIG_DIMS, solveTwoBoneIK } from '@/reboot/workout/studio3d/mannequin';
import {
  applyBarGrip,
  applyThumbGrip,
  makeSeatedBase,
  makeStandingBase,
  positionBandBetween,
  positionBarBetween,
  positionCableRope,
  positionCableStrands,
  positionKettlebellAtHand,
  positionLandmineTo,
  syncDualDumbbellsToGrip,
  syncDumbbellToGrip,
  toTowerLocal,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';

const _xGrip = new THREE.Vector3(1, 0, 0);
const _yGrip = new THREE.Vector3(0, 1, 0);
const _negY = new THREE.Vector3(0, -1, 0);
const _zGrip = new THREE.Vector3(0, 0, 1);
const _negZ = new THREE.Vector3(0, 0, -1);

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
    // Barbell seated snugly on upper trapezius / rear-delt shelf with elbows driving down-back!
    const upDir = new THREE.Vector3(0, Math.cos(lean), Math.sin(lean));
    const backDir = new THREE.Vector3(0, Math.sin(lean), -Math.cos(lean));
    const barCenter = pose.ribcage
      .clone()
      .addScaledVector(upDir, 0.045)
      .addScaledVector(backDir, 0.095);
    pose.handL.set(0.35, barCenter.y, barCenter.z);
    pose.handR.set(-0.35, barCenter.y, barCenter.z);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    pose.elbowPoleL.set(0.28, -0.82, -0.5).normalize();
    pose.elbowPoleR.set(-0.28, -0.82, -0.5).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 2. Front Squat (True Olympic High-Elbow Front-Rack Clean Grip!)
  front_squat: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pelvisY = 0.87 - depth * 0.43;
    const pelvisZ = -depth * 0.2;
    const lean = 0.04 + depth * 0.18;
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
    const barY = pose.ribcage.y + 0.055;
    const barZ = pose.ribcage.z + 0.12;
    pose.handL.set(0.24, barY, barZ);
    pose.handR.set(-0.24, barY, barZ);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    pose.elbowPoleL.set(0.08, 0.42, 0.9).normalize();
    pose.elbowPoleR.set(-0.08, 0.42, 0.9).normalize();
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
    const kbZ = pose.ribcage.z + 0.26;
    pose.handL.set(0.095, kbY, kbZ);
    pose.handR.set(-0.095, kbY, kbZ);
    pose.elbowPoleL.set(0.38, -0.78, 0.48).normalize();
    pose.elbowPoleR.set(-0.38, -0.78, 0.48).normalize();
    positionKettlebellAtHand(
      eq.kettlebell,
      new THREE.Vector3(0, kbY, kbZ),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, 0, 1),
    );
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 4. Romanian Deadlift (Barbell glides tightly along thighs/shins over mid-foot, neutral flat spine!)
  romanian_deadlift: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pelvisY = 0.86 - depth * 0.09;
    const pelvisZ = -depth * 0.28;
    const lean = 0.04 + depth * 1.14;
    const pose = makeStandingBase(pelvisY, lean, 0.16);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.headForward = new THREE.Vector3(
      0,
      -Math.sin(lean * 0.72),
      Math.cos(lean * 0.72),
    ).normalize();
    const shoulderY = pose.ribcage.y - 0.022 * Math.cos(lean);
    const shoulderZ = pose.ribcage.z - 0.022 * Math.sin(lean);
    const barY = shoulderY - 0.51;
    const barZ = Math.max(0.115, shoulderZ - 0.01);
    pose.handL.set(0.26, barY, barZ);
    pose.handR.set(-0.26, barY, barZ);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 5. Conventional Deadlift
  conventional_deadlift: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pelvisY = 0.86 - depth * 0.34;
    const pelvisZ = -depth * 0.28;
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
    const shoulderY = pose.ribcage.y - 0.022 * Math.cos(lean);
    const shoulderZ = pose.ribcage.z - 0.022 * Math.sin(lean);
    const barY = shoulderY - 0.51;
    const barZ = Math.max(0.145, shoulderZ + 0.01);
    pose.handL.set(0.26, barY, barZ);
    pose.handR.set(-0.26, barY, barZ);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 6. Walking Lunge (Natural straight hanging arms & clean grounded back toes!)
  lunge: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const lean = 0.06 + depth * 0.1;
    const pelvisY = 0.79 - depth * 0.27;
    const pose = makeStandingBase(pelvisY, lean, 0.16);
    pose.footL.set(0.16, 0, 0.36);
    const backFwd = new THREE.Vector3(0, -0.55, 0.835).normalize();
    pose.footR.set(-0.16, 0.115, -0.38);
    pose.footForwardR = backFwd;
    pose.headForward = new THREE.Vector3(0, 0, 1);
    const shoulderY = pose.ribcage.y - 0.022 * Math.cos(lean);
    pose.handL.set(0.28, shoulderY - 0.535, pose.ribcage.z + 0.02);
    pose.handR.set(-0.28, shoulderY - 0.535, pose.ribcage.z + 0.02);
    pose.elbowPoleL.set(0.35, -0.25, -0.9).normalize();
    pose.elbowPoleR.set(-0.35, -0.25, -0.9).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _zGrip, _zGrip);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 7. Bulgarian Split Squat (Rear knee drops cleanly downward toward floor while laces rest on bench!)
  bulgarian_split_squat: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.rotation.y = Math.PI / 2;
    eq.flatBench.position.set(0, 0, -0.54);
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const lean = 0.08 + depth * 0.1;
    const pelvisY = 0.78 - depth * 0.31;
    const pelvisZ = 0.04 - depth * 0.04;
    const pose = makeStandingBase(pelvisY, lean, 0.16);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.16, 0, 0.38);
    // Rear shoe rests laces-down cleanly ON TOP of the flat bench cushion (z=-0.54, top y=0.441)
    pose.footR.set(-0.16, 0.505, -0.52);
    pose.footForwardR = new THREE.Vector3(0, -0.22, -0.975).normalize();
    // Point rear knee pole cleanly DOWN-FORWARD so rear knee drops toward floor instead of flipping upward!
    pose.kneePoleR.set(-0.08, -0.78, 0.62).normalize();
    pose.headForward = new THREE.Vector3(0, 0, 1);
    const shoulderY = pose.ribcage.y - 0.032 * Math.cos(lean);
    pose.handL.set(0.32, shoulderY - 0.525, pose.ribcage.z + 0.04);
    pose.handR.set(-0.32, shoulderY - 0.525, pose.ribcage.z + 0.04);
    pose.elbowPoleL.set(0.5, -0.25, -0.82).normalize();
    pose.elbowPoleR.set(-0.5, -0.25, -0.82).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _zGrip, _zGrip);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 8. Barbell Hip Thrust (Barbell seated cleanly ON hip crease + hands holding bar + tucked chin!)
  hip_thrust: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.rotation.y = Math.PI / 2;
    eq.flatBench.position.set(0, 0, -0.34);
    eq.barbell.visible = true;
    const lift = 1 - depth;
    const ribcage = new THREE.Vector3(0, 0.52, -0.14);
    const torsoAng = -0.62 + lift * 0.68; // -0.62 rad hips lowered -> +0.06 rad horizontal lockout
    const pelvis = new THREE.Vector3(
      0,
      ribcage.y + 0.44 * Math.sin(torsoAng),
      ribcage.z + 0.44 * Math.cos(torsoAng),
    );
    const spine = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);
    const torsoForward = new THREE.Vector3().crossVectors(spine, torsoRight).normalize();
    const head = ribcage.clone().addScaledVector(spine, 0.19).addScaledVector(torsoForward, 0.08);
    // Offset barbell 12.5cm cleanly along torsoForward onto front of hip crease (never cutting pelvis!)
    const barCenter = pelvis
      .clone()
      .addScaledVector(torsoForward, 0.125)
      .add(new THREE.Vector3(0, 0, 0.02));
    const handL = new THREE.Vector3(0.28, barCenter.y, barCenter.z);
    const handR = new THREE.Vector3(-0.28, barCenter.y, barCenter.z);
    positionBarBetween(eq.barbell, handR, handL);
    // Keep chin tucked gently looking forward toward knees (not thrown back at ceiling!)
    const headForward = new THREE.Vector3(0, 0.35, 0.94).normalize();
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL,
        handR,
        handGripAxisL: _xGrip,
        handGripAxisR: _xGrip,
        footL: new THREE.Vector3(0.2, 0, 0.68),
        footR: new THREE.Vector3(-0.2, 0, 0.68),
        footForwardL: new THREE.Vector3(0.1, 0, 1).normalize(),
        footForwardR: new THREE.Vector3(-0.1, 0, 1).normalize(),
        elbowPoleL: new THREE.Vector3(0.85, 0.16, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.16, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.85, 0.5).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, 0.85, 0.5).normalize(),
        headForward,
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
    const ribcage = new THREE.Vector3(0, 0.13, -0.32);
    const bridgeAng = lift * 0.54;
    const pelvis = new THREE.Vector3(
      0,
      ribcage.y + 0.44 * Math.sin(bridgeAng),
      ribcage.z + 0.44 * Math.cos(bridgeAng),
    );
    const head = new THREE.Vector3(0, 0.14, -0.52);
    const spine = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);
    const torsoForward = new THREE.Vector3().crossVectors(spine, torsoRight).normalize();
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.28, 0.04, 0.1),
        handR: new THREE.Vector3(-0.28, 0.04, 0.1),
        footL: new THREE.Vector3(0.2, 0.02, 0.46),
        footR: new THREE.Vector3(-0.2, 0.02, 0.46),
        footForwardL: new THREE.Vector3(0.08, 0, 1).normalize(),
        footForwardR: new THREE.Vector3(-0.08, 0, 1).normalize(),
        elbowPoleL: new THREE.Vector3(0.85, 0.16, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.16, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.85, 0.5).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, 0.85, 0.5).normalize(),
        headForward: new THREE.Vector3(0, 0.96, 0.28).normalize(),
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
    // Slide carriage cleanly along the 45° guide rails: anchor (0, 0.595, 0.412), dir (0, cos(0.78), sin(0.78))
    const railCos = Math.cos(0.78);
    const railSin = Math.sin(0.78);
    const slideT = -0.04 + ext * 0.43;
    const sledY = 0.595 + slideT * railCos;
    const sledZ = 0.412 + slideT * railSin;
    eq.legPressSled.position.set(0, sledY, sledZ);
    // Soles press flush against rubber tread (offset -0.042m along rail dir from sled center)
    const footY = sledY - 0.042 * railCos;
    const footZ = sledZ - 0.042 * railSin;
    const pelvis = new THREE.Vector3(0, 0.285, -0.02);
    const ribcage = new THREE.Vector3(0, 0.595, -0.33);
    const head = new THREE.Vector3(0, 0.735, -0.47);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 0.72, 0.69).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.28, 0.34, 0.04),
        handR: new THREE.Vector3(-0.28, 0.34, 0.04),
        handGripAxisL: _negY,
        handGripAxisR: _yGrip,
        footL: new THREE.Vector3(0.16, footY, footZ),
        footR: new THREE.Vector3(-0.16, footY, footZ),
        elbowPoleL: new THREE.Vector3(0.65, -0.45, -0.6).normalize(),
        elbowPoleR: new THREE.Vector3(-0.65, -0.45, -0.6).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.9, 0.25).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, 0.9, 0.25).normalize(),
        footForwardL: new THREE.Vector3(0, railSin, -railCos).normalize(),
        footForwardR: new THREE.Vector3(0, railSin, -railCos).normalize(),
      },
      phaseIndex,
      contraction01: ext,
      cycle01,
    };
  },

  // 11. Lying Leg Curl (Roller seated snugly behind Achilles/lower calves + compact front handle grip!)
  lying_leg_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.legCurlStation.visible = true;
    const curl = 1 - depth;
    const by = 0.58;
    const shinAng = 0.06 + curl * 1.82;
    const kneeY = 0.565;
    const kneeZ = -0.43;
    const footY = kneeY + Math.sin(shinAng) * 0.415;
    const footZ = kneeZ - Math.cos(shinAng) * 0.415;
    // Track roller snugly right behind Achilles/lower calf throughout full range
    eq.legCurlArm.rotation.x = Math.max(0, shinAng - 0.1);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, by, -0.01),
        ribcage: new THREE.Vector3(0, by + 0.025, 0.43),
        head: new THREE.Vector3(0, by + 0.055, 0.63),
        torsoForward: new THREE.Vector3(0, -0.998, 0.056).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.17, 0.39, 0.54),
        handR: new THREE.Vector3(-0.17, 0.39, 0.54),
        elbowPoleL: new THREE.Vector3(0.68, -0.25, 0.69).normalize(),
        elbowPoleR: new THREE.Vector3(-0.68, -0.25, 0.69).normalize(),
        footL: new THREE.Vector3(0.11, footY, footZ),
        footR: new THREE.Vector3(-0.11, footY, footZ),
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

  // 12. Standing Calf Raise (Pronounced heel drop & full tiptoe plantarflexion!)
  calf_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.calfBlock.visible = true;
    eq.calfBlock.position.set(0, 0.066, 0.14);
    const lift = 1 - depth;
    const pelvisY = 0.92 + lift * 0.14;
    const pose = makeStandingBase(pelvisY, 0, 0.14);
    pose.pelvis.z = -0.04;
    pose.ribcage.set(0, pelvisY + 0.44, -0.04);
    pose.head.set(0, pelvisY + 0.64, -0.04);
    pose.footL.set(0.14, 0.085 + lift * 0.145, -0.04);
    pose.footR.set(-0.14, 0.085 + lift * 0.145, -0.04);
    pose.footForwardL = new THREE.Vector3(0, 0.34 - lift * 0.76, 1).normalize();
    pose.footForwardR = new THREE.Vector3(0, 0.34 - lift * 0.76, 1).normalize();
    pose.handL.set(0.25, pose.pelvis.y - 0.14, 0.02);
    pose.handR.set(-0.25, pose.pelvis.y - 0.14, 0.02);
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 13. Kettlebell Swing
  kettlebell_swing: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.kettlebell.visible = true;
    const snap = 1 - depth;
    const lean = (1 - snap) * 1.0;
    const pelvisY = 0.86 - (1 - snap) * 0.13;
    const pelvisZ = -(1 - snap) * 0.23;
    const pose = makeStandingBase(pelvisY, lean, 0.28);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.28, 0, 0.04);
    pose.footR.set(-0.28, 0, 0.04);
    pose.footForwardL = new THREE.Vector3(0.32, 0, 0.95).normalize();
    pose.footForwardR = new THREE.Vector3(-0.32, 0, 0.95).normalize();
    pose.kneePoleL.set(0.42, 0.12, 0.9).normalize();
    pose.kneePoleR.set(-0.42, 0.12, 0.9).normalize();
    const shoulderMidY = pose.ribcage.y - 0.032 * Math.cos(lean);
    const shoulderMidZ = pose.ribcage.z - 0.032 * Math.sin(lean);
    // Authentic StrongFirst backswing hike deep between upper inner thighs (-0.78 rad) -> chest-height float (+1.48 rad)!
    const swingAng = -0.78 + snap * 2.26;
    const armLen = 0.515;
    const kbY = shoulderMidY - armLen * Math.cos(swingAng);
    const kbZ = shoulderMidZ + armLen * Math.sin(swingAng);
    pose.handL.set(0.055, kbY, kbZ);
    pose.handR.set(-0.055, kbY, kbZ);
    applyBarGrip(pose, 'pronated');
    pose.elbowPoleL.set(0.18, -0.35, -0.92).normalize();
    pose.elbowPoleR.set(-0.18, -0.35, -0.92).normalize();
    const kbGripPos = new THREE.Vector3(0, kbY, kbZ);
    const handleUpDir = new THREE.Vector3(0, shoulderMidY - kbY, shoulderMidZ - kbZ).normalize();
    positionKettlebellAtHand(eq.kettlebell, kbGripPos, handleUpDir, new THREE.Vector3(0, 0, 1));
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
    const shoulderY = pose.ribcage.y - 0.032 * Math.cos(lean);
    const shoulderZ = pose.ribcage.z - 0.032 * Math.sin(lean);
    const armAng = 0.15 + depth * 1.4;
    pose.handL.set(0.21, shoulderY - 0.48 * Math.cos(armAng), shoulderZ + 0.48 * Math.sin(armAng));
    pose.handR.set(-0.21, shoulderY - 0.48 * Math.cos(armAng), shoulderZ + 0.48 * Math.sin(armAng));
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    pose.kneePoleL.set(0.28, 0.15, 0.95).normalize();
    pose.kneePoleR.set(-0.28, 0.15, 0.95).normalize();
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 15. Dumbbell Sumo Squat (Wide Flared Stance + Vertical DB Between Legs, Clean Forearm-Thigh Clearance!)
  sumo_squat: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    const pelvisY = 0.82 - depth * 0.38;
    const lean = 0.04 + depth * 0.22;
    const pose = makeStandingBase(pelvisY, lean, 0.4);
    pose.footL.set(0.4, 0, 0.04);
    pose.footR.set(-0.4, 0, 0.04);
    pose.footForwardL = new THREE.Vector3(0.68, 0, 0.73).normalize();
    pose.footForwardR = new THREE.Vector3(-0.68, 0, 0.73).normalize();
    pose.kneePoleL.set(0.75, 0.15, 0.64).normalize();
    pose.kneePoleR.set(-0.75, 0.15, 0.64).normalize();
    const hy = pelvisY - 0.1;
    pose.handL.set(0.044, hy, 0.14);
    pose.handR.set(-0.044, hy, 0.14);
    pose.handGripAxisL = new THREE.Vector3(0, 0, -1);
    pose.handGripAxisR = new THREE.Vector3(0, 0, 1);
    eq.dumbbellL.position.set(0, hy - 0.052, 0.14);
    eq.dumbbellL.rotation.set(0, 0, Math.PI / 2);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 16. Zercher Squat (Barbell Cradled Snugly in Elbow Crooks!)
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
    const shoulderY = pose.ribcage.y - 0.032 * Math.cos(lean);
    const shoulderZ = pose.ribcage.z - 0.032 * Math.sin(lean);
    const shoulderL = new THREE.Vector3(RIG_DIMS.shoulderHalfWidth, shoulderY, shoulderZ);
    const shoulderR = new THREE.Vector3(-RIG_DIMS.shoulderHalfWidth, shoulderY, shoulderZ);
    // Hands clasped up near chest so forearms fold cleanly around the barbell seated in elbow crooks
    pose.handL.set(0.09, shoulderY - 0.02, shoulderZ + 0.2);
    pose.handR.set(-0.09, shoulderY - 0.02, shoulderZ + 0.2);
    pose.handPostureL = 'fist';
    pose.handPostureR = 'fist';
    pose.elbowPoleL.set(0.22, -0.78, 0.58).normalize();
    pose.elbowPoleR.set(-0.22, -0.78, 0.58).normalize();
    const elbowL = solveTwoBoneIK(
      shoulderL,
      pose.handL,
      RIG_DIMS.upperArm,
      RIG_DIMS.forearm,
      pose.elbowPoleL,
    );
    const elbowR = solveTwoBoneIK(
      shoulderR,
      pose.handR,
      RIG_DIMS.upperArm,
      RIG_DIMS.forearm,
      pose.elbowPoleR,
    );
    const barL = elbowL.clone().add(new THREE.Vector3(0, 0.025, 0.035));
    const barR = elbowR.clone().add(new THREE.Vector3(0, 0.025, 0.035));
    positionBarBetween(eq.barbell, barR, barL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 17. Barbell Box Squat (Sit Back Onto Plyo Box with Dead-Stop Pause!)
  box_squat: ({ depth, phaseIndex, cycle01, eq }) => {
    const box = eq.use('plyoBox');
    box.root.position.set(0, 0, -0.44);
    eq.barbell.visible = true;
    const pelvisY = 0.845 - depth * 0.285;
    const pelvisZ = -depth * 0.3;
    const lean = 0.06 + depth * 0.32;
    const pose = makeStandingBase(pelvisY, lean, 0.26);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.26, 0, 0.16);
    pose.footR.set(-0.26, 0, 0.16);
    pose.footForwardL = new THREE.Vector3(0.28, 0, 0.96).normalize();
    pose.footForwardR = new THREE.Vector3(-0.28, 0, 0.96).normalize();
    pose.kneePoleL.set(0.35, 0.15, 0.92).normalize();
    pose.kneePoleR.set(-0.35, 0.15, 0.92).normalize();
    pose.handL.set(0.36, pose.ribcage.y + 0.06, pose.ribcage.z - 0.09);
    pose.handR.set(-0.36, pose.ribcage.y + 0.06, pose.ribcage.z - 0.09);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    pose.elbowPoleL.set(0.28, -0.82, -0.5).normalize();
    pose.elbowPoleR.set(-0.28, -0.82, -0.5).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 18. Machine Hack Squat (45° Linear Sled — Hands Gripping Real Shoulder-Pad Handles + Shoulders Under Pads!)
  hack_squat: ({ depth, phaseIndex, cycle01, eq }) => {
    const hack = eq.use('hackSquat');
    const railY = Math.cos(0.66);
    const railZ = -Math.sin(0.66);
    const s = 0.125 - depth * 0.34;
    const sledPos = new THREE.Vector3(0, 0.835 + s * railY, -0.138 + s * railZ);
    hack.sled.position.copy(sledPos);
    const nBack = new THREE.Vector3(0, Math.cos(0.92), Math.sin(0.92));
    const uBack = new THREE.Vector3(0, Math.sin(0.92), -Math.cos(0.92));
    // Seat back flush on backrest with shoulders tucked directly underneath twin shoulder pads (sled local y=+0.34)
    const pelvis = sledPos.clone().addScaledVector(uBack, -0.17).addScaledVector(nBack, 0.135);
    const ribcage = sledPos.clone().addScaledVector(uBack, 0.27).addScaledVector(nBack, 0.135);
    const head = sledPos.clone().addScaledVector(uBack, 0.47).addScaledVector(nBack, 0.135);
    // Exact world coordinates of the forward shoulder-pad rubber grab handles (sled local ±0.22, +0.28, +0.17)
    const handL = new THREE.Vector3(0.22, sledPos.y + 0.28, sledPos.z + 0.17);
    const handR = new THREE.Vector3(-0.22, sledPos.y + 0.28, sledPos.z + 0.17);
    const footFwd = new THREE.Vector3(0, Math.cos(0.72), Math.sin(0.72)).normalize();
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: nBack.clone(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        handGripAxisL: _zGrip,
        handGripAxisR: _negZ,
        footL: new THREE.Vector3(0.17, 0.28, 0.635),
        footR: new THREE.Vector3(-0.17, 0.28, 0.635),
        elbowPoleL: new THREE.Vector3(0.42, -0.78, 0.46).normalize(),
        elbowPoleR: new THREE.Vector3(-0.42, -0.78, 0.46).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.85, 0.5).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, 0.85, 0.5).normalize(),
        footForwardL: footFwd,
        footForwardR: footFwd.clone(),
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 19. Bodyweight Sissy Squat (Hips Locked Straight, Heels Raised, Knees Gliding Forward!)
  pendulum_sissy_squat: ({ depth, phaseIndex, cycle01 }) => {
    const leanBack = -depth * 0.68;
    const pelvisY = 0.86 - depth * 0.24;
    const pelvisZ = -0.1 + depth * 0.04;
    const pose = makeStandingBase(pelvisY, leanBack, 0.16);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(leanBack), pelvisZ + 0.44 * Math.sin(leanBack));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(leanBack), pelvisZ + 0.64 * Math.sin(leanBack));
    pose.torsoForward.set(0, -Math.sin(leanBack), Math.cos(leanBack)).normalize();
    pose.footL.set(0.16, 0.02 + depth * 0.09, -0.14);
    pose.footR.set(-0.16, 0.02 + depth * 0.09, -0.14);
    pose.footForwardL = new THREE.Vector3(0, -0.08 - depth * 0.48, 1).normalize();
    pose.footForwardR = new THREE.Vector3(0, -0.08 - depth * 0.48, 1).normalize();
    pose.headForward = new THREE.Vector3(0, 0.12, 0.99).normalize();
    const shoulderY = pose.ribcage.y - 0.032 * Math.cos(leanBack);
    const shoulderZ = pose.ribcage.z - 0.032 * Math.sin(leanBack);
    const armAng = 0.2 + depth * 1.15;
    pose.handL.set(0.22, shoulderY - 0.46 * Math.cos(armAng), shoulderZ + 0.46 * Math.sin(armAng));
    pose.handR.set(-0.22, shoulderY - 0.46 * Math.cos(armAng), shoulderZ + 0.46 * Math.sin(armAng));
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 20. Seated Leg Extension Machine
  leg_extension: ({ depth, phaseIndex, cycle01, eq }) => {
    const legM = eq.use('legExtMachine');
    legM.lapPad.visible = false;
    const ext = 1 - depth;
    const pose = makeSeatedBase(0.595, -0.04, -0.18, 0.28, 0.14);
    const shinAng = -1.58 + ext * 1.48;
    const kneeY = 0.57;
    const kneeZ = 0.25;
    pose.footL.set(0.13, kneeY + Math.sin(shinAng) * 0.39, kneeZ + Math.cos(shinAng) * 0.39);
    pose.footR.set(-0.13, kneeY + Math.sin(shinAng) * 0.39, kneeZ + Math.cos(shinAng) * 0.39);
    pose.handL.set(0.26, 0.56, 0.05);
    pose.handR.set(-0.26, 0.56, 0.05);
    applyThumbGrip(pose, _zGrip, _zGrip);
    pose.footForwardL = new THREE.Vector3(0, Math.cos(shinAng), -Math.sin(shinAng)).normalize();
    pose.footForwardR = new THREE.Vector3(0, Math.cos(shinAng), -Math.sin(shinAng)).normalize();
    // Roller presses cleanly IN FRONT OF lower shins throughout extension!
    legM.arm.rotation.x = -(shinAng + Math.PI / 2) - (0.14 + ext * 0.14);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 21. Smith Machine Squat (Feet Slightly Ahead, Vertical Rail Track!)
  smith_machine_squat: ({ depth, phaseIndex, cycle01, eq }) => {
    const smith = eq.use('smithRack');
    const pelvisY = 0.84 - depth * 0.41;
    const pelvisZ = 0.02 - depth * 0.04;
    const lean = 0.04 + depth * 0.12;
    const pose = makeStandingBase(pelvisY, lean, 0.2);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.2, 0, 0.18);
    pose.footR.set(-0.2, 0, 0.18);
    const barY = pose.ribcage.y + 0.06;
    smith.bar.position.set(0, barY, 0.04);
    pose.handL.set(0.36, barY, 0.04);
    pose.handR.set(-0.36, barY, 0.04);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    pose.elbowPoleL.set(0.28, -0.82, -0.5).normalize();
    pose.elbowPoleR.set(-0.28, -0.82, -0.5).normalize();
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 22. Landmine Front Squat (True Circular Bar Arc + Elbows Clear of Thorax!)
  landmine_squat: ({ depth, phaseIndex, cycle01, eq }) => {
    const lm = eq.use('landmine');
    lm.root.rotation.y = Math.PI;
    lm.root.position.set(0, 0, 0.5);
    const pelvisY = 0.86 - depth * 0.4;
    const pelvisZ = -0.06 - depth * 0.36;
    const lean = 0.06 + depth * 0.18;
    const pose = makeStandingBase(pelvisY, lean, 0.22);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.22, 0, -0.14);
    pose.footR.set(-0.22, 0, -0.14);
    pose.footForwardL = new THREE.Vector3(0.24, 0, 0.97).normalize();
    pose.footForwardR = new THREE.Vector3(-0.24, 0, 0.97).normalize();
    pose.kneePoleL.set(0.28, 0.15, 0.95).normalize();
    pose.kneePoleR.set(-0.28, 0.15, 0.95).normalize();
    // Solve exact circular arc (radius 1.52m) from floor pivot at world (0, 0.08, 1.28)
    const tipY = pose.ribcage.y - 0.05;
    const dyArc = tipY - 0.08;
    const dzArc = Math.sqrt(Math.max(0.01, 1.52 * 1.52 - dyArc * dyArc));
    const tipZ = 1.28 - dzArc;
    pose.handL.set(0.06, tipY, tipZ);
    pose.handR.set(-0.06, tipY, tipZ);
    pose.elbowPoleL.set(0.58, -0.68, 0.44).normalize();
    pose.elbowPoleR.set(-0.58, -0.68, 0.44).normalize();
    const localTip = new THREE.Vector3(0, tipY, 0.5 - tipZ);
    positionLandmineTo(lm, localTip);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 23. Dumbbell Reverse Lunge (Active Backward Step + Natural Hanging Arms!)
  reverse_lunge: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const drop = depth * 0.33;
    const pose = makeStandingBase(0.85 - drop, 0.08 + depth * 0.12, 0.16);
    pose.footL.set(0.15, 0, 0.22);
    pose.footR.set(-0.15, 0.02 + depth * 0.095, 0.06 - depth * 0.56);
    pose.footForwardR = new THREE.Vector3(0, -depth * 0.55, 1).normalize();
    pose.handL.set(0.29, pose.ribcage.y - 0.54, 0.04);
    pose.handR.set(-0.29, pose.ribcage.y - 0.54, 0.04);
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _zGrip, _zGrip);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 24. Lateral Side Lunge (Stationary wide planted stance — zero foot sliding & clean thigh clearance!)
  lateral_lunge: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const shiftX = 0.06 + depth * 0.28;
    const pelvisY = 0.78 - depth * 0.24;
    const lean = 0.06 + depth * 0.34;
    const pose = makeStandingBase(pelvisY, lean, 0.22);
    pose.pelvis.set(shiftX, pelvisY, -depth * 0.16);
    pose.ribcage.set(
      shiftX,
      pelvisY + 0.44 * Math.cos(lean),
      -depth * 0.16 + 0.44 * Math.sin(lean),
    );
    pose.head.set(shiftX, pelvisY + 0.64 * Math.cos(lean), -depth * 0.16 + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    // Both feet stay firmly planted in a wide lateral-lunge stance (zero ground sliding, full reach!)
    pose.footL.set(0.42, 0, 0.04);
    pose.footR.set(-0.34, 0, 0.04);
    const shoulderY = pose.ribcage.y - 0.032 * Math.cos(lean);
    const shoulderZ = pose.ribcage.z - 0.032 * Math.sin(lean);
    pose.handL.set(shiftX + 0.3, shoulderY - 0.44, shoulderZ + 0.2);
    pose.handR.set(shiftX - 0.18, shoulderY - 0.44, shoulderZ + 0.24);
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _zGrip, _zGrip);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 25. Curtsy Lunge (True Diagonal Rear Cross-Step Behind Front Leg + Zero Thigh/Dumbbell Clip!)
  curtsy_lunge: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const drop = depth * 0.31;
    const pose = makeStandingBase(0.85 - drop, 0.08 + depth * 0.12, 0.16);
    pose.footL.set(0.13, 0, 0.24);
    // Right foot crosses unmistakably diagonally behind left leg (+X, -Z) with planted toes!
    pose.footR.set(-0.12 + depth * 0.52, depth * 0.115, 0.02 - depth * 0.56);
    pose.footForwardR = new THREE.Vector3(0.32, -depth * 0.52, 0.8).normalize();
    pose.kneePoleR.set(0.18 * depth, 0.1, 0.98).normalize();
    pose.handL.set(0.32, pose.ribcage.y - 0.54, 0.02);
    pose.handR.set(-0.31, pose.ribcage.y - 0.54, 0.02);
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _zGrip, _zGrip);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 26. Weighted Box Step-Up
  step_up: ({ depth, phaseIndex, cycle01, eq }) => {
    const box = eq.use('plyoBox');
    box.root.position.set(0, 0, 0.42);
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const rise = 1 - depth;
    const pelvisY = 0.8 + rise * 0.54;
    const pelvisZ = -0.12 + rise * 0.46;
    const lean = 0.24 * (1 - rise);
    const pose = makeStandingBase(pelvisY, lean, 0.16);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.14, 0.515, 0.36); // working foot anchored cleanly atop plyo box!
    const trailY = Math.pow(rise, 0.55) * 0.515 + Math.sin(rise * Math.PI) * 0.12;
    const trailZ = -0.24 + Math.pow(rise, 2.4) * 0.6;
    pose.footR.set(-0.14, trailY, trailZ);
    const shoulderY = pose.ribcage.y - 0.032 * Math.cos(lean);
    pose.handL.set(0.28, shoulderY - 0.535, pose.ribcage.z + 0.02);
    pose.handR.set(-0.28, shoulderY - 0.535, pose.ribcage.z + 0.02);
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _zGrip, _zGrip);
    return { pose, phaseIndex, contraction01: rise, cycle01 };
  },

  // 27. Single-Leg Pistol Squat
  pistol_squat: ({ depth, phaseIndex, cycle01 }) => {
    const pelvisY = 0.85 - depth * 0.48;
    const pelvisZ = -depth * 0.19;
    const lean = 0.06 + depth * 0.38;
    const pose = makeStandingBase(pelvisY, lean, 0.14);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.1, 0, 0.02); // standing leg planted
    // Free right leg extended cleanly ahead within anatomical leg reach!
    pose.footR.set(-0.14, 0.26 - depth * 0.04, pelvisZ + 0.48 + depth * 0.24);
    pose.footForwardR = new THREE.Vector3(0, 0.9, 0.44).normalize();
    pose.kneePoleR.set(0, 1, 0);
    const shoulderY = pose.ribcage.y - 0.032 * Math.cos(lean);
    const shoulderZ = pose.ribcage.z - 0.032 * Math.sin(lean);
    pose.handL.set(0.2, shoulderY - 0.1, shoulderZ + 0.47);
    pose.handR.set(-0.2, shoulderY - 0.1, shoulderZ + 0.47);
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 28. Isometric Wall Sit
  wall_sit: ({ cycle01, phaseIndex, eq }) => {
    eq.use('studioWall');
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.01;
    const pose = makeSeatedBase(0.46 + breathe, -0.275, 0, 0.14, 0.18);
    pose.handL.set(0.2, 0.56 + breathe, 0.04);
    pose.handR.set(-0.2, 0.56 + breathe, 0.04);
    pose.elbowPoleL.set(0.65, -0.74, 0.16).normalize();
    pose.elbowPoleR.set(-0.65, -0.74, 0.16).normalize();
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    return { pose, phaseIndex, contraction01: 0.8 + breathe * 12, cycle01 };
  },

  // 29. Sumo Barbell Deadlift (Wide Stance, Flared Toes, Arms Inside Knees!)
  sumo_deadlift: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pelvisY = 0.805 - depth * 0.345;
    const pelvisZ = -depth * 0.22;
    const lean = 0.04 + depth * 0.68; // much more upright than conventional!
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
    const shoulderY = pose.ribcage.y - 0.032 * Math.cos(lean);
    const barY = shoulderY - 0.515;
    const barZ = 0.17;
    pose.handL.set(0.18, barY, barZ); // narrow grip inside knees!
    pose.handR.set(-0.18, barY, barZ);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 30. Trap Bar Deadlift (Standing Inside Hex Frame!)
  trap_bar_deadlift: ({ depth, phaseIndex, cycle01, eq }) => {
    const trap = eq.use('trapBar');
    const pelvisY = 0.85 - depth * 0.34;
    const pelvisZ = -depth * 0.22;
    const lean = 0.04 + depth * 0.74;
    const pose = makeStandingBase(pelvisY, lean, 0.18);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    const shoulderY = pose.ribcage.y - 0.032 * Math.cos(lean);
    const barY = shoulderY - 0.51;
    const barZ = 0.02 + depth * 0.03;
    pose.handL.set(0.34, barY, barZ);
    pose.handR.set(-0.34, barY, barZ);
    pose.handRollL = Math.PI / 2;
    pose.handRollR = -Math.PI / 2;
    trap.root.position.set(0, barY - 0.085, barZ);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 31. Dumbbell Romanian Deadlift
  dumbbell_rdl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pelvisY = 0.86 - depth * 0.09;
    const pelvisZ = -depth * 0.24;
    const lean = 0.04 + depth * 1.16;
    const pose = makeStandingBase(pelvisY, lean, 0.16);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    const shoulderY = pose.ribcage.y - 0.032 * Math.cos(lean);
    const shoulderZ = pose.ribcage.z - 0.032 * Math.sin(lean);
    const y = shoulderY - 0.52;
    const z = Math.max(0.14, shoulderZ + 0.02);
    pose.handL.set(0.25, y, z);
    pose.handR.set(-0.25, y, z);
    const rdlThumbL = new THREE.Vector3(-0.95, 0, 0.3).normalize();
    const rdlThumbR = new THREE.Vector3(0.95, 0, 0.3).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, rdlThumbL, rdlThumbR);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 32. Single-Leg Dumbbell RDL (Crisp Horizontal T-Balance!)
  single_leg_rdl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellR.visible = true;
    const lean = 0.05 + depth * 1.38;
    const pelvisY = 0.85 - depth * 0.05;
    const pose = makeStandingBase(pelvisY, lean, 0.14);
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.08, 0, 0.02); // planted standing leg
    // Right leg sweeps razor-straight behind in exact alignment with torso (true horizontal T-balance!)
    pose.footR.set(-0.1, pelvisY - 0.82 * Math.cos(lean), -0.82 * Math.sin(lean));
    pose.kneePoleR.set(-0.1, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footForwardR = new THREE.Vector3(
      0,
      -Math.sin(lean) * 0.75 - 0.15,
      Math.cos(lean) * 0.85,
    ).normalize();
    const shoulderY = pose.ribcage.y - 0.032 * Math.cos(lean);
    const shoulderZ = pose.ribcage.z - 0.032 * Math.sin(lean);
    pose.handR.set(-0.27, shoulderY - 0.49, shoulderZ + 0.08);
    pose.handL.set(0.32, shoulderY - 0.32, shoulderZ - 0.04);
    pose.handPostureL = 'neutral';
    syncDumbbellToGrip(pose, 'R', eq.dumbbellR, _zGrip);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 33. Stiff-Leg Barbell Deadlift (High Hips, Deep Floor Reach!)
  stiff_leg_deadlift: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pelvisY = 0.86 - depth * 0.12;
    const pelvisZ = -depth * 0.22;
    const lean = 0.04 + depth * 1.42;
    const pose = makeStandingBase(pelvisY, lean, 0.15);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    const shoulderY = pose.ribcage.y - 0.032 * Math.cos(lean);
    const shoulderZ = pose.ribcage.z - 0.032 * Math.sin(lean);
    const barY = shoulderY - 0.515;
    const barZ = Math.max(0.15, shoulderZ + 0.02);
    pose.handL.set(0.26, barY, barZ);
    pose.handR.set(-0.26, barY, barZ);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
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
      .addScaledVector(upDir, 0.05)
      .addScaledVector(backDir, 0.1);
    pose.handL.set(0.36, barCenter.y, barCenter.z);
    pose.handR.set(-0.36, barCenter.y, barCenter.z);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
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
    const pose = makeSeatedBase(0.595, -0.06, -0.06, 0.3, 0.14);
    // Start extended forward (-0.14) -> deep hamstring curl under seat (-1.88) keeping thighs clear below lapPad!
    const shinAng = -0.14 - curl * 1.74;
    const kneeY = 0.53;
    const kneeZ = 0.32;
    pose.footL.set(0.13, kneeY + Math.sin(shinAng) * 0.425, kneeZ + Math.cos(shinAng) * 0.425);
    pose.footR.set(-0.13, kneeY + Math.sin(shinAng) * 0.425, kneeZ + Math.cos(shinAng) * 0.425);
    pose.handL.set(0.26, 0.56, 0.05);
    pose.handR.set(-0.26, 0.56, 0.05);
    applyThumbGrip(pose, _zGrip, _zGrip);
    pose.footForwardL = new THREE.Vector3(0, Math.cos(shinAng), -Math.sin(shinAng)).normalize();
    pose.footForwardR = new THREE.Vector3(0, Math.cos(shinAng), -Math.sin(shinAng)).normalize();
    legM.arm.rotation.x = -(shinAng + Math.PI / 2) + 0.16;
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 36. Nordic Hamstring Curl (Floor Ankle-Anchor Restraint + Grounded Toes + Rigid Eccentric Lean!)
  nordic_hamstring_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    eq.use('nordicAnchor');
    const ang = 0.08 + depth * 1.1;
    const kneeY = 0.135;
    const kneeZ = -0.17;
    const pelvis = new THREE.Vector3(0, kneeY + Math.cos(ang) * 0.42, kneeZ + Math.sin(ang) * 0.42);
    const ribcage = new THREE.Vector3(
      0,
      kneeY + Math.cos(ang) * 0.86,
      kneeZ + Math.sin(ang) * 0.86,
    );
    const head = new THREE.Vector3(0, kneeY + Math.cos(ang) * 1.06, kneeZ + Math.sin(ang) * 1.06);
    const footFwd = new THREE.Vector3(0, -0.94, 0.34).normalize();
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(ang), Math.cos(ang)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.22, Math.max(0.08, ribcage.y - 0.14), ribcage.z + 0.24),
        handR: new THREE.Vector3(-0.22, Math.max(0.08, ribcage.y - 0.14), ribcage.z + 0.24),
        handPostureL: 'neutral',
        handPostureR: 'neutral',
        // Heels tucked cleanly beneath the nordicAnchor foam roller (y=0.225, z=-0.56) with toes planted flush on mat!
        footL: new THREE.Vector3(0.13, 0.145, -0.56),
        footR: new THREE.Vector3(-0.13, 0.145, -0.56),
        elbowPoleL: new THREE.Vector3(0.5, -0.5, -0.7).normalize(),
        elbowPoleR: new THREE.Vector3(-0.5, -0.5, -0.7).normalize(),
        kneePoleL: new THREE.Vector3(0, -0.92, 0.39).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.92, 0.39).normalize(),
        footForwardL: footFwd,
        footForwardR: footFwd.clone(),
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 37. Glute-Ham Raise (GHD / Roman Chair)
  glute_ham_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('romanChair');
    const curl = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.85 + curl * 0.06, 0.13 - curl * 0.1);
    const ang = 1.48 - curl * 1.24; // horizontal extension -> upright glute-ham contraction!
    const spineDir = new THREE.Vector3(0, Math.cos(ang), Math.sin(ang));
    const torsoForward = new THREE.Vector3(0, -Math.sin(ang), Math.cos(ang)).normalize();
    const ribcage = pelvis.clone().addScaledVector(spineDir, 0.44);
    const head = pelvis.clone().addScaledVector(spineDir, 0.64);
    const handBase = ribcage
      .clone()
      .addScaledVector(spineDir, -0.06)
      .addScaledVector(torsoForward, 0.18);
    const footFwd = new THREE.Vector3(0, -0.66, 0.75).normalize();
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: handBase.clone().add(new THREE.Vector3(0.12, 0, 0)),
        handR: handBase.clone().add(new THREE.Vector3(-0.12, 0, 0)),
        footL: new THREE.Vector3(0.14, 0.2, -0.41),
        footR: new THREE.Vector3(-0.14, 0.2, -0.41),
        footForwardL: footFwd,
        footForwardR: footFwd.clone(),
        elbowPoleL: new THREE.Vector3(0.72, -0.5, 0.48).normalize(),
        elbowPoleR: new THREE.Vector3(-0.72, -0.5, 0.48).normalize(),
        kneePoleL: new THREE.Vector3(0, -0.82, 0.57).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.82, 0.57).normalize(),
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
    const ballZ = 0.84 - curl * 0.28;
    ball.root.position.set(0, 0.32, ballZ);
    ball.root.rotation.set(0, 0, 0);
    const ribcage = new THREE.Vector3(0, 0.13, -0.34);
    const bridgeAng = 0.36 + curl * 0.24;
    const pelvis = new THREE.Vector3(
      0,
      ribcage.y + 0.44 * Math.sin(bridgeAng),
      ribcage.z + 0.44 * Math.cos(bridgeAng),
    );
    const head = new THREE.Vector3(0, 0.14, -0.54);
    const spine = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);
    const torsoForward = new THREE.Vector3().crossVectors(spine, torsoRight).normalize();
    const footFwd = new THREE.Vector3(0, 0.88, 0.48).normalize();
    const heelZ = ballZ - 0.08 + curl * 0.04;
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.32, 0.04, -0.06),
        handR: new THREE.Vector3(-0.32, 0.04, -0.06),
        footL: new THREE.Vector3(0.11, 0.665, heelZ),
        footR: new THREE.Vector3(-0.11, 0.665, heelZ),
        footForwardL: footFwd,
        footForwardR: footFwd.clone(),
        elbowPoleL: new THREE.Vector3(0.85, 0.16, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.16, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.9, 0.4).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.9, 0.4).normalize(),
        headForward: new THREE.Vector3(0, 0.96, 0.28).normalize(),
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
    const ribcage = new THREE.Vector3(0, 0.13, -0.32);
    const bridgeAng = lift * 0.56;
    const pelvis = new THREE.Vector3(
      0,
      ribcage.y + 0.44 * Math.sin(bridgeAng),
      ribcage.z + 0.44 * Math.cos(bridgeAng),
    );
    const head = new THREE.Vector3(0, 0.14, -0.52);
    const spine = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);
    const torsoForward = new THREE.Vector3().crossVectors(spine, torsoRight).normalize();
    const freeLegAng = bridgeAng + 0.32;
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.28, 0.04, 0.1),
        handR: new THREE.Vector3(-0.28, 0.04, 0.1),
        footL: new THREE.Vector3(0.18, 0.02, 0.46),
        footForwardL: new THREE.Vector3(0.06, 0, 1).normalize(),
        // Free right leg extended straight in line with bridged torso!
        footR: new THREE.Vector3(
          -0.14,
          pelvis.y + 0.74 * Math.sin(freeLegAng),
          pelvis.z + 0.74 * Math.cos(freeLegAng),
        ),
        footForwardR: new THREE.Vector3(0, 0.85, -0.52).normalize(),
        elbowPoleL: new THREE.Vector3(0.85, 0.16, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.16, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.85, 0.5).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.8, 0.6).normalize(),
        headForward: new THREE.Vector3(0, 0.96, 0.28).normalize(),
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
    const lean = (1 - snap) * 1.0;
    const pelvisY = 0.86 - (1 - snap) * 0.13;
    const pelvisZ = -(1 - snap) * 0.22;
    const pose = makeStandingBase(pelvisY, lean, 0.28);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.footL.set(0.28, 0, 0.04);
    pose.footR.set(-0.28, 0, 0.04);
    pose.footForwardL = new THREE.Vector3(0.32, 0, 0.95).normalize();
    pose.footForwardR = new THREE.Vector3(-0.32, 0, 0.95).normalize();
    pose.kneePoleL.set(0.42, 0.12, 0.9).normalize();
    pose.kneePoleR.set(-0.42, 0.12, 0.9).normalize();
    const shoulderMidY = pose.ribcage.y - 0.032 * Math.cos(lean);
    const shoulderMidZ = pose.ribcage.z - 0.032 * Math.sin(lean);
    const armAng = -0.26 + snap * 0.58;
    const hy = shoulderMidY - 0.49 * Math.cos(armAng);
    const hz = shoulderMidZ + 0.49 * Math.sin(armAng);
    pose.handL.set(0.055, hy, hz);
    pose.handR.set(-0.055, hy, hz);
    pose.elbowPoleL.set(0.12, -0.35, 0.93).normalize();
    pose.elbowPoleR.set(-0.12, -0.35, 0.93).normalize();
    const swivelLocal = toTowerLocal(eq, new THREE.Vector3(0, hy - 0.04, hz - 0.16));
    positionCableRope(eq, swivelLocal, toTowerLocal(eq, pose.handL), toTowerLocal(eq, pose.handR));
    eq.cableStack.position.y = 0.54 + snap * 0.4;
    positionCableStrands(eq.cableStrands, [new THREE.Vector3(0, 0.2, 0.98), swivelLocal]);
    return { pose, phaseIndex, contraction01: snap, cycle01 };
  },

  // 41. Cable Glute Kickback (Both hands braced solidly on cable tower uprights + crisp straight-leg hip extension!)
  cable_glute_kickback: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    const kick = 1 - depth;
    const zShift = 0.44;
    const pose = makeStandingBase(0.86, 0.32, 0.14);
    pose.pelvis.z = zShift;
    pose.ribcage.set(0, 0.86 + 0.44 * Math.cos(0.32), zShift + 0.44 * Math.sin(0.32));
    pose.head.set(0, 0.86 + 0.64 * Math.cos(0.32), zShift + 0.64 * Math.sin(0.32));
    pose.footL.set(0.12, 0, zShift + 0.02);
    const legAng = kick * 0.88;
    pose.footR.set(-0.14, 0.86 - Math.cos(legAng) * 0.82, zShift - Math.sin(legAng) * 0.82);
    pose.footForwardR = new THREE.Vector3(0, -Math.sin(legAng) * 0.6, Math.cos(legAng)).normalize();
    // Grip both steel cable-tower uprights cleanly at (±0.34, 1.15, 1.05)!
    pose.handL.set(0.34, 1.15, 1.05);
    pose.handR.set(-0.34, 1.15, 1.05);
    pose.handGripAxisL = _negY;
    pose.handGripAxisR = _yGrip;
    eq.cableStack.position.y = 0.54 + kick * 0.34;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 0.2, 0.98),
      pose.footR.clone().add(new THREE.Vector3(0, 0.06, 0)),
    ]);
    return { pose, phaseIndex, contraction01: kick, cycle01 };
  },

  // 42. Seated Hip Abduction Machine (Wide, unmistakably clear hip abduction ROM!)
  hip_abduction_machine: ({ depth, phaseIndex, cycle01, eq }) => {
    const hipM = eq.use('hipMachine');
    hipM.setMode('abduction');
    const open = 1 - depth;
    const ang = 0.08 + open * 0.72;
    hipM.armL.rotation.y = ang + 0.12;
    hipM.armR.rotation.y = -(ang + 0.12);
    const pose = makeSeatedBase(0.615, -0.19, -0.16, 0.3, 0.16);
    const fx = 0.12 - 0.055 * Math.cos(ang) + 0.38 * Math.sin(ang);
    const fz = -0.06 + 0.055 * Math.sin(ang) + 0.38 * Math.cos(ang);
    pose.footL.set(fx, 0.2, fz);
    pose.footR.set(-fx, 0.2, fz);
    pose.kneePoleL.set(Math.sin(ang) * 0.94, 0.34, Math.cos(ang) * 0.94).normalize();
    pose.kneePoleR.set(-Math.sin(ang) * 0.94, 0.34, Math.cos(ang) * 0.94).normalize();
    pose.handL.set(0.28, 0.56, -0.14);
    pose.handR.set(-0.28, 0.56, -0.14);
    applyThumbGrip(pose, _zGrip, _zGrip);
    return { pose, phaseIndex, contraction01: open, cycle01 };
  },

  // 43. Seated Hip Adduction Machine (Wide start -> full inner-thigh adduction squeeze!)
  hip_adduction_machine: ({ depth, phaseIndex, cycle01, eq }) => {
    const hipM = eq.use('hipMachine');
    hipM.setMode('adduction');
    const squeeze = 1 - depth;
    const ang = 0.78 - squeeze * 0.68;
    hipM.armL.rotation.y = ang - 0.06;
    hipM.armR.rotation.y = -(ang - 0.06);
    const pose = makeSeatedBase(0.615, -0.19, -0.16, 0.3, 0.16);
    const fx = 0.12 - 0.055 * Math.cos(ang) + 0.38 * Math.sin(ang);
    const fz = -0.06 + 0.055 * Math.sin(ang) + 0.38 * Math.cos(ang);
    pose.footL.set(fx, 0.2, fz);
    pose.footR.set(-fx, 0.2, fz);
    pose.kneePoleL.set(Math.sin(ang) * 0.94, 0.34, Math.cos(ang) * 0.94).normalize();
    pose.kneePoleR.set(-Math.sin(ang) * 0.94, 0.34, Math.cos(ang) * 0.94).normalize();
    pose.handL.set(0.28, 0.56, -0.14);
    pose.handR.set(-0.28, 0.56, -0.14);
    applyThumbGrip(pose, _zGrip, _zGrip);
    return { pose, phaseIndex, contraction01: squeeze, cycle01 };
  },

  // 44. Banded Clamshell (Feet & heels stay GLUED together while top knee hinges open with mid-thigh mini-band!)
  banded_clamshell: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const band = eq.use('resistanceBand');
    const open = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.24, -0.06);
    const ribcage = new THREE.Vector3(0, 0.26, 0.38);
    const head = new THREE.Vector3(0, 0.29, 0.58);
    // Feet stay stacked & glued together with clean shoe clearance throughout the clamshell hinge!
    const footL = new THREE.Vector3(0.08, 0.19, -0.52);
    const footR = new THREE.Vector3(0.08, 0.09, -0.52);
    const kneePoleL = new THREE.Vector3(
      Math.cos(0.14 + open * 1.06),
      Math.sin(0.14 + open * 1.06),
      0.1,
    ).normalize();
    const kneePoleR = new THREE.Vector3(1, 0, 0.1).normalize();
    const hipL = pelvis.clone().add(new THREE.Vector3(0, RIG_DIMS.hipHalfWidth, 0));
    const hipR = pelvis.clone().add(new THREE.Vector3(0, -RIG_DIMS.hipHalfWidth, 0));
    const kTop = solveTwoBoneIK(hipL, footL, RIG_DIMS.thigh, RIG_DIMS.shin, kneePoleL);
    const kBot = solveTwoBoneIK(hipR, footR, RIG_DIMS.thigh, RIG_DIMS.shin, kneePoleR);
    // Route closed continuous mini-band loop cleanly around distal thighs above knees (zero thigh slicing!)
    const thighTop = new THREE.Vector3().lerpVectors(hipL, kTop, 0.72);
    const thighBot = new THREE.Vector3().lerpVectors(hipR, kBot, 0.72);
    const frontOff = new THREE.Vector3(0.075, 0, 0.024);
    const backOff = new THREE.Vector3(-0.075, 0, -0.024);
    const p0 = thighBot.clone().add(frontOff);
    const p1 = thighTop.clone().add(frontOff);
    const p2 = thighTop.clone().add(backOff);
    const p3 = thighBot.clone().add(backOff);
    positionBandBetween(band, [p0, p1, p2, p3, p0]);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(1, 0, 0),
        torsoRight: new THREE.Vector3(0, -1, 0),
        handL: new THREE.Vector3(0.26, 0.06, 0.24),
        handR: new THREE.Vector3(0.1, 0.15, 0.62),
        footL,
        footR,
        elbowPoleL: new THREE.Vector3(0.3, 0.85, -0.4).normalize(),
        elbowPoleR: new THREE.Vector3(0.75, 0.35, 0.56).normalize(),
        kneePoleL,
        kneePoleR,
        handPostureL: 'flat',
        handPostureR: 'neutral',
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
    calf.arm.rotation.x = 0.12 + lift * 0.34;
    const pose = makeSeatedBase(0.565, -0.26, 0.06, 0.22, 0.14);
    pose.footL.set(0.14, 0.125 + lift * 0.125, 0.12);
    pose.footR.set(-0.14, 0.125 + lift * 0.125, 0.12);
    pose.footForwardL = new THREE.Vector3(0, 0.34 - lift * 0.72, 1).normalize();
    pose.footForwardR = new THREE.Vector3(0, 0.34 - lift * 0.72, 1).normalize();
    pose.handL.set(0.21, 0.66 + lift * 0.11, 0.17);
    pose.handR.set(-0.21, 0.66 + lift * 0.11, 0.17);
    applyBarGrip(pose, 'pronated');
    pose.elbowPoleL.set(0.55, -0.25, -0.8).normalize();
    pose.elbowPoleR.set(-0.55, -0.25, -0.8).normalize();
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 46. Single-Leg Dumbbell Calf Raise (Ball of foot centered cleanly on top rubber pad!)
  single_leg_calf_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.calfBlock.visible = true;
    eq.calfBlock.position.set(0, 0.066, 0.17);
    eq.dumbbellR.visible = true;
    const lift = 1 - depth;
    const pelvisY = 0.92 + lift * 0.14;
    const pose = makeStandingBase(pelvisY, 0, 0.12);
    pose.pelvis.z = -0.04;
    pose.ribcage.set(0, pelvisY + 0.44, -0.04);
    pose.head.set(0, pelvisY + 0.64, -0.04);
    pose.footR.set(-0.08, 0.085 + lift * 0.145, -0.04);
    pose.footForwardR = new THREE.Vector3(0, 0.34 - lift * 0.74, 1).normalize();
    pose.footL.set(0.12, 0.25 + lift * 0.14, -0.24);
    pose.handR.set(-0.27, pose.pelvis.y - 0.04, -0.02);
    pose.handL.set(0.28, pose.pelvis.y - 0.11, 0.02);
    pose.handPostureL = 'neutral';
    syncDumbbellToGrip(pose, 'R', eq.dumbbellR, _zGrip);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 47. Donkey Calf Raise (90° Hinged Straight-Leg Gastrocnemius Stretch!)
  donkey_calf_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.calfBlock.visible = true;
    eq.calfBlock.position.set(0, 0.066, -0.2);
    eq.flatBench.visible = true;
    eq.flatBench.rotation.y = Math.PI / 2;
    eq.flatBench.position.set(0, 0, 0.18);
    const lift = 1 - depth;
    const pelvisY = 0.93 + lift * 0.12;
    const pelvis = new THREE.Vector3(0, pelvisY, -0.38);
    const ribcage = new THREE.Vector3(0, 0.9 + lift * 0.06, 0.058);
    const spine = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);
    const torsoForward = new THREE.Vector3().crossVectors(spine, torsoRight).normalize();
    const head = ribcage
      .clone()
      .addScaledVector(spine, 0.2)
      .add(new THREE.Vector3(0, 0.04, 0));
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.22, 0.45, 0.16),
        handR: new THREE.Vector3(-0.22, 0.45, 0.16),
        handPostureL: 'flat',
        handPostureR: 'flat',
        footL: new THREE.Vector3(0.13, 0.085 + lift * 0.13, -0.38),
        footR: new THREE.Vector3(-0.13, 0.085 + lift * 0.13, -0.38),
        footForwardL: new THREE.Vector3(0, 0.34 - lift * 0.74, 1).normalize(),
        footForwardR: new THREE.Vector3(0, 0.34 - lift * 0.74, 1).normalize(),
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

  // 48. Wall Tibialis Raise (Leaning Against Studio Wall, Strong Anterior Shin Dorsiflexion!)
  tibialis_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('studioWall');
    const lift = 1 - depth;
    const pelvisY = 0.77 + lift * 0.04;
    const leanBack = -0.1;
    const pose = makeStandingBase(pelvisY, leanBack, 0.14);
    pose.pelvis.z = -0.235;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(leanBack), -0.235 + 0.44 * Math.sin(leanBack));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(leanBack), -0.235 + 0.64 * Math.sin(leanBack));
    pose.torsoForward.set(0, -Math.sin(leanBack), Math.cos(leanBack)).normalize();
    pose.footL.set(0.14, 0.008 + lift * 0.04, 0.18 - lift * 0.02);
    pose.footR.set(-0.14, 0.008 + lift * 0.04, 0.18 - lift * 0.02);
    pose.footForwardL = new THREE.Vector3(0, -0.04 + lift * 0.74, 1).normalize();
    pose.footForwardR = new THREE.Vector3(0, -0.04 + lift * 0.74, 1).normalize();
    pose.handL.set(0.26, pelvisY - 0.12, -0.34);
    pose.handR.set(-0.26, pelvisY - 0.12, -0.34);
    pose.elbowPoleL.set(0.35, -0.65, -0.67).normalize();
    pose.elbowPoleR.set(-0.35, -0.65, -0.67).normalize();
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },
};
