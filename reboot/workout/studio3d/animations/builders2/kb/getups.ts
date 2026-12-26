import * as THREE from 'three';
import { SIDES, sign, vec } from '@/reboot/workout/studio3d/animations/builders/core/kit';
import { positionSegmentBetween } from '@/reboot/workout/studio3d/poseHelpers';
import {
  type V3,
  bothSides,
  labelled as labels,
  held,
  type FootKey,
  type Frame,
  type HandKey,
  type HandOptions,
  type Key,
  type Move,
} from '@/reboot/workout/studio3d/animations/builders2/kb/reel';
import {
  bell,
  bellOnFloor,
  bells,
  dowel,
  dumbbell,
  hornBell,
  medicineBall,
  sandbag,
  upsideDownBell,
} from '@/reboot/workout/studio3d/animations/builders2/kb/gear';
import {
  FREE,
  GUARD,
  ON_HIP,
  SQUARE,
  aim,
  arc,
  at,
  bent,
  body,
  footUp,
  kneeDown,
  legDown,
  moved,
  on,
  overhead,
  palmAt,
  rack,
  stand,
} from '@/reboot/workout/studio3d/animations/builders2/kb/poses';

/** Get-ups, windmills, arm bars, bent presses, bottoms-up holds, halos and figure eights. */

const onMat =
  (gear: (f: Frame) => void) =>
  (f: Frame): void => {
    f.eq.floorMat.visible = true;
    gear(f);
  };
const right = (f: Frame) => bell(f, 'R');
const rightInverted = (f: Frame) => upsideDownBell(f, 'R');
const rightDumbbell = (f: Frame) => dumbbell(f, 'R');

const TOP = overhead();
const RACK = rack();
/** Arm locked at the ceiling with a bell balanced on it or a dumbbell in it. */
const PLUMB = overhead({ bell: 0 });

// ---------------------------------------------------------------------------
// Get-up: the right arm carries, the left hand posts
// ---------------------------------------------------------------------------

const POST = palmAt(0.5, -0.14, [0.8, 0, -0.35]);
const STRAIGHT_LEG: FootKey = legDown(0.3, 0.92);
const PLANTED: FootKey = footUp(0.17, 0.44);

const LYING: Partial<Key> = {
  ...SQUARE,
  hips: [0, 0.145, 0.08],
  lean: -90,
  chin: 8,
  gaze: 'R',
  R: TOP,
  L: at(0.56, 0.055, -0.12, { flat: [0.8, 0, 0.4], pole: [0.25, -0.8, -0.25] }),
  legR: PLANTED,
  legL: STRAIGHT_LEG,
};
const ON_ELBOW: Partial<Key> = {
  hips: [0, 0.145, 0.08],
  lean: -42,
  tilt: 12,
  roll: 24,
  chin: 6,
  L: at(0.54, 0.06, -0.08, { pole: [0.1, -0.9, -0.5], flat: [0.8, 0, 0.3] }),
};
const TALL_SIT: Partial<Key> = {
  hips: [0, 0.145, 0.08],
  lean: -26,
  tilt: 20,
  roll: 16,
  L: POST,
  legL: STRAIGHT_LEG,
};
const BRIDGE: Partial<Key> = {
  hips: [0.03, 0.43, 0.1],
  lean: -62,
  tilt: 16,
  roll: 28,
  L: POST,
  legL: legDown(0.24, 0.84),
};
const SWEPT: Partial<Key> = {
  hips: [0, 0.575, 0],
  lean: -8,
  tilt: 64,
  roll: 6,
  hipTwist: 0,
  L: POST,
  legL: kneeDown(0.14, 0),
};
const HALF_KNEEL: Partial<Key> = {
  ...SQUARE,
  gaze: 'chest',
  hips: [0, 0.525, 0.02],
  L: GUARD,
  legR: PLANTED,
  legL: kneeDown(0.13, 0),
};
const STOOD: Partial<Key> = {
  ...SQUARE,
  hips: [0, 0.872, 0.43],
  L: FREE,
  legR: PLANTED,
  legL: on(0.17, 0.44, { y: 0.02, turn: 6 }),
};
const STEPPING: Partial<Key> = {
  hips: [0, 0.74, 0.28],
  lean: 8,
  L: GUARD,
  legL: on(0.15, 0.1, { y: 0.1, turn: 2, heel: 20, knee: [0.1, 0, 1] }),
};
const THREADING: Partial<Key> = {
  hips: [0.02, 0.53, 0.05],
  lean: -40,
  tilt: 42,
  roll: 18,
  legL: on(0.3, 0.12, { y: 0.12, heel: 40, turn: 40, knee: [0.7, 0.2, 0.7] }),
};

/** Up through the poses and back down the same way. */
function thereAndBack(poses: [when: number, pose: Partial<Key>][], back: number): Key[] {
  const last = poses.length - 1;
  const top = poses[last][0];
  const down = poses
    .slice(0, last)
    .filter(([when]) => when > 0)
    .reverse()
    .map(([when, pose]): Key => ({ at: back + (1 - back) * (1 - when / top), ...pose }));
  return [
    ...poses.map(([when, pose]): Key => ({ at: when, ...pose })),
    { at: back, ...poses[last][1] },
    ...down,
  ];
}

/** Sets the label for every key after a moment. */
const labelled = (keys: Key[], starts: [number, number, number]): Key[] =>
  keys.map((key) => ({
    ...key,
    p: key.at >= starts[2] ? 3 : key.at >= starts[1] ? 2 : key.at >= starts[0] ? 1 : 0,
  }));

const carried = (keys: Key[], arm: HandKey) =>
  keys.map((key) => (key.R ? { ...key, R: arm } : key));

