import * as THREE from 'three';
import {
  applyBarGrip,
  applyThumbGrip,
  easeInOut,
  keyframes,
  positionCableRope,
  positionCableStrands,
  positionKettlebellAtHand,
  toTowerLocal,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  clampPoseArms,
  mountHeldEquipment,
} from '@/reboot/workout/studio3d/animations/builders/common';
import { showPressKit } from '@/reboot/workout/studio3d/equipmentProps';
import { cableToHand, placeTower } from '@/reboot/workout/studio3d/animations/builders/core/kit';
import {
  bandsFromAbove,
  chainsFromBar,
} from '@/reboot/workout/studio3d/animations/builders/lower/extraLoads';
import { repOf } from '@/reboot/workout/studio3d/animations/builders/lower/squats';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import type { LowerSpec } from '@/reboot/workout/studio3d/animations/builders/lowerMotion';
import {
  LANDMINE_HOLD,
  applyLoad,
  landmineTo,
  type LowerLoad,
} from '@/reboot/workout/studio3d/animations/builders/lower/loads';
import {
  bandThrough,
  bandsFromBar,
  lerp,
  onChest,
  onToes,
  placeBlocks,
  setFoot,
  setHand,
  setStance,
  setTrunk,
  signOf,
  standHeight,
  trunkPose,
  type Phase,
  v,
} from '@/reboot/workout/studio3d/animations/builders/lower/shared';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';

const SIDES = ['L', 'R'] as const;
/** Long arms with the elbow just short of straight. */
const ARM = 0.52;
/** Chest centre to the pelvis, less the drop to the shoulder joints. */
const TRUNK = 0.418;
const SHOULDER_HALF = 0.196;
const RISER = 0.075;

/** How far below the shoulders the hands hang when they are `x` out and `dz` ahead. */
const hangDrop = (x: number, dz = 0) =>
  Math.sqrt(Math.max(0.02, ARM ** 2 - (x - SHOULDER_HALF) ** 2 - dz ** 2));

/** Straight arms down to hands that are `x` either side of the middle and `z` in the room. */
function hangHands(pose: RigPose, x: number, z: number) {
  for (const side of SIDES) {
    const s = signOf(side);
    const shoulder = onChest(pose, s * SHOULDER_HALF, -0.022, 0);
    const y = shoulder.y - hangDrop(x, z - shoulder.z);
    setHand(pose, side, v(pose.ribcage.x + s * x, y, z), v(s * 0.35, -0.3, -0.85));
  }
}

type HeldLoad = {
  /** Half the distance between the hands. */
  grip: number;
  /** Hand height when the load stands on the floor. */
  rest: number;
  /** Hand depth in front of the ankles, standing and at the bottom. */
  z: readonly [number, number];
};

/** Loads that hang from straight arms, with the hand position each needs to clear the legs. */
function heldLoad(load: LowerLoad, grip?: number): HeldLoad {
  switch (load) {
    case 'dumbbells_front':
      return { grip: 0.19, rest: 0.09, z: [0.15, 0.2] };
    case 'kettlebells_front':
      return { grip: 0.13, rest: 0.208, z: [0.17, 0.22] };
    case 'dumbbells':
      return { grip: 0.31, rest: 0.09, z: [0.03, 0.06] };
    case 'kettlebells':
      return { grip: 0.31, rest: 0.208, z: [0.02, 0.04] };
    case 'hang_kettlebell':
      return { grip: 0.05, rest: 0.208, z: [0.12, 0.05] };
    case 'hang_dumbbell':
      return { grip: 0.05, rest: 0.196, z: [0.12, 0.05] };
    case 'trap_bar':
      return { grip: 0.34, rest: 0.292, z: [0.03, 0.05] };
    case 'trap_bar_low':
      return { grip: 0.34, rest: 0.207, z: [0.03, 0.05] };
    case 'trap_bar_wide':
      return { grip: 0.45, rest: 0.207, z: [0.03, 0.05] };
    case 'plate_rims':
      return { grip: 0.63, rest: 0.402, z: [0.12, 0.17] };
    case 'dumbbell':
      return { grip: 0.31, rest: 0.28, z: [0.03, 0.06] };
    case 'kettlebell':
      return { grip: 0.31, rest: 0.208, z: [0.02, 0.04] };
    case 'sandbag':
      return { grip: 0.2, rest: 0.225, z: [0.2, 0.23] };
    default:
      return { grip: grip ?? 0.25, rest: 0.212, z: [0.13, 0.185] };
  }
}

