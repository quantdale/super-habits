import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  alignHandToObjectAxis,
  applyThumbGrip,
  keyframes,
  positionBandBetween,
  positionCableDHandle,
  positionKettlebellAtHand,
  positionLandmineTo,
  syncDumbbellToGrip,
  toTowerLocal,
  type ExerciseAnimContext,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  ahead,
  bandFromTower,
  breath,
  cableToHand,
  cableToRope,
  clamp,
  frame,
  handTo,
  leg,
  lerp,
  MAT,
  placeTower,
  plant,
  reach,
  shift,
  shoulderOf,
  SIDES,
  sideToSide,
  sign,
  trunk,
  vec,
  type CoreMove,
  type Phase,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';

/** Presses that resist being turned toward the tower, which stands on the figure's right. */
export type PallofMove =
  | 'tall_cable'
  | 'tall_band'
  | 'half_cable'
  | 'half_band'
  | 'split_cable'
  | 'stand_band'
  | 'hold_cable'
  | 'overhead_cable'
  | 'circle_band'
  | 'stepout_cable'
  | 'tall_hold_cable'
  | 'half_hold_band'
  | 'half_pad_band'
  | 'split_band'
  | 'overhead_band'
  | 'stepout_band'
  | 'single_leg_cable'
  | 'high_cable'
  | 'squat_cable';

export type ChopMove =
  | 'low_high_cable'
  | 'low_high_band'
  | 'low_high_dumbbell'
  | 'high_low_band'
  | 'high_low_rope'
  | 'high_low_ball'
  | 'low_high_ball'
  | 'half_kneeling_down'
  | 'half_kneeling_up'
  | 'across_cable'
  | 'across_band'
  | 'across_kneeling';

export type BendMove =
  | 'side_dumbbell'
  | 'side_kettlebell'
  | 'side_cable'
  | 'side_band'
  | 'crunch_rope'
  | 'crunch_band_kneeling'
  | 'figure_eight';

export type LandmineMove = 'lean' | 'kneeling_arc' | 'single_arm' | 'split_arc';

const FLOOR = 0.004;
const each = (place: (side: Side, s: number) => void) =>
  SIDES.forEach((side) => place(side, sign(side)));

// ---------------------------------------------------------------------------
// Stances
// ---------------------------------------------------------------------------

export type Stance = 'stand' | 'split' | 'tall' | 'half_left_up' | 'half_right_up';
type Turn = { hips?: number; chest?: number; dip?: number };

/** `dip` bends the knees and tips the trunk forward from the hips. */
export function stance(
  eq: EquipmentSet,
  kind: Stance,
  { hips = 0, chest = 0, dip = 0 }: Turn = {},
) {
  const kneeling = kind === 'tall' || kind.startsWith('half');
  const height = kneeling ? 0.52 : kind === 'split' ? 0.735 : 0.868 - dip * 0.13;
  const pose = trunk(vec(0, height, -dip * 0.12), ahead(Math.PI / 2 - 0.03 - dip * 0.42), {
    hipTwist: hips,
    twist: chest,
    neck: ahead(Math.PI / 2 - 0.05 - dip * 0.3),
    gaze: vec(Math.sin(chest * 0.8), -0.05 - dip * 0.25, Math.cos(chest * 0.8)),
  });
  if (kneeling) eq.floorMat.visible = true;
  each((side, s) => {
    const front =
      (kind === 'half_left_up' && side === 'L') || (kind === 'half_right_up' && side === 'R');
    if (kind === 'split') {
      if (side === 'L') plant(pose, side, vec(0.11, FLOOR, 0.3), vec(0.1, 0, 1));
      else plant(pose, side, vec(-0.12, 0.085, -0.36), vec(0, -0.5, 1), vec(0, -0.62, 0.78));
    } else if (!kneeling) {
      // The foot nearest the tower pivots on its toes as the hips turn away from it.
      const pivot = side === 'R' ? clamp(hips / 0.45, 0, 1) : clamp(-hips / 0.45, 0, 1) * 0.5;
      const turn = -s * pivot * 0.85 * -1 * (side === 'R' ? 1 : -1);
      const toes = vec(Math.sin(turn), -pivot * 0.6, Math.cos(turn)).normalize();
      const tip = vec(s * 0.19, FLOOR, 0.177);
      plant(pose, side, tip.addScaledVector(toes, -0.177), vec(toes.x + s * 0.12, 0, 1), toes);
    } else if (front) {
      plant(pose, side, vec(s * 0.17, MAT - 0.012, 0.42), vec(s * 0.08, 0.35, 0.93));
    } else {
      plant(pose, side, vec(s * 0.14, 0.085, -0.44), vec(0, -0.92, 0.38), vec(0, -0.5, -0.86));
    }
  });
  return pose;
}