const FULL_GET_UP = moved(
  labelled(
    thereAndBack(
      [
        [0, LYING],
        [0.04, LYING],
        [0.11, ON_ELBOW],
        [0.17, TALL_SIT],
        [0.24, BRIDGE],
        [0.29, THREADING],
        [0.34, SWEPT],
        [0.4, HALF_KNEEL],
        [0.46, STEPPING],
        [0.52, STOOD],
      ],
      0.56,
    ),
    [0.18, 0.38, 0.58],
  ),
  0,
  -0.2,
);

// ---------------------------------------------------------------------------
// Windmill: bell in the right hand, feet turned to the left
// ---------------------------------------------------------------------------

const ANGLED: Partial<Key> = {
  legR: on(0.24, -0.04, { turn: -34, knee: [-0.3, 0.1, 1] }),
  legL: on(0.24, 0.1, { turn: 46, knee: [0.6, 0.1, 1] }),
};
const SLIDING: HandKey = arc(24, 0.46, 0.1, { thumb: [0, 0, 1] });
const MILL_TOP: Partial<Key> = {
  ...SQUARE,
  hips: [0, 0.86, 0.02],
  ...ANGLED,
  gaze: 'R',
  L: SLIDING,
};
/** Hip pushed out under the bell, chest open to the front, both arms in one plumb line. */
const MILL_LOW: Partial<Key> = {
  hips: [-0.15, 0.79, -0.08],
  tilt: 72,
  lean: 10,
  roll: -6,
  gaze: 'R',
  L: at(0.42, 0.24, 0.2, { thumb: [0, 0, 1] }),
};
const windmill = (loop: number, R: HandKey, more: Partial<Key> = {}, low: Partial<Key> = {}) => ({
  loop,
  keys: [
    { at: 0, p: 0, c: 0.4, ...MILL_TOP, R, ...more },
    { at: 0.06, ...MILL_TOP, R, ...more },
    { at: 0.24, hips: [-0.12, 0.835, -0.05], tilt: 34, lean: 6 },
    { at: 0.46, p: 2, c: 0.9, ...MILL_LOW, ...low },
    { at: 0.56, p: 3, ...MILL_LOW, ...low },
    { at: 0.76, hips: [-0.12, 0.835, -0.05], tilt: 34, lean: 6 },
    { at: 0.92, ...MILL_TOP, R, ...more },
  ] as Key[],
});

// ---------------------------------------------------------------------------
// Arm bar: bell in the right hand, rolling onto the left side
// ---------------------------------------------------------------------------

const PILLOW: HandKey = at(0.14, 0.08, -0.86, { flat: [0, 0, -1], pole: [-0.4, 0.3, 1] });
const ON_BACK: Partial<Key> = {
  ...SQUARE,
  hips: [-0.1, 0.145, 0.1],
  lean: -90,
  chin: 6,
  gaze: 'R',
  R: TOP,
  L: PILLOW,
  legR: on(0.27, 0.46, { y: 0.02, turn: 6, knee: [0.1, 1, 0.35] }),
  legL: bent(0, 0, { out: 6, flex: 50 }),
};
/** Knee lifted over the straight leg on the way across. */
const CROSSING: Partial<Key> = {
  hips: [-0.05, 0.215, 0.1],
  lean: -85,
  roll: 44,
  legL: bent(5, 2, { out: -3, flex: 50 }),
  legR: bent(74, 92, { out: 6, shin: 2, flex: 40 }),
};
const ROLLED: Partial<Key> = {
  hips: [0, 0.215, 0.1],
  lean: -83,
  roll: 88,
  gaze: 'R',
  legR: bent(76, 86, { out: -14, shin: -22, flex: 40 }),
  legL: bent(-4, 4, { out: -8, flex: 40 }),
};
/** Hips opened flat again over straight legs, chest turned toward the floor. */
const BARRED: Partial<Key> = {
  ...ROLLED,
  roll: 98,
  legR: bent(-6, 4, { out: -4, flex: 30 }),
  legL: bent(-2, 2, { out: -8, flex: 30 }),
};
/** Elbow drawn down to the ribs with the forearm still plumb. */
const BAR_ROW: HandKey = body(0.31, -0.17, 0.05, {
  bell: 1,
  thumb: [0, 0, 1],
  pole: [-0.4, -1, -0.2],
});
const BAR_TOP: HandKey = body(0.522, 0, 0, {
  bell: 1,
  thumb: [0, 0, 1],
  shrug: 0,
  pole: [0, -0.8, -0.6],
});

const oneArmHold = (arm: HandKey, extra: Partial<Key> = {}): Key[] => [
  { at: 0, p: 0, c: 0.7, ...stand(0.16), R: arm, L: FREE, ...extra },
  { at: 0.25, p: 1, bend: -0.6 },
  { at: 0.5, p: 2, c: 0.85, bend: 0.6 },
  { at: 0.75, p: 3, bend: 0.2 },
];

// ---------------------------------------------------------------------------
// Bent press: bell in the right hand
// ---------------------------------------------------------------------------

/** The forearm stays plumb under the bell while the trunk drops away from it. */
const wedge = (upper: V3, thumb: V3, o: HandOptions): HandKey =>
  aim(upper, [0, 1, 0], { bell: 1, thumb, ...o });
