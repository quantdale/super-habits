import { keyframes } from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import {
  ankleAt,
  arm,
  armsCrossed,
  benchSit,
  body,
  breath,
  cadence,
  foot,
  hand,
  handOn,
  legWorld,
  lerp,
  longSit,
  loopPath,
  mat,
  MAT,
  out,
  quarter,
  ramp,
  setRep,
  sides,
  v,
  type BodyOptions,
  type Motion,
  type Phase,
  type Vec3,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';

/** Breathing seats and stretches done sitting on the floor or a bench. */

// ---------------------------------------------------------------------------
// Cross-legged
// ---------------------------------------------------------------------------

/** Shins crossed in front, left in front of right, knees low. */
function crossLegged(o: Partial<BodyOptions> = {}): RigPose {
  const p = body({ at: [0, 0.13, -0.12], hips: { lean: 0, side: 0, twist: 0 }, ...o });
  legWorld(p, 'L', [0.68, -0.03, 0.73], [-0.96, -0.09, 0.05], [-0.55, 0, 0.85]);
  legWorld(p, 'R', [0.74, -0.03, 0.55], [-0.96, -0.09, -0.12], [-0.55, 0, 0.85]);
  return p;
}

/** Hands resting on the thighs, `down` of the way from hip to knee. */
function handsOnThighs(p: RigPose, down: number, palmUp = false) {
  for (const s of sides) {
    const { hip, knee } = solveRig(p)[s];
    const at = hip
      .clone()
      .lerp(knee, down)
      .add(v(0, palmUp ? 0.092 : 0.08, 0));
    const ahead = knee.clone().sub(hip).normalize();
    hand(p, s, at, {
      elbow: [0.7, -0.6, -0.5],
      flat: [0, palmUp ? -1 : 1, 0],
      fingers: [ahead.x, ahead.y, ahead.z],
    });
  }
}

const seatedBreathing: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  const sit = (full: number) =>
    crossLegged({ curve: -0.008 + 0.022 * full, neck: [0.06 * (1 - full), 0, 0] });
  switch (o.variant) {
    case '4_7_8': {
      const { full, beat } = cadence(c, [4, 7, 8, 0.8]);
      const p = sit(full);
      for (const s of sides) p[`shoulderLift${s}`] = 0.012 * full;
      // One hand on the belly, one on the chest.
      handOn(p, 'L', 'chest', [-0.02, -0.29, 0.13 + 0.02 * full], {
        elbow: [0.9, -0.4, -0.3],
        flat: [0, 0, 1],
        fingers: [-1, 0, 0],
      });
      handOn(p, 'R', 'chest', [-0.03, -0.06, 0.155 + 0.008 * full], {
        elbow: [0.8, -0.6, 0],
        flat: [0, 0, 1],
        fingers: [1, 0.2, 0],
      });
      return out(ctx, p, beat, 0.25 + 0.3 * full);
    }
    case 'coherence': {
      const full = ramp(c, 0, 0.5) - ramp(c, 0.5, 1);
      const p = sit(full);
      for (const s of sides) p[`shoulderLift${s}`] = 0.01 * full;
      handsOnThighs(p, 0.92);
      const phase: Phase = c < 0.05 ? 0 : c < 0.46 ? 1 : c < 0.54 ? 2 : 3;
      return out(ctx, p, phase, 0.25 + 0.25 * full);
    }
    case 'unwind': {
      // Shoulders up, back and down, then the chin draws a half circle along the chest.
      const up = ramp(c, 0.02, 0.16) - ramp(c, 0.24, 0.42);
      const back = ramp(c, 0.12, 0.26) - ramp(c, 0.34, 0.5);
      const nod = ramp(c, 0.44, 0.54) - ramp(c, 0.86, 0.98);
      const turn = keyframes(c, [
        [0, 0],
        [0.46, 0],
        [0.58, 1],
        [0.8, -1],
        [0.94, 0],
      ]);
      const p = crossLegged({
        neck: [0.55 * nod - 0.1 * Math.abs(turn), 0.24 * turn, 0.62 * turn],
      });
      for (const s of sides) {
        p[`shoulderLift${s}`] = 0.055 * up - 0.02 * back;
        p[`shoulderProtract${s}`] = 0.03 * up - 0.06 * back;
      }
      handsOnThighs(p, 0.88);
      const phase: Phase = c < 0.18 ? 0 : c < 0.46 ? 1 : c < 0.88 ? 2 : 3;
      return out(ctx, p, phase, 0.25 + 0.35 * up);
    }
    default: {
      const { full, beat } = cadence(c, [4, 4, 4, 4]);
      const p = sit(full);
      for (const s of sides) p[`shoulderLift${s}`] = 0.01 * full;
      handsOnThighs(p, 0.55, true);
      return out(ctx, p, beat, 0.25 + 0.3 * full);
    }
  }
};

