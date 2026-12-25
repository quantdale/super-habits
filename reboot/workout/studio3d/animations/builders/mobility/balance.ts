import * as THREE from 'three';
import {
  keyframes,
  positionBandBetween,
  positionKettlebellAtHand,
  syncDumbbellToGrip,
  syncDualDumbbellsToGrip,
} from '@/reboot/workout/studio3d/poseHelpers';
import {
  clampPoseArms,
  mountHeldEquipment,
  showTurfTrack,
  V_NX,
  V_X,
  V_Z,
} from '@/reboot/workout/studio3d/animations/builders/common';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  alternate,
  arm,
  arms,
  armsCrossed,
  body,
  breath,
  dir,
  foot,
  hand,
  handOn,
  handsBehindEars,
  handsOnHips,
  leg,
  lerp,
  mirrored,
  mix,
  out,
  quarter,
  ramp,
  setRep,
  sides,
  spot,
  sway,
  TAU,
  v,
  type BodyOptions,
  type MobilityOptions,
  type Motion,
  type Phase,
  type Vec3,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';

/** Pelvis height of a tall stance on the floor. */
const TALL = 0.884;
const PAD_TOP = 0.056;

/** Shows what the figure stands on and returns the height of the standing surface. */
export function surface(eq: EquipmentSet, o: MobilityOptions, turned = false): number {
  if (o.on === 'pad') {
    eq.use('balancePad').root.rotation.y = turned ? Math.PI / 2 : 0;
    return PAD_TOP;
  }
  if (o.on === 'slant') {
    // High end at the toes.
    eq.use('slantBoard').root.rotation.y = Math.PI;
    return 0.09;
  }
  return 0.002;
}

// ---------------------------------------------------------------------------
// Single-leg stance: the right leg stands, the left is free.
// ---------------------------------------------------------------------------

type Stork = Omit<BodyOptions, 'at'> & { base: number; drop?: number; back?: number };

/** Hips over a planted right foot. */
export function stork({ base, drop = 0.008, back = 0, ...trunk }: Stork): RigPose {
  const p = body({ at: [0.055, TALL + base - drop, -back], ...trunk });
  foot(p, 'R', [0, base, 0], [-0.08, 0, 1], [-0.06, 0, 1]);
  return p;
}
export const kneeUp = (p: RigPose, lift = 0) =>
  leg(p, 'L', [0.04, lift, 1], [0.02, -1, 0.06], [0, 0.12, 1]);
/** Free foot just clear of the floor. */
export const footLow = (p: RigPose) =>
  leg(p, 'L', [0.1, -1, 0.3], [0.04, -1, -0.5], [0.05, -0.15, 1]);

function standOnSlope(p: RigPose) {
  p.footForwardR = dir([0, 0.35, 0.94]);
}

const storkHold: Motion = (ctx, o) => {
  const c = ctx.cycle01;
  const b = breath(c);
  const base = surface(ctx.eq, o);
  const phase = quarter(c);
  const soft = o.on ? 0.014 : 0.008;
  const wobble = Math.sin(c * TAU) * (o.on || o.variant?.startsWith('eyes') ? 0.018 : 0.008);
  const p = stork({
    base: o.variant === 'heel_up' ? base + 0.075 : base,
    drop: soft,
    side: wobble,
    curve: 0.004 + b * 0.008,
  });
  kneeUp(p);
  if (o.on === 'slant') standOnSlope(p);
  switch (o.variant) {
    case 'arms_crossed':
      armsCrossed(p);
      footLow(p);
      break;
    case 'eyes_closed':
      arms(p, [0.62, -1, 0.1], [0.5, -0.8, 0.5]);
      footLow(p);
      break;
    case 'arms_low':
      arms(p, [0.34, -1, 0.06], [0.3, -1, 0.3]);
      break;
    case 'heel_up':
      p.footR.set(0, 0.1, 0);
      p.footForwardR = dir([0, -0.56, 0.83]);
      footLow(p);
      arms(p, [0.8, -0.55, 0.1], [0.85, -0.3, 0.25]);
      break;
    case 'knee_high':
      kneeUp(p, 0.5);
      p.footForwardL = dir([0, 0.3, 1]);
      for (const s of sides) {
        handOn(p, s, 'chest', [0.15, -0.3, 0.42], { elbow: [0.6, -0.6, -0.4] });
      }
      break;
    case 'dowel_overhead':
      for (const s of sides) arm(p, s, [0.22, 1, 0.02], [0.12, 1, 0]);
      footLow(p);
      mountHeldEquipment(ctx.eq, p, 'dowel');
      break;
    case 'kettlebell_rack':
      handOn(p, 'L', 'chest', [-0.05, 0.02, 0.17], { elbow: [0.25, -1, 0.1] });
      arm(p, 'R', [0.55, -0.85, 0], [0.7, -0.7, 0.2]);
      mountHeldEquipment(ctx.eq, p, 'kettlebell_single', { activeSide: 'L', kbMode: 'rack' });
      break;
    default:
      handsOnHips(p);
  }
  return out(ctx, p, phase, 0.55 + b * 0.15);
};

