import * as THREE from 'three';
import {
  makeSeatedBase,
  makeStandingBase,
  positionBarBetween,
  positionLandmineTo,
  positionRingsAt,
  positionSeatedMachineArms,
  syncDumbbellToGrip,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  evaluateHang,
  evaluateLever,
  evaluatePullUp,
  evaluateRingMuscleUp,
  evaluateSkinTheCat,
} from '@/reboot/workout/studio3d/animations/builders/pullHangs';
import {
  facePullRecipe,
  halfKneelingRecipe,
  seatedCableRecipe,
  standingCableRecipe,
  uprightRowRecipe,
} from '@/reboot/workout/studio3d/animations/builders/pullCableRows';
import {
  kneelingPulldownRecipe,
  machineRowRecipe,
  pulldownRecipe,
  straightArmRecipe,
  type MachineRowLine,
} from '@/reboot/workout/studio3d/animations/builders/pullCables';
import {
  runRecipe,
  type PullRecipe,
} from '@/reboot/workout/studio3d/animations/builders/pullRecipe';
import {
  benchRowRecipe,
  bentOverRecipe,
  inclineRowRecipe,
  renegadeRecipe,
  sealRowRecipe,
  tBarRecipe,
} from '@/reboot/workout/studio3d/animations/builders/pullRows';
import {
  clampPoseArms,
  evalSideWaves,
  makeHalfKneelingBase,
  makeStraightPlankPose,
  mountHeldEquipment,
  V_Z,
  type HeldEquipKind,
  type SideMode,
} from '@/reboot/workout/studio3d/animations/builders/common';

export type PullPosture =
  | 'pull_up'
  | 'dead_hang'
  | 'front_lever'
  | 'back_lever'
  | 'skin_the_cat'
  | 'muscle_up'
  | 'lat_pulldown'
  | 'kneeling_pulldown'
  | 'straight_arm_pulldown'
  | 'bent_over_row'
  | 'single_arm_bench_row'
  | 'chest_supported_incline_row'
  | 'seal_row'
  | 'seated_cable_row'
  | 'standing_cable_row'
  | 'half_kneeling_row'
  | 'machine_row'
  | 'inverted_row'
  | 'ring_row'
  | 'renegade_row'
  | 't_bar_row'
  | 'face_pull'
  | 'upright_row'
  | 'shrug'
  | 'back_extension'
  | 'prone_superman'
  | 'reverse_hyper';

/** Sibling exercises that share a posture; a posture ignores styles that are not its own. */
export type PullStyle =
  | 'behind_neck'
  | 'lean_back'
  | 'cross_body'
  | 'lever_machine'
  | 'half_kneeling'
  | 'iliac'
  | 'straight_arm'
  | 'deep_hinge'
  | 'swim'
  | 'scapular'
  | 'scapular_lift'
  | 'deficit'
  | 'dead_stop'
  | 'banded'
  | 'staggered'
  | 'split'
  | 'hand_on_box'
  | 'kroc'
  | 'high'
  | 'rotational'
  | 'low_to_high'
  | 'high_pull'
  | 'cambered'
  | 'tripod'
  | 'three_point'
  | 'lat_sweep'
  | 'helms';

const RECIPES: Partial<Record<PullPosture, (spec: PullMotionSpec) => PullRecipe>> = {
  lat_pulldown: pulldownRecipe,
  kneeling_pulldown: kneelingPulldownRecipe,
  straight_arm_pulldown: straightArmRecipe,
  machine_row: machineRowRecipe,
  bent_over_row: bentOverRecipe,
  t_bar_row: tBarRecipe,
  seal_row: sealRowRecipe,
  single_arm_bench_row: benchRowRecipe,
  chest_supported_incline_row: inclineRowRecipe,
  renegade_row: renegadeRecipe,
  half_kneeling_row: halfKneelingRecipe,
  seated_cable_row: seatedCableRecipe,
  standing_cable_row: standingCableRecipe,
  face_pull: facePullRecipe,
  upright_row: uprightRowRecipe,
};

