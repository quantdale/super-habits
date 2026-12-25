import * as THREE from 'three';
import { showPressArmKit } from '@/reboot/workout/studio3d/equipmentPressArmProps';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  aimArm,
  easeInOut,
  keyframes,
  makeStandingBase,
  positionBandBetween,
  positionRingsAt,
  positionSeatedMachineArms,
  syncDumbbellToGrip,
  type AnimationFrameOutput,
  type ExerciseAnimContext,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import { ARM_DRILLS, type ArmDrill } from '@/reboot/workout/studio3d/animations/builders/armDrills';
import {
  hangFromStraps,
  openHand,
} from '@/reboot/workout/studio3d/animations/builders/armExtraLoads';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import {
  V_X,
  V_Y,
  V_Z,
  clampPoseArms,
  evalSideWaves,
  type SideMode,
} from '@/reboot/workout/studio3d/animations/builders/common';
import {
  SIDES,
  attachLoad,
  bendWrist,
  gripWidth,
  leanTrunk,
  limbDirection,
  makeArmBody,
  mixAim,
  placeArm,
  placeFreeHand,
  setThumb,
  sign,
  vec,
  type ArmAim,
  type ArmBase,
  type ArmGrip,
  type ArmLoad,
  type BandPath,
  type FreeHand,
  type PullFrom,
  type Thumbs,
} from '@/reboot/workout/studio3d/animations/builders/armShoulderKit';

type Move = {
  /** Arm position with no effort: the stretched or lowered end of the rep. */
  from: ArmAim;
  /** Arm position at full effort. */
  to: ArmAim;
  grip: ArmGrip;
  base?: ArmBase;
  pull?: PullFrom;
  /** Shoulder-blade lift that goes with raising the arm overhead, in metres. */
  shrug?: number;
};

/** Joint paths. An exercise picks one and changes only what makes it different. */
const MOVES = {
  // Elbow flexion
  curl: { from: [7, 20, 11, 82], to: [12, 50, 138, 86], grip: 'supinated' },
  drag_curl: { from: [5, -60, 14, 88], to: [40, -76, 112, 88], grip: 'supinated' },
  bayesian_curl: { from: [24, -82, -10, 90], to: [18, -78, 126, 86], grip: 'supinated' },
  incline_curl: { from: [6, 20, 9, 70], to: [10, 60, 134, 86], grip: 'supinated' },
  spider_curl: { from: [5, 90, 9, 90], to: [8, 90, 136, 90], grip: 'supinated' },
  preacher_curl: { from: [62, 90, 67, 90], to: [62, 90, 165, 90], grip: 'supinated' },
  shoulder_height_curl: { from: [90, 8, 96, 8], to: [92, 8, 214, 4], grip: 'supinated' },
  concentration_curl: { from: [12, 60, 16, 90], to: [12, 60, 140, 120], grip: 'supinated' },
  floor_curl: { from: [101, 82, 121, 90], to: [97, 76, 214, 90], grip: 'supinated' },
  // Elbow extension
  pushdown: { from: [8, 30, 126, 88], to: [8, 30, 12, 84], grip: 'neutral' },
  kickback: { from: [-86, 82, -2, 90], to: [-86, 82, -81, 88], grip: 'neutral' },
  overhead_extension: { from: [170, 74, 302, 92], to: [172, 76, 177, 84], grip: 'neutral' },
  skull_crusher: { from: [192, 88, 292, 90], to: [190, 88, 196, 90], grip: 'neutral' },
  floor_skull_crusher: { from: [216, 86, 331, 90], to: [196, 88, 201, 90], grip: 'neutral' },
  rolling_extension: { from: [214, 86, 322, 90], to: [180, 88, 184, 90], grip: 'neutral' },
  jm_press: { from: [124, 62, 246, 92], to: [172, 84, 178, 90], grip: 'pronated' },
  tate_press: { from: [122, 6, 262, 2], to: [166, 14, 174, 8], grip: 'neutral' },
  // Raises
  lateral_raise: { from: [8, 14, 13, 34], to: [87, 14, 85, 22], grip: 'pronated' },
  scaption_raise: { from: [8, 40, 13, 48], to: [89, 35, 87, 39], grip: 'neutral' },
  front_raise: { from: [8, 70, 13, 88], to: [89, 86, 92, 89], grip: 'pronated' },
  overhead_raise: { from: [8, 70, 13, 88], to: [168, 80, 171, 86], grip: 'neutral', shrug: 0.03 },
  lu_raise: { from: [8, 12, 13, 26], to: [166, 10, 172, 4], grip: 'pronated', shrug: 0.035 },
  rear_fly: { from: [9, 40, 16, 84], to: [82, -6, 82, 10], grip: 'pronated' },
  chest_height_fly: { from: [88, 112, 92, 134], to: [84, 0, 86, 8], grip: 'pronated' },
  // Lying face down on an incline bench, raising in line with the trunk
  prone_y: { from: [5, 90, 9, 90], to: [117, 47, 119, 50], grip: 'neutral' },
  prone_i: { from: [5, 90, 9, 90], to: [124, 84, 127, 87], grip: 'neutral' },
  prone_scaption: { from: [5, 90, 9, 90], to: [94, 34, 96, 38], grip: 'neutral' },
  // Lying face down on the floor
  floor_i: { from: [78, 84, 82, 88], to: [98, 84, 101, 88], grip: 'neutral' },
  floor_y: { from: [78, 58, 82, 62], to: [98, 58, 101, 62], grip: 'neutral' },
  floor_t: { from: [78, 2, 82, 6], to: [97, -4, 100, 2], grip: 'neutral' },
  floor_w: { from: [84, -40, 86, 62], to: [97, -42, 113, 58], grip: 'neutral' },
  // Shoulder rotation about a still elbow
  external_rotation: { from: [3, 10, 88, 146], to: [3, 10, 88, 28], grip: 'neutral' },
  internal_rotation: { from: [3, 10, 88, 28], to: [3, 10, 88, 146], grip: 'neutral' },
  raised_external_rotation: { from: [90, 4, 90, 90], to: [90, 4, 172, 90], grip: 'pronated' },
  raised_internal_rotation: { from: [90, 4, 172, 90], to: [90, 4, 88, 90], grip: 'pronated' },
  prone_external_rotation: { from: [90, 0, 8, 90], to: [90, 0, 92, 90], grip: 'pronated' },
  // Bands held between the hands
  overhead_pull_apart: { from: [168, 20, 172, 14], to: [100, 4, 104, 0], grip: 'neutral' },
  diagonal_pull_apart: { from: [88, 92, 92, 92], to: [140, 6, 143, 4], grip: 'pronated' },
  // Wrist only: the forearms stay on the thighs
  wrist_curl: { from: [0, 0, 82, 90, 88, -58], to: [0, 0, 82, 90, 88, 52], grip: 'supinated' },
  wrist_extension: {
    from: [0, 0, 82, 90, -88, 56],
    to: [0, 0, 82, 90, -88, -52],
    grip: 'pronated',
  },
  radial_lift: { from: [0, 0, 82, 90, 0, 0, -34], to: [0, 0, 82, 90, 0, 0, 32], grip: 'neutral' },
  ulnar_lift: { from: [0, 0, 82, 90, 0, 0, 26], to: [0, 0, 82, 90, 0, 0, -36], grip: 'neutral' },
  forearm_turn: { from: [0, 0, 82, 90, 0], to: [0, 0, 82, 90, 88], grip: 'neutral' },
} satisfies Record<string, Move>;

