import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { placeBlocks } from '@/reboot/workout/studio3d/animations/builders/lower/shared';
import {
  arm,
  arms,
  armsCrossed,
  benchSit,
  body,
  foot,
  hand,
  handOn,
  handsOnHips,
  leg,
  legWorld,
  longSit,
  mat,
  mix,
  ramp,
  sides,
  stand,
  TAU,
  v,
  wallFace,
  type BodyOptions,
  type Motion,
  type Vec3,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';
import {
  ball,
  BALL_TOP,
  ballOn,
  crossOver,
  feetFlat,
  onForearms,
  propBehind,
  proppedForearm,
  roller,
  ROLLER_TOP,
  sideLying,
} from '@/reboot/workout/studio3d/animations/builders/mobility/release';
import {
  lerp,
  MAT,
  palm,
  shapes,
  sign,
  type Shape,
} from '@/reboot/workout/studio3d/animations/builders/mobility/shapes';

/**
 * Pin-and-move work on a foam roller or a lacrosse ball: the body parks on one spot and a joint
 * moves the tissue under it, or it glides slowly over a short zone.
 */

type Trunk = Partial<BodyOptions>;

// ---------------------------------------------------------------------------
// Roller under the legs
// ---------------------------------------------------------------------------

/** Seated with one calf on the roller and the other ankle stacked on top; hips stay down. */
function stackedCalf(eq: EquipmentSet, along: number, toes: Vec3): RigPose {
  mat(eq);
  const p = body({ at: [0, 0.135, -0.36], lean: -0.42, hips: { lean: -0.15 }, neck: [0.2, 0, 0] });
  const line: Vec3 = [0.02, 0.17, 1];
  legWorld(p, 'L', line, line, toes);
  const { knee, ankle } = solveRig(p).L;
  crossOver(p, along + 0.12);
  roller(eq, 0, knee.lerp(ankle, along).z);
  propBehind(p, -0.72);
  return p;
}

/** Sitting on the left buttock with the left ankle over the right knee; `open` drops the knee. */
function figureFour(top: number, open: number): RigPose {
  const p = body({
    at: [0.02, top + 0.095, -0.12],
    lean: -0.52,
    side: 0.2,
    hips: { lean: -0.3, side: 0.16 },
    neck: [0.2, -0.12, 0],
  });
  foot(p, 'R', [-0.12, 0.026, 0.42], [-0.08, 0, 1], [-0.1, 1, 0.4]);
  const { knee } = solveRig(p).R;
  foot(
    p,
    'L',
    knee.clone().add(v(0.09, 0.1, 0.02)),
    [-0.7, 0.5, 0.5],
    [lerp(0.35, 1, open), lerp(1, 0.1, open), 0.3],
  );
  hand(p, 'L', [0.3, 0.034, -0.52], {
    elbow: [0.3, 0, -1],
    flat: [0, 1, 0],
    fingers: [0.4, 0, -1],
  });
  hand(p, 'R', [-0.2, 0.034, -0.4], {
    elbow: [0.3, 0, -1],
    flat: [0, 1, 0],
    fingers: [-0.4, 0, -1],
  });
  return p;
}

/** Face down, the left thigh out to the side over a lengthwise roller. */
function innerThigh(eq: EquipmentSet, u: number, bend: Vec3): RigPose {
  mat(eq);
  const p = body({ at: [-0.12 + u, 0.2, -0.12], lean: 1.42, neck: [-0.35, 0, 0], curve: -0.01 });
  legWorld(p, 'L', [1, 0.06, 0.12], bend, [bend[0], bend[1] - 0.1, bend[2]]);
  legWorld(p, 'R', [0.12, -0.16, -1], [0.06, -0.08, -1], [0, -0.3, -1]);
  roller(eq, 0.18 + u / 2, -0.1, true);
  onForearms(p, 0.55);
  return p;
}

/** Face down with the thighs on the roller; `turn` rolls the hips onto the left outer thigh. */
function frontThigh(eq: EquipmentSet, turn: number, curl: number, both: boolean): RigPose {
  mat(eq);
  const p = body({ at: [0, 0.262, 0.02], lean: 1.43, twist: turn, neck: [-0.4, 0, 0] });
  const straight: Vec3 = [0.03, -0.03, -1];
  const shin: Vec3 = [0.03, Math.sin(curl) - 0.03, -Math.cos(curl)];
  const toes: Vec3 = [0.03, Math.sin(curl) - 0.12, -Math.cos(curl)];
  legWorld(p, 'L', straight, shin, toes);
  if (both) legWorld(p, 'R', straight, shin, toes);
  else legWorld(p, 'R', [0.85, -0.42, 0.2], [0.1, -0.1, -1], [0.1, -0.5, -1]);
  roller(eq, 0, -0.18);
  onForearms(p, 0.62);
  return p;
}

const ROLL_LEGS: Record<string, Shape> = {
  calf_pump: ({ d, eq }) => stackedCalf(eq, 0.36, [0, lerp(0.55, 1, d), lerp(0.85, -0.2, d)]),
  // One big slow circle with the foot, then the same circle back.
  soleus_circle: ({ c, eq }) => {
    const a = (c < 0.5 ? ramp(c, 0.02, 0.48) : 1 - ramp(c, 0.52, 0.98)) * TAU;
    return stackedCalf(eq, 0.66, [0.42 * Math.sin(a), 1, 0.12 + 0.42 * Math.cos(a)]);
  },
  // Tall on the roller just below the sitting bones; the heel leaves the floor as the knee opens.
  sit_bone_extend: ({ d, eq }) => {
    mat(eq);
    const p = body({ at: [0, 0.285, -0.2], lean: 0.06, hips: { lean: 0.12 }, curve: 0.012 });
    const thigh: Vec3 = [0.03, lerp(-0.12, 0.04, d), 1];
    legWorld(p, 'L', thigh, [0.02, lerp(-0.38, 0.06, d), 1], [0, 1, lerp(0.2, -0.15, d)]);
    foot(p, 'R', [-0.16, MAT + 0.002, 0.3], [-0.1, 0, 1], [-0.25, 1, 0.3]);
    roller(eq, 0, -0.06);
    for (const s of sides) handOn(p, s, 'hips', [0.13, 0.02, -0.02], { elbow: [0.6, 0, -1] });
    return p;
  },
  adductor_glide: ({ d, eq }) =>
    innerThigh(eq, lerp(0.07, -0.06, d), [lerp(0.25, 0.6, d), -0.2, lerp(-1, -0.72, d)]),
  adductor_foot_lift: ({ d, eq }) => innerThigh(eq, 0, [0.22, lerp(-0.26, 0.75, d), -1]),
  both_heels_curl: ({ d, eq }) => frontThigh(eq, 0, 1.75 * d, true),
  outer_quad_bend: ({ d, eq }) => frontThigh(eq, -0.62, lerp(0.14, 1.35, d), false),
  // On hands and one knee, outer shin on the roller; only the ankle moves.
  shin_point: ({ d, eq }) => {
    mat(eq);
    const p = body({ at: [0, 0.5, -0.12], lean: 1.4, neck: [-0.2, 0, 0] });
    for (const s of sides) palm(p, s, sign(s) * 0.2, 0.32);
    legWorld(p, 'R', [0, -1, -0.2], [0, 0, -1], [0, -0.3, -1]);
    legWorld(p, 'L', [0.06, -0.62, 0.72], [-0.08, -0.05, -1], [-0.2, lerp(-1, -0.1, d), -0.9]);
    roller(eq, 0.24, 0.02);
    return p;
  },
};

// ---------------------------------------------------------------------------
// Roller at the side of the hip and ribs. Head toward +X, chest toward the camera.
// ---------------------------------------------------------------------------

/**
 * Left side over a lengthwise roller. `at` is how far down the leg the roller sits (0 at the hip
 * joint), `u` the glide, `face` turns the chest toward the mat and `bend` the lower knee.
 */
function sideRoll(eq: EquipmentSet, at: number, u: number, face: number, bend = 0): RigPose {
  mat(eq, 0, 0, Math.PI / 2);
  const p = sideLying(lerp(0.275, 0.262, Math.min(1, at * 4)), 0.05 + u, 0.31, face, [0, -0.3, 0]);
  const low: Vec3 = [-1, -0.03, 0.05];
  const shin: Vec3 = [-Math.cos(bend), 0.02, 0.05 - Math.sin(bend)];
  legWorld(p, 'L', low, shin, [shin[0] * 0.2 - 0.1, -0.05, bend > 0.8 ? -0.6 : 1]);
  // The top foot is stepped over in front and carries part of the weight.
  foot(p, 'R', [p.pelvis.x - 0.2, MAT + 0.002, 0.36], [0.15, 0, 1], [0.1, 1, 0.45]);
  roller(eq, 0.05 - at + u / 2, 0, true);
  proppedForearm(p);
  hand(p, 'R', [p.ribcage.x - 0.08, 0.055, 0.2], { elbow: [0.6, -0.4, 0] });
  return p;
}

const ROLL_SIDE: Record<string, Shape> = {
  // Roller under the ribs below the armpit, top arm long, chest rocking open and closed.
  rib_rock: ({ d, eq }) => {
    mat(eq, 0, 0, Math.PI / 2);
    const p = sideLying(0.17, -0.2, 0.36, lerp(-0.22, 0.3, d), [0, 0.05, 0]);
    legWorld(p, 'L', [-0.8, 0.02, 0.6], [-0.7, 0.02, -0.7], [-0.7, 0, 0.5]);
    legWorld(p, 'R', [0.7, -0.08, 0.72], [0.7, -0.12, -0.7], [0.7, 0, 0.5]);
    roller(eq, 0.07, 0, true);
    arm(p, 'R', [-0.05, 1, 0.16], [-0.3, 1, 0.1]);
    hand(p, 'L', [0.36, 0.05, 0.3], { elbow: [0.4, 0, -1] });
    p.elbowPoleL = v(0.6, -1, 0);
    return p;
  },
  hip_pocket_glide: ({ d, eq }) => sideRoll(eq, 0.03, lerp(-0.06, 0.06, d), 0.3),
  hip_pocket_bend: ({ d, eq }) => sideRoll(eq, 0.01, 0, 0.55, 1.45 * d),
  hip_pocket_rest: ({ b, eq }) => {
    const p = sideRoll(eq, 0.01, 0, 0.5 + 0.02 * b);
    // Head heavy on the front hand.
    p.shoulderLiftL = 0.02;
    return p;
  },
  outer_thigh_shear: ({ d, eq }) => {
    const p = sideRoll(eq, 0.24, lerp(-0.08, 0.08, d), 0.26);
    p.handL.y += 0.014;
    p.handL.z += 0.09;
    return p;
  },
  // Rolled slightly back onto the upper buttock, free hand on the hip, very short strokes.
  upper_glute: ({ d, eq }) => {
    const p = sideRoll(eq, -0.03, lerp(-0.03, 0.03, d), -0.34);
    handOn(p, 'R', 'hips', [0.17, 0.05, 0.03], { elbow: [1, 0.2, -0.1] });
    return p;
  },
};

// ---------------------------------------------------------------------------
// Upper back over a crosswise roller. Head toward -Z.
// ---------------------------------------------------------------------------

type Fulcrum = {
  /** 0 curled up a little, 1 draped back over the roller. */
  drape: number;
  /** Trunk angle above the floor when curled up and when draped. */
  from?: number;
  to?: number;
  /** Roller toward the head. */
  high?: number;
  /** Trunk slide along the roller. */
  slide?: number;
  legs?: 'hook' | 'long' | 'tucked';
  neck?: Vec3;
};
function overRoller(eq: EquipmentSet, o: Fulcrum): RigPose {
  const { drape, from = 0.62, to = 0.28, high = 0, slide = 0, legs = 'hook' } = o;
  mat(eq);
  const p = body({
    at: [0, 0.13, 0.26 + slide],
    lean: -Math.PI / 2 + lerp(from, to, drape),
    hips: { lean: -Math.PI / 2 + 0.25 },
    curve: lerp(0, 0.08, drape),
    neck: o.neck ?? [lerp(0.25, -0.1, drape), 0, 0],
  });
  if (legs === 'long') {
    for (const s of sides) legWorld(p, s, [0.12, -0.05, 1], [0.12, -0.05, 1], [0.4, 1, 0.2]);
  } else feetFlat(p, legs === 'tucked' ? 0.55 : 0.68, legs === 'tucked' ? 0.2 : 0.13);
  roller(eq, 0, -0.06 - high);
  return p;
}
/** Head resting in the hands; `wide` spreads the elbows. */
function cradle(p: RigPose, wide: number) {
  for (const s of sides) {
    handOn(p, s, 'chest', [lerp(0.07, 0.13, wide), 0.2, -0.05], {
      elbow: [lerp(0.3, 1.2, wide), 0.35, lerp(1, 0.15, wide)],
    });
  }
}

const ROLL_BACK: Record<string, Shape> = {
  // Small and slow, elbows framing the face.
  micro_arc: ({ d, eq }) => {
    const p = overRoller(eq, { drape: d, from: 0.5, to: 0.36 });
    cradle(p, 0);
    return p;
  },
  // Fingertips at the temples, ribs held down.
  temples: ({ d, eq }) => {
    const p = overRoller(eq, { drape: d, from: 0.6, to: 0.33 });
    for (const s of sides) handOn(p, s, 'chest', [0.16, 0.21, 0.04], { elbow: [1, 0.1, 0.35] });
    return p;
  },
  // The trunk stays draped while straight arms travel from the ceiling to overhead.
  arm_sweep: ({ d, eq }) => {
    const p = overRoller(eq, { drape: 0.75, neck: [0.1, 0, 0] });
    const a = lerp(0, 1.38, d);
    arms(p, [0.1, Math.sin(a), Math.cos(a)]);
    for (const s of sides) p[`handPosture${s}`] = 'flat';
    return p;
  },
  // Long hold, legs stretched out, elbows framing the face.
  long_rest: ({ b, eq }) => {
    const p = overRoller(eq, { drape: 0.75 + 0.1 * b, legs: 'long' });
    cradle(p, 0.15);
    return p;
  },
  // Bench-press set-up: feet tucked back, big arch.
  bench_arch: ({ d, eq }) => {
    const p = overRoller(eq, { drape: d, from: 0.66, to: 0.22, legs: 'tucked' });
    cradle(p, 0.35);
    return p;
  },
  butterfly: ({ d, eq }) => {
    const p = overRoller(eq, { drape: d });
    cradle(p, 1);
    return p;
  },
  // Arc, slide one segment, come back.
  segment_glide: ({ d, c, eq }) => {
    const slide = 0.07 * (ramp(c, 0.2, 0.48) - ramp(c, 0.66, 0.96));
    const p = overRoller(eq, { drape: 0.35 + 0.5 * d, slide });
    cradle(p, 0.7);
    return p;
  },
  // Roller between the upper shoulder blades, one arm set like a serve toss.
  serve_arch: ({ d, eq }) => {
    const p = overRoller(eq, { drape: d, from: 0.7, to: 0.34, high: 0.07, neck: [0.2, 0, 0] });
    cradle(p, 1);
    return p;
  },
  butterfly_hold: ({ b, eq }) => {
    const p = overRoller(eq, { drape: 0.8 + 0.12 * b, legs: 'tucked' });
    cradle(p, 1);
    return p;
  },
  // Arms folded, slow glide that opens at the far end.
  slow_wave: ({ d, eq }) => {
    const p = overRoller(eq, { drape: 0.2 + 0.7 * d, slide: lerp(-0.05, 0.06, d) });
    armsCrossed(p);
    return p;
  },
};

// ---------------------------------------------------------------------------
// Lacrosse ball under the hips and legs
// ---------------------------------------------------------------------------

const BALL_HIP: Record<string, Shape> = {
  // On the side, ball above the hip bone, lower knee drawing up and out again.
  side_glute: ({ d, eq }) => {
    mat(eq, 0, 0, Math.PI / 2);
    const p = sideLying(0.205, 0.05, 0.5, 0, [0, -0.32, 0]);
    legWorld(
      p,
      'L',
      [lerp(-1, -0.55, d), -0.06, lerp(0.05, 0.85, d)],
      [lerp(-1, -0.9, d), -0.06, lerp(0.05, -0.45, d)],
      [-0.2, -0.05, 1],
    );
    foot(p, 'R', [-0.32, MAT + 0.002, -0.2], [0.3, 0, 1], [0.1, 1, 0.3]);
    ball(eq, 0.075, MAT, 0);
    proppedForearm(p);
    handOn(p, 'R', 'hips', [0.17, 0.05, 0.03], { elbow: [1, 0.2, -0.1] });
    return p;
  },
  figure_four_sweep: ({ d, eq }) => {
    mat(eq);
    const p = figureFour(BALL_TOP - 0.01, d);
    ball(eq, 0.11, MAT, -0.15);
    return p;
  },
  // Feet wide, left knee tipping in and opening again.
  knee_tip_in: ({ d, eq }) => {
    mat(eq);
    const p = body({
      at: [0.01, BALL_TOP + 0.085, -0.2],
      lean: -0.4,
      side: 0.08,
      hips: { lean: -0.2, side: 0.08 },
      neck: [0.2, 0, 0],
    });
    foot(p, 'R', [-0.24, MAT + 0.002, 0.3], [-0.2, 0, 1], [-0.25, 1, 0.4]);
    foot(p, 'L', [0.27, MAT + 0.002, 0.3], [0.2, 0, 1], [lerp(0.3, -0.75, d), 1, 0.4]);
    ball(eq, 0.12, MAT, -0.21);
    propBehind(p, -0.56);
    return p;
  },
  // Prone and turned onto the front pocket of the left hip, heel drawing up.
  front_pocket_bend: ({ d, eq }) => {
    mat(eq);
    const p = body({ at: [0, 0.2, -0.1], lean: 1.4, twist: -0.42, neck: [-0.4, 0, 0] });
    const a = 1.5 * d;
    const shin: Vec3 = [0.04, Math.sin(a) - 0.05, -Math.cos(a)];
    legWorld(p, 'L', [0.06, -0.16, -1], shin, [shin[0], shin[1] - 0.15, shin[2]]);
    legWorld(p, 'R', [1, -0.32, 0.1], [0.05, -0.03, -1], [0, -0.4, -1]);
    const { hip, knee } = solveRig(p).L;
    const on = hip.lerp(knee, 0.08);
    ball(eq, on.x + 0.02, MAT, on.z + 0.05);
    onForearms(p, 0.55);
    return p;
  },
};

const BALL_SEAT: Record<string, Shape> = {
  // Left ankle over the long right leg, ball pressed into the inner shin, foot turning out and up.
  inner_shin: ({ d, eq }) => {
    mat(eq);
    const p = longSit(0.12, 0.05, { curve: -0.03, neck: [0.4, 0, 0] });
    const rest = solveRig(p).R;
    const ankle = rest.knee
      .clone()
      .lerp(rest.hip, 0.12)
      .add(v(0.03, 0.12, 0));
    foot(
      p,
      'L',
      ankle.clone().add(v(-0.055, 0, 0.0)),
      [-0.3, lerp(0.05, 0.75, d), 1],
      [1, 0.12, 0],
    );
    const { knee, ankle: end } = solveRig(p).L;
    const on = knee
      .clone()
      .lerp(end, 0.62)
      .add(v(0, 0.075, 0.005));
    ball(eq, on.x, on.y - 0.033, on.z);
    hand(p, 'L', on.clone().add(v(0.02, 0.05, -0.02)), {
      elbow: [1, 0, -0.4],
      flat: [0, 1, 0],
      fingers: [-1, 0, 0.5],
    });
    hand(
      p,
      'R',
      knee
        .clone()
        .lerp(end, 0.86)
        .add(v(-0.02, 0.07, -0.03)),
      { elbow: [0.8, 0, -0.5] },
    );
    return p;
  },
  // Both hands press the ball into the outer thigh above the knee while the knee opens.
  outer_quad_tack: ({ d, eq }) => {
    const p = benchSit(eq, 0.34, -0.02, { at: [0, 0.565, 0.02], neck: [0.3, 0, 0] });
    const a = lerp(-1.45, -0.15, d);
    leg(
      p,
      'L',
      [0.06, 0.03, 1],
      [0.03, Math.sin(a), Math.cos(a)],
      [0, Math.cos(a) + 0.1, -Math.sin(a) + 0.2],
    );
    const { hip, knee } = solveRig(p).L;
    const on = hip.lerp(knee, 0.78).add(v(0.055, 0.075, 0));
    ball(eq, on.x, on.y - 0.033, on.z);
    hand(p, 'L', on.clone().add(v(0.045, 0.03, -0.02)), { elbow: [1, 0.1, -0.5] });
    hand(p, 'R', on.clone().add(v(-0.02, 0.055, 0)), { elbow: [0.7, -0.2, -0.5] });
    return p;
  },
};

// ---------------------------------------------------------------------------
// Lacrosse ball under the foot
// ---------------------------------------------------------------------------

/**
 * The left sole on a ball. `under` runs from 0 at the heel to 1 at the ball of the foot and `tilt`
 * lifts the toes.
 */
function soleOnBall(
  p: RigPose,
  eq: EquipmentSet,
  x: number,
  z: number,
  under: number,
  tilt = 0,
  out = 0.04,
) {
  ball(eq, x, 0.002, z);
  const pitch = lerp(-0.22, 0.2, under) + tilt;
  foot(
    p,
    'L',
    [x, 0.066 + 0.01 * under, z - lerp(-0.02, 0.12, under)],
    [out, pitch, 1],
    [0.05 + out, 0.2, 1],
  );
}
function ballStand(o: Trunk = {}, back = -0.08): RigPose {
  const p = body({ at: [-0.05, 0.876, 0.02], lean: 0.03, neck: [0.4, 0, 0], ...o });
  foot(p, 'R', [-0.13, 0.002, back], [-0.05, 0, 1], [-0.05, 0, 1]);
  return p;
}
function ballSit(eq: EquipmentSet, lean = 0.12): RigPose {
  const p = benchSit(eq, lean, 0, { neck: [0.35, 0, 0] });
  for (const s of sides) handOn(p, s, 'hips', [0.03, 0.1, 0.32], { elbow: [0.7, -0.4, -0.4] });
  return p;
}

const BALL_FOOT: Record<string, Shape> = {
  // Heel on the floor in front of the ball's edge, toes lifting high.
  toe_lift: ({ d, eq }) => {
    const p = ballStand();
    handsOnHips(p);
    soleOnBall(p, eq, 0.12, 0.2, 0.55, 0.42 * d - 0.05);
    return p;
  },
  seated_toe_lift: ({ d, eq }) => {
    const p = ballSit(eq);
    soleOnBall(p, eq, 0.13, 0.46, 0.55, 0.42 * d - 0.05);
    return p;
  },
  heel_sink: ({ b, eq }) => {
    const p = ballStand({}, -0.14);
    handsOnHips(p);
    soleOnBall(p, eq, 0.12, 0.16, 0.06, -0.12 - 0.02 * b);
    return p;
  },
  // Working at a counter while the foot rolls underneath.
  desk_roll: ({ d, eq }) => {
    placeBlocks(eq, [{ x: 0, z: 0.72, top: 0.98, width: 1.15, depth: 0.5 }]);
    const p = ballStand({ lean: 0.08 });
    for (const s of sides) {
      hand(p, s, [sign(s) * 0.17, 0.992, 0.53], {
        elbow: [0.4, -1, -0.4],
        flat: [0, 1, 0],
        fingers: [0, 0, 1],
      });
    }
    soleOnBall(p, eq, 0.12, 0.16, d);
    return p;
  },
  seated_roll: ({ d, eq }) => {
    const p = ballSit(eq, 0.2);
    soleOnBall(p, eq, 0.13, 0.44, d);
    return p;
  },
  stand_roll: ({ d, eq }) => {
    const p = ballStand();
    handsOnHips(p);
    soleOnBall(p, eq, 0.12, 0.16, d);
    return p;
  },
  // Foot turned out so the inner arch takes the ball.
  inner_arch: ({ d, eq }) => {
    const p = ballStand({ side: -0.03 });
    arms(p, [0.24, -1, 0.02], [0.2, -1, 0.14]);
    soleOnBall(p, eq, 0.14, 0.18, lerp(0.2, 0.85, d), 0, 0.62);
    return p;
  },
  // Long split stance, weight eased forward onto the ball.
  lean_melt: ({ b, eq }) => {
    const p = body({ at: [0, 0.83, 0.04 + 0.01 * b], lean: 0.16, neck: [0.35, 0, 0] });
    foot(p, 'R', [-0.12, 0.002, -0.22], [-0.05, 0, 1], [-0.05, 0.1, 1]);
    soleOnBall(p, eq, 0.12, 0.3, 0.42, -0.02);
    for (const s of sides) handOn(p, s, 'hips', [0.06, -0.04, 0.2], { elbow: [0.8, 0, -0.5] });
    return p;
  },
  // Ready position: knees soft, hands up in front, quick passes.
  ready_roll: ({ d, eq }) => {
    const p = ballStand({ at: [-0.06, 0.8, -0.04], lean: 0.36, neck: [-0.25, 0, 0] });
    for (const s of sides) handOn(p, s, 'chest', [0.03, -0.2, 0.3], { elbow: [0.9, -0.7, -0.2] });
    soleOnBall(p, eq, 0.13, 0.16, d);
    return p;
  },
};

// ---------------------------------------------------------------------------
// Lacrosse ball between the shoulder and a wall
// ---------------------------------------------------------------------------

/** Back to the wall with the feet ahead of it and the ball behind the left shoulder. */
function backToWall(eq: EquipmentSet, at: Vec3, o: Trunk = {}, sink = 0): RigPose {
  const p = stand({ at: [0, 0.8 - sink, 0], lean: -0.12, hips: { lean: 0 }, ...o });
  for (const s of sides) foot(p, s, [sign(s) * 0.13, 0.002, 0.24], [0, 0, 1], [0, 0.2, 1]);
  const on = ballOn(eq, p, 'L', at);
  wallFace(eq, 'behind', on.z - 0.033);
  arm(p, 'R', [0.14, -1, 0.1], [0.06, -1, 0.2]);
  return p;
}
const REAR_CUFF: Vec3 = [0.15, -0.07, -0.13];
const straightUp = (a: number, across: number): Vec3 => [across, Math.sin(a), Math.cos(a)];

const BALL_WALL: Record<string, Shape> = {
  levator_reach: ({ d, eq }) => {
    const p = backToWall(eq, [0.07, 0.0, -0.13], { neck: [0.12, 0, 0] });
    arm(p, 'L', straightUp(lerp(-1.4, 1.4, d), 0.16));
    return p;
  },
  // Same-side arm hugs across; small knee bends move the ball along the blade.
  hug_dip: ({ d, c, eq }) => {
    const dip = 0.05 * (0.5 - 0.5 * Math.cos(c * TAU * 3));
    const p = backToWall(eq, [0.06, -0.1, -0.13], { twist: -0.05 }, dip);
    arm(
      p,
      'L',
      mix([-0.1, -0.5, 1], [-0.72, -0.05, 0.75], d),
      mix([-0.3, -0.4, 1], [-1, 0.1, 0.35], d),
    );
    const { elbow } = solveRig(p).L;
    hand(p, 'R', elbow.clone().add(v(0.03, -0.03, 0.08)), { elbow: [0.4, -1, 0.2] });
    return p;
  },
  // Upper arm level in front, forearm turning from hanging to upright.
  teres_rotate: ({ d, eq }) => {
    const p = backToWall(eq, [0.19, -0.13, -0.11], { yaw: 0 });
    const a = lerp(-1.1, 1.25, d);
    arm(p, 'L', [0.45, 0, 1], [-Math.cos(a) * 0.8, Math.sin(a), Math.cos(a) * 0.45]);
    return p;
  },
  // Out from the wall and across the chest.
  cross_floss: ({ d, eq }) => {
    const p = backToWall(eq, REAR_CUFF);
    arm(
      p,
      'L',
      mix([0.45, -0.75, 0.7], [-0.85, 0.12, 0.8], d),
      mix([0.3, -0.7, 0.8], [-1, 0.2, 0.5], d),
    );
    return p;
  },
  // Thumb-up arm rising diagonally between front and side.
  scaption: ({ d, eq }) => {
    const p = backToWall(eq, [0.185, -0.03, -0.12]);
    const a = lerp(-1.35, 0.95, d);
    arm(p, 'L', [0.62 * Math.cos(a), Math.sin(a), 0.78 * Math.cos(a)]);
    return p;
  },
  // The pinned arm hangs dead while the head tips away.
  neck_tilt: ({ d, eq }) => {
    const p = backToWall(eq, [0.1, 0.02, -0.12], { neck: [0.05, -0.62 * d, 0] });
    p.shoulderLiftL = -0.02;
    arm(p, 'L', [0.12, -1, 0.06], [0.05, -1, 0.12]);
    return p;
  },
  // Facing a wall edge so the arm is free beside it, sweeping back and up into a high Y.
  pec_minor_corner: ({ d, eq }) => {
    const p = stand({ at: [0, 0.875, 0], lean: 0.06 });
    const on = ballOn(eq, p, 'L', [0.12, -0.08, 0.135]);
    wallFace(eq, 'front', on.z + 0.033).position.x = on.x + 0.05 - 0.77;
    const a = lerp(-1.3, 0.85, d);
    arm(p, 'L', [Math.cos(a), Math.sin(a), lerp(-0.1, -0.35, Math.sin(Math.PI * d))]);
    hand(p, 'R', [-0.24, 1.18, on.z + 0.033 - 0.034], {
      elbow: [0.7, -1, 0],
      flat: [0, 0, -1],
      fingers: [0, 1, 0],
    });
    return p;
  },
  // Across the chest first, then overhead, one long sweep.
  cuff_sweep: ({ c, eq }) => {
    const p = backToWall(eq, REAR_CUFF);
    const over = ramp(c, 0.04, 0.26) - ramp(c, 0.78, 0.98);
    const up = ramp(c, 0.2, 0.5) - ramp(c, 0.62, 0.86);
    const rest: Vec3 = [0.18, -1, 0.2];
    const line = mix(mix(rest, [-0.55, -0.1, 0.9], over), [0.02, 1, 0.22], up);
    arm(p, 'L', line, mix(line, [-0.9, 0.1, 0.5], 0.35 * over * (1 - up)));
    handOn(p, 'R', 'hips', [0.17, 0.07, 0.03], { elbow: [0.9, 0.05, -0.45] });
    return p;
  },
  // Side of the armpit on the wall, arm sweeping to a full reach.
  armpit_floss: ({ d, eq }) => {
    const p = stand({ at: [0, 0.876, 0], side: 0.06, hips: { side: 0 } });
    const on = ballOn(eq, p, 'L', [0.2, -0.17, -0.04]);
    wallFace(eq, 'left', on.x + 0.033);
    arm(p, 'L', straightUp(lerp(-0.9, 1.62, d), -0.14));
    handOn(p, 'R', 'hips', [0.17, 0.07, 0.03], { elbow: [0.9, 0.05, -0.45] });
    return p;
  },
  cuff_hold: ({ b, eq }) => {
    const p = backToWall(eq, REAR_CUFF);
    arm(p, 'L', straightUp(0.95 + 0.03 * b, 0.05), [-0.5, 0.9, 0.35]);
    handOn(p, 'R', 'chest', [0.05, -0.26, 0.13], { elbow: [1, -0.3, 0] });
    return p;
  },
  // Level arm opening out and closing across at chest height.
  level_arc: ({ d, eq }) => {
    const p = backToWall(eq, [0.18, -0.05, -0.12]);
    const a = lerp(-0.75, 0.85, d);
    const line: Vec3 = [-Math.sin(a), 0.05 + 0.28 * d, Math.cos(a)];
    arm(p, 'L', line);
    p.handPostureL = 'flat';
    return p;
  },
};

export const TISSUES = {
  roll_leg_shape: shapes(ROLL_LEGS),
  roll_side_shape: shapes(ROLL_SIDE, false),
  roll_back_shape: shapes(ROLL_BACK),
  roll_glute_shape: shapes({
    figure_four_sweep: ({ d, eq }) => {
      roller(eq, 0, -0.12);
      return figureFour(ROLLER_TOP, d);
    },
  }),
  ball_hip_shape: shapes(BALL_HIP, false),
  ball_seat_shape: shapes(BALL_SEAT, false),
  ball_foot_shape: shapes(BALL_FOOT, false),
  ball_wall_shape: shapes(BALL_WALL, false),
} satisfies Record<string, Motion>;
