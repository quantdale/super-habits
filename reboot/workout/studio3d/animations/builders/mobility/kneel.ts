import { keyframes, positionBandBetween } from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import {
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
  mat,
  MAT,
  out,
  quarter,
  ramp,
  setRep,
  shift,
  sides,
  spot,
  v,
  type Motion,
  type Phase,
  type Vec3,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';

/** Stretches and flows on the hands, knees and stomach. The figure faces +Z along the mat. */

const PALM = 0.034;
const floorHand = (
  p: RigPose,
  s: Side,
  x: number,
  z: number,
  fingers: Vec3 = [0, 0, 1],
  elbow: Vec3 = [0.5, 0.3, -0.2],
) => hand(p, s, [x, PALM, z], { elbow, flat: [0, 1, 0], fingers });

// ---------------------------------------------------------------------------
// Child's pose
// ---------------------------------------------------------------------------

/** Folded forward with the hips on the heels. `wide` is half the distance between the knees. */
export function childsPose(wide: number, o: Parameters<typeof body>[0]): RigPose {
  const p = body(o);
  const across = (wide - 0.098) / 0.42;
  for (const s of sides) {
    legWorld(p, s, [across, -0.36, 0.86], [-across * 0.75, -0.03, -1], [-0.1, -0.12, -1]);
  }
  return p;
}

const childs: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  switch (o.variant) {
    case 'puppy': {
      const b = breath(c);
      const p = body({
        at: [0, 0.5, -0.3],
        lean: 2.3 + 0.025 * b,
        hips: { lean: 1.75 },
        curve: 0.035 + 0.01 * b,
        neck: [-0.55, 0, 0],
      });
      for (const s of sides) {
        legWorld(p, s, [0.02, -1, 0], [0, 0.02, -1], [0, -0.3, -1]);
        floorHand(p, s, s === 'L' ? 0.2 : -0.2, 0.5);
      }
      return out(ctx, p, quarter(c), 0.5 + 0.1 * b);
    }
    case 'breathing': {
      // Forehead on stacked hands, the back ribs widening: 4 in, 1 held, 6 out, 1 empty.
      const full = ramp(c, 0, 0.34) - ramp(c, 0.42, 0.92);
      const p = childsPose(0.13, {
        at: [0, 0.255, -0.36],
        lean: 1.66,
        hips: { lean: 1.5 },
        curve: -0.03 - 0.03 * full,
        neck: [0.1, 0, 0],
      });
      for (const s of sides) {
        const m = s === 'L' ? 1 : -1;
        hand(p, s, [m * -0.03, m === 1 ? 0.075 : 0.036, 0.31], {
          elbow: [1, 0.1, 0.2],
          flat: [0, 1, 0],
          fingers: [-m, 0, 0.1],
        });
      }
      const phase: Phase = c < 0.04 ? 0 : c < 0.42 ? 1 : c < 0.92 ? 2 : 3;
      return out(ctx, p, phase, 0.3 + 0.2 * full);
    }
    case 'side_reach': {
      const b = breath(c);
      const p = childsPose(0.2, {
        at: [-0.04, 0.245, -0.34],
        lean: 1.72,
        side: 0.5 + 0.02 * b,
        hips: { lean: 1.6, side: 0 },
        neck: [0.05, 0, 0],
        curve: -0.01,
      });
      floorHand(p, 'L', 0.5, 0.46, [0.5, 0, 0.85]);
      hand(p, 'R', [0.46, 0.066, 0.46], {
        elbow: [0.4, 0.5, 0],
        flat: [0, 1, 0],
        fingers: [0.5, 0, 0.85],
      });
      return out(ctx, p, quarter(c), 0.5 + 0.15 * b);
    }
    default: {
      const upper = o.variant === 'upper_body';
      const b = breath(c);
      const p = childsPose(upper ? 0.12 : 0.27, {
        at: [0, upper ? 0.26 : 0.235, -0.36],
        lean: upper ? 1.68 : 1.74,
        hips: { lean: 1.58 },
        curve: -0.012 - 0.012 * b,
        neck: [0.04, 0, 0],
      });
      for (const s of sides) {
        const m = s === 'L' ? 1 : -1;
        floorHand(p, s, m * (upper ? 0.4 : 0.17), upper ? 0.46 : 0.58, [
          m * (upper ? 0.4 : 0),
          0,
          1,
        ]);
      }
      return out(ctx, p, quarter(c), 0.35 + 0.1 * b);
    }
  }
};

