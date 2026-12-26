import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  positionPilatesRing,
  positionYogaStrap,
} from '@/reboot/workout/studio3d/equipmentYogaProps';
import { positionBandBetween } from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import {
  mountHeldEquipment,
  type HeldEquipKind,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import type { YogaPilatesProp } from '@/reboot/workout/studio3d/animations/builders2/yoga/types';

export const UP = new THREE.Vector3(0, 1, 0);
export const FWD_Z = new THREE.Vector3(0, 0, 1);
export const RIGHT_NEG_X = new THREE.Vector3(-1, 0, 0);

/**
 * Shared timing values computed once per frame for any yoga or Pilates mat evaluator.
 */
export type YogaFrameTiming = {
  t: number;
  rad: number;
  sin: number;
  cos: number;
  wave: number;
  pulse2: number;
  d: number;
  br: number;
  romClamped: number;
  phaseIndex: 0 | 1 | 2 | 3;
  cycle01: number;
};

/**
 * Orthonormal torso frame `(torsoForward, torsoRight)` strictly perpendicular to `ribcage - pelvis`.
 */
export function buildOrthoTorsoFrame(
  pelvis: THREE.Vector3,
  ribcage: THREE.Vector3,
  rightHint: THREE.Vector3 = RIGHT_NEG_X,
  twistRad = 0,
): { spineDir: THREE.Vector3; torsoForward: THREE.Vector3; torsoRight: THREE.Vector3 } {
  const spineDir = new THREE.Vector3().subVectors(ribcage, pelvis);
  if (spineDir.lengthSq() < 1e-6) spineDir.set(0, 1, 0);
  else spineDir.normalize();

  const baseRight = rightHint.clone().addScaledVector(spineDir, -rightHint.dot(spineDir));
  if (baseRight.lengthSq() < 1e-5) baseRight.set(-1, 0, 0);
  baseRight.normalize();

  const baseFwd = new THREE.Vector3().crossVectors(spineDir, baseRight).normalize();
  const c = Math.cos(twistRad);
  const s = Math.sin(twistRad);
  const torsoForward = baseFwd.clone().multiplyScalar(c).addScaledVector(baseRight, -s).normalize();
  const torsoRight = baseRight.clone().multiplyScalar(c).addScaledVector(baseFwd, s).normalize();
  return { spineDir, torsoForward, torsoRight };
}

/**
 * Places a cork yoga block flat (`height 0.14m`) or tall (`height 0.23m`) with its base at `baseY`.
 */
export function placeYogaBlock(
  eq: EquipmentSet,
  which: 'yogaBlock' | 'yogaBlockR',
  x: number,
  baseY: number,
  z: number,
  tall = false,
  yaw = 0,
): void {
  const block = eq.use(which);
  block.root.rotation.set(0, yaw, tall ? Math.PI / 2 : 0);
  // buildYogaBlock mesh center is at local (0, 0.07, 0); rotating Z by pi/2 shifts center to (-0.07, 0, 0)
  // so tall base sits at y - 0.115 when root.y = y.
  if (tall) {
    block.root.position.set(x + 0.07, baseY + 0.115, z);
  } else {
    block.root.position.set(x, baseY, z);
  }
}

/**
 * Positions the studio wall with its front face at `at` along the requested world side.
 */
export function placeWallFace(
  eq: EquipmentSet,
  side: 'front' | 'behind' | 'left' | 'right',
  at: number,
): void {
  const wall = eq.use('studioWall').root;
  const ahead = side === 'front' || side === 'left';
  const along = at + (ahead ? -0.395 : 0.395);
  if (side === 'front' || side === 'behind') {
    wall.rotation.set(0, ahead ? Math.PI : 0, 0);
    wall.position.set(0, 0, along);
  } else {
    wall.rotation.set(0, ahead ? -Math.PI / 2 : Math.PI / 2, 0);
    wall.position.set(along, 0, 0);
  }
}

/**
 * Mounts held gym equipment or yoga/Pilates auxiliary props cleanly for a solved `RigPose`.
 */
export function mountYogaAuxProps(
  eq: EquipmentSet,
  pose: RigPose,
  equip: HeldEquipKind,
  prop: YogaPilatesProp,
  useYogaBlock: boolean,
  useStrap: boolean,
): void {
  if (equip !== 'none') {
    mountHeldEquipment(eq, pose, equip);
  }

  if (prop === 'magic_circle_hands') {
    const ring = eq.use('pilatesRing');
    positionPilatesRing(ring, pose.handL, pose.handR, pose.torsoForward);
  } else if (prop === 'magic_circle_ankles') {
    const ring = eq.use('pilatesRing');
    const aL = pose.footL.clone().add(new THREE.Vector3(0, 0.06, -0.02));
    const aR = pose.footR.clone().add(new THREE.Vector3(0, 0.06, -0.02));
    positionPilatesRing(ring, aL, aR, UP);
  } else if (prop === 'magic_circle_thighs') {
    const ring = eq.use('pilatesRing');
    const midL = pose.pelvis
      .clone()
      .lerp(pose.footL, 0.42)
      .add(new THREE.Vector3(0.08, 0.06, 0));
    const midR = pose.pelvis
      .clone()
      .lerp(pose.footR, 0.42)
      .add(new THREE.Vector3(-0.08, 0.06, 0));
    positionPilatesRing(ring, midL, midR, UP);
  } else if (prop === 'overball_ankles') {
    const ball = eq.use('miniOverball');
    ball.root.position.lerpVectors(pose.footL, pose.footR, 0.5).add(new THREE.Vector3(0, 0.06, 0));
  } else if (prop === 'overball_lumbar') {
    const ball = eq.use('miniOverball');
    ball.root.position.set(0, 0.14, pose.pelvis.z - 0.22);
  } else if (prop === 'block_palms') {
    const block = eq.use('yogaBlock');
    const mid = new THREE.Vector3().lerpVectors(pose.handL, pose.handR, 0.5);
    block.root.rotation.set(0, 0, 0);
    block.root.position.set(mid.x, mid.y - 0.07, mid.z);
  } else if (prop === 'block_thighs') {
    const block = eq.use('yogaBlock');
    const mid = new THREE.Vector3().lerpVectors(pose.pelvis, pose.footL, 0.35);
    block.root.rotation.set(0, Math.PI / 2, 0);
    block.root.position.set(0, Math.max(0.24, mid.y - 0.04), mid.z + 0.06);
  } else if (prop === 'block_sacrum') {
    placeYogaBlock(eq, 'yogaBlock', 0, 0.024, pose.pelvis.z, false, 0);
  } else if (prop === 'block_seat') {
    placeYogaBlock(eq, 'yogaBlock', 0, 0.024, pose.pelvis.z, false, 0);
  } else if (prop === 'block_forehead') {
    placeYogaBlock(eq, 'yogaBlock', 0, 0.024, Math.max(0.32, pose.head.z + 0.02), true, 0);
  } else if (prop === 'block_thoracic') {
    placeYogaBlock(eq, 'yogaBlock', 0, 0.024, pose.ribcage.z, false, 0);
  } else if (prop === 'balance_pad') {
    const pad = eq.use('balancePad');
    pad.root.position.set(pose.pelvis.x, 0.024, pose.pelvis.z);
  } else if (prop === 'roller_long') {
    const roller = eq.use('foamRoller');
    roller.root.rotation.set(0, Math.PI / 2, 0);
    roller.root.position.set(0, 0.099, (pose.pelvis.z + pose.ribcage.z) * 0.5);
  } else if (prop === 'roller_sacrum') {
    const roller = eq.use('foamRoller');
    roller.root.rotation.set(0, 0, 0);
    roller.root.position.set(0, 0.099, pose.pelvis.z);
  } else if (prop === 'roller_prone') {
    const roller = eq.use('foamRoller');
    roller.root.rotation.set(0, 0, 0);
    roller.root.position.set(0, 0.099, pose.pelvis.z);
  } else if (prop === 'roller_side') {
    const roller = eq.use('foamRoller');
    roller.root.rotation.set(0, Math.PI / 2, 0);
    roller.root.position.set(pose.pelvis.x - 0.16, 0.099, pose.pelvis.z);
  } else if (prop === 'band_thighs') {
    const solved = solveRig(pose);
    const ptL = solved.L.hip.clone().lerp(solved.L.knee, 0.58);
    const ptR = solved.R.hip.clone().lerp(solved.R.knee, 0.58);
    const span = new THREE.Vector3().subVectors(ptL, ptR);
    if (span.lengthSq() < 1e-4) span.set(1, 0, 0);
    span.normalize();
    const thighDir = new THREE.Vector3().subVectors(solved.L.knee, solved.L.hip).normalize();
    const front = new THREE.Vector3().crossVectors(thighDir, span).normalize();
    const outerL = ptL.clone().addScaledVector(span, 0.088);
    const outerR = ptR.clone().addScaledVector(span, -0.088);
    const p0 = outerL.clone().addScaledVector(front, 0.082);
    const p1 = outerR.clone().addScaledVector(front, 0.082);
    const p2 = outerR.clone().addScaledVector(front, -0.082);
    const p3 = outerL.clone().addScaledVector(front, -0.082);
    positionBandBetween(eq.use('resistanceBand'), [p0, p1, p2, p3, p0]);
  } else if (prop === 'strap' || useStrap) {
    const strap = eq.use('yogaStrap');
    const targetFoot = pose.footL.y >= pose.footR.y ? pose.footL : pose.footR;
    positionYogaStrap(strap, [pose.handL, targetFoot, pose.handR]);
  } else if (useYogaBlock && prop === 'none') {
    // Fallback sensible placement right beside the front/supporting hand when caller didn't pick a specialized slot
    placeYogaBlock(eq, 'yogaBlock', 0.34, 0.024, 0.28, false, 0);
  }
}
