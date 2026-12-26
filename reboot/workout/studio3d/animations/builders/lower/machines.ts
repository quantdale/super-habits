import type * as THREE from 'three';
import type { LegExtMachineStation } from '@/reboot/workout/studio3d/equipmentMachines';
import {
  applyThumbGrip,
  keyframes,
  makeSeatedBase,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { LowerSpec } from '@/reboot/workout/studio3d/animations/builders/lowerMotion';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import {
  bandThrough,
  dir,
  lerp,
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
const RAIL = 0.78;
const [RAIL_COS, RAIL_SIN] = [Math.cos(RAIL), Math.sin(RAIL)];

type LegStroke = { working: number; free: number; phaseIndex: Phase };

/**
 * How far each leg is through its stroke, 1 being fully contracted. A single-leg set leaves the
 * other leg at rest. `twoUpOneDown` lifts with both legs, slips the right one off the roller at the
 * top, and brings the left one down alone.
 */
function stroke(spec: LowerSpec, ctx: ExerciseAnimContext): LegStroke {
  const { cycle01: t, depth, phaseIndex } = ctx;
  if (spec.isHold) {
    const held = (spec.rom ?? 0.5) + 0.006 * Math.sin(t * Math.PI * 2);
    return { working: held, free: held, phaseIndex: spec.holdPhase ?? 1 };
  }
  if (spec.twoUpOneDown) {
    const working = keyframes(t, [
      [0, 1],
      [0.58, 0],
      [0.66, 0],
      [0.88, 1],
    ]);
    const ahead = keyframes(t, [
      [0, 1],
      [0.18, 0],
      [0.66, 0],
      [0.88, 1],
    ]);
    const phase: Phase = t < 0.56 ? 0 : t < 0.67 ? 1 : t < 0.88 ? 2 : 3;
    return { working, free: ahead, phaseIndex: phase };
  }
  // Lengthened partials turn round part of the way up, from a slightly deeper start.
  const working = spec.rom ? (spec.fromBottom ? -0.09 : 0) + spec.rom * (1 - depth) : 1 - depth;
  return { working, free: spec.side ? 0 : working, phaseIndex };
}

function sledPose(): RigPose {
  const pose = trunkPose(0, 0, 0);
  pose.pelvis.set(0, 0.285, -0.02);
  pose.ribcage.set(0, 0.595, -0.33);
  pose.head.set(0, 0.735, -0.47);
  pose.torsoForward.set(0, 0.72, 0.69).normalize();
  pose.headForward = dir(0, 0.45, 0.9);
  for (const side of SIDES) {
    const s = signOf(side);
    setHand(pose, side, v(s * 0.28, 0.34, 0.04), v(s * 0.65, -0.45, -0.6));
  }
  pose.handGripAxisL = v(0, -1, 0);
  pose.handGripAxisR = v(0, 1, 0);
  return pose;
}

/** Free leg waits on the floor, clear of the sled. */
const restFoot = (pose: RigPose) =>
  setFoot(pose, 'R', v(-0.3, 0.004, 0.4), v(-0.25, 0, 1), v(-0.55, 0.8, 0.3));

/** 45-degree leg press. `footUp` moves the feet along the plate, up being toward the head. */
export function evalLegPress(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  eq.legPress.visible = true;
  const press = 1 - ctx.depth;
  const slide = lerp(-0.018, 0.412, press);
  const sled = v(0, 0.595 + slide * RAIL_COS, 0.412 + slide * RAIL_SIN);
  eq.legPressSled.position.copy(sled);
  const pose = sledPose();
  const up = spec.footUp ?? 0;
  const stance = spec.side ? 0.1 : (spec.stanceHalf ?? 0.16);
  const wide = stance > 0.22;
  const turn = spec.toes === 'out' ? 0.5 : wide ? 0.7 : 0.1;
  for (const side of SIDES) {
    const s = signOf(side);
    if (spec.side && side !== spec.side) restFoot(pose);
    else {
      setFoot(
        pose,
        side,
        v(
          s * stance,
          sled.y - 0.064 * RAIL_COS + up * RAIL_SIN,
          sled.z - 0.064 * RAIL_SIN - up * RAIL_COS,
        ),
        v(s * turn, RAIL_SIN, -RAIL_COS),
        v(s * (spec.toes === 'out' ? 0.75 : wide ? 0.8 : 0.15), 0.9, 0.25),
      );
    }
  }
  return { pose, phaseIndex: ctx.phaseIndex, contraction01: press, cycle01: ctx.cycle01 };
}

/** Ball of one foot on the bottom edge of the sled; only the ankle moves. */
export function evalSledCalfPress(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  eq.legPress.visible = true;
  const press = 1 - ctx.depth;
  const slide = 0.33 + 0.125 * press;
  const sled = v(0, 0.595 + slide * RAIL_COS, 0.412 + slide * RAIL_SIN);
  eq.legPressSled.position.copy(sled);
  const pose = sledPose();
  const pitch = 0.6 * press - 0.12;
  setFoot(
    pose,
    'L',
    v(0.1, sled.y - 0.072 * RAIL_COS - 0.08, sled.z - 0.072 * RAIL_SIN - 0.02),
    v(0, RAIL_SIN - pitch * 0.6, -RAIL_COS + pitch * 0.5),
    v(0.05, 0.9, 0.35),
  );
  restFoot(pose);
  return { pose, phaseIndex: ctx.phaseIndex, contraction01: press, cycle01: ctx.cycle01 };
}

/** Foot direction square to the shin, or turned in, out, or pointed by the exercise. */
function toeOf(spec: LowerSpec, s: number, square: THREE.Vector3, along: THREE.Vector3) {
  // The foot points less when it hangs straight down, where it would meet the base frame.
  if (spec.toes === 'pointed') {
    return square.multiplyScalar(lerp(0.35, 2.6, Math.max(0, -along.y))).add(along);
  }
  if (spec.toes === 'up') return square.addScaledVector(along, -0.45);
  if (spec.toes === 'out') return square.add(v(s * 0.42, 0, 0));
  if (spec.toes === 'in') return square.add(v(-s * 0.34, 0, 0));
  return square;
}

/** Turns the trunk about the hips and tips the backrest with it when the seat is reclined. */
function leanSeat(pose: RigPose, machine: LegExtMachineStation, lean: number | undefined) {
  if (lean === undefined) return;
  const { y, z } = pose.pelvis;
  setTrunk(pose, y, z, lean);
  pose.headForward = dir(0, 0.1 - Math.max(0, lean) * 0.4, 1);
  const tip = Math.min(0, lean + 0.19);
  if (tip === 0) return;
  const [s, c] = [Math.sin(tip), Math.cos(tip)];
  machine.backrest.rotation.x = 1.34 + tip;
  machine.backrest.position.set(0, 0.56 + 0.28 * c + 0.06 * s, -0.2 + 0.28 * s - 0.06 * c);
}

function seatLeg(
  pose: RigPose,
  side: Side,
  kneeY: number,
  kneeZ: number,
  shin: number,
  spec: LowerSpec,
) {
  const s = signOf(side);
  // A pointed foot puts its sole point past the front of the ankle.
  const reach = spec.toes === 'pointed' ? lerp(0.415, 0.435, Math.max(0, -Math.sin(shin))) : 0.455;
  setFoot(
    pose,
    side,
    v(s * 0.13, kneeY + Math.sin(shin) * reach, kneeZ + Math.cos(shin) * reach),
    toeOf(spec, s, v(0, Math.cos(shin), -Math.sin(shin)), v(0, Math.sin(shin), Math.cos(shin))),
  );
}

const seatHandles = (pose: RigPose) => {
  pose.handL.set(0.26, 0.56, 0.05);
  pose.handR.set(-0.26, 0.56, 0.05);
  applyThumbGrip(pose, v(0, 0, 1), v(0, 0, 1));
};

export function evalLegExtension(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const machine = ctx.eq.use('legExtMachine');
  machine.lapPad.visible = false;
  const { working, free, phaseIndex } = stroke(spec, ctx);
  const pose = makeSeatedBase(0.595, -0.04, -0.18, 0.28, 0.14);
  const shin = (extended: number) => -1.58 + 1.48 * extended;
  seatLeg(pose, 'L', 0.57, 0.375, shin(working), spec);
  seatLeg(pose, 'R', 0.57, 0.375, shin(free), spec);
  leanSeat(pose, machine, spec.torsoLean);
  seatHandles(pose);
  machine.arm.rotation.x = -(shin(working) + Math.PI / 2) - (0.2 + working * 0.18);
  return { pose, phaseIndex, contraction01: working, cycle01: ctx.cycle01 };
}

export function evalSeatedLegCurl(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const machine = ctx.eq.use('legExtMachine');
  machine.lapPad.visible = true;
  const { working, free, phaseIndex } = stroke(spec, ctx);
  const pose = makeSeatedBase(0.595, -0.06, -0.06, 0.3, 0.14);
  const shin = (curled: number) => -0.14 - 1.74 * curled;
  seatLeg(pose, 'L', 0.55, 0.355, shin(working), spec);
  seatLeg(pose, 'R', 0.55, 0.355, shin(free), spec);
  leanSeat(pose, machine, spec.torsoLean);
  seatHandles(pose);
  machine.arm.rotation.x = -(shin(working) + Math.PI / 2) + 0.42;
  return { pose, phaseIndex, contraction01: working, cycle01: ctx.cycle01 };
}

/** Face down with the head toward +Z and the knees just past the end of the pad. */
export function evalLyingLegCurl(spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  eq.flatBench.visible = true;
  eq.legCurlStation.visible = true;
  const { working, free, phaseIndex } = stroke(spec, ctx);
  const shin = (curled: number) => 0.06 + 1.82 * curled;
  const pose = trunkPose(0, 0, 0);
  pose.pelvis.set(0, 0.58, -0.01);
  pose.ribcage.set(0, 0.605, 0.43);
  pose.head.set(0, 0.635, 0.63);
  pose.torsoForward.set(0, -0.998, 0.056).normalize();
  pose.headForward = dir(0, -0.82, 0.57);
  for (const side of SIDES) {
    const s = signOf(side);
    setHand(pose, side, v(s * 0.17, 0.39, 0.54), v(s * 0.68, -0.25, 0.69));
    const angle = shin(side === 'L' ? working : free);
    setFoot(
      pose,
      side,
      v(s * 0.11, 0.565 + Math.sin(angle) * 0.46, -0.43 - Math.cos(angle) * 0.46),
      toeOf(
        spec,
        s,
        v(0, -Math.cos(angle), -Math.sin(angle)),
        v(0, Math.sin(angle), -Math.cos(angle)),
      ),
      v(0, -1, 0),
    );
  }
  const arm = shin(working);
  eq.legCurlArm.rotation.x = arm + 0.064 + 0.073 * Math.cos(arm) + 0.029 * Math.sin(arm);
  return { pose, phaseIndex, contraction01: working, cycle01: ctx.cycle01 };
}

/** On a bench, heels pull a band anchored low in front back under the seat. */
export function evalBandSeatedCurl(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const curl = 1 - ctx.depth;
  eq.flatBench.visible = true;
  eq.flatBench.rotation.y = Math.PI / 2;
  const pose = trunkPose(0.555, 0.04, -0.03);
  const shin = -0.62 - 1.32 * curl;
  for (const side of SIDES) {
    const s = signOf(side);
    setFoot(
      pose,
      side,
      v(s * 0.1, 0.57 + Math.sin(shin) * 0.46, 0.45 + Math.cos(shin) * 0.46),
      v(0, Math.cos(shin) + 0.05, -Math.sin(shin)),
      v(0, 0.8, 0.6),
    );
    palmOn(pose, side, v(s * 0.36, 0.475, 0.02), v(s, 0, 0.6), v(0, 1, 0), v(s * 0.3, 0, -1));
  }
  eq.pullupRig.visible = true;
  eq.pullupRig.position.z = 1.35;
  const heel = (side: Side) => {
    const away = v(0, Math.sin(shin), Math.cos(shin));
    const back = v(0, Math.cos(shin), -Math.sin(shin)).multiplyScalar(-0.055);
    return pose[`foot${side}`]
      .clone()
      .addScaledVector(away, -0.1)
      .add(back)
      .add(v(signOf(side) * 0.05, 0, 0));
  };
  bandThrough(eq, [v(0.62, 0.2, 1.35), heel('L'), heel('R'), v(-0.62, 0.2, 1.35)]);
  return { pose, phaseIndex: ctx.phaseIndex, contraction01: curl, cycle01: ctx.cycle01 };
}

/** Face down on the floor, curling against a band anchored low past the feet. */
export function evalBandProneCurl(_spec: LowerSpec, ctx: ExerciseAnimContext) {
  const { eq } = ctx;
  const curl = 1 - ctx.depth;
  eq.floorMat.visible = true;
  const pose = trunkPose(0, 0, 0);
  pose.pelvis.set(0, 0.115, 0.05);
  pose.ribcage.set(0, 0.135, 0.49);
  pose.head.set(0, 0.17, 0.69);
  pose.torsoForward.set(0, -1, 0.045).normalize();
  pose.headForward = dir(0, -0.75, 0.66);
  const shin = 0.14 + 1.5 * curl;
  const along = v(0, Math.sin(shin), -Math.cos(shin));
  const sole = v(0, -Math.cos(shin), -Math.sin(shin));
  const ankles: Record<Side, ReturnType<typeof v>> = { L: v(0, 0, 0), R: v(0, 0, 0) };
  for (const side of SIDES) {
    const s = signOf(side);
    // Forehead over stacked hands, elbows wide.
    palmOn(pose, side, v(s * 0.06, 0.035, 0.75), v(-s, 0, 0.2), v(0, 1, 0), v(s, 0, -0.2));
    const foot = v(s * 0.11, 0.075, -0.37).addScaledVector(along, 0.465);
    const toe = sole
      .clone()
      .multiplyScalar(0.25 + 0.75 * curl)
      .addScaledVector(along, 0.95 - 0.55 * curl);
    setFoot(pose, side, foot, toe, v(0, -1, -0.05));
    ankles[side] = v(s * 0.15, 0.075, -0.37)
      .addScaledVector(along, 0.34)
      .addScaledVector(sole, -0.05);
  }
  eq.pullupRig.visible = true;
  eq.pullupRig.position.z = -1.5;
  bandThrough(eq, [v(0.62, 0.12, -1.5), ankles.L, ankles.R, v(-0.62, 0.12, -1.5)]);
  return { pose, phaseIndex: ctx.phaseIndex, contraction01: curl, cycle01: ctx.cycle01 };
}
