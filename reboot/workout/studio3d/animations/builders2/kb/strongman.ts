import { SIDES, vec } from '@/reboot/workout/studio3d/animations/builders/core/kit';
import {
  body,
  complete,
  held,
  heldAt,
  mirrorKey,
  on,
  type FootKey,
  type Frame,
  type HandKey,
  type Key,
  type Move,
  type V3,
} from '@/reboot/workout/studio3d/animations/builders2/kb/reel';
import { sandbag, sandbagHands } from '@/reboot/workout/studio3d/animations/builders2/kb/gear';
import { SQUARE, stand } from '@/reboot/workout/studio3d/animations/builders2/kb/poses';

/**
 * Sandbag and stone loading. A bag points toward the left hand; the extra number `sh` is 1 when it
 * lies on a shoulder and the hands hold it there.
 */

const WIDE = 0.24;
const LONG: V3 = [0.7, 0.1, -0.7];
const HUG: V3 = [0.95, -0.3, 0.45];
const poles = (pole: V3, shrug = 0): Partial<Key> => ({
  L: body(0, 0, 0.3, { pole, shrug }),
  R: body(0, 0, 0.3, { pole, shrug }),
});
const TALL: Partial<Key> = {
  ...stand(WIDE),
  legL: on(WIDE, 0, { turn: 22, knee: [0.45, 0.1, 1] }),
  legR: on(WIDE, 0, { turn: 22, knee: [0.45, 0.1, 1] }),
};
const TOES: Partial<Key> = {
  hips: [0, 0.915, 0.04],
  lean: -8,
  chin: 4,
  round: 0,
  legL: on(WIDE, 0, { heel: 26, turn: 22, knee: [0.45, 0.1, 1] }),
  legR: on(WIDE, 0, { heel: 26, turn: 22, knee: [0.45, 0.1, 1] }),
};

const UNDER = { along: 0.295, under: 0.1, round: 0.074, sh: 0 };
const WRAP = { along: 0.28, under: 0.03, round: 0.125, sh: 0 };
const SHELF = { along: 0.23, under: 0.12, round: 0.045, sh: 0 };

/** Bag on the floor in front of the shins, hands under its ends. */
const FLOOR: Partial<Key> = {
  hips: [0, 0.5, -0.27],
  lean: 72,
  round: 12,
  chin: -26,
  held: heldAt([0, 0.125, 0.31]),
  x: UNDER,
  ...poles(LONG),
};
/** Bag dragged up over the knees. */
const KNEES: Partial<Key> = {
  hips: [0, 0.68, -0.33],
  lean: 66,
  round: 10,
  chin: -22,
  held: heldAt([0, 0.52, 0.29]),
  x: UNDER,
  ...poles(LONG),
};
/** Low squat with the bag on the thighs, arms wrapped over it. */
const LAP: Partial<Key> = {
  hips: [0, 0.5, -0.3],
  lean: 34,
  round: 14,
  chin: -8,
  held: heldAt([0, 0.73, 0.11]),
  x: WRAP,
  ...poles(HUG),
};
const HIP_POP: Partial<Key> = {
  ...TOES,
  held: held([0, -0.2, 0.235]),
  x: WRAP,
  ...poles(HUG, 0.02),
};
const CHEST: Partial<Key> = {
  ...TALL,
  lean: -5,
  held: held([0, -0.075, 0.225]),
  x: WRAP,
  ...poles(HUG, 0.01),
};
const RACK: Partial<Key> = {
  ...TALL,
  lean: -3,
  held: held([0, -0.01, 0.215]),
  x: SHELF,
  ...poles([0.3, -0.6, 0.9]),
};
const PAST: Partial<Key> = {
  held: held([0, 0.32, 0.25]),
  x: SHELF,
  ...poles([0.5, -0.5, 0.8], 0.02),
};
const TOP: Partial<Key> = {
  ...TALL,
  held: held([0, 0.62, 0]),
  x: SHELF,
  ...poles([0.9, -0.2, 0.2], 0.035),
};
const DIP: Partial<Key> = { hips: [0, 0.78, -0.02], lean: 1 };