const STILL = (o: HandOptions = {}): HandKey => wedge([0.45, -0.88, 0.15], [-0.3, 0, -0.95], o);
const pressFeet: Partial<Key> = {
  legR: on(0.2, 0, { turn: -14, knee: [0.05, 0.1, 1] }),
  legL: on(0.2, 0.1, { turn: 40, knee: [0.95, 0.1, 0.8] }),
};
const UNDER: Partial<Key> = {
  hips: [-0.1, 0.72, -0.16],
  tilt: 46,
  lean: 40,
  roll: -26,
  gaze: 'R',
};
/** Upper arm along a room direction and the forearm straight up, seen from a tilted chest. */
function forearmPlumb(tilt: number, lean: number, roll: number, upper: V3, o: HandOptions) {
  const turn = new THREE.Quaternion()
    .setFromAxisAngle(vec(0, 0, 1), -THREE.MathUtils.degToRad(tilt))
    .multiply(new THREE.Quaternion().setFromAxisAngle(vec(1, 0, 0), THREE.MathUtils.degToRad(lean)))
    .multiply(new THREE.Quaternion().setFromAxisAngle(vec(0, 1, 0), THREE.MathUtils.degToRad(roll)))
    .invert();
  const local = (v: V3): V3 => {
    const d = vec(v[0], v[1], v[2]).applyQuaternion(turn);
    return [-d.x, d.y, d.z];
  };
  return aim(local(upper), local([0, 1, 0]), { bell: 1, thumb: [-0.7, 0, -0.7], ...o });
}
const bentPress = (o: HandOptions = {}): Key[] => [
  {
    at: 0,
    p: 0,
    c: 0.5,
    ...stand(0.2),
    ...pressFeet,
    gaze: 'R',
    R: STILL(o),
    L: arc(10, 0.48, 0.12),
  },
  { at: 0.08, ...SQUARE, gaze: 'R', p: 1 },
  {
    at: 0.27,
    hips: [-0.09, 0.8, -0.1],
    tilt: 28,
    lean: 22,
    roll: -14,
    R: forearmPlumb(28, 22, -14, [-0.75, -0.55, 0.05], o),
  },
  {
    at: 0.36,
    hips: [-0.1, 0.76, -0.14],
    tilt: 38,
    lean: 32,
    roll: -20,
    R: forearmPlumb(38, 32, -20, [-0.75, 0.3, 0.1], o),
  },
  { at: 0.44, p: 2, c: 1, ...UNDER, R: overhead(o), L: at(0.3, 0.52, 0.2) },
  { at: 0.52, p: 3, ...UNDER },
  { at: 0.7, c: 0.6, ...SQUARE, hips: [0, 0.872, 0], gaze: 'R', R: overhead(o), L: FREE },
  { at: 0.82, gaze: 'R', R: overhead(o) },
  { at: 0.9, R: wedge([0.8, -0.05, 0.4], [-0.6, 0, -0.75], o) },
];

// ---------------------------------------------------------------------------
// Halo
// ---------------------------------------------------------------------------

/** One round of the head, clockwise seen from above, starting in front of the face. */
const around = (from: number, to: number, side: 1 | -1): Key[] =>
  [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
    const angle = (i / 8) * Math.PI * 2;
    const spot = Math.sin(angle);
    const front = Math.cos(angle);
    return {
      at: from + ((to - from) * i) / 8,
      x: { xturn: side * spot, front },
    };
  });

/** Hands close together on a ring that rises to the crown at the sides and dips behind the neck. */
function haloHands(gapHalf: number, lift: number) {
  return (f: Frame) => {
    const { pose, x } = f;
    const [sideways, forward] = [x.xturn, x.front];
    const behind = Math.max(0, -forward);
    const side = Math.abs(sideways);
    const centre = pose.head
      .clone()
      .addScaledVector(f.out('L'), sideways * (0.05 + gapHalf))
      .addScaledVector(f.front, forward * 0.27 + side * 0.03)
      .addScaledVector(f.up, lift + side * 0.21 - (1 - side) * 0.05);
    const across = f
      .out('L')
      .addScaledVector(f.front, -sideways * (0.05 + gapHalf))
      .normalize();
    pose.handL.copy(centre).addScaledVector(across, gapHalf);
    pose.handR.copy(centre).addScaledVector(across, -gapHalf);
    for (const s of SIDES) {
      pose[`elbowPole${s}`].copy(f.chest(s, [0.9, -0.45 + behind * 1.6 + side * 0.3, 0.4]));
    }
  };
}

const HALO_HANDS: Partial<Key> = {
  L: body(-0.1, 0.1, 0.24, { shrug: 0.02 }),
  R: body(-0.1, 0.1, 0.24, { shrug: 0.02 }),
};
const halo = (loop: number, base: Partial<Key>, onFloor = false): Move => ({
  loop,
  keys: [
    { at: 0, p: 0, c: 0.6, ...base, ...HALO_HANDS, x: { xturn: 0, front: 1 } },
    ...labels(around(0, 0.46, 1), (i) => (i < 2 ? 0 : i < 4 ? 1 : 2)).slice(1),
    { at: 0.46, p: 3, x: { xturn: 0, front: 1 } },
    ...labels(around(0.5, 0.96, -1), (i) => (i < 2 ? 0 : i < 4 ? 1 : 2)),
    { at: 0.96, p: 3, x: { xturn: 0, front: 1 } },
  ],
  hands: haloHands(0.085, 0.03),
  gear: (f) => {
    if (onFloor) f.eq.floorMat.visible = true;
    hornBell(f, f.up.clone().negate());
  },
});

/** Holds still but for the breath. */
export const breathing = (pose: Partial<Key>, c = 0.8): Key[] => [
  { at: 0, p: 0, c, ...pose },
  { at: 0.25, p: 1, chin: (pose.chin ?? 0) - 1, round: (pose.round ?? 0) - 1.6 },
  { at: 0.5, p: 2, c: Math.min(1, c + 0.1), chin: pose.chin ?? 0, round: pose.round ?? 0 },
  { at: 0.75, p: 3, chin: (pose.chin ?? 0) - 1, round: (pose.round ?? 0) - 1.6 },
];

