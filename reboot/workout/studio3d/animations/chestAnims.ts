import * as THREE from 'three';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  applyThumbGrip,
  computeCurvedSpineMid,
  easeInOut,
  makeDeclineBenchPose,
  makeSeatedBase,
  makeStandingBase,
  makeSupineBenchPose,
  positionBarBetween,
  positionCableDHandle,
  positionCrossoverCables,
  positionRingsAt,
  positionSeatedMachineArms,
  swingPhase,
  syncDualDumbbellsToGrip,
  toTowerLocal,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';

const _xGrip = new THREE.Vector3(1, 0, 0);
const _yGrip = new THREE.Vector3(0, 1, 0);
const _zGrip = new THREE.Vector3(0, 0, 1);
const _negZ = new THREE.Vector3(0, 0, -1);

/**
 * Shared incline-bench base pose calibrated to `inclineBench`
 * (seat top y = 0.439, backrest rx = +0.62 from (0, 0.469, +0.146) to (0, 0.957, -0.538)).
 * Keeps exact anatomical torso (0.44m) & neck (0.205m) lengths with zero pad clipping.
 */
function makeInclineBenchPose(
  handL: THREE.Vector3,
  handR: THREE.Vector3,
  elbowPoleL: THREE.Vector3,
  elbowPoleR: THREE.Vector3,
): RigPose {
  // Seated flush against inclineBench seat & +0.62 rad backrest with zero lower-back gap
  const pelvis = new THREE.Vector3(0, 0.472, 0.145);
  const ribcage = new THREE.Vector3(0, 0.772, -0.185);
  const head = new THREE.Vector3(0, 0.917, -0.33);
  const torsoForward = new THREE.Vector3(0, 0.74, 0.67).normalize();
  return {
    pelvis,
    spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.012),
    ribcage,
    head,
    torsoForward,
    torsoRight: new THREE.Vector3(-1, 0, 0),
    handL,
    handR,
    footL: new THREE.Vector3(0.24, 0, 0.64),
    footR: new THREE.Vector3(-0.24, 0, 0.64),
    elbowPoleL,
    elbowPoleR,
    kneePoleL: new THREE.Vector3(0.15, 0.52, 0.84).normalize(),
    kneePoleR: new THREE.Vector3(-0.15, 0.52, 0.84).normalize(),
  };
}

/**
 * Decline bench pose wrapping `makeDeclineBenchPose()` with subtle forward shift along
 * the -0.28 rad decline plane and clean shin/ankle hook clearance past both foam rollers
 * (upper roller (±0.16, 0.68, 0.57), lower roller (±0.16, 0.36, 0.62)).
 */
function makeDeclineChestPose(): RigPose {
  const pose = makeDeclineBenchPose();
  // Shift +0.055m up-forward along pad slope so knees crest cleanly OVER the upper roller
  const dz = 0.055;
  const dy = dz * Math.tan(0.28);
  pose.pelvis.y += dy;
  pose.pelvis.z += dz;
  pose.ribcage.y += dy;
  pose.ribcage.z += dz;
  pose.head.y += dy;
  pose.head.z += dz;
  pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.018);
  // Hook ankles cleanly behind lower roller (y=0.40, z=0.72) with knees draped over upper roller (y=0.65, z=0.56)
  pose.footL.set(0.15, 0.33, 0.62);
  pose.footR.set(-0.15, 0.33, 0.62);
  pose.kneePoleL.set(0.08, 0.92, 0.38).normalize();
  pose.kneePoleR.set(-0.08, 0.92, 0.38).normalize();
  return pose;
}

/**
 * Shared straight-body push-up / plank pose with anatomically raised heels on planted toes.
 * Raising `footY` so toes rest ON the surface (mat y=0.024 or box y=0.510) places the
 * ankle joint at its real height (~15cm above toe surface) and keeps legs straight (0.816m <= 0.82m)
 * so shins and knees NEVER sag into the floor or box!
 */
