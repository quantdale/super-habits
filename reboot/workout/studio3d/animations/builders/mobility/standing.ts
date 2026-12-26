import { keyframes, positionBandBetween } from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  arm,
  arms,
  armsCrossed,
  benchSit,
  body,
  breath,
  foot,
  hand,
  handOn,
  handsOnHips,
  leg,
  mat,
  out,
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
import {
  footLow,
  kneeDrive,
  kneeUp,
  stork,
  surface,
} from '@/reboot/workout/studio3d/animations/builders/mobility/balance';
import { onWallAhead } from '@/reboot/workout/studio3d/animations/builders/mobility/upright';
import {
  blocks,
  lerp,
  shapes,
  sign,
  type Shape,
} from '@/reboot/workout/studio3d/animations/builders/mobility/shapes';
import { crossed } from '@/reboot/workout/studio3d/animations/builders/mobility/seats';

/** Standing stretches and balance drills. The figure faces +Z. */

type Trunk = Partial<BodyOptions>;

/** Pelvis height that keeps a leg straight when its foot is `reach` metres ahead or behind. */
const overLeg = (reach: number) => Math.sqrt(0.824 ** 2 - reach ** 2) + 0.06;
/** Hands hanging relaxed beside the thighs. */
const relaxed = (p: RigPose) => arms(p, [0.16, -1, 0.02], [0.08, -1, 0.14]);
const handOnHip = (p: RigPose, s: Side) =>
  handOn(p, s, 'hips', [0.17, 0.07, 0.03], { elbow: [0.9, 0.05, -0.45] });

// ---------------------------------------------------------------------------
// Calves
// ---------------------------------------------------------------------------

function onSlant(eq: EquipmentSet, o: BodyOptions): RigPose {
  surface(eq, { on: 'slant' });
  const p = body(o);
  for (const s of sides) foot(p, s, [sign(s) * 0.1, 0.09, 0], [0, 0.35, 0.94], [0, 0.2, 1]);
  return p;
}

const CALF: Record<string, Shape> = {
  // The ankles do the leaning; the shin pull carries the whole body further forward.
  slant_lean: ({ d, eq }) => {
    const t = lerp(-0.02, 0.19, d);
    const p = onSlant(eq, { at: [0, 0.957 - 0.42 * t * t, 0.86 * t], lean: 1.05 * t });
    handsOnHips(p);
    return p;
  },
  slant_wall: ({ b, eq }) => {
    const wall = 0.56;
    wallFace(eq, 'front', wall);
    const p = onSlant(eq, { at: [0, 0.95, 0.13 + 0.008 * b], lean: 0.16 });
    for (const s of sides) onWallAhead(p, s, [sign(s) * 0.2, 1.33, wall - 0.034]);
    return p;
  },
  // Straight rear leg, heel down; the hips move toward the wall after the push.
  wall_press: ({ d, eq }) => {
    const wall = 0.56;
    wallFace(eq, 'front', wall);
    const z = lerp(-0.2, -0.03, d);
    const p = body({ at: [0, overLeg(z + 0.5), z], lean: lerp(0.18, 0.28, d) });
    foot(p, 'L', [0.1, 0.002, -0.5], [0, 0, 1], [0, 0.2, 1]);
    foot(p, 'R', [-0.1, 0.002, 0.2], [0, 0, 1], [0, 0.2, 1]);
    for (const s of sides) onWallAhead(p, s, [sign(s) * 0.2, 1.24, wall - 0.034]);
    return p;
  },
};

// ---------------------------------------------------------------------------
// Chest, shoulders and neck
// ---------------------------------------------------------------------------

/** One upright of the rig stands in for a door frame beside the left arm. */
function doorFrame(eq: EquipmentSet, z: number) {
  eq.pullupRig.visible = true;
  eq.pullupRig.position.z = z;
}
function split(p: RigPose, front: number, rear: number, x = 0) {
  foot(p, 'R', [x - 0.1, 0.002, front], [0, 0, 1], [0, 0.2, 1]);
  foot(p, 'L', [x + 0.1, 0.002, rear], [0, 0, 1], [0, 0.1, 1]);
}

