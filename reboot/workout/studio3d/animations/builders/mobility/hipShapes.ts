import * as THREE from 'three';
import { keyframes, positionBandBetween, swingPhase } from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { placeBlocks } from '@/reboot/workout/studio3d/animations/builders/lower/shared';
import {
  arm,
  arms,
  armsCrossed,
  body,
  foot,
  halfKneel,
  hand,
  handOn,
  handsBehindEars,
  handsOnHips,
  legWorld,
  mat,
  out,
  prayer,
  shinBox,
  sideLie,
  sides,
  v,
  wallFace,
  type BodyOptions,
  type Motion,
  type Vec3,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';
import { onWallAhead } from '@/reboot/workout/studio3d/animations/builders/mobility/upright';
import { swan } from '@/reboot/workout/studio3d/animations/builders/mobility/kneels';
import { lie } from '@/reboot/workout/studio3d/animations/builders/mobility/supine';
import {
  lerp,
  MAT,
  onLeg,
  palmOnLeg,
  shapes,
  sign,
  tips,
  type Shape,
} from '@/reboot/workout/studio3d/animations/builders/mobility/shapes';

/** 90/90 seats, pigeon, ankle rocks, couch stretch and lying twists. The figure faces +Z. */

type Trunk = Partial<BodyOptions>;

/** Fists together in front of the breastbone. */
const guard = (p: RigPose, out = 0.05, up = -0.1) => {
  for (const s of sides) handOn(p, s, 'chest', [out, up, 0.27], { elbow: [0.8, -0.8, 0] });
};
/** How far a contract-relax movement has gone past its first position, 0 to 1. */
const past = (d: number) => Math.max(0, (d - 0.62) / 0.38);

// ---------------------------------------------------------------------------
// 90/90 seat
// ---------------------------------------------------------------------------

/** 90/90 with the trunk angles eased in by hinging at the hips rather than the back. */
const deer = (o: Trunk = {}, lift: { front?: number; rear?: number } = {}) =>
  shinBox({ hips: { lean: (o.lean ?? 0) * 0.55 }, ...o }, 0, lift);

const DEER: Record<string, Shape> = {
  // Hinged over the front shin, hands either side of it.
  front_shin_fold: ({ d }) => {
    const p = deer({ lean: lerp(0.45, 0.98, d), neck: [-0.35, 0, 0] });
    tips(p, 'L', 0.42, 0.5);
    tips(p, 'R', -0.16, 0.56);
    return p;
  },
  // Turned to the rear thigh; the ankle is pressed down, then hovers.
  rear_turn: ({ d }) => {
    const p = deer({ lean: 0.14, twist: -0.5, neck: [0, 0, -0.2] }, { rear: 0.55 * past(d) });
    tips(p, 'R', -0.46, -0.28);
    hand(p, 'L', onLeg(p, 'R', 'thigh', 0.86, [0.02, 0.09, 0.03]), { elbow: [0.8, -0.6, 0] });
    return p;
  },
  // Rear sitting bone sinks while the ribs curve the other way, then both reverse.
  rib_fold: ({ d }) => {
    const side = lerp(0.16, -0.3, d);
    const p = deer({
      side,
      twist: -0.18 * d,
      hips: { side: lerp(0.14, -0.04, d) },
      neck: [0, -0.4 * side, 0],
    });
    tips(p, 'L', 0.36, -0.12);
    tips(p, 'R', -0.42, -0.2);
    return p;
  },
  upright_rest: ({ b }) => {
    const p = deer({ lean: 0.02 * b, curve: 0.004 });
    palmOnLeg(p, 'L', 'L', 'thigh', 0.86);
    palmOnLeg(p, 'R', 'R', 'thigh', 0.7);
    return p;
  },
  // Draped over the front shin with the forehead on stacked hands.
  sleeping: ({ b }) => {
    const p = deer({ lean: 1.36 - 0.03 * b, hips: { lean: 0.8 }, curve: -0.02, neck: [0.2, 0, 0] });
    const brow = p.head.clone().addScaledVector(p.headForward!, 0.1);
    for (const s of sides) {
      const m = sign(s);
      hand(p, s, [brow.x - m * 0.03, s === 'L' ? MAT + 0.045 : MAT + 0.012, brow.z], {
        elbow: [1, 0.1, 0.2],
        flat: [0, 1, 0],
        fingers: [-m, 0, 0.1],
      });
    }
    return p;
  },
  tall_guard: ({ b }) => {
    const p = deer({ lean: 0.02, curve: 0.004 + 0.006 * b });
    guard(p);
    return p;
  },
  // Rear knee pinned, ankle floating up and down.
  rear_lift: ({ d }) => {
    const p = deer({ lean: 0.14 }, { rear: 0.9 * d });
    guard(p);
    return p;
  },
  // Ankle kept high, arms reaching forward to stop the ribs tipping.
  rear_hover: ({ b }) => {
    const p = deer({ lean: 0.18, side: 0.04 }, { rear: 0.8 + 0.04 * b });
    arms(p, [0.12, -0.05, 1], [0.02, 0, 1]);
    return p;
  },
};

type SwitchStyle = {
  /** Trunk behind upright, in radians. */
  back?: number;
  /** Half the distance between the heels. */
  heels?: number;
  /** How far the knees separate while crossing the middle. */
  open?: number;
  hands: (p: RigPose, turn: number, eq: EquipmentSet) => void;
};

const behind = (p: RigPose, z: number, x: number, lifted = 0) => {
  for (const s of sides) {
    const m = sign(s);
    hand(p, s, [m * x, 0.034 + lifted, z], {
      elbow: [0.3, 0, -1],
      ...(lifted ? {} : { flat: [0, 1, 0] as Vec3, fingers: [m * 0.4, 0, -1] as Vec3 }),
    });
  }
};

const SWITCHES: Record<string, SwitchStyle> = {
  // Propped well back so the front of the hip stays open.
  leaned_back: { back: 0.42, heels: 0.32, hands: (p) => behind(p, -0.74, 0.25) },
  fingertips: { back: 0.06, hands: (p) => behind(p, -0.46, 0.34, 0.03) },
  golf_cross: { heels: 0.26, hands: (p) => armsCrossed(p) },
  long_arms: { heels: 0.3, hands: (p) => arms(p, [0.1, -0.05, 1], [0, 0, 1]) },
  kick_guard: {
    heels: 0.28,
    back: 0.12,
    hands: (p) => {
      for (const s of sides) handOn(p, s, 'chest', [0.09, 0.15, 0.2], { elbow: [0.9, -1, -0.2] });
    },
  },
  chest_guard: { back: 0.05, hands: (p) => guard(p, 0.05, 0.02) },
  // Wide bear sit in the middle, arms opening with the knees.
  slow_gap: {
    heels: 0.36,
    open: 1,
    hands: (p) => arms(p, [0.85, -0.25, 0.5], [0.8, 0.05, 0.6]),
  },
  band_row: {
    hands: (p, _turn, eq) => {
      guard(p, 0.04, -0.12);
      const anchor = v(0, 0.05, 1.15);
      positionBandBetween(eq.use('resistanceBand'), [
        p.handL.clone(),
        anchor,
        anchor.clone().add(v(-0.02, 0, 0)),
        p.handR.clone(),
      ]);
    },
  },
};

/** Both knees fall to the left, come up apart through the middle and fall to the right. */
const deerSwitch: Motion = (ctx, o) => {
  const style = SWITCHES[o.variant ?? ''];
  if (!style) throw new Error(`Unknown pose variant: ${o.variant}`);
  const { cycle01: c, eq } = ctx;
  mat(eq);
  const k = keyframes(c, [
    [0, 0],
    [0.18, 1],
    [0.32, 1],
    [0.68, -1],
    [0.82, -1],
  ]);
  const { back = 0, heels = 0.28, open = 0.55, hands } = style;
  const p = body({
    at: [0, 0.13, -0.28],
    lean: -back,
    twist: 0.32 * k,
    hips: { lean: -back * 0.4, twist: 0.14 * k },
    curve: 0.004,
    neck: [back * 0.6, 0, -0.1 * k],
  });
  // The opening knee leads, so the knees are furthest apart in the middle.
  const gap = open * (1 - Math.abs(k));
  for (const s of sides) {
    const m = sign(s);
    const fall = THREE.MathUtils.clamp(k + m * gap, -1, 1);
    foot(
      p,
      s,
      [m * heels, 0.03 + 0.012 * Math.abs(fall), 0.22],
      [0.12 * m + 0.75 * fall, 0.25, 1 - 0.3 * Math.abs(fall)],
      [0.06 * m + 1.5 * fall, lerp(1, 0.16, Math.abs(fall)), 0.35],
    );
  }
  hands(p, k, eq);
  return out(ctx, p, swingPhase(c), 0.45 + 0.3 * Math.abs(k));
};

// ---------------------------------------------------------------------------
// Pigeon
// ---------------------------------------------------------------------------

const flatHinge = (lean: number, neck = -0.25) =>
  swan(lean, { hips: { lean: 0.25 + lean * 0.5 }, neck: [neck * lean, 0, 0] });

const PIGEON: Record<string, Shape> = {
  // Forearms walk out as the chest gets lower.
  forearm_walk: ({ d }) => {
    const p = swan(lerp(0.85, 1.3, d), { neck: [-0.1, 0, 0] });
    for (const s of sides) {
      hand(p, s, [sign(s) * 0.17, 0.05, lerp(0.42, 0.62, d)], {});
      p[`elbowPole${s}`] = v(sign(s) * 0.35, -1, -0.3);
    }
    return p;
  },
  proud: ({ b }) => {
    const p = swan(-0.1 - 0.03 * b, { hips: { lean: 0.32 }, curve: 0.03, neck: [-0.12, 0, 0] });
    for (const s of sides) tips(p, s, sign(s) * 0.27, -0.18);
    return p;
  },
  // Strap from the lifted rear foot over the shoulder to both hands behind the head.
  strap_overhead: ({ b, eq }) => {
    const p = swan(-0.08 - 0.03 * b, { hips: { lean: 0.35 }, curve: 0.035, neck: [-0.2, 0, 0] });
    legWorld(p, 'R', [0, -0.13, -1], [0, 1, -0.32], [0, 0.55, -1]);
    for (const s of sides) {
      handOn(p, s, 'chest', [0.09, 0.42, -0.14], { elbow: [0.35, 1, 0.45] });
    }
    const sole = solveRig(p).R.ankle.add(v(0, 0.06, -0.05));
    const edge = v(0.03, 0, 0);
    positionBandBetween(eq.use('resistanceBand'), [
      p.handL.clone(),
      sole.clone().add(edge),
      sole.clone().sub(edge),
      p.handR.clone(),
    ]);
    return p;
  },
  prisoner_hinge: ({ d }) => {
    const p = flatHinge(lerp(0.12, 1.0, d));
    handsBehindEars(p);
    return p;
  },
  guard_hinge: ({ d }) => {
    const p = flatHinge(lerp(0.12, 0.95, d));
    guard(p);
    return p;
  },
  low_hover: ({ b }) => {
    const p = flatHinge(1.12 + 0.015 * b);
    handsBehindEars(p);
    return p;
  },
  band_hinge: ({ d, eq }) => {
    const p = flatHinge(lerp(0.1, 0.92, d));
    guard(p, 0.05, -0.06);
    const anchor = v(0, 0.05, 1.25);
    positionBandBetween(eq.use('resistanceBand'), [
      p.handL.clone(),
      anchor,
      anchor.clone().add(v(-0.02, 0, 0)),
      p.handR.clone(),
    ]);
    return p;
  },
};

// ---------------------------------------------------------------------------
// Knee over toes
// ---------------------------------------------------------------------------

type AnkleHands = 'hips' | 'stacked' | 'lean' | 'wall' | 'crossed' | 'rack' | 'prayer';

/** A loop low across the front of the left ankle, pulled straight back. `m` is -1 once mirrored. */
function ankleBand(p: RigPose, eq: EquipmentSet, m: number, anchorZ = -1.05) {
  const { ankle } = solveRig(p).L;
  const x = ankle.x * m;
  const front = v(x, ankle.y + 0.005, ankle.z + 0.05);
  const edge = v(0.045, 0, 0);
  const anchor = v(x, 0.05, anchorZ);
  positionBandBetween(eq.use('resistanceBand'), [
    anchor,
    front.clone().add(edge),
    front.clone().sub(edge),
    anchor.clone(),
  ]);
}

function ankleHands(p: RigPose, how: AnkleHands, wall: number) {
  switch (how) {
    case 'stacked':
    case 'lean':
      palmOnLeg(p, 'L', 'L', 'thigh', 0.84, { elbow: [1, -0.1, -0.4] });
      hand(p, 'R', p.handL.clone().add(v(-0.02, 0.026, -0.02)), {
        elbow: [0.9, 0, -0.5],
        flat: [0, 1, 0],
        fingers: [0.8, 0, 0.6],
      });
      return;
    case 'wall':
      for (const s of sides) onWallAhead(p, s, [sign(s) * 0.2, p.ribcage.y + 0.06, wall - 0.034]);
      return;
    case 'crossed':
      return armsCrossed(p);
    case 'prayer':
      return prayer(p);
    case 'rack':
      // Front-rack arms: elbows high, hands at the opposite shoulders.
      for (const s of sides) {
        handOn(p, s, 'chest', [0.02, 0.02, 0.2], { elbow: [0.75, 0.15, 1] });
      }
      return;
    default:
      return handsOnHips(p);
  }
}

/** Wall just in front of the left knee at the end of a rock. */
const kneeFace = (p: RigPose) => solveRig(p).L.knee.z + 0.075;

type AnkleRock = {
  hands: AnkleHands;
  /** Hip travel ahead of the rear knee at the start and end. */
  from?: number;
  to?: number;
  lean?: number;
  wall?: boolean;
  band?: 1 | -1;
};
/** Half kneeling, left foot flat ahead: the hips travel and carry the knee past the toes. */
const ankleRock =
  ({ hands, from = -0.05, to = 0.15, lean = 0.08, wall, band }: AnkleRock): Shape =>
  ({ d, eq }) => {
    const p = halfKneel({ lean: lerp(0.03, lean, d) }, lerp(from, to, d), 0.28);
    const face = kneeFace(halfKneel({ lean }, to, 0.28));
    if (wall) wallFace(eq, 'front', face);
    ankleHands(p, hands, face);
    if (band) ankleBand(p, eq, band);
    return p;
  };

/** Standing with the left foot ahead near a wall, or up on a step; the knee glides forward. */
const standingRock =
  (o: { hands: AnkleHands; step?: number; band?: boolean; wall?: boolean; one?: boolean }): Shape =>
  ({ d, eq }) => {
    const top = o.step ?? 0;
    const p = body({
      at: [0, lerp(0.83, 0.785, d) + top * 0.35, lerp(-0.12, 0.06, d)],
      lean: lerp(0.06, 0.16, d),
    });
    foot(p, 'L', [0.1, 0.002 + top, 0.16], [0, 0, 1], [0.02, 0.2, 1]);
    foot(p, 'R', [-0.1, 0.002, top ? -0.3 : -0.42], [-0.05, 0, 1], [-0.05, 0.1, 1]);
    if (top) placeBlocks(eq, [{ x: 0.1, z: 0.18, top, width: 0.4, depth: 0.36 }]);
    const face = 0.5;
    if (o.wall) wallFace(eq, 'front', face);
    ankleHands(p, o.hands, face);
    if (o.one) handOn(p, 'R', 'hips', [0.17, 0.07, 0.03], { elbow: [0.9, 0.05, -0.45] });
    if (o.band) ankleBand(p, eq, 1);
    return p;
  };

const ANKLE: Record<string, Shape> = {
  gas_pedal: ankleRock({ hands: 'hips', from: -0.02, to: 0.17 }),
  // Sitting low toward the front heel, calf against thigh.
  deep_knee: ({ d }) => {
    const p = halfKneel(
      { lean: lerp(0.3, 0.42, d), neck: [-0.2, 0, 0] },
      lerp(0.24, 0.335, d),
      0.36,
    );
    for (const s of sides) {
      hand(p, s, onLeg(p, 'L', 'shin', 0.22, [sign(s) * 0.05, 0.02, 0.06]), {
        elbow: [0.9, -0.5, -0.2],
      });
    }
    return p;
  },
  subtalar_wall: ankleRock({ hands: 'hips', to: 0.13, wall: true }),
  golf_wall: ankleRock({ hands: 'wall', to: 0.13, wall: true }),
  lifter_wall: ankleRock({ hands: 'rack', to: 0.14, lean: 0.03, wall: true }),
  pressed_wall: ankleRock({ hands: 'stacked', to: 0.13, lean: 0.2, wall: true }),
  load_hold: ankleRock({ hands: 'lean', to: 0.18, lean: 0.5 }),
  band_lunge: ankleRock({ hands: 'hips', band: 1 }),
  band_lean: ankleRock({ hands: 'lean', to: 0.17, lean: 0.42, band: 1 }),
  band_pressed: ankleRock({ hands: 'stacked', lean: 0.18, band: 1 }),
  band_pressed_right: ankleRock({ hands: 'stacked', lean: 0.18, band: -1 }),
  band_tall_hold: ankleRock({ hands: 'crossed', to: 0.165, lean: 0.05, band: 1 }),
  standing_wall: standingRock({ hands: 'wall', wall: true }),
  runner_wall: standingRock({ hands: 'wall', wall: true, one: true }),
  low_step: standingRock({ hands: 'hips', step: 0.16 }),
  band_step: standingRock({ hands: 'hips', step: 0.16, band: true }),
  band_split: standingRock({ hands: 'prayer', band: true }),
};

// ---------------------------------------------------------------------------
// Couch stretch: right shin up a wall behind, left foot in front
// ---------------------------------------------------------------------------

function couch(eq: EquipmentSet | null, o: Trunk = {}, forward = 0.04, away = 0): RigPose {
  const knee = -0.24;
  const p = halfKneel(o, forward, 0.46);
  for (const k of ['pelvis', 'spineMid', 'ribcage', 'head'] as const) p[k]!.z += knee;
  // The sole of the front foot stays where it was; both knees move with the hips.
  foot(p, 'L', [0.1, MAT + 0.002, 0.2], [0.05, 0, 1], [0.05, 0.3, 1]);
  legWorld(
    p,
    'R',
    [0, -Math.sqrt(0.42 ** 2 - forward ** 2), -forward],
    [0, 1, lerp(-0.1, 0.5, away)],
    [0, 1, lerp(-0.05, 0.45, away)],
  );
  if (eq) wallFace(eq, 'behind', knee - 0.1);
  return p;
}

const COUCH: Record<string, Shape> = {
  // Instep pressed back, then the heel drawn off the wall.
  press_pull: ({ d, eq }) => {
    const p = couch(eq, { lean: 0.02 }, 0.05, 0.2 * past(d));
    handsOnHips(p);
    return p;
  },
  // Low lunge with the rear foot caught by the hand on the same side.
  foot_catch: ({ b }) => {
    const p = couch(null, { lean: 0.12, twist: -0.3, neck: [0, 0, 0.1] }, 0.2 + 0.006 * b, 0.55);
    const { ankle } = solveRig(p).R;
    hand(p, 'R', ankle.add(v(0.01, 0.03, 0.03)), { elbow: [0.6, 0, -1] });
    palmOnLeg(p, 'L', 'L', 'thigh', 0.8);
    return p;
  },
  king_arthur: ({ b, eq }) => {
    const p = couch(eq, { lean: -0.04, curve: 0.004 + 0.006 * b }, 0.04);
    for (const s of sides) palmOnLeg(p, s, 'L', 'thigh', s === 'L' ? 0.86 : 0.7);
    return p;
  },
  // Knee a little off the wall, hips forward, hands on them.
  knee_away: ({ b, eq }) => {
    const p = couch(eq, { lean: 0.2 - 0.02 * b, hips: { lean: 0.1 } }, 0.13);
    handsOnHips(p);
    return p;
  },
  overhead_arc: ({ d, eq }) => {
    const p = couch(eq, { side: 0.2 * d, hips: { side: 0 } }, lerp(0.02, 0.07, d));
    palmOnLeg(p, 'L', 'L', 'thigh', 0.8);
    const a = lerp(-1.35, 1.45, d);
    arm(p, 'R', [0.12 - 0.2 * d, Math.sin(a), Math.cos(a)]);
    p.shoulderLiftR = 0.03 * d;
    return p;
  },
  overhead_hold: ({ b, eq }) => {
    const p = couch(eq, { side: 0.1 + 0.02 * b, hips: { side: 0 } }, 0.07);
    arms(p, [0.04, 1, 0.02], [-0.02, 1, 0]);
    for (const s of sides) p[`shoulderLift${s}`] = 0.03;
    return p;
  },
  band_overhead: ({ d, eq }) => {
    const p = couch(eq, { lean: 0.02 }, 0.06);
    const a = lerp(-0.5, 1.48, d);
    arms(p, [0.12, Math.sin(a), Math.cos(a)]);
    const anchor = v(0, 0.05, 0.62);
    positionBandBetween(eq.use('resistanceBand'), [
      p.handL.clone(),
      anchor,
      anchor.clone().add(v(-0.02, 0, 0)),
      p.handR.clone(),
    ]);
    return p;
  },
};

// ---------------------------------------------------------------------------
// Lying twists. Bretzel: on the left side, head toward +X, chest toward the camera.
// ---------------------------------------------------------------------------

type Bretzel = { melt: number; straight?: number };
function bretzel(eq: EquipmentSet, { melt, straight = 0 }: Bretzel): RigPose {
  mat(eq, 0, 0, Math.PI / 2);
  const p = sideLie({
    twist: -melt,
    hips: { side: Math.PI / 2, twist: -0.12 },
    neck: [0, 0.1, -0.45 * melt],
  });
  // Top knee drawn up in front and resting low; bottom heel folded behind.
  legWorld(
    p,
    'R',
    [lerp(0.05, 0.25, straight), -0.36, 1],
    [lerp(1, 0.1, straight), lerp(-0.02, -0.14, straight), lerp(-0.1, 1, straight)],
    [lerp(0.2, 0.3, straight), 0, 1],
  );
  legWorld(p, 'L', [-1, -0.12, -0.42], [0.92, 0.16, -0.36], [0.6, 0.1, -0.7]);
  return p;
}
function holdKnee(p: RigPose) {
  hand(p, 'L', onLeg(p, 'R', 'thigh', 0.84, [0.05, 0.07, 0]), { elbow: [0.2, -0.4, 1] });
}
function holdRearFoot(p: RigPose) {
  hand(p, 'R', onLeg(p, 'L', 'shin', 0.96, [0, 0.05, 0]), { elbow: [0.4, 0, -1] });
}

const TWIST: Record<string, Shape> = {
  bretzel_melt: ({ d, eq }) => {
    const p = bretzel(eq, { melt: lerp(0.35, 0.85, d) });
    holdKnee(p);
    holdRearFoot(p);
    return p;
  },
  bretzel_rest: ({ b, eq }) => {
    const p = bretzel(eq, { melt: 0.95 + 0.03 * b });
    holdKnee(p);
    holdRearFoot(p);
    return p;
  },
  // The band spans the gap between the free hand and the rear foot.
  bretzel_band: ({ d, eq }) => {
    const p = bretzel(eq, { melt: lerp(0.4, 0.95, d) });
    holdKnee(p);
    const foot = solveRig(p).L.ankle;
    const hip = p.pelvis.clone().add(v(0.18, 0.3, -0.3));
    hand(p, 'R', hip, { elbow: [0.6, 0, -1] });
    const edge = v(0, 0, 0.03);
    positionBandBetween(eq.use('resistanceBand'), [
      hip.clone(),
      foot.clone().add(edge),
      foot.clone().sub(edge),
      hip.clone(),
    ]);
    return p;
  },
  // Top leg long across the floor, lower arm stretched under the head.
  cat_tail: ({ b, eq }) => {
    const p = bretzel(eq, { melt: 0.8 + 0.03 * b, straight: 1 });
    arm(p, 'L', [0.25, 0.9, 0.35], [0.1, 1, 0.1]);
    holdRearFoot(p);
    return p;
  },
  // On the back, one knee across the body under the opposite hand.
  knee_press: ({ d, eq }) => {
    mat(eq);
    const back = -Math.PI / 2;
    const p = lie({
      at: [0.05, 0.17, 0.12],
      hips: { lean: back, side: 0, twist: -lerp(0.75, 1.15, d) },
      twist: -0.06,
      neck: [0.1, 0, 0.3],
    });
    const down = (MAT + 0.075 - solveRig(p).R.hip.y) / 0.83;
    legWorld(p, 'R', [0.08, down, 1], [0.08, down, 1], [0.3, 0.85, 0.1]);
    const knee = v(-0.33, lerp(0.3, 0.12, d), 0.06).sub(solveRig(p).L.hip);
    legWorld(p, 'L', [knee.x, knee.y, knee.z], [-0.2, -0.05, 1], [-0.9, 0, 0.4]);
    hand(p, 'R', onLeg(p, 'L', 'thigh', 0.82, [0.0, 0.075, -0.02]), { elbow: [1, -0.2, 0.2] });
    openArm(p, 'L');
    return p;
  },
  // Thighs wrapped, both knees falling to the right, arms in a T.
  crossed_legs: ({ b, eq }) => {
    mat(eq);
    const back = -Math.PI / 2;
    const p = lie({
      at: [0.06, 0.18, 0.12],
      hips: { lean: back, side: 0, twist: -1.12 },
      twist: -0.06,
      neck: [0.1, 0, 0.45],
    });
    const { L, R } = solveRig(p);
    const low = v(-0.32, 0.1, 0.16).sub(R.hip);
    const top = v(-0.36, 0.225 - 0.004 * b, 0.1).sub(L.hip);
    legWorld(p, 'R', [-low.x, low.y, low.z], [0.1, -0.02, 1], [0.9, 0.1, 0.4]);
    legWorld(p, 'L', [top.x, top.y, top.z], [0.02, -0.34, 1], [-0.9, -0.1, 0.4]);
    for (const s of sides) openArm(p, s);
    return p;
  },
};
/** Arm out along the floor, palm up. */
function openArm(p: RigPose, s: Side) {
  hand(p, s, [p.ribcage.x + sign(s) * 0.7, MAT + 0.03, p.ribcage.z - 0.02], {
    elbow: [0, -0.2, -1],
    flat: [0, -1, 0],
    fingers: [sign(s), 0, 0],
  });
}

export const HIP_SHAPES = {
  deer_shape: shapes(DEER),
  deer_switch: deerSwitch,
  pigeon_shape: shapes(PIGEON),
  ankle_shape: shapes(ANKLE),
  couch_shape: shapes(COUCH),
  twist_shape: shapes(TWIST, false),
} satisfies Record<string, Motion>;
