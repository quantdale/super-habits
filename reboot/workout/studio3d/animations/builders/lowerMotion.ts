import * as THREE from 'three';
import {
  makeSeatedBase,
  makeStandingBase,
  positionBandBetween,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  evalSideWaves,
  mountHeldEquipment,
  showTurfTrack,
  transformPoseWorld,
  type HeldEquipKind,
  type SideMode,
} from '@/reboot/workout/studio3d/animations/builders/common';

export type LowerPosture =
  | 'squat_bilateral'
  | 'squat_front_rack'
  | 'squat_goblet'
  | 'squat_overhead'
  | 'squat_zercher'
  | 'squat_sumo'
  | 'squat_slant_board'
  | 'squat_spanish'
  | 'squat_cossack'
  | 'squat_pistol'
  | 'squat_shrimp'
  | 'squat_box'
  | 'squat_wall_sit'
  | 'hinge_deadlift'
  | 'hinge_rdl'
  | 'hinge_sumo_deadlift'
  | 'hinge_single_leg_rdl'
  | 'hinge_b_stance_rdl'
  | 'hinge_good_morning'
  | 'hinge_kb_swing'
  | 'lunge_static_split'
  | 'lunge_bulgarian'
  | 'lunge_forward'
  | 'lunge_reverse'
  | 'lunge_walking_turf'
  | 'lunge_lateral'
  | 'lunge_curtsy'
  | 'step_up'
  | 'step_down'
  | 'hip_thrust'
  | 'glute_bridge'
  | 'glute_bridge_single'
  | 'nordic_curl'
  | 'reverse_nordic'
  | 'leg_press'
  | 'leg_extension'
  | 'leg_curl_lying'
  | 'leg_curl_seated'
  | 'hip_abduction_standing'
  | 'hip_adduction_side_lying'
  | 'calf_raise_standing'
  | 'calf_raise_seated'
  | 'calf_raise_single_leg'
  | 'calf_raise_slant_eccentric'
  | 'tibialis_raise'
  | 'monster_walk_turf';

export type LowerMotionSpec = {
  posture: LowerPosture;
  equip: HeldEquipKind;
  sideMode?: SideMode;
  stanceHalf?: number;
  rom?: number;
  torsoLean?: number;
  isHold?: boolean;
  heelElevated?: boolean;
  /** Knee bend angle bias for soleus/bent-knee calf raises */
  bentKnee?: boolean;
  /** Band around knees/ankles */
  banded?: boolean;
  /** Balance pad under stance foot */
  onBalancePad?: boolean;
};

