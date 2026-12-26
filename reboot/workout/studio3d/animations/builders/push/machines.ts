import { CURL_LEVER_LENGTH, CURL_LEVER_PIVOT } from '@/reboot/workout/studio3d/equipmentMachines';
import {
  applyBarGrip,
  makeSeatedBase,
  positionSeatedMachineArms,
  positionSegmentBetween,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  ARM_REACH,
  breath,
  gripWithThumb,
  lockedAbove,
  lockedAlong,
  mix,
  on,
  pressWaves,
  shiftPose,
  shoulderAt,
  SIDES,
  turnPose,
  v,
  type Side,
  type Sides,
} from '@/reboot/workout/studio3d/animations/builders/push/shared';

export type MachinePushSpec = {
  kind: 'machine';
  machine:
    | 'chest'
    | 'converging'
    | 'incline'
    | 'decline'
    | 'shoulder'
    | 'dip'
    | 'pec_deck'
    | 'triceps_extension';
  sides?: Extract<Sides, 'both' | 'right' | 'alternate'>;
  /** Vertical handles with the palms facing each other. */
  neutral?: boolean;
  /** Keeps the handles still: squeezed together, or just off the bottom stop. */
  hold?: boolean | 'bottom';
  /** Works only this part of the stroke, from 0 (stretch) to 1 (squeeze). */
  range?: readonly [number, number];
  /** Turns the body in the seat, in radians; positive turns toward the left. */
  turned?: number;
};

/** Start of the stroke as an offset from the shoulder, and the direction of the locked arm. */
const CHEST_PATHS = {
  chest: { start: v(0.15, -0.08, 0.13), end: v(-0.02, -0.06, 1) },
  converging: { start: v(0.21, -0.1, 0.07), end: v(-0.24, -0.06, 1) },
  incline: { start: v(0.15, 0.02, 0.14), end: v(-0.12, 0.62, 0.8) },
  decline: { start: v(0.14, -0.15, 0.13), end: v(-0.12, -0.62, 0.8) },
} as const;

export function createMachinePushEvaluator(spec: MachinePushSpec): ExerciseEvaluator {
  if (spec.machine === 'pec_deck') return createPecDeck(spec);
  if (spec.machine === 'triceps_extension') return tricepsExtension;
  const { machine, sides = 'both', neutral = machine === 'dip' } = spec;

  return (ctx) => {
    const { eq, cycle01 } = ctx;
    const p = pressWaves(ctx, sides, 'locked');
    const mach = eq.use('seatedMachine');
    mach.backPad.visible = true;
    mach.chestPad.visible = false;
    const pose = makeSeatedBase(0.6, 0.025, -0.055, 0.44, 0.2);
    for (const side of SIDES) pose[`foot${side}`].y = 0.054;
    if (spec.turned) {
      const seat = pose.pelvis.clone();
      shiftPose(pose, seat.clone().negate());
      turnPose(pose, spec.turned);
      shiftPose(pose, seat);
    }
    const [least, most] = spec.range ?? [0, 1];
    for (const side of SIDES) {
      const idle = sides === 'right' && side === 'L';
      const press = spec.hold ? 0.06 + 0.004 * breath(cycle01) : mix(least, most, p[side]);
      if (idle && spec.turned) pose.handL.set(0.34, 0.97, 0.2);
      else placeHand(pose, side, idle ? 0 : press);
    }
    const grips = { L: pose.handL.clone(), R: pose.handR.clone() };
    positionSeatedMachineArms(mach, grips.L, grips.R, 'chest_press');
    for (const side of SIDES) {
      const s = side === 'L' ? 1 : -1;
      const arm = mach[`arm${side}`];
      if (!neutral) {
        pose[`handGripAxis${side}`] = v(1, 0, 0);
        continue;
      }
      // Handles turned fore and aft, their brackets running forward to the lever
      arm.rotation.y = -s * (Math.PI / 2);
      // The hand holds the near end, so the forearm behind it stays clear of the handle
      if (machine === 'chest') arm.position.z += 0.05;
      gripWithThumb(pose, side, machine === 'dip' ? v(0, 0, 1) : v(0, 0, -1));
      positionSegmentBetween(
        mach[`strut${side}`],
        v(0.48 * s, 1.72, -0.04),
        grips[side].clone().add(v(0, 0, 0.138)),
      );
    }
    if (sides === 'right') restOnThigh(pose, 'L');
    return { pose, phaseIndex: p.phase, contraction01: (p.L + p.R) / 2, cycle01 };
  };

  function placeHand(pose: RigPose, side: Side, press: number) {
    if (machine === 'shoulder') {
      pose[`shoulderLift${side}`] = 0.035 * press;
      const top = lockedAbove(pose, side, 0.22, 0.05);
      pose[`hand${side}`].copy(
        on(
          side,
          v(mix(neutral ? 0.29 : 0.34, 0.22, press), mix(1.09, top.y, press), 0.09 - 0.04 * press),
        ),
      );
      pose[`elbowPole${side}`].copy(on(side, v(neutral ? 0.3 : 0.65, -0.75, 0.3))).normalize();
      return;
    }
    if (machine === 'dip') {
      pose[`shoulderLift${side}`] = mix(0.01, -0.01, press);
      const s = shoulderAt(pose, side);
      const low = v(0.29, s.y - 0.33, s.z + 0.1);
      const bottomX = 0.29;
      const flat = Math.hypot(bottomX - Math.abs(s.x), 0.14);
      const high = v(bottomX, s.y - Math.sqrt(ARM_REACH ** 2 - flat ** 2), s.z + 0.14);
      pose[`hand${side}`].copy(on(side, low.lerp(high, press)));
      pose[`elbowPole${side}`].copy(on(side, v(0.3, 0.1, -0.95))).normalize();
      return;
    }
    const path = CHEST_PATHS[machine];
    const start = shoulderAt(pose, side).add(on(side, path.start));
    const end = lockedAlong(pose, side, path.end);
    pose[`hand${side}`].copy(start.lerp(end, press));
    const drop = machine === 'decline' ? -0.05 : -0.4;
    pose[`elbowPole${side}`].copy(on(side, v(0.85, drop, -0.35))).normalize();
  }
}