/** Both feet on one line, front heel against rear toes. */
function tandem(base: number, trunk: Partial<BodyOptions> = {}): RigPose {
  const p = body({ at: [0, TALL - 0.012 + base, 0], ...trunk });
  foot(p, 'L', [0.004, base, 0.118], [0, 0, 1], [0.06, 0, 1]);
  foot(p, 'R', [-0.004, base, -0.118], [0, 0, 1], [-0.06, 0, 1]);
  return p;
}

const tandemHold: Motion = (ctx, o) => {
  const b = breath(ctx.cycle01);
  const base = surface(ctx.eq, o, true);
  const p = tandem(base, {
    side: Math.sin(ctx.cycle01 * TAU) * (o.on ? 0.02 : 0.01),
    curve: b * 0.01,
  });
  if (o.on) arms(p, [0.75, -0.7, 0.05], [0.9, -0.4, 0.2]);
  else arms(p, [0.24, -1, 0.02], [0.18, -1, 0.12]);
  return out(ctx, p, quarter(ctx.cycle01), 0.5 + b * 0.15);
};

const toeStanceHold: Motion = (ctx) => {
  const b = breath(ctx.cycle01);
  const p = body({ at: [0, TALL + 0.07 + b * 0.004, 0.03] });
  for (const s of sides) {
    foot(p, s, [s === 'L' ? 0.1 : -0.1, 0.1, 0], [0, -0.56, 0.83], [0, 0, 1]);
  }
  arms(p, [0.5, -0.9, 0.05], [0.5, -0.85, 0.2]);
  return out(ctx, p, quarter(ctx.cycle01), 0.7 + b * 0.1);
};

/** Close look at one foot standing a little ahead of the other. */
const footControl: Motion = (ctx, o) => {
  const c = ctx.cycle01;
  const lift =
    o.variant === 'toe_yoga'
      ? keyframes(c, [
          [0, 0],
          [0.22, 1],
          [0.45, 1],
          [0.6, 0],
          [0.9, 0],
        ])
      : 0;
  const p = body({ at: [0, TALL - 0.02, 0.02] });
  foot(p, 'L', [0.12, 0.002, 0.13], [0.06, 0.16 * lift, 1], [0.05, 0, 1]);
  foot(p, 'R', [-0.1, 0.002, -0.06], [-0.05, 0, 1], [-0.05, 0, 1]);
  handsOnHips(p);
  return out(ctx, p, quarter(c), 0.5 + breath(c) * 0.3);
};

const storkOverheadReach: Motion = (ctx, o) => {
  const { d, phase } = setRep(ctx.cycle01);
  const p = stork({ base: surface(ctx.eq, o) });
  kneeUp(p);
  // Straight arms sweep up through the front.
  const a = lerp(-Math.PI / 2 + 0.1, Math.PI / 2 + 0.02, d);
  arms(p, [0.12, Math.sin(a), Math.cos(a)]);
  return out(ctx, p, phase, 0.4 + 0.5 * d);
};

const storkHeadMoves: Motion = (ctx, o) => {
  const { d, phase } = sway(ctx.cycle01);
  const nod = o.variant?.includes('nod');
  const neck: Vec3 = nod ? [d > 0 ? -0.62 * d : -0.7 * d, 0, 0] : [0, 0, 1.2 * d];
  const inLine = o.variant === 'tandem_turn';
  const base = surface(ctx.eq, o);
  const p = inLine ? tandem(base, { neck }) : stork({ base, neck, drop: o.on ? 0.014 : 0.008 });
  if (inLine) armsCrossed(p);
  else if (nod) {
    footLow(p);
    handsOnHips(p);
  } else {
    kneeUp(p);
    arms(p, [0.36, -1, 0.04], [0.3, -1, 0.25]);
  }
  return out(ctx, p, phase, 0.45 + Math.abs(d) * 0.2);
};

// ---------------------------------------------------------------------------
// Loaded single-leg stance
// ---------------------------------------------------------------------------

const storkKettlebellOrbit: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  const p = stork({ base: surface(eq, o), drop: 0.014 });
  footLow(p);
  // Front, the figure's right, behind, left. Each hand carries the bell along its own side.
  const angle = c * TAU - Math.PI / 4;
  const wrapped = Math.atan2(Math.sin(angle), Math.cos(angle));
  const at = (a: number) =>
    p.pelvis.clone().add(v(-0.3 * Math.sin(a), 0.035, a === 0 ? 0.3 : 0.29 * Math.cos(a)));
  const bell = at(wrapped);
  const right = Math.abs(wrapped);
  hand(p, 'R', at(right), { elbow: [0.6, 0, -0.8] });
  hand(p, 'L', at(-right), { elbow: [0.6, 0, -0.8] });
  eq.kettlebell.visible = true;
  clampPoseArms(p);
  const holder = wrapped >= 0 ? p.handR : p.handL;
  positionKettlebellAtHand(
    eq.kettlebell,
    holder.distanceTo(bell) < 0.05 ? bell : holder,
    v(0, 1, 0),
    V_Z,
  );
  return out(ctx, p, quarter(c), 0.65);
};