// ---------------------------------------------------------------------------
// Down dog, cobra, inchworm
// ---------------------------------------------------------------------------

const TOES_Z = -0.56;
const LEGS = 0.79;

/** Hips on an arc around the ankles, straight legs. `tilt` is the angle of the legs from the floor. */
export function hipsOnArc(
  tilt: number,
  o: Partial<Parameters<typeof body>[0]>,
  z = TOES_Z,
): RigPose {
  const p = body({ at: [0, 0.085 + LEGS * Math.sin(tilt), z + LEGS * Math.cos(tilt)], ...o });
  const flat = ramp(tilt, 0.4, 1.15);
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    // Flat feet under high hips; heels up on the toes as the hips come down.
    foot(
      p,
      s,
      [m * 0.1, lerp(0.11, MAT + 0.002, flat), z - 0.05 * (1 - flat)],
      [0, lerp(-1.6, 0, flat), 1],
      [0, -0.1, 1],
    );
  }
  return p;
}

const DOG = { tilt: 1.13, lean: 2.5 };
const COBRA = { tilt: 0.06, lean: 0.55 };

const dog: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  const hands = (p: RigPose) => {
    for (const s of sides) floorHand(p, s, s === 'L' ? 0.2 : -0.2, 0.42);
  };
  switch (o.variant) {
    case 'cobra_wave': {
      const d = ramp(c, 0.18, 0.5) - ramp(c, 0.68, 1);
      const p = hipsOnArc(lerp(DOG.tilt, COBRA.tilt, d), {
        lean: lerp(DOG.lean, COBRA.lean, d),
        hips: { lean: lerp(2.3, 1.2, d) },
        // The spine rounds on the way through and arches at the end.
        curve: -0.05 * Math.sin(Math.PI * d) + 0.04 * ramp(d, 0.6, 1),
        neck: [lerp(0.1, -0.15, d), 0, 0],
      });
      hands(p);
      const phase: Phase = c < 0.18 ? 0 : c < 0.42 ? 1 : c < 0.68 ? 2 : 3;
      return out(ctx, p, phase, 0.6);
    }
    case 'run_cooldown': {
      // Pedal the left heel, then the right, then step the left foot up into an easy lunge.
      const left = ramp(c, 0.02, 0.12) - ramp(c, 0.16, 0.26);
      const right = ramp(c, 0.26, 0.36) - ramp(c, 0.4, 0.5);
      const lunge = ramp(c, 0.52, 0.7) - ramp(c, 0.84, 1);
      const p = hipsOnArc(lerp(DOG.tilt, 0.42, lunge), {
        lean: lerp(DOG.lean, 1.12, lunge),
        hips: { lean: lerp(2.3, 0.85, lunge) },
        neck: [-0.35 * lunge, 0, 0],
      });
      const heel = (s: Side, up: number) => {
        const m = s === 'L' ? 1 : -1;
        foot(
          p,
          s,
          [m * 0.1, MAT + 0.002 + 0.075 * up, TOES_Z + 0.02 * up],
          [0, -0.7 * up, 1],
          [0, 0.1, 1],
        );
      };
      // Pressing one heel down bends the other knee.
      heel('L', Math.max(right, 0));
      heel('R', Math.max(left, lunge));
      if (lunge > 0) {
        const z = lerp(TOES_Z, 0.4, lunge);
        foot(
          p,
          'L',
          [0.1, MAT + 0.002 + 0.1 * Math.sin(Math.PI * lunge), z],
          [0, -0.3 * Math.sin(Math.PI * lunge), 1],
          [0.15, 0.2, 1],
        );
      }
      for (const s of sides) floorHand(p, s, s === 'L' ? 0.27 : -0.2, 0.42);
      return out(ctx, p, quarter(c), 0.5);
    }
    case 'inchworm': {
      const z = -0.62;
      const keys = (rows: readonly (readonly [number, number])[]) => keyframes(c, rows);
      const tilt = keys([
        [0, 1.6],
        [0.1, 1.68],
        [0.16, 1.68],
        [0.34, 0.45],
        [0.38, 0.42],
        [0.5, 0.06],
        [0.56, 0.06],
        [0.7, 1.13],
        [0.74, 1.13],
        [0.88, 1.68],
        [0.9, 1.68],
      ]);
      const lean = keys([
        [0, 0],
        [0.1, 2.6],
        [0.18, 2.58],
        [0.34, 1.36],
        [0.38, 1.36],
        [0.5, 0.68],
        [0.55, 0.68],
        [0.71, 2.5],
        [0.74, 2.5],
        [0.88, 2.55],
        [0.9, 2.55],
      ]);
      const p = hipsOnArc(
        tilt,
        {
          lean,
          hips: { lean: lean * 0.85 },
          curve: keys([
            [0, 0],
            [0.1, -0.04],
            [0.34, 0],
            [0.5, 0.03],
            [0.56, 0.03],
            [0.7, 0],
            [0.88, -0.04],
          ]),
          neck: [
            keys([
              [0, 0],
              [0.1, 0.1],
              [0.34, -0.2],
              [0.5, -0.15],
              [0.7, 0.1],
              [0.88, 0.1],
            ]),
            0,
            0,
          ],
        },
        z,
      );
      const far = z + 0.98;
      const near = z + 0.32;
      const down = ramp(c, 0.01, 0.11) - ramp(c, 0.89, 0.99);
      arms(p, [0.1, -1, 0.05]);
      for (const s of sides) {
        const m = s === 'L' ? 1 : -1;
        // Two hand steps each way, the hands taking turns.
        const lag = m === 1 ? 0 : 0.05;
        const go = (a: number) => ramp(c, a + lag, a + lag + 0.055);
        const walked = 0.5 * (go(0.12) + go(0.22)) - 0.5 * (go(0.69) + go(0.785));
        const lift = Math.sin(Math.PI * ((walked * 2) % 1));
        const at = v(m * 0.18, PALM + 0.018 * lift, lerp(near, far, walked));
        p[`hand${s}`].lerp(at, down);
        p[`elbowPole${s}`].lerp(v(m * 0.4, 0.3, -0.5), down);
        if (down > 0.98) {
          p[`handPosture${s}`] = 'flat';
          p[`handPalmNormal${s}`] = v(0, 1, 0);
          p[`handForward${s}`] = v(0, 0, 1);
        }
      }
      const phase: Phase = c < 0.36 ? 0 : c < 0.57 ? 1 : c < 0.72 ? 2 : 3;
      return out(ctx, p, phase, 0.6);
    }
    default: {
      const b = breath(c);
      const p = hipsOnArc(DOG.tilt, {
        lean: DOG.lean + 0.02 * b,
        hips: { lean: 2.3 },
        curve: 0.006 * b,
        neck: [0.08, 0, 0],
      });
      hands(p);
      return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
    }
  }
};