const CHEST: Record<string, Shape> = {
  // Forearm vertical on the frame; it lets go backward once the pull starts.
  frame_rotation: ({ d, eq }) => {
    doorFrame(eq, 0.02);
    const p = body({ at: [0.17, 0.85, -0.02], lean: 0.04, twist: -0.12, neck: [0, 0, 0.1] });
    split(p, 0.2, -0.2, 0.15);
    const { shoulder } = solveRig(p).L;
    const off = Math.max(0, (d - 0.62) / 0.38);
    const elbow = v(shoulder.x + 0.265, shoulder.y, shoulder.z - 0.06);
    const back = lerp(0.03, 0.42, off);
    hand(p, 'L', elbow.clone().add(v(0, 0.254 * Math.cos(back), -0.254 * Math.sin(back))), {
      flat: [0, -Math.sin(back), -Math.cos(back)],
      fingers: [0, Math.cos(back), -Math.sin(back)],
    });
    p.elbowPoleL = elbow.sub(shoulder.clone().lerp(p.handL, 0.5)).normalize();
    handOnHip(p, 'R');
    return p;
  },
  // The whole body glides through the frame with the ribs down.
  frame_glide: ({ b, eq }) => {
    doorFrame(eq, -0.02);
    const p = body({ at: [0.19, 0.83, 0.07 + 0.01 * b], lean: 0.05, twist: -0.16 });
    split(p, 0.36, -0.22, 0.17);
    p.shoulderProtractL = -0.03;
    const { shoulder } = solveRig(p).L;
    const elbow = v(shoulder.x + 0.23, shoulder.y, -0.105);
    hand(p, 'L', elbow.clone().add(v(0, 0.255, 0.005)), { flat: [0, 0, -1], fingers: [0, 1, 0] });
    p.elbowPoleL = elbow.sub(shoulder.clone().lerp(p.handL, 0.5)).normalize();
    handOn(p, 'R', 'chest', [0.06, -0.24, 0.13], {
      elbow: [0.9, -0.6, 0],
      flat: [0, 0, 1],
      fingers: [1, 0, 0],
    });
    return p;
  },
  // Long arm on the wall behind; the chest turns away as the range opens.
  wall_long_arm: ({ d, eq }) => {
    const face = 0.36;
    wallFace(eq, 'left', face);
    const p = body({
      at: [0, 0.86, 0],
      lean: 0.02,
      twist: lerp(-0.1, -0.72, d),
      hips: { twist: lerp(-0.05, -0.34, d) },
    });
    split(p, 0.2, -0.18);
    p.shoulderProtractL = -0.03;
    const { shoulder } = solveRig(p).L;
    const x = face - 0.034 - shoulder.x;
    hand(p, 'L', [face - 0.034, shoulder.y - 0.01, shoulder.z - Math.sqrt(0.52 ** 2 - x * x)], {
      flat: [-1, 0, 0],
      fingers: [0, 0, -1],
    });
    p.elbowPoleL = v(0, -1, 0);
    arm(p, 'R', [0.14, -1, 0.02], [0.05, -1, 0.15]);
    return p;
  },
  cross_body: ({ d }) => {
    const p = stand({ twist: 0.04 });
    p.shoulderLiftL = -0.03;
    const reach = (from: Vec3, to: Vec3): Vec3 => [
      lerp(from[0], to[0], d),
      lerp(from[1], to[1], d),
      lerp(from[2], to[2], d),
    ];
    arm(
      p,
      'L',
      reach([-0.25, -0.03, 1], [-0.78, -0.03, 0.66]),
      reach([-0.35, 0.02, 1], [-1, 0.02, 0.14]),
    );
    const { elbow } = solveRig(p).L;
    hand(p, 'R', elbow.clone().add(v(0.055, 0.03, 0.075)), { elbow: [0.1, -1, 0.35] });
    return p;
  },
  overhead_triceps: ({ d }) => {
    const p = stand({ curve: 0.004 });
    p.shoulderLiftL = 0.03;
    handOn(p, 'L', 'chest', [lerp(0.11, 0.03, d), lerp(0.1, 0, d), -0.15], {
      flat: [0, 0, -1],
      fingers: [-0.1, -1, 0],
    });
    p.elbowPoleL = v(lerp(0.5, 0.2, d), 1, lerp(0.5, 0.05, d));
    const { elbow } = solveRig(p).L;
    hand(p, 'R', elbow.clone().add(v(-0.02, 0.055, 0.03)), { elbow: [0.9, 0.5, 0.25] });
    return p;
  },
  // No hand on the head: the low arm holds the bench and does the anchoring.
  scalene_tilt: ({ b, eq }) => {
    const p = benchSit(eq, 0, 0, { neck: [0.32, -0.52 - 0.03 * b, -0.42] });
    p.shoulderLiftL = -0.04;
    hand(p, 'L', [0.34, 0.47, -0.06], { elbow: [0.6, 0, -1] });
    handOn(p, 'R', 'hips', [0.02, 0.1, 0.32], { elbow: [0.7, -0.4, -0.3] });
    return p;
  },
};

