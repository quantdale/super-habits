import { easeInOut, type ExerciseAnimContext } from '@/reboot/workout/studio3d/poseHelpers';
import { showTurfTrack } from '@/reboot/workout/studio3d/animations/builders/common';
import type { LowerSpec } from '@/reboot/workout/studio3d/animations/builders/lowerMotion';
import {
  LANDMINE_PIVOT_Z,
  applyLoad,
  landmineAround,
  landmineRun,
  underRail,
} from '@/reboot/workout/studio3d/animations/builders/lower/loads';
import { holdSupport } from '@/reboot/workout/studio3d/animations/builders/lower/extraLoads';
import { repOf } from '@/reboot/workout/studio3d/animations/builders/lower/squats';
import {
  clamp,
  bandThrough,
  lerp,
  onChest,
  onToes,
  placeBlocks,
  setFoot,
  setHand,
  setTrunk,
  standHeight,
  trunkPose,
  type Phase,
  v,
} from '@/reboot/workout/studio3d/animations/builders/lower/shared';

const KNEE_AHEAD = v(0, 0.1, 1);
/** The trailing knee drops toward the floor. */
const KNEE_DOWN = v(0, -0.9, 0.4);
/** Half the sideways distance between the feet of a split stance. */
const TRACK = 0.12;
const PLATFORM = 0.13;

/** Eases from 0 to 1 while `t` runs from `from` to `to`. */
const during = (t: number, from: number, to: number) => easeInOut((t - from) / (to - from));

/** Feet stay put, left foot ahead, and the hips drop straight down between them. */
export function evalSplitSquat(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const rep = repOf(spec, ctx);
  const { phaseIndex } = rep;
  const d = rep.depth * (spec.rom ?? 1);
  const lift = spec.platform ? PLATFORM : 0;
  const lean = spec.torsoLean ?? 0.12;
  if (spec.support) {
    // Short stagger beside a chair: a few centimetres of bend, back heel just off the floor.
    const pose = trunkPose(lerp(0.856, 0.5, d), 0.03, 0.03 + lean * d);
    setFoot(pose, 'L', v(0.1, 0, 0.17), undefined, KNEE_AHEAD);
    const back = onToes(-0.1, 0.03, 0.14 + 0.6 * d);
    setFoot(pose, 'R', back.at, back.toe, KNEE_AHEAD);
    applyLoad(eq, pose, 'arms_at_sides');
    holdSupport(eq, pose, spec.support, { one: 'R', x: 0.46, z: 0.1 });
    return { pose, phaseIndex, contraction01: d, cycle01: ctx.cycle01 };
  }
  const [top, bottom] = lift ? [0.83, 0.46] : [0.79, spec.isHold ? 0.575 : 0.5];
  const pose = trunkPose(lerp(top, bottom, d), lift ? 0.05 * d : 0, 0.03 + lean * d);
  if (spec.load === 'smith_back') underRail(pose, 'smith_back', -0.08);
  setFoot(pose, 'L', v(TRACK, lift, 0.36), undefined, KNEE_AHEAD);
  const back = onToes(-TRACK, lift ? -0.32 : -0.24, 0.62);
  setFoot(pose, 'R', back.at, back.toe, KNEE_DOWN);
  if (lift) placeBlocks(eq, [{ x: TRACK, z: 0.42, top: lift, width: 0.36, depth: 0.36 }]);
  applyLoad(eq, pose, spec.load ?? 'hands_on_hips', {
    side: spec.side,
    depth: d,
    landminePivotZ: 1.5,
  });
  return { pose, phaseIndex, contraction01: d, cycle01: ctx.cycle01 };
}

/** Split squat with the back foot laces-down on a bench. */
export function evalBulgarian(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = repOf(spec, ctx);
  eq.flatBench.visible = true;
  eq.flatBench.rotation.y = Math.PI / 2;
  eq.flatBench.position.z = -0.56;
  const lean = spec.torsoLean ?? 0.2;
  const lift = spec.platform ? 0.09 : 0;
  const pose = trunkPose(lerp(0.78 + lift, 0.465, d), 0.04 - 0.05 * d, 0.05 + lean * d);
  if (lift) placeBlocks(eq, [{ x: 0.13, z: 0.42, top: lift, width: 0.34, depth: 0.38 }]);
  if (spec.load === 'smith_back') underRail(pose, 'smith_back', -0.08);
  setFoot(pose, 'L', v(0.13, lift, spec.load === 'smith_back' ? 0.4 : 0.36), undefined, KNEE_AHEAD);
  setFoot(pose, 'R', v(-0.13, 0.5, -0.45), v(0, -0.22, -0.975), v(0, -0.85, 0.5));
  applyLoad(eq, pose, spec.load ?? 'hands_on_hips', {
    side: spec.side,
    depth: d,
    landminePivotZ: 1.62,
  });
  return { pose, phaseIndex, contraction01: d, cycle01: ctx.cycle01 };
}