const WRIST_MOVES: readonly string[] = [
  'wrist_curl',
  'wrist_extension',
  'radial_lift',
  'ulnar_lift',
  'forearm_turn',
];

const ROLL: Record<ArmGrip, number> = { neutral: 0, supinated: 88, pronated: -88 };

/** Step-by-step arm sequences: `[cycle, arm]` keys and where the four phase labels change. */
type Sequence = {
  keys: readonly (readonly [number, ArmAim])[];
  cuts: readonly [number, number, number];
};

const HANG: ArmAim = [5, 90, 9, 90, 0];
const SIDE_HANG: ArmAim = [8, 14, 13, 34, -88];
const LATERAL: ArmAim = [87, 14, 85, 22, -88];
const FRONT: ArmAim = [88, 86, 91, 89, -30];

const SEQUENCES = {
  /** Lower with long arms, bend at the bottom, lift with short arms, straighten at the top. */
  poliquin: {
    keys: [
      [0, LATERAL],
      [0.4, SIDE_HANG],
      [0.5, [10, 14, 84, 88, 0]],
      [0.84, [84, 14, 88, 86, -88]],
    ],
    cuts: [0.42, 0.5, 0.84],
  },
  /** Side, front, overhead and back the same way. */
  six_way: {
    keys: [
      [0, SIDE_HANG],
      [0.13, LATERAL],
      [0.27, FRONT],
      [0.41, [166, 80, 170, 86, 0]],
      [0.5, [166, 80, 170, 86, 0]],
      [0.63, FRONT],
      [0.78, LATERAL],
      [0.95, SIDE_HANG],
    ],
    cuts: [0.27, 0.5, 0.78],
  },
  /** One I, one Y and one T, each from a dead hang. */
  iyt: {
    keys: [
      [0, HANG],
      [0.13, [124, 84, 127, 87, 0]],
      [0.19, [124, 84, 127, 87, 0]],
      [0.31, HANG],
      [0.44, [117, 47, 119, 50, 0]],
      [0.5, [117, 47, 119, 50, 0]],
      [0.62, HANG],
      [0.75, [92, -2, 94, 4, 0]],
      [0.82, [92, -2, 94, 4, 0]],
      [0.96, HANG],
    ],
    cuts: [0.31, 0.62, 0.84],
  },
  /** Long arms overhead, elbows pulled down into a W, and back. */
  w_pull: {
    keys: [
      [0, [97, -42, 108, 62, 0]],
      [0.14, [97, -42, 108, 62, 0]],
      [0.48, [96, 80, 99, 84, 0]],
      [0.56, [96, 80, 99, 84, 0]],
      [0.88, [97, -42, 108, 62, 0]],
    ],
    cuts: [0.44, 0.58, 0.86],
  },
  /** Straight arms sweep wide from overhead to the hips without touching the floor. */
  snow_angel: {
    keys: [
      [0, [97, 76, 99, 80, 0]],
      [0.06, [97, 76, 99, 80, 0]],
      [0.44, [97, -72, 99, -68, 0]],
      [0.52, [97, -72, 99, -68, 0]],
      [0.92, [97, 76, 99, 80, 0]],
    ],
    cuts: [0.42, 0.54, 0.9],
  },
} satisfies Record<string, Sequence>;

/** Movements that are not a hinge at one joint and have their own drawing. */
export type ArmSpecial =
  | ArmDrill
  | 'bus_driver'
  | 'plate_halo'
  | 'side_lying_lateral_raise'
  | 'side_lying_external_rotation'
  | 'side_lying_internal_rotation'
  | 'wall_iso_external_rotation'
  | 'wall_iso_internal_rotation'
  | 'wall_iso_abduction'
  | 'wall_iso_scaption'
  | 'wall_iso_flexion'
  | 'wall_iso_extension'
  | 'wall_slide'
  | 'roller_wall_slide'
  | 'machine_lateral_raise'
  | 'reverse_pec_deck'
  | 'ring_curl'
  | 'ring_pelican'
  | 'ring_extension'
  | 'wrist_roller_flexion'
  | 'wrist_roller_extension'
  | 'wrist_circles';

export type ArmProgram =
  | 'rep'
  /** Seven-and-seven-and-seven, shown as two bottom halves, two top halves and full reps */
  | 'twenty_ones'
  /** Stops at 90 degrees on the way up */
  | 'pause'
  /** The hips help the lift, the arms lower alone */
  | 'cheat'
  /** Palms up on the way up, palms down on the way down */
  | 'zottman'
  /** Neutral at the bottom, turning palms up during the lift */
  | 'supinating'
  /** The other hand helps lift, then lets go for the lowering */
  | 'assisted'
  /** The hands come off the wall at the top */
  | 'lift_off';

