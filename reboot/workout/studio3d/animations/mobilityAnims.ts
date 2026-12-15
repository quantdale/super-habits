import * as THREE from 'three';
import {
  easeInOut,
  makeQuadrupedPose,
  makeStandingBase,
  positionBandBetween,
  positionCableStrands,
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

export const MOBILITY_ANIMATIONS: Record<MobilityAnimId, ExerciseEvaluator> = {
  // 1. WORLD'S GREATEST STRETCH (Deep Lunge -> Elbow to Ankle -> Skyward Thoracic Open)
  worlds_greatest_stretch: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const open = 1 - depth;
    const pelvis = new THREE.Vector3(0, 0.44, -0.08);
    const ribcage = new THREE.Vector3(0.02, 0.54 + open * 0.08, 0.34);
    const head = new THREE.Vector3(0.04, 0.62 + open * 0.1, 0.52);
    const torsoForward = new THREE.Vector3(open * 0.82, -0.58 + open * 0.45, 0.32).normalize();
    const torsoRight = new THREE.Vector3(
      -Math.cos(open * 0.9),
      -Math.sin(open * 0.9),
      0,
    ).normalize();

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        handL: new THREE.Vector3(0.12 + open * 0.22, 0.18 + open * 0.96, 0.34 - open * 0.06),
        handR: new THREE.Vector3(-0.18, 0.03, 0.44),
        footL: new THREE.Vector3(0.24, 0.02, 0.44),
        footR: new THREE.Vector3(-0.14, 0.03, -0.74),
        elbowPoleL: new THREE.Vector3(0.5, 0.3, -0.8).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, 0.2, -0.8).normalize(),
        kneePoleL: new THREE.Vector3(0.2, 0.6, 0.8).normalize(),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        footForwardR: new THREE.Vector3(0, -0.75, 0.66).normalize(),
        headForward: new THREE.Vector3(open * 0.72, -0.5 + open * 1.15, 0.42).normalize(),
        handPostureL: 'neutral',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: open,
      cycle01,
    };
  },

  // 2. CAT-COW SPINAL MOBILIZATION (Showcasing Forma 4.0 Multi-Segment spineMid Flexion/Extension!)
  cat_cow: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const arch = Math.sin(cycle01 * Math.PI * 2); // +1 = Cat dome upward, -1 = Cow belly drop!
    const pose = makeQuadrupedPose(arch * 0.13);
    pose.ribcage.y = 0.48 + arch * 0.05;
    pose.pelvis.y = 0.46 + arch * 0.02;
    pose.head.y = 0.5 - arch * 0.11;
    pose.headForward = new THREE.Vector3(0, -0.45 - arch * 0.5, 0.72).normalize();
    return { pose, phaseIndex, contraction01: Math.abs(arch), cycle01 };
  },

  // 3. THREAD THE NEEDLE (Quadruped Reach Deep Under Torso -> Unfurl Skyward)
  thread_the_needle: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const sw = Math.sin(cycle01 * Math.PI * 2); // -1 = threaded under right armpit, +1 = open skyward!
    const pose = makeQuadrupedPose(0);
    const twist = sw * 0.92;
    pose.ribcage.set(sw * 0.06, 0.42 + sw * 0.12, 0.18);
    pose.head.set(sw * 0.08, 0.46 + sw * 0.14, 0.38);
    pose.torsoForward = new THREE.Vector3(Math.sin(twist), -Math.cos(twist), 0).normalize();
    pose.torsoRight = new THREE.Vector3(-Math.cos(twist), -Math.sin(twist), 0).normalize();
    pose.pelvisForward = new THREE.Vector3(0, -1, 0);
    pose.pelvisRight = new THREE.Vector3(-1, 0, 0);

    if (sw < 0) {
      const p = -sw;
      pose.handL.set(0.18 - p * 0.68, 0.12 - p * 0.08, 0.24);
      pose.elbowPoleL.set(0.4, 0.2, -0.85).normalize();
    } else {
      pose.handL.set(0.22 + sw * 0.34, 0.38 + sw * 0.76, 0.2);
      pose.elbowPoleL.set(0.6, 0.4, -0.65).normalize();
    }
    pose.handPostureL = 'neutral';
    pose.headForward = new THREE.Vector3(sw * 0.75, -0.4 + sw * 0.6, 0.45).normalize();
    return { pose, phaseIndex, contraction01: Math.abs(sw), cycle01 };
  },

  // 4. SIDE-LYING OPEN BOOK (Stacked Knees Locked While Upper Ribcage Unfurls 160°)
  open_book_rotation: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const open = 1 - depth; // 0 = palms stacked ahead (+X), 1 = chest wide open to ceiling & left arm across (-X)!
    const pelvis = new THREE.Vector3(0, 0.14, 0.08);
    const ribcage = new THREE.Vector3(0, 0.16, -0.34);
    const head = new THREE.Vector3(0, 0.17, -0.56);
    const rot = open * 1.45;
    const torsoForward = new THREE.Vector3(Math.cos(rot), Math.sin(rot), 0).normalize();
    const torsoRight = new THREE.Vector3(Math.sin(rot), -Math.cos(rot), 0).normalize();

    const armAng = open * Math.PI * 0.88;
    const handL = new THREE.Vector3(Math.cos(armAng) * 0.56, 0.16 + Math.sin(armAng) * 0.54, -0.34);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward,
        torsoRight,
        pelvisForward: new THREE.Vector3(1, 0, 0),
        pelvisRight: new THREE.Vector3(0, -1, 0),
        handL,
        handR: new THREE.Vector3(0.56, 0.08, -0.34),
        footL: new THREE.Vector3(0.32, 0.16, 0.42),
        footR: new THREE.Vector3(0.32, 0.06, 0.42),
        elbowPoleL: new THREE.Vector3(0, 0.4, 0.9).normalize(),
        elbowPoleR: new THREE.Vector3(0, -0.4, 0.9).normalize(),
        kneePoleL: new THREE.Vector3(0.95, 0.25, 0).normalize(),
        kneePoleR: new THREE.Vector3(0.95, 0.1, 0).normalize(),
        headForward: new THREE.Vector3(Math.cos(rot * 0.8), Math.sin(rot * 0.8), 0).normalize(),
        handPostureL: 'neutral',
        handPostureR: 'flat',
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
    roller.root.position.set(0, 0.085, -0.22);

    const ext = depth; // 0 = slight crunch neutral, 1 = deep thoracic extension back over roller!
    const pelvis = new THREE.Vector3(0, 0.12, 0.18);
    const spineMid = new THREE.Vector3(0, 0.21, -0.18);
    const ribcage = new THREE.Vector3(0, 0.28 - ext * 0.11, -0.32 - ext * 0.05);
    const head = new THREE.Vector3(0, 0.38 - ext * 0.22, -0.48 - ext * 0.08);

    return {
      pose: {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 0.94, 0.34 - ext * 0.52).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.15, head.y - 0.02, head.z - 0.04),
        handR: new THREE.Vector3(-0.15, head.y - 0.02, head.z - 0.04),
        footL: new THREE.Vector3(0.16, 0.03, 0.68),
        footR: new THREE.Vector3(-0.16, 0.03, 0.68),
        elbowPoleL: new THREE.Vector3(0.82, 0.42, 0.25).normalize(),
        elbowPoleR: new THREE.Vector3(-0.82, 0.42, 0.25).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.92, 0.38).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.92, 0.38).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: ext,
      cycle01,
    };
  },

  // 6. PRONE COBRA / UPWARD DOG (Press Tall Opening Chest & Anterior Chain)
  cobra_stretch: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const lift = 1 - depth; // 0 = prone resting low, 1 = tall cobra chest arch!
    const pelvis = new THREE.Vector3(0, 0.15, -0.12);
    const spineMid = new THREE.Vector3(0, 0.18 + lift * 0.1, 0.1);
    const ribcage = new THREE.Vector3(0, 0.22 + lift * 0.34, 0.26 - lift * 0.06);
    const head = new THREE.Vector3(0, 0.24 + lift * 0.52, 0.44 - lift * 0.16);

    return {
      pose: {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.95 + lift * 0.92, 0.3 + lift * 0.68).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        pelvisForward: new THREE.Vector3(0, -1, 0),
        handL: new THREE.Vector3(0.24, 0.03, 0.3),
        handR: new THREE.Vector3(-0.24, 0.03, 0.3),
        footL: new THREE.Vector3(0.14, 0.05, -0.92),
        footR: new THREE.Vector3(-0.14, 0.05, -0.92),
        elbowPoleL: new THREE.Vector3(0.35, 0.35, -0.85).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, 0.35, -0.85).normalize(),
        kneePoleL: new THREE.Vector3(0.2, -0.1, 0).normalize(),
        kneePoleR: new THREE.Vector3(-0.2, -0.1, 0).normalize(),
        footForwardL: new THREE.Vector3(0, -0.15, -0.98).normalize(),
        footForwardR: new THREE.Vector3(0, -0.15, -0.98).normalize(),
        headForward: new THREE.Vector3(0, 0.15 * lift, 0.98).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: lift,
      cycle01,
    };
  },

  // 7. CHILD'S POSE LAT STRETCH (Sink Hips Back Toward Heels + Long Forward Reach)
  childs_pose_lat_stretch: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const sink = depth; // 0 = tabletop transition, 1 = deep restorative child's pose!
    const pelvis = new THREE.Vector3(0, 0.44 - sink * 0.2, -0.22 - sink * 0.28);
    const ribcage = new THREE.Vector3(0, 0.46 - sink * 0.22, 0.18 - sink * 0.18);
    const head = new THREE.Vector3(0, 0.48 - sink * 0.26, 0.36 - sink * 0.16);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.2, 0.04, 0.28 + sink * 0.22),
        handR: new THREE.Vector3(-0.2, 0.04, 0.28 + sink * 0.22),
        footL: new THREE.Vector3(0.08, 0.05, -0.66),
        footR: new THREE.Vector3(-0.08, 0.05, -0.66),
        elbowPoleL: new THREE.Vector3(0.35, 0.45, -0.82).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, 0.45, -0.82).normalize(),
        kneePoleL: new THREE.Vector3(0.85, 0.05, 0.52).normalize(),
        kneePoleR: new THREE.Vector3(-0.85, 0.05, 0.52).normalize(),
        footForwardL: new THREE.Vector3(0, -0.15, -0.98).normalize(),
        footForwardR: new THREE.Vector3(0, -0.15, -0.98).normalize(),
        headForward: new THREE.Vector3(0, -0.92, 0.38).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: sink,
      cycle01,
    };
  },

  // 8. CONTROLLED JEFFERSON CURL (Standing on Plyo Box Rolling Down One Vertebra at a Time)
  jefferson_curl: ({ cycle01, depth, phaseIndex, eq }) => {
    const box = eq.use('plyoBox');
    box.root.position.set(0, 0, 0);
    eq.dumbbellL.visible = true;
    const curl = depth; // 0 = tall standing on box, 1 = deep rounded pike reaching below toes!
    const topY = 0.51;
    const pelvis = new THREE.Vector3(0, topY + 0.88 - curl * 0.05, -curl * 0.08);
    // True segmental spinal curve via spineMid!
    const spineMid = new THREE.Vector3(0, pelvis.y + 0.22 - curl * 0.14, pelvis.z + curl * 0.16);
    const lean = curl * 2.15; // curls smoothly past horizontal!
    const ribcage = new THREE.Vector3(
      0,
      pelvis.y + 0.44 * Math.cos(lean),
      pelvis.z + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(
      0,
      pelvis.y + 0.64 * Math.cos(lean + curl * 0.28),
      pelvis.z + 0.64 * Math.sin(lean + curl * 0.28),
    );

    const handY = Math.max(0.28, ribcage.y - 0.56);
    const handZ = ribcage.z + 0.06;
    eq.dumbbellL.position.set(0, handY, handZ);
    eq.dumbbellL.rotation.set(0, 0, 0);

    return {
      pose: {
        pelvis,
        spineMid,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        pelvisForward: new THREE.Vector3(
          0,
          -Math.sin(lean * 0.45),
          Math.cos(lean * 0.45),
        ).normalize(),
        handL: new THREE.Vector3(0.08, handY, handZ),
        handR: new THREE.Vector3(-0.08, handY, handZ),
        footL: new THREE.Vector3(0.12, topY, 0.04),
        footR: new THREE.Vector3(-0.12, topY, 0.04),
        elbowPoleL: new THREE.Vector3(0.25, 0.2, -0.92).normalize(),
        elbowPoleR: new THREE.Vector3(-0.25, 0.2, -0.92).normalize(),
        kneePoleL: new THREE.Vector3(0.05, 0, 1).normalize(),
        kneePoleR: new THREE.Vector3(-0.05, 0, 1).normalize(),
      },
      phaseIndex,
      contraction01: curl,
      cycle01,
    };
  },

  // 9. 90/90 HIP SWITCH (Seated Windscreen-Wiper Internal/External Hip Capsule Transition)
  ninety_ninety_hip_switch: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const sw = Math.sin(cycle01 * Math.PI * 2); // -1 = knees right, 0 = knees tall center, +1 = knees left!
    const pelvis = new THREE.Vector3(0, 0.14, -0.06);
    const ribcage = new THREE.Vector3(0, 0.56, -0.14);
    const head = new THREE.Vector3(0, 0.76, -0.18);

    // Anchored heels pivot while knees sweep cleanly side to side
    const kneeL = new THREE.Vector3(0.32 + sw * 0.36, 0.74 - Math.abs(sw) * 0.55, 0.55).normalize();
    const kneeR = new THREE.Vector3(
      -0.32 + sw * 0.36,
      0.74 - Math.abs(sw) * 0.55,
      0.55,
    ).normalize();

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(sw * 0.22, 0.18, 0.95).normalize(),
        torsoRight: new THREE.Vector3(-0.98, 0, sw * 0.22).normalize(),
        handL: new THREE.Vector3(0.3, 0.04, -0.34),
        handR: new THREE.Vector3(-0.3, 0.04, -0.34),
        footL: new THREE.Vector3(
          0.34 - Math.max(0, -sw) * 0.14,
          0.04,
          0.42 - Math.max(0, sw) * 0.22,
        ),
        footR: new THREE.Vector3(
          -0.34 + Math.max(0, sw) * 0.14,
          0.04,
          0.42 - Math.max(0, -sw) * 0.22,
        ),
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

  // 10. PIGEON GLUTE STRETCH (Front Shin Folded Across Mat + Gentle Forward Fold)
  pigeon_stretch: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const fold = depth; // 0 = proud upright chest, 1 = folded forward over front shin!
    const pelvis = new THREE.Vector3(0, 0.17, -0.02);
    const lean = 0.24 + fold * 1.12;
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
        handL: new THREE.Vector3(0.24, 0.03, 0.34 + fold * 0.24),
        handR: new THREE.Vector3(-0.24, 0.03, 0.34 + fold * 0.24),
        // Front left shin tucked neatly across mat; right leg extended long behind!
        footL: new THREE.Vector3(-0.16, 0.05, 0.28),
        footR: new THREE.Vector3(-0.14, 0.05, -0.84),
        elbowPoleL: new THREE.Vector3(0.6, 0.25, -0.75).normalize(),
        elbowPoleR: new THREE.Vector3(-0.6, 0.25, -0.75).normalize(),
        kneePoleL: new THREE.Vector3(0.88, -0.1, 0.45).normalize(),
        kneePoleR: new THREE.Vector3(0, -1, 0),
        footForwardR: new THREE.Vector3(0, -0.15, -0.98).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: fold,
      cycle01,
    };
  },

  // 11. HALF-KNEELING HIP FLEXOR STRETCH (Pelvic Tuck Glide + Tall Overhead Reach)
  half_kneeling_hip_flexor: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const glide = depth; // 0 = neutral 90/90 half-kneeling, 1 = forward hip glide + skyward reach!
    const pelvis = new THREE.Vector3(0, 0.52 - glide * 0.04, -0.1 + glide * 0.14);
    const ribcage = new THREE.Vector3(glide * 0.04, pelvis.y + 0.44, pelvis.z - glide * 0.04);
    const head = new THREE.Vector3(glide * 0.05, pelvis.y + 0.64, pelvis.z - glide * 0.05);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, glide * 0.14, 0.99).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        // Right (back-leg side) arm reaches tall skyward and slightly left!
        handR: new THREE.Vector3(-0.18 + glide * 0.12, 1.04 + glide * 0.46, 0.04 - glide * 0.04),
        handL: new THREE.Vector3(0.24, 0.56, 0.26), // left hand rests lightly on front thigh
        footL: new THREE.Vector3(0.18, 0.02, 0.36),
        footR: new THREE.Vector3(-0.16, 0.04, -0.58),
        elbowPoleL: new THREE.Vector3(0.5, -0.4, -0.75).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, -0.2, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.4, 0.9).normalize(),
        kneePoleR: new THREE.Vector3(0, -1, 0.15).normalize(),
        footForwardR: new THREE.Vector3(0, -0.25, -0.96).normalize(),
        handPostureL: 'flat',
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
    const pose = makeStandingBase(0.36, 0.22, 0.28);
    pose.pelvis.x = shift;
    pose.ribcage.x = shift;
    pose.head.x = shift;
    pose.handL.set(shift + 0.06, 0.7, 0.24);
    pose.handR.set(shift - 0.06, 0.7, 0.24);
    // Elbows push outward firmly against inner knees!
    pose.elbowPoleL.set(0.92, -0.25, 0.28).normalize();
    pose.elbowPoleR.set(-0.92, -0.25, 0.28).normalize();
    pose.kneePoleL.set(0.55, 0.3, 0.78).normalize();
    pose.kneePoleR.set(-0.55, 0.3, 0.78).normalize();
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    return { pose, phaseIndex, contraction01: 0.65 + Math.abs(shift) * 4, cycle01 };
  },

  // 13. COSSACK LATERAL MOBILITY SHIFT (Fluid Low Side-to-Side Wide Adductor Glide)
  cossack_squat_shift: ({ cycle01, phaseIndex }) => {
    const side = Math.sin(cycle01 * Math.PI * 2); // -1 = deep right Cossack, +1 = deep left Cossack!
    const pelvisX = side * 0.36;
    const pelvisY = 0.56 - Math.abs(side) * 0.16;
    const pose = makeStandingBase(pelvisY, 0.24, 0.56);
    pose.pelvis.x = pelvisX;
    pose.ribcage.x = pelvisX;
    pose.head.x = pelvisX;
    pose.handL.set(pelvisX + 0.16, pelvisY + 0.34, 0.44);
    pose.handR.set(pelvisX - 0.16, pelvisY + 0.34, 0.44);
    // Straight trailing leg rotates toes skyward!
    pose.footForwardL =
      side < -0.2
        ? new THREE.Vector3(0.3, 0.78, 0.54).normalize()
        : new THREE.Vector3(0.25, 0, 0.96).normalize();
    pose.footForwardR =
      side > 0.2
        ? new THREE.Vector3(-0.3, 0.78, 0.54).normalize()
        : new THREE.Vector3(-0.25, 0, 0.96).normalize();
    pose.kneePoleL.set(0.5, 0.2, 0.84).normalize();
    pose.kneePoleR.set(-0.5, 0.2, 0.84).normalize();
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    return { pose, phaseIndex, contraction01: Math.abs(side), cycle01 };
  },

  // 14. QUADRUPED FROG STRETCH (Wide Knees + Forearm Support Rocking Hips Back)
  frog_groin_stretch: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const back = depth; // 0 = shifted slightly forward, 1 = deep adductor rock backward!
    const zOff = -back * 0.22;
    const pelvis = new THREE.Vector3(0, 0.32 - back * 0.05, -0.22 + zOff);
    const ribcage = new THREE.Vector3(0, 0.28, 0.22 + zOff * 0.5);
    const head = new THREE.Vector3(0, 0.28, 0.42 + zOff * 0.5);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.18, 0.04, 0.52),
        handR: new THREE.Vector3(-0.18, 0.04, 0.52),
        footL: new THREE.Vector3(0.42, 0.04, -0.66),
        footR: new THREE.Vector3(-0.42, 0.04, -0.66),
        elbowPoleL: new THREE.Vector3(0.3, -0.88, -0.35).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, -0.88, -0.35).normalize(),
        kneePoleL: new THREE.Vector3(0.95, -0.3, 0).normalize(),
        kneePoleR: new THREE.Vector3(-0.95, -0.3, 0).normalize(),
        footForwardL: new THREE.Vector3(0.95, 0, -0.3).normalize(),
        footForwardR: new THREE.Vector3(-0.95, 0, -0.3).normalize(),
        headForward: new THREE.Vector3(0, -0.88, 0.48).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: back,
      cycle01,
    };
  },

  // 15. DOWNWARD DOG CALF PEDAL (Inverted-V Pike Alternating Slow Heel Presses)
  downward_dog_pedal: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const ped = Math.sin(cycle01 * Math.PI * 2); // +1 = left knee bends & right heel presses flat
    const lBend = Math.max(0, ped);
    const rBend = Math.max(0, -ped);

    const pelvis = new THREE.Vector3(0, 0.86, -0.14);
    const ribcage = new THREE.Vector3(0, 0.54, 0.18);
    const head = new THREE.Vector3(0, 0.38, 0.32);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.72, -0.69).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, 0.03, 0.62),
        handR: new THREE.Vector3(-0.24, 0.03, 0.62),
        footL: new THREE.Vector3(0.15, 0.02 + lBend * 0.06, -0.62 + lBend * 0.08),
        footR: new THREE.Vector3(-0.15, 0.02 + rBend * 0.06, -0.62 + rBend * 0.08),
        elbowPoleL: new THREE.Vector3(0.35, 0.2, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.35, 0.2, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0.1, -0.2, 0.96).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, -0.2, 0.96).normalize(),
        footForwardL: new THREE.Vector3(0, -0.25 * lBend, 0.96).normalize(),
        footForwardR: new THREE.Vector3(0, -0.25 * rBend, 0.96).normalize(),
        headForward: new THREE.Vector3(0, -0.65, -0.76).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: Math.abs(ped),
      cycle01,
    };
  },

  // 16. INCHWORM WALKOUT (Stand -> Hamstring Pike Fold -> Walk Hands Out to High Plank -> Return)
  hamstring_inchworm: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const t = cycle01;
    // u: 0 (standing) -> 0.5 (full high plank) -> 1 (standing)
    const u = t < 0.5 ? easeInOut(t / 0.5) : 1 - easeInOut((t - 0.5) / 0.5);
    const pIdx: 0 | 1 | 2 | 3 = t < 0.22 ? 0 : t < 0.45 ? 1 : t < 0.68 ? 2 : 3;

    if (u < 0.42) {
      // Hinge fold from standing down to touching toes
      const p = u / 0.42;
      const lean = p * 1.68;
      const pose = makeStandingBase(0.88 - p * 0.04, lean, 0.16);
      pose.pelvis.z = -0.58;
      pose.ribcage.set(0, pose.pelvis.y + 0.44 * Math.cos(lean), -0.58 + 0.44 * Math.sin(lean));
      pose.head.set(0, pose.pelvis.y + 0.64 * Math.cos(lean), -0.58 + 0.64 * Math.sin(lean));
      pose.footL.set(0.16, 0.02, -0.58);
      pose.footR.set(-0.16, 0.02, -0.58);
      pose.handL.set(0.2, 0.84 - p * 0.8, -0.52 + p * 0.34);
      pose.handR.set(-0.2, 0.84 - p * 0.8, -0.52 + p * 0.34);
      pose.handPostureL = p > 0.7 ? 'flat' : 'neutral';
      pose.handPostureR = p > 0.7 ? 'flat' : 'neutral';
      return { pose, phaseIndex: pIdx, contraction01: p * 0.7, cycle01 };
    }
    // Walk hands out along the mat into rigid high plank!
    const w = (u - 0.42) / 0.58;
    const handZ = THREE.MathUtils.lerp(-0.18, 0.64, w);
    const pelvis = new THREE.Vector3(
      0,
      THREE.MathUtils.lerp(0.84, 0.38, w),
      THREE.MathUtils.lerp(-0.58, 0.02, w),
    );
    const ribcage = new THREE.Vector3(
      0,
      THREE.MathUtils.lerp(0.68, 0.48, w),
      THREE.MathUtils.lerp(-0.18, 0.44, w),
    );
    const head = new THREE.Vector3(
      0,
      THREE.MathUtils.lerp(0.58, 0.54, w),
      THREE.MathUtils.lerp(-0.02, 0.64, w),
    );
    const walkAlt = Math.sin(w * Math.PI * 4) * 0.05;

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, 0.03 + Math.max(0, walkAlt), handZ + walkAlt),
        handR: new THREE.Vector3(-0.24, 0.03 + Math.max(0, -walkAlt), handZ - walkAlt),
        footL: new THREE.Vector3(0.16, 0.03, -0.62),
        footR: new THREE.Vector3(-0.16, 0.03, -0.62),
        elbowPoleL: new THREE.Vector3(0.3, 0.2, -0.9).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, 0.2, -0.9).normalize(),
        kneePoleL: new THREE.Vector3(0, -0.8, 0.6).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.8, 0.6).normalize(),
        footForwardL: new THREE.Vector3(0, -0.75 * w, 1 - 0.3 * w).normalize(),
        footForwardR: new THREE.Vector3(0, -0.75 * w, 1 - 0.3 * w).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex: pIdx,
      contraction01: 0.65 + w * 0.35,
      cycle01,
    };
  },

  // 17. SUPINE FIGURE-4 GLUTE STRETCH (Ankle Crossed Over Opposite Thigh Drawing Gently In)
  figure_four_glute_stretch: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const pull = depth; // 0 = relaxed start, 1 = drawing right thigh toward chest!
    const pelvis = new THREE.Vector3(0, 0.12, 0.14);
    const ribcage = new THREE.Vector3(0, 0.13, -0.28);
    const head = new THREE.Vector3(0, 0.15, -0.5);

    const thighZ = 0.26 - pull * 0.18;
    const thighY = 0.44 + pull * 0.12;

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.08, thighY - 0.08, thighZ),
        handR: new THREE.Vector3(-0.22, thighY - 0.08, thighZ),
        // Left ankle crossed cleanly over right knee; right foot lifted off mat
        footL: new THREE.Vector3(-0.14, thighY + 0.06, thighZ + 0.02),
        footR: new THREE.Vector3(-0.16, 0.42 + pull * 0.14, 0.56 - pull * 0.18),
        elbowPoleL: new THREE.Vector3(0.65, -0.45, 0.6).normalize(),
        elbowPoleR: new THREE.Vector3(-0.65, -0.45, 0.6).normalize(),
        kneePoleL: new THREE.Vector3(0.88, 0.45, 0.1).normalize(), // outer knee pushed open!
        kneePoleR: new THREE.Vector3(-0.12, 0.94, 0.3).normalize(),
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
    const slide = 1 - depth; // 0 = crisp W squeeze, 1 = tall overhead Y!
    const pose = makeStandingBase(0.84, 0, 0.18);
    pose.pelvis.z = -0.3;
    pose.ribcage.z = -0.32;
    pose.head.z = -0.32;
    pose.footL.set(0.18, 0, -0.06);
    pose.footR.set(-0.18, 0, -0.06);

    const handX = 0.46 - slide * 0.12;
    const handY = 1.44 + slide * 0.48;
    pose.handL.set(handX, handY, -0.34);
    pose.handR.set(-handX, handY, -0.34);
    pose.elbowPoleL.set(0.65, -0.72, -0.15).normalize();
    pose.elbowPoleR.set(-0.65, -0.72, -0.15).normalize();
    pose.shoulderLiftL = slide * 0.025;
    pose.shoulderLiftR = slide * 0.025;
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    return { pose, phaseIndex, contraction01: 0.4 + slide * 0.6, cycle01 };
  },

  // 19. RESISTANCE BAND PULL-APART (Straight Arms Sweeping Band Wide Across Chest)
  band_pull_apart: ({ cycle01, depth, phaseIndex, eq }) => {
    const band = eq.use('resistanceBand');
    const pull = 1 - depth; // 0 = arms straight ahead, 1 = wide horizontal T squeeze!
    const pose = makeStandingBase(0.88, 0, 0.18);
    const ang = pull * 1.48; // 0 -> ~85° wide sweep
    const reach = 0.56;
    const shY = pose.ribcage.y + 0.02;

    pose.handL.set(0.2 + Math.sin(ang) * reach, shY, Math.cos(ang) * reach);
    pose.handR.set(-0.2 - Math.sin(ang) * reach, shY, Math.cos(ang) * reach);
    pose.elbowPoleL.set(0.2, -0.1, -0.96).normalize();
    pose.elbowPoleR.set(-0.2, -0.1, -0.96).normalize();
    pose.shoulderProtractL = (1 - pull) * 0.03 - pull * 0.02;
    pose.shoulderProtractR = (1 - pull) * 0.03 - pull * 0.02;

    positionBandBetween(band, [pose.handL, pose.handR]);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 20. SHOULDER BAND PASS-THROUGH (180° Wide-Grip Circumduction Overhead & Behind Hips)
  band_dislocate: ({ cycle01, depth, phaseIndex, eq }) => {
    const band = eq.use('resistanceBand');
    const arc = depth; // 0 = front thighs, 0.5 = straight overhead, 1 = behind lower back!
    const pose = makeStandingBase(0.88, 0, 0.18);
    const ang = arc * Math.PI * 1.05; // 0 (front-down) -> PI/2 (overhead) -> PI (rear-down)!
    const r = 0.48;
    const shY = pose.ribcage.y + 0.04;
    const handY = shY + Math.sin(ang) * r - Math.cos(ang * 2) * 0.05;
    const handZ = Math.cos(ang) * r;
    const handX = 0.38 + Math.sin(ang) * 0.08;

    pose.handL.set(handX, handY, handZ);
    pose.handR.set(-handX, handY, handZ);
    pose.elbowPoleL.set(0.85, 0.2, -0.35).normalize();
    pose.elbowPoleR.set(-0.85, 0.2, -0.35).normalize();
    positionBandBetween(band, [pose.handL, pose.handR]);
    return { pose, phaseIndex, contraction01: Math.sin(arc * Math.PI), cycle01 };
  },

  // 21. CABLE ROTATOR CUFF EXTERNAL ROTATION (Sideways to Tower, 90° Pinned Elbow Gate Swing)
  cable_external_rotation: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = Math.PI / 2; // pulley tower sits cleanly on athlete's left (+X)!
    const rot = 1 - depth; // 0 = across belly, 1 = externally rotated outward to right (-X)!
    const pose = makeStandingBase(0.88, 0, 0.18);

    const ang = -0.35 + rot * 1.45; // sweeps from across navel out to -X!
    const elbowX = -0.22;
    const elbowY = 1.04;
    const forearmLen = 0.28;
    pose.handR.set(elbowX - Math.sin(ang) * forearmLen, elbowY, Math.cos(ang) * forearmLen);
    pose.handL.set(0.26, 0.88, 0.06);
    pose.elbowPoleR.set(-0.15, -0.95, -0.2).normalize();
    pose.handPostureL = 'neutral';

    // Mid-low cable tower anchor transformed by rotation.y = +PI/2: local (0, 1.06, 0.98) -> world (0.98, 1.06, 0)
    const pulleyLocal = new THREE.Vector3(0, 1.04, 0.98);
    const handLocal = pose.handR.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);
    positionCableStrands(eq.cableStrands, [pulleyLocal, handLocal]);
    eq.cableStack.position.y = 0.36 + rot * 0.16;

    return { pose, phaseIndex, contraction01: rot, cycle01 };
  },

  // 22. PRONE Y-T-W SCAPULAR RAISES (Floor Prone Cycling Smoothly Overhead Y -> Wide T -> Retracted W)
  prone_ytwl_raises: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const t = cycle01;
    const pelvis = new THREE.Vector3(0, 0.15, -0.14);
    const ribcage = new THREE.Vector3(0, 0.21, 0.28);
    const head = new THREE.Vector3(0, 0.24, 0.48);

    let handX: number;
    let handY: number;
    let handZ: number;
    let pIdx: 0 | 1 | 2 | 3 = 0;

    if (t < 0.33) {
      // Overhead Y
      const p = easeInOut(t / 0.33);
      handX = 0.3 + p * 0.08;
      handY = 0.12 + Math.sin(p * Math.PI) * 0.14 + 0.06;
      handZ = 0.78;
      pIdx = 0;
    } else if (t < 0.66) {
      // Wide Horizontal T
      const p = easeInOut((t - 0.33) / 0.33);
      handX = THREE.MathUtils.lerp(0.38, 0.74, p);
      handY = 0.22;
      handZ = THREE.MathUtils.lerp(0.78, 0.3, p);
      pIdx = 1;
    } else {
      // Retracted W squeeze
      const p = easeInOut((t - 0.66) / 0.34);
      handX = THREE.MathUtils.lerp(0.74, 0.34, p);
      handY = 0.24;
      handZ = THREE.MathUtils.lerp(0.3, 0.44, p);
      pIdx = p < 0.6 ? 2 : 3;
    }

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(handX, handY, handZ),
        handR: new THREE.Vector3(-handX, handY, handZ),
        footL: new THREE.Vector3(0.14, 0.05, -0.94),
        footR: new THREE.Vector3(-0.14, 0.05, -0.94),
        elbowPoleL: new THREE.Vector3(0.55, 0.55, -0.62).normalize(),
        elbowPoleR: new THREE.Vector3(-0.55, 0.55, -0.62).normalize(),
        kneePoleL: new THREE.Vector3(0.2, -0.1, 0).normalize(),
        kneePoleR: new THREE.Vector3(-0.2, -0.1, 0).normalize(),
        footForwardL: new THREE.Vector3(0, -0.15, -0.98).normalize(),
        footForwardR: new THREE.Vector3(0, -0.15, -0.98).normalize(),
        headForward: new THREE.Vector3(0, -0.95, 0.3).normalize(),
        handPostureL: 'neutral',
        handPostureR: 'neutral',
      },
      phaseIndex: pIdx,
      contraction01: 0.78,
      cycle01,
    };
  },

  // 23. KNEE-TO-WALL ANKLE MOBILIZATION (Half-Kneeling Facing Wall Driving Front Knee Over Toes)
  knee_to_wall_ankle: ({ cycle01, depth, phaseIndex, eq }) => {
    const wall = eq.use('studioWall');
    wall.root.position.set(0, 0, 0.96); // places wall cleanly at z = +0.52 in front of athlete!
    eq.floorMat.visible = true;
    const drive = depth; // 0 = neutral half-kneeling, 1 = knee gently tapping wall with heel glued flat!

    const pelvis = new THREE.Vector3(0, 0.52 - drive * 0.04, -0.18 + drive * 0.16);
    const ribcage = new THREE.Vector3(0, pelvis.y + 0.42, pelvis.z + 0.08 + drive * 0.06);
    const head = new THREE.Vector3(0, pelvis.y + 0.62, pelvis.z + 0.12 + drive * 0.08);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.2, 0.98).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.22, 0.96, 0.45),
        handR: new THREE.Vector3(-0.22, 0.96, 0.45),
        footL: new THREE.Vector3(0.16, 0.02, 0.28), // glued flat 4 inches from wall!
        footR: new THREE.Vector3(-0.16, 0.04, -0.62),
        elbowPoleL: new THREE.Vector3(0.4, -0.6, -0.68).normalize(),
        elbowPoleR: new THREE.Vector3(-0.4, -0.6, -0.68).normalize(),
        kneePoleL: new THREE.Vector3(0.05, 0.15, 0.98).normalize(),
        kneePoleR: new THREE.Vector3(0, -1, 0.15).normalize(),
        footForwardR: new THREE.Vector3(0, -0.25, -0.96).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: drive,
      cycle01,
    };
  },

  // 24. PRONE SCORPION TWIST (Face-Down Wide-T Arms Sweeping Heel Across Opposite Hip)
  scorpion_twist: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const sw = Math.sin(cycle01 * Math.PI * 2); // +1 = left leg crosses to right side; -1 = right leg crosses to left!
    const lCross = Math.max(0, sw);
    const rCross = Math.max(0, -sw);
    const hipRoll = sw * 0.95;

    const pelvis = new THREE.Vector3(0, 0.18 + Math.abs(sw) * 0.08, -0.12);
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
        handL: new THREE.Vector3(0.76, 0.05, 0.3),
        handR: new THREE.Vector3(-0.76, 0.05, 0.3),
        footL: new THREE.Vector3(
          0.14 - lCross * 0.66,
          0.06 + Math.sin(lCross * Math.PI) * 0.24,
          -0.92 + lCross * 0.44,
        ),
        footR: new THREE.Vector3(
          -0.14 + rCross * 0.66,
          0.06 + Math.sin(rCross * Math.PI) * 0.24,
          -0.92 + rCross * 0.44,
        ),
        elbowPoleL: new THREE.Vector3(0, 0.2, -0.98).normalize(),
        elbowPoleR: new THREE.Vector3(0, 0.2, -0.98).normalize(),
        kneePoleL: new THREE.Vector3(0.3, 0.1 + lCross * 0.9, 0).normalize(),
        kneePoleR: new THREE.Vector3(-0.3, 0.1 + rCross * 0.9, 0).normalize(),
        handPostureL: 'flat',
        handPostureR: 'flat',
      },
      phaseIndex,
      contraction01: Math.abs(sw),
      cycle01,
    };
  },

  // 25. TABLETOP CRAB REACH (Reverse Bridge Lifting Hips High + Overhead Arching Arm Reach)
  crab_reach: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const bridge = 1 - depth; // 0 = crab sit low, 1 = high tabletop bridge + sweeping overhead arch!
    const pelvis = new THREE.Vector3(0, 0.18 + bridge * 0.38, 0.04);
    const ribcage = new THREE.Vector3(0, 0.44 + bridge * 0.22, -0.28 - bridge * 0.04);
    const head = new THREE.Vector3(0, 0.6 + bridge * 0.14, -0.44 - bridge * 0.1);

    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, 0.65 + bridge * 0.32, 0.75 - bridge * 0.45).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        // Right hand planted firmly behind hips; left arm sweeps overhead in graceful bridge arch!
        handR: new THREE.Vector3(-0.24, 0.03, -0.42),
        handL: new THREE.Vector3(0.24 - bridge * 0.3, 0.04 + bridge * 1.12, -0.38 - bridge * 0.18),
        footL: new THREE.Vector3(0.18, 0.03, 0.56),
        footR: new THREE.Vector3(-0.18, 0.03, 0.56),
        elbowPoleL: new THREE.Vector3(0.4, 0.5, -0.75).normalize(),
        elbowPoleR: new THREE.Vector3(-0.25, 0.2, -0.94).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.85, 0.5).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.85, 0.5).normalize(),
        headForward: new THREE.Vector3(0, 0.25 + bridge * 0.55, 0.9 - bridge * 0.6).normalize(),
        handPostureR: 'flat',
        handPostureL: bridge > 0.2 ? 'neutral' : 'flat',
      },
      phaseIndex,
      contraction01: bridge,
      cycle01,
    };
  },

  // 26. QUADRUPED WRIST MOBILITY ROCKS (Palms Glued Flat Rocking Shoulders Gently Past Fingertips)
  wrist_mobility_rock: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const fwd = depth; // 0 = rocked gently back, 1 = shoulders leaning forward over fingertips!
    const pose = makeQuadrupedPose(0);
    const shiftZ = -0.08 + fwd * 0.24;
    pose.pelvis.z = -0.26 + shiftZ;
    pose.ribcage.z = 0.18 + shiftZ;
    pose.head.z = 0.38 + shiftZ;
    pose.spineMid = new THREE.Vector3(0, 0.47, -0.04 + shiftZ);
    // Hands remain strictly glued flat at z = 0.22 while torso glides over them!
    pose.handL.set(0.19, 0.03, 0.22);
    pose.handR.set(-0.19, 0.03, 0.22);
    return { pose, phaseIndex, contraction01: fwd, cycle01 };
  },
};