/**
 * From a tall stand the right foot steps back, straight or crossed behind, and returns. The left
 * foot never moves. `platform` starts the rep on a low block, so the back knee drops below it.
 */
export function evalReverseLunge(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = repOf(spec, ctx);
  const curtsy = spec.posture === 'curtsy_lunge';
  const lift = spec.platform ? PLATFORM : 0;
  const frontZ = 0.26;
  const step = during(d, 0.02, 0.7);
  const drop = during(d, 0.12, 1);
  const reach = curtsy ? 0.56 : 0.68;

  const y = lerp(standHeight(TRACK, 0.03) + lift, lift ? 0.5 : 0.5, drop);
  // A landmine is met with a slight forward lean from the start.
  const lean = (spec.load === 'landmine_chest' ? 0.17 : 0.05) + (spec.torsoLean ?? 0.2) * drop;
  let z = frontZ - 0.03 - (curtsy ? 0.24 : 0.3) * during(d, 0, 1);
  if (spec.load === 'landmine_chest') {
    const tip = y + 0.44 * Math.cos(lean) - 0.04;
    z = LANDMINE_PIVOT_Z + 0.24 - landmineRun(tip) - 0.2 - 0.44 * Math.sin(lean);
  }
  const pose = trunkPose(y, z, lean, curtsy ? 0.03 * drop : 0);
  if (spec.load === 'smith_back') underRail(pose, 'smith_back', 0.0);
  setFoot(pose, 'L', v(TRACK, lift, frontZ), undefined, v(curtsy ? 0.12 : 0, 0.1, 1));

  const pitch = 0.62 * during(d, 0.05, 0.5);
  const landed = onToes(-TRACK, frontZ + 0.177 - reach, 0.62).at;
  const at = v(
    // A gliding foot goes straight back first, so its disc clears the standing foot.
    lerp(-TRACK, curtsy ? 0.34 : -TRACK, spec.slider ? step ** 2 : step),
    lerp(lift, landed.y, step) + 0.07 * Math.sin(Math.PI * step),
    lerp(frontZ, landed.z, step),
  );
  if (spec.slider) {
    // The ball of the foot never leaves its floor-slider disc flat on the floor.
    const ball = onToes(at.x, at.z + 0.177, lerp(0.2, 0.62, step));
    at.y = ball.at.y + 0.008;
    const sliders = eq.use('floorSliders');
    sliders.discL.visible = false;
    sliders.discR.visible = true;
    sliders.discR.position.set(at.x, 0, at.z + 0.13);
  }
  const cross = curtsy ? 0.35 * step : 0;
  setFoot(pose, 'R', at, v(cross, -Math.sin(pitch), Math.cos(pitch)), v(cross * 1.2, -0.85, 0.5));
  if (spec.load === 'landmine_chest') pose.kneePoleR.set(0, -0.6, 0.8).normalize();
  if (d < 0.5) pose.kneePoleR.lerp(v(0, 0.1, 1), 1 - d * 2).normalize();

  if (lift) placeBlocks(eq, [{ x: 0, z: frontZ + 0.06, top: lift, width: 0.52, depth: 0.34 }]);
  applyLoad(eq, pose, spec.load ?? 'hands_on_hips', {
    side: spec.side,
    depth: d,
    landminePivotZ: LANDMINE_PIVOT_Z + 0.24,
  });
  return { pose, phaseIndex, contraction01: d, cycle01: ctx.cycle01 };
}

