import { positionBandBetween, positionBarBetween } from '@/reboot/workout/studio3d/poseHelpers';
import { mountHeldEquipment } from '@/reboot/workout/studio3d/animations/builders/common';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  allFours,
  alternate,
  arm,
  arms,
  body,
  breath,
  foot,
  goRep,
  halfKneel,
  hand,
  handOn,
  legWorld,
  lerp,
  loopPath,
  mat,
  mix,
  out,
  prayer,
  quarter,
  ramp,
  setRep,
  shinBox,
  sideLie,
  spot,
  sides,
  stand,
  sway,
  TAU,
  v,
  wallFace,
  type Motion,
  type Phase,
  type Vec3,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';

const half = (c: number) => (c * 2) % 1;

// ---------------------------------------------------------------------------
// Arms, standing
// ---------------------------------------------------------------------------

const armCircles: Motion = (ctx, o) => {
  const c = ctx.cycle01;
  const back = o.variant === 'backward';
  const p = stand({ curve: back ? 0.012 : 0 });
  const r = lerp(0.16, 0.95, 0.5 - 0.5 * Math.cos(c * TAU));
  const a = (back ? 1 : -1) * c * TAU * 4;
  arms(p, [
    Math.cos(r),
    Math.sin(r) * Math.sin(a) + 0.04,
    Math.sin(r) * Math.cos(a) * 0.85 + (back ? 0.04 : 0.16),
  ]);
  return out(ctx, p, quarter(c), 0.6);
};

/** Arms fling wide, then wrap; a different arm goes on top each time. */
const armHugs: Motion = (ctx) => {
  const c = ctx.cycle01;
  const d = 0.5 - 0.5 * Math.cos(TAU * 2 * (c - 0.125));
  // Angles in the level plane: the upper arm comes to the front, the forearm on across the chest.
  const upper = lerp(-0.32, 1.8, d);
  const fore = lerp(-0.3, 3.1, d);
  const top = c >= 0.125 && c < 0.625 ? 1 : -1;
  const p = stand({ curve: lerp(0.018, -0.02, d) });
  for (const s of sides) {
    const over = (s === 'L' ? 1 : -1) * top;
    p[`shoulderProtract${s}`] = lerp(-0.03, 0.04, d);
    arm(
      p,
      s,
      [Math.cos(upper), d * (0.24 * over - 0.05), Math.sin(upper)],
      [Math.cos(fore), d * 0.12 * over, Math.sin(fore)],
    );
  }
  return out(ctx, p, quarter(c), 0.6);
};

/** Straight arms from the thighs to overhead and beyond. `a` is the angle from straight down. */
const armArc = (a: number, wide: number): Vec3 => [wide, -Math.cos(a), Math.sin(a)];

const bandOverhead: Motion = (ctx) => {
  const { d, phase } = setRep(ctx.cycle01);
  const p = stand({});
  arms(p, armArc(lerp(0.32, Math.PI + 0.16, d), 0.55));
  const lift = 0.04 * ramp(d, 0.5, 1);
  p.shoulderLiftL = lift;
  p.shoulderLiftR = lift;
  p.handGripAxisL = v(-1, 0, 0);
  p.handGripAxisR = v(-1, 0, 0);
  positionBandBetween(ctx.eq.use('resistanceBand'), [p.handL, p.handR]);
  return out(ctx, p, phase, 0.4 + 0.5 * d);
};

// ---------------------------------------------------------------------------
// Hands and knees
// ---------------------------------------------------------------------------

const allFoursBlades: Motion = (ctx) => {
  mat(ctx.eq);
  const c = ctx.cycle01;
  // Spread and push away, up to the ears, squeeze together, down to the back pockets.
  const [spread, lift] = loopPath(c, [
    [1, 0, 0],
    [0, 1, 0],
    [-1, 0, 0],
    [0, -1, 0],
  ]);
  const p = allFours({ lean: 1.46 - 0.055 * spread });
  for (const s of sides) {
    p[`shoulderProtract${s}`] = 0.005 + 0.04 * spread;
    p[`shoulderLift${s}`] = 0.01 + 0.045 * lift;
  }
  return out(ctx, p, quarter(c), 0.6);
};

