import * as THREE from 'three';
import {
  BAR_Y,
  breathingSpine,
  evaluateLever,
  gripAxes,
  hangRings,
  leverLegs,
  LEVER_SWEEP,
  rotatedBody,
  setLegFromTrunk,
  stage,
} from '@/reboot/workout/studio3d/animations/builders/pullHangs';
import { v } from '@/reboot/workout/studio3d/animations/builders/pullRecipe';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  keyframes,
  positionBandBetween,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

/** Straight-arm swings of the whole body round the hands, up to upside down and beyond. */

const { lerp, degToRad } = THREE.MathUtils;

const onBar = (eq: EquipmentSet, pose: RigPose) => {
  eq.pullupRig.visible = true;
  gripAxes(pose, 'pronated');
};

type LeverLegs = 'straight' | 'straddle' | 'tuck';

/** Arms stay straight while the level body is swept up from a hang: to horizontal or upside down. */
const sweep =
  (legs: LeverLegs, to: 90 | 176, rings = false): ExerciseEvaluator =>
  ({ depth, phaseIndex, cycle01, eq }) => {
    const pull = 1 - depth;
    const turn = to * pull;
    // The arms slope back to balance the body, and past horizontal the hips clear the bar.
    const slope = -LEVER_SWEEP[legs] * Math.sin(degToRad(turn)) + 19 * (turn / 180) ** 4;
    const pose = rotatedBody(turn, v(0.25, BAR_Y, 0), slope);
    pose.shoulderLiftL = pose.shoulderLiftR = lerp(0.03, -0.02, Math.min(1, pull * 2));
    leverLegs(pose, legs);
    if (legs === 'straddle') {
      // Opens fully once the feet are clear of the uprights.
      for (const side of ['L', 'R'] as const) {
        setLegFromTrunk(pose, side, 0, 1, lerp(24, 42, pull), 0.94);
      }
    }
    if (rings) hangRings(eq, pose, 1, 0.25);
    else onBar(eq, pose);
    return { pose, phaseIndex, contraction01: pull, cycle01 };
  };

/** From chest at the bar the body is pushed out to a straight-arm lever and pulled back in. */
const iceCream =
  (legs: LeverLegs): ExerciseEvaluator =>
  ({ cycle01, eq }) => {
    // 0 = top of a pull-up, 1 = front lever.
    const out = keyframes(cycle01, [
      [0, 1],
      [0.14, 1],
      [0.46, 0],
      [0.58, 0],
      [0.9, 1],
    ]);
    const hands = v(0.25, BAR_Y, 0);
    const pose = rotatedBody(lerp(14, 90, out), hands, -LEVER_SWEEP[legs]);
    // Shoulders glide on an arc from the bar to where straight arms hold the lever.
    const lever = rotatedBody(90, hands, -LEVER_SWEEP[legs]).ribcage;
    const top = v(0, BAR_Y - 0.1, -0.14);
    const ribs = top.lerp(lever, out).add(v(0, 0, -0.05 * Math.sin(out * Math.PI)));
    const move = ribs.sub(pose.ribcage);
    for (const p of [pose.pelvis, pose.ribcage, pose.head]) p.add(move);
    const pole = v(0.6, -0.72, 0.1)
      .lerp(pose.elbowPoleL, out ** 3)
      .normalize();
    pose.elbowPoleL = pole;
    pose.elbowPoleR = pole.clone().setX(-pole.x);
    leverLegs(pose, legs);
    onBar(eq, pose);
    return {
      pose,
      phaseIndex: stage((cycle01 + 0.86) % 1, [0.32, 0.44, 0.76]),
      contraction01: lerp(1, 0.8, out),
      cycle01,
    };
  };

/** Lever row with the tucked knee far enough from the chest to let the bar come in. */
const singleLegRow: ExerciseEvaluator = (ctx) => {
  const frame = evaluateLever(
    { posture: 'front_lever', equip: 'none', legMode: 'single_leg' },
    ctx,
  );
  setLegFromTrunk(frame.pose, 'R', 88, 100, 2);
  return frame;
};

/** Full lever with a loop of band slung from the bar under the hips. */
const bandedLever: ExerciseEvaluator = ({ phaseIndex, cycle01, eq }) => {
  const pose = rotatedBody(90, v(0.25, BAR_Y, 0), -LEVER_SWEEP.straight);
  leverLegs(pose, 'straight');
  onBar(eq, pose);
  pose.spineMid = breathingSpine(pose, Math.sin(cycle01 * Math.PI * 2));
  const { y, z } = pose.pelvis;
  positionBandBetween(eq.use('resistanceBand'), [
    v(0.11, BAR_Y + 0.02, 0),
    v(0.175, y - 0.05, z),
    v(0, y - 0.135, z + 0.02),
    v(-0.175, y - 0.05, z),
    v(-0.11, BAR_Y + 0.02, 0),
  ]);
  return { pose, phaseIndex, contraction01: 0.9, cycle01 };
};