// ---------------------------------------------------------------------------
// Forward folds
// ---------------------------------------------------------------------------

/** Pyramid stance: left foot ahead, right foot turned out behind, both legs straight. */
function pyramid(o: Trunk): RigPose {
  const half = 0.4;
  const p = body({ at: [0, overLeg(half), -0.04], hips: { lean: 1.1 }, ...o });
  foot(p, 'L', [0.09, 0.002, half - 0.04], [0, 0, 1], [0, 0.2, 1]);
  foot(p, 'R', [-0.1, 0.002, -half - 0.04], [-0.55, 0, 1], [-0.3, 0.2, 1]);
  return p;
}
const folded = (o: Trunk) => stand({ at: [0, 0.872, -0.07], hips: { lean: 1.4 }, ...o });

/** Palms on two tall blocks. */
function palmsOnBlocks(p: RigPose, eq: EquipmentSet, x: number, z: number) {
  blocks(eq, x, 0, z, true);
  for (const s of sides) {
    hand(p, s, [sign(s) * x, 0.242, z], {
      elbow: [1, 0, -0.5],
      flat: [0, 1, 0],
      fingers: [0, 0, 1],
    });
  }
}

const FOLD: Record<string, Shape> = {
  // Hanging fold, then the long flat back with the hands on the shins.
  half_lift: ({ d }) => {
    const p = folded({
      at: [0, 0.872, lerp(-0.06, -0.12, d)],
      lean: lerp(2.6, 1.62, d),
      hips: { lean: lerp(1.6, 1.25, d) },
      curve: lerp(-0.04, 0.012, d),
      neck: [lerp(0.1, -0.12, d), 0, 0],
    });
    for (const s of sides) {
      const { knee, ankle } = solveRig(p)[s];
      const at = knee.lerp(ankle, lerp(0.95, 0.24, d)).add(v(sign(s) * 0.02, 0, 0.085));
      hand(p, s, at, { elbow: [1, 0.2, lerp(-0.5, 0, d)] });
    }
    return p;
  },
  pyramid: ({ b }) => {
    const p = pyramid({ lean: 2.12 + 0.03 * b, curve: -0.012 });
    for (const s of sides) hand(p, s, [0.09 + sign(s) * 0.16, 0.07, 0.42], { elbow: [1, 0, -0.4] });
    return p;
  },
  // Palms together high on the back, chin long toward the shin.
  reverse_prayer: ({ b }) => {
    const p = pyramid({ lean: 2.42 + 0.03 * b, curve: -0.01, neck: [-0.3, 0, 0] });
    for (const s of sides) {
      handOn(p, s, 'chest', [0.02, -0.1, -0.16], { elbow: [1, -0.5, -0.35] });
    }
    return p;
  },
  pyramid_blocks: ({ b, eq }) => {
    const p = pyramid({ lean: 1.55 + 0.02 * b, curve: 0.012, neck: [-0.1, 0, 0] });
    palmsOnBlocks(p, eq, 0.23, 0.4);
    return p;
  },
  tall_blocks: ({ b, eq }) => {
    const p = folded({ lean: 1.82 + 0.03 * b, hips: { lean: 1.3 }, curve: 0.006 });
    palmsOnBlocks(p, eq, 0.2, 0.36);
    return p;
  },
  // Two fingers round each big toe, elbows wide.
  toe_hook: ({ b }) => {
    const p = folded({ lean: 2.72 + 0.04 * b, hips: { lean: 1.7 }, curve: -0.02 });
    for (const s of sides) hand(p, s, [sign(s) * 0.09, 0.055, 0.17], { elbow: [1, 0.1, 0.25] });
    return p;
  },
  // Palms up under the front of the feet.
  under_soles: ({ b }) => {
    const p = folded({ lean: 2.82 + 0.04 * b, hips: { lean: 1.75 }, curve: -0.03 });
    for (const s of sides) {
      const m = sign(s);
      foot(p, s, [m * 0.1, 0.022, 0], [0, 0.14, 1], [0, 0, 1]);
      hand(p, s, [m * 0.1, 0.016, 0.19], {
        elbow: [0.8, 0, 0.6],
        flat: [0, 1, 0],
        fingers: [0, 0, -1],
      });
    }
    return p;
  },
  // Front heel down, toes up; the hands brush the shin, pass the toes and come back up.
  heel_scoop: ({ d, c }) => {
    const p = body({
      at: [0, lerp(0.8, 0.73, d), lerp(-0.04, -0.18, d)],
      lean: 1.05 * d,
      hips: { lean: 0.85 * d },
      neck: [-0.3 * d, 0, 0],
    });
    foot(p, 'R', [-0.11, 0.002, -0.12], [-0.05, 0, 1], [-0.05, 0.2, 1]);
    foot(p, 'L', [0.1, 0.02, 0.3], [0, 0.6, 1], [0, 0.4, 1]);
    const sweep = keyframes(c, [
      [0, 0],
      [0.38, -0.1],
      [0.66, 0.62],
      [0.9, 0.1],
    ]);
    for (const s of sides) {
      const { shoulder } = solveRig(p)[s];
      const a = sweep + 0.08;
      const at = shoulder.add(v(0, -0.515 * Math.cos(a), 0.515 * Math.sin(a)));
      at.x = lerp(at.x, 0.1 + sign(s) * 0.15, d);
      hand(p, s, at, { elbow: [0.6, 0.2, -1] });
    }
    return p;
  },
};