function mountHeld(eq: EquipmentSet, pose: RigPose, load: LowerLoad, side: Side = 'R') {
  switch (load) {
    case 'dumbbell':
    case 'kettlebell': {
      // One weight outside the hip; the other arm balances out to its own side.
      const free = side === 'L' ? 'R' : 'L';
      const s = signOf(free);
      setHand(pose, free, onChest(pose, s * 0.55, -0.22, 0.04), v(s * 0.3, -0.5, -0.8));
      pose[`handPosture${free}`] = 'fist';
      mountHeldEquipment(eq, pose, load === 'dumbbell' ? 'dumbbell_single' : 'kettlebell_single', {
        grip: 'neutral',
        activeSide: side,
      });
      return;
    }
    case 'trap_bar_low':
    case 'trap_bar_wide':
      eq.use('trapBar').root.position.copy(pose.handL).lerp(pose.handR, 0.5);
      if (load === 'trap_bar_low') applyThumbGrip(pose, v(0, 0, -1), v(0, 0, 1));
      else applyBarGrip(pose, 'pronated');
      return;
    case 'plate_rims':
      clampPoseArms(pose);
      eq.barbell.visible = true;
      eq.barbell.position.set(0, pose.handL.y - 0.19, pose.handL.z);
      applyBarGrip(pose, 'pronated');
      return;
    case 'dowel':
      mountHeldEquipment(eq, pose, 'dowel');
      return;
    case 'dumbbells_front':
      mountHeldEquipment(eq, pose, 'dumbbells', { grip: 'pronated' });
      return;
    case 'kettlebells_front':
    case 'kettlebells':
      mountHeldEquipment(eq, pose, 'kettlebell_dual');
      return;
    case 'dumbbells':
      mountHeldEquipment(eq, pose, 'dumbbells', { grip: 'neutral' });
      return;
    case 'trap_bar':
      mountHeldEquipment(eq, pose, 'trap_bar');
      return;
    case 'hang_kettlebell': {
      clampPoseArms(pose);
      eq.kettlebell.visible = true;
      const grip = pose.handL.clone().lerp(pose.handR, 0.5);
      positionKettlebellAtHand(eq.kettlebell, grip, v(0, 1, 0), v(0, 0, 1));
      applyBarGrip(pose, 'pronated');
      return;
    }
    case 'hang_dumbbell': {
      clampPoseArms(pose);
      eq.dumbbellL.visible = true;
      eq.dumbbellL.position.copy(pose.handL).lerp(pose.handR, 0.5).y -= 0.08;
      eq.dumbbellL.quaternion.setFromUnitVectors(v(1, 0, 0), v(0, 1, 0));
      return;
    }
    case 'sandbag': {
      clampPoseArms(pose);
      const { root } = eq.use('sandbag');
      root.position.copy(pose.handL).lerp(pose.handR, 0.5).y -= 0.11;
      applyBarGrip(pose, 'pronated');
      return;
    }
    default:
      mountHeldEquipment(eq, pose, 'barbell');
  }
}

/** Lower, reach the floor, break it by a few centimetres, wait there, then finish the pull. */
function pausedPull(t: number, at: number): { depth: number; phaseIndex: Phase } {
  const depth = keyframes(t, [
    [0, 0],
    [0.3, 1],
    [0.36, 1],
    [0.45, at],
    [0.7, at],
    [0.86, 0],
  ]);
  return { depth, phaseIndex: t < 0.4 ? 0 : t < 0.7 ? 1 : t < 0.87 ? 2 : 3 };
}

