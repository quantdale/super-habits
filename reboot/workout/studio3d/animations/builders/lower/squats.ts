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
  underRail,
  type LowerLoad,
} from '@/reboot/workout/studio3d/animations/builders/lower/loads';
import {
  bandAroundKnees,
  bandBelowKnees,
  bandThrough,
  bandsFromBar,
  lerp,
  onChest,
  onToes,
  palmOn,
  placeBlocks,
  ramp,
  setFoot,
  setStance,
  signOf,
  standHeight,
  trunkPose,
  v,
} from '@/reboot/workout/studio3d/animations/builders/lower/shared';
import type { Phase } from '@/reboot/workout/studio3d/animations/builders/lower/shared';
import {
  bandsFromAbove,
  chainsFromBar,
  holdSupport,
} from '@/reboot/workout/studio3d/animations/builders/lower/extraLoads';
import { showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';

export type Rep = { depth: number; phaseIndex: 0 | 1 | 2 | 3 };

/** How deep the figure is now, 0 standing to 1 at the bottom. */
export function repOf(spec: LowerSpec, ctx: ExerciseAnimContext): Rep {
  if (spec.isHold) {
    const depth = 1 + 0.012 * Math.sin(ctx.cycle01 * Math.PI * 2);
    return { depth, phaseIndex: spec.holdPhase ?? 1 };
  }
  if (spec.fromBottom) {
    // Starts at the bottom: settle, stand, lock out, lower again.
    const t = ctx.cycle01;
    const depth = keyframes(t, [
      [0, 1],
      [0.24, 1],
      [0.44, 0],
      [0.56, 0],
      [0.92, 1],
    ]);
    return { depth, phaseIndex: t < 0.24 ? 0 : t < 0.44 ? 1 : t < 0.57 ? 2 : 3 };
  }
  if (spec.pulse) {
    // Never quite stands up: the top of the pulse keeps the thighs loaded.
    const t = ctx.cycle01;
    const depth = 0.42 + 0.58 * (0.5 - 0.5 * Math.cos(t * Math.PI * 2));
    return { depth, phaseIndex: t < 0.1 || t > 0.9 ? 0 : t < 0.4 ? 1 : t < 0.62 ? 2 : 3 };
  }
  if (spec.dropIn) {
    // Free fall into the catch, a hard stop, then an ordinary stand.
    const t = ctx.cycle01;
    const depth = keyframes(t, [
      [0, 0],
      [0.2, 0],
      [0.31, 1],
      [0.62, 1],
      [0.85, 0],
    ]);
    return { depth, phaseIndex: t < 0.19 ? 0 : t < 0.31 ? 1 : t < 0.63 ? 2 : 3 };
  }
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
    case 'ssb':
      return { lean: 0.42, back: 0.15 };
    case 'drop_bar':
      return { lean: 0.62, back: 0.18 };
    case 'crossed_arms':
    case 'arms_out':
      return { lean: 0.5, back: 0.15 };
    case 'hoods':
      return { lean: 0.55, back: 0.16 };
    default:
      return { lean: 0.32, back: 0.13 };
  }
}

const SLANT = { tilt: 0.34, footY: 0.118, footZ: -0.075 } as const;
const HEEL_BLOCK = { top: 0.05, footY: 0.04 } as const;
const PAD_TOP = 0.05;
/** Hip height when seated on each kind of box. */
const SEAT = { box: 0.575, chair: 0.565, high: 0.69 } as const;

/** Good morning and squat depth through a Kang squat. `back` returns through the hinge as well. */
function kangRep(t: number, style: 'back' | 'up') {
  const back = style === 'back';
  const hinge = ramp(
    t,
    back
      ? [
          [0, 0],
          [0.24, 1],
          [0.27, 1],
          [0.42, 0],
          [0.5, 0],
          [0.66, 1],
          [0.9, 0],
        ]
      : [
          [0, 0],
          [0.28, 1],
          [0.31, 1],
          [0.48, 0],
        ],
  );
  const squat = ramp(
    t,
    back
      ? [
          [0.27, 0],
          [0.42, 1],
          [0.5, 1],
          [0.66, 0],
        ]
      : [
          [0.31, 0],
          [0.48, 1],
          [0.57, 1],
          [0.82, 0],
        ],
  );
  const steps = back ? [0.26, 0.5, 0.68] : [0.3, 0.56, 0.82];
  const phaseIndex: Phase = t < steps[0] ? 0 : t < steps[1] ? 1 : t < steps[2] ? 2 : 3;
  return { hinge, squat, phaseIndex };
}
const SPANISH_POST_Z = 1.15;

/**
 * Every two-legged squat. The hips drop between feet that never move while the load stays over
 * them; the spec says what is carried, how wide the feet are and what they stand on.
 */
