import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { keyframes } from '@/reboot/workout/studio3d/poseHelpers';

import {
  ahead,
  ARM,
  bandFromTower,
  behind,
  clamp,
  forearmOn,
  frame,
  lerp,
  onToes,
  palm,
  placeTower,
  plant,
  prone,
  reach,
  scrollTurf,
  shoulderOf,
  SIDES,
  sign,
  standOnToes,
  step,
  TORSO,
  trunk,
  vec,
  type CoreMove,
  type Phase,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/core/kit';
import { bandAroundKnees } from '@/reboot/workout/studio3d/animations/builders/lower/shared';
import { walkout } from '@/reboot/workout/studio3d/animations/builders/core/walkouts';

/**
 * Animal walks over the scrolling turf. A hand or foot that is down travels with the turf, so
 * nothing slides, and a loop always covers the 0.9 m after which the stripes repeat.
 */
export type CrawlMove =
  | 'bear_forward'
  | 'bear_backward'
  | 'bear_lateral'
  | 'beast_forward'
  | 'beast_lateral'
  | 'crab_forward'
  | 'crab_backward'
  | 'crab_lateral'
  | 'ape_forward'
  | 'ape_lateral'
  | 'duck_walk'
  | 'ladder_plank'
  | 'inchworm'
  | 'inchworm_push_up'
  | 'lizard'
  | 'alligator'
  | 'bear_slow_hover'
  | 'bear_band_waist'
  | 'bear_lateral_band_knees'
  | 'bear_quick_low'
  | 'lizard_backward'
  | 'lizard_lateral'
  | 'walkout_push_up'
  | 'walkout_long';

const LOOP = 0.9;
/** Turf surface, and where the middle of a flat hand sits on it. */
const TURF = 0.012;
const PALM = TURF + 0.006;

type Heading = { x: number; z: number };
const FORWARD: Heading = { x: 0, z: 1 };
const BACKWARD: Heading = { x: 0, z: -1 };
/** Sideways moves go to the figure's right. */
const SIDEWAYS: Heading = { x: -1, z: 0 };

/** A walk that repeats `strides` times per loop. Pair one is off the ground first. */
function gait(cycle01: number, strides: number) {
  const c = (cycle01 * strides) % 1;
  const move = (pair: 1 | 2, height: number) =>
    step(c, pair === 1 ? 0.5 : 0, LOOP / strides, height, 0.62);
  return { move, phase: Math.min(3, Math.floor(c * 4)) as Phase };
}

/** The right hand works with the left foot, then the left hand with the right foot. */
const pairOf = (limb: 'hand' | 'foot', side: Side): 1 | 2 =>
  (limb === 'hand') === (side === 'R') ? 1 : 2;

const travelTurf = (eq: EquipmentSet, heading: Heading, metres: number) =>
  scrollTurf(eq, -(heading.x + heading.z) * metres, heading.x !== 0);

function bear(
  heading: Heading,
  strides: number,
  hover: number,
  band?: 'waist' | 'knees',
): CoreMove {
  return (ctx) => {
    const { cycle01, eq } = ctx;
    travelTurf(eq, heading, LOOP * cycle01);
    const { move, phase } = gait(cycle01, strides);
    const pose = trunk(vec(0, hover, -0.24), ahead(0.05 + (0.53 - hover) * 0.9), {
      neck: ahead(0.08),
      gaze: vec(0, -1, 0.35),
    });
    const z = shoulderOf(pose, 'L').z;
    for (const side of SIDES) {
      const s = sign(side);
      const hand = move(pairOf('hand', side), 0.05);
      const foot = move(pairOf('foot', side), 0.045);
      const at = vec(s * 0.196, PALM + hand.lift, z + 0.01);
      at.x += hand.travel * heading.x;
      at.z += hand.travel * heading.z;
      palm(pose, side, at);
      const toes = onToes(-0.56 + foot.travel * heading.z, 1.05, TURF + foot.lift);
      standOnToes(pose, side, s * 0.115 + foot.travel * heading.x, toes);
      pose[`kneePole${side}`].set(0, -0.6, 0.8);
      if (band === 'knees') pose[`kneePole${side}`].x = s * 0.35;
    }
    if (band === 'knees') bandAroundKnees(eq, pose);
    if (band === 'waist') {
      // The band runs back from the front of the hips to a post behind the lane.
      placeTower(eq, 'back', vec(0, 0, -0.75));
      const front = (s: number) => pose.pelvis.clone().add(vec(s * 0.165, -0.02, 0.03));
      bandFromTower(eq, 0.62, front(1), front(-1));
    }
    return frame(ctx, pose, 0.8, phase);
  };
}

function crab(heading: Heading): CoreMove {
  return (ctx) => {
    const { cycle01, eq } = ctx;
    travelTurf(eq, heading, LOOP * cycle01);
    const { move, phase } = gait(cycle01, 3);
    const pose = trunk(vec(0, 0.42, 0.04), behind(0.26), {
      neck: behind(0.95),
      gaze: vec(0, 0.35, 1),
    });
    const z = shoulderOf(pose, 'L').z;
    for (const side of SIDES) {
      const s = sign(side);
      const hand = move(pairOf('hand', side), 0.05);
      const foot = move(pairOf('foot', side), 0.06);
      const at = vec(s * 0.23 + hand.travel * heading.x, PALM + hand.lift, z - 0.02);
      at.z += hand.travel * heading.z;
      palm(pose, side, at, vec(s * 0.3, 0.1, -0.95), vec(s * 0.55, 0, -0.85));
      plant(
        pose,
        side,
        vec(s * 0.14 + foot.travel * heading.x, TURF + foot.lift, 0.46 + foot.travel * heading.z),
        vec(s * 0.1, 1, 0.4),
      );
    }
    return frame(ctx, pose, 0.78, phase);
  };
}

/**
 * Squat, plant both hands, float the feet, land in the squat again. Written as places on the
 * ground for one hop; the ground then slides under the figure.
 */
function ape(lateral: boolean): CoreMove {
  return (ctx) => {
    const { cycle01, eq } = ctx;
    const heading = lateral ? SIDEWAYS : FORWARD;
    const hop = LOOP / 2;
    travelTurf(eq, heading, LOOP * cycle01);
    const c = (cycle01 * 2) % 1;
    const ground = hop * c;
    const hips = keyframes(c, [
      [0, 0],
      [0.14, 0],
      [0.4, 0.62],
      [0.74, 0.96],
      [0.88, 1],
      [1, 1],
    ]);
    // How far the weight is over the hands.
    const load = keyframes(c, [
      [0, 0],
      [0.1, 0],
      [0.34, 0.9],
      [0.5, 1],
      [0.62, 0.9],
      [0.9, 0],
    ]);
    const travelled = hop * hips - ground;
    const squatZ = lateral ? -0.2 : -0.18;
    const pelvis = vec(
      heading.x * travelled,
      lerp(0.31, 0.47, load),
      squatZ + heading.z * travelled + load * (lateral ? 0.16 : 0.1),
    );
    const pose = trunk(pelvis, ahead(lerp(0.92, 0.14, load)), {
      upper: ahead(lerp(0.8, 0.06, load)),
      neck: ahead(lerp(1.15, 0.35, load)),
      gaze: vec(0, lerp(-0.1, -0.7, load), 1),
    });

    const feet = keyframes(c, [
      [0, 0],
      [0.44, 0],
      [0.7, 1],
      [1, 1],
    ]);
    const float = Math.sin(clamp((c - 0.44) / 0.26, 0, 1) * Math.PI) ** 2 * 0.1;
    const heel = keyframes(c, [
      [0, 0],
      [0.22, 0],
      [0.42, 0.7],
      [0.6, 0.5],
      [0.76, 0],
    ]);
    const hands = keyframes(c, [
      [0, 0],
      [0.08, 0],
      [0.3, 1],
      [0.7, 1],
      [0.94, 2],
      [1, 2],
    ]);
    for (const side of SIDES) {
      const s = sign(side);
      const moved = hop * feet - ground;
      const toes = onToes(0.177 + heading.z * moved, heel, TURF + float);
      standOnToes(pose, side, s * (lateral ? 0.31 : 0.27) + heading.x * moved, toes);
      pose[`kneePole${side}`].set(s * 0.75, 0.25, 1).normalize();
      pose[`footForward${side}`]!.x = s * 0.35;

      // Hands wait in front of the chest, land, then come back to the chest one hop further on.
      const planted = vec(
        s * 0.13 + heading.x * (hop - ground),
        PALM,
        (lateral ? 0.43 : 0.02 + hop) - heading.z * ground,
      );
      const rest = shoulderOf(pose, side).add(vec(-s * 0.05, -0.16, 0.36));
      const down = hands <= 1 ? hands : 2 - hands;
      const at = rest.clone().lerp(planted, down);
      palm(
        pose,
        side,
        at,
        vec(s * 0.6, 0.1, -0.8),
        vec(0, lerp(0.5, 0, down), 1),
        vec(0, 1, lerp(-0.5, 0, down)),
      );
    }
    const phase: Phase = c < 0.1 ? 3 : c < 0.44 ? 0 : c < 0.7 ? 1 : 2;
    return frame(ctx, pose, 0.55 + 0.4 * load, phase);
  };
}

const duckWalk: CoreMove = (ctx) => {
  const { cycle01, eq } = ctx;
  travelTurf(eq, FORWARD, LOOP * cycle01);
  const c = (cycle01 * 2) % 1;
  const pose = trunk(vec(0, 0.35, -0.13), ahead(1.27), {
    neck: ahead(1.5),
    gaze: vec(0, -0.05, 1),
  });
  for (const side of SIDES) {
    const s = sign(side);
    const own = (c + (side === 'L' ? 0 : 0.5)) % 1;
    const { travel, lift } = step(own, 0, LOOP / 2, 0.05);
    // Rolls from the heel to the toes, which stay down until the foot leaves.
    const pitch = keyframes(own, [
      [0, 0],
      [0.2, 0],
      [0.6, 0.85],
      [0.85, 0.2],
      [1, 0],
    ]);
    standOnToes(pose, side, s * 0.13, onToes(0.1 + travel + 0.177, pitch, TURF + lift));
    pose[`kneePole${side}`].set(s * 0.3, 0.15, 1).normalize();
    reach(pose, side, vec(-s * 0.1, -0.05, 1), 0.5);
  }
  return frame(ctx, pose, 0.8, Math.min(3, Math.floor(c * 4)) as Phase);
};

/** One square of the ladder, which lies across the lane under the hands. */
const SQUARE = 0.42;

/** Two squares to the right and back again, both hands into every square. */
const ladderPlank: CoreMove = (ctx) => {
  const { cycle01, eq } = ctx;
  const stops = [1, 0, -1, 0, 1].map((n) => n * SQUARE);
  const beat = Math.min(3, Math.floor(cycle01 * 4));
  const t = (cycle01 * 4) % 1;
  const [from, to] = [stops[beat], stops[beat + 1]];
  const between = (a: number, b: number) =>
    lerp(
      from,
      to,
      keyframes(t, [
        [0, 0],
        [a, 0],
        [b, 1],
        [1, 1],
      ]),
    );
  const hop = (a: number, b: number) =>
    Math.sin(clamp((t - a) / (b - a), 0, 1) * Math.PI) ** 2 * 0.05;
  const lead: Side = to < from ? 'R' : 'L';

  const feet = onToes(-0.78, 1.05, 0.004);
  const pose = prone({
    ankle: feet,
    supportY: 0.02,
    reach: ARM - 0.02,
    stance: 0.12,
    shiftX: between(0.05, 0.95),
  });
  const z = shoulderOf(pose, 'L').z;
  const ladder = eq.use('agilityLadder').root;
  ladder.rotation.y = Math.PI / 2;
  ladder.position.set(SQUARE / 2, 0, z);
  for (const side of SIDES) {
    const [a, b] = side === lead ? [0.05, 0.42] : [0.5, 0.88];
    palm(pose, side, vec(sign(side) * 0.115 + between(a, b), 0.026 + hop(a, b), z));
    // Feet shuffle opposite the hands: the trailing foot closes while the lead hand lands.
    const [c, d] = side === lead ? [0.28, 0.6] : [0.62, 0.96];
    const at = onToes(-0.78, 1.05, 0.004 + hop(c, d) * 0.7);
    standOnToes(pose, side, sign(side) * 0.13 + between(c, d), at);
  }
  const phase: Phase = t < 0.42 ? 0 : t < 0.62 ? 1 : t < 0.88 ? 2 : 3;
  return frame(ctx, pose, 0.8, phase);
};

/**
 * Straight legs, back and arms between the feet and the hands. Folded over at the toes when the
 * two are close, a straight plank when they are far apart.
 */
export function foldShape(
  ankle: { y: number; z: number },
  hand: { y: number; z: number },
  arm: number,
  open: number,
) {
  const leg = 0.808;
  const [dy, dz] = [hand.y - ankle.y, hand.z - ankle.z];
  const d = Math.hypot(dy, dz);
  // Angle at the shoulder when legs and back make one line.
  const body = leg + TORSO;
  const flat = Math.acos(clamp((body * body + arm * arm - d * d) / (2 * body * arm), -1, 1));
  const shoulderAngle = lerp(Math.PI, flat, open);
  const hipToHand = Math.sqrt(
    TORSO * TORSO + arm * arm - 2 * TORSO * arm * Math.cos(shoulderAngle),
  );
  const line = Math.atan2(dy, dz);
  const atAnkle = Math.acos(
    clamp((leg * leg + d * d - hipToHand * hipToHand) / (2 * leg * d), -1, 1),
  );
  const pelvis = vec(
    0,
    ankle.y + Math.sin(line + atAnkle) * leg,
    ankle.z + Math.cos(line + atAnkle) * leg,
  );
  const toHand = Math.atan2(hand.y - pelvis.y, hand.z - pelvis.z);
  const atHip = Math.acos(
    clamp(
      (TORSO * TORSO + hipToHand * hipToHand - arm * arm) / (2 * TORSO * hipToHand || 1),
      -1,
      1,
    ),
  );
  const pitch = toHand + atHip;
  return { pelvis, pitch, round: (1 - open) * 0.22 };
}

function pike(...shape: Parameters<typeof foldShape>) {
  const open = shape[3];
  const { pelvis, pitch, round } = foldShape(...shape);
  return trunk(pelvis, ahead(pitch + round), {
    upper: ahead(pitch - round),
    neck: ahead(pitch - round + 0.02),
    gaze: vec(0, -1, lerp(-0.5, 0.35, open)),
  });
}

const inchworm =
  (pushUp: boolean): CoreMove =>
  (ctx) => {
    const { cycle01: c, eq } = ctx;
    // Everything below is a place on the ground: hands go first, feet follow 0.9 m later.
    const out = pushUp ? 0.34 : 0.4;
    const hold = pushUp ? 0.55 : 0.5;
    const near = 0.52;
    const far = near + LOOP;
    const steps = 3;
    const walkHand = (side: Side) => {
      const lead = side === 'R' ? 0 : 0.5;
      const t = clamp((c - 0.03) / (out - 0.03), 0, 1) * steps - lead;
      const done = clamp(Math.floor(t), 0, steps - 0.5);
      const swing = clamp((t - done) * 1.7, 0, 1);
      const last = t >= steps - 0.5;
      const share =
        t <= 0 ? 0 : last ? 1 : (done + swing * swing * (3 - 2 * swing)) / (steps - 0.5);
      const moving = t > 0 && !last && swing < 1;
      return {
        z: lerp(near, far, clamp(share, 0, 1)),
        lift: moving ? Math.sin(swing * Math.PI) ** 2 * 0.05 : 0,
      };
    };
    const footSteps = 3;
    const walkFoot = (side: Side) => {
      const lead = side === 'L' ? 0 : 0.5;
      const t = clamp((c - hold) / (0.97 - hold), 0, 1) * footSteps - lead;
      const done = clamp(Math.floor(t), 0, footSteps - 0.5);
      const swing = clamp((t - done) * 1.7, 0, 1);
      const last = t >= footSteps - 0.5;
      const share =
        t <= 0 ? 0 : last ? 1 : (done + swing * swing * (3 - 2 * swing)) / (footSteps - 0.5);
      const moving = t > 0 && !last && swing < 1;
      return {
        z: LOOP * clamp(share, 0, 1),
        lift: moving ? Math.sin(swing * Math.PI) ** 2 * 0.02 : 0,
      };
    };
    const hands = { L: walkHand('L'), R: walkHand('R') };
    const feet = { L: walkFoot('L'), R: walkFoot('R') };
    const handZ = (hands.L.z + hands.R.z) / 2;
    const toeZ = (feet.L.z + feet.R.z) / 2;
    const gap = clamp((handZ - toeZ - near) / LOOP, 0, 1);
    const pitch = lerp(0.12, 1.02, gap);
    const drop = pushUp
      ? keyframes(c, [
          [0, 0],
          [0.35, 0],
          [0.45, 1],
          [0.47, 1],
          [0.55, 0],
        ])
      : 0;

    // Keeps the figure in the middle while the ground scrolls by under it.
    const centre = toeZ + 0.05 + gap * 0.62;
    scrollTurf(eq, -centre);

    const ankle = onToes(toeZ + 0.177 - centre, pitch, TURF);
    const open = gap * gap * (3 - 2 * gap);
    const pose = pike(
      ankle,
      { y: PALM, z: handZ - centre },
      lerp(lerp(0.47, 0.49, gap), 0.2, drop),
      open,
    );
    for (const side of SIDES) {
      const s = sign(side);
      const at = onToes(feet[side].z + 0.177 - centre, pitch, TURF + feet[side].lift);
      standOnToes(pose, side, s * 0.1, at);
      // The front of the leg, square to it whether it stands or lies in a plank.
      const leg = pose.pelvis.clone().sub(pose[`foot${side}`]);
      pose[`kneePole${side}`].set(0, -leg.z, leg.y).normalize();
      palm(
        pose,
        side,
        vec(s * lerp(0.19, 0.24, drop), PALM + hands[side].lift, hands[side].z - centre),
        vec(s * lerp(0.3, 0.75, drop), 0.3, -0.8),
      );
    }
    const phase: Phase = c < out ? 0 : c < hold ? 1 : c < 0.97 ? 2 : 3;
    // With the push-up: walk out, push-up, walk in, fold.
    return frame(ctx, pose, 0.5 + 0.4 * gap, phase);
  };

const lizard =
  (heading: Heading, strides = 1): CoreMove =>
  (ctx) => {
    const { cycle01, eq } = ctx;
    travelTurf(eq, heading, LOOP * cycle01);
    const { move, phase } = gait(cycle01, strides);
    // The spine bends toward the knee that comes up.
    const bend = Math.sin((cycle01 * strides - 0.05) * Math.PI * 2);
    const pose = trunk(vec(bend * 0.02, 0.21, -0.18), vec(bend * 0.12, 0.02, 1), {
      upper: vec(-bend * 0.16, 0.03, 1),
      neck: vec(-bend * 0.1, 0.12, 1),
      gaze: vec(0, -0.55, 1),
      twist: 0,
    });
    for (const side of SIDES) {
      const s = sign(side);
      const hand = move(pairOf('hand', side), 0.05);
      const foot = move(pairOf('foot', side), 0.04);
      const shoulder = shoulderOf(pose, side);
      palm(
        pose,
        side,
        vec(
          s * (0.3 + Math.abs(heading.x) * 0.05) + hand.travel * heading.x,
          PALM + hand.lift,
          shoulder.z + 0.1 + hand.travel * heading.z,
        ),
        vec(s * 0.6, 0.75, -0.6),
        vec(s * 0.15, 0, 1),
      );
      const forward = heading.x ? 0.3 : clamp(0.5 + (foot.travel * heading.z) / 0.56, 0, 1);
      const toes = onToes(-0.66 + foot.travel * heading.z, 0.95, TURF + foot.lift);
      standOnToes(pose, side, s * lerp(0.2, 0.36, forward) + foot.travel * heading.x, toes);
      pose[`kneePole${side}`].set(s, 0.12, 0.35).normalize();
    }
    return frame(ctx, pose, 0.85, phase);
  };

const alligator: CoreMove = (ctx) => {
  const { cycle01, eq } = ctx;
  travelTurf(eq, FORWARD, LOOP * cycle01);
  const { move, phase } = gait(cycle01, 2);
  const c = (cycle01 * 2) % 1;
  const bend = Math.sin((c - 0.05) * Math.PI * 2);
  const pose = trunk(vec(0, 0.225, -0.2), vec(bend * 0.08, 0.1, 1), {
    upper: vec(-bend * 0.1, 0.1, 1),
    neck: vec(-bend * 0.06, 0.25, 1),
    gaze: vec(0, -0.4, 1),
  });
  for (const side of SIDES) {
    const s = sign(side);
    const hand = move(pairOf('hand', side), 0.045);
    const foot = move(pairOf('foot', side), 0.03);
    const shoulder = shoulderOf(pose, side);
    // The upper arm swings over the planted elbow.
    const y = TURF + 0.045 + hand.lift;
    const drop = shoulder.y - y;
    const out = Math.sqrt(Math.max(0.0004, 0.272 ** 2 - drop * drop - hand.travel ** 2));
    const elbow = vec(shoulder.x + s * out, y, shoulder.z + 0.02 + hand.travel);
    forearmOn(pose, side, elbow, vec(-s * 0.3, 0, 1));
    const forward = clamp(0.5 + foot.travel / 0.28, 0, 1);
    const toes = onToes(-0.62 + foot.travel, 0.95, TURF + foot.lift);
    standOnToes(pose, side, s * lerp(0.24, 0.36, forward), toes);
    pose[`kneePole${side}`].set(s, 0.05, 0.35).normalize();
  }
  return frame(ctx, pose, 0.85, phase);
};

const CRAWLS: Record<CrawlMove, CoreMove> = {
  bear_forward: bear(FORWARD, 2, 0.53),
  bear_backward: bear(BACKWARD, 2, 0.53),
  bear_lateral: bear(SIDEWAYS, 3, 0.53),
  beast_forward: bear(FORWARD, 6, 0.505),
  beast_lateral: bear(SIDEWAYS, 6, 0.505),
  crab_forward: crab(FORWARD),
  crab_backward: crab(BACKWARD),
  crab_lateral: crab(SIDEWAYS),
  ape_forward: ape(false),
  ape_lateral: ape(true),
  duck_walk: duckWalk,
  ladder_plank: ladderPlank,
  inchworm: inchworm(false),
  inchworm_push_up: inchworm(true),
  lizard: lizard(FORWARD),
  alligator,
  bear_slow_hover: bear(FORWARD, 3, 0.49),
  bear_band_waist: bear(FORWARD, 3, 0.53, 'waist'),
  bear_lateral_band_knees: bear(SIDEWAYS, 3, 0.53, 'knees'),
  bear_quick_low: bear(FORWARD, 3, 0.505),
  lizard_backward: lizard(BACKWARD),
  lizard_lateral: lizard(SIDEWAYS, 3),
  walkout_push_up: walkout({ down: 0.2, out: 0.44, hold: 0.62, back: 0.82 }, 0, true),
  walkout_long: walkout({ down: 0.18, out: 0.44, hold: 0.64, back: 0.84 }, 0.2, false),
};

export const crawlMove = (move: CrawlMove): CoreMove => CRAWLS[move];