/** Pulls from a dead stop on the floor, on blocks or on rack pins. */
export function evalDeadlift(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  // An isometric pull stays at the bottom, against pins that will not move.
  const hold = spec.isHold ?? false;
  const { depth: d, phaseIndex } = hold
    ? repOf(spec, ctx)
    : spec.pausedPull
      ? pausedPull(ctx.cycle01, spec.pausedPull === 'knee' ? 0.52 : 0.83)
      : ctx;
  const load = spec.load ?? 'bar';
  const held = heldLoad(load, spec.grip);
  const riser = spec.platform ? RISER : 0;
  const stance = spec.stanceHalf ?? 0.15;
  const sumo = stance > 0.3;
  const semi = !sumo && stance > 0.22;
  // Where the load comes to rest, and how low and far back the hips sit to reach it.
  const stops = { pins: 0.59, blocks: 0.4, low_blocks: 0.32, high_blocks: 0.545 };
  const stop = hold ? 0.335 : spec.from ? stops[spec.from] : held.rest;
  const onBlocks = !!spec.from && spec.from !== 'pins';
  const reach = stop - riser + hangDrop(held.grip) - (0.212 + hangDrop(0.25));
  const floorHips = spec.stiff
    ? 0.68
    : sumo
      ? 0.47
      : riser
        ? 0.55
        : semi
          ? 0.5
          : load === 'dumbbell'
            ? 0.505
            : 0.525;
  const hips = riser + Math.min(0.745, floorHips + 0.62 * reach);
  const barLike = load === 'bar' || load === 'plate_rims';
  const back = (sumo ? -0.2 : semi ? -0.23 : barLike ? -0.27 : -0.22) + 0.25 * Math.max(0, reach);
  const top = riser + standHeight(stance);

  // Trunk angle that puts the hands exactly on the load at the bottom.
  let lean = 0.9;
  for (let i = 0; i < 4; i++) {
    const dz = held.z[1] - (back + TRUNK * Math.sin(lean));
    const shoulder = stop + hangDrop(held.grip, dz);
    lean = Math.acos(THREE.MathUtils.clamp((shoulder - hips) / TRUNK, -0.2, 1));
  }

  const pose = trunkPose(lerp(top, hips, d), -0.01 + (back + 0.01) * d, 0.03 + (lean - 0.03) * d);
  setStance(pose, stance, 0, sumo ? 0.62 : semi ? 0.42 : 0.12, riser);
  hangHands(pose, held.grip, lerp(held.z[0], held.z[1] + (riser && !sumo ? 0.02 : 0), d ** 0.7));
  if (stance > 0.425) {
    // Very wide knees point at the plates, so the bar swings round them on the way past.
    for (const side of SIDES) pose[`hand${side}`].z += 0.03 * Math.sin(Math.PI * d);
  }
  if (riser)
    placeBlocks(eq, [{ x: 0, z: 0.05, top: riser, width: sumo ? 1.04 : 0.56, depth: 0.4 }]);

  if (hold) {
    // Bar pressed up against the underside of the pins.
    const rack = eq.use('smithRack');
    rack.safetyPins.visible = true;
    rack.bar.position.y = pose.handL.y;
    rack.root.position.z = held.z[1] - 0.04;
    rack.safetyPins.position.y = pose.handL.y - 0.525;
    for (const side of SIDES) pose[`hand${side}`].z = held.z[1];
    applyBarGrip(pose, 'pronated');
  } else if (spec.from === 'pins') {
    // Same rack and pins as the other rack pulls.
    const rack = eq.use('smithRack');
    rack.safetyPins.visible = true;
    rack.bar.position.y = pose.handL.y;
    rack.root.position.z = held.z[1] - 0.04;
    for (const side of SIDES) pose[`hand${side}`].z = held.z[1];
    applyBarGrip(pose, 'pronated');
  } else mountHeld(eq, pose, load, spec.side);
  if (onBlocks) {
    placeBlocks(
      eq,
      [1, -1].map((s) => ({
        x: s * 0.72,
        z: held.z[1],
        top: stop - 0.207,
        width: 0.24,
        depth: 0.36,
      })),
    );
  }
  if (spec.barBands) bandsFromBar(eq, eq.barbell.position, held.z[1]);
  if (spec.chains) chainsFromBar(eq, eq.barbell.position);
  if (spec.reverseBands) bandsFromAbove(eq, eq.barbell.position, 0);
  return { pose, phaseIndex, contraction01: 1 - d, cycle01: ctx.cycle01 };
}