const crossedSideBend: Motion = (ctx) => {
  mat(ctx.eq);
  const b = breath(ctx.cycle01);
  const p = crossLegged({ side: 0.5 + 0.02 * b, curve: 0.005, neck: [0, 0.1, -0.15] });
  hand(p, 'L', [0.52, 0.036, -0.14], {
    elbow: [1, 0.2, -0.4],
    flat: [0, 1, 0],
    fingers: [1, 0, 0.2],
  });
  arm(p, 'R', [-0.2, 1, 0.06], [-0.55, 0.85, 0.06]);
  p.shoulderLiftR = 0.03;
  return out(ctx, p, quarter(ctx.cycle01), 0.5 + 0.1 * b);
};

const ribcageCircle: Motion = (ctx) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  const [lean, bend, turn] = loopPath(c, [
    [0.42, 0, 0],
    [0.14, 0.24, 0.72],
    [-0.24, 0, 0],
    [0.14, -0.24, -0.72],
  ]);
  const p = crossLegged({
    lean,
    side: bend,
    twist: turn,
    curve: -0.06 * lean - 0.015,
    neck: [lean * 0.5, 0, 0],
  });
  armsCrossed(p);
  return out(ctx, p, quarter(c), 0.55);
};

// ---------------------------------------------------------------------------
// Folds
// ---------------------------------------------------------------------------

const hipsBack: Vec3 = [0, 0.13, -0.42];

const seatedFold: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  const b = breath(c);
  switch (o.variant) {
    case 'one_leg': {
      const p = longSit(1.02 + 0.02 * b, 0.05, {
        at: hipsBack,
        hips: { lean: 0.35 },
        neck: [-0.2, 0, 0],
        curve: -0.008,
      });
      legWorld(p, 'R', [0.84, -0.09, 0.52], [-0.72, -0.02, 0.64], [-0.35, -0.05, 0.95]);
      const { ankle, knee } = solveRig(p).L;
      for (const s of sides) {
        const m = s === 'L' ? 1 : -1;
        hand(
          p,
          s,
          ankle
            .clone()
            .lerp(knee, 0.12)
            .add(v(m * 0.065, 0.03, 0)),
          {
            elbow: [0.9, 0, -0.5],
          },
        );
      }
      return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
    }
    case 'block': {
      const p = longSit(1.3 + 0.015 * b, 0.02, {
        at: hipsBack,
        hips: { lean: 0.5 },
        neck: [0.05, 0, 0],
        curve: -0.012,
      });
      const { sole } = solveRig(p).L;
      const block = eq.use('yogaBlock').root;
      block.position.set(0, MAT, sole.z + 0.079);
      for (const s of sides) {
        hand(p, s, [s === 'L' ? 0.13 : -0.13, 0.12, sole.z + 0.08], { elbow: [1, 0.3, 0] });
        p[`handGripAxis${s}`] = v(0, 0, 1);
      }
      return out(ctx, p, quarter(c), 0.6 + 0.1 * b);
    }
    case 'straddle': {
      const p = longSit(1.22 + 0.02 * b, 0.82, {
        at: hipsBack,
        hips: { lean: 0.55 },
        neck: [-0.25, 0, 0],
      });
      for (const s of sides) {
        hand(p, s, [s === 'L' ? 0.16 : -0.16, 0.036, 0.42], {
          elbow: [0.7, 0.5, 0],
          flat: [0, 1, 0],
          fingers: [0, 0, 1],
        });
      }
      return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
    }
    default: {
      const p = longSit(1.14 + 0.02 * b, 0.02, {
        at: hipsBack,
        hips: { lean: 0.42 },
        neck: [0.3, 0, 0],
        curve: -0.025,
      });
      for (const s of sides) {
        const m = s === 'L' ? 1 : -1;
        const { ankle, knee } = solveRig(p)[s];
        hand(
          p,
          s,
          ankle
            .clone()
            .lerp(knee, 0.3)
            .add(v(m * 0.02, 0.066, 0)),
          {
            elbow: [1, 0.1, -0.2],
            flat: [0, 1, 0],
            fingers: [0, 0, 1],
          },
        );
      }
      return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
    }
  }
};