// ---------------------------------------------------------------------------
// Side bends
// ---------------------------------------------------------------------------

/** Side bend to the left with the pelvis moving the other way over planted feet. */
const sideBend = (d: number, amount: number, half = 0.1) =>
  stand({ at: [-0.075 * d, 0.878, 0], side: amount * d, hips: { side: 0.12 * d } }, half);

const SIDE: Record<string, Shape> = {
  // Shoulder and bent elbow stay on the wall while the hips slide across to it.
  wall_hip_glide: ({ d, eq }) => {
    const ribs = 0.13;
    wallFace(eq, 'left', ribs + 0.285);
    const hips = lerp(-0.03, 0.155, d);
    const side = Math.asin((ribs - hips) / 0.44);
    const p = body({
      at: [hips, 0.862, 0],
      side,
      hips: { side: side * 0.4 },
      neck: [0, -0.6 * side, 0],
    });
    foot(p, 'L', [0.02, 0.002, 0], [0.05, 0, 1], [0.05, 0.1, 1]);
    foot(p, 'R', [-0.18, 0.002, 0], [-0.05, 0, 1], [-0.05, 0.1, 1]);
    handOn(p, 'L', 'chest', [-0.1, -0.22, 0.17], { elbow: [0.35, -1, 0] });
    handOn(p, 'R', 'hips', [0.18, 0.04, 0.02], { elbow: [1, 0.3, -0.1] });
    return p;
  },
  // Index fingers together overhead, both sides of the body long.
  steeple: ({ d }) => {
    const p = sideBend(d, 0.55, 0.07);
    const up = v().subVectors(p.ribcage, p.pelvis).normalize();
    for (const s of sides) {
      p[`shoulderLift${s}`] = 0.045;
      handOn(p, s, 'chest', [0.028, 0.53, 0.03], { elbow: [1, 0, -0.1] });
      p[`handPosture${s}`] = 'flat';
      p[`handPalmNormal${s}`] = p.torsoRight.clone().multiplyScalar(-sign(s));
      p[`handForward${s}`] = up.clone();
    }
    return p;
  },
  // The left hand takes the right wrist and draws it over.
  wrist_draw: ({ d }) => {
    const p = sideBend(d, 0.42);
    for (const s of sides) p[`shoulderLift${s}`] = 0.04;
    const t = Math.min(1, d * 1.6);
    handOn(p, 'R', 'chest', [lerp(0.03, -0.09, t), 0.53, 0.02], { elbow: [1, 0, -0.1] });
    const { hand: wrist, elbow } = solveRig(p).R;
    const hold = wrist
      .clone()
      .lerp(elbow, 0.2 * t)
      .add(v(0, 0, 0.03 * t));
    const start = v(-wrist.x, wrist.y, wrist.z);
    hand(p, 'L', start.lerp(hold, t), { elbow: [1, 0.2 * t, -0.1] });
    return p;
  },
  // One long arm, the other hand resting on the ribs, no collapse on the short side.
  rib_fan: ({ b }) => {
    const p = stand({ at: [-0.05, 0.878, 0], side: 0.27 + 0.03 * b, hips: { side: 0.03 } }, 0.13);
    p.shoulderLiftR = 0.05;
    arm(p, 'R', [-0.04, 1, 0.02], [-0.22, 1, 0.02]);
    handOn(p, 'L', 'chest', [0.13, -0.2, 0.1], { elbow: [1, -0.4, -0.2] });
    return p;
  },
  // The arm arcs up and over, the other hand stays on the hip.
  desk_reach: ({ d }) => {
    const p = sideBend(d, 0.44);
    handsOnHips(p);
    const [from, pole] = [p.handR.clone(), p.elbowPoleR.clone()];
    const a = lerp(-1.2, 1.72, d);
    const bend = a + 0.35 * d;
    arm(p, 'R', [Math.cos(a), Math.sin(a), 0.05], [Math.cos(bend), Math.sin(bend), 0.05]);
    const leave = 1 - Math.min(1, d * 4);
    p.handR.lerp(from, leave);
    p.elbowPoleR.lerp(pole, leave).normalize();
    p.shoulderLiftR = 0.045 * d;
    return p;
  },
  // Wide stance, one long arm to the ceiling, the other hand sliding down the thigh.
  bin_reach: ({ d }) => {
    const p = sideBend(d, 0.36, 0.19);
    relaxed(p);
    const a = lerp(-1.42, 1.68, d);
    arm(p, 'R', [Math.cos(a), Math.sin(a), 0.03]);
    p.shoulderLiftR = 0.045 * d;
    arm(p, 'L', [lerp(0.16, 0.22, d), -1, 0.02], [lerp(0.08, -0.05, d), -1, lerp(0.14, 0.08, d)]);
    return p;
  },
};

