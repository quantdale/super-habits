import * as THREE from 'three';
import { keyframes, positionBandBetween } from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { mountHeldEquipment } from '@/reboot/workout/studio3d/animations/builders/common';
import { applyLoad } from '@/reboot/workout/studio3d/animations/builders/lower/loads';
import {
  arm,
  arms,
  armsCrossed,
  benchSit,
  body,
  foot,
  hand,
  handOn,
  mat,
  mix,
  out,
  prayer,
  quarter,
  ramp,
  sides,
  stand,
  TAU,
  v,
  wallFace,
  type BodyOptions,
  type Motion,
  type Phase,
  type Vec3,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';
import { bow } from '@/reboot/workout/studio3d/animations/builders/mobility/jointShapes';
import { hookFeet, lie } from '@/reboot/workout/studio3d/animations/builders/mobility/supine';
import {
  block,
  lerp,
  MAT,
  palmOnLeg,
  shapes,
  sign,
  type Shape,
} from '@/reboot/workout/studio3d/animations/builders/mobility/shapes';

/** Low side shifts, deep squats, loaded steps and dowel work. */

type Trunk = Partial<BodyOptions>;

// ---------------------------------------------------------------------------
// Side to side between wide feet
// ---------------------------------------------------------------------------

type Depth = {
  /** Hip height in the middle and over the bent leg. */
  middle?: number;
  low?: number;
  /** Half the distance between the feet. */
  wide?: number;
  /** How far the toes of the straight leg turn up. */
  toes?: number;
  lean?: number;
};
/** Hips over the left leg at `d` 1, over the middle at 0. */
function cossack(d: number, o: Depth = {}, trunk: Trunk = {}): RigPose {
  const { middle = 0.43, low = 0.31, wide = 0.53, toes = 1, lean = 0.5 } = o;
  const y = lerp(middle, low, d);
  const tilt = lean * THREE.MathUtils.clamp((0.86 - y) / 0.45, 0, 1);
  const p = body({
    at: [0.29 * d, y, -0.22 * THREE.MathUtils.clamp((0.86 - y) / 0.4, 0, 1)],
    lean: tilt,
    hips: { lean: tilt * 0.7 },
    neck: [-0.55 * tilt, 0, 0],
    ...trunk,
  });
  foot(p, 'L', [wide, 0.002, 0], [0.45, 0, 1], [0.75, 0.2, 1]);
  // The straight leg turns up on its heel.
  const up = toes * d;
  foot(p, 'R', [-wide, 0.002 + 0.012 * up, 0], [-0.45, 1.5 * up, 1 - 0.45 * up], [-0.6, 0.5, 1]);
  return p;
}
const fists = (p: RigPose, at: Vec3) => {
  for (const s of sides) handOn(p, s, 'chest', at, { elbow: [0.7, -1, 0] });
};
const frontBand = (p: RigPose, eq: EquipmentSet) => {
  const anchor = v(0, 0.05, 1.35);
  positionBandBetween(eq.use('resistanceBand'), [
    p.handL.clone(),
    anchor,
    anchor.clone().add(v(-0.02, 0, 0)),
    p.handR.clone(),
  ]);
};

const COSSACK: Record<string, Shape> = {
  prayer: ({ d }) => {
    const p = cossack(d, { lean: 0.4 });
    prayer(p);
    return p;
  },
  // Fingertips travel along the floor with the hips.
  fingertips: ({ d }) => {
    const p = cossack(d, { middle: 0.4, lean: 1.0 });
    for (const s of sides) {
      hand(p, s, [p.pelvis.x + sign(s) * 0.17, 0.05, 0.36], { elbow: [0.6, 0.1, -0.5] });
    }
    return p;
  },
  // Standing tall between two medium-deep shifts, palms on the thighs.
  tool_belt: ({ d }) => {
    const p = cossack(d, { middle: 0.76, low: 0.5, wide: 0.42, toes: 0, lean: 0.75 });
    for (const s of sides) palmOnLeg(p, s, s, 'thigh', 0.72);
    return p;
  },
  // Each hand drives its knee out over the toes.
  knees_out: ({ d }) => {
    const p = cossack(d, { middle: 0.42, low: 0.34, wide: 0.5, toes: 0.35, lean: 0.6 });
    for (const s of sides) palmOnLeg(p, s, s, 'thigh', 0.9, { elbow: [1, 0.4, -0.2] });
    return p;
  },
  // Hands up as on two holds, the free heel dug in.
  high_holds: ({ d }) => {
    const p = cossack(d, { middle: 0.55, low: 0.32, wide: 0.55, lean: 0.35 });
    for (const s of sides) handOn(p, s, 'chest', [0.33, 0.24, 0.24], { elbow: [0.6, -1, -0.1] });
    return p;
  },
  guard: ({ d }) => {
    const p = cossack(d, { middle: 0.36, low: 0.29, wide: 0.56, lean: 0.35 });
    fists(p, [0.09, 0.12, 0.24]);
    return p;
  },
  // Hands together low in front as on a racket.
  court_ready: ({ d }) => {
    const p = cossack(d, { middle: 0.45, lean: 0.65 });
    handOn(p, 'L', 'chest', [0.03 - 0.03 * d, -0.21 + 0.01 * d, 0.36 + 0.02 * d], {
      elbow: [0.7, -0.8, -0.2],
    });
    handOn(p, 'R', 'chest', [0.03 + 0.03 * d, -0.21 - 0.01 * d, 0.36 - 0.02 * d], {
      elbow: [0.7, -0.8, -0.2],
    });
    return p;
  },
  // Fingertips meeting, forearms level like a rail in front of the chest.
  stacked_forearms: ({ d }) => {
    const p = cossack(d, { middle: 0.36, lean: 0.45 });
    for (const s of sides) handOn(p, s, 'chest', [0.02, 0, 0.3], { elbow: [1, 0.05, 0.3] });
    return p;
  },
  long_reach: ({ d }) => {
    const p = cossack(d, { wide: 0.56, lean: 0.4 });
    fists(p, [0.12, 0.02, 0.52]);
    return p;
  },
  goblet: ({ d }) => cossack(d, { middle: 0.46, low: 0.35, lean: 0.24 }),
  ball_reach: ({ d }) => {
    const p = cossack(d, { middle: 0.46, lean: 0.42 });
    for (const s of sides) handOn(p, s, 'chest', [0.15, 0.06, 0.42], { elbow: [1, -0.3, 0] });
    return p;
  },
  band_row: ({ d }) => {
    const p = cossack(d, { middle: 0.5, lean: 0.5 });
    fists(p, [0.15, -0.14, 0.24]);
    return p;
  },
  band_counter: ({ d }) => {
    const p = cossack(d, { middle: 0.4, lean: 0.22 });
    fists(p, [0.08, 0, 0.5]);
    return p;
  },
  // Inner arm round the bent shin to meet the other hand behind the back.
  half_bound: ({ b }) => {
    const p = cossack(1, { lean: 0.85 }, { twist: -0.55 - 0.03 * b, side: 0.12 });
    const back = p.pelvis.clone().add(v(0.14, 0.13, -0.2));
    hand(p, 'L', back, { elbow: [0.5, -0.8, 0.6] });
    handOn(p, 'R', 'hips', [-0.02, 0.16, -0.15], { elbow: [1, 0, -0.7] });
    return p;
  },
  crossed_hold: ({ b }) => {
    const p = cossack(1, { lean: 0.42 + 0.02 * b });
    armsCrossed(p);
    return p;
  },
  fists_hold: ({ b }) => {
    const p = cossack(1, { low: 0.3, lean: 0.36 - 0.02 * b });
    fists(p, [0.05, -0.02, 0.34]);
    return p;
  },
};

const COSSACK_LOADS = {
  goblet: (p: RigPose, eq: EquipmentSet) => applyLoad(eq, p, 'goblet_kettlebell'),
  ball_reach: (p: RigPose, eq: EquipmentSet) => mountHeldEquipment(eq, p, 'medicine_ball'),
  band_row: frontBand,
  band_counter: frontBand,
};

// ---------------------------------------------------------------------------
// Loaded steps
// ---------------------------------------------------------------------------

/** Opens the hips and steps back to the left, dumbbells either side of the front shin. */
const openStep: Motion = (ctx) => {
  const { cycle01: c, eq } = ctx;
  const go = ramp(c, 0, 0.34) - ramp(c, 0.68, 0.96);
  const sink = ramp(c, 0.12, 0.42) - ramp(c, 0.62, 0.9);
  const p = body({
    at: mix([0, 0.876, 0], [0.3, 0.57, -0.22], Math.max(go * 0.5 + sink * 0.5, 0)),
    yaw: 1.75 * go,
    lean: 0.75 * sink,
    neck: [-0.35 * sink, 0, 0],
  });
  const toe = mix([0.08, 0, 1], [1, 0, -0.35], go);
  const [x, y, z] = mix([0.1, 0.002, 0], [0.58, 0.002, -0.42], go);
  foot(p, 'L', [x, y + 0.08 * Math.sin(Math.PI * go), z], toe, toe);
  foot(p, 'R', [-0.1, 0.002, 0], [0.75 * go - 0.08, 0, 1], [0.8 * go - 0.08, 0, 1]);
  const { knee } = solveRig(p).L;
  for (const s of sides) {
    arm(p, s, [0.2, -1, 0.02 + 0.45 * go]);
    const beside = knee
      .clone()
      .add(
        v(...toe)
          .normalize()
          .multiplyScalar(-0.02),
      )
      .add(
        v(toe[2], 0, -toe[0])
          .normalize()
          .multiplyScalar(sign(s) * 0.2),
      )
      .add(v(0, -0.12, 0));
    p[`hand${s}`].lerp(beside, sink);
    const wide = Math.sin(Math.PI * sink) * 0.13;
    p[`hand${s}`].add(
      v(toe[2], 0, -toe[0])
        .normalize()
        .multiplyScalar(sign(s) * wide),
    );
  }
  mountHeldEquipment(eq, p, 'dumbbells', { grip: 'neutral' });
  return out(ctx, p, quarter(c), 0.35 + 0.6 * sink);
};

/** Five lunges of the right leg round the clock: 12, 2, 3, 5 and 6. */
const fivePoints: Motion = (ctx) => {
  const { cycle01: c, eq } = ctx;
  const steps: readonly { x: number; z: number; phase: Phase; side: number }[] = [
    { x: -0.1, z: 0.66, phase: 0, side: 0 },
    { x: -0.5, z: 0.46, phase: 0, side: 0.4 },
    { x: -0.76, z: 0, phase: 1, side: 1 },
    { x: -0.5, z: -0.48, phase: 2, side: 0.4 },
    { x: -0.12, z: -0.7, phase: 2, side: 0 },
  ];
  const span = 0.92;
  const u = Math.min(0.9999, c / span) * steps.length;
  const i = Math.floor(u);
  const t = u - i;
  const still = c >= span;
  const travel = still ? 0 : ramp(t, 0.02, 0.34) - ramp(t, 0.62, 0.96);
  const sink = still ? 0 : ramp(t, 0.16, 0.46) - ramp(t, 0.54, 0.86);
  const to = steps[i];
  const at = v(lerp(-0.1, to.x, travel), 0.002, to.z * travel);
  const share = 0.5 + 0.28 * to.side;
  const p = body({
    at: [
      (at.x + 0.1) * share,
      0.874 - 0.32 * sink - 0.03 * travel,
      at.z * share - 0.16 * to.side * sink,
    ],
    lean: (0.1 + 0.32 * to.side) * sink,
    neck: [-0.25 * to.side * sink, 0, 0],
  });
  const front = to.z > 0.1;
  const rear = to.z < -0.1;
  // The heel behind comes up: the standing one when stepping ahead, the moving one behind.
  const standing = front ? sink * (1 - to.side) : 0;
  foot(
    p,
    'L',
    [0.1, 0.002 + 0.1 * standing, 0.03 * standing],
    [0.05, -0.62 * standing, 1],
    [0.05, 0, 1],
  );
  const heel = rear ? travel : 0;
  foot(
    p,
    'R',
    [at.x, 0.002 + 0.07 * Math.sin(Math.PI * travel) + 0.11 * heel, at.z],
    [-0.25 * to.side * travel - 0.05, -0.7 * heel, 1],
    [-0.35 * to.side * travel - 0.05, 0, 1],
  );
  applyLoad(eq, p, 'goblet_kettlebell');
  return out(ctx, p, still ? 3 : to.phase, 0.35 + 0.6 * sink);
};

// ---------------------------------------------------------------------------
// Deep squats
// ---------------------------------------------------------------------------

type Stance = { half?: number; turn?: number; y?: number; z?: number; x?: number };
function squat(o: Trunk = {}, stance: Stance = {}): RigPose {
  const { half = 0.21, turn = 0.42, y = 0.28, z = -0.2, x = 0 } = stance;
  const lean = o.lean ?? 0.42;
  const p = body({
    at: [x, y, z],
    lean,
    hips: { lean: lean * 0.55, twist: 0 },
    neck: [-lean * 0.55, 0, 0],
    ...o,
  });
  for (const s of sides) {
    const m = sign(s);
    foot(p, s, [m * half, MAT + 0.002, 0], [m * turn, 0, 1], [m * (turn + 0.3), 0.1, 1]);
  }
  return p;
}
/** Palms together with the elbows inside the knees. */
const elbowsIn = (p: RigPose, up = -0.14) => {
  for (const s of sides) handOn(p, s, 'chest', [0.028, up, 0.3], { elbow: [1, -0.45, 0.15] });
};
/** Two blocks lying flat on top of each other under the sitting bones. */
const seatBlocks = (eq: EquipmentSet, z: number) => {
  block(eq, [0, MAT, z]);
  block(eq, [0, MAT + 0.14, z], false, 0, 'R');
};

const SQUAT: Record<string, Shape> = {
  garland: ({ b }) => {
    const p = squat({ lean: 0.4 - 0.02 * b });
    elbowsIn(p);
    return p;
  },
  // One hand in front of its shin, the other wing to the ceiling.
  wing_up: ({ b }) => {
    const p = squat({ lean: 0.8, twist: -1.22 - 0.03 * b, neck: [-0.2, 0, -0.35] });
    hand(p, 'L', [0.17, 0.05, 0.27], { elbow: [0.7, 0.2, 0.2] });
    arm(p, 'R', [1, 0.06, 0.02]);
    return p;
  },
  ape_rest: ({ b }) => {
    const p = squat({ lean: 0.62 - 0.02 * b, curve: -0.02 }, { half: 0.25, y: 0.26 });
    for (const s of sides) {
      hand(p, s, [sign(s) * 0.07, 0.19, 0.3], { elbow: [0.6, -0.8, 0.1] });
    }
    return p;
  },
  // From a rounded tuck with the palms turned out to an open chest on the balls of the feet.
  ape_bloom: ({ d }) => {
    const p = squat(
      {
        lean: lerp(0.98, 0.16, d),
        curve: lerp(-0.075, 0.05, d),
        neck: [lerp(0.65, -0.3, d), 0, 0],
      },
      { half: 0.22, y: lerp(0.27, 0.37, d), z: lerp(-0.22, -0.1, d) },
    );
    for (const s of sides) {
      const m = sign(s);
      foot(
        p,
        s,
        [m * 0.22, MAT + 0.002 + 0.085 * d, 0.03 * d],
        [m * 0.4, -0.75 * d, 1],
        [m * 0.72, 0.1, 1],
      );
      arm(
        p,
        s,
        bow([0.12, -0.35, 1], [0.6, -0.1, 0.9], [1, 0.12, -0.25], d),
        bow([-0.1, -0.2, 1], [0.6, -0.1, 0.9], [1, 0.2, -0.3], d),
      );
    }
    return p;
  },
  // Feet together, the far elbow hooked outside both knees, palms pressed.
  noose_prayer: ({ b }) => {
    const p = squat(
      { lean: 0.78, twist: 1.0 + 0.03 * b, hips: { lean: 0.5, twist: 0.1 }, neck: [-0.1, 0, 0.5] },
      { half: 0.05, turn: 0.04, y: 0.26, z: -0.24 },
    );
    for (const s of sides) p[`kneePole${s}`] = v(sign(s) * 0.03, 0.2, 1).normalize();
    for (const s of sides) handOn(p, s, 'chest', [0.028, -0.06, 0.24], { elbow: [1, -0.3, 0.2] });
    return p;
  },
  block_throne: ({ b, eq }) => {
    seatBlocks(eq, -0.24);
    const p = squat({ lean: 0.18 - 0.02 * b }, { half: 0.24, turn: 0.5, y: 0.395, z: -0.23 });
    elbowsIn(p, -0.1);
    return p;
  },
  block_soften: ({ b, eq }) => {
    seatBlocks(eq, -0.24);
    const p = squat(
      { lean: 0.1, curve: 0.012 * b },
      { half: 0.29, turn: 0.62, y: 0.395, z: -0.23 },
    );
    for (const s of sides) palmOnLeg(p, s, s, 'thigh', 0.7);
    return p;
  },
  against_wall: ({ b, eq }) => {
    const p = squat(
      { lean: 0.03, hips: { lean: 0 }, curve: 0.004 + 0.004 * b, neck: [0, 0, 0] },
      { half: 0.25, turn: 0.5, y: 0.31, z: -0.24 },
    );
    wallFace(eq, 'behind', -0.24 - 0.125);
    elbowsIn(p, -0.12);
    return p;
  },
  // Elbows widen the knees, then the weight moves over one ankle and the other.
  pry_and_shift: ({ c }) => {
    const pry = ramp(c, 0.18, 0.34) - ramp(c, 0.85, 1);
    const shift = keyframes(c, [
      [0, 0],
      [0.42, 0],
      [0.54, 1],
      [0.62, 1],
      [0.76, -1],
      [0.82, -1],
      [0.94, 0],
    ]);
    const p = squat(
      { lean: 0.55 - 0.16 * pry },
      { half: 0.2, turn: 0.32, x: 0.075 * shift, z: -0.2 },
    );
    for (const s of sides) {
      p[`kneePole${s}`] = v(sign(s) * (0.4 + 0.45 * pry) + 0.15 * shift, 0.1, 1).normalize();
    }
    elbowsIn(p);
    return p;
  },
  // Down from standing, braced tall; the knees track forward over the toes one at a time.
  lifter_pry: ({ c }) => {
    const down = ramp(c, 0.06, 0.32) - ramp(c, 0.88, 1);
    const shift = keyframes(c, [
      [0, 0],
      [0.4, 0],
      [0.52, 1],
      [0.6, 1],
      [0.74, -1],
      [0.8, -1],
      [0.88, 0],
    ]);
    const p = squat(
      { lean: 0.3 * down },
      {
        half: 0.27,
        turn: 0.5,
        y: lerp(0.875, 0.3, down),
        z: lerp(0, -0.17, down) + 0.05 * Math.abs(shift),
        x: 0.09 * shift,
      },
    );
    for (const s of sides) {
      handOn(p, s, 'chest', [0.05, -0.1, 0.3], { elbow: [1, -0.7, 0.1] });
    }
    return p;
  },
};

// ---------------------------------------------------------------------------
// Dowel
// ---------------------------------------------------------------------------

/** Straight arms swinging over the head. `a` is the angle from straight down. */
const arc = (a: number, wide: number): Vec3 => [wide, -Math.cos(a), Math.sin(a)];
const FRONT = 0.36;
const BEHIND = TAU - 0.62;
/** Arms from the thighs to the low back and home again. */
function passThrough(p: RigPose, d: number, wide: number, end = BEHIND) {
  arms(p, arc(lerp(FRONT, end, d), wide));
  p.shoulderLiftL = p.shoulderLiftR = 0.045 * Math.sin(Math.PI * Math.min(1, d));
}
const holdDowel = (p: RigPose, eq: EquipmentSet) => {
  mountHeldEquipment(eq, p, 'dowel');
  return p;
};
/** Feet turned out from touching heels. */
function firstPosition(p: RigPose) {
  for (const s of sides) {
    const m = sign(s);
    foot(p, s, [m * 0.07, 0.002, 0], [m * 0.9, 0, 1], [m * 0.9, 0, 1]);
  }
}

const DOWEL: Record<string, Shape> = {
  // Elbow at the ribs, the other hand pushing the forearm out through the dowel.
  seated_rotation: ({ d, eq }) => {
    const p = benchSit(eq);
    const a = lerp(0.1, 1.15, d);
    arm(p, 'L', [0.08, -1, 0.04], [Math.sin(a), 0.03, Math.cos(a)]);
    handOn(p, 'R', 'chest', [lerp(0.2, 0.02, d), -0.26, lerp(0.34, 0.3, d)], {
      elbow: [0.9, -0.7, -0.2],
    });
    return holdDowel(p, eq);
  },
  // The waist turns while rounded arms float the dowel up to the brow.
  waist_turn: ({ d }) => {
    const p = stand(
      { at: [0.02 * d, 0.82, -0.03], twist: 0.72 * d, hips: { twist: 0.32 * d } },
      0.2,
    );
    const a = lerp(0.5, 1.95, d);
    arms(p, [0.5, -Math.cos(a) * 0.9, Math.sin(a)], [0.32, -Math.cos(a + 0.2), Math.sin(a + 0.2)]);
    return p;
  },
  high_fifth: ({ d, eq }) => {
    const p = stand({
      lean: -0.12 * d,
      hips: { lean: 0 },
      curve: 0.03 * d,
      neck: [-0.2 * d, 0, 0],
    });
    firstPosition(p);
    const a = lerp(0.3, 2.95, d);
    arms(p, arc(a - 0.18, 0.55), arc(a + 0.18, 0.18));
    return holdDowel(p, eq);
  },
  // On the back, knees bent: thighs to straight over the chest.
  supine_flexion: ({ d, eq }) => {
    mat(eq);
    const p = lie();
    hookFeet(p);
    arms(p, arc(lerp(0.42, Math.PI / 2, d), 0.05));
    return holdDowel(p, eq);
  },
  // The lower hand pushes the stiff arm up and out along the shoulder-blade plane.
  scaption_push: ({ d, eq }) => {
    const p = stand();
    const a = lerp(0.35, 2.25, d);
    arm(p, 'L', [Math.sin(a) * 0.86, -Math.cos(a), Math.sin(a) * 0.5]);
    handOn(p, 'R', 'chest', mix([0.12, -0.42, 0.2], [0.02, -0.08, 0.32], d), {
      elbow: [1, -0.6, -0.2],
    });
    holdDowel(p, eq);
    p.handPostureL = 'flat';
    return p;
  },
  // Upright behind the spine: one hand over the shoulder, one at the low back.
  behind_back: ({ d, eq }) => {
    const p = stand();
    const up = 0.09 * d;
    handOn(p, 'R', 'chest', [0.06, 0.12 + up, -0.17], { elbow: [0.45, 1, 0.1] });
    handOn(p, 'L', 'chest', [-0.03, -0.34 + up, -0.17], { elbow: [1, -0.5, -0.5] });
    holdDowel(p, eq);
    return p;
  },
  // Upper arm level, forearm upright; the dowel props it from the other hand.
  ninety_ninety: ({ b, eq }) => {
    const p = stand();
    arm(p, 'L', [1, 0.02, 0.27], [0.05, 1, lerp(0.02, -0.06, b)]);
    handOn(p, 'R', 'chest', [-0.02, -0.12, 0.3], { elbow: [0.9, -0.7, -0.1] });
    holdDowel(p, eq);
    return p;
  },
  // Low below the knees to as tall as possible.
  floor_to_sky: ({ d, eq }) => {
    const p = stand(
      {
        at: [0, lerp(0.62, 0.878, d), lerp(-0.24, 0, d)],
        lean: lerp(0.95, -0.04, d),
        hips: { lean: lerp(0.8, 0, d) },
        neck: [lerp(-0.4, -0.2, d), 0, 0],
      },
      0.2,
    );
    arms(p, arc(lerp(0.72, 3.0, d), 0.62));
    p.shoulderLiftL = p.shoulderLiftR = 0.04 * d;
    return holdDowel(p, eq);
  },
  // Paddling: one end dips beside the hip as the other rises.
  paddle: ({ d }) => {
    const p = stand({ twist: 0.7 * d, side: 0.08 * d, hips: { side: 0, twist: 0.04 * d } }, 0.17);
    handOn(p, 'L', 'chest', mix([0.32, -0.14, 0.34], [0.36, -0.42, 0.1], d), {
      elbow: [0.9, -0.4, -0.3],
    });
    handOn(p, 'R', 'chest', mix([0.32, -0.14, 0.34], [0.16, 0.1, 0.42], d), {
      elbow: [0.9, -0.5, -0.1],
    });
    return p;
  },
  // Elbows wide, hands pulling apart along the bar in front of the chest.
  pull_apart: ({ b, eq }) => {
    const p = stand({ at: [0, 0.88, 0], curve: 0.004 + 0.008 * b });
    for (const s of sides) handOn(p, s, 'chest', [0.2, -0.04, 0.3], { elbow: [1, 0.05, -0.1] });
    return holdDowel(p, eq);
  },
  club_pass: ({ d, eq }) => {
    const p = stand({}, 0.2);
    passThrough(p, d, 0.62);
    return holdDowel(p, eq);
  },
  // Feet together, rising onto the toes as the arms pass twelve o'clock.
  streamline_pass: ({ d, eq }) => {
    const top = Math.sin(Math.PI * Math.min(1, d * 1.05)) ** 2;
    const p = stand({ at: [0, 0.88 + 0.055 * top, 0.03 * top] }, 0.06);
    for (const s of sides) {
      foot(p, s, [sign(s) * 0.06, 0.002 + 0.075 * top, 0.02 * top], [0, -0.7 * top, 1], [0, 0, 1]);
    }
    passThrough(p, d, 0.52);
    return holdDowel(p, eq);
  },
  // Collar-to-collar grip with a hard shrug while the bar is overhead.
  snatch_pass: ({ c, eq }) => {
    const d = keyframes(c, [
      [0, 0],
      [0.08, 0],
      [0.3, 0.5],
      [0.44, 0.5],
      [0.64, 1],
      [0.72, 1],
    ]);
    const p = stand({}, 0.24);
    for (const s of sides) p[`footForward${s}`] = v(sign(s) * 0.45, 0, 1).normalize();
    passThrough(p, d, 0.85);
    const press = ramp(c, 0.3, 0.36) - ramp(c, 0.42, 0.48);
    p.shoulderLiftL = p.shoulderLiftR = 0.03 * Math.sin(Math.PI * d) + 0.035 * press;
    return holdDowel(p, eq);
  },
  // Split stance; stops just behind the crown with the chest open.
  layback_pause: ({ d, eq }) => {
    const p = stand({ curve: 0.03 * d, lean: -0.05 * d, hips: { lean: 0 } });
    foot(p, 'L', [0.12, 0.002, 0.2], [0.1, 0, 1], [0.1, 0, 1]);
    foot(p, 'R', [-0.12, 0.002, -0.2], [-0.4, 0, 1], [-0.3, 0, 1]);
    p.pelvis.y -= 0.03;
    for (const k of ['ribcage', 'head', 'spineMid'] as const) p[k]!.y -= 0.03;
    passThrough(p, d, 0.68, Math.PI + 0.62);
    return holdDowel(p, eq);
  },
};

export const LOW_SHAPES = {
  cossack_shape: shapes(COSSACK, false, COSSACK_LOADS),
  open_step_dumbbells: openStep,
  five_point_lunge: fivePoints,
  squat_shape: shapes(SQUAT),
  dowel_shape: shapes(DOWEL, false, { waist_turn: holdDowel, paddle: holdDowel }),
} satisfies Record<string, Motion>;
