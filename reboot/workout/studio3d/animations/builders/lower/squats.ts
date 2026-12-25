import {
  keyframes,
  positionBandBehindKnee,
  positionCableStrands,
  toTowerLocal,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import type { LowerSpec } from '@/reboot/workout/studio3d/animations/builders/lowerMotion';
import {
  LANDMINE_PIVOT_Z,
  applyLoad,
  hangArms,
  landmineRun,
  landmineTo,
  type LowerLoad,
} from '@/reboot/workout/studio3d/animations/builders/lower/loads';
import {
  bandAroundKnees,
  bandThrough,
  bandsFromBar,
  lerp,
  onChest,
  palmOn,
  placeBlocks,
  setFoot,
  setStance,
  signOf,
  standHeight,
  trunkPose,
  v,
} from '@/reboot/workout/studio3d/animations/builders/lower/shared';

export type Rep = { depth: number; phaseIndex: 0 | 1 | 2 | 3 };

/** How deep the figure is now, 0 standing to 1 at the bottom. */
export function repOf(spec: LowerSpec, ctx: ExerciseAnimContext): Rep {
  if (spec.isHold) return { depth: 1 + 0.012 * Math.sin(ctx.cycle01 * Math.PI * 2), phaseIndex: 1 };
  if (!spec.halfRep) return ctx;
  const t = ctx.cycle01;
  const depth = keyframes(t, [
    [0, 0],
    [0.3, 1],
    [0.36, 1],
    [0.48, 0.5],
    [0.53, 0.5],
    [0.66, 1],
    [0.71, 1],
    [0.94, 0],
  ]);
  return { depth, phaseIndex: t < 0.33 ? 0 : t < 0.7 ? 1 : t < 0.92 ? 2 : 3 };
}

/** Trunk lean and hip travel at the bottom of a squat, which follow from where the load sits. */
function squatShape(load: LowerLoad): { lean: number; back: number } {
  switch (load) {
    case 'low_bar':
      return { lean: 0.84, back: 0.235 };
    case 'back_bar':
      return { lean: 0.6, back: 0.15 };
    case 'front_bar':
    case 'cross_arm_bar':
    case 'zombie_bar':
    case 'smith_front':
      return { lean: 0.27, back: 0.115 };
    case 'overhead_bar':
    case 'overhead_dowel':
    case 'overhead_dumbbells':
      return { lean: 0.3, back: 0.13 };
    case 'smith_back':
      return { lean: 0.4, back: 0.16 };
    case 'reach':
      return { lean: 0.5, back: 0.17 };
    case 'dumbbells':
    case 'kettlebells':
      return { lean: 0.42, back: 0.14 };
    default:
      return { lean: 0.32, back: 0.13 };
  }
}

const SLANT = { tilt: 0.34, footY: 0.118, footZ: -0.075 } as const;
const HEEL_BLOCK = { top: 0.05, footY: 0.04 } as const;
const PAD_TOP = 0.05;
const SPANISH_POST_Z = 1.15;

/**
 * Every two-legged squat. The hips drop between feet that never move while the load stays over
 * them; the spec says what is carried, how wide the feet are and what they stand on.
 */
export function evalSquat(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = repOf(spec, ctx);
  const load = spec.load ?? 'reach';
  const shape = squatShape(load);
  const raised = spec.heels === 'slant' || spec.heels === 'block';
  const stance = spec.stanceHalf ?? 0.21;
  const wide = stance > 0.3;
  const turnOut = wide ? 0.72 : stance < 0.15 || raised ? 0.05 : 0.3;
  const smith = load === 'smith_back' || load === 'smith_front';

  const base = { y: 0, z: smith ? 0.16 : 0.04, pitch: 0 };
  if (spec.heels === 'slant') Object.assign(base, { y: SLANT.footY, z: SLANT.footZ, pitch: 0.354 });
  if (spec.heels === 'block') Object.assign(base, { y: HEEL_BLOCK.footY, pitch: 0.2 });
  if (spec.heels === 'pad') Object.assign(base, { y: PAD_TOP, z: -0.06 });

  const box = spec.box ?? false;
  const lean = spec.torsoLean ?? shape.lean * (raised ? 0.62 : wide ? 0.75 : 1) + (box ? 0.14 : 0);
  const back = shape.back * (raised ? 0.55 : wide ? 0.85 : 1) + (box ? 0.13 : 0);
  const top = base.y + standHeight(stance, 0.03);
  const bottom = box ? 0.575 : top - 0.425 * (spec.rom ?? 1);
  const y = lerp(top, bottom, d);
  const tilt = 0.04 + (lean - 0.04) * d;
  // Hips start over the ankles and travel back, except on fixed rails, where the bar cannot move.
  let z = base.z - 0.03 - back * d;
  if (smith) z = base.z - 0.1 - back * d;
  if (load === 'landmine_chest' || load === 'landmine_shoulder') {
    // The bar swings on an arc, so the chest follows its end back and down.
    const tip = y + 0.44 * Math.cos(tilt) - 0.04;
    z = LANDMINE_PIVOT_Z - landmineRun(tip) - 0.2 - 0.44 * Math.sin(tilt);
    base.z = -0.13;
  }

  const pose = trunkPose(y, z, tilt);
  setStance(pose, stance, base.z, turnOut, base.y, base.pitch);

  if (spec.heels === 'slant') eq.use('slantBoard');
  if (spec.heels === 'pad') eq.use('balancePad');
  if (spec.heels === 'block') {
    placeBlocks(eq, [{ x: 0, z: base.z - 0.1, top: HEEL_BLOCK.top, width: 0.56, depth: 0.16 }]);
  }
  if (box) eq.use('plyoBox').root.position.z = base.z - 0.03 - back - 0.14;

  if (load === 'smith_back' || load === 'smith_front') {
    // Rails are fixed, so the trunk slides under the bar until the bar is back on its line.
    const bar = onChest(pose, 0, 0.05, load === 'smith_back' ? -0.095 : 0.125);
    const shift = (load === 'smith_back' ? -0.03 : 0.1) - bar.z;
    for (const part of [pose.pelvis, pose.ribcage, pose.head]) part.z += shift;
    if (box) eq.use('plyoBox').root.position.z = -0.33;
  }

  if (spec.pins) {
    const rack = eq.use('smithRack');
    const bar = onChest(pose, 0, 0.05, -0.095);
    applyLoad(eq, pose, 'smith_back');
    rack.root.position.z = bar.z - 0.04;
    rack.safetyPins.visible = true;
    // The pins stop the bar at the bottom of the rep: their top sits 0.583 m up as built.
    const lowest = onChest(trunkPose(bottom, 0, lean), 0, 0.05, -0.095).y;
    rack.safetyPins.position.y = lowest - 0.6;
  } else {
    applyLoad(eq, pose, load, { side: spec.side, depth: d });
  }

  if (spec.kneeBand) bandAroundKnees(eq, pose);
  if (spec.barBands) bandsFromBar(eq, eq.barbell.position, base.z + 0.06);
  return { pose, phaseIndex, contraction01: d, cycle01: ctx.cycle01 };
}

/** Landmine held at arm's length between wide feet. */
export function evalLandmineHang(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { depth: d, phaseIndex } = repOf(spec, ctx);
  const hinge = spec.posture === 'landmine_sumo_deadlift';
  const stance = 0.37;
  const top = standHeight(stance, 0.05);
  const pose = trunkPose(
    top - (hinge ? 0.3 : 0.4) * d,
    -0.02 - (hinge ? 0.24 : 0.12) * d,
    0.05 + (hinge ? 0.72 : 0.3) * d,
  );
  setStance(pose, stance, 0.05, 0.7);
  hangArms(pose, 0.05, 0.05);
  const tip = pose.handL.clone().lerp(pose.handR, 0.5);
  landmineTo(ctx.eq, tip, 1.53);
  for (const side of ['L', 'R'] as const) {
    pose[`handGripAxis${side}`] = v(signOf(side) * 0.3, 0, 1).normalize();
  }
  return { pose, phaseIndex, contraction01: d, cycle01: ctx.cycle01 };
}

/** Low cable held at the hips with long arms, so the pull hangs from the waist like a belt. */
export function evalCableBeltSquat(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = repOf(spec, ctx);
  const stance = 0.25;
  const top = standHeight(stance, 0.05);
  const pose = trunkPose(top - 0.42 * d, -0.04 - 0.16 * d, -0.02 + 0.32 * d);
  setStance(pose, stance, 0.05, 0.35);
  hangArms(pose, 0.095, 0.1);
  eq.cableTower.visible = true;
  eq.cableTower.position.z = -0.32;
  eq.cableVGrip.visible = true;
  const grip = pose.handL.clone().lerp(pose.handR, 0.5);
  eq.cableVGrip.position.copy(toTowerLocal(eq, grip));
  eq.cableVGrip.rotation.x = 0.9;
  eq.cableStack.position.y = 0.72 - 0.3 * d;
  positionCableStrands(eq.cableStrands, [
    v(0, 0.2, 0.98),
    toTowerLocal(eq, grip.clone().add(v(0, -0.07, 0.09))),
  ]);
  return { pose, phaseIndex, contraction01: d, cycle01: ctx.cycle01 };
}

/** Back against the wall, thighs level. One leg may reach out straight instead of standing. */
export function evalWallSit(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  eq.use('studioWall');
  const breathe = Math.sin(ctx.cycle01 * Math.PI * 2);
  const pose = trunkPose(0.475, -0.27, 0);
  pose.ribcage.z += 0.006 * breathe;
  const footZ = 0.15;
  setStance(pose, 0.15, footZ, 0.05);
  if (spec.side) {
    const stand = spec.side;
    const free = stand === 'L' ? 'R' : 'L';
    const s = signOf(stand);
    setFoot(pose, stand, v(s * 0.1, 0, footZ), v(s * 0.05, 0, 1), v(0, 0.2, 1));
    const lift = 0.006 * breathe;
    setFoot(pose, free, v(-s * 0.13, 0.47 + lift, 0.53), v(0, 0.95, 0.2), v(0, 1, 0.1));
  }
  if (spec.load) applyLoad(eq, pose, spec.load, {});
  else {
    for (const side of ['L', 'R'] as const) {
      const s = signOf(side);
      palmOn(pose, side, v(s * 0.3, 0.62, -0.36), v(0, -1, 0), v(0, 0, 1), v(s, -0.1, 0.4));
    }
  }
  return { pose, phaseIndex: ctx.phaseIndex, contraction01: 0.8, cycle01: ctx.cycle01 };
}

/**
 * Spanish squat: a band from a post ahead pulls the knees forward from behind, so the hips can sit
 * far back over upright shins.
 */
export function evalSpanishSquat(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = repOf(spec, ctx);
  const drop = 0.37 * (spec.rom ?? 1);
  const pose = trunkPose(0.855 - drop * d, -0.03 - 0.37 * d, 0.03 + 0.12 * d);
  setStance(pose, 0.17, 0.02, 0.1);
  eq.pullupRig.visible = true;
  eq.pullupRig.position.z = SPANISH_POST_Z;
  const single = spec.side;
  if (single) {
    const free = single === 'L' ? 'R' : 'L';
    const s = signOf(single);
    setFoot(pose, single, v(s * 0.1, 0, 0.02), v(0, 0, 1), v(0, 0.1, 1));
    setFoot(pose, free, v(-s * 0.13, 0.3, 0.3), v(0, 0.75, 0.6), v(0, 0.7, 0.7));
  }
  applyLoad(eq, pose, spec.load ?? 'reach', { depth: d });
  if (single) {
    const post = v(-signOf(single) * 0.63, 0.48, SPANISH_POST_Z);
    positionBandBehindKnee(eq.use('resistanceBand'), pose, single, post);
  } else {
    bandBehindKnees(eq, pose, SPANISH_POST_Z);
  }
  return { pose, phaseIndex, contraction01: d, cycle01: ctx.cycle01 };
}

/** The band goes round the backs of both knees and forward to a post on each side. */
export function bandBehindKnees(eq: EquipmentSet, pose: RigPose, postZ: number) {
  const rig = solveRig(pose);
  const back = (side: Side) =>
    rig[side].knee
      .clone()
      .addScaledVector(rig[side].legFront, -0.03)
      .add(v(signOf(side) * 0.07, -0.02, -0.045));
  bandThrough(eq, [v(0.63, 0.48, postZ), back('L'), back('R'), v(-0.63, 0.48, postZ)]);
}