export type ArmShoulderMotionSpec = {
  move: keyof typeof MOVES | keyof typeof SEQUENCES | ArmSpecial;
  base?: ArmBase;
  load?: ArmLoad;
  grip?: ArmGrip;
  sideMode?: SideMode;
  program?: ArmProgram;
  isHold?: boolean;
  /** Replaces one end of the move. */
  from?: ArmAim;
  to?: ArmAim;
  /** Right-arm end positions when the two arms do different things. */
  toRight?: ArmAim;
  fromRight?: ArmAim;
  /** Half the distance between the hands, for bars and other shared handles. */
  gripX?: number;
  /** Side, height and extra distance of the pulley or band anchor. */
  pull?: PullFrom;
  band?: BandPath;
  crossed?: boolean;
  crossZ?: number;
  free?: FreeHand;
  /** Trunk lean in degrees, forward when positive. */
  lean?: number;
  /** Sideways lean away from the working arm, in degrees. */
  sideLean?: number;
  /** The handle rolls to the fingertips at the bottom. */
  fingerRoll?: boolean;
  /** Open hands: a cuff or strap carries the load. */
  relaxed?: boolean;
  /** Depth of a pulley that stands at the side, for a cable that runs behind the body. */
  pullZ?: number;
  /** Sideways place of a pulley in front or behind, when not in line with the working shoulder. */
  pullX?: number;
  /** Bends the trunk sideways from the hips, toward the right when positive. */
  trunkLean?: number;
  /** Lifts the chest off the floor in prone work, in degrees. */
  chestLift?: number;
  /** Pinches a small rolled towel between the right elbow and the ribs. */
  towelRoll?: boolean;
  /** Part of the full path that is used, 0..1 at each end, by movements with their own drawing. */
  range?: readonly [number, number];
  /** Another way to hang from the rings or a different lean. */
  rings?: RingOptions;
};

export type RingOptions = {
  footZ?: number;
  strap?: number;
  tips?: readonly [number, number];
  /** Gripped by the ring, a suspension-trainer handle, or a towel through the ring. */
  hold?: 'ring' | 'handle' | 'towel';
  /** Degrees of wrist flexion that keep the wrist over the ring. */
  wrist?: number;
};

type Phase = 0 | 1 | 2 | 3;

const phaseFrom = (t: number, [a, b, c]: readonly [number, number, number]): Phase =>
  t < a ? 0 : t < b ? 1 : t < c ? 2 : 3;

/** Bottom halves twice, top halves twice, then full reps. */
const TWENTY_ONES: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.07, 0.6],
  [0.14, 0],
  [0.21, 0.6],
  [0.28, 0],
  [0.38, 1],
  [0.45, 0.6],
  [0.52, 1],
  [0.59, 0.6],
  [0.66, 1],
  [0.78, 0],
  [0.88, 1],
  [0.98, 0],
];

const PAUSE_REP: readonly (readonly [number, number])[] = [
  [0, 1],
  [0.05, 1],
  [0.42, 0],
  [0.46, 0],
  [0.59, 0.62],
  [0.81, 0.62],
  [0.92, 1],
];

type Beat = {
  efforts: Record<Side, number>;
  phaseIndex: Phase;
  /** Forearm roll that replaces the grip's own, when the hands turn during the rep. */
  roll?: number;
  /** 0..1 help from the hips or the other hand while lifting. */
  help: number;
};

function readBeat(spec: ArmShoulderMotionSpec, ctx: ExerciseAnimContext): Beat {
  const { cycle01: t, depth } = ctx;
  const same = (e: number) => ({ L: e, R: e });
  const lifting = t > 0.46 && t < 0.88 ? Math.sin(((t - 0.46) / 0.42) * Math.PI) : 0;
  if (spec.isHold) {
    const tremble = 1 - 0.012 * (0.5 + 0.5 * Math.sin(t * Math.PI * 2));
    return { efforts: same(tremble), phaseIndex: ctx.phaseIndex, help: 0 };
  }
  switch (spec.program) {
    case 'twenty_ones':
      return {
        efforts: same(keyframes(t, TWENTY_ONES)),
        phaseIndex: phaseFrom(t, [0.28, 0.4, 0.68]),
        help: 0,
      };
    case 'pause':
      return {
        efforts: same(keyframes(t, PAUSE_REP)),
        phaseIndex: phaseFrom(t, [0.44, 0.59, 0.81]),
        help: 0,
      };
    case 'zottman': {
      const roll = keyframes(t, [
        [0, -84],
        [0.4, -84],
        [0.5, 84],
        [0.84, 84],
      ]);
      return { efforts: same(1 - depth), phaseIndex: ctx.phaseIndex, roll, help: 0 };
    }
    default:
  }
  if (spec.sideMode === 'alternating') {
    const { l, r } = evalSideWaves(t, depth, 'alternating');
    return { efforts: { L: l, R: r }, phaseIndex: phaseFrom(t, [0.25, 0.5, 0.75]), help: 0 };
  }
  if (spec.sideMode === 'seesaw') {
    const l = 0.5 + 0.5 * Math.cos(t * Math.PI * 2);
    return {
      efforts: { L: l, R: 1 - l },
      phaseIndex: phaseFrom(t, [0.42, 0.56, 0.92]),
      help: 0,
    };
  }
  return { efforts: same(1 - depth), phaseIndex: ctx.phaseIndex, help: lifting };
}

/** Arm position part-way through a sequence, easing from key to key. */
function readSequence({ keys }: Sequence, t: number): ArmAim {
  const next = keys.findIndex(([at]) => at > t);
  const [t0, from] = keys[(next < 0 ? keys.length : next) - 1];
  const [t1, to] = next < 0 ? ([1, keys[0][1]] as const) : keys[next];
  return mixAim(from, to, easeInOut((t - t0) / (t1 - t0)));
}

const workingSides = (mode: SideMode | undefined): readonly Side[] =>
  mode === 'left' ? ['L'] : mode === 'right' ? ['R'] : SIDES;

/** Tips the whole body sideways about the feet, so the arms stay square to the trunk. */
function leanSideways(pose: RigPose, deg: number) {
  const turn = new THREE.Quaternion().setFromAxisAngle(V_Z, (deg * Math.PI) / 180);
  for (const part of [pose.pelvis, pose.ribcage, pose.head]) part.applyQuaternion(turn);
  pose.torsoRight.applyQuaternion(turn);
}

