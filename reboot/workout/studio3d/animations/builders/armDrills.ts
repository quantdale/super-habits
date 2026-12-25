import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { showPressArmKit } from '@/reboot/workout/studio3d/equipmentPressArmProps';
import {
  keyframes,
  positionBandBetween,
  type AnimationFrameOutput,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import { clampPoseArms } from '@/reboot/workout/studio3d/animations/builders/common';
import { openHand } from '@/reboot/workout/studio3d/animations/builders/armExtraLoads';
import type { ArmShoulderMotionSpec } from '@/reboot/workout/studio3d/animations/builders/armShoulderIsoMotion';
import {
  SIDES,
  attachLoad,
  bandAnchor,
  makeArmBody,
  mixAim,
  placeArm,
  placeFreeHand,
  setThumb,
  sign,
  vec,
} from '@/reboot/workout/studio3d/animations/builders/armShoulderKit';

/** Shoulder drills that follow a path of their own instead of a lift between two positions. */
export type ArmDrill =
  /** Clubs circle around the wrists while the arms hold a T */
  | 'club_circles'
  /** Two clubs follow each other round big circles in front of the body */
  | 'club_mill'
  /** The arm hangs from a bent-over body and draws small circles */
  | 'pendulum'
  /** Lets a small ball fall and snatches it back, from `to` down to `from` */
  | 'drop_catch'
  /** Lying down, one hand pushes a stick that turns the other forearm outward */
  | 'cane_rotation'
  /** The right palm presses into the belly, with or without a band behind the elbow */
  | 'belly_press'
  /** A plate passes from one pinch grip to the other in front of the body */
  | 'pinch_transfer';

type Draw = (ctx: ExerciseAnimContext, spec: ArmShoulderMotionSpec) => AnimationFrameOutput;

const TAU = Math.PI * 2;
const quarter = (t: number) => Math.min(3, Math.floor(t * 4)) as 0 | 1 | 2 | 3;

function holdClub(eq: EquipmentSet, pose: RigPose, side: Side, dir: THREE.Vector3) {
  const club = eq.use('pressArmKit')[`club${side}`];
  club.position.copy(pose[`hand${side}`]);
  club.quaternion.setFromUnitVectors(vec(0, 1, 0), dir);
  setThumb(pose, side, dir);
}

const drawClubCircles: Draw = ({ cycle01, eq }) => {
  const pose = makeArmBody(eq, 'stand');
  showPressArmKit(eq.use('pressArmKit'), ['clubL', 'clubR']);
  // Two turns per loop on a cone that opens up and forward
  const angle = cycle01 * TAU * 2;
  for (const side of SIDES) {
    placeArm(pose, side, [88, 16, 89, 18, 0]);
    const dir = vec(sign(side) * Math.cos(angle) * 0.72, 0.45, 0.55)
      .addScaledVector(vec(0, 0.77, -0.63), Math.sin(angle) * 0.72)
      .normalize();
    holdClub(eq, pose, side, dir);
  }
  return { pose, phaseIndex: quarter(cycle01), contraction01: 0.85, cycle01 };
};

const drawClubMill: Draw = ({ cycle01, eq }, spec) => {
  const pose = makeArmBody(eq, spec.base ?? 'kneel');
  showPressArmKit(eq.use('pressArmKit'), ['clubL', 'clubR']);
  const centreY = pose.ribcage.y + 0.2;
  for (const side of SIDES) {
    const angle = cycle01 * TAU + (side === 'L' ? 0 : Math.PI / 2);
    const out = vec(Math.sin(angle), Math.cos(angle), 0);
    const up = (1 + out.y) / 2;
    pose[`hand${side}`].set(
      sign(side) * 0.2 + out.x * 0.2,
      centreY + out.y * 0.25,
      pose.ribcage.z + 0.33 - up * 0.16 + (side === 'L' ? 0.05 : -0.03),
    );
    pose[`elbowPole${side}`].set(sign(side) * 0.85, -0.5, 0.1).normalize();
  }
  clampPoseArms(pose);
  for (const side of SIDES) {
    const angle = cycle01 * TAU + (side === 'L' ? 0 : Math.PI / 2);
    holdClub(eq, pose, side, vec(Math.sin(angle), Math.cos(angle), 0.95).normalize());
  }
  return { pose, phaseIndex: quarter(cycle01), contraction01: 0.75, cycle01 };
};

const drawPendulum: Draw = ({ cycle01, eq }) => {
  const pose = makeArmBody(eq, 'hinge', 62);
  const angle = cycle01 * TAU;
  for (const part of [pose.pelvis, pose.ribcage, pose.head]) {
    part.x += Math.cos(angle) * 0.012;
    part.z += Math.sin(angle) * 0.012;
  }
  const thumb = placeArm(pose, 'R', [10, (angle * 180) / Math.PI, 11, (angle * 180) / Math.PI, 0]);
  setThumb(pose, 'R', vec(0, 0, 1));
  placeFreeHand(pose, 'L', 'thigh');
  attachLoad(eq, pose, 'db', {
    sides: ['R'],
    thumbs: { L: thumb, R: vec(0, 0, 1) },
    effort: 0,
    grip: 'neutral',
    pull: ['front', 0],
    band: 'feet',
    crossed: false,
    crossZ: 0,
    fingerRoll: 0,
  });
  return { pose, phaseIndex: quarter(cycle01), contraction01: 0.2, cycle01 };
};

const RELEASE = 0.14;
const CATCH = 0.36;

const drawDropCatch: Draw = ({ cycle01: t, eq }, spec) => {
  const pose = makeArmBody(eq, spec.base ?? 'stand', spec.lean);
  const height = keyframes(t, [
    [0, 1],
    [RELEASE, 1],
    [0.44, 0],
    [0.52, 0],
    [0.8, 1],
    [1, 1],
  ]);
  const thumb = placeArm(pose, 'R', mixAim(spec.from!, spec.to!, height));
  placeFreeHand(pose, 'L', spec.free ?? 'hip');
  const { forearmDir, hand } = solveArm(pose, 'R');
  const palm = vec().crossVectors(forearmDir, thumb).normalize().negate();
  const falling = t > RELEASE && t < CATCH;
  const gap = falling ? Math.sin(((t - RELEASE) / (CATCH - RELEASE)) * Math.PI) : 0;
  if (falling) openHand(pose, 'R', thumb);
  const ball = eq.use('medicineBall').root;
  ball.scale.setScalar(0.33);
  ball.position
    .copy(hand)
    .addScaledVector(forearmDir, 0.045)
    .addScaledVector(palm, 0.045 + gap * 0.03)
    .add(vec(0, -gap * 0.075, 0));
  const phaseIndex = t < RELEASE ? 0 : t < CATCH ? 1 : t < 0.52 ? 2 : 3;
  return { pose, phaseIndex, contraction01: falling ? 0.4 : 0.85, cycle01: t };
};

const drawCaneRotation: Draw = ({ depth, phaseIndex, cycle01, eq }) => {
  const turned = 1 - depth;
  const pose = makeArmBody(eq, 'supine_floor');
  // The right upper arm rests on the floor beside the ribs; its forearm tips out to the side
  placeArm(pose, 'R', [80, 74, 178 - turned * 58, 0, 0]);
  const pushed = solveArm(pose, 'R').hand;
  pose.handL.copy(pushed).add(vec(0.46, 0.02, 0));
  pose.elbowPoleL.set(0.8, -0.5, 0.3).normalize();
  clampPoseArms(pose);
  attachLoad(eq, pose, 'dowel', {
    sides: SIDES,
    thumbs: { L: vec(1), R: vec(1) },
    effort: turned,
    grip: 'pronated',
    pull: ['front', 0],
    band: 'hands',
    crossed: false,
    crossZ: 0,
    fingerRoll: 0,
  });
  return { pose, phaseIndex, contraction01: 0.3 + turned * 0.2, cycle01 };
};

const drawBellyPress: Draw = ({ phaseIndex, cycle01, eq }, spec) => {
  const pose = makeArmBody(eq, 'stand');
  placeFreeHand(pose, 'L', 'side');
  placeFreeHand(pose, 'R', 'belly');
  pose.elbowPoleR.set(-0.9, 0.02, 0.45).normalize();
  if (spec.load === 'band') {
    const o = { sides: ['R'] as const, pull: spec.pull ?? (['behind', 1.04] as const) };
    const { elbow } = solveArm(pose, 'R');
    const anchor = bandAnchor(eq, o, 'R');
    positionBandBetween(eq.use('resistanceBand'), [
      anchor,
      elbow.clone().add(vec(-0.05, 0, 0.01)),
      elbow.clone().add(vec(-0.01, 0, 0.055)),
      elbow.clone().add(vec(0.05, 0, 0.01)),
      anchor,
    ]);
  }
  const press = 0.5 - 0.5 * Math.cos(cycle01 * TAU);
  return { pose, phaseIndex, contraction01: 0.65 + press * 0.3, cycle01 };
};

const drawPinchTransfer: Draw = ({ cycle01: t, eq }) => {
  const pose = makeArmBody(eq, 'stand');
  // Left to the middle, across, right to the middle, and back again
  const side = keyframes(t, [
    [0, 1],
    [0.12, 1],
    [0.28, 0],
    [0.38, 0],
    [0.52, -1],
    [0.66, -1],
    [0.8, 0],
    [0.88, 0],
    [1, 1],
  ]);
  const rim = vec(side * 0.2, 0.98, 0.36);
  // Both hands hold the rim only while the plate is at the middle
  const slot = { L: vec(0.055, 0, 0), R: vec(-0.055, 0, 0) };
  const together = Math.max(0, 1 - Math.abs(side) * 1.6);
  for (const s of SIDES) {
    const has = side * sign(s) > 0;
    const away = vec(sign(s) * 0.27, 0.96, 0.3);
    pose[`hand${s}`].copy(rim).addScaledVector(slot[s], together);
    if (!has) pose[`hand${s}`].lerp(away, 1 - together);
    pose[`elbowPole${s}`].set(sign(s) * 0.5, -0.5, -0.75).normalize();
  }
  clampPoseArms(pose);
  for (const s of SIDES) setThumb(pose, s, vec(-sign(s) * 0.25, 0.35, -0.9));
  const plate = eq.use('weightPlate').root;
  plate.position.copy(rim).add(vec(0, -0.175, 0));
  const phaseIndex = t < 0.18 ? 0 : t < 0.45 ? 1 : t < 0.72 ? 2 : 3;
  return { pose, phaseIndex, contraction01: 0.85, cycle01: t };
};

export const ARM_DRILLS: Record<ArmDrill, Draw> = {
  club_circles: drawClubCircles,
  club_mill: drawClubMill,
  pendulum: drawPendulum,
  drop_catch: drawDropCatch,
  cane_rotation: drawCaneRotation,
  belly_press: drawBellyPress,
  pinch_transfer: drawPinchTransfer,
};
