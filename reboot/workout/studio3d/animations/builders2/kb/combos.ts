import * as THREE from 'three';
import { vec } from '@/reboot/workout/studio3d/animations/builders/core/kit';
import { placeBlocks } from '@/reboot/workout/studio3d/animations/builders/lower/shared';
import {
  barbell,
  dumbbells,
  sharedBell,
} from '@/reboot/workout/studio3d/animations/builders2/kb/gear';
import { arc, at, body, on, SQUARE } from '@/reboot/workout/studio3d/animations/builders2/kb/poses';
import type {
  Frame,
  HandKey,
  HandOptions,
  Key,
  Move,
} from '@/reboot/workout/studio3d/animations/builders2/kb/reel';

/** Slow rounded lifts on a block, and a dumbbell complex that goes from the floor to overhead. */

const both = (h: HandKey): Partial<Key> => ({ L: h, R: h });

// ---------------------------------------------------------------------------
// Jefferson curls: chin, upper back, lower back, hips, then the same way up from the hips
// ---------------------------------------------------------------------------

type Curl = {
  /** Height of the block under the feet, 0 for the floor. */
  block: number;
  /** Distance of each hand from the middle. */
  x: number;
  hands?: HandOptions;
  gear: (f: Frame) => void;
};

function jefferson({ block, x, hands: o, gear }: Curl): Move {
  const out = x - 0.196;
  const hang = (deg: number) => both(arc(deg, 0.518, out, o));
  const feet = { legL: on(0.1, 0, { y: block, turn: 4 }), legR: on(0.1, 0, { y: block, turn: 4 }) };
  const hips = (y: number, z: number) => [0, y + block, z] as const;
  return {
    loop: 9,
    keys: [
      { at: 0, p: 3, c: 0.3, ...SQUARE, ...feet, hips: hips(0.885, 0), ...hang(17) },
      { at: 0.06, p: 0, chin: 0, lean: 0, round: 0, ...hang(17) },
      { at: 0.16, c: 0.45, chin: 34, lean: 9, round: 26, hips: hips(0.885, -0.01), ...hang(15) },
      { at: 0.28, c: 0.65, chin: 30, lean: 44, round: 72, hips: hips(0.882, -0.06), ...hang(8) },
      {
        at: 0.44,
        p: 1,
        c: 0.85,
        chin: 22,
        lean: 112,
        round: 84,
        hips: hips(0.87, -0.13),
        ...hang(3),
      },
      { at: 0.54, chin: 22, lean: 112, round: 84, hips: hips(0.87, -0.13), ...hang(3) },
      { at: 0.7, p: 2, c: 1, chin: 26, lean: 50, round: 80, hips: hips(0.882, -0.06), ...hang(8) },
      { at: 0.84, c: 0.7, chin: 30, lean: 10, round: 28, hips: hips(0.885, -0.01), ...hang(15) },
      { at: 0.95, p: 3, c: 0.3, chin: 0, lean: 0, round: 0, hips: hips(0.885, 0), ...hang(17) },
    ],
    gear: (f) => {
      if (block) placeBlocks(f.eq, [{ x: 0, z: -0.02, top: block, width: 0.5, depth: 0.34 }]);
      gear(f);
    },
  };
}

/** One dumbbell lying level, a palm under each end. */
function dumbbellByEnds({ eq, pose }: Frame) {
  eq.dumbbellL.visible = true;
  eq.dumbbellL.position.copy(pose.handL).lerp(pose.handR, 0.5);
  eq.dumbbellL.quaternion.setFromUnitVectors(
    vec(1, 0, 0),
    pose.handL.clone().sub(pose.handR).normalize(),
  );
  for (const side of ['L', 'R'] as const) {
    const s = side === 'L' ? 1 : -1;
    pose[`handPosture${side}`] = 'flat';
    pose[`handPalmNormal${side}`] = vec(s, 0, 0);
    pose[`handForward${side}`] = vec(0, -1, 0.2).normalize();
  }
}

// ---------------------------------------------------------------------------
// Man maker
// ---------------------------------------------------------------------------

const BELL_X = 0.21;
const BELL_Z = 0.36;
const BELL_Y = 0.105;
/** On a dumbbell that stands on the mat, handle pointing the way the body does. */
const DOWN = at(BELL_X, BELL_Y, BELL_Z, { thumb: [0, 0.9, 0.45], pole: [0.45, -0.75, -0.5] });
const PLANT_R = at(-BELL_X, BELL_Y, BELL_Z, { thumb: [0, 0.9, 0.45], pole: [0.45, -0.75, -0.5] });
const FLOOR_HANDS: Partial<Key> = { L: DOWN, R: PLANT_R };
const PULLED: HandOptions = { thumb: [0, 1, 0.1], pole: [0.25, -0.35, -0.9], protract: -0.03 };
const ROW_L = at(0.27, 0.47, 0.06, PULLED);
const ROW_R = at(-0.27, 0.47, 0.06, PULLED);