const spineWave: Motion = (ctx) => {
  mat(ctx.eq);
  const c = ctx.cycle01;
  // One wave of arching and one of rounding: tailbone first, then mid back, then head.
  const wave = (from: number) => ramp(c, from, from + 0.24) - ramp(c, from + 0.46, from + 0.7);
  const [tail, middle, head] = [wave(0), wave(0.12), wave(0.26)];
  const p = allFours({
    hips: { lean: lerp(1.02, 1.78, tail) },
    curve: lerp(-0.08, 0.075, middle),
    neck: [lerp(0.7, -0.62, head), 0, 0],
  });
  const phase: Phase = c < 0.17 ? 0 : c < 0.33 ? 1 : c < 0.48 ? 2 : 3;
  return out(ctx, p, phase, 0.55);
};

const allFoursBreath: Motion = (ctx) => {
  mat(ctx.eq);
  const c = ctx.cycle01;
  const full = ramp(c, 0, 0.36) - ramp(c, 0.36, 0.91);
  const p = allFours({ curve: -0.006 + 0.03 * full, neck: [0.1, 0, 0] });
  const phase: Phase = c < 0.06 ? 0 : c < 0.36 ? 1 : c < 0.91 ? 2 : 3;
  return out(ctx, p, phase, 0.3 + 0.2 * full);
};

const threadAndOpen: Motion = (ctx) => {
  mat(ctx.eq);
  const c = ctx.cycle01;
  const under = ramp(c, 0, 0.2) - ramp(c, 0.3, 0.52);
  const open = ramp(c, 0.42, 0.68) - ramp(c, 0.8, 1);
  const p = allFours({
    at: [0, 0.5, -0.26],
    lean: 1.46 + 0.16 * under,
    twist: 0.95 * open - 0.6 * under,
    hips: { lean: 1.46, twist: 0 },
    neck: [-0.1, 0, 0.35 * open],
  });
  hand(p, 'R', [-0.18, 0.034, 0.24], {
    elbow: [0.5, -0.3, -0.3],
    flat: [0, 1, 0],
    fingers: [0, 0, 1],
  });
  const plant: Vec3 = [0.05, -0.05, 1];
  const line = mix(mix(plant, [-0.95, 0.15, 0.75], under), [1, 0.05, 0.05], open);
  arm(p, 'L', line);
  if (under < 0.02 && open < 0.02) p.handL.y = Math.max(p.handL.y, 0.034);
  const phase: Phase = c < 0.2 ? 0 : c < 0.36 ? 1 : c < 0.68 ? 2 : 3;
  return out(ctx, p, phase, 0.6);
};

// ---------------------------------------------------------------------------
// Lunges and squats
// ---------------------------------------------------------------------------

/** One hop of a moving foot from `a` to `b`. */
const stride = (a: Vec3, b: Vec3, t: number, height = 0.07): Vec3 => {
  const [x, y, z] = mix(a, b, t);
  return [x, y + height * Math.sin(Math.PI * t), z];
};

/** Steps out to the left, sinks and reaches, then the other foot joins. The right side is a mirror. */
const travellingSideLunge: Motion = (ctx) => {
  const c = ctx.cycle01;
  const p = alternate(c, (u) => {
    const step = ramp(u, 0, 0.24);
    const sink = ramp(u, 0, 0.36) - ramp(u, 0.6, 0.94);
    const join = ramp(u, 0.6, 0.88);
    const over = ramp(u, 0, 0.3);
    const q = body({
      at: [
        lerp(-0.38, 0.2, over) + 0.18 * ramp(u, 0.56, 0.94),
        lerp(0.868, 0.56, sink),
        -0.2 * sink,
      ],
      lean: 0.72 * sink,
      side: 0.05 * sink,
      neck: [-0.35 * sink, 0, 0],
    });
    foot(q, 'L', stride([-0.3, 0.002, 0], [0.46, 0.002, 0], step), [0.05, 0, 1], [0.12, 0, 1]);
    foot(q, 'R', stride([-0.46, 0.002, 0], [0.3, 0.002, 0], join), [-0.05, 0, 1], [-0.12, 0, 1]);
    for (const s of sides) {
      const rest = q.ribcage.clone().add(v(s === 'L' ? 0.04 : -0.04, -0.1, 0.27));
      const low = v(s === 'L' ? 0.5 : 0.34, 0.36, 0.2);
      hand(q, s, rest.lerp(low, sink), { elbow: [0.6, -0.8, -0.1] });
    }
    return q;
  });
  return out(ctx, p, quarter(half(c)), 0.6);
};