// ---------------------------------------------------------------------------
// Two hands on one grip
// ---------------------------------------------------------------------------

/** Longest reach of two straight arms that meet in front of the chest. */
const TOGETHER = 0.488;

/** Where two hands meet when the arms point `yaw` to the left and `rise` above level. */
export function meet(pose: RigPose, yaw: number, rise: number, length = TOGETHER) {
  const middle = shoulderOf(pose, 'L').lerp(shoulderOf(pose, 'R'), 0.5);
  const flat = Math.cos(rise);
  return middle.add(
    vec(Math.sin(yaw) * flat, Math.sin(rise), Math.cos(yaw) * flat).multiplyScalar(length),
  );
}

/** Both fists stacked round one handle, or `apart` metres from its middle. */
export function holdAt(
  pose: RigPose,
  at: THREE.Vector3,
  apart = 0.03,
  posture: 'grip' | 'flat' = 'grip',
) {
  const right = pose.torsoRight;
  each((side, s) => {
    const elbow = right
      .clone()
      .multiplyScalar(-s * 0.65)
      .add(vec(0, -0.7, 0))
      .addScaledVector(pose.torsoForward, -0.3);
    handTo(pose, side, at.clone().addScaledVector(right, -s * apart), elbow, posture);
    if (posture === 'flat') {
      pose[`handPalmNormal${side}`] = right.clone().multiplyScalar(-s);
      pose[`handForward${side}`] = at.clone().sub(pose.ribcage).normalize();
    }
  });
  if (posture === 'grip') applyThumbGrip(pose, vec(0, 1, 0), vec(0, 1, 0));
}

/** A cable to a handle held in both hands, its bar upright. */
function cableToBoth(eq: EquipmentSet, pulleyY: number, at: THREE.Vector3) {
  const start = vec(0, pulleyY, pulleyY > 1.9 ? 0.76 : 0.98);
  const end = toTowerLocal(eq, at);
  positionCableDHandle(eq, start, end);
  const z = start.sub(end).normalize();
  const x = vec(0, 1, 0).addScaledVector(z, -z.y).normalize();
  eq.cableDHandle.quaternion.setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(x, vec().crossVectors(z, x), z),
  );
}

// ---------------------------------------------------------------------------
// Pallof presses
// ---------------------------------------------------------------------------

const PALLOF_STANCE: Record<PallofMove, Stance> = {
  tall_cable: 'tall',
  tall_band: 'tall',
  // Inside knee down, outside foot in front.
  half_cable: 'half_left_up',
  half_band: 'half_left_up',
  split_cable: 'split',
  stand_band: 'stand',
  hold_cable: 'stand',
  overhead_cable: 'stand',
  circle_band: 'stand',
  stepout_cable: 'stand',
  tall_hold_cable: 'tall',
  half_hold_band: 'half_left_up',
  half_pad_band: 'half_left_up',
  split_band: 'split',
  overhead_band: 'stand',
  stepout_band: 'stand',
  single_leg_cable: 'stand',
  high_cable: 'stand',
  squat_cable: 'stand',
};