const storkDumbbellPress: Motion = (ctx) => {
  const { d, phase } = setRep(ctx.cycle01);
  const p = stork({ base: 0.002 });
  kneeUp(p);
  const rack = v(0.29, -0.02, 0.1);
  const top = v(0.2, 0.5, 0.02);
  handOn(p, 'L', 'chest', rack.lerp(top, d).toArray(), {
    elbow: [0.7, -0.6, 0.35],
  });
  arm(p, 'R', [0.6, -0.8, 0], [0.7, -0.7, 0.2]);
  ctx.eq.dumbbellL.visible = true;
  clampPoseArms(p);
  syncDumbbellToGrip(p, 'L', ctx.eq.dumbbellL, V_NX);
  return out(ctx, p, phase, 0.35 + 0.6 * d);
};

function holdBall(p: RigPose, eq: EquipmentSet, at: THREE.Vector3, across: THREE.Vector3) {
  eq.use('medicineBall').root.position.copy(at);
  for (const s of sides) {
    hand(p, s, at.clone().addScaledVector(across, (s === 'L' ? 1 : -1) * 0.155), {
      elbow: [0.7, -0.7, -0.1],
    });
    p[`handGripAxis${s}`] = v(0, 1, 0);
  }
}

const storkBallToss: Motion = (ctx) => {
  const { cycle01: c, eq } = ctx;
  const wall = eq.use('studioWall').root;
  wall.rotation.y = Math.PI;
  wall.position.set(0, 0, 0.58);
  const face = 0.58 + 0.395;
  const push = keyframes(c, [
    [0, 0],
    [0.12, 0],
    [0.3, 1],
    [0.62, 1],
    [0.8, 0],
  ]);
  const p = stork({ base: 0.002, drop: 0.014, lean: 0.03 + push * 0.04 });
  footLow(p);
  const chest = spot(p, 'chest', 'L', [0, -0.1, 0.27]);
  const reach = spot(p, 'chest', 'L', [0, -0.03, 0.5]);
  chest.x = reach.x = 0.055;
  const held = chest.clone().lerp(reach, push);
  holdBall(p, eq, held, V_X);
  // In the air between the end of the push and the catch.
  const flight = THREE.MathUtils.clamp((c - 0.3) / 0.32, 0, 1);
  if (flight > 0 && flight < 1) {
    const there = 1 - Math.abs(flight * 2 - 1);
    const ball = eq.use('medicineBall').root.position;
    ball.z = lerp(reach.z, face - 0.15, there);
    ball.y = reach.y + 0.05 * Math.sin(there * Math.PI * 0.5);
  }
  const phase: Phase = c < 0.12 ? 0 : c < 0.46 ? 1 : c < 0.8 ? 2 : 3;
  return out(ctx, p, phase, 0.4 + 0.4 * push);
};

const storkBallMoves: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  const eight = o.variant === 'figure_eight';
  const { d, phase } = sway(c);
  const x = Math.sin(c * TAU);
  const twist = eight ? 0.3 * x : 0.85 * d;
  const p = stork({
    base: 0.002,
    drop: 0.014,
    twist,
    hips: { twist: eight ? 0 : 0.12 * d },
    neck: eight ? [0, 0, 0] : [0, 0, -0.4 * d],
  });
  footLow(p);
  const at = eight
    ? spot(p, 'chest', 'L', [0.2 * x, -0.14 + 0.24 * Math.sin(c * TAU * 2), 0.38])
    : spot(p, 'chest', 'L', [0, -0.14, 0.4]);
  holdBall(p, eq, at, p.torsoRight.clone().negate());
  return out(ctx, p, eight ? quarter(c) : phase, 0.5 + 0.3 * Math.abs(eight ? x : d));
};

const storkBandPullApart: Motion = (ctx, o) => {
  const { d, phase } = setRep(ctx.cycle01);
  const p = stork({ base: surface(ctx.eq, o), drop: o.on ? 0.014 : 0.008, curve: d * 0.012 });
  if (o.on) kneeUp(p);
  else footLow(p);
  const a = lerp(0.1, 1.28, d);
  arms(p, [Math.sin(a), -0.03, Math.cos(a)]);
  for (const s of sides) p[`shoulderProtract${s}`] = lerp(0.02, -0.03, d);
  clampPoseArms(p);
  positionBandBetween(ctx.eq.use('resistanceBand'), [p.handL, p.handR]);
  for (const s of sides) p[`handGripAxis${s}`] = v(0, 1, 0);
  return out(ctx, p, phase, 0.35 + 0.6 * d);
};

// ---------------------------------------------------------------------------
// Marches
// ---------------------------------------------------------------------------