/** Hips travel back over soft knees and the load slides down the legs without touching down. */
export function evalRdl(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = ctx;
  const load = spec.load ?? 'bar';
  const held = heldLoad(load, spec.grip);
  const riser = spec.platform ? RISER : 0;
  const stiff = spec.stiff ?? false;
  const stance = spec.stanceHalf ?? 0.13;
  const lean = spec.torsoLean ?? (stiff ? 1.4 : riser ? 1.4 : 1.2);
  const back = stiff ? -0.21 : riser ? -0.31 : -0.28;
  // Near-straight legs leave the hips on an arc over the ankles.
  const hipDrop = stiff ? 0.875 - 0.058 - Math.sqrt(0.815 ** 2 - (back - 0.02) ** 2) : 0.09;
  const wide = stance > 0.3 ? 0.055 : 0;
  const pose = trunkPose(riser + 0.875 - wide - hipDrop * d, back * d, 0.03 + (lean - 0.03) * d);
  setStance(pose, stance, 0, stance > 0.3 ? 0.6 : 0.08, riser);
  if (riser) placeBlocks(eq, [{ x: 0, z: 0.05, top: riser, width: 0.5, depth: 0.4 }]);
  hangHands(pose, held.grip, lerp(held.z[0], held.z[1] - (load === 'bar' ? 0.03 : 0), d));
  mountHeld(eq, pose, load);
  if (spec.barBands) bandsFromBar(eq, eq.barbell.position, 0.1);
  return { pose, phaseIndex, contraction01: 1 - d, cycle01: ctx.cycle01 };
}

/**
 * Puts both hands on the end of a landmine bar anchored in front. The bar end can only move on its
 * own arc, so the arms angle to wherever that arc passes below the shoulders.
 */
function holdLandmine(eq: EquipmentSet, pose: RigPose, pivotZ: number, x: number, hands: 1 | 2) {
  const shoulder = onChest(pose, hands === 1 ? -SHOULDER_HALF : 0, -0.022, 0);
  const reach = 0.5;
  // One hand holds the very end, so nothing sticks out past it into the forearm.
  const hold = hands === 1 ? 1.59 : LANDMINE_HOLD;
  const [dy, dz] = [0.08 - shoulder.y, pivotZ - shoulder.z];
  const gap = Math.hypot(dy, dz);
  const along = (reach ** 2 - hold ** 2 + gap ** 2) / (2 * gap);
  const across = Math.sqrt(Math.max(0, reach ** 2 - along ** 2));
  // Of the two points on both circles, take the one toward the floor.
  const tip = v(
    x,
    shoulder.y + (dy * along - dz * across) / gap,
    shoulder.z + (dz * along + dy * across) / gap,
  );
  landmineTo(eq, tip, pivotZ);
  if (hands === 2) {
    for (const side of SIDES) {
      const s = signOf(side);
      setHand(pose, side, tip.clone().add(v(s * 0.05, 0, 0)), v(s * 0.45, -0.3, -0.8));
      pose[`handGripAxis${side}`] = v(s * 0.3, 0, 1).normalize();
    }
  } else {
    setHand(pose, 'R', tip, v(-0.35, -0.3, -0.85));
    pose.handGripAxisR = v(0, 0, 1);
  }
}

