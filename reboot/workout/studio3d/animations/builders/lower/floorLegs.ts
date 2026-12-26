import {
  aimLeg,
  applyThumbGrip,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import { showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import type { LowerSpec } from '@/reboot/workout/studio3d/animations/builders/lowerMotion';
import {
  RIB_FLOOR,
  armsOnFloor,
  faceUp,
  headOnFloor,
  heelOn,
  planted,
  straightUp,
  tuckLeg,
} from '@/reboot/workout/studio3d/animations/builders/lower/bridges';
import {
  bandThrough,
  lerp,
  onChest,
  ramp,
  setFoot,
  setHand,
  setTrunk,
  signOf,
  trunkPose,
  v,
  type Phase,
} from '@/reboot/workout/studio3d/animations/builders/lower/shared';

const SIDES = ['L', 'R'] as const;

/** Heel distance and bridge height for a slider that has gone `out` (0 under the knees, 1 long). */
const heelZ = (out: number) => 0.46 + 0.42 * out;
const bridgeAngle = (out: number) => lerp(0.54, 0.19, out);

const discs = (
  ctx: ExerciseAnimContext,
  left: readonly [number, number] | null,
  right: readonly [number, number] | null,
) => {
  const sliders = ctx.eq.use('floorSliders');
  sliders.discL.visible = left !== null;
  sliders.discR.visible = right !== null;
  if (left) sliders.discL.position.set(left[0], 0, left[1] - 0.02);
  if (right) sliders.discR.position.set(right[0], 0, right[1] - 0.02);
};

/**
 * Heel sliders under a bridge that never touches down: both legs, one leg (`side`), only the long
 * end of the glide (`pulse`), or parked in the middle (`isHold`).
 */
export function evalSliderCurl(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq, depth, cycle01 } = ctx;
  if (spec.twoUpOneDown) return sliderNegative(spec, ctx);
  eq.floorMat.visible = false;
  const breath = Math.sin(cycle01 * Math.PI * 2);
  const out = spec.isHold ? 0.5 : spec.pulse ? lerp(0.5, 1, depth) : depth;
  const pose = faceUp(...RIB_FLOOR, bridgeAngle(out) + (spec.isHold ? 0.008 * breath : 0));
  headOnFloor(pose);
  armsOnFloor(pose);
  const x = spec.side ? 0.08 : 0.13;
  heelOn(pose, 'L', x, 0.008, heelZ(out), 0.6);
  if (spec.side) tuckLeg(pose, 'R');
  else heelOn(pose, 'R', x, 0.008, heelZ(out), 0.6);
  discs(ctx, [x, heelZ(out)], spec.side ? null : [-x, heelZ(out)]);
  const phaseIndex: Phase = spec.isHold ? (spec.holdPhase ?? 2) : ctx.phaseIndex;
  return { pose, phaseIndex, contraction01: spec.isHold ? 1 : 1 - out, cycle01 };
}

/** One heel glides out alone, the hips touch down, and both feet come back in to bridge again. */
function sliderNegative(spec: LowerSpec, ctx: ExerciseAnimContext) {
  ctx.eq.floorMat.visible = false;
  // The version that names its slide first starts the loop there.
  const t = (ctx.cycle01 + (spec.stiff ? 0.1 : 0)) % 1;
  const out = ramp(t, [
    [0.1, 0],
    [0.62, 1],
    [0.72, 1],
    [0.84, 0],
  ]);
  const angle = ramp(t, [
    [0.1, 0.54],
    [0.62, 0.17],
    [0.71, 0],
    [0.84, 0],
    [0.97, 0.54],
  ]);
  const lifted = ramp(t, [
    [0, 0],
    [0.1, 1],
    [0.64, 1],
    [0.8, 0],
  ]);
  const pose = faceUp(...RIB_FLOOR, angle);
  headOnFloor(pose);
  armsOnFloor(pose);
  heelOn(pose, 'L', 0.12, 0.008, heelZ(out), 0.6);
  if (spec.stiff) straightUp(pose, 'R');
  else tuckLeg(pose, 'R');
  const [free, toe, knee] = [
    pose.footR.clone(),
    pose.footForwardR!.clone(),
    pose.kneePoleR.clone(),
  ];
  heelOn(pose, 'R', 0.12, 0.008, heelZ(0), 0.6);
  pose.footR.lerp(free, lifted);
  pose.kneePoleR.lerp(knee, lifted).normalize();
  pose.footForwardR!.lerp(toe, lifted).normalize();
  discs(ctx, [0.12, heelZ(out)], [-0.12, heelZ(0)]);
  const own: Phase = t < 0.1 ? 0 : t < 0.61 ? 1 : t < 0.72 ? 2 : 3;
  const slideFirst: Phase = t < 0.1 || t >= 0.86 ? 3 : t < 0.61 ? 0 : t < 0.72 ? 1 : 2;
  return {
    pose,
    phaseIndex: spec.stiff ? slideFirst : own,
    contraction01: 1 - out,
    cycle01: ctx.cycle01,
  };
}

/** Flat on the back, left leg working: heel slide, heel press into the mat, or straight-leg raise. */
export function evalSupineLeg(spec: LowerSpec, ctx: ExerciseAnimContext) {
  ctx.eq.floorMat.visible = true;
  const { depth, cycle01 } = ctx;
  const pose = faceUp(0.125, -0.4, 0.01);
  headOnFloor(pose);
  armsOnFloor(pose);
  const long = 0.855;
  heelOn(pose, 'R', 0.11, 0, long, 0.9);
  let work = depth;
  if (spec.pattern === 'leg_raise') {
    work = 1 - depth;
    planted(pose, 'R', 0.12, 0.48, 0.05);
    const angle = lerp(-0.04, 0.72, work);
    const along = v(0, Math.sin(angle), Math.cos(angle));
    const toe = v(0, Math.cos(angle), -Math.sin(angle));
    aimLeg(pose, 'L', along, along, toe);
  } else if (spec.pattern === 'heel_dig') {
    work = 1;
    heelOn(pose, 'L', 0.11, 0, 0.72 + 0.003 * Math.sin(cycle01 * Math.PI * 2), 0.9);
  } else {
    heelOn(pose, 'L', 0.11, 0, lerp(long, 0.36, depth), 0.85);
  }
  const phaseIndex: Phase = spec.isHold ? (spec.holdPhase ?? 2) : ctx.phaseIndex;
  return { pose, phaseIndex, contraction01: work, cycle01 };
}

/** Knees on the pad of a glute-ham bench: a full raise, or the body held level. */
export function evalGluteHam(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const depth = spec.isHold ? 1 + 0.008 * Math.sin(ctx.cycle01 * Math.PI * 2) : ctx.depth;
  showOddPart(ctx.eq, 'ghd');
  // Knees stay behind the pad; thighs and trunk tip forward as one line.
  const knee = { y: 0.885, z: -0.2 };
  const tip = 0.08 + 1.47 * depth;
  const pose = trunkPose(0.9, 0, 0);
  setTrunk(pose, knee.y + 0.42 * Math.cos(tip), knee.z + 0.42 * Math.sin(tip), tip);
  for (const side of SIDES) {
    const s = signOf(side);
    setFoot(pose, side, v(s * 0.11, 0.88, -0.665), v(0, -1, 0.02), v(0, -0.6, 0.8));
    // Arms folded loosely in front of the chest.
    setHand(pose, side, onChest(pose, s * 0.05, -0.06, 0.21), v(s * 0.8, -0.6, 0));
    pose[`handPosture${side}`] = 'fist';
  }
  if (spec.band) {
    // Both ends are fixed low on the frame; the middle lies across the upper back.
    const over = (s: number) => onChest(pose, s * 0.21, 0.07, -0.125);
    const base = (s: number) => v(s * 0.3, 0.06, 0.28);
    bandThrough(ctx.eq, [base(1), over(1), over(-1), base(-1)]);
    for (const side of SIDES) {
      const s = signOf(side);
      pose[`hand${side}`].copy(onChest(pose, s * 0.12, -0.02, 0.17));
      pose[`handPosture${side}`] = undefined;
    }
    applyThumbGrip(pose, v(0, 1, 0), v(0, 1, 0));
  }
  const phaseIndex: Phase = spec.isHold ? (spec.holdPhase ?? 2) : ctx.phaseIndex;
  return { pose, phaseIndex, contraction01: spec.isHold ? 1 : 1 - depth, cycle01: ctx.cycle01 };
}