export function createLowerEvaluator(spec: LowerMotionSpec): ExerciseEvaluator {
  const {
    posture,
    equip,
    sideMode = 'bilateral',
    stanceHalf = 0.21,
    rom = 1,
    torsoLean = 0.24,
    isHold = false,
    heelElevated = false,
    bentKnee = false,
    banded = false,
    onBalancePad = false,
  } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const d = isHold ? 0.82 + Math.sin(cycle01 * Math.PI * 2) * 0.03 : depth * rom;
    const drive = 1 - depth;
    const activeSide = sideMode === 'left' ? 'L' : sideMode === 'right' ? 'R' : 'both';

    // -----------------------------------------------------------------------
    // 1. SQUAT VARIATIONS
    // -----------------------------------------------------------------------
    if (posture.startsWith('squat_')) {
      const isSumo = posture === 'squat_sumo';
      const isCossack = posture === 'squat_cossack';
      const isPistol = posture === 'squat_pistol';
      const isShrimp = posture === 'squat_shrimp';
      const isSlant = posture === 'squat_slant_board' || heelElevated;
      const isSpanish = posture === 'squat_spanish';
      const isBox = posture === 'squat_box';
      const isWallSit = posture === 'squat_wall_sit';

      if (isSlant) {
        const sb = eq.use('slantBoard');
        sb.root.position.set(0, 0, 0.02);
      }
      if (isBox) {
        const box = eq.use('plyoBox');
        box.root.position.set(0, 0, -0.56);
      }
      if (isWallSit) {
        eq.use('studioWall');
      }
      if (onBalancePad) {
        eq.use('balancePad');
      }

      const stance = isSumo || isCossack ? 0.36 : stanceHalf;
      const dropY = (isWallSit ? 0.38 : isBox ? 0.28 : 0.42) * d;
      const shiftX = isCossack ? Math.sin(cycle01 * Math.PI * 2) * 0.26 : 0;
      const lean = isWallSit
        ? 0.02
        : isSpanish
          ? 0.06
          : (posture === 'squat_front_rack' || posture === 'squat_overhead' ? 0.16 : torsoLean) * d;

      const footBaseY = onBalancePad ? 0.052 : isSlant ? 0.088 : 0.002;
      const pelvisY = 0.87 + (onBalancePad ? 0.05 : isSlant ? 0.07 : 0) - dropY;
      const pelvisZ = isWallSit ? -0.32 : isSpanish ? -0.1 : -d * 0.2;

      const pose = makeStandingBase(pelvisY, lean, stance);
      pose.pelvis.set(shiftX, pelvisY, pelvisZ);
      pose.ribcage.set(shiftX, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
      pose.head.set(shiftX, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
      pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
      pose.footL.set(stance, footBaseY, isWallSit ? 0.28 : 0.03);
      pose.footR.set(-stance, footBaseY, isWallSit ? 0.28 : 0.03);

      if (isSlant) {
        pose.footForwardL = new THREE.Vector3(0.08, -0.34, 0.93).normalize();
        pose.footForwardR = new THREE.Vector3(-0.08, -0.34, 0.93).normalize();
      }
      if (isPistol) {
        pose.footL.set(0.11, footBaseY, 0.02);
        pose.footR.set(-0.14, 0.2 + d * 0.12, 0.56 + d * 0.16);
        pose.kneePoleR.set(0, 0.8, 0.6).normalize();
      } else if (isShrimp) {
        pose.footL.set(0.11, footBaseY, 0.04);
        pose.footR.set(-0.14, 0.28 + d * 0.08, -0.44);
        pose.kneePoleR.set(0, -0.9, 0.4).normalize();
      }

      // Hand positions by rack/carry style
      if (posture === 'squat_overhead') {
        pose.handL.set(shiftX + 0.36, pose.ribcage.y + 0.48, pose.ribcage.z - 0.02);
        pose.handR.set(shiftX - 0.36, pose.ribcage.y + 0.48, pose.ribcage.z - 0.02);
        pose.elbowPoleL.set(0.4, -0.5, -0.7).normalize();
        pose.elbowPoleR.set(-0.4, -0.5, -0.7).normalize();
      } else if (posture === 'squat_front_rack' || posture === 'squat_zercher') {
        const yOff = posture === 'squat_zercher' ? -0.14 : 0.05;
        pose.handL.set(shiftX + 0.22, pose.ribcage.y + yOff, pose.ribcage.z + 0.16);
        pose.handR.set(shiftX - 0.22, pose.ribcage.y + yOff, pose.ribcage.z + 0.16);
        pose.elbowPoleL.set(0.4, -0.35, 0.85).normalize();
        pose.elbowPoleR.set(-0.4, -0.35, 0.85).normalize();
      } else if (posture === 'squat_goblet' || posture === 'squat_spanish') {
        pose.handL.set(shiftX + 0.11, pose.ribcage.y - 0.02, pose.ribcage.z + 0.32);
        pose.handR.set(shiftX - 0.11, pose.ribcage.y - 0.02, pose.ribcage.z + 0.32);
        pose.elbowPoleL.set(0.38, -0.78, 0.48).normalize();
        pose.elbowPoleR.set(-0.38, -0.78, 0.48).normalize();
      } else if (equip === 'barbell' || equip === 'dowel' || equip === 'smith') {
        pose.handL.set(shiftX + 0.35, pose.ribcage.y + 0.05, pose.ribcage.z - 0.09);
        pose.handR.set(shiftX - 0.35, pose.ribcage.y + 0.05, pose.ribcage.z - 0.09);
        pose.elbowPoleL.set(0.28, -0.82, -0.5).normalize();
        pose.elbowPoleR.set(-0.28, -0.82, -0.5).normalize();
      } else if (equip === 'dumbbells' || equip === 'kettlebell_dual') {
        const wSq = isSumo ? 0.38 : 0.32;
        pose.handL.set(shiftX + wSq, pose.pelvis.y - 0.1, pose.pelvis.z + 0.14);
        pose.handR.set(shiftX - wSq, pose.pelvis.y - 0.1, pose.pelvis.z + 0.14);
      } else {
        // Counterbalance arms forward for bodyweight / pistol / wall sit
        pose.handL.set(shiftX + 0.18, pose.ribcage.y - 0.04, pose.ribcage.z + 0.36 * d + 0.12);
        pose.handR.set(shiftX - 0.18, pose.ribcage.y - 0.04, pose.ribcage.z + 0.36 * d + 0.12);
      }

      if (isSpanish) {
        const band = eq.use('resistanceBand');
        const anchor = new THREE.Vector3(0, 0.42, -0.84);
        positionBandBetween(band, [
          new THREE.Vector3(stance + 0.04, 0.44, -0.06),
          anchor,
          new THREE.Vector3(-stance - 0.04, 0.44, -0.06),
        ]);
      } else if (banded) {
        const band = eq.use('resistanceBand');
        positionBandBetween(band, [
          new THREE.Vector3(stance + 0.11, 0.45, 0.28),
          new THREE.Vector3(-stance - 0.11, 0.45, 0.28),
        ]);
      }

      mountHeldEquipment(eq, pose, equip, {
        grip: equip === 'dumbbells' ? 'neutral' : 'pronated',
        activeSide,
        kbMode:
          posture === 'squat_front_rack' ? 'rack' : posture === 'squat_goblet' ? 'goblet' : 'hang',
      });
      return { pose, phaseIndex, contraction01: d, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 2. HIP HINGES (DEADLIFTS, RDLs, SINGLE-LEG RDL, GOOD MORNINGS, SWINGS)
    // -----------------------------------------------------------------------
    if (posture.startsWith('hinge_')) {
      const isSumo = posture === 'hinge_sumo_deadlift';
      const isSingle = posture === 'hinge_single_leg_rdl';
      const isBStance = posture === 'hinge_b_stance_rdl';
      const isGM = posture === 'hinge_good_morning';
      const isSwing = posture === 'hinge_kb_swing';
      const isConv = posture === 'hinge_deadlift' || isSumo;

      const stance = isSumo ? 0.36 : stanceHalf;
      const pelvisY = 0.86 - (isConv ? 0.32 : 0.09) * d;
      const pelvisZ = -0.26 * d;
      const lean = 0.04 + (isConv ? 0.96 : 1.12) * d;
      const pose = makeStandingBase(pelvisY, lean, stance);
      pose.pelvis.z = pelvisZ;
      pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
      pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
      pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();

      if (isSingle) {
        pose.footL.set(0.08, onBalancePad ? 0.052 : 0.002, 0.04);
        pose.footR.set(-0.1, 0.14 + d * 0.62, -0.18 - d * 0.64);
        pose.kneePoleR.set(0, -0.8, 0.6).normalize();
        if (onBalancePad) eq.use('balancePad');
      } else if (isBStance) {
        pose.footL.set(0.14, 0.002, 0.1);
        pose.footR.set(-0.16, 0.02, -0.26);
      }

      if (isGM) {
        pose.handL.set(0.35, pose.ribcage.y + 0.09, pose.ribcage.z - 0.14);
        pose.handR.set(-0.35, pose.ribcage.y + 0.09, pose.ribcage.z - 0.14);
      } else if (isSwing) {
        const up = 1 - d;
        pose.handL.set(0.12, 0.46 + up * 0.72, 0.14 + up * 0.44);
        pose.handR.set(-0.12, 0.46 + up * 0.72, 0.14 + up * 0.44);
      } else {
        const handY = Math.max(0.26, pose.ribcage.y - 0.5);
        const handZ = Math.max(isSumo ? 0.3 : 0.24, pose.ribcage.z + (isSumo ? 0.14 : 0.08));
        const hw = isSumo
          ? equip === 'dumbbells'
            ? 0.12
            : 0.18
          : equip === 'trap_bar'
            ? 0.34
            : 0.28;
        pose.handL.set(hw, handY, handZ);
        pose.handR.set(-hw, handY, handZ);
        if (isSumo) {
          pose.elbowPoleL.set(0.05, -0.6, 0.78).normalize();
          pose.elbowPoleR.set(-0.05, -0.6, 0.78).normalize();
        }
      }

      mountHeldEquipment(eq, pose, equip, {
        grip: equip === 'dumbbells' || equip === 'trap_bar' ? 'neutral' : 'pronated',
        activeSide,
        kbMode: 'hang',
      });
      return { pose, phaseIndex, contraction01: isSwing ? 1 - d : d, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 3. LUNGES, SPLIT SQUATS, STEP-UPS & STEP-DOWNS (INCLUDING WALKING TURF!)
    // -----------------------------------------------------------------------
    if (posture.startsWith('lunge_') || posture === 'step_up' || posture === 'step_down') {
      const isWalking = posture === 'lunge_walking_turf';
      const isLat = posture === 'lunge_lateral';
      const isCurtsy = posture === 'lunge_curtsy';
      const isBulgarian = posture === 'lunge_bulgarian';
      const isStep = posture === 'step_up' || posture === 'step_down';

      if (isWalking) {
        showTurfTrack(eq, { scrollCycle: cycle01 * 2, scrollDir: -1, showGrid: false });
      } else if (isLat) {
        showTurfTrack(eq, { showGrid: true, showLane: false });
      }
      if (isBulgarian) {
        const box = eq.use('plyoBox');
        box.root.position.set(0, 0, -0.82);
      } else if (isStep) {
        const box = eq.use('plyoBox');
        box.root.position.set(0, 0, posture === 'step_up' ? 0.56 : -0.18);
      }

      let pelvisY = 0.86 - d * 0.34;
      let pelvisX = 0;
      let pelvisZ = 0;
      const pose = makeStandingBase(pelvisY, 0.08 + d * 0.14, 0.16);

      if (isStep) {
        const up = posture === 'step_up' ? drive : 1 - d;
        pelvisY = 0.92 + up * 0.44;
        pelvisZ = posture === 'step_up' ? 0.08 + up * 0.44 : -0.14;
        pose.pelvis.set(0, pelvisY, pelvisZ);
        pose.ribcage.set(0, pelvisY + 0.44, pelvisZ + 0.04);
        pose.head.set(0, pelvisY + 0.64, pelvisZ + 0.04);
        pose.footL.set(0.14, 0.625, posture === 'step_up' ? 0.52 : -0.14);
        pose.footR.set(
          -0.16,
          posture === 'step_up'
            ? Math.max(0.004, up * 0.59) + Math.sin(up * Math.PI) * 0.34
            : Math.max(0.004, 0.59 - d * 0.52),
          posture === 'step_up' ? -0.14 + up * 0.66 : 0.38,
        );
      } else if (isLat) {
        const sw = Math.sin(cycle01 * Math.PI * 2);
        pelvisX = sw * 0.42;
        const drop = Math.abs(sw) * 0.34;
        pelvisY = 0.86 - drop;
        pose.pelvis.set(pelvisX, pelvisY, -drop * 0.3);
        pose.ribcage.set(pelvisX, pelvisY + 0.42, -drop * 0.15);
        pose.head.set(pelvisX, pelvisY + 0.62, -drop * 0.1);
        pose.footL.set(0.46, 0.002, 0.04);
        pose.footR.set(-0.46, 0.002, 0.04);
      } else if (isWalking) {
        const stride = Math.sin(cycle01 * Math.PI * 2);
        const drop = Math.abs(stride) * 0.28;
        pelvisY = 0.86 - drop;
        pose.pelvis.set(0, pelvisY, 0);
        pose.ribcage.set(0, pelvisY + 0.43, 0.04);
        pose.head.set(0, pelvisY + 0.63, 0.04);
        pose.footL.set(0.14, Math.max(0.002, Math.max(0, -stride) * 0.1), stride * 0.44);
        pose.footR.set(-0.14, Math.max(0.002, Math.max(0, stride) * 0.1), -stride * 0.44);
      } else {
        const revDist = equip === 'smith' ? -0.26 * d : -0.44 * d;
        const stepZ =
          posture === 'lunge_reverse' ? revDist : 0.36 * (posture === 'lunge_forward' ? d : 1);
        const rearZ = posture === 'lunge_reverse' ? revDist : isBulgarian ? -0.62 : -0.34;
        const frontZ = posture === 'lunge_reverse' ? 0.06 : stepZ;
        pose.pelvis.y = 0.8 - d * 0.28;
        pose.ribcage.y = pose.pelvis.y + 0.44;
        pose.head.y = pose.pelvis.y + 0.64;
        pose.footL.set(0.16, 0.002, frontZ);
        pose.footR.set(isCurtsy ? 0.24 : -0.16, isBulgarian ? 0.58 : 0.004 + d * 0.02, rearZ);
      }

      if (equip === 'barbell' || equip === 'dowel') {
        pose.handL.set(pelvisX + 0.34, pose.ribcage.y + 0.05, pose.ribcage.z - 0.09);
        pose.handR.set(pelvisX - 0.34, pose.ribcage.y + 0.05, pose.ribcage.z - 0.09);
      } else if (equip === 'dumbbells' || equip === 'kettlebell_dual') {
        pose.handL.set(pelvisX + 0.34, pose.pelvis.y - 0.04, pose.pelvis.z + 0.08);
        pose.handR.set(pelvisX - 0.34, pose.pelvis.y - 0.04, pose.pelvis.z + 0.08);
      } else if (equip === 'kettlebell_goblet' || equip === 'plate' || equip === 'medicine_ball') {
        pose.handL.set(pelvisX + 0.11, pose.ribcage.y - 0.04, pose.ribcage.z + 0.24);
        pose.handR.set(pelvisX - 0.11, pose.ribcage.y - 0.04, pose.ribcage.z + 0.24);
      } else {
        pose.handL.set(pelvisX + 0.22, pose.pelvis.y + 0.1, pose.pelvis.z + 0.12);
        pose.handR.set(pelvisX - 0.22, pose.pelvis.y + 0.1, pose.pelvis.z + 0.12);
      }
      mountHeldEquipment(eq, pose, equip, { grip: 'neutral', activeSide });
      return { pose, phaseIndex, contraction01: d, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 4. HIP THRUSTS & GLUTE BRIDGES
    // -----------------------------------------------------------------------
    if (
      posture === 'hip_thrust' ||
      posture === 'glute_bridge' ||
      posture === 'glute_bridge_single'
    ) {
      const isThrust = posture === 'hip_thrust';
      if (isThrust) {
        eq.flatBench.visible = true;
        eq.flatBench.position.set(0, 0, -0.74);
      } else eq.floorMat.visible = true;
      const lift = drive * rom;
      const pelY = isThrust ? 0.22 + lift * 0.32 : 0.12 + lift * 0.28;
      const ribY = isThrust ? 0.53 : 0.14;
      const pose = {
        pelvis: new THREE.Vector3(0, pelY, 0.24),
        ribcage: new THREE.Vector3(0, ribY, -0.18),
        head: new THREE.Vector3(0, ribY + 0.06, -0.38),
        torsoForward: new THREE.Vector3(0, 0.96, 0.28).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.26, pelY + 0.14, 0.24),
        handR: new THREE.Vector3(-0.26, pelY + 0.14, 0.24),
        footL: new THREE.Vector3(0.18, 0.004, 0.72),
        footR:
          posture === 'glute_bridge_single'
            ? new THREE.Vector3(-0.16, 0.42 + lift * 0.28, 0.88)
            : new THREE.Vector3(-0.18, 0.004, 0.72),
        elbowPoleL: new THREE.Vector3(0.7, -0.4, -0.5).normalize(),
        elbowPoleR: new THREE.Vector3(-0.7, -0.4, -0.5).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.9, 0.42).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.9, 0.42).normalize(),
      };
      mountHeldEquipment(eq, pose, equip, { grip: 'pronated' });
      return { pose, phaseIndex, contraction01: lift, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 5. NORDICS, MACHINES, ABDUCTION/ADDUCTION, CALVES, TIBIALIS & MONSTER WALK
    // -----------------------------------------------------------------------
    if (posture === 'nordic_curl' || posture === 'reverse_nordic') {
      eq.floorMat.visible = true;
      const isRev = posture === 'reverse_nordic';
      if (!isRev) eq.use('nordicAnchor');
      const ang = isRev ? -d * 0.72 : d * 0.88;
      const kneeY = 0.14;
      const kneeZ = isRev ? 0.06 : -0.12;
      const pelY = kneeY + Math.cos(ang) * 0.42;
      const pelZ = kneeZ + Math.sin(ang) * 0.42;
      const ribY = pelY + Math.cos(ang) * 0.44;
      const ribZ = pelZ + Math.sin(ang) * 0.44;
      const pose = {
        pelvis: new THREE.Vector3(0, pelY, pelZ),
        ribcage: new THREE.Vector3(0, ribY, ribZ),
        head: new THREE.Vector3(0, ribY + Math.cos(ang) * 0.2, ribZ + Math.sin(ang) * 0.2),
        torsoForward: new THREE.Vector3(0, -Math.sin(ang), Math.cos(ang)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.22, ribY - 0.14, ribZ + 0.16),
        handR: new THREE.Vector3(-0.22, ribY - 0.14, ribZ + 0.16),
        footL: new THREE.Vector3(0.15, 0.21, -0.46),
        footR: new THREE.Vector3(-0.15, 0.21, -0.46),
        elbowPoleL: new THREE.Vector3(0.5, -0.5, -0.7).normalize(),
        elbowPoleR: new THREE.Vector3(-0.5, -0.5, -0.7).normalize(),
        kneePoleL: new THREE.Vector3(0.04, -0.8, 0.6).normalize(),
        kneePoleR: new THREE.Vector3(-0.04, -0.8, 0.6).normalize(),
      };
      return { pose, phaseIndex, contraction01: d, cycle01 };
    }

    if (posture === 'leg_press') {
      eq.legPress.visible = true;
      const push = drive * 0.34 * rom;
      eq.legPressSled.position.set(0, 0.8 + push * 0.65, 0.54 + push * 0.72);
      const pose = makeSeatedBase(0.46, -0.22, -0.52, 0.52, 0.2);
      pose.footL.set(0.2, 0.8 + push * 0.65, 0.34 + push * 0.72);
      pose.footR.set(-0.2, 0.8 + push * 0.65, 0.34 + push * 0.72);
      pose.handL.set(0.28, 0.44, -0.14);
      pose.handR.set(-0.28, 0.44, -0.14);
      pose.kneePoleL.set(0.16, 0.92, 0.36).normalize();
      pose.kneePoleR.set(-0.16, 0.92, 0.36).normalize();
      return { pose, phaseIndex, contraction01: drive, cycle01 };
    }

    if (posture === 'leg_extension' || posture === 'leg_curl_seated') {
      const mach = eq.use('legExtMachine');
      const isExt = posture === 'leg_extension';
      const w = evalSideWaves(cycle01, isHold ? 0.2 : depth, sideMode);
      const extL = isExt ? w.l * rom : (1 - w.l) * rom;
      const extR = isExt ? w.r * rom : (1 - w.r) * rom;
      mach.lapPad.visible = false;
      mach.arm.rotation.x = -(isExt ? w.active : 1 - w.active) * 1.15;
      const pose = makeSeatedBase(0.62, -0.04, -0.08, 0.36, 0.16);
      pose.footL.set(0.15, 0.16 + extL * 0.42, 0.22 + extL * 0.46);
      pose.footR.set(-0.15, 0.16 + extR * 0.42, 0.22 + extR * 0.46);
      pose.handL.set(0.27, 0.6, 0.04);
      pose.handR.set(-0.27, 0.6, 0.04);
      return { pose, phaseIndex, contraction01: w.active, cycle01 };
    }

    if (posture === 'leg_curl_lying') {
      eq.legCurlStation.visible = true;
      const curl = drive * rom;
      eq.legCurlArm.rotation.x = -curl * 1.45;
      const pose = {
        pelvis: new THREE.Vector3(0, 0.64, -0.02),
        ribcage: new THREE.Vector3(0, 0.66, 0.42),
        head: new THREE.Vector3(0, 0.69, 0.62),
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.24, 0.54, 0.58),
        handR: new THREE.Vector3(-0.24, 0.54, 0.58),
        footL: new THREE.Vector3(0.14, 0.54 + curl * 0.36, -0.78 + curl * 0.44),
        footR: new THREE.Vector3(-0.14, 0.54 + curl * 0.36, -0.78 + curl * 0.44),
        elbowPoleL: new THREE.Vector3(0.5, -0.5, -0.7).normalize(),
        elbowPoleR: new THREE.Vector3(-0.5, -0.5, -0.7).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0).normalize(),
        kneePoleR: new THREE.Vector3(0, -1, 0).normalize(),
      };
      return { pose, phaseIndex, contraction01: curl, cycle01 };
    }

    if (posture === 'hip_abduction_standing') {
      const lift = drive * 0.36 * rom;
      const pose = makeStandingBase(0.88, 0.02, 0.14);
      pose.footL.set(0.12, 0.002, 0.02);
      pose.footR.set(-0.16 - lift, 0.04 + lift * 0.42, 0.02);
      if (banded) {
        positionBandBetween(eq.use('resistanceBand'), [
          new THREE.Vector3(0.12, 0.14, 0.09),
          new THREE.Vector3(-0.16 - lift, 0.16 + lift * 0.4, 0.09),
        ]);
      }
      return { pose, phaseIndex, contraction01: drive, cycle01 };
    }

    if (posture === 'hip_adduction_side_lying') {
      eq.floorMat.visible = true;
      const lift = drive * 0.32 * rom;
      const pose = {
        pelvis: new THREE.Vector3(0, 0.22, 0),
        ribcage: new THREE.Vector3(0, 0.3, 0.42),
        head: new THREE.Vector3(0, 0.34, 0.62),
        torsoForward: new THREE.Vector3(1, 0, 0),
        torsoRight: new THREE.Vector3(0, -1, 0),
        handL: new THREE.Vector3(0.24, 0.14, 0.36),
        handR: new THREE.Vector3(-0.08, 0.14, 0.58),
        footL: new THREE.Vector3(0.28, 0.04, -0.34),
        footR: new THREE.Vector3(-0.04, 0.06 + lift, -0.78),
        elbowPoleL: new THREE.Vector3(0.4, 0.7, -0.5).normalize(),
        elbowPoleR: new THREE.Vector3(0.25, 0.4, 0.88).normalize(),
        kneePoleL: new THREE.Vector3(0.8, 0.5, 0.2).normalize(),
        kneePoleR: new THREE.Vector3(1, 0, 0),
      };
      return { pose, phaseIndex, contraction01: drive, cycle01 };
    }

    if (posture === 'monster_walk_turf') {
      showTurfTrack(eq, { scrollCycle: cycle01 * 2, scrollDir: -1, lateral: true });
      const step = Math.sin(cycle01 * Math.PI * 2);
      const pose = makeStandingBase(0.7, 0.22, 0.24);
      pose.footL.set(
        0.24 + Math.max(0, step) * 0.18,
        Math.max(0.002, Math.max(0, step) * 0.05),
        0.02,
      );
      pose.footR.set(
        -0.24 + Math.min(0, step) * 0.18,
        Math.max(0.002, Math.max(0, -step) * 0.05),
        0.02,
      );
      positionBandBetween(eq.use('resistanceBand'), [
        new THREE.Vector3(pose.footL.x, 0.42, 0.12),
        new THREE.Vector3(pose.footR.x, 0.42, 0.12),
      ]);
      transformPoseWorld(pose, Math.sin(cycle01 * Math.PI * 2) * 0.32, 0, 0, 0);
      return { pose, phaseIndex, contraction01: Math.abs(step), cycle01 };
    }

    // Calves & Tibialis (standing, seated, single-leg, slant-board eccentric, tibialis)
    if (posture === 'calf_raise_seated') {
      const sc = eq.use('seatedCalf');
      const lift = drive * 0.09 * rom;
      sc.arm.rotation.x = 0.68 - lift * 1.2;
      const pose = makeSeatedBase(0.56, -0.18, 0.04, 0.36, 0.16);
      pose.footL.set(0.16, 0.18 + lift, 0.36);
      pose.footR.set(-0.16, 0.18 + lift, 0.36);
      pose.handL.set(0.2, 0.72 + lift, 0.28);
      pose.handR.set(-0.2, 0.72 + lift, 0.28);
      return { pose, phaseIndex, contraction01: drive, cycle01 };
    }

    if (posture === 'tibialis_raise') {
      eq.use('studioWall');
      const lift = drive * 0.36 * rom;
      const pose = makeStandingBase(0.84, -0.14, 0.16);
      pose.pelvis.z = -0.22;
      pose.ribcage.z = -0.24;
      pose.head.z = -0.24;
      pose.footL.set(0.15, 0.004, 0.24);
      pose.footR.set(-0.15, 0.004, 0.24);
      pose.footForwardL = new THREE.Vector3(0, lift, Math.cos(lift)).normalize();
      pose.footForwardR = new THREE.Vector3(0, lift, Math.cos(lift)).normalize();
      return { pose, phaseIndex, contraction01: drive, cycle01 };
    }

    // Standing / Single-Leg / Slant Eccentric Calf Raises
    const isSlant = posture === 'calf_raise_slant_eccentric';
    const isSingle = posture === 'calf_raise_single_leg';
    if (isSlant) eq.use('slantBoard');
    else eq.calfBlock.visible = true;

    const lift = (isHold ? 0.55 : drive) * 0.11 * rom;
    const baseY = isSlant ? 0.11 : 0.168;
    const kneeDrop = bentKnee ? 0.16 : 0;
    const pose = makeStandingBase(0.88 + baseY - kneeDrop + lift, bentKnee ? 0.12 : 0.02, 0.15);
    pose.footL.set(isSingle ? 0.06 : 0.15, baseY + lift, 0.04);
    pose.footR.set(
      isSingle ? -0.16 : -0.15,
      isSingle ? baseY + 0.22 : baseY + lift,
      isSingle ? -0.18 : 0.04,
    );
    pose.footForwardL = new THREE.Vector3(0, -lift * 3.2, 1).normalize();
    if (!isSingle) pose.footForwardR = new THREE.Vector3(0, -lift * 3.2, 1).normalize();
    if (equip !== 'none') {
      pose.handL.set(0.28, pose.pelvis.y - 0.06, 0.06);
      pose.handR.set(-0.28, pose.pelvis.y - 0.06, 0.06);
      mountHeldEquipment(eq, pose, equip, { grip: 'neutral', activeSide });
    }
    return { pose, phaseIndex, contraction01: drive, cycle01 };
  };
}
