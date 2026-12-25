import { positionBandBetween } from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import {
  arm,
  body,
  breath,
  foot,
  goRep,
  hand,
  handOn,
  handsBehindEars,
  handsOnHips,
  legWorld,
  lerp,
  out,
  quarter,
  ramp,
  sides,
  stand,
  v,
  wallFace,
  type Motion,
  type Phase,
  type Vec3,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';

/** Stretches and warm-ups done standing, with a wall, slant board or band where named. */

/** A hand flat on a wall in front (`z`) with the fingers up. */
export const onWallAhead = (p: RigPose, s: Side, at: Vec3) =>
  hand(p, s, at, { elbow: [0.6, -0.8, 0], flat: [0, 0, -1], fingers: [0, 1, 0] });

// ---------------------------------------------------------------------------
// Calves
// ---------------------------------------------------------------------------

const wallCalf: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  const b = breath(c);
  const bent = o.variant === 'bent_knee';
  const wall = bent ? 0.4 : 0.55;
  wallFace(eq, 'front', wall);
  const p = bent
    ? body({ at: [0, 0.75 - 0.006 * b, -0.06], lean: 0.12, hips: { lean: 0.08 } })
    : body({ at: [0, 0.8, -0.06 + 0.008 * b], lean: 0.24, hips: { lean: 0.16 } });
  foot(p, 'R', [-0.1, 0.002, bent ? 0.12 : 0.24], [0, 0, 1], [0, 0.2, 1]);
  foot(p, 'L', [0.1, 0.002, bent ? -0.24 : -0.5], [0, 0, 1], [0, 0.2, 1]);
  for (const s of sides)
    onWallAhead(p, s, [s === 'L' ? 0.2 : -0.2, bent ? 1.18 : 1.24, wall - 0.034]);
  return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
};

const slantCalf: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  eq.use('slantBoard').root.rotation.y = Math.PI;
  const b = breath(c);
  const pulse = o.variant === 'pulses' ? goRep(c) : null;
  const bent = pulse ? pulse.d * 0.6 : o.variant === 'bent_knee' ? 1 : 0;
  const p = body({
    at: [0, lerp(0.957, 0.8, bent), lerp(0.09 + 0.006 * b, -0.02, bent)],
    lean: lerp(0.1, 0.22, bent),
    hips: { lean: lerp(0.1, 0.12, bent) },
  });
  for (const s of sides) {
    foot(p, s, [s === 'L' ? 0.1 : -0.1, 0.09, 0], [0, 0.35, 0.94], [0, 0.2, 1]);
  }
  if (o.variant === 'bent_knee') handsOnHips(p);
  else if (pulse) {
    for (const s of sides) handOn(p, s, 'chest', [0.05, -0.2, 0.27], { elbow: [0.8, -0.6, -0.2] });
  }
  return out(ctx, p, pulse ? pulse.phase : quarter(c), 0.5 + 0.1 * b + 0.25 * (pulse?.d ?? 0));
};

// ---------------------------------------------------------------------------
// Chest and arm against a wall or doorway
// ---------------------------------------------------------------------------

const wallChest: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  const b = breath(c);
  if (o.variant === 'doorway') {
    // The uprights of the rig stand in for a door frame.
    eq.pullupRig.visible = true;
    eq.pullupRig.position.z = 0.02;
    const p = body({
      at: [0, 0.84, 0.0],
      lean: 0.12 + 0.015 * b,
      hips: { lean: 0.02 },
      curve: 0.012,
    });
    foot(p, 'L', [0.1, 0.002, 0.3], [0, 0, 1], [0, 0.2, 1]);
    foot(p, 'R', [-0.1, 0.002, -0.28], [0, 0, 1], [0, 0.1, 1]);
    for (const s of sides) {
      const m = s === 'L' ? 1 : -1;
      hand(p, s, [m * 0.6, 1.5, -0.055], { flat: [0, 0, -1], fingers: [0, 1, 0] });
      p[`elbowPole${s}`] = v(m * 0.35, -1, -0.35);
      p[`shoulderProtract${s}`] = -0.03;
    }
    return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
  }
  // The wall is on the left; the chest turns away to the right.
  const face = 0.36;
  wallFace(eq, 'left', face);
  const straightArm = o.variant === 'biceps';
  const high = o.variant === 'high';
  const p = body({
    at: [0, 0.86, 0],
    lean: high ? 0.06 : 0.02,
    twist: (straightArm ? -0.55 : -0.62) - 0.03 * b,
    hips: { twist: -0.3 },
    neck: [0, 0, -0.1],
  });
  foot(p, 'L', [0.1, 0.002, 0.2], [0, 0, 1], [0, 0.2, 1]);
  foot(p, 'R', [-0.12, 0.002, -0.18], [-0.35, 0, 1], [-0.2, 0.2, 1]);
  p.shoulderProtractL = -0.03;
  const { shoulder } = solveRig(p).L;
  const palm = face - 0.034;
  if (straightArm) {
    hand(p, 'L', [palm, shoulder.y - 0.02, shoulder.z - 0.5], {
      flat: [-1, 0, 0],
      fingers: [0, 0, -1],
    });
    p.elbowPoleL = v(0, -1, 0);
  } else {
    // Elbow at shoulder height, or well above it for the lower-rib fibres.
    const lift = high ? 0.19 : 0;
    const elbow = v(palm - 0.02, shoulder.y + lift, 0);
    const span = elbow.x - shoulder.x;
    elbow.z = shoulder.z - Math.sqrt(Math.max(0, 0.274 ** 2 - span ** 2 - lift ** 2));
    hand(p, 'L', [palm, elbow.y + 0.25, elbow.z + (high ? -0.03 : 0.02)], {
      flat: [-1, 0, 0],
      fingers: [0, 1, 0],
    });
    p.elbowPoleL = elbow.sub(shoulder.clone().lerp(p.handL, 0.5)).normalize();
  }
  arm(p, 'R', [0.14, -1, 0.02], [0.05, -1, 0.15]);
  return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
};