// ---------------------------------------------------------------------------
// Head and eyes
// ---------------------------------------------------------------------------

/** Head turn, +1 to the left first, then -1 to the right; `n` rounds per loop. */
const scan = (c: number, n = 1) =>
  keyframes((c * n) % 1, [
    [0, 0],
    [0.2, 1],
    [0.3, 1],
    [0.7, -1],
    [0.8, -1],
  ]);
/** An outstretched thumb to look at. */
function thumbUp(p: RigPose, s: Side, at: Vec3) {
  hand(p, s, at, { elbow: [0.4, -1, 0] });
  p[`handGripAxis${s}`] = v(0, 1, 0);
}

const HEAD: Record<string, Shape> = {
  // Feet together, eyes on a thumb that stays still.
  thumb_still: ({ c }) => {
    const p = stand({ neck: [0, 0, 0.5 * scan(c)] }, 0.055);
    thumbUp(p, 'R', [-0.06, 1.42, 0.5]);
    return p;
  },
  square_stance: ({ c }) => {
    const p = stand({ neck: [0, 0, 0.75 * scan(c)] }, 0.13);
    armsCrossed(p);
    return p;
  },
  floor_soft: ({ c, eq }) => {
    mat(eq);
    return crossed({ neck: [0, 0, 0.36 * scan(c)] }, 0.13);
  },
  desk_seat: ({ c, eq }) => {
    const p = benchSit(eq, 0, 0, { neck: [0, 0, 0.6 * scan(c)] });
    for (const s of sides) handOn(p, s, 'hips', [0.03, 0.08, 0.33], { elbow: [0.6, -0.6, -0.4] });
    return p;
  },
  // Thumb and head travel opposite ways: thumb right with the head left.
  thumb_opposite: ({ c }) => {
    const k = scan(c);
    const p = stand({ neck: [0, 0, 0.42 * k] }, 0.06);
    const a = -0.36 * k;
    thumbUp(p, 'R', [-0.12 + 0.52 * Math.sin(a), 1.44, 0.52 * Math.cos(a)]);
    return p;
  },
};

