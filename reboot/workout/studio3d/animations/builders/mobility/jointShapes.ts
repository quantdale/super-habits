import { keyframes } from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import { placeBlocks } from '@/reboot/workout/studio3d/animations/builders/lower/shared';
import {
  allFours,
  arm,
  arms,
  benchSit,
  body,
  foot,
  hand,
  handOn,
  legWorld,
  longSit,
  loopPath,
  mix,
  ramp,
  sideLie,
  sides,
  stand,
  TAU,
  v,
  wallFace,
  type BodyOptions,
  type Motion,
  type Vec3,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';
import { lie } from '@/reboot/workout/studio3d/animations/builders/mobility/supine';
import {
  lerp,
  MAT,
  shapes,
  sign,
  tips,
  type Shape,
} from '@/reboot/workout/studio3d/animations/builders/mobility/shapes';

/** Wrists, shoulder blades, spine, trunk turns and hips on hands and knees. */

type Trunk = Partial<BodyOptions>;

// ---------------------------------------------------------------------------
// Wrists
// ---------------------------------------------------------------------------

/** A flat hand with its fingers along `fingers`; `back` is where the back of the hand faces. */
export function aimHand(p: RigPose, s: Side, fingers: Vec3, back: Vec3) {
  const f = v(...fingers).normalize();
  const b = v(...back);
  p[`handPosture${s}`] = 'flat';
  p[`handForward${s}`] = f;
  p[`handPalmNormal${s}`] = b.addScaledVector(f, -b.dot(f)).normalize();
}
/** Direction of a forearm, for a hand in line with it. */
export function handLine(p: RigPose, s: Side): Vec3 {
  const { elbow, hand: wrist } = solveRig(p)[s];
  const line = wrist.clone().sub(elbow).normalize();
  return [line.x, line.y, line.z];
}

/** Circle angle that passes the middle of the first label at the top. */
const turn = (c: number) => c * TAU - Math.PI / 4;

const HANDS: Record<string, Shape> = {
  // Interlaced fingers; the wave runs up one wrist, over the knuckles and down the other.
  interlaced_wave: ({ c }) => {
    const p = stand({ neck: [0.15, 0, 0] });
    const a = c * TAU;
    const wave = (lag: number) => 0.055 * Math.sin(a - lag);
    const at: Record<Side, number> = { L: wave(0), R: wave(Math.PI / 2) };
    const middle = wave(Math.PI / 4) * 1.2;
    for (const s of sides) {
      const m = sign(s);
      handOn(p, s, 'chest', [0.095, -0.06 + at[s], 0.3], { elbow: [1, -0.5 + 5 * at[s], 0] });
      aimHand(p, s, [-m * 0.09, middle - at[s], 0.02], [0, 1, 0]);
    }
    return p;
  },
  // Seated, forearms loose, open hands circling palm down.
  loose_circles: ({ c, eq }) => {
    const p = benchSit(eq, 0.04);
    const a = turn(c);
    for (const s of sides) {
      const m = sign(s);
      arm(p, s, [0.3, -1, 0.35], [0.1, 0.12, 1]);
      aimHand(p, s, [m * 0.7 * Math.sin(a), 0.75 * Math.cos(a), 1], [0, 1, 0]);
    }
    return p;
  },
  // Arms ahead and wide: one palm spirals up as the other turns down and out.
  silk_wring: ({ d }) => {
    const p = stand({ at: [0.02 * d, 0.872, 0], neck: [0, 0, 0.6 * d] }, 0.15);
    const roll = (s: Side, a: number) => {
      const m = sign(s);
      const line: Vec3 = [0.62, -0.28, 0.8];
      arm(p, s, line, [line[0], line[1] + 0.03, line[2]]);
      const along: Vec3 = [m * line[0], line[1], line[2]];
      aimHand(p, s, along, [m * Math.cos(a), -Math.sin(a), 0]);
    };
    roll('L', 1.7 * d);
    roll('R', -2.3 * d);
    p.shoulderProtractR = 0.02 * d;
    return p;
  },
  // Thumbs up as on a club: hinge up, bow, release down, extend.
  club_hinge: ({ c }) => {
    const p = stand({ lean: 0.08, hips: { lean: 0.05 } }, 0.14);
    const a = turn(c);
    for (const s of sides) {
      const m = sign(s);
      arm(p, s, [0.06, -1, 0.05], [-0.12, 0, 1]);
      aimHand(p, s, [-m * 0.5 * Math.sin(a), 0.95 * Math.cos(a), 0.9], [m, 0, 0]);
    }
    return p;
  },
  // Forearms upright as if on holds, open hands tracing the widest circle.
  raised_circles: ({ c }) => {
    const p = stand();
    const a = turn(c);
    for (const s of sides) {
      const m = sign(s);
      arm(p, s, [0.35, -0.85, 0.5], [0.12, 1, 0.3]);
      aimHand(p, s, [-m * 0.75 * Math.sin(a), 1, 0.85 * Math.cos(a)], [0, 0.2, -1]);
    }
    return p;
  },
};

// ---------------------------------------------------------------------------
// Shoulder blades
// ---------------------------------------------------------------------------

/** Up, back, down, forward. */
function blades(p: RigPose, c: number) {
  const a = turn(c);
  for (const s of sides) {
    p[`shoulderLift${s}`] = 0.01 + 0.05 * Math.cos(a);
    p[`shoulderProtract${s}`] = 0.005 - 0.045 * Math.sin(a);
  }
}

const BLADES: Record<string, Shape> = {
  at_desk: ({ c, eq }) => {
    placeBlocks(eq, [{ x: 0, z: 0.5, top: 0.74, width: 1.1, depth: 0.42 }]);
    const p = stand();
    arms(p, [0.13, -1, 0], [0.11, -1, 0.02]);
    blades(p, c);
    return p;
  },
  hang_ready: ({ c }) => {
    const p = stand();
    arms(p, [0.14, 1, 0.12], [0.1, 1, 0.1]);
    blades(p, c);
    return p;
  },
};

// ---------------------------------------------------------------------------
// Hands and knees
// ---------------------------------------------------------------------------

const KNEE = 0.085;
type Moved = Trunk & {
  /** Hip travel over the knees. */
  dx?: number;
  dz?: number;
  /** Half the distance between the knees. */
  half?: number;
};
/** All fours with knees and hands staying where they are while the hips travel. */
export function tabletop({ dx = 0, dz = 0, half = 0.098, ...o }: Moved = {}): RigPose {
  const splay = half - 0.098;
  const drop = Math.max((splay - dx) ** 2, (splay + dx) ** 2);
  const y = KNEE + Math.sqrt(0.42 ** 2 - drop - dz ** 2) - 0.001;
  const p = body({ at: [dx, y, -0.2 + dz], lean: 1.46, neck: [-0.2, 0, 0], ...o });
  for (const s of sides) {
    const m = sign(s);
    const { hip } = solveRig(p)[s];
    legWorld(
      p,
      s,
      [m * (m * half - hip.x), KNEE - hip.y, -0.2 - hip.z],
      [0, 0.02, -1],
      [0, -0.3, -1],
    );
    hand(p, s, [m * 0.2, 0.034, 0.25], {
      elbow: [0.4, 0.4, 0.2],
      flat: [0, 1, 0],
      fingers: [0, 0, 1],
    });
  }
  return p;
}

/** Spine from fully rounded (-1) to fully arched (+1), section by section. */
const spine = (tail: number, middle: number, head: number): Trunk => ({
  hips: { lean: 1.44 + 0.36 * tail },
  curve: 0.078 * middle,
  neck: [lerp(0.68, -0.62, 0.5 + 0.5 * head), 0, 0],
});

const SPINE: Record<string, Shape> = {
  // Head hangs, then draws up into line with the back.
  skull_glide: ({ d }) => tabletop({ neck: [lerp(0.95, -0.08, d), 0, 0] }),
  // Only the pelvis moves.
  tail_tilt: ({ c }) => {
    const t = keyframes(c, [
      [0, 0],
      [0.2, 0],
      [0.38, -1],
      [0.5, -1],
      [0.64, 0],
      [0.74, 0],
      [0.88, 0.8],
    ]);
    return tabletop({ hips: { lean: 1.44 + 0.3 * t }, curve: 0.016 * t });
  },
  // A soft belly on the breath in, drawn up toward a still spine on the breath out.
  belly_hug: ({ d }) => tabletop({ curve: lerp(0.034, -0.012, d), neck: [-0.08, 0, 0] }),
  // Small ripple from tailbone to head while the weight drifts from one knee to the opposite hand.
  diagonal_ripple: ({ c }) => {
    const at = (lag: number) => 0.45 * Math.sin((c - 0.12 - lag) * TAU);
    const drift = Math.sin((c - 0.12) * TAU);
    return tabletop({
      ...spine(at(0), at(0.12), at(0.26)),
      dx: 0.035 * drift,
      dz: 0.05 * drift,
    });
  },
  // Rounds into cat, returns to a level back, then lifts only the breastbone.
  cat_to_neutral: ({ c }) => {
    const cat = ramp(c, 0.18, 0.44) - ramp(c, 0.5, 0.72);
    const heart = ramp(c, 0.74, 0.86) - ramp(c, 0.92, 1);
    return tabletop({
      ...spine(-cat, -cat, 0.35 - 1.25 * cat + 0.85 * heart),
      lean: 1.46 - 0.08 * heart,
      half: 0.17,
    });
  },
  // Rocks forward into the arch and back into the dome.
  rocking_wave: ({ c }) => {
    const at = (lag: number) =>
      keyframes((c - lag + 1) % 1, [
        [0, 0],
        [0.14, 0],
        [0.36, 1],
        [0.62, -1],
        [0.86, 0],
      ]);
    return tabletop({ ...spine(at(0), at(0.05), at(0.11)), dz: 0.02 + 0.09 * at(0.03) });
  },
  // Straight arms: the chest is pushed away from the floor, then sinks between the blades.
  blade_ramps: ({ c }) => {
    const spread = keyframes(c, [
      [0, 0],
      [0.18, 0],
      [0.3, 1],
      [0.5, 1],
      [0.74, -1],
      [0.93, -1],
    ]);
    const p = tabletop({ lean: 1.46 - 0.06 * spread, curve: -0.008 * spread });
    for (const s of sides) p[`shoulderProtract${s}`] = 0.005 + 0.045 * spread;
    return p;
  },
};

const HIPS: Record<string, Shape> = {
  short_rock_back: ({ d }) => tabletop({ dz: -0.16 * d, half: 0.14, neck: [-0.12, 0, 0] }),
  figure_eight: ({ c }) => {
    // Right loop first, crossing the middle twice.
    const a = -(c - 0.125) * TAU;
    return tabletop({
      dx: 0.085 * Math.sin(a),
      dz: -0.02 + 0.06 * Math.sin(2 * a),
      half: 0.14,
      hips: { lean: 1.46, twist: 0.12 * Math.sin(a) },
    });
  },
  // Over one knee first, then back into the hip pocket.
  one_hip_sink: ({ d }) =>
    tabletop({ dx: 0.09 * ramp(d, 0, 0.6), dz: -0.13 * ramp(d, 0.35, 1), neck: [-0.1, 0, 0] }),
  // One bent knee: out to the side, back and up, then under again.
  knee_circle: ({ c }) => {
    const p = allFours();
    const thigh = loopPath(c, [
      [0.05, -0.95, 0.25],
      [1, -0.08, 0.2],
      [0.6, 0.12, -0.85],
      [0.06, -0.3, -1],
    ]);
    const shin = loopPath(c, [
      [0.02, 0.05, -1],
      [0.1, 0.05, -1],
      [0.35, 0.8, -0.45],
      [0.02, 0.75, -0.7],
    ]);
    legWorld(p, 'L', thigh, shin, [thigh[0] * 0.5, thigh[1] - 0.4, thigh[2] * 0.4 - 0.3]);
    return p;
  },
};

// ---------------------------------------------------------------------------
// Neck and trunk, upright
// ---------------------------------------------------------------------------

/** Both feet wide with the hips moved over one of them. */
function wideStance(half: number, o: BodyOptions): RigPose {
  const p = body(o);
  for (const s of sides) {
    const m = sign(s);
    foot(p, s, [m * half, 0.002, 0], [m * 0.18, 0, 1], [m * 0.25, 0, 1]);
  }
  return p;
}
/** Lifts the heel of a foot that is being unloaded and turns it in with the hips. */
function heelFree(p: RigPose, s: Side, half: number, t: number) {
  const m = sign(s);
  foot(
    p,
    s,
    [m * half, 0.002 + 0.06 * t, 0.03 * t],
    [m * (0.18 - 0.95 * t), -0.5 * t, 1],
    [m * (0.25 - 0.95 * t), 0, 1],
  );
}
/** A curved path from `a` to `z`, pulled toward `b` on the way. */
export const bow = (a: Vec3, b: Vec3, z: Vec3, t: number): Vec3 =>
  mix(mix(a, b, t), mix(b, z, t), t);

const TRUNK: Record<string, Shape> = {
  salute: ({ d }) => {
    const p = stand({ curve: 0.02 * d, neck: [-0.18 * d, 0, 0] }, 0.07);
    const a = lerp(0.16, Math.PI - 0.06, d);
    const line: Vec3 = [Math.sin(a), -Math.cos(a), 0.04];
    arms(p, line);
    for (const s of sides) {
      const m = sign(s);
      p[`shoulderLift${s}`] = 0.025 * d;
      // Palms turn to face each other at the top.
      aimHand(p, s, [m * line[0], line[1], line[2]], mix([m, 0.2, 0], [m, 0, 0], d));
    }
    return p;
  },
  lumbar_arch: ({ d }) => {
    const p = stand({
      at: [0, 0.876, 0.09 * d],
      lean: -0.5 * d,
      hips: { lean: -0.12 * d },
      curve: 0.065 * d,
      neck: [-0.12 * d, 0, 0],
    });
    for (const s of sides) {
      handOn(p, s, 'hips', [0.065, 0.13, -0.135], {
        elbow: [0.7, 0, -1],
        flat: [0, 0, -1],
        fingers: [-sign(s) * 0.2, -1, 0],
      });
    }
    return p;
  },
  // One hand over the crown, the other behind the back; the chest turns open and up.
  drawing_saber: ({ d }) => {
    const p = stand(
      {
        twist: 0.75 * d,
        side: -0.1 * d,
        lean: -0.1 * d,
        hips: { twist: 0.12 * d },
        neck: [-0.22 * d, 0, 0.3 * d],
      },
      0.17,
    );
    handOn(p, 'L', 'chest', bow([0.34, -0.42, 0.12], [0.62, 0.42, 0.1], [0, 0.35, -0.02], d), {
      elbow: [1, 0.35 * d - 0.3 * (1 - d), -0.15],
    });
    handOn(p, 'R', 'chest', bow([0.34, -0.42, 0.12], [0.5, -0.4, -0.25], [0.02, -0.24, -0.16], d), {
      elbow: [1, lerp(-0.3, -0.4, d), lerp(-0.15, -0.8, d)],
    });
    return p;
  },
  // Rounded palms carried low across the belly, then up to the rear corner.
  gaze_moon: ({ d }) => {
    const p = wideStance(0.24, {
      at: [0.09 * d, 0.82 - 0.03 * (1 - d), 0],
      twist: 0.85 * d,
      hips: { twist: 0.3 * d },
      side: -0.06 * d,
      neck: [0.1 - 0.4 * d, 0, 0.3 * d],
    });
    handOn(p, 'L', 'chest', bow([0.12, -0.42, 0.24], [0.42, -0.25, 0.36], [0.3, 0.34, 0.28], d), {
      elbow: [1, -0.65, 0],
    });
    handOn(p, 'R', 'chest', bow([0.12, -0.42, 0.24], [0, -0.3, 0.4], [-0.02, 0.2, 0.4], d), {
      elbow: [1, -0.65, 0],
    });
    return p;
  },
  // All the weight over one leg, arms wide on the horizon, the free heel peeled up.
  rock_and_twist: ({ d }) => {
    const p = wideStance(0.33, {
      at: [0.24 * d, 0.79 + 0.02 * d, 0],
      twist: 1.15 * d,
      hips: { twist: 0.6 * d },
    });
    heelFree(p, 'R', 0.33, d);
    arms(p, [1, 0.06, 0.12]);
    return p;
  },
  // Head, chest and both thumbs turn as one block.
  thumbs_block: ({ d }) => {
    const p = stand({ twist: 0.8 * d, hips: { twist: 0.35 * d } }, 0.07);
    for (const s of sides) handOn(p, s, 'chest', [0.028, 0.06, 0.5], { elbow: [0.6, -1, 0] });
    return p;
  },
  // Hands as on a wheel, eyes past the shoulder.
  blind_spot: ({ d }) => {
    const p = stand(
      { at: [0, 0.865, 0], twist: 0.8 * d, hips: { twist: 0.15 * d }, neck: [0, 0, 0.75 * d] },
      0.19,
    );
    for (const s of sides) {
      handOn(p, s, 'chest', [0.17, -0.1, 0.36], { elbow: [0.6, -1, -0.1] });
    }
    return p;
  },
  // Address posture with the hips held still.
  backswing_coil: ({ d }) => {
    const p = wideStance(0.23, {
      at: [0, 0.8, -0.1],
      lean: 0.5,
      twist: 1.15 * d,
      hips: { lean: 0.5, twist: 0.18 * d },
      neck: [-0.05, 0, -0.85 * d],
    });
    // Hands closed as on a grip.
    for (const s of sides) handOn(p, s, 'chest', [0.025, -0.26, 0.38], { elbow: [0.7, -1, 0] });
    return p;
  },
  // Parallel palms round a big wheel: low past the knees, up one side, over, down the other.
  flywheel: ({ c }) => {
    const a = (c - 0.125) * TAU;
    const low = 0.5 + 0.5 * Math.cos(a);
    const over = Math.sin(a);
    const p = wideStance(0.27, {
      at: [0.12 * over, lerp(0.825, 0.66, low), -0.12 * low],
      lean: 0.62 * low,
      side: 0.3 * over,
      hips: { side: 0.06 * over },
      neck: [-0.15 * low - 0.2 * (1 - low), 0, 0],
    });
    const middle = p.ribcage.clone().add(v(0.4 * over, 0.03 - 0.42 * Math.cos(a), 0.24));
    for (const s of sides) {
      hand(p, s, middle.clone().add(v(sign(s) * 0.12, 0, 0)), { elbow: [0.9, -0.6, -0.1] });
    }
    return p;
  },
  // Both straight arms: forward, overhead, wide past the back, down.
  double_crawl: ({ c }) => {
    const p = stand();
    arms(
      p,
      loopPath(c, [
        [0.1, -0.7, 0.72],
        [0.06, 1, 0.3],
        [0.6, 0.45, -0.68],
        [0.3, -0.95, -0.5],
      ]),
    );
    return p;
  },
  // Streamline on the pool deck: chest leads, hips and knees follow.
  dolphin: ({ c }) => {
    const at = (lag: number) => Math.sin((c - lag) * TAU);
    const [chest, hips, knees] = [at(0), at(0.18), at(0.32)];
    const p = stand({
      at: [0, 0.845 - 0.025 * knees, 0.05 * hips],
      lean: 0.04 - 0.16 * chest,
      hips: { lean: 0.2 * hips },
      curve: 0.07 * at(0.08),
      neck: [0.12 * chest, 0, 0],
    });
    const back = 0.22 * chest;
    arms(p, [-0.1, 1, 0.12 - back], [-0.32, 1, 0.12 - back]);
    for (const s of sides) p[`shoulderLift${s}`] = 0.03;
    return p;
  },
  // Eyes past the shoulder, chest still, palms turning out.
  owl: ({ d }) => {
    const p = stand({ at: [0, 0.868, 0], neck: [0, 0, 1.2 * d], curve: 0.012 * d }, 0.14);
    arms(p, [0.24 + 0.2 * d, -1, -0.12 * d], [0.2 + 0.22 * d, -1, 0.04 - 0.1 * d]);
    for (const s of sides) {
      const a = 1.7 * d;
      aimHand(p, s, handLine(p, s), [sign(s) * Math.cos(a), 0, -Math.sin(a)]);
      p[`shoulderProtract${s}`] = -0.03 * d;
    }
    return p;
  },
  // Both palms draw down below one collarbone; the head tips away and up.
  scalene_anchor: ({ b }) => {
    const p = stand({ neck: [-0.34, -0.42 - 0.03 * b, -0.12] });
    handOn(p, 'L', 'chest', [0.075, 0.06, 0.135], {
      elbow: [1, -0.8, 0.1],
      flat: [0, 0, 1],
      fingers: [-1, 0.3, 0],
    });
    handOn(p, 'R', 'chest', [-0.085, 0.045, 0.165], {
      elbow: [1, -0.8, 0.2],
      flat: [0, 0, 1],
      fingers: [1, 0.3, 0],
    });
    return p;
  },
  // Seated; fingers behind the neck help the last part of the turn.
  assisted_neck_turn: ({ d, eq }) => {
    const p = benchSit(eq, 0, 0.004, { neck: [-0.04 * d, 0, 1.05 * d] });
    handOn(p, 'L', 'chest', [0.075, 0.13, -0.085], { elbow: [1, 0.15, 0.55] });
    handOn(p, 'R', 'hips', [0.06, 0.1, 0.3], { elbow: [0.7, -0.4, -0.5] });
    return p;
  },
};

// ---------------------------------------------------------------------------
// On the floor
// ---------------------------------------------------------------------------

const FLOOR: Record<string, Shape> = {
  // Lying on the side, the top palm slides out past the lower one as the ribs roll.
  arm_telescope: ({ d }) => {
    const p = sideLie({ twist: 0.42 * d, hips: { side: Math.PI / 2 }, neck: [0, 0.14, 0.12 * d] });
    legWorld(p, 'L', [-0.05, -0.03, 1], [-1, 0, -0.05], [-0.05, 0, 1]);
    legWorld(p, 'R', [0.05, -0.09, 1], [1, -0.05, -0.05], [0.05, 0, 1]);
    hand(p, 'L', [p.ribcage.x + 0.03, MAT + 0.02, 0.48], {
      elbow: [0, 0, 1],
      flat: [0, 1, 0],
      fingers: [0, 0, 1],
    });
    hand(p, 'R', [p.ribcage.x + 0.03, MAT + 0.07, 0.4 + 0.18 * d], {
      elbow: [1, -0.6, 0],
      flat: [0, 1, 0],
      fingers: [0, 0, 1],
    });
    return p;
  },
  // On the back, both soles walked down a wall to one side.
  wall_walk_twist: ({ b, eq }) => {
    const back = -Math.PI / 2;
    const tip = 0.98 + 0.02 * b;
    const p = lie({
      at: [-0.02, 0.15, 0.1],
      hips: { lean: back, side: 0, twist: -0.6 },
      twist: -0.04,
      neck: [0.06, 0, -0.5],
    });
    for (const s of sides) {
      const m = sign(s);
      const a = tip + (s === 'L' ? 0.1 : -0.18);
      legWorld(
        p,
        s,
        [m * Math.sin(a), Math.cos(a), 0.06],
        [0, 0, 1],
        [m * Math.sin(a), Math.cos(a), 0],
      );
      hand(p, s, [m * 0.68, MAT + 0.03, p.ribcage.z - 0.04], {
        elbow: [0, -0.2, -1],
        flat: [0, -1, 0],
        fingers: [m, 0, 0],
      });
    }
    wallFace(eq, 'front', solveRig(p).L.ankle.z + 0.062);
    return p;
  },
  // Leaning back with one straight leg clear of the mat; the foot points long and circles.
  flutter_foot: ({ c }) => {
    const p = longSit(-0.42, 0.06, { curve: -0.02, neck: [0.35, 0, 0] });
    for (const s of sides) tips(p, s, sign(s) * 0.24, -0.86);
    const toe = loopPath(c, [
      [0.02, 1, 0.3],
      [0, 0.52, 1],
      [-0.75, 0.6, 0.75],
      [0.55, 0.9, 0.3],
    ]);
    legWorld(p, 'L', [0.06, 0.3, 1], [0.05, 0.28, 1], toe);
    return p;
  },
};

// ---------------------------------------------------------------------------
// Leg swings without support
// ---------------------------------------------------------------------------

function freeSwing(c: number, front: number, rear: number, kick: number): [RigPose, number] {
  const swing = -Math.cos(TAU * (c - 0.875));
  const p = stand({ at: [-0.075, 0.876, 0], lean: -0.05 * swing, hips: { lean: 0 } });
  foot(p, 'R', [-0.11, 0.002, 0], [-0.05, 0, 1], [-0.05, 0, 1]);
  const a = lerp(-rear, front, 0.5 + 0.5 * swing);
  const bend = 0.1 + kick * Math.max(0, -swing);
  legWorld(
    p,
    'L',
    [0.03, -Math.cos(a), Math.sin(a)],
    [0.03, -Math.cos(a - bend), Math.sin(a - bend)],
    [0, Math.sin(a - bend) + 0.05, Math.cos(a - bend)],
  );
  return [p, swing];
}

const SWINGS: Record<string, Shape> = {
  // Runner's arms: opposite arm and leg.
  runner: ({ c }) => {
    const [p, swing] = freeSwing(c, 1.35, 0.6, 1.1);
    for (const s of sides) {
      const t = -sign(s) * swing;
      arm(p, s, [0.15, -1, 0.75 * t], [-0.1, 0.35 + 0.4 * t, 1]);
    }
    return p;
  },
  // Fists up as for a push kick, straight leg.
  fighter: ({ c }) => {
    const [p] = freeSwing(c, 1.62, 0.72, 0.25);
    for (const s of sides) handOn(p, s, 'chest', [0.1, 0.12, 0.24], { elbow: [0.4, -1, 0.1] });
    return p;
  },
};

export const JOINT_SHAPES = {
  hand_shape: shapes(HANDS, false),
  blade_shape: shapes(BLADES, false),
  spine_shape: shapes(SPINE),
  table_hip_shape: shapes(HIPS),
  trunk_shape: shapes(TRUNK, false),
  floor_joint_shape: shapes(FLOOR),
  free_swing: shapes(SWINGS, false),
} satisfies Record<string, Motion>;