// ---------------------------------------------------------------------------
// Straight-leg lifts
// ---------------------------------------------------------------------------

/** A straight leg `up` radians off the floor and `apart` radians from the middle. */
function straight(p: RigPose, s: Side, apart: number, up: number) {
  const line: Vec3 = [Math.sin(apart) * Math.cos(up), Math.sin(up) - 0.03, Math.cos(apart)];
  legWorld(p, s, line, line, [Math.sin(apart) * 0.5, 1, 0.45]);
  p[`kneePole${s}`] = v(0, 1, 0.2);
}

const hoverLifts: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  if (o.variant === 'straddle') {
    const { d, phase } = setRep(c);
    const p = longSit(0.42 + 0.06 * d, 0.6, {
      at: hipsBack,
      hips: { lean: 0.12 },
      neck: [-0.2, 0, 0],
    });
    for (const s of sides) {
      straight(p, s, 0.62, 0.24 * d);
      hand(p, s, [s === 'L' ? 0.13 : -0.13, 0.036, 0.13], {
        elbow: [0.8, 0.2, -0.5],
        flat: [0, 1, 0],
        fingers: [0, 0, 1],
      });
    }
    return out(ctx, p, phase, 0.35 + 0.6 * d);
  }
  // The left leg goes up and over a standing block, taps outside it and comes back.
  const across = ramp(c, 0.1, 0.4) - ramp(c, 0.54, 0.86);
  const p = longSit(0.1, 0, { at: hipsBack, hips: { lean: 0 } });
  straight(p, 'R', 0.02, 0);
  straight(p, 'L', lerp(-0.02, 0.62, across), 0.48 * Math.sin(Math.PI * across) ** 1.5);
  const block = eq.use('yogaBlock').root;
  block.rotation.set(0, 0.3, Math.PI / 2);
  block.position.set(0.098 + Math.sin(0.3) * 0.74 + 0.07, MAT + 0.115, hipsBack[2] + 0.72);
  for (const s of sides) {
    hand(p, s, [s === 'L' ? 0.27 : -0.27, 0.05, hipsBack[2] + 0.03], { elbow: [0.4, 0, -1] });
  }
  const phase: Phase = c < 0.1 ? 0 : c < 0.38 ? 1 : c < 0.54 ? 2 : 3;
  return out(ctx, p, phase, 0.35 + 0.6 * Math.sin(Math.PI * across));
};

// ---------------------------------------------------------------------------
// Hip, knee and trunk
// ---------------------------------------------------------------------------