export function evalLandmineRdl(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { depth: d, phaseIndex } = ctx;
  const pose = trunkPose(0.875 - 0.09 * d, -0.22 - 0.28 * d, 0.1 + 1.02 * d);
  setStance(pose, 0.15, -0.2, 0.1);
  holdLandmine(ctx.eq, pose, 1.4, 0, 2);
  return { pose, phaseIndex, contraction01: 1 - d, cycle01: ctx.cycle01 };
}

/** Band from under the left foot up to both hands. */
function bandUnderfoot(eq: EquipmentSet, pose: RigPose) {
  clampPoseArms(pose);
  const under = (s: number) => pose.footL.clone().add(v(s * 0.05, 0.012, 0.05));
  bandThrough(eq, [pose.handL, under(1), under(-1), pose.handR]);
  applyBarGrip(pose, 'pronated');
}

/** Weight on the flat left foot, right foot a half step back on its toes. */
export function evalStaggeredHinge(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = ctx;
  const load = spec.load ?? 'bar';
  const onBack = load === 'back_bar';
  const landmine = load === 'landmine_hang';
  // The landmine is anchored ahead, so the figure stands further back.
  const base = landmine ? -0.2 : 0;
  const pose = trunkPose(
    0.868 - 0.095 * d,
    base + 0.02 - 0.27 * d,
    0.04 + (onBack ? 1.1 : 1.14) * d,
    0.02,
  );
  setFoot(pose, 'L', v(0.11, 0, base + 0.05), v(0.03, 0, 1), v(0.03, 0.1, 1));
  const back = onToes(-0.12, base + (onBack ? -0.06 : 0.0), 0.62);
  setFoot(pose, 'R', back.at, back.toe, v(0, 0.05, 1));
  if (landmine) holdLandmine(eq, pose, 1.4, 0.05, 2);
  else if (load === 'band_anchor') {
    hangHands(pose, 0.12, lerp(0.14, 0.2, d));
    bandUnderfoot(eq, pose);
  } else if (onBack || spec.side) applyLoad(eq, pose, load, { side: spec.side });
  else {
    const held = heldLoad(load, spec.grip);
    hangHands(pose, held.grip, lerp(held.z[0], held.z[1], d) + 0.03);
    mountHeld(eq, pose, load);
  }
  return { pose, phaseIndex, contraction01: 1 - d, cycle01: ctx.cycle01 };
}