/** Left knee drive on two level feet; `d` 0 is a symmetric stance. */
export function kneeDrive(
  d: number,
  base: number,
  trunk: Partial<BodyOptions> = {},
  high = 0.05,
): RigPose {
  const over = Math.min(1, d * 2.2);
  const p = body({ at: [-0.045 * over, TALL - 0.004 + base, 0], ...trunk });
  foot(p, 'R', [-0.098, base, 0], [-0.06, 0, 1], [-0.05, 0, 1]);
  const raise = lerp(-Math.PI / 2, Math.atan(high), d);
  if (d > 0.0005) {
    const bend = Math.sin(d * Math.PI * 0.5);
    leg(
      p,
      'L',
      [0.02, Math.sin(raise), Math.cos(raise)],
      [0.02, -1, lerp(0, 0.05, d) - 0.55 * Math.sin(d * Math.PI)],
      [0, 0.12 * bend, 1],
    );
    p.footL.y = Math.max(p.footL.y, base + 0.012 * Math.min(1, d * 8));
  } else foot(p, 'L', [0.098, base, 0], [0.06, 0, 1], [0.05, 0, 1]);
  return p;
}
/** Running arms: `d` +1 punches the right fist forward and the left elbow back. */
function runArms(p: RigPose, d: number) {
  for (const s of sides) {
    const f = s === 'R' ? d : -d;
    const a = f > 0 ? f * 0.95 : f * 0.85;
    arm(
      p,
      s,
      [0.14, -Math.cos(a), Math.sin(a)],
      mix([0.05, -1, 0.15], f > 0 ? [-0.12, 0.75, 0.65] : [0.02, -0.75, 0.65], Math.abs(f)),
    );
  }
}

const marchKneeLift: Motion = (ctx) => {
  const { d, phase } = setRep(ctx.cycle01);
  const p = kneeDrive(d, 0.002, {}, 0.42);
  handsOnHips(p);
  return out(ctx, p, phase, 0.35 + 0.6 * d);
};

const marchAlternating: Motion = (ctx, o) => {
  const c = ctx.cycle01;
  const h = (c * 2) % 1;
  const drive = (t: number, hold: number) => ramp(t, 0, 0.26) - ramp(t, hold, hold + 0.26);
  if (o.variant === 'cross_crawl' || o.variant === 'elbow_knee') {
    const d = drive(h, 0.46);
    const p = alternate(c, (t) => {
      const e = drive(t, 0.46);
      if (o.variant === 'elbow_knee') {
        const q = kneeDrive(
          e,
          0.002,
          {
            twist: 0.62 * e,
            side: 0,
            lean: 0.2 * e,
            hips: { twist: 0, lean: 0 },
            curve: -0.03 * e,
          },
          0.5,
        );
        handsBehindEars(q);
        return q;
      }
      const q = kneeDrive(
        e,
        0.002,
        { twist: 0.3 * e, lean: 0.07 * e, hips: { twist: 0, lean: 0 } },
        0.12,
      );
      const rest = q.handR.clone();
      arm(q, 'L', [0.2, -1, -0.45 * e], [0.1, -1, 0.15 + 0.2 * e]);
      const knee = q.pelvis.clone().add(v(0.1, 0.1, 0.44));
      hand(q, 'R', rest.lerp(knee, e), { elbow: [0.6, -0.7, -0.1] });
      return q;
    });
    const phase: Phase =
      o.variant === 'elbow_knee'
        ? h < 0.08
          ? 0
          : h < 0.26
            ? 1
            : h < 0.46
              ? 2
              : 3
        : c < 0.13
          ? 0
          : c < 0.25
            ? 1
            : c < 0.5
              ? 2
              : 3;
    return out(ctx, p, phase, 0.35 + 0.55 * d);
  }
  const d = drive(h, 0.7);
  const p = alternate(c, (t) => {
    const e = drive(t, 0.7);
    const q = kneeDrive(e, 0.002);
    runArms(q, e);
    return q;
  });
  return out(ctx, p, h < 0.14 ? 0 : h < 0.26 ? 1 : h < 0.7 ? 2 : 3, 0.35 + 0.5 * d);
};

/** Left knee with left arm, right with right, then left knee with right arm, right with left. */
const marchSwitch: Motion = (ctx) => {
  const c = ctx.cycle01;
  const beat = Math.min(3, Math.floor(c * 4));
  const t = c * 4 - beat;
  const d = ramp(t, 0, 0.36) - ramp(t, 0.6, 0.96);
  let p = kneeDrive(d, 0.002, {}, 0.1);
  const up: Side = beat < 2 ? 'L' : 'R';
  const a = lerp(-Math.PI / 2, 1.2, d);
  arm(p, up, [0.1, Math.sin(a), Math.cos(a)]);
  arm(p, up === 'L' ? 'R' : 'L', [0.12, -1, 0.02], [0.06, -1, 0.05]);
  if (beat % 2) p = mirrored(p);
  const phase: Phase = c < 0.42 ? 0 : c < 0.54 ? 1 : c < 0.92 ? 2 : 3;
  return out(ctx, p, phase, 0.35 + 0.5 * d);
};

const marchOnPad: Motion = (ctx, o) => {
  const { d, phase } = setRep(ctx.cycle01);
  const base = surface(ctx.eq, o);
  const p = stork({ base, drop: 0.012 });
  const a = lerp(-1.25, 0.04, d);
  leg(p, 'L', [0.05, Math.sin(a), Math.cos(a)], [0.03, -1, lerp(-0.45, 0.05, d)], [0, 0.1, 1]);
  runArms(p, d);
  return out(ctx, p, phase, 0.4 + 0.5 * d);
};