function leanTrunkSideways(pose: RigPose, deg: number) {
  const turn = new THREE.Quaternion().setFromAxisAngle(V_Z, (deg * Math.PI) / 180);
  for (const part of [pose.ribcage, pose.head]) {
    part.sub(pose.pelvis).applyQuaternion(turn).add(pose.pelvis);
  }
  pose.torsoRight.applyQuaternion(turn);
}

/** Lying face down: raises ribs and head about the hips. */
function liftChest(pose: RigPose, deg: number) {
  const turn = new THREE.Quaternion().setFromAxisAngle(V_X, (-deg * Math.PI) / 180);
  for (const part of [pose.ribcage, pose.head]) {
    part.sub(pose.pelvis).applyQuaternion(turn).add(pose.pelvis);
  }
  pose.torsoForward.applyQuaternion(turn);
}

const withinRange = (effort: number, [low, high]: readonly [number, number] = [0, 1]) =>
  THREE.MathUtils.lerp(low, high, effort);

export function createArmShoulderIsoEvaluator(spec: ArmShoulderMotionSpec): ExerciseEvaluator {
  if (spec.move in SPECIALS) {
    const draw = SPECIALS[spec.move as ArmSpecial];
    return (ctx) => draw(ctx, spec);
  }
  const sequence = spec.move in SEQUENCES ? SEQUENCES[spec.move as 'iyt'] : undefined;
  const move: Move = sequence
    ? { from: HANG, to: HANG, grip: 'neutral' }
    : MOVES[spec.move as keyof typeof MOVES];
  const from = spec.from ?? move.from;
  const to = spec.to ?? move.to;
  const grip = spec.grip ?? move.grip;
  const sides = workingSides(spec.sideMode);
  const load = spec.load ?? 'none';
  const wristOnly = WRIST_MOVES.includes(spec.move);
  const base = spec.base ?? (wristOnly ? 'forearms_on_thighs' : 'stand');

  return (ctx) => {
    const { eq, cycle01 } = ctx;
    const beat = readBeat(spec, ctx);
    const pose = makeArmBody(eq, base, spec.lean);
    if (spec.program === 'cheat') {
      const push = keyframes(cycle01, [
        [0, 0],
        [0.42, 0],
        [0.52, 1],
        [0.68, -0.7],
        [0.86, 0],
      ]);
      pose.pelvis.y -= Math.max(0, push) * 0.03;
      leanTrunk(pose, push * 14);
    }
    if (spec.sideLean) leanSideways(pose, spec.sideLean);
    if (spec.trunkLean) leanTrunkSideways(pose, spec.trunkLean);
    if (spec.chestLift) liftChest(pose, spec.chestLift);

    const thumbs: Thumbs = { L: V_Z.clone(), R: V_Z.clone() };
    for (const side of sides) {
      const effort = beat.efforts[side];
      const right = side === 'R';
      const aim = sequence
        ? readSequence(sequence, cycle01)
        : mixAim((right && spec.fromRight) || from, (right && spec.toRight) || to, effort);
      const turning = spec.program === 'supinating' ? 92 * easeInOut(effort * 1.25) : undefined;
      const roll =
        beat.roll ?? turning ?? (from[4] !== undefined || sequence ? (aim[4] ?? 0) : ROLL[grip]);
      if (spec.program === 'lift_off') {
        const off = topHover(cycle01) * 14;
        placeArm(pose, side, [aim[0], aim[1] + off, aim[2], aim[3] + off, roll]);
        thumbs[side] = V_Y.clone();
        continue;
      }
      const lift = (move.shrug ?? 0) * effort;
      if (lift) pose[`shoulderLift${side}`] = lift;
      if (wristOnly) {
        const thumb = vec(Math.sin((roll * Math.PI) / 180) * sign(side), 0, 0);
        thumb.y = Math.cos((roll * Math.PI) / 180);
        thumbs[side] = bendWrist(pose, side, thumb, aim[5] ?? 0, aim[6] ?? 0);
      } else {
        thumbs[side] = placeArm(pose, side, [aim[0], aim[1], aim[2], aim[3], roll, aim[5], aim[6]]);
      }
    }
    if (spec.gripX !== undefined) gripWidth(pose, spec.gripX);
    if (load === 'db_cupped' || load === 'kb_cupped') {
      for (const side of SIDES) {
        pose[`handPosture${side}`] = 'flat';
        pose[`handPalmNormal${side}`] = V_Y.clone();
        pose[`handForward${side}`] = vec(-sign(side) * 0.5, 0, pose.handL.z < 0.02 ? -0.86 : 0.86);
      }
    }
    if (sides.length === 1) {
      const other = sides[0] === 'L' ? 'R' : 'L';
      const free = spec.free ?? (wristOnly ? 'thigh' : 'hip');
      placeFreeHand(pose, other, free, spec.program === 'assisted' ? beat.help : 0);
    }

    if (spec.relaxed) for (const side of sides) openHand(pose, side, thumbs[side]);
    const effort = Math.max(...sides.map((side) => beat.efforts[side]));
    attachLoad(eq, pose, load, {
      sides,
      thumbs,
      effort,
      grip,
      pull: spec.pull ?? move.pull ?? ['front', 0.2],
      band: spec.band ?? 'feet',
      crossed: spec.crossed ?? false,
      crossZ: spec.crossZ ?? 0,
      pullZ: spec.pullZ,
      pullX: spec.pullX,
      fingerRoll: spec.fingerRoll ? easeInOut(1 - effort * 1.6) : 0,
    });
    if (spec.towelRoll) {
      const roll = showPressArmKit(eq.use('pressArmKit'), ['thickGrips']);
      roll.thickGripL.visible = false;
      const { shoulder, elbow } = solveArm(pose, 'R');
      roll.thickGripR.position
        .copy(shoulder)
        .lerp(elbow, 0.82)
        .add(vec(0.055, 0, 0));
      roll.thickGripR.quaternion.setFromUnitVectors(V_X, V_Z);
    }
    return {
      pose,
      phaseIndex: sequence ? phaseFrom(cycle01, sequence.cuts) : beat.phaseIndex,
      contraction01: sequence ? 0.7 : effort,
      cycle01,
    };
  };
}

