import * as THREE from 'three';
import { INCLINE_HIP, type EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  showPressArmKit,
  SWISS_HALF_WIDTH,
} from '@/reboot/workout/studio3d/equipmentPressArmProps';
import { hangChain, showPressKit } from '@/reboot/workout/studio3d/equipmentProps';
import {
  aimArm,
  aimLeg,
  computeCurvedSpineMid,
  keyframes,
  makeDeclineBenchPose,
  makeSupineBenchPose,
  positionBandBetween,
  positionKettlebellAtHand,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  bellFor,
  breath,
  gripWithThumb,
  handOnBelly,
  holdBar,
  holdBell,
  holdBellInverted,
  holdCrossover,
  holdDumbbell,
  holdOneCrossover,
  layStrands,
  lockedAbove,
  mix,
  mixV,
  on,
  plantHand,
  pressWaves,
  shiftPose,
  shoulderAt,
  SIDES,
  sideSign,
  thumbFor,
  turnedThumb,
  v,
  wearCrossoverCuffs,
  wearSling,
  type Grip,
  type Phase,
  type Side,
  type Sides,
} from '@/reboot/workout/studio3d/animations/builders/push/shared';

export type Bed = 'flat' | 'floor' | 'ball' | 'low' | 'incline' | 'high' | 'decline';

export type SupinePushSpec = {
  kind: 'supine';
  bed: Bed;
  /**
   * `punch` only slides the shoulder blades; `california` lowers to the forehead, rolls to the
   * chest and presses; `pjr` folds the elbows during a pullover and straightens them on the way up.
   */
  move?:
    | 'press'
    | 'fly'
    | 'fly_press'
    | 'around_world'
    | 'pullover'
    | 'throw'
    | 'arm_bar'
    | 'punch'
    | 'california'
    | 'pjr';
  load:
    | 'barbell'
    | 'smith'
    | 'ez_bar'
    | 'cambered_bar'
    | 'dumbbells'
    | 'dumbbell'
    | 'kettlebells'
    | 'kettlebell'
    | 'cables'
    /** One low pulley, right hand only */
    | 'cable'
    | 'swiss_bar'
    | 'football_bar'
    /** The ball of a kettlebell between flat palms */
    | 'kettlebell_ball'
    | 'magic_circle'
    | 'plate'
    | 'sandbag'
    | 'medicine_ball'
    | 'band';
  sides?: Sides;
  grip?: Grip;
  /** Half the distance between the hands at the bottom, in metres. */
  width?: number;
  /** Where the bar comes down: mid chest, lower ribs or neck. */
  touch?: 'chest' | 'low' | 'neck';
  /** Upper arms stay close to the ribs. */
  tucked?: boolean;
  /** Stops this far above the chest, in metres. */
  short?: number;
  /** Dumbbells stay pressed together. */
  squeeze?: boolean;
  /** Palms turn from facing the feet to facing the head on the way up. */
  twist?: boolean;
  /** Elbows stay forward and fold, so the bar comes to the neck. */
  jm?: boolean;
  /** Kettlebell held upside down. */
  inverted?: boolean;
  /** Fixed elbow bend for pullovers. */
  bent?: boolean;
  add?: Extra | readonly Extra[];
  /**
   * Holds still at mid range, at lockout or just above the bottom, or pushes up into pins that do
   * not move.
   */
  hold?: 'mid' | 'pins' | 'top' | 'low';
  /**
   * `straight` floats the legs off the bench; `bridge` lifts the hips off the floor;
   * `on_bench` stands the feet on the bench; `tabletop` holds the shins level in the air.
   */
  legs?: 'straight' | 'bridge' | 'on_bench' | 'tabletop';
  /** Where the arm that is not working waits when the arms alternate. */
  rest?: 'locked' | 'racked';
  /** `one_and_half` adds a half rep at the bottom; `double_pause` stops again just off the chest. */
  program?: 'one_and_half' | 'double_pause';
  /** Part of the stroke that is used, 0 bottom to 1 lockout. */
  range?: readonly [number, number];
  /** Cables strapped to the wrists instead of held. */
  cuffed?: boolean;
  /** Cable pulley height. */
  pulleyY?: number;
};

/**
 * `board` is a 2-board and `board3` a 3-board; `reverse_bands` hang the bar from the rack;
 * `hanging_bells` swing from the sleeves; `sling` is an elastic sleeve round the upper arms.
 */
type Extra =
  | 'pins'
  | 'bands'
  | 'chains'
  | 'board'
  | 'board3'
  | 'reverse_bands'
  | 'hanging_bells'
  | 'sling'
  | 'thick_grips';

type Setup = {
  pose: RigPose;
  /** Bar centre at the bottom of the rep. */
  bar: THREE.Vector3;
  /** Left hand at the bottom of a dumbbell press. */
  bell: THREE.Vector3;
  /** Depth of the hands at lockout. */
  lockZ: number;
  flared: THREE.Vector3;
  tucked: THREE.Vector3;
};

const _wide = v(0.6, -0.58, 0.55).normalize();
const _tuck = v(0.24, -0.6, 0.76).normalize();

