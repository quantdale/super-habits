import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  alignHandToObjectAxis,
  applyBarGrip,
  applyThumbGrip,
  keyframes,
  positionBandBetween,
  positionKettlebellAtHand,
  positionKettlebellRackOrOverhead,
  syncDumbbellToGrip,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveArm } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  arm,
  frame,
  handTo,
  palm,
  plant,
  reach,
  scrollTurf,
  shoulderOf,
  SIDES,
  sign,
  step,
  trunk,
  vec,
  type CoreMove,
  type Phase,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';
import {
  carryOdd,
  ODD_HANDS,
  oddInHand,
  type OddLoad,
  type OddTogether,
} from '@/reboot/workout/studio3d/animations/builders/core/oddCarries';

export type HandLoad =
  | OddLoad
  | 'free'
  | 'hang_dumbbell'
  | 'hang_kettlebell'
  | 'hang_barbell'
  | 'pinch_plate'
  | 'rack_kettlebell'
  | 'rack_dumbbell'
  | 'rack_bottoms_up'
  | 'up_kettlebell'
  | 'up_dumbbell'
  | 'up_bottoms_up';

/** What each hand carries, the figure's left first. */
const HANDS = {
  farmer_dumbbells: ['hang_dumbbell', 'hang_dumbbell'],
  farmer_kettlebells: ['hang_kettlebell', 'hang_kettlebell'],
  farmer_plates: ['pinch_plate', 'pinch_plate'],
  suitcase_dumbbell: ['free', 'hang_dumbbell'],
  suitcase_barbell: ['free', 'hang_barbell'],
  rack_kettlebell: ['free', 'rack_kettlebell'],
  rack_kettlebells: ['rack_kettlebell', 'rack_kettlebell'],
  rack_dumbbells: ['rack_dumbbell', 'rack_dumbbell'],
  rack_bottoms_up: ['free', 'rack_bottoms_up'],
  rack_and_suitcase: ['hang_kettlebell', 'rack_kettlebell'],
  rack_march: ['rack_kettlebell', 'rack_kettlebell'],
  overhead_kettlebell: ['free', 'up_kettlebell'],
  overhead_kettlebells: ['up_kettlebell', 'up_kettlebell'],
  overhead_dumbbell: ['free', 'up_dumbbell'],
  overhead_dumbbells: ['up_dumbbell', 'up_dumbbell'],
  overhead_bottoms_up: ['free', 'up_bottoms_up'],
  waiter_and_farmer: ['hang_kettlebell', 'up_kettlebell'],
  ...ODD_HANDS,
} as const satisfies Record<string, readonly [HandLoad, HandLoad]>;

export type CarryMove =
  | keyof typeof HANDS
  | OddTogether
  | 'farmer_trap_bar'
  | 'shoulder_sandbag'
  | 'overhead_barbell'
  | 'overhead_banded'
  | 'hug_sandbag'
  | 'zercher_barbell'
  | 'zercher_sandbag';

/** Metres walked per loop: one step with each foot. */
const STRIDE = 0.9;
const TURF = 0.004;

/**
 * Hips, trunk and legs of a walk over the scrolling turf. The heel lands first and the foot
 * rolls over the toes as it leaves.
 */
export function walk(eq: EquipmentSet, cycle01: number, stride = STRIDE): RigPose {
  scrollTurf(eq, -stride * cycle01);
  const height = 0.845 + 0.014 * Math.cos((cycle01 - 0.3) * Math.PI * 4);
  const pose = trunk(vec(0, height, 0), vec(0, 1, 0.02), { gaze: vec(0, -0.05, 1) });
  for (const side of SIDES) {
    const c = (cycle01 + (side === 'L' ? 0 : 0.5)) % 1;
    const { travel, lift } = step(c, 0, stride, 0.07);
    const pitch = keyframes(c, [
      [0, -0.28],
      [0.1, 0],
      [0.4, 0],
      [0.6, 0.55],
      [0.8, 0.2],
      [1, -0.28],
    ]);
    const toes = vec(0, -Math.sin(pitch), Math.cos(pitch));
    // Rolls round the toes while the heel is up and round the heel while the toes are up.
    const pivot = pitch > 0 ? 0.177 : -0.057;
    const sole = vec(0, TURF + lift, travel + pivot).addScaledVector(toes, -pivot);
    sole.x = sign(side) * 0.1;
    plant(pose, side, sole, vec(sign(side) * 0.05, 0, 1), toes);
  }
  return pose;
}