export type PullMotionSpec = {
  posture: PullPosture;
  style?: PullStyle;
  /** Machine rows: where the handles start and which way the elbows travel. */
  machineLine?: MachineRowLine;
  /** Free-weight rows: elbows wide, at about 45 degrees, or tucked to the ribs. */
  flare?: 'wide' | 'mid' | 'tuck';
  /** Free-weight rows: where the load meets the trunk, in metres up from the hips. */
  pullTo?: number;
  equip: HeldEquipKind;
  sideMode?: SideMode;
  grip?: 'pronated' | 'supinated' | 'neutral' | 'mixed';
  width?: number;
  rom?: number;
  torsoLean?: number;
  archerShift?: number;
  isHold?: boolean;
  scapularOnly?: boolean;
  /** Pull height bias (e.g. +0.12 for high row/face pull, -0.08 for low lat-pocket row) */
  pullHeightBias?: number;
  /** Tuck / straddle / full body posture for levers & L-sit pull-ups */
  legMode?: 'straight' | 'tuck' | 'open_tuck' | 'l_sit' | 'single_leg' | 'straddle';
  /** Pull-ups: how the body travels, from a plain chin-over-bar rep to timed lock-offs. */
  bodyPath?:
    'chin' | 'chest' | 'sternum' | 'high' | 'archer' | 'typewriter' | 'lock_offs' | 'lock_off_90';
  gripStyle?: 'false_grip' | 'towel';
  /** Extra load or help: plate on a dip belt, band under one foot, counterweighted knee pad. */
  load?: 'dip_belt' | 'band' | 'knee_pad';
  /** Elbow angle in degrees of a held pull-up; held at the top when left out. */
  holdElbow?: number;
  /** Rings turn from palms-away at the bottom to palms-in at the top. */
  ringTurn?: boolean;
  /** One-arm hang: the helping hand holds a strap below the bar instead of the bar. */
  assistLow?: boolean;
  /** Rotational trunk twist on pull */
  rotational?: boolean;
  /** Pulley height for cable rows/pulldowns */
  pulleyY?: number;
};