function makeInclinePose(): RigPose {
  const pelvis = v(0, 0.518, 0.183);
  const ribcage = v(0, 0.772, -0.17);
  const torsoForward = v(0, 0.74, 0.67).normalize();
  return {
    ...makeSupineBenchPose(0.48),
    pelvis,
    ribcage,
    head: v(0, 0.917, -0.315),
    torsoForward,
    spineMid: computeCurvedSpineMid(pelvis, ribcage, torsoForward, 0.012),
    headForward: torsoForward.clone(),
    footL: v(0.24, 0, 0.64),
    footR: v(-0.24, 0, 0.64),
    kneePoleL: v(0.4, 0.52, 0.84).normalize(),
    kneePoleR: v(-0.4, 0.52, 0.84).normalize(),
  };
}

function swingAboutHip(p: THREE.Vector3, turn: number) {
  p.sub(v(0, INCLINE_HIP.y, INCLINE_HIP.z)).applyAxisAngle(v(1, 0, 0), turn);
  p.add(v(0, INCLINE_HIP.y, INCLINE_HIP.z));
}

function lieOn(eq: EquipmentSet, bed: Bed, legs: SupinePushSpec['legs'], racked: boolean): Setup {
  if (bed === 'low' || bed === 'incline' || bed === 'high') {
    eq.inclineBench.visible = true;
    eq.setInclineBenchAngle(bed);
    const pose = makeInclinePose();
    const bar = v(0, 0.91, -0.01);
    const bell = v(0.35, 0.9, -0.02);
    if (bed !== 'incline') {
      const turn = bed === 'low' ? -0.3 : 0.27;
      for (const p of [pose.ribcage, pose.head, pose.spineMid!, bar, bell]) swingAboutHip(p, turn);
      pose.torsoForward.applyAxisAngle(v(1, 0, 0), turn);
      pose.headForward = pose.torsoForward.clone();
    }
    if (racked) {
      eq.benchRack.visible = true;
      eq.benchRack.position.set(0, 0, bed === 'high' ? 0.16 : bed === 'low' ? 0.05 : 0.09);
    }
    return {
      pose,
      bar,
      bell,
      lockZ: pose.ribcage.z + 0.09,
      flared: v(0.58, -0.7, 0.42).normalize(),
      tucked: v(0.24, -0.76, 0.6).normalize(),
    };
  }
  if (bed === 'decline') {
    eq.use('declineBench');
    const pose = makeDeclineBenchPose();
    for (const p of [pose.pelvis, pose.ribcage, pose.head]) p.add(v(0, 0.0158, 0.055));
    pose.kneePoleL.set(0.08, 0.92, 0.38).normalize();
    pose.kneePoleR.set(-0.08, 0.92, 0.38).normalize();
    if (racked) {
      eq.benchRack.visible = true;
      eq.benchRack.position.set(0, -0.02, -0.14);
    }
    return {
      pose,
      bar: v(0, 0.745, -0.04),
      bell: v(0.36, 0.73, -0.09),
      lockZ: -0.17,
      flared: _wide,
      tucked: _tuck,
    };
  }
  if (bed === 'floor') {
    eq.floorMat.visible = true;
    const pose = makeSupineBenchPose(0.085);
    pose.footL.set(0.22, 0.024, 0.52);
    pose.footR.set(-0.22, 0.024, 0.52);
    if (legs === 'bridge') {
      pose.pelvis.set(0, 0.345, 0.115);
      pose.ribcage.set(0, 0.172, -0.285);
      pose.torsoForward.set(0, 0.917, -0.4).normalize();
      pose.headForward = v(0, 1, 0);
      pose.footL.set(0.17, 0.024, 0.45);
      pose.footR.set(-0.17, 0.024, 0.45);
      pose.kneePoleL.set(0.08, 0.9, 0.42).normalize();
      pose.kneePoleR.set(-0.08, 0.9, 0.42).normalize();
    }
    return {
      pose,
      bar: v(0, 0.37, -0.19),
      bell: v(0.36, 0.355, -0.19),
      lockZ: -0.25,
      flared: v(0.75, -0.58, 0.32).normalize(),
      tucked: v(0.35, -0.6, 0.72).normalize(),
    };
  }
  if (bed === 'ball') {
    const ball = eq.use('swissBall');
    ball.root.scale.setScalar(0.82);
    ball.root.position.set(0, 0.262, -0.27);
    const pose = makeSupineBenchPose(0.52);
    pose.footL.set(0.2, 0, 0.55);
    pose.footR.set(-0.2, 0, 0.55);
    return {
      pose,
      bar: v(0, 0.73, -0.14),
      bell: v(0.37, 0.72, -0.19),
      lockZ: -0.26,
      flared: _wide,
      tucked: _tuck,
    };
  }
  eq.flatBench.visible = true;
  eq.benchRack.visible = racked;
  const pose = makeSupineBenchPose(0.48);
  pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, 0.024);
  if (legs === 'straight') {
    for (const side of SIDES) {
      aimLeg(pose, side, on(side, v(0.05, 0.02, 1)), on(side, v(0.02, 0, 1)), v(0, 0.96, 0.28));
    }
  }
  if (legs === 'tabletop') {
    for (const side of SIDES) {
      aimLeg(pose, side, on(side, v(0.03, 1, 0.06)), on(side, v(0, 0, 1)), v(0, 0.94, 0.34));
    }
  }
  if (legs === 'on_bench') {
    pose.spineMid = computeCurvedSpineMid(pose.pelvis, pose.ribcage, pose.torsoForward, -0.004);
    for (const side of SIDES) {
      pose[`foot${side}`].copy(on(side, v(0.095, 0.488, 0.44)));
      pose[`kneePole${side}`].copy(on(side, v(0.12, 1, 0.2))).normalize();
      pose[`footForward${side}`] = v(0, 0, 1);
    }
  }
  return {
    pose,
    bar: v(0, 0.69, -0.14),
    bell: v(0.37, 0.675, -0.19),
    lockZ: -0.26,
    flared: _wide,
    tucked: _tuck,
  };
}