function makePushUpPlankPose(opts: {
  ang: number;
  surfaceY: number;
  footZ: number;
  stanceHalf: number;
  handL: THREE.Vector3;
  handR: THREE.Vector3;
  shiftX?: number;
  handPosture?: 'flat' | 'grip';
  handPalmNormalL?: THREE.Vector3;
  handPalmNormalR?: THREE.Vector3;
  handForwardL?: THREE.Vector3;
  handForwardR?: THREE.Vector3;
  elbowPoleL?: THREE.Vector3;
  elbowPoleR?: THREE.Vector3;
}): RigPose {
  const {
    ang,
    surfaceY,
    footZ,
    stanceHalf,
    handL,
    handR,
    shiftX = 0,
    handPosture = 'flat',
    handPalmNormalL,
    handPalmNormalR,
    handForwardL,
    handForwardR,
    elbowPoleL,
    elbowPoleR,
  } = opts;
  // Anatomical toe-planted shoe orientation: toes point down-forward (-0.82, 0.57) so ankle stays within natural dorsiflexion
  const footFwd = new THREE.Vector3(0, -0.82, 0.57).normalize();
  const footY = surfaceY + 0.82 * 0.172; // toe tip sits cleanly on surfaceY
  // Solved ankle joint sits 0.058m along shoeUp ≈ (0, 0.57, 0.82)
  const anchorY = footY + 0.57 * 0.058;
  const anchorZ = footZ + 0.82 * 0.058;

  // Locked-straight athletic plank legs (<= 0.825m reach) with smooth lateral compensation for archer shifts
  const legLen = 0.818 - Math.min(0.026, Math.abs(shiftX) * 0.15);
  const torsoLen = 0.44;
  const headLen = 0.205;
  const sinA = Math.sin(ang);
  const cosA = Math.cos(ang);

  const pelvis = new THREE.Vector3(shiftX * 0.35, anchorY + sinA * legLen, anchorZ + cosA * legLen);
  const ribcage = new THREE.Vector3(
    shiftX,
    anchorY + sinA * (legLen + torsoLen),
    anchorZ + cosA * (legLen + torsoLen),
  );
  const head = new THREE.Vector3(
    shiftX,
    anchorY + sinA * (legLen + torsoLen + headLen),
    anchorZ + cosA * (legLen + torsoLen + headLen),
  );
  const torsoForward = new THREE.Vector3(0, -cosA, sinA).normalize();

  return {
    pelvis,
    ribcage,
    head,
    torsoForward,
    torsoRight: new THREE.Vector3(-1, 0, 0),
    handL,
    handR,
    footL: new THREE.Vector3(stanceHalf, footY, footZ),
    footR: new THREE.Vector3(-stanceHalf, footY, footZ),
    elbowPoleL: elbowPoleL ?? new THREE.Vector3(0.62, 0.55, -0.56).normalize(),
    elbowPoleR: elbowPoleR ?? new THREE.Vector3(-0.62, 0.55, -0.56).normalize(),
    kneePoleL: new THREE.Vector3(0.04, -0.98, 0.18).normalize(),
    kneePoleR: new THREE.Vector3(-0.04, -0.98, 0.18).normalize(),
    footForwardL: footFwd,
    footForwardR: footFwd.clone(),
    headForward: new THREE.Vector3(
      0,
      -Math.cos(ang * 0.85),
      Math.sin(ang * 0.85) + 0.25,
    ).normalize(),
    handPostureL: handPosture,
    handPostureR: handPosture,
    ...(handPalmNormalL ? { handPalmNormalL } : {}),
    ...(handPalmNormalR ? { handPalmNormalR } : {}),
    ...(handForwardL ? { handForwardL } : {}),
    ...(handForwardR ? { handForwardR } : {}),
  };
}

/**
 * Smooth quadratic-Bezier direction sweep scaled to a constant soft-elbow radius around
 * the shoulder joint — guarantees zero arm overstretch and zero forearm quaternion flips
 * for standing cable fly variants.
 */
function evalCableFlyHand(
  shoulder: THREE.Vector3,
  dirOpen: THREE.Vector3,
  dirMid: THREE.Vector3,
  dirClosed: THREE.Vector3,
  radius: number,
  t: number,
): THREE.Vector3 {
  const u = 1 - t;
  const dir = new THREE.Vector3()
    .addScaledVector(dirOpen, u * u)
    .addScaledVector(dirMid, 2 * u * t)
    .addScaledVector(dirClosed, t * t)
    .normalize();
  return shoulder.clone().addScaledVector(dir, radius);
}