/** Step forward, drive the trailing knee and stop dead, then step back. */
const stepAndFreeze: Motion = (ctx) => {
  const c = ctx.cycle01;
  const step = ramp(c, 0, 0.18) - ramp(c, 0.78, 0.97);
  const travel = ramp(c, 0.04, 0.26) - ramp(c, 0.7, 0.95);
  const drive = ramp(c, 0.16, 0.34) - ramp(c, 0.66, 0.84);
  const start = -0.28;
  const length = 0.5;
  const lift = (x: number) => 0.09 * Math.sin(Math.PI * x);
  const p = body({
    at: [-0.05 * drive, TALL - 0.03 * Math.sin(travel * Math.PI) - 0.004, start + length * travel],
  });
  foot(p, 'R', [-0.098, 0.002 + lift(step), start + length * step], [0, 0, 1], [0, 0, 1]);
  const a = lerp(-1.45, 0.06, drive);
  if (drive > 0.001) {
    const planted = v(0.098, 0.06 * Math.min(1, travel * 2), start);
    leg(
      p,
      'L',
      [0.02, Math.sin(a), Math.cos(a)],
      [0.02, -1, 0.05 - 0.6 * Math.sin(drive * Math.PI)],
      [0, 0.1, 1],
    );
    p.footL.copy(planted.lerp(p.footL, Math.min(1, drive * 2.2)));
  } else foot(p, 'L', [0.098, 0.002 + 0.05 * travel, start], [0, -0.35 * travel, 1], [0, 0, 1]);
  runArms(p, drive);
  const phase: Phase = c < 0.18 ? 0 : c < 0.34 ? 1 : c < 0.66 ? 2 : 3;
  return out(ctx, p, phase, 0.35 + 0.55 * drive);
};

// ---------------------------------------------------------------------------
// Hinges and squats on one leg
// ---------------------------------------------------------------------------

/** Trunk hung from the standing (right) hip joint, so turning the pelvis pivots on that hip. */
function onRightHip(hip: Vec3, trunk: Omit<BodyOptions, 'at'>): RigPose {
  const probe = body({ at: [0, 0, 0], ...trunk });
  const at = v(...hip).addScaledVector(probe.pelvisRight!, -0.098);
  return body({ at: [at.x, at.y, at.z], ...trunk });
}

const hipAirplane: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  const base = surface(eq, o);
  const supported = o.variant === 'supported';
  const open = supported ? 0.75 : o.on ? 0.8 : 1;
  const turn = keyframes(c, [
    [0, 0],
    [0.1, 0],
    [0.42, open],
    [0.58, open],
    [0.88, -0.42],
  ]);
  const p = onRightHip([-0.01, 0.79 + base, -0.06], {
    lean: 1.34,
    twist: turn,
    neck: [-0.35, 0, 0],
  });
  foot(p, 'R', [0, base, 0], [0, 0, 1], [0, 0, 1]);
  leg(p, 'L', [0.02, -1, -0.02], [0.02, -1, -0.03], [0.02, -0.45, 1]);
  arms(p, [1, 0.12, 0.02]);
  if (supported) {
    const box = eq.use('plyoBox').root;
    box.position.set(-0.12, 0, 0.72);
    hand(p, 'R', [-0.2, 0.53, 0.52], {
      elbow: [0.6, 0.2, -0.6],
      flat: [0, 1, 0],
      fingers: [0, 0, 1],
    });
  }
  const phase: Phase = c < 0.1 ? 0 : c < 0.42 ? 1 : c < 0.58 ? 2 : 3;
  return out(ctx, p, phase, 0.55 + 0.35 * Math.abs(turn));
};

const storkHinge: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  const { d, phase } = setRep(c);
  const base = surface(eq, o);
  const reach = o.variant === 'reach_long';
  const block = o.variant === 'block_tap';
  const lean = reach ? 1.38 * d : (block ? 1.52 : 1.72) * d;
  const drop = reach ? 0.05 * d : (block ? 0.12 : 0.2) * d;
  const p = onRightHip([-0.02, 0.873 + base - drop, -0.12 * d], {
    lean,
    neck: [-0.35 * d, 0, 0],
    curve: reach ? 0 : -0.02 * d,
  });
  foot(p, 'R', [0, base, 0], [0, 0, 1], [0, 0, 1]);
  // The free leg goes from a raised knee to a long line behind the hips.
  const back = lerp(reach ? -1.25 : 0.02, -1.6, d);
  leg(
    p,
    'L',
    [0.04, Math.sin(back), Math.cos(back)],
    [0.02, -1, reach ? lerp(-0.35, 0, d) : 0],
    [0, 0.1 - 0.4 * d, 1],
  );
  if (reach) {
    const a = lerp(-1.4, 1.5, d);
    arms(p, [0.12, Math.sin(a), Math.cos(a)]);
  } else {
    const target = block ? v(0.03, 0.262, 0.34) : v(0.06, 0.03, 0.27);
    if (block) {
      const root = eq.use('yogaBlock').root;
      root.rotation.z = Math.PI / 2;
      root.position.set(0.105, 0.115, 0.34);
    }
    const hang = p.handL.clone();
    hand(p, 'L', hang.lerp(target, ramp(d, 0.35, 1)), { elbow: [0.5, 0, -0.6] });
    arm(p, 'R', mix([0.3, -1, 0], [0.75, -0.3, -0.35], d));
  }
  return out(ctx, p, phase, 0.35 + 0.6 * d);
};

