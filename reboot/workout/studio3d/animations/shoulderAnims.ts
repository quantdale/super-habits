import * as THREE from 'three';
import {
  alignHandToObjectAxis,
  alignHandsToDumbbells,
  applyThumbGrip,
  easeInOut,
  makeSeatedBase,
  makeStandingBase,
  positionBarBetween,
  positionCableRope,
  positionCableStrands,
  positionCrossoverCables,
  positionKettlebellAtHand,
  positionLandmineTo,
  positionSeatedMachineArms,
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
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, -0.25, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, 0.25, 0);
    alignHandsToDumbbells(pose, eq.dumbbellL, eq.dumbbellR, _negX, _xGrip);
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
    const ang = 0.14 + lift * 1.34;
    const reach = 0.47;
    pose.handL.set(0.2 + Math.sin(ang) * reach, 1.3 - Math.cos(ang) * reach, 0.08 + lift * 0.12);
    pose.handR.set(-0.2 - Math.sin(ang) * reach, 1.3 - Math.cos(ang) * reach, 0.08 + lift * 0.12);
    pose.elbowPoleL.set(0.2, 0.25, -0.94).normalize();
    pose.elbowPoleR.set(-0.2, 0.25, -0.94).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    alignHandsToDumbbells(pose, eq.dumbbellL, eq.dumbbellR, _zGrip, _zGrip);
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
    const hz = 0.46 - pull * 0.3;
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
    eq.barbell.visible = true;
    const press = 1 - depth;
    const pose = makeSeatedBase(0.53, 0.14, -0.4, 0.58, 0.22);
    pose.shoulderLiftL = press * 0.038;
    pose.shoulderLiftR = press * 0.038;
    const hy = 1.04 + press * 0.42;
    const hz = 0.16 - press * 0.16;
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
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const press = 1 - depth;
    const pose = makeSeatedBase(0.53, 0.14, -0.4, 0.58, 0.22);
    pose.shoulderLiftL = press * 0.038;
    pose.shoulderLiftR = press * 0.038;
    const hx = 0.3 - press * 0.1;
    const hy = 1.04 + press * 0.43;
    const hz = 0.14 - press * 0.14;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL.set(0.55, -0.7, 0.45).normalize();
    pose.elbowPoleR.set(-0.55, -0.7, 0.45).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, -0.25, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, 0.25, 0);
    alignHandsToDumbbells(pose, eq.dumbbellL, eq.dumbbellR, _negX, _xGrip);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 7. Arnold Press (180° Rotational Press from Palms-In Front Rack to Overhead!)
  arnold_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.inclineBench.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const press = 1 - depth;
    // Seated flush against incline backrest (lean -0.40 rad)
    const pose = makeSeatedBase(0.53, 0.14, -0.4, 0.58, 0.22);
    pose.shoulderLiftL = press * 0.038;
    pose.shoulderLiftR = press * 0.038;
    // Start close in front of face (with inner plate clearance) -> open wide -> converge overhead!
    const arcX = 0.175 + Math.sin(press * Math.PI) * 0.16 + press * 0.035;
    const hy = 1.04 + press * 0.43;
    const hz = 0.2 - press * 0.2;
    pose.handL.set(arcX, hy, hz);
    pose.handR.set(-arcX, hy, hz);
    pose.elbowPoleL.set(0.25 + press * 0.5, -0.7, 0.65 - press * 0.35).normalize();
    pose.elbowPoleR.set(-0.25 - press * 0.5, -0.7, 0.65 - press * 0.35).normalize();
    // Synchronized 180° supinated->neutral->pronated rotation of BOTH dumbbells and hands!
    const theta = press * Math.PI;
    const thumbL = new THREE.Vector3(Math.cos(theta), 0, -Math.sin(theta));
    const thumbR = new THREE.Vector3(-Math.cos(theta), 0, -Math.sin(theta));
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, theta, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, -theta, 0);
    applyThumbGrip(pose, thumbL, thumbR);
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
    const barZ = 0.15 - press * 0.11;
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
        footL: new THREE.Vector3(0.36, 0.04, 0.66),
        footR: new THREE.Vector3(-0.36, 0.04, 0.66),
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

  // 10. Machine Shoulder Press (hinged overhead-pivot lever struts!)
  machine_shoulder_press: ({ depth, phaseIndex, cycle01, eq }) => {
    const mach = eq.use('seatedMachine');
    mach.backPad.visible = true;
    mach.chestPad.visible = false;
    const press = 1 - depth;
    const pose = makeSeatedBase(0.55, 0.03, -0.09, 0.48, 0.2);
    pose.shoulderLiftL = press * 0.035;
    pose.shoulderLiftR = press * 0.035;
    const hx = 0.34 - press * 0.12;
    const hy = 1.1 + press * 0.4;
    const hz = 0.13 - press * 0.05;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    pose.elbowPoleL.set(0.65, -0.7, 0.25).normalize();
    pose.elbowPoleR.set(-0.65, -0.7, 0.25).normalize();
    positionSeatedMachineArms(mach, pose.handL, pose.handR);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 11. Half-Kneeling Landmine Press
  half_kneeling_landmine_press: ({ depth, phaseIndex, cycle01, eq }) => {
    const lm = eq.use('landmine');
    const rootX = -0.12;
    const rootZ = 0.64;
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
    const handR = new THREE.Vector3(-0.22 + press * 0.06, 1.02 + press * 0.31, 0.16 + press * 0.18);
    // Grip sits at end of knurled tip sleeve so bumper plate stays cleanly in front of shoulder & arm
    const localTip = new THREE.Vector3(rootX - handR.x, handR.y, rootZ - (handR.z + 0.03));
    positionLandmineTo(lm, localTip);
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
        footR: new THREE.Vector3(-0.14, 0.125, -0.45),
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

  // 12. Single-Arm Kettlebell Overhead Press
  kettlebell_overhead_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.kettlebell.visible = true;
    const press = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.18);
    pose.shoulderLiftR = press * 0.038;
    pose.handR.set(
      -0.23 - Math.sin(press * Math.PI) * 0.08,
      1.33 + press * 0.49,
      0.26 - press * 0.22,
    );
    pose.handL.set(0.34, 1.0, 0.06);
    pose.handPostureL = 'fist';
    pose.elbowPoleR.set(-0.22 - press * 0.35, -0.86 + press * 0.2, 0.45 - press * 0.28).normalize();
    // Orient kettlebell handle inside fist with cannonball resting outside/behind forearm clear of upperArmR
    const handleUp = new THREE.Vector3(
      0.86 - press * 0.36,
      0.34 + press * 0.38,
      0.38 - press * 0.08,
    ).normalize();
    positionKettlebellAtHand(eq.kettlebell, pose.handR, handleUp, new THREE.Vector3(0, 0, 1));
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
    pose.handL.set(0.32, 0.98, 0.08);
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

  // 14. Pike Push-Up (True Inverted-V Pike with High Hips, Rigid 0.44m Torso & Straight Legs!)
  pike_push_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const footFwd = new THREE.Vector3(0, -0.55, 0.835).normalize();
    const footY = 0.024 + 0.55 * 0.168;
    const pelvis = new THREE.Vector3(0, 0.86 - depth * 0.13, -0.14 + depth * 0.08);
    const pitch = 0.78 + depth * 0.22; // downward torso angle from horizontal (+Z, -Y)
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
        handL: new THREE.Vector3(0.25, 0.032, 0.26),
        handR: new THREE.Vector3(-0.25, 0.032, 0.26),
        footL: new THREE.Vector3(0.16, footY, -0.58),
        footR: new THREE.Vector3(-0.16, footY, -0.58),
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

  // 15. Wall Handstand Push-Up (Straight-Leg Tight-Hollow Inverted Press Against Studio Wall!)
  handstand_push_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.use('studioWall');
    eq.floorMat.visible = true;
    const drop = depth * 0.215;
    const press = 1 - depth;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.995 - drop, -0.24),
        ribcage: new THREE.Vector3(0, 0.555 - drop, -0.19),
        head: new THREE.Vector3(0, 0.365 - drop, -0.17),
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(1, 0, 0), // inverted facing +Z -> right arm is at +X!
        handL: new THREE.Vector3(-0.25, 0.032, -0.15),
        handR: new THREE.Vector3(0.25, 0.032, -0.15),
        shoulderLiftL: press * 0.035,
        shoulderLiftR: press * 0.035,
        // Locked straight hollow-body legs resting cleanly against studio wall (z = -0.34)!
        footL: new THREE.Vector3(-0.1, 1.845 - drop, -0.34),
        footR: new THREE.Vector3(0.1, 1.845 - drop, -0.34),
        elbowPoleL: new THREE.Vector3(-0.6, 0.3, -0.7).normalize(),
        elbowPoleR: new THREE.Vector3(0.6, 0.3, -0.7).normalize(),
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

  // 16. Behind-the-Back Cable Lateral Raise (Cable passes cleanly BEHIND hips/glutes!)
  cable_lateral_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = Math.PI / 2;
    eq.cableTower.position.set(0, 0, -0.2);
    const lift = 1 - depth;
    const pose = makeStandingBase(0.88, 0.03, 0.16);
    const zShift = 0.04;
    pose.pelvis.z += zShift;
    pose.ribcage.z += zShift;
    pose.head.z += zShift;
    pose.footL.z += zShift;
    pose.footR.z += zShift;
    pose.shoulderLiftR = lift * 0.02;
    const ang = 0.08 + lift * 1.4;
    const reach = 0.47;
    pose.handR.set(
      -0.21 - Math.sin(ang) * reach,
      1.31 - Math.cos(ang) * reach,
      -0.12 + lift * 0.14,
    );
    pose.handL.set(0.26, 0.88, 0.06);
    pose.handPostureL = 'neutral';
    pose.elbowPoleR.set(-0.2, 0.3, -0.93).normalize();
    eq.cableStack.position.y = 0.54 + lift * 0.34;
    positionCableStrands(eq.cableStrands, [
      new THREE.Vector3(0, 0.2, 0.98),
      toTowerLocal(eq, pose.handR),
    ]);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 17. Leaning Single-Arm Lateral Raise (Holding Rack Upright at ~22° Angle!)
  leaning_db_lateral_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    const rack = eq.use('smithRack');
    rack.bar.visible = false;
    eq.dumbbellR.visible = true;
    const lift = 1 - depth;
    // Lean ~22° away from left upright (+0.66, z=-0.06) while gripping it cleanly
    const pelvis = new THREE.Vector3(0.28, 0.81, -0.05);
    const ribcage = new THREE.Vector3(0.11, 1.22, -0.05);
    const head = new THREE.Vector3(0.04, 1.405, -0.05);
    const ang = 0.1 + lift * 1.44;
    const reach = 0.5;
    const handR = new THREE.Vector3(
      -0.08 - Math.sin(ang) * reach,
      1.12 - Math.cos(ang) * reach,
      0.03,
    );
    eq.dumbbellR.position.copy(handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-0.924, -0.383, 0).normalize(),
        handL: new THREE.Vector3(0.64, 1.22, -0.06),
        handR,
        handGripAxisL: _negY,
        handGripAxisR: _zGrip,
        shoulderLiftR: lift * 0.02,
        footL: new THREE.Vector3(0.52, 0, -0.04),
        footR: new THREE.Vector3(0.4, 0, -0.04),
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
    pose.shoulderLiftL = lift * 0.02;
    pose.shoulderLiftR = lift * 0.02;
    const ang = 0.15 + lift * 1.34;
    const reach = 0.47;
    pose.handL.set(0.2 + Math.sin(ang) * reach, 0.94 - Math.cos(ang) * reach, 0.18 + lift * 0.11);
    pose.handR.set(-0.2 - Math.sin(ang) * reach, 0.94 - Math.cos(ang) * reach, 0.18 + lift * 0.11);
    pose.elbowPoleL.set(0.2, 0.35, -0.9).normalize();
    pose.elbowPoleR.set(-0.2, 0.35, -0.9).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    alignHandsToDumbbells(pose, eq.dumbbellL, eq.dumbbellR, _zGrip, _zGrip);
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
    // Continuous neutral-to-overhead Lu Raise grip (thumbs forward -> upward -> inward-back; zero flip!)
    const luThumb = new THREE.Vector3(0, Math.sin(ang * 0.45), Math.cos(ang * 0.45)).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.quaternion.setFromUnitVectors(_xGrip, luThumb);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.quaternion.setFromUnitVectors(_xGrip, luThumb);
    applyThumbGrip(pose, luThumb, luThumb);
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
    pose.shoulderLiftL = lLift * 0.02;
    pose.shoulderLiftR = rLift * 0.02;
    const reach = 0.48;
    const aL = 0.28 + lLift * 1.28;
    const aR = 0.28 + rLift * 1.28;
    pose.handL.set(0.21, 1.29 - Math.cos(aL) * reach, 0.04 + Math.sin(aL) * reach);
    pose.handR.set(-0.21, 1.29 - Math.cos(aR) * reach, 0.04 + Math.sin(aR) * reach);
    pose.elbowPoleL.set(0.2, -0.4, -0.88).normalize();
    pose.elbowPoleR.set(-0.2, -0.4, -0.88).normalize();
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, 0, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, 0, 0);
    alignHandsToDumbbells(pose, eq.dumbbellL, eq.dumbbellR, _negX, _xGrip);
    return { pose, phaseIndex, contraction01: Math.abs(wave), cycle01 };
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
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, Math.PI / 2, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
    alignHandsToDumbbells(pose, eq.dumbbellL, eq.dumbbellR, _zGrip, _zGrip);
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 24. Reverse Pec Deck Fly (Facing Pad, Sweeping Arms Backward!)
  reverse_pec_deck: ({ depth, phaseIndex, cycle01, eq }) => {
    const pd = eq.use('pecDeck');
    const pull = 1 - depth;
    // Athlete sits facing -Z (chest pressed gently to backPad front z=+0.039)
    const sweep = 0.14 + pull * 1.3;
    pd.armL.rotation.y = Math.PI - sweep;
    pd.armR.rotation.y = -Math.PI + sweep;
    const r = 0.44;
    const handR = new THREE.Vector3(0.26 + Math.sin(sweep) * r, 0.99, -0.02 - Math.cos(sweep) * r);
    const handL = new THREE.Vector3(-0.26 - Math.sin(sweep) * r, 0.99, -0.02 - Math.cos(sweep) * r);
    const protract = 0.045 - pull * pull * 0.075;
    return {
      pose: {
        pelvis: new THREE.Vector3(0, 0.55, 0.165),
        ribcage: new THREE.Vector3(0, 0.99, 0.09),
        head: new THREE.Vector3(0, 1.19, 0.07),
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

  // 25. Cross-Cable Rear Delt Fly
  cable_rear_delt_fly: ({ depth, phaseIndex, cycle01, eq }) => {
    const cross = eq.use('cableCrossover');
    const pull = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.18);
    // Stand cleanly between columns (z=-0.22) so crossed cables stay in front of chest at peak
    const zBase = -0.22;
    pose.pelvis.z = zBase;
    pose.ribcage.z = zBase;
    pose.head.z = zBase;
    pose.footL.z = zBase + 0.02;
    pose.footR.z = zBase + 0.02;
    pose.shoulderProtractL = 0.02 - pull * 0.05;
    pose.shoulderProtractR = 0.02 - pull * 0.05;
    // Smooth spherical sweep from crossed-in-front (staggered L/R so forearms never collide) to wide rear-delt squeeze
    const theta = -0.45 + pull * 1.65;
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
    // Crossed routing: left pulley connects to right hand & vice versa!
    positionCrossoverCables(cross, 1.38, pose.handR, pose.handL);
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

  // 27. Dumbbell Cuban Press (3-Phase Upright Row -> External Rotation -> Overhead Press!)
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
    if (t < 0.2) {
      // Phase 0: Upright row to scarecrow-down position
      const p = easeInOut(t / 0.2);
      hx = THREE.MathUtils.lerp(0.26, 0.42, p);
      hy = THREE.MathUtils.lerp(0.9, 1.06, p);
      hz = 0.15;
      lift = p * 0.015;
      phaseIndex = 0;
      contr = p * 0.35;
    } else if (t < 0.44) {
      // Phase 1: Smooth external rotation around 90° scarecrow elbows
      const p = (t - 0.2) / 0.24;
      const ang = -1.45 + p * 2.9;
      hx = 0.42;
      hy = 1.3 + Math.sin(ang) * 0.24;
      hz = 0.12 + Math.cos(ang) * 0.24;
      lift = 0.015 + p * 0.01;
      phaseIndex = 1;
      contr = 0.35 + p * 0.35;
    } else if (t < 0.64) {
      // Phase 2: Overhead press to lockout
      const p = (t - 0.44) / 0.2;
      hx = THREE.MathUtils.lerp(0.42, 0.24, p);
      hy = THREE.MathUtils.lerp(1.54, 1.78, p);
      hz = THREE.MathUtils.lerp(0.15, 0.08, p);
      lift = 0.025 + p * 0.013;
      pressBlend = p;
      phaseIndex = 2;
      contr = 0.7 + p * 0.3;
    } else if (t < 0.82) {
      // Phase 3a: Controlled lower back to scarecrow-up (linear blend avoids sharp mid-frame acceleration)
      const p = (t - 0.64) / 0.18;
      hx = THREE.MathUtils.lerp(0.24, 0.42, p);
      hy = THREE.MathUtils.lerp(1.78, 1.54, p);
      hz = THREE.MathUtils.lerp(0.08, 0.15, p);
      lift = 0.038 - p * 0.018;
      pressBlend = 1 - p;
      phaseIndex = 3;
      contr = 1 - p * 0.35;
    } else {
      // Phase 3b: Smooth internal rotation & descent back to start (zero wrist pop!)
      const p = (t - 0.82) / 0.18;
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
    eq.dumbbellL.position.copy(pose.handL);
    eq.dumbbellL.rotation.set(0, 0, 0);
    eq.dumbbellR.position.copy(pose.handR);
    eq.dumbbellR.rotation.set(0, 0, 0);
    alignHandsToDumbbells(pose, eq.dumbbellL, eq.dumbbellR, _negX, _xGrip);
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
    // Thumbs-up Y-raise: shaft transitions smoothly from forward-down (-Z) to upright (+Y) perpendicular to arm!
    const yThumb = new THREE.Vector3(0, lift * 0.88, -1 + lift * 0.52).normalize();
    eq.dumbbellL.position.copy(handL);
    eq.dumbbellL.quaternion.setFromUnitVectors(_xGrip, yThumb);
    eq.dumbbellR.position.copy(handR);
    eq.dumbbellR.quaternion.setFromUnitVectors(_xGrip, yThumb);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.814, -0.581).normalize(),
        torsoRight: new THREE.Vector3(1, 0, 0),
        handL,
        handR,
        handGripAxisL: yThumb.clone().negate(),
        handGripAxisR: yThumb.clone(),
        shoulderLiftL: lift * 0.03,
        shoulderLiftR: lift * 0.03,
        footL: new THREE.Vector3(-0.26, 0, 0.62),
        footR: new THREE.Vector3(0.26, 0, 0.62),
        elbowPoleL: new THREE.Vector3(-0.4, -0.4, 0.8).normalize(),
        elbowPoleR: new THREE.Vector3(0.4, -0.4, 0.8).normalize(),
        kneePoleL: new THREE.Vector3(-0.55, -0.25, -0.8).normalize(),
        kneePoleR: new THREE.Vector3(0.55, -0.25, -0.8).normalize(),
        headForward: new THREE.Vector3(0, -0.55, -0.83).normalize(),
      },
      phaseIndex,
      contraction01: lift,
      cycle01,
    };
  },
};