/** Share of the march's stride covered so far: still while a knee is up, moving as the foot lands. */
const marched = (c: number) =>
  Math.floor(c * 2) / 2 +
  keyframes((c * 2) % 1, [
    [0, 0],
    [0.55, 0],
    [1, 0.5],
  ]);

/**
 * A slow march: each knee comes up to hip height and waits there before the foot steps ahead.
 * In place, the foot comes down where it left and the turf does not move.
 */
export function march(eq: EquipmentSet, cycle01: number, inPlace = false): RigPose {
  if (!inPlace) scrollTurf(eq, -STRIDE * marched(cycle01));
  const pose = trunk(vec(0, 0.852, 0), vec(0, 1, 0), { gaze: vec(0, -0.05, 1) });
  for (const side of SIDES) {
    const x = sign(side) * 0.1;
    // The left knee drives in the first half of the loop, the right in the second.
    const c = (cycle01 + (side === 'L' ? 0 : 0.5)) % 1;
    if (c < 0.5) {
      const up = keyframes(c, [
        [0, 0],
        [0.17, 1],
        [0.29, 1],
        [0.5, 0],
      ]);
      const z = keyframes(c, [
        [0, inPlace ? 0.02 : -0.225],
        [0.17, 0.4],
        [0.29, 0.4],
        [0.5, inPlace ? 0.02 : 0.225],
      ]);
      plant(pose, side, vec(x, (inPlace ? 0 : TURF) + up * 0.385, z), vec(x * 0.5, 0.1, 1));
    } else {
      // The standing leg goes from the front of one step to the back of the next.
      const z = inPlace ? 0.02 : 0.225 - STRIDE * (marched(c) - 0.5);
      plant(pose, side, vec(x, inPlace ? 0 : TURF, z), vec(x * 0.5, 0, 1));
    }
  }
  return pose;
}

const FORWARD = vec(0, 0, 1);

function thumbForward(pose: RigPose, side: Side) {
  applyThumbGrip(pose, side === 'L' ? FORWARD : undefined, side === 'R' ? FORWARD : undefined);
}