const padSquat: Motion = (ctx, o) => {
  const { d, phase } = setRep(ctx.cycle01);
  const base = surface(ctx.eq, o);
  if (o.variant === 'single') {
    const p = stork({ base, drop: 0.012 + 0.15 * d, back: 0.07 * d, lean: 0.3 * d });
    leg(p, 'L', [0.05, -1, lerp(0.62, 1.25, d)], [0.03, -1, 0.3], [0, 0.15, 1]);
    arms(p, mix([0.3, -1, 0.1], [0.15, 0.05, 1], d), mix([0.25, -1, 0.25], [0.02, 0.05, 1], d));
    return out(ctx, p, phase, 0.4 + 0.5 * d);
  }
  const p = body({
    at: [0, TALL - 0.004 + base - 0.15 * d, -0.1 * d],
    lean: 0.36 * d,
    hips: { lean: 0.36 * d },
  });
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    foot(p, s, [m * 0.115, base, 0], [0, 0, 1], [m * 0.08, 0, 1]);
  }
  const a = lerp(-1.3, 0.3, d);
  arms(p, [0.1, Math.sin(a), Math.cos(a)]);
  return out(ctx, p, phase, 0.4 + 0.5 * d);
};

/** The whole body tips from the ankles like a rigid pole. */
const ankleSway: Motion = (ctx, o) => {
  const { d, phase } = sway(ctx.cycle01);
  const base = surface(ctx.eq, o);
  const a = d > 0 ? 0.15 * d : 0.09 * d;
  const ankle = base + 0.058;
  const p = body({ at: [0, ankle + 0.822 * Math.cos(a), 0.822 * Math.sin(a) - 0.005], lean: a });
  for (const s of sides)
    foot(p, s, [s === 'L' ? 0.105 : -0.105, base, -0.01], [0, 0, 1], [0, 0, 1]);
  arms(p, [0.1, -1, 0], [0.05, -1, 0.06]);
  return out(ctx, p, phase, 0.4 + 0.4 * Math.abs(d));
};

// ---------------------------------------------------------------------------
// Reaches and lunges around a clock face. The left foot stands, the right one travels.
// ---------------------------------------------------------------------------

type Tap = { x: number; z: number };
/** Clock points as the figure sees them: 12 ahead, 3 on its right. */
const point = (hour: number, r: number): Tap => {
  const a = (hour / 12) * TAU;
  return { x: -Math.sin(a) * r, z: Math.cos(a) * r };
};

/** Bends the left leg and stretches the right toes to a floor point. `d` 0 is a tall stance. */
function reachTap(to: Tap, d: number, base: number, squat = 0.16): RigPose {
  const behind = to.z < -0.1;
  const s = THREE.MathUtils.clamp(d, 0, 1);
  const p = body({
    at: [-0.055 - to.x * 0.05 * s, TALL + base - 0.02 - squat * s, (behind ? 0.02 : -0.09) * s],
    lean: (behind ? 0.42 : 0.1) * s,
    side: (to.x < -0.2 ? 0.1 : 0) * s,
    neck: [-0.2 * s, 0, 0],
  });
  foot(p, 'L', [0, base, 0], [0.05, 0, 1], [0.06, 0, 1]);
  const flat = Math.hypot(to.x, to.z);
  const away = v(to.x / flat, 0, to.z / flat);
  const toe = to.z < -0.2 ? away.clone() : v(away.x * 0.8, 0, Math.max(away.z, 0.75)).normalize();
  toe.y = -0.62;
  toe.normalize();
  const tip = v(to.x, 0.012, to.z);
  const tapped = tip.clone().addScaledVector(toe, -0.178);
  const home = v(-0.14, base + 0.1, 0.02);
  const at = home.clone().lerp(tapped, s);
  at.y += 0.02 * Math.sin(Math.PI * s);
  // Going round the standing foot rather than through it.
  if (to.x > 0.02) at.z += (behind ? -0.14 : 0.14) * Math.sin(Math.PI * s);
  // Reaching back, the toes point down and then behind instead of flipping over.
  const pitch = lerp(0.25, Math.PI - 0.67, s);
  const point =
    to.z < -0.2
      ? v(away.x * -Math.cos(pitch) * s, -Math.sin(pitch), Math.cos(pitch)).normalize()
      : v(0, -0.25, 1).lerp(toe, s).normalize();
  foot(p, 'R', at, [point.x, point.y, point.z], [away.x * 0.35 * s, 0.1, 1]);
  handsOnHips(p);
  return p;
}