const EACH_HAND = ['dumbbells', 'dumbbell', 'kettlebells', 'kettlebell', 'cables', 'cable'];
/** Distance from the hands to the middle of what they press together. */
const HELD_BETWEEN: Partial<Record<SupinePushSpec['load'], number>> = {
  plate: 0.016,
  medicine_ball: 0.12,
  kettlebell_ball: 0.088,
  magic_circle: 0.18,
};

const extras = ({ add }: SupinePushSpec): readonly Extra[] =>
  add === undefined ? [] : typeof add === 'string' ? [add] : add;

export function createSupinePushEvaluator(spec: SupinePushSpec): ExerciseEvaluator {
  const { bed, load, move = 'press', sides = 'both', grip = 'pronated' } = spec;
  if (move === 'arm_bar') return armBar;
  const onCables = load === 'cables' || load === 'cable';
  const oneBall = move === 'throw' && sides === 'right';
  const single = load === 'dumbbell' || load === 'kettlebell' || load === 'cable' || oneBall;
  const added = extras(spec);
  const eachHand = EACH_HAND.includes(load);
  const neutralBar = load === 'swiss_bar' || load === 'football_bar';
  const width =
    spec.width ??
    (neutralBar ? SWISS_HALF_WIDTH : eachHand ? (grip === 'neutral' ? 0.29 : 0.37) : 0.34);
  const tucked = spec.tucked ?? (grip === 'supinated' || spec.squeeze === true || neutralBar);
  const palm = tucked ? v(-0.8, 0, 0.6) : v(-0.3, 0, 0.95);

  const mountHands = (eq: EquipmentSet, pose: RigPose, p: Record<Side, number>) => {
    for (const side of SIDES) {
      if (single && side === 'L') continue;
      if (load === 'dumbbells' || load === 'dumbbell') {
        const thumb = spec.twist ? turnedThumb(p[side] * 0.94, side) : thumbFor(grip, side);
        holdDumbbell(eq, pose, side, thumb);
      } else {
        const bell = bellFor(eq, side, load === 'kettlebells');
        if (spec.inverted) holdBellInverted(pose, side, bell);
        else holdBell(pose, side, bell, palm);
      }
    }
  };

  return (ctx) => {
    const { eq, cycle01, depth } = ctx;
    const racked =
      (load === 'barbell' || load === 'cambered_bar' || neutralBar) &&
      bed !== 'floor' &&
      (!spec.hold || spec.hold === 'top') &&
      !added.includes('pins') &&
      !added.includes('reverse_bands');
    const setup = lieOn(
      eq,
      bed,
      spec.legs,
      racked && (move === 'press' || (move === 'california' && load === 'barbell')),
    );
    const { pose } = setup;
    let phase: Phase = ctx.phaseIndex;
    const wave = pressWaves(ctx, sides, spec.rest ?? 'locked');
    phase = wave.phase;
    let p = { L: wave.L, R: wave.R };
    if (spec.program) {
      const { press, phase: step } = programWave(spec.program, cycle01);
      p = { L: press, R: press };
      phase = step;
    }
    if (spec.range) {
      const [from, to] = spec.range;
      p = { L: mix(from, to, p.L), R: mix(from, to, p.R) };
    }

    if (move === 'pjr') {
      foldingPullover(eq, pose, spec, cycle01);
      phase = cycle01 < 0.34 ? 0 : cycle01 < 0.46 ? 1 : cycle01 < 0.82 ? 2 : 3;
      return { pose, phaseIndex: phase, contraction01: 1 - depth, cycle01 };
    }

    if (move === 'pullover') {
      pullOver(eq, pose, spec, depth);
      return { pose, phaseIndex: phase, contraction01: 1 - depth, cycle01 };
    }

    if (move === 'around_world') {
      // The dumbbells sweep level with the chest from the thighs, out wide, to overhead
      const turn = 0.42 + depth * 2.4;
      for (const side of SIDES) {
        const s = shoulderAt(pose, side);
        const arc = v(Math.sin(turn) * 0.49, 0.03 + 0.05 * (1 - depth), Math.cos(turn) * 0.49);
        pose[`hand${side}`].copy(s).add(on(side, arc));
        pose[`elbowPole${side}`].copy(on(side, v(0.1, -1, 0))).normalize();
        holdDumbbell(eq, pose, side, on(side, v(Math.cos(turn), 0, -Math.sin(turn))));
      }
      return { pose, phaseIndex: phase, contraction01: 0.4 + 0.6 * (1 - depth), cycle01 };
    }

    const flyHand = (side: Side, open: number) => {
      const top = load === 'cable' ? -0.62 : onCables ? -0.3 : spec.squeeze ? -0.22 : 0.02;
      const angle = mix(top, bed === 'floor' ? 1.36 : 1.42, open);
      return shoulderAt(pose, side).add(
        fanOut(pose, side, angle, spec.cuffed === true || spec.range !== undefined),
      );
    };

    if (move === 'punch') {
      for (const side of single ? (['R'] as const) : SIDES) {
        pose[`shoulderProtract${side}`] = mix(-0.03, 0.045, p[side]);
        const s = shoulderAt(pose, side);
        pose[`hand${side}`].copy(lockedAbove(pose, side, Math.abs(s.x) + 0.01, s.z + 0.03));
        pose[`elbowPole${side}`].copy(on(side, setup.tucked)).normalize();
      }
      if (single) handOnBelly(pose, 'L');
    } else if (move === 'california') {
      const { fold, drop, phase: step } = californiaWave(cycle01);
      phase = step;
      p = { L: 1 - Math.max(fold, drop), R: 1 - Math.max(fold, drop) };
      for (const side of SIDES) {
        const s = shoulderAt(pose, side);
        const forehead = v(width, s.y + 0.235, s.z - 0.235);
        const chest = v(width, setup.bar.y + 0.035, setup.bar.z - 0.07);
        const top = lockedAbove(pose, 'L', width, setup.lockZ);
        const low = mixV(forehead, chest, drop);
        pose[`hand${side}`].copy(on(side, mixV(top, low, Math.max(fold, drop))));
        const pole = mixV(v(0.12, 0.75, 0.66), setup.tucked, drop);
        pose[`elbowPole${side}`].copy(on(side, pole)).normalize();
      }
    } else if (move === 'fly') {
      for (const side of SIDES) {
        if (single && side === 'L') continue;
        pose[`hand${side}`].copy(flyHand(side, 1 - p[side]));
        pose[`elbowPole${side}`].copy(on(side, v(0.4, -0.9, 0.2))).normalize();
      }
      if (single) handOnBelly(pose, 'L');
    } else if (move === 'fly_press') {
      // Opens like a fly, tucks the elbows in at the bottom, then presses up
      const open = keyframes(cycle01, [
        [0, 0],
        [0.44, 1],
        [0.48, 1],
        [0.96, 0],
      ]);
      const tuck = keyframes(cycle01, [
        [0, 0],
        [0.47, 0],
        [0.6, 1],
        [0.86, 1],
        [0.99, 0],
      ]);
      const press = keyframes(cycle01, [
        [0, 1],
        [0.02, 1],
        [0.2, 0],
        [0.6, 0],
        [0.84, 1],
      ]);
      phase = cycle01 < 0.46 ? 0 : cycle01 < 0.6 ? 1 : cycle01 < 0.84 ? 2 : 3;
      for (const side of SIDES) {
        const bottom = on(side, v(0.29, setup.bell.y, setup.bell.z));
        const straight = lockedAbove(pose, side, 0.21, setup.lockZ);
        const fly = flyHand(side, open);
        pose[`hand${side}`].copy(fly.lerp(mixV(bottom, straight, press), tuck));
        pose[`elbowPole${side}`]
          .copy(on(side, mixV(v(0.4, -0.9, 0.2), setup.tucked, tuck)))
          .normalize();
      }
      p = { L: 1 - open * (1 - tuck), R: 1 - open * (1 - tuck) };
    } else {
      if (spec.hold) {
        const at = spec.hold === 'top' ? 0.994 : spec.hold === 'low' ? 0.07 : 0.42;
        const drift = spec.hold === 'pins' ? 0 : spec.hold === 'mid' ? 0.012 : 0.006;
        const still = at + drift * breath(cycle01);
        p = { L: still, R: still };
      }
      let flight = 0;
      if (move === 'throw') {
        const push = keyframes(cycle01, [
          [0, 1],
          [0.34, 0],
          [0.46, 0],
          [0.64, 1],
        ]);
        p = { L: push, R: push };
        phase = cycle01 < 0.34 ? 0 : cycle01 < 0.46 ? 1 : cycle01 < 0.64 ? 2 : 3;
        const u = Math.max(0, (cycle01 - 0.64) / 0.36);
        flight = 4 * u * (1 - u) * 0.42;
      }
      const between = oneBall ? undefined : HELD_BETWEEN[load];
      const spread = oneBall ? 0.24 : (between ?? width);
      const topX = oneBall
        ? 0.2
        : load === 'cable'
          ? -0.05
          : load === 'cables'
            ? 0.07
            : eachHand
              ? tucked
                ? 0.2
                : 0.18
              : spread;
      for (const side of SIDES) {
        if (single && side === 'L') continue;
        const low = v(spread, setup.bar.y, setup.bar.z);
        if (eachHand)
          low.set(
            spread,
            setup.bell.y,
            setup.bell.z + (tucked ? 0.09 : grip === 'neutral' ? 0.05 : 0),
          );
        if (load === 'plate') low.y += 0.19;
        if (load === 'medicine_ball') low.y -= 0.02;
        if (load === 'kettlebell_ball') low.y += 0.075;
        if (load === 'magic_circle') low.y += 0.15;
        if (added.includes('sling')) low.y += 0.014;
        if (load === 'sandbag') low.y -= 0.04;
        if (load === 'cambered_bar') low.add(v(0, -0.085, 0.01));
        if (spec.touch === 'low') low.add(v(0, -0.01, 0.055));
        if (spec.touch === 'neck') low.add(v(0, 0.055, -0.19));
        if (spec.squeeze) low.set(0.077, setup.bar.y + 0.075, setup.bar.z);
        if (spec.jm) low.add(v(0, 0.05, -0.16));
        low.y += spec.short ?? 0;
        let lockZ = setup.lockZ;
        if (load === 'smith') {
          // The bar rides its rails straight up and down
          lockZ = spec.jm || spec.touch === 'neck' ? low.z : mix(low.z, lockZ, 0.45);
          low.z = lockZ;
        }
        const high = lockedAbove(pose, side, spec.squeeze ? 0.077 : topX, lockZ);
        if (load === 'magic_circle') high.x -= sideSign(side) * 0.035 * p[side];
        pose[`hand${side}`].copy(on(side, low)).lerp(high, p[side]);
        const pole = spec.jm ? v(0.22, 0.1, 0.97) : tucked ? setup.tucked : setup.flared;
        pose[`elbowPole${side}`].copy(on(side, pole)).normalize();
        pose[`shoulderProtract${side}`] = -0.014 * (1 - p[side]);
      }
      if (single) handOnBelly(pose, 'L');
      if (load === 'plate') holdPlate(eq, pose);
      if (load === 'medicine_ball') {
        if (oneBall) holdBallOnPalm(eq, pose, flight);
        else holdBall(eq, pose, flight);
      }
      if (load === 'kettlebell_ball') holdKettlebellBall(eq, pose);
      if (load === 'magic_circle') holdMagicCircle(eq, pose);
      if (load === 'sandbag') holdSandbag(eq, pose);
    }

    if (onCables) {
      // The bench stands between the two columns, level with the pulleys
      const by = v(0, 0, 0.06 - setup.lockZ - 0.12);
      shiftPose(pose, by);
      eq.flatBench.position.add(by);
      eq.inclineBench.position.add(by);
      if (bed === 'decline') eq.use('declineBench').root.position.add(by);
      if (bed === 'floor') eq.floorMat.position.add(by);
    }
    if (eachHand && !onCables) mountHands(eq, pose, p);
    const pulleyY = spec.pulleyY ?? 0.3;
    if (onCables && spec.cuffed) {
      wearCrossoverCuffs(eq, pose, pulleyY, { sides: single ? ['R'] : SIDES });
    } else if (load === 'cable') {
      holdOneCrossover(eq, pose, pulleyY, thumbFor(grip, 'L'));
    } else if (load === 'cables') {
      holdCrossover(eq, pose, pulleyY, thumbFor(grip, 'L'));
    }
    if (
      load === 'barbell' ||
      load === 'ez_bar' ||
      load === 'smith' ||
      load === 'cambered_bar' ||
      neutralBar
    ) {
      const chestY = setup.bar.y + (spec.short ?? 0);
      holdPressBar(eq, pose, spec, { chestY, z: setup.bar.z, cycle01 });
    }
    if (load === 'band') {
      gripWithThumb(pose, 'L', thumbFor(grip, 'L'));
      gripWithThumb(pose, 'R', thumbFor(grip, 'R'));
      const back = v(0.3, 0.045, -0.24);
      positionBandBetween(eq.use('resistanceBand'), [pose.handL, back, on('R', back), pose.handR]);
    }
    const effort = spec.hold ? 0.85 : (p.L + p.R) / 2;
    return { pose, phaseIndex: phase, contraction01: effort, cycle01 };
  };
}

