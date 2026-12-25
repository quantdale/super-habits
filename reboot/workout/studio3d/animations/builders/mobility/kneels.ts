import { keyframes } from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  arm,
  arms,
  body,
  foot,
  hand,
  handOn,
  handsOnHips,
  legWorld,
  ramp,
  sides,
  spot,
  v,
  type BodyOptions,
  type Vec3,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';
import { placeBlocks } from '@/reboot/workout/studio3d/animations/builders/lower/shared';
import {
  childsPose,
  hipsOnArc,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kneel';
import {
  along,
  block,
  blocks,
  forearm,
  lerp,
  MAT,
  onLeg,
  palm,
  shapes,
  sign,
  tips,
  type Shape,
} from '@/reboot/workout/studio3d/animations/builders/mobility/shapes';

/** Kneeling, lunging and face-down stretches on the mat. The figure faces +Z. */

type Trunk = Partial<BodyOptions>;
const KNEE_Y = 0.085;

/** Both hands stacked under the forehead, elbows wide. */
function pillow(p: RigPose, z: number, y = 0.036) {
  for (const s of sides) {
    const m = sign(s);
    hand(p, s, [m * -0.03, s === 'L' ? y + 0.036 : y, z], {
      elbow: [1, 0.1, 0.2],
      flat: [0, 1, 0],
      fingers: [-m, 0, 0.1],
    });
  }
}

// ---------------------------------------------------------------------------
// Child's pose and melting heart
// ---------------------------------------------------------------------------

/** Hips over the knees, chest sinking toward the mat. */
function melting(o: Trunk = {}): RigPose {
  const p = body({ at: [0, 0.5, -0.3], lean: 2.3, hips: { lean: 1.75 }, curve: 0.035, ...o });
  for (const s of sides) legWorld(p, s, [0.02, -1, 0], [0, 0.02, -1], [0, -0.3, -1]);
  return p;
}

const CHILD: Record<string, Shape> = {
  melting_heart: ({ b }) => {
    const p = melting({ lean: 2.34 + 0.02 * b, neck: [-0.4, 0, 0] });
    for (const s of sides) palm(p, s, sign(s) * 0.34, 0.44, [0.35, 0, 1]);
    return p;
  },
  half_melting_heart: ({ b }) => {
    const p = melting({ lean: 2.22 + 0.02 * b, side: 0.05, neck: [-0.25, 0, 0] });
    palm(p, 'L', 0.2, 0.52);
    hand(p, 'R', [0.1, 0.05, 0.28], {
      elbow: [1, 0.2, 0.2],
      flat: [0, 1, 0],
      fingers: [1, 0, 0.1],
    });
    return p;
  },
  // Sitting on the heels, fists beside the navel, ribs over the fists.
  fists: ({ b }) => {
    const p = childsPose(0.11, {
      at: [0, 0.27, -0.3],
      lean: 1.3 - 0.03 * b,
      hips: { lean: 1.0 },
      curve: -0.03,
      neck: [-0.25, 0, 0],
    });
    for (const s of sides) handOn(p, s, 'chest', [0.05, -0.3, 0.13], { elbow: [1, -0.2, -0.3] });
    return p;
  },
  // Elbows on two blocks, palms together behind the neck.
  elbow_blocks: ({ b, eq }) => {
    const p = melting({ at: [0, 0.5, -0.34], lean: 1.86 + 0.03 * b, neck: [0.1, 0, 0] });
    blocks(eq, 0.17, MAT, 0.3, false, Math.PI / 2);
    for (const s of sides) {
      const m = sign(s);
      hand(p, s, [m * 0.03, 0.44, 0.24], {});
      p[`elbowPole${s}`] = v(m * 0.25, -0.6, 1);
    }
    return p;
  },
  // Knees at the edges of the mat, belly free, brow on stacked forearms.
  wide_open: ({ b }) => {
    const p = childsPose(0.36, {
      at: [0, 0.27, -0.34],
      lean: 1.52 - 0.02 * b,
      hips: { lean: 1.35 },
      neck: [0.2, 0, 0],
    });
    pillow(p, 0.3, 0.06);
    return p;
  },
  // Tail tucked on all fours, then the hips glide back with the low back round.
  tucked_rock: ({ d }) => {
    const kneeZ = -0.16;
    const z = lerp(-0.18, -0.42, d);
    const y = lerp(0.505, 0.33, d);
    const p = body({
      at: [0, y, z],
      lean: lerp(1.46, 1.5, d),
      hips: { lean: lerp(1.25, 1.05, d) },
      curve: lerp(-0.045, -0.075, d),
      neck: [0.3, 0, 0],
    });
    for (const s of sides) {
      const { hip } = solveRig(p)[s];
      legWorld(p, s, [0, KNEE_Y - hip.y, kneeZ - hip.z], [0, 0, -1], [0, -0.3, -1]);
      palm(p, s, sign(s) * 0.2, 0.3);
    }
    return p;
  },
  // Kneeling at a low bench, elbows and prayer hands on the pad.
  bench_prayer: ({ b, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.rotation.y = Math.PI / 2;
    eq.flatBench.position.z = 0.45;
    const p = body({
      at: [0, 0.5, -0.42],
      lean: 1.62 + 0.03 * b,
      hips: { lean: 1.25 },
      curve: 0.01,
      neck: [0.1, 0, 0],
    });
    for (const s of sides) {
      legWorld(p, s, [0.02, -1, 0], [0, 0.02, -1], [0, -0.3, -1]);
      hand(p, s, [sign(s) * 0.03, 0.62, 0.52], { elbow: [0.7, 0, 0] });
      p[`elbowPole${s}`] = v(sign(s) * 0.7, -0.8, 0.2);
    }
    return p;
  },
  // Knees together, arms as long as they go on the fingertips.
  long_reach: ({ b }) => {
    const p = childsPose(0.1, {
      at: [0, 0.25, -0.44],
      lean: 1.7,
      hips: { lean: 1.55 },
      curve: 0.012 - 0.012 * b,
      neck: [0.06, 0, 0],
    });
    for (const s of sides) {
      p[`shoulderLift${s}`] = 0.04;
      palm(p, s, sign(s) * 0.19, 0.55, [0, 0, 1], [0.6, 0.4, 0], 0.045);
    }
    return p;
  },
};

// ---------------------------------------------------------------------------
// Down dog
// ---------------------------------------------------------------------------

const DOG = { lean: 2.5, hips: { lean: 2.3 }, neck: [0.08, 0, 0] as Vec3 };
const dogHands = (p: RigPose, z = 0.42) => {
  for (const s of sides) palm(p, s, sign(s) * 0.2, z);
};

const DOGS: Record<string, Shape> = {
  // Down dog, plank, low plank, up dog, back to down dog.
  sun_flow: ({ c }) => {
    const at = (rows: readonly (readonly [number, number])[]) => keyframes(c, rows);
    const tilt = at([
      [0, 1.13],
      [0.14, 1.13],
      [0.3, 0.4],
      [0.36, 0.4],
      [0.5, 0.1],
      [0.56, 0.1],
      [0.7, 0.13],
      [0.8, 0.13],
    ]);
    const lean = at([
      [0, 2.5],
      [0.14, 2.5],
      [0.3, 1.2],
      [0.36, 1.2],
      [0.5, 1.46],
      [0.56, 1.46],
      [0.7, 0.42],
      [0.8, 0.42],
    ]);
    const arch = ramp(c, 0.56, 0.7) - ramp(c, 0.8, 0.9);
    const p = hipsOnArc(tilt, {
      lean,
      hips: { lean: lerp(lean * 0.94, 1.1, arch) },
      curve: 0.03 * arch - 0.04 * Math.sin(Math.PI * ramp(c, 0.82, 1)),
      neck: [lerp(-0.1, -0.35, arch), 0, 0],
    });
    dogHands(p);
    for (const s of sides) p[`elbowPole${s}`] = v(sign(s) * 0.2, 0.5, -1);
    return p;
  },
  // Knees hovering on all fours, then hips high with straight legs.
  beast_wave: ({ d }) => {
    const ball = { z: -0.5 };
    const p = body({
      at: [0, lerp(0.46, 0.8, d), lerp(-0.26, -0.24, d)],
      lean: lerp(1.5, 2.5, d),
      hips: { lean: lerp(1.45, 2.3, d) },
      neck: [lerp(-0.3, 0.08, d), 0, 0],
    });
    for (const s of sides) {
      foot(
        p,
        s,
        [sign(s) * 0.1, lerp(0.12, MAT + 0.002, d), ball.z - 0.05 * (1 - d)],
        [0, lerp(-1.6, 0, d), 1],
        [0, -0.4, 1],
      );
    }
    dogHands(p, 0.3);
    return p;
  },
  block_squeeze: ({ b, eq }) => {
    const p = hipsOnArc(1.13, { ...DOG, lean: 2.5 + 0.02 * b });
    for (const s of sides) foot(p, s, [sign(s) * 0.21, MAT + 0.002, -0.56]);
    dogHands(p);
    const { L, R } = solveRig(p);
    // Lengthwise front to back, so it shows on both sides of the thighs.
    const mid = L.hip.clone().lerp(L.knee, 0.62).add(R.hip.clone().lerp(R.knee, 0.62));
    block(eq, [0, mid.y / 2 - 0.07, mid.z / 2], false, Math.PI / 2);
    return p;
  },
  // Feet at the edges of the mat, knees soft, hands closer.
  wide_bent: ({ b }) => {
    const p = body({
      at: [0, 0.68, -0.24],
      lean: 2.35 + 0.02 * b,
      hips: { lean: 2.2 },
      neck: [0.05, 0, 0],
    });
    for (const s of sides)
      foot(
        p,
        s,
        [sign(s) * 0.33, MAT + 0.002, -0.4],
        [sign(s) * 0.15, 0, 1],
        [sign(s) * 0.4, 0, 1],
      );
    dogHands(p, 0.38);
    return p;
  },
};

// ---------------------------------------------------------------------------
// Frog
// ---------------------------------------------------------------------------

/** Knees wide on the mat with the shins parallel, hips at `z` (the knees are at -0.12). */
function frog(z: number, o: Trunk = {}, kneeX = 0.38, toes: Vec3 = [1, -0.1, -0.25]): RigPose {
  const kneeZ = -0.12;
  const y =
    KNEE_Y + Math.sqrt(Math.max(0.004, 0.42 ** 2 - (kneeX - 0.098) ** 2 - (kneeZ - z) ** 2));
  const p = body({ at: [0, y, z], lean: 1.5, curve: 0.008, neck: [-0.3, 0, 0], ...o });
  for (const s of sides)
    legWorld(p, s, [kneeX - 0.098, KNEE_Y - y, kneeZ - z], [0.04, 0, -1], toes);
  return p;
}

const FROG: Record<string, Shape> = {
  // On the hands, pressing the knees in, then drawing the hips back and down.
  hands: ({ d }) => {
    const p = frog(lerp(-0.06, -0.33, d), { lean: lerp(1.36, 1.44, d) }, 0.36);
    for (const s of sides) palm(p, s, sign(s) * 0.2, 0.34);
    return p;
  },
  forearms: ({ d }) => {
    const p = frog(lerp(-0.08, -0.32, d), { lean: lerp(1.86, 1.84, d), neck: [-0.55, 0, 0] }, 0.38);
    for (const s of sides) forearm(p, s, sign(s) * 0.16, 0.46, 0.2);
    return p;
  },
  // Hips level with the knees, brow on the hands, belly heavy.
  yin: ({ b }) => {
    const p = frog(-0.14, { lean: 1.68 - 0.02 * b, neck: [0.02, 0, 0], curve: 0.02 }, 0.47);
    pillow(p, 0.46);
    return p;
  },
  block: ({ b, eq }) => {
    const p = frog(-0.2, { lean: 1.6 - 0.02 * b, neck: [0.1, 0, 0], curve: 0.01 }, 0.45);
    const chest = spot(p, 'chest', 'L', [0, -0.05, 0.12]);
    block(eq, [0, MAT, chest.z]);
    for (const s of sides) palm(p, s, sign(s) * 0.36, 0.38, [0.2, 0, 1], [1, 0.4, -0.2]);
    return p;
  },
  // Feet turned out wide like a breaststroke kick.
  whip_kick: ({ d }) => {
    const p = frog(lerp(-0.08, -0.32, d), { lean: lerp(1.4, 1.5, d) }, 0.34);
    for (const s of sides) {
      const { hip } = solveRig(p)[s];
      legWorld(p, s, [0.242, KNEE_Y - hip.y, -0.12 - hip.z], [0.55, 0.02, -0.85], [1, 0.05, 0.1]);
      palm(p, s, sign(s) * 0.2, 0.36);
    }
    return p;
  },
  // Hips stay low and close to the floor the whole way, chest up on straight arms.
  climber: ({ d }) => {
    const p = frog(lerp(-0.04, -0.24, d), { lean: lerp(1.12, 1.28, d), hips: { lean: 1.2 } }, 0.46);
    for (const s of sides) palm(p, s, sign(s) * 0.22, 0.32, [0.3, 0, 1]);
    return p;
  },
  // Sitting back, arms long.
  long_arms: ({ b }) => {
    const p = frog(-0.36, { lean: 1.7 - 0.02 * b, neck: [0, 0, 0] }, 0.36);
    for (const s of sides) palm(p, s, sign(s) * 0.17, 0.52, [0, 0, 1], [1, 0.3, 0]);
    return p;
  },
};

// ---------------------------------------------------------------------------
// One leg out to the side
// ---------------------------------------------------------------------------

const SIDE_LEG: Record<string, Shape> = {
  // Upright; the straight leg presses in, then tries to float.
  tall: ({ c, d }) => {
    const p = body({ at: [-0.02, 0.5, 0], lean: 0.02, side: lerp(0, 0.08, d) });
    legWorld(p, 'R', [0, -1, 0.02], [0, 0.02, -1], [0, -0.3, -1]);
    const float = ramp(c, 0.46, 0.54) - ramp(c, 0.68, 0.78);
    foot(p, 'L', [0.76, MAT + 0.002 + 0.1 * float, 0.02], [0.1, 0, 1], [0.1, 0.6, 1]);
    handsOnHips(p);
    return p;
  },
  // Toes turned out; halfway back only.
  toes_out: ({ d }) => sideRock(d, -0.02, -0.17, 1.28, [0.42, 0, 1]),
  // Toes forward; all the way back.
  deep: ({ d }) => sideRock(d, 0.0, -0.32, 1.42, [0.05, 0, 1]),
};
function sideRock(d: number, from: number, to: number, lean: number, toe: Vec3): RigPose {
  const z = lerp(from, to, d);
  const y = KNEE_Y + Math.sqrt(0.42 ** 2 - z ** 2);
  const p = body({
    at: [-0.02, y, z - 0.05],
    lean,
    hips: { lean: lean - 0.05 },
    neck: [-0.4, 0, 0],
  });
  const { hip } = solveRig(p).R;
  legWorld(p, 'R', [0, KNEE_Y - hip.y, -0.05 - hip.z], [0, 0, -1], [0, -0.3, -1]);
  foot(p, 'L', [0.76, MAT + 0.002, -0.06], toe, [toe[0], 0.6, 1]);
  for (const s of sides) palm(p, s, sign(s) * 0.19, lean > 1.3 ? 0.38 : 0.3);
  return p;
}

// ---------------------------------------------------------------------------
// Low lunges: right knee down, left foot forward
// ---------------------------------------------------------------------------

/**
 * Hips `forward` of the rear knee. The hip can pass well in front of it, unlike a tall half kneel.
 */
export function lunge(
  forward: number,
  front: number,
  o: Trunk = {},
  footX = 0.1,
  toe = 0.05,
): RigPose {
  const y = KNEE_Y + Math.sqrt(0.42 ** 2 - forward ** 2);
  const p = body({ at: [0, y, forward - 0.1], ...o });
  const { hip } = solveRig(p).R;
  legWorld(p, 'R', [0, KNEE_Y - hip.y, -0.1 - hip.z], [0, 0, -1], [0, -0.3, -1]);
  foot(p, 'L', [footX, MAT + 0.002, front - 0.1], [toe, 0, 1], [toe, 0.3, 1]);
  return p;
}
/** Straight front leg, heel down and toes up. */
function heelDug(p: RigPose, z: number) {
  foot(p, 'L', [0.1, MAT + 0.02, z], [0.02, 0.75, 1], [0.05, 0.6, 1]);
}

const LUNGE: Record<string, Shape> = {
  crescent: ({ b }) => {
    const p = lunge(0.24, 0.56, {
      lean: -0.1 - 0.02 * b,
      hips: { lean: 0.05 },
      curve: 0.02,
      neck: [-0.15, 0, 0],
    });
    arms(p, [0.12, 1, 0.02]);
    return p;
  },
  psoas_press: ({ d }) => {
    const p = lunge(lerp(0.0, 0.22, d), 0.5, { lean: 0, hips: { lean: -0.12 } });
    handsOnHips(p);
    return p;
  },
  hamstring_press: ({ d }) => {
    const p = lunge(-0.1, 0.5, {
      lean: lerp(0.3, 1.2, d),
      hips: { lean: lerp(0.3, 1.1, d) },
      neck: [-0.2, 0, 0],
      curve: 0.01,
    });
    heelDug(p, 0.53);
    handsOnHips(p);
    return p;
  },
  baby_dragon: ({ b }) => {
    const p = lunge(0.33, 0.58, {
      lean: 1.02 - 0.03 * b,
      hips: { lean: 0.5 },
      curve: -0.03,
      neck: [0.35, 0, 0],
    });
    palm(p, 'L', 0.3, 0.44);
    palm(p, 'R', -0.12, 0.44);
    return p;
  },
  baby_dragon_blocks: ({ b, eq }) => {
    const p = lunge(0.31, 0.58, { lean: 0.6 - 0.03 * b, hips: { lean: 0.3 }, neck: [0.25, 0, 0] });
    block(eq, [0.3, MAT, 0.4], true, Math.PI / 2, 'L');
    block(eq, [-0.13, MAT, 0.4], true, Math.PI / 2, 'R');
    palm(p, 'L', 0.3, 0.4, [0, 0, 1], [0.8, 0, -0.6], 0.29);
    palm(p, 'R', -0.13, 0.4, [0, 0, 1], [0.8, 0, -0.6], 0.29);
    return p;
  },
  // Front knee far past the toes, chest resting on the thigh.
  overstep: ({ b }) => {
    const p = lunge(0.24, 0.28, {
      lean: 1.12 - 0.03 * b,
      hips: { lean: 0.8 },
      curve: -0.02,
      neck: [-0.1, 0, 0],
    });
    for (const s of sides) tips(p, s, s === 'L' ? 0.3 : -0.14, 0.42, [0.6, 0, -0.4]);
    return p;
  },
  // Fingertips by the foot, breastbone forward, gaze up.
  equestrian: ({ b }) => {
    const p = lunge(0.32, 0.6, {
      lean: 0.72 - 0.03 * b,
      hips: { lean: 0.4 },
      curve: 0.045,
      neck: [-0.6, 0, 0],
    });
    tips(p, 'L', 0.29, 0.5, [0.3, 0, -1]);
    tips(p, 'R', -0.18, 0.5, [0.3, 0, -1]);
    return p;
  },
  // Tall blocks beside the front heel, trunk nearly upright.
  blocks_tall: ({ b, eq }) => {
    const p = lunge(0.26, 0.54, {
      lean: 0.1 - 0.02 * b,
      hips: { lean: 0 },
      curve: 0.02,
      neck: [-0.15, 0, 0],
    });
    block(eq, [0.32, MAT, 0.27], true, Math.PI / 2, 'L');
    block(eq, [-0.24, MAT, 0.27], true, Math.PI / 2, 'R');
    for (const s of sides)
      hand(p, s, [s === 'L' ? 0.32 : -0.24, 0.31, 0.27], { elbow: [0.4, 0, -1] });
    return p;
  },
  half_split_blocks: ({ b, eq }) => {
    const p = lunge(-0.02, 0.5, {
      lean: 0.95 + 0.02 * b,
      hips: { lean: 0.95 },
      neck: [-0.2, 0, 0],
      curve: 0.01,
    });
    heelDug(p, 0.56);
    block(eq, [0.29, MAT, 0.24], true, Math.PI / 2, 'L');
    block(eq, [-0.17, MAT, 0.24], true, Math.PI / 2, 'R');
    palm(p, 'L', 0.29, 0.24, [0, 0, 1], [0.6, 0, -0.6], 0.29);
    palm(p, 'R', -0.17, 0.24, [0, 0, 1], [0.6, 0, -0.6], 0.29);
    return p;
  },
  // Stacked 90/90, one hand on the working glute. The hips barely glide.
  stacked: ({ b }) => {
    const p = lunge(0.02 + 0.01 * b, 0.42, { lean: -0.02, hips: { lean: -0.16 } });
    handOn(p, 'R', 'hips', [0.12, -0.04, -0.12], { elbow: [0.8, 0, -0.7] });
    handOn(p, 'L', 'hips', [-0.02, 0.1, 0.14], { elbow: [1, 0, -0.1] });
    return p;
  },
  stacked_reach: ({ b }) => {
    const p = lunge(0.02, 0.42, { lean: 0, hips: { lean: -0.08 }, curve: -0.004 + 0.012 * b });
    arm(p, 'R', [0.02, 1, 0.03]);
    p.shoulderLiftR = 0.035 + 0.015 * b;
    handOn(p, 'L', 'hips', [0.17, 0.07, 0.03], { elbow: [0.9, 0.05, -0.45] });
    return p;
  },
  // Glide an inch and reach the rear-side arm up.
  glide_reach: ({ d }) => {
    const p = lunge(lerp(0, 0.14, d), 0.48, {
      lean: -0.03 * d,
      side: 0.1 * d,
      hips: { lean: -0.1, side: 0 },
    });
    arm(p, 'R', [lerp(0.12, -0.05, d), lerp(-1, 1, d), Math.sin(Math.PI * d) + 0.04]);
    handOn(p, 'L', 'hips', [0.17, 0.07, 0.03], { elbow: [0.9, 0.05, -0.45] });
    return p;
  },
  // Low dragons with the front foot wide.
  inside_forearms: ({ b }) => {
    const p = lunge(
      0.36,
      0.58,
      { lean: 1.38 - 0.03 * b, hips: { lean: 0.8 }, curve: -0.03, neck: [0.1, 0, 0] },
      0.3,
      0.2,
    );
    forearm(p, 'L', 0.09, 0.56, 0.1);
    forearm(p, 'R', -0.16, 0.56, 0.2);
    return p;
  },
  winged: ({ b }) => {
    const p = lunge(
      0.33,
      0.56,
      { lean: 0.95 - 0.02 * b, hips: { lean: 0.55 }, neck: [-0.1, 0, 0] },
      0.3,
      0.3,
    );
    foot(p, 'L', [0.34, MAT + 0.03, 0.42], [0.7, 0.1, 1], [1.6, 0.35, 0.5]);
    palm(p, 'L', 0.12, 0.46);
    palm(p, 'R', -0.2, 0.46);
    return p;
  },
  block_forearms: ({ b, eq }) => {
    const p = lunge(
      0.33,
      0.58,
      { lean: 1.16 - 0.02 * b, hips: { lean: 0.75 }, curve: 0.01, neck: [-0.3, 0, 0] },
      0.33,
      0.12,
    );
    block(eq, [0.08, MAT, 0.42], false, Math.PI / 2, 'L');
    block(eq, [-0.12, MAT, 0.42], false, Math.PI / 2, 'R');
    hand(p, 'L', [0.08, 0.2, 0.52], {});
    hand(p, 'R', [-0.12, 0.2, 0.52], {});
    for (const s of sides) p[`elbowPole${s}`] = v(sign(s) * 0.15, -1, -0.5);
    return p;
  },
};

/** From standing in a split stance down to the padded knee and up again, beside a seat. */
const FLOOR_TRANSFER: Record<string, Shape> = {
  half_kneel: ({ d, eq }) => {
    eq.flatBench.visible = true;
    eq.flatBench.position.set(-0.68, 0, 0.05);
    const y = lerp(0.82, 0.505, d);
    const p = body({ at: [0, y, 0], lean: 0.03 });
    foot(p, 'L', [0.1, MAT + 0.002, 0.42], [0.02, 0, 1], [0.05, 0.2, 1]);
    foot(p, 'R', [-0.1, 0.13, -0.46], [0, -1.3, 1], [0, -0.3, 1]);
    handsOnHips(p);
    return p;
  },
};

// ---------------------------------------------------------------------------
// Pigeon (sleeping swan)
// ---------------------------------------------------------------------------

export function swan(lean: number, o: Trunk = {}): RigPose {
  const p = body({ at: [0, 0.15, -0.16], lean, hips: { lean: 0.75 }, curve: 0.005, ...o });
  legWorld(p, 'L', [0.42, -0.14, 0.8], [-0.92, -0.02, 0.36], [0.35, 0, 0.9]);
  legWorld(p, 'R', [0, -0.13, -1], [0, -0.04, -1], [0, -0.12, -1]);
  return p;
}
const SWAN: Record<string, Shape> = {
  fists: ({ b }) => {
    const p = swan(1.36 - 0.02 * b, { curve: -0.02, neck: [0.3, 0, 0] });
    for (const s of sides) hand(p, s, [sign(s) * 0.045, 0.075, 0.42], { elbow: [1, 0.2, 0.2] });
    return p;
  },
  brow_block: ({ b, eq }) => {
    const p = swan(1.3 - 0.02 * b, { neck: [0.35, 0, 0] });
    const brow = p.head.clone().addScaledVector(p.headForward!, 0.09);
    block(eq, [0, MAT, brow.z + 0.02]);
    for (const s of sides)
      hand(p, s, [sign(s) * 0.42, 0.05, 0.36], {
        elbow: [1, 0.1, -0.4],
        flat: [0, -1, 0],
        fingers: [sign(s) * 0.3, 0, 1],
      });
    return p;
  },
};

// ---------------------------------------------------------------------------
// Wrists
// ---------------------------------------------------------------------------

/** All fours over fixed knees and hands; `ahead` moves the shoulders past the hands. */
function rocked(ahead: number, drop = 0): RigPose {
  const p = body({ at: [0, 0.505 - drop, -0.2 + ahead], lean: 1.46, neck: [-0.2, 0, 0] });
  for (const s of sides) {
    const { hip } = solveRig(p)[s];
    legWorld(p, s, [0, KNEE_Y - hip.y, -0.2 - hip.z], [0, 0, -1], [0, -0.3, -1]);
  }
  return p;
}

const WRISTS: Record<string, Shape> = {
  // Palm heels peel up until the weight is on the knuckles.
  knuckle_roll: ({ d }) => {
    const p = rocked(0.02);
    for (const s of sides)
      hand(p, s, [sign(s) * 0.2, lerp(0.034, 0.085, d), lerp(0.25, 0.265, d)], {
        elbow: [0.3, 0, -1],
        flat: [0, 1, -1.5 * d],
        fingers: [0, -1.5 * d, 1],
      });
    return p;
  },
  // Backs of the hands down with the hips back, then over to flat palms with the shoulders forward.
  flip: ({ d }) => {
    const p = rocked(lerp(-0.12, 0.05, d), lerp(0.04, 0, d));
    const turn = Math.PI * d;
    const air = Math.sin(turn);
    for (const s of sides) {
      const m = sign(s);
      hand(p, s, [m * 0.2, lerp(0.042, 0.034, d) + 0.07 * air, 0.23], {
        elbow: [0.5, 0, -1],
        flat: [m * Math.sin(turn), -Math.cos(turn), 0],
        fingers: [0, -0.35 * air, 1],
      });
    }
    return p;
  },
  flexor_rock: ({ d }) => {
    const p = rocked(lerp(-0.08, 0.09, d), lerp(0.02, 0, d));
    for (const s of sides) palm(p, s, sign(s) * 0.2, 0.22, [0.15, 0, 1], [0.3, 0, -1]);
    return p;
  },
  // On the heels, fingers turned back to the knees, breastbone lifted.
  lion: ({ d }) => {
    const p = childsPose(0.2, {
      at: [0, 0.275, -0.3],
      lean: lerp(0.72, 0.98, d),
      hips: { lean: 0.55 },
      curve: 0.02 + 0.015 * d,
      neck: [lerp(-0.1, -0.65, d), 0, 0],
    });
    for (const s of sides) palm(p, s, sign(s) * 0.09, 0.08, [0, 0, -1], [0.7, 0, -0.7]);
    return p;
  },
};

/** Standing at a table, palms on its top. */
const TABLE: Record<string, Shape> = {
  palm_lean: ({ d, eq }) => {
    placeBlocks(eq, [{ x: 0, z: 0.52, top: 0.74, width: 1.15, depth: 0.5 }]);
    const p = body({
      at: [0, 0.865, lerp(-0.1, 0.0, d)],
      lean: lerp(0.36, 0.6, d),
      hips: { lean: lerp(0.2, 0.35, d) },
      neck: [-0.05, 0, 0],
    });
    for (const s of sides) {
      foot(p, s, [sign(s) * 0.11, 0.002, -0.16]);
      hand(p, s, [sign(s) * 0.2, 0.752, 0.36], {
        elbow: [0.3, 0, -1],
        flat: [0, 1, 0],
        fingers: [0, 0, 1],
      });
    }
    return p;
  },
};

// ---------------------------------------------------------------------------
// Face down
// ---------------------------------------------------------------------------

/** Flat on the stomach, head toward +Z. */
export function proneBody(o: Trunk = {}, x = 0): RigPose {
  const p = body({ at: [x, 0.14, -0.2], lean: Math.PI / 2 - 0.02, neck: [0.06, 0, 0], ...o });
  for (const s of sides) legWorld(p, s, [0.04, -0.1, -1], [0.04, -0.03, -1], [0.05, -0.12, -1]);
  return p;
}
/** Chest pressed up by the arms while the hips stay down. */
function pressUp(up: number, handZ: number, x = 0): RigPose {
  const p = proneBody(
    {
      lean: lerp(1.52, 0.72, up),
      hips: { lean: lerp(1.52, 1.25, up) },
      curve: lerp(0, 0.045, up),
      neck: [lerp(0.02, -0.4, up), 0, 0],
    },
    x,
  );
  for (const s of sides) palm(p, s, sign(s) * 0.23, handZ, [0, 0, 1], [0.35, 0.2, -1]);
  return p;
}

const PRESS_UP: Record<string, Shape> = {
  press_up: ({ d }) => pressUp(d, 0.2),
  // Two presses, the second one higher.
  repeated: ({ c }) =>
    pressUp(
      keyframes(c, [
        [0, 0],
        [0.1, 0],
        [0.28, 0.66],
        [0.36, 0.66],
        [0.52, 0],
        [0.58, 0],
        [0.78, 1.06],
        [0.86, 1.06],
      ]),
      0.2,
    ),
  // Hips laid to the right of the middle, hands and chest straight ahead.
  offset_right: ({ d }) => {
    const p = pressUp(d, 0.2, -0.11);
    // The chest comes back over the hands.
    const side = 0.1;
    for (const k of ['ribcage', 'head'] as const) p[k].x += side;
    p.spineMid!.x += side * 0.35;
    return p;
  },
  // Forearms down, then straight arms with the palms turned out.
  sphinx_to_seal: ({ d }) => {
    const p = proneBody({
      lean: lerp(1.08, 0.62, d),
      hips: { lean: lerp(1.42, 1.25, d) },
      curve: lerp(0.02, 0.05, d),
      neck: [lerp(-0.6, -0.35, d), 0, 0],
    });
    for (const s of sides) {
      hand(p, s, [sign(s) * 0.24, lerp(0.05, 0.034, d), 0.4], {
        flat: [0, 1, 0],
        fingers: [sign(s) * lerp(0, 0.6, ramp(d, 0, 0.3)), 0, 1],
      });
      p[`elbowPole${s}`] = v(sign(s) * 0.25, -1, lerp(-0.15, -0.8, d));
    }
    return p;
  },
};

/** Rolled up onto the side of an outstretched left arm. */
function wing(roll: number, up: number): RigPose {
  const p = body({
    at: [-0.02, 0.16, -0.2],
    lean: Math.PI / 2 - 0.02,
    twist: -roll,
    neck: [0, 0.1, 0.35],
  });
  legWorld(p, 'L', [0.02, -0.12, -1], [0.02, -0.04, -1], [0.3, -0.12, -1]);
  const sh = p.ribcage.clone().addScaledVector(p.torsoRight, -0.19);
  palm(p, 'L', sh.x + 0.5, sh.z + up, [1, 0, up * 1.5], [0, 0, -1]);
  hand(p, 'R', [-0.2, 0.034, 0.12], { flat: [0, 1, 0], fingers: [0, 0, 1] });
  p.elbowPoleR = v(-0.7, 1, -0.3);
  return p;
}

const PRONE: Record<string, Shape> = {
  // Top foot stepped over behind for a long, deep roll.
  open_wing: ({ b }) => {
    const p = wing(1.0 + 0.03 * b, 0.06);
    foot(p, 'R', [0.22, MAT + 0.03, -0.55], [0.8, 0, -0.5], [-0.3, 1, 0.2]);
    return p;
  },
  // A small roll with both legs long.
  easy_wing: ({ b }) => {
    const p = wing(0.45 + 0.03 * b, 0.14);
    legWorld(p, 'R', [0.1, -0.12, -1], [0.1, -0.06, -1], [0.3, -0.12, -1]);
    return p;
  },
  // Both shins fall outward from bent knees.
  hips_turned_in: ({ d }) => {
    const p = proneBody({ at: [0, 0.14, -0.05] });
    const a = 0.95 * d;
    for (const s of sides)
      legWorld(p, s, [0.03, -0.1, -1], [Math.sin(a), Math.cos(a), 0], [0.05, 0.1, -1]);
    pillow(p, 0.62);
    return p;
  },
  // Heel toward the seat as the head lifts, both down again.
  femoral_slider: ({ d }) => {
    const p = proneBody({
      at: [0, 0.14, -0.05],
      lean: lerp(1.55, 1.42, d),
      hips: { lean: 1.54 },
      neck: [lerp(0.06, -0.45, d), 0, 0],
      curve: 0.012 * d,
    });
    const bend = lerp(0.02, 1.9, d);
    legWorld(
      p,
      'L',
      [0.03, -0.1, -1],
      [0.02, Math.sin(bend), -Math.cos(bend)],
      [0, lerp(-0.12, 0.7, d), -1],
    );
    pillow(p, 0.62);
    return p;
  },
  // Propped on one slanted forearm, the other hand pressing the foot down beside the hip.
  half_frog: ({ b }) => {
    const p = proneBody({
      at: [0, 0.14, -0.05],
      lean: 1.06 - 0.02 * b,
      hips: { lean: 1.42 },
      curve: 0.02,
      neck: [-0.55, 0, 0],
    });
    legWorld(p, 'L', [0.12, -0.1, -1], [0.1, 0.42, 0.95], [0.1, 0.2, 1]);
    hand(p, 'L', onLeg(p, 'L', 'shin', 1, [0.0, 0.1, 0.05]), {
      elbow: [0.6, 1, -0.6],
      flat: [0, 1, 0],
      fingers: [0, 0, 1],
    });
    const sh = spot(p, 'chest', 'R', [0.196, 0, 0]);
    hand(p, 'R', [sh.x + 0.17, 0.052, sh.z + 0.18], {});
    p.elbowPoleR = v(-0.2, -1, -0.1);
    return p;
  },
};

export const KNEELS = {
  child_shape: shapes(CHILD),
  dog_shape: shapes(DOGS),
  frog_shape: shapes(FROG),
  side_leg_kneel: shapes(SIDE_LEG),
  low_lunge: shapes(
    Object.fromEntries(Object.entries(LUNGE).map(([k, shape]) => [k, along(-0.18, shape)])),
  ),
  floor_transfer: shapes(FLOOR_TRANSFER),
  swan: shapes(SWAN),
  wrist_shape: shapes(WRISTS),
  wrist_table: shapes(TABLE, false),
  press_up: shapes(PRESS_UP),
  prone_shape: shapes(PRONE),
};