export const pallofMove =
  (move: PallofMove): CoreMove =>
  (ctx) => {
    const { cycle01: c, depth, eq } = ctx;
    const kind = PALLOF_STANCE[move];
    const pose = stance(eq, kind, { dip: kind === 'stand' ? 0.22 : 0 });
    if (move === 'squat_cable') {
      // Sits well down over planted feet with the chest still up.
      shift(pose, vec(0, -0.17, -0.07));
      each((side, s) => plant(pose, side, vec(s * 0.23, FLOOR, 0.02), vec(s * 0.3, 0, 1)));
    }
    if (move === 'single_leg_cable') {
      plant(pose, 'L', vec(0.05, FLOOR, 0), vec(0.05, 0, 1));
      leg(pose, 'R', ahead(-0.05), vec(0, -1, -0.12), vec(0, -0.35, 1));
    }
    if (move === 'half_pad_band') {
      // Back knee on the pad and the front foot nearly in line with it.
      const pad = eq.use('balancePad').root;
      pad.position.set(-0.07, MAT, -0.06);
      shift(pose, vec(0, 0.052, 0));
      pose.footL.set(0.05, MAT - 0.012, 0.44);
      pose.footR.x = -0.07;
    }
    const chest = pose.ribcage.y - 0.1;
    const level = -0.13;
    let press = depth;
    let rise = level;
    let yaw = 0;
    let phase: Phase | undefined;

    if (move.includes('hold_')) {
      press = 1;
      const feet = [pose.footL.y, pose.footR.y];
      shift(pose, vec(0, breath(c) * 0.5, 0));
      [pose.footL.y, pose.footR.y] = feet;
    }
    if (move.startsWith('overhead')) {
      press = keyframes(c, [
        [0, 0],
        [0.05, 0],
        [0.2, 1],
        [0.8, 1],
        [0.95, 0],
        [1, 0],
      ]);
      rise = keyframes(c, [
        [0, level],
        [0.24, level],
        [0.42, 1.42],
        [0.52, 1.42],
        [0.76, level],
        [1, level],
      ]);
      phase = c < 0.24 ? 0 : c < 0.52 ? 1 : c < 0.78 ? 2 : 3;
    }
    if (move === 'circle_band') {
      press = 1;
      // Once round one way, a stop, then back the other way.
      const angle = keyframes(c, [
        [0, 0],
        [0.42, Math.PI * 2],
        [0.5, Math.PI * 2],
        [0.92, 0],
        [1, 0],
      ]);
      yaw = -0.27 * Math.sin(angle);
      rise = level + 0.27 * Math.cos(angle) - 0.02;
      phase = c < 0.42 ? 0 : c < 0.5 ? 1 : c < 0.92 ? 2 : 3;
    }
    if (move.startsWith('stepout')) {
      press = 1;
      // The far foot steps out, the near foot follows, and back in reverse.
      const out = (a: number, b: number, back: number, home: number) =>
        keyframes(c, [
          [0, 0],
          [a, 0],
          [b, 1],
          [back, 1],
          [home, 0],
          [1, 0],
        ]);
      const pace = 0.36;
      const [l, r] = [out(0.03, 0.17, 0.68, 0.84), out(0.17, 0.32, 0.52, 0.68)];
      shift(pose, vec(((l + r) / 2) * pace, 0, 0));
      const lift = (t: number) => Math.sin(t * Math.PI) ** 2 * 0.05;
      pose.footL.set(0.19 + l * pace, FLOOR + lift(l), 0);
      pose.footR.set(-0.19 + r * pace, FLOOR + lift(r), 0);
      phase = c < 0.32 ? 0 : c < 0.52 ? 1 : c < 0.84 ? 2 : 3;
    }

    const atChest = vec(pose.ribcage.x, chest, pose.ribcage.z + 0.185);
    const out = meet(pose, yaw, rise, move === 'circle_band' ? 0.465 : TOGETHER);
    // The straight path from the breastbone; overhead only starts once the arms are long.
    const at = press < 1 ? atChest.lerp(out, press) : out;
    holdAt(pose, at);

    const line = 0.36;
    const anchor = move === 'high_cable' ? 2.02 : chest;
    placeTower(eq, 'right', vec(0.02, 0, line), 0.25 + 0.3 * press);
    if (move.endsWith('band')) bandFromTower(eq, anchor, at);
    else cableToBoth(eq, anchor, at);
    return frame(ctx, pose, 0.55 + 0.4 * press, phase);
  };

