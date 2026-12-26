import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { positionRingsAt, syncDumbbellToGrip } from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  ahead,
  arm,
  ARM,
  bandFromTower,
  behind,
  BENCH_TOP,
  BOX_TOP,
  breath,
  cableToHand,
  clamp,
  forearmOn,
  frame,
  handTo,
  leg,
  LEG,
  lerp,
  MAT,
  mix,
  palm,
  placeTower,
  plant,
  reach,
  shoulderOf,
  straightLeg,
  TORSO,
  trunk,
  vec,
  type CoreMove,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';

/**
 * Side planks. The figure lies on its right side with the head toward +Z and the chest toward +X,
 * so the right arm and leg are the bottom ones.
 */
export type SidePlankMove =
  | 'high_hand'
  | 'star'
  | 'hip_lifts'
  | 'thread_needle'
  | 'reach_under'
  | 'clam'
  | 'elbow_knee'
  | 'band_row'
  | 'cable_row'
  | 'plate'
  | 'kneeling'
  | 'rings'
  | 'ball'
  | 'dumbbell_raise'
  | 'feet_on_box'
  // Copenhagen: the top leg rests on a bench
  | 'copenhagen_hold'
  | 'copenhagen_short_bent'
  | 'copenhagen_short'
  | 'copenhagen_long'
  | 'copenhagen_lift'
  | 'copenhagen_dip'
  | 'copenhagen_knee_drive';

export const HALF_SHOE = 0.045;
export const HALF_HIP = 0.098;
export const ELBOW_Y = MAT + 0.046;
export const PALM_Y = MAT + 0.006;
const UP = vec(0, 1, 0);
export const FRONT = vec(1, 0, 0);
export const KNEE_Y = MAT + 0.062;

/**
 * Body on its side between its feet (or knees) and the bottom arm. `hips` drops (-) or lifts (+)
 * the hips off the straight line; the elbow stays on its spot, so the shoulder tips over it.
 */
export function sideBody(o: {
  anchorY: number;
  anchorZ: number;
  length?: number;
  supportY: number;
  reach: number;
  hips?: number;
  twist?: number;
}): { pose: RigPose; supportZ: number } {
  const length = o.length ?? LEG;
  const solve = (hips: number, supportZ?: number) => {
    let centre = o.supportY + o.reach + 0.18;
    let pose: RigPose | undefined;
    for (let i = 0; i < 6; i++) {
      const straight = Math.asin(clamp((centre - o.anchorY) / (length + TORSO), -1, 1));
      const pelvis = vec(0, o.anchorY, o.anchorZ).addScaledVector(ahead(straight + hips), length);
      const pitch = Math.asin(clamp((centre - pelvis.y) / TORSO, -1, 1));
      const make = (twist?: number) =>
        trunk(pelvis, ahead(lerp(pitch, straight + hips, 0.25)), {
          upper: ahead(pitch),
          neck: ahead(pitch * 0.8),
          right: vec(0, -1, 0),
          twist,
        });
      const shoulder = shoulderOf(make(), 'R');
      const lean = supportZ === undefined ? 0 : clamp(shoulder.z - supportZ, -0.2, 0.2);
      centre += o.supportY + Math.sqrt(o.reach * o.reach - lean * lean) - shoulder.y;
      pose = make(o.twist);
    }
    return pose!;
  };
  const supportZ = shoulderOf(solve(0), 'R').z;
  return { pose: solve(o.hips ?? 0, supportZ), supportZ };
}

/** Straight leg whose ankle ends up at a spot. */
export function legTo(pose: RigPose, side: 'L' | 'R', x: number, y: number, z: number) {
  const hip = pose.pelvis
    .clone()
    .addScaledVector(pose.pelvisRight!, side === 'R' ? HALF_HIP : -HALF_HIP);
  straightLeg(pose, side, vec(x, y, z).sub(hip), FRONT);
}

/** Free top arm pointing at the ceiling. */
const toCeiling = (pose: RigPose) => {
  reach(pose, 'L', UP);
  pose.elbowPoleL.set(0, 0, -1);
};

const handOnHip = (pose: RigPose) =>
  handTo(
    pose,
    'L',
    pose.pelvis.clone().add(vec(0.05, 0.155, 0.05)),
    vec(-0.35, 0.9, 0.1),
    'neutral',
  );

/** The top arm sweeps down past the chest and through the gap under the ribs. */
function threadArm(pose: RigPose, t: number) {
  const stops = [
    vec(0, 1, 0),
    vec(0.9, 0.45, -0.05),
    vec(0.66, -0.76, -0.08),
    vec(-0.62, -0.76, -0.17),
  ];
  const at = clamp(t, 0, 1) * 3;
  const i = Math.min(2, Math.floor(at));
  reach(pose, 'L', mix(stops[i], stops[i + 1], at - i), ARM - Math.sin(t * Math.PI) * 0.06);
  pose.elbowPoleL.set(0, 0, -1);
}

