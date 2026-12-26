import type * as THREE from 'three';
import { keyframes, positionBandBetween } from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import {
  allFours,
  arm,
  arms,
  armsCrossed,
  benchSit,
  breath,
  foot,
  goRep,
  hand,
  handOn,
  handsOnHips,
  leg,
  legWorld,
  lerp,
  longSit,
  loopPath,
  mat,
  mix,
  out,
  quarter,
  ramp,
  setRep,
  sides,
  stand,
  sway,
  tallKneel,
  TAU,
  v,
  type Motion,
  type Phase,
  type Vec3,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';

// ---------------------------------------------------------------------------
// Ankles
// ---------------------------------------------------------------------------

/** Middle of the ball of the foot, on the sole (`top` 0) or over the laces. */
function forefoot(p: RigPose, s: Side, top = 0): THREE.Vector3 {
  const { sole, toeDir, instep } = solveRig(p)[s];
  return sole.clone().addScaledVector(toeDir, 0.11).addScaledVector(instep, top);
}

const bandedAnkle: Motion = (ctx, o) => {
  const { eq } = ctx;
  mat(eq);
  const { d: away, phase } = goRep(ctx.cycle01);
  const pull = 1 - away;
  const kind = o.variant ?? 'dorsiflexion';
  const p = longSit(kind === 'plantarflexion' ? -0.04 : -0.16);
  leg(p, 'R', [0.05, 0.72, 1], [0.05, -1.05, 0.55], [0, 0, 1]);
  const toe: Vec3 =
    kind === 'dorsiflexion'
      ? mix([0, 0.55, 0.85], [0, 1, -0.3], pull)
      : kind === 'plantarflexion'
        ? mix([0, 1, -0.3], [0, 0.45, 0.9], pull)
        : kind === 'inversion'
          ? mix([0.1, 1, 0.05], [-0.72, 0.8, 0.2], pull)
          : mix([-0.1, 1, 0.05], [0.72, 0.8, 0.05], pull);
  legWorld(p, 'L', [0.06, -0.02, 1], [0.03, -0.02, 1], toe);
  const band = eq.use('resistanceBand');
  if (kind === 'plantarflexion') {
    for (const s of sides) handOn(p, s, 'chest', [0.04, -0.3, 0.32], { elbow: [0.6, -0.4, -0.7] });
    const ball = forefoot(p, 'L', -0.012);
    const side = v(0.055, 0, 0);
    positionBandBetween(band, [p.handL, ball.clone().add(side), ball.clone().sub(side), p.handR]);
  } else {
    for (const s of sides) {
      hand(p, s, [s === 'L' ? 0.27 : -0.27, 0.035, -0.62], {
        elbow: [0.4, 0, -0.9],
        flat: [0, 1, 0],
        fingers: [s === 'L' ? 0.4 : -0.4, 0, -1],
      });
    }
    const anchor =
      kind === 'dorsiflexion'
        ? v(0.1, 0.05, 1.05)
        : v(kind === 'inversion' ? 0.85 : -0.62, 0.1, 0.56);
    const wrap = forefoot(p, 'L', kind === 'dorsiflexion' ? 0.06 : 0.03);
    if (kind === 'dorsiflexion') {
      const side = v(0.052, 0, 0);
      const low = forefoot(p, 'L', -0.01);
      positionBandBetween(band, [
        anchor,
        low.clone().add(side),
        wrap.clone().add(side),
        wrap.clone().sub(side),
        anchor,
      ]);
    } else {
      wrap.x += kind === 'inversion' ? -0.055 : 0.055;
      const over = forefoot(p, 'L', 0.065);
      positionBandBetween(band, [anchor, over, wrap, forefoot(p, 'L', -0.012), anchor]);
    }
  }
  return out(ctx, p, phase, 0.35 + 0.6 * pull);
};

/** Toe direction for an ankle circle: up toward the shin, inward, pointed, outward. */
function ankleCircle(shin: Vec3, c: number, s: Side, inwardFirst: boolean): Vec3 {
  const a = c * TAU - Math.PI / 4;
  const along = v(...shin).normalize();
  const up = v(1, 0, 0).cross(along).normalize();
  if (up.dot(v(0, 0.4, 1)) < 0) up.negate();
  const inward = (s === 'L' ? -1 : 1) * (inwardFirst ? 1 : -1) * Math.sin(a);
  const toe = up
    .addScaledVector(along, 0.32 - 0.85 * Math.cos(a))
    .add(v(0.62 * inward, 0, 0))
    .normalize();
  return [toe.x, toe.y, toe.z];
}

const ankleCircles: Motion = (ctx, o) => {
  const c = ctx.cycle01;
  if (o.variant === 'standing') {
    const p = stand({ at: [0.06, 0.876, 0] });
    foot(p, 'R', [-0.03, 0.002, 0], [-0.08, 0, 1], [-0.05, 0, 1]);
    const shin: Vec3 = [0, -1, 0.12];
    legWorld(p, 'L', [0.06, -0.9, 0.6], shin, ankleCircle(shin, c, 'L', false));
    handsOnHips(p);
    return out(ctx, p, quarter(c), 0.6);
  }
  mat(ctx.eq);
  const p = longSit(-0.1, 0.03);
  const shin: Vec3 = [0, -0.2, 1];
  legWorld(p, 'L', [0.02, 0.72, 0.8], shin, ankleCircle(shin, c, 'L', true));
  // Both hands cradle the thigh just above the knee.
  hand(p, 'L', [0.19, 0.3, -0.13], { elbow: [0.8, -0.2, -0.5] });
  hand(p, 'R', [0.04, 0.28, -0.13], { elbow: [0.8, -0.2, -0.5] });
  return out(ctx, p, quarter(c), 0.6);
};

/** Seated on a bench with both feet flat; the front of one foot barely lifts. */
const seatedToeControl: Motion = (ctx) => {
  const c = ctx.cycle01;
  const p = benchSit(ctx.eq, 0.12);
  const lift = keyframes(c, [
    [0, 0],
    [0.2, 0],
    [0.3, 1],
    [0.48, 1],
    [0.58, 0],
    [0.72, 0],
    [0.82, 0.8],
    [0.94, 0.8],
  ]);
  foot(p, 'L', [0.14, 0.002, 0.46], [0.06, 0.16 * lift, 1], [0.05, 0.3, 1]);
  for (const s of sides) handOn(p, s, 'hips', [0.05, 0.075, 0.28], { elbow: [0.6, 0, -0.8] });
  return out(ctx, p, quarter(c), 0.5 + 0.3 * lift);
};

// ---------------------------------------------------------------------------
// Hips on hands and knees
// ---------------------------------------------------------------------------

const hydrant: Motion = (ctx) => {
  mat(ctx.eq);
  const { d, phase } = goRep(ctx.cycle01);
  const up = 1 - d;
  const p = allFours({ side: -0.03 * up });
  const a = up * 1.38;
  legWorld(p, 'L', [Math.sin(a), -Math.cos(a), 0.04], [0.06 * up, 0.05, -1], [0, -0.7, -0.5]);
  return out(ctx, p, phase, 0.35 + 0.6 * up);
};

/** Bent-knee kick back: `a` is how far the thigh has swung from vertical. */
function kickBack(p: RigPose, a: number) {
  const thigh: Vec3 = [0.02, -Math.cos(a), -Math.sin(a)];
  legWorld(p, 'L', thigh, [0.01, Math.sin(a), -Math.cos(a)], thigh);
}

const donkeyKick: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  if (o.variant === 'pulses') {
    const d = keyframes(c, [
      [0, 0],
      [0.1, 0],
      [0.3, 1],
      [0.4, 0.84],
      [0.5, 1],
      [0.6, 0.84],
      [0.7, 1],
      [0.94, 0],
    ]);
    const p = allFours({});
    kickBack(p, 1.72 * d);
    const phase: Phase = c < 0.1 ? 0 : c < 0.3 ? 1 : c < 0.72 ? 2 : 3;
    return out(ctx, p, phase, 0.35 + 0.6 * d);
  }
  const { d, phase } = goRep(c);
  const p = allFours({});
  kickBack(p, lerp(1.66, 0.12, d));
  // From the arch of the working foot to the knee that stays down.
  const rig = solveRig(p);
  const { sole, instep, toeDir } = rig.L;
  const { knee } = rig.R;
  const arch = sole.clone().addScaledVector(instep, -0.012).addScaledVector(toeDir, 0.015);
  const edge = v(0.068, 0, 0);
  positionBandBetween(eq.use('resistanceBand'), [
    knee.clone().add(v(0.05, -0.045, 0.02)),
    arch.clone().sub(edge).addScaledVector(toeDir, 0.03),
    arch.clone().add(edge),
    arch.clone().sub(edge).addScaledVector(toeDir, -0.03),
    knee.clone().add(v(-0.05, -0.045, 0.02)),
  ]);
  return out(ctx, p, phase, 0.35 + 0.6 * (1 - d));
};