// ---------------------------------------------------------------------------
// Chops, lifts and rotations: away from the tower on the figure's right
// ---------------------------------------------------------------------------

type Chop = {
  stance: Stance;
  /** Arm direction at the start and the end: [turned left, above level], radians. */
  from: [yaw: number, rise: number];
  to: [yaw: number, rise: number];
  /** How much of the turn the hips share. */
  hips: number;
  dipFrom?: number;
  dipTo?: number;
  /** Draws the hands past the chest on the way, as in a kneeling chop. */
  tuck?: number;
  pulley: number;
};

const LOW_HIGH = { stance: 'stand', from: [-0.85, -0.85], to: [0.85, 0.62], hips: 0.5 } as const;
const HIGH_LOW = { stance: 'stand', from: [-0.8, 0.72], to: [0.85, -0.82], hips: 0.5 } as const;
const ACROSS = { stance: 'stand', from: [-0.85, -0.13], to: [0.95, -0.13], hips: 0.5 } as const;

const CHOPS: Record<ChopMove, Chop> = {
  low_high_cable: {
    ...LOW_HIGH,
    from: [-0.85, -0.85],
    to: [0.85, 0.62],
    dipFrom: 0.85,
    pulley: 0.3,
  },
  low_high_band: {
    ...LOW_HIGH,
    from: [-0.85, -0.85],
    to: [0.85, 0.62],
    dipFrom: 0.85,
    pulley: 0.12,
  },
  low_high_dumbbell: { ...LOW_HIGH, from: [-0.75, -1], to: [0.75, 0.75], dipFrom: 0.9, pulley: 0 },
  high_low_band: { ...HIGH_LOW, from: [-0.8, 0.72], to: [0.85, -0.82], dipTo: 0.6, pulley: 2 },
  high_low_rope: { ...HIGH_LOW, from: [-0.8, 0.72], to: [0.85, -0.82], dipTo: 0.6, pulley: 2 },
  high_low_ball: { ...HIGH_LOW, from: [-0.6, 0.95], to: [0.75, -1], dipTo: 0.95, pulley: 0 },
  low_high_ball: { ...LOW_HIGH, from: [-0.7, -1], to: [0.72, 0.8], dipFrom: 0.95, pulley: 0 },
  // Chop: knee nearest the tower up. Lift: knee farthest from it up.
  half_kneeling_down: {
    stance: 'half_right_up',
    from: [-0.8, 0.72],
    to: [0.95, -0.72],
    hips: 0,
    tuck: 0.24,
    pulley: 1.95,
  },
  half_kneeling_up: {
    stance: 'half_left_up',
    from: [-0.8, -0.78],
    to: [0.66, 0.74],
    hips: 0,
    tuck: 0.24,
    pulley: 0.2,
  },
  across_cable: { ...ACROSS, from: [-0.85, -0.13], to: [0.95, -0.13], pulley: 1.15 },
  across_band: { ...ACROSS, from: [-0.85, -0.13], to: [0.95, -0.13], pulley: 1.15 },
  across_kneeling: {
    stance: 'tall',
    from: [-0.65, -0.13],
    to: [0.8, -0.13],
    hips: 0,
    pulley: 0.86,
  },
};

