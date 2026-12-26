import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  applyThumbGrip,
  easeInOut,
  keyframes,
  positionKettlebellAtHand,
  positionRingsAt,
} from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  ahead,
  alternate,
  arm,
  ARM,
  behind,
  BOX_TOP,
  breath,
  clamp,
  forearmOn,
  frame,
  handTo,
  leg,
  LEG,
  lerp,
  MAT,
  mix,
  onToes,
  other,
  palm,
  prone,
  reach,
  shoulderOf,
  SIDES,
  sign,
  standOnToes,
  straightLeg,
  TORSO,
  trunk,
  under,
  vec,
  type CoreMove,
  type Side,
  type ToeStand,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';

/** Face-down planks: forearm, straight-arm, bear, ring and stability-ball versions. */
export type PlankMove =
  // Forearms
  | 'rkc'
  | 'long_lever'
  | 'single_arm'
  | 'single_leg'
  | 'plate_on_back'
  | 'decline'
  | 'forearm_reach'
  | 'spiderman'
  | 'hip_dips'
  | 'body_saw'
  | 'up_downs'
  | 'ball_forearm'
  // Straight arms
  | 'high'
  | 'fingertip'
  | 'contralateral'
  | 'jacks'
  | 'parallettes'
  | 'medicine_ball'
  | 'incline'
  | 'leg_lift'
  | 'forward_reach'
  | 'box_taps'
  | 'kettlebell_drag'
  | 'dumbbell_drag'
  // Bear (knees hovering)
  | 'bear_taps'
  | 'bear_drag'
  | 'bear_march'
  | 'bear_kickback'
  // Rings and ball
  | 'ring_hands'
  | 'ring_fallout'
  | 'ring_pike'
  | 'ring_tuck'
  | 'ring_climber'
  | 'ball_tuck'
  | 'ball_jackknife';

const TIP_Z = -0.78;
const PALM_Y = MAT + 0.006;
/** Elbow centre when the forearm rests on the mat. */
const ELBOW_Y = MAT + 0.046;
const UPPER_ARM = 0.274;
const DOWN = vec(0, -1, 0);

const stance = (pose: RigPose, x: number, at: ToeStand) =>
  SIDES.forEach((side) => standOnToes(pose, side, sign(side) * x, at));

/** Takes a planted foot off the floor with a locked knee, `lift` radians up. */
function raiseLeg(pose: RigPose, side: Side, at: ToeStand, lift: number) {
  const angle = Math.atan2(at.y - pose.pelvis.y, pose.pelvis.z - at.z);
  const toes = mix(vec(0, -Math.sin(at.pitch), Math.cos(at.pitch)), vec(0, -1, -0.5), lift * 2.5);
  straightLeg(pose, side, behind(angle + lift), toes);
  if (lift < 0.03) pose[`kneePole${side}`].set(0, -1, 0.1);
}

/** Thigh or shin direction that swings from straight back out to the side and forward. */
const sweep = (side: Side, out: number, down: number) =>
  vec(sign(side) * Math.sin(out) * Math.cos(down), -Math.sin(down), Math.cos(out) * Math.cos(down));

const thumbsForward = (pose: RigPose) => applyThumbGrip(pose, vec(0, 0, 1), vec(0, 0, 1));

/** Straight-arm plank with both palms down. */
function highPlank(o: {
  width?: number;
  feet?: ToeStand;
  supportZ?: number;
  supportY?: number;
  hips?: number;
}): { pose: RigPose; feet: ToeStand; z: number } {
  const width = o.width ?? 0.1;
  const feet = o.feet ?? onToes(TIP_Z);
  const pose = prone({
    ankle: feet,
    supportY: o.supportY ?? PALM_Y,
    reach: ARM,
    supportZ: o.supportZ,
    stance: width,
    hips: o.hips,
  });
  stance(pose, width, feet);
  const z = o.supportZ ?? shoulderOf(pose, 'L').z;
  for (const side of SIDES) palm(pose, side, vec(sign(side) * 0.196, o.supportY ?? PALM_Y, z));
  return { pose, feet, z };
}