export function evalSquat(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const kang = spec.kang ? kangRep(ctx.cycle01, spec.kang) : undefined;
  const { depth: d, phaseIndex } = kang
    ? { depth: kang.squat, phaseIndex: kang.phaseIndex }
    : repOf(spec, ctx);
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

  const box = !!spec.box;
  const lean = spec.torsoLean ?? shape.lean * (raised ? 0.62 : wide ? 0.75 : 1) + (box ? 0.14 : 0);
  const back = shape.back * (raised ? 0.55 : wide ? 0.85 : 1) + (box ? 0.13 : 0);
  const landmine = load === 'landmine_chest' || load === 'landmine_shoulder';
  // Raised heels lift the chest, so the knees stay soft to keep the landmine plate off the arms.
  const top = (landmine ? 0 : base.y) + standHeight(stance, 0.03);
  const seat = SEAT[spec.box === true || !spec.box ? 'box' : spec.box];
  const bottom = box ? seat : top - 0.425 * (spec.rom ?? 1);
  const hinge = kang?.hinge ?? 0;
  const y = lerp(top, bottom, d) - 0.09 * hinge;
  const tilt = 0.04 + (lean - 0.04) * d + (load === 'front_bar' ? 0.95 : 1.1) * hinge;
  // Hips start over the ankles and travel back, except on fixed rails, where the bar cannot move.
  let z = base.z - 0.03 - back * d * Math.min(1, spec.rom ?? 1) ** 0.5 - 0.27 * hinge;
  if (smith) z = base.z - 0.1 - back * d;
  if (landmine) {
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
  if (spec.stagger) {
    // The helper foot slides ahead onto its heel, so the tucked left leg does most of the work.
    setFoot(pose, 'L', v(stance, base.y, base.z - 0.06), undefined, v(0.05, 0.1, 1));
    setFoot(pose, 'R', v(-stance, 0.02, base.z + 0.26), v(0, 0.35, 1), v(-0.05, 0.2, 1));
  }
  const seatZ = base.z - 0.03 - back - 0.14;
  if (spec.box === 'chair') showOddPart(eq, 'chair').position.z = seatZ - 0.05;
  else if (box) {
    const { root } = eq.use('plyoBox');
    root.position.z = seatZ;
    if (spec.box === 'high') root.scale.y = 1.23;
  }

  if (load === 'smith_back' || load === 'smith_front') {
    underRail(pose, load, load === 'smith_back' ? -0.03 : 0.1);
    if (box) eq.use('plyoBox').root.position.z = -0.33;
  }

  if (spec.pins) {
    const rack = eq.use('smithRack');
    const front = load === 'front_bar';
    const ahead = front ? 0.125 : -0.095;
    const bar = onChest(pose, 0, 0.05, ahead);
    applyLoad(eq, pose, front ? 'smith_front' : 'smith_back');
    rack.root.position.z = bar.z - 0.04;
    rack.safetyPins.visible = true;
    // The pins stop the bar at the bottom of the rep: their top sits 0.583 m up as built.
    const lowest = onChest(trunkPose(bottom, 0, lean), 0, 0.05, ahead).y;
    rack.safetyPins.position.y = lowest - 0.6;
    // For an overcoming hold the pins sit on top of the bar instead.
    if (spec.pins === 'above') rack.safetyPins.position.y = bar.y - 0.525;
  } else {
    applyLoad(eq, pose, load, { side: spec.side, depth: d, grip: spec.grip });
  }

  if (spec.support) holdSupport(eq, pose, spec.support);
  if (spec.kneeBand === 'below') bandBelowKnees(eq, pose);
  else if (spec.kneeBand) bandAroundKnees(eq, pose);
  const bar = load === 'ssb' ? onChest(pose, 0, 0, -0.05) : eq.barbell.position;
  if (spec.barBands) bandsFromBar(eq, bar, base.z + 0.06);
  if (spec.chains) chainsFromBar(eq, bar);
  if (spec.reverseBands) bandsFromAbove(eq, bar, base.z - 0.1);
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
  // A shallow sit keeps the hips higher and the feet nearer the wall.
  const deep = spec.rom ?? 1;
  const pose = trunkPose(lerp(0.86, 0.475, deep), -0.27, 0);
  pose.ribcage.z += 0.006 * breathe;
  const footZ = lerp(-0.13, 0.15, Math.min(1, deep * 1.25));
  setStance(pose, 0.15, footZ, 0.05);
  let phaseIndex: Phase = spec.isHold ? (spec.holdPhase ?? 1) : ctx.phaseIndex;
  if (spec.heelMarch) {
    // Left heel up and down, a pause on both feet, then the right.
    const t = ctx.cycle01;
    const raise = (from: number) =>
      ramp(t, [
        [from, 0],
        [from + 0.14, 1],
        [from + 0.2, 1],
        [from + 0.34, 0],
      ]);
    for (const side of ['L', 'R'] as const) {
      const s = signOf(side);
      const foot = onToes(s * 0.15, footZ + 0.177, 0.62 * raise(side === 'L' ? 0.12 : 0.62));
      setFoot(pose, side, foot.at, foot.toe, v(s * 0.05, 0.1, 1));
    }
    phaseIndex = t < 0.1 ? 0 : t < 0.46 ? 1 : t < 0.62 ? 2 : 3;
  }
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
      palmOn(
        pose,
        side,
        v(s * 0.3, 0.62 + 0.385 * (1 - deep), -0.36),
        v(0, -1, 0),
        v(0, 0, 1),
        v(s, -0.1, 0.4),
      );
    }
  }
  return { pose, phaseIndex, contraction01: 0.8, cycle01: ctx.cycle01 };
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