/** Row from a reach in front of the chest to the hand beside the ribs. */
function row(pose: RigPose, t: number) {
  const upper = mix(vec(0.96, -0.05, -0.2), vec(-0.5, 0.35, -0.8), t);
  const fore = mix(vec(0.98, -0.12, 0), vec(0.96, -0.22, 0.05), t);
  arm(pose, 'L', upper, fore, 'grip');
  pose.handGripAxisL = vec(0, 0, -1);
}

function benchUnder(eq: EquipmentSet, z: number) {
  eq.flatBench.visible = true;
  eq.flatBench.rotation.y = Math.PI / 2;
  eq.flatBench.position.set(0, 0, z);
}

export const sidePlankMove =
  (move: SidePlankMove): CoreMove =>
  (ctx) => {
    const { cycle01, depth, eq } = ctx;
    eq.floorMat.visible = true;
    const still = breath(cycle01) * 0.8;
    const out = (pose: RigPose, effort = 0.82) => frame(ctx, pose, effort);
    const effort = 0.55 + 0.45 * depth;

    // ---------------------------------------------------------------------
    // Copenhagen planks
    // ---------------------------------------------------------------------
    if (move.startsWith('copenhagen')) {
      const short = move === 'copenhagen_short' || move === 'copenhagen_short_bent';
      const drop = move === 'copenhagen_lift' ? 0.3 : move === 'copenhagen_dip' ? 0.2 : 0;
      const ankleZ = -0.76;
      const topY = BENCH_TOP + (short ? 0.056 : HALF_SHOE);
      const { pose, supportZ } = sideBody({
        anchorY: topY - (short ? 0.075 : 0.06),
        anchorZ: short ? -0.52 : ankleZ,
        length: short ? 0.42 : LEG,
        supportY: ELBOW_Y,
        reach: 0.274,
        hips: still - drop * depth,
      });
      forearmOn(pose, 'R', vec(shoulderOf(pose, 'R').x, ELBOW_Y, supportZ), FRONT);
      if (move === 'copenhagen_hold' || move === 'copenhagen_short_bent') handOnHip(pose);
      else toCeiling(pose);

      if (short) {
        benchUnder(eq, -0.55);
        const shin = vec(-1, 0, -0.12);
        leg(pose, 'L', vec(0, -0.09, -1), shin, vec(0, 0, -1));
        if (move === 'copenhagen_short_bent')
          leg(pose, 'R', vec(0.3, -0.35, -1), shin, vec(0, 0, -1));
        else straightLeg(pose, 'R', behind(-0.28), FRONT);
        return out(pose);
      }

      benchUnder(eq, ankleZ);
      legTo(pose, 'L', 0, topY, ankleZ);
      if (move === 'copenhagen_knee_drive') {
        const start = behind(-0.13);
        const thigh = mix(start, vec(0.95, 0, 0.75), depth);
        leg(pose, 'R', thigh, mix(start, vec(-0.3, -0.05, -1), depth), FRONT);
        if (depth < 0.08) pose.kneePoleR.copy(FRONT);
        return out(pose, effort);
      }
      const hover = 0.27;
      const onFloor = MAT + HALF_SHOE + 0.004;
      const y =
        move === 'copenhagen_lift'
          ? lerp(hover, onFloor, depth)
          : hover - (move === 'copenhagen_dip' ? depth * 0.05 : 0);
      legTo(pose, 'R', 0, y, ankleZ + 0.02);
      return out(pose, drop > 0 ? 1 - 0.4 * depth : 0.85);
    }

    // ---------------------------------------------------------------------
    // On the knees
    // ---------------------------------------------------------------------
    if (move === 'kneeling' || move === 'clam') {
      const lift = move === 'clam' ? depth : 1;
      const { pose, supportZ } = sideBody({
        anchorY: KNEE_Y + 0.05,
        anchorZ: -0.42,
        length: 0.42,
        supportY: ELBOW_Y,
        reach: 0.274,
        hips: still + (move === 'clam' ? lerp(-0.34, 0.03, lift) : 0),
      });
      forearmOn(pose, 'R', vec(shoulderOf(pose, 'R').x, ELBOW_Y, supportZ), FRONT);
      const shin = vec(-1, 0, -0.1);
      const hip = pose.pelvis.clone().addScaledVector(pose.pelvisRight!, HALF_HIP);
      const thigh = vec(0, KNEE_Y, -0.42).sub(hip);
      leg(pose, 'R', thigh, shin, vec(0, 0, -1));
      leg(pose, 'L', thigh, shin, vec(0, 0, -1));
      handOnHip(pose);
      if (move === 'kneeling') return out(pose, 0.7);
      // Heels stay together while the top knee swings open.
      const foot = pose.footL.clone();
      foot.y = MAT + 0.15;
      const knee = mix(vec(0.2, 0.05, -1), vec(0.55, 0.75, -0.9), lift);
      plant(pose, 'L', foot, knee, vec(0, 0, -1));
      return out(pose, effort);
    }

    // ---------------------------------------------------------------------
    // Full side planks
    // ---------------------------------------------------------------------
    const straightArm = move === 'high_hand' || move === 'reach_under' || move === 'star';
    const surface = move === 'feet_on_box' ? BOX_TOP : move === 'rings' ? 0.31 : MAT;
    const bottomY = surface + HALF_SHOE;
    const ankleZ = move === 'ball' ? -0.72 : -0.76;
    const supportY = move === 'ball' ? 0.672 : straightArm ? PALM_Y : ELBOW_Y;
    const threading = move === 'thread_needle' || move === 'reach_under';
    const staggered = move === 'ball' || move === 'rings';
    const { pose, supportZ } = sideBody({
      anchorY: bottomY + (staggered ? 0.01 : HALF_SHOE),
      anchorZ: ankleZ,
      supportY,
      reach: straightArm ? ARM : 0.274,
      hips: still + (move === 'hip_lifts' ? lerp(0.06, -0.2, depth) : threading ? 0.05 * depth : 0),
      twist: threading ? -0.85 * depth : 0,
    });
    const shoulderX = shoulderOf(pose, 'R').x;
    if (straightArm) palm(pose, 'R', vec(shoulderX, PALM_Y, supportZ), vec(-0.2, 0, -1), FRONT);
    else forearmOn(pose, 'R', vec(shoulderX, supportY, supportZ), FRONT);
    if (move === 'feet_on_box') eq.use('plyoBox').root.position.set(0, 0, ankleZ - 0.1);
    legTo(pose, 'R', staggered ? -0.07 : 0, bottomY, ankleZ);
    legTo(pose, 'L', staggered ? 0.13 : 0, staggered ? bottomY : bottomY + 0.092, ankleZ);

    switch (move) {
      case 'star':
        toCeiling(pose);
        straightLeg(pose, 'L', behind(0.32), FRONT);
        return out(pose, 0.9);
      case 'thread_needle':
      case 'reach_under':
        threadArm(pose, depth);
        pose.headForward = mix(vec(1, 0.1, 0), vec(0.4, -1, -0.2), depth).normalize();
        return out(pose, effort);
      case 'elbow_knee': {
        const start = behind(-0.28);
        const thigh = mix(start, vec(0.55, 0.5, 0.67), depth);
        leg(pose, 'L', thigh, mix(start, vec(-0.25, -0.1, -1), depth), FRONT);
        if (depth < 0.08) pose.kneePoleL.copy(FRONT);
        arm(
          pose,
          'L',
          mix(vec(0.05, 0.35, 1), vec(0.75, 0.1, -0.66), depth),
          mix(vec(0.05, 0.3, 1), vec(-0.45, 0.1, 0.9), depth),
          'neutral',
        );
        return out(pose, effort);
      }
      case 'band_row':
      case 'cable_row':
        placeTower(eq, 'left', vec(0.1, 0, supportZ), depth);
        row(pose, depth);
        if (move === 'cable_row') cableToHand(eq, 0.42, pose.handL);
        else bandFromTower(eq, 0.42, pose.handL);
        return out(pose, effort);
      case 'plate': {
        const plate = eq.use('weightPlate').root;
        const up = pose.pelvisRight!.clone().negate();
        plate.position
          .copy(pose.pelvis)
          .addScaledVector(up, 0.17)
          .add(vec(0, 0, 0.01));
        plate.quaternion.setFromUnitVectors(vec(0, 0, 1), up);
        const grip = plate.position.clone().add(vec(0.06, 0.055, 0.1));
        handTo(pose, 'L', grip, vec(-0.5, 0.8, 0.2), 'flat');
        pose.handPalmNormalL = up.clone();
        pose.handForwardL = vec(0.2, 0, -1);
        return out(pose, 0.88);
      }
      case 'rings': {
        const rings = eq.use('gymRings');
        rings.root.position.set(0, 0, ankleZ + 0.05);
        const at = (side: 'L' | 'R') =>
          pose[`foot${side}`].clone().add(vec(0.05, -0.05, -ankleZ - 0.02));
        positionRingsAt(rings, at('L'), at('R'));
        toCeiling(pose);
        return out(pose, 0.88);
      }
      case 'ball':
        eq.use('swissBall').root.position.set(0.1, 0.32, supportZ + 0.02);
        handOnHip(pose);
        return out(pose, 0.86);
      case 'dumbbell_raise':
        reach(pose, 'L', behind(lerp(-0.12, Math.PI / 2, depth)).add(vec(0.06, 0, 0)));
        pose.elbowPoleL.set(-0.6, 0.6, 0);
        pose.handPostureL = 'grip';
        eq.dumbbellL.visible = true;
        syncDumbbellToGrip(pose, 'L', eq.dumbbellL, FRONT);
        return out(pose, effort);
      case 'hip_lifts':
        handOnHip(pose);
        return out(pose, 1 - 0.45 * depth);
      default:
        toCeiling(pose);
        return out(pose);
    }
  };