// ---------------------------------------------------------------------------
// Kneeling
// ---------------------------------------------------------------------------

/** Front leg straight with the heel down and toes up, hips back over the rear knee. */
function frontLegStraight(p: RigPose, t: number, z: number) {
  foot(p, 'L', [0.1, MAT + 0.002 + 0.02 * t, z - 0.02 * t], [0.02, 0.75 * t, 1], [0.05, 0.6, 1]);
}

const kneeling: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  const b = breath(c);
  switch (o.variant) {
    case 'lunge_split_flow': {
      // +1 forward in the lunge, -1 back in the half split.
      const d = keyframes(c, [
        [0, 1],
        [0.1, 1],
        [0.42, -1],
        [0.62, -1],
        [0.94, 1],
      ]);
      const back = (1 - d) / 2;
      const p = halfKneel(
        {
          lean: lerp(1.12, 1.22, back),
          hips: { lean: lerp(0.55, 1.1, back) },
          neck: [-0.35, 0, 0],
        },
        lerp(0.23, -0.2, back),
        0.5,
      );
      frontLegStraight(p, ramp(back, 0.35, 1), 0.5);
      for (const s of sides)
        hand(p, s, [s === 'L' ? 0.27 : -0.12, 0.06, lerp(0.52, 0.36, back)], {
          elbow: [0.5, 0.1, -0.6],
        });
      const phase: Phase = c < 0.06 || c >= 0.8 ? 0 : c < 0.18 ? 1 : c < 0.44 ? 2 : 3;
      return out(ctx, p, phase, 0.6);
    }
    case 'half_split_block': {
      const p = halfKneel(
        { lean: 0.98 + 0.02 * b, hips: { lean: 0.95 }, neck: [-0.3, 0, 0] },
        -0.2,
        0.5,
      );
      frontLegStraight(p, 1, 0.5);
      const root = eq.use('yogaBlock').root;
      root.position.set(-0.13, MAT, 0.28);
      root.rotation.set(0, Math.PI / 2, 0);
      for (const s of sides) {
        hand(p, s, [-0.13 + (s === 'L' ? 0.035 : -0.035), 0.19, s === 'L' ? 0.3 : 0.25], {
          elbow: [0.6, 0, -0.6],
          flat: [0, 1, 0],
          fingers: [0, 0, 1],
        });
      }
      return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
    }
    case 'psoas_reach':
    case 'psoas_side_bend': {
      const bend = o.variant === 'psoas_side_bend';
      const p = halfKneel(
        {
          lean: -0.03,
          side: bend ? 0.42 + 0.02 * b : 0,
          hips: { lean: -0.12, side: 0 },
          neck: [0, bend ? 0.05 : 0, 0],
        },
        0.13,
        0.5,
      );
      arm(p, 'R', bend ? [-0.18, 1, 0.02] : [0.03, 1, 0.03]);
      p.shoulderLiftR = 0.03 + 0.012 * b;
      handOn(p, 'L', 'hips', bend ? [0.05, -0.02, 0.32] : [0.17, 0.07, 0.03], {
        elbow: [0.9, 0.05, -0.45],
      });
      return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
    }
    case 'rear_foot_grab': {
      const p = halfKneel(
        { lean: 0.04, hips: { lean: -0.05 }, twist: -0.12, neck: [0, 0, 0.1] },
        0.14,
        0.52,
      );
      const thigh: Vec3 = [0, -Math.sqrt(0.42 ** 2 - 0.14 ** 2), -0.14];
      legWorld(p, 'R', thigh, [0, 1, -0.22 - 0.02 * b], [0, 0.35, -1]);
      const { ankle } = solveRig(p).R;
      hand(p, 'R', ankle.add(v(-0.01, 0.035, 0.01)), { elbow: [0.7, 0, -1] });
      handOn(p, 'L', 'hips', [0.02, 0.12, 0.36], { elbow: [0.8, 0, -0.5] });
      return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
    }
    case 'lean_back': {
      const p = body({
        at: [0, 0.3 + 0.006 * b, -0.1],
        lean: -0.7,
        hips: { lean: -0.5 },
        curve: 0.012,
        neck: [0.25, 0, 0],
      });
      for (const s of sides) {
        legWorld(p, s, [0.03, -0.51, 0.86], [-0.02, -0.02, -1], [0, -0.12, -1]);
        hand(p, s, [s === 'L' ? 0.22 : -0.22, PALM, -0.55], {
          elbow: [0.3, 0, -1],
          flat: [0, 1, 0],
          fingers: [0, 0, 1],
        });
      }
      return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
    }
    case 'adductor_split': {
      const p = body({
        at: [-0.02, 0.4, -0.18],
        lean: 1.12 + 0.02 * b,
        hips: { lean: 1.05 },
        neck: [-0.4, 0, 0],
      });
      legWorld(p, 'R', [0.02, -0.75, 0.66], [0, 0, -1], [0, -0.3, -1]);
      foot(p, 'L', [0.78, MAT + 0.002, -0.06], [0.12, 0, 1], [0.05, 0.6, 1]);
      floorHand(p, 'L', 0.2, 0.32);
      floorHand(p, 'R', -0.2, 0.32);
      return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
    }
    default: {
      // Band around the top of the rear thigh, pulling the hip forward.
      const p = halfKneel({ lean: 0.02, hips: { lean: -0.12 } }, 0.12 + 0.008 * b, 0.5);
      for (const s of sides)
        handOn(p, s, 'hips', s === 'L' ? [0.02, 0.1, 0.34] : [0.17, 0.08, 0.03], {
          elbow: [0.9, 0, -0.45],
        });
      const { hip, knee } = solveRig(p).R;
      const top = hip.clone().lerp(knee, 0.16);
      const back = top.clone().add(v(0, 0.01, -0.095));
      const edge = v(0.075, 0, 0);
      const anchor = v(-0.2, 0.42, 1.25);
      positionBandBetween(eq.use('resistanceBand'), [
        anchor.clone().add(edge),
        back
          .clone()
          .add(edge)
          .add(v(0, 0, 0.04)),
        back
          .clone()
          .sub(edge)
          .add(v(0, 0, 0.04)),
        anchor.clone().sub(edge),
      ]);
      return out(ctx, p, quarter(c), 0.5 + 0.1 * b);
    }
  }
};

