import {
  aim,
  arc,
  at,
  bent,
  body,
  on,
  type FootKey,
  type HandKey,
  type HandOptions,
  type Key,
  type V3,
} from '@/reboot/workout/studio3d/animations/builders2/kb/reel';

/** Positions that many kettlebell, club and barbell moves pass through. */

/** Trunk settings of an upright, square body. */
export const SQUARE: Partial<Key> = {
  lean: 0,
  tilt: 0,
  yaw: 0,
  roll: 0,
  round: 0,
  bend: 0,
  twist: 0,
  hipTwist: 0,
  chin: 0,
  gaze: 'chest',
};

export const feet = (x: number, z = 0, turn = 12): Partial<Key> => ({
  legL: on(x, z, { turn }),
  legR: on(x, z, { turn }),
});

/** Tall stance; the feet stay where they are through every pose below. */
export const stand = (stance = 0.17): Partial<Key> => ({
  ...SQUARE,
  hips: [0, 0.89 - 0.09 * stance, 0],
  ...feet(stance),
});

/** Hips back over still feet. `deep` 1 brings the chest to about level. */
export const hinge = (deep = 0.8): Partial<Key> => ({
  hips: [0, 0.875 - 0.13 * deep, -0.25 * deep],
  lean: 78 * deep,
  chin: -22 * deep,
});
export const squat = (depth = 1, lean = 20): Partial<Key> => ({
  hips: [0, 0.875 - 0.42 * depth, -0.2 * depth],
  lean: lean * depth,
});
/** Small bend of the knees under an upright trunk, before a push. */
export const dip = (depth = 0.09): Partial<Key> => ({ hips: [0, 0.875 - depth, -0.02], lean: 2 });
/** Whole body reaching up onto the balls of the feet. */
export const extended = (stance = 0.17, z = 0): Partial<Key> => ({
  hips: [0, 0.935, z + 0.02],
  lean: -3,
  chin: 0,
  legL: on(stance, z, { heel: 28 }),
  legR: on(stance, z, { heel: 28 }),
});

/** Shrugged and pulled high beside the ribs, on the way to the rack or overhead. */
export const HIGH: HandKey = aim([0.55, -0.62, -0.45], [-0.5, 0.3, 0.85], {
  bell: 0.25,
  thumb: [-1, 0, -0.1],
});
/** Bell on the back of the forearm, elbow on the ribs, fist under the chin. */
export const rack = (o: HandOptions = {}): HandKey =>
  aim([0.1, -0.93, 0.33], [-0.3, 0.92, 0.28], {
    bell: 1,
    thumb: [0.3, 0, -0.95],
    ...o,
  });
/** Locked arm over the shoulder, whatever the trunk does. */
export const overhead = (o: HandOptions = {}): HandKey =>
  arc(181, 0.522, 0.02, { shrug: 0.03, bell: 1, thumb: [-1, 0, -0.1], pole: [0.7, 0, -0.7], ...o });
export const HANG: HandKey = arc(4, 0.52, 0.06, { thumb: [-0.7, 0, 0.7] });
/** Free arm: out of the way beside the body. */
export const FREE: HandKey = aim([0.42, -0.9, -0.05], [0.3, -0.9, 0.3], { thumb: [-0.3, 0, 1] });
/** Free arm swinging back as the other hand swings the bell back. */
export const FREE_BACK: HandKey = arc(-55, 0.49, 0.2, { thumb: [-0.5, 0, 0.8] });
export const ON_HIP: HandKey = aim([0.75, -0.6, -0.28], [-0.62, -0.62, 0.42], {
  thumb: [0, 0.5, -0.8],
});
/** Fist closed in front of the chest for balance. */
export const GUARD: HandKey = aim([0.35, -0.85, 0.35], [-0.45, 0.35, 0.8]);

/** One-handed backswing between the thighs, and the top of the swing. */
export const HIKE: HandKey = arc(-40, 0.515, -0.17, { thumb: [-1, 0, -0.35] });
export const FLOAT: HandKey = arc(88, 0.515, -0.1, { thumb: [-1, 0, 0] });

/** Top of the floor mat. */
export const FLOOR = 0.03;

/** Sole flat on the mat with the knee up, for bodies lying on their backs. */
export const footUp = (x = 0.17, z = 0.44): FootKey =>
  on(x, z, { y: 0.02, turn: 6, knee: [0.1, 1, 0.35] });
/** Straight leg along the floor, heel down. */
export const legDown = (x: number, z: number, y = 0.1): FootKey =>
  on(x, z, { heel: -58, y, turn: 8, knee: [0.1, 1, 0.2] });
/** Knee under the hip, toes tucked. Hips stand at 0.52. */
export const kneeDown = (x = 0.12, z = 0): FootKey =>
  on(x, z - 0.5, { heel: 62, y: 0.02, turn: 0, knee: [0.1, -0.7, 0.72] });
/** Knees and tops of the feet on the mat. Hips stand at 0.5. */
export const KNEEL: FootKey = bent(0, 88, { out: 4, shin: 2, flex: 8 });

/** Free palm on the floor. */
export const palmAt = (x: number, z: number, fingers: V3 = [0.6, 0, 0.5]): HandKey =>
  at(x, FLOOR + 0.015, z, { flat: fingers, pole: [0.5, -0.5, -0.7] });

/** Leaves the feet and hands where they are in the figure but moves the figure in the room. */
export function moved(keys: Key[], dx: number, dz: number): Key[] {
  const hand = (h?: HandKey) =>
    h?.mode === 'at' ? { ...h, v: [h.v[0] + dx, h.v[1], h.v[2] + dz] } : h;
  const foot = (f?: FootKey, side = 1) =>
    f?.mode === 'on' ? { ...f, v: [f.v[0] + dx * side, f.v[1], f.v[2] + dz, ...f.v.slice(3)] } : f;
  return keys.map((key) => {
    const out: Key = { ...key };
    if (key.hips) out.hips = [key.hips[0] + dx, key.hips[1], key.hips[2] + dz];
    if (key.L) out.L = hand(key.L);
    if (key.R) out.R = hand(key.R);
    if (key.held) out.held = hand(key.held);
    if (key.legL) out.legL = foot(key.legL, 1);
    if (key.legR) out.legR = foot(key.legR, -1);
    return out;
  });
}

export { aim, arc, at, bent, body, on };
