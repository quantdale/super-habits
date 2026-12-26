import * as THREE from 'three';
import {
  clothTail,
  clothTails,
  noTail,
  SIDES,
  sign,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/pull/gear';
import {
  BAR_Y,
  breathingSpine,
  evaluatePullUp,
  gripAxes,
  hangLegs,
  hangRings,
  hookWrists,
  setLegFromTrunk,
  stage,
  STRAIGHT_ARM,
  uprightBody,
} from '@/reboot/workout/studio3d/animations/builders/pullHangs';
import { v, type Vec } from '@/reboot/workout/studio3d/animations/builders/pullRecipe';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  keyframes,
  positionBandBetween,
  swingPhase,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import { RIG_DIMS, type RigPose } from '@/reboot/workout/studio3d/rigTypes';

/** Hangs, shoulder-blade pulls and uneven pull-ups. */

const { lerp, degToRad } = THREE.MathUtils;

type Support = 'rig' | 'stall' | 'board' | 'rings' | 'cloth';

function hangFrom(
  eq: EquipmentSet,
  pose: RigPose,
  support: Support,
  { turn = 0.6, grip = 'pronated' }: { turn?: number; grip?: 'pronated' | 'supinated' } = {},
) {
  if (support === 'rings') {
    hangRings(eq, pose, turn, pose.handL.x);
    return;
  }
  if (support === 'stall') eq.use('stallBars');
  else eq.pullupRig.visible = true;
  if (support === 'cloth') {
    clothTails(eq, pose, { L: overBar(pose, 'L'), R: overBar(pose, 'R') });
  } else if (support === 'board') {
    eq.use('hangboard');
  } else gripAxes(pose, grip);
}
/** Where cloth folded over the bar meets it, above a hand. */
const overBar = (pose: RigPose, side: Side) => v(pose[`hand${side}`].x, BAR_Y, 0);

/** Straight fingers draped over the edge of the hangboard. */
function openHands(pose: RigPose) {
  for (const side of SIDES) {
    pose[`handPosture${side}`] = 'flat';
    pose[`handForward${side}`] = v(0, 0.97, 0.24);
    pose[`handPalmNormal${side}`] = v(0, 0.24, -0.97);
    pose[`hand${side}`].y -= 0.075;
    pose[`hand${side}`].z -= 0.02;
  }
}

// ---------------------------------------------------------------------------
// Straight-arm hangs: still, or pulsing with the shoulder blades alone
// ---------------------------------------------------------------------------

type Legs = Parameters<typeof hangLegs>[1] | 'hollow' | 'knees_up' | 'feet_on_box' | 'toes_on_box';

type Hang = {
  support?: Support;
  width?: number;
  grip?: 'pronated' | 'supinated';
  /** Ring turn: 0 palms away, 1 palms facing each other. */
  turn?: number;
  legs?: Legs;
  /** Height of the hands. */
  y?: number;
  /** Shoulder lift of a still hang, or at the bottom and top of a pulse. */
  lift?: number | readonly [number, number];
  /** Trunk leaning back from the hands, in degrees, at the bottom and top of a pulse. */
  arch?: readonly [number, number];
  open?: boolean;
  /** Sideways reach of the ribs toward the left. */
  bend?: number;
};

/** Upright trunk leaning back by `lean` with its shoulders one straight arm from the hands. */
function straightArmBody(
  width: number,
  y: number,
  lean: number,
  lift: number,
  shoulderZ: number,
): RigPose {
  const [sin, cos] = [Math.sin(-lean), Math.cos(lean)];
  const reach = STRAIGHT_ARM - 0.002;
  const drop = Math.sqrt(reach ** 2 - (width - RIG_DIMS.shoulderHalfWidth) ** 2 - shoulderZ ** 2);
  const up = lift - RIG_DIMS.shoulderDrop;
  const ribs = v(0, y - drop - up * cos, shoulderZ - up * sin);
  const pose = uprightBody(0, ribs.y - 0.44 * cos, ribs.z - 0.44 * sin, -lean);
  pose.shoulderLiftL = pose.shoulderLiftR = lift;
  for (const side of SIDES) {
    pose[`hand${side}`].set(sign(side) * width, y, 0);
    pose[`elbowPole${side}`].set(sign(side) * 0.5, 0, -0.86);
  }
  return pose;
}

function hangingLegs(pose: RigPose, legs: Legs, eq: EquipmentSet) {
  const each = (hip: number, knee: number, out = 3, point = 0.9) =>
    SIDES.forEach((side) => setLegFromTrunk(pose, side, hip, knee, out, point));
  switch (legs) {
    case 'hollow':
      return each(22, 2, 0, 0.94);
    case 'knees_up':
      return each(48, 62, 3);
    case 'feet_on_box':
    case 'toes_on_box': {
      const toes = legs === 'toes_on_box';
      const top = toes ? 0.3 : 0.38;
      const { root } = eq.use('plyoBox');
      root.scale.y = top / 0.51;
      root.position.set(0, 0, 0.1);
      for (const side of SIDES) {
        const s = sign(side);
        pose[`foot${side}`].set(s * 0.11, top + (toes ? 0.075 : 0), toes ? 0.02 : 0.06);
        pose[`footForward${side}`] = toes ? v(0, -0.72, 0.69) : v(s * 0.1, 0, 1);
        pose[`kneePole${side}`].set(s * 0.12, 0.1, 1);
      }
      return;
    }
    default:
      hangLegs(pose, legs);
  }
}

function hang(o: Hang): ExerciseEvaluator {
  const { support = 'rig', width = 0.27, y = BAR_Y, legs = 'straight', open } = o;
  const still = !Array.isArray(o.lift);
  const [low, high] = typeof o.lift === 'number' || !o.lift ? [o.lift ?? 0.045, 0] : o.lift;
  return ({ depth, phaseIndex, cycle01, eq }) => {
    const pull = still ? 0 : 1 - depth;
    const breathe = Math.sin(cycle01 * Math.PI * 2);
    const arch = o.arch ? degToRad(lerp(o.arch[0], o.arch[1], pull)) : 0;
    const lift = still ? low : lerp(low, high, pull);
    const pose = straightArmBody(width, y, arch, lift, -0.02 - 0.3 * Math.sin(arch));
    if (arch) {
      pose.shoulderProtractL = pose.shoulderProtractR = -0.03 * pull;
      pose.spineMid = pose.pelvis
        .clone()
        .lerp(pose.ribcage, 0.5)
        .addScaledVector(pose.torsoForward, 0.06 * (arch / 0.5));
      pose.headForward = v(0, 0.12 + arch, 0.95).normalize();
    }
    if (o.bend) {
      // The ribs lean away from the reaching side; the hips stay under the anchor.
      const side = o.bend * (1 - pull);
      pose.ribcage.x += side * 0.05;
      pose.head.x += side * 0.075;
      pose.spineMid = pose.pelvis
        .clone()
        .lerp(pose.ribcage, 0.5)
        .add(v(side * 0.03, 0, 0));
      pose.torsoRight = v(-1, side * 0.12, 0).normalize();
      pose.shoulderLiftR = Math.min(0.055, lift + 0.02 * side);
      pose.shoulderLiftL = lift - 0.03 * side;
    }
    if (open) openHands(pose);
    hangingLegs(pose, legs, eq);
    hangFrom(eq, pose, support, { turn: o.turn, grip: o.grip });
    if (still) pose.spineMid = breathingSpine(pose, breathe);
    return { pose, phaseIndex, contraction01: still ? 0.7 : pull, cycle01 };
  };
}

/** Rings at head height, knees bent and feet on the floor so that only part of the weight hangs. */
const ringSemiHang: ExerciseEvaluator = ({ phaseIndex, cycle01, eq }) => {
  const pose = straightArmBody(0.26, 1.72, 0, 0.045, -0.06);
  for (const side of SIDES) {
    const s = sign(side);
    pose[`foot${side}`].set(s * 0.15, 0, 0.1);
    pose[`footForward${side}`] = v(s * 0.15, 0, 1).normalize();
    pose[`kneePole${side}`].set(s * 0.2, 0.1, 1);
  }
  pose.spineMid = breathingSpine(pose, Math.sin(cycle01 * Math.PI * 2));
  hangRings(eq, pose, 0.5, 0.26, 1);
  return { pose, phaseIndex, contraction01: 0.4, cycle01 };
};

const stallPullUp: ExerciseEvaluator = (ctx) => {
  const frame = evaluatePullUp(
    { posture: 'pull_up', equip: 'none', width: 0.36, bodyPath: 'chest' },
    ctx,
  );
  ctx.eq.pullupRig.visible = false;
  ctx.eq.use('stallBars');
  return frame;
};

// ---------------------------------------------------------------------------
// Pull-ups with unequal hands
// ---------------------------------------------------------------------------

type Uneven = {
  /** The working right hand, and the helping left hand at the bottom and at the top. */
  main: Vec;
  help: readonly [Vec, Vec];
  /** Hips at the top: sideways, height and depth, and how far the trunk leans back. */
  top: readonly [x: number, y: number, z: number, lean: number];
  /** Sideways place of the hips at the bottom. */
  hangX: number;
  /** Where the elbows point, bottom then top. */
  mainPole: readonly [Vec, Vec];
  helpPole: readonly [Vec, Vec];
  legs?: Parameters<typeof hangLegs>[1];
  gear: (eq: EquipmentSet, pose: RigPose, pull: number) => void;
};

const mix = (path: readonly [Vec, Vec], t: number) => v(...path[0]).lerp(v(...path[1]), t);

/** One arm does most of the work while the other helps from lower down or further out. */
const uneven =
  (o: Uneven): ExerciseEvaluator =>
  ({ depth, phaseIndex, cycle01, eq }) => {
    const pull = 1 - depth;
    const [mx, my, mz] = o.main;
    const across = Math.abs(mx) - Math.abs(o.hangX - 0.196);
    const drop = Math.sqrt(STRAIGHT_ARM ** 2 - across ** 2);
    const bottomY = my - drop - 0.045 - (0.44 - RIG_DIMS.shoulderDrop);
    const [tx, ty, tz, lean] = o.top;
    const pose = uprightBody(
      lerp(o.hangX, tx, pull),
      lerp(bottomY, ty, pull),
      lerp(-0.02, tz, pull),
      -lean * pull,
    );
    pose.shoulderLiftR = lerp(0.045, -0.018, pull);
    pose.shoulderLiftL = lerp(0.02, -0.02, pull);
    pose.handR.set(mx, my, mz);
    pose.handL.copy(mix(o.help, pull));
    pose.elbowPoleR = mix(o.mainPole, pull).normalize();
    pose.elbowPoleL = mix(o.helpPole, pull).normalize();
    hangLegs(pose, o.legs ?? 'straight');
    o.gear(eq, pose, pull);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  };

const MAIN_POLE = [
  [-0.65, -0.65, 0.35],
  [-0.6, -0.72, 0.3],
] as const;
const onRig = (eq: EquipmentSet, pose: RigPose, palm: 'pronated' | 'supinated' = 'pronated') => {
  eq.pullupRig.visible = true;
  gripAxes(pose, palm);
};

/** A pair of rings hung close together; the body rises past one side of them, then the other. */
const ringCommando: ExerciseEvaluator = ({ cycle01, eq }) => {
  const wave = Math.sin(cycle01 * Math.PI * 2);
  const pull = Math.abs(wave) ** 1.15;
  const side = -Math.sign(wave) * THREE.MathUtils.smoothstep(pull, 0, 0.7);
  const width = 0.09;
  const bottom = BAR_Y - 0.505 - 0.045 - 0.418;
  const pose = uprightBody(side * 0.17, lerp(bottom, 1.69, pull), lerp(-0.05, -0.02, pull), 0);
  pose.shoulderLiftL = pose.shoulderLiftR = lerp(0.045, -0.018, pull);
  pose.handL.set(width, BAR_Y, 0.05);
  pose.handR.set(-width, BAR_Y, -0.05);
  pose.elbowPoleL.set(0.55, -0.7, 0.45);
  pose.elbowPoleR.set(-0.55, -0.7, 0.45);
  pose.headForward = v(-side * 0.35, 0.05, 0.94).normalize();
  hangLegs(pose, 'straight');
  hangRings(eq, pose, 1, 0.12);
  return { pose, phaseIndex: swingPhase(cycle01), contraction01: pull, cycle01 };
};

/** Chest stays at ring height while the body slides from one ring to the other. */
const ringTypewriter: ExerciseEvaluator = ({ cycle01, eq }) => {
  const wave = keyframes(cycle01, [
    [0, 0],
    [0.16, 1],
    [0.34, 1],
    [0.66, -1],
    [0.84, -1],
  ]);
  const x = wave * 0.24;
  const pose = uprightBody(x, 1.7 - 0.01 * wave * wave, -0.03, 0);
  pose.shoulderLiftL = pose.shoulderLiftR = -0.01;
  for (const side of SIDES) {
    const s = sign(side);
    // The far arm straightens and its ring drifts out a little.
    const far = Math.max(0, -s * wave);
    pose[`hand${side}`].set(s * lerp(0.36, 0.42, far), BAR_Y - 0.02 * far, 0);
    pose[`elbowPole${side}`].set(s * 0.45, lerp(-0.8, -0.3, far), lerp(0.4, -0.6, far)).normalize();
  }
  hangLegs(pose, 'straight');
  hangRings(eq, pose, 0.3, 0.38);
  return { pose, phaseIndex: swingPhase(cycle01), contraction01: 0.9, cycle01 };
};

/** Explodes up from a narrow grip, catches wide, and the next rep brings the hands back in. */
const doubleDyno: ExerciseEvaluator = ({ cycle01, eq }) => {
  const at = (keys: readonly (readonly [number, number])[]) => keyframes(cycle01, keys);
  const width = at([
    [0, 0.2],
    [0.22, 0.2],
    [0.31, 0.42],
    [0.72, 0.42],
    [0.81, 0.2],
  ]);
  const rise = at([
    [0, 0],
    [0.12, 0],
    [0.26, 1],
    [0.29, 1],
    [0.42, 0],
    [0.62, 0],
    [0.76, 1],
    [0.79, 1],
    [0.92, 0],
  ]);
  const off = at([
    [0, 0],
    [0.24, 0],
    [0.27, 1],
    [0.3, 0],
    [0.74, 0],
    [0.77, 1],
    [0.8, 0],
  ]);
  const drop = Math.sqrt(STRAIGHT_ARM ** 2 - (width - 0.196) ** 2);
  const bottom = BAR_Y - drop - 0.045 - 0.418;
  const pose = uprightBody(0, lerp(bottom, 1.88, rise), lerp(-0.02, -0.13, rise), 0.12 * -rise);
  pose.shoulderLiftL = pose.shoulderLiftR = lerp(0.045, -0.015, rise);
  for (const side of SIDES) {
    const s = sign(side);
    pose[`hand${side}`].set(s * width, BAR_Y + 0.05 * off, -0.02 * off);
    pose[`elbowPole${side}`].set(s * 0.65, lerp(-0.6, -0.4, rise), lerp(0.35, -0.55, rise));
    pose[`elbowPole${side}`].normalize();
  }
  hangLegs(pose, 'straight');
  onRig(eq, pose);
  return {
    pose,
    phaseIndex: stage(cycle01 % 0.5, [0.04, 0.12, 0.27]),
    contraction01: rise,
    cycle01,
  };
};

/** Both fists stacked on one towel, elbows held at a right angle. */
const oneTowelHold: ExerciseEvaluator = ({ phaseIndex, cycle01, eq }) => {
  const pose = uprightBody(0, 1.4, -0.21, 0);
  pose.handL.set(0.012, 1.98, 0.02);
  pose.handR.set(-0.012, 1.87, 0.02);
  pose.elbowPoleL.set(0.5, -0.85, 0.15);
  pose.elbowPoleR.set(-0.5, -0.85, 0.15);
  pose.shoulderLiftL = pose.shoulderLiftR = -0.02;
  hangLegs(pose, 'straight');
  eq.pullupRig.visible = true;
  const top = v(0, BAR_Y, 0);
  clothTail(eq, pose, 'L', top, 0.34);
  noTail(eq, 'R');
  pose.handGripAxisR = v(0, 1, 0);
  pose.spineMid = breathingSpine(pose, Math.sin(cycle01 * Math.PI * 2));
  return { pose, phaseIndex, contraction01: 0.85, cycle01 };
};

/** Hollow of the back against the bar, rolled over it and pressed to support. */
const barMuscleUp: ExerciseEvaluator = ({ cycle01, eq }) => {
  const at = (support: number, dip: number, high: number, hangs: number) =>
    keyframes(cycle01, [
      [0, support],
      [0.12, dip],
      [0.22, high],
      [0.36, hangs],
      [0.46, hangs],
      [0.62, high],
      [0.71, dip],
      [0.86, support],
    ]);
  const lean = at(0.16, 0.72, -0.42, 0);
  const pose = uprightBody(
    0,
    BAR_Y + at(0.5, 0.2, -0.07, -0.5) - 0.418 * Math.cos(lean),
    at(0.02, 0.03, -0.24, -0.03) - 0.418 * Math.sin(lean) - at(0.02, 0, 0, 0),
    lean,
  );
  const width = 0.27;
  pose.handL.set(width, BAR_Y, 0);
  pose.handR.set(-width, BAR_Y, 0);
  const over = at(1, 1, 0.4, 0);
  const pole = v(0.55, -0.6, 0.55).lerp(v(0.4, 0.35, -0.85), over);
  pole.x += 0.45 * Math.sin(over * Math.PI);
  pose.elbowPoleL = pole.normalize();
  pose.elbowPoleR = pole.clone().setX(-pole.x);
  pose.shoulderLiftL = pose.shoulderLiftR = at(-0.03, 0, -0.01, 0.045);
  const hip = at(6, 26, 30, 10);
  for (const side of SIDES) setLegFromTrunk(pose, side, hip, 4, 1, 0.92);
  onRig(eq, pose);
  const hook = at(0, 0.4, 0.8, 0);
  if (hook > 0.001) {
    const prevL = pose.handL.clone();
    const prevR = pose.handR.clone();
    hookWrists(
      pose,
      v(0, -1, 0.05)
        .lerp(v(0, 0.2, 0.98), hook)
        .normalize(),
    );
    const blend = THREE.MathUtils.smoothstep(hook, 0, 0.6);
    pose.handL.lerpVectors(prevL, pose.handL, blend);
    pose.handR.lerpVectors(prevR, pose.handR, blend);
    if (blend < 1) {
      pose.knucklesL = undefined;
      pose.knucklesR = undefined;
    }
  }
  return {
    pose,
    phaseIndex: stage(cycle01, [0.36, 0.46, 0.71]),
    contraction01: at(0.5, 1, 1, 0.3),
    cycle01,
  };
};

const NEUTRAL_THUMB = v(0, 0, -1);

export const HANG_MOVES = {
  edge_hang_open_hand: hang({ support: 'board', width: 0.24, lift: -0.02, open: true }),
  edge_hang_half_crimp: hang({ support: 'board', width: 0.24, lift: -0.02 }),
  edge_hang_three_finger: hang({
    support: 'board',
    width: 0.2,
    lift: -0.02,
    open: true,
    legs: 'knees_up',
  }),
  edge_hang_feet_on_box: hang({
    support: 'board',
    width: 0.24,
    lift: -0.01,
    open: true,
    legs: 'feet_on_box',
  }),
  edge_hang_toes_on_box: hang({
    support: 'board',
    width: 0.18,
    lift: -0.02,
    open: true,
    legs: 'toes_on_box',
  }),
  towel_dead_hang: hang({ support: 'cloth', width: 0.2, y: 1.98, lift: -0.02 }),
  stall_hollow_hang: hang({ support: 'stall', width: 0.28, lift: -0.03, legs: 'hollow' }),
  stall_long_hang: hang({ support: 'stall', width: 0.32, lift: 0.03 }),
  stall_breathing_hang: hang({ support: 'stall', width: 0.34, lift: 0.045, bend: 0.8 }),
  stall_knee_float_hang: hang({ support: 'stall', width: 0.3, lift: -0.01, legs: 'knees_up' }),
  stall_scapular_pulse: hang({ support: 'stall', width: 0.32, lift: [0.05, -0.034] }),
  stall_arch_pull: hang({ support: 'stall', width: 0.34, lift: [0.05, -0.034], arch: [0, 26] }),
  stall_wide_scapular_pull: hang({ support: 'stall', width: 0.44, lift: [0.05, -0.034] }),
  stall_tuck_scapular_pull: hang({
    support: 'stall',
    width: 0.32,
    lift: [0.05, -0.034],
    legs: 'tuck',
  }),
  stall_l_hang_pull: hang({ support: 'stall', width: 0.32, lift: [0.05, -0.034], legs: 'l_sit' }),
  bar_arch_scapular_pull: hang({ width: 0.3, lift: [0.055, -0.034], arch: [0, 30] }),
  wide_grip_hang: hang({ width: 0.44, lift: 0.03 }),
  narrow_underhand_hang: hang({ width: 0.17, lift: 0.045, grip: 'supinated', legs: 'hollow' }),
  ring_scapular_pull: hang({ support: 'rings', width: 0.24, turn: 1, lift: [0.05, -0.034] }),
  ring_arch_scapular_pull: hang({
    support: 'rings',
    width: 0.25,
    turn: 0.9,
    lift: [0.05, -0.034],
    arch: [0, 30],
  }),
  ring_side_reach_pull: hang({
    support: 'rings',
    width: 0.24,
    turn: 0.6,
    lift: [0.03, -0.03],
    bend: 1,
  }),
  ring_semi_hang: ringSemiHang,
  stall_sternum_pull_up: stallPullUp,

  ring_commando: ringCommando,
  ring_typewriter: ringTypewriter,
  double_dyno: doubleDyno,
  one_towel_hold: oneTowelHold,
  bar_muscle_up: barMuscleUp,
  /** Right arm chins; the left presses its ring down and out to straight. */
  ring_mantle_chin: uneven({
    main: [-0.17, BAR_Y, 0],
    help: [
      [0.34, BAR_Y - 0.06, 0],
      [0.5, 1.62, 0.02],
    ],
    top: [-0.06, 1.7, -0.02, 0.08],
    hangX: -0.02,
    mainPole: [
      [-0.2, -0.5, 0.84],
      [-0.2, -0.6, 0.77],
    ],
    helpPole: [
      [0.75, -0.6, -0.2],
      [0.6, 0.1, -0.8],
    ],
    gear: (eq, pose) => {
      hangRings(eq, pose, 1.7, 0.3);
    },
  }),
  one_towel_offset_pull_up: uneven({
    main: [-0.2, BAR_Y, 0],
    help: [
      [0.2, 1.9, 0.02],
      [0.2, 1.9, 0.02],
    ],
    top: [-0.03, 1.7, -0.06, 0.12],
    hangX: -0.02,
    mainPole: MAIN_POLE,
    helpPole: [
      [0.7, -0.65, 0.2],
      [0.55, 0, -0.84],
    ],
    gear: (eq, pose) => {
      onRig(eq, pose);
      noTail(eq, 'R');
      clothTail(eq, pose, 'L', v(0.2, BAR_Y, 0), 0.2);
    },
  }),
  /** The towel hand stays long and far out to the side. */
  towel_archer_pull_up: uneven({
    main: [-0.24, BAR_Y, 0],
    help: [
      [0.42, 1.86, 0],
      [0.45, 1.88, 0],
    ],
    top: [-0.14, 1.7, -0.06, 0.1],
    hangX: -0.05,
    mainPole: MAIN_POLE,
    helpPole: [
      [0.4, -0.8, 0.3],
      [0.3, 0.2, -0.9],
    ],
    gear: (eq, pose) => {
      onRig(eq, pose);
      noTail(eq, 'R');
      clothTail(eq, pose, 'L', v(0.42, BAR_Y, 0), 0.2);
    },
  }),
  band_offset_pull_up: uneven({
    main: [-0.2, BAR_Y, 0],
    help: [
      [0.2, 1.72, 0.06],
      [0.22, 1.52, 0.06],
    ],
    top: [-0.03, 1.7, -0.06, 0.12],
    hangX: -0.02,
    mainPole: MAIN_POLE,
    helpPole: [
      [0.7, -0.5, -0.4],
      [0.5, 0.2, -0.84],
    ],
    gear: (eq, pose) => {
      onRig(eq, pose);
      // Palm down on the lower end of a loop slung over the bar.
      const { x, y, z } = pose.handL;
      positionBandBetween(eq.use('resistanceBand'), [
        v(x + 0.03, BAR_Y, 0),
        v(x + 0.045, y - 0.01, z),
        v(x - 0.045, y - 0.01, z),
        v(x - 0.03, BAR_Y, 0),
      ]);
    },
  }),
  uneven_ring_pull_up: uneven({
    main: [-0.2, BAR_Y, 0],
    help: [
      [0.24, 1.94, 0],
      [0.26, 1.94, 0],
    ],
    top: [-0.03, 1.7, -0.04, 0.06],
    hangX: -0.02,
    mainPole: [
      [-0.4, -0.5, 0.75],
      [-0.4, -0.65, 0.6],
    ],
    helpPole: [
      [0.6, -0.7, 0.3],
      [0.5, 0, -0.86],
    ],
    gear: (eq, pose) => {
      hangRings(eq, pose, 1, 0.23);
      pose.handGripAxisR = NEUTRAL_THUMB.clone();
    },
  }),
} satisfies Record<string, ExerciseEvaluator>;