const wallLiftOff: Motion = (ctx) => {
  const { cycle01: c, eq } = ctx;
  const d = ramp(c, 0.3, 0.52) - ramp(c, 0.76, 0.97);
  const phase: Phase = c < 0.12 ? 0 : c < 0.3 ? 1 : c < 0.76 ? 2 : 3;
  const face = 0.24;
  wallFace(eq, 'front', face);
  const p = stand({ at: [0, 0.885, 0], lean: 0.02 });
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    p[`shoulderLift${s}`] = 0.035;
    const { shoulder } = solveRig(p)[s];
    const a = lerp(Math.asin((face - 0.05 - shoulder.z) / 0.522), -0.16, d);
    hand(p, s, [m * 0.2, shoulder.y + 0.522 * Math.cos(a), shoulder.z + 0.522 * Math.sin(a)], {
      elbow: [1, 0, 0],
      flat: [0, Math.sin(a), -Math.cos(a)],
      fingers: [0, Math.cos(a), Math.sin(a)],
    });
  }
  return out(ctx, p, phase, 0.4 + 0.55 * d);
};

// ---------------------------------------------------------------------------
// Standing shoulder, side and neck stretches
// ---------------------------------------------------------------------------

const armStretch: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  const b = breath(c);
  switch (o.variant) {
    case 'cross_body': {
      const p = stand({ twist: 0.08 });
      p.shoulderLiftL = -0.03;
      arm(p, 'L', [-0.72, -0.03, 0.7], [-1, 0.02, 0.16]);
      const { elbow } = solveRig(p).L;
      hand(p, 'R', elbow.clone().add(v(0.055, 0.03, 0.075)), { elbow: [0.1, -1, 0.35] });
      return out(ctx, p, quarter(c), 0.5 + 0.1 * b);
    }
    case 'triceps': {
      const p = stand({ curve: 0.004 });
      p.shoulderLiftL = 0.03;
      handOn(p, 'L', 'chest', [0.05, 0.03, -0.15], {
        flat: [0, 0, -1],
        fingers: [-0.1, -1, 0],
      });
      p.elbowPoleL = v(0.25, 1, 0.12);
      const { elbow } = solveRig(p).L;
      hand(p, 'R', elbow.clone().add(v(-0.02, 0.055, 0.03)), { elbow: [0.9, 0.5, 0.25] });
      return out(ctx, p, quarter(c), 0.5 + 0.1 * b);
    }
    case 'lat_side_bend': {
      const p = stand({
        at: [0.07, 0.876, 0],
        side: -0.46 - 0.02 * b,
        hips: { side: -0.1 },
        neck: [0, 0.12, 0],
      });
      p.shoulderLiftL = 0.045;
      arm(p, 'L', [-0.12, 1, 0.04], [-0.34, 0.95, 0.04]);
      const { hand: wrist, elbow } = solveRig(p).L;
      hand(p, 'R', wrist.clone().lerp(elbow, 0.32), { elbow: [1, 0.25, 0.15] });
      return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
    }
    default: {
      // Hinged back from a high band, the arm drawn long past the ear.
      const p = body({
        at: [0.05, 0.76, -0.3 - 0.01 * b],
        lean: 1.12,
        hips: { lean: 0.9 },
        side: 0.06,
        neck: [-0.1, -0.05, 0],
      });
      foot(p, 'R', [-0.12, 0.002, 0.02], [0, 0, 1], [0, 0.2, 1]);
      foot(p, 'L', [0.14, 0.002, -0.3], [0, 0, 1], [0, 0.2, 1]);
      p.shoulderLiftL = 0.05;
      const anchor = v(0.16, 2.12, 1.15);
      const { shoulder } = solveRig(p).L;
      const line = anchor.clone().sub(shoulder).normalize();
      hand(p, 'L', shoulder.clone().addScaledVector(line, 0.525), {
        elbow: [1, 0, -0.3],
        flat: [0, -1, 0.5],
        fingers: [line.x, line.y, line.z],
      });
      const { knee, hip } = solveRig(p).R;
      hand(
        p,
        'R',
        knee
          .clone()
          .lerp(hip, 0.2)
          .add(v(0, 0.05, 0.06)),
        { elbow: [0.9, 0, -0.5] },
      );
      const wrist = p.handL.clone().addScaledVector(line, -0.05);
      const edge = v(0.035, 0, 0);
      positionBandBetween(eq.use('resistanceBand'), [
        anchor.clone(),
        wrist.clone().add(edge),
        wrist.clone().sub(edge),
        anchor.clone(),
      ]);
      return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
    }
  }
};