/** One-leg hinge on the left foot. Trunk and free leg tip together like a seesaw. */
export function evalSingleLegHinge(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = ctx;
  const load = spec.load ?? 'reach';
  const floor = spec.pad ? 0.056 : 0;
  const landmine = load === 'landmine_hang';
  const base = landmine ? -0.2 : 0;
  const lean = 0.04 + (landmine ? 1.2 : 1.36) * d;
  const pose = trunkPose(floor + 0.872 - 0.05 * d, base - 0.13 * d, lean, 0.05);
  setFoot(pose, 'L', v(0.1, floor, base), undefined, v(0, 0.1, 1));
  const swing = Math.max(0.12, lean + 0.02);
  setFoot(
    pose,
    'R',
    v(-0.07, pose.pelvis.y - 0.84 * Math.cos(swing), pose.pelvis.z - 0.84 * Math.sin(swing)),
    v(0, -Math.sin(swing) * 0.95, Math.cos(swing) + 0.12),
    v(0, -Math.sin(swing), Math.cos(swing)),
  );
  if (spec.pad) eq.use('balancePad').root.position.set(0.1, 0, base + 0.04);

  if (spec.on === 'wall') {
    // The free sole stays pressed on one spot of a wall behind.
    pose.pelvis.z += 0.1 * d;
    pose.ribcage.z += 0.1 * d;
    pose.head.z += 0.1 * d;
    const faceZ = -0.79;
    setFoot(pose, 'R', v(-0.09, 0.42, faceZ + 0.012), v(0, -1, 0.02), v(0, -0.7, 0.7));
    eq.use('studioWall').root.position.z = faceZ + 0.395;
  }
  if (load === 'band_anchor') {
    hangHands(pose, 0.1, lerp(0.13, 0.17, d));
    bandUnderfoot(eq, pose);
  } else if (load === 'cable_rope') {
    // One handle on a low pulley ahead, held in the hand opposite the standing leg.
    const shoulder = onChest(pose, -SHOULDER_HALF, -0.022, 0);
    placeTower(eq, 'front', v(-0.1, 0, 0.3), 0.15 + 0.3 * (1 - d));
    const pull = v(-0.1, 0.25, 1.28).sub(shoulder).normalize();
    setHand(pose, 'R', shoulder.addScaledVector(pull, 0.505), v(-0.4, -0.6, -0.4));
    setHand(pose, 'L', onChest(pose, 0.42, -0.36, 0.02), v(0.5, -0.2, -0.8));
    pose.handPostureL = 'neutral';
    pose.handGripAxisR = v(1, 0, 0);
    cableToHand(eq, 0.2, pose.handR);
  } else if (landmine) {
    holdLandmine(eq, pose, 1.4, -0.12, 1);
    setHand(pose, 'L', onChest(pose, 0.44, -0.3, 0.02), v(0.5, -0.2, -0.8));
    pose.handPostureL = 'neutral';
  } else if (load === 'bar') {
    hangHands(pose, 0.25, lerp(0.14, 0.17, d));
    mountHeld(eq, pose, 'bar');
  } else if (load === 'reach' || load === 'arms_wide') {
    // Arms go long past the head, or straight out to the sides for balance.
    for (const side of SIDES) {
      const s = signOf(side);
      const shoulder = onChest(pose, s * SHOULDER_HALF, -0.022, 0);
      const wide = load === 'arms_wide';
      const arm = wide
        ? v(s * lerp(0.35, 0.49, d), -0.3 * (1 - d), 0)
        : v(-s * 0.03, -0.5 * Math.cos(1.6 * d + 0.1), 0.5 * Math.sin(1.6 * d + 0.1));
      setHand(pose, side, shoulder.add(arm), wide ? v(0, -0.3, -1) : v(s * 0.7, -0.6, 0));
      pose[`handPosture${side}`] = 'neutral';
    }
  } else applyLoad(eq, pose, load, { side: spec.side });
  return { pose, phaseIndex, contraction01: 1 - d, cycle01: ctx.cycle01 };
}

export function evalGoodMorning(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = ctx;
  const load = spec.load ?? 'hands_behind_head';
  const banded = load === 'band_neck';
  const lean = spec.torsoLean ?? (load === 'zercher_bar' ? 1.02 : 1.22);
  const pose = trunkPose(0.872 - 0.09 * d, -0.29 * d, 0.03 + (lean - 0.03) * d);
  setStance(pose, spec.stanceHalf ?? 0.16, 0, 0.12);
  if (banded) {
    // The loop runs from under both feet, up the front, and over the upper traps.
    const strap = (s: number) => onChest(pose, s * 0.12, 0.05, 0.14);
    const foot = (s: number) => v(s * 0.16, 0.012, 0.15);
    const { segments } = eq.use('resistanceBand');
    bandThrough(eq, [foot(1), strap(1), onChest(pose, 0, 0.1, -0.09), strap(-1), foot(-1)]);
    segments.forEach((segment) => (segment.visible = true));
    for (const side of SIDES) {
      const s = signOf(side);
      setHand(pose, side, strap(s).add(v(0, -0.04, 0.01)), v(s * 0.6, -0.8, 0.1));
      pose[`handGripAxis${side}`] = v(0, s, 0);
    }
    clampPoseArms(pose);
  } else applyLoad(eq, pose, load);
  if (spec.pins) {
    // A power rack whose pins hold the bar still at the bottom of every rep.
    const kit = showPressKit(eq.use('pressKit'), ['rack']);
    const low = onChest(trunkPose(0.782, -0.29, lean), 0, 0, -0.05);
    kit.pins.position.y = low.y - 0.05;
    kit.rack.position.z = -0.08;
  }
  return { pose, phaseIndex, contraction01: 1 - d, cycle01: ctx.cycle01 };
}