/** A point `angle` out from straight above the shoulder, on the way a fly travels. */
function fanOut(pose: RigPose, side: Side, angle: number, square: boolean): THREE.Vector3 {
  const up = pose.torsoForward;
  const flat = on(side, v(Math.sin(angle) * 0.49, Math.cos(angle) * 0.49, 0.035));
  if (!square) return flat;
  // On a sloped bench cables open the arms square to the chest, not straight up
  const tilt = Math.atan2(up.z, up.y) * 0.55;
  return flat.applyAxisAngle(v(1, 0, 0), tilt);
}

function programWave(
  program: 'one_and_half' | 'double_pause',
  c: number,
): { press: number; phase: Phase } {
  if (program === 'one_and_half') {
    const press = keyframes(c, [
      [0, 1],
      [0.25, 0],
      [0.3, 0],
      [0.44, 0.5],
      [0.58, 0],
      [0.63, 0],
      [0.9, 1],
    ]);
    return { press, phase: c < 0.3 ? 0 : c < 0.45 ? 1 : c < 0.63 ? 2 : 3 };
  }
  const press = keyframes(c, [
    [0, 1],
    [0.25, 0],
    [0.42, 0],
    [0.49, 0.14],
    [0.68, 0.14],
    [0.9, 1],
  ]);
  return { press, phase: c < 0.42 ? 0 : c < 0.5 ? 1 : c < 0.68 ? 2 : 3 };
}

