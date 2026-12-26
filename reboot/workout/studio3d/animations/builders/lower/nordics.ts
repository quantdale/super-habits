import * as THREE from 'three';
import { keyframes, type ExerciseAnimContext } from '@/reboot/workout/studio3d/poseHelpers';
import { clampPoseArms } from '@/reboot/workout/studio3d/animations/builders/common';
import type { LowerSpec } from '@/reboot/workout/studio3d/animations/builders/lowerMotion';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  bandThrough,
  onChest,
  setFoot,
  setHand,
  setTrunk,
  signOf,
  trunkPose,
  v,
  type Phase,
} from '@/reboot/workout/studio3d/animations/builders/lower/shared';

const SIDES = ['L', 'R'] as const;
const { smoothstep } = THREE.MathUtils;
/** Where the knees rest, with the ankles under the roller behind them. */
const KNEE = { y: 0.135, z: -0.17 };

/** Kneeling with the heels locked: thighs tipped `thigh` radians forward, trunk `trunk`. */
function kneelAnchored(thigh: number, trunk: number): RigPose {
  const pose = trunkPose(0.5, 0, 0);
  setTrunk(pose, KNEE.y + 0.42 * Math.cos(thigh), KNEE.z + 0.42 * Math.sin(thigh), trunk);
  for (const side of SIDES) {
    const s = signOf(side);
    setFoot(pose, side, v(s * 0.13, 0.145, -0.56), v(0, -0.94, 0.34), v(0, -0.92, 0.39));
  }
  return pose;
}

const guardHands = (pose: RigPose, out = 0.17, forward = 0.23) => {
  for (const side of SIDES) {
    const s = signOf(side);
    setHand(pose, side, onChest(pose, s * out, -0.03, forward), v(s * 0.7, -0.7, -0.4));
    pose[`handPosture${side}`] = 'neutral';
  }
};

export function evalNordicCurl(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const t = ctx.cycle01;
  eq.floorMat.visible = true;
  const anchor = eq.use('nordicAnchor').root;
  if (spec.isHold) anchor.position.set(0, 0, -0.005);

  if (spec.handCatch) {
    // Five seconds down, catch on the hands, push back up to tall kneeling.
    const angle = keyframes(t, [
      [0, 0.06],
      [0.04, 0.06],
      [0.62, 1.4],
      [0.7, 1.42],
      [0.94, 0.06],
      [1, 0.06],
    ]);
    const pose = kneelAnchored(angle, angle);
    guardHands(pose);
    const down = smoothstep(angle, 0.95, 1.24);
    for (const side of SIDES) {
      const s = signOf(side);
      pose[`hand${side}`].lerp(v(s * 0.29, 0.034, 0.74), down);
      if (down < 0.6) continue;
      pose[`handPosture${side}`] = 'flat';
      pose[`handForward${side}`] = v(0, 0, 1);
      pose[`handPalmNormal${side}`] = v(0, 1, 0);
    }
    clampPoseArms(pose);
    const phaseIndex: Phase = t < 0.6 ? 0 : t < 0.7 ? 1 : t < 0.94 ? 2 : 3;
    return { pose, phaseIndex, contraction01: t < 0.7 ? angle / 1.42 : 0.2, cycle01: t };
  }

  const depth = spec.isHold ? 0.63 + 0.008 * Math.sin(t * Math.PI * 2) : ctx.depth;
  const angle = 0.07 + 1.13 * depth;
  const pose = kneelAnchored(angle, angle);
  guardHands(pose, 0.15, 0.27);
  if (spec.assisted) {
    // High anchor behind, band under the arms and across the front of the chest.
    eq.pullupRig.visible = true;
    eq.pullupRig.position.z = -1.05;
    const bar = (s: number) => v(s * 0.24, 2.2, -1.05);
    const chest = (s: number) => onChest(pose, s * 0.15, -0.11, 0.13);
    bandThrough(eq, [bar(1), chest(1), chest(-1), bar(-1)]);
  }
  const phaseIndex: Phase = spec.isHold ? (spec.holdPhase ?? 2) : ctx.phaseIndex;
  return { pose, phaseIndex, contraction01: depth, cycle01: t };
}

/** Trunk held flat over bent hips while the knees open and close. */
export function evalRazorCurl(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq, depth } = ctx;
  eq.floorMat.visible = true;
  eq.use('nordicAnchor');
  const pose = kneelAnchored(-0.34 + 1.16 * depth, 1.22 + 0.42 * depth);
  guardHands(pose, 0.13, 0.2);
  pose.headForward = v(0, -0.75, 0.66).normalize();
  return { pose, phaseIndex: ctx.phaseIndex, contraction01: depth, cycle01: ctx.cycle01 };
}

export function evalReverseNordic(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq, depth } = ctx;
  eq.floorMat.visible = true;
  const knee = { y: 0.08, z: 0.24 };
  const back = 0.86 * depth;
  const pose = trunkPose(0.5, 0, 0);
  setTrunk(pose, knee.y + 0.42 * Math.cos(back), knee.z - 0.42 * Math.sin(back), -back);
  pose.headForward = v(0, -0.05, 1).normalize();
  for (const side of SIDES) {
    const s = signOf(side);
    setFoot(pose, side, v(s * 0.14, 0.06, -0.18), v(0, -0.25, -0.97), v(s * 0.05, -0.2, 0.98));
  }
  if (spec.assisted) {
    // A post stands in front; one strand of band runs to each hand.
    eq.pullupRig.visible = true;
    eq.pullupRig.position.set(-0.66, 0, 1.2);
    const post = v(0, 1.0, 1.15);
    for (const side of SIDES) {
      const s = signOf(side);
      const shoulder = onChest(pose, s * 0.196, -0.022, 0);
      const pull = post.clone().sub(shoulder).setX(0).normalize();
      const at = shoulder.addScaledVector(pull, 0.47).setX(s * 0.12);
      setHand(pose, side, at, v(s * 0.6, -0.8, 0));
      pose[`handGripAxis${side}`] = v(0, 1, 0);
    }
    clampPoseArms(pose);
    const ring = (s: number) => post.clone().add(v(s * 0.05, 0, 0));
    bandThrough(eq, [pose.handL, ring(1), ring(-1), pose.handR]);
  } else {
    // Arms folded, each hand toward the opposite shoulder.
    setHand(pose, 'L', onChest(pose, -0.09, 0.03, 0.17), v(0.7, -0.7, 0.35));
    setHand(pose, 'R', onChest(pose, 0.09, -0.04, 0.2), v(-0.7, -0.7, 0.35));
    pose.handPostureL = pose.handPostureR = 'fist';
  }
  return { pose, phaseIndex: ctx.phaseIndex, contraction01: depth, cycle01: ctx.cycle01 };
}
