import * as THREE from 'three';
import { solveTwoBoneIK } from '@/reboot/workout/studio3d/rigSolver';
import { RIG_DIMS } from '@/reboot/workout/studio3d/rigTypes';
import {
  applyBarGrip,
  computeCurvedSpineMid,
  easeInOut,
  makeQuadrupedPose,
  makeStandingBase,
  positionBandBetween,
  positionCableDHandle,
  toTowerLocal,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';

export type MobilityAnimId =
  | 'worlds_greatest_stretch'
  | 'cat_cow'
  | 'thread_the_needle'
  | 'open_book_rotation'
  | 'thoracic_foam_roll'
  | 'cobra_stretch'
  | 'childs_pose_lat_stretch'
  | 'jefferson_curl'
  | 'ninety_ninety_hip_switch'
  | 'pigeon_stretch'
  | 'half_kneeling_hip_flexor'
  | 'deep_squat_pry'
  | 'cossack_squat_shift'
  | 'frog_groin_stretch'
  | 'downward_dog_pedal'
  | 'hamstring_inchworm'
  | 'figure_four_glute_stretch'
  | 'wall_angels'
  | 'band_pull_apart'
  | 'band_dislocate'
  | 'cable_external_rotation'
  | 'prone_ytwl_raises'
  | 'knee_to_wall_ankle'
  | 'scorpion_twist'
  | 'crab_reach'
  | 'wrist_mobility_rock';

const UP = new THREE.Vector3(0, 1, 0);
const FWD_Z = new THREE.Vector3(0, 0, 1);
const X_GRIP = new THREE.Vector3(1, 0, 0);

/**
 * Builds a strictly orthonormal torso basis (torsoForward, torsoRight) perpendicular to
 * `spineDir = normalize(ribcage - pelvis)`, rotated by `twistRad` around `spineDir`.
 * Positive `twistRad` rotates chest forward toward figure's left (`-baseRight`).
 */
function buildOrthoTorsoFrame(
  pelvis: THREE.Vector3,
  ribcage: THREE.Vector3,
  rightHint: THREE.Vector3,
  twistRad = 0,
): { spineDir: THREE.Vector3; torsoForward: THREE.Vector3; torsoRight: THREE.Vector3 } {
  const spineDir = new THREE.Vector3().subVectors(ribcage, pelvis);
  if (spineDir.lengthSq() < 1e-6) spineDir.set(0, 1, 0);
  else spineDir.normalize();

  const baseRight = rightHint.clone().addScaledVector(spineDir, -rightHint.dot(spineDir));
  if (baseRight.lengthSq() < 1e-5) baseRight.set(-1, 0, 0);
  baseRight.normalize();

  // cross(spineDir, baseRight) matches mannequin convention:
  // spineDir=(0,1,0), right=(-1,0,0) -> forward=(0,0,1).
  const baseFwd = new THREE.Vector3().crossVectors(spineDir, baseRight).normalize();

  const c = Math.cos(twistRad);
  const s = Math.sin(twistRad);
  const torsoForward = baseFwd.clone().multiplyScalar(c).addScaledVector(baseRight, -s).normalize();
  const torsoRight = baseRight.clone().multiplyScalar(c).addScaledVector(baseFwd, s).normalize();
  return { spineDir, torsoForward, torsoRight };
}

export const MOBILITY_ANIMATIONS: Record<MobilityAnimId, ExerciseEvaluator> = {
  // 1. WORLD'S GREATEST STRETCH (Straight-Back-Leg Runner's Lunge -> Clean Inside-Ankle Elbow Drop -> Skyward Open)
  worlds_greatest_stretch: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const open = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.49, -0.09);
    const ribcage = new THREE.Vector3(0, 0.56 + open * 0.06, 0.34);
    const twist = open * 1.12;
    const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
      twist,
    );
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);

    // Keep left hand/elbow cleanly INSIDE front left ankle when reaching down, then sweep forward and up on a smooth arc
    const approxShL = ribcage
      .clone()
      .addScaledVector(spineDir, -0.022)
      .addScaledVector(torsoRight, -0.196);
    const armAng = -Math.PI * 0.54 + open * Math.PI * 1.03;
    const handL = new THREE.Vector3(
      approxShL.x - (1 - open) * 0.12,
      Math.max(0.11, approxShL.y + Math.sin(armAng) * 0.46),
      approxShL.z + 0.05 + Math.max(0, Math.cos(armAng)) * 0.42,
    );

    const headFwd = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
      twist * 0.85,
    ).torsoForward;

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        pelvisForward: new THREE.Vector3(0, -0.82, 0.57).normalize(),
        pelvisRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR: new THREE.Vector3(-0.18, 0.032, 0.35),
        footL: new THREE.Vector3(0.36, 0.024, 0.36),
        footR: new THREE.Vector3(-0.15, 0.165, -0.875),
        elbowPoleL: new THREE.Vector3(0.7, -0.3, -0.65).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, 0.2, -0.85).normalize(),
        kneePoleL: new THREE.Vector3(0.58, 0.54, 0.6).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.15, 0.98).normalize(),
        footForwardL: new THREE.Vector3(0.12, 0, 0.99).normalize(),
        footForwardR: new THREE.Vector3(0, -0.88, 0.47).normalize(),
        headForward: headFwd,
        handPostureL: 'neutral',
        handPostureR: 'flat',
        handForwardR: FWD_Z.clone(),
        handPalmNormalR: UP.clone(),
      },
      phaseIndex,
      contraction01: open,
      cycle01,
    };
  },

  // 2. CAT-COW SPINAL MOBILIZATION (Straight-Arm Tabletop + Expressive Flexion/Extension Wave)
  cat_cow: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const arch = Math.cos(cycle01 * Math.PI * 2); // +1 = Cat dome upward, -1 = Cow belly drop
    const pose = makeQuadrupedPose(arch * 0.085);
    pose.ribcage.y = 0.565 - arch * 0.01;
    pose.pelvis.y = 0.54 - arch * 0.012;
    pose.spineMid = computeCurvedSpineMid(
      pose.pelvis,
      pose.ribcage,
      pose.torsoForward,
      -arch * 0.082,
    );
    pose.head.y = 0.575 - arch * 0.135;
    pose.headForward = new THREE.Vector3(0, -0.62 - arch * 0.35, 0.56 - arch * 0.55).normalize();
    pose.footL.set(0.13, 0.175, -0.68);
    pose.footR.set(-0.13, 0.175, -0.68);
    pose.footForwardL = new THREE.Vector3(0, -0.88, 0.47).normalize();
    pose.footForwardR = new THREE.Vector3(0, -0.88, 0.47).normalize();
    pose.handPalmNormalL = UP.clone();
    pose.handPalmNormalR = UP.clone();
    return { pose, phaseIndex, contraction01: Math.abs(arch), cycle01 };
  },

  // 3. THREAD THE NEEDLE (Straight Support Arm -> Reach Deep Under Chest -> Unfurl Skyward)
  thread_the_needle: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const sw = Math.cos(cycle01 * Math.PI * 2); // +1 = open skyward, -1 = threaded under right arm
    const pose = makeQuadrupedPose(0);
    const twist = sw * 0.78;
    pose.pelvis.set(0, 0.52, -0.24);
    pose.ribcage.set(sw * 0.04, 0.495 + sw * 0.06, 0.2);
    const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pose.pelvis,
      pose.ribcage,
      new THREE.Vector3(-1, 0, 0),
      twist,
    );
    pose.head.copy(pose.ribcage).addScaledVector(spineDir, 0.2);
    pose.spineMid = new THREE.Vector3().lerpVectors(pose.pelvis, pose.ribcage, 0.5);
    pose.torsoForward = torsoForward;
    pose.torsoRight = torsoRight;
    pose.pelvisForward = new THREE.Vector3(0, -1, 0);
    pose.pelvisRight = new THREE.Vector3(-1, 0, 0);

    // Planted right hand directly beneath right shoulder; left arm threads forward of knees
    pose.handR.set(-0.21, 0.032, 0.24);
    pose.handPostureR = 'flat';
    pose.handForwardR = FWD_Z.clone();
    pose.handPalmNormalR = UP.clone();

    const approxShL = pose.ribcage
      .clone()
      .addScaledVector(spineDir, -0.022)
      .addScaledVector(torsoRight, -0.196);
    const u = sw * 0.5 + 0.5; // 0 (threaded under chest) .. 1 (open skyward)
    const armAng = -Math.PI * 0.8 + u * Math.PI * 1.24;
    const reach = 0.48;
    pose.handL.set(
      approxShL.x + Math.cos(armAng) * reach,
      Math.max(0.08, approxShL.y + Math.sin(armAng) * reach),
      0.16 + u * 0.1,
    );
    pose.elbowPoleL.set(0, 0, -1);
    pose.handPostureL = 'neutral';

    pose.footL.set(0.13, 0.175, -0.68);
    pose.footR.set(-0.13, 0.175, -0.68);
    pose.footForwardL = new THREE.Vector3(0, -0.88, 0.47).normalize();
    pose.footForwardR = new THREE.Vector3(0, -0.88, 0.47).normalize();
    pose.headForward = buildOrthoTorsoFrame(
      pose.pelvis,
      pose.ribcage,
      new THREE.Vector3(-1, 0, 0),
      twist * 0.85,
    ).torsoForward;
    return { pose, phaseIndex, contraction01: Math.abs(sw), cycle01 };
  },

  // 4. SIDE-LYING OPEN BOOK (90° Stacked Knees Clear of Arms + Wide Chest Unfurl)
  open_book_rotation: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const open = 1 - depth; // 0 = palms stacked ahead (+X), 1 = chest wide open to ceiling
    const rot = open * 1.44;
    // Lying on left side (facing +X, right side up +Y) -> rolling open to supine (+Y chest, -X right)
    const ribY = 0.275 - (1 - Math.cos(rot)) * 0.1;
    const pelvis = new THREE.Vector3(0, 0.2, 0.14);
    const ribcage = new THREE.Vector3(0, ribY, -0.3);
    const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(0, 1, 0),
      -rot,
    );
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);

    // Top arm (right) opens straight from stacked forward (+X) overhead across to floor (-X)
    const approxShR = ribcage
      .clone()
      .addScaledVector(spineDir, -0.022)
      .addScaledVector(torsoRight, 0.196);
    const armAng = open * Math.PI * 0.9;
    const handR = new THREE.Vector3(
      approxShR.x + Math.cos(armAng) * 0.49,
      Math.max(0.11, approxShR.y + Math.sin(armAng) * 0.48),
      -0.32,
    );

    const headFwd = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(0, 1, 0),
      -rot * 0.8,
    ).torsoForward;

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        pelvisForward: new THREE.Vector3(1, 0, 0),
        pelvisRight: new THREE.Vector3(0, 1, 0),
        handL: new THREE.Vector3(0.47, 0.08, -0.32),
        handR,
        footL: new THREE.Vector3(0.28, 0.09, 0.5),
        footR: new THREE.Vector3(0.28, 0.23, 0.5),
        elbowPoleL: new THREE.Vector3(0, 0, 1),
        elbowPoleR: new THREE.Vector3(0, 0, 1),
        kneePoleL: new THREE.Vector3(0.92, 0.06, 0.38).normalize(),
        kneePoleR: new THREE.Vector3(0.92, 0.22, 0.38).normalize(),
        headForward: headFwd,
        handPostureL: 'flat',
        handPostureR: 'neutral',
        handForwardL: new THREE.Vector3(1, 0, 0),
        handPalmNormalL: UP.clone(),
      },
      phaseIndex,
      contraction01: open,
      cycle01,
    };
  },

  // 5. THORACIC FOAM ROLLER EXTENSION (Drape Upper Back Over High-Density Foam Roller)
  thoracic_foam_roll: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const roller = eq.use('foamRoller');
    // Roller radius = 0.075m resting cleanly on mat top (y = 0.024m -> center y = 0.099m, top = 0.174m)
    roller.root.position.set(0, 0.099, -0.09);

    const ext = depth; // 0 = slight thoracic flexion/crunch, 1 = smooth thoracic extension over roller
    const pelvis = new THREE.Vector3(0, 0.24, 0.22 + ext * 0.02);
    const pitch = 0.28 - ext * 0.24; // +16° lifted to +2.3° draped over roller
    const ribcage = new THREE.Vector3(
      0,
      pelvis.y + 0.44 * Math.sin(pitch),
      pelvis.z - 0.44 * Math.cos(pitch),
    );
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
      0,
    );
    const spineMid = computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.015 + ext * 0.068);
    const upperDir = new THREE.Vector3().subVectors(ribcage, spineMid).normalize();
    const head = ribcage.clone().addScaledVector(upperDir, 0.2);

    return {
      pose: {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.14, head.y - 0.02, head.z - 0.02),
        handR: new THREE.Vector3(-0.14, head.y - 0.02, head.z - 0.02),
        footL: new THREE.Vector3(0.16, 0.024, 0.68),
        footR: new THREE.Vector3(-0.16, 0.024, 0.68),
        elbowPoleL: new THREE.Vector3(0.82, 0.42, 0.25).normalize(),
        elbowPoleR: new THREE.Vector3(-0.82, 0.42, 0.25).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.92, 0.38).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.92, 0.38).normalize(),
        handPostureL: 'neutral',
        handPostureR: 'neutral',
      },
      phaseIndex,
      contraction01: ext,
      cycle01,
    };
  },

  // 6. PRONE COBRA / UPWARD DOG (Press Tall Opening Chest & Anterior Chain)
  cobra_stretch: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const lift = 1 - depth; // 0 = low prone resting, 1 = tall cobra chest arch
    const pelvis = new THREE.Vector3(0, 0.155, -0.14);
    const pitch = 0.1 + lift * 0.86;
    const ribcage = new THREE.Vector3(
      0,
      pelvis.y + 0.44 * Math.sin(pitch),
      pelvis.z + 0.44 * Math.cos(pitch),
    );
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
      0,
    );
    const spineMid = computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.015 + lift * 0.055);
    const upperDir = new THREE.Vector3().subVectors(ribcage, spineMid).normalize();
    const head = ribcage.clone().addScaledVector(upperDir, 0.2);
    // Gaze perpendicular to upper spine with mild forward lift (never collinear with upperDir)
    const upperFwd = new THREE.Vector3().crossVectors(upperDir, torsoRight).normalize();
    const headForward = upperFwd.clone().addScaledVector(upperDir, 0.24).normalize();

    return {
      pose: {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        pelvisForward: new THREE.Vector3(0, -1, 0),
        handL: new THREE.Vector3(0.24, 0.032, 0.22),
        handR: new THREE.Vector3(-0.24, 0.032, 0.22),
        footL: new THREE.Vector3(0.14, 0.14, -0.975),
        footR: new THREE.Vector3(-0.14, 0.14, -0.975),
        elbowPoleL: new THREE.Vector3(0.35, 0.35, -0.85).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, 0.35, -0.85).normalize(),
        kneePoleL: new THREE.Vector3(0.85, 0.15, 0).normalize(),
        kneePoleR: new THREE.Vector3(-0.85, 0.15, 0).normalize(),
        footForwardL: new THREE.Vector3(0, -0.55, -0.835).normalize(),
        footForwardR: new THREE.Vector3(0, -0.55, -0.835).normalize(),
        headForward,
        handPostureL: 'flat',
        handPostureR: 'flat',
        handForwardL: FWD_Z.clone(),
        handForwardR: FWD_Z.clone(),
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
      },
      phaseIndex,
      contraction01: lift,
      cycle01,
    };
  },

  // 7. CHILD'S POSE LAT STRETCH (Knees Planted Parallel on Mat + Glutes Seated Smoothly Back onto Heels!)
  childs_pose_lat_stretch: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const sink = depth; // 0 = tabletop, 1 = deep restorative child's pose sitting back onto heels
    const pelvis = new THREE.Vector3(0, 0.46 - sink * 0.09, -0.18 - sink * 0.28);
    const ribcage = new THREE.Vector3(0, 0.48 - sink * 0.24, 0.26 - sink * 0.26);
    const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
      0,
    );
    const spineMid = computeCurvedSpineMid(pelvis, ribcage, torsoForward, -0.015 - sink * 0.03);
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);

    return {
      pose: {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.18, 0.032, 0.42),
        handR: new THREE.Vector3(-0.18, 0.032, 0.42),
        // Parallel shins tucked neatly underneath thighs with knees resting cleanly on mat (y>=0.08) and heels at z=-0.56!
        footL: new THREE.Vector3(0.1, 0.125, -0.56),
        footR: new THREE.Vector3(-0.1, 0.125, -0.56),
        elbowPoleL: new THREE.Vector3(0.3, 0.45, -0.84).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, 0.45, -0.84).normalize(),
        // Knees track cleanly forward & parallel underneath thighs (zero floor dip, zero frog splay!)
        kneePoleL: new THREE.Vector3(0.2, 0.05, 0.98).normalize(),
        kneePoleR: new THREE.Vector3(-0.2, 0.05, 0.98).normalize(),
        footForwardL: new THREE.Vector3(0, -0.42, -0.91).normalize(),
        footForwardR: new THREE.Vector3(0, -0.42, -0.91).normalize(),
        headForward: new THREE.Vector3(0, -0.92, 0.38).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handForwardL: FWD_Z.clone(),
        handForwardR: FWD_Z.clone(),
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
      },
      phaseIndex,
      contraction01: sink,
      cycle01,
    };
  },

  // 8. CONTROLLED JEFFERSON CURL (Standing on Plyo Box Rolling Down Segmentally)
  jefferson_curl: ({ cycle01, depth, phaseIndex, eq }) => {
    const box = eq.use('plyoBox');
    box.root.position.set(0, 0, 0);
    eq.dumbbellL.visible = true;
    const curl = depth; // 0 = tall standing on box, 1 = deep rounded pike reaching below toes
    const topY = 0.51;
    const pelvis = new THREE.Vector3(0, topY + 0.87 - curl * 0.04, 0.08 - curl * 0.06);
    const lean = curl * 2.02;
    const ribcage = new THREE.Vector3(
      0,
      pelvis.y + 0.44 * Math.cos(lean),
      pelvis.z + 0.44 * Math.sin(lean),
    );
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
      0,
    );
    // Smooth curved flexion (kink < 33 deg, lower/upper segs ~0.228m)
    const spineMid = computeCurvedSpineMid(pelvis, ribcage, torsoForward, -curl * 0.062);
    const upperDir = new THREE.Vector3().subVectors(ribcage, spineMid).normalize();
    const head = ribcage.clone().addScaledVector(upperDir, 0.2);

    // Hang dumbbell cleanly in front of thighs & front box edge (z >= 0.30, reach <= 0.53m)
    const approxShY = ribcage.y - 0.032 * upperDir.y;
    const approxShZ = ribcage.z - 0.032 * upperDir.z;
    const handY = approxShY - 0.48;
    const handZ = Math.max(0.29, approxShZ + 0.05);
    eq.dumbbellL.position.set(0, handY, handZ);
    eq.dumbbellL.rotation.set(0, 0, 0);

    return {
      pose: {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        pelvisForward: new THREE.Vector3(
          0,
          -Math.sin(lean * 0.45),
          Math.cos(lean * 0.45),
        ).normalize(),
        handL: new THREE.Vector3(0.042, handY, handZ),
        handR: new THREE.Vector3(-0.042, handY, handZ),
        handGripAxisL: X_GRIP,
        handGripAxisR: X_GRIP,
        footL: new THREE.Vector3(0.13, topY, 0.1),
        footR: new THREE.Vector3(-0.13, topY, 0.1),
        elbowPoleL: new THREE.Vector3(0.3, 0.1, -0.94).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, 0.1, -0.94).normalize(),
        kneePoleL: new THREE.Vector3(0.05, 0, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.05, 0, 1).normalize(),
      },
      phaseIndex,
      contraction01: curl,
      cycle01,
    };
  },

  // 9. 90/90 HIP SWITCH (True Pivoting-Heel Windshield-Wiper: Flat Left 90/90 <-> Knees-Up Center <-> Flat Right 90/90!)
  ninety_ninety_hip_switch: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const sw = Math.cos(cycle01 * Math.PI * 2); // +1 = flat left 90/90, 0 = upright center, -1 = flat right 90/90
    const u = Math.abs(sw);
    const pelvis = new THREE.Vector3(0, 0.135, -0.06);
    const ribcage = new THREE.Vector3(0, 0.54, -0.14);
    const head = new THREE.Vector3(0, 0.74, -0.18);

    // Center windshield-wiper transition (feet planted wide, both knees pointing up symmetrically)
    const fCenterL = new THREE.Vector3(0.28, 0.045, 0.42);
    const fCenterR = new THREE.Vector3(-0.28, 0.045, 0.42);
    const kCenterL = new THREE.Vector3(0.22, 0.92, 0.33).normalize();
    const kCenterR = new THREE.Vector3(-0.22, 0.92, 0.33).normalize();
    const ffCenterL = new THREE.Vector3(0.18, 0.12, 0.98).normalize();
    const ffCenterR = new THREE.Vector3(-0.18, 0.12, 0.98).normalize();

    let footL: THREE.Vector3;
    let footR: THREE.Vector3;
    let kneeL: THREE.Vector3;
    let kneeR: THREE.Vector3;
    let footFwdL: THREE.Vector3;
    let footFwdR: THREE.Vector3;

    if (sw >= 0) {
      // Both legs drop smoothly to athlete's LEFT (+X): Left leg external 90°, Right leg internal 90° with zero crossing!
      footL = fCenterL.clone().lerp(new THREE.Vector3(0.16, 0.045, 0.48), u);
      footR = fCenterR.clone().lerp(new THREE.Vector3(-0.36, 0.045, 0.16), u);
      kneeL = kCenterL
        .clone()
        .lerp(new THREE.Vector3(0.92, 0.12, 0.37), u)
        .normalize();
      kneeR = kCenterR
        .clone()
        .lerp(new THREE.Vector3(0.74, 0.18, 0.65), u)
        .normalize();
      footFwdL = ffCenterL
        .clone()
        .lerp(new THREE.Vector3(0.55, 0.12, 0.83), u)
        .normalize();
      footFwdR = ffCenterR
        .clone()
        .lerp(new THREE.Vector3(-0.68, 0.12, 0.72), u)
        .normalize();
    } else {
      // Exact X-mirror: Both legs drop smoothly to athlete's RIGHT (-X)!
      footR = fCenterR.clone().lerp(new THREE.Vector3(-0.16, 0.045, 0.48), u);
      footL = fCenterL.clone().lerp(new THREE.Vector3(0.36, 0.045, 0.16), u);
      kneeR = kCenterR
        .clone()
        .lerp(new THREE.Vector3(-0.92, 0.12, 0.37), u)
        .normalize();
      kneeL = kCenterL
        .clone()
        .lerp(new THREE.Vector3(-0.74, 0.18, 0.65), u)
        .normalize();
      footFwdR = ffCenterR
        .clone()
        .lerp(new THREE.Vector3(-0.55, 0.12, 0.83), u)
        .normalize();
      footFwdL = ffCenterL
        .clone()
        .lerp(new THREE.Vector3(0.68, 0.12, 0.72), u)
        .normalize();
    }

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(sw * 0.28, 0.18, 0.94).normalize(),
        torsoRight: new THREE.Vector3(-0.96, 0, sw * 0.28).normalize(),
        // Rear bracing hands stay comfortably inside 0.52m arm reach across full thoracic swivel
        handL: new THREE.Vector3(0.28, 0.036, -0.28),
        handR: new THREE.Vector3(-0.28, 0.036, -0.28),
        footL,
        footR,
        footForwardL: footFwdL,
        footForwardR: footFwdR,
        elbowPoleL: new THREE.Vector3(0.4, 0.2, -0.88).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, 0.2, -0.88).normalize(),
        kneePoleL: kneeL,
        kneePoleR: kneeR,
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: Math.abs(sw),
      cycle01,
    };
  },

  // 10. PIGEON GLUTE STRETCH (Front Shin Folded Cleanly + Straight Rear Leg Along -Z + Hands/Head Clear of Shin!)
  pigeon_stretch: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const fold = depth; // 0 = proud upright chest, 1 = controlled forward fold cleanly ABOVE/AHEAD of front shin
    const pelvis = new THREE.Vector3(0, 0.17, -0.06);
    const lean = 0.48 + fold * 0.52;
    const ribcage = new THREE.Vector3(
      0,
      pelvis.y + 0.44 * Math.cos(lean),
      pelvis.z + 0.44 * Math.sin(lean),
    );
    const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
      0,
    );
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        // Both hands planted fixed OUTSIDE & AHEAD of front knee/shin within full reach (zero hand sliding or shin clipping!)
        handL: new THREE.Vector3(0.35, 0.032, 0.28),
        handR: new THREE.Vector3(-0.35, 0.032, 0.28),
        // Front left shin tucked neatly across in front of pelvis; right rear leg extends STRAIGHT BACK along -Z!
        footL: new THREE.Vector3(-0.14, 0.055, 0.12),
        footR: new THREE.Vector3(-0.1, 0.145, -0.9),
        elbowPoleL: new THREE.Vector3(0.75, 0.55, -0.37).normalize(),
        elbowPoleR: new THREE.Vector3(-0.75, 0.55, -0.37).normalize(),
        kneePoleL: new THREE.Vector3(0.68, 0.08, 0.73).normalize(),
        kneePoleR: new THREE.Vector3(-0.22, -0.97, 0.08).normalize(),
        footForwardL: new THREE.Vector3(-0.92, -0.12, 0.36).normalize(),
        footForwardR: new THREE.Vector3(0, -0.48, -0.88).normalize(),
        headForward: new THREE.Vector3(0, -0.45 - fold * 0.35, 0.89 - fold * 0.25).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handForwardL: FWD_Z.clone(),
        handForwardR: FWD_Z.clone(),
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
      },
      phaseIndex,
      contraction01: fold,
      cycle01,
    };
  },

  // 11. HALF-KNEELING HIP FLEXOR STRETCH (Pelvic Tuck Glide + Tall Overhead Reach)
  half_kneeling_hip_flexor: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const glide = depth; // 0 = neutral 90/90 half-kneeling, 1 = forward hip glide + skyward reach
    const pelvis = new THREE.Vector3(0, 0.52 - glide * 0.04, -0.1 + glide * 0.14);
    const ribcage = new THREE.Vector3(glide * 0.04, pelvis.y + 0.44, pelvis.z - glide * 0.04);
    const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
      0,
    );
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);

    // Smooth forward arc from natural side-ready up to tall straight skyward reach
    const armAng = -0.35 + glide * 1.9;
    const shY = ribcage.y - 0.022;
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handR: new THREE.Vector3(
          -0.2 + glide * 0.06,
          shY + Math.sin(armAng) * 0.51,
          ribcage.z + Math.cos(armAng) * 0.46,
        ),
        handL: new THREE.Vector3(0.22, 0.54, 0.26), // left hand rests naturally on front thigh
        footL: new THREE.Vector3(0.18, 0.024, 0.36),
        footR: new THREE.Vector3(-0.16, 0.165, -0.56),
        elbowPoleL: new THREE.Vector3(0.5, -0.4, -0.75).normalize(),
        elbowPoleR: new THREE.Vector3(-0.65, -0.25, -0.72).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.4, 0.9).normalize(),
        kneePoleR: new THREE.Vector3(0, -1, 0.15).normalize(),
        footForwardR: new THREE.Vector3(0, -0.88, 0.47).normalize(),
        shoulderLiftR: glide * 0.032,
        handPostureL: 'neutral',
        handPostureR: 'neutral',
      },
      phaseIndex,
      contraction01: glide,
      cycle01,
    };
  },

  // 12. DEEP SQUAT HOLD & PRY (Malasana Elbows Inside Knees Shifting Side-to-Side)
  deep_squat_pry: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const shift = Math.sin(cycle01 * Math.PI * 2) * 0.08;
    const pose = makeStandingBase(0.39, 0.24, 0.29);
    pose.pelvis.set(shift, 0.39, -0.1);
    pose.ribcage.set(shift, 0.39 + 0.44 * Math.cos(0.24), -0.1 + 0.44 * Math.sin(0.24));
    pose.head.set(shift, 0.39 + 0.64 * Math.cos(0.24), -0.1 + 0.64 * Math.sin(0.24));
    pose.handL.set(shift + 0.004, 0.7, 0.16);
    pose.handR.set(shift - 0.004, 0.7, 0.16);
    pose.elbowPoleL.set(0.92, -0.25, 0.28).normalize();
    pose.elbowPoleR.set(-0.92, -0.25, 0.28).normalize();
    pose.kneePoleL.set(0.55, 0.3, 0.78).normalize();
    pose.kneePoleR.set(-0.55, 0.3, 0.78).normalize();
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    pose.handPalmNormalL = new THREE.Vector3(1, 0, 0);
    pose.handPalmNormalR = new THREE.Vector3(-1, 0, 0);
    pose.handForwardL = new THREE.Vector3(0, 1, 0);
    pose.handForwardR = new THREE.Vector3(0, 1, 0);
    return { pose, phaseIndex, contraction01: 0.65 + Math.abs(shift) * 4, cycle01 };
  },

  // 13. COSSACK LATERAL MOBILITY SHIFT (Fluid Low Side-to-Side Wide Adductor Glide)
  cossack_squat_shift: ({ cycle01, phaseIndex }) => {
    const side = Math.cos(cycle01 * Math.PI * 2); // +1 = deep left Cossack, -1 = deep right Cossack
    const pelvisX = side * 0.31;
    const pelvisY = 0.55 - Math.abs(side) * 0.15;
    const pose = makeStandingBase(pelvisY, 0.24, 0.51);
    pose.pelvis.x = pelvisX;
    pose.ribcage.x = pelvisX;
    pose.head.x = pelvisX;
    pose.handL.set(pelvisX + 0.16, pelvisY + 0.34, 0.42);
    pose.handR.set(pelvisX - 0.16, pelvisY + 0.34, 0.42);
    // Smooth continuous toe-up rotation on the straight trailing leg (no abrupt snap)
    const lLift = easeInOut(Math.max(0, -side));
    const rLift = easeInOut(Math.max(0, side));
    pose.footL.y = lLift * 0.06;
    pose.footR.y = rLift * 0.06;
    pose.footForwardL = new THREE.Vector3(
      0.22 + lLift * 0.06,
      lLift * 0.52,
      0.97 - lLift * 0.24,
    ).normalize();
    pose.footForwardR = new THREE.Vector3(
      -0.22 - rLift * 0.06,
      rLift * 0.52,
      0.97 - rLift * 0.24,
    ).normalize();
    pose.kneePoleL.set(0.5, 0.2, 0.84).normalize();
    pose.kneePoleR.set(-0.5, 0.2, 0.84).normalize();
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    return { pose, phaseIndex, contraction01: Math.abs(side), cycle01 };
  },

  // 14. QUADRUPED FROG STRETCH (Wide Knees + Forearm Support Dynamic Hip Rock Back Toward Heels)
  frog_groin_stretch: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const back = depth; // 0 = shifted clearly forward, 1 = deep adductor rock backward toward heels
    const zOff = 0.05 - back * 0.24;
    // Translate pelvis, ribcage, and head together to preserve exact 0.44m torso length
    const pelvis = new THREE.Vector3(0, 0.34 - back * 0.035, -0.22 + zOff);
    const ribcage = new THREE.Vector3(0, 0.33 - back * 0.02, 0.22 + zOff);
    const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
      0,
    );
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.18, 0.056, 0.42),
        handR: new THREE.Vector3(-0.18, 0.056, 0.42),
        footL: new THREE.Vector3(0.42, 0.09, -0.62 + zOff * 0.35),
        footR: new THREE.Vector3(-0.42, 0.09, -0.62 + zOff * 0.35),
        elbowPoleL: new THREE.Vector3(0.42, -0.35, -0.84).normalize(),
        elbowPoleR: new THREE.Vector3(-0.42, -0.35, -0.84).normalize(),
        kneePoleL: new THREE.Vector3(0.96, -0.2, 0.15).normalize(),
        kneePoleR: new THREE.Vector3(-0.96, -0.2, 0.15).normalize(),
        footForwardL: new THREE.Vector3(0.95, 0, -0.3).normalize(),
        footForwardR: new THREE.Vector3(-0.95, 0, -0.3).normalize(),
        headForward: new THREE.Vector3(0, -0.88, 0.48).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handForwardL: FWD_Z.clone(),
        handForwardR: FWD_Z.clone(),
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
      },
      phaseIndex,
      contraction01: back,
      cycle01,
    };
  },

  // 15. DOWNWARD DOG CALF PEDAL (Crisp Straight-Arm Inverted-V Pike + Alternating Heel Pedals)
  downward_dog_pedal: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const ped = Math.cos(cycle01 * Math.PI * 2); // +1 = left knee bends & right heel presses flat
    const lBend = Math.max(0, ped);
    const rBend = Math.max(0, -ped);

    const pelvis = new THREE.Vector3(0, 0.83, -0.14);
    const ribcage = new THREE.Vector3(0, 0.49, 0.16);
    const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
      0,
    );
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.22, 0.032, 0.43),
        handR: new THREE.Vector3(-0.22, 0.032, 0.43),
        footL: new THREE.Vector3(0.15, 0.024 + lBend * 0.06, -0.47 + lBend * 0.08),
        footR: new THREE.Vector3(-0.15, 0.024 + rBend * 0.06, -0.47 + rBend * 0.08),
        elbowPoleL: new THREE.Vector3(0.35, 0.2, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, 0.2, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0.1, -0.2, 0.96).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, -0.2, 0.96).normalize(),
        footForwardL: new THREE.Vector3(0, -0.25 * lBend, 0.96).normalize(),
        footForwardR: new THREE.Vector3(0, -0.25 * rBend, 0.96).normalize(),
        headForward: torsoForward.clone(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handForwardL: FWD_Z.clone(),
        handForwardR: FWD_Z.clone(),
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
      },
      phaseIndex,
      contraction01: Math.abs(ped),
      cycle01,
    };
  },

  // 16. INCHWORM WALKOUT (Stand -> Hamstring Pike Fold -> Walk Hands Out to Straight High Plank)
  hamstring_inchworm: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const t = cycle01;
    // u: 0 (standing) -> 0.5 (full ruler-straight high plank) -> 1 (standing)
    const u = t < 0.5 ? easeInOut(t / 0.5) : 1 - easeInOut((t - 0.5) / 0.5);
    const pIdx: 0 | 1 | 2 | 3 = t < 0.22 ? 0 : t < 0.45 ? 1 : t < 0.68 ? 2 : 3;

    // Smooth continuous wrist dorsiflexion from hanging down (standing) to flat palm (floor)
    const foldP = Math.min(1, u / 0.42);
    const walkW = u > 0.42 ? (u - 0.42) / 0.58 : 0;
    const handPitch = easeInOut(foldP) * (Math.PI * 0.5);
    const handForward = new THREE.Vector3(0, -Math.cos(handPitch), Math.sin(handPitch)).normalize();
    const handPalmNormal = new THREE.Vector3(
      0,
      Math.sin(handPitch),
      Math.cos(handPitch),
    ).normalize();

    // True straight-legged hamstring inchworm arc: pelvis orbits smoothly around ankles
    // from standing -> pike fold -> straight high plank with knees straight and arms within reach!
    let pelvisY: number;
    let pelvisZ: number;
    if (u < 0.42) {
      pelvisY = THREE.MathUtils.lerp(0.87, 0.85, foldP);
      pelvisZ = THREE.MathUtils.lerp(-0.75, -0.81, foldP);
    } else {
      const legAng = THREE.MathUtils.lerp(1.584, 0.43, walkW);
      const legR = 0.77 + walkW * 0.035;
      pelvisY = 0.08 + Math.sin(legAng) * legR;
      pelvisZ = -0.8 + Math.cos(legAng) * legR;
    }
    // Keep torso deeply folded during early walkout so shoulders stay within 53cm of floor hands!
    const lean =
      u < 0.42
        ? THREE.MathUtils.lerp(0, 2.28, foldP)
        : THREE.MathUtils.lerp(2.28, 1.3, Math.pow(walkW, 1.65));

    const pelvis = new THREE.Vector3(0, pelvisY, pelvisZ);
    const ribcage = new THREE.Vector3(
      0,
      pelvis.y + 0.44 * Math.cos(lean),
      pelvis.z + 0.44 * Math.sin(lean),
    );
    const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
      0,
    );
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);

    const approxShY = ribcage.y - 0.022 * spineDir.y;
    const approxShZ = ribcage.z - 0.022 * spineDir.z;

    let handLY: number;
    let handRY: number;
    let handLZ: number;
    let handRZ: number;
    if (u < 0.42) {
      const reachY = Math.max(0.032, approxShY - 0.52);
      handLY = reachY;
      handRY = reachY;
      // Hang directly beneath shoulders at standing so forearms don't pitch forward against hanging palms
      handLZ = approxShZ - 0.04 * (1 - foldP);
      handRZ = approxShZ - 0.04 * (1 - foldP);
    } else {
      const startZ = -0.81 + 0.44 * Math.sin(2.28) - 0.022 * Math.sin(2.28);
      // Track shoulder advancement smoothly so hands stay squarely beneath shoulders during walkout
      const linearZ = THREE.MathUtils.lerp(startZ, 0.43, walkW);
      const baseZ = THREE.MathUtils.lerp(
        linearZ,
        approxShZ + 0.05,
        Math.sin(walkW * Math.PI) * 0.6,
      );
      const walkAlt = Math.sin(walkW * Math.PI * 4) * 0.03;
      handLY = 0.032 + Math.max(0, walkAlt);
      handRY = 0.032 + Math.max(0, -walkAlt);
      handLZ = baseZ + walkAlt;
      handRZ = baseZ - walkAlt;
    }

    const footY = THREE.MathUtils.lerp(0.024, 0.145, walkW);
    const footFwd = new THREE.Vector3(0, -0.78 * walkW, 1 - 0.38 * walkW).normalize();

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.22, handLY, handLZ),
        handR: new THREE.Vector3(-0.22, handRY, handRZ),
        footL: new THREE.Vector3(0.16, footY, -0.76 - walkW * 0.105),
        footR: new THREE.Vector3(-0.16, footY, -0.76 - walkW * 0.105),
        elbowPoleL: new THREE.Vector3(0.85, 0.1, -0.52).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.1, -0.52).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.08 * walkW, 0.99).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.08 * walkW, 0.99).normalize(),
        footForwardL: footFwd,
        footForwardR: footFwd.clone(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handForwardL: handForward,
        handForwardR: handForward.clone(),
        handPalmNormalL: handPalmNormal,
        handPalmNormalR: handPalmNormal.clone(),
      },
      phaseIndex: pIdx,
      contraction01: u < 0.42 ? foldP * 0.65 : 0.65 + walkW * 0.35,
      cycle01,
    };
  },

  // 17. SUPINE FIGURE-4 GLUTE STRETCH (Exact IK-Anchored Ankle on Anterior Distal Thigh + Hands Clasping Posterior Thigh!)
  figure_four_glute_stretch: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const pull = depth; // 0 = relaxed start, 1 = drawing right thigh toward chest
    const pelvis = new THREE.Vector3(0, 0.12, 0.15);
    const ribcage = new THREE.Vector3(0, 0.13, -0.26);
    const head = new THREE.Vector3(0, 0.15, -0.47);

    const hipR = new THREE.Vector3(-RIG_DIMS.hipHalfWidth, pelvis.y, pelvis.z);
    const footR = new THREE.Vector3(-0.14, 0.42 + pull * 0.11, 0.55 - pull * 0.18);
    const kneePoleR = new THREE.Vector3(-0.08, 0.94, 0.33).normalize();
    const kneeR = solveTwoBoneIK(hipR, footR, RIG_DIMS.thigh, RIG_DIMS.shin, kneePoleR);

    // Thigh axis & clean anterior/posterior normals perpendicular to right femur
    const thighDir = new THREE.Vector3().subVectors(kneeR, hipR).normalize();
    const anteriorNorm = new THREE.Vector3()
      .crossVectors(new THREE.Vector3(1, 0, 0), thighDir)
      .normalize();
    if (anteriorNorm.z < 0) anteriorNorm.negate();

    // Left ankle rests flush on anterior distal right thigh (76% toward knee) with zero shin-through-knee intersection!
    const ankleSeat = new THREE.Vector3()
      .lerpVectors(hipR, kneeR, 0.76)
      .addScaledVector(anteriorNorm, 0.085);
    // Hands clasp cleanly around posterior mid-right thigh (48% toward knee)
    const claspCenter = new THREE.Vector3()
      .lerpVectors(hipR, kneeR, 0.48)
      .addScaledVector(anteriorNorm, -0.065);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(claspCenter.x + 0.075, claspCenter.y, claspCenter.z),
        handR: new THREE.Vector3(claspCenter.x - 0.075, claspCenter.y, claspCenter.z),
        footL: ankleSeat,
        footR,
        elbowPoleL: new THREE.Vector3(0.74, -0.45, -0.48).normalize(),
        elbowPoleR: new THREE.Vector3(-0.74, -0.45, -0.48).normalize(),
        kneePoleL: new THREE.Vector3(0.92, 0.32, 0.22).normalize(),
        kneePoleR,
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 18. WALL ANGELS (Back Flush Against Studio Wall Sliding Smoothly W <-> Tall Y)
  wall_angels: ({ cycle01, depth, phaseIndex, eq }) => {
    const wall = eq.use('studioWall');
    wall.root.position.set(0, 0, 0);
    const slide = 1 - depth; // 0 = crisp W squeeze, 1 = tall overhead Y
    const pose = makeStandingBase(0.84, 0, 0.18);
    pose.pelvis.z = -0.3;
    pose.ribcage.z = -0.31;
    pose.head.z = -0.31;
    pose.footL.set(0.18, 0, -0.06);
    pose.footR.set(-0.18, 0, -0.06);

    const handX = 0.42 - slide * 0.09;
    const handY = 1.38 + slide * 0.36;
    // Keep backs of hands and elbows sliding snugly flush against studio wall plane (z=-0.395)!
    pose.handL.set(handX, handY, -0.36);
    pose.handR.set(-handX, handY, -0.36);
    pose.elbowPoleL.set(0.76, -0.65, -0.05).normalize();
    pose.elbowPoleR.set(-0.76, -0.65, -0.05).normalize();
    pose.shoulderLiftL = slide * 0.032;
    pose.shoulderLiftR = slide * 0.032;
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    pose.handForwardL = UP.clone();
    pose.handForwardR = UP.clone();
    pose.handPalmNormalL = new THREE.Vector3(0, 0, 1);
    pose.handPalmNormalR = new THREE.Vector3(0, 0, 1);
    return { pose, phaseIndex, contraction01: 0.4 + slide * 0.6, cycle01 };
  },

  // 19. RESISTANCE BAND PULL-APART (Strict Hand-to-Hand Span + Elastic Slack Sag -> Taut Horizontal Pull!)
  band_pull_apart: ({ cycle01, depth, phaseIndex, eq }) => {
    const band = eq.use('resistanceBand');
    const pull = 1 - depth; // 0 = arms straight ahead (gentle elastic slack sag), 1 = wide taut horizontal T squeeze
    const pose = makeStandingBase(0.88, 0, 0.18);
    const ang = pull * 1.22;
    const reach = 0.51;
    const shY = pose.ribcage.y - 0.01;
    const handZ = Math.cos(ang) * reach;

    pose.handL.set(0.17 + Math.sin(ang) * reach, shY, handZ);
    pose.handR.set(-0.17 - Math.sin(ang) * reach, shY, handZ);
    applyBarGrip(pose, 'pronated');
    pose.elbowPoleL.set(0.2, -0.1, -0.96).normalize();
    pose.elbowPoleR.set(-0.2, -0.1, -0.96).normalize();
    pose.shoulderProtractL = (1 - pull) * 0.025 - pull * 0.018;
    pose.shoulderProtractR = (1 - pull) * 0.025 - pull * 0.018;

    // Band strictly terminates inside the left/right palms with subtle elastic sag when relaxed, taut across chest when pulled!
    const sag = (1 - pull) * 0.045;
    const midZ = Math.max(0.18, handZ + 0.012);
    const bandQ1 = new THREE.Vector3(pose.handL.x * 0.5, shY - sag * 0.72, midZ);
    const bandMid = new THREE.Vector3(0, shY - sag, midZ);
    const bandQ3 = new THREE.Vector3(pose.handR.x * 0.5, shY - sag * 0.72, midZ);
    positionBandBetween(band, [pose.handL, bandQ1, bandMid, bandQ3, pose.handR]);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 20. SHOULDER BAND PASS-THROUGH (Wide-Grip 180° Circumduction Strictly Clearing Chest, Head & Glutes!)
  band_dislocate: ({ cycle01, phaseIndex, eq }) => {
    const band = eq.use('resistanceBand');
    // Steady controlled mobility tempo (0 = front thighs -> 0.25 = overhead -> 0.50 = cleanly behind glutes -> 0.75 = overhead)
    const tri = cycle01 < 0.5 ? cycle01 * 2 : (1 - cycle01) * 2;
    const arc = 0.72 * tri + 0.28 * easeInOut(tri);
    const pose = makeStandingBase(0.88, 0, 0.18);
    // Sweep phi from -48° (front thighs z=+0.32) through +90° (high overhead) to +218° (cleanly BEHIND glutes z=-0.38!)
    const phi = -0.27 * Math.PI + arc * 1.48 * Math.PI;
    const overhead01 = Math.max(0, Math.sin(phi));
    const lift = overhead01 * 0.045;
    pose.shoulderLiftL = lift;
    pose.shoulderLiftR = lift;

    const shY = pose.ribcage.y - 0.032 + lift;
    const r = 0.455;
    const handX = 0.48;
    const handY = shY + Math.sin(phi) * r;
    const handZ = Math.cos(phi) * r;

    pose.handL.set(handX, handY, handZ);
    pose.handR.set(-handX, handY, handZ);
    applyBarGrip(pose, 'pronated');
    // Pure lateral elbow poles never become collinear with the YZ circumduction arc
    pose.elbowPoleL.set(1, 0, 0);
    pose.elbowPoleR.set(-1, 0, 0);

    // Curve band slightly outward along radial normal so it clears thighs, chest, head, and glutes by >= 22cm!
    const bow = 0.055;
    const arcMid = new THREE.Vector3(0, handY + Math.sin(phi) * bow, handZ + Math.cos(phi) * bow);
    positionBandBetween(band, [pose.handL, arcMid, pose.handR]);
    return { pose, phaseIndex, contraction01: Math.sin(arc * Math.PI), cycle01 };
  },

  // 21. CABLE ROTATOR CUFF EXTERNAL ROTATION (Pulley shifted cleanly forward of abdomen z=+0.24 -> zero torso cable clip + crisp 90° gate swing!)
  cable_external_rotation: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = -Math.PI / 2;
    eq.cableTower.position.set(0, 0, 0.24);
    const rot = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.18);

    const ang = -0.68 + rot * 1.78;
    const elbowX = 0.22;
    const elbowY = 1.04;
    const forearmLen = 0.28;
    pose.handL.set(elbowX + Math.sin(ang) * forearmLen, elbowY, Math.cos(ang) * forearmLen);
    pose.handR.set(-0.26, 0.78, 0.04);
    pose.elbowPoleL.set(0.08, -0.97, -0.22).normalize();
    pose.handPostureR = 'neutral';

    const pulleyLocal = new THREE.Vector3(0, 1.04, 0.98);
    positionCableDHandle(eq, pulleyLocal, toTowerLocal(eq, pose.handL));
    eq.cableStack.position.y = 0.36 + rot * 0.24;

    return { pose, phaseIndex, contraction01: rot, cycle01 };
  },

  // 22. PRONE Y-T-W SCAPULAR RAISES (True Straight-Arm Elevated Y & T -> Crisp Retracted W Above Mat!)
  prone_ytwl_raises: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const t = cycle01;
    const pelvis = new THREE.Vector3(0, 0.15, -0.14);
    const ribcage = new THREE.Vector3(0, 0.24, 0.28);
    const head = new THREE.Vector3(0, 0.285, 0.475);

    const Y = { x: 0.46, y: 0.36, z: 0.72 };
    const T = { x: 0.72, y: 0.34, z: 0.28 };
    const W = { x: 0.4, y: 0.34, z: 0.4 };

    let handX: number;
    let handY: number;
    let handZ: number;
    let pIdx: 0 | 1 | 2 | 3 = 0;

    if (t < 0.28) {
      const p = easeInOut(t / 0.28);
      handX = THREE.MathUtils.lerp(Y.x, T.x, p);
      handY = THREE.MathUtils.lerp(Y.y, T.y, p);
      handZ = THREE.MathUtils.lerp(Y.z, T.z, p);
      pIdx = 0;
    } else if (t < 0.56) {
      const p = easeInOut((t - 0.28) / 0.28);
      handX = THREE.MathUtils.lerp(T.x, W.x, p);
      handY = THREE.MathUtils.lerp(T.y, W.y, p);
      handZ = THREE.MathUtils.lerp(T.z, W.z, p);
      pIdx = 1;
    } else if (t < 0.74) {
      // Crisp W retraction squeeze hold elevated cleanly off mat
      const p = easeInOut((t - 0.56) / 0.18);
      handX = W.x - Math.sin(p * Math.PI) * 0.025;
      handY = W.y + Math.sin(p * Math.PI) * 0.035;
      handZ = W.z - Math.sin(p * Math.PI) * 0.03;
      pIdx = 2;
    } else {
      // Smooth periodic return from W back to straight-arm elevated Y (zero wrap-around pop)
      const p = easeInOut((t - 0.74) / 0.26);
      handX = THREE.MathUtils.lerp(W.x, Y.x, p);
      handY = THREE.MathUtils.lerp(W.y, Y.y, p);
      handZ = THREE.MathUtils.lerp(W.z, Y.z, p);
      pIdx = 3;
    }

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.98, 0.19).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(handX, handY, handZ),
        handR: new THREE.Vector3(-handX, handY, handZ),
        footL: new THREE.Vector3(0.13, 0.14, -0.975),
        footR: new THREE.Vector3(-0.13, 0.14, -0.975),
        elbowPoleL: new THREE.Vector3(0.58, 0.22, -0.78).normalize(),
        elbowPoleR: new THREE.Vector3(-0.58, 0.22, -0.78).normalize(),
        kneePoleL: new THREE.Vector3(0.14, 0.35, -0.92).normalize(),
        kneePoleR: new THREE.Vector3(-0.14, 0.35, -0.92).normalize(),
        footForwardL: new THREE.Vector3(0, -0.55, -0.835).normalize(),
        footForwardR: new THREE.Vector3(0, -0.55, -0.835).normalize(),
        headForward: new THREE.Vector3(0, -0.95, 0.3).normalize(),
        handPostureL: 'neutral',
        handPostureR: 'neutral',
      },
      phaseIndex: pIdx,
      contraction01: 0.78,
      cycle01,
    };
  },

  // 23. KNEE-TO-WALL ANKLE MOBILIZATION (Wall at Back -Z; Athlete Faces -Z for 100% Unobstructed View!)
  knee_to_wall_ankle: ({ cycle01, depth, phaseIndex, eq }) => {
    const wall = eq.use('studioWall');
    // Keep wall at its default back position (center z=-0.44, front face z=-0.395)
    // so the 3/4 camera (+X, +Z) sees BOTH athlete and wall with zero obstruction!
    wall.root.position.set(0, 0, 0);
    eq.floorMat.visible = true;
    const drive = depth; // 0 = neutral half-kneeling, 1 = front knee gliding smoothly toward wall

    // Facing -Z: athlete's RIGHT is +X (closer to camera), LEFT is -X
    const pelvis = new THREE.Vector3(0, 0.52 - drive * 0.05, 0.2 - drive * 0.16);
    const ribcage = new THREE.Vector3(0, pelvis.y + 0.43, pelvis.z - 0.05 - drive * 0.06);
    const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(1, 0, 0),
      0,
    );
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        // Palms resting lightly on front face of wall (z = -0.37)
        handR: new THREE.Vector3(0.22, 0.96, -0.37),
        handL: new THREE.Vector3(-0.22, 0.96, -0.37),
        // Front right foot glued flat facing wall (toes at z ≈ -0.35); back left foot tucked cleanly on mat
        footR: new THREE.Vector3(0.16, 0.024, -0.18),
        footL: new THREE.Vector3(-0.16, 0.165, 0.62),
        elbowPoleR: new THREE.Vector3(0.4, -0.6, 0.68).normalize(),
        elbowPoleL: new THREE.Vector3(-0.4, -0.6, 0.68).normalize(),
        kneePoleR: new THREE.Vector3(0.05, 0.15, -0.98).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, -0.15).normalize(),
        footForwardR: new THREE.Vector3(0, 0, -1),
        footForwardL: new THREE.Vector3(0, -0.88, -0.47).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handForwardL: UP.clone(),
        handForwardR: UP.clone(),
        handPalmNormalL: FWD_Z.clone(),
        handPalmNormalR: FWD_Z.clone(),
      },
      phaseIndex,
      contraction01: drive,
      cycle01,
    };
  },

  // 24. PRONE SCORPION TWIST (Face-Down Wide-T Arms Sweeping Heel Across Opposite Hip)
  scorpion_twist: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const sw = Math.cos(cycle01 * Math.PI * 2);
    const lCross = Math.max(0, sw);
    const rCross = Math.max(0, -sw);
    const hipRoll = sw * 0.78;

    const pelvis = new THREE.Vector3(0, 0.18 + Math.abs(sw) * 0.06, -0.12);
    const ribcage = new THREE.Vector3(0, 0.18, 0.3);
    const head = new THREE.Vector3(0, 0.2, 0.5);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        pelvisForward: new THREE.Vector3(Math.sin(hipRoll), -Math.cos(hipRoll), 0).normalize(),
        pelvisRight: new THREE.Vector3(-Math.cos(hipRoll), -Math.sin(hipRoll), 0).normalize(),
        handL: new THREE.Vector3(0.68, 0.045, 0.28),
        handR: new THREE.Vector3(-0.68, 0.045, 0.28),
        footL: new THREE.Vector3(
          0.14 - lCross * 0.56,
          0.095 + lCross * 0.18 + Math.sin(lCross * Math.PI) * 0.14,
          -0.94 + lCross * 0.46,
        ),
        footR: new THREE.Vector3(
          -0.14 + rCross * 0.56,
          0.095 + rCross * 0.18 + Math.sin(rCross * Math.PI) * 0.14,
          -0.94 + rCross * 0.46,
        ),
        elbowPoleL: new THREE.Vector3(0, 0.2, -0.98).normalize(),
        elbowPoleR: new THREE.Vector3(0, 0.2, -0.98).normalize(),
        // Resting leg lies straight on the mat; sweeping scorpion leg bends knee laterally-outward
        // following pelvis roll so kneecap NEVER bends backwards or clips below the floor!
        kneePoleL: new THREE.Vector3(0.92 - lCross * 0.12, -0.08 + lCross * 0.34, -0.1).normalize(),
        kneePoleR: new THREE.Vector3(
          -0.92 + rCross * 0.12,
          -0.08 + rCross * 0.34,
          -0.1,
        ).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handForwardL: new THREE.Vector3(1, 0, 0),
        handForwardR: new THREE.Vector3(-1, 0, 0),
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
      },
      phaseIndex,
      contraction01: Math.abs(sw),
      cycle01,
    };
  },

  // 25. TABLETOP CRAB REACH (Flat Planted Feet + Reverse Bridge + Overhead Arching Reach)
  crab_reach: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    // Steady controlled mobility tempo with soft turnarounds (1 = tabletop bridge + overhead arch, 0 = crab sit)
    const tri = cycle01 < 0.5 ? 1 - cycle01 * 2 : (cycle01 - 0.5) * 2;
    const bridge = 0.65 * tri + 0.35 * easeInOut(tri);
    const pelvis = new THREE.Vector3(0, 0.18 + bridge * 0.31, 0.06);
    const ribcage = new THREE.Vector3(0, 0.44 + bridge * 0.09, -0.28 - bridge * 0.09);
    const { spineDir, torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
      0,
    );
    const head = ribcage.clone().addScaledVector(spineDir, 0.2);
    const headForward = torsoForward.clone().addScaledVector(spineDir, -0.25).normalize();

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        // Right hand planted firmly behind hips; left arm guards front of chest at bottom crab sit, then sweeps overhead in bridge
        handR: new THREE.Vector3(-0.22, 0.032, -0.36),
        handL: new THREE.Vector3(
          0.16 + Math.sin(bridge * Math.PI) * 0.2 - bridge * 0.1,
          0.42 + bridge * 0.62,
          0.06 - bridge * 0.54,
        ),
        footL: new THREE.Vector3(0.18, 0.055, 0.56),
        footR: new THREE.Vector3(-0.18, 0.055, 0.56),
        footForwardL: FWD_Z.clone(),
        footForwardR: FWD_Z.clone(),
        elbowPoleL: new THREE.Vector3(0.55, -0.25 + bridge * 0.45, -0.78).normalize(),
        elbowPoleR: new THREE.Vector3(-0.25, 0.2, -0.94).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.85, 0.5).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.85, 0.5).normalize(),
        headForward,
        handPostureR: 'flat',
        handForwardR: new THREE.Vector3(0, 0, -1),
        handPalmNormalR: UP.clone(),
        handPostureL: 'neutral',
      },
      phaseIndex,
      contraction01: bridge,
      cycle01,
    };
  },

  // 26. QUADRUPED WRIST MOBILITY ROCKS (Straight Arms + Palms Glued Flat Rocking Gently Over Wrists)
  wrist_mobility_rock: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const fwd = depth; // 0 = rocked gently back, 1 = shoulders leaning forward over fingertips
    const pose = makeQuadrupedPose(0);
    const shiftZ = -0.07 + fwd * 0.2;
    pose.pelvis.set(0, 0.53, -0.26 + shiftZ);
    pose.ribcage.set(0, 0.545, 0.18 + shiftZ);
    pose.head.set(0, 0.565, 0.38 + shiftZ);
    pose.spineMid = new THREE.Vector3(0, 0.538, -0.04 + shiftZ);
    pose.handL.set(0.19, 0.032, 0.22);
    pose.handR.set(-0.19, 0.032, 0.22);
    pose.handPalmNormalL = UP.clone();
    pose.handPalmNormalR = UP.clone();
    pose.footL.set(0.13, 0.175, -0.66);
    pose.footR.set(-0.13, 0.175, -0.66);
    pose.footForwardL = new THREE.Vector3(0, -0.88, 0.47).normalize();
    pose.footForwardR = new THREE.Vector3(0, -0.88, 0.47).normalize();
    return { pose, phaseIndex, contraction01: fwd, cycle01 };
  },
};