export function createPullEvaluator(spec: PullMotionSpec): ExerciseEvaluator {
  const {
    posture,
    equip,
    sideMode = 'bilateral',
    width = 0.3,
    rom = 1,
    torsoLean = 0.84,
    isHold = false,
    pullHeightBias = 0,
    rotational = false,
  } = spec;
  const grip = !spec.grip || spec.grip === 'mixed' ? 'pronated' : spec.grip;

  switch (posture) {
    case 'pull_up':
      return (ctx) => evaluatePullUp(spec, ctx);
    case 'dead_hang':
      return (ctx) => evaluateHang(spec, ctx);
    case 'front_lever':
    case 'back_lever':
      return (ctx) => evaluateLever(spec, ctx);
    case 'skin_the_cat':
      return (ctx) => evaluateSkinTheCat(spec, ctx);
    case 'muscle_up':
      return evaluateRingMuscleUp;
  }

  const recipe = RECIPES[posture]?.(spec);
  if (recipe) return (ctx) => runRecipe(recipe, ctx);

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const wave = evalSideWaves(cycle01, isHold ? 0.5 : depth, sideMode);
    const pL = isHold ? 0.5 + Math.sin(cycle01 * Math.PI * 2) * 0.04 : wave.l;
    const pR = isHold ? 0.5 + Math.sin(cycle01 * Math.PI * 2) * 0.04 : wave.r;
    const pAvg = (pL + pR) * 0.5;
    const activeSide = sideMode === 'left' ? 'L' : sideMode === 'right' ? 'R' : 'both';

    // -----------------------------------------------------------------------
    // 3. HORIZONTAL ROWS (BENT-OVER, BENCH, CHEST-SUPPORTED, SEAL, CABLE, MACHINE, T-BAR, INVERTED, RING, RENEGADE)
    // -----------------------------------------------------------------------
    if (
      posture === 'bent_over_row' ||
      posture === 'single_arm_bench_row' ||
      posture === 'chest_supported_incline_row' ||
      posture === 'seal_row' ||
      posture === 'seated_cable_row' ||
      posture === 'standing_cable_row' ||
      posture === 'half_kneeling_row' ||
      posture === 'machine_row' ||
      posture === 'inverted_row' ||
      posture === 'ring_row' ||
      posture === 'renegade_row' ||
      posture === 't_bar_row'
    ) {
      if (posture === 'single_arm_bench_row') {
        eq.flatBench.visible = true;
        eq.dumbbellR.visible = true;
        const handR = new THREE.Vector3(-0.34, 0.34 + pR * 0.35 * rom, 0.24 - pR * 0.26 * rom);
        const pose = {
          pelvis: new THREE.Vector3(0.02, 0.94, -0.2),
          ribcage: new THREE.Vector3(0.02, 1.0, 0.24),
          head: new THREE.Vector3(0.02, 1.04, 0.44),
          torsoForward: new THREE.Vector3(0, -0.96, 0.28).normalize(),
          torsoRight: new THREE.Vector3(-1, 0, 0),
          handL: new THREE.Vector3(0.07, 0.5, 0.36),
          handR,
          footL: new THREE.Vector3(0.06, 0.62, -0.58),
          footR: new THREE.Vector3(-0.34, 0.002, -0.24),
          elbowPoleL: new THREE.Vector3(0.2, 0.3, -0.9).normalize(),
          elbowPoleR: new THREE.Vector3(-0.22, 0.56, -0.8).normalize(),
          kneePoleL: new THREE.Vector3(0, -0.95, 0.32).normalize(),
          kneePoleR: new THREE.Vector3(-0.2, 0.2, 1).normalize(),
          headForward: new THREE.Vector3(0, -0.82, 0.57).normalize(),
          handPostureL: 'flat' as const,
          handPostureR: 'grip' as const,
        };
        syncDumbbellToGrip(pose, 'R', eq.dumbbellR, V_Z);
        return { pose, phaseIndex, contraction01: pR, cycle01 };
      }

      if (posture === 'chest_supported_incline_row' || posture === 'seal_row') {
        const isSeal = posture === 'seal_row';
        if (isSeal) {
          eq.flatBench.visible = true;
          eq.setFlatBenchElevated(true);
        } else {
          eq.inclineBench.visible = true;
        }
        const pelvis = isSeal
          ? new THREE.Vector3(0, 0.85, -0.24)
          : new THREE.Vector3(0, 0.76, 0.18);
        const ribcage = isSeal ? new THREE.Vector3(0, 0.86, 0.2) : new THREE.Vector3(0, 1.04, 0.48);
        const head = isSeal ? new THREE.Vector3(0, 0.88, 0.4) : new THREE.Vector3(0, 1.18, 0.62);
        const baseY = isSeal ? 0.38 : 0.56;
        const wRow = Math.max(width, 0.36);
        const pose = {
          pelvis,
          ribcage,
          head,
          torsoForward: isSeal
            ? new THREE.Vector3(0, -1, 0)
            : new THREE.Vector3(0, -0.74, 0.67).normalize(),
          torsoRight: new THREE.Vector3(-1, 0, 0),
          handL: new THREE.Vector3(
            wRow,
            baseY + pL * 0.28 * rom,
            isSeal ? 0.22 - pL * 0.08 : 0.46 - pL * 0.08,
          ),
          handR: new THREE.Vector3(
            -wRow,
            baseY + pR * 0.28 * rom,
            isSeal ? 0.22 - pR * 0.08 : 0.46 - pR * 0.08,
          ),
          footL: new THREE.Vector3(0.44, isSeal ? 0.72 : 0.002, isSeal ? -1.0 : -0.32),
          footR: new THREE.Vector3(-0.44, isSeal ? 0.72 : 0.002, isSeal ? -1.0 : -0.32),
          elbowPoleL: new THREE.Vector3(0.35, 0.68, -0.64).normalize(),
          elbowPoleR: new THREE.Vector3(-0.35, 0.68, -0.64).normalize(),
          kneePoleL: new THREE.Vector3(0.45, -0.4, 0.8).normalize(),
          kneePoleR: new THREE.Vector3(-0.45, -0.4, 0.8).normalize(),
        };
        mountHeldEquipment(eq, pose, equip, { grip, activeSide });
        return { pose, phaseIndex, contraction01: pAvg, cycle01 };
      }

      if (posture === 'inverted_row' || posture === 'ring_row') {
        const isRings = posture === 'ring_row';
        if (!isRings) {
          const sm = eq.use('smithRack');
          sm.bar.position.set(0, 1.02, 0);
        }
        const lift = pAvg * 0.34 * rom;
        const ang = 0.36 + lift * 0.72;
        const footZ = 0.78;
        const sinA = Math.sin(ang);
        const cosA = Math.cos(ang);
        const pelvis = new THREE.Vector3(0, 0.12 + sinA * 0.78, footZ - cosA * 0.78);
        const ribcage = new THREE.Vector3(0, 0.12 + sinA * 1.22, footZ - cosA * 1.22);
        const head = new THREE.Vector3(0, 0.12 + sinA * 1.42, footZ - cosA * 1.42);
        const pose = {
          pelvis,
          ribcage,
          head,
          torsoForward: new THREE.Vector3(0, cosA, sinA).normalize(),
          torsoRight: new THREE.Vector3(-1, 0, 0),
          handL: new THREE.Vector3(width, 1.02, 0),
          handR: new THREE.Vector3(-width, 1.02, 0),
          footL: new THREE.Vector3(0.14, 0.03, footZ),
          footR: new THREE.Vector3(-0.14, 0.03, footZ),
          elbowPoleL: new THREE.Vector3(0.45, -0.65, -0.6).normalize(),
          elbowPoleR: new THREE.Vector3(-0.45, -0.65, -0.6).normalize(),
          kneePoleL: new THREE.Vector3(0.05, 0.9, 0.42).normalize(),
          kneePoleR: new THREE.Vector3(-0.05, 0.9, 0.42).normalize(),
        };
        if (isRings) positionRingsAt(eq.use('gymRings'), pose.handL, pose.handR);
        return { pose, phaseIndex, contraction01: pAvg, cycle01 };
      }

      if (posture === 'renegade_row') {
        eq.floorMat.visible = true;
        eq.dumbbellL.visible = true;
        eq.dumbbellR.visible = true;
        const alt = evalSideWaves(cycle01, depth, 'alternating');
        const handL = new THREE.Vector3(0.24, 0.08 + alt.l * 0.32 * rom, 0.42 - alt.l * 0.14);
        const handR = new THREE.Vector3(-0.24, 0.08 + alt.r * 0.32 * rom, 0.42 - alt.r * 0.14);
        const pose = makeStraightPlankPose({
          ang: 0.28,
          surfaceY: 0.024,
          footZ: -0.82,
          stanceHalf: 0.24,
          handL,
          handR,
          handPosture: 'grip',
        });
        mountHeldEquipment(eq, pose, 'dumbbells', { grip: 'neutral' });
        return { pose, phaseIndex, contraction01: alt.active, cycle01 };
      }

      if (posture === 'machine_row') {
        const mach = eq.use('seatedMachine');
        mach.backPad.visible = false;
        mach.chestPad.visible = true;
        const pose = makeSeatedBase(0.6, 0.02, 0.04, 0.54, 0.22);
        pose.footL.y = 0.042;
        pose.footR.y = 0.042;
        pose.handL.set(0.24 + pL * 0.06, 0.98 + pullHeightBias, 0.48 - pL * 0.34 * rom);
        pose.handR.set(-0.24 - pR * 0.06, 0.98 + pullHeightBias, 0.48 - pR * 0.34 * rom);
        pose.elbowPoleL.set(0.42, -0.22, -0.88).normalize();
        pose.elbowPoleR.set(-0.42, -0.22, -0.88).normalize();
        clampPoseArms(pose);
        positionSeatedMachineArms(mach, pose.handL, pose.handR, 'row');
        return { pose, phaseIndex, contraction01: pAvg, cycle01 };
      }

      if (
        posture === 'seated_cable_row' ||
        posture === 'standing_cable_row' ||
        posture === 'half_kneeling_row'
      ) {
        let pose;
        if (posture === 'seated_cable_row') {
          eq.flatBench.visible = true;
          eq.cableFootPlate.visible = true;
          const lean = 0.18 - pAvg * 0.24;
          pose = makeSeatedBase(0.54, -0.14, lean, 0.52, 0.2);
          pose.footL.y = 0.26;
          pose.footR.y = 0.26;
        } else if (posture === 'half_kneeling_row') {
          eq.floorMat.visible = true;
          pose = makeHalfKneelingBase(0.06 - pAvg * 0.08);
        } else {
          pose = makeStandingBase(0.86, 0.1 - pAvg * 0.1, 0.19);
          pose.footR.z = -0.16;
        }
        const baseY = pose.ribcage.y - 0.14 + pullHeightBias;
        const zStart = pose.ribcage.z + 0.52;
        const stroke = 0.38 * rom;
        if (rotational) {
          const tw = (pAvg - 0.5) * 0.5;
          pose.torsoForward.set(Math.sin(tw), 0, Math.cos(tw)).normalize();
          pose.torsoRight.set(-Math.cos(tw), 0, Math.sin(tw)).normalize();
        }
        pose.handL.set(width * 0.55 + pL * 0.08, baseY, zStart - pL * stroke);
        pose.handR.set(-width * 0.55 - pR * 0.08, baseY, zStart - pR * stroke);
        pose.elbowPoleL.set(0.38, -0.22, -0.9).normalize();
        pose.elbowPoleR.set(-0.38, -0.22, -0.9).normalize();
        mountHeldEquipment(eq, pose, equip === 'none' ? 'cable_v' : equip, {
          grip,
          activeSide,
          pulleyY: baseY,
          pulleyZ: 0.98,
          stackLift: pAvg,
        });
        return { pose, phaseIndex, contraction01: pAvg, cycle01 };
      }

      // Bent-over row & T-bar row
      const pose = makeStandingBase(0.83, torsoLean, 0.19);
      pose.pelvis.z = -0.14;
      pose.ribcage.set(0, 0.83 + 0.44 * Math.cos(torsoLean), -0.14 + 0.44 * Math.sin(torsoLean));
      pose.head.set(0, 0.83 + 0.64 * Math.cos(torsoLean), -0.14 + 0.64 * Math.sin(torsoLean));
      pose.torsoForward.set(0, -Math.sin(torsoLean), Math.cos(torsoLean)).normalize();
      pose.headForward = new THREE.Vector3(0, -0.56, 0.83).normalize();

      const lowY = Math.max(0.46, pose.ribcage.y - 0.5);
      const strokeY = 0.32 * rom;
      const rowZ = equip === 'trap_bar' ? 0.34 - pL * 0.04 : 0.27 - pL * 0.06;
      const rowZR = equip === 'trap_bar' ? 0.34 - pR * 0.04 : 0.27 - pR * 0.06;
      pose.handL.set(width, lowY + pL * strokeY + pullHeightBias * 0.4, rowZ);
      pose.handR.set(-width, lowY + pR * strokeY + pullHeightBias * 0.4, rowZR);
      pose.elbowPoleL.set(0.32, 0.65, -0.68).normalize();
      pose.elbowPoleR.set(-0.32, 0.65, -0.68).normalize();

      if (posture === 't_bar_row') {
        const lm = eq.use('landmine');
        lm.tBarHandle.visible = true;
        lm.root.position.set(0, 0, 2.38);
        const target = new THREE.Vector3(0, lowY + pAvg * strokeY * 0.72 + 0.02, 0.38);
        positionLandmineTo(lm, target.sub(lm.root.position));
      } else {
        mountHeldEquipment(eq, pose, equip, { grip, activeSide });
      }
      return { pose, phaseIndex, contraction01: pAvg, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 4. FACE PULL, UPRIGHT ROW, SHRUGS
    // -----------------------------------------------------------------------
    if (posture === 'face_pull' || posture === 'upright_row' || posture === 'shrug') {
      const pose = makeStandingBase(0.87, posture === 'face_pull' ? -0.05 : 0.04, 0.17);
      if (posture === 'face_pull') {
        pose.footR.z = -0.16;
        pose.handL.set(0.12 + pL * 0.24, 1.36 + pL * 0.1, 0.52 - pL * 0.36 * rom);
        pose.handR.set(-0.12 - pR * 0.24, 1.36 + pR * 0.1, 0.52 - pR * 0.36 * rom);
        pose.elbowPoleL.set(0.85, 0.15, -0.5).normalize();
        pose.elbowPoleR.set(-0.85, 0.15, -0.5).normalize();
      } else if (posture === 'upright_row') {
        pose.handL.set(width * 0.72, 0.84 + pL * 0.4 * rom, 0.23);
        pose.handR.set(-width * 0.72, 0.84 + pR * 0.4 * rom, 0.23);
        pose.elbowPoleL.set(0.82, 0.45, -0.35).normalize();
        pose.elbowPoleR.set(-0.82, 0.45, -0.35).normalize();
      } else {
        const wShrug = Math.max(width, 0.34);
        pose.shoulderLiftL = pL * 0.062 * rom;
        pose.shoulderLiftR = pR * 0.062 * rom;
        pose.handL.set(wShrug, 0.78 + pL * 0.075 * rom, 0.16);
        pose.handR.set(-wShrug, 0.78 + pR * 0.075 * rom, 0.16);
      }
      mountHeldEquipment(eq, pose, equip, {
        grip,
        activeSide,
        pulleyY: posture === 'face_pull' ? 1.46 : 0.34,
        pulleyZ: 0.98,
        stackLift: pAvg,
      });
      return { pose, phaseIndex, contraction01: pAvg, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 5. BACK EXTENSION, PRONE SUPERMAN & REVERSE HYPEREXTENSION
    // -----------------------------------------------------------------------
    if (posture === 'back_extension') {
      eq.use('romanChair');
      const ext = pAvg * rom;
      const lean = 1.45 - ext * 0.88;
      const pelvis = new THREE.Vector3(0, 0.9, -0.04);
      const ribcage = new THREE.Vector3(
        0,
        0.9 + 0.44 * Math.cos(lean),
        -0.04 + 0.44 * Math.sin(lean),
      );
      const head = new THREE.Vector3(0, 0.9 + 0.64 * Math.cos(lean), -0.04 + 0.64 * Math.sin(lean));
      const pose = {
        pelvis,
        ribcage,
        head,
        torsoForward: new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean)).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: ribcage.clone().add(new THREE.Vector3(0.16, -0.1, 0.2)),
        handR: ribcage.clone().add(new THREE.Vector3(-0.16, -0.1, 0.2)),
        footL: new THREE.Vector3(0.14, 0.42, -0.58),
        footR: new THREE.Vector3(-0.14, 0.42, -0.58),
        elbowPoleL: new THREE.Vector3(0.65, -0.3, -0.68).normalize(),
        elbowPoleR: new THREE.Vector3(-0.65, -0.3, -0.68).normalize(),
        kneePoleL: new THREE.Vector3(0, -0.6, 0.8).normalize(),
        kneePoleR: new THREE.Vector3(0, -0.6, 0.8).normalize(),
      };
      if (equip !== 'none') mountHeldEquipment(eq, pose, equip, { grip });
      return { pose, phaseIndex, contraction01: ext, cycle01 };
    }

    if (posture === 'reverse_hyper') {
      const box = eq.use('plyoBox');
      box.root.position.set(0, 0, 0.28);
      const lift = pAvg * 0.48 * rom;
      const pose = {
        pelvis: new THREE.Vector3(0, 0.62, -0.14),
        ribcage: new THREE.Vector3(0, 0.64, 0.28),
        head: new THREE.Vector3(0, 0.66, 0.48),
        torsoForward: new THREE.Vector3(0, -1, 0),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        handL: new THREE.Vector3(0.36, 0.44, 0.44),
        handR: new THREE.Vector3(-0.36, 0.44, 0.44),
        footL: new THREE.Vector3(0.14, 0.24 + lift, -0.66 - lift * 0.35),
        footR: new THREE.Vector3(-0.14, 0.24 + lift, -0.66 - lift * 0.35),
        elbowPoleL: new THREE.Vector3(0.75, -0.25, -0.6).normalize(),
        elbowPoleR: new THREE.Vector3(-0.75, -0.25, -0.6).normalize(),
        kneePoleL: new THREE.Vector3(0, -1, 0.1).normalize(),
        kneePoleR: new THREE.Vector3(0, -1, 0.1).normalize(),
      };
      return { pose, phaseIndex, contraction01: pAvg, cycle01 };
    }

    // Prone superman / swimmers
    eq.floorMat.visible = true;
    const lift = pAvg * 0.22 * rom;
    const pose = {
      pelvis: new THREE.Vector3(0, 0.22, -0.04),
      ribcage: new THREE.Vector3(0, 0.24 + lift * 0.72, 0.38),
      head: new THREE.Vector3(0, 0.28 + lift * 0.95, 0.58),
      torsoForward: new THREE.Vector3(0, -0.94, 0.34).normalize(),
      torsoRight: new THREE.Vector3(-1, 0, 0),
      handL: new THREE.Vector3(0.26, 0.24 + lift * 1.15, 0.82),
      handR: new THREE.Vector3(-0.26, 0.24 + lift * 1.15, 0.82),
      footL: new THREE.Vector3(0.14, 0.22 + lift * 0.85, -0.84),
      footR: new THREE.Vector3(-0.14, 0.22 + lift * 0.85, -0.84),
      elbowPoleL: new THREE.Vector3(0.6, 0.3, -0.7).normalize(),
      elbowPoleR: new THREE.Vector3(-0.6, 0.3, -0.7).normalize(),
      kneePoleL: new THREE.Vector3(0, 1, 0).normalize(),
      kneePoleR: new THREE.Vector3(0, 1, 0).normalize(),
    };
    if (equip === 'dowel') {
      positionBarBetween(eq.use('mobilityDowel').root, pose.handR, pose.handL);
    }
    return { pose, phaseIndex, contraction01: pAvg, cycle01 };
  };
}