const frogRock: Motion = (ctx) => {
  mat(ctx.eq);
  const { d, phase } = setRep(ctx.cycle01);
  const knee = { x: 0.37, y: 0.085, z: -0.12 };
  const z = lerp(-0.1, -0.31, d);
  const y = knee.y + Math.sqrt(0.42 ** 2 - (knee.x - 0.098) ** 2 - (knee.z - z) ** 2);
  const p = body({ at: [0, y, z], lean: 1.5 + 0.06 * d, curve: 0.008, neck: [-0.3, 0, 0] });
  for (const s of sides) {
    legWorld(p, s, [knee.x - 0.098, knee.y - y, knee.z - z], [0.06, 0, -1], [1, -0.1, -0.25]);
    hand(p, s, [s === 'L' ? 0.13 : -0.13, 0.055, 0.5], {});
    p[`elbowPole${s}`] = v(s === 'L' ? 0.3 : -0.3, -1, -0.6);
  }
  return out(ctx, p, phase, 0.4 + 0.5 * d);
};

const kneelingWrists: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  mat(eq);
  const b = breath(c);
  const backs = o.variant === 'extensor';
  const rock = o.variant === 'flexor_rock' ? goRep(c) : null;
  const back = rock ? rock.d : backs ? 0.12 : 0.85 + 0.05 * b;
  const p = body({
    at: [0, 0.505 - 0.05 * back, -0.2 - 0.17 * back],
    lean: 1.42,
    neck: [-0.15, 0, 0],
  });
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    const kneeZ = -0.2;
    legWorld(p, s, [0, 0.085 - p.pelvis.y, kneeZ - p.pelvis.z], [0, 0, -1], [0, -0.3, -1]);
    // Palms down with fingers back to the knees, or backs of the hands down with fingers inward.
    hand(p, s, [m * 0.2, backs ? 0.04 : PALM, 0.22], {
      elbow: backs ? [0.8, 0, 0.3] : [0.2, 0, -1],
      flat: [0, backs ? -1 : 1, 0],
      fingers: backs ? [-m, 0, -0.25] : [0, 0, -1],
    });
  }
  return out(ctx, p, rock ? rock.phase : quarter(c), 0.4 + 0.4 * back);
};

