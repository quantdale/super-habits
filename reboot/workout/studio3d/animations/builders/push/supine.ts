import * as THREE from 'three';
import { INCLINE_HIP, type EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { hangChain, showPressKit } from '@/reboot/workout/studio3d/equipmentProps';
import {
  aimLeg,
  computeCurvedSpineMid,
  keyframes,
  makeDeclineBenchPose,
  makeSupineBenchPose,
  positionBandBetween,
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
  type Grip,
  type Phase,
  type Side,
  type Sides,
} from '@/reboot/workout/studio3d/animations/builders/push/shared';

export type Bed = 'flat' | 'floor' | 'ball' | 'low' | 'incline' | 'high' | 'decline';

export type SupinePushSpec = {
  kind: 'supine';
  bed: Bed;
  move?: 'press' | 'fly' | 'fly_press' | 'around_world' | 'pullover' | 'throw' | 'arm_bar';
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
  add?: 'pins' | 'bands' | 'chains' | 'board';
  /** Holds still at mid range, or pushes up into pins that do not move. */
  hold?: 'mid' | 'pins';
  /** `straight` floats the legs off the bench; `bridge` lifts the hips off the floor. */
  legs?: 'straight' | 'bridge';
  /** Cable pulley height. */
  pulleyY?: number;
};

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
  return {
    pose,
    bar: v(0, 0.69, -0.14),
    bell: v(0.37, 0.675, -0.19),
    lockZ: -0.26,
    flared: _wide,
    tucked: _tuck,
  };
}

const EACH_HAND = ['dumbbells', 'dumbbell', 'kettlebells', 'kettlebell', 'cables'];

export function createSupinePushEvaluator(spec: SupinePushSpec): ExerciseEvaluator {
  const { bed, load, move = 'press', sides = 'both', grip = 'pronated' } = spec;
  if (move === 'arm_bar') return armBar;
  const single = load === 'dumbbell' || load === 'kettlebell';
  const eachHand = EACH_HAND.includes(load);
  const width = spec.width ?? (eachHand ? (grip === 'neutral' ? 0.29 : 0.37) : 0.34);
  const tucked = spec.tucked ?? (grip === 'supinated' || spec.squeeze === true);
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
      (load === 'barbell' || load === 'cambered_bar') &&
      bed !== 'floor' &&
      !spec.hold &&
      spec.add !== 'pins';
    const setup = lieOn(eq, bed, spec.legs, racked && move === 'press');
    const { pose } = setup;
    let phase: Phase = ctx.phaseIndex;
    const wave = pressWaves(ctx, sides, 'locked');
    phase = wave.phase;
    let p = { L: wave.L, R: wave.R };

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
      const top = load === 'cables' ? -0.3 : spec.squeeze ? -0.22 : 0.02;
      const angle = mix(top, bed === 'floor' ? 1.36 : 1.42, open);
      return shoulderAt(pose, side).add(
        on(side, v(Math.sin(angle) * 0.49, Math.cos(angle) * 0.49, 0.035)),
      );
    };

    if (move === 'fly') {
      for (const side of SIDES) {
        pose[`hand${side}`].copy(flyHand(side, 1 - p[side]));
        pose[`elbowPole${side}`].copy(on(side, v(0.4, -0.9, 0.2))).normalize();
      }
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
        const still = 0.42 + (spec.hold === 'mid' ? 0.012 * breath(cycle01) : 0);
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
      const spread = load === 'plate' ? 0.016 : load === 'medicine_ball' ? 0.12 : width;
      const topX = load === 'cables' ? 0.07 : eachHand ? (tucked ? 0.2 : 0.18) : spread;
      for (const side of SIDES) {
        const low = v(spread, setup.bar.y, setup.bar.z);
        if (eachHand)
          low.set(
            spread,
            setup.bell.y,
            setup.bell.z + (tucked ? 0.09 : grip === 'neutral' ? 0.05 : 0),
          );
        if (load === 'plate') low.y += 0.19;
        if (load === 'medicine_ball') low.y -= 0.02;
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
        pose[`hand${side}`].copy(on(side, low)).lerp(high, p[side]);
        const pole = spec.jm ? v(0.22, 0.1, 0.97) : tucked ? setup.tucked : setup.flared;
        pose[`elbowPole${side}`].copy(on(side, pole)).normalize();
        pose[`shoulderProtract${side}`] = -0.014 * (1 - p[side]);
      }
      if (single) handOnBelly(pose, 'L');
      if (load === 'plate') holdPlate(eq, pose);
      if (load === 'medicine_ball') holdBall(eq, pose, flight);
      if (load === 'sandbag') holdSandbag(eq, pose);
    }

    if (load === 'cables') {
      // The bench stands between the two columns, level with the pulleys
      const by = v(0, 0, 0.06 - setup.lockZ - 0.12);
      shiftPose(pose, by);
      eq.flatBench.position.add(by);
      eq.inclineBench.position.add(by);
    }
    if (eachHand && load !== 'cables') mountHands(eq, pose, p);
    if (load === 'cables') holdCrossover(eq, pose, spec.pulleyY ?? 0.3, thumbFor(grip, 'L'));
    if (load === 'barbell' || load === 'ez_bar' || load === 'smith' || load === 'cambered_bar') {
      holdPressBar(eq, pose, spec);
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

function holdPressBar(eq: EquipmentSet, pose: RigPose, spec: SupinePushSpec) {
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
  holdBar(eq.barbell, pose, grip);
  const bar = eq.barbell.position;
  if (spec.add === 'pins' || spec.hold) {
    const kit = showPressKit(eq.use('pressKit'), ['rack']);
    kit.rack.position.set(0, 0, -0.2);
    // Pins under the bar, or just above it when the bar is driven into them
    const chest = 0.69 + (spec.short ?? 0);
    const pinY = spec.hold === 'pins' ? bar.y + 0.034 : spec.hold ? 0.62 : chest - 0.034;
    kit.pins.position.y = pinY;
  }
  if (spec.add === 'board') {
    const kit = showPressKit(eq.use('pressKit'), ['board']);
    kit.board.position.set(0, 0.672, -0.14);
  }
  if (spec.add === 'chains') {
    const kit = showPressKit(eq.use('pressKit'), ['chains']);
    hangChain(kit.chainL, v(0.605, bar.y, bar.z), 0);
    hangChain(kit.chainR, v(-0.605, bar.y, bar.z), 0);
  }
  if (spec.add === 'bands') {
    const strands: [THREE.Vector3, THREE.Vector3][] = [];
    for (const side of SIDES) {
      for (const z of [-0.3, -0.06]) {
        strands.push([on(side, v(0.605, bar.y, bar.z)), on(side, v(0.56, 0.03, z))]);
      }
    }
    layStrands(eq.use('resistanceBand').segments, strands);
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