/** Bag lying front to back over the left shoulder. */
const SHOULDER: Partial<Key> = {
  held: held([0.235, 0.185, 0.02], [0.12, 0, -1]),
  x: { along: 0.15, under: 0.1, round: 0.02, sh: 1 },
  L: body(0.1, 0.1, 0.25, { pole: [0.6, -0.8, 0.3], shrug: 0.02 }),
  R: body(-0.2, 0, 0.3, { pole: [0.2, -0.9, 0.4] }),
};
const ON_SHOULDER: Partial<Key> = { ...TALL, lean: 0, tilt: -3, ...SHOULDER };
/** Turning and rising in front of the left shoulder. */
const HEAVE: Partial<Key> = {
  ...TOES,
  tilt: -4,
  held: held([0.16, 0.05, 0.28], [0.75, 0.05, -0.65]),
  x: { along: 0.29, under: 0.1, round: 0.075, sh: 0.4 },
  L: body(0, 0, 0.3, { pole: [0.85, -0.45, 0.4], shrug: 0.02 }),
  R: body(0, 0, 0.3, { pole: [0.85, -0.45, 0.4], shrug: 0.02 }),
};

function bagHands(f: Frame) {
  sandbagHands(f);
  const share = f.x.sh ?? 0;
  if (share <= 0) return;
  const { at, dir } = f.held;
  // The hand of the loaded side lies over the front of the bag, the other holds its end.
  const near = dir.dot(f.front) > 0 ? 'R' : 'L';
  const forward = dir.clone().multiplyScalar(near === 'L' ? -1 : 1);
  for (const side of SIDES) {
    const spot =
      side === near
        ? at
            .clone()
            .addScaledVector(forward, 0.19)
            .add(f.chest(side, [0.1, 0.075, 0]))
        : at
            .clone()
            .addScaledVector(forward, 0.27)
            .add(f.chest(side, [0.02, -0.08, 0]));
    f.pose[`hand${side}`].lerp(spot, share);
  }
}
const bagMove = (loop: number, keys: Key[]): Move => ({
  loop,
  keys,
  hands: bagHands,
  gear: (f) => sandbag(f),
});

/** The same with the bag on the other shoulder; it still points toward the left hand. */
function otherShoulder(keys: Key[]): Key[] {
  return complete(keys).map((key) => {
    const out = mirrorKey(key);
    if (!out.held) return out;
    const [x, y, z, ...rest] = out.held.o;
    return { ...out, held: { ...out.held, o: [-x, -y, -z, ...rest] } };
  });
}
/** Fills one half of a loop. */
const half = (keys: Key[], from: 0 | 0.5): Key[] =>
  keys.map((key) => ({ ...key, at: from + key.at / 2 }));
/** One rep to each shoulder. */
function bothShoulders(keys: Key[]): Key[] {
  const full = complete(keys);
  return [...half(full, 0), ...half(otherShoulder(full), 0.5)];
}

/** The whole figure turned to face the other way on the spot. */
function facingBack(keys: Key[]): Key[] {
  const foot = (key: FootKey | undefined, turn: number): FootKey | undefined =>
    key && {
      ...key,
      v: [
        -key.v[0],
        key.v[1],
        -key.v[2],
        key.v[3],
        key.v[4] + turn,
        -key.v[5],
        key.v[6],
        -key.v[7],
      ],
    };
  const hold = (key?: HandKey): HandKey | undefined => {
    if (key?.mode !== 'at') return key;
    const [a, b, c, d, e, g, ...rest] = key.o;
    return { ...key, v: [-key.v[0], key.v[1], -key.v[2]], o: [-a, b, -c, -d, e, -g, ...rest] };
  };
  return keys.map((key) => ({
    ...key,
    hips: [-key.hips![0], key.hips![1], -key.hips![2]],
    yaw: (key.yaw ?? 0) + 180,
    legL: foot(key.legL, 180),
    legR: foot(key.legR, -180),
    held: hold(key.held),
  }));
}

// Over the shoulder ----------------------------------------------------------