/** `fold` bends the elbows toward the forehead, `drop` then rolls the bar down to the chest. */
function californiaWave(c: number): { fold: number; drop: number; phase: Phase } {
  const fold = keyframes(c, [
    [0, 0],
    [0.3, 1],
    [0.58, 1],
    [0.88, 0],
  ]);
  const drop = keyframes(c, [
    [0, 0],
    [0.32, 0],
    [0.5, 1],
    [0.58, 1],
    [0.88, 1],
    [0.99, 0],
  ]);
  const phase = c < 0.31 ? 0 : c < 0.56 ? 1 : c < 0.86 ? 2 : 3;
  return { fold, drop: Math.min(drop, fold > 0 ? 1 : 0), phase };
}

function holdPressBar(
  eq: EquipmentSet,
  pose: RigPose,
  spec: SupinePushSpec,
  bottom: { chestY: number; z: number; cycle01: number },
) {
  const added = extras(spec);
  const grip = spec.grip === 'supinated' ? 'supinated' : 'pronated';
  if (spec.load === 'smith') {
    const smith = eq.use('smithRack');
    const { y, z } = pose.handL;
    smith.root.position.set(0, 0, z - 0.04);
    smith.bar.position.set(0, y, 0.04);
    pose.handGripAxisL = v(grip === 'pronated' ? 1 : -1, 0, 0);
    pose.handGripAxisR = pose.handGripAxisL.clone();
    return;
  }
  if (spec.load === 'ez_bar') {
    holdBar(eq.use('ezBar').root, pose, grip);
    return;
  }
  if (spec.load === 'cambered_bar') {
    holdBar(showPressKit(eq.use('pressKit'), ['camberBar']).camberBar, pose, grip);
    return;
  }
  let bar = eq.barbell.position;
  if (spec.load === 'swiss_bar' || spec.load === 'football_bar') {
    const part = spec.load === 'swiss_bar' ? 'swissBar' : 'footballBar';
    const frame = showPressArmKit(eq.use('pressArmKit'), [part])[part];
    frame.position.copy(pose.handL).setX(0);
    bar = frame.position;
    for (const side of SIDES) {
      gripWithThumb(pose, side, on(side, part === 'swissBar' ? v(0, 0, -1) : v(-0.43, 0, -0.9)));
    }
  } else {
    holdBar(eq.barbell, pose, grip);
  }
  const holdsStill = spec.hold === 'mid' || spec.hold === 'pins';
  const pins = added.includes('pins') || holdsStill;
  const reverse = added.includes('reverse_bands');
  const board = added.includes('board') || added.includes('board3');
  const chains = added.includes('chains');
  if (pins || reverse || board || chains) {
    const parts = [
      ...(pins || reverse ? (['rack'] as const) : []),
      ...(board ? (['board'] as const) : []),
      ...(chains ? (['chains'] as const) : []),
    ];
    const kit = showPressKit(eq.use('pressKit'), parts);
    kit.rack.position.set(0, 0, bottom.z - 0.06);
    // Pins under the bar, or just above it when the bar is driven into them
    const underBar = pins ? bottom.chestY - 0.034 : 0.42;
    kit.pins.position.y =
      spec.hold === 'pins' ? bar.y + 0.034 : spec.hold === 'mid' ? 0.62 : underBar;
    kit.board.position.set(0, bottom.chestY - (spec.short ?? 0) - 0.018, bottom.z);
  }
  if (added.includes('board3')) {
    const kit = showPressArmKit(eq.use('pressArmKit'), ['thirdBoard']);
    kit.thirdBoard.position.set(0, bottom.chestY - (spec.short ?? 0) + 0.081, bottom.z);
  }
  if (added.includes('thick_grips')) {
    const kit = showPressArmKit(eq.use('pressArmKit'), ['thickGrips']);
    kit.thickGripL.position.copy(pose.handL);
    kit.thickGripR.position.copy(pose.handR);
  }
  if (added.includes('sling')) wearSling(eq, pose);
  if (added.includes('hanging_bells')) hangBells(eq, bar, bottom.cycle01);
  if (reverse) {
    const strands = SIDES.map(
      (side) => [on(side, v(0.585, 2.07, bottom.z)), on(side, v(0.6, bar.y, bar.z))] as const,
    );
    layStrands(eq.use('resistanceBand').segments, strands);
  }
  if (chains) {
    const kit = eq.built.pressKit!;
    hangChain(kit.chainL, v(0.605, bar.y, bar.z), 0);
    hangChain(kit.chainR, v(-0.605, bar.y, bar.z), 0);
  }
  if (added.includes('bands')) {
    const strands: [THREE.Vector3, THREE.Vector3][] = [];
    for (const side of SIDES) {
      for (const z of [bottom.z - 0.16, bottom.z + 0.08]) {
        strands.push([on(side, v(0.605, bar.y, bar.z)), on(side, v(0.56, 0.03, z))]);
      }
    }
    layStrands(eq.use('resistanceBand').segments, strands);
  }
}

