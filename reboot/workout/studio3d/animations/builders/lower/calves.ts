import * as THREE from 'three';
import {
  applyBarGrip,
  easeInOut,
  keyframes,
  makeSeatedBase,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import type { LowerSpec } from '@/reboot/workout/studio3d/animations/builders/lowerMotion';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import { FOOT_DIMS, RIG_DIMS } from '@/reboot/workout/studio3d/rigTypes';
import { showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import { holdSupport } from '@/reboot/workout/studio3d/animations/builders/lower/extraLoads';
import { applyLoad } from '@/reboot/workout/studio3d/animations/builders/lower/loads';
import {
  clamp,
  lerp,
  onToes,
  palmOn,
  setFoot,
  setHand,
  setTrunk,
  signOf,
  trunkPose,
  v,
  type Phase,
} from '@/reboot/workout/studio3d/animations/builders/lower/shared';

const SIDES = ['L', 'R'] as const;
const BLOCK = { top: 0.142, halfDepth: 0.135 };
/** How much of the forefoot rests on the block. */
const ON_BLOCK = 0.065;
const SLOPE = 0.34;
const DROP = -0.38;
const RISE = 0.62;

type FootPlace = { at: THREE.Vector3; toe: THREE.Vector3 };

/** The ball of the foot on a block edge at `edgeZ`, toes turned by `turn`: heel below the edge when `pitch` is negative. */
function onEdge(x: number, edgeZ: number, pitch: number, turn = 0): FootPlace {
  const flat = Math.cos(pitch);
  const toe = v(Math.sin(turn) * flat, -Math.sin(pitch), Math.cos(turn) * flat);
  const top = v(x, BLOCK.top, edgeZ);
  return pitch < 0
    ? { at: top.addScaledVector(toe, ON_BLOCK - FOOT_DIMS.toe), toe }
    : { at: top.setZ(edgeZ + ON_BLOCK).addScaledVector(toe, -FOOT_DIMS.toe), toe };
}

/** Uphill on the wedge: the whole sole rests on the slope until the heel lifts. */
function onSlope(x: number, pitch: number): FootPlace {
  const toe = v(0, -Math.sin(pitch), Math.cos(pitch));
  const tipZ = 0.11;
  const tip = v(x, 0.095 + Math.tan(SLOPE) * tipZ, tipZ);
  return { at: tip.addScaledVector(toe, -FOOT_DIMS.toe), toe };
}

const ankleOf = ({ at, toe }: FootPlace) =>
  at.clone().addScaledVector(v(0, toe.z, -toe.y), RIG_DIMS.ankleHeight);

/** Knee bent by `bend` radians, hips straight above it, trunk upright. */
function standOver(pose: RigPose, ankle: THREE.Vector3, x: number, z: number, bend: number) {
  // Chord between hip and ankle for a knee flexed by `bend`.
  const chord = Math.sqrt(0.42 ** 2 + 0.41 ** 2 + 2 * 0.42 * 0.41 * Math.cos(bend));
  const y = ankle.y + Math.sqrt(chord ** 2 - (z - ankle.z) ** 2);
  setTrunk(pose, y, z, bend > 0.4 ? 0.12 : 0.02, x);
}

/** Fingertips on a wall at the figure's right. */
export function steadyOnWall(eq: EquipmentSet, pose: RigPose) {
  const { root } = eq.use('studioWall');
  root.rotation.y = Math.PI / 2;
  root.position.x = -0.18;
  palmOn(
    pose,
    'R',
    v(-0.555, pose.ribcage.y - 0.02, pose.ribcage.z + 0.24),
    v(0, 1, 0.2),
    v(1, 0, 0),
    v(-0.5, -0.8, -0.3),
  );
}

/** Free leg folded behind the working one. */
function foldFreeLeg(pose: RigPose, y: number, z: number) {
  setFoot(pose, 'R', v(-0.11, y, z), v(0, -0.8, 0.35), v(-0.05, 0.1, 1));
}

export function evalCalfRaise(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const single = spec.posture === 'single_leg_calf_raise';
  const lift = spec.isHold ? (spec.rom ?? 0.7) : 1 - ctx.depth;
  const floor = spec.on === 'floor';
  const slant = spec.on === 'slant';
  const load = spec.load ?? 'arms_at_sides';
  const bend = spec.bentKnee ? 0.62 : 0.2;
  const x = single ? 0.055 : 0;
  const turn = spec.toes === 'out' ? 0.4 : spec.toes === 'in' ? -0.4 : 0;
  const stance = spec.stanceHalf ?? 0.12;
  const pitch = lerp(floor ? 0 : slant ? -SLOPE : DROP, RISE, lift);
  const place = (footX: number): FootPlace =>
    floor
      ? onToes(footX, 0.12, pitch)
      : slant
        ? onSlope(footX, pitch)
        : onEdge(footX, 0, pitch, Math.sign(footX) * turn);

  const pose = trunkPose(0.9, 0, 0);
  const left = place(single ? 0.09 : stance);
  // Weight stays over the ball of the foot, a little further forward the higher the heel is.
  const z = (slant ? -0.01 : floor ? 0.01 : -0.045) + 0.035 * lift;
  standOver(pose, ankleOf(left), x, z, bend);
  setFoot(pose, 'L', left.at, left.toe, v(0.03, 0.1, 1));
  if (single) foldFreeLeg(pose, left.at.y + 0.24, z - 0.3);
  else {
    const right = place(-stance);
    setFoot(pose, 'R', right.at, right.toe, v(-0.03, 0.1, 1));
  }

  if (slant) {
    eq.use('slantBoard').root.rotation.y = Math.PI;
  } else if (!floor) {
    eq.calfBlock.visible = true;
    eq.calfBlock.position.set(0, 0.066, BLOCK.halfDepth);
  }
  applyLoad(eq, pose, load, { side: 'L' });
  if (spec.squeeze) {
    // Small ball pinched between the ankles, just behind the inner ankle bones.
    const ball = showOddPart(eq, 'softBall');
    ball.scale.setScalar(0.66);
    const ankle = ankleOf(left);
    ball.position.set(0, ankle.y + 0.012, ankle.z - 0.005);
  }
  if (spec.support) holdSupport(eq, pose, spec.support);
  else if (single) steadyOnWall(eq, pose);
  const phaseIndex: Phase = spec.isHold ? (spec.holdPhase ?? ctx.phaseIndex) : ctx.phaseIndex;
  return { pose, phaseIndex, contraction01: lift, cycle01: ctx.cycle01 };
}

/** Both feet lift, then the left leg alone lowers its heel below the step. */
export function evalEccentricHeelDrop(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const t = ctx.cycle01;
  const lift = keyframes(t, [
    [0, 1],
    [0.08, 1],
    [0.52, 0],
    [0.68, 0],
    [0.92, 1],
    [1, 1],
  ]);
  // 1 while the right foot hangs free, 0 while it shares the step.
  const free = keyframes(t, [
    [0, 0],
    [0.07, 1],
    [0.55, 1],
    [0.67, 0],
    [1, 0],
  ]);
  const pitch = lerp(DROP, RISE, lift);
  const left = onEdge(0.09, 0, pitch);
  const right = onEdge(-0.13, 0, pitch);
  const pose = trunkPose(0.9, 0, 0);
  const z = -0.045 + 0.035 * lift;
  standOver(pose, ankleOf(left), lerp(-0.005, 0.055, free), z, spec.bentKnee ? 0.62 : 0.2);
  setFoot(pose, 'L', left.at, left.toe, v(0.03, 0.1, 1));
  setFoot(
    pose,
    'R',
    right.at.lerp(v(-0.12, right.at.y + 0.17, -0.3), free),
    right.toe.lerp(v(0, -0.6, 0.8), free),
    v(-0.05, 0.1, 1),
  );
  eq.calfBlock.visible = true;
  eq.calfBlock.position.set(0, 0.066, BLOCK.halfDepth);
  applyLoad(eq, pose, 'arms_at_sides');
  steadyOnWall(eq, pose);
  const phaseIndex: Phase = t < 0.52 ? 0 : t < 0.68 ? 1 : t < 0.92 ? 2 : 3;
  return { pose, phaseIndex, contraction01: clamp(0.4 + 0.6 * lift, 0, 1), cycle01: t };
}

/** Bent over a bench with a Smith bar resting on the back of the hips. */
export function evalDonkeyCalfRaise(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const lift = 1 - ctx.depth;
  const pose = trunkPose(0.9, 0, 0);
  const pitch = lerp(DROP, RISE, lift);
  const edgeZ = -0.32;
  const feet = SIDES.map((side) => onEdge(signOf(side) * 0.12, edgeZ, pitch));
  const ankle = ankleOf(feet[0]);
  const hipZ = edgeZ - 0.09 + 0.02 * lift;
  const y = ankle.y + Math.sqrt(0.822 ** 2 - (hipZ - ankle.z) ** 2);
  // Hands stay on the bench, so the chest keeps its height while the hips rise.
  setTrunk(pose, y, hipZ, Math.acos((0.9 - y) / 0.44));
  SIDES.forEach((side, i) => {
    const s = signOf(side);
    setFoot(pose, side, feet[i].at, feet[i].toe, v(s * 0.05, 0.1, 1));
    palmOn(pose, side, v(s * 0.24, 0.455, 0.2), v(0, 0, 1), v(0, 1, 0), v(s * 0.3, 0.2, -0.9));
  });
  eq.calfBlock.visible = true;
  eq.calfBlock.position.set(0, 0.066, edgeZ + BLOCK.halfDepth);
  eq.flatBench.visible = true;
  eq.flatBench.rotation.y = Math.PI / 2;
  eq.flatBench.position.set(0, 0, 0.24);
  const rack = eq.use('smithRack');
  rack.bar.position.y = y + 0.135;
  rack.root.position.z = hipZ + 0.02 - 0.04;
  return { pose, phaseIndex: ctx.phaseIndex, contraction01: lift, cycle01: ctx.cycle01 };
}

export function evalSeatedCalfRaise(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  const lift = 1 - ctx.depth;
  ctx.eq.use('seatedCalf').arm.rotation.x = 0.12 + lift * 0.34;
  const pose = makeSeatedBase(0.565, -0.26, 0.06, 0.22, 0.14);
  for (const side of SIDES) {
    const s = signOf(side);
    setFoot(pose, side, v(s * 0.14, 0.125 + lift * 0.125, 0.12), v(0, 0.34 - lift * 0.72, 1));
    setHand(pose, side, v(s * 0.21, 0.66 + lift * 0.11, 0.17), v(s * 0.55, -0.25, -0.8));
  }
  applyBarGrip(pose, 'pronated');
  return { pose, phaseIndex: ctx.phaseIndex, contraction01: lift, cycle01: ctx.cycle01 };
}

/** Back on the wall, left leg stepped out straight, pulling the toes toward the shin. */
export function evalTibialisRaise(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  eq.use('studioWall');
  const lift = 1 - easeInOut(ctx.depth);
  const pose = trunkPose(0.77 + lift * 0.03, -0.235, -0.1, 0.03);
  // The foot rocks back on its heel.
  const pitch = 0.62 * lift;
  setFoot(
    pose,
    'L',
    v(0.1, 0.004 + FOOT_DIMS.heel * Math.sin(pitch), 0.18),
    v(0, Math.sin(pitch), Math.cos(pitch)),
    v(0.02, 0.1, 1),
  );
  setFoot(pose, 'R', v(-0.12, 0.17, 0.26), v(0, 0.25, 1), v(-0.05, 0.3, 1));
  for (const side of SIDES) {
    const s = signOf(side);
    palmOn(
      pose,
      side,
      v(0.03 + s * 0.29, pose.pelvis.y - 0.08, -0.345),
      v(s * 0.2, -1, 0.1),
      v(0, 0, 1),
      v(s * 0.6, -0.5, 0.2),
    );
  }
  return { pose, phaseIndex: ctx.phaseIndex, contraction01: lift, cycle01: ctx.cycle01 };
}