/** Puts one hand and its weight where the walk or stand needs them. */
export function carryInHand(
  eq: EquipmentSet,
  pose: RigPose,
  side: Side,
  load: HandLoad,
  swing: number,
  cycle01 = 0,
) {
  const s = sign(side);
  const down = vec(s * 0.2, -1, 0.05);
  const bell = () => {
    const root = side === 'L' ? eq.kettlebell : eq.use('kettlebellR').root;
    root.visible = true;
    return root;
  };
  const dumbbell = () => {
    const root = side === 'L' ? eq.dumbbellL : eq.dumbbellR;
    root.visible = true;
    return root;
  };
  const lockOverhead = () => {
    pose[`shoulderLift${side}`] = 0.03;
    reach(pose, side, vec(s * 0.06, 1, 0));
  };
  pose[`handPosture${side}`] = 'grip';
  pose[`elbowPole${side}`].set(s * 0.25, 0, -1);

  switch (load) {
    case 'free':
      reach(pose, side, vec(s * 0.2, -1, swing), 0.5);
      pose[`handPosture${side}`] = 'neutral';
      return;
    case 'hang_dumbbell':
      reach(pose, side, down);
      syncDumbbellToGrip(pose, side, dumbbell(), FORWARD);
      return;
    case 'hang_kettlebell': {
      reach(pose, side, down);
      const root = bell();
      positionKettlebellAtHand(root, pose[`hand${side}`], vec(0, 1, 0), vec(-s, 0, 0));
      alignHandToObjectAxis(pose, side, root, FORWARD);
      return;
    }
    case 'hang_barbell':
      reach(pose, side, vec(s * 0.24, -1, 0.02));
      eq.barbell.visible = true;
      eq.barbell.rotation.y = Math.PI / 2;
      eq.barbell.position.copy(pose[`hand${side}`]);
      thumbForward(pose, side);
      return;
    case 'pinch_plate': {
      reach(pose, side, vec(s * 0.26, -1, 0.02));
      const { root } = eq.use(side === 'L' ? 'weightPlate' : 'weightPlateR');
      root.rotation.set(0, Math.PI / 2, 0);
      root.position.copy(pose[`hand${side}`]).add(vec(0, -0.185, 0));
      thumbForward(pose, side);
      return;
    }
    case 'rack_kettlebell':
    case 'up_kettlebell': {
      const rack = load === 'rack_kettlebell';
      if (rack) arm(pose, side, vec(s * 0.1, -1, 0.28), vec(-s * 0.42, 0.95, 0.36), 'grip');
      else lockOverhead();
      const root = bell();
      const palmTo = rack ? vec(-s, 0, -0.4) : vec(-s * 0.35, 0, 1);
      const { hand, forearmDir } = solveArm(pose, side);
      positionKettlebellRackOrOverhead(root, hand, forearmDir, palmTo);
      alignHandToObjectAxis(pose, side, root, rack ? vec(-s, 0, -1) : vec(-s, 0, -0.3));
      return;
    }
    case 'rack_dumbbell':
      // Rear heads rest on the shoulders, palms face each other.
      arm(pose, side, vec(s * 0.12, -0.72, 0.62), vec(0, 0.98, 0.1), 'grip');
      syncDumbbellToGrip(pose, side, dumbbell(), vec(0, 0.1, -1));
      return;
    case 'rack_bottoms_up':
    case 'up_bottoms_up': {
      if (load === 'rack_bottoms_up')
        arm(pose, side, vec(s * 0.12, -0.9, 0.42), vec(s * 0.12, 1, 0.06), 'grip');
      else lockOverhead();
      const root = bell();
      const { hand, forearmDir } = solveArm(pose, side);
      positionKettlebellAtHand(root, hand, forearmDir.clone().negate(), FORWARD);
      alignHandToObjectAxis(pose, side, root, vec(-s, 0, -0.2));
      pose.bottomsUp = true;
      return;
    }
    case 'up_dumbbell':
      lockOverhead();
      syncDumbbellToGrip(pose, side, dumbbell(), vec(0, 0, -1));
      return;
    default:
      oddInHand(eq, pose, side, load, cycle01);
  }
}