const neckStretch: Motion = (ctx, o) => {
  const { cycle01: c } = ctx;
  const b = breath(c);
  switch (o.variant) {
    case 'levator': {
      const p = stand({ neck: [0.55 + 0.03 * b, -0.18, -0.78] });
      p.shoulderLiftL = -0.03;
      handOn(p, 'L', 'hips', [-0.02, 0.16, -0.15], {
        elbow: [1, 0, -0.5],
        flat: [0, 0, -1],
        fingers: [-1, 0, 0],
      });
      const back = v(0, 0.045, 0).addScaledVector(p.headForward ?? v(0, 0, 1), -0.115);
      hand(
        p,
        'R',
        p.head
          .clone()
          .add(back)
          .add(v(0, 0.075, 0.02)),
        { elbow: [0.9, 0.5, 0.3] },
      );
      return out(ctx, p, quarter(c), 0.4 + 0.1 * b);
    }
    case 'front': {
      const p = stand({ neck: [-0.66 - 0.03 * b, -0.42, 0.3] });
      handOn(p, 'L', 'chest', [0.07, 0.0, 0.135], {
        elbow: [0.8, -0.7, 0.1],
        flat: [0, 0, 1],
        fingers: [-1, 0.2, 0],
      });
      handOn(p, 'R', 'chest', [-0.09, -0.03, 0.17], {
        elbow: [0.6, -0.8, 0.2],
        flat: [0, 0, 1],
        fingers: [1, 0.3, 0],
      });
      p.shoulderLiftL = -0.02;
      return out(ctx, p, quarter(c), 0.4 + 0.1 * b);
    }
    default: {
      const p = stand({ neck: [0, -0.62 - 0.03 * b, 0] });
      p.shoulderLiftL = -0.035;
      arm(p, 'L', [0.2, -1, 0], [0.16, -1, 0.02]);
      hand(p, 'R', p.head.clone().add(v(0.075, 0.095, 0.01)), { elbow: [1, 0.55, 0.1] });
      return out(ctx, p, quarter(c), 0.4 + 0.1 * b);
    }
  }
};

const standingQuad: Motion = (ctx) => {
  const { cycle01: c, eq } = ctx;
  const b = breath(c);
  wallFace(eq, 'right', -0.55);
  const p = stand({ hips: { lean: -0.08 }, curve: 0.004 });
  foot(p, 'R', [-0.09, 0.002, 0], [0, 0, 1], [0, 0.2, 1]);
  legWorld(p, 'L', [0, -1, -0.06], [0.02, 0.93, -0.38 + 0.02 * b], [0, -0.35, -1]);
  const { ankle } = solveRig(p).L;
  hand(p, 'L', ankle.clone().add(v(0.01, 0.0, -0.045)), { elbow: [0.35, 0, -1] });
  hand(p, 'R', [-0.55 + 0.034, 1.22, 0.16], {
    elbow: [0.4, -0.9, -0.2],
    flat: [1, 0, 0],
    fingers: [0, 1, 0.1],
  });
  return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
};

// ---------------------------------------------------------------------------
// Forward folds and hinges
// ---------------------------------------------------------------------------

