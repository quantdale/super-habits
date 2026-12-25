import * as THREE from 'three';
import { NEUTRAL_BAR_HALF_WIDTH } from '@/reboot/workout/studio3d/equipment';
import { LANDMINE_YOKE_GRIP } from '@/reboot/workout/studio3d/equipmentProps';
import {
  aimLeg,
  mirrorX,
  alignHandToObjectAxis,
  applyBarGrip,
  applyThumbGrip,
  easeInOut,
  makeSeatedBase,
  makeStandingBase,
  positionBarBetween,
  positionCableDHandle,
  positionCableStrands,
  positionKettlebellAtHand,
  positionLandmineTo,
  positionRingsAt,
  positionSeatedMachineArms,
  swingPhase,
  syncDualDumbbellsToGrip,
  syncDumbbellToGrip,
  toTowerLocal,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

const _xGrip = new THREE.Vector3(1, 0, 0);
const _negX = new THREE.Vector3(-1, 0, 0);
const _yGrip = new THREE.Vector3(0, 1, 0);
const _negY = new THREE.Vector3(0, -1, 0);
const _zGrip = new THREE.Vector3(0, 0, 1);
const _negZ = new THREE.Vector3(0, 0, -1);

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
    const barY = 0.56 + pull * 0.32;
    const barZ = 0.21 - pull * 0.08;
    pose.handL.set(0.3, barY, barZ);
    pose.handR.set(-0.3, barY, barZ);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    pose.shoulderProtractL = 0.025 * (1 - pull) - 0.025 * pull;
    pose.shoulderProtractR = 0.025 * (1 - pull) - 0.025 * pull;
    pose.elbowPoleL.set(0.32, 0.65, -0.7).normalize();
    pose.elbowPoleR.set(-0.32, 0.65, -0.7).normalize();
    pose.headForward = new THREE.Vector3(0, -0.58, 0.81).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 2. Single-Arm Dumbbell Row (clean lat-sweep pull toward hip pocket, tucked elbow!)
  single_arm_db_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.dumbbellR.visible = true;
    const pull = 1 - depth;
    const handR = new THREE.Vector3(-0.24, 0.34 + pull * 0.35, 0.24 - pull * 0.34);
    const pose = {
      pelvis: new THREE.Vector3(0.02, 0.78, -0.2),
      ribcage: new THREE.Vector3(0.02, 0.88, 0.24),
      head: new THREE.Vector3(0.02, 0.94, 0.44),
      torsoForward: new THREE.Vector3(0, -0.96, 0.28).normalize(),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      shoulderProtractR: 0.025 * (1 - pull) - 0.025 * pull,
      handL: new THREE.Vector3(0.07, 0.45, 0.36),
      handR,
      footL: new THREE.Vector3(0.06, 0.46, -0.58),
      footR: new THREE.Vector3(-0.34, 0, -0.24),
      elbowPoleL: new THREE.Vector3(0.2, 0.3, -0.9).normalize(),
      elbowPoleR: new THREE.Vector3(-0.22, 0.56, -0.8).normalize(),
      kneePoleL: new THREE.Vector3(0, -0.95, 0.32).normalize(),
      kneePoleR: new THREE.Vector3(-0.2, 0.2, 1).normalize(),
      headForward: new THREE.Vector3(0, -0.82, 0.57).normalize(),
      handPostureL: 'flat' as const,
      handForwardL: new THREE.Vector3(0, 0, 1),
      handPostureR: 'grip' as const,
    };
    syncDumbbellToGrip(pose, 'R', eq.dumbbellR, _zGrip);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 3. Lat Pulldown
  lat_pulldown: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableHandle.visible = true;
    eq.latThighPad.visible = true;
    eq.flatBench.visible = true;
    const pull = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.5, 0.08);
    const lean = -0.04 - pull * 0.17;
    const ribcage = new THREE.Vector3(0, 0.5 + 0.44 * Math.cos(lean), 0.08 + 0.44 * Math.sin(lean));
    const head = new THREE.Vector3(0, 0.5 + 0.64 * Math.cos(lean), 0.08 + 0.64 * Math.sin(lean));
    const barY = 1.48 - pull * 0.52;
    const barZ = 0.18 - pull * 0.04;
    const handL = new THREE.Vector3(0.35, barY, barZ);
    const handR = new THREE.Vector3(-0.35, barY, barZ);
    positionBarBetween(eq.cableHandle, handR, handL);
    eq.cableStack.position.y = 0.44 + pull * 0.48;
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
        shoulderLiftL: 0.045 * (1 - pull) - 0.018 * pull,
        shoulderLiftR: 0.045 * (1 - pull) - 0.018 * pull,
        shoulderProtractL: -0.02 * pull,
        shoulderProtractR: -0.02 * pull,
        handL,
        handR,
        handGripAxisL: _xGrip,
        handGripAxisR: _xGrip,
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
    const lean = 0.22 - pull * 0.29;
    const pelvis = new THREE.Vector3(0, 0.505, -0.16);
    const ribcage = new THREE.Vector3(
      0,
      0.505 + 0.44 * Math.cos(lean),
      -0.16 + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(0, 0.505 + 0.64 * Math.cos(lean), -0.16 + 0.64 * Math.sin(lean));
    const handleZ = 0.45 - pull * 0.46;
    const handleY = 0.72 - pull * 0.03;
    const handL = new THREE.Vector3(0.095, handleY, handleZ);
    const handR = new THREE.Vector3(-0.095, handleY, handleZ);
    eq.cableVGrip.position.set(0, handleY, handleZ);
    eq.cableVGrip.rotation.set(0, 0, 0);
    eq.cableStack.position.y = 0.44 + pull * 0.42;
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
        shoulderProtractL: 0.035 * (1 - pull) - 0.025 * pull,
        shoulderProtractR: 0.035 * (1 - pull) - 0.025 * pull,
        handL,
        handR,
        handGripAxisL: _negY,
        handGripAxisR: _yGrip,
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

  // 5. Pull-Up (chin clearly clears bar at peak pull!)
  pull_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.pullupRig.visible = true;
    const pull = 1 - depth;
    const rise = pull * 0.43;
    const lean = -0.2 * pull;
    const pelvisY = 1.27 + rise;
    const pelvisZ = -0.02;
    const ribcage = new THREE.Vector3(
      0,
      pelvisY + 0.44 * Math.cos(lean),
      pelvisZ + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(
      0,
      pelvisY + 0.64 * Math.cos(lean),
      pelvisZ + 0.64 * Math.sin(lean) - pull * 0.015,
    );
    return {
      pose: {
        pelvis: new THREE.Vector3(0, pelvisY, pelvisZ),
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: 0.045 * (1 - pull) - 0.018 * pull,
        shoulderLiftR: 0.045 * (1 - pull) - 0.018 * pull,
        shoulderProtractL: -0.02 * pull,
        shoulderProtractR: -0.02 * pull,
        handL: new THREE.Vector3(0.34, 2.22, 0),
        handR: new THREE.Vector3(-0.34, 2.22, 0),
        handGripAxisL: _xGrip,
        handGripAxisR: _xGrip,
        footL: new THREE.Vector3(0.11, pelvisY - 0.72, -0.18),
        footR: new THREE.Vector3(-0.11, pelvisY - 0.72, -0.18),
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

  // 6. Underhand Chin-Up (Supinated shoulder-width grip, chin clearly above bar!)
  chin_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.pullupRig.visible = true;
    const pull = 1 - depth;
    const rise = pull * 0.44;
    const lean = -0.2 * pull;
    const pelvisY = 1.26 + rise;
    const pelvisZ = -0.03;
    const ribcage = new THREE.Vector3(
      0,
      pelvisY + 0.44 * Math.cos(lean),
      pelvisZ + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(
      0,
      pelvisY + 0.64 * Math.cos(lean),
      pelvisZ + 0.64 * Math.sin(lean) - pull * 0.01,
    );
    return {
      pose: {
        pelvis: new THREE.Vector3(0, pelvisY, pelvisZ),
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: 0.044 * (1 - pull) - 0.018 * pull,
        shoulderLiftR: 0.044 * (1 - pull) - 0.018 * pull,
        shoulderProtractL: -0.018 * pull,
        shoulderProtractR: -0.018 * pull,
        handL: new THREE.Vector3(0.21, 2.22, 0),
        handR: new THREE.Vector3(-0.21, 2.22, 0),
        handGripAxisL: _negX,
        handGripAxisR: _negX,
        footL: new THREE.Vector3(0.1, pelvisY - 0.72, -0.18),
        footR: new THREE.Vector3(-0.1, pelvisY - 0.72, -0.18),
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

  // 7. Neutral-Grip Pull-Up (Exact lock onto parallel rubber front horns at x=±0.22, y=2.22, z=0.13!)
  neutral_grip_pull_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.pullupRig.visible = true;
    const pull = 1 - depth;
    const rise = pull * 0.43;
    const pelvisY = 1.26 + rise;
    const bodyZ = 0.09 + pull * 0.03;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, pelvisY, bodyZ),
        ribcage: new THREE.Vector3(0, pelvisY + 0.44, bodyZ),
        head: new THREE.Vector3(0, pelvisY + 0.64, bodyZ),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: 0.044 * (1 - pull) - 0.018 * pull,
        shoulderLiftR: 0.044 * (1 - pull) - 0.018 * pull,
        shoulderProtractL: -0.018 * pull,
        shoulderProtractR: -0.018 * pull,
        handL: new THREE.Vector3(0.22, 2.22, 0.13),
        handR: new THREE.Vector3(-0.22, 2.22, 0.13),
        handGripAxisL: _zGrip,
        handGripAxisR: _negZ,
        footL: new THREE.Vector3(0.1, pelvisY - 0.72, bodyZ - 0.16),
        footR: new THREE.Vector3(-0.1, pelvisY - 0.72, bodyZ - 0.16),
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
    const rise = pull * 0.38;
    const lean = -0.2 * pull;
    const pelvisY = 1.32 + rise;
    const pelvisZ = -0.02;
    const ribcage = new THREE.Vector3(
      0,
      pelvisY + 0.44 * Math.cos(lean),
      pelvisZ + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(
      0,
      pelvisY + 0.64 * Math.cos(lean),
      pelvisZ + 0.64 * Math.sin(lean) - pull * 0.015,
    );
    return {
      pose: {
        pelvis: new THREE.Vector3(0, pelvisY, pelvisZ),
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: 0.048 * (1 - pull) - 0.018 * pull,
        shoulderLiftR: 0.048 * (1 - pull) - 0.018 * pull,
        shoulderProtractL: -0.02 * pull,
        shoulderProtractR: -0.02 * pull,
        handL: new THREE.Vector3(0.48, 2.22, 0),
        handR: new THREE.Vector3(-0.48, 2.22, 0),
        handGripAxisL: _xGrip,
        handGripAxisR: _xGrip,
        footL: new THREE.Vector3(0.11, pelvisY - 0.72, -0.16),
        footR: new THREE.Vector3(-0.11, pelvisY - 0.72, -0.16),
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

  // 9. Commando Pull-Up (Perpendicular Side-to-Side Pull with Clear Head-to-Bar Offset!)
  commando_pull_up: ({ cycle01, eq }) => {
    eq.pullupRig.visible = true;
    const s = Math.sin(cycle01 * Math.PI * 2);
    const pull = Math.abs(s);
    const sideShift = Math.sin((s * Math.PI) / 2) * 0.21;
    const rise = pull * 0.3;
    const pelvisY = 1.32 + rise;
    const bodyX = -0.1;
    return {
      pose: {
        pelvis: new THREE.Vector3(bodyX, pelvisY, sideShift),
        ribcage: new THREE.Vector3(bodyX, pelvisY + 0.44, sideShift),
        head: new THREE.Vector3(bodyX, pelvisY + 0.64, sideShift),
        torsoForward: new THREE.Vector3(1, 0, 0),
        torsoRight: new THREE.Vector3(0, 0, 1),
        shoulderLiftL: 0.046 * (1 - pull) - 0.016 * pull,
        shoulderLiftR: 0.046 * (1 - pull) - 0.016 * pull,
        // Staggered neutral grip along the bar directly in front of the athlete's face/chest
        handL: new THREE.Vector3(0.11, 2.22, 0),
        handR: new THREE.Vector3(-0.01, 2.22, 0),
        footL: new THREE.Vector3(bodyX - 0.12, pelvisY - 0.72, sideShift - 0.1),
        footR: new THREE.Vector3(bodyX - 0.12, pelvisY - 0.72, sideShift + 0.1),
        // With torsoRight = +Z, shoulderL is on -Z and shoulderR is on +Z; flare elbows forward & outward!
        elbowPoleL: new THREE.Vector3(0.7, -0.35, -0.62).normalize(),
        elbowPoleR: new THREE.Vector3(0.7, -0.35, 0.62).normalize(),
        kneePoleL: new THREE.Vector3(1, 0.1, 0).normalize(),
        kneePoleR: new THREE.Vector3(1, 0.1, 0).normalize(),
      },
      phaseIndex: swingPhase(cycle01),
      contraction01: pull,
      cycle01,
    };
  },

  // 10. Archer Pull-Up (Unilateral Side-to-Side Pull with Straight Assist Arm!)
  archer_pull_up: ({ cycle01, eq }) => {
    eq.pullupRig.visible = true;
    const wave = Math.sin(cycle01 * Math.PI * 2);
    const pull = Math.abs(wave);
    const shiftX = wave * 0.21;
    const rise = pull * 0.32;
    const lean = -0.2 * pull;
    const pelvisY = 1.32 + rise;
    const pelvisZ = -0.02;
    const ribcage = new THREE.Vector3(
      shiftX,
      pelvisY + 0.44 * Math.cos(lean),
      pelvisZ + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(
      shiftX,
      pelvisY + 0.64 * Math.cos(lean),
      pelvisZ + 0.64 * Math.sin(lean) - pull * 0.015,
    );
    const pullL = Math.max(0, wave);
    const pullR = Math.max(0, -wave);
    return {
      pose: {
        pelvis: new THREE.Vector3(shiftX * 0.85, pelvisY, pelvisZ),
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: 0.045 * (1 - pullL) - 0.018 * pullL + 0.02 * pullR,
        shoulderLiftR: 0.045 * (1 - pullR) - 0.018 * pullR + 0.02 * pullL,
        handL: new THREE.Vector3(0.46, 2.21, 0),
        handR: new THREE.Vector3(-0.46, 2.21, 0),
        handGripAxisL: _xGrip,
        handGripAxisR: _xGrip,
        footL: new THREE.Vector3(shiftX * 0.8 + 0.1, pelvisY - 0.72, -0.15),
        footR: new THREE.Vector3(shiftX * 0.8 - 0.1, pelvisY - 0.72, -0.15),
        elbowPoleL: new THREE.Vector3(0.7, -0.6, 0.35).normalize(),
        elbowPoleR: new THREE.Vector3(-0.7, -0.6, 0.35).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.1, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.1, 1).normalize(),
      },
      phaseIndex: swingPhase(cycle01),
      contraction01: pull,
      cycle01,
    };
  },

  // 11. Scapular Pull-Up (Straight Arms, Pure Scapular Elevation -> Depression!)
  scapular_pull_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.pullupRig.visible = true;
    const depress = 1 - depth;
    const lift = depress * 0.084;
    const pelvisY = 1.235 + lift;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, pelvisY, -0.02),
        ribcage: new THREE.Vector3(0, pelvisY + 0.44, -0.02),
        head: new THREE.Vector3(0, pelvisY + 0.64, -0.02),
        torsoForward: new THREE.Vector3(0, 0.06 * depress, 1).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: 0.052 - depress * 0.084,
        shoulderLiftR: 0.052 - depress * 0.084,
        handL: new THREE.Vector3(0.28, 2.22, 0),
        handR: new THREE.Vector3(-0.28, 2.22, 0),
        footL: new THREE.Vector3(0.1, pelvisY - 0.85, -0.04),
        footR: new THREE.Vector3(-0.1, pelvisY - 0.85, -0.04),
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
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.008;
    const pelvisY = 1.225 + breathe;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, pelvisY, -0.01),
        ribcage: new THREE.Vector3(0, pelvisY + 0.44, -0.01),
        head: new THREE.Vector3(0, pelvisY + 0.64, -0.01),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: 0.05,
        shoulderLiftR: 0.05,
        handL: new THREE.Vector3(0.27, 2.22, 0),
        handR: new THREE.Vector3(-0.27, 2.22, 0),
        footL: new THREE.Vector3(0.1, pelvisY - 0.85, -0.02),
        footR: new THREE.Vector3(-0.1, pelvisY - 0.85, -0.02),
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

  // 13. Bar Muscle-Up (C-Curve High Pull Clear Behind Bar -> Over-Bar Transition -> Straight-Bar Support Dip!)
  bar_muscle_up: ({ cycle01, eq }) => {
    eq.pullupRig.visible = true;
    const t = ((cycle01 % 1) + 1) % 1;
    let rise: number;
    let zShift: number;
    let lean: number;
    let dipBlend: number;
    let footSwingZ: number;
    let phaseIndex: 0 | 1 | 2 | 3;

    if (t < 0.28) {
      // Dead hang -> Explosive C-curve high pull cleanly behind bar (z <= -0.28 so chest/ribs never clip bar!)
      const p = easeInOut(t / 0.28);
      rise = p * 0.62;
      zShift = THREE.MathUtils.lerp(-0.16, -0.27, p) - Math.sin(p * Math.PI) * 0.05;
      lean = -0.14 * Math.sin(p * Math.PI);
      dipBlend = easeInOut((t - 0.18) / 0.1) * 0.35;
      footSwingZ = 0.08 * Math.sin(p * Math.PI);
      phaseIndex = 0;
    } else if (t < 0.44) {
      // Transition: chest snaps forward OVER top of bar while pelvis stays cleanly behind bar plane (z=-0.22)
      const p = easeInOut((t - 0.28) / 0.16);
      rise = 0.62 + p * 0.28;
      zShift = THREE.MathUtils.lerp(-0.27, -0.2, p);
      lean = p * 0.22;
      dipBlend = 0.35 + p * 0.65;
      footSwingZ = -0.05 * p;
      phaseIndex = 1;
    } else if (t < 0.6) {
      // Straight-bar dip lockout: pelvis rises cleanly ABOVE bar (pelvisY = 2.32 > barY = 2.22), bar strictly in front of thighs!
      const p = easeInOut((t - 0.44) / 0.16);
      rise = 0.9 + p * 0.14;
      zShift = THREE.MathUtils.lerp(-0.2, -0.17, p);
      lean = THREE.MathUtils.lerp(0.22, 0.14, p);
      dipBlend = 1;
      footSwingZ = -0.05;
      phaseIndex = 2;
    } else if (t < 0.78) {
      // Controlled descent back behind bar
      const p = easeInOut((t - 0.6) / 0.18);
      rise = 1.04 - p * 0.42;
      zShift = THREE.MathUtils.lerp(-0.17, -0.27, p);
      lean = 0.14 * (1 - p);
      dipBlend = 1 - p * 0.65;
      footSwingZ = -0.05;
      phaseIndex = 3;
    } else {
      // Smooth return to straight dead hang
      const p = easeInOut((t - 0.78) / 0.22);
      rise = 0.62 * (1 - p);
      zShift = THREE.MathUtils.lerp(-0.27, -0.16, p);
      lean = 0;
      dipBlend = 0.35 * (1 - p);
      footSwingZ = -0.05 * (1 - p);
      phaseIndex = 3;
    }

    const pelvisY = 1.28 + rise;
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
    const poleY = THREE.MathUtils.lerp(-0.35, 0.52, dipBlend);
    const hangRatio = 1 - Math.min(1, rise / 0.4);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: 0.045 * hangRatio - 0.025 * dipBlend,
        shoulderLiftR: 0.045 * hangRatio - 0.025 * dipBlend,
        handL: new THREE.Vector3(0.3, 2.22, 0),
        handR: new THREE.Vector3(-0.3, 2.22, 0),
        handGripAxisL: _xGrip,
        handGripAxisR: _xGrip,
        footL: new THREE.Vector3(0.1, pelvisY - 0.78, zShift + footSwingZ),
        footR: new THREE.Vector3(-0.1, pelvisY - 0.78, zShift + footSwingZ),
        elbowPoleL: new THREE.Vector3(0.45, poleY, -0.84).normalize(),
        elbowPoleR: new THREE.Vector3(-0.45, poleY, -0.84).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.1, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.1, 1).normalize(),
      },
      phaseIndex,
      contraction01: Math.min(1, rise / 1.05),
      cycle01,
    };
  },

  // 14. Inverted Bodyweight Row (Reversed Smith rack keeps head/upper back 100% clear of rear diagonal braces!)
  inverted_row: ({ depth, phaseIndex, cycle01, eq }) => {
    const smith = eq.use('smithRack');
    smith.root.rotation.y = Math.PI;
    smith.plates.visible = false;
    // Local (0, 1.04, 0.04) -> world (0, 1.04, -0.04), while uprights & rear braces stay forward (+Z) near knees/feet
    smith.bar.position.set(0, 1.04, 0.04);
    const pull = 1 - depth;
    const pivotZ = 1.07;
    const ang = 0.38 + pull * 0.32;
    const legLen = 0.875;
    const pelvis = new THREE.Vector3(
      0,
      0.03 + Math.sin(ang) * legLen,
      pivotZ - Math.cos(ang) * legLen,
    );
    const ribcage = new THREE.Vector3(
      0,
      0.03 + Math.sin(ang) * (legLen + 0.44),
      pivotZ - Math.cos(ang) * (legLen + 0.44),
    );
    const head = new THREE.Vector3(
      0,
      0.03 + Math.sin(ang) * (legLen + 0.64),
      pivotZ - Math.cos(ang) * (legLen + 0.64),
    );
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, Math.cos(ang), Math.sin(ang)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderProtractL: 0.03 * (1 - pull) - 0.025 * pull,
        shoulderProtractR: 0.03 * (1 - pull) - 0.025 * pull,
        handL: new THREE.Vector3(0.3, 1.04, -0.04),
        handR: new THREE.Vector3(-0.3, 1.04, -0.04),
        handGripAxisL: _xGrip,
        handGripAxisR: _xGrip,
        footL: new THREE.Vector3(0.13, 0.005, pivotZ),
        footR: new THREE.Vector3(-0.13, 0.005, pivotZ),
        elbowPoleL: new THREE.Vector3(0.55, -0.65, 0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.55, -0.65, 0.45).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
        footForwardL: new THREE.Vector3(0, 0.88, 0.48).normalize(),
        footForwardR: new THREE.Vector3(0, 0.88, 0.48).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 15. Gymnastic Ring Row (Head & shoulders stay cleanly clear behind gantry uprights, grounded heels!)
  ring_row: ({ depth, phaseIndex, cycle01, eq }) => {
    const rings = eq.use('gymRings');
    const pull = 1 - depth;
    const pivotZ = 1;
    const ang = 0.42 + pull * 0.3;
    const legLen = 0.875;
    const pelvis = new THREE.Vector3(
      0,
      0.02 + Math.sin(ang) * legLen,
      pivotZ - Math.cos(ang) * legLen,
    );
    const ribcage = new THREE.Vector3(
      0,
      0.02 + Math.sin(ang) * (legLen + 0.44),
      pivotZ - Math.cos(ang) * (legLen + 0.44),
    );
    const head = new THREE.Vector3(
      0,
      0.02 + Math.sin(ang) * (legLen + 0.64),
      pivotZ - Math.cos(ang) * (legLen + 0.64),
    );
    const handL = new THREE.Vector3(0.24 + pull * 0.1, 1.07 - pull * 0.03, 0.04 - pull * 0.05);
    const handR = new THREE.Vector3(-0.24 - pull * 0.1, 1.07 - pull * 0.03, 0.04 - pull * 0.05);
    positionRingsAt(rings, handL, handR, pull * 0.45, -pull * 0.45);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, Math.cos(ang), Math.sin(ang)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderProtractL: 0.03 * (1 - pull) - 0.025 * pull,
        shoulderProtractR: 0.03 * (1 - pull) - 0.025 * pull,
        handL,
        handR,
        footL: new THREE.Vector3(0.14, 0.015, pivotZ),
        footR: new THREE.Vector3(-0.14, 0.015, pivotZ),
        elbowPoleL: new THREE.Vector3(0.45, -0.6, 0.65).normalize(),
        elbowPoleR: new THREE.Vector3(-0.45, -0.6, 0.65).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
        footForwardL: new THREE.Vector3(0, 0.88, 0.48).normalize(),
        footForwardR: new THREE.Vector3(0, 0.88, 0.48).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 16. Pendlay Row (Strict Parallel Torso + Dead-Stop Floor Plates + Clean Chest Clearance!)
  pendlay_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pull = 1 - depth;
    const pose = makeStandingBase(0.75, 1.52, 0.2);
    pose.pelvis.z = -0.24;
    pose.ribcage.set(0, 0.77, 0.2);
    pose.head.set(0, 0.8, 0.4);
    pose.torsoForward.set(0, -0.995, 0.08).normalize();
    pose.headForward = new THREE.Vector3(0, -0.78, 0.62).normalize();
    pose.shoulderProtractL = 0.035 * (1 - pull) - 0.025 * pull;
    pose.shoulderProtractR = 0.035 * (1 - pull) - 0.025 * pull;
    // Stops cleanly at front surface of lower sternum (y=0.64 vs torso center y=0.76 -> 12cm clear!)
    const barY = 0.205 + pull * 0.435;
    const barZ = 0.19;
    pose.handL.set(0.31, barY, barZ);
    pose.handR.set(-0.31, barY, barZ);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    pose.elbowPoleL.set(0.35, 0.85, -0.35).normalize();
    pose.elbowPoleR.set(-0.35, 0.85, -0.35).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 17. Underhand Yates Row (30° Upright Torso + Supinated Grip)
  yates_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pull = 1 - depth;
    const pose = makeStandingBase(0.84, 0.52, 0.17);
    pose.pelvis.z = -0.1;
    pose.ribcage.set(0, 1.22, 0.12);
    pose.head.set(0, 1.4, 0.22);
    pose.torsoForward.set(0, -0.48, 0.88).normalize();
    pose.headForward = new THREE.Vector3(0, -0.25, 0.96).normalize();
    pose.shoulderProtractL = 0.025 * (1 - pull) - 0.025 * pull;
    pose.shoulderProtractR = 0.025 * (1 - pull) - 0.025 * pull;
    const barY = 0.7 + pull * 0.2;
    const barZ = 0.2 - pull * 0.1;
    pose.handL.set(0.27, barY, barZ);
    pose.handR.set(-0.27, barY, barZ);
    applyBarGrip(pose, 'supinated');
    pose.elbowPoleL.set(0.2, 0.35, -0.9).normalize();
    pose.elbowPoleR.set(-0.2, 0.35, -0.9).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 18. Landmine T-Bar Row (Contact-first V-grip T-bar handle mounted behind bumper plate — zero chest/plate clip!)
  t_bar_row: ({ depth, phaseIndex, cycle01, eq }) => {
    const lm = eq.use('landmine');
    lm.tBarHandle.visible = true;
    const pull = 1 - depth;
    const pose = makeStandingBase(0.8, 0.92, 0.28);
    pose.pelvis.z = -0.14;
    pose.ribcage.set(0, 1.07, 0.21);
    pose.head.set(0, 1.2, 0.37);
    pose.footL.set(0.28, 0, 0.04);
    pose.footR.set(-0.28, 0, 0.04);
    pose.kneePoleL.set(0.32, 0.15, 0.94).normalize();
    pose.kneePoleR.set(-0.32, 0.15, 0.94).normalize();
    pose.torsoForward.set(0, -0.78, 0.62).normalize();
    pose.headForward = new THREE.Vector3(0, -0.45, 0.89).normalize();
    pose.shoulderProtractL = 0.035 * (1 - pull) - 0.025 * pull;
    pose.shoulderProtractR = 0.035 * (1 - pull) - 0.025 * pull;

    // Position landmine tip well forward so bumper plate (z=1.44) clears knees & chest while V-grip (z=1.24) pulls to lower chest!
    const tip = new THREE.Vector3(0, 0.44 + pull * 0.34, 0.64 - pull * 0.06);
    positionLandmineTo(lm, tip);
    lm.root.updateMatrixWorld(true);
    const gripWorldL = new THREE.Vector3(0.105, 0.115, 1.22).applyMatrix4(lm.bar.matrixWorld);
    const gripWorldR = new THREE.Vector3(-0.105, 0.115, 1.22).applyMatrix4(lm.bar.matrixWorld);
    pose.handL.copy(gripWorldL);
    pose.handR.copy(gripWorldR);
    pose.handGripAxisL = _negZ;
    pose.handGripAxisR = _zGrip;
    pose.elbowPoleL.set(0.45, 0.65, -0.6).normalize();
    pose.elbowPoleR.set(-0.45, 0.65, -0.6).normalize();
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 19. Meadows Row (Perpendicular Single-Arm Landmine Row anchored cleanly on floor swivel + gripping tip sleeve!)
  meadows_row: ({ depth, phaseIndex, cycle01, eq }) => {
    const lm = eq.use('landmine');
    lm.root.rotation.y = Math.PI / 2;
    // Place swivel base at world (-1.76, 0.08, 0.22) so 1.57m sleeve tip arcs cleanly into the working hand!
    const rootX = -0.98;
    const rootZ = 0.22;
    lm.root.position.set(rootX, 0, rootZ);
    const pull = 1 - depth;
    const pose = makeStandingBase(0.78, 0.96, 0.2);
    pose.pelvis.z = -0.14;
    pose.ribcage.set(0, 1.0, 0.24);
    pose.head.set(0, 1.12, 0.4);
    pose.footL.set(0.2, 0, 0.14);
    pose.footR.set(-0.2, 0, -0.22);
    pose.torsoForward.set(0, -0.84, 0.54).normalize();
    pose.headForward = new THREE.Vector3(0, -0.45, 0.89).normalize();
    pose.shoulderProtractR = 0.035 * (1 - pull) - 0.025 * pull;
    // Left palm braced cleanly atop front knee/lower quad (clear of thigh capsule), right hand grips landmine tip sleeve
    pose.handL.set(0.22, 0.56, 0.17);
    pose.handPostureL = 'flat';
    pose.handForwardL = new THREE.Vector3(0, -0.25, 0.97).normalize();
    pose.elbowPoleL.set(0.68, 0.48, -0.55).normalize();
    const sleeveTipWorld = new THREE.Vector3(-0.25, 0.45 + pull * 0.42, 0.24 - pull * 0.1);
    const localTip = new THREE.Vector3(
      rootZ - sleeveTipWorld.z,
      sleeveTipWorld.y,
      sleeveTipWorld.x - rootX,
    );
    positionLandmineTo(lm, localTip);
    lm.root.updateMatrixWorld(true);
    // Right hand grips protruding tip sleeve at local z=1.57 (13cm clear in front of bumper plate!)
    pose.handR.copy(new THREE.Vector3(0, 0, 1.57).applyMatrix4(lm.bar.matrixWorld));
    pose.handGripAxisR = _xGrip;
    pose.elbowPoleR.set(-0.48, 0.78, -0.4).normalize();
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 20. Chest-Supported Seal Row (Commercial Elevated Seal-Row Bench on Risers — Torso Flush on Pad!)
  seal_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.setFlatBenchElevated(true); // raises bench top cleanly to y = 0.681m on steel risers!
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pull = 1 - depth;
    const by = 0.725;
    const hy = 0.22 + pull * 0.34;
    const handL = new THREE.Vector3(0.34, hy, 0.18 - pull * 0.16);
    const handR = new THREE.Vector3(-0.34, hy, 0.18 - pull * 0.16);
    const pose = {
      pelvis: new THREE.Vector3(0, by, -0.2),
      ribcage: new THREE.Vector3(0, by + 0.015, 0.22),
      head: new THREE.Vector3(0, by + 0.04, 0.43),
      torsoForward: new THREE.Vector3(0, -1, 0),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      shoulderProtractL: 0.025 * (1 - pull) - 0.025 * pull,
      shoulderProtractR: 0.025 * (1 - pull) - 0.025 * pull,
      handL,
      handR,
      footL: new THREE.Vector3(0.14, by - 0.14, -0.97),
      footR: new THREE.Vector3(-0.14, by - 0.14, -0.97),
      footForwardL: new THREE.Vector3(0, -0.35, -0.94).normalize(),
      footForwardR: new THREE.Vector3(0, -0.35, -0.94).normalize(),
      elbowPoleL: new THREE.Vector3(0.62, 0.44, -0.65).normalize(),
      elbowPoleR: new THREE.Vector3(-0.62, 0.44, -0.65).normalize(),
      kneePoleL: new THREE.Vector3(0, -1, 0),
      kneePoleR: new THREE.Vector3(0, -1, 0),
      headForward: new THREE.Vector3(0, -0.82, 0.57).normalize(),
    };
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _negX, _xGrip);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 21. Chest-Supported Incline DB Row (grounded straddled stance & synced neutral DB shafts!)
  chest_supported_db_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pull = 1 - depth;
    const hy = 0.37 + pull * 0.31;
    const hz = -0.24 + pull * 0.14;
    const handL = new THREE.Vector3(-0.3, hy, hz);
    const handR = new THREE.Vector3(0.3, hy, hz);
    const pose = {
      pelvis: new THREE.Vector3(0, 0.62, 0.16),
      ribcage: new THREE.Vector3(0, 0.9, -0.17),
      head: new THREE.Vector3(0, 1.05, -0.31),
      torsoForward: new THREE.Vector3(0, -0.76, -0.65).normalize(),
      torsoRight: new THREE.Vector3(1, 0, 0),
      shoulderProtractL: 0.025 * (1 - pull) - 0.025 * pull,
      shoulderProtractR: 0.025 * (1 - pull) - 0.025 * pull,
      handL,
      handR,
      footL: new THREE.Vector3(-0.29, 0.05, 0.72),
      footR: new THREE.Vector3(0.29, 0.05, 0.72),
      footForwardL: new THREE.Vector3(0, -0.32, -0.947).normalize(),
      footForwardR: new THREE.Vector3(0, -0.32, -0.947).normalize(),
      elbowPoleL: new THREE.Vector3(-0.48, 0.64, 0.6).normalize(),
      elbowPoleR: new THREE.Vector3(0.48, 0.64, 0.6).normalize(),
      kneePoleL: new THREE.Vector3(-0.42, -0.82, -0.38).normalize(),
      kneePoleR: new THREE.Vector3(0.42, -0.82, -0.38).normalize(),
      headForward: new THREE.Vector3(0, -0.45, -0.89).normalize(),
    };
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _negZ, _negZ);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 22. Plate-Loaded Chest-Supported Machine Row (front-boom outer lever arms — zero face/forearm clip!)
  chest_supported_machine_row: ({ depth, phaseIndex, cycle01, eq }) => {
    const mach = eq.use('seatedMachine');
    mach.backPad.visible = false;
    mach.chestPad.visible = true;
    const pull = 1 - depth;
    const pose = makeSeatedBase(0.565, 0.06, 0.12, 0.44, 0.22);
    pose.shoulderProtractL = 0.03 * (1 - pull) - 0.025 * pull;
    pose.shoulderProtractR = 0.03 * (1 - pull) - 0.025 * pull;
    const hz = 0.65 - pull * 0.43;
    const hx = 0.25 + pull * 0.1;
    pose.handL.set(hx, 0.94, hz);
    pose.handR.set(-hx, 0.94, hz);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    pose.elbowPoleL.set(0.55, -0.2, -0.8).normalize();
    pose.elbowPoleR.set(-0.55, -0.2, -0.8).normalize();
    positionSeatedMachineArms(mach, pose.handL, pose.handR, 'row');
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 23. Kettlebell Gorilla Row (Alternating Dual-KB Floor Row)
  gorilla_row: ({ cycle01, eq }) => {
    eq.kettlebell.visible = true;
    const kbR = eq.use('kettlebellR');
    const wave = Math.sin(cycle01 * Math.PI * 2);
    const pullL = Math.max(0, wave);
    const pullR = Math.max(0, -wave);
    const pose = makeStandingBase(0.66, 1.28, 0.42);
    pose.pelvis.z = -0.22;
    pose.ribcage.set(0, 0.78, 0.2);
    pose.head.set(0, 0.88, 0.38);
    pose.torsoForward.set(0, -0.96, 0.28).normalize();
    pose.headForward = new THREE.Vector3(0, -0.6, 0.8).normalize();
    pose.kneePoleL.set(0.62, 0.15, 0.77).normalize();
    pose.kneePoleR.set(-0.62, 0.15, 0.77).normalize();
    pose.shoulderProtractL = 0.03 * (1 - pullL) - 0.025 * pullL;
    pose.shoulderProtractR = 0.03 * (1 - pullR) - 0.025 * pullR;
    pose.handL.set(0.165 + pullL * 0.07, 0.245 + pullL * 0.34, 0.28 - pullL * 0.05);
    pose.handR.set(-0.165 - pullR * 0.07, 0.245 + pullR * 0.34, 0.28 - pullR * 0.05);
    pose.elbowPoleL.set(0.52, 0.75, -0.4).normalize();
    pose.elbowPoleR.set(-0.52, 0.75, -0.4).normalize();
    const kbUp = new THREE.Vector3(0, 1, 0);
    const kbFwd = new THREE.Vector3(0, 0, 1);
    positionKettlebellAtHand(eq.kettlebell, pose.handL, kbUp, kbFwd);
    positionKettlebellAtHand(kbR.root, pose.handR, kbUp, kbFwd);
    alignHandToObjectAxis(pose, 'L', eq.kettlebell, _negX);
    alignHandToObjectAxis(pose, 'R', kbR.root, _xGrip);
    return { pose, phaseIndex: swingPhase(cycle01), contraction01: Math.abs(wave), cycle01 };
  },

  // 24. Dumbbell Renegade Row (Locked-Straight Athletic High-Plank Alternating DB Row!)
  renegade_row: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const wave = Math.sin(cycle01 * Math.PI * 2);
    const pullL = Math.max(0, wave);
    const pullR = Math.max(0, -wave);
    const footFwd = new THREE.Vector3(0, -0.6, 0.8).normalize();
    const footY = 0.024 + 0.6 * 0.168;
    const footZ = -0.84;
    const anchorY = footY + 0.8 * 0.058;
    const anchorZ = footZ + 0.6 * 0.058;
    const ang = 0.36;
    const legLen = 0.808;
    const sinA = Math.sin(ang);
    const cosA = Math.cos(ang);
    const pelvis = new THREE.Vector3(0, anchorY + sinA * legLen, anchorZ + cosA * legLen);
    const ribcage = new THREE.Vector3(
      0,
      anchorY + sinA * (legLen + 0.44),
      anchorZ + cosA * (legLen + 0.44),
    );
    const head = new THREE.Vector3(
      0,
      anchorY + sinA * (legLen + 0.645),
      anchorZ + cosA * (legLen + 0.645),
    );
    const handL = new THREE.Vector3(0.23 + pullL * 0.05, 0.098 + pullL * 0.3, 0.42 - pullL * 0.22);
    const handR = new THREE.Vector3(-0.23 - pullR * 0.05, 0.098 + pullR * 0.3, 0.42 - pullR * 0.22);
    const pose = {
      pelvis,
      ribcage,
      head,
      torsoForward: new THREE.Vector3(0, -cosA, sinA).normalize(),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      shoulderProtractL: -0.025 * pullL,
      shoulderProtractR: -0.025 * pullR,
      handL,
      handR,
      footL: new THREE.Vector3(0.24, footY, footZ),
      footR: new THREE.Vector3(-0.24, footY, footZ),
      elbowPoleL: new THREE.Vector3(0.38, 0.82, -0.42).normalize(),
      elbowPoleR: new THREE.Vector3(-0.38, 0.82, -0.42).normalize(),
      kneePoleL: new THREE.Vector3(0.05, -0.98, 0.18).normalize(),
      kneePoleR: new THREE.Vector3(-0.05, -0.98, 0.18).normalize(),
      footForwardL: footFwd,
      footForwardR: footFwd.clone(),
      headForward: new THREE.Vector3(0, -0.88, 0.47).normalize(),
    };
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _zGrip, _zGrip);
    return { pose, phaseIndex: swingPhase(cycle01), contraction01: Math.abs(wave), cycle01 };
  },

  // 25. Close-Grip V-Bar Lat Pulldown
  close_grip_lat_pulldown: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableVGrip.visible = true;
    eq.latThighPad.visible = true;
    eq.flatBench.visible = true;
    const pull = 1 - depth;
    const lean = -0.05 - pull * 0.16;
    const pelvis = new THREE.Vector3(0, 0.5, 0.08);
    const ribcage = new THREE.Vector3(0, 0.5 + 0.44 * Math.cos(lean), 0.08 + 0.44 * Math.sin(lean));
    const head = new THREE.Vector3(0, 0.5 + 0.64 * Math.cos(lean), 0.08 + 0.64 * Math.sin(lean));
    const hy = 1.44 - pull * 0.44;
    const hz = 0.18 - pull * 0.02;
    const handL = new THREE.Vector3(0.095, hy, hz);
    const handR = new THREE.Vector3(-0.095, hy, hz);
    eq.cableVGrip.position.set(0, hy, hz);
    eq.cableVGrip.rotation.set(-Math.PI / 2, 0, 0);
    eq.cableStack.position.y = 0.44 + pull * 0.48;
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
        shoulderLiftL: 0.045 * (1 - pull) - 0.018 * pull,
        shoulderLiftR: 0.045 * (1 - pull) - 0.018 * pull,
        shoulderProtractL: -0.02 * pull,
        shoulderProtractR: -0.02 * pull,
        handL,
        handR,
        handGripAxisL: _xGrip,
        handGripAxisR: _xGrip,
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

  // 26. Single-Arm Cable Lat Pulldown (Half-Kneeling Iliac Pull — Healthy ~70° Bottom Elbow Bend!)
  single_arm_lat_pulldown: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.floorMat.visible = true;
    const pull = 1 - depth;
    const handR = new THREE.Vector3(-0.24 - pull * 0.04, 1.38 - pull * 0.48, 0.26 - pull * 0.1);
    eq.cableStack.position.y = 0.44 + pull * 0.44;
    positionCableDHandle(eq, new THREE.Vector3(0, 2.06, 0.76), handR.clone());
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.48, -0.04),
        ribcage: new THREE.Vector3(0, 0.92, -0.02),
        head: new THREE.Vector3(0, 1.12, -0.02),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftR: 0.045 * (1 - pull) - 0.018 * pull,
        handL: new THREE.Vector3(0.24, 0.56, 0.24),
        handR,
        handPostureL: 'neutral',
        handGripAxisR: _yGrip,
        footL: new THREE.Vector3(0.18, 0.024, 0.34),
        footR: new THREE.Vector3(-0.14, 0.14, -0.44),
        footForwardR: new THREE.Vector3(0, -0.88, 0.47).normalize(),
        elbowPoleL: new THREE.Vector3(0.4, -0.4, -0.8).normalize(),
        elbowPoleR: new THREE.Vector3(-0.42, -0.74, -0.52).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.35, 0.93).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.85, 0.52).normalize(),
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
    const pose = makeStandingBase(0.84, 0.36, 0.18);
    pose.pelvis.z = -0.2;
    pose.footL.z = -0.14;
    pose.footR.z = -0.14;
    pose.ribcage.set(0, 1.24, -0.06);
    pose.head.set(0, 1.42, 0.04);
    pose.torsoForward.set(0, -0.35, 0.93).normalize();
    pose.shoulderProtractL = 0.02 * (1 - pull) - 0.02 * pull;
    pose.shoulderProtractR = 0.02 * (1 - pull) - 0.02 * pull;
    const ang = 0.25 - pull * 1.45; // high arc down to thighs!
    const reach = 0.49;
    const hy = 1.2 + Math.sin(ang) * reach;
    const hz = -0.04 + Math.cos(ang) * reach;
    pose.handL.set(0.27, hy, hz);
    pose.handR.set(-0.27, hy, hz);
    applyBarGrip(pose, 'pronated');
    pose.elbowPoleL.set(0.3, -0.5, -0.8).normalize();
    pose.elbowPoleR.set(-0.3, -0.5, -0.8).normalize();
    positionBarBetween(eq.cableHandle, pose.handR, pose.handL);
    eq.cableStack.position.y = 0.44 + pull * 0.44;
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
    const lean = 0.14 - pull * 0.2;
    const pelvis = new THREE.Vector3(0, 0.505, -0.16);
    const ribcage = new THREE.Vector3(
      0,
      0.505 + 0.44 * Math.cos(lean),
      -0.16 + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(0, 0.505 + 0.64 * Math.cos(lean), -0.16 + 0.64 * Math.sin(lean));
    const hz = 0.41 - pull * 0.37;
    const hy = 0.88;
    const handL = new THREE.Vector3(0.32, hy, hz);
    const handR = new THREE.Vector3(-0.32, hy, hz);
    positionBarBetween(eq.cableHandle, handR, handL);
    eq.cableStack.position.y = 0.44 + pull * 0.42;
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
        shoulderProtractL: 0.035 * (1 - pull) - 0.025 * pull,
        shoulderProtractR: 0.035 * (1 - pull) - 0.025 * pull,
        handL,
        handR,
        handGripAxisL: _xGrip,
        handGripAxisR: _xGrip,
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

  // 29. Single-Arm Rotational Standing Cable Row (clear thoracic rotation & full lat stroke!)
  single_arm_standing_cable_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    const pull = 1 - depth;
    const yaw = 0.38 - pull * 0.78;
    const pose = makeStandingBase(0.8, 0.08, 0.2);
    pose.footL.z = 0.22;
    pose.footR.z = -0.2;
    pose.pelvisForward = new THREE.Vector3(0, 0, 1);
    pose.pelvisRight = new THREE.Vector3(-1, 0, 0);
    pose.torsoForward.set(Math.sin(yaw), 0, Math.cos(yaw)).normalize();
    pose.torsoRight.set(-Math.cos(yaw), 0, Math.sin(yaw)).normalize();
    pose.shoulderProtractR = 0.035 * (1 - pull) - 0.03 * pull;
    pose.handR.set(-0.1 - pull * 0.22, 1.0, 0.62 - pull * 0.56);
    pose.handL.set(0.27 + pull * 0.04, 0.8, 0.06 + pull * 0.1);
    pose.handPostureL = 'neutral';
    pose.elbowPoleR.set(-0.35, -0.15, -0.92).normalize();
    eq.cableStack.position.y = 0.44 + pull * 0.38;
    positionCableDHandle(eq, new THREE.Vector3(0, 1.0, 0.98), pose.handR.clone());
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 30. Rack Pull (Knee-Height Power Rack Partial Deadlift resting cleanly atop visible safety pins!)
  rack_pull: ({ depth, phaseIndex, cycle01, eq }) => {
    const smith = eq.use('smithRack');
    smith.safetyPins.visible = true;
    const barY = 0.8 - depth * 0.21; // stops cleanly atop red safety catch rails (y = 0.59)!
    smith.bar.position.set(0, barY, 0.04);
    const pelvisY = 0.87 - depth * 0.13;
    const pelvisZ = -0.11 - depth * 0.15;
    const lean = 0.04 + depth * 0.58;
    const pose = makeStandingBase(pelvisY, lean, 0.17);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.shoulderProtractL = -0.02 * (1 - depth);
    pose.shoulderProtractR = -0.02 * (1 - depth);
    pose.footL.z = -0.1;
    pose.footR.z = -0.1;
    pose.handL.set(0.28, barY, 0.04);
    pose.handR.set(-0.28, barY, 0.04);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    return { pose, phaseIndex, contraction01: 1 - depth, cycle01 };
  },

  // 31. Barbell Shrug (Full Visible Clavicular/Trapezius Elevation!)
  barbell_shrug: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const shrug = 1 - depth;
    const pose = makeStandingBase(0.88, 0.05 - shrug * 0.05, 0.17);
    pose.shoulderLiftL = -0.03 + shrug * 0.085;
    pose.shoulderLiftR = -0.03 + shrug * 0.085;
    pose.shoulderProtractL = -0.015 * shrug;
    pose.shoulderProtractR = -0.015 * shrug;
    const barY = 0.74 + shrug * 0.1;
    pose.handL.set(0.27, barY, 0.13);
    pose.handR.set(-0.27, barY, 0.13);
    applyBarGrip(pose, 'pronated');
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: shrug, cycle01 };
  },

  // 32. Dumbbell Shrug (Full Visible Clavicular/Trapezius Elevation!)
  dumbbell_shrug: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const shrug = 1 - depth;
    const pose = makeStandingBase(0.88, 0.04 - shrug * 0.04, 0.16);
    pose.shoulderLiftL = -0.03 + shrug * 0.085;
    pose.shoulderLiftR = -0.03 + shrug * 0.085;
    pose.shoulderProtractL = -0.015 * shrug;
    pose.shoulderProtractR = -0.015 * shrug;
    const y = 0.73 + shrug * 0.1;
    pose.handL.set(0.27, y, 0.02);
    pose.handR.set(-0.27, y, 0.02);
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _zGrip, _zGrip);
    return { pose, phaseIndex, contraction01: shrug, cycle01 };
  },

  // 33. 45° Back Extension (Roman Chair — full ~75° hip hinge flexion!)
  back_extension: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('romanChair');
    const ext = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.96, 0.17);
    // Hinge from 0.76 rad (neutral 45° aligned) down to 2.04 rad (full 75° forward fold over pads)
    const torsoAng = 0.76 + depth * 1.28;
    const sinA = Math.sin(torsoAng);
    const cosA = Math.cos(torsoAng);
    const ribcage = new THREE.Vector3(0, pelvis.y + 0.44 * cosA, pelvis.z + 0.44 * sinA);
    const head = new THREE.Vector3(0, pelvis.y + 0.64 * cosA, pelvis.z + 0.64 * sinA);
    const torsoForward = new THREE.Vector3(0, -sinA, cosA).normalize();
    const handBase = ribcage.clone().addScaledVector(torsoForward, 0.18);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: handBase.clone().add(new THREE.Vector3(0.1, -0.02, 0)),
        handR: handBase.clone().add(new THREE.Vector3(-0.1, -0.02, 0)),
        footL: new THREE.Vector3(0.15, 0.23, -0.4),
        footR: new THREE.Vector3(-0.15, 0.23, -0.4),
        elbowPoleL: new THREE.Vector3(0.75, 0.2, 0.62).normalize(),
        elbowPoleR: new THREE.Vector3(-0.75, 0.2, 0.62).normalize(),
        kneePoleL: new THREE.Vector3(0, -0.66, 0.75).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.66, 0.75).normalize(),
        footForwardL: new THREE.Vector3(0, -0.66, 0.75).normalize(),
        footForwardR: new THREE.Vector3(0, -0.66, 0.75).normalize(),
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
    const pelvis = new THREE.Vector3(0, 0.15, -0.06);
    const spineMid = new THREE.Vector3(0, 0.165 + arch * 0.05, 0.15);
    const ribcage = new THREE.Vector3(0, 0.185 + arch * 0.17, 0.36 - arch * 0.02);
    const head = new THREE.Vector3(0, 0.205 + arch * 0.25, 0.56 - arch * 0.03);
    const handFwd = new THREE.Vector3(0, 0.12 + arch * 0.34, 1).normalize();
    return {
      pose: {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.96, 0.22 + arch * 0.34).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, 0.15 + arch * 0.34, 0.84 - arch * 0.06),
        handR: new THREE.Vector3(-0.24, 0.15 + arch * 0.34, 0.84 - arch * 0.06),
        footL: new THREE.Vector3(0.14, 0.19 + arch * 0.22, -0.89 + arch * 0.05),
        footR: new THREE.Vector3(-0.14, 0.19 + arch * 0.22, -0.89 + arch * 0.05),
        footForwardL: new THREE.Vector3(0, -0.25, -0.97).normalize(),
        footForwardR: new THREE.Vector3(0, -0.25, -0.97).normalize(),
        elbowPoleL: new THREE.Vector3(0.55, 0.35, -0.7).normalize(),
        elbowPoleR: new THREE.Vector3(-0.55, 0.35, -0.7).normalize(),
        kneePoleL: new THREE.Vector3(0.12, -0.99, 0).normalize(),
        kneePoleR: new THREE.Vector3(-0.12, -0.99, 0).normalize(),
        headForward: new THREE.Vector3(0, -0.78 + arch * 0.36, 0.62 + arch * 0.2).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handForwardL: handFwd,
        handForwardR: handFwd,
        handPalmNormalL: new THREE.Vector3(0, 1, 0),
        handPalmNormalR: new THREE.Vector3(0, 1, 0),
      },
      phaseIndex,
      contraction01: arch,
      cycle01,
    };
  },

  // 35. Behind-the-Neck Pull-Up (wide overhand grip, head tucked slightly forward of bar)
  behind_the_neck_pull_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.pullupRig.visible = true;
    const pull = 1 - depth;
    const rise = pull * 0.41;
    const lean = 0.06 + pull * 0.14;
    const pelvisY = 1.25 + rise;
    const pelvisZ = 0.08 + pull * 0.04;
    const ribcage = new THREE.Vector3(
      0,
      pelvisY + 0.44 * Math.cos(lean),
      pelvisZ + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(
      0,
      pelvisY + 0.63 * Math.cos(lean),
      pelvisZ + 0.64 * Math.sin(lean) + pull * 0.03,
    );
    return {
      pose: {
        pelvis: new THREE.Vector3(0, pelvisY, pelvisZ),
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: 0.04 * (1 - pull) - 0.018 * pull,
        shoulderLiftR: 0.04 * (1 - pull) - 0.018 * pull,
        shoulderProtractL: -0.022 * pull,
        shoulderProtractR: -0.022 * pull,
        handL: new THREE.Vector3(0.42, 2.22, 0),
        handR: new THREE.Vector3(-0.42, 2.22, 0),
        handGripAxisL: _xGrip,
        handGripAxisR: _xGrip,
        footL: new THREE.Vector3(0.11, pelvisY - 0.72, pelvisZ - 0.18),
        footR: new THREE.Vector3(-0.11, pelvisY - 0.72, pelvisZ - 0.18),
        elbowPoleL: new THREE.Vector3(0.86, -0.48, -0.15).normalize(),
        elbowPoleR: new THREE.Vector3(-0.86, -0.48, -0.15).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.1, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.1, 1).normalize(),
        headForward: new THREE.Vector3(0, -0.35, 0.94).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 36. Chest-to-Bar Chin-Up (high explosive supinated pull with upper chest meeting bar)
  chest_to_bar_chin_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.pullupRig.visible = true;
    const pull = 1 - depth;
    const rise = pull * 0.5;
    const lean = -0.3 * pull;
    const pelvisY = 1.27 + rise;
    const pelvisZ = -0.02 + pull * 0.06;
    const ribcage = new THREE.Vector3(
      0,
      pelvisY + 0.44 * Math.cos(lean),
      pelvisZ + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(
      0,
      pelvisY + 0.64 * Math.cos(lean),
      pelvisZ + 0.64 * Math.sin(lean) - pull * 0.02,
    );
    return {
      pose: {
        pelvis: new THREE.Vector3(0, pelvisY, pelvisZ),
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: 0.044 * (1 - pull) - 0.02 * pull,
        shoulderLiftR: 0.044 * (1 - pull) - 0.02 * pull,
        shoulderProtractL: -0.022 * pull,
        shoulderProtractR: -0.022 * pull,
        handL: new THREE.Vector3(0.22, 2.22, 0),
        handR: new THREE.Vector3(-0.22, 2.22, 0),
        handGripAxisL: _negX,
        handGripAxisR: _negX,
        footL: new THREE.Vector3(0.1, pelvisY - 0.72, pelvisZ - 0.18),
        footR: new THREE.Vector3(-0.1, pelvisY - 0.72, pelvisZ - 0.18),
        elbowPoleL: new THREE.Vector3(0.24, -0.58, 0.78 - pull * 0.55).normalize(),
        elbowPoleR: new THREE.Vector3(-0.24, -0.58, 0.78 - pull * 0.55).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.1, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.1, 1).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 37. Underhand Lat Pulldown (supinated shoulder-width grip, knees under pad, elbows forward-down)
  underhand_lat_pulldown: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableHandle.visible = true;
    eq.latThighPad.visible = true;
    eq.flatBench.visible = true;
    const pull = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.5, 0.08);
    const lean = -0.04 - pull * 0.16;
    const ribcage = new THREE.Vector3(0, 0.5 + 0.44 * Math.cos(lean), 0.08 + 0.44 * Math.sin(lean));
    const head = new THREE.Vector3(0, 0.5 + 0.64 * Math.cos(lean), 0.08 + 0.64 * Math.sin(lean));
    const barY = 1.48 - pull * 0.52;
    const barZ = 0.2 - pull * 0.03;
    const handL = new THREE.Vector3(0.22, barY, barZ);
    const handR = new THREE.Vector3(-0.22, barY, barZ);
    positionBarBetween(eq.cableHandle, handR, handL);
    eq.cableStack.position.y = 0.44 + pull * 0.48;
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
        shoulderLiftL: 0.045 * (1 - pull) - 0.018 * pull,
        shoulderLiftR: 0.045 * (1 - pull) - 0.018 * pull,
        shoulderProtractL: -0.018 * pull,
        shoulderProtractR: -0.018 * pull,
        handL,
        handR,
        handGripAxisL: _negX,
        handGripAxisR: _negX,
        footL: new THREE.Vector3(0.18, 0, 0.48),
        footR: new THREE.Vector3(-0.18, 0, 0.48),
        elbowPoleL: new THREE.Vector3(0.24, -0.58, 0.78).normalize(),
        elbowPoleR: new THREE.Vector3(-0.24, -0.58, 0.78).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.3, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.3, 1).normalize(),
        headForward: new THREE.Vector3(0, 0.14, 0.99).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 38. Neutral-Grip / MAG-Grip Lat Pulldown
  neutral_grip_lat_pulldown: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableNeutralBar.visible = true;
    eq.latThighPad.visible = true;
    eq.flatBench.visible = true;
    const pull = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.5, 0.08);
    const lean = -0.05 - pull * 0.16;
    const ribcage = new THREE.Vector3(0, 0.5 + 0.44 * Math.cos(lean), 0.08 + 0.44 * Math.sin(lean));
    const head = new THREE.Vector3(0, 0.5 + 0.64 * Math.cos(lean), 0.08 + 0.64 * Math.sin(lean));
    const barY = 1.48 - pull * 0.52;
    const barZ = 0.2 - pull * 0.03;
    const handL = new THREE.Vector3(NEUTRAL_BAR_HALF_WIDTH, barY, barZ);
    const handR = new THREE.Vector3(-NEUTRAL_BAR_HALF_WIDTH, barY, barZ);
    eq.cableNeutralBar.position.set(0, barY, barZ);
    eq.cableStack.position.y = 0.44 + pull * 0.48;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 2.06, 0.76),
      new THREE.Vector3(0, 2.06, barZ),
      new THREE.Vector3(0, barY + 0.13, barZ),
    ]);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: 0.045 * (1 - pull) - 0.018 * pull,
        shoulderLiftR: 0.045 * (1 - pull) - 0.018 * pull,
        shoulderProtractL: -0.02 * pull,
        shoulderProtractR: -0.02 * pull,
        handL,
        handR,
        handGripAxisL: _zGrip,
        handGripAxisR: _negZ,
        footL: new THREE.Vector3(0.18, 0, 0.48),
        footR: new THREE.Vector3(-0.18, 0, 0.48),
        elbowPoleL: new THREE.Vector3(0.45, -0.58, 0.68).normalize(),
        elbowPoleR: new THREE.Vector3(-0.45, -0.58, 0.68).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.3, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.3, 1).normalize(),
        headForward: new THREE.Vector3(0, 0.14, 0.99).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 39. Single-Arm Machine Pulldown / Iso-Lateral High Row
  single_arm_machine_pulldown: ({ depth, phaseIndex, cycle01, eq }) => {
    const mach = eq.use('seatedMachine');
    mach.backPad.visible = false;
    mach.chestPad.visible = true;
    const pull = 1 - depth;
    const pose = makeSeatedBase(0.565, 0.06, 0.1, 0.44, 0.22);
    pose.shoulderLiftR = 0.04 * (1 - pull) - 0.016 * pull;
    pose.shoulderProtractR = 0.025 * (1 - pull) - 0.022 * pull;
    const hy = 1.38 - pull * 0.48;
    const hz = 0.52 - pull * 0.32;
    pose.handR.set(-0.27 - pull * 0.05, hy, hz);
    pose.handL.set(0.24, 0.94, 0.56);
    pose.handGripAxisR = _negZ;
    pose.handGripAxisL = _xGrip;
    pose.elbowPoleR.set(-0.46, -0.52, -0.72).normalize();
    pose.elbowPoleL.set(0.4, -0.35, -0.84).normalize();
    positionSeatedMachineArms(mach, pose.handL, pose.handR, 'row');
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 40. Chest-Supported T-Bar Row (prone incline bench + wide-grip barbell/T-bar pull)
  chest_supported_t_bar_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.inclineBench.position.set(0, 0, 0.2);
    const lm = eq.use('landmine');
    // The loaded bar pivots ahead of the bench and its yoke reaches back around the pad
    lm.root.position.set(0, 0, -0.86);
    lm.bar.scale.z = 0.78;
    lm.yoke.visible = true;
    const pull = 1 - depth;
    positionLandmineTo(lm, new THREE.Vector3(0, 0.37 + pull * 0.45, 0.76));
    lm.root.updateMatrixWorld(true);
    const { x: gripX, z: gripZ } = LANDMINE_YOKE_GRIP;
    const handL = new THREE.Vector3(-gripX, 0, gripZ).applyMatrix4(lm.bar.matrixWorld);
    const handR = new THREE.Vector3(gripX, 0, gripZ).applyMatrix4(lm.bar.matrixWorld);
    const pose = {
      pelvis: new THREE.Vector3(0, 0.62, 0.36),
      ribcage: new THREE.Vector3(0, 0.9, 0.03),
      head: new THREE.Vector3(0, 1.05, -0.11),
      torsoForward: new THREE.Vector3(0, -0.76, -0.65).normalize(),
      torsoRight: new THREE.Vector3(1, 0, 0),
      shoulderProtractL: 0.03 * (1 - pull) - 0.025 * pull,
      shoulderProtractR: 0.03 * (1 - pull) - 0.025 * pull,
      handL,
      handR,
      handGripAxisL: _negX,
      handGripAxisR: _negX,
      footL: new THREE.Vector3(-0.29, 0.05, 0.92),
      footR: new THREE.Vector3(0.29, 0.05, 0.92),
      footForwardL: new THREE.Vector3(0, -0.32, -0.947).normalize(),
      footForwardR: new THREE.Vector3(0, -0.32, -0.947).normalize(),
      elbowPoleL: new THREE.Vector3(-0.74, 0.56, 0.38).normalize(),
      elbowPoleR: new THREE.Vector3(0.74, 0.56, 0.38).normalize(),
      kneePoleL: new THREE.Vector3(-0.42, -0.82, -0.38).normalize(),
      kneePoleR: new THREE.Vector3(0.42, -0.82, -0.38).normalize(),
      headForward: new THREE.Vector3(0, -0.45, -0.89).normalize(),
    };
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 41. Smith Machine Bent-Over Row
  smith_machine_bent_over_row: ({ depth, phaseIndex, cycle01, eq }) => {
    const smith = eq.use('smithRack');
    const pull = 1 - depth;
    const pose = makeStandingBase(0.84, 0.88, 0.18);
    pose.pelvis.z = -0.3;
    pose.ribcage.set(0, 1.1, 0.04);
    pose.head.set(0, 1.24, 0.2);
    pose.footL.z = -0.14;
    pose.footR.z = -0.14;
    pose.torsoForward.set(0, -0.68, 0.73).normalize();
    pose.headForward = new THREE.Vector3(0, -0.35, 0.94).normalize();
    pose.shoulderProtractL = 0.025 * (1 - pull) - 0.025 * pull;
    pose.shoulderProtractR = 0.025 * (1 - pull) - 0.025 * pull;
    const barY = 0.56 + pull * 0.34;
    smith.bar.position.set(0, barY, 0.04);
    pose.handL.set(0.32, barY, 0.04);
    pose.handR.set(-0.32, barY, 0.04);
    applyBarGrip(pose, 'pronated');
    pose.elbowPoleL.set(0.54, 0.65, -0.53).normalize();
    pose.elbowPoleR.set(-0.54, 0.65, -0.53).normalize();
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 42. Chest-Supported Smith Machine Row (incline bench centered under Smith bar)
  chest_supported_smith_row: ({ depth, phaseIndex, cycle01, eq }) => {
    const smith = eq.use('smithRack');
    eq.inclineBench.visible = true;
    eq.inclineBench.position.set(0, 0, 0.2);
    const pull = 1 - depth;
    const barY = 0.42 + pull * 0.28;
    smith.bar.position.set(0, barY, 0.04);
    const pose = {
      pelvis: new THREE.Vector3(0, 0.62, 0.36),
      ribcage: new THREE.Vector3(0, 0.9, 0.03),
      head: new THREE.Vector3(0, 1.05, -0.11),
      torsoForward: new THREE.Vector3(0, -0.76, -0.65).normalize(),
      torsoRight: new THREE.Vector3(1, 0, 0),
      shoulderProtractL: 0.025 * (1 - pull) - 0.025 * pull,
      shoulderProtractR: 0.025 * (1 - pull) - 0.025 * pull,
      handL: new THREE.Vector3(-0.32, barY, 0.04),
      handR: new THREE.Vector3(0.32, barY, 0.04),
      handGripAxisL: _negX,
      handGripAxisR: _negX,
      footL: new THREE.Vector3(-0.29, 0.05, 0.92),
      footR: new THREE.Vector3(0.29, 0.05, 0.92),
      footForwardL: new THREE.Vector3(0, -0.32, -0.947).normalize(),
      footForwardR: new THREE.Vector3(0, -0.32, -0.947).normalize(),
      elbowPoleL: new THREE.Vector3(-0.58, 0.62, 0.53).normalize(),
      elbowPoleR: new THREE.Vector3(0.58, 0.62, 0.53).normalize(),
      kneePoleL: new THREE.Vector3(-0.42, -0.82, -0.38).normalize(),
      kneePoleR: new THREE.Vector3(0.42, -0.82, -0.38).normalize(),
      headForward: new THREE.Vector3(0, -0.45, -0.89).normalize(),
    };
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 43. Single-Arm Smith Machine Row (braced free hand on Smith upright, pulling center of bar)
  single_arm_smith_row: ({ depth, phaseIndex, cycle01, eq }) => {
    const smith = eq.use('smithRack');
    const pull = 1 - depth;
    const pose = makeStandingBase(0.84, 0.88, 0.22);
    pose.pelvis.set(0.22, 0.84, -0.3);
    pose.ribcage.set(0.22, 1.1, 0.04);
    pose.head.set(0.22, 1.24, 0.2);
    pose.footL.set(0.42, 0, -0.06);
    pose.footR.set(0.04, 0, -0.22);
    pose.torsoForward.set(0, -0.68, 0.73).normalize();
    pose.headForward = new THREE.Vector3(0, -0.35, 0.94).normalize();
    pose.shoulderProtractR = 0.025 * (1 - pull) - 0.025 * pull;
    const barY = 0.56 + pull * 0.34;
    smith.bar.position.set(0, barY, 0.04);
    pose.handR.set(0.02, barY, 0.04);
    pose.handL.set(0.58, 1.26, 0.04);
    pose.handGripAxisR = _xGrip;
    pose.handGripAxisL = _yGrip;
    pose.elbowPoleR.set(-0.42, 0.68, -0.6).normalize();
    pose.elbowPoleL.set(0.65, -0.25, -0.72).normalize();
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 44. Half-Kneeling Single-Arm Cable Row
  half_kneeling_cable_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.floorMat.visible = true;
    const pull = 1 - depth;
    const lean = 0.14 - pull * 0.18;
    const pelvis = new THREE.Vector3(0, 0.5, -0.24);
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
    const handR = new THREE.Vector3(-0.2 - pull * 0.05, 0.86 - pull * 0.1, 0.375 - pull * 0.535);
    const handL = new THREE.Vector3(0.24, 0.64, 0.02);
    const pose = {
      pelvis,
      ribcage,
      head,
      torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      shoulderProtractR: 0.032 * (1 - pull) - 0.025 * pull,
      handL,
      handR,
      handPostureL: 'neutral' as const,
      footL: new THREE.Vector3(0.18, 0, 0.14),
      footR: new THREE.Vector3(-0.15, 0.06, -0.66),
      footForwardR: new THREE.Vector3(0, -0.35, -0.94).normalize(),
      elbowPoleL: new THREE.Vector3(0.6, -0.5, -0.62).normalize(),
      elbowPoleR: new THREE.Vector3(-0.32, -0.25, -0.91).normalize(),
      kneePoleL: new THREE.Vector3(0.08, 0.3, 0.95).normalize(),
      kneePoleR: new THREE.Vector3(0, -1, 0.05).normalize(),
      headForward: new THREE.Vector3(0, 0, 1),
    };
    applyThumbGrip(pose, undefined, _yGrip);
    eq.cableStack.position.y = 0.44 + pull * 0.42;
    positionCableDHandle(eq, new THREE.Vector3(0, 0.84, 0.98), toTowerLocal(eq, pose.handR));
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 45. Box Reverse Hyperextension (prone torso on plyoBox, straight legs lifting to horizontal!)
  box_reverse_hyperextension: ({ depth, phaseIndex, cycle01, eq }) => {
    const box = eq.use('plyoBox');
    box.root.position.set(0, 0, 0.24);
    const lift = 1 - depth;
    const pose: RigPose = {
      pelvis: new THREE.Vector3(0, 0.58, -0.02),
      ribcage: new THREE.Vector3(0, 0.6, 0.41),
      head: new THREE.Vector3(0, 0.62, 0.61),
      torsoForward: new THREE.Vector3(0, -1, 0),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL: new THREE.Vector3(0.32, 0.36, 0.46),
      handR: new THREE.Vector3(-0.32, 0.36, 0.46),
      handGripAxisL: _yGrip,
      handGripAxisR: _negY,
      footL: new THREE.Vector3(),
      footR: new THREE.Vector3(),
      elbowPoleL: new THREE.Vector3(0.6, 0.4, 0.7).normalize(),
      elbowPoleR: new THREE.Vector3(-0.6, 0.4, 0.7).normalize(),
      kneePoleL: new THREE.Vector3(0.05, -0.99, 0.1).normalize(),
      kneePoleR: new THREE.Vector3(-0.05, -0.99, 0.1).normalize(),
      headForward: new THREE.Vector3(0, -0.85, 0.52).normalize(),
    };
    // Straight legs swing from the toes brushing the floor up to level with the back
    const ang = -0.54 + lift * 0.62;
    const leg = new THREE.Vector3(0.04, Math.sin(ang), -Math.cos(ang));
    const toes = new THREE.Vector3(0, -Math.cos(ang), -Math.sin(ang)).addScaledVector(leg, 0.9);
    aimLeg(pose, 'L', leg, leg, toes);
    aimLeg(pose, 'R', mirrorX(leg), mirrorX(leg), mirrorX(toes));
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 46. Frog Reverse Hyperextension (bent knees flared wide, soles together, driving heels skyward!)
  frog_reverse_hyperextension: ({ depth, phaseIndex, cycle01, eq }) => {
    const box = eq.use('plyoBox');
    box.root.position.set(0, 0, 0.24);
    const lift = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.58, -0.02);
    const ribcage = new THREE.Vector3(0, 0.6, 0.41);
    const head = new THREE.Vector3(0, 0.62, 0.61);
    const fy = 0.22 + lift * 0.56;
    const fz = -0.44 - lift * 0.16;
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.32, 0.36, 0.46),
        handR: new THREE.Vector3(-0.32, 0.36, 0.46),
        handGripAxisL: _yGrip,
        handGripAxisR: _negY,
        footL: new THREE.Vector3(0.08, fy, fz),
        footR: new THREE.Vector3(-0.08, fy, fz),
        footForwardL: new THREE.Vector3(0.2, 0.6, -0.78).normalize(),
        footForwardR: new THREE.Vector3(-0.2, 0.6, -0.78).normalize(),
        elbowPoleL: new THREE.Vector3(0.6, 0.4, 0.7).normalize(),
        elbowPoleR: new THREE.Vector3(-0.6, 0.4, 0.7).normalize(),
        kneePoleL: new THREE.Vector3(0.76, -0.62, -0.18).normalize(),
        kneePoleR: new THREE.Vector3(-0.76, -0.62, -0.18).normalize(),
        headForward: new THREE.Vector3(0, -0.85, 0.52).normalize(),
      },
      phaseIndex,
      contraction01: lift,
      cycle01,
    };
  },

  // 47. Dual Kettlebell Shrug
  kettlebell_shrug: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.kettlebell.visible = true;
    const kbR = eq.use('kettlebellR');
    const shrug = 1 - depth;
    const pose = makeStandingBase(0.88, 0.03 - shrug * 0.03, 0.17);
    pose.shoulderLiftL = -0.03 + shrug * 0.085;
    pose.shoulderLiftR = -0.03 + shrug * 0.085;
    pose.shoulderProtractL = -0.015 * shrug;
    pose.shoulderProtractR = -0.015 * shrug;
    const y = 0.73 + shrug * 0.1;
    pose.handL.set(0.27, y, 0.02);
    pose.handR.set(-0.27, y, 0.02);
    const kbUp = new THREE.Vector3(0, 1, 0);
    const kbFwd = new THREE.Vector3(0, 0, 1);
    positionKettlebellAtHand(eq.kettlebell, pose.handL, kbUp, kbFwd);
    positionKettlebellAtHand(kbR.root, pose.handR, kbUp, kbFwd);
    alignHandToObjectAxis(pose, 'L', eq.kettlebell, _negX);
    alignHandToObjectAxis(pose, 'R', kbR.root, _xGrip);
    return { pose, phaseIndex, contraction01: shrug, cycle01 };
  },
};