/** From a tall stand the left foot strides ahead, then pushes the body back to the start. */
export function evalForwardLunge(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = repOf(spec, ctx);
  const lift = spec.platform ? PLATFORM : 0;
  const homeZ = -0.34;
  const step = during(d, 0.02, 0.68);
  const drop = during(d, 0.15, 1);
  const pose = trunkPose(
    lerp(standHeight(TRACK, 0.03), lift ? 0.47 : 0.5, drop),
    homeZ + 0.02 + (lift ? 0.4 : 0.36) * during(d, 0, 1),
    0.04 + 0.1 * drop,
  );
  const frontZ = lerp(homeZ, homeZ + 0.74, step);
  const swing = Math.sin(Math.PI * step);
  setFoot(
    pose,
    'L',
    v(TRACK, lift * during(step, 0.2, 0.8) + 0.1 * swing, frontZ),
    v(0, 0.35 * swing * step, 1),
    KNEE_AHEAD,
  );
  const back = onToes(-TRACK, homeZ + 0.177, 0.66 * during(d, 0.2, 0.8));
  const knee = v(0, lerp(0.1, -0.9, d), lerp(1, 0.4, d));
  setFoot(pose, 'R', back.at, back.toe, knee);
  if (lift) placeBlocks(eq, [{ x: TRACK, z: 0.46, top: lift, width: 0.36, depth: 0.36 }]);
  applyLoad(eq, pose, spec.load ?? 'hands_on_hips', { side: spec.side, depth: d });
  return { pose, phaseIndex, contraction01: d, cycle01: ctx.cycle01 };
}

/**
 * Two full strides per loop down the turf. The figure stays in view while the lane, and every
 * planted foot with it, travels backward at the same speed.
 */
export function evalWalkingLunge(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const stride = 0.72;
  // Loop starts tall between two strides; each stride runs from one low point to the next.
  const strides = ctx.cycle01 * 2 + 0.5;
  const index = Math.floor(strides);
  const u = strides - index;
  const travel = 0.3 * u + 0.7 * easeInOut(u);
  const height = Math.sin(Math.PI * u);
  const swinging = index % 2 === 0 ? 'R' : 'L';
  const planted = swinging === 'R' ? 'L' : 'R';
  const sideX = (side: 'L' | 'R') => (side === 'L' ? TRACK : -TRACK);

  const lean = spec.torsoLean ?? 0;
  const pose = trunkPose(0.5 + 0.345 * height ** 0.9, 0, 0.1 + lean - (0.04 + 0.4 * lean) * height);
  // Planted ahead at the low point, then left behind as the hips pass over it.
  const pitch = 0.64 * during(u, 0.5, 1);
  const flatZ = stride * (0.5 - travel);
  const foot = onToes(sideX(planted), flatZ + 0.177, pitch);
  setFoot(pose, planted, foot.at, foot.toe, v(0, 0.1 - 1 * during(u, 0.5, 1), 1 - 0.55 * u));

  const swing = during(u, 0, 0.84);
  const start = onToes(sideX(swinging), stride * (-0.5 - travel) + 0.177, 0.64);
  const landing = stride * (1.5 - travel);
  const pitchDown = 0.64 * (1 - during(u, 0, 0.45));
  const toeUp = 0.3 * Math.sin(Math.PI * clamp((u - 0.45) / 0.42, 0, 1));
  setFoot(
    pose,
    swinging,
    v(
      sideX(swinging),
      start.at.y * (1 - during(u, 0.1, 0.8)) + 0.13 * Math.sin(Math.PI * clamp(u / 0.84, 0, 1)),
      lerp(start.at.z, landing, swing),
    ),
    v(0, -Math.sin(pitchDown) + toeUp, 1),
    v(0, -0.9 + 1 * during(u, 0, 0.4), 0.45 + 0.55 * during(u, 0, 0.4)),
  );

  const turf = showTurfTrack(eq);
  const spacing = stride / 2;
  const scrolled = stride * (index + travel);
  turf.stripes.forEach((stripe, i) => {
    const span = turf.stripes.length * spacing;
    const z = (((i * spacing - scrolled) % span) + span) % span;
    stripe.position.set(0, 0.0035, z - span / 2);
  });
  applyLoad(eq, pose, spec.load ?? 'hands_on_hips', { side: spec.side });

  const t = (ctx.cycle01 * 2) % 1;
  const phaseIndex: Phase = t < 0.36 ? 0 : t < 0.58 ? 1 : t < 0.86 ? 2 : 3;
  return { pose, phaseIndex: phaseIndex, contraction01: 1 - height, cycle01: t };
}