// ---------------------------------------------------------------------------
// Movements with their own drawing
// ---------------------------------------------------------------------------

type Draw = (ctx: ExerciseAnimContext, spec: ArmShoulderMotionSpec) => AnimationFrameOutput;

/** Arms held out in front while the plate turns like a steering wheel. */
const drawBusDriver: Draw = ({ cycle01, eq }) => {
  const pose = makeStandingBase(0.88, -0.03, 0.17);
  const turn = Math.sin(cycle01 * Math.PI * 2) * 1.4;
  const centre = vec(0, 1.29, 0.47);
  for (const side of SIDES) {
    const angle = turn + (side === 'L' ? 0 : Math.PI);
    const rim = vec(Math.cos(angle), Math.sin(angle), 0);
    pose[`hand${side}`].copy(centre).addScaledVector(rim, 0.17);
    pose[`elbowPole${side}`].set(sign(side) * 0.55, -0.8, -0.1).normalize();
    setThumb(pose, side, vec(-rim.y, rim.x, 0).multiplyScalar(sign(side)));
  }
  clampPoseArms(pose);
  const plate = eq.use('weightPlate').root;
  plate.position.copy(centre);
  plate.rotation.set(0, 0, turn);
  const phaseIndex: Phase = phaseFrom(cycle01, [0.25, 0.5, 0.75]);
  return { pose, phaseIndex, contraction01: 0.85, cycle01 };
};

/** The plate rolls up over one side of the head, down behind the neck and round the other side. */
const drawPlateHalo: Draw = ({ cycle01, phaseIndex, eq }) => {
  const pose = makeStandingBase(0.87, 0, 0.18);
  const angle = cycle01 * Math.PI * 2;
  const front = (1 + Math.cos(angle)) / 2;
  const up = easeInOut((1 - front) * 1.7);
  const centre = vec(
    Math.sin(angle) * 0.1,
    1.24 + 0.55 * up - 0.1 * easeInOut((0.3 - front) / 0.3),
    0.03 + Math.cos(angle) * 0.34,
  );
  for (const side of SIDES) {
    pose[`hand${side}`].copy(centre).add(vec(sign(side) * 0.17, 0, 0));
    pose[`elbowPole${side}`]
      .set(sign(side) * 0.82, -0.2 + (1 - front) * 0.85, THREE.MathUtils.lerp(0.55, -0.42, front))
      .normalize();
    pose[`shoulderLift${side}`] = up * 0.045;
  }
  const tip = (1 - front) * Math.PI;
  const face = vec(0, Math.sin(tip), Math.cos(tip));
  clampPoseArms(pose);
  for (const side of SIDES) setThumb(pose, side, face);
  const plate = eq.use('weightPlate').root;
  plate.position.copy(pose.handL).lerp(pose.handR, 0.5);
  plate.rotation.x = -tip;
  return { pose, phaseIndex, contraction01: 0.55 + 0.4 * (1 - front), cycle01 };
};

/** On the right side, facing +X, head toward +Z: the left arm is on top. */
function makeSideLyingBody(eq: EquipmentSet, onBench: boolean): RigPose {
  if (onBench) eq.flatBench.visible = true;
  else eq.floorMat.visible = true;
  const y = onBench ? 0.6 : 0.16;
  const pose = makeStandingBase();
  pose.pelvis.set(0, y, -0.1);
  pose.ribcage.set(0, y + 0.06, 0.33);
  pose.head.set(0.01, y + 0.07, 0.54);
  pose.torsoForward.set(1, 0, 0);
  pose.torsoRight.set(0, -1, 0);
  pose.headForward = vec(1, 0, 0);
  const foot = onBench ? y - 0.08 : 0.09;
  pose.footL.set(0.16, foot + 0.12, -0.78);
  pose.footR.set(0.1, foot, -0.8);
  pose.footForwardL = vec(0.95, 0, -0.3);
  pose.footForwardR = vec(0.95, 0, -0.3);
  pose.kneePoleL.set(1, 0.1, 0.1).normalize();
  pose.kneePoleR.set(1, 0, 0.1).normalize();
  return pose;
}

/** The lower arm folds under the head. */
function pillowArm(pose: RigPose) {
  pose.handR.set(0.12, pose.head.y - 0.13, pose.head.z + 0.06);
  pose.elbowPoleR.set(0.75, -0.2, 0.6).normalize();
}

const drawSideLyingRaise: Draw = ({ depth, phaseIndex, cycle01, eq }, spec) => {
  const effort = withinRange(1 - depth, spec.range);
  const pose = makeSideLyingBody(eq, true);
  pillowArm(pose);
  const angle = -0.32 + effort * 1.42;
  const along = vec(0.2 - 0.12 * effort, Math.sin(angle), -Math.cos(angle));
  aimArm(pose, 'L', along, along.clone().add(vec(0.09, 0, 0)));
  eq.dumbbellL.visible = true;
  syncDumbbellToGrip(pose, 'L', eq.dumbbellL, V_X);
  return { pose, phaseIndex, contraction01: effort, cycle01 };
};