/** Kettlebells on short bands from both sleeves, swinging a little out of step with the bar. */
function hangBells(eq: EquipmentSet, bar: THREE.Vector3, cycle01: number) {
  const bells = { L: eq.kettlebell, R: eq.use('kettlebellR').root };
  const strands = SIDES.map((side) => {
    const swing = 0.045 * Math.sin(cycle01 * Math.PI * 6 + (side === 'L' ? 0 : 1.9));
    const top = on(side, v(0.6, bar.y, bar.z));
    const ring = top.clone().add(v(0, -0.25, swing));
    bells[side].visible = true;
    positionKettlebellAtHand(bells[side], ring, top.clone().sub(ring), v(0, 0, 1));
    return [top, ring] as const;
  });
  layStrands(eq.use('resistanceBand').segments, strands);
}

/** The ball of a kettlebell squeezed between flat palms, handle toward the head. */
function holdKettlebellBall(eq: EquipmentSet, pose: RigPose) {
  eq.kettlebell.visible = true;
  const up = v(0, 0.12, -1).normalize();
  eq.kettlebell.quaternion.setFromUnitVectors(v(0, 1, 0), up);
  eq.kettlebell.position.set(0, pose.handL.y, pose.handL.z).addScaledVector(up, 0.075);
  for (const side of SIDES) {
    plantHand(pose, side, pose[`hand${side}`].clone(), on(side, v(1, 0, 0)), v(0, 0.95, -0.3));
    pose[`elbowPole${side}`].copy(on(side, v(0.62, -0.6, 0.5))).normalize();
  }
}