export const chopMove =
  (move: ChopMove): CoreMove =>
  (ctx) => {
    const { depth, eq } = ctx;
    const chop = CHOPS[move];
    const yaw = lerp(chop.from[0], chop.to[0], depth);
    const rise = lerp(chop.from[1], chop.to[1], depth);
    const dip = lerp(chop.dipFrom ?? 0.12, chop.dipTo ?? 0.12, depth);
    const pose = stance(eq, chop.stance, { hips: yaw * chop.hips, chest: yaw * 0.72, dip });
    const free = move === 'low_high_dumbbell' || move.endsWith('_ball');
    const length = (free ? 0.455 : TOGETHER - 0.02) - (chop.tuck ?? 0) * Math.sin(depth * Math.PI);
    const at = meet(pose, yaw, rise, length);

    if (move === 'low_high_dumbbell') {
      eq.dumbbellL.visible = true;
      eq.dumbbellL.position.copy(at);
      eq.dumbbellL.quaternion.setFromUnitVectors(vec(-1, 0, 0), pose.torsoRight);
      holdAt(pose, at, 0.168, 'flat');
      return frame(ctx, pose, 0.45 + 0.5 * depth);
    }
    if (move.endsWith('_ball')) {
      eq.use('medicineBall').root.position.copy(at);
      holdAt(pose, at, 0.145, 'flat');
      return frame(ctx, pose, 0.45 + 0.5 * depth);
    }

    placeTower(eq, 'right', vec(-0.16, 0, 0.08), 0.15 + 0.5 * depth);
    if (move === 'high_low_rope') {
      holdAt(pose, at, 0.07);
      cableToRope(eq, chop.pulley, pose);
    } else {
      holdAt(pose, at);
      if (move.endsWith('band')) bandFromTower(eq, chop.pulley, at);
      else cableToBoth(eq, chop.pulley, at);
    }
    return frame(ctx, pose, 0.45 + 0.5 * depth);
  };

// ---------------------------------------------------------------------------
// Side bends, crunches and the figure eight
// ---------------------------------------------------------------------------

/** Bends the waist sideways: positive toward the figure's right, where the load hangs. */
function sideBend(ctx: ExerciseAnimContext, bend: number): RigPose {
  const pose = trunk(vec(bend * 0.03, 0.872, 0), vec(-bend * 0.24, 1, 0), {
    upper: vec(-bend * 0.62, 1, 0),
    neck: vec(-bend * 0.6, 1, 0.05),
  });
  each((side, s) => plant(pose, side, vec(s * 0.13, FLOOR, 0), vec(s * 0.1, 0, 1)));
  // The loaded arm hangs like a hook, the other hand rests on the hip.
  reach(pose, 'R', vec(-0.1, -1, 0.03));
  pose.handPostureR = 'grip';
  pose.elbowPoleR.set(-0.3, 0, -1);
  handTo(pose, 'L', vec(0.185, pose.pelvis.y + 0.06, 0.05), vec(1, 0.1, -0.35), 'neutral');
  return pose;
}

function sideBends(move: BendMove): CoreMove {
  return (ctx) => {
    const { depth, eq } = ctx;
    // The band is stretched by leaning away from it; the others pull the body down first.
    const bend = move === 'side_band' ? lerp(0.2, -0.95, depth) : lerp(-0.22, 1, depth);
    const pose = sideBend(ctx, bend);
    const forward = vec(0, 0, 1);
    if (move === 'side_dumbbell') {
      eq.dumbbellR.visible = true;
      syncDumbbellToGrip(pose, 'R', eq.dumbbellR, forward);
    } else if (move === 'side_kettlebell') {
      eq.kettlebell.visible = true;
      positionKettlebellAtHand(eq.kettlebell, pose.handR, vec(0, 1, 0), vec(1, 0, 0));
      alignHandToObjectAxis(pose, 'R', eq.kettlebell, forward);
    } else {
      applyThumbGrip(pose, undefined, forward);
      if (move === 'side_cable') {
        placeTower(eq, 'right', vec(-0.12, 0, 0), 0.45 - 0.35 * depth);
        cableToHand(eq, 0.22, pose.handR);
      } else {
        // The band runs from under the foot on the same side.
        positionBandBetween(eq.use('resistanceBand'), [
          pose.handR.clone(),
          vec(-0.2, 0.014, 0.05),
          vec(-0.06, 0.014, 0.05),
        ]);
      }
    }
    return frame(ctx, pose, move === 'side_band' ? 0.4 + 0.6 * depth : 0.95 - 0.5 * depth);
  };
}