// ---------------------------------------------------------------------------
// Pigeon
// ---------------------------------------------------------------------------

const pigeon: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  const b = breath(c);
  if (o.variant === 'elevated') {
    eq.use('plyoBox').root.position.set(0.04, 0, 0.45);
    const p = body({
      at: [0, 0.81, -0.03],
      lean: 1.0 + 0.02 * b,
      hips: { lean: 0.6 },
      neck: [-0.25, 0, 0],
    });
    foot(p, 'R', [-0.1, 0.002, -0.12], [0, 0, 1], [0, 0.2, 1]);
    legWorld(p, 'L', [0.48, -0.56, 0.68], [-1, 0.02, 0.12], [0.1, 0.1, 1]);
    for (const s of sides) {
      hand(p, s, [s === 'L' ? 0.3 : -0.22, 0.525, s === 'L' ? 0.52 : 0.56], {
        elbow: [0.6, 0, -0.6],
        flat: [0, 1, 0],
        fingers: [0, 0, 1],
      });
    }
    return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
  }
  mat(eq);
  const pulse = o.variant === 'pulses' ? setRep(c) : null;
  const fold = pulse ? pulse.d : 1;
  const p = body({
    at: [0, 0.15, -0.16],
    lean: pulse ? lerp(0.42, 1.22, fold) : 1.4 + 0.015 * b,
    hips: { lean: lerp(0.3, 0.75, fold) },
    curve: 0.01,
    neck: [pulse ? -0.3 * fold : 0.1, 0, 0],
  });
  legWorld(p, 'L', [0.42, -0.14, 0.8], [-0.92, -0.02, 0.36], [0.35, 0, 0.9]);
  legWorld(p, 'R', [0, -0.13, -1], [0, -0.04, -1], [0, -0.12, -1]);
  for (const s of sides) {
    const m = s === 'L' ? 1 : -1;
    if (pulse) floorHand(p, s, m * 0.36, 0.33, [m * 0.3, 0, 1], [0.8, 0.2, -0.5]);
    else {
      hand(p, s, [m * 0.13, 0.055, 0.68], {});
      p[`elbowPole${s}`] = v(m * 0.8, -0.8, 0.1);
    }
  }
  return out(ctx, p, pulse ? pulse.phase : quarter(c), 0.45 + 0.35 * fold);
};