const straightLegSweep: Motion = (ctx) => {
  mat(ctx.eq);
  const { d, phase } = setRep(ctx.cycle01);
  const p = allFours({ at: [-0.28, 0.505, -0.1] });
  const a = d * 1.5;
  const line: Vec3 = [Math.sin(a) + 0.04, 0.02 - 0.1 * d, -Math.cos(a)];
  legWorld(p, 'L', line, line, mix([0, -0.9, -0.35], [0.1, -0.35, 1], d));
  return out(ctx, p, phase, 0.45 + 0.45 * d);
};

const allFoursHipCircle: Motion = (ctx) => {
  mat(ctx.eq);
  const c = ctx.cycle01;
  const thigh = loopPath(c, [
    [0.1, -0.72, 0.72],
    [1, -0.12, 0.1],
    [0.72, 0.14, -0.72],
    [0.08, -0.22, -1],
  ]);
  const shin = loopPath(c, [
    [0.05, 0.05, -1],
    [0.12, 0, -1],
    [0.3, 0.75, -0.6],
    [0.02, 0.62, -0.78],
  ]);
  const p = allFours({});
  legWorld(p, 'L', thigh, shin, [thigh[0] * 0.5, thigh[1] - 0.4, thigh[2] * 0.4 - 0.3]);
  return out(ctx, p, quarter(c), 0.65);
};

