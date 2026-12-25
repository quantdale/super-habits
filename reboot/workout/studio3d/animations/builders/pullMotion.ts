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
  clampPoseArms,
  evalSideWaves,
  makeHalfKneelingBase,
  makeStraightPlankPose,
  makeTallKneelingBase,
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

export type PullMotionSpec = {
  posture: PullPosture;
  equip: HeldEquipKind;
  sideMode?: SideMode;
  grip?: 'pronated' | 'supinated' | 'neutral';
  width?: number;
  rom?: number;
  torsoLean?: number;
  archerShift?: number;
  isHold?: boolean;
  scapularOnly?: boolean;
  /** Pull height bias (e.g. +0.12 for high row/face pull, -0.08 for low lat-pocket row) */
  pullHeightBias?: number;
  /** Tuck / straddle / full body posture for levers & L-sit pull-ups */
  legMode?: 'straight' | 'tuck' | 'l_sit' | 'single_leg';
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
    grip = 'pronated',
    width = 0.3,
    rom = 1,
    torsoLean = 0.84,
    archerShift = 0,
    isHold = false,
    scapularOnly = false,
    pullHeightBias = 0,
    legMode = 'straight',
    rotational = false,
  } = spec;

  return ({ depth, phaseIndex, cycle01, eq }) => {
    const wave = evalSideWaves(cycle01, isHold ? 0.5 : depth, sideMode);
    const pL = isHold ? 0.5 + Math.sin(cycle01 * Math.PI * 2) * 0.04 : wave.l;
    const pR = isHold ? 0.5 + Math.sin(cycle01 * Math.PI * 2) * 0.04 : wave.r;
    const pAvg = (pL + pR) * 0.5;
    const activeSide = sideMode === 'left' ? 'L' : sideMode === 'right' ? 'R' : 'both';

    // -----------------------------------------------------------------------
    // 1. OVERHEAD BAR / RINGS VERTICAL PULLS, HANGS, LEVERS & MUSCLE-UP
    // -----------------------------------------------------------------------
    if (
      posture === 'pull_up' ||
      posture === 'dead_hang' ||
      posture === 'front_lever' ||
      posture === 'back_lever' ||
      posture === 'muscle_up'
    ) {
      const isRings = equip === 'rings';
      if (!isRings) eq.pullupRig.visible = true;

      if (posture === 'front_lever' || posture === 'back_lever') {
        const isBack = posture === 'back_lever';
        const breathe = Math.sin(cycle01 * Math.PI * 2) * 0.02;
        const ribY = 1.66 + breathe;
        const legReach = legMode === 'tuck' ? 0.36 : legMode === 'single_leg' ? 0.62 : 0.82;
        const dirZ = isBack ? -1 : 1;
        const pose = {
          pelvis: new THREE.Vector3(0, ribY - 0.04, dirZ * 0.44),
          ribcage: new THREE.Vector3(0, ribY, 0),
          head: new THREE.Vector3(0, ribY + 0.02, -dirZ * 0.2),
          torsoForward: new THREE.Vector3(0, isBack ? -1 : 1, 0),
          torsoRight: new THREE.Vector3(-1, 0, 0),
          handL: new THREE.Vector3(width, 2.22, 0),
          handR: new THREE.Vector3(-width, 2.22, 0),
          footL: new THREE.Vector3(
            0.12,
            ribY - (legMode === 'tuck' ? 0.26 : 0.06),
            dirZ * (0.44 + legReach),
          ),
          footR: new THREE.Vector3(
            -0.12,
            ribY - (legMode === 'tuck' ? 0.26 : 0.06),
            dirZ * (0.44 + (legMode === 'single_leg' ? 0.36 : legReach)),
          ),
          elbowPoleL: new THREE.Vector3(0.4, 0, -0.9).normalize(),
          elbowPoleR: new THREE.Vector3(-0.4, 0, -0.9).normalize(),
          kneePoleL: new THREE.Vector3(0.05, isBack ? -1 : 1, 0).normalize(),
          kneePoleR: new THREE.Vector3(-0.05, isBack ? -1 : 1, 0).normalize(),
        };
        if (isRings) positionRingsAt(eq.use('gymRings'), pose.handL, pose.handR);
        return { pose, phaseIndex, contraction01: 0.85, cycle01 };
      }

      const lift =
        posture === 'dead_hang'
          ? scapularOnly
            ? pAvg * 0.08
            : Math.sin(cycle01 * Math.PI * 2) * 0.012
          : posture === 'muscle_up'
            ? pAvg * 0.72 * rom
            : scapularOnly
              ? pAvg * 0.09
              : pAvg * 0.46 * rom;

      const shiftX = archerShift * Math.sin(cycle01 * Math.PI * 2);
      const ribY = 1.66 + lift;
      const pelY = ribY - 0.44;
      const bodyZ = -0.24;
      const footY =
        legMode === 'l_sit' ? pelY + 0.02 : legMode === 'tuck' ? pelY - 0.34 : pelY - 0.76;
      const footZ = legMode === 'l_sit' ? 0.65 : legMode === 'tuck' ? 0.18 : -0.26;
      const pose = {
        pelvis: new THREE.Vector3(shiftX * 0.65, pelY, bodyZ),
        ribcage: new THREE.Vector3(shiftX, ribY, bodyZ),
        head: new THREE.Vector3(shiftX, ribY + 0.2, bodyZ),
        torsoForward: new THREE.Vector3(0, 0.08, 0.99).normalize(),
        torsoRight: new THREE.Vector3(-1, 0, 0),
        shoulderLiftL: 0.04 * (1 - pAvg) - 0.015 * pAvg,
        shoulderLiftR: 0.04 * (1 - pAvg) - 0.015 * pAvg,
        handL: new THREE.Vector3(width, 2.22, 0),
        handR: new THREE.Vector3(-width, 2.22, 0),
        footL: new THREE.Vector3(shiftX * 0.4 + 0.11, Math.max(0.18, footY), footZ),
        footR: new THREE.Vector3(shiftX * 0.4 - 0.11, Math.max(0.18, footY), footZ),
        elbowPoleL: new THREE.Vector3(0.65, -0.45, -0.6).normalize(),
        elbowPoleR: new THREE.Vector3(-0.65, -0.45, -0.6).normalize(),
        kneePoleL: new THREE.Vector3(0.06, legMode === 'l_sit' ? 0.9 : 0.2, 0.95).normalize(),
        kneePoleR: new THREE.Vector3(-0.06, legMode === 'l_sit' ? 0.9 : 0.2, 0.95).normalize(),
      };
      if (isRings) positionRingsAt(eq.use('gymRings'), pose.handL, pose.handR);
      return { pose, phaseIndex, contraction01: pAvg, cycle01 };
    }

    // -----------------------------------------------------------------------
    // 2. LAT PULLDOWN / KNEELING PULLDOWN / STRAIGHT-ARM PULLDOWN
    // -----------------------------------------------------------------------
    if (
      posture === 'lat_pulldown' ||
      posture === 'kneeling_pulldown' ||
      posture === 'straight_arm_pulldown'
    ) {
      let pose;
      if (posture === 'straight_arm_pulldown') {
        pose = makeStandingBase(0.86, 0.36, 0.17);
        const arcL = 0.2 + pL * 1.12 * rom;
        const arcR = 0.2 + pR * 1.12 * rom;
        pose.handL.set(width * 0.7, 1.56 - Math.sin(arcL) * 0.62, 0.44 - Math.sin(arcL) * 0.28);
        pose.handR.set(-width * 0.7, 1.56 - Math.sin(arcR) * 0.62, 0.44 - Math.sin(arcR) * 0.28);
        pose.elbowPoleL.set(0.3, -0.7, -0.65).normalize();
        pose.elbowPoleR.set(-0.3, -0.7, -0.65).normalize();
      } else if (posture === 'kneeling_pulldown') {
        eq.floorMat.visible = true;
        pose = makeTallKneelingBase(-0.06 - pAvg * 0.1);
        pose.handL.set(width, 1.44 - pL * 0.46 * rom, 0.22 - pL * 0.08);
        pose.handR.set(-width, 1.44 - pR * 0.46 * rom, 0.22 - pR * 0.08);
        pose.elbowPoleL.set(0.7, -0.5, -0.45).normalize();
        pose.elbowPoleR.set(-0.7, -0.5, -0.45).normalize();
      } else {
        eq.flatBench.visible = true;
        eq.latThighPad.visible = true;
        const lean = -0.04 - pAvg * 0.14;
        pose = makeSeatedBase(0.5, 0.08, lean, 0.56, 0.26);
        pose.handL.set(Math.max(width, 0.28), 1.56 - pL * 0.4 * rom, 0.28 - pL * 0.04);
        pose.handR.set(-Math.max(width, 0.28), 1.56 - pR * 0.4 * rom, 0.28 - pR * 0.04);
        pose.elbowPoleL.set(0.75, -0.5, -0.35).normalize();
        pose.elbowPoleR.set(-0.75, -0.5, -0.35).normalize();
      }
      mountHeldEquipment(eq, pose, equip === 'none' ? 'cable_bar' : equip, {
        grip,
        activeSide,
        pulleyY: 2.06,
        pulleyZ: 0.76,
        stackLift: pAvg,
      });
      return { pose, phaseIndex, contraction01: pAvg, cycle01 };
    }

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