const lowSideShift: Motion = (ctx) => {
  const { d, phase } = sway(ctx.cycle01);
  const p = body({
    at: [0.25 * d, 0.55 - 0.02 * Math.abs(d), -0.2],
    lean: 0.55,
    neck: [-0.4, 0, 0],
  });
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    foot(p, s, [m * 0.5, 0.002, 0], [m * 0.35, 0, 1], [m * 0.5, 0, 1]);
  }
  prayer(p);
  return out(ctx, p, phase, 0.5 + 0.35 * Math.abs(d));
};

/** Forward, sideways and opening lunge from the same standing leg. */
const lungeMatrix: Motion = (ctx) => {
  const c = ctx.cycle01;
  const k = Math.min(2, Math.floor(c / 0.31));
  const u = Math.min(1, (c - k * 0.31) / 0.31);
  const go = c >= 0.93 ? 0 : ramp(u, 0, 0.42) - ramp(u, 0.58, 1);
  const spots: readonly Vec3[] = [
    [0.1, 0.002, 0.56],
    [0.72, 0.002, 0],
    [0.46, 0.002, -0.4],
  ];
  const hips: readonly Vec3[] = [
    [0, 0.56, 0.24],
    [0.46, 0.6, -0.16],
    [0.24, 0.62, -0.2],
  ];
  const turn = k === 2 ? 1.15 * go : 0;
  const p = body({
    at: mix([0, 0.876, 0], hips[k], go),
    lean: (k === 1 ? 0.5 : 0.1) * go,
    yaw: turn,
    neck: [k === 1 ? -0.3 * go : 0, 0, 0],
  });
  foot(
    p,
    'L',
    stride([0.1, 0.002, 0], spots[k], go, 0.06),
    k === 2 ? mix([0.08, 0, 1], [1, 0, -0.1], go) : [0.08, 0, 1],
    k === 2 ? mix([0.08, 0, 1], [1, 0, -0.1], go) : [0.08, 0, 1],
  );
  const heel = k === 0 ? go : 0;
  foot(
    p,
    'R',
    [-0.1, 0.002 + 0.085 * heel, 0.02 * heel],
    [k === 2 ? 0.35 * go - 0.08 : -0.08, -0.85 * heel, 1],
    [k === 2 ? 0.45 * go - 0.08 : -0.08, -0.2 * heel, 1],
  );
  prayer(p, [0.03, -0.12, 0.26]);
  const phase: Phase = c >= 0.93 ? 3 : (k as Phase);
  return out(ctx, p, phase, 0.4 + 0.5 * go);
};

/** Bottom of a deep squat with flat feet turned out. */
function deepSquat(lean: number, twist = 0, y = 0.29): RigPose {
  const p = body({
    at: [0, y, -0.2],
    lean,
    twist,
    hips: { lean: lean * 0.5, twist: 0 },
    neck: [-lean * 0.55, 0, 0],
  });
  squatFeet(p);
  return p;
}
function squatFeet(p: RigPose, x = 0.2, turn = 0.38) {
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    foot(p, s, [m * x, 0.002, 0], [m * turn, 0, 1], [m * (turn + 0.12), 0.1, 1]);
  }
}

const squatToStand: Motion = (ctx) => {
  const c = ctx.cycle01;
  const up = 1 - ramp(c, 0, 0.3) + ramp(c, 0.46, 0.78);
  const chest = ramp(c, 0.22, 0.42) - ramp(c, 0.42, 0.6);
  const p = body({
    at: [0, lerp(0.27, 0.855, up), lerp(-0.25, -0.17, up)],
    lean: lerp(0.86 - 0.12 * chest, 2.32, up),
    hips: { lean: lerp(0.4, 1.75, up) },
    curve: lerp(0.01, -0.045, up),
    neck: [lerp(-0.45 - 0.2 * chest, 0.25, up), 0, 0],
  });
  squatFeet(p, 0.17, 0.25);
  for (const s of sides) {
    hand(p, s, [s === 'L' ? 0.17 : -0.17, 0.05, 0.2], { elbow: [0.4, -0.2, 0.6] });
  }
  return out(ctx, p, quarter(c), 0.4 + 0.45 * up);
};