/** A sprung ring over the chest, squashed as the palms press in. */
function holdMagicCircle(eq: EquipmentSet, pose: RigPose) {
  const { magicCircle } = showPressArmKit(eq.use('pressArmKit'), ['magicCircle']);
  const half = pose.handL.x;
  magicCircle.position.set(0, pose.handL.y, pose.handL.z);
  magicCircle.scale.set((half - 0.012) / 0.17, 1 + (0.17 - half) * 1.6, 1);
  for (const side of SIDES) {
    plantHand(pose, side, pose[`hand${side}`].clone(), on(side, v(1, 0, 0)), v(0, 0.96, -0.28));
    pose[`elbowPole${side}`].copy(on(side, v(0.85, -0.45, 0.3))).normalize();
  }
}

/** One plate held on edge between two flat palms. */
function holdPlate(eq: EquipmentSet, pose: RigPose) {
  const plate = eq.use('weightPlate').root;
  plate.position.set(0, pose.handL.y, pose.handL.z);
  plate.rotation.set(0, Math.PI / 2, 0);
  for (const side of SIDES) {
    plantHand(pose, side, pose[`hand${side}`].clone(), v(sideSign(side), 0, 0), v(0, 1, 0));
    pose[`elbowPole${side}`].copy(on(side, v(0.75, -0.5, 0.3))).normalize();
  }
}

/** A ball pushed from below and both sides; `flight` lifts it off the hands. */
function holdBall(eq: EquipmentSet, pose: RigPose, flight: number) {
  const ball = eq.use('medicineBall').root;
  ball.position.set(0, pose.handL.y + 0.082 + flight, pose.handL.z);
  for (const side of SIDES) {
    plantHand(
      pose,
      side,
      pose[`hand${side}`].clone(),
      on(side, v(0.83, -0.55, 0)),
      on(side, v(0.55, 0.83, 0)),
    );
    pose[`elbowPole${side}`].copy(on(side, v(0.72, -0.6, 0.35))).normalize();
  }
}

/** A light ball resting on the right palm. */
function holdBallOnPalm(eq: EquipmentSet, pose: RigPose, flight: number) {
  const ball = eq.use('medicineBall').root;
  const { x, y, z } = pose.handR;
  ball.position.set(x, y + 0.155 + flight, z);
  plantHand(pose, 'R', pose.handR.clone(), v(0, 1, 0), v(0.35, 0.1, -0.93));
  pose.elbowPoleR.set(-0.5, -0.6, 0.6).normalize();
}

/** A sandbag lying across the chest, squeezed from both ends. */
function holdSandbag(eq: EquipmentSet, pose: RigPose) {
  const bag = eq.use('sandbag').root;
  bag.scale.setScalar(0.9);
  bag.position.set(0, pose.handL.y + 0.045, pose.handL.z);
  for (const side of SIDES) {
    plantHand(
      pose,
      side,
      pose[`hand${side}`].clone(),
      on(side, v(0.95, -0.3, 0)),
      on(side, v(0.3, 0.95, 0)),
    );
  }
}