export function evalSeatedGoodMorning(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = ctx;
  eq.flatBench.visible = true;
  eq.flatBench.rotation.y = Math.PI / 2;
  const pose = trunkPose(0.555, 0.04, 0.02 + 0.98 * d);
  setStance(pose, 0.42, 0.42, 0.6);
  applyLoad(eq, pose, 'back_bar');
  return { pose, phaseIndex, contraction01: 1 - d, cycle01: ctx.cycle01 };
}

/** Faces away from a low anchor and holds the rope or band that comes through between the legs. */
export function evalPullThrough(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = ctx;
  const single = spec.side !== undefined;
  const lean = 0.02 + 1.02 * d;
  const pose = trunkPose(0.862 - 0.1 * d, 0.02 - 0.24 * d, lean, single ? 0.05 : 0);
  if (single) {
    setFoot(pose, 'L', v(0.12, 0, 0.05), undefined, v(0.1, 0.1, 1));
    // The free leg stays bent beside the other and drifts back, clear of the rope.
    setFoot(
      pose,
      'R',
      v(-0.2, 0.3 + 0.12 * d, -0.28 - 0.3 * d),
      v(0, -0.6, 0.7),
      v(-0.3, -0.3, 0.9),
    );
  } else setStance(pose, 0.25, 0.03, 0.3);

  const mid = onChest(pose, 0, -0.022, 0);
  const swing = lerp(0.36, -0.42, d);
  const hands = mid.add(v(0, -0.49 * Math.cos(swing), 0.49 * Math.sin(swing)));
  for (const side of SIDES) {
    const s = signOf(side);
    setHand(pose, side, hands.clone().add(v(s * 0.05, 0, 0)), v(s * 0.3, -0.5, 0.8));
    pose[`handGripAxis${side}`] = v(0, 0.25, 1).normalize();
  }
  clampPoseArms(pose);

  if (spec.load === 'band_anchor') {
    eq.pullupRig.visible = true;
    eq.pullupRig.position.z = -0.95;
    bandThrough(eq, [
      v(0.62, 0.16, -0.95),
      pose.handL.clone().add(v(-0.02, -0.02, 0)),
      pose.handR.clone().add(v(0.02, -0.02, 0)),
      v(-0.62, 0.16, -0.95),
    ]);
  } else {
    eq.cableTower.visible = true;
    eq.cableTower.rotation.y = Math.PI;
    const swivel = toTowerLocal(eq, hands.clone().add(v(0, -0.05, -0.16)));
    positionCableRope(eq, swivel, toTowerLocal(eq, pose.handL), toTowerLocal(eq, pose.handR));
    eq.cableStack.position.y = 0.94 - 0.4 * d;
    positionCableStrands(eq.cableStrands, [v(0, 0.2, 0.98), swivel]);
  }
  return { pose, phaseIndex, contraction01: 1 - d, cycle01: ctx.cycle01 };
}

/** Hip snap: standing tall through the float, folded with the bell high between the thighs. */
const swingHips = (t: number) =>
  keyframes(t, [
    [0, 0],
    [0.2, 0.04],
    [0.5, 1],
    [0.54, 1],
    [0.74, 0],
  ]);