const wallHipCircle: Motion = (ctx) => {
  const { cycle01: c, eq } = ctx;
  const wall = eq.use('studioWall').root;
  wall.rotation.y = Math.PI / 2;
  wall.position.set(-0.13, 0, 0.1);
  const face = -0.525;
  const p = stand({ at: [-0.02, 0.88, 0] });
  foot(p, 'R', [-0.1, 0.002, 0], [-0.05, 0, 1], [-0.05, 0, 1]);
  const thigh = loopPath(c, [
    [0.05, 0.25, 1],
    [1, 0, 0.12],
    [0.62, -0.55, -0.55],
    [0.05, -1, -0.32],
  ]);
  const shin = loopPath(c, [
    [0, -1, 0.02],
    [0.05, -1, -0.05],
    [0.35, -0.12, -0.95],
    [0.02, -0.62, -0.78],
  ]);
  legWorld(p, 'L', thigh, shin, [
    thigh[0] * 0.6,
    0.1 - 0.3 * Math.max(0, -thigh[2]),
    thigh[2] + 0.35,
  ]);
  hand(p, 'R', [face + 0.012, 1.18, 0.16], {
    elbow: [0.4, -0.8, -0.4],
    flat: [1, 0, 0],
    fingers: [0, 1, 0.3],
  });
  handOn(p, 'L', 'hips', [0.17, 0.09, 0.0], { elbow: [0.9, 0.05, -0.45] });
  return out(ctx, p, quarter(c), 0.65);
};

// ---------------------------------------------------------------------------
// Neck, shoulder blades, shoulders, upper back
// ---------------------------------------------------------------------------

const neckCircle: Motion = (ctx) => {
  const c = ctx.cycle01;
  const neck = loopPath(c, [
    [0.72, 0, 0],
    [0.32, 0.22, 1],
    [-0.55, 0, 0],
    [0.32, -0.22, -1],
  ]);
  const p = stand({ neck });
  arms(p, [0.16, -1, 0], [0.08, -1, 0.08]);
  return out(ctx, p, quarter(c), 0.55);
};