function restOnThigh(pose: RigPose, side: Side) {
  pose[`hand${side}`].copy(on(side, v(0.19, pose.pelvis.y + 0.1, pose.pelvis.z + 0.26)));
  pose[`elbowPole${side}`].copy(on(side, v(0.6, 0, -0.8))).normalize();
  pose[`handGripAxis${side}`] = undefined;
  pose[`handPosture${side}`] = 'fist';
}

const PEC_ARM = 0.44;

function createPecDeck({
  sides = 'both',
  hold,
  range = [0, 1],
}: MachinePushSpec): ExerciseEvaluator {
  return (ctx) => {
    const { eq, cycle01 } = ctx;
    const p = pressWaves(ctx, sides, 'locked');
    const deck = eq.use('pecDeck');
    const pose = makeSeatedBase(0.58, 0.14, 0.005, 0.54, 0.2);
    for (const side of SIDES) pose[`foot${side}`].y = 0.056;
    const at = (side: Side) =>
      hold ? 0.95 + 0.006 * breath(cycle01) : mix(range[0], range[1], p[side]);
    const single = sides === 'right';
    const place = (side: Side, sweep: number) => {
      const s = side === 'L' ? 1 : -1;
      deck[`arm${side}`].rotation.y = s * sweep;
      pose[`hand${side}`].set(
        s * (0.26 + Math.sin(sweep) * PEC_ARM),
        0.99,
        0.16 + Math.cos(sweep) * PEC_ARM,
      );
      gripWithThumb(pose, side, v(0, 1, 0));
      pose[`elbowPole${side}`].copy(on(side, v(0.75, -0.35, -0.56))).normalize();
    };
    // One arm alone can carry its handle past the middle
    place('R', mix(0.94, single ? -0.62 : -0.24, at('R')));
    place('L', single ? 0.94 : mix(0.94, -0.24, at('L')));
    if (single) restOnThigh(pose, 'L');
    return { pose, phaseIndex: p.phase, contraction01: (at('L') + at('R')) / 2, cycle01 };
  };
}

/** Upper arms rest on the sloped pad while the forearms push the lever down to straight. */
const tricepsExtension: ExerciseEvaluator = ({ eq, depth, phaseIndex, cycle01 }) => {
  const { curlMachine, curlLever } = eq.use('preacherBench');
  curlMachine.visible = true;
  const angle = -0.42 + depth * 1.62;
  curlLever.rotation.x = -angle;
  const pose = makePreacherSeat();
  for (const side of SIDES) {
    pose[`hand${side}`].copy(
      on(
        side,
        v(
          0.2,
          CURL_LEVER_PIVOT.y + Math.sin(angle) * CURL_LEVER_LENGTH,
          CURL_LEVER_PIVOT.z + Math.cos(angle) * CURL_LEVER_LENGTH,
        ),
      ),
    );
    pose[`elbowPole${side}`].copy(on(side, v(0.04, -0.75, -0.66))).normalize();
  }
  applyBarGrip(pose, 'pronated');
  return { pose, phaseIndex, contraction01: 1 - depth, cycle01 };
};

function makePreacherSeat(): RigPose {
  const pelvis = v(0, 0.575, -0.17);
  const ribcage = v(0, 1.03, -0.01);
  const spine = ribcage.clone().sub(pelvis).normalize();
  const pose = makeSeatedBase(0.575, -0.17, 0.02, 0.16, 0.24);
  pose.pelvis.copy(pelvis);
  pose.ribcage.copy(ribcage);
  pose.head.set(0, 1.225, 0.045);
  pose.headForward = v(0, -0.28, 0.96).normalize();
  pose.torsoForward.set(0, -spine.z, spine.y).normalize();
  pose.spineMid = undefined;
  for (const side of SIDES) {
    pose[`shoulderLift${side}`] = 0.04;
    pose[`shoulderProtract${side}`] = 0.045;
    pose[`kneePole${side}`].copy(on(side, v(0.18, 0.35, 0.92))).normalize();
  }
  return pose;
}
