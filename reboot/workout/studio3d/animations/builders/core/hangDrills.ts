import type * as THREE from 'three';
import { showOddPart } from '@/reboot/workout/studio3d/equipmentOddProps';
import { applyBarGrip, keyframes, positionRingsAt } from '@/reboot/workout/studio3d/poseHelpers';
import {
  behind,
  breath,
  frame,
  handTo,
  leg,
  lerp,
  shift,
  shoulderOf,
  SIDES,
  sideToSide,
  sign,
  straightLeg,
  trunk,
  vec,
  type CoreMove,
  type Phase,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';
import { hangingTrunk, hangMove } from '@/reboot/workout/studio3d/animations/builders/core/hanging';

/** Straight-leg, lever and stall-bar work hanging from the hands. */

const BAR_Y = 2.22;
const RINGS_Y = 2.02;
const both = (action: (side: Side, s: number) => void) =>
  SIDES.forEach((side) => action(side, sign(side)));

/** Leg direction in the side-on plane: 0 hangs down, 90 degrees points forward, 180 is up. */
const forward = (angle: number) => vec(0, -Math.cos(angle), Math.sin(angle));
const turnY = (v: THREE.Vector3, angle: number) => v.applyAxisAngle(vec(0, 1, 0), angle);

/** Trades the pull-up rig for a wall of rungs behind the back. */
function onStallBars(eq: Parameters<CoreMove>[0]['eq']) {
  eq.pullupRig.visible = false;
  showOddPart(eq, 'stallBars');
}

/** An existing hang with the stall bars behind it. */
const stall =
  (move: Parameters<typeof hangMove>[0]): CoreMove =>
  (ctx) => {
    const out = hangMove(move)(ctx);
    onStallBars(ctx.eq);
    return out;
  };

type Raise = {
  /** Leg angle at the top. */
  top: number;
  /** How far the back rounds, or with `touch` how far it tips back (0.5 is level). */
  curl: number;
  wide?: number;
  rings?: boolean;
  hold?: boolean;
  /** Aims the insteps at the hands; how far in front of them they stop. */
  touch?: number;
  stallBars?: boolean;
};

/** Straight legs come up in front, together or apart. */
const legRaise =
  ({ top, curl, wide = 0, rings, hold, touch, stallBars }: Raise): CoreMove =>
  (ctx) => {
    const { depth, cycle01, eq } = ctx;
    const t = hold ? 1 : depth;
    // Reaching the hands takes a back that tips away under the bar, not only a rounded one.
    const pose = touch === undefined ? hangingTrunk(curl * t, 0, 0) : lever(curl * t);
    pose.shoulderLiftL = pose.shoulderLiftR = 0.035;
    if (rings) shift(pose, vec(0, RINGS_Y - BAR_Y, 0));
    const y = rings ? RINGS_Y : BAR_Y;
    both((side, s) =>
      handTo(pose, side, vec(s * (rings ? 0.21 : 0.28), y, 0), vec(s * 0.4, 0, -0.9), 'grip'),
    );
    applyBarGrip(pose, 'pronated');
    if (rings) positionRingsAt(eq.use('gymRings'), pose.handL, pose.handR, 0, 0);
    else eq.pullupRig.visible = true;
    if (stallBars) onStallBars(eq);
    both((side, s) => {
      const hip = pose.pelvis.clone().addScaledVector(pose.pelvisRight!, -s * 0.098);
      const goal = touch === undefined ? top : Math.atan2(touch - hip.z, hip.y - y);
      const line = forward(lerp(0.02, goal + (hold ? breath(cycle01) * 2 : 0), t));
      straightLeg(pose, side, line.add(vec(s * wide * Math.min(1, t * 1.4), 0, 0)));
    });
    return frame(ctx, pose, hold ? 0.9 : 0.35 + 0.65 * depth);
  };

/** Straight legs go up one side to the bar, over the top and down the other side. */
const aroundTheWorld: CoreMove = (ctx) => {
  const { cycle01: c, eq } = ctx;
  const around = keyframes(c, [
    [0, 0],
    [0.05, 0],
    [0.48, Math.PI],
    [0.52, Math.PI],
    [0.95, Math.PI * 2],
    [1, Math.PI * 2],
  ]);
  const up = (1 - Math.cos(around)) / 2;
  // Up on the figure's left, down on its right.
  const side = Math.sin(around);
  const pose = hangingTrunk(up * 0.85, side * 0.85, side * 0.3);
  pose.shoulderLiftL = pose.shoulderLiftR = 0.035;
  both((which, s) => handTo(pose, which, vec(s * 0.28, BAR_Y, 0), vec(s * 0.4, 0, -0.9), 'grip'));
  applyBarGrip(pose, 'pronated');
  eq.pullupRig.visible = true;
  const line = vec(side, -Math.cos(around), 0.1 + 0.55 * Math.abs(side) + 0.42 * up);
  both((which) => straightLeg(pose, which, line));
  const phase: Phase = c < 0.05 || c > 0.95 ? 0 : c < 0.42 ? 1 : c < 0.58 ? 2 : 3;
  return frame(ctx, pose, 0.45 + 0.5 * up, phase);
};

/** Locked legs stay level while the hips turn them from side to side. */
const lSitSweep: CoreMove = (ctx) => {
  const { swing: toRight, phase } = sideToSide(ctx.cycle01);
  const side = -toRight;
  const pose = hangingTrunk(0.22, side * 0.35, side * 0.55);
  pose.shoulderLiftL = pose.shoulderLiftR = 0.035;
  both((which, s) => handTo(pose, which, vec(s * 0.28, BAR_Y, 0), vec(s * 0.4, 0, -0.9), 'grip'));
  applyBarGrip(pose, 'pronated');
  ctx.eq.pullupRig.visible = true;
  both((which) => straightLeg(pose, which, turnY(forward(Math.PI / 2 + 0.04), side * 0.85)));
  return frame(ctx, pose, 0.7 + 0.3 * Math.abs(side), phase);
};

/**
 * Turns the whole trunk under the bar on straight arms. `turned` runs from hanging (0) through
 * flat on the back (0.5) to upside down (1).
 */
function lever(turned: number) {
  const line = behind(Math.PI / 2 - turned * Math.PI);
  const pose = trunk(vec(), line, {
    neck: turned < 0.7 ? line.clone().add(vec(0, 0.35 * Math.sin(turned * Math.PI), 0)) : line,
  });
  // Arms stay long, so the shoulders swing back under the bar and forward again.
  const z = -0.03 + 0.105 * turned - 0.22 * Math.sin(Math.PI * turned);
  const shoulder = shoulderOf(pose, 'L');
  const reachX = 0.25 - shoulder.x;
  const drop = Math.sqrt(0.518 ** 2 - reachX * reachX - z * z);
  shift(pose, vec(0, BAR_Y - drop - shoulder.y, z - shoulder.z));
  both((side, s) => {
    handTo(pose, side, vec(s * 0.25, BAR_Y, 0), vec(s, 0, 0.1), 'grip');
  });
  applyBarGrip(pose, 'pronated');
  return pose;
}

const tuckLever: CoreMove = (ctx) => {
  const { depth, eq } = ctx;
  eq.pullupRig.visible = true;
  const pose = lever(depth * 0.5);
  // Knees ride at the chest: the thighs keep their angle to the trunk.
  const spine = Math.PI / 2 - depth * 0.5 * Math.PI;
  const thigh = lerp(2.0, 2.35, depth);
  both((side) => {
    const turn = Math.PI / 2 - spine;
    leg(pose, side, forward(thigh + turn), forward(0.25 + turn));
  });
  return frame(ctx, pose, 0.45 + 0.55 * depth);
};

/** Pikes the toes to the bar, then opens into a straight line upside down. */
const candlestick: CoreMove = (ctx) => {
  const { depth, eq } = ctx;
  eq.pullupRig.visible = true;
  const pose = lever(depth < 0.5 ? depth * 1.04 : lerp(0.52, 1, depth * 2 - 1));
  const angle =
    depth < 0.5 ? lerp(0.02, 2.75, depth * 2) : lerp(2.75, Math.PI, Math.min(1, depth * 3 - 1.5));
  both((side) => {
    const line = forward(angle);
    straightLeg(pose, side, line, line.clone().add(vec(0, 0, 0.1)));
  });
  return frame(ctx, pose, 0.4 + 0.6 * depth);
};

export const HANG_DRILLS = {
  bar_around: aroundTheWorld,
  bar_straddle: legRaise({ top: 2.35, curl: 0.75, wide: 0.75 }),
  bar_l_sweep: lSitSweep,
  bar_pike_hold: legRaise({ top: 0, touch: 0.13, curl: 0.27, hold: true }),
  bar_tuck_lever: tuckLever,
  bar_candlestick: candlestick,
  rings_toes: legRaise({ top: 0, touch: 0.17, curl: 0.27, rings: true }),
  stall_tuck: stall('bar_knee_raise'),
  stall_wiper: stall('bar_wiper'),
  stall_pike: legRaise({ top: 0, touch: 0.13, curl: 0.2, stallBars: true }),
  stall_straddle_hold: legRaise({
    top: 1.6,
    curl: 0.12,
    wide: 0.8,
    hold: true,
    stallBars: true,
  }),
} satisfies Record<string, CoreMove>;

export type HangDrill = keyof typeof HANG_DRILLS;