const squatSkyReach: Motion = (ctx) => {
  const c = ctx.cycle01;
  const p = alternate(c, (u) => {
    const d = ramp(u, 0.08, 0.46) - ramp(u, 0.66, 0.98);
    const q = deepSquat(0.78, 0.95 * d);
    q.pelvis.z -= 0.02;
    const low = (s: 'L' | 'R') => v(s === 'L' ? 0.1 : -0.1, 0.05, 0.26);
    hand(q, 'R', low('R').add(v(0.06 * d, 0, 0)), { elbow: [0.5, -0.4, 0.3] });
    // Up in an arc: off the floor, out in front, then to the ceiling.
    const front: Vec3 = [0.5, 0.05, 1];
    arm(q, 'L', mix(mix([0, -0.71, 0.7], front, d), mix(front, [0.95, 0.12, 0.1], d), d));
    q.handL.lerp(low('L'), 1 - ramp(d, 0, 0.35));
    return q;
  });
  return out(ctx, p, quarter(half(c)), 0.65);
};

const squatArmLift: Motion = (ctx) => {
  const { d, phase } = setRep(ctx.cycle01);
  const p = deepSquat(lerp(0.62, 0.46, d));
  arms(p, mix([0.12, -0.35, 1], [0.42, 1, -0.02], d));
  p.shoulderLiftL = p.shoulderLiftR = 0.035 * d;
  return out(ctx, p, phase, 0.45 + 0.45 * d);
};

const reachAndSquat: Motion = (ctx) => {
  const c = ctx.cycle01;
  const down = ramp(c, 0, 0.3) - ramp(c, 0.36, 0.62);
  const high = ramp(c, 0.4, 0.68) - ramp(c, 0.8, 1);
  const p = body({
    at: [0, lerp(0.872, 0.46, down), -0.27 * down],
    lean: 0.62 * down,
    neck: [-0.35 * down, 0, 0],
  });
  squatFeet(p, 0.17, 0.25);
  arms(p, mix(mix([0.14, -1, 0.05], [0.1, 0.15, 1], down), [0.16, 1, 0.03], high));
  const phase: Phase = c < 0.34 ? 0 : c < 0.54 ? 1 : c < 0.8 ? 2 : 3;
  return out(ctx, p, phase, 0.4 + 0.45 * Math.max(down, high));
};

// ---------------------------------------------------------------------------
// Dowel
// ---------------------------------------------------------------------------

/** Half the distance the hands sit outside the shoulders on a wide grip, over the arm length. */
const WIDE = 0.62;