export const CHEST_ANIMS: Record<string, ExerciseEvaluator> = {
  // 1. Flat Barbell Bench Press (Authentic NSCA J-Curve: mid-lower sternum bottom -> stacked over shoulders at lockout)
  flat_barbell_bench: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.barbell.visible = true;
    eq.benchRack.visible = true;
    const pose = makeSupineBenchPose(0.48);
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.024);
    pose.shoulderProtractL = -0.016 * depth;
    pose.shoulderProtractR = -0.016 * depth;
    const barY = 1.06 - depth * 0.37;
    const barZ = -0.26 + depth * 0.12;
    pose.handL.set(0.34, barY, barZ);
    pose.handR.set(-0.34, barY, barZ);
    pose.elbowPoleL.set(0.56, -0.58, 0.59).normalize();
    pose.elbowPoleR.set(-0.56, -0.58, 0.59).normalize();
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 2. Flat Dumbbell Bench Press
  flat_dumbbell_bench: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeSupineBenchPose(0.48);
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.02);
    pose.shoulderProtractL = -0.014 * depth;
    pose.shoulderProtractR = -0.014 * depth;
    const bellY = 1.065 - depth * 0.39;
    const bellX = 0.16 + depth * 0.21;
    const bellZ = -0.24 + depth * 0.05;
    pose.handL.set(bellX, bellY, bellZ);
    pose.handR.set(-bellX, bellY, bellZ);
    pose.elbowPoleL.set(0.7, -0.55, 0.45).normalize();
    pose.elbowPoleR.set(-0.7, -0.55, 0.45).normalize();
    const dbThumbL = new THREE.Vector3(-0.97, 0, -0.24).normalize();
    const dbThumbR = new THREE.Vector3(0.97, 0, -0.24).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, dbThumbL, dbThumbR);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 3. Incline Dumbbell Press
  incline_dumbbell_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pressY = 1.26 - depth * 0.36;
    const pressZ = -0.07 + depth * 0.06;
    const spreadX = 0.16 + depth * 0.19;
    const handL = new THREE.Vector3(spreadX, pressY, pressZ);
    const handR = new THREE.Vector3(-spreadX, pressY, pressZ);
    const pose = makeInclineBenchPose(
      handL,
      handR,
      new THREE.Vector3(0.58, -0.7, 0.42).normalize(),
      new THREE.Vector3(-0.58, -0.7, 0.42).normalize(),
    );
    const dbThumbL = new THREE.Vector3(-0.98, 0, -0.2).normalize();
    const dbThumbR = new THREE.Vector3(0.98, 0, -0.2).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, dbThumbL, dbThumbR);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 4. Incline Barbell Press
  incline_barbell_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.barbell.visible = true;
    eq.benchRack.visible = true;
    eq.benchRack.position.set(0, 0, 0.09);
    const pressY = 1.24 - depth * 0.33;
    const pressZ = -0.07 + depth * 0.06;
    const handL = new THREE.Vector3(0.34, pressY, pressZ);
    const handR = new THREE.Vector3(-0.34, pressY, pressZ);
    positionBarBetween(eq.barbell, handR, handL);
    const pose = makeInclineBenchPose(
      handL,
      handR,
      new THREE.Vector3(0.58, -0.7, 0.42).normalize(),
      new THREE.Vector3(-0.58, -0.7, 0.42).normalize(),
    );
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 5. Dumbbell Chest Fly
  dumbbell_chest_fly: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeSupineBenchPose(0.48);
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.02);
    const angle = 0.18 + depth * 1.18;
    const armReach = 0.49;
    pose.handL.set(0.18 + Math.sin(angle) * armReach, 0.58 + Math.cos(angle) * armReach, -0.24);
    pose.handR.set(-0.18 - Math.sin(angle) * armReach, 0.58 + Math.cos(angle) * armReach, -0.24);
    pose.elbowPoleL.set(0.4, -0.9, 0.2).normalize();
    pose.elbowPoleR.set(-0.4, -0.9, 0.2).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    applyThumbGrip(pose, _negZ, _negZ);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 6. Push-Up
  push_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const ang = 0.29 - depth * 0.21;
    const pose = makePushUpPlankPose({
      ang,
      surfaceY: 0.024,
      footZ: -0.82,
      stanceHalf: 0.11,
      handL: new THREE.Vector3(0.28, 0.032, 0.44),
      handR: new THREE.Vector3(-0.28, 0.032, 0.44),
      handPalmNormalL: new THREE.Vector3(0, 1, 0),
      handPalmNormalR: new THREE.Vector3(0, 1, 0),
      handForwardL: new THREE.Vector3(0, 0, 1),
      handForwardR: new THREE.Vector3(0, 0, 1),
    });
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 7. Incline Push-Up
  incline_push_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.rotation.y = Math.PI / 2;
    eq.flatBench.position.set(0, 0, 0.54);
    // Plank slopes cleanly upward from toes on floor to flat hands ON TOP of bench pad (y = 0.441)
    const ang = 0.66 - depth * 0.3;
    const pose = makePushUpPlankPose({
      ang,
      surfaceY: 0.008,
      footZ: -0.7,
      stanceHalf: 0.11,
      handL: new THREE.Vector3(0.28, 0.446, 0.46),
      handR: new THREE.Vector3(-0.28, 0.446, 0.46),
      handPalmNormalL: new THREE.Vector3(0, 1, 0),
      handPalmNormalR: new THREE.Vector3(0, 1, 0),
      handForwardL: new THREE.Vector3(0, 0, 1),
      handForwardR: new THREE.Vector3(0, 0, 1),
    });
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 8. Decline Barbell Bench Press
  decline_barbell_bench_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('declineBench');
    eq.barbell.visible = true;
    eq.benchRack.visible = true;
    eq.benchRack.position.set(0, -0.02, -0.14);
    const pose = makeDeclineChestPose();
    // Bottom y=0.745 sits cleanly atop lower sternum with zero thorax clipping
    const barY = 1.075 - depth * 0.33;
    const barZ = -0.1 + depth * 0.06;
    pose.handL.set(0.34, barY, barZ);
    pose.handR.set(-0.34, barY, barZ);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 9. Decline Dumbbell Press
  decline_dumbbell_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('declineBench');
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeDeclineChestPose();
    const y = 1.075 - depth * 0.35;
    const x = 0.16 + depth * 0.2;
    const z = -0.14 + depth * 0.05;
    pose.handL.set(x, y, z);
    pose.handR.set(-x, y, z);
    const dbThumbL = new THREE.Vector3(-0.97, 0, -0.24).normalize();
    const dbThumbR = new THREE.Vector3(0.97, 0, -0.24).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, dbThumbL, dbThumbR);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 10. Incline Dumbbell Fly
  incline_dumbbell_fly: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const ang = 0.16 + depth * 1.15;
    const reach = 0.455;
    const hx = 0.16 + Math.sin(ang) * reach;
    const hy = 0.83 + Math.cos(ang) * reach * 0.86;
    const hz = -0.09 + Math.cos(ang) * reach * 0.3;
    const handL = new THREE.Vector3(hx, hy, hz);
    const handR = new THREE.Vector3(-hx, hy, hz);
    const pose = makeInclineBenchPose(
      handL,
      handR,
      new THREE.Vector3(0.45, -0.82, -0.3).normalize(),
      new THREE.Vector3(-0.45, -0.82, -0.3).normalize(),
    );
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _negZ, _negZ);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 11. Decline Dumbbell Fly
  decline_dumbbell_fly: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('declineBench');
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeDeclineChestPose();
    const ang = 0.16 + depth * 1.12;
    const reach = 0.47;
    pose.handL.set(0.17 + Math.sin(ang) * reach, 0.59 + Math.cos(ang) * reach, -0.14);
    pose.handR.set(-0.17 - Math.sin(ang) * reach, 0.59 + Math.cos(ang) * reach, -0.14);
    pose.elbowPoleL.set(0.4, -0.9, 0.2).normalize();
    pose.elbowPoleR.set(-0.4, -0.9, 0.2).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    applyThumbGrip(pose, _negZ, _negZ);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 12. Barbell Floor Press (backs of upper arms pause cleanly ON the floor mat at bottom!)
  barbell_floor_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    eq.barbell.visible = true;
    const pose = makeSupineBenchPose(0.085);
    pose.footL.set(0.22, 0, 0.58);
    pose.footR.set(-0.22, 0, 0.58);
    const barY = 0.68 - depth * 0.31;
    const barZ = -0.24 + depth * 0.05;
    pose.handL.set(0.33, barY, barZ);
    pose.handR.set(-0.33, barY, barZ);
    pose.elbowPoleL.set(0.75, -0.58, 0.32).normalize();
    pose.elbowPoleR.set(-0.75, -0.58, 0.32).normalize();
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 13. Dumbbell Floor Press
  dumbbell_floor_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeSupineBenchPose(0.085);
    pose.footL.set(0.22, 0, 0.58);
    pose.footR.set(-0.22, 0, 0.58);
    const y = 0.68 - depth * 0.31;
    const x = 0.17 + depth * 0.19;
    pose.handL.set(x, y, -0.23);
    pose.handR.set(-x, y, -0.23);
    pose.elbowPoleL.set(0.75, -0.58, 0.32).normalize();
    pose.elbowPoleR.set(-0.75, -0.58, 0.32).normalize();
    const dbThumbL = new THREE.Vector3(-0.94, 0, -0.34).normalize();
    const dbThumbR = new THREE.Vector3(0.94, 0, -0.34).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, dbThumbL, dbThumbR);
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
      d = easeInOut(t / 0.34);
      phaseIndex = 0;
    } else if (t < 0.62) {
      // Extended rock-solid 2-inch hover pause!
      d = 1;
      phaseIndex = 1;
    } else if (t < 0.86) {
      d = 1 - easeInOut((t - 0.62) / 0.24);
      phaseIndex = 2;
    } else {
      d = 0;
      phaseIndex = 3;
    }
    const pose = makeSupineBenchPose(0.48);
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.022);
    pose.shoulderProtractL = -0.014 * d;
    pose.shoulderProtractR = -0.014 * d;
    // Stops cleanly ~5cm above mid-lower sternum along authentic J-curve
    const barY = 1.06 - d * 0.305;
    const barZ = -0.26 + d * 0.11;
    pose.handL.set(0.34, barY, barZ);
    pose.handR.set(-0.34, barY, barZ);
    pose.elbowPoleL.set(0.56, -0.58, 0.59).normalize();
    pose.elbowPoleR.set(-0.56, -0.58, 0.59).normalize();
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: d, cycle01 };
  },

  // 15. Seated Machine Chest Press (flush backrest + wide outer shoulder-clearing lever struts!)
  machine_chest_press: ({ depth, phaseIndex, cycle01, eq }) => {
    const mach = eq.use('seatedMachine');
    mach.backPad.visible = true;
    mach.chestPad.visible = false;
    const press = 1 - depth;
    const pose = makeSeatedBase(0.565, -0.015, -0.08, 0.44, 0.2);
    const hz = 0.12 + press * 0.36;
    const hx = 0.35 - press * 0.13;
    const hy = 0.97 + press * 0.04;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    pose.elbowPoleL.set(0.85, -0.35, -0.35).normalize();
    pose.elbowPoleR.set(-0.85, -0.35, -0.35).normalize();
    positionSeatedMachineArms(mach, pose.handL, pose.handR, 'chest_press');
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 16. Pec Deck Machine Fly (flush backrest + full forward hand convergence!)
  pec_deck_fly: ({ depth, phaseIndex, cycle01, eq }) => {
    const pd = eq.use('pecDeck');
    const squeeze = 1 - depth;
    const pose = makeSeatedBase(0.54, 0.125, -0.02, 0.54, 0.2);
    const sweep = 0.94 - squeeze * 1.18;
    pd.armL.rotation.y = sweep;
    pd.armR.rotation.y = -sweep;
    const r = 0.44;
    pose.handL.set(0.26 + Math.sin(sweep) * r, 0.99, -0.02 + Math.cos(sweep) * r);
    pose.handR.set(-0.26 - Math.sin(sweep) * r, 0.99, -0.02 + Math.cos(sweep) * r);
    applyThumbGrip(pose, _yGrip, _yGrip);
    pose.elbowPoleL.set(0.75, -0.35, -0.56).normalize();
    pose.elbowPoleR.set(-0.75, -0.35, -0.56).normalize();
    return { pose, phaseIndex, contraction01: squeeze, cycle01 };
  },

  // 17. Smith Machine Bench Press
  smith_machine_bench_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.position.set(0, 0, 0.17);
    const smith = eq.use('smithRack');
    const pose = makeSupineBenchPose(0.48);
    pose.pelvis.z += 0.17;
    pose.ribcage.z += 0.17;
    pose.head.z += 0.17;
    pose.footL.z += 0.17;
    pose.footR.z += 0.17;
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.022);
    const barY = 1.06 - depth * 0.37;
    smith.bar.position.set(0, barY, 0.04);
    pose.handL.set(0.34, barY, 0.04);
    pose.handR.set(-0.34, barY, 0.04);
    pose.elbowPoleL.set(0.58, -0.58, 0.57).normalize();
    pose.elbowPoleR.set(-0.58, -0.58, 0.57).normalize();
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 18. High-to-Low Cable Crossover (stepped forward so cables clear shoulders cleanly!)
  cable_crossover: ({ depth, phaseIndex, cycle01, eq }) => {
    const cross = eq.use('cableCrossover');
    const squeeze = 1 - depth;
    const pose = makeStandingBase(0.82, 0.22, 0.17);
    const shiftZ = 0.14;
    pose.pelvis.z += shiftZ;
    pose.ribcage.z += shiftZ;
    pose.head.z += shiftZ;
    pose.footL.z = 0.34;
    pose.footR.z = -0.04;
    const shL = new THREE.Vector3(
      0.196,
      0.82 + 0.418 * Math.cos(0.22),
      shiftZ + 0.418 * Math.sin(0.22),
    );
    const shR = new THREE.Vector3(-shL.x, shL.y, shL.z);
    const handL = evalCableFlyHand(
      shL,
      new THREE.Vector3(0.9, 0.28, 0.32).normalize(),
      new THREE.Vector3(0.54, -0.18, 0.82).normalize(),
      new THREE.Vector3(-0.22, -0.62, 0.75).normalize(),
      0.445,
      squeeze,
    );
    const handR = evalCableFlyHand(
      shR,
      new THREE.Vector3(-0.9, 0.28, 0.32).normalize(),
      new THREE.Vector3(-0.54, -0.18, 0.82).normalize(),
      new THREE.Vector3(0.22, -0.62, 0.75).normalize(),
      0.445,
      squeeze,
    );
    pose.handL.copy(handL);
    pose.handR.copy(handR);
    pose.elbowPoleL.set(0.68, 0.22, -0.7).normalize();
    pose.elbowPoleR.set(-0.68, 0.22, -0.7).normalize();
    positionCrossoverCables(cross, 1.92, pose.handL, pose.handR);
    return { pose, phaseIndex, contraction01: squeeze, cycle01 };
  },

  // 19. Mid-Height Cable Chest Fly
  mid_cable_chest_fly: ({ depth, phaseIndex, cycle01, eq }) => {
    const cross = eq.use('cableCrossover');
    const squeeze = 1 - depth;
    const pose = makeStandingBase(0.82, 0.14, 0.17);
    const shiftZ = 0.14;
    pose.pelvis.z += shiftZ;
    pose.ribcage.z += shiftZ;
    pose.head.z += shiftZ;
    pose.footL.z = 0.34;
    pose.footR.z = -0.04;
    const shL = new THREE.Vector3(
      0.196,
      0.82 + 0.418 * Math.cos(0.14),
      shiftZ + 0.418 * Math.sin(0.14),
    );
    const shR = new THREE.Vector3(-shL.x, shL.y, shL.z);
    const handL = evalCableFlyHand(
      shL,
      new THREE.Vector3(0.94, -0.02, 0.34).normalize(),
      new THREE.Vector3(0.55, -0.04, 0.83).normalize(),
      new THREE.Vector3(-0.22, -0.04, 0.97).normalize(),
      0.445,
      squeeze,
    );
    const handR = evalCableFlyHand(
      shR,
      new THREE.Vector3(-0.94, -0.02, 0.34).normalize(),
      new THREE.Vector3(-0.55, -0.04, 0.83).normalize(),
      new THREE.Vector3(0.22, -0.04, 0.97).normalize(),
      0.445,
      squeeze,
    );
    pose.handL.copy(handL);
    pose.handR.copy(handR);
    pose.elbowPoleL.set(0.68, -0.15, -0.72).normalize();
    pose.elbowPoleR.set(-0.68, -0.15, -0.72).normalize();
    positionCrossoverCables(cross, 1.22, pose.handL, pose.handR);
    return { pose, phaseIndex, contraction01: squeeze, cycle01 };
  },

  // 20. Low-to-High Cable Fly
  low_to_high_cable_fly: ({ depth, phaseIndex, cycle01, eq }) => {
    const cross = eq.use('cableCrossover');
    const squeeze = 1 - depth;
    const pose = makeStandingBase(0.82, 0.08, 0.17);
    const shiftZ = 0.12;
    pose.pelvis.z += shiftZ;
    pose.ribcage.z += shiftZ;
    pose.head.z += shiftZ;
    pose.footL.z = 0.32;
    pose.footR.z = -0.04;
    const shL = new THREE.Vector3(
      0.196,
      0.82 + 0.418 * Math.cos(0.08),
      shiftZ + 0.418 * Math.sin(0.08),
    );
    const shR = new THREE.Vector3(-shL.x, shL.y, shL.z);
    const handL = evalCableFlyHand(
      shL,
      new THREE.Vector3(0.66, -0.72, 0.24).normalize(),
      new THREE.Vector3(0.42, -0.1, 0.9).normalize(),
      new THREE.Vector3(-0.2, 0.34, 0.92).normalize(),
      0.445,
      squeeze,
    );
    const handR = evalCableFlyHand(
      shR,
      new THREE.Vector3(-0.66, -0.72, 0.24).normalize(),
      new THREE.Vector3(-0.42, -0.1, 0.9).normalize(),
      new THREE.Vector3(0.2, 0.34, 0.92).normalize(),
      0.445,
      squeeze,
    );
    pose.handL.copy(handL);
    pose.handR.copy(handR);
    pose.elbowPoleL.set(0.58, -0.58, -0.57).normalize();
    pose.elbowPoleR.set(-0.58, -0.58, -0.57).normalize();
    positionCrossoverCables(cross, 0.28, pose.handL, pose.handR);
    return { pose, phaseIndex, contraction01: squeeze, cycle01 };
  },

  // 21. Single-Arm Cable Chest Press (cable aligned cleanly outside working right arm, full press ROM!)
  single_arm_cable_chest_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = Math.PI;
    eq.cableTower.position.set(-0.62, 0, -0.1);
    const press = 1 - depth;
    const pose = makeStandingBase(0.82, 0.14, 0.17);
    pose.footL.z = 0.24;
    pose.footR.z = -0.18;
    pose.handR.set(-0.42 + press * 0.24, 1.12 + press * 0.04, 0.06 + press * 0.54);
    pose.handL.set(0.27, 0.78, 0.04);
    pose.handPostureL = 'neutral';
    applyThumbGrip(pose, undefined, _yGrip);
    pose.elbowPoleR.set(-0.88, -0.25, -0.4).normalize();
    eq.cableStack.position.y = 0.5 + press * 0.38;
    positionCableDHandle(eq, new THREE.Vector3(0, 1.08, 0.98), toTowerLocal(eq, pose.handR));
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 22. Dumbbell Chest Pullover
  dumbbell_pullover: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.rotation.y = Math.PI / 2;
    eq.flatBench.position.set(0, 0, -0.24);
    eq.dumbbellL.visible = true;
    // Upper back anchored cleanly across flat bench (y=0.441), hips dropped with exact 0.44m spine!
    const slope = 0.28;
    const ribcage = new THREE.Vector3(0, 0.555, -0.24);
    const pelvis = new THREE.Vector3(
      0,
      ribcage.y - Math.sin(slope) * 0.44,
      ribcage.z + Math.cos(slope) * 0.44,
    );
    const head = new THREE.Vector3(0, 0.545, -0.44);
    const torsoForward = new THREE.Vector3(0, Math.cos(slope), Math.sin(slope)).normalize();
    const spineMid = computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.025);

    // Constant soft-elbow pullover arc (radius 0.47m -> shoulder-to-hand = 0.488m, 87% reach!)
    const ang = 0.12 + depth * 1.46;
    const reach = 0.47;
    const hy = 0.54 + Math.cos(ang) * reach;
    const hz = -0.22 - Math.sin(ang) * reach;
    const handL = new THREE.Vector3(0.046, hy, hz);
    const handR = new THREE.Vector3(-0.046, hy, hz);

    // Orient dumbbell radially along arm line so both diamond-cupped hands support the outer head cleanly!
    const radialDir = new THREE.Vector3(0, Math.cos(ang), -Math.sin(ang)).normalize();
    eq.dumbbellL.quaternion.setFromUnitVectors(_xGrip, radialDir);
    eq.dumbbellL.position.set(0, hy, hz).addScaledVector(radialDir, -0.052);

    return {
      pose: {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward,
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        handGripAxisL: new THREE.Vector3(0, -Math.sin(ang), -Math.cos(ang)).normalize(),
        handGripAxisR: new THREE.Vector3(0, Math.sin(ang), Math.cos(ang)).normalize(),
        footL: new THREE.Vector3(0.22, 0, 0.6),
        footR: new THREE.Vector3(-0.22, 0, 0.6),
        // Strong lateral ±X component keeps elbow bend plane smooth across entire YZ swing (zero flip!)
        elbowPoleL: new THREE.Vector3(0.9, -0.32, 0.28).normalize(),
        elbowPoleR: new THREE.Vector3(-0.9, -0.32, 0.28).normalize(),
        kneePoleL: new THREE.Vector3(0.18, 0.72, 0.67).normalize(),
        kneePoleR: new THREE.Vector3(-0.18, 0.72, 0.67).normalize(),
        footForwardL: new THREE.Vector3(0.08, 0, 1).normalize(),
        footForwardR: new THREE.Vector3(-0.08, 0, 1).normalize(),
      },
      phaseIndex,
      contraction01: 1 - depth,
      cycle01,
    };
  },

  // 23. Standing Plate Svend Press (flat palms squeezing both flat faces of weight plate!)
  svend_press: ({ depth, phaseIndex, cycle01, eq }) => {
    const plate = eq.use('weightPlate');
    const ext = 1 - depth;
    const pose = makeStandingBase(0.86, 0, 0.17);
    const z = 0.305 + ext * 0.2;
    const handY = 1.22;
    // Flat palms pressed flush against both faces of the weight plate (half-thickness 0.019m)
    pose.handL.set(0.016, handY, z);
    pose.handR.set(-0.016, handY, z);
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    pose.handPalmNormalL = new THREE.Vector3(1, 0, 0);
    pose.handPalmNormalR = new THREE.Vector3(-1, 0, 0);
    pose.handForwardL = new THREE.Vector3(0, 0, 1);
    pose.handForwardR = new THREE.Vector3(0, 0, 1);
    pose.elbowPoleL.set(0.7, -0.5, -0.45).normalize();
    pose.elbowPoleR.set(-0.7, -0.5, -0.45).normalize();
    plate.root.position.set(0, handY, z);
    plate.root.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 24. Forward-Lean Chest Dips (90-degree bottom elbow depth + authentic forward chest lean + bar-aligned grip)
  chest_dips: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dipBars.visible = true;
    const drop = depth * 0.315;
    const lean = 0.32 + depth * 0.26;
    const pelvis = new THREE.Vector3(0, 1.265 - drop, -0.08 - depth * 0.06);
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
        handL: new THREE.Vector3(0.3, 1.15, 0.04),
        handR: new THREE.Vector3(-0.3, 1.15, 0.04),
        handGripAxisL: _negZ,
        handGripAxisR: _zGrip,
        footL: new THREE.Vector3(0.11, 0.625 - drop * 0.75, -0.34),
        footR: new THREE.Vector3(-0.11, 0.625 - drop * 0.75, -0.34),
        elbowPoleL: new THREE.Vector3(0.48, 0.22, -0.85).normalize(),
        elbowPoleR: new THREE.Vector3(-0.48, 0.22, -0.85).normalize(),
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
    box.root.position.set(0, 0, -0.96);
    eq.floorMat.visible = true;
    const ang = -0.1 - depth * 0.19;
    const pose = makePushUpPlankPose({
      ang,
      surfaceY: 0.515,
      footZ: -0.84,
      stanceHalf: 0.13,
      handL: new THREE.Vector3(0.28, 0.032, 0.44),
      handR: new THREE.Vector3(-0.28, 0.032, 0.44),
      handPalmNormalL: new THREE.Vector3(0, 1, 0),
      handPalmNormalR: new THREE.Vector3(0, 1, 0),
      handForwardL: new THREE.Vector3(0, 0, 1),
      handForwardR: new THREE.Vector3(0, 0, 1),
    });
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 26. Archer Push-Up (Alternating Side-to-Side Unilateral Shift)
  archer_push_up: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const wave = Math.sin(cycle01 * Math.PI * 2); // -1..+1 left/right shift
    const shiftX = wave * 0.17;
    const drop = Math.abs(wave);
    const ang = 0.28 - drop * 0.2;
    const pose = makePushUpPlankPose({
      ang,
      surfaceY: 0.024,
      footZ: -0.82,
      stanceHalf: 0.16,
      shiftX,
      handL: new THREE.Vector3(0.44, 0.032, 0.44),
      handR: new THREE.Vector3(-0.44, 0.032, 0.44),
      handPalmNormalL: new THREE.Vector3(0, 1, 0),
      handPalmNormalR: new THREE.Vector3(0, 1, 0),
      handForwardL: new THREE.Vector3(0.25, 0, 0.97).normalize(),
      handForwardR: new THREE.Vector3(-0.25, 0, 0.97).normalize(),
      elbowPoleL: new THREE.Vector3(0.55, 0.55, -0.62).normalize(),
      elbowPoleR: new THREE.Vector3(-0.55, 0.55, -0.62).normalize(),
    });
    return { pose, phaseIndex: swingPhase(cycle01), contraction01: drop, cycle01 };
  },

  // 27. Gymnastic Ring Push-Up (Hands locked cleanly onto bottom wood arc of rings + RTO lockout!)
  ring_push_up: ({ depth, phaseIndex, cycle01, eq }) => {
    const rings = eq.use('gymRings');
    rings.root.position.set(0, 0, 0.44);
    const ang = 0.47 - depth * 0.29;
    const hx = 0.25 + depth * 0.13;
    const ringY = 0.24;
    const handL = new THREE.Vector3(hx, ringY, 0.44);
    const handR = new THREE.Vector3(-hx, ringY, 0.44);
    const rto = (1 - depth) * 0.52;
    positionRingsAt(
      rings,
      new THREE.Vector3(hx, ringY, 0),
      new THREE.Vector3(-hx, ringY, 0),
      rto,
      -rto,
    );
    const pose = makePushUpPlankPose({
      ang,
      surfaceY: 0.018,
      footZ: -0.82,
      stanceHalf: 0.11,
      handL,
      handR,
      handPosture: 'grip',
      elbowPoleL: new THREE.Vector3(0.65, 0.5, -0.56).normalize(),
      elbowPoleR: new THREE.Vector3(-0.65, 0.5, -0.56).normalize(),
    });
    pose.handGripAxisL = new THREE.Vector3(Math.cos(rto), 0, -Math.sin(rto)).normalize();
    pose.handGripAxisR = new THREE.Vector3(Math.cos(rto), 0, Math.sin(rto)).normalize();
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 28. Explosive Plyometric Push-Up (Airborne Launch + Crisp Mid-Air Hand Clap!)
  plyo_clap_push_up: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const t = ((cycle01 % 1) + 1) % 1;
    let ang: number;
    let clap01 = 0;
    let phaseIndex: 0 | 1 | 2 | 3;
    let contr: number;
    if (t < 0.28) {
      const p = easeInOut(t / 0.28);
      ang = 0.29 - p * 0.21;
      phaseIndex = 0;
      contr = p * 0.5;
    } else if (t < 0.36) {
      ang = 0.08;
      phaseIndex = 1;
      contr = 0.7;
    } else if (t < 0.48) {
      const p = easeInOut((t - 0.36) / 0.12);
      ang = 0.08 + p * 0.21;
      phaseIndex = 2;
      contr = 0.7 + p * 0.3;
    } else if (t < 0.9) {
      // Airborne launch & smooth raised-cosine clap peaking cleanly near t=0.69..0.75
      const u = (t - 0.48) / 0.42;
      clap01 = 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
      ang = 0.29 + clap01 * 0.23;
      phaseIndex = 2;
      contr = 0.5 + clap01 * 0.5;
    } else {
      const p = (t - 0.9) / 0.1;
      ang = 0.29 - Math.sin(p * Math.PI) * 0.04;
      phaseIndex = 3;
      contr = 0.4 * (1 - p);
    }

    const handY = 0.032 + clap01 * 0.38;
    const handX = 0.28 - clap01 * 0.245;
    const handZ = 0.44 - clap01 * 0.06;
    const palmTilt = clap01 * 0.85;
    const palmL = new THREE.Vector3(palmTilt, 1 - palmTilt * 0.72, 0).normalize();
    const palmR = new THREE.Vector3(-palmTilt, 1 - palmTilt * 0.72, 0).normalize();
    const fwd = new THREE.Vector3(0, clap01 * 0.25, 1).normalize();

    const pose = makePushUpPlankPose({
      ang,
      surfaceY: 0.024,
      footZ: -0.82,
      stanceHalf: 0.12,
      handL: new THREE.Vector3(handX, handY, handZ),
      handR: new THREE.Vector3(-handX, handY, handZ),
      handPalmNormalL: palmL,
      handPalmNormalR: palmR,
      handForwardL: fwd,
      handForwardR: fwd.clone(),
    });
    return { pose, phaseIndex, contraction01: contr, cycle01 };
  },

  // 29. Seated Cable Chest Fly (upright inclineBench centered in crossover, chest-height pulleys!)
  seated_cable_fly: ({ depth, phaseIndex, cycle01, eq }) => {
    const cross = eq.use('cableCrossover');
    eq.inclineBench.visible = true;
    eq.setInclineBenchAngle('upright');
    eq.inclineBench.position.set(0, 0, 0.14);
    const squeeze = 1 - depth;
    const pose = makeSeatedBase(0.53, 0.26, -0.22, 0.66, 0.24);
    const shL = new THREE.Vector3(0.196, 0.935, 0.17);
    const shR = new THREE.Vector3(-0.196, 0.935, 0.17);
    const handL = evalCableFlyHand(
      shL,
      new THREE.Vector3(0.94, 0.02, 0.34).normalize(),
      new THREE.Vector3(0.56, 0.02, 0.83).normalize(),
      new THREE.Vector3(-0.22, 0.02, 0.97).normalize(),
      0.44,
      squeeze,
    );
    const handR = evalCableFlyHand(
      shR,
      new THREE.Vector3(-0.94, 0.02, 0.34).normalize(),
      new THREE.Vector3(-0.56, 0.02, 0.83).normalize(),
      new THREE.Vector3(0.22, 0.02, 0.97).normalize(),
      0.44,
      squeeze,
    );
    pose.handL.copy(handL);
    pose.handR.copy(handR);
    pose.elbowPoleL.set(0.7, -0.18, -0.68).normalize();
    pose.elbowPoleR.set(-0.7, -0.18, -0.68).normalize();
    positionCrossoverCables(cross, 0.96, pose.handL, pose.handR);
    return { pose, phaseIndex, contraction01: squeeze, cycle01 };
  },

  // 30. Standing Rotational Cable Press (athletic split stance + torso twist + single-arm cable punch)
  standing_rotational_cable_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = Math.PI;
    eq.cableTower.position.set(-0.68, 0, -0.12);
    const punch = 1 - depth;
    const yaw = -0.32 + punch * 0.72;
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const pose = makeStandingBase(0.83, 0.1, 0.28);
    pose.footL.set(0.32, 0, 0.24);
    pose.footR.set(-0.28, 0, -0.2);
    pose.torsoForward.set(sinY, -0.08, cosY).normalize();
    pose.torsoRight.set(-cosY, 0, sinY).normalize();
    pose.pelvisForward = new THREE.Vector3(
      Math.sin(yaw * 0.45),
      0,
      Math.cos(yaw * 0.45),
    ).normalize();
    pose.pelvisRight = new THREE.Vector3(
      -Math.cos(yaw * 0.45),
      0,
      Math.sin(yaw * 0.45),
    ).normalize();
    pose.headForward = pose.torsoForward.clone();
    pose.handR.set(-0.42 + punch * 0.56, 1.12 + punch * 0.06, 0.06 + punch * 0.52);
    pose.handL.set(0.26 - punch * 0.16, 1.0 - punch * 0.06, 0.14 - punch * 0.12);
    pose.handPostureL = 'neutral';
    applyThumbGrip(pose, undefined, _yGrip);
    pose.elbowPoleR.set(-0.82, -0.24, -0.52).normalize();
    pose.elbowPoleL.set(0.65, -0.4, -0.64).normalize();
    eq.cableStack.position.y = 0.5 + punch * 0.38;
    positionCableDHandle(eq, new THREE.Vector3(0, 1.08, 0.98), toTowerLocal(eq, pose.handR));
    return { pose, phaseIndex, contraction01: punch, cycle01 };
  },
};