// ---------------------------------------------------------------------------
// Figure eight: the hand reaches round the outside of a knee and passes behind it
// ---------------------------------------------------------------------------

const LOW: Partial<Key> = { hips: [0, 0.62, -0.22], lean: 58, chin: -18, round: 4 };
const LOW_FEET: Partial<Key> = {
  legL: on(0.3, 0, { turn: 22, knee: [0.45, 0.1, 1] }),
  legR: on(0.3, 0, { turn: 22, knee: [0.45, 0.1, 1] }),
};
const WEAVING: Partial<Key> = { c: 0.7, ...stand(0.3), ...LOW, ...LOW_FEET };
/** Bell in the left hand goes round the left leg from outside to behind, then into the right. */
const weave = (start: number, end: number, base: Partial<Key> = {}): Key[] => {
  const t = (share: number) => start + (end - start) * share;
  return [
    {
      at: t(0),
      ...base,
      L: at(0.16, 0.5, 0.26, { thumb: [-1, 0, 0.2] }),
      R: at(-0.3, 0.52, 0.16),
      x: { xside: 1 },
    },
    { at: t(0.3), L: at(0.47, 0.46, 0.1, { thumb: [0, 0, 1] }), R: at(-0.16, 0.44, 0.2) },
    {
      at: t(0.62),
      L: at(0.42, 0.44, -0.14, { thumb: [0.3, 0, 1] }),
      R: at(-0.02, 0.38, 0.08),
    },
    {
      at: t(0.84),
      L: at(0.15, 0.36, -0.1, { thumb: [0.6, 0, 0.8] }),
      R: at(0.08, 0.36, -0.05, { thumb: [-0.6, 0, 0.8] }),
      x: { xside: 1 },
    },
    { at: t(0.86), x: { xside: -1 } },
  ];
};
function weaving(f: Frame) {
  if (f.x.horns > 0.5) hornBell(f, f.up);
  else bell(f, f.x.xside > 0 ? 'L' : 'R');
}
const CHEST: Partial<Key> = {
  L: body(-0.13, -0.14, 0.27, { pole: [0.5, -0.9, 0] }),
  R: body(-0.13, -0.14, 0.27, { pole: [0.5, -0.9, 0] }),
};

const PAST_EAR = body(0.1, 0.24, 0.14, {
  bell: 1,
  thumb: [-0.7, 0, -0.7],
  pole: [0.7, -0.35, 0.1],
});