/** Hands-and-toes hover with bent knees just off the floor. */
function bearHover(tip = -0.56): { pose: RigPose; feet: ToeStand; z: number } {
  const pose = trunk(vec(0, 0.53, -0.24), ahead(0.05), {
    neck: ahead(0.08),
    gaze: vec(0, -1, 0.35),
  });
  const feet = onToes(tip, 1.05);
  stance(pose, 0.11, feet);
  const z = shoulderOf(pose, 'L').z;
  for (const side of SIDES) palm(pose, side, vec(sign(side) * 0.196, PALM_Y, z));
  return { pose, feet, z };
}

/** Lifts a planted palm to the opposite shoulder. */
function tapShoulder(pose: RigPose, side: Side, amount: number, z: number) {
  if (amount <= 0) return;
  const s = sign(side);
  const start = vec(s * 0.196, PALM_Y, z);
  const goal = shoulderOf(pose, other(side))
    .addScaledVector(pose.torsoForward, 0.085)
    .add(vec(s * 0.03, 0, -0.02));
  // Travels in an arc below the chest rather than through the other arm.
  const at = mix(start, goal, amount).add(
    vec(s * 0.03, 0, 0.07).multiplyScalar(4 * amount * (1 - amount)),
  );
  palm(
    pose,
    side,
    at,
    mix(vec(s * 0.3, 0.1, -0.95), vec(s * 0.8, -0.6, -0.1), amount),
    mix(vec(0, 0, 1), vec(-s, 0.15, 0.2), amount),
    mix(vec(0, 1, 0), vec(-s * 0.2, -1, 0), amount),
  );
  if (amount > 0.02) pose[`handPosture${side}`] = 'neutral';
}

/** Drags a weight across under the chest, one hand per half loop. */
function dragAcross(
  eq: EquipmentSet,
  pose: RigPose,
  cycle01: number,
  z: number,
  weight: 'kettlebell' | 'dumbbell',
  gap = weight === 'dumbbell' ? 0.25 : 0.17,
) {
  const far = 0.31;
  const half = cycle01 < 0.5 ? 0 : 1;
  const c = (cycle01 % 0.5) * 2;
  const side: Side = half === 0 ? 'R' : 'L';
  const s = sign(side);
  const slide = c > 0.72 ? 1 : easeInOut(clamp((c - 0.3) / 0.42, 0, 1));
  const x = -s * far + 2 * s * far * slide;
  const weightZ = z - gap;
  const gripY = weight === 'kettlebell' ? MAT + 0.21 : MAT + 0.078;
  const grip = vec(x, gripY, weightZ);
  if (weight === 'kettlebell') {
    eq.kettlebell.visible = true;
    positionKettlebellAtHand(eq.kettlebell, grip, vec(0, 1, 0), vec(1, 0, 0));
  } else {
    eq.dumbbellR.visible = true;
    eq.dumbbellR.position.copy(grip);
    eq.dumbbellR.rotation.set(0, Math.PI / 2, 0);
  }
  // Reach under, hold on while it slides, then plant again.
  const home = vec(s * 0.196, PALM_Y, z);
  const go = keyframes(c, [
    [0, 0],
    [0.06, 0],
    [0.28, 1],
    [0.74, 1],
    [0.94, 0],
  ]);
  const at = mix(home, grip, go).add(vec(0, 0.05 * Math.sin(go * Math.PI), 0));
  if (go > 0.001) {
    handTo(pose, side, at, vec(s * 0.5, 0.2, -0.85), go > 0.35 ? 'grip' : 'flat');
    pose[`handGripAxis${side}`] = vec(0, 0, side === 'L' ? -1 : 1);
  }
  const phase = (half * 2 + (c < 0.74 ? 0 : 1)) as 0 | 1 | 2 | 3;
  return { phase, effort: go };
}

/** Hangs the ring gantry over `z` and puts a ring under each foot. */
function ringsAtFeet(eq: EquipmentSet, pose: RigPose, z: number) {
  const rings = eq.use('gymRings');
  rings.root.position.set(0, 0, z);
  const local = (side: Side) => pose[`foot${side}`].clone().add(vec(0, -0.035, 0.03 - z));
  positionRingsAt(rings, local('L'), local('R'));
}

