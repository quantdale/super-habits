import * as THREE from 'three';
import {
  computeCurvedSpineMid,
  makeDeclineBenchPose,
  makeQuadrupedPose,
  makeStandingBase,
  positionCableRope,
  positionCableStrands,
  positionLandmineTo,
  positionRingsAt,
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

export const CORE_ANIMS: Record<string, ExerciseEvaluator> = {
  // 1. Forearm Plank (Ruler-straight braced line from head through hips to toes)
  plank: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.012;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.345 + breathe, -0.02),
        ribcage: new THREE.Vector3(0, 0.375 + breathe, 0.42),
        head: new THREE.Vector3(0, 0.37 + breathe, 0.63),
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.14, 0.04, 0.67),
        handR: new THREE.Vector3(-0.14, 0.04, 0.67),
        // Placed at exact ankle-offset straight leg length (0.824m) so knees lock ruler-straight!
        footL: new THREE.Vector3(0.11, 0.145, -0.876),
        footR: new THREE.Vector3(-0.11, 0.145, -0.876),
        elbowPoleL: new THREE.Vector3(0.14, -0.88, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.14, -0.88, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        footForwardL: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        footForwardR: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        headForward: new THREE.Vector3(0, -0.96, 0.28).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: 0.72 + breathe * 10,
      cycle01,
    };
  },

  // 2. Side Plank (Stacked shoulders, straight vertical top arm, ruler-straight legs)
  side_plank: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.014;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.48 + breathe, 0),
        ribcage: new THREE.Vector3(0, 0.56 + breathe, 0.42),
        head: new THREE.Vector3(0, 0.61 + breathe, 0.62),
        torsoForward: new THREE.Vector3(1, 0, 0),
        torsoRight: new THREE.Vector3(0, -1, 0),
        handL: new THREE.Vector3(0, 1.305 + breathe, 0.42),
        handR: new THREE.Vector3(0.25, 0.095, 0.42),
        footL: new THREE.Vector3(0, 0.16, -0.765),
        footR: new THREE.Vector3(0, 0.06, -0.765),
        elbowPoleL: new THREE.Vector3(-0.2, 0, -0.95).normalize(),
        elbowPoleR: new THREE.Vector3(-0.62, -0.78, 0).normalize(),
        kneePoleL: new THREE.Vector3(1, 0, 0),
        kneePoleR: new THREE.Vector3(1, 0, 0),
        handPostureL: 'neutral',
        handPostureR: 'flat',
        handPalmNormalR: new THREE.Vector3(0, 1, 0),
        handForwardR: new THREE.Vector3(1, 0, 0),
      },
      phaseIndex,
      contraction01: 0.75 + breathe * 8,
      cycle01,
    };
  },

  // 3. Dead Bug (Crisp alternating full contralateral arm & leg extension)
  dead_bug: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const swing = Math.cos(cycle01 * Math.PI * 2);
    const extL = Math.max(0, swing);
    const extR = Math.max(0, -swing);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.125, 0.12),
        ribcage: new THREE.Vector3(0, 0.135, -0.32),
        head: new THREE.Vector3(0, 0.165, -0.54),
        torsoForward: new THREE.Vector3(0, 1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.19, 0.68 - extL * 0.48, -0.32 - extL * 0.51),
        handR: new THREE.Vector3(-0.19, 0.68 - extR * 0.48, -0.32 - extR * 0.51),
        footL: new THREE.Vector3(0.14, 0.5 - extR * 0.31, 0.44 + extR * 0.5),
        footR: new THREE.Vector3(-0.14, 0.5 - extL * 0.31, 0.44 + extL * 0.5),
        elbowPoleL: new THREE.Vector3(0.85, 0.25, 0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.25, 0.45).normalize(),
        kneePoleL: new THREE.Vector3(0.12, 0.94, -0.3).normalize(),
        kneePoleR: new THREE.Vector3(-0.12, 0.94, -0.3).normalize(),
        handPostureL: 'neutral',
        handPostureR: 'neutral',
      },
      phaseIndex,
      contraction01: Math.abs(swing),
      cycle01,
    };
  },

  // 4. Hollow Body Hold (True Banana-Curve Gymnastic Dish: Scapulae Curled Off Mat + Straight Overhead Arms)
  hollow_body: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const rock = Math.sin(cycle01 * Math.PI * 2) * 0.055;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.12, 0.05),
        spineMid: new THREE.Vector3(0, 0.118 + rock * 0.28, -0.16),
        ribcage: new THREE.Vector3(0, 0.255 + rock, -0.35),
        head: new THREE.Vector3(0, 0.375 + rock * 1.3, -0.52),
        torsoForward: new THREE.Vector3(0, 0.88, 0.47).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.17, 0.48 + rock * 1.4, -0.81),
        handR: new THREE.Vector3(-0.17, 0.48 + rock * 1.4, -0.81),
        footL: new THREE.Vector3(0.1, 0.24 - rock * 1.25, 0.875),
        footR: new THREE.Vector3(-0.1, 0.24 - rock * 1.25, 0.875),
        elbowPoleL: new THREE.Vector3(0.3, -0.8, 0.3).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, -0.8, 0.3).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
      },
      phaseIndex,
      contraction01: 0.84,
      cycle01,
    };
  },

  // 5. Hanging Leg Raise
  hanging_leg_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.pullupRig.visible = true;
    const raise = 1 - depth;
    const pelvis = new THREE.Vector3(0, 1.255 + raise * 0.04, -0.02);
    const legAng = raise * 1.52;
    const kneePole = new THREE.Vector3(0, Math.sin(legAng), Math.cos(legAng)).normalize();
    return {
      pose: {
        pelvis,
        ribcage: new THREE.Vector3(0, 1.695, -0.02),
        head: new THREE.Vector3(0, 1.895, -0.02),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: 0.035,
        shoulderLiftR: 0.035,
        handL: new THREE.Vector3(0.28, 2.22, 0),
        handR: new THREE.Vector3(-0.28, 2.22, 0),
        handGripAxisL: _xGrip,
        handGripAxisR: _xGrip,
        footL: new THREE.Vector3(0.12, pelvis.y - Math.cos(legAng) * 0.86, Math.sin(legAng) * 0.86),
        footR: new THREE.Vector3(
          -0.12,
          pelvis.y - Math.cos(legAng) * 0.86,
          Math.sin(legAng) * 0.86,
        ),
        elbowPoleL: new THREE.Vector3(0.4, 0, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, 0, -0.9).normalize(),
        kneePoleL: kneePole.clone(),
        kneePoleR: kneePole.clone(),
        footForwardL: kneePole.clone(),
        footForwardR: kneePole.clone(),
      },
      phaseIndex,
      contraction01: raise,
      cycle01,
    };
  },

  // 6. Russian Twist (Deep Thoracic Rotation + Wide Hip-to-Hip Sweep)
  russian_twist: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const twist = Math.cos(cycle01 * Math.PI * 2);
    const yaw = twist * 0.98;
    const pelvis = new THREE.Vector3(0, 0.14, -0.06);
    const ribcage = new THREE.Vector3(0, 0.48, -0.32);
    const head = new THREE.Vector3(0, 0.64, -0.44);
    const spineDir = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const baseRight = new THREE.Vector3(-1, 0, 0);
    const baseFwd = new THREE.Vector3().crossVectors(spineDir, baseRight).normalize();
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    // Rotate ribcage basis cleanly around spineDir for strictly orthogonal thoracic twist
    const torsoForward = baseFwd
      .clone()
      .multiplyScalar(cosY)
      .addScaledVector(baseRight, -sinY)
      .normalize();
    const torsoRight = baseRight
      .clone()
      .multiplyScalar(cosY)
      .addScaledVector(baseFwd, sinY)
      .normalize();
    const handCenter = ribcage
      .clone()
      .addScaledVector(torsoForward, 0.39)
      .addScaledVector(spineDir, -(0.16 + Math.abs(twist) * 0.12));
    const handL = handCenter.clone().addScaledVector(torsoRight, -0.05);
    const handR = handCenter.clone().addScaledVector(torsoRight, 0.05);
    const elbowPoleL = torsoRight
      .clone()
      .multiplyScalar(-0.72)
      .addScaledVector(spineDir, -0.55)
      .addScaledVector(torsoForward, -0.35)
      .normalize();
    const elbowPoleR = torsoRight
      .clone()
      .multiplyScalar(0.72)
      .addScaledVector(spineDir, -0.55)
      .addScaledVector(torsoForward, -0.35)
      .normalize();
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        pelvisForward: baseFwd,
        pelvisRight: baseRight,
        torsoForward,
        torsoRight,
        handL,
        handR,
        footL: new THREE.Vector3(0.14, 0.18, 0.66),
        footR: new THREE.Vector3(-0.14, 0.18, 0.66),
        elbowPoleL,
        elbowPoleR,
        kneePoleL: new THREE.Vector3(0.12, 0.9, 0.4).normalize(),
        kneePoleR: new THREE.Vector3(-0.12, 0.9, 0.4).normalize(),
        handPostureL: 'fist',
        handPostureR: 'fist',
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
    const pose = makeStandingBase(0.835 + Math.abs(Math.sin(ph)) * 0.025, 0, 0.16);
    pose.footL.set(0.16, Math.max(0, -Math.sin(ph)) * 0.13, Math.cos(ph) * 0.2);
    pose.footR.set(-0.16, Math.max(0, Math.sin(ph)) * 0.13, -Math.cos(ph) * 0.2);
    pose.handL.set(0.28, 0.76, 0.04);
    pose.handR.set(-0.28, 0.76, 0.04);
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _zGrip, _zGrip);
    return { pose, phaseIndex, contraction01: 0.7, cycle01 };
  },

  // 8. Ab Wheel Rollout (Straight-arm long rollout with spinning dual-wheel)
  ab_wheel_rollout: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const wheel = eq.use('abWheel');
    const roll = depth; // 0 = kneeling over wheel, 1 = long stretched straight-arm rollout
    const thighAng = 0.14 + roll * 0.68;
    const kneeY = 0.09;
    const kneeZ = -0.36;
    const pelvis = new THREE.Vector3(
      0,
      kneeY + Math.cos(thighAng) * 0.42,
      kneeZ + Math.sin(thighAng) * 0.42,
    );
    const torsoPitch = 0.24 - roll * 0.2;
    const ribcage = new THREE.Vector3(
      0,
      pelvis.y + Math.sin(torsoPitch) * 0.44,
      pelvis.z + Math.cos(torsoPitch) * 0.44,
    );
    const head = new THREE.Vector3(
      0,
      pelvis.y + Math.sin(torsoPitch) * 0.64,
      pelvis.z + Math.cos(torsoPitch) * 0.64,
    );
    const torsoForward = new THREE.Vector3(
      0,
      -Math.cos(torsoPitch),
      Math.sin(torsoPitch),
    ).normalize();
    // Keep arms nearly straight (~0.53m reach) from kneeling through full extended rollout
    const wheelZ = 0.28 + roll * 0.54;
    wheel.root.position.set(0, 0.092, wheelZ);
    wheel.wheel.rotation.x = roll * 7.2;
    return {
      pose: {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.02 * (1 - roll)),
        ribcage,
        head,
        torsoForward,
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.125, 0.095, wheelZ),
        handR: new THREE.Vector3(-0.125, 0.095, wheelZ),
        handGripAxisL: _xGrip,
        handGripAxisR: _xGrip,
        footL: new THREE.Vector3(0.13, 0.19 + roll * 0.06, -0.73 - roll * 0.06),
        footR: new THREE.Vector3(-0.13, 0.19 + roll * 0.06, -0.73 - roll * 0.06),
        elbowPoleL: new THREE.Vector3(0.32, 0.18, -0.92).normalize(),
        elbowPoleR: new THREE.Vector3(-0.32, 0.18, -0.92).normalize(),
        kneePoleL: new THREE.Vector3(0, -0.92, 0.38).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.92, 0.38).normalize(),
        footForwardL: new THREE.Vector3(0, -0.5, -0.86).normalize(),
        footForwardR: new THREE.Vector3(0, -0.5, -0.86).normalize(),
        headForward: new THREE.Vector3(0, -0.88, 0.48).normalize(),
      },
      phaseIndex,
      contraction01: roll,
      cycle01,
    };
  },

  // 9. Swiss Ball Stir the Pot (Ruler-Straight Forearm Plank + Clear Circular Stir on Ball)
  stir_the_pot: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const ball = eq.use('swissBall');
    const ph = cycle01 * Math.PI * 2;
    const stirX = Math.cos(ph) * 0.088;
    const stirZ = Math.sin(ph) * 0.088;
    ball.root.position.set(stirX * 0.58, 0.32, 0.56 + stirZ * 0.58);
    const pelvis = new THREE.Vector3(0, 0.55, -0.14);
    const ribcage = new THREE.Vector3(stirX * 0.24, 0.84, 0.2 + stirZ * 0.2);
    const spineDir = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);
    const torsoForward = new THREE.Vector3().crossVectors(spineDir, torsoRight).normalize();
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.11 + stirX, 0.69, 0.61 + stirZ),
        handR: new THREE.Vector3(-0.11 + stirX, 0.69, 0.61 + stirZ),
        footL: new THREE.Vector3(0.19, 0.145, -0.905),
        footR: new THREE.Vector3(-0.19, 0.145, -0.905),
        elbowPoleL: new THREE.Vector3(0.12, -0.92, -0.35).normalize(),
        elbowPoleR: new THREE.Vector3(-0.12, -0.92, -0.35).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        footForwardL: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        footForwardR: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        handPostureL: 'fist',
        handPostureR: 'fist',
      },
      phaseIndex,
      contraction01: 0.75 + Math.abs(Math.sin(ph)) * 0.25,
      cycle01,
    };
  },

  // 10. Stability Ball Pike (Crisp Straight-Leg Plank to High Straight-Leg Inverted-V Pike)
  swiss_ball_pike: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const ball = eq.use('swissBall');
    const pike = depth; // 0 = crisp horizontal plank on ball, 1 = high straight-leg pike
    const ballZ = -0.84 + pike * 0.26;
    ball.root.position.set(0, 0.32, ballZ);
    ball.root.rotation.x = pike * 1.4;
    const ribcage = new THREE.Vector3(0, 0.54 - pike * 0.01, 0.44 - pike * 0.02);
    const pitch = 0.08 + pike * 0.98;
    const pelvis = new THREE.Vector3(
      0,
      ribcage.y + Math.sin(pitch) * 0.44,
      ribcage.z - Math.cos(pitch) * 0.44,
    );
    const spineDir = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);
    const torsoForward = new THREE.Vector3().crossVectors(spineDir, torsoRight).normalize();
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.2, 0.032, 0.44),
        handR: new THREE.Vector3(-0.2, 0.032, 0.44),
        footL: new THREE.Vector3(0.12, 0.65 + pike * 0.03, ballZ + 0.01),
        footR: new THREE.Vector3(-0.12, 0.65 + pike * 0.03, ballZ + 0.01),
        elbowPoleL: new THREE.Vector3(0.35, 0.15, -0.92).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, 0.15, -0.92).normalize(),
        kneePoleL: new THREE.Vector3(0, -0.85, 0.52).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.85, 0.52).normalize(),
        footForwardL: new THREE.Vector3(0, -0.88, 0.47).normalize(),
        footForwardR: new THREE.Vector3(0, -0.88, 0.47).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: new THREE.Vector3(0, 1, 0),
        handPalmNormalR: new THREE.Vector3(0, 1, 0),
        handForwardL: new THREE.Vector3(0, 0, 1),
        handForwardR: new THREE.Vector3(0, 0, 1),
      },
      phaseIndex,
      contraction01: pike,
      cycle01,
    };
  },

  // 11. Ring / TRX Body Saw (Straight Suspended Plank Gliding Backward)
  trx_body_saw: ({ depth, phaseIndex, cycle01, eq }) => {
    const rings = eq.use('gymRings');
    rings.root.position.set(0, 0, -0.86);
    eq.floorMat.visible = true;
    const saw = depth * 0.15; // glides backward -Z!
    const footZ = -0.84 - saw;
    positionRingsAt(
      rings,
      new THREE.Vector3(0.145, 0.25, footZ + 0.86 + 0.02),
      new THREE.Vector3(-0.145, 0.25, footZ + 0.86 + 0.02),
    );
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.36, 0.01 - saw),
        ribcage: new THREE.Vector3(0, 0.37, 0.45 - saw),
        head: new THREE.Vector3(0, 0.37, 0.65 - saw),
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.15, 0.04, 0.65),
        handR: new THREE.Vector3(-0.15, 0.04, 0.65),
        footL: new THREE.Vector3(0.14, 0.29, footZ),
        footR: new THREE.Vector3(-0.14, 0.29, footZ),
        elbowPoleL: new THREE.Vector3(0.15, -0.88, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.15, -0.88, -0.45).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        footForwardL: new THREE.Vector3(0, -0.86, 0.51).normalize(),
        footForwardR: new THREE.Vector3(0, -0.86, 0.51).normalize(),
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

  // 12. Quadruped Bird-Dog (Straight Vertical Support Arm + Full Horizontal Contralateral Reach)
  bird_dog: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const wave = Math.cos(cycle01 * Math.PI * 2);
    const extL = Math.max(0, wave);
    const extR = Math.max(0, -wave);
    const pose = makeQuadrupedPose(0);
    // True straight-arm tabletop height: shoulders at y=0.55 above palms at y=0.028
    pose.pelvis.y = 0.535;
    pose.ribcage.y = 0.55;
    pose.head.y = 0.57;
    if (pose.spineMid) pose.spineMid.y = 0.542;
    // Left arm + Right leg extend straight horizontally within anatomical reach
    pose.handL.set(0.19, 0.028 + extL * 0.52, 0.23 + extL * 0.495);
    pose.footR.set(-0.13, 0.11 + extL * 0.42, -0.64 - extL * 0.4);
    // Right arm + Left leg extend on opposite half
    pose.handR.set(-0.19, 0.028 + extR * 0.52, 0.23 + extR * 0.495);
    pose.footL.set(0.13, 0.11 + extR * 0.42, -0.64 - extR * 0.4);
    pose.elbowPoleL.set(0.76, -0.42, -0.48).normalize();
    pose.elbowPoleR.set(-0.76, -0.42, -0.48).normalize();
    pose.handPalmNormalL = new THREE.Vector3(0, 1, 0);
    pose.handPalmNormalR = new THREE.Vector3(0, 1, 0);
    pose.footForwardL = new THREE.Vector3(0, -0.22 + extR * 0.12, -0.97).normalize();
    pose.footForwardR = new THREE.Vector3(0, -0.22 + extL * 0.12, -0.97).normalize();
    return { pose, phaseIndex, contraction01: Math.abs(wave), cycle01 };
  },

  // 13. High Plank Shoulder Tap (Straight-Arm High Plank + Straight Legs)
  plank_shoulder_tap: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const wave = Math.cos(cycle01 * Math.PI * 2);
    const tapL = Math.max(0, wave);
    const tapR = Math.max(0, -wave);
    const pelvis = new THREE.Vector3(0, 0.41, -0.02);
    const ribcage = new THREE.Vector3(0, 0.56, 0.4);
    const spineDir = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);
    const torsoForward = new THREE.Vector3().crossVectors(spineDir, torsoRight).normalize();
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        // Grounded arm stays straight vertically beneath shoulder; tapping hand touches opposite anterior deltoid
        handL: new THREE.Vector3(0.21 - tapL * 0.34, 0.028 + tapL * 0.37, 0.42 + tapL * 0.03),
        handR: new THREE.Vector3(-0.21 + tapR * 0.34, 0.028 + tapR * 0.37, 0.42 + tapR * 0.03),
        footL: new THREE.Vector3(0.24, 0.145, -0.845),
        footR: new THREE.Vector3(-0.24, 0.145, -0.845),
        elbowPoleL: new THREE.Vector3(
          0.48 + tapL * 0.14,
          -0.15 - tapL * 0.65,
          -0.86 + tapL * 0.52,
        ).normalize(),
        elbowPoleR: new THREE.Vector3(
          -0.48 - tapR * 0.14,
          -0.15 - tapR * 0.65,
          -0.86 + tapR * 0.52,
        ).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        footForwardL: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        footForwardR: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: new THREE.Vector3(tapL * 0.55, 1 - tapL * 1.15, -tapL * 0.25).normalize(),
        handPalmNormalR: new THREE.Vector3(-tapR * 0.55, 1 - tapR * 1.15, -tapR * 0.25).normalize(),
        handForwardL: new THREE.Vector3(-tapL * 0.4, tapL * 0.25, 1 - tapL * 0.2).normalize(),
        handForwardR: new THREE.Vector3(tapR * 0.4, tapR * 0.25, 1 - tapR * 0.2).normalize(),
      },
      phaseIndex,
      contraction01: Math.abs(wave),
      cycle01,
    };
  },

  // 14. Quadruped Bear Plank Hold (Straight Arms + Knees Hovering 2 Inches Off Floor)
  bear_plank_hold: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.012;
    const pose = makeQuadrupedPose(breathe);
    pose.pelvis.y = 0.525 + breathe;
    pose.ribcage.y = 0.55 + breathe;
    pose.head.y = 0.57 + breathe;
    pose.footL.set(0.14, 0.13, -0.54);
    pose.footR.set(-0.14, 0.13, -0.54);
    pose.footForwardL = new THREE.Vector3(0, -0.82, 0.57).normalize();
    pose.footForwardR = new THREE.Vector3(0, -0.82, 0.57).normalize();
    return { pose, phaseIndex, contraction01: 0.78 + breathe * 12, cycle01 };
  },

  // 15. Copenhagen Adductor Plank (Top Leg Straight on Flat Bench, Bottom Leg Hovering Clear)
  copenhagen_plank: ({ cycle01, phaseIndex, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.rotation.y = Math.PI / 2;
    eq.flatBench.position.set(0, 0, -0.76);
    eq.floorMat.visible = true;
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.014;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.54 + breathe, -0.02),
        ribcage: new THREE.Vector3(0, 0.56 + breathe, 0.42),
        head: new THREE.Vector3(0, 0.58 + breathe, 0.62),
        torsoForward: new THREE.Vector3(1, 0, 0),
        torsoRight: new THREE.Vector3(0, -1, 0),
        handL: new THREE.Vector3(0, 1.305 + breathe, 0.42),
        handR: new THREE.Vector3(0.25, 0.095, 0.42),
        // Top leg rests cleanly atop flat bench (y=0.45), bottom leg hovers straight beneath
        footL: new THREE.Vector3(0, 0.495, -0.83),
        footR: new THREE.Vector3(0, 0.25 + breathe, -0.79),
        elbowPoleL: new THREE.Vector3(-0.2, 0, -0.95).normalize(),
        elbowPoleR: new THREE.Vector3(-0.62, -0.78, 0).normalize(),
        kneePoleL: new THREE.Vector3(1, 0, 0),
        kneePoleR: new THREE.Vector3(1, 0, 0),
        handPostureL: 'neutral',
        handPostureR: 'flat',
        handPalmNormalR: new THREE.Vector3(0, 1, 0),
        handForwardR: new THREE.Vector3(1, 0, 0),
      },
      phaseIndex,
      contraction01: 0.85 + breathe * 10,
      cycle01,
    };
  },

  // 16. Floor Abdominal Crunch (Flat Planted Feet + Smooth Thoracic Curl via SpineMid)
  crunch: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const flex = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.115, 0.14);
    const ang = flex * 0.66;
    const ribcage = new THREE.Vector3(0, 0.125 + Math.sin(ang) * 0.43, 0.14 - Math.cos(ang) * 0.43);
    const head = new THREE.Vector3(
      0,
      0.16 + Math.sin(ang * 1.12) * 0.63,
      0.14 - Math.cos(ang * 1.12) * 0.63,
    );
    const torsoForward = new THREE.Vector3(0, Math.cos(ang), Math.sin(ang)).normalize();
    const spineMid = computeCurvedSpineMid(pelvis, ribcage, torsoForward, -flex * 0.048);
    return {
      pose: {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward,
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.14, head.y + 0.02, head.z + 0.04),
        handR: new THREE.Vector3(-0.14, head.y + 0.02, head.z + 0.04),
        footL: new THREE.Vector3(0.16, 0.055, 0.66),
        footR: new THREE.Vector3(-0.16, 0.055, 0.66),
        footForwardL: new THREE.Vector3(0, 0, 1),
        footForwardR: new THREE.Vector3(0, 0, 1),
        elbowPoleL: new THREE.Vector3(0.85, -0.2, -0.4).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, -0.2, -0.4).normalize(),
        kneePoleL: new THREE.Vector3(0.12, 0.9, 0.4).normalize(),
        kneePoleR: new THREE.Vector3(-0.12, 0.9, 0.4).normalize(),
        handPostureL: 'neutral',
        handPostureR: 'neutral',
      },
      phaseIndex,
      contraction01: flex,
      cycle01,
    };
  },

  // 17. Bicycle Crunch (Elevated Thoracic Curl + Elbow-to-Opposite-Knee Rotation + Straight Extended Leg)
  bicycle_crunch: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const wave = Math.cos(cycle01 * Math.PI * 2);
    // +wave = left knee drives in while right elbow rotates across toward left knee
    const yaw = wave * 0.92;
    const lIn = Math.max(0, wave);
    const rIn = Math.max(0, -wave);
    const pelvis = new THREE.Vector3(0, 0.125, 0.12);
    const ribcage = new THREE.Vector3(0, 0.33, -0.22);
    const head = new THREE.Vector3(0, 0.46, -0.35);
    const spineDir = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const baseRight = new THREE.Vector3(-1, 0, 0);
    const baseFwd = new THREE.Vector3().crossVectors(spineDir, baseRight).normalize();
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const torsoForward = baseFwd
      .clone()
      .multiplyScalar(cosY)
      .addScaledVector(baseRight, -sinY)
      .normalize();
    const torsoRight = baseRight
      .clone()
      .multiplyScalar(cosY)
      .addScaledVector(baseFwd, sinY)
      .normalize();
    // Hands stay lightly behind temples rotating WITH the twisting head/thorax so elbows genuinely drive across!
    const handL = head
      .clone()
      .addScaledVector(torsoRight, -0.145)
      .addScaledVector(torsoForward, 0.03);
    const handR = head
      .clone()
      .addScaledVector(torsoRight, 0.145)
      .addScaledVector(torsoForward, 0.03);
    const elbowPoleL = torsoRight
      .clone()
      .multiplyScalar(-0.72)
      .addScaledVector(torsoForward, 0.68)
      .normalize();
    const elbowPoleR = torsoRight
      .clone()
      .multiplyScalar(0.72)
      .addScaledVector(torsoForward, 0.68)
      .normalize();
    return {
      pose: {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, baseFwd, -0.042),
        ribcage,
        head,
        pelvisForward: baseFwd,
        pelvisRight: baseRight,
        torsoForward,
        torsoRight,
        handL,
        handR,
        footL: new THREE.Vector3(0.15, 0.2 + lIn * 0.28, 0.92 - lIn * 0.62),
        footR: new THREE.Vector3(-0.15, 0.2 + rIn * 0.28, 0.92 - rIn * 0.62),
        elbowPoleL,
        elbowPoleR,
        kneePoleL: new THREE.Vector3(0.14, 0.94, 0.3).normalize(),
        kneePoleR: new THREE.Vector3(-0.14, 0.94, 0.3).normalize(),
        handPostureL: 'neutral',
        handPostureR: 'neutral',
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
    const pelvis = new THREE.Vector3(0, 0.12 + curl * 0.16, 0.14 - curl * 0.06);
    const ribcage = new THREE.Vector3(0, 0.12, -0.3);
    const head = new THREE.Vector3(0, 0.15, -0.5);
    const spineDir = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);
    const torsoForward = new THREE.Vector3().crossVectors(spineDir, torsoRight).normalize();
    return {
      pose: {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -curl * 0.025),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.28, 0.04, 0.06),
        handR: new THREE.Vector3(-0.28, 0.04, 0.06),
        footL: new THREE.Vector3(0.14, 0.42 + curl * 0.22, 0.48 - curl * 0.34),
        footR: new THREE.Vector3(-0.14, 0.42 + curl * 0.22, 0.48 - curl * 0.34),
        elbowPoleL: new THREE.Vector3(0.85, 0.16, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.16, -0.45).normalize(),
        // Knee pole stays strictly perpendicular to thigh-foot chord and slightly outward to prevent crossing
        kneePoleL: new THREE.Vector3(0.18, 0.78 - curl * 0.42, -0.58 - curl * 0.28).normalize(),
        kneePoleR: new THREE.Vector3(-0.18, 0.78 - curl * 0.42, -0.58 - curl * 0.28).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: new THREE.Vector3(0, 1, 0),
        handPalmNormalR: new THREE.Vector3(0, 1, 0),
      },
      phaseIndex,
      contraction01: curl,
      cycle01,
    };
  },

  // 19. Full V-Up (Simultaneous Straight-Leg Jackknife Fold, Clear of Floor)
  v_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const fold = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.135, 0.02);
    const torsoAng = 0.2 + fold * 0.84;
    const legAng = 0.2 + fold * 0.82;
    const ribcage = new THREE.Vector3(
      0,
      0.135 + Math.sin(torsoAng) * 0.44,
      0.02 - Math.cos(torsoAng) * 0.44,
    );
    const head = new THREE.Vector3(
      0,
      0.135 + Math.sin(torsoAng) * 0.64,
      0.02 - Math.cos(torsoAng) * 0.64,
    );
    const spineDir = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);
    const torsoForward = new THREE.Vector3().crossVectors(spineDir, torsoRight).normalize();
    // Sweep arms cleanly at constant 0.50m reach from ribcage (overhead -> reaching toward shins)
    const armSweep = 0.24 + fold * 1.42;
    const armDir = spineDir
      .clone()
      .multiplyScalar(Math.cos(armSweep))
      .addScaledVector(torsoForward, Math.sin(armSweep))
      .normalize();
    const handL = new THREE.Vector3(0.16, ribcage.y + armDir.y * 0.5, ribcage.z + armDir.z * 0.5);
    const handR = new THREE.Vector3(-0.16, ribcage.y + armDir.y * 0.5, ribcage.z + armDir.z * 0.5);
    const footY = 0.135 + Math.sin(legAng) * 0.815;
    const footZ = 0.02 + Math.cos(legAng) * 0.815;
    const kneePoleL = new THREE.Vector3(0.08, Math.cos(legAng), -Math.sin(legAng)).normalize();
    const kneePoleR = new THREE.Vector3(-0.08, Math.cos(legAng), -Math.sin(legAng)).normalize();
    return {
      pose: {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -fold * 0.025),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL,
        handR,
        footL: new THREE.Vector3(0.125, footY, footZ),
        footR: new THREE.Vector3(-0.125, footY, footZ),
        elbowPoleL: new THREE.Vector3(0.86, -0.35, -0.25).normalize(),
        elbowPoleR: new THREE.Vector3(-0.86, -0.35, -0.25).normalize(),
        kneePoleL,
        kneePoleR,
        handPostureL: 'neutral',
        handPostureR: 'neutral',
      },
      phaseIndex,
      contraction01: fold,
      cycle01,
    };
  },

  // 20. Supine Flutter Kicks (Straight Taut Scissoring Legs)
  flutter_kicks: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const kick = Math.cos(cycle01 * Math.PI * 2);
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.125, 0.04),
        ribcage: new THREE.Vector3(0, 0.165, -0.38),
        head: new THREE.Vector3(0, 0.245, -0.58),
        torsoForward: new THREE.Vector3(0, 0.98, 0.2).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.22, 0.05, 0.04),
        handR: new THREE.Vector3(-0.22, 0.05, 0.04),
        footL: new THREE.Vector3(0.12, 0.3 + kick * 0.17, 0.835),
        footR: new THREE.Vector3(-0.12, 0.3 - kick * 0.17, 0.835),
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
    const kneePoleL = new THREE.Vector3(0.08, Math.cos(ang), -Math.sin(ang)).normalize();
    const kneePoleR = new THREE.Vector3(-0.08, Math.cos(ang), -Math.sin(ang)).normalize();
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.125, 0.06),
        ribcage: new THREE.Vector3(0, 0.125, -0.38),
        head: new THREE.Vector3(0, 0.155, -0.58),
        torsoForward: new THREE.Vector3(0, 1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.26, 0.04, 0.02),
        handR: new THREE.Vector3(-0.26, 0.04, 0.02),
        footL: new THREE.Vector3(
          0.125,
          0.125 + Math.sin(ang) * 0.818,
          0.06 + Math.cos(ang) * 0.818,
        ),
        footR: new THREE.Vector3(
          -0.125,
          0.125 + Math.sin(ang) * 0.818,
          0.06 + Math.cos(ang) * 0.818,
        ),
        elbowPoleL: new THREE.Vector3(0.85, 0.16, -0.45).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.16, -0.45).normalize(),
        kneePoleL,
        kneePoleR,
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: new THREE.Vector3(0, 1, 0),
        handPalmNormalR: new THREE.Vector3(0, 1, 0),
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
    // Shift +0.06m along the -0.28 rad decline pad so knees/shins drape cleanly around upper/lower rollers
    pose.pelvis.y += 0.022;
    pose.pelvis.z += 0.055;
    const pelvis = pose.pelvis.clone();
    const ang = -0.276 + up * 1.38;
    pose.ribcage.set(0, pelvis.y + Math.sin(ang) * 0.44, pelvis.z - Math.cos(ang) * 0.44);
    pose.head.set(0, pelvis.y + Math.sin(ang) * 0.64, pelvis.z - Math.cos(ang) * 0.64);
    pose.torsoForward.set(0, Math.cos(ang), Math.sin(ang)).normalize();
    pose.spineMid = computeCurvedSpineMid(pelvis, pose.ribcage, pose.torsoForward, -up * 0.03);
    // Hook ankles cleanly behind the lower ankle rollers (y=0.40, z=0.72) with knees draped over upper roller
    pose.footL.set(0.15, 0.33, 0.62);
    pose.footR.set(-0.15, 0.33, 0.62);
    pose.kneePoleL.set(0.12, 0.92, 0.38).normalize();
    pose.kneePoleR.set(-0.12, 0.92, 0.38).normalize();
    pose.handL
      .copy(pose.ribcage)
      .addScaledVector(pose.torsoForward, 0.16)
      .add(new THREE.Vector3(0.12, 0, 0));
    pose.handR
      .copy(pose.ribcage)
      .addScaledVector(pose.torsoForward, 0.16)
      .add(new THREE.Vector3(-0.12, 0, 0));
    pose.elbowPoleL.set(0.75, 0.25, 0.55).normalize();
    pose.elbowPoleR.set(-0.75, 0.25, 0.55).normalize();
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    return { pose, phaseIndex, contraction01: up, cycle01 };
  },

  // 23. Kneeling Cable Rope Crunch (Generous Tower Clearance + Spinal Flexion)
  cable_kneeling_crunch: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.floorMat.visible = true;
    const crunch = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.48, -0.34);
    const lean = 0.16 + crunch * 0.96;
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
    const torsoForward = new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize();
    const spineMid = computeCurvedSpineMid(pelvis, ribcage, torsoForward, -crunch * 0.052);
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
        torsoForward,
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        footL: new THREE.Vector3(0.14, 0.125, -0.73),
        footR: new THREE.Vector3(-0.14, 0.125, -0.73),
        elbowPoleL: new THREE.Vector3(0.35, -0.65, 0.65).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, -0.65, 0.65).normalize(),
        kneePoleL: new THREE.Vector3(0, -0.95, 0.3).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.95, 0.3).normalize(),
        footForwardL: new THREE.Vector3(0, -0.78, 0.62).normalize(),
        footForwardR: new THREE.Vector3(0, -0.78, 0.62).normalize(),
      },
      phaseIndex,
      contraction01: crunch,
      cycle01,
    };
  },

  // 24. Toes-to-Bar (Full Straight-Leg Pike Driving Toes Right Up to Overhead Bar!)
  toes_to_bar: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.pullupRig.visible = true;
    const pike = 1 - depth;
    const tilt = pike * 0.78;
    const ribcage = new THREE.Vector3(0, 1.7 + pike * 0.03, -0.02 - pike * 0.14);
    const pelvis = new THREE.Vector3(
      0,
      ribcage.y - Math.cos(tilt) * 0.44,
      ribcage.z + Math.sin(tilt) * 0.44,
    );
    const spineDir = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);
    const torsoForward = new THREE.Vector3().crossVectors(spineDir, torsoRight).normalize();
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);
    const legAng = pike * 2.74; // straight down -> toes touch right up beside overhead pull-up bar!
    const kneePole = new THREE.Vector3(0, Math.sin(legAng), Math.cos(legAng)).normalize();
    return {
      pose: {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -pike * 0.032),
        ribcage,
        head,
        torsoForward,
        torsoRight,
        shoulderLiftL: 0.035,
        shoulderLiftR: 0.035,
        handL: new THREE.Vector3(0.28, 2.22, 0),
        handR: new THREE.Vector3(-0.28, 2.22, 0),
        handGripAxisL: _xGrip,
        handGripAxisR: _xGrip,
        footL: new THREE.Vector3(
          0.12,
          pelvis.y - Math.cos(legAng) * 0.85,
          pelvis.z + Math.sin(legAng) * 0.85,
        ),
        footR: new THREE.Vector3(
          -0.12,
          pelvis.y - Math.cos(legAng) * 0.85,
          pelvis.z + Math.sin(legAng) * 0.85,
        ),
        elbowPoleL: new THREE.Vector3(0.4, 0, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, 0, -0.9).normalize(),
        kneePoleL: kneePole.clone(),
        kneePoleR: kneePole.clone(),
        footForwardL: kneePole.clone(),
        footForwardR: kneePole.clone(),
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
    const pelvis = new THREE.Vector3(0, 1.21 + raise * 0.05, -0.02);
    const legAng = raise * 1.54;
    const kneePole = new THREE.Vector3(0, Math.sin(legAng), Math.cos(legAng)).normalize();
    return {
      pose: {
        pelvis,
        ribcage: new THREE.Vector3(0, 1.65, -0.03),
        head: new THREE.Vector3(0, 1.85, -0.03),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.31, 1.52, 0.26),
        handR: new THREE.Vector3(-0.31, 1.52, 0.26),
        handGripAxisL: _negY,
        handGripAxisR: _yGrip,
        footL: new THREE.Vector3(0.12, pelvis.y - Math.cos(legAng) * 0.815, Math.sin(legAng) * 0.8),
        footR: new THREE.Vector3(
          -0.12,
          pelvis.y - Math.cos(legAng) * 0.815,
          Math.sin(legAng) * 0.8,
        ),
        elbowPoleL: new THREE.Vector3(0.45, -0.58, -0.68).normalize(),
        elbowPoleR: new THREE.Vector3(-0.45, -0.58, -0.68).normalize(),
        kneePoleL: kneePole.clone(),
        kneePoleR: kneePole.clone(),
        footForwardL: kneePole.clone(),
        footForwardR: kneePole.clone(),
      },
      phaseIndex,
      contraction01: raise,
      cycle01,
    };
  },

  // 26. Hanging Windshield Wiper (Straight Elevated Legs Sweeping Side-to-Side Arc)
  hanging_windshield_wiper: ({ cycle01, phaseIndex, eq }) => {
    eq.pullupRig.visible = true;
    const sweep = Math.cos(cycle01 * Math.PI * 2);
    const roll = sweep * 0.76;
    const tilt = 0.65;
    const ribcage = new THREE.Vector3(0, 1.705, -0.08);
    const pelvis = new THREE.Vector3(
      0,
      ribcage.y - Math.cos(tilt) * 0.44,
      ribcage.z + Math.sin(tilt) * 0.44,
    );
    const spineDir = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);
    const torsoForward = new THREE.Vector3().crossVectors(spineDir, torsoRight).normalize();
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);
    // Rotate pelvis cleanly around spineDir to follow the sweeping wiper arc
    const pTwist = roll * 0.45;
    const cosP = Math.cos(pTwist);
    const sinP = Math.sin(pTwist);
    const pelvisForward = torsoForward
      .clone()
      .multiplyScalar(cosP)
      .addScaledVector(torsoRight, -sinP)
      .normalize();
    const pelvisRight = torsoRight
      .clone()
      .multiplyScalar(cosP)
      .addScaledVector(torsoForward, sinP)
      .normalize();
    // Elevated straight legs sweep smoothly left-to-right well in front of bar (+Z)
    const fx = Math.sin(roll) * 0.52;
    const fy = pelvis.y + 0.24 + Math.cos(roll) * 0.4;
    const fz = pelvis.z + 0.48;
    const sepX = Math.cos(roll) * 0.125;
    const sepY = -Math.sin(roll) * 0.04;
    const kneePole = new THREE.Vector3(Math.sin(roll) * 0.2, 0.74, -0.64).normalize();
    return {
      pose: {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.025),
        ribcage,
        head,
        pelvisForward,
        pelvisRight,
        torsoForward,
        torsoRight,
        shoulderLiftL: 0.035,
        shoulderLiftR: 0.035,
        handL: new THREE.Vector3(0.28, 2.22, 0),
        handR: new THREE.Vector3(-0.28, 2.22, 0),
        handGripAxisL: _xGrip,
        handGripAxisR: _xGrip,
        footL: new THREE.Vector3(fx + sepX, fy + sepY, fz),
        footR: new THREE.Vector3(fx - sepX, fy - sepY, fz),
        elbowPoleL: new THREE.Vector3(0.4, -0.2, -0.88).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, -0.2, -0.88).normalize(),
        kneePoleL: kneePole.clone(),
        kneePoleR: kneePole.clone(),
        footForwardL: kneePole.clone(),
        footForwardR: kneePole.clone(),
      },
      phaseIndex,
      contraction01: 0.65 + Math.abs(sweep) * 0.35,
      cycle01,
    };
  },

  // 27. Bench Dragon Flag (Rigid Straight-Body Lever Off Upper Back)
  dragon_flag: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    const ang = 0.94 - depth * 0.74; // steep candle (0.94 rad) down to horizontal lever (0.20 rad)!
    const shoulderY = 0.53;
    const shoulderZ = -0.32;
    const pelvis = new THREE.Vector3(
      0,
      shoulderY + Math.sin(ang) * 0.44,
      shoulderZ + Math.cos(ang) * 0.44,
    );
    const ribcage = new THREE.Vector3(0, shoulderY, shoulderZ);
    const spineDir = new THREE.Vector3().subVectors(ribcage, pelvis).normalize();
    const torsoRight = new THREE.Vector3(-1, 0, 0);
    const torsoForward = new THREE.Vector3().crossVectors(spineDir, torsoRight).normalize();
    const footY = shoulderY + Math.sin(ang) * 1.262;
    const footZ = shoulderZ + Math.cos(ang) * 1.262;
    const kneePole = new THREE.Vector3(0, Math.cos(ang), -Math.sin(ang)).normalize();
    return {
      pose: {
        pelvis,
        spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.025 * (1 - depth)),
        ribcage,
        head: new THREE.Vector3(0, 0.51, -0.52),
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.155, 0.415, -0.56),
        handR: new THREE.Vector3(-0.155, 0.415, -0.56),
        handGripAxisL: _negZ,
        handGripAxisR: _zGrip,
        footL: new THREE.Vector3(0.115, footY, footZ),
        footR: new THREE.Vector3(-0.115, footY, footZ),
        elbowPoleL: new THREE.Vector3(0.42, 0.35, -0.84).normalize(),
        elbowPoleR: new THREE.Vector3(-0.42, 0.35, -0.84).normalize(),
        kneePoleL: kneePole.clone(),
        kneePoleR: kneePole.clone(),
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 28. Parallel Bar L-Sit Hold (Straight 90° Gymnastic L-Sit)
  l_sit_hold: ({ cycle01, phaseIndex, eq }) => {
    eq.dipBars.visible = true;
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.012;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 1.24 + breathe, -0.02),
        ribcage: new THREE.Vector3(0, 1.68 + breathe, -0.02),
        head: new THREE.Vector3(0, 1.88 + breathe, -0.02),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: -0.024,
        shoulderLiftR: -0.024,
        handL: new THREE.Vector3(0.3, 1.15, 0.02),
        handR: new THREE.Vector3(-0.3, 1.15, 0.02),
        handGripAxisL: _negZ,
        handGripAxisR: _zGrip,
        // Account for 5.8cm sole-to-ankle offset so legs lock 100% ruler-straight horizontal!
        footL: new THREE.Vector3(0.09, 1.24 + breathe, 0.86),
        footR: new THREE.Vector3(-0.09, 1.24 + breathe, 0.86),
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

  // 29. Cable Pallof Press (Tower on -X for 100% Unobstructed 3/4 & Side Camera View!)
  pallof_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = -Math.PI / 2;
    const press = 1 - depth;
    const pose = makeStandingBase(0.84, 0.06, 0.22);
    const hz = 0.2 + press * 0.34;
    pose.handL.set(0.04, 1.18, hz);
    pose.handR.set(-0.04, 1.18, hz);
    pose.elbowPoleL.set(0.65, -0.5, -0.55).normalize();
    pose.elbowPoleR.set(-0.65, -0.5, -0.55).normalize();
    eq.cableStack.position.y = 0.54 + press * 0.22;
    // Authentic horizontal sternum-height anti-rotation pull vector (y=1.18m pulley -> y=1.18m hands!)
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 1.18, 0.98),
      toTowerLocal(eq, new THREE.Vector3(0, 1.18, hz)),
    ]);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 30. High-to-Low Cable Woodchopper (Tower on -X for 100% Unobstructed 3/4 & Side Camera View!)
  cable_woodchopper_high_low: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = -Math.PI / 2;
    const chop = 1 - depth;
    const yaw = -0.66 + chop * 1.32;
    const pose = makeStandingBase(0.85, 0.08, 0.24);
    pose.pelvisForward = new THREE.Vector3(
      Math.sin(yaw * 0.35),
      0,
      Math.cos(yaw * 0.35),
    ).normalize();
    pose.pelvisRight = new THREE.Vector3(
      -Math.cos(yaw * 0.35),
      0,
      Math.sin(yaw * 0.35),
    ).normalize();
    pose.torsoForward.set(Math.sin(yaw), 0, Math.cos(yaw)).normalize();
    pose.torsoRight.set(-Math.cos(yaw), 0, Math.sin(yaw)).normalize();
    // Keep hands centered cleanly in front of the rotating sternum along the diagonal chop arc
    const handCenter = pose.ribcage
      .clone()
      .addScaledVector(pose.torsoForward, 0.41)
      .add(new THREE.Vector3(0, 0.2 - chop * 0.5, 0));
    pose.handL.copy(handCenter).addScaledVector(pose.torsoRight, -0.055);
    pose.handR.copy(handCenter).addScaledVector(pose.torsoRight, 0.055);
    pose.elbowPoleL
      .copy(pose.torsoRight)
      .multiplyScalar(-0.65)
      .add(new THREE.Vector3(0, -0.72, 0))
      .addScaledVector(pose.torsoForward, -0.22)
      .normalize();
    pose.elbowPoleR
      .copy(pose.torsoRight)
      .multiplyScalar(0.65)
      .add(new THREE.Vector3(0, -0.72, 0))
      .addScaledVector(pose.torsoForward, -0.22)
      .normalize();
    eq.cableStack.position.y = 0.54 + chop * 0.46;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 2.06, 0.76),
      toTowerLocal(eq, handCenter),
    ]);
    return { pose, phaseIndex, contraction01: chop, cycle01 };
  },

  // 31. Landmine Full-Contact Twist (Pivot-Anchored Wide Rainbow Sweep Outside Each Hip!)
  landmine_rotation: ({ cycle01, phaseIndex, eq }) => {
    const lm = eq.use('landmine');
    const rootZ = 0.52;
    lm.root.rotation.y = Math.PI;
    lm.root.position.set(0, 0, rootZ);
    const sweep = Math.sin(cycle01 * Math.PI * 2); // -1..+1 wide rainbow arc!
    const yaw = sweep * 0.88;
    const pose = makeStandingBase(0.86, 0.06, 0.24);
    pose.pelvisForward = new THREE.Vector3(
      Math.sin(yaw * 0.35),
      0,
      Math.cos(yaw * 0.35),
    ).normalize();
    pose.pelvisRight = new THREE.Vector3(
      -Math.cos(yaw * 0.35),
      0,
      Math.sin(yaw * 0.35),
    ).normalize();
    pose.torsoForward.set(Math.sin(yaw), 0, Math.cos(yaw)).normalize();
    pose.torsoRight.set(-Math.cos(yaw), 0, Math.sin(yaw)).normalize();
    // Aim anchored bar across rainbow arc & lock both hands cleanly onto the true spherical sleeve tip!
    const aimWorld = pose.ribcage.clone().addScaledVector(pose.torsoForward, 0.42);
    aimWorld.y = 1.48 - sweep * sweep * 0.42;
    const localAim = new THREE.Vector3(-aimWorld.x, aimWorld.y, rootZ - aimWorld.z);
    positionLandmineTo(lm, localAim);
    lm.root.updateMatrixWorld(true);
    const tipCenter = new THREE.Vector3(0, 0, 1.56).applyMatrix4(lm.bar.matrixWorld);
    pose.handL.copy(tipCenter).addScaledVector(pose.torsoRight, -0.045);
    pose.handR.copy(tipCenter).addScaledVector(pose.torsoRight, 0.045);
    pose.elbowPoleL
      .copy(pose.torsoRight)
      .multiplyScalar(-0.65)
      .add(new THREE.Vector3(0, -0.72, 0))
      .addScaledVector(pose.torsoForward, -0.22)
      .normalize();
    pose.elbowPoleR
      .copy(pose.torsoRight)
      .multiplyScalar(0.65)
      .add(new THREE.Vector3(0, -0.72, 0))
      .addScaledVector(pose.torsoForward, -0.22)
      .normalize();
    return { pose, phaseIndex, contraction01: Math.abs(sweep), cycle01 };
  },

  // 32. Single-Arm Suitcase Carry
  suitcase_carry: ({ cycle01, phaseIndex, eq }) => {
    eq.dumbbellR.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const pose = makeStandingBase(0.835 + Math.abs(Math.sin(ph)) * 0.025, 0, 0.16);
    pose.footL.set(0.16, Math.max(0, -Math.sin(ph)) * 0.13, Math.cos(ph) * 0.2);
    pose.footR.set(-0.16, Math.max(0, Math.sin(ph)) * 0.13, -Math.cos(ph) * 0.2);
    pose.handR.set(-0.28, 0.76, 0.04);
    pose.handL.set(0.3, 0.8, 0.04); // free arm braced naturally at side for counter-balance!
    pose.handPostureL = 'fist';
    syncDumbbellToGrip(pose, 'R', eq.dumbbellR, _zGrip);
    return { pose, phaseIndex, contraction01: 0.78, cycle01 };
  },

  // 33. Seated Pike Leg Lifts (gymnastics straight-leg pike compression)
  seated_pike_leg_lifts: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const lift = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.125, -0.18);
    const lean = 0.24;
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
    const legAng = 0.04 + lift * 0.42;
    const len = 0.82;
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, 0.032, 0.2),
        handR: new THREE.Vector3(-0.24, 0.032, 0.2),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: new THREE.Vector3(0, 1, 0),
        handPalmNormalR: new THREE.Vector3(0, 1, 0),
        footL: new THREE.Vector3(
          0.11,
          0.08 + Math.sin(legAng) * len,
          pelvis.z + Math.cos(legAng) * len,
        ),
        footR: new THREE.Vector3(
          -0.11,
          0.08 + Math.sin(legAng) * len,
          pelvis.z + Math.cos(legAng) * len,
        ),
        footForwardL: new THREE.Vector3(0, 0.7, 0.71).normalize(),
        footForwardR: new THREE.Vector3(0, 0.7, 0.71).normalize(),
        elbowPoleL: new THREE.Vector3(0.35, 0.2, -0.92).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, 0.2, -0.92).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
        headForward: new THREE.Vector3(0, -0.35, 0.94).normalize(),
      },
      phaseIndex,
      contraction01: lift,
      cycle01,
    };
  },

  // 34. Seated Straddle Leg Lifts (wide V straddle compression lifts)
  seated_straddle_leg_lifts: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const lift = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.125, -0.16);
    const lean = 0.28;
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
    const legAng = 0.04 + lift * 0.42;
    const spread = 0.56;
    const len = 0.82;
    const horiz = Math.cos(legAng) * len;
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.12, 0.032, 0.26),
        handR: new THREE.Vector3(-0.12, 0.032, 0.26),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: new THREE.Vector3(0, 1, 0),
        handPalmNormalR: new THREE.Vector3(0, 1, 0),
        footL: new THREE.Vector3(
          0.1 + Math.sin(spread) * horiz,
          0.08 + Math.sin(legAng) * len,
          pelvis.z + Math.cos(spread) * horiz,
        ),
        footR: new THREE.Vector3(
          -0.1 - Math.sin(spread) * horiz,
          0.08 + Math.sin(legAng) * len,
          pelvis.z + Math.cos(spread) * horiz,
        ),
        footForwardL: new THREE.Vector3(0.45, 0.65, 0.61).normalize(),
        footForwardR: new THREE.Vector3(-0.45, 0.65, 0.61).normalize(),
        elbowPoleL: new THREE.Vector3(0.35, 0.2, -0.92).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, 0.2, -0.92).normalize(),
        kneePoleL: new THREE.Vector3(0.2, 0.96, 0.2).normalize(),
        kneePoleR: new THREE.Vector3(-0.2, 0.96, 0.2).normalize(),
        headForward: new THREE.Vector3(0, -0.35, 0.94).normalize(),
      },
      phaseIndex,
      contraction01: lift,
      cycle01,
    };
  },

  // 35. Straddle V-Up (hollow body snapping into wide-straddled V with hands reaching through center)
  straddle_v_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const up = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.13, 0.02);
    const torsoAng = 0.14 + up * 0.92;
    const ribcage = new THREE.Vector3(
      0,
      pelvis.y + Math.sin(torsoAng) * 0.44,
      pelvis.z - Math.cos(torsoAng) * 0.44,
    );
    const head = new THREE.Vector3(
      0,
      pelvis.y + Math.sin(torsoAng) * 0.64,
      pelvis.z - Math.cos(torsoAng) * 0.64,
    );
    const legAng = 0.14 + up * 0.88;
    const spread = 0.1 + up * 0.52;
    const len = 0.82;
    const horiz = Math.cos(legAng) * len;
    // Sweep hands cleanly along an upward circular arc overhead instead of cutting through shoulders
    const armAng = 0.25 + up * 2.15;
    const armR = 0.48;
    const handY = ribcage.y + Math.sin(armAng) * armR;
    const handZ = ribcage.z - Math.cos(armAng) * armR;
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, Math.cos(torsoAng), Math.sin(torsoAng)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.18 - up * 0.08, handY, handZ),
        handR: new THREE.Vector3(-0.18 + up * 0.08, handY, handZ),
        handPostureL: 'neutral',
        handPostureR: 'neutral',
        footL: new THREE.Vector3(
          0.1 + Math.sin(spread) * horiz,
          0.12 + Math.sin(legAng) * len,
          pelvis.z + Math.cos(spread) * horiz,
        ),
        footR: new THREE.Vector3(
          -0.1 - Math.sin(spread) * horiz,
          0.12 + Math.sin(legAng) * len,
          pelvis.z + Math.cos(spread) * horiz,
        ),
        elbowPoleL: new THREE.Vector3(0.75, -0.35, 0.56).normalize(),
        elbowPoleR: new THREE.Vector3(-0.75, -0.35, 0.56).normalize(),
        kneePoleL: new THREE.Vector3(0.2, 0.96, -0.2).normalize(),
        kneePoleR: new THREE.Vector3(-0.2, 0.96, -0.2).normalize(),
      },
      phaseIndex,
      contraction01: up,
      cycle01,
    };
  },

  // 36. L-Sit Flutter Kicks (palms pressing hips off floor while alternating straight-leg flutters)
  l_sit_flutter_kicks: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const wave = Math.sin(cycle01 * Math.PI * 2);
    const pelvis = new THREE.Vector3(0, 0.24, -0.18);
    const ribcage = new THREE.Vector3(0, 0.68, -0.14);
    const head = new THREE.Vector3(0, 0.88, -0.12);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.08, 0.99).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: -0.03,
        shoulderLiftR: -0.03,
        handL: new THREE.Vector3(0.24, 0.032, -0.06),
        handR: new THREE.Vector3(-0.24, 0.032, -0.06),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: new THREE.Vector3(0, 1, 0),
        handPalmNormalR: new THREE.Vector3(0, 1, 0),
        footL: new THREE.Vector3(0.11, 0.3 + wave * 0.12, 0.62),
        footR: new THREE.Vector3(-0.11, 0.3 - wave * 0.12, 0.62),
        footForwardL: new THREE.Vector3(0, 0.65, 0.76).normalize(),
        footForwardR: new THREE.Vector3(0, 0.65, 0.76).normalize(),
        elbowPoleL: new THREE.Vector3(0.2, 0.1, -0.97).normalize(),
        elbowPoleR: new THREE.Vector3(-0.2, 0.1, -0.97).normalize(),
        kneePoleL: new THREE.Vector3(0, 1, 0),
        kneePoleR: new THREE.Vector3(0, 1, 0),
      },
      phaseIndex,
      contraction01: 0.86,
      cycle01,
    };
  },

  // 37. Elevated Side Plank Leg Lift (bottom foot anchored on plyoBox, top leg abducted skyward!)
  elevated_side_plank_leg_lift: ({ cycle01, phaseIndex, eq }) => {
    const box = eq.use('plyoBox');
    box.root.position.set(0, 0, -0.78);
    const lift = 0.5 - 0.5 * Math.cos(cycle01 * Math.PI * 2);
    const pelvis = new THREE.Vector3(0, 0.5, 0.02);
    const ribcage = new THREE.Vector3(0, 0.45, 0.45);
    const head = new THREE.Vector3(0, 0.44, 0.65);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(1, 0, 0),
        torsoRight: new THREE.Vector3(0, -1, 0),
        handL: new THREE.Vector3(0.02, 0.72, 0.12),
        handR: new THREE.Vector3(0.24, 0.095, 0.45),
        footR: new THREE.Vector3(0, 0.56, -0.74),
        footL: new THREE.Vector3(0, 0.74 + lift * 0.28, -0.68 + lift * 0.06),
        elbowPoleL: new THREE.Vector3(-0.1, 0.85, 0.52).normalize(),
        elbowPoleR: new THREE.Vector3(-0.62, -0.78, 0).normalize(),
        kneePoleL: new THREE.Vector3(1, 0, 0),
        kneePoleR: new THREE.Vector3(1, 0, 0),
        handPostureL: 'neutral',
        handPostureR: 'flat',
        handPalmNormalR: new THREE.Vector3(0, 1, 0),
        handForwardR: new THREE.Vector3(1, 0, 0),
      },
      phaseIndex,
      contraction01: 0.75 + lift * 0.25,
      cycle01,
    };
  },

  // 38. Weighted Diaphragmatic Breathing (supine on mat with dumbbell rising & falling on belly)
  weighted_diaphragmatic_breathing: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    eq.dumbbellL.visible = true;
    const breath = 0.5 - 0.5 * Math.cos(cycle01 * Math.PI * 2);
    const pelvis = new THREE.Vector3(0, 0.125, 0.06);
    const spineMid = new THREE.Vector3(0, 0.13 + breath * 0.028, -0.15);
    const ribcage = new THREE.Vector3(0, 0.135 + breath * 0.014, -0.36);
    const head = new THREE.Vector3(0, 0.155, -0.56);
    eq.dumbbellL.position.set(0, 0.31 + breath * 0.032, -0.14);
    eq.dumbbellL.rotation.set(0, 0, 0);
    return {
      pose: {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.32, 0.055, -0.02),
        handR: new THREE.Vector3(-0.32, 0.055, -0.02),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: new THREE.Vector3(0, 1, 0),
        handPalmNormalR: new THREE.Vector3(0, 1, 0),
        footL: new THREE.Vector3(0.16, 0.055, 0.86),
        footR: new THREE.Vector3(-0.16, 0.055, 0.86),
        footForwardL: new THREE.Vector3(0.15, 0.9, 0.4).normalize(),
        footForwardR: new THREE.Vector3(-0.15, 0.9, 0.4).normalize(),
        elbowPoleL: new THREE.Vector3(0.85, 0.1, -0.5).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.1, -0.5).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.98, 0.15).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.98, 0.15).normalize(),
      },
      phaseIndex,
      contraction01: breath,
      cycle01,
    };
  },
};
