import { PENDULUM, showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import {
  applyBarGrip,
  easeInOut,
  keyframes,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { LowerSpec } from '@/reboot/workout/studio3d/animations/builders/lowerMotion';
import { applyLoad } from '@/reboot/workout/studio3d/animations/builders/lower/loads';
import {
  applyExtraLoad,
  holdSupport,
} from '@/reboot/workout/studio3d/animations/builders/lower/extraLoads';
import { repOf } from '@/reboot/workout/studio3d/animations/builders/lower/squats';
import {
  lerp,
  onChest,
  onToes,
  palmOn,
  ramp,
  setFoot,
  setHand,
  setStance,
  setTrunk,
  signOf,
  trunkPose,
  v,
  type Phase,
} from '@/reboot/workout/studio3d/animations/builders/lower/shared';

const SIDES = ['L', 'R'] as const;

/**
 * Hack squat sled on its 45 degree rails. `footUp` moves the feet up the plate, `stanceHalf`
 * spreads them, and `side` leaves one foot on the plate.
 */
export function evalHackSquat(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = repOf(spec, ctx);
  const hack = eq.use('hackSquat');
  const up = spec.footUp ?? 0;
  const s = 0.125 - 0.35 * up - d * 0.36 * (spec.rom ?? 1);
  const sled = v(0, 0.835 + s * Math.cos(0.66), -0.138 - s * Math.sin(0.66));
  hack.sled.position.copy(sled);
  const front = v(0, Math.cos(0.92), Math.sin(0.92));
  const spine = v(0, Math.sin(0.92), -Math.cos(0.92));
  const pose = trunkPose(1, 0, 0);
  pose.pelvis.copy(sled).addScaledVector(spine, -0.17).addScaledVector(front, 0.135);
  pose.ribcage.copy(sled).addScaledVector(spine, 0.27).addScaledVector(front, 0.135);
  pose.head.copy(sled).addScaledVector(spine, 0.47).addScaledVector(front, 0.135);
  pose.torsoForward.copy(front);
  pose.headForward = v(0, 0.3, 1).normalize();
  // The plate leans away from the figure: up the plate is up and forward.
  const slope = v(0, Math.cos(0.72), Math.sin(0.72));
  const turn = (spec.stanceHalf ?? 0.17) > 0.22 ? 0.4 : 0.02;
  for (const side of SIDES) {
    const sign = signOf(side);
    setHand(pose, side, v(sign * 0.22, sled.y + 0.28, sled.z + 0.17), v(sign * 0.42, -0.78, 0.46));
    pose[`handGripAxis${side}`] = v(0, 0, sign);
    const sole = v(sign * (spec.stanceHalf ?? 0.17), 0.28, 0.635).addScaledVector(slope, up);
    if (spec.side && side !== spec.side) {
      // The resting leg is held bent, clear of the plate.
      const hip = pose.pelvis;
      setFoot(pose, side, v(sign * 0.15, hip.y + 0.02, hip.z + 0.5), v(0, 0.9, 0.4), v(0, 1, 0.1));
    } else {
      if (spec.side) sole.x = sign * 0.09;
      setFoot(pose, side, sole, slope.clone().add(v(sign * turn, 0, 0)), v(sign * turn, 0.85, 0.5));
    }
  }
  return { pose, phaseIndex, contraction01: d, cycle01: ctx.cycle01 };
}

/** Pendulum squat: the back stays on a pad whose arm swings the hips down an arc. */
export function evalPendulumSquat(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = repOf(spec, ctx);
  showOddPart(eq, 'pendulum');
  const { pivot, hips, recline } = PENDULUM;
  const swing = 0.53 * d;
  eq.use('oddProps').pendulumArm.rotation.x = swing;
  const [c, s] = [Math.cos(swing), Math.sin(swing)];
  const y = pivot.y + hips.y * c - hips.z * s;
  const z = pivot.z + hips.z * c + hips.y * s;
  const lean = swing - recline;
  const pose = trunkPose(y, z, lean);
  pose.headForward = v(0, 0.05, 1).normalize();
  for (const side of SIDES) {
    const sign = signOf(side);
    setFoot(
      pose,
      side,
      v(sign * 0.15, 0.104, 0.235),
      v(sign * 0.12, 0.31, 1),
      v(sign * 0.2, 0.3, 1),
    );
    setHand(pose, side, onChest(pose, sign * 0.165, 0.108, 0.155), v(sign * 0.4, -0.9, 0.3));
    pose[`handGripAxis${side}`] = pose.torsoForward.clone().multiplyScalar(sign);
  }
  return { pose, phaseIndex, contraction01: d, cycle01: ctx.cycle01 };
}

/** Wedge under the yoke, stand it a few centimetres off the floor, hold, and set it down. */
export function evalYokePick(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const t = ctx.cycle01;
  const lift = keyframes(t, [
    [0, 0],
    [0.1, 0],
    [0.2, 1],
    [0.88, 1],
    [0.97, 0],
  ]);
  const breathe = Math.sin(t * Math.PI * 6);
  const pose = trunkPose(0.8 + 0.058 * lift, -0.055 + 0.02 * lift, 0.2 - 0.13 * lift);
  pose.ribcage.z += 0.003 * breathe;
  setStance(pose, 0.17, 0, 0.2);
  const bar = onChest(pose, 0, 0.05, -0.107);
  const yoke = showOddPart(eq, 'yoke');
  const low = 1.216;
  yoke.position.set(0, Math.max(0, bar.y - low), bar.z);
  eq.use('oddProps').crossbar.position.y = Math.min(low, bar.y);
  for (const side of SIDES) {
    const s = signOf(side);
    setHand(pose, side, bar.clone().add(v(s * 0.43, 0, 0)), v(s * 0.3, -0.9, -0.3));
  }
  applyBarGrip(pose, 'pronated');
  const phaseIndex: Phase = t < 0.09 ? 0 : t < 0.2 ? 1 : t < 0.88 ? 2 : 3;
  return { pose, phaseIndex, contraction01: 0.6 + 0.3 * lift, cycle01: t };
}

/** Quick squat, take-off and soft landing with both hands on suspension straps. */
export function evalStrapJump(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const t = ctx.cycle01;
  const single = spec.side !== undefined;
  const d = keyframes(t, [
    [0, 0.25],
    [0.3, 1],
    [0.36, 1],
    [0.52, -0.04],
    [0.8, -0.04],
    [0.9, 0.1],
    [1, 0.25],
  ]);
  const air = t > 0.52 && t < 0.86 ? Math.sin((Math.PI * (t - 0.52)) / 0.34) : 0;
  const height = (single ? 0.11 : 0.17) * air;
  const toes =
    0.75 *
    keyframes(t, [
      [0, 0],
      [0.42, 0],
      [0.52, 1],
      [0.84, 0.8],
      [0.92, 0],
    ]);
  const low = single ? 0.36 : 0.38;
  const lift = Math.sin(toes) * 0.17;
  const pose = trunkPose(
    0.872 - low * d + height + lift,
    -0.05 - 0.2 * Math.max(0, d),
    0.06 + 0.34 * Math.max(0, d),
    single ? 0.05 : 0,
  );
  for (const side of SIDES) {
    const s = signOf(side);
    if (single && side !== spec.side) {
      const hip = pose.pelvis;
      const angle = lerp(0.75, 1.25, Math.max(0, d));
      setFoot(
        pose,
        side,
        v(s * 0.09, hip.y - Math.cos(angle) * 0.79, hip.z + Math.sin(angle) * 0.79),
        v(0, Math.sin(angle), Math.cos(angle)),
        v(0, 1, 0.3),
      );
      continue;
    }
    const foot = onToes(s * (single ? 0.11 : 0.19), 0.2, toes);
    foot.at.y += height;
    setFoot(pose, side, foot.at, foot.toe, v(s * 0.2, 0.1, 1));
  }
  holdSupport(eq, pose, 'straps', { y: 1.08 + 0.4 * height, z: 0.46 });
  const phaseIndex: Phase = t < 0.28 ? 0 : t < 0.42 ? 1 : t < 0.8 ? 2 : 3;
  return { pose, phaseIndex, contraction01: Math.max(0, d), cycle01: t };
}

/** Back slides down a smooth wall while the knees squeeze a block. */
export function evalWallSlide(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const { depth: d, phaseIndex } = repOf(spec, ctx);
  eq.use('studioWall');
  const pose = trunkPose(lerp(0.785, 0.785 - 0.2 * (spec.rom ?? 1), d), -0.27, 0);
  setStance(pose, 0.115, 0.13, 0.0);
  for (const side of SIDES) {
    const s = signOf(side);
    palmOn(pose, side, v(s * 0.33, 0.86 - 0.12 * d, -0.36), v(0, -1, 0), v(0, 0, 1), v(s, 0, 0.4));
  }
  const rig = solveRig(pose);
  const { root } = eq.use('yogaBlock');
  root.position.copy(rig.L.knee).lerp(rig.R.knee, 0.5);
  root.position.y += 0.02;
  root.position.z -= 0.03;
  root.rotation.set(0, 0, 0);
  return { pose, phaseIndex, contraction01: d, cycle01: ctx.cycle01 };
}

/**
 * Zercher lift from the floor: deadlift the bar to the thighs, squat to rest it in the lap, hook
 * the elbows under it, then stand all the way up and go back the same way.
 */
export function evalZercherFloor(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const t = ctx.cycle01;
  // Bar height through the whole lift, and how far the elbows have taken over from the hands.
  const pull = ramp(t, [
    [0, 0],
    [0.04, 0],
    [0.17, 1],
  ]);
  const lap = ramp(t, [
    [0.17, 0],
    [0.28, 1],
  ]);
  const hook = ramp(t, [
    [0.29, 0],
    [0.38, 1],
  ]);
  const stand = ramp(t, [
    [0.44, 0],
    [0.62, 1],
  ]);
  const back = ramp(t, [
    [0.72, 0],
    [0.96, 1],
  ]);
  const floorPose = { y: 0.53, z: -0.25, lean: 0.98 };
  const thighs = { y: 0.77, z: -0.2, lean: 0.62 };
  const lapSit = { y: 0.42, z: -0.27, lean: 0.62 };
  const tall = { y: 0.868, z: 0, lean: 0.02 };
  const at = (k: 'y' | 'z' | 'lean') => {
    let x = lerp(floorPose[k], thighs[k], pull);
    x = lerp(x, lapSit[k], lap);
    x = lerp(x, tall[k], stand);
    return lerp(x, floorPose[k], back);
  };
  const pose = trunkPose(at('y'), at('z'), at('lean'));
  setStance(pose, 0.2, 0, 0.35);
  // Hands on the bar: from the floor to the lap.
  const barHang = v(0, 0.212, 0.205)
    .lerp(v(0, 0.6, 0.12), pull)
    .lerp(v(0, 0.555, 0.055), lap)
    .lerp(v(0, 0.212, 0.205), back);
  // The bar swings round the knees on its way past them.
  barHang.z += 0.07 * Math.sin(Math.PI * pull) + 0.09 * Math.sin(Math.PI * back);
  applyLoad(eq, pose, 'zercher_bar');
  eq.barbell.position.add(v(0, 0.008, 0.008));
  const hooked = { L: pose.handL.clone(), R: pose.handR.clone() };
  const hookedPole = { L: pose.elbowPoleL.clone(), R: pose.elbowPoleR.clone() };
  const crook = eq.barbell.position.clone();
  const own = back > 0 ? 1 - easeInOut(back * 3) : hook;
  if (own < 1) {
    for (const side of SIDES) {
      const s = signOf(side);
      const hand = barHang.clone().add(v(s * 0.3, 0, 0));
      hand.lerp(hooked[side], own).add(v(0, -0.15 * Math.sin(Math.PI * own), 0));
      const pole = v(s * lerp(0.4, 0.22, own), -0.5 * own, lerp(-0.85, 0.58, own));
      setHand(pose, side, hand, pole.lerp(hookedPole[side], own ** 4));
      if (own < 0.5) pose[`handPosture${side}`] = 'grip';
    }
    if (own < 0.5) applyBarGrip(pose, 'pronated');
    eq.barbell.position.copy(barHang).lerp(crook, own);
  }
  setTrunk(pose, pose.pelvis.y, pose.pelvis.z, at('lean'));
  const phaseIndex: Phase = t < 0.38 ? 0 : t < 0.45 ? 1 : t < 0.61 ? 2 : 3;
  return { pose, phaseIndex, contraction01: 1 - stand, cycle01: t };
}

/** Ski tuck: chest on the thighs, fists ahead of the chin, thighs near level. */
export function evalSkiTuck(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const breathe = Math.sin(ctx.cycle01 * Math.PI * 2);
  const pose = trunkPose(0.55, -0.25, 1.12);
  pose.ribcage.y += 0.004 * breathe;
  pose.headForward = v(0, -0.12, 1).normalize();
  setStance(pose, 0.15, 0.02, 0.02);
  applyExtraLoad(ctx.eq, pose, 'tuck', 'R');
  return { pose, phaseIndex: spec.holdPhase ?? 1, contraction01: 0.8, cycle01: ctx.cycle01 };
}