export const GETUP_MOVES = {
  get_up_to_elbow: {
    loop: 5,
    keys: labelled(
      thereAndBack(
        [
          [0, LYING],
          [0.08, LYING],
          [0.38, ON_ELBOW],
        ],
        0.58,
      ),
      [0.08, 0.36, 0.58],
    ),
    gear: onMat(right),
  },
  get_up_to_hand: {
    loop: 6,
    keys: labelled(
      thereAndBack(
        [
          [0, LYING],
          [0.05, LYING],
          [0.24, ON_ELBOW],
          [0.28, ON_ELBOW],
          [0.46, TALL_SIT],
        ],
        0.62,
      ),
      [0.28, 0.44, 0.62],
    ),
    gear: onMat(right),
  },
  get_up_half_inverted: {
    loop: 7.5,
    keys: carried(
      labelled(
        thereAndBack(
          [
            [0, LYING],
            [0.1, LYING],
            [0.27, ON_ELBOW],
            [0.32, ON_ELBOW],
            [0.48, TALL_SIT],
          ],
          0.6,
        ),
        [0.05, 0.12, 0.6],
      ),
      PLUMB,
    ),
    gear: onMat(rightInverted),
  },
  dumbbell_get_up: {
    loop: 11,
    keys: carried(FULL_GET_UP, PLUMB),
    gear: onMat(rightDumbbell),
  },
  get_up_bridge: {
    loop: 5,
    keys: labelled(
      thereAndBack(
        [
          [0, { ...LYING, ...TALL_SIT }],
          [0.08, TALL_SIT],
          [0.34, BRIDGE],
        ],
        0.6,
      ),
      [0.08, 0.34, 0.6],
    ),
    gear: onMat(right),
  },
  get_up_sweep: {
    loop: 7,
    keys: labelled(
      thereAndBack(
        [
          [0, { ...LYING, ...BRIDGE }],
          [0.06, BRIDGE],
          [0.17, THREADING],
          [0.28, SWEPT],
          [0.32, SWEPT],
          [0.46, HALF_KNEEL],
        ],
        0.56,
      ),
      [0.08, 0.32, 0.56],
    ),
    gear: onMat(right),
  },
  half_get_up: {
    loop: 8,
    keys: labelled(
      thereAndBack(
        [
          [0, LYING],
          [0.04, LYING],
          [0.17, ON_ELBOW],
          [0.21, ON_ELBOW],
          [0.33, TALL_SIT],
          [0.37, TALL_SIT],
          [0.48, BRIDGE],
        ],
        0.6,
      ),
      [0.21, 0.37, 0.6],
    ),
    gear: onMat(right),
  },
  get_up_stand: {
    loop: 5,
    keys: moved(
      [
        { at: 0, p: 0, c: 0.4, R: TOP, ...HALF_KNEEL },
        { at: 0.1, p: 1, ...HALF_KNEEL },
        { at: 0.18, p: 2, c: 1, ...HALF_KNEEL, lean: 6 },
        { at: 0.32, ...STEPPING },
        { at: 0.46, c: 0.5, ...STOOD },
        { at: 0.6, p: 3, ...STOOD },
        { at: 0.76, c: 0.8, ...STEPPING },
        { at: 0.94, ...HALF_KNEEL },
      ],
      0,
      -0.2,
    ),
    gear: onMat(right),
  },
  half_kneel_inverted_hold: {
    loop: 4.5,
    isHold: true,
    keys: moved(
      breathing({
        ...HALF_KNEEL,
        R: aim([0.12, -0.6, 0.79], [0, 1, 0.02], { thumb: [-0.8, 0, -0.5] }),
        L: ON_HIP,
      }),
      0,
      -0.2,
    ),
    gear: onMat(rightInverted),
  },
  tall_kneel_windmill: {
    loop: 5.5,
    keys: [
      {
        at: 0,
        p: 0,
        c: 0.4,
        ...SQUARE,
        hips: [0, 0.505, 0.1],
        gaze: 'R',
        R: TOP,
        L: arc(20, 0.48, 0.1),
        legL: { mode: 'on', v: kneelFoot(0.2) },
        legR: { mode: 'on', v: kneelFoot(0.2) },
      },
      { at: 0.08, p: 1, hips: [0, 0.505, 0.1], tilt: 0 },
      {
        at: 0.44,
        p: 2,
        c: 0.9,
        hips: [-0.13, 0.53, 0.0],
        tilt: 66,
        lean: 14,
        roll: -6,
        L: at(0.46, 0.09, 0.14, { flat: [0.4, 0, 0.9] }),
      },
      {
        at: 0.56,
        p: 3,
        hips: [-0.13, 0.53, 0.0],
        tilt: 66,
        L: at(0.46, 0.09, 0.14, { flat: [0.4, 0, 0.9] }),
      },
      { at: 0.9, ...SQUARE, gaze: 'R', hips: [0, 0.505, 0.1], L: arc(20, 0.48, 0.1) },
    ],
    gear: onMat(right),
  },

  // Windmills ----------------------------------------------------------------
  high_windmill: { ...windmill(5, TOP), gear: right },
  low_windmill: {
    ...windmill(
      5,
      overhead({ bell: 0, thumb: [-1, 0, 0] }),
      { L: arc(16, 0.52, 0.02, { thumb: [0, 0, 1] }) },
      {
        hips: [-0.15, 0.77, -0.08],
        tilt: 78,
        L: at(0.32, 0.215, 0.3, { thumb: [0, 0, 1] }),
      },
    ),
    gear: (f: Frame) => bell(f, 'L'),
  },
  double_windmill: {
    ...windmill(
      5.5,
      TOP,
      { L: arc(10, 0.52, 0.14, { thumb: [0, 0, 1] }) },
      { L: at(0.36, 0.3, 0.27, { thumb: [0, 0, 1] }) },
    ),
    gear: bells,
  },
  press_to_windmill: {
    loop: 7.5,
    keys: [
      { at: 0, p: 0, c: 0.5, ...MILL_TOP, R: RACK, L: SLIDING },
      { at: 0.05, R: RACK },
      { at: 0.2, c: 0.9, R: TOP },
      { at: 0.28, p: 1, ...MILL_TOP, R: TOP },
      { at: 0.32, p: 2, ...MILL_TOP },
      { at: 0.52, c: 0.9, ...MILL_LOW },
      { at: 0.58, ...MILL_LOW },
      { at: 0.76, p: 3, ...MILL_TOP },
      { at: 0.82, R: TOP },
      { at: 0.95, R: RACK },
    ],
    gear: right,
  },
  rack_windmill: { ...windmill(5, RACK), gear: right },
  inverted_windmill: { ...windmill(6, PLUMB), gear: rightInverted },
  dumbbell_windmill: { ...windmill(5, PLUMB), gear: rightDumbbell },

  // Arm bars -----------------------------------------------------------------
  arm_bar_press: {
    loop: 7.5,
    keys: [
      { at: 0, p: 0, c: 0.5, ...ON_BACK },
      { at: 0.05, ...ON_BACK },
      { at: 0.13, ...CROSSING },
      { at: 0.21, ...ROLLED },
      { at: 0.24, p: 1, ...ROLLED, R: TOP },
      { at: 0.32, R: BAR_TOP },
      { at: 0.46, p: 2, c: 0.8, R: BAR_ROW },
      { at: 0.54, p: 3, R: BAR_ROW },
      { at: 0.68, c: 1, R: BAR_TOP },
      { at: 0.76, R: TOP },
      { at: 0.78, ...ROLLED },
      { at: 0.87, ...CROSSING },
      { at: 0.95, ...ON_BACK },
    ],
    gear: onMat(right),
  },
  bent_knee_arm_bar: {
    loop: 7,
    keys: [
      { at: 0, p: 0, c: 0.5, ...ON_BACK },
      { at: 0.1, p: 1, ...ON_BACK },
      { at: 0.27, ...CROSSING },
      { at: 0.42, p: 2, c: 0.8, ...ROLLED },
      { at: 0.58, p: 3, ...ROLLED },
      { at: 0.76, ...CROSSING },
      { at: 0.92, ...ON_BACK },
    ],
    gear: onMat(right),
  },
  arm_bar_corkscrew: {
    loop: 6,
    keys: [
      { at: 0, p: 0, c: 0.6, ...ON_BACK, ...BARRED, R: { ...BAR_TOP } },
      { at: 0.08, p: 1 },
      { at: 0.32, p: 2, R: twisted([0.1, 1, 0.1]) },
      { at: 0.46, p: 3, R: twisted([0.1, 1, 0.1]) },
      { at: 0.74, R: twisted([0.1, -1, 0.3]) },
      { at: 0.84, R: twisted([0.1, -1, 0.3]) },
    ],
    gear: onMat(right),
  },
  supine_bell_hold: {
    loop: 4.5,
    isHold: true,
    keys: [
      {
        at: 0,
        p: 0,
        c: 0.5,
        ...ON_BACK,
        hips: [0, 0.145, 0.1],
        legR: footUp(0.16, 0.5),
        legL: footUp(0.16, 0.5),
        L: at(0.4, 0.055, 0.06, { flat: [0.2, 0, 1], pole: [0.5, 0, 0.8] }),
        R: arc(180, 0.52, 0.02, { bell: 1, thumb: [-1, 0, -0.1], pole: [0.7, 0, -0.7] }),
      },
      {
        at: 0.25,
        p: 1,
        R: arc(182, 0.52, 0.0, { bell: 1, thumb: [-1, 0, -0.1], pole: [0.7, 0, -0.7] }),
      },
      {
        at: 0.5,
        p: 2,
        R: arc(180, 0.52, -0.02, { bell: 1, thumb: [-1, 0, -0.1], pole: [0.7, 0, -0.7] }),
      },
      {
        at: 0.75,
        p: 3,
        R: arc(178, 0.52, 0.0, { bell: 1, thumb: [-1, 0, -0.1], pole: [0.7, 0, -0.7] }),
      },
    ],
    gear: onMat(right),
  },
  arm_bar_roll: {
    loop: 8,
    keys: [
      { at: 0, p: 0, c: 0.5, ...ON_BACK },
      { at: 0.08, p: 1, ...ON_BACK },
      { at: 0.17, ...CROSSING },
      { at: 0.27, c: 0.8, ...ROLLED },
      { at: 0.34, roll: 94, legR: bent(34, 48, { out: 0, shin: 4, flex: 40 }) },
      { at: 0.42, p: 2, ...BARRED },
      { at: 0.6, p: 3, ...BARRED },
      { at: 0.67, roll: 94, legR: bent(34, 48, { out: 0, shin: 4, flex: 40 }) },
      { at: 0.74, ...ROLLED },
      { at: 0.84, ...CROSSING },
      { at: 0.93, ...ON_BACK },
    ],
    gear: onMat(right),
  },
  bent_arm_bar: {
    loop: 6,
    keys: [
      { at: 0, p: 0, c: 0.6, ...ON_BACK, ...BARRED, R: BAR_TOP },
      { at: 0.12, p: 1, R: BAR_TOP },
      { at: 0.42, p: 2, c: 0.9, R: BAR_ROW },
      { at: 0.56, p: 3, R: BAR_ROW },
      { at: 0.84, c: 1, R: BAR_TOP },
    ],
    gear: onMat(right),
  },

  // Bent and side presses ----------------------------------------------------
  bent_press: {
    loop: 7,
    keys: [
      ...bentPress(),
      { at: 0.96, ...stand(0.2), ...pressFeet, gaze: 'R', R: STILL(), L: arc(10, 0.48, 0.12) },
    ],
    gear: right,
  },
  inverted_bent_press: {
    loop: 8,
    keys: [
      ...bentPress({ bell: 0 }),
      {
        at: 0.96,
        ...stand(0.2),
        ...pressFeet,
        gaze: 'R',
        R: STILL({ bell: 0 }),
        L: arc(10, 0.48, 0.12),
      },
    ],
    gear: rightInverted,
  },
  two_hands_anyhow: { loop: 9, keys: anyhow(true), gear: anyhowBells },
  two_hands_anyhow_to_rack: { loop: 9, keys: anyhow(false), gear: anyhowBells },
  side_press: {
    loop: 5.6,
    keys: [
      { at: 0, p: 0, c: 0.5, ...stand(0.2), R: RACK, L: arc(8, 0.48, 0.2) },
      { at: 0.1, p: 1, ...stand(0.2), R: RACK },
      { at: 0.26, hips: [-0.09, 0.868, 0], tilt: 16, bend: 10, R: RACK },
      { at: 0.32, p: 2, hips: [-0.1, 0.866, 0], tilt: 20, bend: 14, R: RACK },
      { at: 0.52, c: 1, hips: [-0.1, 0.866, 0], tilt: 22, bend: 18, R: overhead() },
      { at: 0.56, p: 3, tilt: 22, bend: 18, R: TOP },
      { at: 0.72, c: 0.6, ...stand(0.2), R: TOP },
      { at: 0.8, R: TOP },
      { at: 0.95, R: RACK },
    ],
    gear: right,
  },

  // Bottoms up ---------------------------------------------------------------
  inverted_march: {
    loop: 3.4,
    keys: [
      { at: 0, p: 0, c: 0.6, ...stand(0.12), R: PLUMB, L: FREE },
      { at: 0.08, p: 1, legL: on(0.12, 0.02, { y: 0.06, heel: 20 }), hips: [-0.03, 0.876, 0] },
      { at: 0.24, c: 0.9, hips: [-0.05, 0.878, 0], legL: bent(88, 92, { out: 2, flex: 80 }) },
      { at: 0.3, hips: [-0.05, 0.878, 0], legL: bent(88, 92, { out: 2, flex: 80 }) },
      { at: 0.44, p: 2, ...stand(0.12) },
      { at: 0.56, p: 3, ...stand(0.12), legR: on(0.12, 0.02, { y: 0.06, heel: 20 }) },
      { at: 0.72, c: 0.9, hips: [0.05, 0.878, 0], legR: bent(88, 92, { out: 2, flex: 80 }) },
      { at: 0.78, hips: [0.05, 0.878, 0], legR: bent(88, 92, { out: 2, flex: 80 }) },
      { at: 0.94, p: 0, ...stand(0.12) },
    ],
    gear: rightInverted,
  },
  inverted_lockout_hold: { loop: 4.5, isHold: true, keys: oneArmHold(PLUMB), gear: rightInverted },
  hanging_bell_hold: {
    loop: 3.6,
    isHold: true,
    keys: [0, 1, 2, 3, 4, 5, 6, 7].map((i): Key => {
      const sway = Math.sin(i * 2.36);
      return {
        at: i / 8,
        p: Math.floor(i / 2) as 0 | 1 | 2 | 3,
        c: 0.85,
        ...stand(0.2),
        L: arc(181, 0.535, 0.1, { shrug: 0.045, thumb: [-1, 0, 0], pole: [0.8, 0, -0.6] }),
        R: arc(181, 0.535, 0.1, { shrug: 0.045, thumb: [-1, 0, 0], pole: [0.8, 0, -0.6] }),
        x: { xsway: sway * 0.05, sway: Math.cos(i * 2.36) * 0.045 },
      };
    }),
    gear: hangingBells,
  },
  inverted_elbow_hold: {
    loop: 4.5,
    isHold: true,
    keys: oneArmHold(aim([0.15, -0.45, 0.88], [0, 1, 0], { thumb: [-0.8, 0, -0.5] })),
    gear: rightInverted,
  },

  // Halos --------------------------------------------------------------------
  halo: halo(6.4, stand(0.2)),
  split_stance_halo: halo(5.6, {
    ...stand(0.12),
    hips: [0, 0.8, 0],
    legL: on(0.1, 0.26, { turn: 4, knee: [0.08, 0.1, 1] }),
    legR: on(0.1, -0.3, { turn: 4, heel: 36, knee: [0.08, 0, 1] }),
  }),
  seated_halo: halo(
    5.6,
    {
      ...SQUARE,
      hips: [0, 0.135, -0.3],
      lean: 3,
      legL: on(0.44, 0.48, { heel: -70, y: 0.1, turn: 24, knee: [0.1, 1, 0.1] }),
      legR: on(0.44, 0.48, { heel: -70, y: 0.1, turn: 24, knee: [0.1, 1, 0.1] }),
    },
    true,
  ),
  medicine_ball_halo: {
    ...halo(6, stand(0.16)),
    hands: haloHands(0.15, 0.03),
    gear: medicineBall,
  },

  // Figure eights ------------------------------------------------------------
  figure_eight: {
    loop: 3.4,
    keys: bothSides(
      labels(weave(0, 0.98, WEAVING), (i) => (i < 3 ? 1 : 2)),
      'side',
    ),
    gear: weaving,
  },
  figure_eight_to_rack: {
    loop: 6.4,
    keys: bothSides(
      [
        ...labels(weave(0, 0.38, WEAVING), (i) => (i < 3 ? 0 : 1)),
        { at: 0.43, p: 2, ...LOW, R: at(-0.12, 0.5, 0.26, { thumb: [-1, 0, 0.2] }), L: FREE },
        { at: 0.57, c: 1, ...stand(0.3), ...LOW_FEET, R: arc(42, 0.44, -0.04), L: FREE },
        { at: 0.66, p: 3, ...stand(0.3), ...LOW_FEET, R: RACK, L: FREE },
        { at: 0.76, ...stand(0.3), ...LOW_FEET, R: RACK, L: FREE },
        {
          at: 0.86,
          p: 0,
          ...LOW,
          hips: [0, 0.76, -0.14],
          lean: 30,
          R: at(-0.14, 0.7, 0.26, { thumb: [-1, 0, 0.2] }),
          L: at(0.28, 0.72, 0.18),
        },
        {
          at: 0.93,
          ...LOW,
          R: at(-0.15, 0.54, 0.26, { thumb: [-1, 0, 0.2] }),
          L: at(0.29, 0.56, 0.17),
        },
      ],
      'rep',
    ),
    gear: weaving,
  },
  figure_eight_to_goblet: {
    loop: 6.4,
    keys: bothSides(
      [
        ...weave(0, 0.38, WEAVING).map((key) => ({ ...key, p: 0 as const })),
        { at: 0.43, p: 1, ...LOW, R: at(-0.12, 0.5, 0.26, { thumb: [-1, 0, 0.2] }), L: FREE },
        {
          at: 0.57,
          c: 1,
          ...stand(0.3),
          ...LOW_FEET,
          R: arc(50, 0.42, -0.1),
          L: body(-0.1, -0.2, 0.3),
        },
        { at: 0.63, R: CHEST.R, L: CHEST.L, x: { horns: 0 } },
        { at: 0.64, x: { horns: 1 } },
        { at: 0.69, p: 2, ...CHEST },
        { at: 0.74, p: 3, ...stand(0.3), ...LOW_FEET, ...CHEST, x: { horns: 1 } },
        { at: 0.75, x: { horns: 0 } },
        {
          at: 0.84,
          ...LOW,
          hips: [0, 0.76, -0.14],
          lean: 30,
          R: at(-0.14, 0.78, 0.26, { thumb: [-1, 0, 0.2] }),
          L: at(0.22, 0.78, 0.22),
        },
        {
          at: 0.92,
          ...LOW,
          R: at(-0.15, 0.56, 0.26, { thumb: [-1, 0, 0.2] }),
          L: at(0.28, 0.58, 0.18),
        },
      ],
      'rep',
    ),
    gear: weaving,
  },
  medicine_ball_figure_eight: {
    loop: 4.6,
    keys: [
      infinity(0, 0, 0, 0, 0),
      infinity(0.12, 1, 0.24, 0.12, 12),
      infinity(0.25, 1, 0.34, -0.06, 17),
      infinity(0.37, 1, 0.22, -0.28, 12),
      infinity(0.5, 2, 0, -0.08, 0),
      infinity(0.62, 3, -0.24, 0.12, -12),
      infinity(0.75, 3, -0.34, -0.06, -17),
      infinity(0.87, 3, -0.22, -0.28, -12),
    ],
    gear: medicineBall,
  },
  gorilla_row_sprint: {
    loop: 2.6,
    keys: bothSides(
      [
        {
          at: 0,
          p: 0,
          c: 0.6,
          ...stand(0.3),
          hips: [0, 0.68, -0.3],
          lean: 74,
          chin: -20,
          legL: on(0.33, 0, { turn: 24, knee: [0.8, 0.1, 1] }),
          legR: on(0.33, 0, { turn: 24, knee: [0.8, 0.1, 1] }),
          L: at(0.13, 0.21, 0.17, { thumb: [0, 0, 1] }),
          R: at(-0.13, 0.21, 0.17, { thumb: [0, 0, 1] }),
        },
        { at: 0.1, L: at(0.13, 0.21, 0.17, { thumb: [0, 0, 1] }) },
        { at: 0.3, L: body(-0.06, 0.02, 0.36, { thumb: [0, 0.6, 0.8] }) },
        {
          at: 0.45,
          p: 1,
          c: 1,
          twist: 10,
          L: body(0.0, -0.2, 0.1, { thumb: [0, 1, 0], pole: [0.5, 0, -1] }),
        },
        { at: 0.6, twist: 10, L: body(0.0, -0.2, 0.1, { thumb: [0, 1, 0], pole: [0.5, 0, -1] }) },
      ],
      'side',
    ),
    gear: bells,
  },

  // Sandbag get-up -----------------------------------------------------------
  sandbag_get_up: {
    loop: 10,
    keys: FULL_GET_UP.map((key) => ({
      ...key,
      gaze: 'chest' as const,
      R: body(0.05, 0.03, 0.17, { pole: [0.5, -0.9, 0.4] }),
      held: held([-0.2, 0.16, 0.0], [0.1, -0.25, 1], [0, 1, 0]),
    })),
    gear: onMat(shoulderBag),
  },
} satisfies Record<string, Move>;