/** Straight arms press the rings down to lift the hips out of the German hang to upside down. */
const germanToInvert: ExerciseEvaluator = ({ cycle01, eq }) => {
  const at = (hang: number, mid: number, top: number) =>
    keyframes(cycle01, [
      [0, top],
      [0.18, mid],
      [0.34, hang],
      [0.5, hang],
      [0.68, mid],
      [0.86, top],
    ]);
  const turn = at(332, 262, 180);
  const pose = rotatedBody(turn, v(0.25, BAR_Y, 0), -26 * Math.sin(degToRad(turn)));
  const tuck = at(0.15, 1, 0.1);
  for (const side of ['L', 'R'] as const) {
    setLegFromTrunk(pose, side, lerp(0, 120, tuck), lerp(4, 128, tuck), 0, 0.88);
  }
  hangRings(eq, pose, 0, 0.25);
  return {
    pose,
    phaseIndex: stage(cycle01, [0.34, 0.5, 0.86]),
    contraction01: at(0.4, 0.9, 0.8),
    cycle01,
  };
};

/** Knees curl up, slip through under the bar between the arms, and come back the same way. */
const barSkinTheCat: ExerciseEvaluator = ({ cycle01, eq }) => {
  const at = (keys: readonly (readonly [number, number])[]) => keyframes(cycle01, keys);
  const turn = at([
    [0, 0],
    [0.08, 12],
    [0.26, 165],
    [0.44, 306],
    [0.56, 306],
    [0.74, 165],
    [0.92, 12],
  ]);
  const hands = v(0.31, BAR_Y, 0);
  const pose = rotatedBody(turn, hands, -26 * Math.sin(degToRad(turn)));
  const curl = at([
    [0, 0.05],
    [0.12, 1],
    [0.38, 1],
    [0.46, 0.75],
    [0.54, 0.75],
    [0.62, 1],
    [0.86, 1],
    [0.98, 0.05],
  ]);
  // A rounded back shortens the ball that has to fit under the bar.
  const up = pose.ribcage.clone().sub(pose.pelvis).normalize();
  const inverted = Math.exp(-(((turn - 180) / 45) ** 2));
  pose.pelvis.addScaledVector(up, 0.05 * curl);
  pose.spineMid = pose.pelvis
    .clone()
    .lerp(pose.ribcage, 0.5)
    .addScaledVector(pose.torsoForward, -0.05 * curl);
  pose.shoulderLiftL = pose.shoulderLiftR = lerp(0.02, 0.05, inverted);
  for (const p of [pose.pelvis, pose.ribcage, pose.head, pose.spineMid]) p.y -= 0.03 * inverted;
  // Heels lead under the bar with the feet flexed.
  const point = lerp(0.85, 0.15, inverted);
  // The elbows give a little on the way in and out.
  const bend = at([
    [0, 0],
    [0.12, 1],
    [0.24, 0],
    [0.76, 0],
    [0.88, 1],
  ]);
  for (const p of [pose.pelvis, pose.ribcage, pose.head, pose.spineMid]) p.y += 0.06 * bend;
  pose.elbowPoleL = v(0.75, -0.6, 0.25)
    .lerp(pose.elbowPoleL, 1 - bend)
    .normalize();
  pose.elbowPoleR = pose.elbowPoleL.clone().setX(-pose.elbowPoleL.x);
  for (const side of ['L', 'R'] as const) {
    setLegFromTrunk(pose, side, lerp(2, 134 + 12 * inverted, curl), lerp(14, 154, curl), 1, point);
  }
  onBar(eq, pose);
  return { pose, phaseIndex: stage(cycle01, [0.26, 0.56, 0.86]), contraction01: curl, cycle01 };
};

export const LEVER_MOVES = {
  single_leg_lever_row: singleLegRow,
  lever_ice_cream_maker: iceCream('straight'),
  tuck_lever_ice_cream_maker: iceCream('tuck'),
  tuck_lever_raise: sweep('tuck', 90),
  straddle_lever_raise: sweep('straddle', 90),
  lever_pull_to_inverted: sweep('straight', 176),
  ring_lever_pull_to_inverted: sweep('straight', 176, true),
  banded_lever_hold: bandedLever,
  german_hang_to_inverted: germanToInvert,
  bar_skin_the_cat: barSkinTheCat,
} satisfies Record<string, ExerciseEvaluator>;