/** Foot part of the way through a turn on the spot; `turn` is where the toes point, outward. */
const pivot = (x: number, z: number, turn: number, y = 0): FootKey => {
  const a = (turn * Math.PI) / 180;
  return on(x, z, { turn, y, knee: [Math.sin(a), 0.1, Math.cos(a)] });
};
const LOOSE = body(0.07, -0.49, 0.1, { pole: [0.4, 0, -0.9] });

/** Over the left shoulder onto the floor behind, then a turn to face the bag again. */
const OVER_LEFT: Key[] = [
  { at: 0, p: 0, c: 0.7, ...TALL, ...FLOOR },
  { at: 0.05, ...FLOOR },
  { at: 0.15, ...KNEES },
  { at: 0.24, p: 1, c: 0.8, ...LAP },
  { at: 0.31, p: 2, c: 1, ...LAP },
  { at: 0.4, ...HEAVE, held: held([0.17, 0.09, 0.31], [0.75, 0.05, -0.65]) },
  { at: 0.45, ...SHOULDER, held: held([0.24, 0.235, -0.03], [0.1, -0.1, -1]) },
  {
    at: 0.55,
    p: 3,
    c: 0.6,
    ...TALL,
    lean: 0,
    tilt: 0,
    held: heldAt([0.2, 1.2, -0.42], [0.5, -0.6, -0.6]),
    L: body(0.14, 0.16, 0.18, { pole: [0.75, -0.6, 0.25] }),
    R: body(-0.08, 0.02, 0.28, { pole: [0.45, -0.8, 0.35] }),
    x: { free: 1 },
  },
  {
    at: 0.62,
    c: 0.4,
    held: heldAt([0.03, 0.125, -0.42]),
    L: body(0.1, -0.18, 0.14, { pole: [0.5, -0.4, -0.7] }),
    R: body(0.02, -0.25, 0.18, { pole: [0.45, -0.4, -0.75] }),
    x: { free: 1 },
  },
  {
    at: 0.69,
    yaw: 35,
    L: LOOSE,
    R: LOOSE,
    legL: pivot(0.2, -0.05, 60, 0.05),
    legR: pivot(0.22, 0.02, -10),
  },
  { at: 0.75, yaw: 90, legL: pivot(0.05, -0.17, 110), legR: pivot(0.16, 0.06, -45, 0.05) },
  { at: 0.81, yaw: 140, legL: pivot(-0.14, -0.1, 160, 0.05), legR: pivot(-0.03, 0.17, -100) },
  { at: 0.87, yaw: 172, legL: pivot(-WIDE, 0, 202), legR: pivot(-0.17, 0.07, -140, 0.04) },
  {
    at: 0.93,
    yaw: 180,
    hips: [0, 0.64, 0.2],
    lean: 54,
    held: heldAt([0, 0.125, -0.31], [-1, 0, 0], [0, 0, -1]),
    legR: pivot(-WIDE, 0, -158),
    L: body(0.05, -0.42, 0.16, { pole: LONG }),
    R: body(0.05, -0.42, 0.16, { pole: LONG }),
    x: { free: 0.4 },
  },
];

/** The bag is let go while `free` is 1: the hands stay where their keys put them. */
function thrownHands(f: Frame) {
  const own = { L: f.pose.handL.clone(), R: f.pose.handR.clone() };
  bagHands(f);
  for (const side of SIDES) f.pose[`hand${side}`].lerp(own[side], f.x.free);
}

const thrown = (loop: number): Move => {
  const first = complete(OVER_LEFT.map((key) => ({ ...key, x: { free: 0, ...key.x } })));
  for (const key of first) if (key.at > 0.6 && key.at < 0.9) key.x = { ...key.x, free: 1 };
  return {
    loop,
    keys: [...half(first, 0), ...half(facingBack(otherShoulder(first)), 0.5)],
    hands: thrownHands,
    gear: (f) => sandbag(f, f.x.free > 0.5 ? [] : SIDES),
  };
};

// Stone ----------------------------------------------------------------------

const BALL = { along: 0.15, under: 0.09, round: 0.02, sh: 0 };
const BALL_WRAP = { along: 0.15, under: -0.02, round: 0.12, sh: 0 };