const drawSideLyingRotation =
  (outward: boolean): Draw =>
  ({ depth, phaseIndex, cycle01, eq }, spec) => {
    const effort = 1 - depth;
    const pose = makeSideLyingBody(eq, false);
    if (outward) {
      // Top arm: the elbow rests on the ribs and the forearm swings from the belly to the ceiling
      pillowArm(pose);
      const angle = -0.62 + effort * 1.72;
      aimArm(pose, 'L', vec(0.1, 0.03, -1), vec(Math.cos(angle), Math.sin(angle), 0.05));
      const top = solveArm(pose, 'L').hand;
      if (spec.load === 'band') {
        // The lower hand pins one end to the floor
        pose.handR.set(0.33, 0.045, 0.12);
        pose.elbowPoleR.set(0.5, -0.1, 0.8).normalize();
        setThumb(pose, 'L', vec(0, 0, 1));
        positionBandBetween(eq.use('resistanceBand'), [pose.handR, top]);
      } else {
        eq.dumbbellL.visible = true;
        syncDumbbellToGrip(pose, 'L', eq.dumbbellL, vec(0, 0, 1));
      }
      if (spec.program === 'assisted') {
        // The lower hand waits on the floor in front, then pushes the weight up
        const push =
          cycle01 > 0.4 && cycle01 < 0.94 ? Math.sin(((cycle01 - 0.4) / 0.54) * Math.PI) : 0;
        pose.handR.set(0.36, 0.06, 0.16);
        pose.handR.lerp(top.clone().add(vec(0.02, -0.08, 0.03)), easeInOut(push));
        pose.elbowPoleR.set(0.45, 0.25, 0.8).normalize();
      }
    } else {
      // Bottom arm: the elbow lies on the floor in front and the forearm swings up to the belly
      for (const part of [pose.pelvis, pose.ribcage, pose.head]) part.y += 0.05;
      aimArm(pose, 'L', vec(0.25, 0.1, -1), vec(0.2, -0.15, -1));
      const angle = 0.06 + effort * 1.2;
      aimArm(pose, 'R', vec(0.62, -0.1, -0.78), vec(Math.cos(angle), Math.sin(angle), 0.05));
      eq.dumbbellR.visible = true;
      syncDumbbellToGrip(pose, 'R', eq.dumbbellR, vec(0, 0, 1));
    }
    return { pose, phaseIndex, contraction01: effort, cycle01 };
  };

/** Stands the wall so its face passes through `point` and looks along `normal`. */
function standWall(eq: EquipmentSet, point: THREE.Vector3, normal: THREE.Vector3) {
  const wall = eq.use('studioWall').root;
  wall.rotation.y = Math.atan2(normal.x, normal.z);
  wall.position.copy(point).addScaledVector(normal, 0.395).setY(0);
}

type WallIso = 'external' | 'internal' | 'abduction' | 'scaption' | 'flexion' | 'extension';

/** The right arm pushes into a wall that does not move. */
const drawWallIso =
  (kind: WallIso): Draw =>
  ({ phaseIndex, cycle01, eq }) => {
    const push = 0.5 - 0.5 * Math.cos(cycle01 * Math.PI * 2);
    const pose = makeStandingBase(0.88, 0, 0.15);
    placeFreeHand(pose, 'L', 'side');
    const aims: Record<WallIso, ArmAim> = {
      external: [3, 10, 89, 62, 0],
      internal: [3, 10, 89, 96, 0],
      abduction: [21, 6, 86, 116, 0],
      scaption: [52, 36, 58, 38, 0],
      flexion: [6, 70, 88, 90, 0],
      extension: [-10, 88, 86, 92, 0],
    };
    placeArm(pose, 'R', aims[kind]);
    pose.handPostureR = 'fist';
    const { hand, elbow, forearmDir } = solveArm(pose, 'R');
    if (kind === 'external') {
      standWall(eq, vec(hand.x - 0.045, 0, 0.3), vec(1, 0, 0));
    } else if (kind === 'internal') {
      // The end of a wall, as in a doorway: the palm presses against the side facing the arm
      pose.handPostureR = 'flat';
      pose.handForwardR = forearmDir.clone();
      pose.handPalmNormalR = vec(-1, 0, 0);
      standWall(eq, vec(hand.x + 0.03, 0, hand.z + 0.68), vec(-1, 0, 0));
    } else if (kind === 'flexion') {
      standWall(eq, vec(0, 0, hand.z + 0.05), vec(0, 0, -1));
    } else if (kind === 'extension') {
      standWall(eq, vec(0, 0, Math.min(elbow.z - 0.045, -0.13)), vec(0, 0, 1));
    } else if (kind === 'abduction') {
      standWall(eq, vec(elbow.x - 0.05, 0, 0.1), vec(1, 0, 0));
    } else {
      const away = limbDirection('R', 90, 36).negate();
      standWall(eq, hand.clone().addScaledVector(away, -0.045), away);
    }
    return { pose, phaseIndex, contraction01: 0.6 + push * 0.4, cycle01 };
  };

/** Rises and falls once while the arms wait at the top of the loop. */
const topHover = (t: number) =>
  keyframes(t, [
    [0, 1],
    [0.06, 0],
    [0.84, 0],
    [0.93, 1],
    [1, 1],
  ]);

const WALL_Z = 0.4;

/** Forearms slide up a wall the figure faces, bare or with a roller between arms and wall. */
const drawWallSlide =
  (withRoller: boolean): Draw =>
  ({ depth, phaseIndex, cycle01, eq }, spec) => {
    const effort = 1 - depth;
    const single = spec.sideMode === 'right';
    const wall = eq.use('studioWall').root;
    wall.rotation.y = Math.PI;
    wall.position.z = WALL_Z - 0.395;
    const forearmZ = withRoller ? WALL_Z - 0.185 : WALL_Z - 0.045;
    const raise = THREE.MathUtils.lerp(76, 146, effort);
    const pose = makeStandingBase(0.88, 0, 0.15);
    const reach = Math.sin((raise * Math.PI) / 180) * 0.274;
    const chest = forearmZ - reach;
    const start = forearmZ - 0.274;
    pose.pelvis.z = start + (chest - start) * 0.55;
    pose.ribcage.z = chest;
    pose.head.z = chest + 0.01;
    pose.footL.z = pose.footR.z = start - 0.02;
    for (const side of SIDES) {
      pose[`shoulderLift${side}`] = effort * 0.035;
      pose[`shoulderProtract${side}`] = 0.02;
      if (single && side === 'L') {
        placeFreeHand(pose, 'L', 'side');
        continue;
      }
      // An optional lift-off tips the forearms back from the wall at the top
      const off = spec.program === 'lift_off' ? topHover(cycle01) * 12 : 0;
      placeArm(pose, side, [raise + off * 0.4, 86, 176 + off, 80, 0]);
      pose[`handPosture${side}`] = 'fist';
    }
    if (withRoller) {
      const { elbow, hand } = solveArm(pose, 'L');
      const roller = eq.use('foamRoller').root;
      // A roller travels half as far as the arms that roll over it
      roller.position.set(
        0,
        THREE.MathUtils.lerp(hand.y, elbow.y, 0.2 + effort * 0.5),
        WALL_Z - 0.077,
      );
    } else if (spec.load === 'none') {
      if (single) {
        pose.footL.z += 0.14;
        pose.footR.z -= 0.2;
      }
    } else {
      attachLoad(eq, pose, 'band', {
        sides: SIDES,
        thumbs: { L: V_Y, R: V_Y },
        effort,
        grip: 'neutral',
        pull: ['front', 0],
        band: 'wrists',
        crossed: false,
        crossZ: 0,
        fingerRoll: 0,
      });
    }
    return { pose, phaseIndex, contraction01: 0.4 + effort * 0.6, cycle01 };
  };