const clockReach: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  const base = surface(eq, o);
  if (!o.on) eq.use('dotMat');
  const floor = o.on ? 0.002 : 0.012;
  const ground = Math.max(base, floor);
  const slots = (points: readonly Tap[], from = 0, to = 1) => {
    const u = THREE.MathUtils.clamp((c - from) / (to - from), 0, 0.9999) * points.length;
    const i = Math.floor(u);
    const t = u - i;
    return { i, d: ramp(t, 0, 0.44) - ramp(t, 0.54, 0.98), to: points[i] };
  };
  const single = (to: Tap) => {
    const { d, phase } = setRep(c);
    const p = reachTap(to, d, ground, 0.17);
    return out(ctx, p, phase, 0.4 + 0.55 * d);
  };
  switch (o.variant) {
    case 'compass': {
      const hours = [0, 1.5, 3, 4.5, 6, 7.5, 9, 10.5];
      // 9 o'clock crosses the standing leg, so it lands a little ahead of the dot.
      const s = slots(
        hours.map((h) => (h === 9 ? { x: 0.42, z: 0.32 } : point(h, h % 3 === 0 ? 0.57 : 0.48))),
      );
      return out(ctx, reachTap(s.to, s.d, ground), quarter(c), 0.4 + 0.5 * s.d);
    }
    case 'pad_compass': {
      const s = slots([point(0, 0.56), point(3, 0.58), point(6, 0.52)], 0.1, 0.92);
      const phase: Phase = c < 0.1 ? 0 : c < 0.373 ? 1 : c < 0.92 ? 2 : 3;
      return out(ctx, reachTap(s.to, s.d, base), phase, 0.4 + 0.5 * s.d);
    }
    case 'back_out':
      return single(point(4.5, 0.72));
    case 'back_cross':
      return single(point(7.5, 0.5));
    case 'y': {
      const s = slots([point(0, 0.66), point(4.5, 0.7), point(7.5, 0.5)], 0, 0.93);
      const p = reachTap(s.to, s.d, ground, 0.17);
      return out(ctx, p, c >= 0.93 ? 3 : (s.i as Phase), 0.4 + 0.5 * s.d);
    }
    case 'side': {
      const { d, phase } = setRep(c);
      const p = reachTap(point(3, 0.7), d, base, 0.17);
      for (const s of sides) handOn(p, s, 'chest', [0.02, -0.12, 0.3], { elbow: [0.8, -0.6, 0] });
      return out(ctx, p, phase, 0.4 + 0.55 * d);
    }
    default:
      return single(point(0, 0.68));
  }
};

const clockLunge: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  const loaded = o.variant === 'dumbbells';
  const steps: readonly Tap[] = [
    { x: -0.1, z: 0.68 },
    { x: -0.74, z: 0.02 },
    { x: -0.15, z: -0.7 },
    { x: 0.3, z: 0.56 },
  ].slice(0, loaded ? 3 : 4);
  const span = loaded ? 0.9 : 1;
  const u = Math.min(0.9999, c / span) * steps.length;
  const i = Math.floor(u);
  const t = u - i;
  const travel = c >= span ? 0 : ramp(t, 0.02, 0.32) - ramp(t, 0.6, 0.94);
  const sink = c >= span ? 0 : ramp(t, 0.14, 0.44) - ramp(t, 0.52, 0.86);
  const to = steps[i];
  const home = v(-0.1, 0.002, 0);
  const at = home.clone().lerp(v(to.x, 0.002, to.z), travel);
  at.y += 0.08 * Math.sin(Math.PI * travel);
  const lateral = i === 1;
  const reverse = i === 2;
  const cross = i === 3;
  const share = lateral ? 0.8 : cross ? 0.55 : 0.5;
  const p = body({
    at: [
      (at.x + 0.1) * share,
      TALL - 0.004 - (lateral ? 0.33 : 0.34) * sink - 0.03 * travel,
      at.z * share - (lateral ? 0.16 * sink : 0),
    ],
    lean: (lateral ? 0.5 : 0.1) * sink,
    neck: [lateral ? -0.3 * sink : 0, 0, 0],
  });
  // Standing foot stays put; its heel only leaves the floor when the other foot is ahead of it.
  const heel = i === 0 || cross ? sink : 0;
  foot(p, 'L', [0.1, 0.002 + 0.11 * heel, 0.03 * heel], [0.05, -0.66 * heel, 1], [0.05, 0, 1]);
  if (reverse) {
    foot(p, 'R', [at.x, at.y + 0.11 * travel, at.z], [0, -0.7 * travel, 1], [0, -0.1, 1]);
  } else foot(p, 'R', at, [lateral ? -0.12 : cross ? 0.12 : 0, 0, 1], [lateral ? -0.3 : 0, 0, 1]);
  if (loaded) {
    // On the side lunge the weights hang in front, either side of the bent leg.
    const front = lateral ? 1.2 * travel : 0;
    arm(p, 'L', [lateral ? lerp(0.1, -0.35, sink) : 0.1, -1, front], [0.04, -1, front + 0.04]);
    arm(p, 'R', [lateral ? lerp(0.1, 0.4, sink) : 0.1, -1, front], [0.04, -1, front + 0.04]);
    clampPoseArms(p);
    eq.dumbbellL.visible = eq.dumbbellR.visible = true;
    syncDualDumbbellsToGrip(p, eq.dumbbellL, eq.dumbbellR, V_Z, V_Z);
  } else {
    for (const s of sides) handOn(p, s, 'chest', [0.03, -0.13, 0.26], { elbow: [0.8, -0.6, 0] });
  }
  const phase = (c >= span ? 3 : i) as Phase;
  return out(ctx, p, phase, 0.35 + 0.6 * sink);
};

// ---------------------------------------------------------------------------
// Walking on the track
// ---------------------------------------------------------------------------

/**
 * One foot of a walk seen from the moving body: on the ground it drifts back with the track, then
 * swings forward. `u` 0 is heel strike. Returns metres ahead of the hips and the swing 0..1.
 */