// ---------------------------------------------------------------------------
// One leg
// ---------------------------------------------------------------------------

/** The left leg held straight at an angle above level, `open` radians from front to side. */
function legUp(p: RigPose, rise: number, open: number) {
  const [flat, up] = [Math.cos(rise), Math.sin(rise)];
  const line: Vec3 = [Math.sin(open) * flat, up, Math.cos(open) * flat];
  leg(p, 'L', line, line, [-Math.sin(open) * up, flat, -Math.cos(open) * up]);
}

const ONE_LEG: Record<string, Shape> = {
  toe_front: ({ b }) => {
    const p = stork({ base: 0.002, lean: 0.14, hips: { lean: 0 } });
    legUp(p, 0.72 + 0.02 * b, 0.02);
    const { ankle, knee } = solveRig(p).L;
    hand(p, 'L', ankle.lerp(knee, 0.12).add(v(0.05, 0, -0.03)), { elbow: [0.6, -0.8, 0] });
    handOnHip(p, 'R');
    return p;
  },
  toe_side: ({ b }) => {
    const p = stork({ base: 0.002, side: 0.12, hips: { side: 0 } });
    legUp(p, 0.76 + 0.02 * b, 1.36);
    const { ankle, knee } = solveRig(p).L;
    hand(p, 'L', ankle.lerp(knee, 0.14).add(v(-0.02, 0.02, 0.05)), { elbow: [0.1, 0.4, -1] });
    arm(p, 'R', [1, 0.05, 0.05], [1, 0.1, 0.05]);
    return p;
  },
  toe_strap: ({ b, eq }) => {
    const p = stork({ base: 0.002, hips: { lean: -0.02 } });
    legUp(p, 0.12 + 0.02 * b, 0.02);
    for (const s of sides) handOn(p, s, 'chest', [0.03, -0.22, 0.4], { elbow: [0.7, -0.9, -0.3] });
    const sole = solveRig(p).L.ankle.add(v(0, 0.11, 0.075));
    const wide = v(0.05, 0, 0);
    positionBandBetween(eq.use('resistanceBand'), [
      p.handL.clone(),
      sole.clone().add(wide),
      sole.clone().sub(wide),
      p.handR.clone(),
    ]);
    return p;
  },
  // Light fingertips near the wall, the free foot just off the floor.
  beside_wall: ({ b, eq }) => {
    wallFace(eq, 'right', -0.5);
    const p = stork({ base: 0.002, side: 0.006 * b });
    footLow(p);
    arm(p, 'L', [0.16, -1, 0.02], [0.08, -1, 0.14]);
    hand(p, 'R', [-0.455, 1.05, 0.2], { elbow: [0.4, -1, -0.5] });
    return p;
  },
  // Same safety wall, knee lifted to hip height and the trunk stretched tall.
  tall_hip: ({ b, eq }) => {
    wallFace(eq, 'right', -0.5);
    const p = stork({ base: 0.002, curve: 0.004 + 0.006 * b });
    kneeUp(p, -0.15);
    handOnHip(p, 'L');
    hand(p, 'R', [-0.455, 1.05, 0.2], { elbow: [0.4, -1, -0.5] });
    return p;
  },
  pad_thirty: ({ c, eq }) => {
    const base = surface(eq, { on: 'pad' });
    const p = stork({ base, drop: 0.016, side: 0.02 * Math.sin(c * TAU) });
    footLow(p);
    arms(p, [0.7, -0.75, 0.05], [0.85, -0.5, 0.2]);
    return p;
  },
  // Arms round a big tree trunk, soft knee, on the pad.
  pad_tree: ({ c, b, eq }) => {
    const base = surface(eq, { on: 'pad' });
    const p = stork({ base, drop: 0.03, side: 0.012 * Math.sin(c * TAU) });
    footLow(p);
    for (const s of sides) {
      handOn(p, s, 'chest', [0.09, -0.02 + 0.01 * b, 0.4], {
        elbow: [1, -0.25, 0],
        flat: [0, 0, 1],
        fingers: [-sign(s), 0, 0],
      });
    }
    return p;
  },
  // The free side of the pelvis sinks and is lifted level by the standing hip.
  pelvic_list: ({ d }) => {
    const p = stork({ base: 0.002, hips: { side: lerp(0.2, -0.02, d) } });
    // The standing hip joint stays where it is while the pelvis pivots on it.
    const move = v(-0.043, 0.87, 0).addScaledVector(p.pelvisRight!, -0.098).sub(p.pelvis);
    for (const k of ['pelvis', 'spineMid', 'ribcage', 'head'] as const) p[k]?.add(move);
    leg(p, 'L', [0.08, -1, 0.3], [0.02, -1, -0.5], [0.05, -0.1, 1]);
    handsOnHips(p);
    return p;
  },
  pad_dip_gaze: ({ d, eq }) => {
    const base = surface(eq, { on: 'pad' });
    const p = stork({
      base,
      drop: lerp(0.014, 0.15, d),
      back: 0.09 * d,
      lean: 0.5 * d,
      hips: { lean: 0.42 * d },
      neck: [lerp(-0.12, 0.25, d), 0, 0],
    });
    leg(p, 'L', [0.06, -1, lerp(0.25, 0.1, d)], [0.03, -1, -0.8], [0, -0.3, 1]);
    const a = lerp(-1.3, 0.45, d);
    arms(p, [0.08, Math.sin(a), Math.cos(a)]);
    return p;
  },
};