const drawMachineLateralRaise: Draw = ({ depth, phaseIndex, cycle01, eq }) => {
  const effort = 1 - depth;
  const machine = eq.use('seatedMachine');
  machine.root.position.set(0, 0.16, -0.34);
  const pose = makeStandingBase(0.88, 0, 0.17);
  for (const part of [pose.pelvis, pose.ribcage, pose.head]) part.z = 0.24;
  pose.footL.z = pose.footR.z = 0.26;
  pose.shoulderLiftR = effort * 0.02;
  placeArm(pose, 'R', [10 + effort * 74, 6, 16 + effort * 70, 20, -88]);
  pose.handL.set(0.215, 0.955, 0.285);
  pose.elbowPoleL.set(1, 0.05, -0.45).normalize();
  const rest = vec(0.3, 0.86, 0.28);
  const local = (p: THREE.Vector3) => p.clone().sub(machine.root.position);
  positionSeatedMachineArms(machine, local(rest), local(pose.handR), 'shoulder_press');
  return { pose, phaseIndex, contraction01: effort, cycle01 };
};

/** Sits facing the pad (-Z); each arm sweeps a lever with vertical handles. */
const drawReversePecDeck: Draw = ({ depth, phaseIndex, cycle01, eq }, spec) => {
  const effort = withinRange(1 - depth, spec.range);
  const deck = eq.use('pecDeck');
  const single = spec.sideMode === 'right';
  const pose = makeStandingBase();
  pose.pelvis.set(0, 0.55, 0.16);
  pose.ribcage.set(0, 0.99, 0.11);
  pose.head.set(0, 1.19, 0.09);
  pose.torsoForward.set(0, 0, -1);
  pose.torsoRight.set(1, 0, 0);
  pose.footL.set(-0.22, 0, -0.18);
  pose.footR.set(0.22, 0, -0.18);
  pose.kneePoleL.set(-0.15, 0.35, -0.92).normalize();
  pose.kneePoleR.set(0.15, 0.35, -0.92).normalize();
  const sweepOf = (e: number) => (single ? -0.34 + e * 1.84 : 0.14 + e * 1.36);
  const reach = 0.44;
  for (const side of SIDES) {
    const s = -sign(side);
    const working = !single || side === 'R';
    const sweep = working ? sweepOf(effort) : 0.6;
    const lever = side === 'L' ? deck.armL : deck.armR;
    lever.rotation.y = -s * (Math.PI - sweep);
    pose[`shoulderProtract${side}`] = working ? 0.045 - effort * effort * 0.075 : 0;
    if (working) {
      pose[`hand${side}`].set(
        s * (0.26 + Math.sin(sweep) * reach),
        0.98,
        0.16 - Math.cos(sweep) * reach,
      );
      pose[`elbowPole${side}`].set(s * 0.6, -0.2, 0.78).normalize();
      pose[`handGripAxis${side}`] = vec(0, -sign(side), 0);
      if (spec.grip === 'pronated') {
        // The upper pair of handles lies level, along the lever's own arc
        const along = vec(Math.cos(sweep) * s, 0, Math.sin(sweep));
        const kit = eq.use('pressArmKit');
        if (side === 'L') showPressArmKit(kit, ['thickGrips']);
        const grip = kit[`thickGrip${side}`];
        grip.position.copy(pose[`hand${side}`]);
        grip.quaternion.setFromUnitVectors(V_X, along);
        pose[`handGripAxis${side}`] = along.multiplyScalar(-1);
      }
    } else {
      pose[`hand${side}`].set(s * 0.22, 0.62, -0.06);
      pose[`elbowPole${side}`].set(s, 0, 0.5).normalize();
    }
  }
  return { pose, phaseIndex, contraction01: effort, cycle01 };
};

const RING_TOP = vec(0, 2.34, 0);

/**
 * A straight body on fixed feet, tipped until its hands meet rings hanging on straps of a set
 * length. `tip` is the body's angle from upright: backward when negative, forward when positive.
 */
function hangOnRings(
  build: (tip: number) => RigPose,
  strap: number,
  [low, high]: readonly [number, number],
): RigPose {
  let [a, b] = [low, high];
  const tooFar = (tip: number) => {
    const hand = build(tip).handL;
    return Math.hypot(hand.y - RING_TOP.y, hand.z - RING_TOP.z) > strap;
  };
  const longerAtHigh = tooFar(high);
  for (let i = 0; i < 24; i++) {
    const middle = (a + b) / 2;
    if (tooFar(middle) === longerAtHigh) b = middle;
    else a = middle;
  }
  return build((a + b) / 2);
}

function straightBody(tip: number, footZ: number): RigPose {
  const pose = makeStandingBase(0.88, 0, 0.09);
  const up = vec(0, Math.cos(tip), Math.sin(tip));
  const ankle = vec(0, 0.06, footZ);
  pose.pelvis.copy(ankle).addScaledVector(up, 0.822);
  pose.ribcage.copy(ankle).addScaledVector(up, 1.262);
  pose.head.copy(ankle).addScaledVector(up, 1.462);
  pose.torsoForward.set(0, -Math.sin(tip), Math.cos(tip));
  const toes = tip < 0 ? vec(0, -tip * 0.9, 1) : vec(0, -tip * 0.75, 1);
  for (const side of SIDES) {
    pose[`foot${side}`].set(sign(side) * 0.09, tip > 0 ? tip * 0.05 : 0, footZ);
    pose[`footForward${side}`] = toes.clone().normalize();
  }
  return pose;
}