/** Rounds the back over hips that stay where they are, hands pinned beside the head. */
const crunches =
  (move: 'crunch_rope' | 'crunch_band_kneeling'): CoreMove =>
  (ctx) => {
    const { depth, eq } = ctx;
    const kneeling = move === 'crunch_band_kneeling';
    const up = Math.PI / 2;
    const base = stance(eq, kneeling ? 'tall' : 'stand', { dip: 0.12 });
    const pose = trunk(base.pelvis, ahead(up - 0.05 - depth * 0.42), {
      upper: ahead(up - 0.05 - depth * 1.12),
      neck: ahead(up - 0.1 - depth * 1.35),
    });
    each((side) => {
      pose[`foot${side}`].copy(base[`foot${side}`]);
      pose[`kneePole${side}`].copy(base[`kneePole${side}`]);
      pose[`footForward${side}`] = base[`footForward${side}`];
    });
    const front = pose.torsoForward;
    each((side, s) => {
      const at = pose.head
        .clone()
        .addScaledVector(pose.torsoRight, -s * 0.15)
        .addScaledVector(front, 0.05);
      const elbow = front.clone().add(vec(s * 0.35, -0.55, 0));
      handTo(pose, side, at, elbow, 'grip');
    });
    if (kneeling) {
      // Kneels facing the anchor, one strand to each hand.
      placeTower(eq, 'front', vec(0, 0, -0.05), 0.3);
      bandFromTower(eq, 2.05, pose.handL, pose.handR);
    } else {
      // Faces away from the pulley, the rope running up behind the head.
      placeTower(eq, 'back', vec(0, 0, 0.12), 0.2 + 0.4 * depth);
      cableToRope(eq, 2.05, pose, 0.2);
    }
    return frame(ctx, pose, 0.4 + 0.6 * depth);
  };

/**
 * The left hand's half of the figure eight, starting as the right hand swings the bell in from
 * the front. It takes the bell behind the left leg, brings it round the outside to the front and
 * sends it back through the legs. The right hand does the same half a loop later.
 */
const EIGHT = new THREE.CatmullRomCurve3(
  [
    vec(0.42, 0.52, 0.2),
    vec(0.47, 0.4, -0.06),
    vec(0.15, 0.335, -0.13),
    vec(0.56, 0.4, 0.02),
    vec(0.33, 0.62, 0.38),
    vec(0.02, 0.4, 0.17),
    vec(-0.15, 0.335, -0.13),
    vec(0.14, 0.48, 0.34),
  ],
  true,
);

const figureEight: CoreMove = (ctx) => {
  const { cycle01: c, eq } = ctx;
  const at = (side: Side) => {
    const p = EIGHT.getPoint((c + (side === 'L' ? 0 : 0.5)) % 1);
    return side === 'L' ? p : p.setX(-p.x);
  };
  // Left hand carries the bell from behind the left leg to behind the right one.
  const holder: Side = c >= 0.25 && c < 0.75 ? 'L' : 'R';
  const sway = Math.sin((c - 0.25) * Math.PI * 2);
  const pose = trunk(vec(sway * 0.03, 0.53, -0.27), ahead(0.55), {
    upper: vec(sway * 0.1, Math.sin(0.42), Math.cos(0.42)),
    twist: sway * 0.22,
    neck: ahead(0.75),
    gaze: vec(0, -0.4, 1),
  });
  each((side, s) => {
    plant(pose, side, vec(s * 0.36, FLOOR, 0.02), vec(s * 0.75, 0.1, 0.8), vec(s * 0.4, 0, 1));
    handTo(pose, side, at(side), vec(s, 0.25, -0.45), side === holder ? 'grip' : 'neutral');
  });
  eq.kettlebell.visible = true;
  positionKettlebellAtHand(eq.kettlebell, pose[`hand${holder}`], vec(0, 1, 0), vec(1, 0, 0));
  alignHandToObjectAxis(pose, holder, eq.kettlebell, vec(0, 0, 1));
  const phase: Phase = c < 0.25 ? 3 : c < 0.5 ? 0 : c < 0.75 ? 1 : 2;
  return frame(ctx, pose, 0.6 + 0.3 * Math.abs(sway), phase);
};