/** Upper arms swing overhead while the elbows fold, then both straighten over the chest. */
function foldingPullover(eq: EquipmentSet, pose: RigPose, spec: SupinePushSpec, cycle01: number) {
  const reach = keyframes(cycle01, [
    [0, 0],
    [0.36, 1],
    [0.5, 1],
    [0.74, 0.24],
    [0.88, 0],
  ]);
  const bend = keyframes(cycle01, [
    [0, 0],
    [0.36, 1],
    [0.46, 1],
    [0.64, 0.56],
    [0.88, 0],
  ]);
  const upper = mix(-0.12, 1.3, reach);
  const lower = upper + mix(0.03, 1.6, bend);
  const cupped = spec.load === 'dumbbell' || spec.load === 'kettlebell';
  const half = cupped ? 0.045 : (spec.width ?? 0.16);
  for (const side of SIDES) {
    pose[`shoulderLift${side}`] = 0.03 * reach;
    const lean = Math.asin((0.196 - half) / 0.53);
    const out = (angle: number) => on(side, v(-Math.tan(lean), Math.cos(angle), -Math.sin(angle)));
    aimArm(pose, side, out(upper), out(lower));
    pose[`hand${side}`].x = sideSign(side) * half;
  }
  const along = v(0, Math.cos(lower), -Math.sin(lower));
  if (!cupped) {
    holdBar(spec.load === 'ez_bar' ? eq.use('ezBar').root : eq.barbell, pose);
    return;
  }
  const middle = v(0, pose.handL.y, pose.handL.z);
  for (const side of SIDES) gripWithThumb(pose, side, v(0, Math.sin(lower), Math.cos(lower)));
  if (spec.load === 'kettlebell') {
    // Held by the horns with the ball beyond the hands
    eq.kettlebell.visible = true;
    positionKettlebellAtHand(eq.kettlebell, middle, along.clone().negate(), v(1, 0, 0));
    return;
  }
  // Both palms sit under the inner face of the top head; the rest of the bell hangs past them
  eq.dumbbellL.visible = true;
  eq.dumbbellL.quaternion.setFromUnitVectors(v(1, 0, 0), along);
  eq.dumbbellL.position.copy(middle).addScaledVector(along, 0.05);
}

function pullOver(eq: EquipmentSet, pose: RigPose, spec: SupinePushSpec, depth: number) {
  const oneBell = spec.load === 'dumbbell';
  const radius = 0.5;
  const angle = mix(-0.06, spec.bed === 'decline' ? 1.42 : 1.58, depth);
  const radial = v(0, Math.cos(angle), -Math.sin(angle));
  const x = oneBell ? 0.046 : (spec.width ?? 0.17);
  for (const side of SIDES) {
    pose[`shoulderLift${side}`] = 0.03 * depth;
    const s = shoulderAt(pose, side);
    if (spec.bent) {
      // Elbows stay locked at the same bend while the upper arms swing overhead
      const upper = mix(-0.35, 1.15, depth);
      const lower = upper + 0.85;
      pose[`hand${side}`].set(
        x * sideSign(side),
        s.y + 0.262 * Math.cos(upper) + 0.225 * Math.cos(lower),
        s.z - 0.262 * Math.sin(upper) - 0.225 * Math.sin(lower),
      );
      pose[`elbowPole${side}`]
        .copy(on(side, v(0.75, Math.sin(upper), Math.cos(upper))))
        .normalize();
      continue;
    }
    pose[`hand${side}`]
      .set(x * sideSign(side), s.y, s.z)
      .addScaledVector(radial, Math.sqrt(radius ** 2 - (0.196 - x) ** 2));
    pose[`elbowPole${side}`].copy(on(side, v(0.9, -0.2, 0.3))).normalize();
  }
  if (!oneBell) {
    holdBar(spec.load === 'ez_bar' ? eq.use('ezBar').root : eq.barbell, pose);
    return;
  }
  // Both palms cup the upper head of one dumbbell, which hangs from them
  const tilt = angle * (spec.bent ? 0.1 : 0.45);
  const hang = v(0, Math.cos(tilt), -Math.sin(tilt));
  eq.dumbbellL.visible = true;
  eq.dumbbellL.quaternion.setFromUnitVectors(v(1, 0, 0), hang);
  eq.dumbbellL.position.set(0, pose.handL.y, pose.handL.z).addScaledVector(hang, -0.052);
  pose.handGripAxisL = v(0, -Math.sin(angle), -Math.cos(angle));
  pose.handGripAxisR = v(0, Math.sin(angle), Math.cos(angle));
}

/** Lies on the left side with the right arm stacked straight up under the bell. */
const armBar: ExerciseEvaluator = ({ eq, phaseIndex, cycle01 }) => {
  eq.floorMat.visible = true;
  const sway = 0.006 * breath(cycle01);
  const pose: RigPose = {
    ...makeSupineBenchPose(0.085),
    pelvis: v(0.02, 0.2, 0.14),
    ribcage: v(0, 0.25, -0.3),
    head: v(0.02, 0.2, -0.53),
    torsoForward: v(0.96, 0.28, 0),
    torsoRight: v(-0.28, 0.96, 0),
    headForward: v(0.55, 0.83, 0).normalize(),
  };
  aimLeg(pose, 'L', v(0.02, -0.03, 1), v(-0.04, -0.02, 1), v(0.8, 0.1, 0.5));
  aimLeg(pose, 'R', v(0.93, -0.32, 0.18), v(-0.25, -0.12, 0.96), v(0.5, -0.1, 0.86));
  pose.handL.set(0.08, 0.05, -0.8);
  pose.elbowPoleL.set(0.7, 0.2, -0.3).normalize();
  const s = shoulderAt(pose, 'R');
  pose.handR.set(s.x + sway, s.y + 0.52, s.z + sway);
  pose.elbowPoleR.set(-0.6, 0, 0.8).normalize();
  holdBell(pose, 'R', bellFor(eq, 'R', false), v(0.2, 0, 1));
  return { pose, phaseIndex, contraction01: 0.7, cycle01 };
};