const toes = (x: number, heel: number) => on(x, -0.98, { heel, turn: 0, knee: [0.05, -0.9, 0.42] });
const PLANK: Partial<Key> = {
  ...SQUARE,
  hips: [0, 0.46, -0.08],
  lean: 69,
  gaze: [0, -0.8, 0.6],
  legL: toes(0.24, 68),
  legR: toes(0.24, 68),
};
const BOTTOM: Partial<Key> = {
  hips: [0, 0.27, -0.03],
  lean: 82,
  legL: toes(0.24, 80),
  legR: toes(0.24, 80),
};
const FEET_IN: Partial<Key> = {
  legL: on(0.31, 0.2, { turn: 16 }),
  legR: on(0.31, 0.2, { turn: 16 }),
};
const CROUCH: Partial<Key> = {
  ...SQUARE,
  ...FEET_IN,
  hips: [0, 0.44, -0.16],
  lean: 66,
  chin: -24,
};
const HANG_AT = body(0.02, -0.32, 0.34, { thumb: [0, 0, 1], pole: [0.15, -0.35, -0.92] });
const HIP_AT = body(0.08, -0.36, 0.24, { thumb: [0, 0.1, 1], pole: [0.4, -0.88, -0.05] });
const RACKED = body(-0.04, -0.02, 0.17, {
  bell: 0,
  thumb: [0, 0.15, -1],
  pole: [0.35, -0.92, 0.15],
});
const BY_EAR = body(0.08, 0.25, 0.13, {
  bell: 0,
  thumb: [0, 0.1, -1],
  pole: [0.7, -0.35, 0.1],
});
const PRESSED = body(0.02, 0.52, 0, {
  bell: 0,
  thumb: [0, 0, -1],
  pole: [0.7, 0, -0.7],
  shrug: 0.03,
});

const manMaker: Move = {
  loop: 11,
  keys: [
    { at: 0, p: 0, c: 0.6, ...PLANK, ...FLOOR_HANDS },
    { at: 0.03, ...PLANK },
    { at: 0.085, c: 0.9, ...BOTTOM },
    { at: 0.14, c: 0.7, ...PLANK },
    { at: 0.165, p: 1, ...PLANK, ...FLOOR_HANDS },
    { at: 0.215, c: 0.9, ...PLANK, L: ROW_L },
    { at: 0.235, ...PLANK, L: ROW_L },
    { at: 0.285, c: 0.6, ...PLANK, L: DOWN },
    { at: 0.305, ...PLANK, R: PLANT_R },
    { at: 0.355, c: 0.9, ...PLANK, R: ROW_R },
    { at: 0.375, ...PLANK, R: ROW_R },
    { at: 0.425, c: 0.6, ...PLANK, R: PLANT_R },
    // Both feet jump to the outside of the dumbbells.
    { at: 0.43, p: 2, ...PLANK },
    {
      at: 0.465,
      ...SQUARE,
      hips: [0, 0.51, -0.14],
      lean: 72,
      legL: on(0.29, -0.36, { y: 0.09, heel: 40, turn: 8 }),
      legR: on(0.29, -0.36, { y: 0.09, heel: 40, turn: 8 }),
    },
    { at: 0.495, c: 0.7, ...CROUCH, ...FLOOR_HANDS },
    { at: 0.515, ...CROUCH, ...FLOOR_HANDS },
    { at: 0.56, c: 1, ...FEET_IN, hips: [0, 0.76, 0.05], lean: 24, chin: -6, ...both(HIP_AT) },
    { at: 0.595, hips: [0, 0.8, 0.12], lean: 6, ...both(RACKED) },
    { at: 0.655, c: 0.9, hips: [0, 0.46, -0.04], lean: 16, chin: 0, ...both(RACKED) },
    { at: 0.67, hips: [0, 0.46, -0.04], lean: 16, ...both(RACKED) },
    { at: 0.725, p: 3, c: 1, hips: [0, 0.82, 0.14], lean: 2, ...both(RACKED) },
    { at: 0.755, hips: [0, 0.825, 0.15], lean: 1, ...both(BY_EAR) },
    { at: 0.785, c: 0.9, hips: [0, 0.83, 0.16], lean: 0, ...both(PRESSED) },
    { at: 0.8, ...both(PRESSED) },
    { at: 0.83, ...both(BY_EAR) },
    { at: 0.86, c: 0.5, hips: [0, 0.81, 0.15], ...both(RACKED) },
    { at: 0.895, hips: [0, 0.74, 0.04], lean: 28, ...both(HANG_AT) },
    { at: 0.94, ...CROUCH, ...FLOOR_HANDS },
    { at: 0.95, ...CROUCH, ...FLOOR_HANDS },
    {
      at: 0.97,
      ...SQUARE,
      hips: [0, 0.54, -0.12],
      lean: 74,
      legL: on(0.27, -0.42, { y: 0.09, heel: 40, turn: 8 }),
      legR: on(0.27, -0.42, { y: 0.09, heel: 40, turn: 8 }),
    },
  ],
  gear: dumbbells,
};

export const COMBO_MOVES = {
  jefferson_curl_barbell: jefferson({ block: 0.3, x: 0.25, gear: barbell }),
  jefferson_curl_dumbbell: jefferson({ block: 0, x: 0.16, gear: dumbbellByEnds }),
  jefferson_curl_kettlebell: jefferson({
    block: 0.2,
    x: 0.045,
    gear: (f) => sharedBell(f, new THREE.Vector3(0, 1, 0)),
  }),
  man_maker: manMaker,
} satisfies Record<string, Move>;
