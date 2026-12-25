import * as THREE from 'three';
import { CURL_LEVER_LENGTH, CURL_LEVER_PIVOT } from '@/reboot/workout/studio3d/equipmentMachines';
import {
  aimArm,
  applyBarGrip,
  applyThumbGrip,
  makeDeclineBenchPose,
  makeSeatedBase,
  makeStandingBase,
  makeSupineBenchPose,
  mirrorX,
  positionBarBetween,
  positionCableDHandle,
  positionCableRope,
  positionCableStrands,
  positionCrossoverCables,
  positionSeatedMachineArms,
  swingPhase,
  syncDualDumbbellsToGrip,
  syncDumbbellToGrip,
  toTowerLocal,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';

const _xGrip = new THREE.Vector3(1, 0, 0);
const _negX = new THREE.Vector3(-1, 0, 0);
const _zGrip = new THREE.Vector3(0, 0, 1);
const _negZ = new THREE.Vector3(0, 0, -1);

/** Knuckle direction with the forearm resting forward: 0 hangs the hand down, 1 curls it up. */
const wristCurl = (amount01: number) => {
  const angle = -0.95 + amount01 * 1.85;
  return new THREE.Vector3(0, Math.sin(angle), Math.cos(angle));
};

export const ARM_ANIMS: Record<string, ExerciseEvaluator> = {
  // 1. Barbell Curl
  barbell_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pose = makeStandingBase(0.88, 0, 0.16);
    const curl = 1 - depth;
    const ang = -1.35 + curl * 2.35;
    pose.handL.set(0.24, 1.04 + Math.sin(ang) * 0.27, 0.05 + Math.cos(ang) * 0.27);
    pose.handR.set(-0.24, 1.04 + Math.sin(ang) * 0.27, 0.05 + Math.cos(ang) * 0.27);
    applyBarGrip(pose, 'supinated');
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
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _xGrip, _negX);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 3. Triceps Rope Pushdown (Full 95°+ elbow sweep from upper chest to full hip lockout + rope flare!)
  triceps_pushdown: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    const pose = makeStandingBase(0.86, 0.14, 0.16);
    const ext = 1 - depth;
    const ang = 0.68 - ext * 2.1;
    const handY = 1.03 + Math.sin(ang) * 0.275;
    const handZ = 0.14 + Math.cos(ang) * 0.275;
    const spread = 0.085 + ext * 0.13;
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

  // 4. Overhead Dumbbell Triceps Extension (Diamond-Cupped Two-Hand Grip Under Top Plate!)
  overhead_triceps_ext: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    const pose = makeStandingBase(0.88, 0, 0.16);
    const ext = 1 - depth;
    // Circular arc around elbows behind the skull so dumbbell clears head cleanly at all phases
    const ang = -0.45 + ext * 1.8;
    const handY = 1.575 + Math.sin(ang) * 0.255;
    const handZ = 0.01 - Math.cos(ang) * 0.22;
    pose.shoulderLiftL = ext * 0.03;
    pose.shoulderLiftR = ext * 0.03;
    pose.handL.set(0.044, handY, handZ);
    pose.handR.set(-0.044, handY, handZ);
    pose.handGripAxisL = _negZ;
    pose.handGripAxisR = _zGrip;
    pose.elbowPoleL.set(0.28, 0.55, 0.78).normalize();
    pose.elbowPoleR.set(-0.28, 0.55, 0.78).normalize();
    // Tilt vertical dumbbell cleanly along the forearm sweep so top plate rests directly on cupped palms
    const dbAxis = new THREE.Vector3(
      0,
      Math.sin(ang * 0.75 + 0.45),
      -Math.cos(ang * 0.75 + 0.45),
    ).normalize();
    eq.dumbbellL.quaternion.setFromUnitVectors(_xGrip, dbAxis);
    eq.dumbbellL.position.set(0, handY, handZ).addScaledVector(dbAxis, -0.048);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 5. Parallel Bar Dips (Healthy ~90° bottom elbow bend + bar-aligned grip + clean frame clearance!)
  dips: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dipBars.visible = true;
    const drop = depth * 0.335;
    const lean = 0.14 + depth * 0.14;
    const pelvis = new THREE.Vector3(0, 1.245 - drop, -0.05);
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
        footL: new THREE.Vector3(0.11, 0.605 - drop * 0.75, -0.26),
        footR: new THREE.Vector3(-0.11, 0.605 - drop * 0.75, -0.26),
        elbowPoleL: new THREE.Vector3(0.32, 0.22, -0.92).normalize(),
        elbowPoleR: new THREE.Vector3(-0.32, 0.22, -0.92).normalize(),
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
    applyBarGrip(pose, 'supinated');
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
    pose.elbowPoleL.set(0.15, -0.5, -0.85).normalize();
    pose.elbowPoleR.set(-0.15, -0.5, -0.85).normalize();
    const hammerThumb = new THREE.Vector3(0, Math.cos(ang), -Math.sin(ang)).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, hammerThumb, hammerThumb);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 8. Cross-Body Hammer Curl
  cross_body_hammer_curl: ({ cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const wave = Math.sin(cycle01 * Math.PI * 2);
    const cL = Math.max(0, wave);
    const cR = Math.max(0, -wave);
    const pose = makeStandingBase(0.88, 0, 0.16);
    const aL = -1.32 + cL * 2.15;
    const aR = -1.32 + cR * 2.15;
    pose.handL.set(0.26 - cL * 0.2, 1.03 + Math.sin(aL) * 0.26, 0.1 + Math.cos(aL) * 0.24);
    pose.handR.set(-0.26 + cR * 0.2, 1.03 + Math.sin(aR) * 0.26, 0.1 + Math.cos(aR) * 0.24);
    // Lateral-downward elbow poles keep upper arms outside the ribcage during cross-body sweep
    pose.elbowPoleL.set(0.72, -0.6, -0.35).normalize();
    pose.elbowPoleR.set(-0.72, -0.6, -0.35).normalize();
    // Exact forearm-perpendicular hammer grip (zero collinearity flip, 0° dumbbell-to-hand alignment!)
    const thumbL = new THREE.Vector3(-cL * 0.25, Math.cos(aL), -Math.sin(aL)).normalize();
    const thumbR = new THREE.Vector3(cR * 0.25, Math.cos(aR), -Math.sin(aR)).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.quaternion.setFromUnitVectors(_xGrip, thumbL);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.quaternion.setFromUnitVectors(_xGrip, thumbR);
    applyThumbGrip(pose, thumbL, thumbR);
    return { pose, phaseIndex: swingPhase(cycle01), contraction01: Math.abs(wave), cycle01 };
  },

  // 9. Incline Dumbbell Curl (Torso Flush on Pad + Arms Hanging Vertically OUTSIDE Backrest Width!)
  incline_dumbbell_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const curl = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.472, 0.145);
    const ribcage = new THREE.Vector3(0, 0.772, -0.185);
    const head = new THREE.Vector3(0, 0.917, -0.33);
    const torsoForward = new THREE.Vector3(0, 0.74, 0.67).normalize();
    // Shoulders sit around (±0.21, 0.77, -0.18); elbows hang straight vertically OUTSIDE the ±0.16m backrest!
    const ang = -1.48 + curl * 2.15;
    const elbowY = 0.505;
    const elbowZ = -0.15;
    const handX = 0.285;
    const handL = new THREE.Vector3(
      handX,
      elbowY + Math.sin(ang) * 0.26,
      elbowZ + Math.cos(ang) * 0.26,
    );
    const handR = new THREE.Vector3(
      -handX,
      elbowY + Math.sin(ang) * 0.26,
      elbowZ + Math.cos(ang) * 0.26,
    );
    const pose = {
      pelvis,
      spineMid: new THREE.Vector3()
        .lerpVectors(pelvis, ribcage, 0.5)
        .addScaledVector(torsoForward, 0.012),
      ribcage,
      head,
      torsoForward,
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL,
      handR,
      footL: new THREE.Vector3(0.24, 0, 0.64),
      footR: new THREE.Vector3(-0.24, 0, 0.64),
      elbowPoleL: new THREE.Vector3(0.86, -0.45, -0.22).normalize(),
      elbowPoleR: new THREE.Vector3(-0.86, -0.45, -0.22).normalize(),
      kneePoleL: new THREE.Vector3(0.15, 0.5, 0.85).normalize(),
      kneePoleR: new THREE.Vector3(-0.15, 0.5, 0.85).normalize(),
    };
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _xGrip, _negX);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 10. EZ-Bar Preacher Curl (Chest tucked at top lip & upper arms/elbows pinned FLUSH on 41° preacher cushion!)
  preacher_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('preacherBench');
    const ez = eq.use('ezBar');
    const curl = 1 - depth;
    // Exact preacher armPad top plane: center (0, 0.868, 0.195), rx = +0.72, top surface ly = +0.041
    // -> top lip (armpits) at y=1.018, z=0.087; elbow contact zone (lz=+0.105) at y=0.830, z=0.300 (arm radius +0.032)
    const pelvis = new THREE.Vector3(0, 0.575, -0.17);
    const ribcage = new THREE.Vector3(0, 1.005, 0.02);
    const head = new THREE.Vector3(0, 1.195, 0.085);
    const spineDir = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoForward = new THREE.Vector3(0, -spineDir.z, spineDir.y).normalize();
    const ang = -0.42 + curl * 1.78;
    const elbowY = 0.88;
    const elbowZ = 0.335;
    const handL = new THREE.Vector3(
      0.19,
      elbowY + Math.sin(ang) * 0.255,
      elbowZ + Math.cos(ang) * 0.255,
    );
    const handR = new THREE.Vector3(
      -0.19,
      elbowY + Math.sin(ang) * 0.255,
      elbowZ + Math.cos(ang) * 0.255,
    );
    positionBarBetween(ez.root, handR, handL);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: 0.04,
        shoulderLiftR: 0.04,
        shoulderProtractL: 0.045,
        shoulderProtractR: 0.045,
        handL,
        handR,
        handGripAxisL: _negX,
        handGripAxisR: _negX,
        footL: new THREE.Vector3(0.24, 0, 0.16),
        footR: new THREE.Vector3(-0.24, 0, 0.16),
        // Pole perpendicular INTO the 41° cushion pins elbows strictly flush onto the preacher pad!
        elbowPoleL: new THREE.Vector3(0.04, -0.75, -0.66).normalize(),
        elbowPoleR: new THREE.Vector3(-0.04, -0.75, -0.66).normalize(),
        kneePoleL: new THREE.Vector3(0.18, 0.35, 0.92).normalize(),
        kneePoleR: new THREE.Vector3(-0.18, 0.35, 0.92).normalize(),
        headForward: new THREE.Vector3(0, -0.28, 0.96).normalize(),
      },
      phaseIndex,
      contraction01: curl,
      cycle01,
    };
  },

  // 11. Incline Spider Curl (Prone on Incline Bench, Vertical Hanging Arms!)
  spider_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const curl = 1 - depth;
    const ang = -1.48 + curl * 2.22;
    const elbowY = 0.62;
    const elbowZ = -0.34;
    const handR = new THREE.Vector3(
      0.25,
      elbowY + Math.sin(ang) * 0.26,
      elbowZ - Math.cos(ang) * 0.26,
    );
    const handL = new THREE.Vector3(
      -0.25,
      elbowY + Math.sin(ang) * 0.26,
      elbowZ - Math.cos(ang) * 0.26,
    );
    const pose = {
      // Chest & pelvis flush ON inclineBench backrest (rx=+0.62), legs straddling cleanly clear of seat
      pelvis: new THREE.Vector3(0, 0.66, 0.04),
      ribcage: new THREE.Vector3(0, 0.916, -0.318),
      head: new THREE.Vector3(0, 1.032, -0.481),
      torsoForward: new THREE.Vector3(0, -0.814, -0.581).normalize(),
      torsoRight: new THREE.Vector3(1, 0, 0),
      handL,
      handR,
      footL: new THREE.Vector3(-0.31, 0.05, 0.58),
      footR: new THREE.Vector3(0.31, 0.05, 0.58),
      footForwardL: new THREE.Vector3(0, -0.32, -0.947).normalize(),
      footForwardR: new THREE.Vector3(0, -0.32, -0.947).normalize(),
      elbowPoleL: new THREE.Vector3(-0.15, -0.4, 0.9).normalize(),
      elbowPoleR: new THREE.Vector3(0.15, -0.4, 0.9).normalize(),
      kneePoleL: new THREE.Vector3(-0.46, -0.8, -0.38).normalize(),
      kneePoleR: new THREE.Vector3(0.46, -0.8, -0.38).normalize(),
      headForward: new THREE.Vector3(0, -0.6, -0.8).normalize(),
    };
    // Facing -Z: supinated thumbs outward = -X for Left (-0.25), +X for Right (+0.25)
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _negX, _xGrip);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 12. Seated Concentration Curl (Elbow Braced Inside Thigh!)
  concentration_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.rotation.y = Math.PI / 2;
    eq.flatBench.position.set(0, 0, -0.08);
    eq.dumbbellR.visible = true;
    const curl = 1 - depth;
    const pose = makeSeatedBase(0.5, -0.02, 0.52, 0.42, 0.36);
    pose.kneePoleL.set(0.38, 0.35, 0.85).normalize();
    pose.kneePoleR.set(-0.54, 0.35, 0.77).normalize();
    pose.handL.set(0.3, 0.53, 0.33);
    pose.handPostureL = 'flat';
    pose.handPalmNormalL = new THREE.Vector3(0, 1, 0);
    pose.handForwardL = new THREE.Vector3(-0.15, 0, 0.99).normalize();
    const ang = -1.25 + curl * 2.25;
    pose.handR.set(-0.11 + curl * 0.04, 0.6 + Math.sin(ang) * 0.25, 0.26 + Math.cos(ang) * 0.22);
    pose.elbowPoleR.set(-0.5, -0.55, -0.67).normalize();
    pose.headForward = new THREE.Vector3(0, -0.5, 0.86).normalize();
    syncDumbbellToGrip(pose, 'R', eq.dumbbellR, _negX);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 13. Bayesian Cable Curl (Offset laterally so low cable clears thigh + full ~130° curl flexion!)
  bayesian_cable_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = Math.PI;
    eq.cableTower.position.set(-0.24, 0, 0);
    const curl = 1 - depth;
    const pose = makeStandingBase(0.83, 0.14, 0.18);
    pose.footL.z = 0.22;
    pose.footR.z = -0.14;
    const ang = -1.35 + curl * 1.92;
    pose.handR.set(-0.25, 0.98 + Math.sin(ang) * 0.265, -0.09 + Math.cos(ang) * 0.265);
    pose.handL.set(0.28, 0.83, 0.06);
    pose.handPostureL = 'neutral';
    pose.elbowPoleR.set(-0.18, -0.45, -0.87).normalize();
    eq.cableStack.position.y = 0.54 + curl * 0.38;
    positionCableDHandle(eq, new THREE.Vector3(0, 0.2, 0.98), toTowerLocal(eq, pose.handR));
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
    applyBarGrip(pose, 'supinated');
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
    if (t < 0.25) {
      const p = t / 0.25;
      curl = p * p * (3 - 2 * p);
      roll = 0; // supinated up
      phaseIndex = 0;
    } else if (t < 0.5) {
      curl = 1;
      roll = ((t - 0.25) / 0.25) * Math.PI; // controlled smooth pronation at top
      phaseIndex = 1;
    } else if (t < 0.75) {
      const p = (t - 0.5) / 0.25;
      curl = 1 - p * p * (3 - 2 * p);
      roll = Math.PI; // pronated eccentric negative
      phaseIndex = 2;
    } else {
      curl = 0;
      roll = (1 - (t - 0.75) / 0.25) * Math.PI; // controlled smooth supination reset
      phaseIndex = 3;
    }
    const pose = makeStandingBase(0.88, 0, 0.16);
    const ang = -1.35 + curl * 2.35;
    pose.handL.set(0.26, 1.04 + Math.sin(ang) * 0.27, 0.05 + Math.cos(ang) * 0.27);
    pose.handR.set(-0.26, 1.04 + Math.sin(ang) * 0.27, 0.05 + Math.cos(ang) * 0.27);
    pose.elbowPoleL.set(0.18, -0.5, -0.85).normalize();
    pose.elbowPoleR.set(-0.18, -0.5, -0.85).normalize();
    // Smoothly rotate thumb (and dumbbell!) 180° around forearm axis:
    // roll=0 -> supinated (thumbs outward ±X), roll=PI/2 -> hammer (thumbs up-back), roll=PI -> pronated (thumbs inward ∓X)
    const perpUpY = Math.cos(ang);
    const perpUpZ = -Math.sin(ang);
    const cR = Math.cos(roll);
    const sR = Math.sin(roll);
    const thumbL = new THREE.Vector3(cR, sR * perpUpY, sR * perpUpZ).normalize();
    const thumbR = new THREE.Vector3(-cR, sR * perpUpY, sR * perpUpZ).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, thumbL, thumbR);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 17. Barbell Drag Curl (Elbows Pull Strictly Backward, Bar Slides Up Torso!)
  drag_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const curl = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.16);
    pose.handL.set(0.25, 0.78 + curl * 0.4, 0.14);
    pose.handR.set(-0.25, 0.78 + curl * 0.4, 0.14);
    applyBarGrip(pose, 'supinated');
    // Strong backward elbow pole makes elbows glide cleanly behind torso!
    pose.elbowPoleL.set(0.12, 0.15, -0.98).normalize();
    pose.elbowPoleR.set(-0.12, 0.15, -0.98).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 18. Close-Grip Barbell Bench Press (Authentic J-curve to lower sternum + tight triceps elbows!)
  close_grip_bench_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.barbell.visible = true;
    eq.benchRack.visible = true;
    const pose = makeSupineBenchPose(0.48);
    const barY = 1.07 - depth * 0.38;
    const barZ = -0.25 + depth * 0.12;
    pose.handL.set(0.2, barY, barZ); // narrow shoulder-width grip!
    pose.handR.set(-0.2, barY, barZ);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    pose.elbowPoleL.set(0.2, -0.58, 0.79).normalize(); // elbows tucked tight!
    pose.elbowPoleR.set(-0.2, -0.58, 0.79).normalize();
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
    const ang = -0.32 + ext * 1.92;
    const elbowY = 0.81;
    const elbowZ = -0.32;
    pose.handL.set(0.16, elbowY + Math.sin(ang) * 0.26, elbowZ - Math.cos(ang) * 0.26);
    pose.handR.set(-0.16, elbowY + Math.sin(ang) * 0.26, elbowZ - Math.cos(ang) * 0.26);
    applyBarGrip(pose, 'pronated');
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
    const ang = -0.4 + ext * 2.0;
    const elbowY = 0.81;
    const elbowZ = -0.32;
    pose.handL.set(0.22, elbowY + Math.sin(ang) * 0.26, elbowZ - Math.cos(ang) * 0.26);
    pose.handR.set(-0.22, elbowY + Math.sin(ang) * 0.26, elbowZ - Math.cos(ang) * 0.26);
    pose.elbowPoleL.set(0.18, 0.4, 0.9).normalize();
    pose.elbowPoleR.set(-0.18, 0.4, 0.9).normalize();
    // Neutral hammer skull-crusher grip synced strictly perpendicular to swinging forearm!
    const thumbDir = new THREE.Vector3(0, -Math.cos(ang), -Math.sin(ang)).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, thumbDir, thumbDir);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 21. Decline EZ-Bar Triceps Extension
  decline_skull_crusher: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('declineBench');
    const ez = eq.use('ezBar');
    const pose = makeDeclineBenchPose();
    // Hook ankles cleanly behind lower roller (y=0.40, z=0.72) with knees draped over upper roller (y=0.65, z=0.56)
    pose.footL.set(0.15, 0.33, 0.62);
    pose.footR.set(-0.15, 0.33, 0.62);
    pose.kneePoleL.set(0.12, 0.85, 0.5).normalize();
    pose.kneePoleR.set(-0.12, 0.85, 0.5).normalize();
    const ext = 1 - depth;
    const ang = -0.36 + ext * 1.92;
    const elbowY = 0.8;
    const elbowZ = -0.32;
    pose.handL.set(0.17, elbowY + Math.sin(ang) * 0.265, elbowZ - Math.cos(ang) * 0.265);
    pose.handR.set(-0.17, elbowY + Math.sin(ang) * 0.265, elbowZ - Math.cos(ang) * 0.265);
    applyBarGrip(pose, 'pronated');
    pose.elbowPoleL.set(0.15, 0.4, 0.9).normalize();
    pose.elbowPoleR.set(-0.15, 0.4, 0.9).normalize();
    positionBarBetween(ez.root, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 22. Overhead Cable Rope Triceps Extension (High pulley clears crown & ear cleanly!)
  overhead_cable_triceps_extension: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = Math.PI;
    const ext = 1 - depth;
    const pose = makeStandingBase(0.81, 0.34, 0.18);
    pose.footL.z = 0.24;
    pose.footR.z = -0.18;
    const hy = 1.44 + ext * 0.16;
    const hz = 0.08 + ext * 0.44;
    const spread = 0.09 + ext * 0.08;
    pose.handL.set(spread, hy, hz);
    pose.handR.set(-spread, hy, hz);
    pose.elbowPoleL.set(0.25, 0.68, 0.68).normalize();
    pose.elbowPoleR.set(-0.25, 0.68, 0.68).normalize();
    const swivelWorld = new THREE.Vector3(0, hy + 0.02, hz - 0.14);
    const swivelLocal = toTowerLocal(eq, swivelWorld);
    positionCableRope(eq, swivelLocal, toTowerLocal(eq, pose.handL), toTowerLocal(eq, pose.handR));
    eq.cableStack.position.y = 0.54 + ext * 0.36;
    positionCableStrands(eq.cableStrands, [new THREE.Vector3(0, 2.06, 0.76), swivelLocal]);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 23. Single-Arm Reverse-Grip Cable Pushdown (Full 108° elbow extension ROM + relaxed off-arm!)
  single_arm_cable_pushdown: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    const ext = 1 - depth;
    const pose = makeStandingBase(0.86, 0.1, 0.16);
    const ang = 0.48 - ext * 1.88;
    pose.handR.set(-0.22, 1.04 + Math.sin(ang) * 0.28, 0.12 + Math.cos(ang) * 0.28);
    pose.handL.set(0.26, 0.79, 0.04);
    pose.handPostureL = 'neutral';
    applyThumbGrip(pose, undefined, _negX); // true underhand supinated reverse grip!
    pose.elbowPoleR.set(-0.15, -0.2, -0.95).normalize();
    eq.cableStack.position.y = 0.54 + ext * 0.34;
    positionCableDHandle(eq, new THREE.Vector3(0, 2.06, 0.76), pose.handR.clone());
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
    applyBarGrip(pose, 'pronated');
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

  // 25. Dumbbell Triceps Kickback (Locked horizontal upper arm along torso — zero shark-fin elbow spike!)
  triceps_kickback: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.dumbbellR.visible = true;
    const ext = 1 - depth;
    // ShoulderR sits near (-0.18, 0.87, 0.23); horizontal upper arm pins elbowR at (-0.24, 0.86, -0.05)!
    const ang = -Math.PI / 2 + ext * 1.5;
    const elbowY = 0.86;
    const elbowZ = -0.05;
    const handR = new THREE.Vector3(
      -0.27,
      elbowY + Math.sin(ang) * 0.265,
      elbowZ - Math.cos(ang) * 0.265,
    );
    const pose = {
      pelvis: new THREE.Vector3(0.02, 0.78, -0.2),
      ribcage: new THREE.Vector3(0.02, 0.88, 0.24),
      head: new THREE.Vector3(0.02, 0.94, 0.44),
      torsoForward: new THREE.Vector3(0, -0.96, 0.28).normalize(),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL: new THREE.Vector3(0.07, 0.455, 0.36),
      handR,
      footL: new THREE.Vector3(0.06, 0.46, -0.58),
      footR: new THREE.Vector3(-0.28, 0, -0.44),
      elbowPoleL: new THREE.Vector3(0.2, 0.3, -0.9).normalize(),
      elbowPoleR: new THREE.Vector3(-0.18, 0.65, -0.74).normalize(),
      kneePoleL: new THREE.Vector3(0, -0.95, 0.32).normalize(),
      kneePoleR: new THREE.Vector3(-0.15, 0.2, 0.97).normalize(),
      headForward: new THREE.Vector3(0, -0.82, 0.57).normalize(),
      handPostureL: 'flat' as const,
      handPalmNormalL: new THREE.Vector3(0, 1, 0),
      handForwardL: new THREE.Vector3(0, 0, 1),
    };
    // True anatomical neutral kickback grip: thumb sweeps smoothly from forward (+Z) at bottom to downward (-Y) at full extension (0° forearm twist!)
    const kbThumbR = new THREE.Vector3(0, -Math.cos(ang), -Math.sin(ang)).normalize();
    syncDumbbellToGrip(pose, 'R', eq.dumbbellR, kbThumbR);
    return {
      pose,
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
    pose.handL.set(0.14 + ext * 0.12, 0.78 + ext * 0.3, -0.22);
    pose.handR.set(-0.14 - ext * 0.12, 0.78 + ext * 0.3, -0.22);
    pose.elbowPoleL.set(0.95, 0.18, 0.22).normalize();
    pose.elbowPoleR.set(-0.95, 0.18, 0.22).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _negX, _xGrip);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 27. Diamond Push-Up (Locked-Straight Athletic Plank + Close Diamond Hands Under Sternum!)
  diamond_push_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const ang = 0.3 - depth * 0.21;
    const footFwd = new THREE.Vector3(0, -0.82, 0.57).normalize();
    const footY = 0.024 + 0.82 * 0.172;
    const footZ = -0.82;
    const anchorY = footY + 0.57 * 0.058;
    const anchorZ = footZ + 0.82 * 0.058;
    const legLen = 0.824;
    const sinA = Math.sin(ang);
    const cosA = Math.cos(ang);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, anchorY + sinA * legLen, anchorZ + cosA * legLen),
        ribcage: new THREE.Vector3(
          0,
          anchorY + sinA * (legLen + 0.44),
          anchorZ + cosA * (legLen + 0.44),
        ),
        head: new THREE.Vector3(
          0,
          anchorY + sinA * (legLen + 0.645),
          anchorZ + cosA * (legLen + 0.645),
        ),
        torsoForward: new THREE.Vector3(0, -cosA, sinA).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.068, 0.032, 0.42),
        handR: new THREE.Vector3(-0.068, 0.032, 0.42),
        footL: new THREE.Vector3(0.11, footY, footZ),
        footR: new THREE.Vector3(-0.11, footY, footZ),
        elbowPoleL: new THREE.Vector3(0.45, 0.55, -0.7).normalize(),
        elbowPoleR: new THREE.Vector3(-0.45, 0.55, -0.7).normalize(),
        kneePoleL: new THREE.Vector3(0.04, -0.98, 0.18).normalize(),
        kneePoleR: new THREE.Vector3(-0.04, -0.98, 0.18).normalize(),
        footForwardL: footFwd,
        footForwardR: footFwd.clone(),
        headForward: new THREE.Vector3(0, -0.92, 0.38).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: new THREE.Vector3(0, 1, 0),
        handPalmNormalR: new THREE.Vector3(0, 1, 0),
        handForwardL: new THREE.Vector3(-0.28, 0, 0.96).normalize(),
        handForwardR: new THREE.Vector3(0.28, 0, 0.96).normalize(),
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
    const drop = depth * 0.3;
    const pelvis = new THREE.Vector3(0, 0.53 - drop, 0.05);
    const ribcage = new THREE.Vector3(0, 0.95 - drop, -0.02);
    const head = new THREE.Vector3(0, 1.15 - drop, -0.02);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 0.16, 0.99).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, 0.455, -0.185),
        handR: new THREE.Vector3(-0.24, 0.455, -0.185),
        footL: new THREE.Vector3(0.13, 0.04, 0.79),
        footR: new THREE.Vector3(-0.13, 0.04, 0.79),
        elbowPoleL: new THREE.Vector3(0.25, 0.2, -0.94).normalize(),
        elbowPoleR: new THREE.Vector3(-0.25, 0.2, -0.94).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
        footForwardL: new THREE.Vector3(0, 0.9, 0.44).normalize(),
        footForwardR: new THREE.Vector3(0, 0.9, 0.44).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: new THREE.Vector3(0, 1, 0),
        handPalmNormalR: new THREE.Vector3(0, 1, 0),
        handForwardL: new THREE.Vector3(0, 0, 1),
        handForwardR: new THREE.Vector3(0, 0, 1),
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
    applyBarGrip(pose, 'pronated');
    pose.elbowPoleL.set(0.18, -0.5, -0.85).normalize();
    pose.elbowPoleR.set(-0.18, -0.5, -0.85).normalize();
    positionBarBetween(ez.root, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 30. Seated Barbell Wrist Curl (Forearms resting cleanly ON TOP of thighs without clipping!)
  seated_wrist_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.rotation.y = Math.PI / 2;
    eq.flatBench.position.set(0, 0, -0.1);
    eq.barbell.visible = true;
    const curl = 1 - depth;
    const pose = makeSeatedBase(0.5, -0.04, 0.44, 0.42, 0.2);
    pose.handL.set(0.19, 0.6, 0.45);
    pose.handR.set(-0.19, 0.6, 0.45);
    pose.knucklesL = wristCurl(curl);
    pose.knucklesR = wristCurl(curl);
    applyBarGrip(pose, 'supinated');
    pose.elbowPoleL.set(0.12, -0.78, -0.62).normalize();
    pose.elbowPoleR.set(-0.12, -0.78, -0.62).normalize();
    pose.headForward = new THREE.Vector3(0, -0.45, 0.89).normalize();
    positionBarBetween(eq.barbell, solveArm(pose, 'R').hand, solveArm(pose, 'L').hand);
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
    const pose = makeSeatedBase(0.5, -0.04, 0.44, 0.42, 0.18);
    pose.handL.set(0.19, 0.6, 0.45);
    pose.handR.set(-0.19, 0.6, 0.45);
    pose.knucklesL = wristCurl(ext);
    pose.knucklesR = wristCurl(ext);
    applyBarGrip(pose, 'pronated');
    pose.elbowPoleL.set(0.12, -0.78, -0.62).normalize();
    pose.elbowPoleR.set(-0.12, -0.78, -0.62).normalize();
    pose.headForward = new THREE.Vector3(0, -0.45, 0.89).normalize();
    eq.dumbbellL.position.copy(solveArm(pose, 'L').hand);
    eq.dumbbellL.rotation.set(0, 0, 0);
    eq.dumbbellR.position.copy(solveArm(pose, 'R').hand);
    eq.dumbbellR.rotation.set(0, 0, 0);
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 32. Behind-the-Back Barbell Wrist Curl (Natural Straight Hanging Arms + Crisp Wrist Flexion ROM!)
  behind_back_wrist_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const curl = 1 - depth;
    const pose = makeStandingBase(0.855, 0.03, 0.17);
    const wy = 0.765;
    const wz = -0.15;
    const ang = -0.2 + curl * 1.2;
    pose.knucklesL = new THREE.Vector3(0, -Math.cos(ang), -Math.sin(ang));
    pose.knucklesR = pose.knucklesL;
    pose.handL.set(0.24, wy, wz);
    pose.handR.set(-0.24, wy, wz);
    pose.shoulderLiftL = curl * 0.015;
    pose.shoulderLiftR = curl * 0.015;
    applyBarGrip(pose, 'pronated');
    pose.elbowPoleL.set(0.18, -0.45, -0.87).normalize();
    pose.elbowPoleR.set(-0.18, -0.45, -0.87).normalize();
    positionBarBetween(eq.barbell, solveArm(pose, 'R').hand, solveArm(pose, 'L').hand);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 33. Weight Plate Pinch Hold (Plate clearly outside right thigh + relaxed natural straight off-arm!)
  plate_pinch_hold: ({ cycle01, phaseIndex, eq }) => {
    const plate = eq.use('weightPlate');
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.01;
    const pose = makeStandingBase(0.86 + breathe, 0, 0.17);
    pose.handR.set(-0.36, 0.75 + breathe, 0.02);
    pose.handL.set(0.27, 0.745 + breathe, 0.02);
    pose.elbowPoleL.set(0.32, -0.65, -0.69).normalize();
    pose.elbowPoleR.set(-0.35, -0.62, -0.7).normalize();
    pose.handPostureL = 'neutral';
    plate.root.position.set(-0.38, 0.57 + breathe, 0.02);
    plate.root.rotation.set(0, Math.PI / 2, 0);
    return { pose, phaseIndex, contraction01: 0.78 + breathe * 12, cycle01 };
  },

  // 34. Thick-Grip Bar Hang
  towel_hang: ({ cycle01, phaseIndex, eq }) => {
    eq.pullupRig.visible = true;
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.015;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 1.3 + breathe, -0.02),
        ribcage: new THREE.Vector3(0, 1.74 + breathe, -0.02),
        head: new THREE.Vector3(0, 1.94 + breathe, -0.02),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: 0.01,
        shoulderLiftR: 0.01,
        handL: new THREE.Vector3(0.22, 2.22, 0),
        handR: new THREE.Vector3(-0.22, 2.22, 0),
        handGripAxisL: _xGrip,
        handGripAxisR: _xGrip,
        handPostureL: 'fist',
        handPostureR: 'fist',
        footL: new THREE.Vector3(0.1, 0.56 + breathe, -0.14),
        footR: new THREE.Vector3(-0.1, 0.56 + breathe, -0.14),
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

  // 35. Machine Preacher Curl (seated at preacher station, neutral cam handles curling smoothly)
  machine_preacher_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    const { curlMachine, curlLever } = eq.use('preacherBench');
    const curl = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.575, -0.17);
    const ribcage = new THREE.Vector3(0, 1.005, 0.02);
    const head = new THREE.Vector3(0, 1.195, 0.085);
    const spineDir = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoForward = new THREE.Vector3(0, -spineDir.z, spineDir.y).normalize();
    const ang = -0.38 + curl * 1.72;
    const handY = CURL_LEVER_PIVOT.y + Math.sin(ang) * CURL_LEVER_LENGTH;
    const handZ = CURL_LEVER_PIVOT.z + Math.cos(ang) * CURL_LEVER_LENGTH;
    const handL = new THREE.Vector3(0.2, handY, handZ);
    const handR = new THREE.Vector3(-0.2, handY, handZ);
    curlMachine.visible = true;
    curlLever.rotation.x = -ang;
    const pose = {
      pelvis,
      ribcage,
      head,
      torsoForward,
      torsoRight: new THREE.Vector3(-1, 0, 0),
      shoulderLiftL: 0.04,
      shoulderLiftR: 0.04,
      shoulderProtractL: 0.045,
      shoulderProtractR: 0.045,
      handL,
      handR,
      handGripAxisL: _negX,
      handGripAxisR: _negX,
      footL: new THREE.Vector3(0.24, 0, 0.16),
      footR: new THREE.Vector3(-0.24, 0, 0.16),
      elbowPoleL: new THREE.Vector3(0.04, -0.75, -0.66).normalize(),
      elbowPoleR: new THREE.Vector3(-0.04, -0.75, -0.66).normalize(),
      kneePoleL: new THREE.Vector3(0.18, 0.35, 0.92).normalize(),
      kneePoleR: new THREE.Vector3(-0.18, 0.35, 0.92).normalize(),
      headForward: new THREE.Vector3(0, -0.28, 0.96).normalize(),
    };
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 36. EZ-Bar Spider Curl (prone on incline bench with vertical hanging arms + EZ bar)
  ez_bar_spider_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    const ez = eq.use('ezBar');
    const curl = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.62, 0.16);
    const ribcage = new THREE.Vector3(0, 0.9, -0.17);
    const head = new THREE.Vector3(0, 1.05, -0.31);
    const elbowY = 0.61;
    const elbowZ = -0.25;
    const ang = -1.45 + curl * 2.5;
    const handL = new THREE.Vector3(
      -0.21,
      elbowY + Math.sin(ang) * 0.255,
      elbowZ - Math.cos(ang) * 0.255,
    );
    const handR = new THREE.Vector3(
      0.21,
      elbowY + Math.sin(ang) * 0.255,
      elbowZ - Math.cos(ang) * 0.255,
    );
    positionBarBetween(ez.root, handL, handR);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.76, -0.65).normalize(),
        torsoRight: new THREE.Vector3(1, 0, 0),
        handL,
        handR,
        handGripAxisL: _xGrip,
        handGripAxisR: _xGrip,
        footL: new THREE.Vector3(-0.29, 0.05, 0.72),
        footR: new THREE.Vector3(0.29, 0.05, 0.72),
        footForwardL: new THREE.Vector3(0, -0.32, -0.947).normalize(),
        footForwardR: new THREE.Vector3(0, -0.32, -0.947).normalize(),
        elbowPoleL: new THREE.Vector3(-0.15, -0.45, 0.88).normalize(),
        elbowPoleR: new THREE.Vector3(0.15, -0.45, 0.88).normalize(),
        kneePoleL: new THREE.Vector3(-0.42, -0.82, -0.38).normalize(),
        kneePoleR: new THREE.Vector3(0.42, -0.82, -0.38).normalize(),
        headForward: new THREE.Vector3(0, -0.45, -0.89).normalize(),
      },
      phaseIndex,
      contraction01: curl,
      cycle01,
    };
  },

  // 37. EZ-Bar Drag Curl (elbows driving strictly back while dragging EZ bar up torso)
  ez_bar_drag_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    const ez = eq.use('ezBar');
    const curl = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.16);
    pose.shoulderProtractL = -0.025 * curl;
    pose.shoulderProtractR = -0.025 * curl;
    const barY = 0.78 + curl * 0.36;
    const barZ = 0.14 + curl * 0.04;
    pose.handL.set(0.24, barY, barZ);
    pose.handR.set(-0.24, barY, barZ);
    applyBarGrip(pose, 'supinated');
    pose.elbowPoleL.set(0.25, 0.15, -0.95).normalize();
    pose.elbowPoleR.set(-0.25, 0.15, -0.95).normalize();
    positionBarBetween(ez.root, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 38. Seated Incline Hammer Curl (neutral thumbs-up hammer grip on incline bench)
  incline_hammer_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const curl = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.472, 0.145);
    const ribcage = new THREE.Vector3(0, 0.772, -0.185);
    const head = new THREE.Vector3(0, 0.917, -0.33);
    const torsoForward = new THREE.Vector3(0, 0.74, 0.67).normalize();
    const ang = -1.48 + curl * 2.15;
    const elbowY = 0.505;
    const elbowZ = -0.15;
    const handX = 0.285;
    const handL = new THREE.Vector3(
      handX,
      elbowY + Math.sin(ang) * 0.26,
      elbowZ + Math.cos(ang) * 0.26,
    );
    const handR = new THREE.Vector3(
      -handX,
      elbowY + Math.sin(ang) * 0.26,
      elbowZ + Math.cos(ang) * 0.26,
    );
    const pose = {
      pelvis,
      spineMid: new THREE.Vector3()
        .lerpVectors(pelvis, ribcage, 0.5)
        .addScaledVector(torsoForward, 0.012),
      ribcage,
      head,
      torsoForward,
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL,
      handR,
      footL: new THREE.Vector3(0.24, 0, 0.64),
      footR: new THREE.Vector3(-0.24, 0, 0.64),
      elbowPoleL: new THREE.Vector3(0.86, -0.45, -0.22).normalize(),
      elbowPoleR: new THREE.Vector3(-0.86, -0.45, -0.22).normalize(),
      kneePoleL: new THREE.Vector3(0.15, 0.5, 0.85).normalize(),
      kneePoleR: new THREE.Vector3(-0.15, 0.5, 0.85).normalize(),
    };
    const thumbUp = new THREE.Vector3(0, Math.cos(ang), -Math.sin(ang)).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, thumbUp, thumbUp);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 39. Bent-Over Single-Arm Dumbbell Curl (braced free arm on upright bench, vertical curl)
  bent_over_single_arm_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.setInclineBenchAngle('upright');
    eq.inclineBench.position.set(0.46, 0, 0.22);
    eq.dumbbellR.visible = true;
    const curl = 1 - depth;
    const pose = makeStandingBase(0.84, 0.86, 0.2);
    pose.pelvis.set(-0.08, 0.84, -0.14);
    pose.ribcage.set(-0.08, 1.1, 0.19);
    pose.head.set(-0.08, 1.23, 0.36);
    pose.footL.set(0.12, 0, 0.04);
    pose.footR.set(-0.28, 0, -0.08);
    pose.torsoForward.set(0, -0.7, 0.71).normalize();
    pose.headForward = new THREE.Vector3(0, -0.45, 0.89).normalize();
    const ang = -1.45 + curl * 2.15;
    pose.handR.set(-0.28, 0.82 + Math.sin(ang) * 0.255, 0.21 + Math.cos(ang) * 0.255);
    pose.handL.set(0.32, 1.05, 0.2);
    pose.handPostureL = 'flat';
    pose.handPalmNormalL = new THREE.Vector3(0, 1, 0);
    pose.elbowPoleR.set(-0.2, -0.35, -0.92).normalize();
    pose.elbowPoleL.set(0.65, 0.2, -0.73).normalize();
    syncDumbbellToGrip(pose, 'R', eq.dumbbellR, _negX);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 40. Seated Overhead Cable Curl (lat-pulldown seat, elbows pinned high, curling bar to forehead)
  seated_overhead_cable_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableHandle.visible = true;
    eq.latThighPad.visible = true;
    eq.flatBench.visible = true;
    const curl = 1 - depth;
    const pose = makeSeatedBase(0.5, 0.08, 0, 0.48, 0.18);
    pose.shoulderLiftL = 0.045;
    pose.shoulderLiftR = 0.045;
    // Upper arms stay high and still while the forearms fold back over the crown
    const upper = new THREE.Vector3(0.1, 0.78, 0.6);
    const ang = 0.98 + curl * 1.45;
    const forearm = new THREE.Vector3(0.06, Math.sin(ang), Math.cos(ang));
    aimArm(pose, 'L', upper, forearm);
    aimArm(pose, 'R', mirrorX(upper), mirrorX(forearm));
    pose.handGripAxisL = _negX;
    pose.handGripAxisR = _negX;
    pose.kneePoleL.set(0.1, 0.3, 1).normalize();
    pose.kneePoleR.set(-0.1, 0.3, 1).normalize();
    pose.headForward = new THREE.Vector3(0, 0.05, 1).normalize();
    positionBarBetween(eq.cableHandle, pose.handR, pose.handL);
    eq.cableStack.position.y = 0.44 + curl * 0.3;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 2.06, 0.76),
      new THREE.Vector3(0, 2.06, 0.3),
      new THREE.Vector3(0, pose.handL.y + 0.03, pose.handL.z),
    ]);
    return { pose, phaseIndex, contraction01: curl, cycle01 };
  },

  // 41. Incline EZ-Bar Skull Crusher (deep behind-head long-head stretch on incline bench)
  incline_ez_bar_skull_crusher: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    const ez = eq.use('ezBar');
    const ext = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.472, 0.145);
    const ribcage = new THREE.Vector3(0, 0.772, -0.185);
    const head = new THREE.Vector3(0, 0.917, -0.33);
    const torsoForward = new THREE.Vector3(0, 0.74, 0.67).normalize();
    const ang = -0.35 + ext * 1.85;
    const elbowY = 1.03;
    const elbowZ = -0.25;
    const handY = elbowY + Math.sin(ang) * 0.26;
    const handZ = elbowZ - Math.cos(ang) * 0.25;
    const handL = new THREE.Vector3(0.17, handY, handZ);
    const handR = new THREE.Vector3(-0.17, handY, handZ);
    positionBarBetween(ez.root, handR, handL);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        handGripAxisL: _xGrip,
        handGripAxisR: _xGrip,
        footL: new THREE.Vector3(0.24, 0, 0.64),
        footR: new THREE.Vector3(-0.24, 0, 0.64),
        elbowPoleL: new THREE.Vector3(0.22, 0.62, 0.75).normalize(),
        elbowPoleR: new THREE.Vector3(-0.22, 0.62, 0.75).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.5, 0.85).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, 0.5, 0.85).normalize(),
      },
      phaseIndex,
      contraction01: ext,
      cycle01,
    };
  },

  // 42. Incline Cable Rope Skull Crusher (incline bench facing away from cable tower)
  incline_cable_skull_crusher: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = Math.PI;
    eq.cableTower.position.set(0, 0, -0.2);
    const ext = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.472, 0.145);
    const ribcage = new THREE.Vector3(0, 0.772, -0.185);
    const head = new THREE.Vector3(0, 0.917, -0.33);
    const torsoForward = new THREE.Vector3(0, 0.74, 0.67).normalize();
    const ang = -0.32 + ext * 1.82;
    const elbowY = 1.03;
    const elbowZ = -0.25;
    const handY = elbowY + Math.sin(ang) * 0.255;
    const handZ = elbowZ - Math.cos(ang) * 0.245;
    const spread = 0.08 + ext * 0.08;
    const handL = new THREE.Vector3(spread, handY, handZ);
    const handR = new THREE.Vector3(-spread, handY, handZ);
    const swivelLocal = toTowerLocal(eq, new THREE.Vector3(0, handY - 0.06, handZ - 0.14));
    positionCableRope(eq, swivelLocal, toTowerLocal(eq, handL), toTowerLocal(eq, handR));
    eq.cableStack.position.y = 0.52 + ext * 0.36;
    positionCableStrands(eq.cableStrands, [new THREE.Vector3(0, 0.9, 0.98), swivelLocal]);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(0.24, 0, 0.64),
        footR: new THREE.Vector3(-0.24, 0, 0.64),
        elbowPoleL: new THREE.Vector3(0.24, 0.62, 0.75).normalize(),
        elbowPoleR: new THREE.Vector3(-0.24, 0.62, 0.75).normalize(),
        kneePoleL: new THREE.Vector3(0.15, 0.5, 0.85).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, 0.5, 0.85).normalize(),
      },
      phaseIndex,
      contraction01: ext,
      cycle01,
    };
  },

  // 43. Overhead Machine Triceps Extension (seated upright pressing handles overhead)
  overhead_machine_tricep_ext: ({ depth, phaseIndex, cycle01, eq }) => {
    const mach = eq.use('seatedMachine');
    mach.chestPad.visible = false;
    const ext = 1 - depth;
    const pose = makeSeatedBase(0.565, -0.015, -0.08, 0.44, 0.2);
    pose.shoulderLiftL = 0.02 + ext * 0.02;
    pose.shoulderLiftR = 0.02 + ext * 0.02;
    // Elbows stay high beside the head; the forearms swing from behind it to straight overhead
    const upper = new THREE.Vector3(0.2 - ext * 0.06, 0.92, 0.34 - ext * 0.2);
    const ang = 3.2 - ext * 1.5;
    const forearm = new THREE.Vector3(0.06, Math.sin(ang), Math.cos(ang));
    aimArm(pose, 'L', upper, forearm);
    aimArm(pose, 'R', mirrorX(upper), mirrorX(forearm));
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    positionSeatedMachineArms(mach, pose.handL, pose.handR, 'shoulder_press');
    return { pose, phaseIndex, contraction01: ext, cycle01 };
  },

  // 44. Single-Arm Cable JM Press (braced free arm on tower, tight elbow-friendly downward press)
  single_arm_cable_jm_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableCuff.visible = true;
    const press = 1 - depth;
    // The working hand never leaves the upright: the body sinks in and the triceps push it away
    const pose = makeStandingBase(0.875, 0.2 - press * 0.17, 0.18);
    const stand = new THREE.Vector3(0.16, 0, 0.415);
    for (const point of [pose.ribcage, pose.head, pose.footL, pose.footR, pose.handL]) {
      point.add(stand);
    }
    pose.pelvis.add(stand).z += depth * 0.05;
    pose.ribcage.z += depth * 0.05;
    pose.head.z += depth * 0.05;
    pose.shoulderLiftR = 0;
    pose.handR.set(0, 1.3, 0.955);
    pose.handGripAxisR = new THREE.Vector3(0, 1, 0);
    pose.elbowPoleR.set(-0.22, -1, 0).normalize();

    const { shoulder, elbow } = solveArm(pose, 'R');
    const upperArm = shoulder.sub(elbow).normalize();
    eq.cableCuff.position.copy(elbow).addScaledVector(upperArm, 0.075);
    const pulley = new THREE.Vector3(0, 0.72, 0.95);
    const pull = pulley.clone().sub(eq.cableCuff.position);
    const front = pull.clone().addScaledVector(upperArm, -pull.dot(upperArm)).normalize();
    eq.cableCuff.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(
        new THREE.Vector3().crossVectors(upperArm, front),
        upperArm,
        front,
      ),
    );
    eq.cableStack.position.y = 0.44 + press * 0.2;
    positionCableStrands(eq.cableStrands, [
      pulley,
      eq.cableCuff.position.clone().addScaledVector(front, 0.08),
    ]);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 45. Close-Grip EZ-Bar Bench Press (supine flat bench with narrow tucked elbows)
  close_grip_ez_bench_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.benchRack.visible = true;
    const ez = eq.use('ezBar');
    const pose = makeSupineBenchPose(0.48);
    const barY = 1.098 - depth * 0.408;
    const barZ = -0.25 + depth * 0.13;
    pose.shoulderProtractL = (1 - depth) * 0.02;
    pose.shoulderProtractR = (1 - depth) * 0.02;
    pose.handL.set(0.18, barY, barZ);
    pose.handR.set(-0.18, barY, barZ);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    pose.elbowPoleL.set(0.32, -0.62, 0.72).normalize();
    pose.elbowPoleR.set(-0.32, -0.62, 0.72).normalize();
    positionBarBetween(ez.root, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 46. Seated Dumbbell Wrist Curl (palms-up wrist flexion on flat bench)
  dumbbell_wrist_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const flex = 1 - depth;
    const pose = makeSeatedBase(0.49, 0.04, 0.32, 0.44, 0.2);
    pose.handL.set(0.2, 0.6, 0.53);
    pose.handR.set(-0.2, 0.6, 0.53);
    pose.knucklesL = wristCurl(flex);
    pose.knucklesR = wristCurl(flex);
    applyBarGrip(pose, 'supinated');
    pose.elbowPoleL.set(0.14, -0.78, -0.62).normalize();
    pose.elbowPoleR.set(-0.14, -0.78, -0.62).normalize();
    pose.headForward = new THREE.Vector3(0, -0.45, 0.89).normalize();
    eq.dumbbellL.position.copy(solveArm(pose, 'L').hand);
    eq.dumbbellR.position.copy(solveArm(pose, 'R').hand);
    eq.dumbbellL.rotation.set(0, 0, 0);
    eq.dumbbellR.rotation.set(0, 0, 0);
    return { pose, phaseIndex, contraction01: flex, cycle01 };
  },

  // 47. Dumbbell Side Wrist Curl (standing radial/ulnar wrist deviation)
  dumbbell_side_wrist_curl: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellR.visible = true;
    const tilt = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.17);
    pose.handR.set(-0.29, 0.79, 0.05);
    pose.handL.set(0.28, 0.79, 0.03);
    // Straight arm, thumb forward: only the hand rocks, lifting the front head of the dumbbell
    const ang = -0.4 + tilt * 1.15;
    pose.knucklesR = new THREE.Vector3(0, -Math.cos(ang), Math.sin(ang));
    syncDumbbellToGrip(pose, 'R', eq.dumbbellR, new THREE.Vector3(0, Math.sin(ang), Math.cos(ang)));
    return { pose, phaseIndex, contraction01: tilt, cycle01 };
  },

  // 48. Dumbbell Forearm Wrist Twist (90° elbows rotating dumbbells through pronation/supination)
  dumbbell_wrist_twist: ({ cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeStandingBase(0.88, 0, 0.17);
    // Thumbs turn from inward (palms down), over the top, to outward (palms up)
    const twist = Math.sin(cycle01 * Math.PI * 2);
    const rot = Math.PI / 2 + twist * 1.35;
    pose.handL.set(0.26, 1.02, 0.3);
    pose.handR.set(-0.26, 1.02, 0.3);
    pose.elbowPoleL.set(0.18, -0.45, -0.87).normalize();
    pose.elbowPoleR.set(-0.18, -0.45, -0.87).normalize();
    const thumbL = new THREE.Vector3(-Math.cos(rot), Math.sin(rot), 0).normalize();
    const thumbR = new THREE.Vector3(Math.cos(rot), Math.sin(rot), 0).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, thumbL, thumbR);
    return { pose, phaseIndex: swingPhase(cycle01), contraction01: Math.abs(twist), cycle01 };
  },
};