/** A straight-arm support with the feet free: hips and legs are set by angle. */
function onHands(hipsUp: number, round = 0): { pose: RigPose; z: number } {
  const shoulder = vec(0, PALM_Y + ARM, 0.36);
  const pelvis = shoulder.clone().addScaledVector(ahead(-hipsUp), -TORSO);
  const pose = trunk(pelvis, ahead(-hipsUp + round), {
    upper: ahead(-hipsUp - round),
    neck: ahead(-hipsUp * 0.7),
    gaze: vec(0, -1, 0.3 - hipsUp),
  });
  const z = shoulderOf(pose, 'L').z;
  for (const side of SIDES) palm(pose, side, vec(sign(side) * 0.196, PALM_Y, z));
  return { pose, z };
}

/** Leg direction in the side-on plane: 0 hangs down, +90 degrees points back. */
const back = (angle: number) => vec(0, -Math.cos(angle), -Math.sin(angle));
const TOES_BACK = vec(0, -0.75, -0.66);

export const plankMove =
  (move: PlankMove): CoreMove =>
  (ctx) => {
    const { cycle01, depth, eq } = ctx;
    eq.floorMat.visible = true;
    const still = breath(cycle01);
    const both = alternate(cycle01);
    const pair = { R: both.a, L: both.b };
    const out = (pose: RigPose, effort: number) => frame(ctx, pose, effort);
    const outAlternating = (pose: RigPose) =>
      frame(ctx, pose, 0.6 + 0.4 * Math.max(both.a, both.b), both.phase);

    switch (move) {
      // -------------------------------------------------------------------
      // Forearm planks
      // -------------------------------------------------------------------
      case 'up_downs': {
        const down = (from: number, to: number, up: number, done: number) =>
          keyframes(cycle01, [
            [0, 0],
            [from, 0],
            [to, 1],
            [up, 1],
            [done, 0],
          ]);
        const lowered = { R: down(0.03, 0.19, 0.5, 0.67), L: down(0.17, 0.33, 0.64, 0.81) };
        const low = ELBOW_Y + UPPER_ARM;
        const high = PALM_Y + ARM;
        const height = { R: lerp(high, low, lowered.R), L: lerp(high, low, lowered.L) };
        height.R = Math.min(height.R, height.L + 0.12);
        height.L = Math.min(height.L, height.R + 0.12);
        const feet = onToes(TIP_Z);
        const pose = prone({
          ankle: feet,
          supportY: 0,
          reach: (height.L + height.R) / 2,
          stance: 0.2,
          roll: Math.asin((height.L - height.R) / 0.392),
        });
        stance(pose, 0.2, feet);
        const z = 0.31;
        for (const side of SIDES) {
          const d = lowered[side];
          const lift = Math.sin(d * Math.PI) * 0.05;
          const at = mix(
            vec(sign(side) * 0.2, PALM_Y, z),
            vec(sign(side) * 0.2, ELBOW_Y, z + 0.256),
            d,
          ).add(vec(0, lift, 0));
          palm(pose, side, at, vec(sign(side) * 0.15, -0.35, -0.9));
          if (d > 0.5) pose[`handPosture${side}`] = 'fist';
        }
        const phase = cycle01 < 0.33 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.81 ? 2 : 3;
        return frame(ctx, pose, 0.7 + 0.3 * Math.abs(lowered.L - lowered.R), phase);
      }

      case 'ball_forearm': {
        const ball = eq.use('swissBall');
        const elbowY = 0.67;
        const feet = onToes(-0.78);
        const pose = prone({ ankle: feet, supportY: elbowY + still, reach: 0.262, stance: 0.17 });
        stance(pose, 0.17, feet);
        const z = shoulderOf(pose, 'L').z + 0.04;
        ball.root.position.set(0, 0.32, z + 0.09);
        for (const side of SIDES)
          forearmOn(pose, side, vec(sign(side) * 0.17, elbowY, z), vec(-sign(side) * 0.45, 0, 1));
        return out(pose, 0.85);
      }

      case 'rkc':
      case 'long_lever':
      case 'single_arm':
      case 'single_leg':
      case 'plate_on_back':
      case 'decline':
      case 'forearm_reach':
      case 'spiderman':
      case 'hip_dips':
      case 'body_saw': {
        const width =
          move === 'single_arm'
            ? 0.24
            : move === 'forearm_reach' || move === 'hip_dips'
              ? 0.2
              : 0.1;
        const saw = move === 'body_saw' ? depth : 0;
        const onBox = move === 'decline';
        const rest = onToes(TIP_Z, 1.15, onBox ? BOX_TOP : MAT);
        const feet = move === 'body_saw' ? onToes(TIP_Z, lerp(1.3, 0.52, saw)) : rest;
        const lead = move === 'long_lever' ? 0.2 : move === 'rkc' ? 0.05 : 0;
        const lean = Math.sqrt(UPPER_ARM * UPPER_ARM - lead * lead);
        const { swing, phase } =
          move === 'hip_dips' ? { ...dips(cycle01) } : { swing: 0, phase: 0 as const };
        // Elbows stay where they are while the body moves over them.
        const neutral = prone({ ankle: onToes(TIP_Z, 1.3), supportY: ELBOW_Y, reach: UPPER_ARM });
        const pose = prone({
          ankle: feet,
          supportY: ELBOW_Y,
          reach: move === 'body_saw' ? UPPER_ARM : lean,
          supportZ: move === 'body_saw' ? shoulderOf(neutral, 'L').z : undefined,
          stance: width,
          hips: still * 0.6 + (move === 'rkc' ? 0.02 : 0) - Math.abs(swing) * 0.05,
          round: move === 'rkc' || move === 'long_lever' ? 0.05 : 0,
          hipRoll: swing * 0.62,
          roll: swing * 0.12,
          shiftX: -swing * 0.05,
        });
        stance(pose, width, feet);
        if (onBox) eq.use('plyoBox').root.position.set(0, 0, TIP_Z - 0.14);
        for (const side of SIDES) {
          const elbow = under(pose, side, ELBOW_Y, lead);
          if (move === 'body_saw') elbow.z = shoulderOf(neutral, 'L').z;
          elbow.x = sign(side) * (move === 'rkc' ? 0.17 : 0.196);
          const inward = move === 'rkc' ? 0.72 : 0.12;
          forearmOn(pose, side, elbow, vec(-sign(side) * inward, 0, 1));
        }
        if (move === 'single_arm') {
          const at = pose
            .spineMid!.clone()
            .addScaledVector(pose.torsoForward, -0.15)
            .add(vec(0.03, 0, -0.03));
          handTo(pose, 'L', at, vec(1, 0.35, 0));
        }
        if (move === 'single_leg') raiseLeg(pose, 'R', feet, 0.17);
        if (move === 'plate_on_back') {
          const plate = eq.use('weightPlate').root;
          const up = pose.ribcage.clone().sub(pose.pelvis).normalize();
          plate.position
            .copy(pose.pelvis)
            .addScaledVector(up, 0.3)
            .addScaledVector(pose.torsoForward, -0.15);
          plate.quaternion.setFromUnitVectors(vec(0, 0, 1), pose.torsoForward.clone().negate());
        }
        if (move === 'forearm_reach') {
          for (const side of SIDES) {
            const t = pair[side];
            if (t <= 0) continue;
            const along = ahead(0.12);
            const inward = vec(-sign(side) * 0.12, 0, 1);
            arm(
              pose,
              side,
              mix(DOWN, along, t),
              mix(inward, along, t),
              t > 0.5 ? 'neutral' : 'fist',
            );
          }
          return outAlternating(pose);
        }
        if (move === 'spiderman') {
          for (const side of SIDES) {
            const t = pair[side];
            if (t <= 0) continue;
            const flat = Math.atan2(pose.pelvis.y - feet.y, pose.pelvis.z - feet.z);
            const thigh = sweep(side, lerp(Math.PI, 0.72, t), lerp(flat, 0.08, t));
            const shin = sweep(side, lerp(Math.PI, Math.PI - 0.12, t), lerp(flat, 0.16, t));
            const toes = mix(
              vec(0, -Math.sin(feet.pitch), Math.cos(feet.pitch)),
              vec(sign(side) * 0.7, -0.5, -0.4),
              t,
            );
            leg(pose, side, thigh, shin, toes);
            if (t < 0.12)
              pose[`kneePole${side}`].lerp(vec(sign(side) * 0.3, -1, 0.1), 1 - t / 0.12);
          }
          return outAlternating(pose);
        }
        if (move === 'hip_dips') return frame(ctx, pose, 0.55 + 0.45 * Math.abs(swing), phase);
        return out(pose, move === 'body_saw' ? 0.55 + 0.45 * saw : 0.85);
      }

      // -------------------------------------------------------------------
      // Straight-arm planks
      // -------------------------------------------------------------------
      case 'high':
      case 'fingertip':
      case 'contralateral':
      case 'jacks':
      case 'leg_lift':
      case 'forward_reach':
      case 'kettlebell_drag':
      case 'dumbbell_drag': {
        const wave = 0.5 - 0.5 * Math.cos(cycle01 * Math.PI * 2);
        const dragging = move === 'kettlebell_drag' || move === 'dumbbell_drag';
        const width =
          move === 'jacks'
            ? lerp(0.07, 0.4, wave)
            : move === 'forward_reach'
              ? 0.22
              : move === 'contralateral'
                ? 0.17
                : dragging
                  ? 0.28
                  : 0.1;
        const feet = onToes(TIP_Z);
        const hop = move === 'jacks' ? Math.sin(cycle01 * Math.PI * 2) ** 2 * 0.035 : 0;
        const raised = move === 'fingertip' ? 0.055 : 0;
        const { pose, z } = highPlank({
          width,
          feet: { ...feet, y: feet.y + hop },
          supportY: PALM_Y + raised,
          supportZ: move === 'jacks' ? highPlank({ width: 0.24 }).z : undefined,
          hips: still * 0.6,
        });
        if (move === 'fingertip') {
          for (const side of SIDES) {
            // Domed hands: the palm hangs above fingers that press down and forward.
            const at = pose[`hand${side}`];
            palm(pose, side, at, undefined, vec(sign(side) * 0.1, -0.62, 0.78), vec(0, 0.78, 0.62));
          }
        }
        if (move === 'contralateral') {
          raiseLeg(pose, 'L', feet, 0.24);
          reach(pose, 'R', ahead(0.16));
          pose.handPostureR = 'neutral';
        }
        if (move === 'leg_lift') {
          for (const side of SIDES)
            if (pair[side] > 0) raiseLeg(pose, side, feet, pair[side] * 0.24);
          return outAlternating(pose);
        }
        if (move === 'forward_reach') {
          for (const side of SIDES) {
            if (pair[side] <= 0) continue;
            const angle = lerp(-Math.PI / 2, 0.24, pair[side]);
            const bent = Math.sin(pair[side] * Math.PI) * 0.03;
            reach(pose, side, ahead(angle), ARM - bent);
            pose[`elbowPole${side}`].set(sign(side) * 0.6, -0.3, -0.7);
            if (pair[side] > 0.08) pose[`handPosture${side}`] = 'neutral';
          }
          return outAlternating(pose);
        }
        if (dragging) {
          const kind = move === 'kettlebell_drag' ? 'kettlebell' : 'dumbbell';
          const drag = dragAcross(eq, pose, cycle01, z, kind);
          return frame(ctx, pose, 0.6 + 0.4 * drag.effort, drag.phase);
        }
        return out(pose, move === 'jacks' ? 0.6 + 0.3 * wave : 0.8);
      }

      case 'parallettes':
      case 'medicine_ball':
      case 'incline': {
        const height =
          move === 'parallettes' ? 0.18 : move === 'medicine_ball' ? MAT + 0.2 : BOX_TOP + 0.02;
        const feet = onToes(move === 'incline' ? -0.78 : TIP_Z);
        const width = move === 'medicine_ball' ? 0.18 : 0.1;
        const { pose, z } = highPlank({ width, feet, supportY: height, hips: still * 0.6 });
        if (move === 'parallettes') {
          eq.use('parallettes').root.position.set(0, 0, z);
          for (const side of SIDES)
            handTo(
              pose,
              side,
              vec(sign(side) * 0.24, height, z),
              vec(sign(side) * 0.3, 0.1, -0.95),
              'grip',
            );
          thumbsForward(pose);
        } else if (move === 'medicine_ball') {
          eq.use('medicineBall').root.position.set(0, MAT + 0.143, z);
          for (const side of SIDES) {
            const s = sign(side);
            palm(
              pose,
              side,
              vec(s * 0.115, height + 0.01, z),
              vec(s * 0.8, 0.1, -0.6),
              vec(s * 0.45, -0.7, 0.55),
              vec(s * 0.72, 0.7, 0),
            );
          }
        } else {
          eq.use('plyoBox').root.position.set(0, 0, z + 0.13);
        }
        return out(pose, 0.78);
      }

      case 'box_taps': {
        // Feet on the box and hips a little high: a step toward handstand taps.
        const feet = onToes(-0.62, 0.95, BOX_TOP);
        eq.use('plyoBox').root.position.set(0, 0, -0.78);
        const { pose, z } = highPlank({ width: 0.2, feet, hips: 0.42 });
        tapShoulder(pose, 'L', both.a, z);
        tapShoulder(pose, 'R', both.b, z);
        return outAlternating(pose);
      }

      // -------------------------------------------------------------------
      // Bear planks
      // -------------------------------------------------------------------
      case 'bear_taps':
      case 'bear_drag':
      case 'bear_march':
      case 'bear_kickback': {
        const { pose, feet, z } = bearHover(move === 'bear_drag' ? -0.64 : undefined);
        if (move === 'bear_drag') {
          const drag = dragAcross(eq, pose, cycle01, z, 'dumbbell', 0.215);
          return frame(ctx, pose, 0.6 + 0.4 * drag.effort, drag.phase);
        }
        if (move === 'bear_taps') {
          tapShoulder(pose, 'R', both.a, z);
          tapShoulder(pose, 'L', both.b, z);
          return outAlternating(pose);
        }
        for (const side of SIDES) {
          const t = pair[side];
          if (t <= 0) continue;
          if (move === 'bear_march') {
            standOnToes(pose, side, sign(side) * 0.11, {
              ...feet,
              y: feet.y + 0.13 * t,
              z: feet.z - 0.02 * t,
            });
          } else {
            const { hip, knee, ankle } = solveRig(pose)[side];
            const from = { hip: knee.clone().sub(hip), knee: ankle.clone().sub(knee) };
            from.hip.normalize();
            from.knee.normalize();
            const toes = mix(
              vec(0, -Math.sin(feet.pitch), Math.cos(feet.pitch)),
              vec(0, -0.9, -0.35),
              t,
            );
            leg(pose, side, mix(from.hip, back(1.6), t), mix(from.knee, back(1.6), t), toes);
          }
        }
        return outAlternating(pose);
      }

      // -------------------------------------------------------------------
      // Rings
      // -------------------------------------------------------------------
      case 'ring_hands': {
        const height = 0.2;
        const { pose, z } = highPlank({ supportY: height, hips: still * 0.6 });
        const rings = eq.use('gymRings');
        rings.root.position.set(0, 0, z);
        for (const side of SIDES)
          handTo(
            pose,
            side,
            vec(sign(side) * 0.21, height, z),
            vec(sign(side) * 0.3, 0.1, -0.95),
            'grip',
          );
        thumbsForward(pose);
        const turnOut = 0.35;
        positionRingsAt(
          rings,
          vec(0.21, height, 0),
          vec(-0.21, height, 0),
          Math.PI / 2 + turnOut,
          Math.PI / 2 - turnOut,
        );
        return out(pose, 0.82);
      }

      case 'ring_fallout': {
        const lean = lerp(0.98, 0.5, depth);
        const feet = onToes(-0.72, lerp(0.35, 1.05, depth));
        const pelvis = vec(0, feet.y, feet.z).addScaledVector(ahead(lean), LEG);
        const pose = trunk(pelvis, ahead(lean), {
          neck: ahead(lean - 0.05),
          gaze: ahead(lean - 1.2),
        });
        stance(pose, 0.1, feet);
        const armAngle = lerp(-0.62, 0.38, depth);
        for (const side of SIDES) {
          reach(pose, side, ahead(armAngle).add(vec(-sign(side) * 0.06, 0, 0)));
          pose[`elbowPole${side}`].set(sign(side) * 0.9, -0.4, 0);
          pose[`handPosture${side}`] = 'grip';
        }
        applyThumbGrip(pose, vec(-1, 0, 0), vec(1, 0, 0));
        const rings = eq.use('gymRings');
        rings.root.position.set(0, 0, 0.34);
        const local = (side: Side) => pose[`hand${side}`].clone().add(vec(0, 0, -0.34));
        positionRingsAt(rings, local('L'), local('R'));
        return out(pose, 0.45 + 0.55 * depth);
      }

      case 'ring_pike': {
        const footY = 0.34;
        const straight = Math.asin((PALM_Y + ARM - footY) / (LEG + TORSO));
        const { pose } = onHands(lerp(-straight, 1.12, depth), depth * 0.05);
        const drop = Math.asin(clamp((pose.pelvis.y - footY) / LEG, -1, 1));
        for (const side of SIDES)
          straightLeg(
            pose,
            side,
            behind(-drop).add(vec(sign(side) * 0.02, 0, 0)),
            vec(0, -0.85, -0.52),
          );
        ringsAtFeet(eq, pose, -0.72);
        return out(pose, 0.4 + 0.6 * depth);
      }

      case 'ring_tuck':
      case 'ring_climber': {
        const climb = 0.5 - 0.5 * Math.cos(cycle01 * Math.PI * 2);
        const tucked = move === 'ring_tuck' ? { L: depth, R: depth } : { L: climb, R: 1 - climb };
        const hipsUp = move === 'ring_tuck' ? lerp(-0.17, 0.3, depth) : -0.06;
        const { pose } = onHands(hipsUp, move === 'ring_tuck' ? depth * 0.16 : 0.03);
        for (const side of SIDES) {
          const t = tucked[side];
          const drop = Math.asin(clamp((pose.pelvis.y - 0.34) / LEG, -1, 1));
          const thigh = back(lerp(Math.PI / 2 - drop, move === 'ring_tuck' ? -0.62 : -0.5, t));
          const shin = back(lerp(Math.PI / 2 - drop, 1.45, t));
          leg(pose, side, thigh, shin, TOES_BACK);
          if (t < 0.1) pose[`kneePole${side}`].set(0, -1, 0.2);
        }
        ringsAtFeet(eq, pose, -0.62);
        if (move === 'ring_climber') {
          const phase = cycle01 < 0.35 ? 0 : cycle01 < 0.55 ? 1 : cycle01 < 0.88 ? 2 : 3;
          return frame(ctx, pose, 0.8, phase);
        }
        return out(pose, 0.4 + 0.6 * depth);
      }

      // -------------------------------------------------------------------
      // Stability ball under the legs
      // -------------------------------------------------------------------
      case 'ball_tuck':
      case 'ball_jackknife': {
        const high = move === 'ball_jackknife';
        const { pose } = onHands(lerp(0.1, high ? 0.86 : 0.24, depth), depth * (high ? 0.1 : 0.14));
        const thigh = back(lerp(1.7, high ? 0.12 : -0.42, depth));
        // The shins roll over the ball from mid-shin to ankle, always just touching it.
        const knee = pose.pelvis.clone().addScaledVector(thigh, 0.42);
        const radius = 0.362;
        const along = lerp(0.6, 0.9, depth) * 0.41;
        const rise =
          Math.atan2(radius, along) + Math.asin((0.32 - knee.y) / Math.hypot(along, radius));
        const shin = behind(rise);
        const ballZ = knee.z - along * Math.cos(rise) - radius * Math.sin(rise);
        for (const side of SIDES) {
          leg(pose, side, thigh, shin, vec(0, -0.6, -0.8));
          if (depth < 0.1) pose[`kneePole${side}`].set(0, -1, 0.2);
        }
        const ball = eq.use('swissBall').root;
        ball.position.set(0, 0.32, ballZ);
        ball.rotation.x = depth * 1.2;
        return out(pose, 0.4 + 0.6 * depth);
      }
    }
  };

/** Right hip down, through the middle, left hip down. */
function dips(cycle01: number) {
  const swing = keyframes(cycle01, [
    [0, 0],
    [0.24, 1],
    [0.36, 1],
    [0.5, 0],
    [0.74, -1],
    [0.86, -1],
  ]);
  const phase: 0 | 1 | 2 | 3 = cycle01 < 0.36 ? 0 : cycle01 < 0.5 ? 1 : cycle01 < 0.86 ? 2 : 3;
  return { swing, phase };
}