const bladeCircle: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  // Up, back, down, forward.
  const a = c * TAU - Math.PI / 4;
  const lift = 0.01 + 0.045 * Math.cos(a);
  const reach = 0.005 - 0.04 * Math.sin(a);
  const wall = o.variant === 'wall';
  const p = stand({ at: [0, 0.88, wall ? -reach : 0] });
  for (const s of sides) {
    p[`shoulderLift${s}`] = lift;
    p[`shoulderProtract${s}`] = reach;
  }
  if (wall) {
    const root = eq.use('studioWall').root;
    root.rotation.y = Math.PI;
    root.position.set(0, 0, 0.545 - 0.395);
    for (const s of sides) {
      foot(p, s, [s === 'L' ? 0.1 : -0.1, 0.002, 0], [0, 0, 1], [0, 0, 1]);
      arm(p, s, [0, 0, 1]);
      p[`handPosture${s}`] = 'flat';
      p[`handPalmNormal${s}`] = v(0, 0, -1);
      p[`handForward${s}`] = v(0, 1, 0);
    }
  } else arms(p, [0.1, -1, 0.02], [0.08, -1, 0.05]);
  return out(ctx, p, quarter(c), 0.6);
};

const shoulderCircle: Motion = (ctx) => {
  const c = ctx.cycle01;
  const p = stand({});
  const reach = loopPath(
    c,
    [
      [0.12, -1, 0.05],
      [0.02, -0.15, 1],
      [0.06, 1, 0.18],
      [0.3, 1, -0.25],
      [0.85, 0.25, -0.75],
      [0.3, -0.85, -0.7],
    ],
    0,
  );
  arm(p, 'L', reach);
  arm(p, 'R', [0.2, -1, 0.02], [0.14, -0.95, 0.35]);
  const phase: Phase = c < 0.36 ? 0 : c < 0.56 ? 1 : c < 0.86 ? 2 : 3;
  return out(ctx, p, phase, 0.65);
};

const swimmerHover: Motion = (ctx) => {
  const { d, phase } = setRep(ctx.cycle01);
  const p = stand({ curve: 0.006 });
  const a = lerp(Math.PI / 2 - 0.1, -0.95, Math.min(1, d * 1.5));
  const tuck = ramp(d, 0.55, 1);
  const wide: Vec3 = [Math.cos(a), Math.sin(a), 0.02 - 0.2 * Math.min(1, d * 1.5)];
  arms(p, mix(wide, [0.42, -0.8, -0.42], tuck), mix(wide, [-0.72, -0.05, -0.62], tuck));
  return out(ctx, p, phase, 0.5 + 0.3 * d);
};

const upperBackCircle: Motion = (ctx, o) => {
  const c = ctx.cycle01;
  const [lean, side, twist] = loopPath(c, [
    [0.42, 0, 0],
    [0.1, 0.26, 0.62],
    [-0.26, 0, 0],
    [0.1, -0.26, -0.62],
  ]);
  const trunk = {
    lean,
    side,
    twist,
    hips: { lean: 0, side: 0, twist: 0 },
    curve: lean > 0 ? -0.13 * lean : -0.2 * lean,
    neck: [lean * 0.7, 0, 0] as Vec3,
  };
  const kneel = o.variant === 'kneeling';
  if (kneel) mat(ctx.eq);
  const p = kneel ? tallKneel(trunk) : stand(trunk);
  armsCrossed(p);
  return out(ctx, p, quarter(c), 0.6);
};

// ---------------------------------------------------------------------------
// Forearms, wrists, elbows
// ---------------------------------------------------------------------------

/** A straight arm in front, the other hand drawing the bent hand back. */
const seatedWristStretch: Motion = (ctx, o) => {
  const c = ctx.cycle01;
  const b = breath(c);
  const p = benchSit(ctx.eq, 0, b * 0.01, {
    twist: 0.25,
    hips: { twist: 0 },
    neck: [0.15, 0, -0.15],
  });
  const flexor = o.variant !== 'extensor';
  arm(p, 'L', [-0.52, flexor ? -0.02 : -0.1, 1]);
  p.handPostureL = 'flat';
  p.handPalmNormalL = v(0, flexor ? -0.35 : 0.3, flexor ? -1 : 1).normalize();
  p.handForwardL = v(0, -1, flexor ? 0.35 : -0.55).normalize();
  const fingers = p.handL
    .clone()
    .addScaledVector(p.handForwardL, 0.075)
    .add(v(-0.02, 0, flexor ? 0.05 : 0.055));
  hand(p, 'R', fingers, {
    elbow: [0.8, -0.6, 0.1],
    flat: [0, flexor ? 0.35 : 0.3, 1],
    fingers: [1, 0, 0],
  });
  return out(ctx, p, quarter(c), 0.55 + 0.2 * b);
};