const dowel: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  const beat = setRep(c);
  const { d } = beat;
  switch (o.variant) {
    case 'around_the_world': {
      // The left arm leads over and behind; the right arm leads the way back.
      const lead = ramp(c, 0, 0.4) - ramp(c, 0.6, 1);
      const trail = ramp(c, 0.06, 0.46) - ramp(c, 0.54, 0.94);
      const p = stand({ side: -0.22 * (lead - trail), hips: { side: 0 } });
      const at = (t: number) => armArc(lerp(0.36, TAU - 0.62, t), WIDE);
      arm(p, 'L', at(lead));
      arm(p, 'R', at(trail));
      mountHeldEquipment(eq, p, 'dowel');
      return out(ctx, p, quarter(c), 0.6);
    }
    case 'hinge_check': {
      const h = goRep(c);
      const beatPhase: Phase = c < 0.1 ? 0 : c < 0.4 ? 1 : c < 0.55 ? 2 : 3;
      const bend = ramp(c, 0.1, 0.42) - ramp(c, 0.55, 0.9);
      const p = body({
        at: [0, lerp(0.875, 0.83, bend), -0.25 * bend],
        lean: 1.12 * bend,
        neck: [0, 0, 0],
      });
      for (const s of sides) {
        const m = s === 'L' ? 1 : -1;
        foot(p, s, [m * 0.11, 0.002, 0], [m * 0.08, 0, 1], [m * 0.08, 0, 1]);
      }
      const root = eq.use('mobilityDowel').root;
      handOn(p, 'L', 'chest', [-0.19, 0.13, -0.14], { elbow: [0.8, 0.6, -0.2] });
      handOn(p, 'R', 'chest', [-0.17, -0.28, -0.14], { elbow: [0.8, -0.2, -0.6] });
      // Along the back of the head, the upper back and the tailbone.
      const top = spot(p, 'chest', 'L', [0, 0.3, -0.13]);
      const low = spot(p, 'chest', 'L', [0, -0.5, -0.13]);
      positionBarBetween(root, low, top);
      p.handGripAxisL = top.sub(low).normalize();
      p.handGripAxisR = p.handGripAxisL.clone();
      return out(ctx, p, beatPhase, 0.4 + 0.5 * h.d);
    }
    case 'side_bend': {
      const s = sway(c);
      const p = stand({
        at: [-0.05 * s.d, 0.877, 0],
        side: 0.42 * s.d,
        hips: { side: 0.05 * s.d },
      });
      arms(p, [0.5, 1, 0.02]);
      p.shoulderLiftL = p.shoulderLiftR = 0.03;
      mountHeldEquipment(eq, p, 'dowel');
      return out(ctx, p, s.phase, 0.45 + 0.45 * Math.abs(s.d));
    }
    case 'overhead_squat': {
      const lean = 0.42 * d;
      const p = body({
        at: [0, lerp(0.87, 0.42, d), -0.2 * d],
        lean,
        hips: { lean: lean * 1.2 },
        neck: [-0.3 * d, 0, 0],
      });
      squatFeet(p, 0.2, 0.36);
      arms(p, [0.72, Math.cos(lean), -Math.sin(lean)]);
      p.shoulderLiftL = p.shoulderLiftR = 0.035;
      mountHeldEquipment(eq, p, 'dowel');
      return out(ctx, p, beat.phase, 0.5 + 0.4 * d);
    }
    case 'half_kneel_twist': {
      mat(eq);
      const p = halfKneel({ twist: 0.85 * d, hips: { twist: 0.06 * d } });
      // Across the upper back, hands steadying the ends.
      for (const s of sides) {
        handOn(p, s, 'chest', [0.43, 0.075, -0.145], { elbow: [0.5, -0.9, -0.25] });
      }
      mountHeldEquipment(eq, p, 'dowel');
      return out(ctx, p, beat.phase, 0.4 + 0.5 * d);
    }
    default: {
      const kneeling = o.variant === 'half_kneel_circles';
      if (kneeling) mat(eq);
      const p = kneeling ? halfKneel({}) : stand({});
      const a = lerp(kneeling ? 0.85 : 0.36, TAU - 0.62, d);
      arms(p, armArc(a, WIDE));
      const lift = 0.045 * Math.sin(Math.PI * d);
      p.shoulderLiftL = p.shoulderLiftR = lift;
      mountHeldEquipment(eq, p, 'dowel');
      return out(ctx, p, beat.phase, 0.45 + 0.45 * Math.sin(Math.PI * Math.min(1, d)));
    }
  }
};

// ---------------------------------------------------------------------------
// Ankles and leg swings
// ---------------------------------------------------------------------------

const kneeOverToe: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  const banded = o.variant === 'banded';
  const beat = goRep(c);
  const rock: Phase = c < 0.12 ? 0 : beat.phase === 0 ? 1 : beat.phase === 1 ? 2 : 3;
  const d = banded ? 1 : beat.d;
  const forward = lerp(-0.02, 0.2, d) + (banded ? 0.008 * breath(c) : 0);
  const p = halfKneel({ lean: 0.16 + 0.1 * d }, forward, 0.36);
  for (const s of sides) {
    handOn(p, s, 'hips', s === 'L' ? [0.03, 0.17, 0.32] : [-0.11, 0.15, 0.34], {
      elbow: [0.8, -0.2, -0.5],
    });
  }
  if (banded) {
    const { ankle, toeDir } = solveRig(p).L;
    const front = ankle
      .clone()
      .addScaledVector(toeDir, 0.055)
      .add(v(0, 0.012, 0));
    const edge = v(0.06, 0, 0);
    const anchor = v(0.16, 0.05, -0.95);
    positionBandBetween(eq.use('resistanceBand'), [
      anchor.clone().add(edge),
      front.clone().add(edge),
      front.clone().sub(edge),
      anchor.clone().sub(edge),
    ]);
  }
  return out(ctx, p, banded ? quarter(c) : rock, 0.45 + 0.45 * d);
};