function kneelFoot(x: number): number[] {
  return [x, 0.02, -0.4, 62, 0, 0.12, -0.7, 0.72];
}

function twisted(thumb: [number, number, number]): HandKey {
  return body(0.522, 0, 0, { bell: 1, thumb, shrug: 0, pole: [0, -0.8, -0.6] });
}

function infinity(when: number, p: 0 | 1 | 2 | 3, side: number, up: number, twist: number): Key {
  return {
    at: when,
    p,
    c: 0.7,
    ...stand(0.27),
    hips: [0, 0.74, -0.08],
    lean: 14,
    twist,
    L: body(-0.05 + side * 0.75 - 0.0, up, 0.42 - Math.abs(side) * 0.2, { pole: [0.6, -0.8, 0] }),
    R: body(-0.05 - side * 0.75, up, 0.42 - Math.abs(side) * 0.2, { pole: [0.6, -0.8, 0] }),
  };
}

/** Bent press with one bell, then the second bell comes up from the floor in the other hand. */
function anyhow(finish: boolean): Key[] {
  const pick = at(-0.02, 0.21, 0.42, { thumb: [-1, 0, 0] });
  const down: Partial<Key> = { ...UNDER, hips: [-0.1, 0.56, -0.18], tilt: 52, lean: 48 };
  const lock = arc(181, 0.522, 0.02, { bell: 1, thumb: [-1, 0, -0.1], shrug: 0.03 });
  const end = finish ? overhead() : rack();
  return [
    ...bentPress()
      .slice(0, 4)
      .map((key) => ({ ...key, at: key.at * 0.55, p: 0 as const })),
    { at: 0.27, p: 1, ...UNDER, R: lock, L: at(0.08, 0.42, 0.38) },
    { at: 0.36, c: 0.8, ...down, R: lock, L: pick, x: { lifted: 0 } },
    { at: 0.42, p: 2, ...down, L: pick, x: { lifted: 1 } },
    { at: 0.54, c: 1, ...stand(0.2), ...pressFeet, gaze: 'R', L: arc(24, 0.52, -0.06) },
    { at: 0.62, L: rack() },
    { at: 0.66, p: 3, L: rack() },
    ...(finish ? [{ at: 0.71, L: PAST_EAR }] : []),
    { at: 0.76, L: end },
    { at: 0.82, L: end },
    { at: 0.88, R: STILL(), L: finish ? PAST_EAR : rack() },
    { at: 0.93, p: 0, L: finish ? rack() : arc(40, 0.44, 0.04), x: { lifted: 1 } },
    { at: 0.97, L: arc(18, 0.49, 0.08), x: { lifted: 0 } },
  ];
}