/** Forearm level in front of a pinned elbow. */
function elbowsAtRibs(p: RigPose, s: Side) {
  arm(p, s, [0.12, -1, 0.02], [0.02, 0.02, 1]);
}

const forearmTurns: Motion = (ctx) => {
  const { d, phase } = sway(ctx.cycle01);
  const p = stand({});
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    elbowsAtRibs(p, s);
    // Palm up at +1, palm down at -1, thumbs up in between.
    const a = d * 1.45;
    p[`handPosture${s}`] = 'flat';
    p[`handPalmNormal${s}`] = v(m * Math.cos(a), -Math.sin(a), 0);
    p[`handForward${s}`] = v(0, 0, 1);
  }
  return out(ctx, p, phase, 0.4 + 0.4 * Math.abs(d));
};

const wristCircles: Motion = (ctx, o) => {
  const c = ctx.cycle01;
  const p = stand({});
  const a = c * TAU - Math.PI / 4;
  const single = o.variant === 'single';
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    if (single && s === 'R') continue;
    elbowsAtRibs(p, s);
    // Palms face up: flexion lifts the fingers, extension drops them.
    const fingers = v(m * 0.62 * Math.sin(a), 0.95 * Math.cos(a), 1).normalize();
    p[`handPosture${s}`] = 'flat';
    p[`handForward${s}`] = fingers;
    p[`handPalmNormal${s}`] = v(0, -1, 0).addScaledVector(fingers, fingers.y).normalize();
  }
  if (single) {
    const grip = p.handL.clone().add(v(0, 0, -0.085));
    hand(p, 'R', grip.add(v(-0.03, -0.015, 0)), { elbow: [0.7, -0.8, 0.1] });
    p.handGripAxisR = v(0, 0, 1);
  }
  return out(ctx, p, quarter(c), 0.6);
};

const elbowCircles: Motion = (ctx) => {
  const c = ctx.cycle01;
  const p = stand({});
  const flex = ramp(c, 0, 0.32) - ramp(c, 0.48, 0.84);
  const turn = ramp(c, 0.32, 0.48) - ramp(c, 0.84, 1);
  const a = lerp(0.06, 2.45, flex);
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    arm(p, s, [0.1, -1, 0.02], [0.05, -Math.cos(a), Math.sin(a)]);
    const back = v(0, -Math.sin(a), -Math.cos(a));
    p[`handPosture${s}`] = 'flat';
    p[`handForward${s}`] = v(0, -Math.cos(a), Math.sin(a));
    p[`handPalmNormal${s}`] = back.applyAxisAngle(p[`handForward${s}`]!, m * turn * 2.9);
  }
  const phase: Phase = c < 0.32 ? 0 : c < 0.48 ? 1 : c < 0.84 ? 2 : 3;
  return out(ctx, p, phase, 0.4 + 0.45 * flex);
};

export const JOINTS = {
  ankle_banded: bandedAnkle,
  ankle_circles: ankleCircles,
  toe_control_seated: seatedToeControl,
  quadruped_hydrant: hydrant,
  quadruped_kick_back: donkeyKick,
  quadruped_leg_sweep: straightLegSweep,
  quadruped_hip_circle: allFoursHipCircle,
  hip_circle_wall: wallHipCircle,
  neck_circle: neckCircle,
  blade_circle: bladeCircle,
  shoulder_circle: shoulderCircle,
  shoulder_swimmer_hover: swimmerHover,
  upper_back_circle: upperBackCircle,
  wrist_stretch_seated: seatedWristStretch,
  forearm_turns: forearmTurns,
  wrist_circles: wristCircles,
  elbow_circles: elbowCircles,
} satisfies Record<string, Motion>;
