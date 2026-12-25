import * as THREE from 'three';
import {
  alignHandToObjectAxis,
  easeInOut,
  makeSeatedBase,
  makeStandingBase,
  positionBarBetween,
  positionCableDHandle,
  positionCableRope,
  positionCableStrands,
  positionCrossoverCables,
  positionKettlebellAtHand,
  positionKettlebellRackOrOverhead,
  positionLandmineTo,
  positionSeatedMachineArms,
  swingPhase,
  syncDualDumbbellsToGrip,
  syncDumbbellToGrip,
  toTowerLocal,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';

const _xGrip = new THREE.Vector3(1, 0, 0);
const _negX = new THREE.Vector3(-1, 0, 0);
const _yGrip = new THREE.Vector3(0, 1, 0);
const _negY = new THREE.Vector3(0, -1, 0);
const _zGrip = new THREE.Vector3(0, 0, 1);

export const SHOULDER_ANIMS: Record<string, ExerciseEvaluator> = {
  // 1. Standing Overhead Barbell Press
  overhead_barbell_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pose = makeStandingBase(0.88, 0, 0.17);
    const press = 1 - depth;
    pose.shoulderLiftL = press * 0.038;
    pose.shoulderLiftR = press * 0.038;
    pose.handL.set(0.3, 1.38 + press * 0.45, 0.15 - press * 0.11);
    pose.handR.set(-0.3, 1.38 + press * 0.45, 0.15 - press * 0.11);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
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
    pose.shoulderLiftL = press * 0.038;
    pose.shoulderLiftR = press * 0.038;
    const hx = 0.28 - press * 0.08;
    const hy = 1.38 + press * 0.45;
    const hz = 0.14 - press * 0.1;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL.set(0.42, -0.72, 0.55).normalize();
    pose.elbowPoleR.set(-0.42, -0.72, 0.55).normalize();
    const dbThumbL = new THREE.Vector3(-0.97, 0, -0.24).normalize();
    const dbThumbR = new THREE.Vector3(0.97, 0, -0.24).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, dbThumbL, dbThumbR);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 3. Standing Dumbbell Lateral Raise (soft-elbow scapular-plane ~15° forward arc!)
  lateral_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeStandingBase(0.88, 0.04, 0.16);
    const lift = 1 - depth;
    pose.shoulderLiftL = lift * 0.02;
    pose.shoulderLiftR = lift * 0.02;
    const ang = 0.08 + lift * 1.48;
    const reach = 0.48;
    pose.handL.set(0.2 + Math.sin(ang) * reach, 1.3 - Math.cos(ang) * reach, 0.08 + lift * 0.12);
    pose.handR.set(-0.2 - Math.sin(ang) * reach, 1.3 - Math.cos(ang) * reach, 0.08 + lift * 0.12);
    pose.elbowPoleL.set(0.2, 0.25, -0.94).normalize();
    pose.elbowPoleR.set(-0.2, 0.25, -0.94).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _zGrip, _zGrip);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 4. Cable Face Pull
  face_pull: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    const pose = makeStandingBase(0.86, -0.06, 0.18);
    pose.footR.z = -0.16;
    const pull = 1 - depth;
    pose.shoulderProtractL = 0.03 - pull * 0.06;
    pose.shoulderProtractR = 0.03 - pull * 0.06;
    const hz = 0.53 - pull * 0.37;
    const hx = 0.12 + pull * 0.24;
    const hy = 1.36 + pull * 0.1;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL.set(0.85, 0.14, -0.5).normalize();
    pose.elbowPoleR.set(-0.85, 0.14, -0.5).normalize();
    pose.headForward = new THREE.Vector3(0, 0.04, 1).normalize();
    const swivel = new THREE.Vector3(0, 1.42 + pull * 0.02, hz + 0.14 + (1 - pull) * 0.06);
    positionCableRope(eq, swivel, pose.handL, pose.handR);
    eq.cableStack.position.y = 0.54 + pull * 0.38;
    positionCableStrands(eq.cableStrands, [new THREE.Vector3(0, 1.46, 0.98), swivel]);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 5. Seated Barbell Overhead Press
  seated_barbell_overhead_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.setInclineBenchAngle('upright');
    eq.barbell.visible = true;
    const press = 1 - depth;
    const pose = makeSeatedBase(0.53, 0.12, -0.26, 0.56, 0.22);
    pose.shoulderLiftL = press * 0.038;
    pose.shoulderLiftR = press * 0.038;
    const hy = 1.06 + press * 0.42;
    const hz = 0.18 - press * 0.15;
    pose.handL.set(0.3, hy, hz);
    pose.handR.set(-0.3, hy, hz);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    pose.elbowPoleL.set(0.45, -0.7, 0.55).normalize();
    pose.elbowPoleR.set(-0.45, -0.7, 0.55).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 6. Seated Dumbbell Shoulder Press
  seated_dumbbell_shoulder_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.setInclineBenchAngle('upright');
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const press = 1 - depth;
    const pose = makeSeatedBase(0.53, 0.12, -0.26, 0.56, 0.22);
    pose.shoulderLiftL = press * 0.038;
    pose.shoulderLiftR = press * 0.038;
    const hx = 0.31 - press * 0.11;
    const hy = 1.04 + press * 0.47;
    const hz = 0.16 - press * 0.13;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL.set(0.55, -0.7, 0.45).normalize();
    pose.elbowPoleR.set(-0.55, -0.7, 0.45).normalize();
    syncDualDumbbellsToGrip(
      pose,
      eq.dumbbellL,
      eq.dumbbellR,
      new THREE.Vector3(-0.97, 0, -0.24).normalize(),
      new THREE.Vector3(0.97, 0, -0.24).normalize(),
    );
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 7. Arnold Press (180° Rotational Press from Palms-In Front Rack to Overhead!)
  arnold_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.setInclineBenchAngle('upright');
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const press = 1 - depth;
    // Seated flush against ~75° upright shoulder-press backrest (lean -0.26 rad)
    const pose = makeSeatedBase(0.53, 0.12, -0.26, 0.56, 0.22);
    pose.shoulderLiftL = press * 0.038;
    pose.shoulderLiftR = press * 0.038;
    // Start close in front of face (with inner plate clearance) -> open wide -> converge overhead!
    const arcX = 0.175 + Math.sin(press * Math.PI) * 0.16 + press * 0.035;
    const hy = 1.06 + press * 0.43;
    const hz = 0.22 - press * 0.19;
    pose.handL.set(arcX, hy, hz);
    pose.handR.set(-arcX, hy, hz);
    pose.elbowPoleL.set(0.25 + press * 0.5, -0.7, 0.65 - press * 0.35).normalize();
    pose.elbowPoleR.set(-0.25 - press * 0.5, -0.7, 0.65 - press * 0.35).normalize();
    // Synchronized 180° supinated->neutral->pronated rotation of BOTH dumbbells and hands!
    const theta = press * Math.PI;
    const thumbL = new THREE.Vector3(Math.cos(theta), 0, -Math.sin(theta));
    const thumbR = new THREE.Vector3(-Math.cos(theta), 0, -Math.sin(theta));
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, thumbL, thumbR);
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
    pose.shoulderLiftL = press * 0.038;
    pose.shoulderLiftR = press * 0.038;
    const barY = pose.ribcage.y + 0.06 + press * 0.45;
    // Straight up past the face, then back over the head once the bar clears it.
    const barZ = 0.17 - easeInOut((press - 0.6) / 0.4) * 0.13;
    pose.handL.set(0.3, barY, barZ);
    pose.handR.set(-0.3, barY, barZ);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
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
    const barY = 0.62 + press * 0.45;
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
        handGripAxisL: _xGrip,
        handGripAxisR: _xGrip,
        shoulderLiftL: press * 0.038,
        shoulderLiftR: press * 0.038,
        footL: new THREE.Vector3(0.32, 0.04, 0.62),
        footR: new THREE.Vector3(-0.32, 0.04, 0.62),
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

  // 10. Machine Shoulder Press (flush backrest + wide outer shoulder-clearing lever struts!)
  machine_shoulder_press: ({ depth, phaseIndex, cycle01, eq }) => {
    const mach = eq.use('seatedMachine');
    mach.backPad.visible = true;
    mach.chestPad.visible = false;
    const press = 1 - depth;
    const pose = makeSeatedBase(0.55, -0.015, -0.09, 0.44, 0.2);
    pose.shoulderLiftL = press * 0.035;
    pose.shoulderLiftR = press * 0.035;
    const hx = 0.35 - press * 0.12;
    const hy = 1.1 + press * 0.4;
    const hz = 0.09 - press * 0.05;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    pose.elbowPoleL.set(0.65, -0.7, 0.25).normalize();
    pose.elbowPoleR.set(-0.65, -0.7, 0.25).normalize();
    positionSeatedMachineArms(mach, pose.handL, pose.handR, 'shoulder_press');
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 11. Half-Kneeling Landmine Press (Pivot-anchored floor swivel + locked sleeve-tip grip!)
  half_kneeling_landmine_press: ({ depth, phaseIndex, cycle01, eq }) => {
    const lm = eq.use('landmine');
    const rootX = -0.14;
    const rootZ = 0.62;
    lm.root.rotation.y = Math.PI;
    lm.root.position.set(rootX, 0, rootZ);
    eq.floorMat.visible = true;
    const press = 1 - depth;
    // Subtle athletic forward lean into the angled landmine arc at lockout
    const leanRad = press * 0.14;
    const pelvis = new THREE.Vector3(0, 0.48, -0.06);
    const ribcage = new THREE.Vector3(
      0,
      0.48 + 0.44 * Math.cos(leanRad),
      -0.06 + 0.44 * Math.sin(leanRad),
    );
    const head = new THREE.Vector3(
      0,
      0.48 + 0.64 * Math.cos(leanRad),
      -0.06 + 0.64 * Math.sin(leanRad),
    );
    const aimWorld = new THREE.Vector3(
      -0.22 + press * 0.06,
      0.98 + press * 0.4,
      0.14 + press * 0.2,
    );
    const localAim = new THREE.Vector3(rootX - aimWorld.x, aimWorld.y, rootZ - aimWorld.z);
    positionLandmineTo(lm, localAim);
    lm.root.updateMatrixWorld(true);
    // Lock right hand directly onto protruding tip sleeve (z=1.57) clear of bumper plate!
    const handR = new THREE.Vector3(0, 0, 1.57).applyMatrix4(lm.bar.matrixWorld);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(leanRad), Math.cos(leanRad)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.26, 0.62, 0.18),
        handR,
        handPostureL: 'neutral',
        shoulderLiftR: press * 0.035,
        shoulderProtractR: press * 0.025,
        footL: new THREE.Vector3(0.18, 0.024, 0.36),
        // Rear toes tucked athletically onto mat so shin-ankle alignment is natural & above floor
        footR: new THREE.Vector3(-0.14, 0.15, -0.45),
        footForwardR: new THREE.Vector3(0, -0.82, 0.57).normalize(),
        elbowPoleL: new THREE.Vector3(0.3, -0.5, -0.8).normalize(),
        elbowPoleR: new THREE.Vector3(-0.32, -0.88, 0.34).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.35, 0.93).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.9, 0.42).normalize(),
      },
      phaseIndex,
      contraction01: press,
      cycle01,
    };
  },

  // 12. Single-Arm Kettlebell Overhead Press (Authentic StrongFirst rack & overhead dorsal-wrist rest!)
  kettlebell_overhead_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.kettlebell.visible = true;
    const press = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.18);
    pose.shoulderLiftR = press * 0.038;
    pose.handR.set(
      -0.23 - Math.sin(press * Math.PI) * 0.07,
      1.33 + press * 0.48,
      0.24 - press * 0.2,
    );
    pose.handL.set(0.32, 0.8, 0.04);
    pose.handPostureL = 'fist';
    pose.elbowPoleR.set(-0.22 - press * 0.35, -0.86 + press * 0.2, 0.45 - press * 0.28).normalize();
    const forearmAxis = new THREE.Vector3(
      -0.08 * (1 - press),
      0.96,
      0.22 * (1 - press),
    ).normalize();
    const palmFwd = new THREE.Vector3(0.45 * (1 - press), 0, 0.9 + 0.1 * press).normalize();
    positionKettlebellRackOrOverhead(
      eq.kettlebell,
      pose.handR,
      forearmAxis,
      palmFwd,
      new THREE.Vector3(-1, 0, 0),
    );
    alignHandToObjectAxis(pose, 'R', eq.kettlebell, _xGrip);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 13. Bottoms-Up Kettlebell Press (Inverted Bell Balanced Above Wrist!)
  bottoms_up_kb_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.kettlebell.visible = true;
    const press = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.18);
    pose.shoulderLiftR = press * 0.035;
    pose.handR.set(-0.24, 1.36 + press * 0.46, 0.16 - press * 0.1);
    pose.handL.set(0.31, 0.8, 0.04);
    pose.handPostureL = 'fist';
    pose.elbowPoleR.set(-0.28, -0.78, 0.55).normalize();
    // Invert handleUpDir downward so grip sits inside fist and heavy bell balances upward above wrist
    positionKettlebellAtHand(
      eq.kettlebell,
      pose.handR,
      new THREE.Vector3(0, -1, 0),
      new THREE.Vector3(0, 0, 1),
    );
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 14. Pike Push-Up (True Inverted-V Pike with High Hips, Straighter Legs & Safe Tripod Head Clearance!)
  pike_push_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const footFwd = new THREE.Vector3(0, -0.58, 0.815).normalize();
    const footY = 0.024 + 0.58 * 0.168;
    const pelvis = new THREE.Vector3(0, 0.87 - depth * 0.07, -0.15 + depth * 0.12);
    const pitch = 0.76 + depth * 0.22; // downward torso angle from horizontal (+Z, -Y)
    const ribcage = new THREE.Vector3(
      0,
      pelvis.y - Math.sin(pitch) * 0.44,
      pelvis.z + Math.cos(pitch) * 0.44,
    );
    const head = new THREE.Vector3(
      0,
      pelvis.y - Math.sin(pitch) * 0.64,
      pelvis.z + Math.cos(pitch) * 0.64,
    );
    const torsoForward = new THREE.Vector3(0, -Math.cos(pitch), -Math.sin(pitch)).normalize();
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.25, 0.032, 0.24),
        handR: new THREE.Vector3(-0.25, 0.032, 0.24),
        footL: new THREE.Vector3(0.16, footY, -0.585),
        footR: new THREE.Vector3(-0.16, footY, -0.585),
        elbowPoleL: new THREE.Vector3(0.55, 0.35, -0.75).normalize(),
        elbowPoleR: new THREE.Vector3(-0.55, 0.35, -0.75).normalize(),
        kneePoleL: new THREE.Vector3(0, 0.2, 0.98).normalize(),
        kneePoleR: new THREE.Vector3(0, 0.2, 0.98).normalize(),
        footForwardL: footFwd,
        footForwardR: footFwd.clone(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handForwardL: new THREE.Vector3(0, 0, 1),
        handForwardR: new THREE.Vector3(0, 0, 1),
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 15. Wall Handstand Push-Up (Safe crown-to-mat clearance + tripod elbow tuck + heels flush on studio wall!)
  handstand_push_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('studioWall');
    eq.floorMat.visible = true;
    const drop = depth * 0.205;
    const press = 1 - depth;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 1.015 - drop, -0.2),
        ribcage: new THREE.Vector3(0, 0.575 - drop, -0.15),
        head: new THREE.Vector3(0, 0.385 - drop, -0.13),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(1, 0, 0), // inverted facing +Z -> right arm is at +X!
        handL: new THREE.Vector3(-0.27, 0.032, -0.09),
        handR: new THREE.Vector3(0.27, 0.032, -0.09),
        shoulderLiftL: press * 0.035,
        shoulderLiftR: press * 0.035,
        footL: new THREE.Vector3(-0.1, 1.855 - drop, -0.31),
        footR: new THREE.Vector3(0.1, 1.855 - drop, -0.31),
        elbowPoleL: new THREE.Vector3(-0.56, 0.42, -0.71).normalize(),
        elbowPoleR: new THREE.Vector3(0.56, 0.42, -0.71).normalize(),
        kneePoleL: new THREE.Vector3(0, 0, 1),
        kneePoleR: new THREE.Vector3(0, 0, 1),
        footForwardL: new THREE.Vector3(0, 0.4, 0.9).normalize(),
        footForwardR: new THREE.Vector3(0, 0.4, 0.9).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handForwardL: new THREE.Vector3(0, 0, 1),
        handForwardR: new THREE.Vector3(0, 0, 1),
      },
      phaseIndex,
      contraction01: depth,
      cycle01,
    };
  },

  // 16. Behind-the-Back Cable Lateral Raise (Tower on -X for 100% unobstructed 3/4 & Side view; cable clears behind thighs!)
  cable_lateral_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = -Math.PI / 2;
    eq.cableTower.position.set(0, 0, -0.26);
    const lift = 1 - depth;
    const pose = makeStandingBase(0.88, 0.03, 0.16);
    const zShift = 0.14;
    pose.pelvis.z += zShift;
    pose.ribcage.z += zShift;
    pose.head.z += zShift;
    pose.footL.z += zShift;
    pose.footR.z += zShift;
    pose.shoulderLiftL = lift * 0.02;
    const ang = 0.08 + lift * 1.4;
    const reach = 0.47;
    pose.handL.set(0.21 + Math.sin(ang) * reach, 1.31 - Math.cos(ang) * reach, -0.06 + lift * 0.08);
    pose.handR.set(-0.26, 0.88, zShift + 0.04);
    pose.handPostureR = 'neutral';
    pose.elbowPoleL.set(0.2, 0.3, -0.93).normalize();
    eq.cableStack.position.y = 0.54 + lift * 0.34;
    positionCableDHandle(eq, new THREE.Vector3(0, 0.2, 0.98), toTowerLocal(eq, pose.handL));
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 17. Leaning Single-Arm Lateral Raise (Standing OUTSIDE Smith rack upright, leaning into 100% open space!)
  leaning_db_lateral_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    const rack = eq.use('smithRack');
    rack.bar.visible = false;
    // Shift rack to +X so its left upright stands cleanly at x=+0.50 and working arm raises into completely open space!
    rack.root.position.set(1.16, 0, 0);
    eq.dumbbellR.visible = true;
    const lift = 1 - depth;
    const pelvis = new THREE.Vector3(0.1, 0.81, -0.05);
    const ribcage = new THREE.Vector3(-0.06, 1.22, -0.05);
    const head = new THREE.Vector3(-0.13, 1.405, -0.05);
    const ang = 0.1 + lift * 1.44;
    const reach = 0.5;
    const handR = new THREE.Vector3(
      -0.25 - Math.sin(ang) * reach,
      1.12 - Math.cos(ang) * reach,
      0.03,
    );
    const pose = {
      pelvis,
      ribcage,
      head,
      torsoForward: new THREE.Vector3(0, 0, 1),
      torsoRight: new THREE.Vector3(-0.924, -0.383, 0).normalize(),
      handL: new THREE.Vector3(0.47, 1.22, -0.06),
      handR,
      handGripAxisL: _negY,
      shoulderLiftR: lift * 0.02,
      footL: new THREE.Vector3(0.32, 0, -0.04),
      footR: new THREE.Vector3(0.2, 0, -0.04),
      elbowPoleL: new THREE.Vector3(0.2, -0.5, -0.8).normalize(),
      elbowPoleR: new THREE.Vector3(-0.2, 0.35, -0.9).normalize(),
      kneePoleL: new THREE.Vector3(0, 0.1, 1),
      kneePoleR: new THREE.Vector3(0, 0.1, 1),
    };
    syncDumbbellToGrip(pose, 'R', eq.dumbbellR, _zGrip);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 18. Seated Dumbbell Lateral Raise
  seated_db_lateral_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const lift = 1 - depth;
    const pose = makeSeatedBase(0.5, 0.1, 0.05, 0.54, 0.18);
    pose.shoulderLiftL = lift * 0.02;
    pose.shoulderLiftR = lift * 0.02;
    const ang = 0.15 + lift * 1.34;
    const reach = 0.47;
    pose.handL.set(0.2 + Math.sin(ang) * reach, 0.94 - Math.cos(ang) * reach, 0.18 + lift * 0.11);
    pose.handR.set(-0.2 - Math.sin(ang) * reach, 0.94 - Math.cos(ang) * reach, 0.18 + lift * 0.11);
    pose.elbowPoleL.set(0.2, 0.35, -0.9).normalize();
    pose.elbowPoleR.set(-0.2, 0.35, -0.9).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _zGrip, _zGrip);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 19. Full-Arc Lu Raise (0° -> 180° Overhead!)
  lu_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const lift = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.17);
    pose.shoulderLiftL = lift * 0.04;
    pose.shoulderLiftR = lift * 0.04;
    const ang = 0.14 + lift * 2.75; // full 160°+ sweep up to overhead touch!
    const reach = 0.51;
    const shY = 1.29 + lift * 0.04;
    pose.handL.set(0.196 + Math.sin(ang) * reach, shY - Math.cos(ang) * reach, 0.08);
    pose.handR.set(-0.196 - Math.sin(ang) * reach, shY - Math.cos(ang) * reach, 0.08);
    pose.elbowPoleL.set(0.2, 0.25, -0.9).normalize();
    pose.elbowPoleR.set(-0.2, 0.25, -0.9).normalize();
    // Continuous forearm-perpendicular Lu Raise grip (thumbs forward -> upward -> inward-back; zero flip!)
    const luThumbL = new THREE.Vector3(
      -Math.sin(ang * 0.5) * 0.35,
      Math.sin(ang * 0.5) * 0.5,
      Math.cos(ang * 0.5),
    ).normalize();
    const luThumbR = new THREE.Vector3(
      Math.sin(ang * 0.5) * 0.35,
      Math.sin(ang * 0.5) * 0.5,
      Math.cos(ang * 0.5),
    ).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, luThumbL, luThumbR);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 20. Alternating Dumbbell Front Raise
  dumbbell_front_raise: ({ cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const wave = Math.sin(cycle01 * Math.PI * 2);
    const lLift = Math.max(0, wave);
    const rLift = Math.max(0, -wave);
    const pose = makeStandingBase(0.88, 0, 0.16);
    pose.shoulderLiftL = lLift * 0.02;
    pose.shoulderLiftR = rLift * 0.02;
    const reach = 0.48;
    const aL = 0.28 + lLift * 1.28;
    const aR = 0.28 + rLift * 1.28;
    pose.handL.set(0.21, 1.29 - Math.cos(aL) * reach, 0.04 + Math.sin(aL) * reach);
    pose.handR.set(-0.21, 1.29 - Math.cos(aR) * reach, 0.04 + Math.sin(aR) * reach);
    pose.elbowPoleL.set(0.2, -0.4, -0.88).normalize();
    pose.elbowPoleR.set(-0.2, -0.4, -0.88).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _negX, _xGrip);
    return { pose, phaseIndex: swingPhase(cycle01), contraction01: Math.abs(wave), cycle01 };
  },

  // 21. Weight Plate Front Raise
  plate_front_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    const plate = eq.use('weightPlate');
    const lift = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.17);
    pose.shoulderLiftL = lift * 0.02;
    pose.shoulderLiftR = lift * 0.02;
    const ang = 0.36 + lift * 1.14;
    const reach = 0.49;
    const hy = 1.29 - Math.cos(ang) * reach;
    const hz = 0.04 + Math.sin(ang) * reach;
    pose.handL.set(0.19, hy, hz);
    pose.handR.set(-0.19, hy, hz);
    pose.elbowPoleL.set(0.3, -0.5, -0.8).normalize();
    pose.elbowPoleR.set(-0.3, -0.5, -0.8).normalize();
    plate.root.position.set(0, hy, hz);
    // Keep plate nearly vertical in front of thighs at bottom, tilting naturally as arms raise
    plate.root.rotation.set(0.22 + lift * 0.45, 0, 0);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 22. Low-Cable Rope Front Raise
  cable_front_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = Math.PI;
    const lift = 1 - depth;
    const pose = makeStandingBase(0.86, 0, 0.22);
    // Stand straddling cable comfortably in front of tower so cable clears pelvis & thighs
    const zShift = -0.4;
    pose.pelvis.z += zShift;
    pose.ribcage.z += zShift;
    pose.head.z += zShift;
    pose.footL.z += zShift;
    pose.footR.z += zShift;
    pose.shoulderLiftL = lift * 0.02;
    pose.shoulderLiftR = lift * 0.02;
    const ang = 0.34 + lift * 1.22;
    const reach = 0.48;
    const hy = 1.26 - Math.cos(ang) * reach;
    const hz = zShift + Math.sin(ang) * reach;
    pose.handL.set(0.14, hy, hz);
    pose.handR.set(-0.14, hy, hz);
    pose.elbowPoleL.set(0.35, -0.35, -0.87).normalize();
    pose.elbowPoleR.set(-0.35, -0.35, -0.87).normalize();
    const swivelLocal = toTowerLocal(eq, new THREE.Vector3(0, hy - 0.12, hz - 0.1));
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
    pose.shoulderProtractL = 0.02 - lift * 0.045;
    pose.shoulderProtractR = 0.02 - lift * 0.045;
    const ang = 0.12 + lift * 1.4;
    const reach = 0.51;
    pose.handL.set(0.18 + Math.sin(ang) * reach, 0.94 - Math.cos(ang) * reach, 0.18);
    pose.handR.set(-0.18 - Math.sin(ang) * reach, 0.94 - Math.cos(ang) * reach, 0.18);
    pose.elbowPoleL.set(0.2, 0.55, -0.8).normalize();
    pose.elbowPoleR.set(-0.2, 0.55, -0.8).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _zGrip, _zGrip);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 24. Reverse Pec Deck Fly (Facing Pad, Sweeping Arms Backward!)
  reverse_pec_deck: ({ depth, phaseIndex, cycle01, eq }) => {
    const pd = eq.use('pecDeck');
    const pull = 1 - depth;
    // Athlete sits facing -Z (chest pressed gently to backPad front z=+0.039)
    const sweep = 0.14 + pull * 1.36;
    pd.armL.rotation.y = Math.PI - sweep;
    pd.armR.rotation.y = -Math.PI + sweep;
    const r = 0.44;
    const handR = new THREE.Vector3(0.26 + Math.sin(sweep) * r, 0.98, 0.16 - Math.cos(sweep) * r);
    const handL = new THREE.Vector3(-0.26 - Math.sin(sweep) * r, 0.98, 0.16 - Math.cos(sweep) * r);
    const protract = 0.045 - pull * pull * 0.075;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.55, 0.16),
        ribcage: new THREE.Vector3(0, 0.99, 0.11),
        head: new THREE.Vector3(0, 1.19, 0.09),
        torsoForward: new THREE.Vector3(0, 0, -1),
        torsoRight: new THREE.Vector3(1, 0, 0),
        handL,
        handR,
        handGripAxisL: _negY,
        handGripAxisR: _yGrip,
        shoulderProtractL: protract,
        shoulderProtractR: protract,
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

  // 25. Cross-Cable Rear Delt Fly (Stands back facing dual crossover towers so crossed X-cables stay unmistakably visible & Side view unobstructed!)
  cable_rear_delt_fly: ({ depth, phaseIndex, cycle01, eq }) => {
    const cross = eq.use('cableCrossover');
    cross.root.position.set(0, 0, 0.48);
    const pull = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.18);
    const zBase = -0.22;
    pose.pelvis.z = zBase;
    pose.ribcage.z = zBase;
    pose.head.z = zBase;
    pose.footL.z = zBase + 0.02;
    pose.footR.z = zBase + 0.02;
    pose.shoulderProtractL = 0.02 - pull * 0.05;
    pose.shoulderProtractR = 0.02 - pull * 0.05;
    // Smooth spherical sweep from crossed-in-front (staggered L/R so forearms never collide) to wide rear-delt squeeze
    const theta = -0.5 + pull * 1.65;
    const r = 0.51;
    const staggerY = 0.044 * (1 - pull);
    const staggerZ = 0.04 * (1 - pull);
    pose.handL.set(
      0.196 + Math.sin(theta) * r,
      1.29 + staggerY - 0.03 * pull,
      zBase + Math.cos(theta) * r,
    );
    pose.handR.set(
      -0.196 - Math.sin(theta) * r,
      1.29 - staggerY - 0.03 * pull,
      zBase + Math.cos(theta) * r - staggerZ,
    );
    // Outward elbow poles prevent any singularity/quaternion pop when hands cross midline
    pose.elbowPoleL.set(0.85, -0.25, -0.45).normalize();
    pose.elbowPoleR.set(-0.85, -0.25, -0.45).normalize();
    // Crossed routing in cableCrossover local space (shifted by -0.48 in Z): left pulley connects to right hand & vice versa!
    const handRLocal = pose.handR.clone().setZ(pose.handR.z - 0.48);
    const handLLocal = pose.handL.clone().setZ(pose.handL.z - 0.48);
    positionCrossoverCables(cross, 1.34, handRLocal, handLLocal);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 26. Wide-Grip Barbell Upright Row
  barbell_upright_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.barbell.visible = true;
    const pull = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.17);
    pose.shoulderLiftL = pull * 0.028;
    pose.shoulderLiftR = pull * 0.028;
    const barY = 0.79 + pull * 0.44;
    pose.handL.set(0.32, barY, 0.15);
    pose.handR.set(-0.32, barY, 0.15);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    pose.elbowPoleL.set(0.82, 0.56, -0.1).normalize();
    pose.elbowPoleR.set(-0.82, 0.56, -0.1).normalize();
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 27. Dumbbell Cuban Press (3-Phase Upright Row -> External Rotation -> Full Overhead Lockout!)
  cuban_press: ({ cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const t = ((cycle01 % 1) + 1) % 1;
    const pose = makeStandingBase(0.88, 0, 0.17);
    let hx = 0.26;
    let hy = 0.9;
    let hz = 0.15;
    let lift = 0;
    let pressBlend = 0;
    let phaseIndex: 0 | 1 | 2 | 3;
    let contr: number;
    if (t < 0.18) {
      const p = easeInOut(t / 0.18);
      hx = THREE.MathUtils.lerp(0.26, 0.42, p);
      hy = THREE.MathUtils.lerp(0.9, 1.06, p);
      hz = 0.15;
      lift = p * 0.015;
      phaseIndex = 0;
      contr = p * 0.35;
    } else if (t < 0.36) {
      const p = (t - 0.18) / 0.18;
      const ang = -1.45 + p * 2.9;
      hx = 0.42;
      hy = 1.3 + Math.sin(ang) * 0.24;
      hz = 0.12 + Math.cos(ang) * 0.24;
      lift = 0.015 + p * 0.01;
      phaseIndex = 1;
      contr = 0.35 + p * 0.35;
    } else if (t < 0.54) {
      const p = easeInOut((t - 0.36) / 0.18);
      hx = THREE.MathUtils.lerp(0.42, 0.24, p);
      hy = THREE.MathUtils.lerp(1.54, 1.81, p);
      hz = THREE.MathUtils.lerp(0.15, 0.07, p);
      lift = 0.025 + p * 0.018;
      pressBlend = p;
      phaseIndex = 2;
      contr = 0.7 + p * 0.3;
    } else if (t < 0.62) {
      hx = 0.24;
      hy = 1.81;
      hz = 0.07;
      lift = 0.043;
      pressBlend = 1;
      phaseIndex = 2;
      contr = 1;
    } else if (t < 0.8) {
      const p = (t - 0.62) / 0.18;
      hx = THREE.MathUtils.lerp(0.24, 0.42, p);
      hy = THREE.MathUtils.lerp(1.81, 1.54, p);
      hz = THREE.MathUtils.lerp(0.07, 0.15, p);
      lift = 0.043 - p * 0.023;
      pressBlend = 1 - p;
      phaseIndex = 3;
      contr = 1 - p * 0.35;
    } else {
      const p = (t - 0.8) / 0.2;
      const ang = 1.45 - p * 2.9;
      hx = THREE.MathUtils.lerp(0.42, 0.26, p * p);
      hy = THREE.MathUtils.lerp(1.3 + Math.sin(ang) * 0.24, 0.9, p * p);
      hz = THREE.MathUtils.lerp(0.12 + Math.cos(ang) * 0.24, 0.15, p * p);
      lift = 0.02 * (1 - p);
      phaseIndex = 3;
      contr = 0.65 * (1 - p);
    }
    pose.shoulderLiftL = lift;
    pose.shoulderLiftR = lift;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL
      .set(0.88 - pressBlend * 0.2, 0.12 - pressBlend * 0.42, -0.25 + pressBlend * 0.55)
      .normalize();
    pose.elbowPoleR
      .set(-0.88 + pressBlend * 0.2, 0.12 - pressBlend * 0.42, -0.25 + pressBlend * 0.55)
      .normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _negX, _xGrip);
    return { pose, phaseIndex, contraction01: contr, cycle01 };
  },

  // 28. Chest-Supported Incline Y-Raise
  incline_y_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const lift = 1 - depth;
    // Prone chest resting cleanly on incline backrest (rx=0.62) with wide straddled stance clear of seat
    const pelvis = new THREE.Vector3(0, 0.622, 0.094);
    const ribcage = new THREE.Vector3(0, 0.877, -0.264);
    const head = new THREE.Vector3(0, 0.99, -0.43);
    // Exact spherical arm arc around shoulders (±0.196, 0.858, -0.238) so arm reach stays ~0.50m
    const dirR = new THREE.Vector3(
      0.08 + lift * 0.42,
      -0.99 + lift * 1.43,
      -0.06 - Math.sin(lift * Math.PI) * 0.45 - lift * 0.7,
    ).normalize();
    const reach = 0.505;
    const shoulderR = new THREE.Vector3(0.196, 0.858, -0.238);
    const shoulderL = new THREE.Vector3(-0.196, 0.858, -0.238);
    const handR = shoulderR.clone().addScaledVector(dirR, reach);
    const handL = shoulderL
      .clone()
      .addScaledVector(new THREE.Vector3(-dirR.x, dirR.y, dirR.z), reach);
    const pose = {
      pelvis,
      ribcage,
      head,
      torsoForward: new THREE.Vector3(0, -0.814, -0.581).normalize(),
      torsoRight: new THREE.Vector3(1, 0, 0),
      handL,
      handR,
      shoulderLiftL: lift * 0.03,
      shoulderLiftR: lift * 0.03,
      footL: new THREE.Vector3(-0.29, 0.05, 0.72),
      footR: new THREE.Vector3(0.29, 0.05, 0.72),
      footForwardL: new THREE.Vector3(0, -0.32, -0.947).normalize(),
      footForwardR: new THREE.Vector3(0, -0.32, -0.947).normalize(),
      elbowPoleL: new THREE.Vector3(-0.4, -0.4, 0.8).normalize(),
      elbowPoleR: new THREE.Vector3(0.4, -0.4, 0.8).normalize(),
      kneePoleL: new THREE.Vector3(-0.42, -0.82, -0.38).normalize(),
      kneePoleR: new THREE.Vector3(0.42, -0.82, -0.38).normalize(),
      headForward: new THREE.Vector3(0, -0.55, -0.83).normalize(),
    };
    // Thumbs-up Y-raise synced strictly perpendicular to each forearm!
    const yThumb = new THREE.Vector3(0, lift * 0.92 + 0.08, -1 + lift * 0.72).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, yThumb, yThumb);
    return {
      pose,
      phaseIndex,
      contraction01: lift,
      cycle01,
    };
  },

  // 29. Cross-Body Dual Cable Lateral Raise (low crossed pulleys in cableCrossover)
  cross_body_cable_lateral_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    const cross = eq.use('cableCrossover');
    const lift = 1 - depth;
    const pose = makeStandingBase(0.87, 0.1, 0.17);
    pose.shoulderLiftL = lift * 0.022;
    pose.shoulderLiftR = lift * 0.022;
    const ang = -0.26 + lift * 1.62;
    const r = 0.5;
    const staggerZ = 0.04 * (1 - lift);
    pose.handL.set(0.196 + Math.sin(ang) * r, 1.28 - Math.cos(ang) * r, 0.16 + staggerZ);
    pose.handR.set(-0.196 - Math.sin(ang) * r, 1.28 - Math.cos(ang) * r, 0.16 - staggerZ);
    pose.elbowPoleL.set(0.45, -0.35, -0.82).normalize();
    pose.elbowPoleR.set(-0.45, -0.35, -0.82).normalize();
    // Left pulley crosses to Right hand, Right pulley crosses to Left hand!
    positionCrossoverCables(cross, 0.24, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 30. Chest-Supported Incline Dumbbell Lateral Raise (steep upright incline bench support)
  chest_supported_lateral_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.setInclineBenchAngle('upright');
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const lift = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.65, 0.2);
    const ribcage = new THREE.Vector3(0, 1.07, 0.09);
    const head = new THREE.Vector3(0, 1.27, 0.04);
    const ang = 0.12 + lift * 1.38;
    const reach = 0.49;
    const pose = {
      pelvis,
      ribcage,
      head,
      torsoForward: new THREE.Vector3(0, -0.24, -0.97).normalize(),
      torsoRight: new THREE.Vector3(1, 0, 0),
      shoulderLiftL: lift * 0.02,
      shoulderLiftR: lift * 0.02,
      handL: new THREE.Vector3(
        -0.22 - Math.sin(ang) * reach,
        1.05 - Math.cos(ang) * reach,
        0.02 - lift * 0.12,
      ),
      handR: new THREE.Vector3(
        0.22 + Math.sin(ang) * reach,
        1.05 - Math.cos(ang) * reach,
        0.02 - lift * 0.12,
      ),
      footL: new THREE.Vector3(-0.28, 0, 0.62),
      footR: new THREE.Vector3(0.28, 0, 0.62),
      footForwardL: new THREE.Vector3(0, 0, -1),
      footForwardR: new THREE.Vector3(0, 0, -1),
      elbowPoleL: new THREE.Vector3(-0.55, 0.1, 0.82).normalize(),
      elbowPoleR: new THREE.Vector3(0.55, 0.1, 0.82).normalize(),
      kneePoleL: new THREE.Vector3(-0.3, -0.3, -0.9).normalize(),
      kneePoleR: new THREE.Vector3(0.3, -0.3, -0.9).normalize(),
      headForward: new THREE.Vector3(0, -0.2, -0.98).normalize(),
    };
    syncDualDumbbellsToGrip(
      pose,
      eq.dumbbellL,
      eq.dumbbellR,
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(0, 0, -1),
    );
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 31. Standing Machine Lateral Raise (lever machine arms rising from sides to shoulder level)
  machine_lateral_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    const mach = eq.use('seatedMachine');
    mach.backPad.visible = true;
    mach.chestPad.visible = false;
    mach.root.position.set(0, 0.16, -0.34);
    const lift = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.17);
    pose.pelvis.z = 0.24;
    pose.ribcage.z = 0.24;
    pose.head.z = 0.24;
    pose.footL.z = 0.26;
    pose.footR.z = 0.26;
    pose.shoulderLiftL = lift * 0.02;
    pose.shoulderLiftR = lift * 0.02;
    const ang = 0.18 + lift * 1.28;
    const r = 0.48;
    pose.handL.set(0.2 + Math.sin(ang) * r, 1.3 - Math.cos(ang) * r, 0.28);
    pose.handR.set(-0.2 - Math.sin(ang) * r, 1.3 - Math.cos(ang) * r, 0.28);
    pose.handGripAxisL = _zGrip;
    pose.handGripAxisR = new THREE.Vector3(0, 0, -1);
    pose.elbowPoleL.set(0.35, -0.25, -0.9).normalize();
    pose.elbowPoleR.set(-0.35, -0.25, -0.9).normalize();
    const localL = pose.handL.clone().sub(mach.root.position);
    const localR = pose.handR.clone().sub(mach.root.position);
    positionSeatedMachineArms(mach, localL, localR, 'shoulder_press');
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 32. Bent-Over Dumbbell Rear Delt Row (high-elbow flared pull biasing posterior delts)
  bent_over_rear_delt_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pull = 1 - depth;
    const pose = makeStandingBase(0.82, 1.22, 0.19);
    pose.pelvis.z = -0.2;
    pose.ribcage.set(0, 0.97, 0.22);
    pose.head.set(0, 1.06, 0.41);
    pose.torsoForward.set(0, -0.93, 0.36).normalize();
    pose.headForward = new THREE.Vector3(0, -0.7, 0.71).normalize();
    pose.shoulderProtractL = 0.025 - pull * 0.05;
    pose.shoulderProtractR = 0.025 - pull * 0.05;
    const hy = 0.46 + pull * 0.36;
    const hx = 0.24 + pull * 0.24;
    pose.handL.set(hx, hy, 0.2);
    pose.handR.set(-hx, hy, 0.2);
    pose.elbowPoleL.set(0.86, 0.48, -0.14).normalize();
    pose.elbowPoleR.set(-0.86, 0.48, -0.14).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _negX, _xGrip);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 33. Bent-Over EZ-Bar Rear Delt Row (wide outer-grip EZ bar pulled toward upper chest)
  ez_bar_rear_delt_row: ({ depth, phaseIndex, cycle01, eq }) => {
    const ez = eq.use('ezBar');
    const pull = 1 - depth;
    const pose = makeStandingBase(0.82, 1.12, 0.19);
    pose.pelvis.z = -0.18;
    pose.ribcage.set(0, 1.02, 0.22);
    pose.head.set(0, 1.13, 0.4);
    pose.torsoForward.set(0, -0.88, 0.47).normalize();
    pose.headForward = new THREE.Vector3(0, -0.58, 0.81).normalize();
    pose.shoulderProtractL = 0.025 - pull * 0.05;
    pose.shoulderProtractR = 0.025 - pull * 0.05;
    const barY = 0.54 + pull * 0.34;
    pose.handL.set(0.4, barY, 0.22);
    pose.handR.set(-0.4, barY, 0.22);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    pose.elbowPoleL.set(0.88, 0.44, -0.18).normalize();
    pose.elbowPoleR.set(-0.88, 0.44, -0.18).normalize();
    positionBarBetween(ez.root, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 34. Dumbbell Rear Delt Skier (hinged straight-arm shoulder extension past hips!)
  dumbbell_rear_delt_skier: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const sweep = 1 - depth;
    const pose = makeStandingBase(0.84, 0.85, 0.18);
    pose.pelvis.z = -0.14;
    pose.ribcage.set(0, 1.12, 0.19);
    pose.head.set(0, 1.26, 0.34);
    pose.torsoForward.set(0, -0.72, 0.69).normalize();
    pose.headForward = new THREE.Vector3(0, -0.42, 0.91).normalize();
    const ang = -0.18 + sweep * 1.18;
    const r = 0.5;
    const hy = 1.09 - Math.cos(ang) * r;
    const hz = 0.17 - Math.sin(ang) * r;
    pose.handL.set(0.28 + sweep * 0.04, hy, hz);
    pose.handR.set(-0.28 - sweep * 0.04, hy, hz);
    pose.elbowPoleL.set(0.35, 0.45, -0.82).normalize();
    pose.elbowPoleR.set(-0.35, 0.45, -0.82).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _zGrip, _zGrip);
    return { pose, phaseIndex, contraction01: sweep, cycle01 };
  },

  // 35. Dumbbell Upright Row (wide shoulder-safe path)
  dumbbell_upright_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pull = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.17);
    pose.shoulderLiftL = pull * 0.025;
    pose.shoulderLiftR = pull * 0.025;
    const hy = 0.78 + pull * 0.42;
    const hx = 0.2 + pull * 0.13;
    pose.handL.set(hx, hy, 0.16);
    pose.handR.set(-hx, hy, 0.16);
    pose.elbowPoleL.set(0.85, 0.52, -0.1).normalize();
    pose.elbowPoleR.set(-0.85, 0.52, -0.1).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _negX, _xGrip);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 36. Kettlebell Monkey Row (dual kettlebells pulled vertically up outer thighs/ribs)
  kettlebell_monkey_row: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.kettlebell.visible = true;
    const kbR = eq.use('kettlebellR');
    const pull = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.17);
    pose.shoulderLiftL = pull * 0.028;
    pose.shoulderLiftR = pull * 0.028;
    const hy = 0.76 + pull * 0.36;
    const hx = 0.3 + pull * 0.1;
    pose.handL.set(hx, hy, 0.02);
    pose.handR.set(-hx, hy, 0.02);
    pose.elbowPoleL.set(0.84, 0.54, -0.08).normalize();
    pose.elbowPoleR.set(-0.84, 0.54, -0.08).normalize();
    const kbUp = new THREE.Vector3(0, 1, 0);
    const kbFwd = new THREE.Vector3(0, 0, 1);
    positionKettlebellAtHand(eq.kettlebell, pose.handL, kbUp, kbFwd);
    positionKettlebellAtHand(kbR.root, pose.handR, kbUp, kbFwd);
    alignHandToObjectAxis(pose, 'L', eq.kettlebell, _negX);
    alignHandToObjectAxis(pose, 'R', kbR.root, _xGrip);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 37. Dumbbell Front-to-T Raise (front raise -> open wide to T -> lower down smoothly)
  dumbbell_t_raise: ({ cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeStandingBase(0.88, 0, 0.17);
    const t = ((cycle01 % 1) + 1) % 1;
    const r = 0.49;
    let elev: number; // 0 = hanging down, 1 = horizontal shoulder height
    let azim: number; // 0 = straight ahead (+Z), 1 = wide out to sides (±X)
    let phaseIndex: 0 | 1 | 2 | 3;
    let contr: number;
    if (t < 0.28) {
      const p = easeInOut(t / 0.28);
      elev = p;
      azim = 0;
      phaseIndex = 0;
      contr = p * 0.75;
    } else if (t < 0.56) {
      const p = easeInOut((t - 0.28) / 0.28);
      elev = 1;
      azim = p;
      phaseIndex = 1;
      contr = 0.75 + p * 0.25;
    } else if (t < 0.7) {
      elev = 1;
      azim = 1;
      phaseIndex = 2;
      contr = 1;
    } else {
      const p = easeInOut((t - 0.7) / 0.3);
      elev = 1 - p;
      azim = 1 - p * 0.5;
      phaseIndex = 3;
      contr = 1 - p;
    }
    const pitch = elev * (Math.PI * 0.48);
    const yaw = azim * (Math.PI * 0.48);
    const horiz = Math.sin(pitch) * r;
    const hy = 1.3 - Math.cos(pitch) * r;
    pose.shoulderLiftL = elev * 0.02;
    pose.shoulderLiftR = elev * 0.02;
    pose.handL.set(0.21 + Math.sin(yaw) * horiz, hy, Math.cos(yaw) * horiz + 0.05);
    pose.handR.set(-0.21 - Math.sin(yaw) * horiz, hy, Math.cos(yaw) * horiz + 0.05);
    pose.elbowPoleL.set(0.45, -0.3, -0.84).normalize();
    pose.elbowPoleR.set(-0.45, -0.3, -0.84).normalize();
    const thumbL = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw)).normalize();
    const thumbR = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, thumbL, thumbR);
    return { pose, phaseIndex, contraction01: contr, cycle01 };
  },

  // 38. Dumbbell Snatch Press (high pull -> rotate to shoulder rack -> overhead press -> lower)
  dumbbell_snatch_press: ({ cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const pose = makeStandingBase(0.88, 0, 0.18);
    const t = ((cycle01 % 1) + 1) % 1;
    let hx: number;
    let hy: number;
    let hz: number;
    let lift = 0;
    let pressBlend = 0;
    let phaseIndex: 0 | 1 | 2 | 3;
    let contr: number;
    if (t < 0.25) {
      const p = easeInOut(t / 0.25);
      hx = THREE.MathUtils.lerp(0.24, 0.34, p);
      hy = THREE.MathUtils.lerp(0.82, 1.34, p);
      hz = THREE.MathUtils.lerp(0.14, 0.14, p);
      lift = p * 0.02;
      phaseIndex = 0;
      contr = p * 0.6;
    } else if (t < 0.45) {
      const p = easeInOut((t - 0.25) / 0.2);
      hx = THREE.MathUtils.lerp(0.34, 0.36, p);
      hy = THREE.MathUtils.lerp(1.34, 1.46, p);
      hz = THREE.MathUtils.lerp(0.14, 0.06, p);
      lift = 0.02;
      pressBlend = p;
      phaseIndex = 1;
      contr = 0.6 + p * 0.2;
    } else if (t < 0.72) {
      const p = easeInOut((t - 0.45) / 0.27);
      hx = THREE.MathUtils.lerp(0.36, 0.21, p);
      hy = THREE.MathUtils.lerp(1.46, 1.865, p);
      hz = THREE.MathUtils.lerp(0.06, 0, p);
      lift = 0.02 + p * 0.022;
      pressBlend = 1;
      phaseIndex = 2;
      contr = 0.8 + p * 0.2;
    } else {
      const p = easeInOut((t - 0.72) / 0.28);
      const arcOut = Math.sin(p * Math.PI);
      hx = 0.21 + p * 0.03 + arcOut * 0.17;
      hy = THREE.MathUtils.lerp(1.865, 0.82, p);
      hz = THREE.MathUtils.lerp(0, 0.14, p) + arcOut * 0.1;
      lift = 0.042 * (1 - p);
      pressBlend = 1 - p;
      phaseIndex = 3;
      contr = 1 - p;
    }
    pose.shoulderLiftL = lift;
    pose.shoulderLiftR = lift;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL
      .set(0.84 - pressBlend * 0.3, 0.28 - pressBlend * 0.56, -0.15 + pressBlend * 0.6)
      .normalize();
    pose.elbowPoleR
      .set(-0.84 + pressBlend * 0.3, 0.28 - pressBlend * 0.56, -0.15 + pressBlend * 0.6)
      .normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, _negX, _xGrip);
    return { pose, phaseIndex, contraction01: contr, cycle01 };
  },

  // 39. Alternating Dual Kettlebell Overhead Press
  alternating_kb_overhead_press: ({ cycle01, eq }) => {
    eq.kettlebell.visible = true;
    const kbR = eq.use('kettlebellR');
    const pose = makeStandingBase(0.88, 0, 0.2);
    const t = ((cycle01 % 1) + 1) % 1;
    let pL = 0;
    let pR = 0;
    let phaseIndex: 0 | 1 | 2 | 3;
    if (t < 0.22) {
      pL = easeInOut(t / 0.22);
      phaseIndex = 0;
    } else if (t < 0.3) {
      pL = 1;
      phaseIndex = 1;
    } else if (t < 0.5) {
      pL = 1 - easeInOut((t - 0.3) / 0.2);
      phaseIndex = 1;
    } else if (t < 0.72) {
      pR = easeInOut((t - 0.5) / 0.22);
      phaseIndex = 2;
    } else if (t < 0.8) {
      pR = 1;
      phaseIndex = 3;
    } else {
      pR = 1 - easeInOut((t - 0.8) / 0.2);
      phaseIndex = 3;
    }
    pose.shoulderLiftL = pL * 0.036;
    pose.shoulderLiftR = pR * 0.036;
    pose.handL.set(0.27 - pL * 0.06, 1.32 + pL * 0.54, 0.24 - pL * 0.24);
    pose.handR.set(-0.27 + pR * 0.06, 1.32 + pR * 0.54, 0.24 - pR * 0.24);
    pose.elbowPoleL.set(0.32, -0.58 + pL * 0.35, 0.74 - pL * 0.45).normalize();
    pose.elbowPoleR.set(-0.32, -0.58 + pR * 0.35, 0.74 - pR * 0.45).normalize();
    const faL = new THREE.Vector3(0, 1, -0.15 + pL * 0.15).normalize();
    const faR = new THREE.Vector3(0, 1, -0.15 + pR * 0.15).normalize();
    positionKettlebellRackOrOverhead(
      eq.kettlebell,
      pose.handL,
      faL,
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(1, 0, 0),
    );
    positionKettlebellRackOrOverhead(
      kbR.root,
      pose.handR,
      faR,
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(-1, 0, 0),
    );
    alignHandToObjectAxis(pose, 'L', eq.kettlebell, _negX);
    alignHandToObjectAxis(pose, 'R', kbR.root, _xGrip);
    return { pose, phaseIndex, contraction01: Math.max(pL, pR), cycle01 };
  },

  // 40. Half-Kneeling Cable Rope Face Pull
  half_kneeling_face_pull: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.floorMat.visible = true;
    const pull = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.5, -0.26);
    const ribcage = new THREE.Vector3(0, 0.94, -0.26);
    const head = new THREE.Vector3(0, 1.14, -0.26);
    const handY = 1.18 - pull * 0.04;
    const handZ = 0.22 - pull * 0.44;
    const spread = 0.08 + pull * 0.25;
    const handL = new THREE.Vector3(spread, handY, handZ);
    const handR = new THREE.Vector3(-spread, handY, handZ);
    const pose = {
      pelvis,
      ribcage,
      head,
      torsoForward: new THREE.Vector3(0, 0, 1),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      shoulderProtractL: 0.025 - pull * 0.055,
      shoulderProtractR: 0.025 - pull * 0.055,
      handL,
      handR,
      footL: new THREE.Vector3(0.18, 0, 0.14),
      footR: new THREE.Vector3(-0.15, 0.06, -0.68),
      footForwardR: new THREE.Vector3(0, -0.35, -0.94).normalize(),
      elbowPoleL: new THREE.Vector3(0.86, 0.34, -0.38).normalize(),
      elbowPoleR: new THREE.Vector3(-0.86, 0.34, -0.38).normalize(),
      kneePoleL: new THREE.Vector3(0.08, 0.3, 0.95).normalize(),
      kneePoleR: new THREE.Vector3(0, -1, 0.05).normalize(),
      headForward: new THREE.Vector3(0, 0.1, 0.99).normalize(),
    };
    const swivel = new THREE.Vector3(0, handY + 0.04, handZ + 0.14);
    positionCableRope(eq, swivel, handL, handR);
    eq.cableStack.position.y = 0.5 + pull * 0.36;
    positionCableStrands(eq.cableStrands, [new THREE.Vector3(0, 1.32, 0.98), swivel]);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },
};