function anyhowBells(f: Frame) {
  bell(f, 'R');
  if (f.x.lifted > 0.5) bell(f, 'L', 'second');
  else bellOnFloor(f, vec(-0.02, 0, 0.42));
}

/** Stick locked overhead with a bell swaying from a band at each end. */
function hangingBells(f: Frame) {
  const { eq, pose, x } = f;
  dowel(f);
  const { segments } = eq.use('resistanceBand');
  segments.forEach((segment) => (segment.visible = false));
  SIDES.forEach((side, i) => {
    const top = pose.handL
      .clone()
      .lerp(pose.handR, 0.5)
      .setX(sign(side) * 0.58);
    const lag = side === 'L' ? 1 : -1;
    const handle = top.clone().add(vec(x.xsway * lag, -0.34, x.sway * lag));
    positionSegmentBetween(segments[i], handle, top);
    const object = i === 0 ? eq.kettlebell : eq.use('kettlebellR').root;
    object.visible = true;
    const up = top.clone().sub(handle).normalize();
    object.quaternion.setFromUnitVectors(vec(0, 1, 0), up);
    object.position.copy(handle).addScaledVector(up, -0.05);
  });
}

/** Bag draped over the right shoulder with the right hand on it. */
function shoulderBag(f: Frame) {
  sandbag(f, ['R']);
}