const legSwing: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  const swing = -Math.cos(TAU * (c - 0.875));
  if (o.variant === 'frontal') {
    // -1 out to the side, +1 across the standing leg.
    const p = stand({ at: [-0.06, 0.876, 0], side: -0.05 * swing, hips: { side: 0.06 * swing } });
    foot(p, 'R', [-0.12, 0.002, 0], [-0.05, 0, 1], [-0.05, 0, 1]);
    const a = lerp(0.95, -0.52, 0.5 + 0.5 * swing);
    const across = 0.24 * Math.max(0, swing);
    legWorld(
      p,
      'L',
      [Math.sin(a), -Math.cos(a), 0.12 + across],
      [Math.sin(a), -Math.cos(a), 0.05 + across],
      [0.1, 0.12, 1],
    );
    wallFace(eq, 'front', 0.56);
    for (const s of sides) {
      hand(p, s, [(s === 'L' ? 0.2 : -0.2) - 0.06, 1.24, 0.548], {
        elbow: [0.4, -1, -0.2],
        flat: [0, 0, -1],
        fingers: [0, 1, 0],
      });
    }
    return out(ctx, p, quarter(c), 0.6);
  }
  const p = stand({ at: [-0.05, 0.876, 0], lean: -0.05 * swing, hips: { lean: 0 } });
  foot(p, 'R', [-0.11, 0.002, 0], [-0.05, 0, 1], [-0.05, 0, 1]);
  const a = lerp(-0.62, 1.3, 0.5 + 0.5 * swing);
  const bend = 0.12 + 0.7 * Math.max(0, -swing);
  legWorld(
    p,
    'L',
    [0.02, -Math.cos(a), Math.sin(a)],
    [0.02, -Math.cos(a - bend), Math.sin(a - bend)],
    [0, Math.sin(a - bend) + 0.05, Math.cos(a - bend)],
  );
  wallFace(eq, 'right', -0.56);
  hand(p, 'R', [-0.548, 1.16, 0.1], {
    elbow: [0.6, -0.8, -0.3],
    flat: [1, 0, 0],
    fingers: [0, 1, 0.3],
  });
  arm(p, 'L', [0.5, -1, -0.45 * swing], [0.45, -0.95, 0.15 - 0.45 * swing]);
  return out(ctx, p, quarter(c), 0.6);
};

// ---------------------------------------------------------------------------
// 90/90
// ---------------------------------------------------------------------------

/** Fingertips on the mat either side of the front leg. */
function handsBeside(p: RigPose, wide = 0.42) {
  for (const s of sides) {
    const at = p.pelvis.clone().add(v(s === 'L' ? wide : -wide, 0, s === 'L' ? 0.06 : 0.2));
    hand(p, s, [at.x, 0.036, at.z], {
      elbow: [0.6, 0.1, -0.7],
      flat: [0, 1, 0],
      fingers: [0, 0, 1],
    });
  }
}

const ninetyNinety: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  const { d, phase } = setRep(c);
  switch (o.variant) {
    case 'lift_up': {
      const p = shinBox({ lean: 0.2 * Math.sin(Math.PI * d) + 0.08 * (1 - d) }, d);
      const line = mix([0.15, -0.55, 0.85], [0.05, -0.1, 1], d);
      arms(p, line);
      return out(ctx, p, phase, 0.35 + 0.6 * d);
    }
    case 'wipers': {
      const s = sway(c);
      const p = body({
        at: [0, 0.13, -0.32],
        lean: -0.16,
        hips: { lean: -0.05, twist: 0.12 * s.d },
        twist: 0.1 * s.d,
      });
      for (const side of sides) {
        const m = side === 'L' ? 1 : -1;
        const drop = s.d;
        foot(
          p,
          side,
          [m * 0.3, 0.03 + 0.012 * Math.abs(drop), 0.2],
          [0.12 * m + 0.75 * drop, 0.25, 1 - 0.3 * Math.abs(drop)],
          [0.06 * m + 1.5 * drop, lerp(1, 0.16, Math.abs(drop)), 0.35],
        );
        hand(p, side, [m * 0.26, 0.034, -0.66], {
          elbow: [0.3, 0, -1],
          flat: [0, 1, 0],
          fingers: [m * 0.4, 0, -1],
        });
      }
      return out(ctx, p, s.phase, 0.6);
    }
    case 'pails_rails': {
      // Leaned over the front shin throughout; the effort changes, the position barely does.
      const deeper = ramp(c, 0.5, 0.88) - ramp(c, 0.92, 1);
      const p = shinBox({ lean: 0.52 + 0.1 * deeper, neck: [-0.3, 0, 0] }, 0);
      handsBeside(p, 0.4);
      const beat = quarter(c);
      return out(ctx, p, beat, [0.3, 1, 0.9, 0.4][beat]);
    }
    default: {
      const front = o.variant === 'front_lift';
      const p = shinBox(
        { lean: front ? 0.08 : 0.22, side: front ? -0.04 : 0.1, hips: { side: 0 } },
        0,
        {
          front: front ? d : 0,
          rear: front ? 0 : d,
        },
      );
      handsBeside(p);
      return out(ctx, p, phase, 0.35 + 0.6 * d);
    }
  }
};