// ---------------------------------------------------------------------------
// Marches and steps
// ---------------------------------------------------------------------------

const MARCH: Record<string, Shape> = {
  pad_core: ({ d, eq }) => {
    const p = kneeDrive(d, surface(eq, { on: 'pad' }), {}, 0.03);
    relaxed(p);
    const rest = p.handR.clone();
    const a = 1.05 * d;
    arm(p, 'R', [0.1, -Math.cos(a), Math.sin(a)], [0.05, lerp(-1, 0.5, d), lerp(0.14, 0.9, d)]);
    p.handR.lerpVectors(rest, p.handR.clone(), Math.min(1, d * 3));
    return p;
  },
  // Soft knee; the opposite palm floats up as if on a ball, then presses down.
  cloud_ball: ({ d }) => {
    const p = kneeDrive(d, 0.002, {}, -0.2);
    relaxed(p);
    hand(p, 'R', p.handR.clone().lerp(v(-0.17, 1.3, 0.36), d), { elbow: [0.7, -0.7, 0] });
    if (d > 0.2) {
      p.handPostureR = 'flat';
      p.handPalmNormalR = v(0, 1, 0);
      p.handForwardR = v(0, 0, 1);
    }
    return p;
  },
  // Straight arms, front hand to shoulder height, back hand well behind the hip.
  big_swing: ({ d }) => {
    const p = kneeDrive(d, 0.002, {}, 0.02);
    const up = lerp(0.05, 1.55, d);
    const back = lerp(-0.05, 0.85, d);
    arm(p, 'R', [0.1, -Math.cos(up), Math.sin(up)]);
    arm(p, 'L', [0.1, -Math.cos(back), -Math.sin(back)]);
    if (d > 0.3) p.handPostureR = 'flat';
    return p;
  },
  // Left foot opens back and wide, toes turned out behind; the right foot never moves.
  open_step: ({ d }) => {
    const toe = 2.1 * d;
    const p = body({
      at: [lerp(0, 0.29, d), lerp(0.88, 0.6, d), lerp(0, -0.27, d)],
      yaw: 0.95 * d,
      lean: 0.24 * d,
      twist: 0.25 * d,
      hips: { lean: 0.1 * d, twist: 0 },
    });
    foot(
      p,
      'L',
      [lerp(0.1, 0.52, d), 0.002 + 0.1 * Math.sin(Math.PI * d), lerp(0, -0.5, d)],
      [Math.sin(toe), 0, Math.cos(toe)],
      [Math.sin(toe), 0.1, Math.cos(toe)],
    );
    foot(p, 'R', [-0.1, 0.002, 0], [-0.05, 0, 1], [0.1, 0.1, 1]);
    for (const s of sides) handOn(p, s, 'chest', [0.05, -0.12, 0.26], { elbow: [0.8, -0.7, -0.1] });
    return p;
  },
};