const seatedHip: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  const b = breath(c);
  switch (o.variant) {
    case 'butterfly': {
      const p = body({
        at: [0, 0.13, -0.18],
        lean: 0.3 + 0.02 * b,
        hips: { lean: 0.15 },
        neck: [-0.1, 0, 0],
      });
      for (const s of sides) {
        const m = s === 'L' ? 1 : -1;
        ankleAt(p, s, v(m * 0.068, 0.085, 0.16), [m, -0.02, 0.35], [m * 0.12, 0.1, 1]);
        hand(p, s, [m * 0.075, 0.13, 0.27], { elbow: [0.9, -0.2, -0.3] });
      }
      return out(ctx, p, quarter(c), 0.5 + 0.1 * b);
    }
    case 'cross_knee_hug': {
      const p = longSit(0.02, 0, { at: [0, 0.13, -0.3], twist: 0.18, hips: { lean: 0, twist: 0 } });
      straight(p, 'R', 0.02, 0);
      foot(p, 'L', [-0.235, MAT + 0.002, 0.06], [-0.1, 0, 1], [0.1, 1, 0.1]);
      const { knee, ankle } = solveRig(p).L;
      const shin = ankle.clone().sub(knee).normalize();
      const grip = knee.clone().addScaledVector(shin, 0.09);
      hand(p, 'L', grip.clone().add(v(0.02, 0, 0.075)), {
        elbow: [1, -0.4, 0.2],
        flat: [0, 0, 1],
        fingers: [-1, 0, 0],
      });
      hand(p, 'R', grip.clone().add(v(0.075, -0.05, 0.03)), { elbow: [0.9, -0.5, 0.2] });
      return out(ctx, p, quarter(c), 0.5 + 0.1 * b);
    }
    case 'pretzel': {
      const p = longSit(0.02, 0, {
        at: [0, 0.13, -0.3],
        twist: 0.85 + 0.03 * b,
        hips: { lean: 0, twist: 0.05 },
        neck: [0, 0, 0.3],
      });
      straight(p, 'R', 0.02, 0);
      foot(p, 'L', [-0.235, MAT + 0.002, 0.0], [-0.1, 0, 1], [0.1, 1, 0.1]);
      const { knee, hip } = solveRig(p).L;
      const outer = knee.clone().lerp(hip, 0.2);
      // Right elbow outside the left knee, forearm up; left hand on the floor behind.
      hand(p, 'R', outer.clone().add(v(0.13, 0.2, 0.02)), {});
      p.elbowPoleR = v(0.5, -1, 0.2);
      hand(p, 'L', [0.26, 0.036, -0.56], {
        elbow: [0.3, 0, -1],
        flat: [0, 1, 0],
        fingers: [0.4, 0, -1],
      });
      return out(ctx, p, quarter(c), 0.5 + 0.1 * b);
    }
    default: {
      // The thigh stays hugged in while the shin turns out, opens, turns in and folds back.
      const turn = keyframes(c, [
        [0, -1],
        [0.12, -1],
        [0.36, 1],
        [0.58, 1],
        [0.8, -1],
      ]);
      const open = ramp(c, 0.36, 0.56) - ramp(c, 0.8, 0.98);
      const p = longSit(0.02, 0, { at: [0, 0.13, -0.3], hips: { lean: 0 } });
      straight(p, 'R', 0.04, 0);
      const bend = lerp(-1.2, -0.45, open);
      legWorld(
        p,
        'L',
        [0.08, 0.8, 0.6],
        [0.04 + 0.05 * turn, Math.sin(bend), Math.cos(bend)],
        [Math.sin(0.75 * turn), 0.35 + 0.35 * open, Math.cos(0.75 * turn)],
      );
      const { hip, knee } = solveRig(p).L;
      const along = knee.clone().sub(hip).normalize();
      const under = v(0, -1, 0).addScaledVector(along, along.y).normalize();
      for (const s of sides) {
        const at = hip.clone().addScaledVector(along, 0.29).addScaledVector(under, 0.085);
        hand(p, s, at.add(v(s === 'L' ? 0.04 : -0.04, 0, 0)), { elbow: [1, -0.4, 0] });
      }
      const phase: Phase = c < 0.12 ? 0 : c < 0.36 ? 1 : c < 0.58 ? 2 : 3;
      return out(ctx, p, phase, 0.55);
    }
  }
};

const ballSqueeze: Motion = (ctx) => {
  const { cycle01: c, eq } = ctx;
  const b = breath(c);
  const p = benchSit(eq, 0.02, 0.004 + 0.012 * b);
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    foot(p, s, [m * 0.2, 0.002, 0.4], [m * 0.06, 0, 1], [m * 0.05, 0.4, 1]);
    handOn(p, s, 'hips', [0.18, 0.04, 0.13], {
      elbow: [0.8, 0, -0.7],
      flat: [0, 1, 0],
      fingers: [0, 0, 1],
    });
  }
  const { L, R } = solveRig(p);
  const ball = eq.use('swissBall').root;
  ball.position
    .copy(L.knee)
    .lerp(R.knee, 0.5)
    .add(v(0, 0.01, -0.01));
  ball.scale.setScalar((L.knee.distanceTo(R.knee) / 2 - 0.055) / 0.32);
  return out(ctx, p, quarter(c), 0.75 + 0.1 * b);
};

export const SIT = {
  seated_breathing: seatedBreathing,
  crossed_side_bend: crossedSideBend,
  ribcage_circle: ribcageCircle,
  seated_fold: seatedFold,
  hover_lifts: hoverLifts,
  seated_hip: seatedHip,
  ball_squeeze: ballSqueeze,
} satisfies Record<string, Motion>;