// ---------------------------------------------------------------------------
// Upper-back rotation
// ---------------------------------------------------------------------------

const halfKneelOpenBook: Motion = (ctx) => {
  mat(ctx.eq);
  const { d, phase } = setRep(ctx.cycle01);
  const p = halfKneel({ twist: 0.8 * d, hips: { twist: 0.05 * d }, neck: [0, 0, 0.35 * d] });
  arm(p, 'L', [lerp(-0.3, 1, d), 0.45 * Math.sin(Math.PI * d) + 0.02, lerp(1, 0, d)]);
  // The other arm keeps pointing straight ahead.
  const a = 0.8 * d;
  arm(p, 'R', [-0.3 * Math.cos(a) + Math.sin(a), 0, Math.cos(a) + 0.3 * Math.sin(a)]);
  return out(ctx, p, phase, 0.4 + 0.5 * d);
};

/** Head pillowed on the lower arm. */
const pillow = (p: RigPose) => arm(p, 'L', [0.05, 1, 0.28], [0.25, 0.9, 0.1]);

const sideLying: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  mat(eq, 0.1, 0, Math.PI / 2);
  const legs = (p: RigPose, both = true) => {
    legWorld(p, 'L', [-0.35, -0.03, 0.95], [-0.95, 0, -0.35], [-0.35, 0, 0.95]);
    if (both) legWorld(p, 'R', [0.35, -0.09, 0.95], [0.95, -0.05, -0.35], [0.35, 0, 0.95]);
  };
  switch (o.variant) {
    case 'shoulder_circle': {
      const p = sideLie({});
      legs(p);
      pillow(p);
      arm(
        p,
        'R',
        loopPath(
          c,
          [
            [0.3, -0.1, 1],
            [0.22, 1, 0.25],
            [0.75, 0.55, -0.6],
            [0.42, -0.75, -0.6],
            [0.28, -1, 0.35],
          ],
          0,
        ),
      );
      const phase: Phase = c < 0.18 ? 0 : c < 0.36 ? 1 : c < 0.7 ? 2 : 3;
      return out(ctx, p, phase, 0.6);
    }
    case 'hip_circle': {
      const p = sideLie({ at: [-0.05, 0.15, -0.06] });
      legs(p, false);
      pillow(p);
      const thigh = loopPath(c, [
        [0.14, 0.1, 1],
        [0.95, -0.25, 0.35],
        [0.55, -0.7, -0.35],
        [0.16, -0.95, -0.5],
      ]);
      const shin = loopPath(c, [
        [0.08, -0.95, -0.25],
        [0.3, -0.9, -0.1],
        [0.45, -0.6, -0.7],
        [0.12, -0.75, -0.65],
      ]);
      legLocal(p, 'R', thigh, shin);
      handOn(p, 'R', 'chest', [-0.02, -0.18, 0.2], { elbow: [0.9, -0.3, 0.3] });
      return out(ctx, p, quarter(c), 0.6);
    }
    default: {
      // One slow breath into the upper ribs: 4 in, 1 held, 6 out, 1 empty.
      const full = ramp(c, 0, 0.34) - ramp(c, 0.42, 0.92);
      const p = sideLie({ side: Math.PI / 2 - 0.12 - 0.045 * full });
      p.ribcage.y += 0.012 * full;
      legs(p);
      pillow(p);
      handOn(p, 'R', 'chest', [0.16, -0.17, 0.06], { elbow: [1, -0.2, -0.1] });
      const phase: Phase = c < 0.04 ? 0 : c < 0.34 ? 1 : c < 0.42 ? 2 : 3;
      return out(ctx, p, phase, 0.3 + 0.3 * full);
    }
  }
};