// ---------------------------------------------------------------------------
// On the stomach
// ---------------------------------------------------------------------------

/** Forehead resting on one or both forearms. */
function foreheadRest(p: RigPose, only?: Side) {
  for (const s of only ? [only] : sides) {
    const m = s === 'L' ? 1 : -1;
    hand(p, s, [only ? m * -0.06 : m * -0.03, only || m === 1 ? 0.06 : 0.04, 0.66], {
      elbow: [1, 0.3, 0.1],
      flat: [0, 1, 0],
      fingers: [-m, 0, 0.15],
    });
  }
}

const prone: Motion = (ctx, o) => {
  const { cycle01: c, eq } = ctx;
  mat(eq, 0, 0.02);
  const b = breath(c);
  const flat = (extra: Partial<Parameters<typeof body>[0]> = {}) => {
    const p = body({
      at: [0, 0.14, -0.05],
      lean: Math.PI / 2 - 0.02,
      neck: [0.06, 0, 0],
      ...extra,
    });
    for (const s of sides) legWorld(p, s, [0.04, -0.1, -1], [0.04, -0.03, -1], [0.05, -0.12, -1]);
    return p;
  };
  switch (o.variant) {
    case 'crocodile': {
      // Belly breath: 4 in, 1 held, 6 out, 1 empty.
      const full = ramp(c, 0, 0.34) - ramp(c, 0.42, 0.92);
      const p = flat({ at: [0, 0.14 + 0.008 * full, -0.05], curve: -0.004 - 0.02 * full });
      // Heels fall outward.
      for (const s of sides)
        legWorld(p, s, [0.16, -0.1, -1], [0.14, -0.03, -1], [-0.55, -0.12, -0.8]);
      foreheadRest(p);
      const phase: Phase = c < 0.04 ? 0 : c < 0.2 ? 1 : c < 0.42 ? 2 : 3;
      return out(ctx, p, phase, 0.3 + 0.2 * full);
    }
    case 'sphinx': {
      const p = flat({
        lean: 1.1 - 0.015 * b,
        hips: { lean: 1.45 },
        curve: 0.02,
        neck: [-0.75, 0, 0],
      });
      for (const s of sides) {
        const sh = spot(p, 'chest', s, [0.196, 0, 0]);
        hand(p, s, [sh.x, 0.052, sh.z + 0.25], {});
        p[`elbowPole${s}`] = v(0, -1, -0.15);
      }
      return out(ctx, p, quarter(c), 0.4 + 0.1 * b);
    }
    case 'overhead_lift': {
      const { d, phase } = setRep(c);
      const p = flat();
      const root = eq.use('yogaBlock').root;
      root.position.set(0, MAT, 0.62);
      for (const s of sides) {
        hand(p, s, [s === 'L' ? 0.09 : -0.09, lerp(0.185, 0.32, d), 0.9 - 0.02 * d], {
          elbow: [1, 0, 0],
          flat: [0, 1, 0],
          fingers: [0, 0, 1],
        });
      }
      return out(ctx, shift(p, 0, 0, -0.28), phase, 0.35 + 0.6 * d);
    }
    case 'pec_straight':
    case 'pec_cactus': {
      // Rolled up onto the side of the outstretched arm, the other hand pressing the floor.
      const roll = -0.72 - 0.03 * b;
      const p = body({
        at: [-0.02, 0.17, -0.05],
        lean: Math.PI / 2 - 0.02,
        twist: roll,
        neck: [0, 0.1, 0.35],
      });
      legWorld(p, 'L', [0.02, -0.12, -1], [0.02, -0.04, -1], [0.3, -0.12, -1]);
      foot(p, 'R', [0.06, MAT + 0.03, -0.62], [0.5, -0.1, -0.6], [-0.4, 1, 0.1]);
      const sh = p.ribcage.clone().addScaledVector(p.torsoRight, -0.19);
      if (o.variant === 'pec_straight') {
        hand(p, 'L', [sh.x + 0.5, PALM, sh.z + 0.02], {
          elbow: [0, 0, -1],
          flat: [0, 1, 0],
          fingers: [1, 0, 0],
        });
      } else {
        hand(p, 'L', [sh.x + 0.27, PALM + 0.01, sh.z + 0.3], {
          flat: [0, 1, 0],
          fingers: [0, 0, 1],
        });
        p.elbowPoleL = v(1, -0.25, -0.5);
      }
      hand(p, 'R', [-0.2, PALM, 0.26], { flat: [0, 1, 0], fingers: [0, 0, 1] });
      p.elbowPoleR = v(-0.7, 1, -0.3);
      return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
    }
    case 'quad_pull': {
      const p = flat({ side: 0, neck: [0.06, 0, 0] });
      legWorld(p, 'L', [0.02, -0.1, -1], [0.02, 0.56 + 0.02 * b, 0.83], [0, 0.85, -0.5]);
      const { ankle } = solveRig(p).L;
      hand(p, 'L', ankle.add(v(0.0, 0.03, 0.035)), { elbow: [0.8, 0.1, -0.8] });
      p.shoulderProtractL = -0.03;
      foreheadRest(p, 'R');
      return out(ctx, p, quarter(c), 0.55 + 0.1 * b);
    }
    default: {
      // Hip turned in: the shin tips away from the middle with the thigh still.
      const { d, phase } = setRep(c);
      const p = flat();
      const a = 0.85 * d;
      legWorld(p, 'L', [0.05, -0.1, -1], [Math.sin(a), Math.cos(a), 0], [0.05, 0.1, -1]);
      foreheadRest(p);
      return out(ctx, p, phase, 0.35 + 0.6 * d);
    }
  }
};

export const KNEEL = {
  childs_pose: childs,
  down_dog: dog,
  kneeling_stretch: kneeling,
  frog_rock: frogRock,
  kneeling_wrists: kneelingWrists,
  pigeon,
  prone,
} satisfies Record<string, Motion>;