const standingFold: Motion = (ctx, o) => {
  const { cycle01: c } = ctx;
  const b = breath(c);
  switch (o.variant) {
    case 'heel_forward': {
      const p = body({
        at: [0, 0.74, -0.16],
        lean: 0.92 + 0.02 * b,
        hips: { lean: 0.75 },
        neck: [-0.35, 0, 0],
      });
      foot(p, 'R', [-0.11, 0.002, -0.12], [-0.05, 0, 1], [-0.05, 0.2, 1]);
      const { hip } = solveRig(p).L;
      const heel = v(0.1, 0.075, 0);
      heel.z = hip.z + Math.sqrt(0.826 ** 2 - (hip.y - heel.y) ** 2);
      const line = heel.sub(hip).normalize();
      legWorld(p, 'L', [line.x, line.y, line.z], [line.x, line.y, line.z], [0.02, 0.85, 0.6]);
      const { knee, hip: hipR } = solveRig(p).R;
      for (const s of sides) {
        hand(
          p,
          s,
          knee
            .clone()
            .lerp(hipR, 0.22)
            .add(v(s === 'L' ? 0.045 : -0.03, 0.06, 0.035)),
          {
            elbow: [0.9, 0.2, -0.4],
          },
        );
      }
      return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
    }
    case 'crossed': {
      const p = body({
        at: [-0.05, 0.86, -0.1],
        lean: 2.3 + 0.02 * b,
        side: 0.06,
        hips: { lean: 1.45, side: 0 },
        curve: -0.02,
        neck: [0.1, 0, 0],
      });
      foot(p, 'R', [0.03, 0.002, -0.07], [0, 0, 1], [0, 0.1, 1]);
      foot(p, 'L', [-0.13, 0.002, 0.09], [0.05, 0, 1], [0, 0.1, 1]);
      for (const s of sides)
        hand(p, s, [s === 'L' ? 0.1 : -0.2, 0.2, 0.2], { elbow: [0.6, 0, 0.4] });
      return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
    }
    default: {
      const p = body({
        at: [0, 0.855, -0.1],
        lean: 2.42 + 0.03 * b,
        hips: { lean: 1.5 },
        curve: -0.02,
        neck: [0.15, 0, 0],
      });
      for (const s of sides) {
        const m = s === 'L' ? 1 : -1;
        foot(p, s, [m * 0.1, 0.002, 0], [m * 0.05, 0, 1], [0, 0.1, 1]);
        hand(p, s, [m * 0.13, 0.07, 0.2], { elbow: [0.7, 0, 0.4] });
      }
      return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
    }
  }
};

const goodMorning: Motion = (ctx) => {
  const { cycle01: c } = ctx;
  const d = ramp(c, 0.06, 0.44) - ramp(c, 0.6, 0.92);
  const p = stand({
    at: [0, lerp(0.885, 0.835, d), -0.2 * d],
    lean: 1.32 * d,
    neck: [-0.3 * d, 0, 0],
    curve: 0.006,
  });
  handsBehindEars(p);
  const phase: Phase = c < 0.08 ? 0 : c < 0.44 ? 1 : c < 0.6 ? 2 : 3;
  return out(ctx, p, phase, 0.3 + 0.6 * d);
};

const rollDown: Motion = (ctx) => {
  const { cycle01: c } = ctx;
  // The head goes first and comes back last; the pelvis tips last and rights itself first.
  const head = ramp(c, 0.02, 0.18) - ramp(c, 0.84, 0.99);
  const chest = ramp(c, 0.1, 0.5) - ramp(c, 0.62, 0.93);
  const hips = ramp(c, 0.24, 0.52) - ramp(c, 0.58, 0.82);
  const p = stand({
    at: [0, lerp(0.885, 0.855, hips), -0.12 * hips],
    lean: 2.3 * chest,
    hips: { lean: 1.35 * hips },
    curve: -0.085 * Math.sin(Math.PI * Math.min(1, chest * 0.8)) - 0.02 * chest,
    neck: [0.75 * head - 0.45 * chest, 0, 0],
  });
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    const { shoulder } = solveRig(p)[s];
    // Arms hang from the shoulders all the way down.
    hand(p, s, shoulder.clone().add(v(m * 0.03, -0.51, 0.06)), {});
    p[`elbowPole${s}`] = v(m * 0.6, 0, -0.8);
  }
  const phase: Phase = c < 0.16 ? 0 : c < 0.46 ? 1 : c < 0.6 ? 2 : 3;
  return out(ctx, p, phase, 0.35 + 0.3 * chest);
};

export const UPRIGHT = {
  wall_calf: wallCalf,
  slant_calf: slantCalf,
  wall_chest: wallChest,
  wall_lift_off: wallLiftOff,
  arm_stretch: armStretch,
  neck_stretch: neckStretch,
  standing_quad: standingQuad,
  standing_fold: standingFold,
  good_morning: goodMorning,
  roll_down: rollDown,
} satisfies Record<string, Motion>;