const STEPS: readonly Vec3[] = [
  [0, 0, 0.62],
  [0.6, 0, 0.02],
  [0, 0, -0.6],
  [0, 0, 0],
];
/** One big step ahead, one to the side and one behind, back to the middle each time. */
const clockSteps: Motion = (ctx) => {
  const c = ctx.cycle01;
  const beat: Phase = c < 0.28 ? 0 : c < 0.56 ? 1 : c < 0.84 ? 2 : 3;
  const t = beat === 3 ? 0 : (c - beat * 0.28) / 0.28;
  const e = ramp(t, 0.04, 0.4) - ramp(t, 0.58, 0.96);
  const [x, , z] = STEPS[beat];
  const p = body({
    at: [x * 0.55 * e, 0.88 - 0.1 * e, z * 0.55 * e],
    lean: 0.04 * e,
    curve: 0.02 * e,
  });
  const lift = 0.09 * Math.sin(Math.PI * e);
  foot(p, 'L', [0.1 + x * e, 0.002 + lift, z * e], [0.08, 0, 1], [0.12, 0.05, 1]);
  foot(p, 'R', [-0.1, 0.002, 0], [-0.06, 0, 1], [-0.06, 0.05, 1]);
  const a = lerp(-1.4, 0.12, e);
  arms(p, [Math.cos(a), Math.sin(a), 0.12]);
  if (e > 0.3) for (const s of sides) p[`handPosture${s}`] = 'flat';
  return out(ctx, p, beat, 0.35 + 0.5 * e);
};

/** Head turns: ready, to the left, to the right, back to the middle. */
const headTurns: Motion = (ctx, o) => {
  const c = ctx.cycle01;
  const shape = HEAD[o.variant ?? ''];
  if (!shape) throw new Error(`Unknown pose variant: ${o.variant}`);
  const phase: Phase = c < 0.05 ? 0 : c < 0.42 ? 1 : c < 0.92 ? 2 : 3;
  return out(ctx, shape({ d: 1, b: breath(c), c, eq: ctx.eq }), phase, 0.45);
};

export const STANDINGS = {
  calf_shape: shapes(CALF, false),
  chest_shape: shapes(CHEST, false),
  fold_shape: shapes(FOLD, false),
  side_bend_shape: shapes(SIDE, false),
  head_turn_shape: headTurns,
  one_leg_shape: shapes(ONE_LEG, false),
  march_shape: shapes(MARCH, false),
  clock_steps: clockSteps,
} satisfies Record<string, Motion>;