/** Over the bent leg in the frontal plane: hips sit back over one foot, the other leg is long. */
export function evalLateralLunge(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  if (spec.side === undefined && spec.posture === 'side_to_side_lunge') {
    // Feet stay wide while the hips glide from one side to the other.
    const t = ctx.cycle01;
    const wave = Math.sin(t * Math.PI * 2);
    const glide = Math.sign(wave) * Math.abs(wave) ** 0.8;
    const low = easeInOut(Math.abs(glide));
    const pose = trunkPose(
      0.7 - 0.2 * low * (spec.rom ?? 1),
      -0.1 - 0.12 * low,
      0.3 + 0.24 * low,
      0.35 * glide,
    );
    setFoot(pose, 'L', v(0.5, 0, 0.04), v(0.08, 0, 1), v(0.12, 0.1, 1));
    setFoot(pose, 'R', v(-0.5, 0, 0.04), v(-0.08, 0, 1), v(-0.12, 0.1, 1));
    applyLoad(eq, pose, spec.load ?? 'reach', { depth: 1 });
    // A snowboarder rides side-on and looks along the board.
    if (spec.load === 'arms_out') pose.headForward = v(0.9, -0.1, 0.42).normalize();
    const phaseIndex: Phase = t < 0.17 ? 0 : t < 0.33 ? 1 : t < 0.67 ? 2 : t < 0.9 ? 3 : 2;
    return {
      pose,
      phaseIndex: phaseIndex,
      contraction01: low,
      cycle01: ctx.cycle01,
    };
  }

  const { depth: d, phaseIndex } = repOf(spec, ctx);
  const steps = spec.stepOut ?? false;
  const [outside, trailing] = [0.5, -0.44];
  const step = steps ? during(d, 0.02, 0.66) : 1;
  const drop = during(d, steps ? 0.2 : 0, 1);
  const footL = lerp(trailing + 0.2, outside, step);
  const standX = steps ? trailing + 0.1 : 0.03;
  const top = steps ? standHeight(0.1, 0.03) : standHeight(0.47, 0.03);
  const x = lerp(standX, 0.35, during(d, 0, 1));
  const pose = trunkPose(lerp(top, 0.48, drop), -0.22 * drop, 0.05 + 0.5 * drop, x);
  setFoot(
    pose,
    'L',
    v(footL, steps ? 0.09 * Math.sin(Math.PI * step) : 0, 0.05),
    v(0.06, 0, 1),
    v(0.1, 0.1, 1),
  );
  setFoot(pose, 'R', v(trailing, 0, 0.05), v(-0.03, 0, 1), v(-0.05, 0.1, 1));
  applyLoad(eq, pose, spec.load ?? 'reach', { side: spec.side, depth: d });
  return { pose, phaseIndex, contraction01: d, cycle01: ctx.cycle01 };
}