const RING_MOVES = {
  /** Leaning back with high elbows; the hands come to the temples. */
  ring_curl: {
    footZ: 0.65,
    strap: 1.25,
    tips: [-1.35, -0.65],
    from: [96, 88, 100, 90],
    to: [104, 86, 222, 90],
    roll: 88,
  },
  /** Facing away and leaning forward; straight arms trail behind, then curl to the ribs. */
  ring_pelican: {
    footZ: -0.16,
    strap: 1.53,
    tips: [0.3, 1.3],
    from: [-56, 108, -62, 104],
    to: [-24, 122, 100, 74],
    roll: 88,
  },
  /** Leaning forward on straight arms; the forehead sinks between the rings. */
  ring_extension: {
    footZ: -0.62,
    strap: 1.12,
    tips: [0.05, 1.2],
    from: [112, 86, 236, 90],
    to: [98, 88, 102, 90],
    roll: 0,
  },
} as const;

const drawRings =
  (kind: keyof typeof RING_MOVES): Draw =>
  ({ depth, phaseIndex, cycle01, eq }, spec) => {
    const effort = spec.isHold ? 1 : 1 - depth;
    const { hold = 'ring', wrist = 0, ...own } = spec.rings ?? {};
    const { footZ, strap, tips, roll } = {
      ...RING_MOVES[kind],
      ...(spec.grip && { roll: ROLL[spec.grip] }),
      ...own,
    };
    const aim = mixAim(spec.from ?? RING_MOVES[kind].from, spec.to ?? RING_MOVES[kind].to, effort);
    const build = (tip: number) => {
      const pose = straightBody(tip, footZ);
      const turn = (tip * 180) / Math.PI;
      for (const side of SIDES) {
        // Arm angles are measured from the leaning trunk
        placeArm(pose, side, [
          aim[0] - turn,
          aim[1],
          aim[2] - turn,
          aim[3],
          spec.from?.[4] === undefined ? roll : (aim[4] ?? 0),
          wrist,
        ]);
      }
      return pose;
    };
    const pose = hangOnRings(build, strap, tips);
    if (hold === 'ring') positionRingsAt(eq.use('gymRings'), pose.handL, pose.handR);
    else hangFromStraps(eq, pose, hold);
    return { pose, phaseIndex, contraction01: 0.4 + effort * 0.6, cycle01 };
  };

/** Alternating wrists wind a weight up on a cord, then let it down again. */
const drawWristRoller =
  (flexion: boolean): Draw =>
  ({ depth, phaseIndex, cycle01, eq }, spec) => {
    const wound = 1 - depth;
    const seated = spec.base === 'forearms_on_thighs';
    const pose = seated ? makeArmBody(eq, spec.base!) : makeStandingBase(0.88, 0, 0.17);
    const turns = Math.sin(wound * Math.PI * 7) * 34;
    for (const side of SIDES) {
      const curl = side === 'L' ? turns : -turns;
      if (seated) {
        bendWrist(pose, side, vec(sign(side) * (flexion ? 1 : -1)), curl, 0);
        continue;
      }
      placeArm(pose, side, flexion ? [10, 40, 88, 88, 88, curl] : [66, 86, 86, 90, -88, curl]);
    }
    const hands = { L: solveArm(pose, 'L').hand, R: solveArm(pose, 'R').hand };
    attachLoad(eq, pose, 'dowel', {
      sides: SIDES,
      thumbs: { L: V_X, R: V_X },
      effort: wound,
      grip: flexion ? 'supinated' : 'pronated',
      pull: ['front', 0],
      band: 'hands',
      crossed: false,
      crossZ: 0,
      fingerRoll: 0,
    });
    const centre = hands.L.clone().lerp(hands.R, 0.5);
    const drop = THREE.MathUtils.lerp(centre.y - 0.42, seated ? 0.1 : 0.24, wound);
    const plate = eq.use('weightPlate').root;
    plate.position.set(0, centre.y - drop - 0.19, centre.z);
    positionBandBetween(eq.use('resistanceBand'), [centre, vec(0, centre.y - drop, centre.z)]);
    return { pose, phaseIndex, contraction01: 0.6 + 0.4 * wound, cycle01 };
  };

/** Both hands draw circles with a stick while the forearms stay level. */
const drawWristCircles: Draw = ({ cycle01, phaseIndex, eq }) => {
  const pose = makeStandingBase(0.88, 0, 0.17);
  const angle = cycle01 * Math.PI * 2;
  const curl = Math.sin(angle) * 42;
  const tilt = Math.cos(angle) * 24;
  for (const side of SIDES) {
    placeArm(pose, side, [8, 24, 88, 88, -88, curl, side === 'L' ? tilt : -tilt]);
  }
  attachLoad(eq, pose, 'dowel', {
    sides: SIDES,
    thumbs: { L: V_X, R: V_X },
    effort: 0.5,
    grip: 'pronated',
    pull: ['front', 0],
    band: 'hands',
    crossed: false,
    crossZ: 0,
    fingerRoll: 0,
  });
  return { pose, phaseIndex, contraction01: 0.6, cycle01 };
};

const SPECIALS: Record<ArmSpecial, Draw> = {
  ...ARM_DRILLS,
  bus_driver: drawBusDriver,
  plate_halo: drawPlateHalo,
  side_lying_lateral_raise: drawSideLyingRaise,
  side_lying_external_rotation: drawSideLyingRotation(true),
  side_lying_internal_rotation: drawSideLyingRotation(false),
  wall_iso_external_rotation: drawWallIso('external'),
  wall_iso_internal_rotation: drawWallIso('internal'),
  wall_iso_abduction: drawWallIso('abduction'),
  wall_iso_scaption: drawWallIso('scaption'),
  wall_iso_flexion: drawWallIso('flexion'),
  wall_iso_extension: drawWallIso('extension'),
  wall_slide: drawWallSlide(false),
  roller_wall_slide: drawWallSlide(true),
  machine_lateral_raise: drawMachineLateralRaise,
  reverse_pec_deck: drawReversePecDeck,
  ring_curl: drawRings('ring_curl'),
  ring_pelican: drawRings('ring_pelican'),
  ring_extension: drawRings('ring_extension'),
  wrist_roller_flexion: drawWristRoller(true),
  wrist_roller_extension: drawWristRoller(false),
  wrist_circles: drawWristCircles,
};