function stone(f: Frame) {
  const { root } = f.eq.use('medicineBall');
  root.scale.setScalar(1.24);
  root.position.copy(f.held.at);
  for (const side of SIDES) {
    const away = f.pose[`hand${side}`].clone().sub(f.held.at).normalize();
    f.pose[`hand${side}`].copy(f.held.at).addScaledVector(away, 0.192);
    f.pose[`handPosture${side}`] = 'flat';
    f.pose[`handPalmNormal${side}`] = away;
    f.pose[`handForward${side}`] = vec().crossVectors(away, f.out(side)).normalize();
  }
}
const STONE_LAP: Partial<Key> = { ...LAP, held: heldAt([0, 0.75, 0.2]), x: BALL_WRAP };
const STONE_CHEST: Partial<Key> = { ...CHEST, held: held([0, -0.08, 0.28]), x: BALL_WRAP };
const STONE_FLOOR: Partial<Key> = { ...FLOOR, held: heldAt([0, 0.185, 0.34]), x: BALL };

// Steps ----------------------------------------------------------------------

const LUNGE: Partial<Key> = {
  legL: on(0.13, 0.42, { turn: 4, knee: [0.12, 0.1, 1] }),
  legR: on(0.15, -0.3, { turn: 6, heel: 46, knee: [0.1, -0.2, 1] }),
};
const BOX = 0.36;
const step = (z: number, y = 0, heel = 0): FootKey => on(0.12, z, { turn: 6, y, heel });
const BESIDE: Partial<Key> = { held: held([-0.1, -0.41, 0.31], [0.9, 0, 0.1]), x: UNDER };