/** Very wide feet, one hip dropped right over its heel while the long leg turns its toes up. */
export function evalCossack(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  // One rep to each side per loop.
  const half = (ctx.cycle01 * 2) % 1;
  const s = spec.side || ctx.cycle01 < 0.5 ? 1 : -1;
  let d = half < 0.4 ? during(half, 0, 0.4) : half < 0.56 ? 1 : 1 - during(half, 0.56, 0.94);
  let phaseIndex: Phase = half < 0.38 ? 0 : half < 0.57 ? 1 : half < 0.9 ? 2 : 3;
  // With a `side` every rep goes to the left, and `side` is where a single weight sits.
  if (spec.side) ({ depth: d, phaseIndex } = repOf(spec, ctx));
  const wide = 0.56;
  const wedge = spec.heels === 'slant';
  const landmine = spec.load === 'landmine_chest';
  const pose = trunkPose(
    lerp(standHeight(wide, 0.03), 0.36, d),
    -0.13 * d,
    0.05 + (spec.load === 'back_bar' ? 0.5 : 0.36) * d,
    s * 0.4 * d,
  );
  if (wedge) pose.pelvis.y = lerp(pose.pelvis.y + 0.03, 0.45, d);
  if (wedge) setTrunk(pose, pose.pelvis.y, -0.1 - 0.08 * d, 0.05 + 0.22 * d, 0.4 * d);
  const footZ = landmine ? -0.1 : 0.02;
  if (landmine) {
    // The chest stays on the arc of the bar, whose far end is fixed ahead of the middle.
    const tip = onChest(pose, 0, -0.05, 0.19);
    const run = landmineRun(tip.y);
    const shift = LANDMINE_PIVOT_Z - Math.sqrt(run ** 2 - tip.x ** 2) - tip.z;
    for (const part of [pose.pelvis, pose.ribcage, pose.head]) part.z += shift;
  }
  const [bent, long] = s > 0 ? (['L', 'R'] as const) : (['R', 'L'] as const);
  if (wedge) {
    setFoot(pose, bent, v(wide, 0.118, -0.075), v(0.1, -0.354, 1), v(0.2, 0.1, 1));
    const { root } = eq.use('slantBoard');
    root.position.x = wide;
    root.scale.x = 0.6;
  } else setFoot(pose, bent, v(s * wide, 0, footZ), v(s * 0.4, 0, 1), v(s * 0.55, 0.15, 1));
  const turn = during(d, 0.15, 0.9);
  setFoot(
    pose,
    long,
    v(-s * (wide - 0.04 * turn), 0.056 * turn, footZ),
    v(-s * lerp(0.4, 0.2, turn), 1.6 * turn, 1),
    v(-s * 0.1, lerp(0.1, 0.9, turn), 1),
  );
  applyLoad(eq, pose, spec.load ?? 'reach', { side: spec.side, depth: d });
  if (landmine) landmineAround(eq, pose.handL.clone().lerp(pose.handR, 0.5), LANDMINE_PIVOT_Z);
  if (spec.band === 'underfoot') {
    // One long loop: under the working foot, up both sides of the chest and behind the neck.
    const foot = pose.footL.clone().add(v(0, 0.012, 0.05));
    bandThrough(eq, [
      foot,
      onChest(pose, 0.12, -0.05, 0.14),
      onChest(pose, 0, 0.115, -0.06),
      onChest(pose, -0.12, -0.05, 0.14),
      foot,
    ]);
    for (const side of ['L', 'R'] as const) {
      const q = side === 'L' ? 1 : -1;
      setHand(pose, side, onChest(pose, q * 0.12, -0.07, 0.165), v(q * 0.6, -0.8, 0));
      pose[`handPosture${side}`] = 'fist';
    }
  }
  return {
    pose,
    phaseIndex: phaseIndex,
    contraction01: d,
    cycle01: ctx.cycle01,
  };
}

/** The right leg swings from a forward lunge to a reverse lunge without touching down between. */
export function evalPendulumLunge(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const t = ctx.cycle01;
  // +1 with the moving foot planted ahead, -1 with it planted behind, 0 as it passes through.
  const wave = Math.sin(t * Math.PI * 2);
  const reach = Math.sign(wave) * easeInOut(Math.min(1, Math.abs(wave) * 1.12));
  const ahead = Math.max(0, reach);
  const behind = Math.max(0, -reach);
  const low = Math.max(ahead, behind) ** 1.5;
  const pose = trunkPose(
    0.862 - 0.355 * low,
    0.36 * ahead - 0.32 * behind,
    0.05 + 0.07 * ahead + 0.16 * behind,
  );

  const pitch = 0.64 * ahead;
  const stance = onToes(TRACK, 0.02 + 0.177, pitch);
  setFoot(pose, 'L', stance.at, stance.toe, v(0, 0.1 - ahead, 1 - 0.55 * ahead));
  const trail = onToes(-TRACK, 0, 0.62);
  setFoot(
    pose,
    'R',
    v(
      -TRACK,
      0.15 * (1 - Math.abs(reach)) + trail.at.y * behind,
      0.02 + 0.74 * ahead - 0.66 * behind,
    ),
    v(0, -Math.sin(0.62 * behind) - 0.12 * (1 - Math.abs(reach)), Math.cos(0.62 * behind)),
    v(0, 0.1 - 0.95 * behind, 1 - 0.5 * behind),
  );
  applyLoad(eq, pose, spec.load ?? 'hands_on_hips', { side: spec.side });
  const phaseIndex: Phase = t < 0.34 ? 0 : t < 0.57 ? 1 : t < 0.86 ? 2 : 3;
  return {
    pose,
    phaseIndex: phaseIndex,
    contraction01: low,
    cycle01: ctx.cycle01,
  };
}