/** Loads held by both arms, or on a shoulder. */
function carryTogether(eq: EquipmentSet, pose: RigPose, move: CarryMove, cycle01: number) {
  const each = (place: (side: Side, s: number) => void) =>
    SIDES.forEach((side) => place(side, sign(side)));
  switch (move) {
    case 'farmer_trap_bar': {
      each((side, s) => {
        reach(pose, side, vec(s * 0.29, -1, 0.03));
        pose[`handPosture${side}`] = 'grip';
      });
      applyThumbGrip(pose, FORWARD, FORWARD);
      const bar = eq.use('trapBar').root;
      bar.position.set(0, pose.handL.y - 0.085, pose.handL.z);
      return;
    }
    case 'shoulder_sandbag': {
      const bag = eq.use('sandbag').root;
      const top = shoulderOf(pose, 'R');
      bag.rotation.y = Math.PI / 2;
      bag.position.set(-0.235, top.y + 0.165, top.z + 0.02);
      pose.shoulderLiftR = 0.012;
      // The hand steadies the front of the bag from outside.
      palm(
        pose,
        'R',
        bag.position.clone().add(vec(-0.118, -0.01, 0.2)),
        vec(-0.7, -0.6, 0.4),
        vec(0.15, 0.9, 0.3),
        vec(-1, 0, 0.1),
      );
      return;
    }
    case 'overhead_barbell':
    case 'overhead_banded': {
      pose.shoulderLiftL = 0.03;
      pose.shoulderLiftR = 0.03;
      each((side, s) => {
        reach(pose, side, vec(s * 0.32, 1, 0));
        pose[`handPosture${side}`] = 'grip';
      });
      applyBarGrip(pose, 'pronated');
      const { y, z } = pose.handL;
      if (move === 'overhead_barbell') {
        eq.barbell.visible = true;
        eq.barbell.position.set(0, y, z);
        return;
      }
      eq.use('mobilityDowel').root.position.set(0, y, z);
      // The kettlebells bounce on their bands, a little behind the steps.
      const bells = { L: eq.kettlebell, R: eq.use('kettlebellR').root };
      eq.kettlebell.visible = true;
      const ends = SIDES.map((side, i) => {
        const angle = cycle01 * Math.PI * 2;
        const x = sign(side) * 0.6;
        const end = vec(x, y - 0.012, z);
        const drop = 0.72 + 0.035 * Math.sin(angle * 2 + i * 1.3);
        const handle = vec(x, y - drop, z + 0.05 * Math.sin(angle + i * 2.2));
        positionKettlebellAtHand(bells[side], handle, end.clone().sub(handle), FORWARD);
        return { end, handle };
      });
      positionBandBetween(eq.use('resistanceBand'), [
        ends[0].handle,
        ends[0].end,
        ends[1].end,
        ends[1].handle,
      ]);
      return;
    }
    case 'hug_sandbag': {
      const bag = eq.use('sandbag').root;
      const chest = pose.ribcage.y;
      bag.rotation.z = Math.PI / 2;
      bag.position.set(0, chest - 0.16, 0.265);
      each((side, s) =>
        handTo(
          pose,
          side,
          vec(s * 0.055, chest - 0.15 + (side === 'L' ? 0.05 : -0.04), 0.415),
          vec(s, -0.25, 0.15),
          'fist',
        ),
      );
      return;
    }
    case 'zercher_barbell':
      each((side, s) =>
        arm(pose, side, vec(s * 0.12, -0.88, 0.5), vec(-s * 0.4, 0.82, 0.42), 'fist'),
      );
      eq.barbell.visible = true;
      eq.barbell.position
        .copy(solveArm(pose, 'L').elbow)
        .lerp(solveArm(pose, 'R').elbow, 0.5)
        .add(vec(0, 0.058, 0.03));
      return;
    case 'zercher_sandbag': {
      each((side, s) =>
        arm(pose, side, vec(s * 0.08, -1, 0.2), vec(-s * 0.18, 0.36, 0.92), 'fist'),
      );
      const { elbow } = solveArm(pose, 'L');
      eq.use('sandbag').root.position.set(0, elbow.y + 0.2, elbow.z + 0.2);
      return;
    }
    default:
      carryOdd(eq, pose, move as OddTogether, cycle01);
  }
}

export const carryMove =
  (move: CarryMove, gait?: 'march' | 'march_in_place'): CoreMove =>
  (ctx) => {
    const { cycle01, eq } = ctx;
    const marching = gait !== undefined || move === 'rack_march';
    const pose = marching ? march(eq, cycle01, gait === 'march_in_place') : walk(eq, cycle01);
    // A free arm swings against the leg on its side.
    const swing = (side: Side) =>
      (marching ? 0.25 : -0.4) * Math.cos((cycle01 + (side === 'L' ? 0 : 0.5)) * Math.PI * 2);
    if (move in HANDS) {
      const loads = HANDS[move as keyof typeof HANDS];
      SIDES.forEach((side, i) => carryInHand(eq, pose, side, loads[i], swing(side), cycle01));
    } else {
      carryTogether(eq, pose, move, cycle01);
      if (move === 'shoulder_sandbag' || move === 'shoulder_keg')
        carryInHand(eq, pose, 'L', 'free', swing('L'));
    }
    const quarter = Math.min(3, Math.floor(cycle01 * 4)) as Phase;
    return frame(ctx, pose, 0.72 + 0.12 * Math.sin(cycle01 * Math.PI * 4), quarter);
  };
