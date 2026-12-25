import {
  aimLeg,
  applyBarGrip,
  easeInOut,
  keyframes,
  positionBarBetween,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import type { LowerSpec } from '@/reboot/workout/studio3d/animations/builders/lowerMotion';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import {
  bandAroundKnees,
  clamp,
  dir,
  lerp,
  palmOn,
  placeBlocks,
  setFoot,
  setHand,
  signOf,
  trunkPose,
  v,
  type Phase,
} from '@/reboot/workout/studio3d/animations/builders/lower/shared';

const SIDES = ['L', 'R'] as const;
export const RIB_FLOOR = [0.13, -0.32] as const;

/** Face up with the head toward -Z. `angle` lifts the hips above the chest, in radians. */
export function faceUp(ribY: number, ribZ: number, angle: number): RigPose {
  const pose = trunkPose(0, 0, 0);
  const [s, c] = [Math.sin(angle), Math.cos(angle)];
  pose.ribcage.set(0, ribY, ribZ);
  pose.pelvis.set(0, ribY + 0.44 * s, ribZ + 0.44 * c);
  pose.torsoForward.set(0, c, -s);
  return pose;
}

export function headOnFloor(pose: RigPose) {
  pose.head.set(0, 0.14, pose.ribcage.z - 0.2);
  pose.headForward = dir(0, 0.96, 0.28);
}

/** Palms down on the floor beside the hips. */
export function armsOnFloor(pose: RigPose) {
  for (const side of SIDES) {
    const s = signOf(side);
    palmOn(pose, side, v(s * 0.3, 0.035, 0.08), v(0, 0, 1), v(0, 1, 0), v(s * 0.85, 0.16, -0.45));
  }
}

export const planted = (pose: RigPose, side: Side, x: number, z: number, turn = 0.1) => {
  const s = signOf(side);
  setFoot(pose, side, v(s * x, 0.004, z), v(s * turn, 0, 1), v(s * 0.15, 0.85, 0.5));
};

/** Heel on a surface at `top` with the toes pulled up. */
export const heelOn = (pose: RigPose, side: Side, x: number, top: number, z: number, up = 0.8) => {
  const toe = dir(0, up, Math.sqrt(1 - up * up));
  setFoot(pose, side, v(signOf(side) * x, top + 0.062 * toe.y, z), toe, v(0, 0.9, 0.4));
};

/** Free leg long and straight up over the hip. */
export const straightUp = (pose: RigPose, side: Side) =>
  aimLeg(pose, side, dir(0, 1, 0.12), dir(0, 1, 0.02), dir(0, 0.2, -0.98));

/** Free leg folded with its knee over the hip. */
export const tuckLeg = (pose: RigPose, side: Side) =>
  aimLeg(pose, side, dir(0, 1, -0.15), dir(0, -0.25, 1), dir(0, 0.85, 0.5));

function loadHips(eq: EquipmentSet, pose: RigPose, load: LowerSpec['load'], offset: number) {
  const crease = pose.pelvis
    .clone()
    .addScaledVector(pose.torsoForward, offset)
    .add(v(0, 0, 0.02));
  if (load === 'bar') {
    for (const side of SIDES) {
      const s = signOf(side);
      setHand(pose, side, crease.clone().setX(s * 0.4), v(s * 0.8, 0.45, -0.4));
    }
    eq.barbell.visible = true;
    positionBarBetween(eq.barbell, pose.handR, pose.handL);
    applyBarGrip(pose, 'pronated');
  } else {
    // One dumbbell lies across the hip crease with a hand on each end.
    crease.addScaledVector(pose.torsoForward, 0.035);
    eq.dumbbellL.visible = true;
    eq.dumbbellL.position.copy(crease);
    for (const side of SIDES) {
      const s = signOf(side);
      setHand(pose, side, crease.clone().setX(s * 0.18), v(s * 0.85, 0.2, -0.4));
    }
    applyBarGrip(pose, 'pronated');
  }
}

const liftOf = (spec: LowerSpec, ctx: ExerciseAnimContext) =>
  spec.isHold
    ? (spec.rom ?? 1) + 0.02 * Math.sin(ctx.cycle01 * Math.PI * 2)
    : 1 - ctx.depth * (spec.rom ?? 1);

/** Upper back on a bench, hips driven from near the floor to level. */
export function evalHipThrust(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const lift = liftOf(spec, ctx);
  eq.flatBench.visible = true;
  eq.flatBench.rotation.y = Math.PI / 2;
  eq.flatBench.position.z = -0.34;
  const pose = faceUp(0.52, -0.14, -0.62 + 0.68 * lift);
  const spine = pose.ribcage.clone().sub(pose.pelvis).normalize();
  pose.head
    .copy(pose.ribcage)
    .addScaledVector(spine, 0.19)
    .addScaledVector(pose.torsoForward, 0.08);
  pose.headForward = dir(0, 0.35, 0.94);

  const x = spec.kneeBand ? 0.24 : 0.18;
  planted(pose, 'L', spec.side ? 0.13 : x, 0.68, spec.kneeBand ? 0.2 : 0.1);
  if (spec.side) {
    const line = lerp(0.12, 0.3, lift);
    const leg = dir(0, Math.sin(line), Math.cos(line));
    aimLeg(
      pose,
      'R',
      leg,
      leg
        .clone()
        .add(v(0, -0.12, 0))
        .normalize(),
      dir(0, 0.95, 0.2),
    );
  } else if (spec.stagger) heelOn(pose, 'R', 0.18, 0, 0.93, 0.55);
  else planted(pose, 'R', x, 0.68, spec.kneeBand ? 0.2 : 0.1);

  if (spec.load) loadHips(eq, pose, spec.load, 0.125);
  else {
    for (const side of SIDES) {
      const s = signOf(side);
      palmOn(pose, side, v(s * 0.5, 0.475, -0.3), v(s, 0, 0.3), v(0, 1, 0), v(s * 0.6, 0.6, -0.5));
    }
  }
  if (spec.kneeBand) bandAroundKnees(eq, pose, 0.8);
  return { pose, phaseIndex: ctx.phaseIndex, contraction01: lift, cycle01: ctx.cycle01 };
}

/** Floor bridge: shoulders stay down and the hips rise to the shoulder-knee line. */
export function evalGluteBridge(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  eq.floorMat.visible = true;
  const lift = liftOf(spec, ctx);
  const raised = spec.box ? 0.36 : 0;
  const pose = faceUp(...RIB_FLOOR, (raised ? (spec.stiff ? 0.5 : 0.62) : 0.54) * lift);
  headOnFloor(pose);
  armsOnFloor(pose);

  if (spec.box && spec.frog) {
    const { root } = eq.use('plyoBox');
    root.scale.y = 0.705;
    root.position.z = 0.8;
    // Outer edges of both feet on top of the box, soles together.
    for (const side of SIDES) {
      const s = signOf(side);
      setFoot(pose, side, v(s * 0.012, raised + 0.05, 0.62), v(0, 0, 1), v(s, 0.42, 0.1));
    }
  } else if (spec.box) {
    const { root } = eq.use('plyoBox');
    root.scale.y = 0.705;
    // Nearly straight legs put the box further away.
    const far = spec.stiff ? 0.12 : 0;
    root.position.z = 0.92 + far;
    heelOn(pose, 'L', spec.side ? 0.1 : 0.15, raised, 0.8 + far);
    if (spec.side) tuckLeg(pose, 'R');
    else heelOn(pose, 'R', 0.15, raised, 0.8 + far);
  } else if (spec.frog) {
    for (const side of SIDES) {
      const s = signOf(side);
      setFoot(pose, side, v(s * 0.012, 0.056, 0.42), v(0, 0, 1), v(s, 0.42, 0.1));
    }
  } else {
    const x = spec.kneeBand ? 0.24 : 0.18;
    for (const side of SIDES) planted(pose, side, x, 0.46, spec.kneeBand ? 0.2 : 0.08);
  }

  if (spec.load) loadHips(eq, pose, spec.load, 0.118);
  if (spec.kneeBand) bandAroundKnees(eq, pose, 0.8);
  return { pose, phaseIndex: ctx.phaseIndex, contraction01: lift, cycle01: ctx.cycle01 };
}

/** Hips stay up while one knee and then the other floats over its hip. */
export function evalBridgeMarch(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  ctx.eq.floorMat.visible = true;
  const t = ctx.cycle01;
  const pose = faceUp(...RIB_FLOOR, 0.52);
  headOnFloor(pose);
  armsOnFloor(pose);
  const lifts = {
    L: keyframes(t, [
      [0, 0],
      [0.1, 0],
      [0.26, 1],
      [0.32, 1],
      [0.47, 0],
    ]),
    R: keyframes(t, [
      [0, 0],
      [0.58, 0],
      [0.74, 1],
      [0.8, 1],
      [0.95, 0],
    ]),
  };
  for (const side of SIDES) {
    const s = signOf(side);
    tuckLeg(pose, side);
    const [foot, toe] = [pose[`foot${side}`].clone(), pose[`footForward${side}`]!.clone()];
    planted(pose, side, 0.14, 0.46, 0.05);
    pose[`foot${side}`].lerp(foot, lifts[side]);
    pose[`footForward${side}`] = v(s * 0.05, 0, 1)
      .lerp(toe, lifts[side])
      .normalize();
  }
  const phaseIndex: Phase = t < 0.1 ? 0 : t < 0.47 ? 1 : t < 0.58 ? 2 : 3;
  return { pose, phaseIndex, contraction01: 1, cycle01: t };
}

/** Single-leg curl on a stability ball with the other leg pointing up. */
export function evalBallCurl(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  eq.floorMat.visible = true;
  const curl = 1 - ctx.depth;
  const ballZ = 0.84 - 0.28 * curl;
  const { root } = eq.use('swissBall');
  root.position.set(0, 0.32, ballZ);
  root.rotation.x = curl * -0.85;
  const pose = faceUp(0.13, -0.34, 0.36 + 0.26 * curl);
  headOnFloor(pose);
  armsOnFloor(pose);
  setFoot(pose, 'L', v(0.04, 0.665, ballZ - 0.08 + 0.04 * curl), v(0, 0.88, 0.48), v(0, 0.9, 0.4));
  aimLeg(pose, 'R', dir(-0.05, 1, 0.12), dir(0, 1, -0.05), dir(0, 0.4, -0.9));
  return { pose, phaseIndex: ctx.phaseIndex, contraction01: curl, cycle01: ctx.cycle01 };
}

/** Heels step away from a high bridge until the legs are nearly long, then step back in. */
export function evalHamstringWalkout(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  ctx.eq.floorMat.visible = true;
  const t = ctx.cycle01;
  // Feet take turns: each stays down while the other moves one short step.
  const at = {
    L: [0.02, 0.18, 0.34, 0.54, 0.7, 0.84],
    R: [0.1, 0.26, 0.42, 0.62, 0.77, 0.91],
  };
  const total = { L: 0, R: 0 };
  const pose = faceUp(...RIB_FLOOR, 0);
  for (const side of SIDES) {
    let out = 0;
    let hop = 0;
    at[side].forEach((start, i) => {
      const step = clamp((t - start) / 0.08, 0, 1);
      out += (i < 3 ? 1 : -1) * easeInOut(step);
      hop = Math.max(hop, Math.sin(Math.PI * step));
    });
    total[side] = out / 3;
    heelOn(pose, side, 0.13, 0.05 * hop, 0.48 + 0.4 * total[side], 0.6);
  }
  const reach = (total.L + total.R) / 2;
  const lifted = faceUp(...RIB_FLOOR, 0.54 - 0.29 * reach);
  pose.pelvis.copy(lifted.pelvis);
  pose.torsoForward.copy(lifted.torsoForward);
  headOnFloor(pose);
  armsOnFloor(pose);
  const phaseIndex: Phase = t < 0.42 ? 0 : t < 0.54 ? 1 : t < 0.9 ? 2 : 3;
  return { pose, phaseIndex, contraction01: reach, cycle01: t };
}

/** Heels slide out slowly under raised hips; the hips rest while the heels come back in. */
export function evalHamstringSlide(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  eq.floorMat.visible = true;
  const t = ctx.cycle01;
  const out = keyframes(t, [
    [0, 0],
    [0.08, 0],
    [0.64, 1],
    [0.72, 1],
    [0.86, 0],
  ]);
  const angle = keyframes(t, [
    [0, 0.54],
    [0.08, 0.54],
    [0.64, 0.17],
    [0.71, 0],
    [0.86, 0],
    [0.99, 0.54],
  ]);
  const pose = faceUp(...RIB_FLOOR, angle);
  headOnFloor(pose);
  armsOnFloor(pose);
  const z = 0.48 + 0.4 * out;
  for (const side of SIDES) heelOn(pose, side, 0.13, 0.03, z, 0.6);
  placeBlocks(
    eq,
    [1, -1].map((s) => ({ x: s * 0.13, z: z - 0.02, top: 0.026, width: 0.17, depth: 0.2 })),
  );
  const phaseIndex: Phase = t < 0.08 ? 0 : t < 0.62 ? 1 : t < 0.72 ? 2 : 3;
  return { pose, phaseIndex, contraction01: 1 - out, cycle01: t };
}

/** Single-leg heel holds: knee and hip square with the heel on a box, or the leg nearly long. */
export function evalHamstringHold(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  eq.floorMat.visible = true;
  const breath = Math.sin(ctx.cycle01 * Math.PI * 2);
  const pose = faceUp(...RIB_FLOOR, (spec.box ? 0.2 : 0.32) + 0.008 * breath);
  headOnFloor(pose);
  armsOnFloor(pose);
  if (spec.box) {
    eq.use('plyoBox').root.position.z = 0.7;
    heelOn(pose, 'L', 0.1, 0.512, 0.58);
  } else heelOn(pose, 'L', 0.1, 0, 0.93, 0.8);
  tuckLeg(pose, 'R');
  return { pose, phaseIndex: 2 as Phase, contraction01: 1, cycle01: ctx.cycle01 };
}

/** Face-up plank on straight arms and heels; the march lifts one long leg at a time. */
export function evalReversePlank(spec: LowerSpec, ctx: ExerciseAnimContext) {
  ctx.eq.floorMat.visible = true;
  const t = ctx.cycle01;
  const tilt = 0.365;
  const line = v(0, Math.sin(tilt), -Math.cos(tilt));
  const heels = v(0, 0.07, 0.72);
  const pose = trunkPose(0, 0, 0);
  const breath = spec.isHold ? 0.004 * Math.sin(t * Math.PI * 2) : 0;
  pose.pelvis.copy(heels).addScaledVector(line, 0.83).y += breath;
  pose.ribcage.copy(pose.pelvis).addScaledVector(line, 0.44);
  pose.head.copy(pose.pelvis).addScaledVector(line, 0.64);
  pose.torsoForward.set(0, Math.cos(tilt), Math.sin(tilt));
  pose.headForward = dir(0, 1, 0.45);
  for (const side of SIDES) {
    const s = signOf(side);
    const at = v(s * 0.21, 0.034, pose.ribcage.z - 0.02);
    palmOn(pose, side, at, v(s * 0.2, 0, 1), v(0, 1, 0), v(s * 0.4, 0.1, -0.9));
  }
  const raised = (from: number) =>
    keyframes(t, [
      [0, 0],
      [from, 0],
      [from + 0.14, 1],
      [from + 0.26, 1],
      [from + 0.4, 0],
    ]);
  const lifts = spec.isHold ? { L: 0, R: 0 } : { L: raised(0.06), R: raised(0.56) };
  for (const side of SIDES) {
    const s = signOf(side);
    const angle = tilt - 0.5 * lifts[side];
    const leg = v(0, -Math.sin(angle), Math.cos(angle));
    const hip = pose.pelvis.clone().add(v(s * 0.098, 0, 0));
    // Sole sits past the ankle along the leg because the toes point at the ceiling.
    setFoot(pose, side, hip.addScaledVector(leg, 0.875), v(0, 0.92, 0.38), v(0, 1, 0.3));
  }
  const half = (t * 2) % 1;
  const phaseIndex: Phase = spec.isHold ? 2 : half < 0.1 ? 0 : half < 0.4 ? 1 : half < 0.65 ? 2 : 3;
  return { pose, phaseIndex, contraction01: 1, cycle01: t };
}