export function gait(u: number, step: number, ground = 0.6): { z: number; swing: number } {
  const t = ((u % 1) + 1) % 1;
  if (t < ground) return { z: step * 2 * (ground / 2 - t), swing: 0 };
  const s = (t - ground) / (1 - ground);
  // Leaves and lands moving with the track, so the foot never skids.
  const end = step * ground;
  const m = -step * 2 * (1 - ground);
  const s2 = s * s;
  const s3 = s2 * s;
  const z =
    -end * (2 * s3 - 3 * s2 + 1) + m * (s3 - 2 * s2 + s) + end * (3 * s2 - 2 * s3) + m * (s3 - s2);
  return { z, swing: s };
}

/** Track speed is a whole number of stripe gaps (0.45 m) per loop so it loops cleanly. */
export function walkTrack(eq: EquipmentSet, cycle01: number, gaps: number, back = false) {
  showTurfTrack(eq, { scrollCycle: cycle01 * gaps, scrollDir: back ? 1 : -1 });
}

const balanceWalk: Motion = (ctx, o) => {
  const { cycle01, eq } = ctx;
  const kind = o.variant ?? 'tandem';
  const back = kind === 'tandem_back';
  const inLine = kind.startsWith('tandem');
  const relaxed = kind === 'relaxed';
  const heels = kind === 'heels';
  const toes = kind === 'toes';
  const gaps = relaxed ? 2 : 1;
  walkTrack(eq, cycle01, gaps, back);
  const step = (gaps * 0.45) / 2;
  const c = back ? 1 - cycle01 : cycle01;
  const rise = toes ? 0.085 : 0;
  const p = body({
    at: [
      inLine ? 0 : 0.018 * Math.sin(c * TAU + 0.4),
      TALL - (relaxed ? 0.022 : 0.016) + rise + 0.006 * Math.cos(c * TAU * 2),
      0,
    ],
    lean: heels ? 0.04 : relaxed ? 0.02 : 0,
    twist: relaxed ? -0.08 * Math.cos(c * TAU) : 0,
    hips: { twist: 0 },
    neck: kind === 'tandem_eyes_closed' ? [0.04, 0, 0] : [0, 0, 0],
  });
  const feet = { L: gait(c, step), R: gait(c + 0.5, step) };
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    const g = feet[s];
    const up = Math.sin(Math.PI * g.swing);
    const x = inLine ? m * (0.006 + 0.13 * up) : m * 0.08;
    // Heel off late on the ground, toes up on landing.
    let pitch = relaxed ? 0.18 * ramp(g.z, step * 0.2, step * 0.6) * (g.swing ? up : 1) : 0;
    let y = 0.002 + (relaxed ? 0.06 : 0.05) * up;
    if (relaxed && !g.swing) {
      const off = ramp(-g.z, step * 0.25, step * 0.6);
      pitch -= 0.35 * off;
      y += 0.06 * off;
    } else if (relaxed) {
      const off = 1 - ramp(g.swing, 0, 0.5);
      pitch -= 0.35 * off;
      y += 0.06 * off;
    }
    if (heels) {
      pitch = 0.42;
      y += 0.022;
    }
    if (toes) {
      pitch = -0.72;
      y += 0.102;
    }
    foot(p, s, [x, y, g.z - (toes ? 0.05 : heels ? 0.03 : 0)], [0, pitch, 1], [m * 0.04, 0, 1]);
  }
  if (relaxed) {
    const a = 0.32 * Math.cos(c * TAU);
    arm(p, 'L', [0.1, -1, -a], [0.05, -1, 0.18 - a]);
    arm(p, 'R', [0.1, -1, a], [0.05, -1, 0.18 + a]);
  } else if (kind === 'tandem') arms(p, [1, -0.12, 0.05]);
  else if (back) arms(p, [0.62, -0.85, 0.02], [0.7, -0.7, 0.15]);
  else if (kind === 'tandem_eyes_closed') arms(p, [0.35, -0.95, 0.35], [0.3, -0.05, 1]);
  else if (toes) handsOnHips(p);
  else arms(p, [0.2, -1, 0.05], [0.12, -0.9, 0.5]);
  return out(ctx, p, quarter(cycle01), 0.6);
};

export const BALANCE = {
  balance_hold: storkHold,
  balance_tandem_hold: tandemHold,
  balance_toe_stance: toeStanceHold,
  balance_foot_control: footControl,
  balance_overhead_reach: storkOverheadReach,
  balance_head_moves: storkHeadMoves,
  balance_kettlebell_orbit: storkKettlebellOrbit,
  balance_dumbbell_press: storkDumbbellPress,
  balance_ball_toss: storkBallToss,
  balance_ball_moves: storkBallMoves,
  balance_band_pull_apart: storkBandPullApart,
  march_knee_lift: marchKneeLift,
  march_alternating: marchAlternating,
  march_switch: marchSwitch,
  march_pad_knee_drive: marchOnPad,
  march_step_freeze: stepAndFreeze,
  balance_hip_airplane: hipAirplane,
  balance_hinge: storkHinge,
  balance_pad_squat: padSquat,
  balance_ankle_sway: ankleSway,
  balance_clock_reach: clockReach,
  balance_clock_lunge: clockLunge,
  balance_walk: balanceWalk,
} satisfies Record<string, Motion>;
