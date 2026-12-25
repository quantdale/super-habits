import * as THREE from 'three';
import { solveTwoBoneIK } from '@/reboot/workout/studio3d/rigSolver';
import { RIG_DIMS, type RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  aimArm,
  aimLeg,
  applyBarGrip,
  computeCurvedSpineMid,
  easeInOut,
  makeQuadrupedPose,
  makeSeatedBase,
  makeStandingBase,
  mirrorX,
  positionBandBetween,
  positionCableDHandle,
  positionCableRope,
  positionCableStrands,
  positionKettlebellAtHand,
  positionRingsAt,
  swingPhase,
  syncDualDumbbellsToGrip,
  syncDumbbellToGrip,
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
  | 'wrist_mobility_rock'
  | 'couch_stretch'
  | 'standing_hip_cars'
  | 'quadruped_hip_circles'
  | 'kneeling_adductor_rockback'
  | 'standing_kb_hip_flexor_march'
  | 'seated_hip_flexor_lifts'
  | 'seated_pancake_side_bend'
  | 'ninety_ninety_good_morning'
  | 'half_kneeling_hamstring_rock'
  | 'reverse_tabletop_bridge'
  | 'back_bridge_arch'
  | 'kneeling_camel_backbend'
  | 'supine_butterfly_stretch'
  | 'prone_hip_windshield_wipers'
  | 'seated_figure_four_stretch'
  | 'duck_walk'
  | 'standing_leg_swings'
  | 'wide_forward_fold_sway'
  | 'single_leg_balance_hold'
  | 'quadruped_rock_back'
  | 'seated_cat_cow'
  | 'wall_t_spine_rotation'
  | 'behind_back_chest_opener'
  | 'bar_assisted_ql_stretch'
  | 'ankle_circles_rocks'
  | 'kneeling_tibialis_toe_stretch'
  | 'stair_calf_stretch'
  | 'plantar_foot_rolling'
  | 'half_kneeling_tibial_rotation'
  | 'scapular_push_up'
  | 'prone_shoulder_swimmers'
  | 'prone_90_90_shoulder_rotation'
  | 'prone_handcuff_retraction'
  | 'prone_serrano_press'
  | 'seated_db_external_rotation'
  | 'supine_db_internal_rotation'
  | 'cable_90_90_external_rotation'
  | 'cable_face_pull_to_y_raise'
  | 'cable_diagonal_flexion'
  | 'banded_serratus_hug'
  | 'prone_dowel_pass_through'
  | 'lateral_dead_hang'
  | 'ring_t_raise';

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

  // 27. WALL COUCH STRETCH (back shin vertically against studioWall, front foot in tall lunge!)
  couch_stretch: ({ cycle01, phaseIndex, eq }) => {
    eq.use('studioWall');
    eq.floorMat.visible = true;
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.025;
    const pelvis = new THREE.Vector3(0, 0.48 + breathe, -0.06 + breathe * 0.6);
    const ribcage = new THREE.Vector3(0, 0.92 + breathe, -0.08);
    const head = new THREE.Vector3(0, 1.12 + breathe, -0.08);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 0, 1),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.08, 0.88 + breathe, 0.14),
        handR: new THREE.Vector3(-0.08, 0.88 + breathe, 0.14),
        handPostureL: 'fist',
        handPostureR: 'fist',
        footL: new THREE.Vector3(0.18, 0, 0.36),
        footR: new THREE.Vector3(-0.14, 0.44, -0.3),
        footForwardR: new THREE.Vector3(0, 0.92, -0.38).normalize(),
        elbowPoleL: new THREE.Vector3(0.65, -0.55, -0.52).normalize(),
        elbowPoleR: new THREE.Vector3(-0.65, -0.55, -0.52).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.25, 0.96).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.96, 0.28).normalize(),
      },
      phaseIndex,
      contraction01: 0.78,
      cycle01,
    };
  },

  // 28. STANDING HIP CARs (360° hip circle!)
  standing_hip_cars: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const pose = makeStandingBase(0.88, 0, 0.14);
    pose.footL.set(0.12, 0, 0.02);
    const flex = Math.max(0, Math.sin(ph));
    const abd = 0.5 - 0.5 * Math.cos(ph);
    const back = Math.max(0, -Math.sin(ph));
    pose.footR.set(-0.14 - abd * 0.28, 0.14 + flex * 0.32 + abd * 0.14, 0.24 * flex - 0.3 * back);
    pose.kneePoleR.set(-0.2 - abd * 0.78, 0.45 * flex + 0.15, 0.85 - back * 0.95).normalize();
    pose.handL.set(0.38, 1.12, 0.06);
    pose.handR.set(-0.38, 1.12, 0.06);
    pose.handPostureL = 'fist';
    pose.handPostureR = 'fist';
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.25 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.75 ? 2 : 3;
    return { pose, phaseIndex, contraction01: 0.75, cycle01 };
  },

  // 29. QUADRUPED HIP CIRCLES
  quadruped_hip_circles: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const pose = makeQuadrupedPose(0);
    pose.pelvis.y = 0.52;
    pose.ribcage.y = 0.54;
    pose.head.y = 0.56;
    const up = Math.sin(ph);
    const out = 0.5 - 0.5 * Math.cos(ph);
    pose.footR.set(
      -0.16 - out * 0.36,
      0.16 + Math.max(0, up) * 0.42 + out * 0.18,
      -0.62 - up * 0.14,
    );
    pose.kneePoleR.set(-0.1 - out * 0.88, -0.6 + Math.max(0, up) * 0.85, 0.2).normalize();
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.25 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.75 ? 2 : 3;
    return { pose, phaseIndex, contraction01: 0.78, cycle01 };
  },

  // 30. KNEELING ADDUCTOR ROCKBACKS (one leg extended laterally, rocking hips back!)
  kneeling_adductor_rockback: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const rock = depth;
    const pose = makeQuadrupedPose(0);
    const zShift = -rock * 0.26;
    pose.pelvis.set(0, 0.52 - rock * 0.16, -0.22 + zShift);
    pose.ribcage.set(0, 0.54 - rock * 0.12, 0.22 + zShift);
    pose.head.set(0, 0.56 - rock * 0.1, 0.42 + zShift);
    pose.spineMid = new THREE.Vector3(0, 0.53 - rock * 0.14, zShift);
    pose.handL.set(0.19, 0.032, 0.26);
    pose.handR.set(-0.19, 0.032, 0.26);
    // Right leg extended straight out to -X side!
    pose.footR.set(-0.78, 0.04, -0.2);
    pose.footForwardR = new THREE.Vector3(-0.2, 0.2 + rock * 0.65, 0.92).normalize();
    pose.kneePoleR.set(-0.2, 0.9, 0.38).normalize();
    pose.footL.set(0.13, 0.14, -0.66);
    return { pose, phaseIndex, contraction01: rock, cycle01 };
  },

  // 31. STANDING KETTLEBELL HIP FLEXOR MARCH (foot hooked through kettlebell lifting knee high!)
  standing_kb_hip_flexor_march: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.kettlebell.visible = true;
    const lift = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.14);
    pose.footL.set(0.13, 0, 0.02);
    pose.footR.set(-0.14, 0.27 + lift * 0.23, 0.12 + lift * 0.22);
    pose.footForwardR = new THREE.Vector3(0, 0.38, 0.92).normalize();
    pose.kneePoleR.set(-0.06, 0.4 + lift * 0.4, 0.9).normalize();
    pose.handL.set(0.32, 1.06, 0.08);
    pose.handR.set(-0.32, 1.06, 0.08);
    pose.handPostureL = 'fist';
    pose.handPostureR = 'fist';
    positionKettlebellAtHand(
      eq.kettlebell,
      new THREE.Vector3(-0.14, pose.footR.y + 0.03, pose.footR.z + 0.1),
      UP,
      FWD_Z,
    );
    return { pose, phaseIndex, contraction01: lift, cycle01 };
  },

  // 32. SEATED STRAIGHT-LEG HIP FLEXOR LIFTS (straight leg arcing cleanly over midline!)
  seated_hip_flexor_lifts: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const arc = Math.sin(ph);
    const lift = Math.abs(Math.sin(ph * 2)) * 0.24 + 0.04;
    const pelvis = new THREE.Vector3(0, 0.125, -0.18);
    const ribcage = new THREE.Vector3(0, 0.56, -0.14);
    const head = new THREE.Vector3(0, 0.76, -0.12);
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.25 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.75 ? 2 : 3;
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.08, 0.996).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.26, 0.032, -0.16),
        handR: new THREE.Vector3(-0.26, 0.032, -0.16),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
        footL: new THREE.Vector3(0.14, 0.08, 0.64),
        footR: new THREE.Vector3(-0.16 - arc * 0.18, 0.08 + lift, 0.62),
        footForwardL: new THREE.Vector3(0, 0.7, 0.71).normalize(),
        footForwardR: new THREE.Vector3(0, 0.7, 0.71).normalize(),
        elbowPoleL: new THREE.Vector3(0.3, 0.1, -0.94).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, 0.1, -0.94).normalize(),
        kneePoleL: UP.clone(),
        kneePoleR: UP.clone(),
      },
      phaseIndex,
      contraction01: lift / 0.28,
      cycle01,
    };
  },

  // 33. SEATED STRADDLE & PANCAKE SIDE BEND (wide straddle alternating side reaches!)
  seated_pancake_side_bend: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const wave = Math.sin(cycle01 * Math.PI * 2); // +1 left bend, -1 right bend
    const sideLean = wave * 0.58;
    const pelvis = new THREE.Vector3(0, 0.125, -0.14);
    const spine = new THREE.Vector3(Math.sin(sideLean), Math.cos(sideLean), 0.14).normalize();
    const ribcage = pelvis.clone().addScaledVector(spine, 0.44);
    const head = pelvis.clone().addScaledVector(spine, 0.64);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
    );
    const handL =
      wave >= 0
        ? new THREE.Vector3(0.46, 0.14, 0.36)
        : ribcage.clone().add(new THREE.Vector3(-0.34, 0.36, 0.12));
    const handR =
      wave <= 0
        ? new THREE.Vector3(-0.46, 0.14, 0.36)
        : ribcage.clone().add(new THREE.Vector3(0.34, 0.36, 0.12));
    // Blend smoothly through center so hands never jump at wave === 0!
    const tL = Math.max(0, wave);
    const tR = Math.max(0, -wave);
    const smoothHandL = new THREE.Vector3(
      THREE.MathUtils.lerp(0.34, 0.48, tL) - tR * 0.42,
      THREE.MathUtils.lerp(0.56, 0.16, tL) + tR * 0.36,
      0.16 + tL * 0.22,
    );
    const smoothHandR = new THREE.Vector3(
      THREE.MathUtils.lerp(-0.34, -0.48, tR) + tL * 0.42,
      THREE.MathUtils.lerp(0.56, 0.16, tR) + tL * 0.36,
      0.16 + tR * 0.22,
    );
    void handL;
    void handR;
    const phaseIndex = swingPhase(cycle01);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: smoothHandL,
        handR: smoothHandR,
        handPostureL: 'neutral',
        handPostureR: 'neutral',
        footL: new THREE.Vector3(0.58, 0.08, 0.44),
        footR: new THREE.Vector3(-0.58, 0.08, 0.44),
        footForwardL: new THREE.Vector3(0.45, 0.7, 0.55).normalize(),
        footForwardR: new THREE.Vector3(-0.45, 0.7, 0.55).normalize(),
        elbowPoleL: new THREE.Vector3(0.55, 0.3, -0.78).normalize(),
        elbowPoleR: new THREE.Vector3(-0.55, 0.3, -0.78).normalize(),
        kneePoleL: new THREE.Vector3(0.3, 0.94, 0.15).normalize(),
        kneePoleR: new THREE.Vector3(-0.3, 0.94, 0.15).normalize(),
      },
      phaseIndex,
      contraction01: Math.abs(wave),
      cycle01,
    };
  },

  // 34. SEATED 90/90 GOOD MORNING (hinging tall flat chest forward over 90/90 front shin!)
  ninety_ninety_good_morning: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const fold = depth;
    const pelvis = new THREE.Vector3(0, 0.13, -0.06);
    const lean = 0.08 + fold * 0.86;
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
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: head.clone().add(new THREE.Vector3(0.16, -0.02, 0.04)),
        handR: head.clone().add(new THREE.Vector3(-0.16, -0.02, 0.04)),
        handPostureL: 'flat',
        handPostureR: 'flat',
        footL: new THREE.Vector3(-0.14, 0.06, 0.44),
        footR: new THREE.Vector3(-0.48, 0.06, -0.4),
        footForwardL: new THREE.Vector3(-0.8, 0.2, 0.55).normalize(),
        footForwardR: new THREE.Vector3(-0.6, 0.2, -0.76).normalize(),
        elbowPoleL: new THREE.Vector3(0.85, 0.1, -0.5).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.1, -0.5).normalize(),
        kneePoleL: new THREE.Vector3(0.88, 0.2, 0.42).normalize(),
        kneePoleR: new THREE.Vector3(-0.9, 0.2, 0.36).normalize(),
      },
      phaseIndex,
      contraction01: fold,
      cycle01,
    };
  },

  // 35. HALF-KNEELING HIP FLEXOR TO HAMSTRING ROCK
  half_kneeling_hamstring_rock: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const back = depth; // 0 = forward hip-flexor lunge, 1 = hips over the rear heel, front leg long
    // The hips swing on the planted rear knee
    const kneeZ = -0.12;
    const swing = 0.6 - back * 1.5;
    const pelvis = new THREE.Vector3(
      0,
      0.07 + Math.cos(swing) * RIG_DIMS.thigh,
      kneeZ + Math.sin(swing) * RIG_DIMS.thigh,
    );
    const lean = 0.02 + back * 0.86;
    const spine = new THREE.Vector3(0, Math.cos(lean), Math.sin(lean));
    const onKnee = new THREE.Vector3(0.2, 0.5, 0.3);
    const besideShin = new THREE.Vector3(0.3, 0.08, 0.08);
    const handL = onKnee.clone().lerp(besideShin, back);
    const pose: RigPose = {
      pelvis,
      ribcage: pelvis.clone().addScaledVector(spine, 0.44),
      head: pelvis.clone().addScaledVector(spine, 0.64),
      torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL,
      handR: new THREE.Vector3(0.1, 0.5, 0.3).lerp(mirrorX(besideShin), back),
      handPostureL: 'flat',
      handPostureR: 'flat',
      footL: new THREE.Vector3(0.15, 0, 0.36),
      footForwardL: new THREE.Vector3(0, back * 0.75, 1).normalize(),
      footR: new THREE.Vector3(-0.13, 0.06, kneeZ - 0.4),
      footForwardR: new THREE.Vector3(0, -0.35, -0.94).normalize(),
      elbowPoleL: new THREE.Vector3(0.65, 0.1, -0.75).normalize(),
      elbowPoleR: new THREE.Vector3(-0.65, 0.1, -0.75).normalize(),
      kneePoleL: new THREE.Vector3(0.06, 0.6, 0.8).normalize(),
      kneePoleR: new THREE.Vector3(0, -0.6, 0.8).normalize(),
    };
    return { pose, phaseIndex, contraction01: Math.abs(back - 0.5) * 2, cycle01 };
  },

  // 36. REVERSE TABLETOP BRIDGE (both feet planted, driving hips flat into open-chest tabletop!)
  reverse_tabletop_bridge: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const lift = 1 - depth;
    const pelvisY = 0.16 + lift * 0.32;
    const ribY = 0.42 + lift * 0.08;
    const pelvis = new THREE.Vector3(0, pelvisY, 0.1);
    const ribcage = new THREE.Vector3(0, ribY, -0.32);
    const head = new THREE.Vector3(0, ribY + 0.1, -0.5);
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
        handL: new THREE.Vector3(0.22, 0.032, -0.38),
        handR: new THREE.Vector3(-0.22, 0.032, -0.38),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
        handForwardL: new THREE.Vector3(0, 0, -1),
        handForwardR: new THREE.Vector3(0, 0, -1),
        footL: new THREE.Vector3(0.16, 0, 0.56),
        footR: new THREE.Vector3(-0.16, 0, 0.56),
        elbowPoleL: new THREE.Vector3(0.2, 0.2, -0.96).normalize(),
        elbowPoleR: new THREE.Vector3(-0.2, 0.2, -0.96).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.9, 0.42).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.9, 0.42).normalize(),
      },
      phaseIndex,
      contraction01: lift,
      cycle01,
    };
  },

  // 37. FULL BACK BRIDGE (WHEEL POSE)
  back_bridge_arch: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const arch = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.2 + arch * 0.48, 0.14);
    const ribcage = new THREE.Vector3(0, 0.16 + arch * 0.42, -0.28);
    const spineMid = new THREE.Vector3(0, (pelvis.y + ribcage.y) * 0.5 + arch * 0.075, -0.07);
    const head = new THREE.Vector3(0, ribcage.y - 0.08, -0.46);
    return {
      pose: {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 0.98, 0.16).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.22, 0.032, -0.44),
        handR: new THREE.Vector3(-0.22, 0.032, -0.44),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
        handForwardL: FWD_Z.clone(),
        handForwardR: FWD_Z.clone(),
        footL: new THREE.Vector3(0.18, 0, 0.54),
        footR: new THREE.Vector3(-0.18, 0, 0.54),
        elbowPoleL: new THREE.Vector3(0.22, 0.35, -0.91).normalize(),
        elbowPoleR: new THREE.Vector3(-0.22, 0.35, -0.91).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.85, 0.52).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.85, 0.52).normalize(),
      },
      phaseIndex,
      contraction01: arch,
      cycle01,
    };
  },

  // 38. KNEELING CAMEL BACKBEND (tall kneel arching chest open, reaching hands back toward heels!)
  kneeling_camel_backbend: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const arch = 1 - depth;
    const kneeZ = 0.22;
    const pelvis = new THREE.Vector3(0, 0.5, kneeZ + arch * 0.08);
    const lean = -arch * 0.62;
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
    const spineMid = computeCurvedSpineMid(pelvis, ribcage, torsoForward, arch * 0.065);
    return {
      pose: {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward,
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.2, 0.5 - arch * 0.24, kneeZ - 0.1 - arch * 0.24),
        handR: new THREE.Vector3(-0.2, 0.5 - arch * 0.24, kneeZ - 0.1 - arch * 0.24),
        handPostureL: 'neutral',
        handPostureR: 'neutral',
        footL: new THREE.Vector3(0.15, 0.06, kneeZ - 0.42),
        footR: new THREE.Vector3(-0.15, 0.06, kneeZ - 0.42),
        footForwardL: new THREE.Vector3(0, -0.25, -0.97).normalize(),
        footForwardR: new THREE.Vector3(0, -0.25, -0.97).normalize(),
        elbowPoleL: new THREE.Vector3(0.45, -0.2, -0.87).normalize(),
        elbowPoleR: new THREE.Vector3(-0.45, -0.2, -0.87).normalize(),
        kneePoleL: new THREE.Vector3(0.05, -0.2, 0.98).normalize(),
        kneePoleR: new THREE.Vector3(-0.05, -0.2, 0.98).normalize(),
      },
      phaseIndex,
      contraction01: arch,
      cycle01,
    };
  },

  // 39. SUPINE BUTTERFLY GROIN STRETCH
  supine_butterfly_stretch: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const breathe = 0.5 - 0.5 * Math.cos(cycle01 * Math.PI * 2);
    const pose: RigPose = {
      pelvis: new THREE.Vector3(0, 0.125, 0.12),
      ribcage: new THREE.Vector3(0, 0.135, -0.32),
      head: new THREE.Vector3(0, 0.155, -0.52),
      torsoForward: UP.clone(),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL: new THREE.Vector3(0.38, 0.045, -0.18),
      handR: new THREE.Vector3(-0.38, 0.045, -0.18),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: UP.clone(),
      handPalmNormalR: UP.clone(),
      footL: new THREE.Vector3(),
      footR: new THREE.Vector3(),
      elbowPoleL: new THREE.Vector3(0.85, 0.1, -0.5).normalize(),
      elbowPoleR: new THREE.Vector3(-0.85, 0.1, -0.5).normalize(),
      kneePoleL: new THREE.Vector3(0.95, 0.28 - breathe * 0.16, 0.1).normalize(),
      kneePoleR: new THREE.Vector3(-0.95, 0.28 - breathe * 0.16, 0.1).normalize(),
    };
    // Knees fall out to the sides, soles together on the midline
    const thigh = new THREE.Vector3(0.82, 0.36 - breathe * 0.22, 0.54).normalize();
    const shin = new THREE.Vector3(-0.92, -0.32 + breathe * 0.2, 0.3).normalize();
    const toes = new THREE.Vector3(0, 0.3, 0.95);
    aimLeg(pose, 'L', thigh, shin, toes);
    aimLeg(pose, 'R', mirrorX(thigh), mirrorX(shin), toes);
    return { pose, phaseIndex, contraction01: 0.65 + breathe * 0.25, cycle01 };
  },

  // 40. PRONE HIP WINDSHIELD WIPERS (face-down knees bent 90°, rocking shins smoothly side to side!)
  prone_hip_windshield_wipers: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const sway = Math.sin(cycle01 * Math.PI * 2) * 0.72;
    const pelvis = new THREE.Vector3(0, 0.145, -0.02);
    const ribcage = new THREE.Vector3(0, 0.155, 0.42);
    const head = new THREE.Vector3(0, 0.17, 0.62);
    const shinLen = 0.42;
    const phaseIndex = swingPhase(cycle01);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.12, 0.06, 0.66),
        handR: new THREE.Vector3(-0.12, 0.06, 0.66),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
        footL: new THREE.Vector3(
          0.2 + Math.sin(sway) * shinLen,
          0.1 + Math.cos(sway) * shinLen,
          -0.44,
        ),
        footR: new THREE.Vector3(
          -0.2 + Math.sin(sway) * shinLen,
          0.1 + Math.cos(sway) * shinLen,
          -0.44,
        ),
        elbowPoleL: new THREE.Vector3(0.92, 0.15, 0.35).normalize(),
        elbowPoleR: new THREE.Vector3(-0.92, 0.15, 0.35).normalize(),
        kneePoleL: new THREE.Vector3(0.15, -0.98, 0).normalize(),
        kneePoleR: new THREE.Vector3(-0.15, -0.98, 0).normalize(),
        headForward: new THREE.Vector3(0, -0.95, 0.3).normalize(),
      },
      phaseIndex,
      contraction01: Math.abs(Math.sin(cycle01 * Math.PI * 2)),
      cycle01,
    };
  },

  // 41. SEATED FIGURE-FOUR GLUTE STRETCH (bench-seated figure-4 hinge!)
  seated_figure_four_stretch: ({ cycle01, phaseIndex, eq }) => {
    eq.flatBench.visible = true;
    const fold = 0.5 - 0.5 * Math.cos(cycle01 * Math.PI * 2);
    const lean = 0.12 + fold * 0.42;
    const pose = makeSeatedBase(0.5, 0.12, lean, 0.56, 0.16);
    pose.footL.set(0.16, 0, 0.54);
    pose.footR.set(0.15, 0.49, 0.52);
    pose.footForwardR = new THREE.Vector3(0.85, 0.2, 0.48).normalize();
    pose.kneePoleR.set(-0.92, 0.25, 0.3).normalize();
    pose.handL.set(0.18, 0.54, 0.5);
    pose.handR.set(-0.24, 0.52, 0.44);
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    return { pose, phaseIndex, contraction01: 0.5 + fold * 0.5, cycle01 };
  },

  // 42. DEEP SQUAT DUCK WALK (low deep squat alternating steps!)
  duck_walk: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const sL = Math.cos(ph);
    const sR = -sL;
    const pelvisY = 0.34 + Math.abs(Math.sin(ph)) * 0.025;
    const pose = makeStandingBase(pelvisY, 0.36, 0.2);
    pose.pelvis.z = -0.14;
    pose.ribcage.z += -0.14;
    pose.head.z += -0.14;
    // Heels stay high; the foot that swings forward clears the floor
    pose.footL.set(0.19, 0.055 + Math.max(0, -Math.sin(ph)) * 0.07, sL * 0.15);
    pose.footR.set(-0.19, 0.055 + Math.max(0, Math.sin(ph)) * 0.07, sR * 0.15);
    pose.footForwardL = new THREE.Vector3(0.12, -0.34, 0.93).normalize();
    pose.footForwardR = mirrorX(pose.footForwardL);
    pose.handL.set(0.16, pelvisY + 0.3, 0.36);
    pose.handR.set(-0.16, pelvisY + 0.3, 0.36);
    pose.handPostureL = 'fist';
    pose.handPostureR = 'fist';
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.25 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.75 ? 2 : 3;
    return { pose, phaseIndex, contraction01: 0.78, cycle01 };
  },

  // 43. STANDING CROSS-BODY & STRAIGHT-LEG SWINGS
  standing_leg_swings: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const sw = Math.sin(ph); // +1 high front kick, -1 back hip extension!
    const pose = makeStandingBase(0.88, 0.04, 0.14);
    pose.footL.set(0.13, 0, 0.02);
    // A long leg from the hip, drifting across the body at the top of the kick
    const ang = 0.38 + sw * 0.86;
    const clear = Math.max(0, 1 - (ang / 0.5) ** 2) * 0.36; // soft knee as the foot passes the floor
    const swing = (a: number) =>
      new THREE.Vector3(Math.max(0, Math.sin(ang)) * 0.24, -Math.cos(a), Math.sin(a));
    aimLeg(
      pose,
      'R',
      swing(ang + clear / 2),
      swing(ang - clear / 2),
      new THREE.Vector3(0, Math.sin(ang + 0.1), Math.cos(ang + 0.1)),
    );
    pose.handL.set(0.42, 1.12, 0.16);
    pose.handR.set(-0.42, 1.12, 0.16);
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    const phaseIndex = swingPhase(cycle01);
    return { pose, phaseIndex, contraction01: Math.abs(sw), cycle01 };
  },

  // 44. WIDE-STANCE FORWARD FOLD SWAY
  wide_forward_fold_sway: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const sway = Math.sin(cycle01 * Math.PI * 2) * 0.26;
    const pelvis = new THREE.Vector3(sway * 0.3, 0.8, -0.14);
    const ribcage = new THREE.Vector3(sway, 0.51, 0.17);
    const head = new THREE.Vector3(sway * 1.3, 0.37, 0.3);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.73, -0.68).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(sway * 1.2 + 0.16, 0.09, 0.24),
        handR: new THREE.Vector3(sway * 1.2 - 0.16, 0.09, 0.24),
        handPostureL: 'neutral',
        handPostureR: 'neutral',
        footL: new THREE.Vector3(0.48, 0, -0.04),
        footR: new THREE.Vector3(-0.48, 0, -0.04),
        elbowPoleL: new THREE.Vector3(0.5, 0.2, -0.84).normalize(),
        elbowPoleR: new THREE.Vector3(-0.5, 0.2, -0.84).normalize(),
        kneePoleL: new THREE.Vector3(0.2, 0.1, 0.97).normalize(),
        kneePoleR: new THREE.Vector3(-0.2, 0.1, 0.97).normalize(),
      },
      phaseIndex: swingPhase(cycle01),
      contraction01: Math.abs(Math.sin(cycle01 * Math.PI * 2)),
      cycle01,
    };
  },

  // 45. SINGLE-LEG BALANCE HOLD (stork tripod balance with free knee held at hip height!)
  single_leg_balance_hold: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const sway = Math.sin(cycle01 * Math.PI * 2) * 0.015;
    const pose = makeStandingBase(0.88 + sway, 0, 0.14);
    pose.footL.set(0.12, 0, 0.02);
    pose.footR.set(-0.14, 0.44 + sway, 0.26);
    pose.kneePoleR.set(-0.08, 0.55, 0.83).normalize();
    pose.handL.set(0.38, 1.08 + sway, 0.06);
    pose.handR.set(-0.38, 1.08 + sway, 0.06);
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    return { pose, phaseIndex, contraction01: 0.75, cycle01 };
  },

  // 46. QUADRUPED HIP ROCK-BACK
  quadruped_rock_back: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const pose = makeQuadrupedPose(0);
    // Hands and knees stay planted while the hips travel back to the heels
    const kneeZ = -0.27;
    const swing = 0.1 - depth * 1.13;
    pose.pelvis.set(
      0,
      0.07 + Math.cos(swing) * RIG_DIMS.thigh,
      kneeZ + Math.sin(swing) * RIG_DIMS.thigh,
    );
    const pitch = 0.09 - depth * 0.24;
    pose.ribcage.set(
      0,
      pose.pelvis.y + Math.sin(pitch) * 0.44,
      pose.pelvis.z + Math.cos(pitch) * 0.44,
    );
    pose.head.set(0, pose.ribcage.y + 0.02 * (1 - depth), pose.ribcage.z + 0.2);
    pose.spineMid = undefined;
    pose.torsoForward.set(0, -Math.cos(pitch), Math.sin(pitch));
    pose.handL.set(0.2, 0.032, 0.26);
    pose.handR.set(-0.2, 0.032, 0.26);
    pose.footL.set(0.16, 0.08, kneeZ - 0.4);
    pose.footR.set(-0.16, 0.08, kneeZ - 0.4);
    return { pose, phaseIndex, contraction01: depth, cycle01 };
  },

  // 47. SEATED CAT-COW (bench-seated spinal flexion and extension wave!)
  seated_cat_cow: ({ cycle01, eq }) => {
    eq.flatBench.visible = true;
    const wave = Math.sin(cycle01 * Math.PI * 2); // +1 cow arch, -1 cat round!
    const pose = makeSeatedBase(0.5, 0.06, -wave * 0.16, 0.48, 0.18);
    pose.spineMid = computeCurvedSpineMid(
      pose.pelvis,
      pose.ribcage,
      pose.torsoForward,
      wave * 0.068,
    );
    pose.handL.set(0.18, 0.56, 0.42);
    pose.handR.set(-0.18, 0.56, 0.42);
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    const phaseIndex = swingPhase(cycle01);
    return { pose, phaseIndex, contraction01: Math.abs(wave), cycle01 };
  },

  // 48. WALL THORACIC SPINE ROTATION (half-kneeling sweeping outer arm wide open!)
  wall_t_spine_rotation: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    // The wall stands beside the raised inside knee, which presses on it to lock the hips
    const wall = eq.use('studioWall');
    wall.root.position.set(0.14, 0, 0);
    wall.root.rotation.y = Math.PI / 2;
    const open = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.49, -0.06);
    const ribcage = new THREE.Vector3(0, 0.93, -0.06);
    const yaw = open * 1.05;
    const pose: RigPose = {
      pelvis,
      ribcage,
      head: new THREE.Vector3(0, 1.13, -0.06),
      torsoForward: new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)),
      torsoRight: new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw)),
      pelvisForward: FWD_Z.clone(),
      pelvisRight: new THREE.Vector3(-1, 0, 0),
      shoulderLiftL: 0,
      shoulderLiftR: 0,
      handL: new THREE.Vector3(),
      handR: new THREE.Vector3(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      footL: new THREE.Vector3(0.15, 0.06, -0.48),
      footForwardL: new THREE.Vector3(0, -0.35, -0.94).normalize(),
      footR: new THREE.Vector3(-0.17, 0, 0.36),
      elbowPoleL: new THREE.Vector3(0.3, -0.9, -0.3).normalize(),
      elbowPoleR: new THREE.Vector3(-0.3, -0.9, -0.3).normalize(),
      kneePoleL: new THREE.Vector3(0, -0.96, 0.28).normalize(),
      kneePoleR: new THREE.Vector3(-0.05, 0.3, 0.95).normalize(),
      headForward: new THREE.Vector3(Math.sin(yaw * 1.4), 0, Math.cos(yaw * 1.4)),
    };
    // The inside arm keeps reaching forward while the outside one sweeps open into a T
    const still = new THREE.Vector3(0.06, 0, 1);
    const sweep = new THREE.Vector3(Math.sin(open * 2.45), 0, Math.cos(open * 2.45));
    aimArm(pose, 'R', still, still);
    aimArm(pose, 'L', sweep, sweep);
    return { pose, phaseIndex, contraction01: open, cycle01 };
  },

  // 49. BEHIND-THE-BACK CLASPED CHEST OPENER
  behind_back_chest_opener: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const lift = 0.5 - 0.5 * Math.cos(cycle01 * Math.PI * 2);
    const pose = makeStandingBase(0.88, -0.06 * lift, 0.16);
    pose.shoulderProtractL = -0.03 * lift;
    pose.shoulderProtractR = -0.03 * lift;
    pose.handL.set(0.06, 0.8 + lift * 0.16, -0.22 - lift * 0.12);
    pose.handR.set(-0.06, 0.8 + lift * 0.16, -0.22 - lift * 0.12);
    pose.handPostureL = 'fist';
    pose.handPostureR = 'fist';
    pose.elbowPoleL.set(0.55, 0.2, -0.81).normalize();
    pose.elbowPoleR.set(-0.55, 0.2, -0.81).normalize();
    return { pose, phaseIndex, contraction01: 0.5 + lift * 0.5, cycle01 };
  },

  // 50. BAR-ASSISTED QL LATERAL STRETCH (seated sideways gripping bar overhead leaning side-body!)
  bar_assisted_ql_stretch: ({ cycle01, phaseIndex, eq }) => {
    const smith = eq.use('smithRack');
    eq.floorMat.visible = true;
    const breathe = 0.5 - 0.5 * Math.cos(cycle01 * Math.PI * 2);
    const barY = 1.06;
    smith.bar.position.set(0, barY, 0.04);
    const leanX = 0.24 + breathe * 0.08;
    const pelvis = new THREE.Vector3(0.24, 0.13, -0.08);
    const ribcage = new THREE.Vector3(0.24 - leanX * 0.65, 0.55, -0.06);
    const head = new THREE.Vector3(0.24 - leanX * 0.9, 0.74, -0.05);
    const { torsoForward, torsoRight } = buildOrthoTorsoFrame(
      pelvis,
      ribcage,
      new THREE.Vector3(-1, 0, 0),
    );
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.14, barY, 0.04),
        handR: new THREE.Vector3(-0.08, barY, 0.04),
        handGripAxisL: X_GRIP,
        handGripAxisR: X_GRIP,
        footL: new THREE.Vector3(0.46, 0, 0.34),
        footR: new THREE.Vector3(0.12, 0, 0.42),
        elbowPoleL: new THREE.Vector3(0.6, 0.2, -0.77).normalize(),
        elbowPoleR: new THREE.Vector3(-0.6, 0.2, -0.77).normalize(),
        kneePoleL: new THREE.Vector3(0.55, 0.7, 0.45).normalize(),
        kneePoleR: new THREE.Vector3(-0.2, 0.7, 0.68).normalize(),
      },
      phaseIndex,
      contraction01: 0.72 + breathe * 0.2,
      cycle01,
    };
  },

  // 51. ANKLE CIRCLES & MOBILITY ROCKS (seated big-toe circular ankle CARs!)
  ankle_circles_rocks: ({ cycle01, eq }) => {
    eq.flatBench.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const pose = makeSeatedBase(0.5, 0.22, -0.04, 0.62, 0.16);
    pose.footL.set(0.16, 0.32, 0.86);
    pose.footForwardL = new THREE.Vector3(
      Math.sin(ph) * 0.52,
      Math.cos(ph) * 0.52,
      0.68,
    ).normalize();
    pose.footR.set(-0.22, 0, 0.62);
    pose.handL.set(0.24, 0.48, 0.22);
    pose.handR.set(-0.24, 0.48, 0.22);
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.25 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.75 ? 2 : 3;
    return { pose, phaseIndex, contraction01: 0.7, cycle01 };
  },

  // 52. KNEELING TIBIALIS & FOOT ARCH STRETCH (sitting on flat tops of feet, gently floating knees!)
  kneeling_tibialis_toe_stretch: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const float01 = 0.5 - 0.5 * Math.cos(cycle01 * Math.PI * 2);
    const pelvis = new THREE.Vector3(0, 0.24 + float01 * 0.04, -0.18);
    const ribcage = new THREE.Vector3(0, 0.67 + float01 * 0.04, -0.24);
    const head = new THREE.Vector3(0, 0.87 + float01 * 0.04, -0.26);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 0.14, 0.99).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, 0.04, -0.34),
        handR: new THREE.Vector3(-0.24, 0.04, -0.34),
        handPostureL: 'flat',
        handPostureR: 'flat',
        handPalmNormalL: UP.clone(),
        handPalmNormalR: UP.clone(),
        footL: new THREE.Vector3(0.14, 0.055, -0.26),
        footR: new THREE.Vector3(-0.14, 0.055, -0.26),
        footForwardL: new THREE.Vector3(0, -0.2, -0.98).normalize(),
        footForwardR: new THREE.Vector3(0, -0.2, -0.98).normalize(),
        elbowPoleL: new THREE.Vector3(0.2, 0.2, -0.96).normalize(),
        elbowPoleR: new THREE.Vector3(-0.2, 0.2, -0.96).normalize(),
        kneePoleL: new THREE.Vector3(0.06, 0.35 + float01 * 0.4, 0.9).normalize(),
        kneePoleR: new THREE.Vector3(-0.06, 0.35 + float01 * 0.4, 0.9).normalize(),
      },
      phaseIndex,
      contraction01: 0.5 + float01 * 0.4,
      cycle01,
    };
  },

  // 53. ELEVATED DEFICIT CALF STRETCH (forefoot on calfBlock, heel sinking deep below horizontal!)
  stair_calf_stretch: ({ cycle01, phaseIndex, eq }) => {
    eq.calfBlock.visible = true;
    eq.calfBlock.position.set(0, 0.066, 0.14);
    const sink = 0.5 - 0.5 * Math.cos(cycle01 * Math.PI * 2);
    const pelvisY = 0.94 - sink * 0.06;
    const pose = makeStandingBase(pelvisY, 0.08, 0.14);
    pose.footL.set(0.14, 0.12 - sink * 0.055, 0.04);
    pose.footForwardL = new THREE.Vector3(0, 0.22 + sink * 0.42, 0.92).normalize();
    pose.footR.set(-0.14, 0.18, -0.14);
    pose.handL.set(0.26, pelvisY + 0.04, 0.1);
    pose.handR.set(-0.26, pelvisY + 0.04, 0.1);
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    return { pose, phaseIndex, contraction01: 0.5 + sink * 0.45, cycle01 };
  },

  // 54. PLANTAR FOOT MYOFASCIAL ROLL (gliding foot arch smoothly across foamRoller!)
  plantar_foot_rolling: ({ cycle01, eq }) => {
    const roller = eq.use('foamRoller');
    roller.root.scale.set(0.45, 0.45, 0.45);
    const roll = Math.sin(cycle01 * Math.PI * 2) * 0.1;
    roller.root.position.set(0.14, 0.036, 0.24 + roll);
    const pose = makeStandingBase(0.87, 0.06, 0.14);
    pose.footR.set(-0.15, 0, -0.02);
    pose.footL.set(0.14, 0.08, 0.24 + roll * 0.7);
    pose.handL.set(0.24, 0.92, 0.06);
    pose.handR.set(-0.24, 0.92, 0.06);
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.25 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.75 ? 2 : 3;
    return { pose, phaseIndex, contraction01: 0.65, cycle01 };
  },

  // 55. HALF-KNEELING / SEATED TIBIAL INTERNAL ROTATION
  half_kneeling_tibial_rotation: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const rot = Math.sin(cycle01 * Math.PI * 2); // +1 = shin turned in, -1 = turned out
    const lean = 0.5;
    const pose = makeStandingBase(0.49, lean, 0.12);
    pose.pelvis.z = -0.04;
    pose.ribcage.z = -0.04 + 0.44 * Math.sin(lean);
    pose.head.z = -0.04 + 0.64 * Math.sin(lean);
    // The front foot turns about its heel while the hands hold the shin just below the knee
    pose.footL.set(0.1, 0.004, 0.34);
    pose.footForwardL = new THREE.Vector3(-Math.sin(rot * 0.55), 0.1, Math.cos(rot * 0.55));
    pose.kneePoleL.set(0.02, 0.3, 0.95).normalize();
    pose.footR.set(-0.13, 0.06, -0.48);
    pose.footForwardR = new THREE.Vector3(0, -0.35, -0.94).normalize();
    pose.kneePoleR.set(0, -0.96, 0.28).normalize();
    pose.handL.set(0.17, 0.42, 0.33);
    pose.handR.set(0.03, 0.42, 0.33);
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    pose.handPalmNormalL = new THREE.Vector3(1, 0, 0);
    pose.handPalmNormalR = new THREE.Vector3(-1, 0, 0);
    pose.handForwardL = new THREE.Vector3(0, -0.3, 1).normalize();
    pose.handForwardR = new THREE.Vector3(0, -0.3, 1).normalize();
    pose.elbowPoleL.set(0.9, -0.2, -0.4).normalize();
    pose.elbowPoleR.set(-0.9, -0.2, -0.4).normalize();
    pose.headForward = new THREE.Vector3(0, -0.6, 0.8);
    const phaseIndex = swingPhase(cycle01);
    return { pose, phaseIndex, contraction01: Math.abs(rot), cycle01 };
  },

  // 56. SCAPULAR PUSH-UP (rigid high plank protracting and retracting shoulder blades!)
  scapular_push_up: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    // Elbows stay locked: only the shoulder blades slide, so the ribs sink and rise between them
    const glide = 0.042 - depth * 0.075;
    const ankle = new THREE.Vector3(0, 0.125, -0.87);
    const ribY = 0.572 + glide;
    const ribcage = new THREE.Vector3(0, ribY, ankle.z + Math.sqrt(1.6 - (ribY - ankle.y) ** 2));
    const along = ankle.clone().sub(ribcage).normalize();
    const chest = new THREE.Vector3(0, along.z, -along.y);
    const pelvis = ribcage.clone().addScaledVector(along, 0.44);
    const pose: RigPose = {
      pelvis,
      spineMid: ribcage
        .clone()
        .lerp(pelvis, 0.5)
        .addScaledVector(chest, -glide * 0.5),
      ribcage,
      head: ribcage.clone().addScaledVector(along, -0.2),
      torsoForward: chest,
      torsoRight: new THREE.Vector3(-1, 0, 0),
      shoulderLiftL: 0,
      shoulderLiftR: 0,
      shoulderProtractL: glide,
      shoulderProtractR: glide,
      handL: new THREE.Vector3(0.2, 0.032, 0.3),
      handR: new THREE.Vector3(-0.2, 0.032, 0.3),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: UP.clone(),
      handPalmNormalR: UP.clone(),
      handForwardL: FWD_Z.clone(),
      handForwardR: FWD_Z.clone(),
      footL: new THREE.Vector3(),
      footR: new THREE.Vector3(),
      elbowPoleL: new THREE.Vector3(0.35, 0.2, -0.91).normalize(),
      elbowPoleR: new THREE.Vector3(-0.35, 0.2, -0.91).normalize(),
      kneePoleL: new THREE.Vector3(0, -1, 0),
      kneePoleR: new THREE.Vector3(0, -1, 0),
    };
    const toes = new THREE.Vector3(0, -0.85, 0.52);
    aimLeg(pose, 'L', along, along, toes);
    aimLeg(pose, 'R', along, along, toes);
    return { pose, phaseIndex, contraction01: 1 - depth, cycle01 };
  },

  // 57. PRONE SHOULDER SWIMMERS (overhead hover -> wide sweep -> folded behind lower back!)
  prone_shoulder_swimmers: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const sweep = 0.5 - 0.5 * Math.cos(cycle01 * Math.PI * 2); // 0 = overhead, 1 = behind lower back
    const pelvis = new THREE.Vector3(0, 0.15, -0.14);
    const ribcage = new THREE.Vector3(0, 0.23, 0.28);
    const head = new THREE.Vector3(0, 0.26, 0.48);
    const ang = 0.35 + sweep * 2.45; // 0.35 (overhead) -> ~1.57 (wide T) -> 2.8 (behind back!)
    const r = 0.48;
    const hx = 0.18 + Math.sin(ang) * r;
    const hz = 0.28 + Math.cos(ang) * r;
    const hy = 0.32 + Math.sin(sweep * Math.PI) * 0.05;
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.25 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.75 ? 2 : 3;
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.98, 0.19).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(hx, hy, hz),
        handR: new THREE.Vector3(-hx, hy, hz),
        handPostureL: 'flat',
        handPostureR: 'flat',
        footL: new THREE.Vector3(0.14, 0.14, -0.975),
        footR: new THREE.Vector3(-0.14, 0.14, -0.975),
        footForwardL: new THREE.Vector3(0, -0.55, -0.835).normalize(),
        footForwardR: new THREE.Vector3(0, -0.55, -0.835).normalize(),
        elbowPoleL: new THREE.Vector3(0.75, 0.55, -0.36).normalize(),
        elbowPoleR: new THREE.Vector3(-0.75, 0.55, -0.36).normalize(),
        kneePoleL: new THREE.Vector3(0.14, 0.35, -0.92).normalize(),
        kneePoleR: new THREE.Vector3(-0.14, 0.35, -0.92).normalize(),
        headForward: new THREE.Vector3(0, -0.95, 0.3).normalize(),
      },
      phaseIndex,
      contraction01: sweep,
      cycle01,
    };
  },

  // 58. PRONE 90/90 SHOULDER EXTERNAL ROTATION
  prone_90_90_shoulder_rotation: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const rot = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.15, -0.14);
    const ribcage = new THREE.Vector3(0, 0.23, 0.28);
    const head = new THREE.Vector3(0, 0.26, 0.48);
    const ang = -0.25 + rot * 1.35; // rotating forearms cleanly upward from horizontal to skyward!
    const hy = 0.24 + Math.sin(ang) * 0.25;
    const hz = 0.28 + Math.cos(ang) * 0.25;
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.98, 0.19).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.46, Math.max(0.12, hy), hz),
        handR: new THREE.Vector3(-0.46, Math.max(0.12, hy), hz),
        handPostureL: 'fist',
        handPostureR: 'fist',
        footL: new THREE.Vector3(0.14, 0.14, -0.975),
        footR: new THREE.Vector3(-0.14, 0.14, -0.975),
        footForwardL: new THREE.Vector3(0, -0.55, -0.835).normalize(),
        footForwardR: new THREE.Vector3(0, -0.55, -0.835).normalize(),
        elbowPoleL: new THREE.Vector3(0.88, -0.1, -0.46).normalize(),
        elbowPoleR: new THREE.Vector3(-0.88, -0.1, -0.46).normalize(),
        kneePoleL: new THREE.Vector3(0.14, 0.35, -0.92).normalize(),
        kneePoleR: new THREE.Vector3(-0.14, 0.35, -0.92).normalize(),
        headForward: new THREE.Vector3(0, -0.95, 0.3).normalize(),
      },
      phaseIndex,
      contraction01: rot,
      cycle01,
    };
  },

  // 59. PRONE HANDCUFF SCAPULAR RETRACTIONS (hands behind lumbar, lifting elbows skyward!)
  prone_handcuff_retraction: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const lift = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.15, -0.14);
    const ribcage = new THREE.Vector3(0, 0.23, 0.28);
    const head = new THREE.Vector3(0, 0.26, 0.48);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.98, 0.19).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderProtractL: -0.03 * lift,
        shoulderProtractR: -0.03 * lift,
        handL: new THREE.Vector3(0.08, 0.28 + lift * 0.08, -0.1),
        handR: new THREE.Vector3(-0.08, 0.28 + lift * 0.08, -0.1),
        handPostureL: 'flat',
        handPostureR: 'flat',
        footL: new THREE.Vector3(0.14, 0.14, -0.975),
        footR: new THREE.Vector3(-0.14, 0.14, -0.975),
        footForwardL: new THREE.Vector3(0, -0.55, -0.835).normalize(),
        footForwardR: new THREE.Vector3(0, -0.55, -0.835).normalize(),
        elbowPoleL: new THREE.Vector3(0.72 - lift * 0.3, 0.35 + lift * 0.62, -0.25).normalize(),
        elbowPoleR: new THREE.Vector3(-0.72 + lift * 0.3, 0.35 + lift * 0.62, -0.25).normalize(),
        kneePoleL: new THREE.Vector3(0.14, 0.35, -0.92).normalize(),
        kneePoleR: new THREE.Vector3(-0.14, 0.35, -0.92).normalize(),
        headForward: new THREE.Vector3(0, -0.95, 0.3).normalize(),
      },
      phaseIndex,
      contraction01: lift,
      cycle01,
    };
  },

  // 60. PRONE WEIGHTED SERRANO PRESS (W-hover pressing straight out overhead into Y!)
  prone_serrano_press: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const press = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.15, -0.14);
    const ribcage = new THREE.Vector3(0, 0.24, 0.28);
    const head = new THREE.Vector3(0, 0.27, 0.48);
    const hx = 0.42 - press * 0.08;
    const hz = 0.42 + press * 0.36;
    const hy = 0.34 + press * 0.04;
    const pose = {
      pelvis,
      ribcage,
      head,
      torsoForward: new THREE.Vector3(0, -0.98, 0.19).normalize(),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL: new THREE.Vector3(hx, hy, hz),
      handR: new THREE.Vector3(-hx, hy, hz),
      footL: new THREE.Vector3(0.14, 0.14, -0.975),
      footR: new THREE.Vector3(-0.14, 0.14, -0.975),
      footForwardL: new THREE.Vector3(0, -0.55, -0.835).normalize(),
      footForwardR: new THREE.Vector3(0, -0.55, -0.835).normalize(),
      elbowPoleL: new THREE.Vector3(0.85, 0.25, -0.46).normalize(),
      elbowPoleR: new THREE.Vector3(-0.85, 0.25, -0.46).normalize(),
      kneePoleL: new THREE.Vector3(0.14, 0.35, -0.92).normalize(),
      kneePoleR: new THREE.Vector3(-0.14, 0.35, -0.92).normalize(),
      headForward: new THREE.Vector3(0, -0.95, 0.3).normalize(),
    };
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, UP, UP);
    return { pose, phaseIndex, contraction01: press, cycle01 };
  },

  // 61. SEATED KNEE-SUPPORTED DUMBBELL EXTERNAL ROTATION (Poliquin external rotation!)
  seated_db_external_rotation: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.flatBench.visible = true;
    eq.dumbbellL.visible = true;
    const rot = 1 - depth;
    const pose = makeSeatedBase(0.5, -0.04, 0.06, 0.42, 0.18);
    // Left foot propped atop bench so elbow anchors squarely on raised knee!
    pose.footL.set(0.1, 0.45, 0.38);
    pose.footR.set(-0.24, 0, 0.36);
    pose.kneePoleL.set(0.1, 0.92, 0.38).normalize();
    const ang = -0.15 + rot * 1.48;
    const elX = 0.22;
    const elY = 0.88;
    const elZ = 0.24;
    pose.handL.set(elX, elY + Math.sin(ang) * 0.255, elZ + Math.cos(ang) * 0.255);
    pose.handR.set(-0.24, 0.56, 0.16);
    pose.handPostureR = 'flat';
    pose.elbowPoleL.set(0.2, -0.95, 0.22).normalize();
    syncDumbbellToGrip(pose, 'L', eq.dumbbellL, X_GRIP);
    return { pose, phaseIndex, contraction01: rot, cycle01 };
  },

  // 62. SUPINE DUMBBELL INTERNAL ROTATION (subscapularis 90/90 supine rotation!)
  supine_db_internal_rotation: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    eq.dumbbellL.visible = true;
    const rot = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.125, 0.12);
    const ribcage = new THREE.Vector3(0, 0.135, -0.32);
    const head = new THREE.Vector3(0, 0.155, -0.52);
    const ang = -0.35 + rot * 1.45;
    const elX = 0.46;
    const elY = 0.14;
    const elZ = -0.32;
    const pose = {
      pelvis,
      ribcage,
      head,
      torsoForward: UP.clone(),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL: new THREE.Vector3(elX, elY + Math.cos(ang) * 0.255, elZ + Math.sin(ang) * 0.255),
      handR: new THREE.Vector3(-0.24, 0.18, 0.04),
      handPostureR: 'flat' as const,
      footL: new THREE.Vector3(0.16, 0, 0.62),
      footR: new THREE.Vector3(-0.16, 0, 0.62),
      elbowPoleL: new THREE.Vector3(0.95, -0.25, 0).normalize(),
      elbowPoleR: new THREE.Vector3(-0.8, 0.2, -0.55).normalize(),
      kneePoleL: new THREE.Vector3(0.1, 0.92, 0.38).normalize(),
      kneePoleR: new THREE.Vector3(-0.1, 0.92, 0.38).normalize(),
    };
    syncDumbbellToGrip(pose, 'L', eq.dumbbellL, X_GRIP);
    return { pose, phaseIndex, contraction01: rot, cycle01 };
  },

  // 63. CABLE 90/90 EXTERNAL ROTATION (arm abducted 90°, rotating forearm horizontal -> vertical!)
  cable_90_90_external_rotation: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    const rot = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.17);
    pose.pelvis.z = -0.18;
    pose.ribcage.z = -0.18;
    pose.head.z = -0.18;
    pose.footL.z = -0.16;
    pose.footR.z = -0.16;
    const ang = rot * 1.5;
    const elX = 0.44;
    const elY = 1.28;
    const elZ = -0.16;
    pose.handL.set(elX, elY + Math.sin(ang) * 0.255, elZ + Math.cos(ang) * 0.255);
    pose.handR.set(-0.26, 0.88, -0.06);
    pose.handPostureR = 'neutral';
    pose.elbowPoleL.set(0.95, -0.1, -0.3).normalize();
    eq.cableStack.position.y = 0.45 + rot * 0.26;
    positionCableDHandle(eq, new THREE.Vector3(0, 1.32, 0.98), toTowerLocal(eq, pose.handL));
    return { pose, phaseIndex, contraction01: rot, cycle01 };
  },

  // 64. CABLE FACE PULL TO Y-RAISE (face pull into W -> overhead press into wide Y!)
  cable_face_pull_to_y_raise: ({ cycle01, eq }) => {
    eq.cableTower.visible = true;
    const t = ((cycle01 % 1) + 1) % 1;
    const pose = makeStandingBase(0.88, 0, 0.18);
    pose.pelvis.z = -0.22;
    pose.ribcage.z = -0.22;
    pose.head.z = -0.22;
    pose.footL.z = -0.2;
    pose.footR.z = -0.2;
    let hx: number;
    let hy: number;
    let hz: number;
    let phaseIndex: 0 | 1 | 2 | 3;
    let contr: number;
    let press = 0; // 0 = face pull, 1 = arms long in a Y overhead
    if (t < 0.28) {
      const p = easeInOut(t / 0.28);
      hx = 0.08 + p * 0.24;
      hy = 1.24 + p * 0.18;
      hz = 0.26 - p * 0.42;
      phaseIndex = 0;
      contr = p * 0.7;
    } else if (t < 0.56) {
      const p = easeInOut((t - 0.28) / 0.28);
      hx = 0.32 - p * 0.02;
      hy = 1.42 + p * 0.45;
      hz = -0.16 + p * 0.04;
      press = p;
      phaseIndex = 1;
      contr = 0.7 + p * 0.3;
    } else if (t < 0.78) {
      const p = easeInOut((t - 0.56) / 0.22);
      hx = 0.3 + p * 0.02;
      hy = 1.87 - p * 0.45;
      hz = -0.12 - p * 0.04;
      press = 1 - p;
      phaseIndex = 2;
      contr = 1 - p * 0.3;
    } else {
      const p = easeInOut((t - 0.78) / 0.22);
      hx = 0.32 - p * 0.24;
      hy = 1.42 - p * 0.18;
      hz = -0.16 + p * 0.42;
      phaseIndex = 3;
      contr = 0.7 * (1 - p);
    }
    pose.shoulderLiftL = press * 0.045;
    pose.shoulderLiftR = press * 0.045;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL.set(0.86, 0.25, -0.44).normalize();
    pose.elbowPoleR.set(-0.86, 0.25, -0.44).normalize();
    const swivel = new THREE.Vector3(0, hy - 0.04, hz + 0.16);
    positionCableRope(eq, swivel, pose.handL, pose.handR);
    eq.cableStack.position.y = 0.48 + contr * 0.36;
    positionCableStrands(eq.cableStrands, [new THREE.Vector3(0, 1.32, 0.98), swivel]);
    return { pose, phaseIndex, contraction01: contr, cycle01 };
  },

  // 65. SINGLE-ARM CABLE DIAGONAL FLEXION (PNF D2 sword draw from opposite hip to high diagonal!)
  cable_diagonal_flexion: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = Math.PI / 2;
    eq.cableTower.position.set(0, 0, 0.12);
    const draw = 1 - depth;
    const pose = makeStandingBase(0.88, 0, 0.18);
    pose.shoulderLiftL = draw * 0.032;
    // One long arm sweeps from the opposite hip, past the front, up and out
    const sweep = new THREE.Vector3(-0.56, -0.74, 0.38)
      .lerp(new THREE.Vector3(0.5, 0.84, 0.18), draw)
      .add(new THREE.Vector3(0, 0, Math.sin(draw * Math.PI) * 0.6))
      .normalize();
    aimArm(pose, 'L', sweep, sweep);
    pose.handR.set(-0.26, 0.78, 0.04);
    pose.handPostureR = 'neutral';
    pose.elbowPoleL.set(0.55, -0.45, -0.7).normalize();
    eq.cableStack.position.y = 0.42 + draw * 0.42;
    positionCableDHandle(eq, new THREE.Vector3(0, 0.24, 0.98), toTowerLocal(eq, pose.handL));
    return { pose, phaseIndex, contraction01: draw, cycle01 };
  },

  // 66. BANDED SERRATUS HUG (band behind upper back, reaching forward-up in protraction hug!)
  banded_serratus_hug: ({ depth, phaseIndex, cycle01, eq }) => {
    const band = eq.use('resistanceBand');
    const hug = 1 - depth;
    const pose = makeStandingBase(0.86, 0.06 + hug * 0.08, 0.2);
    pose.footL.z = 0.22;
    pose.footR.z = -0.18;
    pose.shoulderProtractL = -0.02 + hug * 0.065;
    pose.shoulderProtractR = -0.02 + hug * 0.065;
    const hx = 0.34 - hug * 0.16;
    const hy = 1.18 + hug * 0.22;
    const hz = 0.16 + hug * 0.34;
    pose.handL.set(hx, hy, hz);
    pose.handR.set(-hx, hy, hz);
    pose.elbowPoleL.set(0.75, -0.35, -0.56).normalize();
    pose.elbowPoleR.set(-0.75, -0.35, -0.56).normalize();
    const backMid = new THREE.Vector3(0, 1.24, -0.14);
    positionBandBetween(band, [
      pose.handL,
      new THREE.Vector3(0.24, 1.24, -0.08),
      backMid,
      new THREE.Vector3(-0.24, 1.24, -0.08),
      pose.handR,
    ]);
    return { pose, phaseIndex, contraction01: hug, cycle01 };
  },

  // 67. PRONE DOWEL AROUND-THE-WORLD / BEHIND-THE-NECK PASS-THROUGH
  prone_dowel_pass_through: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.floorMat.visible = true;
    const band = eq.use('resistanceBand');
    const pull = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.15, -0.14);
    const ribcage = new THREE.Vector3(0, 0.23, 0.28);
    const head = new THREE.Vector3(0, 0.26, 0.48);
    const hx = 0.44 + pull * 0.06;
    const hy = 0.36 + Math.sin(pull * Math.PI) * 0.12;
    const hz = 0.72 - pull * 0.44;
    const handL = new THREE.Vector3(hx, hy, hz);
    const handR = new THREE.Vector3(-hx, hy, hz);
    positionBandBetween(band, [handL, handR]);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.98, 0.19).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL,
        handR,
        handGripAxisL: X_GRIP,
        handGripAxisR: X_GRIP,
        footL: new THREE.Vector3(0.14, 0.14, -0.975),
        footR: new THREE.Vector3(-0.14, 0.14, -0.975),
        footForwardL: new THREE.Vector3(0, -0.55, -0.835).normalize(),
        footForwardR: new THREE.Vector3(0, -0.55, -0.835).normalize(),
        elbowPoleL: new THREE.Vector3(0.85, 0.32, -0.42).normalize(),
        elbowPoleR: new THREE.Vector3(-0.85, 0.32, -0.42).normalize(),
        kneePoleL: new THREE.Vector3(0.14, 0.35, -0.92).normalize(),
        kneePoleR: new THREE.Vector3(-0.14, 0.35, -0.92).normalize(),
        headForward: new THREE.Vector3(0, -0.95, 0.3).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },

  // 68. LATERAL SINGLE-ARM DECOMPRESSION HANG (sideways reclining single-arm bar hang!)
  lateral_dead_hang: ({ cycle01, phaseIndex, eq }) => {
    const smith = eq.use('smithRack');
    eq.floorMat.visible = true;
    const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.018;
    const barY = 1.48;
    smith.bar.position.set(0, barY, 0.04);
    const pelvis = new THREE.Vector3(0, 0.42 - breathe, -0.18);
    const ribcage = new THREE.Vector3(0, 0.72 - breathe, 0.14);
    const head = new THREE.Vector3(0, 0.85 - breathe, 0.28);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(1, 0, 0),
        torsoRight: new THREE.Vector3(0, -0.72, 0.69).normalize(),
        shoulderLiftL: 0.045,
        handL: new THREE.Vector3(0, barY, 0.04),
        handR: new THREE.Vector3(0.18, 0.56 - breathe, 0.08),
        handGripAxisL: X_GRIP,
        handPostureR: 'flat',
        footL: new THREE.Vector3(0.06, 0.06, -0.92),
        footR: new THREE.Vector3(-0.06, 0.06, -0.92),
        elbowPoleL: new THREE.Vector3(-0.2, 0.2, 0.96).normalize(),
        elbowPoleR: new THREE.Vector3(0.85, -0.35, -0.38).normalize(),
        kneePoleL: new THREE.Vector3(0.85, 0.4, 0.35).normalize(),
        kneePoleR: new THREE.Vector3(0.85, 0.4, 0.35).normalize(),
      },
      phaseIndex,
      contraction01: 0.75,
      cycle01,
    };
  },

  // 69. SUSPENSION RING T-RAISE (leaning back on gymRings sweeping straight arms wide into T!)
  ring_t_raise: ({ depth, phaseIndex, cycle01, eq }) => {
    const rings = eq.use('gymRings');
    const pull = 1 - depth;
    const lean = -0.42 + pull * 0.3;
    const pelvis = new THREE.Vector3(0, 0.82 + pull * 0.06, 0.06 + pull * 0.2);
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
    const hx = 0.2 + pull * 0.4;
    const hy = ribcage.y + 0.02;
    const hz = ribcage.z + 0.48 - pull * 0.28;
    const handL = new THREE.Vector3(hx, hy, hz);
    const handR = new THREE.Vector3(-hx, hy, hz);
    positionRingsAt(rings, handL, handR, 0.4, -0.4);
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderProtractL: 0.025 - pull * 0.055,
        shoulderProtractR: 0.025 - pull * 0.055,
        handL,
        handR,
        handGripAxisL: new THREE.Vector3(0, -1, 0),
        handGripAxisR: UP.clone(),
        footL: new THREE.Vector3(0.16, 0, 0.52),
        footR: new THREE.Vector3(-0.16, 0, 0.52),
        elbowPoleL: new THREE.Vector3(0.65, -0.25, -0.72).normalize(),
        elbowPoleR: new THREE.Vector3(-0.65, -0.25, -0.72).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.15, 0.98).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.15, 0.98).normalize(),
      },
      phaseIndex,
      contraction01: pull,
      cycle01,
    };
  },
};