export function evalSwing(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const style = spec.swing ?? 'two_hand';
  const switches = style === 'switch';
  const swings = switches ? ctx.cycle01 * 2 : ctx.cycle01;
  const t = swings % 1;
  const fold = swingHips(t);
  const float = 0.5 + 0.5 * Math.cos(t * Math.PI * 2);
  // Heels leave the floor for a moment as the hips finish the snap.
  const rise = spec.heelPop ? Math.sin(Math.PI * easeInOut((t - 0.62) / 0.36)) ** 2 : 0;
  const pitch = 0.5 * rise;

  const pose = trunkPose(0.868 - 0.125 * fold, 0.02 - 0.25 * fold, 0.02 + 0.98 * fold);
  const lift = Math.sin(pitch) * 0.234;
  setTrunk(pose, pose.pelvis.y + lift, pose.pelvis.z + 0.02 * rise, 0.02 + 0.98 * fold);
  for (const side of SIDES) {
    const s = signOf(side);
    const foot = onToes(s * (style === 'double' ? 0.34 : 0.24), 0.207, pitch);
    setFoot(pose, side, foot.at, foot.toe.add(v(s * 0.24, 0, 0)), v(s * 0.3, 0.12, 1));
  }

  const peak = style === 'overhead' ? 2.95 : 1.46;
  const angle = -0.5 + (peak + 0.5) * float;
  const overhead = Math.max(0, angle - 1.6);
  const hand = onChest(pose, 0, -0.022, 0);
  const shoulder = hand.clone();
  hand.add(v(0, -0.5 * Math.cos(angle), 0.5 * Math.sin(angle)));
  // The loaded hand meets the middle; its partner in a hand-to-hand swing takes over at the top.
  const holding = switches ? (Math.floor(swings) % 2 === 0 ? 'R' : 'L') : 'R';
  const single = style === 'one_hand' || switches;
  for (const side of SIDES) {
    const s = signOf(side);
    if (!single) {
      setHand(
        pose,
        side,
        hand.clone().add(v(s * (style === 'double' ? 0.12 : 0.055), 0, 0)),
        v(s * 0.5, -0.5, 0.6 - overhead),
      );
      continue;
    }
    const at = v(s * 0.02, hand.y, hand.z);
    if (side !== holding) {
      // Free arm swings back outside the hip and meets the bell again near the top.
      const free = onChest(pose, s * 0.4, -0.022, 0).add(
        v(0, -0.4 * Math.cos(angle * 0.75), 0.42 * Math.sin(angle * 0.75)),
      );
      const meet = switches ? easeInOut((float - 0.62) / 0.38) : 0;
      at.x = lerp(free.x, s * 0.06, meet);
      at.y = lerp(free.y, hand.y, meet);
      at.z = lerp(free.z, hand.z, meet);
      pose[`handPosture${side}`] = 'neutral';
    } else if (switches) at.x = lerp(0.02 * s, 0.035 * s, float);
    setHand(pose, side, at, v(s * 0.6, -0.5, 0.2));
  }
  clampPoseArms(pose);

  const grip = single
    ? v(switches ? 0 : -0.02, hand.y, hand.z)
    : pose.handL.clone().lerp(pose.handR, 0.5);
  const up = shoulder.clone().sub(grip).normalize();
  const ahead = v(0, up.z, -up.y).multiplyScalar(-1);
  if (style === 'double') {
    eq.kettlebell.visible = true;
    const right = eq.use('kettlebellR').root;
    for (const side of SIDES) {
      const bell = side === 'L' ? eq.kettlebell : right;
      positionKettlebellAtHand(bell, pose[`hand${side}`], up, ahead);
    }
    applyBarGrip(pose, 'pronated');
  } else if (style === 'dumbbell') {
    eq.dumbbellL.visible = true;
    eq.dumbbellL.position.copy(grip).addScaledVector(up, -0.08);
    eq.dumbbellL.quaternion.setFromUnitVectors(v(1, 0, 0), up);
  } else {
    eq.kettlebell.visible = true;
    if (spec.heavy) eq.kettlebell.scale.setScalar(1.22);
    positionKettlebellAtHand(eq.kettlebell, grip, up, ahead);
    applyBarGrip(pose, 'pronated');
  }
  if (style === 'banded') {
    bandThrough(eq, [
      v(0.2, 0.015, 0.05),
      grip.clone().add(v(0.03, 0, 0)),
      grip.clone().add(v(-0.03, 0, 0)),
      v(-0.2, 0.015, 0.05),
    ]);
  }
  const phaseIndex: Phase = t < 0.36 ? 0 : t < 0.54 ? 1 : t < 0.78 ? 2 : 3;
  return {
    pose,
    phaseIndex: phaseIndex,
    contraction01: 1 - fold,
    cycle01: ctx.cycle01,
  };
}