export const STRONGMAN_MOVES = {
  sandbag_clean_strict_press: bagMove(8.4, [
    { at: 0, p: 0, c: 0.7, ...TALL, ...FLOOR },
    { at: 0.05, ...FLOOR },
    { at: 0.13, ...KNEES },
    { at: 0.2, ...LAP },
    { at: 0.26, c: 1, ...LAP },
    { at: 0.34, ...HIP_POP },
    { at: 0.4, p: 1, c: 0.7, ...RACK },
    { at: 0.47, p: 2, c: 0.9, ...RACK },
    { at: 0.55, ...PAST },
    { at: 0.63, c: 1, ...TOP },
    { at: 0.7, p: 3, ...TOP },
    { at: 0.78, ...PAST },
    { at: 0.84, c: 0.6, ...RACK },
    { at: 0.93, ...KNEES },
  ]),
  sandbag_clean_push_press: bagMove(5.6, [
    { at: 0, p: 0, c: 0.8, ...TALL, ...FLOOR },
    { at: 0.05, ...FLOOR },
    { at: 0.14, ...KNEES },
    { at: 0.22, c: 1, ...HIP_POP },
    { at: 0.29, c: 0.7, ...RACK },
    { at: 0.36, ...RACK },
    { at: 0.42, p: 1, c: 0.8, ...DIP },
    { at: 0.49, p: 2, c: 1, ...TOES, lean: -2, ...PAST },
    { at: 0.56, p: 3, ...TOP },
    { at: 0.68, ...TOP },
    { at: 0.76, ...PAST },
    { at: 0.82, c: 0.6, ...RACK },
    { at: 0.92, ...KNEES },
  ]),
  sandbag_lap_clean_press: bagMove(6, [
    { at: 0, p: 0, c: 0.7, ...TALL, ...FLOOR },
    { at: 0.1, ...KNEES },
    { at: 0.18, c: 0.8, ...LAP },
    { at: 0.24, p: 1, c: 1, ...LAP },
    { at: 0.33, ...HIP_POP },
    { at: 0.39, ...RACK, ...DIP },
    { at: 0.44, p: 2, c: 0.8, ...RACK, hips: [0, 0.76, -0.03], lean: 1 },
    { at: 0.51, c: 1, ...TOES, lean: -2, ...PAST },
    { at: 0.58, p: 3, ...TOP },
    { at: 0.68, ...TOP },
    { at: 0.76, ...PAST },
    { at: 0.82, c: 0.6, ...RACK },
    { at: 0.92, ...KNEES },
  ]),
  sandbag_lap_to_chest: bagMove(4.4, [
    { at: 0, p: 0, c: 0.6, ...CHEST },
    { at: 0.05, ...CHEST },
    { at: 0.28, c: 0.8, ...TALL, ...LAP },
    { at: 0.34, p: 1, ...LAP },
    { at: 0.46, p: 2, c: 1, ...LAP },
    { at: 0.62, ...HIP_POP },
    { at: 0.72, p: 3, ...CHEST, lean: -8 },
    { at: 0.9, ...CHEST, lean: -8 },
  ]),
  sandbag_shouldering: bagMove(
    12,
    bothShoulders([
      { at: 0, p: 0, c: 0.6, ...TALL, ...FLOOR },
      { at: 0.06, ...FLOOR },
      { at: 0.16, ...KNEES },
      { at: 0.25, p: 1, c: 0.8, ...LAP },
      { at: 0.31, p: 2, c: 1, ...LAP },
      { at: 0.43, ...HEAVE },
      { at: 0.53, p: 3, c: 0.8, ...ON_SHOULDER },
      { at: 0.7, ...ON_SHOULDER },
      { at: 0.79, p: 0, c: 0.6, ...HEAVE, ...TALL },
      { at: 0.9, ...KNEES, tilt: 0 },
    ]),
  ),
  sandbag_lap_to_shoulder: bagMove(4.8, [
    { at: 0, p: 0, c: 0.8, ...TALL, ...LAP },
    { at: 0.16, p: 1, c: 1, ...LAP },
    { at: 0.32, ...HEAVE },
    { at: 0.43, p: 2, c: 0.8, ...ON_SHOULDER },
    { at: 0.68, p: 3, c: 0.6, ...ON_SHOULDER },
    { at: 0.8, ...HEAVE, ...TALL },
    { at: 0.94, ...LAP, tilt: 0 },
  ]),
  sandbag_ground_to_shoulder: bagMove(
    5.4,
    otherShoulder([
      { at: 0, p: 0, c: 0.7, ...TALL, ...FLOOR },
      { at: 0.06, ...FLOOR },
      { at: 0.17, ...KNEES },
      { at: 0.25, p: 1, c: 0.9, ...LAP },
      { at: 0.29, p: 2, c: 1, ...LAP },
      { at: 0.42, ...HEAVE },
      { at: 0.5, p: 3, c: 0.8, ...ON_SHOULDER },
      { at: 0.72, ...ON_SHOULDER },
      { at: 0.81, c: 0.6, ...HEAVE, ...TALL },
      { at: 0.92, ...KNEES, tilt: 0 },
    ]),
  ),
  sandbag_ground_to_chest: bagMove(6.8, [
    { at: 0, p: 0, c: 0.7, ...TALL, ...FLOOR },
    { at: 0.06, ...FLOOR },
    { at: 0.18, ...KNEES },
    { at: 0.27, ...LAP, x: UNDER },
    { at: 0.36, p: 1, c: 0.8, ...LAP, x: UNDER },
    { at: 0.44, ...LAP },
    { at: 0.5, p: 2, c: 1, ...LAP },
    { at: 0.61, ...HIP_POP },
    { at: 0.68, ...CHEST },
    { at: 0.78, p: 3, c: 0.7, ...CHEST },
    { at: 0.92, ...KNEES },
  ]),
  sandbag_over_shoulder: thrown(9),
  sandbag_over_shoulder_slow: thrown(11),
  sandbag_step_up: {
    loop: 5.6,
    keys: [
      {
        at: 0,
        p: 0,
        c: 0.6,
        ...SQUARE,
        hips: [0, 0.865, -0.2],
        ...SHOULDER,
        legL: step(-0.2),
        legR: step(-0.2),
      },
      { at: 0.06, legL: step(-0.2) },
      { at: 0.13, legL: step(0.03, BOX + 0.1), hips: [0, 0.86, -0.16] },
      { at: 0.2, p: 1, c: 0.9, legL: step(0.22, BOX), hips: [0, 0.88, -0.05], lean: 14 },
      { at: 0.27, c: 1, legR: step(-0.2, 0, 34), hips: [0, 0.97, 0.06], lean: 16 },
      { at: 0.38, legR: step(0.02, BOX + 0.1), hips: [0, 1.17, 0.17], lean: 6 },
      { at: 0.46, p: 2, c: 0.7, legR: step(0.22, BOX), hips: [0, 1.225, 0.21], lean: 0 },
      { at: 0.6, p: 3, legR: step(0.22, BOX), hips: [0, 1.225, 0.21] },
      { at: 0.69, c: 0.9, legR: step(-0.02, BOX + 0.08), hips: [0, 1.14, 0.15], lean: 10 },
      { at: 0.8, legR: step(-0.2, 0, 26), hips: [0, 0.96, 0.02], lean: 14 },
      { at: 0.86, c: 0.7, legL: step(0.22, BOX), legR: step(-0.2), hips: [0, 0.88, -0.1], lean: 8 },
      { at: 0.92, legL: step(-0.05, BOX + 0.1), hips: [0, 0.862, -0.19], lean: 2 },
    ],
    hands: bagHands,
    gear: (f) => {
      const { root } = f.eq.use('plyoBox');
      root.position.set(0, 0, 0.27);
      root.scale.set(1, BOX / 0.51, 0.85);
      sandbag(f);
    },
  },
  sandbag_rotational_lunge: bagMove(
    6.4,
    bothShoulders([
      {
        at: 0,
        p: 0,
        c: 0.7,
        ...TALL,
        hips: [-0.05, 0.73, -0.14],
        lean: 34,
        twist: -38,
        hipTwist: -18,
        chin: -12,
        ...BESIDE,
        ...poles(LONG),
      },
      { at: 0.1, ...BESIDE },
      {
        at: 0.26,
        p: 1,
        c: 1,
        ...HEAVE,
        hips: [0, 0.88, 0],
        lean: 0,
        tilt: 0,
        twist: 0,
        hipTwist: 0,
        legL: on(0.17, 0.12, { y: 0.07 }),
        legR: on(WIDE, 0, { turn: 14, heel: 14 }),
      },
      { at: 0.42, p: 2, c: 0.9, ...SQUARE, hips: [0, 0.6, 0.04], twist: 12, ...SHOULDER, ...LUNGE },
      { at: 0.6, p: 3, hips: [0, 0.6, 0.04], ...LUNGE },
      {
        at: 0.76,
        ...HEAVE,
        hips: [0, 0.86, 0],
        lean: 4,
        tilt: 0,
        twist: 0,
        legL: on(0.2, 0.16, { y: 0.06 }),
        legR: on(WIDE, -0.05, { turn: 14, heel: 12 }),
      },
      {
        at: 0.9,
        ...TALL,
        hips: [0, 0.82, -0.08],
        lean: 20,
        held: held([0.04, -0.38, 0.27]),
        x: UNDER,
        ...poles(LONG),
      },
    ]),
  ),
  stone_lap_to_chest: {
    loop: 6.6,
    keys: [
      { at: 0, p: 0, c: 0.7, ...STONE_CHEST },
      { at: 0.05, ...STONE_CHEST },
      { at: 0.2, ...STONE_LAP },
      { at: 0.31, ...STONE_FLOOR },
      { at: 0.36, ...STONE_FLOOR },
      { at: 0.44, ...KNEES, held: heldAt([0, 0.56, 0.35]), x: BALL },
      { at: 0.52, p: 1, c: 0.8, ...STONE_LAP },
      { at: 0.62, p: 2, c: 1, ...STONE_LAP },
      { at: 0.74, ...HIP_POP, held: held([0, -0.16, 0.285]), x: BALL_WRAP },
      { at: 0.82, p: 3, ...STONE_CHEST, held: held([0, -0.06, 0.28]) },
    ],
    hands: sandbagHands,
    gear: stone,
  },
} satisfies Record<string, Move>;