export const bendMove = (move: BendMove): CoreMove =>
  move === 'figure_eight'
    ? figureEight
    : move === 'crunch_rope' || move === 'crunch_band_kneeling'
      ? crunches(move)
      : sideBends(move);

// ---------------------------------------------------------------------------
// Landmine
// ---------------------------------------------------------------------------

/** Pivot height, and distance from the pivot to the grip at the end of the sleeve. */
const PIVOT_Y = 0.08;
const BAR = 1.6;

/** Swings the bar so its end is at height `y`, `x` to the left, and returns where that is. */
export function barTo(eq: EquipmentSet, x: number, y: number, pivotZ: number, pivotX = 0) {
  const landmine = eq.use('landmine');
  landmine.root.rotation.y = Math.PI;
  landmine.root.position.set(pivotX, 0, pivotZ - 0.78);
  const [dx, dy] = [x - pivotX, y - PIVOT_Y];
  const tip = vec(x, y, pivotZ - Math.sqrt(BAR * BAR - dx * dx - dy * dy));
  positionLandmineTo(landmine, vec(-dx, y, pivotZ - 0.78 - tip.z));
  return tip;
}

export const landmineMove =
  (move: LandmineMove): CoreMove =>
  (ctx) => {
    const { cycle01, depth, eq } = ctx;
    if (move === 'lean' || move === 'single_arm') {
      const lean = move === 'lean';
      const pose = stance(eq, 'stand', { dip: 0.12 });
      // Lean: pressed up and out from beside the shoulder. Single arm: a long arm carried from
      // the middle to outside the shoulder while the trunk stays square.
      const tip = lean
        ? barTo(eq, lerp(-0.27, -0.4, depth), lerp(1.2, 1.4, depth), 1.29, -0.24)
        : barTo(eq, lerp(0, -0.42, depth), 1.22, 1.44);
      handTo(pose, 'R', tip, lean ? vec(-0.5, -0.9, -0.2) : vec(-0.6, -0.8, 0), 'grip');
      pose.handGripAxisR = tip
        .clone()
        .sub(vec(lean ? -0.24 : 0, PIVOT_Y, lean ? 1.29 : 1.44))
        .normalize();
      handTo(pose, 'L', vec(0.19, pose.pelvis.y + 0.07, 0.04), vec(1, 0.1, -0.35), 'neutral');
      return frame(ctx, pose, 0.55 + 0.4 * depth);
    }

    const { swing, phase } = sideToSide(cycle01);
    // The first arc goes to the figure's left.
    const kneeling = move === 'kneeling_arc';
    const low = swing * swing;
    const pose = stance(eq, kneeling ? 'half_left_up' : 'split', {
      chest: swing * 0.62,
      hips: kneeling ? 0 : swing * 0.2,
    });
    const tip = kneeling
      ? barTo(eq, swing * 0.38, lerp(1.3, 0.98, low), 1.25)
      : barTo(eq, swing * 0.44, lerp(1.5, 1.04, low), 1.18);
    holdAt(pose, tip, 0.045);
    // Elbows stay wide so the forearms clear the plate.
    each((side, s) => {
      pose[`elbowPole${side}`]
        .copy(pose.torsoRight)
        .multiplyScalar(-s)
        .add(vec(0, 0.15, 0));
    });
    return frame(ctx, pose, 0.55 + 0.4 * Math.abs(swing), phase);
  };