/** Leg aimed in the frame of the hips with the foot pulled up toward the shin. */
function legLocal(p: RigPose, s: 'L' | 'R', thigh: Vec3, shin: Vec3) {
  const w = (d: Vec3): Vec3 => {
    const right = p.pelvisRight ?? p.torsoRight;
    const front = p.pelvisForward ?? p.torsoForward;
    const up = v().crossVectors(right, front).normalize();
    const out3 = right
      .clone()
      .multiplyScalar(s === 'L' ? -d[0] : d[0])
      .addScaledVector(up, d[1])
      .addScaledVector(front, d[2]);
    return [s === 'L' ? out3.x : -out3.x, out3.y, out3.z];
  };
  legWorld(p, s, w(thigh), w(shin), w([0, 0.35, 1]));
}

const torsoTwist: Motion = (ctx) => {
  const { d, phase } = sway(ctx.cycle01);
  const p = stand({ at: [0.03 * d, 0.872, 0], twist: 0.95 * d, hips: { twist: 0.5 * d } }, 0.17);
  // The heel on the far side comes up and turns with the hips.
  const pivotL = Math.max(0, -d);
  const pivotR = Math.max(0, d);
  foot(
    p,
    'L',
    [0.17, 0.002 + 0.05 * pivotL, 0.03 * pivotL],
    [0.1 - 0.75 * pivotL, -0.42 * pivotL, 1],
    [0.1 - 0.7 * pivotL, 0, 1],
  );
  foot(
    p,
    'R',
    [-0.17, 0.002 + 0.05 * pivotR, 0.03 * pivotR],
    [-0.1 + 0.75 * pivotR, -0.42 * pivotR, 1],
    [-0.1 + 0.7 * pivotR, 0, 1],
  );
  for (const s of sides) arm(p, s, [0.6, -0.55, 0.45], [-0.55, 0.12, 0.85]);
  return out(ctx, p, phase, 0.45 + 0.4 * Math.abs(d));
};

const windmillTouch: Motion = (ctx) => {
  const c = ctx.cycle01;
  const p = alternate(c, (u) => {
    const d = ramp(u, 0, 0.42) - ramp(u, 0.6, 1);
    const q = body({
      at: [-0.03 * d, lerp(0.815, 0.765, d), -0.2 * d],
      lean: 1.62 * d,
      twist: 0.85 * ramp(d, 0.35, 1),
      hips: { lean: 1.05 * d, twist: 0 },
      neck: [-0.15 * d, 0, 0.3 * d],
    });
    for (const s of sides) {
      const m = s === 'L' ? 1 : -1;
      foot(q, s, [m * 0.42, 0.002, 0], [m * 0.2, 0, 1], [m * 0.25, 0, 1]);
    }
    arms(q, [1, 0.02, 0.05]);
    // The right hand goes to the left foot, the left arm stays in line with it.
    const t = ramp(d, 0.45, 1);
    q.handR.lerp(v(0.34, 0.19, 0.06), t);
    q.elbowPoleR.lerp(v(-0.3, 0.2, 0.9), t);
    return q;
  });
  const phase: Phase = c < 0.2 ? 0 : c < 0.32 ? 1 : c < 0.55 ? 2 : 3;
  return out(ctx, p, phase, 0.6);
};

export const DYNAMIC = {
  arm_circles: armCircles,
  arm_hugs: armHugs,
  band_overhead: bandOverhead,
  quadruped_blade_circle: allFoursBlades,
  quadruped_spine_wave: spineWave,
  quadruped_breath: allFoursBreath,
  quadruped_thread_open: threadAndOpen,
  side_lunge_travel: travellingSideLunge,
  side_shift_low: lowSideShift,
  lunge_matrix: lungeMatrix,
  squat_to_stand: squatToStand,
  squat_sky_reach: squatSkyReach,
  squat_arm_lift: squatArmLift,
  reach_and_squat: reachAndSquat,
  dowel_drill: dowel,
  knee_over_toe: kneeOverToe,
  leg_swing: legSwing,
  ninety_ninety: ninetyNinety,
  half_kneel_open_book: halfKneelOpenBook,
  side_lying: sideLying,
  torso_twist: torsoTwist,
  windmill_touch: windmillTouch,
} satisfies Record<string, Motion>;
