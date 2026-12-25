import * as THREE from 'three';
import {
  alignHandToObjectAxis,
  easeInOut,
  keyframes,
  makeStandingBase,
  mirrorX,
  positionBarBetween,
  positionBattleRopes,
  positionKettlebellAtHand,
  positionKettlebellRackOrOverhead,
  positionSkiErgCables,
  syncDualDumbbellsToGrip,
  updateLinePoints,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

const _xGrip = new THREE.Vector3(1, 0, 0);
const _yGrip = new THREE.Vector3(0, 1, 0);
const _negY = new THREE.Vector3(0, -1, 0);

/** Pulls hand targets back to where the arms can really reach, so held weights stay in the hand. */
/** Places one leg between a planted squat stance (0) and kneeling on that knee (1). */
function placeKneelingLeg(pose: RigPose, side: 'L' | 'R', kneel01: number, stanceZ: number) {
  const x = side === 'L' ? 0.17 : -0.17;
  const swing = Math.sin(kneel01 * Math.PI) * 0.1;
  const { lerp } = THREE.MathUtils;
  pose[`foot${side}`].set(x, kneel01 * 0.06 + swing, lerp(stanceZ, stanceZ - 0.58, kneel01));
  pose[`kneePole${side}`].set(x * 0.8, lerp(0.2, -0.45, kneel01), 0.92).normalize();
}

/** Leans a standing base about its hips, which sit at `pelvisZ`. */
function makeLeaningBase(pelvisY: number, pelvisZ: number, lean: number, stanceHalf = 0.17) {
  const pose = makeStandingBase(pelvisY, lean, stanceHalf);
  pose.pelvis.z += pelvisZ;
  pose.ribcage.z += pelvisZ;
  pose.head.z += pelvisZ;
  return pose;
}

function clampPoseArms(pose: RigPose): void {
  pose.handL.copy(solveArm(pose, 'L').hand);
  pose.handR.copy(solveArm(pose, 'R').hand);
}

export type CardioAnimId =
  | 'burpee'
  | 'mountain_climber'
  | 'cardio_run'
  | 'cardio_bike'
  | 'cardio_row'
  | 'jump_rope'
  | 'assault_air_bike'
  | 'ski_erg'
  | 'incline_treadmill_walk'
  | 'power_clean'
  | 'barbell_thruster'
  | 'kettlebell_clean_and_press'
  | 'kettlebell_snatch'
  | 'turkish_get_up'
  | 'kettlebell_windmill'
  | 'kettlebell_halo'
  | 'box_jump'
  | 'broad_jump'
  | 'jump_squat'
  | 'split_jump_lunge'
  | 'skater_hop'
  | 'jumping_jack'
  | 'high_knees'
  | 'battle_rope_waves'
  | 'medicine_ball_slam'
  | 'sled_push'
  | 'a_skip'
  | 'pogo_jumps'
  | 'single_leg_pogo_hops'
  | 'double_leg_lateral_hops'
  | 'alternating_step_up_jumps'
  | 'kneeling_squat_jump'
  | 'surrender_squat_jump'
  | 'half_kneeling_lunge_jump'
  | 'rapid_split_stance_switches'
  | 'rotational_med_ball_slam'
  | 'plate_toe_taps'
  | 'agility_in_in_out_out'
  | 'agility_icky_shuffle'
  | 'agility_jump_squat'
  | 'dumbbell_thruster'
  | 'plate_halo_rotational_lunge';

export const CARDIO_ANIMATIONS: Record<CardioAnimId, ExerciseEvaluator> = {
  // 1. BURPEE (Explosive Vertical Jump -> Athletic Crouch -> Crisp Straight-Body Push-Up -> Squat Pop-Up)
  burpee: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const t = ((cycle01 % 1) + 1) % 1;

    // Continuous parametric keypoints centered so t=0.00 is Jump Apex, t=0.25 Crouch, t=0.50 Straight Push-Up, t=0.75 Pop-Up
    let pelvisY: number;
    let pelvisZ: number;
    let lean: number;
    let footX: number;
    let footY: number;
    let footZ: number;
    let handX: number;
    let handY: number;
    let handZ: number;
    let plankMix = 0;
    let phaseIndex: 0 | 1 | 2 | 3 = 0;
    let contraction01 = 0.5;

    if (t < 0.14) {
      // Soft landing from jump apex down into ready stance
      const p = easeInOut(t / 0.14);
      pelvisY = THREE.MathUtils.lerp(1.02, 0.84, p);
      pelvisZ = 0.0;
      lean = THREE.MathUtils.lerp(0.02, 0.12, p);
      footX = THREE.MathUtils.lerp(0.18, 0.21, p);
      footY = 0.055 + (1 - p) * 0.19;
      footZ = 0.02;
      handX = THREE.MathUtils.lerp(0.25, 0.28, p);
      handY = THREE.MathUtils.lerp(1.88, 0.92, p);
      handZ = THREE.MathUtils.lerp(0.14, 0.22, p) + Math.sin(p * Math.PI) * 0.14;
      plankMix = 0;
      phaseIndex = 0;
      contraction01 = 0.85 - p * 0.35;
    } else if (t < 0.25) {
      // Drop smoothly into athletic crouch planting hands cleanly outside thighs onto mat
      const p = easeInOut((t - 0.14) / 0.11);
      pelvisY = THREE.MathUtils.lerp(0.84, 0.45, p);
      pelvisZ = THREE.MathUtils.lerp(0.0, -0.12, p);
      lean = THREE.MathUtils.lerp(0.12, 1.04, p);
      footX = THREE.MathUtils.lerp(0.21, 0.2, p);
      footY = 0.055;
      footZ = THREE.MathUtils.lerp(0.02, -0.04, p);
      handX = THREE.MathUtils.lerp(0.28, 0.37, p);
      handY = THREE.MathUtils.lerp(0.92, 0.036, p);
      handZ = THREE.MathUtils.lerp(0.22, 0.36, p) + Math.sin(p * Math.PI) * 0.1;
      plankMix = p * 0.22;
      phaseIndex = 0;
      contraction01 = 0.5 + p * 0.25;
    } else if (t < 0.44) {
      // Kick feet cleanly back into ruler-straight high plank (knees lock straight above mat!)
      const p = easeInOut((t - 0.25) / 0.19);
      pelvisY = THREE.MathUtils.lerp(0.45, 0.44, p) + Math.sin(p * Math.PI) * 0.04;
      pelvisZ = THREE.MathUtils.lerp(-0.12, 0.0, p);
      lean = THREE.MathUtils.lerp(1.04, 1.28, p);
      footX = THREE.MathUtils.lerp(0.2, 0.15, p);
      footY = THREE.MathUtils.lerp(0.055, 0.145, p) + Math.sin(p * Math.PI) * 0.08;
      footZ = THREE.MathUtils.lerp(-0.04, -0.8, p);
      handX = THREE.MathUtils.lerp(0.37, 0.28, p);
      handY = 0.036;
      handZ = THREE.MathUtils.lerp(0.36, 0.42, p);
      plankMix = THREE.MathUtils.lerp(0.22, 1, p);
      phaseIndex = 1;
      contraction01 = 0.75 + p * 0.15;
    } else if (t < 0.6) {
      // Crisp straight-body push-up dip (t=0.52 bottom: hips & knees lock ruler-straight above mat!)
      const p = (t - 0.44) / 0.16;
      const dip = Math.sin(p * Math.PI);
      pelvisY = 0.44 - dip * 0.075;
      pelvisZ = 0.0;
      lean = 1.28 + dip * 0.15;
      footX = 0.15;
      footY = 0.145;
      footZ = -0.8 - dip * 0.015;
      handX = 0.28;
      handY = 0.036;
      handZ = 0.42;
      plankMix = 1;
      phaseIndex = 1;
      contraction01 = 0.85 + dip * 0.15;
    } else if (t < 0.78) {
      // Snap feet cleanly forward back into athletic crouch
      const p = easeInOut((t - 0.6) / 0.18);
      pelvisY = THREE.MathUtils.lerp(0.44, 0.45, p) + Math.sin(p * Math.PI) * 0.04;
      pelvisZ = THREE.MathUtils.lerp(0.0, -0.12, p);
      lean = THREE.MathUtils.lerp(1.28, 1.04, p);
      footX = THREE.MathUtils.lerp(0.15, 0.2, p);
      footY = THREE.MathUtils.lerp(0.145, 0.055, p) + Math.sin(p * Math.PI) * 0.08;
      footZ = THREE.MathUtils.lerp(-0.8, -0.04, p);
      handX = THREE.MathUtils.lerp(0.28, 0.37, p);
      handY = 0.036;
      handZ = THREE.MathUtils.lerp(0.42, 0.36, p);
      plankMix = THREE.MathUtils.lerp(1, 0.22, p);
      phaseIndex = 2;
      contraction01 = 0.85;
    } else {
      // Explode straight up from crouch into full vertical jump with overhead reach (exact t=0 match!)
      const rawP = (t - 0.78) / 0.22;
      const p = rawP * 0.45 + easeInOut(rawP) * 0.55;
      pelvisY = THREE.MathUtils.lerp(0.45, 1.02, p);
      pelvisZ = THREE.MathUtils.lerp(-0.12, 0.0, p);
      lean = THREE.MathUtils.lerp(1.04, 0.02, p);
      footX = THREE.MathUtils.lerp(0.2, 0.18, p);
      footY = 0.055 + Math.max(0, (p - 0.4) / 0.6) * 0.19;
      footZ = THREE.MathUtils.lerp(-0.04, 0.02, p);
      handX = THREE.MathUtils.lerp(0.37, 0.25, p);
      handY = THREE.MathUtils.lerp(0.036, 1.88, p);
      handZ = THREE.MathUtils.lerp(0.36, 0.14, p) + Math.sin(p * Math.PI) * 0.16;
      plankMix = (1 - p) * 0.22;
      phaseIndex = p < 0.45 ? 2 : 3;
      contraction01 = 0.8 + p * 0.2;
    }

    const sinL = Math.sin(lean);
    const cosL = Math.cos(lean);
    const pelvis = new THREE.Vector3(0, pelvisY, pelvisZ);
    const ribcage = new THREE.Vector3(0, pelvisY + 0.44 * cosL, pelvisZ + 0.44 * sinL);
    const head = new THREE.Vector3(0, pelvisY + 0.64 * cosL, pelvisZ + 0.64 * sinL);
    const torsoForward = new THREE.Vector3(0, -sinL, cosL).normalize();

    const elbowPoleL = new THREE.Vector3(
      THREE.MathUtils.lerp(0.68, 0.58, plankMix),
      THREE.MathUtils.lerp(-0.22, 0.42, plankMix),
      THREE.MathUtils.lerp(-0.7, -0.7, plankMix),
    ).normalize();
    const elbowPoleR = new THREE.Vector3(-elbowPoleL.x, elbowPoleL.y, elbowPoleL.z);

    const kneePoleL = new THREE.Vector3(
      THREE.MathUtils.lerp(0.32, 0.04, plankMix),
      THREE.MathUtils.lerp(0.1, -0.48, plankMix),
      THREE.MathUtils.lerp(0.94, 0.88, plankMix),
    ).normalize();
    const kneePoleR = new THREE.Vector3(-kneePoleL.x, kneePoleL.y, kneePoleL.z);

    const footFwd = new THREE.Vector3(
      0,
      THREE.MathUtils.lerp(0, -0.76, plankMix),
      THREE.MathUtils.lerp(1, 0.65, plankMix),
    ).normalize();

    const headForward = new THREE.Vector3(
      0,
      THREE.MathUtils.lerp(0, -0.68, plankMix),
      THREE.MathUtils.lerp(1, 0.73, plankMix),
    ).normalize();

    // Strictly orthogonal continuous finger/palm basis (dot === 0 everywhere -> zero wrist flip!)
    const handAlpha = THREE.MathUtils.lerp(
      THREE.MathUtils.clamp((handY - 0.92) * 1.4, -0.45, 0.72),
      0,
      plankMix,
    );
    const handFwd = new THREE.Vector3(0, Math.sin(handAlpha), Math.cos(handAlpha));
    const handNormal = new THREE.Vector3(0, Math.cos(handAlpha), -Math.sin(handAlpha));

    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward,
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL: new THREE.Vector3(handX, handY, handZ),
      handR: new THREE.Vector3(-handX, handY, handZ),
      footL: new THREE.Vector3(footX, footY, footZ),
      footR: new THREE.Vector3(-footX, footY, footZ),
      elbowPoleL,
      elbowPoleR,
      kneePoleL,
      kneePoleR,
      footForwardL: footFwd.clone(),
      footForwardR: footFwd.clone(),
      headForward,
      handPostureL: 'flat',
      handPostureR: 'flat',
      handPalmNormalL: handNormal.clone(),
      handPalmNormalR: handNormal.clone(),
      handForwardL: handFwd.clone(),
      handForwardR: handFwd.clone(),
    };
    clampPoseArms(pose);
    return { pose, phaseIndex, contraction01, cycle01 };
  },

  // 2. MOUNTAIN CLIMBER (High Straight Plank + Deep Explosive Knee Drive Toward Chest)
  mountain_climber: ({ cycle01, phaseIndex, eq }) => {
    eq.floorMat.visible = true;
    const drive = Math.cos(cycle01 * Math.PI * 2);
    const lIn = Math.max(0, drive);
    const rIn = Math.max(0, -drive);
    const pelvis = new THREE.Vector3(0, 0.49, -0.02);
    const ribcage = new THREE.Vector3(0, 0.57, 0.4);
    const head = new THREE.Vector3(0, 0.62, 0.6);
    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward: new THREE.Vector3(0, -0.96, 0.27).normalize(),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL: new THREE.Vector3(0.26, 0.028, 0.43),
      handR: new THREE.Vector3(-0.26, 0.028, 0.43),
      footL: new THREE.Vector3(0.13 - lIn * 0.04, 0.16 + lIn * 0.16, -0.84 + lIn * 0.72),
      footR: new THREE.Vector3(-0.13 + rIn * 0.04, 0.16 + rIn * 0.16, -0.84 + rIn * 0.72),
      elbowPoleL: new THREE.Vector3(0.32, 0.25, -0.91).normalize(),
      elbowPoleR: new THREE.Vector3(-0.32, 0.25, -0.91).normalize(),
      kneePoleL: new THREE.Vector3(0.1, -0.06 + lIn * 0.22, 0.98).normalize(),
      kneePoleR: new THREE.Vector3(-0.1, -0.06 + rIn * 0.22, 0.98).normalize(),
      footForwardL: new THREE.Vector3(0, -0.78, 0.62).normalize(),
      footForwardR: new THREE.Vector3(0, -0.78, 0.62).normalize(),
      headForward: new THREE.Vector3(0, -0.78, 0.62).normalize(),
      handPostureL: 'flat',
      handPostureR: 'flat',
      handForwardL: new THREE.Vector3(0, 0, 1),
      handForwardR: new THREE.Vector3(0, 0, 1),
    };
    clampPoseArms(pose);
    return {
      pose,
      phaseIndex,
      contraction01: Math.abs(drive),
      cycle01,
    };
  },

  // 3. TREADMILL RUN
  cardio_run: ({ cycle01, phaseIndex, sine, eq }) => {
    eq.treadmill.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const bounce = Math.abs(Math.sin(ph)) * 0.045;
    const pose = makeStandingBase(0.905 + bounce, 0.12, 0.13);
    // The foot rides the belt backward flat, then lifts and swings forward.
    const swingL = Math.max(0, -Math.sin(ph));
    const swingR = Math.max(0, Math.sin(ph));
    pose.footL.set(0.12, 0.12 + swingL * 0.2, Math.cos(ph) * 0.3);
    pose.footR.set(-0.12, 0.12 + swingR * 0.2, -Math.cos(ph) * 0.3);
    pose.footForwardL = new THREE.Vector3(0, -0.6 * swingL, 1).normalize();
    pose.footForwardR = new THREE.Vector3(0, -0.6 * swingR, 1).normalize();
    pose.handL.set(0.25, 1.08 + Math.sin(ph + Math.PI) * 0.07, 0.16 - Math.cos(ph) * 0.2);
    pose.handR.set(-0.25, 1.08 + Math.sin(ph) * 0.07, 0.16 + Math.cos(ph) * 0.2);
    pose.headForward = new THREE.Vector3(0, 0, 1);
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    eq.treadmillStripes.forEach((s, idx) => {
      const z = ((((-0.6 + idx * 0.38 - cycle01 * 1.52) % 1.52) + 1.52) % 1.52) - 0.72;
      s.position.z = z;
    });
    return { pose, phaseIndex, contraction01: sine, cycle01 };
  },

  // 4. STATIONARY BIKE
  cardio_bike: ({ cycle01, phaseIndex, sine, eq }) => {
    eq.bike.visible = true;
    const ph = -cycle01 * Math.PI * 2; // over the top and forward
    eq.bikeWheel.rotation.x = -ph * 2;
    eq.bikeCranks.rotation.x = -ph;
    eq.bikePedalL.rotation.x = ph;
    eq.bikePedalR.rotation.x = ph;
    const pelvis = new THREE.Vector3(0, 0.84, -0.26);
    const ribcage = new THREE.Vector3(0, 1.18, -0.02);
    const head = new THREE.Vector3(0, 1.36, 0.12);
    const crankR = 0.17;
    const crankY = 0.32;
    const crankZ = 0.06;
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -0.52, 0.85).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.22, 1.02, 0.36),
        handR: new THREE.Vector3(-0.22, 1.02, 0.36),
        handGripAxisL: _xGrip,
        handGripAxisR: _xGrip,
        footL: new THREE.Vector3(
          0.14,
          crankY + Math.sin(ph) * crankR,
          crankZ + Math.cos(ph) * crankR,
        ),
        footR: new THREE.Vector3(
          -0.14,
          crankY - Math.sin(ph) * crankR,
          crankZ - Math.cos(ph) * crankR,
        ),
        elbowPoleL: new THREE.Vector3(0.3, -0.7, -0.6).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, -0.7, -0.6).normalize(),
        kneePoleL: new THREE.Vector3(0.08, 0.6, 0.8).normalize(),
        kneePoleR: new THREE.Vector3(-0.08, 0.6, 0.8).normalize(),
        headForward: new THREE.Vector3(0, -0.1, 0.99).normalize(),
      },
      phaseIndex,
      contraction01: sine,
      cycle01,
    };
  },

  // 5. ROWING MACHINE (Authentic 1:2 Drive/Recovery Sequencing)
  cardio_row: ({ cycle01, eq }) => {
    eq.rower.visible = true;
    const t = ((cycle01 % 1) + 1) % 1;
    let legDrive: number;
    let hipSwing: number;
    let armPull: number;
    let rowPhase: 0 | 1 | 2 | 3;

    if (t < 0.38) {
      rowPhase = 0;
      legDrive = easeInOut(t / 0.24);
      hipSwing = easeInOut((t - 0.12) / 0.2);
      armPull = easeInOut((t - 0.2) / 0.18);
    } else if (t < 0.46) {
      rowPhase = 1;
      legDrive = 1;
      hipSwing = 1;
      armPull = 1;
    } else {
      rowPhase = t < 0.86 ? 2 : 3;
      armPull = 1 - easeInOut((t - 0.46) / 0.18);
      hipSwing = 1 - easeInOut((t - 0.58) / 0.2);
      legDrive = 1 - easeInOut((t - 0.72) / 0.26);
    }

    const seatZ = 0.18 - legDrive * 0.4;
    const lean = 0.34 - hipSwing * 0.6;
    const pelvis = new THREE.Vector3(0, 0.44, seatZ);
    const ribcage = new THREE.Vector3(
      0,
      0.44 + 0.44 * Math.cos(lean),
      seatZ + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(0, 0.44 + 0.64 * Math.cos(lean), seatZ + 0.64 * Math.sin(lean));
    const handleZ = ribcage.z + 0.5 - armPull * 0.31;
    const handleY = 0.77 + armPull * 0.03;
    const handL = new THREE.Vector3(0.16, handleY, handleZ);
    const handR = new THREE.Vector3(-0.16, handleY, handleZ);

    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL,
      handR,
      handGripAxisL: _xGrip,
      handGripAxisR: _xGrip,
      footL: new THREE.Vector3(0.16, 0.32, 0.57),
      footR: new THREE.Vector3(-0.16, 0.32, 0.57),
      elbowPoleL: new THREE.Vector3(0.35, -0.2, -0.9).normalize(),
      elbowPoleR: new THREE.Vector3(-0.35, -0.2, -0.9).normalize(),
      kneePoleL: new THREE.Vector3(0.26, 0.88, 0.38).normalize(),
      kneePoleR: new THREE.Vector3(-0.26, 0.88, 0.38).normalize(),
      footForwardL: new THREE.Vector3(0, 0.78, 0.62).normalize(),
      footForwardR: new THREE.Vector3(0, 0.78, 0.62).normalize(),
      headForward: new THREE.Vector3(0, 0, 1),
    };
    clampPoseArms(pose);

    eq.rowerSeat.position.z = seatZ;
    positionBarBetween(eq.rowerHandle, pose.handR, pose.handL);
    updateLinePoints(eq.rowerChain, [
      new THREE.Vector3(0, 0.56, 0.72),
      new THREE.Vector3(0, pose.handL.y, pose.handL.z + 0.02),
    ]);

    return {
      pose,
      phaseIndex: rowPhase,
      contraction01: (legDrive + hipSwing + armPull) / 3,
      cycle01,
    };
  },

  // 6. JUMP ROPE
  jump_rope: ({ cycle01, phaseIndex, eq }) => {
    eq.jumpRopeLine.visible = true;
    eq.jumpRopeHandleL.visible = true;
    eq.jumpRopeHandleR.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const hop = Math.max(0, Math.sin(ph)) * 0.14;
    const pose = makeStandingBase(0.88 + hop, 0, 0.12);
    pose.footL.y = hop;
    pose.footR.y = hop;
    pose.handL.set(0.32, 0.94 + hop * 0.5, 0.16);
    pose.handR.set(-0.32, 0.94 + hop * 0.5, 0.16);

    eq.jumpRopeHandleL.position.copy(pose.handL);
    eq.jumpRopeHandleL.rotation.set(0, -0.18, -0.18);
    eq.jumpRopeHandleR.position.copy(pose.handR);
    eq.jumpRopeHandleR.rotation.set(0, Math.PI + 0.18, 0.18);

    const ropePts: THREE.Vector3[] = [];
    const ropeAng = ph - Math.PI / 2;
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = THREE.MathUtils.lerp(-0.4, 0.4, u);
      const arch = Math.sin(u * Math.PI);
      const y = 0.93 + hop * 0.5 + Math.sin(ropeAng) * arch * 0.92;
      const z = 0.17 + Math.cos(ropeAng) * arch * 0.92;
      ropePts.push(new THREE.Vector3(x, Math.max(0.02, y), z));
    }
    updateLinePoints(eq.jumpRopeLine, ropePts);
    return { pose, phaseIndex, contraction01: hop / 0.14, cycle01 };
  },

  // 7. ASSAULT AIR BIKE (Dual Synchronized Push/Pull Arms + Spinning Fan + Pedals)
  assault_air_bike: ({ cycle01, phaseIndex, sine, eq }) => {
    const ab = eq.use('assaultBike');
    const ph = -cycle01 * Math.PI * 2; // over the top and forward
    ab.fan.rotation.x = -ph * 3;
    ab.cranks.rotation.x = -ph;
    ab.pedalL.rotation.x = ph;
    ab.pedalR.rotation.x = ph;

    // Opposite arm swings forward while same-side leg extends
    const armSwing = Math.sin(ph) * 0.22;
    ab.armL.rotation.x = armSwing;
    ab.armR.rotation.x = -armSwing;

    // Exact handle rubber grip coordinates rotating around pivot (side * 0.25, 0.44, 0.44)
    const calcHandle = (side: 1 | -1, rotX: number) => {
      const local = new THREE.Vector3(0, 0.7, -0.14).applyAxisAngle(
        new THREE.Vector3(1, 0, 0),
        rotX,
      );
      return new THREE.Vector3(side * 0.25 + local.x, 0.44 + local.y, 0.44 + local.z);
    };

    const pelvis = new THREE.Vector3(0, 0.87, -0.27);
    const ribcage = new THREE.Vector3(0, 1.23, -0.03);
    const head = new THREE.Vector3(0, 1.4, 0.08);
    const crankR = 0.17;

    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward: new THREE.Vector3(0, -0.554, 0.832).normalize(),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL: calcHandle(1, armSwing),
      handR: calcHandle(-1, -armSwing),
      handGripAxisL: _negY,
      handGripAxisR: _yGrip,
      footL: new THREE.Vector3(0.14, 0.32 + Math.sin(ph) * crankR, 0.04 + Math.cos(ph) * crankR),
      footR: new THREE.Vector3(-0.14, 0.32 - Math.sin(ph) * crankR, 0.04 - Math.cos(ph) * crankR),
      elbowPoleL: new THREE.Vector3(0.38, -0.65, -0.66).normalize(),
      elbowPoleR: new THREE.Vector3(-0.38, -0.65, -0.66).normalize(),
      kneePoleL: new THREE.Vector3(0.08, 0.6, 0.8).normalize(),
      kneePoleR: new THREE.Vector3(-0.08, 0.6, 0.8).normalize(),
      headForward: new THREE.Vector3(0, -0.1, 0.99).normalize(),
    };
    clampPoseArms(pose);

    return {
      pose,
      phaseIndex,
      contraction01: sine,
      cycle01,
    };
  },

  // 8. SKIERG CONDITIONING PULL (Stood cleanly back on extended deck -> 60cm clear of SkiErg upright posts!)
  ski_erg: ({ cycle01, depth, phaseIndex, eq }) => {
    const ski = eq.use('skiErg');
    const pull = depth; // 0 = tall overhead catch, 1 = deep explosive hinge sweep past thighs
    const lean = pull * 0.66;
    const pelvisY = 0.9 - pull * 0.18;
    const pelvisZ = -0.24 - pull * 0.14;
    const pose = makeStandingBase(pelvisY, lean, 0.16);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    // Feet anchored flush on the rear half of the SkiErg deck (maxY = 0.048), leaving huge clearance before uprights (z=0.80)
    pose.footL.set(0.16, 0.048, -0.18);
    pose.footR.set(-0.16, 0.048, -0.18);
    const catchLift = (1 - pull) * 0.16;
    pose.footForwardL = new THREE.Vector3(0, -catchLift, 1).normalize();
    pose.footForwardR = new THREE.Vector3(0, -catchLift, 1).normalize();

    const handY = 1.72 - pull * 1.06;
    const forwardArc = Math.sin(pull * Math.PI);
    const handZ = 0.04 - pull * 0.34 + forwardArc * 0.24;
    const handX = 0.25 + forwardArc * 0.04;
    pose.handL.set(handX, handY, handZ);
    pose.handR.set(-handX, handY, handZ);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    pose.elbowPoleL.set(0.85, -0.18, -0.49).normalize();
    pose.elbowPoleR.set(-0.85, -0.18, -0.49).normalize();
    pose.headForward = new THREE.Vector3(0, -0.25 * pull, 0.96).normalize();
    clampPoseArms(pose);

    positionSkiErgCables(ski, pose.handL, pose.handR);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  },

  // 9. INCLINE TREADMILL POWER WALK (Tilted Deck Seated Flush Above Floor + Purposeful Uphill Stride)
  incline_treadmill_walk: ({ cycle01, phaseIndex, sine, eq }) => {
    eq.treadmill.visible = true;
    eq.treadmill.rotation.x = -0.13; // realistic ~12% incline grade!
    eq.treadmill.position.y = 0.105; // elevate pivot so rear deck corner rests cleanly at y=0 (zero underground clip!)
    const ph = cycle01 * Math.PI * 2;
    const stride = Math.cos(ph) * 0.22;
    const pose = makeStandingBase(0.99 + Math.abs(Math.sin(ph)) * 0.025, 0.14, 0.14);
    const beltY = (z: number) => 0.224 + z * 0.13;
    const swingL = Math.max(0, -Math.sin(ph));
    const swingR = Math.max(0, Math.sin(ph));
    pose.footL.set(0.13, beltY(stride) + swingL * 0.09, stride);
    pose.footR.set(-0.13, beltY(-stride) + swingR * 0.09, -stride);
    pose.footForwardL = new THREE.Vector3(0, 0.13 - 0.25 * swingL, 1).normalize();
    pose.footForwardR = new THREE.Vector3(0, 0.13 - 0.25 * swingR, 1).normalize();
    pose.handL.set(0.25, 1.145 - Math.cos(ph) * 0.04, 0.12 - Math.cos(ph) * 0.18);
    pose.handR.set(-0.25, 1.145 + Math.cos(ph) * 0.04, 0.12 + Math.cos(ph) * 0.18);
    pose.headForward = new THREE.Vector3(0, 0.04, 0.99).normalize();
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    eq.treadmillStripes.forEach((s, idx) => {
      const z = ((((-0.6 + idx * 0.38 - cycle01 * 0.95) % 1.52) + 1.52) % 1.52) - 0.72;
      s.position.z = z;
    });
    return { pose, phaseIndex, contraction01: sine, cycle01 };
  },

  // 10. BARBELL POWER CLEAN (4-Stage Olympic Lift: Shin Pull -> Triple Ext -> Fast Catch -> Lower)
  power_clean: ({ cycle01, eq }) => {
    eq.barbell.visible = true;
    const t = ((cycle01 % 1) + 1) % 1;
    let pelvisY: number;
    let pelvisZ: number;
    let lean: number;
    let barY: number;
    let barZ: number;
    let heelLift = 0;
    let shrug = 0;
    let rackBlend = 0;
    let pIdx: 0 | 1 | 2 | 3 = 0;

    if (t < 0.26) {
      // First pull from mid-shin to mid-thigh
      const p = easeInOut(t / 0.26);
      pelvisY = THREE.MathUtils.lerp(0.6, 0.8, p);
      pelvisZ = THREE.MathUtils.lerp(-0.26, -0.04, p);
      lean = THREE.MathUtils.lerp(0.98, 0.3, p);
      barY = THREE.MathUtils.lerp(0.38, 0.78, p);
      barZ = THREE.MathUtils.lerp(0.22, 0.18, p);
      rackBlend = 0;
      pIdx = 0;
    } else if (t < 0.44) {
      // Second pull: explosive triple extension + high pull — bar rises above shoulders BEFORE turnover!
      const p = easeInOut((t - 0.26) / 0.18);
      pelvisY = THREE.MathUtils.lerp(0.8, 0.87, p);
      pelvisZ = THREE.MathUtils.lerp(-0.04, 0.0, p);
      lean = THREE.MathUtils.lerp(0.3, 0.02, p);
      barY = THREE.MathUtils.lerp(0.78, 1.36, p);
      barZ = THREE.MathUtils.lerp(0.18, 0.145, p);
      heelLift = Math.sin(p * Math.PI) * 0.05;
      shrug = Math.sin(p * Math.PI) * 0.04;
      rackBlend = easeInOut(Math.max(0, (p - 0.55) / 0.45)) * 0.3;
      pIdx = 1;
    } else if (t < 0.68) {
      // Crisp Olympic front-rack catch (elbows whip forward & under bar resting across front delts!) & stand tall
      const p = easeInOut((t - 0.44) / 0.24);
      const dip = Math.sin(p * Math.PI);
      pelvisY = THREE.MathUtils.lerp(0.87, 0.84, p) - dip * 0.14;
      pelvisZ = -dip * 0.06;
      lean = THREE.MathUtils.lerp(0.02, 0.06, p) + dip * 0.12;
      barY = THREE.MathUtils.lerp(1.36, 1.35, p) - dip * 0.14;
      barZ = 0.145;
      rackBlend = THREE.MathUtils.lerp(0.3, 1, easeInOut(Math.min(1, p * 1.65)));
      pIdx = 2;
    } else {
      // Unrack elbows smoothly while bar is high, then lower bar cleanly back to mid-shin (exact loop closure at t=1)
      const p = easeInOut((t - 0.68) / 0.32);
      const lowerP = easeInOut(Math.max(0, (p - 0.28) / 0.72));
      pelvisY = THREE.MathUtils.lerp(0.84, 0.6, lowerP);
      pelvisZ = THREE.MathUtils.lerp(0.0, -0.26, lowerP);
      lean = THREE.MathUtils.lerp(0.06, 0.98, lowerP);
      barY = THREE.MathUtils.lerp(1.35, 0.38, lowerP);
      barZ = THREE.MathUtils.lerp(0.145, 0.22, p);
      rackBlend = 1 - easeInOut(Math.min(1, p / 0.52));
      pIdx = 3;
    }

    const pose = makeStandingBase(pelvisY, lean, 0.2);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.z = pelvisZ + 0.44 * Math.sin(lean);
    pose.head.z = pelvisZ + 0.64 * Math.sin(lean);
    pose.footL.y = heelLift;
    pose.footR.y = heelLift;
    pose.shoulderLiftL = shrug;
    pose.shoulderLiftR = shrug;
    const gripX = THREE.MathUtils.lerp(0.32, 0.25, rackBlend);
    pose.handL.set(gripX, barY, barZ);
    pose.handR.set(-gripX, barY, barZ);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    // Whip elbows smoothly outward-then-under-and-forward into true Olympic front-rack posture (never collinear with forearm!)
    const poleAng = THREE.MathUtils.lerp(-0.55, 1.32, rackBlend);
    pose.elbowPoleL
      .set(Math.cos(poleAng) * 0.94, -0.22 - rackBlend * 0.3, Math.sin(poleAng) * 0.86)
      .normalize();
    pose.elbowPoleR.set(-pose.elbowPoleL.x, pose.elbowPoleL.y, pose.elbowPoleL.z);
    pose.headForward = new THREE.Vector3(0, 0.04, 0.99).normalize();
    clampPoseArms(pose);
    positionBarBetween(eq.barbell, pose.handR, pose.handL);

    return { pose, phaseIndex: pIdx, contraction01: pIdx === 1 ? 1 : 0.65, cycle01 };
  },

  // 11. BARBELL THRUSTER (High-Elbow Front Squat -> Seamless Overhead Press Lockout)
  barbell_thruster: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.barbell.visible = true;
    const squat = depth; // 1 = deep front squat hole, 0 = overhead lockout!
    const press = easeInOut(Math.max(0, 1 - squat * 1.35)); // C1-smooth transition out of front rack!
    const pelvisY = 0.86 - squat * 0.34;
    const pelvisZ = -squat * 0.12;
    const lean = squat * 0.18;
    const pose = makeStandingBase(pelvisY, lean, 0.21);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.z = pelvisZ + 0.44 * Math.sin(lean);
    pose.head.z = pelvisZ + 0.64 * Math.sin(lean);

    const barY = pose.ribcage.y + 0.085 + press * 0.42;
    const barZ = pose.ribcage.z + 0.145 - press * 0.105;
    pose.handL.set(0.26 + press * 0.04, barY, barZ);
    pose.handR.set(-0.26 - press * 0.04, barY, barZ);
    pose.handGripAxisL = _xGrip;
    pose.handGripAxisR = _xGrip;
    pose.elbowPoleL.set(0.14 + press * 0.32, 0.38 - press * 0.88, 0.91 - press * 0.32).normalize();
    pose.elbowPoleR.set(-pose.elbowPoleL.x, pose.elbowPoleL.y, pose.elbowPoleL.z);
    pose.headForward = new THREE.Vector3(0, 0.06 * press, 0.99).normalize();
    clampPoseArms(pose);

    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    return { pose, phaseIndex, contraction01: Math.max(squat, press), cycle01 };
  },

  // 12. KETTLEBELL CLEAN & PRESS (Single-Arm Hike -> Rack Clean -> Overhead Press -> Lower)
  kettlebell_clean_and_press: ({ cycle01, eq }) => {
    eq.kettlebell.visible = true;
    const t = ((cycle01 % 1) + 1) % 1;
    let lean = 0;
    let pelvisY = 0.85;
    let pelvisZ = 0;
    let kbX = 0;
    let kbY = 0.56;
    let kbZ = 0.16;
    let rackFactor = 0;
    let pressFactor = 0;
    let pIdx: 0 | 1 | 2 | 3 = 0;

    if (t < 0.24) {
      // Authentic StrongFirst hike deep between upper inner thighs -> clean smoothly to front rack
      const p = easeInOut(t / 0.24);
      lean = (1 - p) * 0.78;
      pelvisY = THREE.MathUtils.lerp(0.73, 0.85, p);
      pelvisZ = THREE.MathUtils.lerp(-0.18, 0, p);
      kbX = THREE.MathUtils.lerp(-0.04, -0.19, p);
      kbY = THREE.MathUtils.lerp(0.5, 1.18, p);
      kbZ = THREE.MathUtils.lerp(-0.04, 0.24, p) + Math.sin(p * Math.PI) * 0.1;
      rackFactor = p;
      pIdx = 0;
    } else if (t < 0.34) {
      // Front-rack pause
      lean = 0.02;
      pelvisY = 0.85;
      kbX = -0.19;
      kbY = 1.18;
      kbZ = 0.24;
      rackFactor = 1;
      pIdx = 1;
    } else if (t < 0.54) {
      // Strict overhead press peaking cleanly at t=0.50..0.54!
      const p = easeInOut((t - 0.34) / 0.2);
      lean = 0.02 * (1 - p);
      pelvisY = 0.85;
      kbX = THREE.MathUtils.lerp(-0.19, -0.22, p);
      kbY = THREE.MathUtils.lerp(1.18, 1.78, p);
      kbZ = THREE.MathUtils.lerp(0.24, 0.06, p);
      rackFactor = 1 - p * 0.8;
      pressFactor = p;
      pIdx = 2;
    } else if (t < 0.76) {
      // Controlled lower back to front rack
      const p = easeInOut((t - 0.54) / 0.22);
      lean = 0.02 * p;
      pelvisY = 0.85;
      kbX = THREE.MathUtils.lerp(-0.22, -0.19, p);
      kbY = THREE.MathUtils.lerp(1.78, 1.18, p);
      kbZ = THREE.MathUtils.lerp(0.06, 0.24, p);
      rackFactor = 0.2 + p * 0.8;
      pressFactor = 1 - p;
      pIdx = 3;
    } else {
      // Controlled drop back to deep inner-thigh hike setup (exact loop closure at t=1)
      const p = easeInOut((t - 0.76) / 0.24);
      lean = p * 0.78;
      pelvisY = THREE.MathUtils.lerp(0.85, 0.73, p);
      pelvisZ = THREE.MathUtils.lerp(0, -0.18, p);
      kbX = THREE.MathUtils.lerp(-0.19, -0.04, p);
      kbY = THREE.MathUtils.lerp(1.18, 0.5, p);
      kbZ = THREE.MathUtils.lerp(0.24, -0.04, p) + Math.sin(p * Math.PI) * 0.1;
      rackFactor = 1 - p;
      pIdx = 3;
    }

    const pose = makeStandingBase(pelvisY, lean, 0.28);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.z = pelvisZ + 0.44 * Math.sin(lean);
    pose.head.z = pelvisZ + 0.64 * Math.sin(lean);
    pose.kneePoleL.set(0.34, 0.1, 0.93).normalize();
    pose.kneePoleR.set(-0.34, 0.1, 0.93).normalize();
    pose.handR.set(kbX, kbY, kbZ);
    pose.handL.set(0.31, 0.78 + pressFactor * 0.06, 0.05);
    const hikeBlend = Math.max(0, 1 - (rackFactor + pressFactor));
    // Elbow tames the arc by pulling cleanly BACK along -Z beside ribs (perpendicular to _xGrip -> zero forearm twist flip!)
    pose.elbowPoleR
      .set(
        THREE.MathUtils.lerp(-0.34, -0.24, hikeBlend),
        THREE.MathUtils.lerp(-0.62, -0.22, hikeBlend),
        THREE.MathUtils.lerp(0.28, -0.94, hikeBlend),
      )
      .normalize();
    pose.handPostureL = 'fist';
    clampPoseArms(pose);

    // Smooth StrongFirst kettlebell transition: hangs cleanly in hike, then rolls onto dorsal forearm for rack & overhead press!
    const rackOrPress = Math.min(1, rackFactor + pressFactor);
    const kbUp = new THREE.Vector3(
      THREE.MathUtils.lerp(0.08, 0.22, rackOrPress),
      THREE.MathUtils.lerp(0.84, 0.44, rackOrPress),
      THREE.MathUtils.lerp(-0.54, 0.86, rackOrPress),
    ).normalize();
    const kbFwd = new THREE.Vector3(0, -kbUp.z, kbUp.y).normalize();
    positionKettlebellAtHand(eq.kettlebell, pose.handR, kbUp, kbFwd);
    alignHandToObjectAxis(pose, 'R', eq.kettlebell, _xGrip);

    return { pose, phaseIndex: pIdx, contraction01: pIdx === 2 ? 1 : 0.6, cycle01 };
  },

  // 13. KETTLEBELL SNATCH (Deep Inner-Thigh Hike -> Ballistic Arc -> Overhead Punch-Through with Smooth Pole Blend!)
  kettlebell_snatch: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.kettlebell.visible = true;
    const snap = 1 - depth; // 0 = deep inner-thigh hike backswing, 1 = vertical overhead lockout!
    const lean = (1 - snap) * 0.84;
    const pelvisY = 0.85 - (1 - snap) * 0.13;
    const pose = makeStandingBase(pelvisY, lean, 0.29);
    pose.pelvis.z = -(1 - snap) * 0.19;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pose.pelvis.z + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pose.pelvis.z + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    pose.kneePoleL.set(0.38, 0.12, 0.92).normalize();
    pose.kneePoleR.set(-0.38, 0.12, 0.92).normalize();

    // Constant-angular-velocity ballistic arc around shoulder: deep inner-thigh hike (-46°) -> forward float -> overhead punch-through (+94°)!
    const shoulderY = pose.ribcage.y - 0.032 * Math.cos(lean);
    const shoulderZ = pose.ribcage.z - 0.032 * Math.sin(lean);
    const swingAng = -0.42 + snap * (Math.PI + 0.36); // between the thighs -> overhead lockout
    const reach = 0.525 - Math.sin(snap * Math.PI) * 0.08;
    const latMix = easeInOut(Math.max(0, (snap - 0.15) / 0.85));
    const kbX = THREE.MathUtils.lerp(-0.05, -0.21, latMix);
    const kbY = shoulderY - Math.cos(swingAng) * reach;
    const kbZ = shoulderZ + Math.sin(swingAng) * reach;
    pose.handR.set(kbX, kbY, kbZ);
    pose.handL.set(0.31, 0.78 + snap * 0.06, 0.05);
    // Diagonal outward-down-back pole stays strictly non-collinear across hike, upswing, and overhead punch-through!
    pose.elbowPoleR.set(-0.62, -0.64, -0.45).normalize();
    pose.handPostureL = 'fist';
    clampPoseArms(pose);

    // Smooth punch-through: hangs in hike at bottom -> flips cleanly onto dorsal/back of wrist at overhead lockout!
    const punch = easeInOut(Math.max(0, (snap - 0.45) / 0.55));
    const kbUp = new THREE.Vector3(
      THREE.MathUtils.lerp(0.06, 0.22, punch),
      THREE.MathUtils.lerp(0.76, 0.44, punch),
      THREE.MathUtils.lerp(-0.65, 0.87, punch),
    ).normalize();
    const kbFwd = new THREE.Vector3(0, -kbUp.z, kbUp.y).normalize();
    positionKettlebellAtHand(eq.kettlebell, pose.handR, kbUp, kbFwd);
    alignHandToObjectAxis(pose, 'R', eq.kettlebell, _xGrip);

    return { pose, phaseIndex, contraction01: snap, cycle01 };
  },

  // 14. TURKISH GET-UP (Grounded 4-Stage Sequence: Supine Press -> Tall Sit on Hand -> Half-Kneel -> Stand Tall)
  turkish_get_up: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    eq.kettlebell.visible = true;
    const t = ((cycle01 % 1) + 1) % 1;
    // Continuous progress u: 0 (supine) -> 0.36 (tall sit on mat) -> 0.68 (half-kneeling) -> 1.0 (full standing lockout)
    const u = t < 0.5 ? easeInOut(t / 0.5) : 1 - easeInOut((t - 0.5) / 0.5);
    const pIdx: 0 | 1 | 2 | 3 = t < 0.2 ? 0 : t < 0.38 ? 1 : t < 0.65 ? 2 : 3;

    let pelvisY: number;
    let pelvisZ: number;
    let pitch: number; // 1.48 = supine on mat, 0.02 = upright torso
    let sideLean = 0; // toward the supporting left hand
    let handLX: number;
    let handLY: number;
    let handLZ: number;
    let footLX: number;
    let footLY: number;
    let footLZ: number;
    let footRZ: number;
    let kneePoleLVec: THREE.Vector3;
    let footFwdL: THREE.Vector3;

    if (u < 0.32) {
      // Stage 1: Supine press -> Tall sit + StrongFirst hip bridge braced on planted left hand & right foot!
      const p = easeInOut(u / 0.32);
      const bridge = easeInOut(Math.max(0, (p - 0.5) / 0.5));
      pelvisY = THREE.MathUtils.lerp(0.145, 0.4, bridge);
      pelvisZ = THREE.MathUtils.lerp(0.08, 0.02, p);
      pitch = THREE.MathUtils.lerp(1.48, 1.2, p) - Math.sin(p * Math.PI) * 0.6;
      sideLean = p * 0.35;
      handLX = 0.52;
      handLY = 0.04;
      handLZ = -0.22;
      footLX = 0.18;
      footLY = 0.06;
      footLZ = THREE.MathUtils.lerp(0.76, 0.48, p);
      footRZ = THREE.MathUtils.lerp(0.46, 0.42, p);
      kneePoleLVec = new THREE.Vector3(0.24, 0.65, 0.72).normalize();
      footFwdL = new THREE.Vector3(0, THREE.MathUtils.lerp(0.35, 0.1, p), 0.94).normalize();
    } else if (u < 0.56) {
      // Stage 2a: Sweep left leg cleanly beneath elevated hips INTO half-kneeling WHILE left hand stays posted on floor!
      const p = easeInOut((u - 0.32) / 0.24);
      const sweepArc = Math.sin(p * Math.PI);
      pelvisY = THREE.MathUtils.lerp(0.4, 0.51, p);
      pelvisZ = THREE.MathUtils.lerp(0.02, -0.02, p);
      pitch = THREE.MathUtils.lerp(1.2, 0.5, p);
      sideLean = THREE.MathUtils.lerp(0.35, 1.1, p);
      handLX = 0.52;
      handLY = 0.04; // support hand stays planted on mat throughout entire leg sweep!
      handLZ = -0.22;
      footLX = 0.18 + sweepArc * 0.2;
      footLY = THREE.MathUtils.lerp(0.06, 0.155, p);
      footLZ = THREE.MathUtils.lerp(0.48, -0.44, p);
      footRZ = THREE.MathUtils.lerp(0.42, 0.34, p);
      kneePoleLVec = new THREE.Vector3(
        0.24 + sweepArc * 0.54,
        THREE.MathUtils.lerp(0.65, -0.58, p),
        0.72,
      ).normalize();
      footFwdL = new THREE.Vector3(
        0,
        THREE.MathUtils.lerp(0.1, -0.88, p),
        THREE.MathUtils.lerp(0.94, 0.47, p),
      ).normalize();
    } else if (u < 0.75) {
      // Stage 2b: Push off floor hand into upright tall half-kneeling lunge (left knee grounded, right foot flat!)
      const p = easeInOut((u - 0.56) / 0.19);
      pelvisY = THREE.MathUtils.lerp(0.51, 0.53, p);
      pelvisZ = -0.02;
      pitch = THREE.MathUtils.lerp(0.5, 0.05, p);
      sideLean = 1.1 * (1 - p);
      handLX = THREE.MathUtils.lerp(0.52, 0.32, p);
      handLY = THREE.MathUtils.lerp(0.04, 0.6, p);
      handLZ = THREE.MathUtils.lerp(-0.22, 0.04, p);
      footLX = 0.18;
      footLY = 0.155;
      footLZ = -0.44;
      footRZ = THREE.MathUtils.lerp(0.34, 0.32, p);
      kneePoleLVec = new THREE.Vector3(0.24, -0.58, 0.72).normalize();
      footFwdL = new THREE.Vector3(0, -0.88, 0.47).normalize();
    } else {
      // Stage 3: Drive out of half-kneeling into full upright standing lockout (left arm relaxes cleanly at side!)
      const p = easeInOut((u - 0.75) / 0.25);
      const standArc = Math.sin(p * Math.PI);
      pelvisY = THREE.MathUtils.lerp(0.53, 0.85, p);
      pelvisZ = THREE.MathUtils.lerp(-0.02, 0.0, p);
      pitch = THREE.MathUtils.lerp(0.05, 0.02, p);
      handLX = THREE.MathUtils.lerp(0.32, 0.28, p);
      handLY = THREE.MathUtils.lerp(0.6, 0.8, p);
      handLZ = 0.04;
      footLX = 0.18 + standArc * 0.08;
      footLY = THREE.MathUtils.lerp(0.155, 0.055, p);
      footLZ = THREE.MathUtils.lerp(-0.44, 0.0, p);
      footRZ = THREE.MathUtils.lerp(0.32, 0.04, p);
      kneePoleLVec = new THREE.Vector3(
        0.24 + standArc * 0.22,
        THREE.MathUtils.lerp(-0.58, 0.35, p),
        THREE.MathUtils.lerp(0.72, 0.92, p),
      ).normalize();
      footFwdL = new THREE.Vector3(
        0,
        THREE.MathUtils.lerp(-0.88, 0, p),
        THREE.MathUtils.lerp(0.47, 1, p),
      ).normalize();
    }

    const pelvis = new THREE.Vector3(0, pelvisY, pelvisZ);
    const spine = new THREE.Vector3(sideLean, Math.cos(pitch), -Math.sin(pitch)).normalize();
    const ribcage = pelvis.clone().addScaledVector(spine, 0.44);
    const head = pelvis.clone().addScaledVector(spine, 0.64);
    const torsoRight = new THREE.Vector3(-1, 0, 0).addScaledVector(spine, spine.x).normalize();
    const torsoForward = new THREE.Vector3().crossVectors(spine, torsoRight).normalize();

    // Loaded right arm stays locked vertically toward the ceiling throughout the entire get-up!
    const handR = ribcage.clone().addScaledVector(torsoRight, 0.2);
    handR.y += 0.49;
    handR.z += 0.03;
    const handL = new THREE.Vector3(handLX, handLY, handLZ);
    const footR = new THREE.Vector3(-0.18, 0.055, footRZ);
    const footL = new THREE.Vector3(footLX, footLY, footLZ);

    const toBell = new THREE.Vector3().subVectors(handR, head).normalize();
    const gaze = toBell
      .clone()
      .lerp(torsoForward, 0.3 + u * 0.3)
      .normalize();

    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward,
      torsoRight,
      pelvisRight: new THREE.Vector3(-1, 0, 0),
      pelvisForward: new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch)),
      handL,
      handR,
      footL,
      footR,
      footForwardL: footFwdL,
      footForwardR: new THREE.Vector3(0, 0, 1),
      elbowPoleL: new THREE.Vector3(0.84, -0.18, -0.51).normalize(),
      elbowPoleR: new THREE.Vector3(-0.72, -0.15, -0.67).normalize(),
      kneePoleL: kneePoleLVec,
      kneePoleR: new THREE.Vector3(-0.12, 0.65, 0.74).normalize(),
      headForward: gaze,
      handPostureL: 'neutral',
      handPostureR: 'grip',
    };
    clampPoseArms(pose);

    positionKettlebellRackOrOverhead(
      eq.kettlebell,
      pose.handR,
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(-1, 0, 0),
    );
    alignHandToObjectAxis(pose, 'R', eq.kettlebell, _xGrip);

    return {
      pose,
      phaseIndex: pIdx,
      contraction01: 0.55 + u * 0.45,
      cycle01,
    };
  },

  // 15. KETTLEBELL WINDMILL (Vertical Locked Bell Overhead + Deep Lateral Hip Hinge to Front Ankle)
  kettlebell_windmill: ({ cycle01, depth, phaseIndex, eq }) => {
    eq.kettlebell.visible = true;
    const h = depth; // 0 = upright with bell overhead, 1 = deep lateral hinge hand gliding to inner ankle!
    const sideBend = h * 0.96;
    const pelvis = new THREE.Vector3(-h * 0.14, 0.82 - h * 0.09, -h * 0.08);
    const ribcage = new THREE.Vector3(
      pelvis.x + Math.sin(sideBend) * 0.44,
      pelvis.y + Math.cos(sideBend) * 0.44,
      pelvis.z + h * 0.12,
    );
    const head = new THREE.Vector3(
      pelvis.x + Math.sin(sideBend) * 0.64,
      pelvis.y + Math.cos(sideBend) * 0.64,
      pelvis.z + h * 0.16,
    );
    const torsoForward = new THREE.Vector3(h * 0.18, 0.06, 0.98).normalize();
    const torsoRight = new THREE.Vector3(-Math.cos(sideBend), Math.sin(sideBend), 0).normalize();

    // Loaded right arm points straight skyward directly over right shoulder within 0.53m reach
    const handR = new THREE.Vector3(
      ribcage.x - 0.18 * Math.cos(sideBend),
      ribcage.y + 0.48 + 0.12 * Math.sin(sideBend),
      ribcage.z + 0.03,
    );
    // Free left hand glides cleanly down left inner shin toward ankle
    const handL = new THREE.Vector3(0.25 + h * 0.04, 0.82 - h * 0.56, 0.11);

    const toBell = new THREE.Vector3().subVectors(handR, head).normalize();
    const gaze = toBell
      .clone()
      .lerp(torsoForward, 0.62 - h * 0.28)
      .normalize();

    const pose: RigPose = {
      pelvis,
      ribcage,
      head,
      torsoForward,
      torsoRight,
      handL,
      handR,
      footL: new THREE.Vector3(0.24, 0, 0.06),
      footR: new THREE.Vector3(-0.22, 0, -0.04),
      elbowPoleL: new THREE.Vector3(0.35, 0.18, -0.92).normalize(),
      elbowPoleR: new THREE.Vector3(-0.55, 0.0, -0.83).normalize(),
      kneePoleL: new THREE.Vector3(0.25, 0.1, 0.95).normalize(),
      kneePoleR: new THREE.Vector3(-0.15, 0.1, 0.98).normalize(),
      headForward: gaze,
      handPostureL: 'neutral',
    };
    clampPoseArms(pose);

    positionKettlebellRackOrOverhead(
      eq.kettlebell,
      pose.handR,
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(-1, 0, 0),
    );
    alignHandToObjectAxis(pose, 'R', eq.kettlebell, _xGrip);

    return {
      pose,
      phaseIndex,
      contraction01: h,
      cycle01,
    };
  },

  // 16. KETTLEBELL HALO (Wide Head-Clearing 360° Ear/Nape Orbit with Tangent Horn Grip & Zero Face Clip!)
  kettlebell_halo: ({ cycle01, phaseIndex, eq }) => {
    eq.kettlebell.visible = true;
    const pose = makeStandingBase(0.86, 0, 0.2);
    const ang = cycle01 * Math.PI * 2;
    const frontFactor = (1 + Math.cos(ang)) * 0.5; // 1 in front, 0 behind head
    // Chest height in front, then up and around the crown so the forearms pass over the head
    const cx = Math.sin(ang) * 0.09;
    const cz = 0.03 + Math.cos(ang) * 0.32;
    const cy = 1.33 + 0.46 * easeInOut((1 - frontFactor) * 1.7);

    // Smooth continuous horn grip spanning the bell width clear of ears/skull (zero discontinuity)
    pose.handL.set(cx + 0.095, cy, cz);
    pose.handR.set(cx - 0.095, cy, cz);
    // Horizontal orbit-radial grip axis stays strictly perpendicular to upright forearms across the full 360° halo!
    pose.handGripAxisL = new THREE.Vector3(-0.78, -0.18, 0.6).normalize();
    pose.handGripAxisR = new THREE.Vector3(-0.78, 0.18, -0.6).normalize();
    const elbowLift = -0.2 + (1 - frontFactor) * 0.85;
    const elbowZ = THREE.MathUtils.lerp(-0.42, 0.55, frontFactor);
    pose.elbowPoleL.set(0.82, elbowLift, elbowZ).normalize();
    pose.elbowPoleR.set(-0.82, elbowLift, elbowZ).normalize();
    pose.headForward = new THREE.Vector3(0, 0, 1);
    clampPoseArms(pose);

    // Inverted kettlebell held cleanly by the horns at exact midpoint of hands
    const bellCenterHand = new THREE.Vector3().lerpVectors(pose.handL, pose.handR, 0.5);
    positionKettlebellAtHand(
      eq.kettlebell,
      bellCenterHand,
      new THREE.Vector3(0, -1, 0),
      new THREE.Vector3(0, 0, 1),
    );

    return { pose, phaseIndex, contraction01: 0.55 + Math.abs(Math.sin(ang)) * 0.45, cycle01 };
  },

  // 17. PLYOMETRIC BOX JUMP (Countermovement Load -> Launch -> Soft Land Atop Box -> Step Down)
  box_jump: ({ cycle01, eq }) => {
    const box = eq.use('plyoBox');
    box.root.position.set(0, 0, 0.46);
    const t = ((cycle01 % 1) + 1) % 1;
    let pIdx: 0 | 1 | 2 | 3 = 0;

    let pelvisY: number;
    let pelvisZ: number;
    let lean: number;
    let footY: number;
    let footZ: number;
    let handX: number;
    let handY: number;
    let handZ: number;
    let contraction01 = 0.5;

    if (t < 0.24) {
      // Countermovement quarter-squat load facing box
      const p = easeInOut(t / 0.24);
      pelvisY = THREE.MathUtils.lerp(0.84, 0.62, p);
      pelvisZ = -0.32;
      lean = THREE.MathUtils.lerp(0.06, 0.42, p);
      footY = 0;
      footZ = -0.28;
      handX = THREE.MathUtils.lerp(0.26, 0.28, p);
      handY = THREE.MathUtils.lerp(0.84, 0.72, p);
      handZ = THREE.MathUtils.lerp(-0.22, -0.42, p);
      pIdx = 0;
      contraction01 = p * 0.6;
    } else if (t < 0.54) {
      // Explosive airborne flight arc clearing front edge of plyoBox (y = 0.510, z = 0.20..0.72)
      const p = easeInOut((t - 0.24) / 0.3);
      const arc = Math.sin(p * Math.PI);
      footY = THREE.MathUtils.lerp(0, 0.515, Math.pow(p, 0.62)) + arc * 0.24;
      footZ = THREE.MathUtils.lerp(-0.28, 0.46, p);
      pelvisY = THREE.MathUtils.lerp(0.62, 1.14, p) + arc * 0.26;
      pelvisZ = THREE.MathUtils.lerp(-0.32, 0.42, p);
      lean = THREE.MathUtils.lerp(0.42, 0.24, p);
      handX = THREE.MathUtils.lerp(0.28, 0.26, p);
      handY = THREE.MathUtils.lerp(0.72, 1.18, p) + arc * 0.38;
      handZ = THREE.MathUtils.lerp(-0.42, 0.56, p) + arc * 0.18;
      pIdx = 1;
      contraction01 = 1;
    } else if (t < 0.72) {
      // Soft absorb & stand tall atop box (y = 0.515)
      const p = easeInOut((t - 0.54) / 0.18);
      pelvisY = THREE.MathUtils.lerp(1.14, 1.35, p);
      pelvisZ = 0.42;
      lean = THREE.MathUtils.lerp(0.24, 0.06, p);
      footY = 0.515;
      footZ = 0.46;
      handX = 0.26;
      handY = THREE.MathUtils.lerp(1.18, 1.32, p);
      handZ = THREE.MathUtils.lerp(0.56, 0.52, p);
      pIdx = 2;
      contraction01 = 0.7;
    } else {
      // Smooth controlled step down back to exact floor start (clearing front box edge cleanly)
      const p = easeInOut((t - 0.72) / 0.28);
      const arc = Math.sin(p * Math.PI);
      pelvisY = THREE.MathUtils.lerp(1.35, 0.84, p) + arc * 0.06;
      pelvisZ = THREE.MathUtils.lerp(0.42, -0.32, p);
      lean = 0.06;
      footY = 0.515 * (1 - easeInOut((p - 0.55) / 0.45)) + arc * 0.06; // back off the box, then down
      footZ = THREE.MathUtils.lerp(0.46, -0.28, p);
      handX = 0.26;
      handY = THREE.MathUtils.lerp(1.32, 0.84, p);
      handZ = THREE.MathUtils.lerp(0.52, -0.22, p);
      pIdx = 3;
      contraction01 = 0.35;
    }

    const pose = makeStandingBase(pelvisY, lean, 0.16);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.z = pelvisZ + 0.44 * Math.sin(lean);
    pose.head.z = pelvisZ + 0.64 * Math.sin(lean);
    pose.footL.set(0.16, footY, footZ);
    pose.footR.set(-0.16, footY, footZ);
    pose.footForwardL = new THREE.Vector3(0, 0, 1);
    pose.footForwardR = new THREE.Vector3(0, 0, 1);
    pose.handL.set(handX, handY, handZ);
    pose.handR.set(-handX, handY, handZ);
    pose.elbowPoleL.set(0.68, -0.42, -0.6).normalize();
    pose.elbowPoleR.set(-0.68, -0.42, -0.6).normalize();
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    clampPoseArms(pose);
    return { pose, phaseIndex: pIdx, contraction01, cycle01 };
  },

  // 18. STANDING BROAD JUMP (Horizontal Coil -> Forward Leap -> Quiet Landing -> Step Back)
  broad_jump: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const t = ((cycle01 % 1) + 1) % 1;
    let pIdx: 0 | 1 | 2 | 3 = 0;

    let pelvisY: number;
    let pelvisZ: number;
    let lean: number;
    let footY: number;
    let footZ: number;
    let handX: number;
    let handY: number;
    let handZ: number;
    let contraction01 = 0.5;

    if (t < 0.28) {
      const p = easeInOut(t / 0.28);
      pelvisY = THREE.MathUtils.lerp(0.84, 0.6, p);
      pelvisZ = -0.42;
      lean = THREE.MathUtils.lerp(0.08, 0.5, p);
      footY = 0.024;
      footZ = -0.38;
      handX = THREE.MathUtils.lerp(0.26, 0.28, p);
      handY = THREE.MathUtils.lerp(0.84, 0.7, p);
      handZ = THREE.MathUtils.lerp(-0.3, -0.52, p);
      pIdx = 0;
      contraction01 = p * 0.65;
    } else if (t < 0.6) {
      const p = easeInOut((t - 0.28) / 0.32);
      const arc = Math.sin(p * Math.PI);
      pelvisZ = THREE.MathUtils.lerp(-0.42, 0.44, p);
      pelvisY = THREE.MathUtils.lerp(0.6, 0.64, p) + arc * 0.36;
      lean = THREE.MathUtils.lerp(0.5, 0.32, p) - arc * 0.16;
      footY = 0.024 + arc * 0.3;
      footZ = THREE.MathUtils.lerp(-0.38, 0.46, p) - arc * 0.08;
      handX = THREE.MathUtils.lerp(0.28, 0.26, p);
      handY = THREE.MathUtils.lerp(0.7, 0.76, p) + arc * 0.44;
      handZ = THREE.MathUtils.lerp(-0.52, 0.66, p) + arc * 0.18;
      pIdx = p < 0.5 ? 1 : 2;
      contraction01 = 1;
    } else {
      // Stick landing & step cleanly back to exact t=0 start
      const p = easeInOut((t - 0.6) / 0.4);
      const stand = Math.min(1, p * 2.2);
      pelvisZ = THREE.MathUtils.lerp(0.44, -0.42, p);
      pelvisY = THREE.MathUtils.lerp(0.64, 0.84, stand);
      lean = THREE.MathUtils.lerp(0.32, 0.08, stand);
      footY = 0.024;
      footZ = THREE.MathUtils.lerp(0.46, -0.38, p);
      handX = 0.26;
      handY = THREE.MathUtils.lerp(0.76, 0.84, stand);
      handZ = THREE.MathUtils.lerp(0.66, -0.3, p);
      pIdx = 3;
      contraction01 = 0.55;
    }

    const pose = makeStandingBase(pelvisY, lean, 0.18);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.z = pelvisZ + 0.44 * Math.sin(lean);
    pose.head.z = pelvisZ + 0.64 * Math.sin(lean);
    pose.footL.set(0.18, footY, footZ);
    pose.footR.set(-0.18, footY, footZ);
    pose.handL.set(handX, handY, handZ);
    pose.handR.set(-handX, handY, handZ);
    pose.elbowPoleL.set(0.68, -0.42, -0.6).normalize();
    pose.elbowPoleR.set(-0.68, -0.42, -0.6).normalize();
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    clampPoseArms(pose);
    return { pose, phaseIndex: pIdx, contraction01, cycle01 };
  },

  // 19. BODYWEIGHT JUMP SQUAT (Reactive Deep Load -> Vertical Triple Extension Takeoff)
  jump_squat: ({ cycle01 }) => {
    const t = ((cycle01 % 1) + 1) % 1;
    let pelvisY: number;
    let footY = 0;
    let lean = 0.06;
    let armY = 0.86;
    let armZ = 0.14;
    let pIdx: 0 | 1 | 2 | 3 = 0;

    if (t < 0.32) {
      // Countermovement deep load
      const p = easeInOut(t / 0.32);
      pelvisY = THREE.MathUtils.lerp(0.84, 0.54, p);
      lean = THREE.MathUtils.lerp(0.06, 0.32, p);
      armY = THREE.MathUtils.lerp(0.86, 0.68, p);
      armZ = THREE.MathUtils.lerp(0.14, -0.14, p);
      pIdx = 0;
    } else if (t < 0.56) {
      // Explosive upward drive into airborne apex with smooth forward arm arc
      const rawP = (t - 0.32) / 0.24;
      const p = rawP * 0.45 + easeInOut(rawP) * 0.55;
      pelvisY = THREE.MathUtils.lerp(0.54, 1.12, p);
      footY = Math.max(0, (p - 0.32) / 0.68) * 0.34;
      lean = THREE.MathUtils.lerp(0.32, 0.04, p);
      armY = THREE.MathUtils.lerp(0.68, 1.54, p);
      armZ = THREE.MathUtils.lerp(-0.14, 0.26, p) + Math.sin(p * Math.PI) * 0.14;
      pIdx = 1;
    } else if (t < 0.8) {
      // Descent & soft landing absorb
      const p = easeInOut((t - 0.56) / 0.24);
      pelvisY = THREE.MathUtils.lerp(1.12, 0.66, p);
      footY = Math.max(0, 1 - p / 0.65) * 0.34;
      lean = THREE.MathUtils.lerp(0.04, 0.22, p);
      armY = THREE.MathUtils.lerp(1.54, 0.8, p);
      armZ = THREE.MathUtils.lerp(0.26, 0.2, p);
      pIdx = 2;
    } else {
      // Rise cleanly to ready stance (exact t=0 match)
      const p = easeInOut((t - 0.8) / 0.2);
      pelvisY = THREE.MathUtils.lerp(0.66, 0.84, p);
      footY = 0;
      lean = THREE.MathUtils.lerp(0.22, 0.06, p);
      armY = THREE.MathUtils.lerp(0.8, 0.86, p);
      armZ = THREE.MathUtils.lerp(0.2, 0.14, p);
      pIdx = 3;
    }

    const pose = makeStandingBase(pelvisY, lean, 0.2);
    const loadZ = -Math.max(0, 0.84 - pelvisY) * 0.34;
    pose.pelvis.z = loadZ;
    pose.ribcage.z = loadZ + 0.44 * Math.sin(lean);
    pose.head.z = loadZ + 0.64 * Math.sin(lean);
    pose.footL.y = footY;
    pose.footR.y = footY;
    pose.handL.set(0.26, armY, armZ);
    pose.handR.set(-0.26, armY, armZ);
    pose.elbowPoleL.set(0.66, -0.44, -0.61).normalize();
    pose.elbowPoleR.set(-0.66, -0.44, -0.61).normalize();
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    clampPoseArms(pose);
    return { pose, phaseIndex: pIdx, contraction01: footY > 0.04 ? 1 : 0.6, cycle01 };
  },

  // 20. PLYOMETRIC JUMPING LUNGE (Airborne Alternating Scissor Switch)
  split_jump_lunge: ({ cycle01, phaseIndex }) => {
    const ph = cycle01 * Math.PI * 2;
    const split = Math.cos(ph); // +1 = left forward, -1 = right forward
    const hop = Math.pow(Math.abs(Math.sin(ph)), 1.4) * 0.26; // peaks right at zero-crossing switch!
    const pelvisY = 0.62 + hop * 1.45;
    const pose = makeStandingBase(pelvisY, 0.08, 0.14);

    pose.footL.set(0.14, hop + Math.max(0, -split) * 0.085, split * 0.42);
    pose.footR.set(-0.14, hop + Math.max(0, split) * 0.085, -split * 0.42);
    // Opposing athletic arm drive
    pose.handL.set(0.24, pelvisY + 0.16, -split * 0.28 + 0.06);
    pose.handR.set(-0.24, pelvisY + 0.16, split * 0.28 + 0.06);
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';

    return { pose, phaseIndex, contraction01: 0.55 + (hop / 0.26) * 0.45, cycle01 };
  },

  // 21. LATERAL SKATER BOUNDS (Wide Explosive Frontal-Plane Leap + Curtsy Sweep — Zero Snaps!)
  skater_hop: ({ cycle01, phaseIndex }) => {
    const ph = cycle01 * Math.PI * 2;
    const side = Math.cos(ph); // +1 = landed on left (+X), -1 = landed on right (-X)
    const xShift = side * 0.56;
    const air = Math.pow(Math.abs(Math.sin(ph)), 1.4) * 0.18;
    const lPlant = (side + 1) * 0.5; // 1 = left planted, 0 = left trailing curtsy behind right

    const pelvisY = 0.72 + air * 0.9;
    const pose = makeStandingBase(pelvisY, 0.34, 0.14);
    pose.pelvis.x = xShift;
    pose.ribcage.x = xShift;
    pose.head.x = xShift;

    // Smooth continuous foot & opposing arm interpolation with staggered Z-arc so feet & shins NEVER cross-clip!
    const crossArc = Math.sin(lPlant * Math.PI) * 0.26;
    pose.footL.set(
      xShift + THREE.MathUtils.lerp(-0.1, 0.18, lPlant),
      THREE.MathUtils.lerp(0.18, 0.0, lPlant) + air,
      THREE.MathUtils.lerp(-0.42, 0.08, lPlant) + crossArc,
    );
    pose.footR.set(
      xShift + THREE.MathUtils.lerp(-0.18, 0.1, lPlant),
      THREE.MathUtils.lerp(0.0, 0.18, lPlant) + air,
      THREE.MathUtils.lerp(0.08, -0.42, lPlant) - crossArc,
    );
    pose.kneePoleL.set(0.36, 0.1, 0.93).normalize();
    pose.kneePoleR.set(-0.36, 0.1, 0.93).normalize();
    pose.handL.set(
      xShift + THREE.MathUtils.lerp(0.06, 0.32, lPlant),
      pelvisY + THREE.MathUtils.lerp(0.04, 0.08, lPlant),
      THREE.MathUtils.lerp(0.3, -0.22, lPlant),
    );
    pose.handR.set(
      xShift + THREE.MathUtils.lerp(-0.32, -0.06, lPlant),
      pelvisY + THREE.MathUtils.lerp(0.08, 0.04, lPlant),
      THREE.MathUtils.lerp(-0.22, 0.3, lPlant),
    );
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    return { pose, phaseIndex, contraction01: 0.55 + Math.abs(side) * 0.45, cycle01 };
  },

  // 22. JUMPING JACKS (Rhythmic Star-Spread Overhead Clap & Return)
  jumping_jack: ({ cycle01, phaseIndex }) => {
    const ph = cycle01 * Math.PI * 2;
    const wide = (1 - Math.cos(ph)) * 0.5; // 0 = narrow, 1 = wide star overhead
    const hop = Math.abs(Math.sin(ph)) * 0.11;
    const pose = makeStandingBase(0.84 - wide * 0.04 + hop, 0, 0.1 + wide * 0.22);
    pose.footL.y = hop;
    pose.footR.y = hop;

    const armAng = wide * Math.PI * 0.92; // 0 (down at sides) -> 165° (overhead clap!)
    const armLen = 0.52;
    const shY = pose.ribcage.y - 0.032;
    pose.handL.set(0.196 + Math.sin(armAng) * armLen, shY - Math.cos(armAng) * armLen, 0.04);
    pose.handR.set(-0.196 - Math.sin(armAng) * armLen, shY - Math.cos(armAng) * armLen, 0.04);
    pose.elbowPoleL.set(0.3, 0, -0.95).normalize();
    pose.elbowPoleR.set(-0.3, 0, -0.95).normalize();
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    clampPoseArms(pose);
    return { pose, phaseIndex, contraction01: wide, cycle01 };
  },

  // 23. HIGH KNEES SPRINT DRILL (Tall Elastic Pop with Hip-Height Knee Drives)
  high_knees: ({ cycle01, phaseIndex }) => {
    const ph = cycle01 * Math.PI * 2;
    const drive = Math.cos(ph);
    const lLift = Math.max(0, drive);
    const rLift = Math.max(0, -drive);
    const pop = Math.abs(drive) * 0.03;
    const pose = makeStandingBase(0.84 + pop, 0.04, 0.12);

    const plantLift = pop * 0.9;
    pose.footL.set(0.13, Math.max(plantLift, lLift * 0.44), lLift * 0.18);
    pose.footR.set(-0.13, Math.max(plantLift, rLift * 0.44), rLift * 0.18);
    pose.handL.set(0.24, 1.06 + rLift * 0.16, 0.16 + (rLift - lLift) * 0.2);
    pose.handR.set(-0.24, 1.06 + lLift * 0.16, 0.16 + (lLift - rLift) * 0.2);
    pose.handPostureL = 'neutral';
    pose.handPostureR = 'neutral';
    return { pose, phaseIndex, contraction01: Math.max(lLift, rLift), cycle01 };
  },

  // 24. BATTLE ROPE ALTERNATING WAVES (Athletic Half-Squat + Dual Sinusoidal Traveling Waves)
  battle_rope_waves: ({ cycle01, phaseIndex, eq }) => {
    const ropes = eq.use('battleRopes');
    const ph = cycle01 * Math.PI * 4; // energetic twin-wave cadence
    const pose = makeStandingBase(0.72, 0.34, 0.24);
    pose.pelvis.z = -0.22;
    pose.ribcage.z += -0.22;
    pose.head.z += -0.22;
    pose.footL.set(0.24, 0, -0.16);
    pose.footR.set(-0.24, 0, -0.16);

    const waveL = Math.sin(ph);
    const waveR = Math.sin(ph + Math.PI);
    pose.handL.set(0.24, 0.88 + waveL * 0.2, 0.18);
    pose.handR.set(-0.24, 0.88 + waveR * 0.2, 0.18);
    pose.elbowPoleL.set(0.35, -0.65, -0.68).normalize();
    pose.elbowPoleR.set(-0.35, -0.65, -0.68).normalize();
    pose.headForward = new THREE.Vector3(0, -0.08, 0.99).normalize();
    clampPoseArms(pose);

    positionBattleRopes(ropes, pose.handL, pose.handR, ph);
    return { pose, phaseIndex, contraction01: 0.72 + Math.abs(waveL) * 0.28, cycle01 };
  },

  // 25. MEDICINE BALL OVERHEAD SLAM (Tall Triple Extension Reach -> Violent Floor Slam)
  medicine_ball_slam: ({ cycle01, eq }) => {
    const ball = eq.use('medicineBall');
    const t = ((cycle01 % 1) + 1) % 1;
    let pIdx: 0 | 1 | 2 | 3 = 0;

    let pelvisY: number;
    let pelvisZ: number;
    let lean: number;
    let footY = 0;
    let by: number;
    let bz: number;
    let handY: number;
    let contraction01 = 0.6;

    if (t < 0.28) {
      // Hoist slam ball out in front of face & overhead onto balls of feet
      const p = easeInOut(t / 0.28);
      pelvisY = THREE.MathUtils.lerp(0.82, 0.86, p);
      pelvisZ = THREE.MathUtils.lerp(-0.04, 0.0, p);
      lean = THREE.MathUtils.lerp(0.22, -0.04, p);
      footY = p * 0.05;
      by = THREE.MathUtils.lerp(0.98, 1.74, p);
      bz = THREE.MathUtils.lerp(0.32, 0.15, p) + Math.sin(p * Math.PI) * 0.14;
      handY = by;
      pIdx = p < 0.6 ? 0 : 1;
      contraction01 = 0.5 + p * 0.4;
    } else if (t < 0.56) {
      // Explosive crunch & downward slam hitting the deck cleanly right at t=0.50..0.56!
      const rawP = (t - 0.28) / 0.28;
      const p = rawP * 0.45 + easeInOut(rawP) * 0.55;
      pelvisY = THREE.MathUtils.lerp(0.86, 0.56, p);
      pelvisZ = THREE.MathUtils.lerp(0.0, -0.14, p);
      lean = THREE.MathUtils.lerp(-0.04, 0.72, p);
      footY = (1 - p) * 0.05;
      by = Math.max(0.15, THREE.MathUtils.lerp(1.74, 0.15, p));
      bz = THREE.MathUtils.lerp(0.15, 0.38, p) + Math.sin(p * Math.PI) * 0.18;
      handY = Math.max(0.4, by);
      pIdx = 2;
      contraction01 = 1;
    } else {
      // Athletic squat scoop & reset cleanly to t=0
      const p = easeInOut((t - 0.56) / 0.44);
      pelvisY = THREE.MathUtils.lerp(0.56, 0.82, p);
      pelvisZ = THREE.MathUtils.lerp(-0.14, -0.04, p);
      lean = THREE.MathUtils.lerp(0.72, 0.22, p);
      by = THREE.MathUtils.lerp(0.15, 0.98, p);
      bz = THREE.MathUtils.lerp(0.38, 0.32, p);
      handY = Math.max(0.4, by);
      pIdx = 3;
      contraction01 = 0.65;
    }

    const pose = makeStandingBase(pelvisY, lean, 0.26);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.z = pelvisZ + 0.44 * Math.sin(lean);
    pose.head.z = pelvisZ + 0.64 * Math.sin(lean);
    pose.footL.y = footY;
    pose.footR.y = footY;
    pose.kneePoleL.set(0.38, 0.14, 0.91).normalize();
    pose.kneePoleR.set(-0.38, 0.14, 0.91).normalize();
    pose.handL.set(0.15, handY, bz);
    pose.handR.set(-0.15, handY, bz);
    pose.elbowPoleL.set(0.74, -0.35, -0.57).normalize();
    pose.elbowPoleR.set(-0.74, -0.35, -0.57).normalize();
    pose.headForward = new THREE.Vector3(0, 0.04 - lean * 0.2, 0.98).normalize();
    clampPoseArms(pose);

    const ballY = t < 0.34 ? pose.handL.y : by;
    const ballZ = t < 0.34 ? pose.handL.z : bz;
    ball.root.position.set(0, Math.max(0.15, ballY), ballZ);
    return { pose, phaseIndex: pIdx, contraction01, cycle01 };
  },

  // 26. PROWLER SLED PUSH (Rigid 45° Sprint Drive Against Vertical Push Poles)
  sled_push: ({ cycle01, phaseIndex, eq }) => {
    const sled = eq.use('prowlerSled');
    const ph = cycle01 * Math.PI * 2;
    const sledZ = 0.52 + Math.sin(ph * 2) * 0.02;
    sled.root.position.set(0, 0, sledZ);

    const lean = 0.88; // athletic ~50° sprint acceleration drive
    const pelvis = new THREE.Vector3(0, 0.69, -0.52);
    const ribcage = new THREE.Vector3(
      0,
      0.69 + 0.44 * Math.cos(lean),
      -0.52 + 0.44 * Math.sin(lean),
    );
    const head = new THREE.Vector3(0, 0.69 + 0.64 * Math.cos(lean), -0.52 + 0.64 * Math.sin(lean));

    const lDrive = Math.cos(ph);
    const rDrive = -lDrive;
    return {
      pose: {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.26, 0.82, sledZ - 0.34),
        handR: new THREE.Vector3(-0.26, 0.82, sledZ - 0.34),
        handGripAxisL: _negY,
        handGripAxisR: _yGrip,
        footL: new THREE.Vector3(
          0.16,
          0.03 + Math.max(0, Math.sin(ph)) * 0.14,
          -0.57 + lDrive * 0.24,
        ),
        footR: new THREE.Vector3(
          -0.16,
          0.03 + Math.max(0, -Math.sin(ph)) * 0.14,
          -0.57 + rDrive * 0.24,
        ),
        elbowPoleL: new THREE.Vector3(0.3, -0.8, -0.5).normalize(),
        elbowPoleR: new THREE.Vector3(-0.3, -0.8, -0.5).normalize(),
        kneePoleL: new THREE.Vector3(0.1, 0.3, 0.94).normalize(),
        kneePoleR: new THREE.Vector3(-0.1, 0.3, 0.94).normalize(),
        headForward: new THREE.Vector3(0, -0.32, 0.94).normalize(),
      },
      phaseIndex,
      contraction01: 0.75 + Math.abs(Math.sin(ph)) * 0.25,
      cycle01,
    };
  },

  // 27. A-SKIP SPRINT DRILL
  a_skip: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const lHigh = Math.max(0, Math.sin(ph));
    const rHigh = Math.max(0, -Math.sin(ph));
    const hop = Math.abs(Math.sin(ph * 2)) * 0.08;
    const pelvisY = 0.87 + hop;
    const pose = makeStandingBase(pelvisY, 0.05, 0.14);
    pose.footL.set(0.14, hop + lHigh * 0.42, lHigh * 0.14);
    pose.footR.set(-0.14, hop + rHigh * 0.42, rHigh * 0.14);
    pose.footForwardL = new THREE.Vector3(0, lHigh * 0.45, 1).normalize();
    pose.footForwardR = new THREE.Vector3(0, rHigh * 0.45, 1).normalize();
    pose.handL.set(0.24, pelvisY + 0.1 + rHigh * 0.26, -0.06 + rHigh * 0.3);
    pose.handR.set(-0.24, pelvisY + 0.1 + lHigh * 0.26, -0.06 + lHigh * 0.3);
    pose.handPostureL = 'fist';
    pose.handPostureR = 'fist';
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.25 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.75 ? 2 : 3;
    return { pose, phaseIndex, contraction01: Math.max(lHigh, rHigh), cycle01 };
  },

  // 28. ELASTIC POGO JUMPS (stiff-ankle vertical rebound with hands on hips!)
  pogo_jumps: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const air = Math.max(0, Math.sin(ph));
    const dip = Math.max(0, -Math.sin(ph)) * 0.06;
    const pelvisY = 0.88 - dip + air * 0.26;
    const pose = makeStandingBase(pelvisY, 0, 0.12);
    pose.footL.set(0.12, air * 0.26, 0.02);
    pose.footR.set(-0.12, air * 0.26, 0.02);
    pose.footForwardL = new THREE.Vector3(0, air * 0.45 - dip * 2, 1).normalize();
    pose.footForwardR = new THREE.Vector3(0, air * 0.45 - dip * 2, 1).normalize();
    pose.handL.set(0.22, pelvisY + 0.06, 0.04);
    pose.handR.set(-0.22, pelvisY + 0.06, 0.04);
    pose.handPostureL = 'flat';
    pose.handPostureR = 'flat';
    pose.elbowPoleL.set(0.85, 0.05, -0.5).normalize();
    pose.elbowPoleR.set(-0.85, 0.05, -0.5).normalize();
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.25 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.75 ? 2 : 3;
    return { pose, phaseIndex, contraction01: air, cycle01 };
  },

  // 29. SINGLE-LEG POGO HOPS
  single_leg_pogo_hops: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const air = Math.max(0, Math.sin(ph));
    const dip = Math.max(0, -Math.sin(ph)) * 0.06;
    const pelvisY = 0.88 - dip + air * 0.22;
    const pose = makeStandingBase(pelvisY, 0.04, 0.13);
    pose.footL.set(0.11, air * 0.22, 0.02);
    pose.footR.set(-0.16, 0.28 + air * 0.22, -0.22);
    pose.footForwardL = new THREE.Vector3(0, air * 0.4, 1).normalize();
    pose.handL.set(0.25, pelvisY + 0.14, 0.1);
    pose.handR.set(-0.25, pelvisY + 0.14, 0.1);
    pose.handPostureL = 'fist';
    pose.handPostureR = 'fist';
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.25 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.75 ? 2 : 3;
    return { pose, phaseIndex, contraction01: air, cycle01 };
  },

  // 30. DOUBLE-LEG LATERAL HOPS
  double_leg_lateral_hops: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const sideX = Math.cos(ph) * 0.26;
    const air = Math.abs(Math.sin(ph)) * 0.18;
    const dip = (1 - Math.abs(Math.sin(ph))) * 0.06;
    const pelvisY = 0.87 - dip + air;
    const pose = makeStandingBase(pelvisY, 0.08, 0.12);
    pose.pelvis.x = sideX;
    pose.ribcage.x = sideX;
    pose.head.x = sideX;
    pose.footL.set(sideX + 0.11, air, 0.02);
    pose.footR.set(sideX - 0.11, air, 0.02);
    pose.handL.set(sideX + 0.26, pelvisY + 0.12, 0.14);
    pose.handR.set(sideX - 0.26, pelvisY + 0.12, 0.14);
    pose.handPostureL = 'fist';
    pose.handPostureR = 'fist';
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.25 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.75 ? 2 : 3;
    return { pose, phaseIndex, contraction01: Math.abs(Math.sin(ph)), cycle01 };
  },

  // 31. ALTERNATING BOX STEP-UP JUMPS (explosive midair foot switch atop plyoBox!)
  alternating_step_up_jumps: ({ cycle01, eq }) => {
    const box = eq.use('plyoBox');
    box.root.position.set(0, -0.1, 0.52);
    const boxTop = 0.405;
    const ph = cycle01 * Math.PI * 2;
    const sw = Math.cos(ph); // +1 = L on box, -1 = R on box
    const air = Math.abs(Math.sin(ph));
    const pelvisY = 0.94 + air * 0.32;
    const pose = makeStandingBase(pelvisY, 0.08, 0.15);
    const lBox = Math.max(0, sw);
    const rBox = Math.max(0, -sw);
    pose.footL.set(0.14, lBox * boxTop + air * 0.36, -0.18 + lBox * 0.56);
    pose.footR.set(-0.14, rBox * boxTop + air * 0.36, -0.18 + rBox * 0.56);
    pose.handL.set(0.25, pelvisY + 0.12 + air * 0.28, 0.12 + air * 0.14);
    pose.handR.set(-0.25, pelvisY + 0.12 + air * 0.28, 0.12 + air * 0.14);
    pose.handPostureL = 'fist';
    pose.handPostureR = 'fist';
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.25 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.75 ? 2 : 3;
    return { pose, phaseIndex, contraction01: air, cycle01 };
  },

  // 32. KNEELING SQUAT JUMP (tall kneel -> explosive hip snap -> squat catch!)
  kneeling_squat_jump: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    // Kneel and coil, snap the feet under in the air, absorb into a squat, stand, kneel back down
    const pelvisY = keyframes(cycle01, [
      [0, 0.5],
      [0.16, 0.4],
      [0.27, 0.72],
      [0.4, 0.44],
      [0.46, 0.44],
      [0.6, 0.87],
      [0.7, 0.87],
      [0.84, 0.52],
      [0.96, 0.5],
    ]);
    const pelvisZ = keyframes(cycle01, [
      [0, -0.06],
      [0.16, -0.2],
      [0.27, -0.06],
      [0.4, -0.12],
      [0.46, -0.12],
      [0.6, 0.06],
      [0.7, 0.06],
      [0.84, -0.04],
      [0.96, -0.06],
    ]);
    const lean = keyframes(cycle01, [
      [0, 0.06],
      [0.16, 0.6],
      [0.27, 0.1],
      [0.4, 0.55],
      [0.46, 0.55],
      [0.6, 0.02],
      [0.7, 0.02],
      [0.84, 0.12],
      [0.96, 0.06],
    ]);
    const pose = makeLeaningBase(pelvisY, pelvisZ, lean);
    const airborne = Math.sin(easeInOut((cycle01 - 0.17) / 0.21) * Math.PI);
    const tuck = keyframes(cycle01, [
      [0, 1],
      [0.18, 1],
      [0.36, 0],
      [0.7, 0],
    ]);
    // Going down it kneels one leg at a time; the jump brings both feet through together
    const kneelR = cycle01 < 0.5 ? tuck : easeInOut((cycle01 - 0.7) / 0.14);
    const kneelL = cycle01 < 0.5 ? tuck : easeInOut((cycle01 - 0.83) / 0.13);
    placeKneelingLeg(pose, 'L', kneelL, 0.08);
    placeKneelingLeg(pose, 'R', kneelR, 0.08);
    pose.footL.y += airborne * 0.12;
    pose.footR.y += airborne * 0.12;
    // Arms swing behind the hips to load, then whip forward
    const swing = keyframes(cycle01, [
      [0, 0.1],
      [0.16, -0.9],
      [0.28, 1.9],
      [0.4, 1.25],
      [0.46, 1.25],
      [0.6, 0],
      [0.7, 0],
      [0.96, 0.1],
    ]);
    const shoulderY = pose.ribcage.y - 0.03;
    const reach = 0.46;
    pose.handL.set(
      0.25,
      shoulderY - Math.cos(swing) * reach,
      pose.ribcage.z + Math.sin(swing) * reach,
    );
    pose.handR.copy(mirrorX(pose.handL));
    pose.handPostureL = 'fist';
    pose.handPostureR = 'fist';
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.16 ? 0 : cycle01 < 0.27 ? 1 : cycle01 < 0.38 ? 2 : cycle01 < 0.7 ? 3 : 0;
    return { pose, phaseIndex, contraction01: 0.3 + airborne * 0.7, cycle01 };
  },

  // 33. SURRENDER SQUAT JUMP (kneel -> step to low squat -> vertical jump!)
  surrender_squat_jump: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    // Down one knee at a time, up one foot at a time into a low squat, then jump
    const pelvisY = keyframes(cycle01, [
      [0, 0.52],
      [0.13, 0.5],
      [0.26, 0.48],
      [0.32, 0.48],
      [0.45, 0.5],
      [0.58, 0.46],
      [0.62, 0.46],
      [0.76, 1.1],
      [0.88, 0.52],
    ]);
    const pelvisZ = keyframes(cycle01, [
      [0, -0.12],
      [0.26, -0.05],
      [0.32, -0.05],
      [0.58, -0.12],
      [0.62, -0.12],
      [0.76, 0.06],
      [0.88, -0.12],
    ]);
    const lean = keyframes(cycle01, [
      [0, 0.42],
      [0.26, 0.06],
      [0.32, 0.06],
      [0.58, 0.46],
      [0.62, 0.46],
      [0.76, 0],
      [0.88, 0.42],
    ]);
    const kneelR = keyframes(cycle01, [
      [0, 0],
      [0.13, 1],
      [0.32, 1],
      [0.45, 0],
    ]);
    const kneelL = keyframes(cycle01, [
      [0, 0],
      [0.13, 0],
      [0.26, 1],
      [0.45, 1],
      [0.58, 0],
    ]);
    const jump = Math.sin(easeInOut((cycle01 - 0.655) / 0.21) * Math.PI);
    const pose = makeLeaningBase(pelvisY, pelvisZ, lean);
    placeKneelingLeg(pose, 'L', kneelL, 0.08);
    placeKneelingLeg(pose, 'R', kneelR, 0.08);
    pose.footL.y += jump * 0.21;
    pose.footR.y += jump * 0.21;
    pose.footForwardL = new THREE.Vector3(0, -jump * 0.7, 1).normalize();
    pose.footForwardR = pose.footForwardL.clone();
    if (kneelL > 0) pose.footForwardL = undefined;
    if (kneelR > 0) pose.footForwardR = undefined;
    // Hands clasped in front of the chest
    const chest = pose.torsoForward;
    pose.handL
      .copy(pose.ribcage)
      .addScaledVector(chest, 0.25)
      .add(new THREE.Vector3(0.05, -0.05, 0));
    pose.handR.copy(mirrorX(pose.handL));
    pose.elbowPoleL.set(0.75, -0.65, 0).normalize();
    pose.elbowPoleR.set(-0.75, -0.65, 0).normalize();
    pose.handPostureL = 'fist';
    pose.handPostureR = 'fist';
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.32 ? 0 : cycle01 < 0.62 ? 1 : cycle01 < 0.78 ? 2 : 3;
    return { pose, phaseIndex, contraction01: 0.4 + jump * 0.6, cycle01 };
  },

  // 34. HALF-KNEELING EXPLOSIVE LUNGE JUMP (dead-stop half-kneel vertical launch!)
  half_kneeling_lunge_jump: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const t = ((cycle01 % 1) + 1) % 1;
    let air = 0;
    let drive = 0;
    let phaseIndex: 0 | 1 | 2 | 3;
    if (t < 0.28) {
      phaseIndex = 0;
      drive = 0;
    } else if (t < 0.68) {
      const p = (t - 0.28) / 0.4;
      drive = Math.sin(p * Math.PI);
      air = Math.max(0, drive - 0.32) * 0.42;
      phaseIndex = p < 0.5 ? 1 : 2;
    } else {
      const p = (t - 0.68) / 0.32;
      drive = Math.sin(p * Math.PI) * 0.1;
      phaseIndex = 3;
    }
    const pelvisY = 0.52 + drive * 0.38 + air;
    const pose = makeStandingBase(pelvisY, 0.14 - drive * 0.12, 0.15);
    pose.footL.set(0.15, air, 0.34 - drive * 0.24);
    pose.footR.set(-0.15, 0.04 + drive * 0.48 + air, -0.44 + drive * 0.72);
    pose.kneePoleR.set(-0.08, -0.68 + drive * 1.55, 0.72).normalize();
    pose.handL.set(0.24, pelvisY + 0.08 + drive * 0.4, 0.06 + drive * 0.24);
    pose.handR.set(-0.24, pelvisY + 0.22 + drive * 0.26, 0.22 - drive * 0.14);
    pose.handPostureL = 'fist';
    pose.handPostureR = 'fist';
    return { pose, phaseIndex, contraction01: drive, cycle01 };
  },

  // 35. RAPID SPLIT-STANCE SWITCHES (high-speed scissor switches!)
  rapid_split_stance_switches: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const sw = Math.cos(ph);
    const hop = Math.abs(Math.sin(ph)) * 0.14;
    const pelvisY = 0.74 + hop;
    const pose = makeStandingBase(pelvisY, 0.08, 0.16);
    pose.footL.set(0.16, hop, sw * 0.34);
    pose.footR.set(-0.16, hop, -sw * 0.34);
    pose.handL.set(0.24, pelvisY + 0.17 - sw * 0.09, -sw * 0.22);
    pose.handR.set(-0.24, pelvisY + 0.17 + sw * 0.09, sw * 0.22);
    pose.handPostureL = 'fist';
    pose.handPostureR = 'fist';
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.25 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.75 ? 2 : 3;
    return { pose, phaseIndex, contraction01: Math.abs(sw), cycle01 };
  },

  // 36. ROTATIONAL MEDICINE BALL SLAM (rainbow overhead arc + diagonal oblique slam!)
  rotational_med_ball_slam: ({ cycle01, eq }) => {
    const ball = eq.use('medicineBall');
    const ph = cycle01 * Math.PI * 2;
    // Overhead twice per loop, slamming outside the left foot and then outside the right one
    const side = Math.sin(ph);
    const slam01 = easeInOut((1 - Math.cos(ph * 2)) / 2);
    const yaw = side * 0.75;
    const lean = slam01 * 1.02;
    const pelvisY = 0.85 - slam01 * 0.37;
    const pose = makeStandingBase(pelvisY, 0, 0.27);
    const facing = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    pose.pelvis.addScaledVector(facing, -slam01 * 0.2);
    const spine = new THREE.Vector3(0, Math.cos(lean), 0).addScaledVector(facing, Math.sin(lean));
    pose.ribcage.copy(pose.pelvis).addScaledVector(spine, 0.44);
    pose.head.copy(pose.pelvis).addScaledVector(spine, 0.64);
    pose.torsoForward
      .copy(facing)
      .multiplyScalar(Math.cos(lean))
      .add(new THREE.Vector3(0, -Math.sin(lean), 0));
    pose.torsoRight.set(-Math.cos(yaw), 0, Math.sin(yaw));
    pose.pelvisForward = new THREE.Vector3(Math.sin(yaw * 0.5), 0, Math.cos(yaw * 0.5));
    pose.pelvisRight = new THREE.Vector3(-Math.cos(yaw * 0.5), 0, Math.sin(yaw * 0.5));
    // The far heel pivots off the floor as the hips turn
    const pivot = (away: number) =>
      new THREE.Vector3(Math.sin(yaw * 0.7), -away * slam01 * 0.35, Math.cos(yaw * 0.7));
    pose.footForwardL = pivot(Math.max(0, -side)).normalize();
    pose.footForwardR = pivot(Math.max(0, side)).normalize();
    pose.footL.y = Math.max(0, -side) * slam01 * 0.06;
    pose.footR.y = Math.max(0, side) * slam01 * 0.06;
    // The ball travels a tall arc from above the crown to the floor
    const arc = slam01 * Math.PI * 0.5;
    const center = new THREE.Vector3(0, pose.pelvis.y, 0)
      .addScaledVector(facing, 0.12 + Math.sin(arc) * 0.36)
      .setY(THREE.MathUtils.lerp(1.78, 0.15, slam01));
    pose.handL.copy(center).addScaledVector(pose.torsoRight, -0.14);
    pose.handR.copy(center).addScaledVector(pose.torsoRight, 0.14);
    pose.elbowPoleL.copy(pose.torsoRight).multiplyScalar(-0.9).addScaledVector(facing, 0.3);
    pose.elbowPoleR.copy(pose.torsoRight).multiplyScalar(0.9).addScaledVector(facing, 0.3);
    clampPoseArms(pose);
    ball.root.position.lerpVectors(pose.handL, pose.handR, 0.5);
    ball.root.position.y = Math.max(0.148, ball.root.position.y);
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.25 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.75 ? 2 : 3;
    return { pose, phaseIndex, contraction01: slam01, cycle01 };
  },

  // 37. FAST PLATE TOE TAPS (weightPlate flat on floor, brisk alternating forefoot taps!)
  plate_toe_taps: ({ cycle01, eq }) => {
    const plate = eq.use('weightPlate');
    plate.root.rotation.set(Math.PI / 2, 0, 0);
    plate.root.position.set(0, 0.032, 0.34);
    const ph = cycle01 * Math.PI * 2;
    const lUp = Math.max(0, Math.sin(ph));
    const rUp = Math.max(0, -Math.sin(ph));
    const bounce = Math.abs(Math.sin(ph * 2)) * 0.04;
    const pelvisY = 0.85 + bounce;
    const pose = makeStandingBase(pelvisY, 0.08, 0.14);
    pose.pelvis.z = -0.14;
    pose.ribcage.z = -0.1;
    pose.head.z = -0.08;
    // Each foot hops over the rim and lands its toes on the plate
    const arc = (up: number) => up * 0.1 + Math.sin(up * Math.PI) * 0.06;
    pose.footL.set(0.1, bounce + arc(lUp), -0.14 + lUp * 0.28);
    pose.footR.set(-0.1, bounce + arc(rUp), -0.14 + rUp * 0.28);
    pose.footForwardL = new THREE.Vector3(0, -lUp * 0.25, 1).normalize();
    pose.footForwardR = new THREE.Vector3(0, -rUp * 0.25, 1).normalize();
    pose.handL.set(0.24, pelvisY + 0.12 + rUp * 0.12, -0.06 + rUp * 0.2);
    pose.handR.set(-0.24, pelvisY + 0.12 + lUp * 0.12, -0.06 + lUp * 0.2);
    pose.handPostureL = 'fist';
    pose.handPostureR = 'fist';
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.25 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.75 ? 2 : 3;
    return { pose, phaseIndex, contraction01: 0.75, cycle01 };
  },

  // 38. AGILITY IN-IN-OUT-OUT FOOTWORK
  agility_in_in_out_out: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const ph = cycle01 * Math.PI * 2;
    const wide = 0.5 - 0.5 * Math.cos(ph);
    const lStep = Math.max(0, Math.sin(ph * 2)) * 0.09;
    const rStep = Math.max(0, -Math.sin(ph * 2)) * 0.09;
    const pelvisY = 0.76 + (lStep + rStep) * 0.25;
    const pose = makeStandingBase(pelvisY, 0.2, 0.12 + wide * 0.22);
    pose.footL.set(0.11 + wide * 0.22, lStep, 0.04);
    pose.footR.set(-0.11 - wide * 0.22, rStep, 0.04);
    pose.handL.set(0.26, pelvisY + 0.12 + rStep, 0.16 + rStep * 0.8);
    pose.handR.set(-0.26, pelvisY + 0.12 + lStep, 0.16 + lStep * 0.8);
    pose.handPostureL = 'fist';
    pose.handPostureR = 'fist';
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.25 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.75 ? 2 : 3;
    return { pose, phaseIndex, contraction01: 0.78, cycle01 };
  },

  // 39. AGILITY LATERAL ICKY SHUFFLE
  agility_icky_shuffle: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    // 1-2-stick: in, in, then plant outside while the trailing foot hovers. A planted foot stays put.
    const outside = 0.36;
    const inside = 0.1;
    const hover = 0.02;
    const step = (t: number): { x: number; y: number } => {
      const x = keyframes(t, [
        [0, outside],
        [0.17, outside],
        [0.33, inside],
        [0.42, inside],
        [0.54, hover],
        [0.6, hover],
        [0.7, inside],
        [0.84, inside],
      ]);
      const y = keyframes(t, [
        [0, 0],
        [0.17, 0],
        [0.25, 0.1],
        [0.33, 0],
        [0.42, 0],
        [0.54, 0.17],
        [0.6, 0.17],
        [0.7, 0],
        [0.84, 0],
        [0.92, 0.1],
      ]);
      return { x, y };
    };
    const left = step(cycle01);
    const right = step((cycle01 + 0.5) % 1);
    const shift = Math.cos(cycle01 * Math.PI * 2 - 0.3) * 0.22;
    const pelvisY = 0.77 + Math.abs(Math.sin(cycle01 * Math.PI * 2)) * 0.03;
    const pose = makeStandingBase(pelvisY, 0.18, 0.16);
    pose.pelvis.x = shift;
    pose.ribcage.x = shift;
    pose.head.x = shift;
    pose.footL.set(left.x, left.y, 0.04);
    pose.footR.set(-right.x, right.y, 0.04);
    pose.handL.set(shift + 0.27, pelvisY + 0.16 + right.y * 0.6, 0.18);
    pose.handR.set(shift - 0.27, pelvisY + 0.16 + left.y * 0.6, 0.18);
    pose.handPostureL = 'fist';
    pose.handPostureR = 'fist';
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.12 ? 1 : cycle01 < 0.46 ? 2 : cycle01 < 0.62 ? 3 : 0;
    return { pose, phaseIndex, contraction01: 0.8, cycle01 };
  },

  // 40. AGILITY JUMP-JUMP-SQUAT
  agility_jump_squat: ({ cycle01, eq }) => {
    eq.floorMat.visible = true;
    const t = ((cycle01 % 1) + 1) % 1;
    let pelvisY: number;
    let lean: number;
    let stance: number;
    let footY = 0;
    let phaseIndex: 0 | 1 | 2 | 3;
    let contr: number;
    if (t < 0.32) {
      const air = Math.sin((t / 0.32) * Math.PI);
      pelvisY = 0.86 + air * 0.18;
      lean = 0.05;
      stance = 0.12;
      footY = air * 0.18;
      phaseIndex = 0;
      contr = 0.6;
    } else if (t < 0.52) {
      const p = easeInOut((t - 0.32) / 0.2);
      const air = Math.sin(p * Math.PI);
      pelvisY = THREE.MathUtils.lerp(0.86, 0.52, p) + air * 0.16;
      lean = 0.05 + p * 0.3;
      stance = 0.12 + p * 0.24;
      footY = air * 0.14;
      phaseIndex = 1;
      contr = 0.85;
    } else if (t < 0.76) {
      pelvisY = 0.52;
      lean = 0.35;
      stance = 0.36;
      phaseIndex = 2;
      contr = 1;
    } else {
      const p = easeInOut((t - 0.76) / 0.24);
      const air = Math.sin(p * Math.PI);
      pelvisY = THREE.MathUtils.lerp(0.52, 0.86, p) + air * 0.14;
      lean = 0.35 * (1 - p) + 0.05;
      stance = 0.36 - p * 0.24;
      footY = air * 0.12;
      phaseIndex = 3;
      contr = 0.7 * (1 - p);
    }
    const pose = makeStandingBase(pelvisY, lean, stance);
    pose.footL.set(stance, footY, 0.04);
    pose.footR.set(-stance, footY, 0.04);
    pose.handL.set(0.22, pelvisY + 0.2, 0.22);
    pose.handR.set(-0.22, pelvisY + 0.2, 0.22);
    pose.handPostureL = 'fist';
    pose.handPostureR = 'fist';
    return { pose, phaseIndex, contraction01: contr, cycle01 };
  },

  // 41. DUMBBELL THRUSTER (deep front-rack squat -> explosive dual overhead press!)
  dumbbell_thruster: ({ depth, phaseIndex, cycle01, eq }) => {
    eq.dumbbellL.visible = true;
    eq.dumbbellR.visible = true;
    const press = 1 - depth;
    const squat = depth;
    const pelvisY = 0.88 - squat * 0.4;
    const pelvisZ = -squat * 0.18;
    const lean = 0.04 + squat * 0.34;
    const pose = makeStandingBase(pelvisY, lean, 0.22);
    pose.pelvis.z = pelvisZ;
    pose.ribcage.set(0, pelvisY + 0.44 * Math.cos(lean), pelvisZ + 0.44 * Math.sin(lean));
    pose.head.set(0, pelvisY + 0.64 * Math.cos(lean), pelvisZ + 0.64 * Math.sin(lean));
    pose.torsoForward.set(0, -Math.sin(lean), Math.cos(lean)).normalize();
    const pressUp = Math.max(0, (press - 0.45) / 0.55);
    pose.shoulderLiftL = pressUp * 0.036;
    pose.shoulderLiftR = pressUp * 0.036;
    pose.handL.set(
      0.27 - pressUp * 0.06,
      pose.ribcage.y + 0.04 + pressUp * 0.51,
      pose.ribcage.z + 0.18 - pressUp * 0.18,
    );
    pose.handR.set(
      -0.27 + pressUp * 0.06,
      pose.ribcage.y + 0.04 + pressUp * 0.51,
      pose.ribcage.z + 0.18 - pressUp * 0.18,
    );
    pose.elbowPoleL.set(0.32, -0.58 + pressUp * 0.35, 0.74 - pressUp * 0.45).normalize();
    pose.elbowPoleR.set(-0.32, -0.58 + pressUp * 0.35, 0.74 - pressUp * 0.45).normalize();
    syncDualDumbbellsToGrip(pose, eq.dumbbellL, eq.dumbbellR, new THREE.Vector3(-1, 0, 0), _xGrip);
    return { pose, phaseIndex, contraction01: Math.max(squat, pressUp), cycle01 };
  },

  // 42. PLATE HALO TO ROTATIONAL LUNGE (orbiting weightPlate around crown into alternating lunge!)
  plate_halo_rotational_lunge: ({ cycle01, eq }) => {
    const plate = eq.use('weightPlate');
    const turn = Math.sin(cycle01 * Math.PI * 2); // +1 lunges to the left, -1 to the right
    const drop = easeInOut(Math.abs(turn));
    const yaw = turn * 1.2;
    const facing = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
    const pose = makeStandingBase(0.8 - drop * 0.17, 0, 0.34);
    pose.pelvis.x = turn * 0.13;
    const chestY = pose.ribcage.y;
    const headY = pose.head.y;
    pose.ribcage
      .copy(pose.pelvis)
      .addScaledVector(facing, drop * 0.05)
      .setY(chestY);
    pose.head
      .copy(pose.pelvis)
      .addScaledVector(facing, drop * 0.07)
      .setY(headY);
    pose.torsoForward.copy(facing);
    pose.torsoRight.copy(right);
    pose.pelvisForward = new THREE.Vector3(Math.sin(yaw * 0.8), 0, Math.cos(yaw * 0.8));
    pose.pelvisRight = new THREE.Vector3(-Math.cos(yaw * 0.8), 0, Math.sin(yaw * 0.8));
    // Both feet pivot with the hips; the back heel lifts
    const toes = new THREE.Vector3(Math.sin(yaw * 0.85), 0, Math.cos(yaw * 0.85));
    const backL = Math.max(0, -turn);
    const backR = Math.max(0, turn);
    pose.footForwardL = toes
      .clone()
      .setY(-backL * 0.45)
      .normalize();
    pose.footForwardR = toes
      .clone()
      .setY(-backR * 0.45)
      .normalize();
    pose.footL.y = backL * 0.075;
    pose.footR.y = backR * 0.075;
    pose.kneePoleL.copy(toes).setY(0.1);
    pose.kneePoleR.copy(toes).setY(0.1);
    // Chest height in the lunge, then up over one shoulder and around behind the crown
    const up = 1 - drop;
    const center = pose.head
      .clone()
      .addScaledVector(facing, THREE.MathUtils.lerp(0.36, -0.06, up))
      .addScaledVector(right, turn * up * -0.45)
      .add(new THREE.Vector3(0, THREE.MathUtils.lerp(-0.3, 0.24, easeInOut(up * 1.6)), 0));
    const face = facing
      .clone()
      .multiplyScalar(drop)
      .add(new THREE.Vector3(0, up, 0))
      .normalize();
    plate.root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), face);
    pose.handL.copy(center).addScaledVector(right, -0.185);
    pose.handR.copy(center).addScaledVector(right, 0.185);
    pose.elbowPoleL.copy(right).multiplyScalar(-0.85).addScaledVector(facing, 0.35).setY(-0.35);
    pose.elbowPoleR.copy(right).multiplyScalar(0.85).addScaledVector(facing, 0.35).setY(-0.35);
    clampPoseArms(pose);
    plate.root.position.lerpVectors(pose.handL, pose.handR, 0.5);
    const phaseIndex: 0 | 1 | 2 | 3 =
      cycle01 < 0.12 ? 0 : cycle01 < 0.38 ? 1 : cycle01 < 0.62 ? 2 : cycle01 < 0.88 ? 3 : 0;
    return { pose, phaseIndex, contraction01: drop, cycle01 };
  },
};
