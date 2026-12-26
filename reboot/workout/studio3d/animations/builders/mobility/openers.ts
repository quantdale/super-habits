import { keyframes, positionBandBetween } from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  arm,
  body,
  foot,
  hand,
  handOn,
  legWorld,
  mat,
  mix,
  ramp,
  sideLie,
  sides,
  TAU,
  v,
  type BodyOptions,
  type Motion,
  type Vec3,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';
import { bow, tabletop } from '@/reboot/workout/studio3d/animations/builders/mobility/jointShapes';
import { lunge, swan } from '@/reboot/workout/studio3d/animations/builders/mobility/kneels';
import { lie } from '@/reboot/workout/studio3d/animations/builders/mobility/supine';
import { cactus } from '@/reboot/workout/studio3d/animations/builders/mobility/supines';
import {
  block,
  lerp,
  MAT,
  onLeg,
  palm,
  palmOnLeg,
  shapes,
  type Shape,
} from '@/reboot/workout/studio3d/animations/builders/mobility/shapes';

/** Chest-opening rotations: lying on the side, on hands and knees, and in a deep lunge. */

type Trunk = Partial<BodyOptions>;

// ---------------------------------------------------------------------------
// Open book: on the left side across the mat, head toward +X, chest toward the camera
// ---------------------------------------------------------------------------

type Knees = 'stacked' | 'pillow' | 'block' | 'hooked';
/** Height of the top thigh's far end against its hip. */
const TOP_KNEE = { stacked: -0.18, pillow: 0.02, block: -0.06 };

/** `open` is how far the chest has turned up, in radians. */
function book(eq: EquipmentSet, open: number, knees: Knees, o: Trunk = {}): RigPose {
  mat(eq, 0.1, 0, Math.PI / 2);
  const p = sideLie({
    twist: -open,
    hips: { side: Math.PI / 2, twist: -0.05 * open },
    neck: [0, 0.12, -0.35 * open],
    ...o,
  });
  if (knees === 'block' || knees === 'hooked') {
    legWorld(p, 'L', [-1, 0.03, 0.03], [-1, 0, 0], [0, 0.15, 1]);
  } else legWorld(p, 'L', [-0.05, -0.02, 1], [-1, 0, -0.05], [-0.05, 0, 1]);
  if (knees === 'hooked') {
    // The top foot tucks behind the straight knee.
    legWorld(p, 'R', [0.62, -0.3, 0.78], [0.45, -0.02, -0.9], [1, -0.1, 0.2]);
  } else {
    const lift = TOP_KNEE[knees];
    legWorld(p, 'R', [0.05, lift, 1], [1, lift * 0.3, -0.05], [0.05, 0, 1]);
  }
  if (knees === 'block') {
    const { knee } = solveRig(p).R;
    block(eq, [knee.x - 0.06, MAT, knee.z - 0.02], false, Math.PI / 2);
  }
  if (knees === 'pillow') {
    const { knee } = solveRig(p).L;
    block(eq, [knee.x - 0.07, MAT + 0.085, knee.z - 0.05], false, Math.PI / 2);
  }
  // The lower arm stays long on the floor in front.
  hand(p, 'L', [p.ribcage.x + 0.03, MAT + 0.014, 0.49], {
    elbow: [0, 0, 1],
    flat: [0, -1, 0],
    fingers: [0, 0, 1],
  });
  return p;
}
const CLOSED: Vec3 = [-0.2, 0, 1];
/** Straight top arm over the chest to the floor behind. */
const sweep = (p: RigPose, d: number, end: Vec3 = [1, 0.02, 0.02]) =>
  arm(p, 'R', bow(CLOSED, [0.75, 0.2, 1], end, d));
/** Straight top arm round the crown of the head, close to the floor. */
const halo = (p: RigPose, d: number, high = 0.12) => {
  const a = Math.PI * d;
  arm(p, 'R', [
    lerp(-0.2, 1, ramp(d, 0.2, 1)),
    Math.sin(a) + high * d,
    Math.cos(a) * lerp(1, 0.2, ramp(d, 0.4, 1)) + 0.1 * d,
  ]);
};
const pinKnee = (p: RigPose) =>
  hand(p, 'L', onLeg(p, 'R', 'thigh', 0.9, [0.04, 0.075, 0]), { elbow: [0, -0.4, 1] });
const bandHands = (p: RigPose, eq: EquipmentSet) =>
  positionBandBetween(eq.use('resistanceBand'), [p.handL.clone(), p.handR.clone()]);

const BOOK: Record<string, Shape> = {
  plain: ({ d, eq }) => {
    const p = book(eq, 1.2 * d, 'stacked');
    sweep(p, d);
    return p;
  },
  // Lower arm out in a T and the top arm opening low.
  wide_wings: ({ d, eq }) => {
    const p = book(eq, 1.25 * d, 'stacked');
    hand(p, 'L', [p.ribcage.x - 0.16, MAT + 0.014, 0.46], {
      elbow: [0, 0, 1],
      flat: [0, -1, 0],
      fingers: [-0.3, 0, 1],
    });
    sweep(p, d, [1, -0.42, 0.05]);
    return p;
  },
  // High diagonal arm for the chest and lats.
  high_diagonal: ({ d, eq }) => {
    const p = book(eq, 1.2 * d, 'stacked');
    sweep(p, d, [0.75, 0.78, 0]);
    return p;
  },
  // Elbow bent, the forearm laid back as at the top of a throw.
  layback: ({ d, eq }) => {
    const p = book(eq, 1.2 * d, 'stacked');
    arm(
      p,
      'R',
      bow([0.1, 0.05, 1], [0.8, 0.1, 0.8], [1, 0.05, 0.02], d),
      bow([-0.8, -0.45, 0.35], [-0.2, 0.8, 0.9], [0.12, 1, -0.05], d),
    );
    return p;
  },
  // Top hand behind the head; the elbow presses up, then sinks.
  elbow_open: ({ d, eq }) => {
    const p = book(eq, lerp(0.35, 1.2, d), 'stacked');
    handOn(p, 'R', 'chest', [0.09, 0.2, -0.06], { elbow: [1, 0.25, lerp(0.7, -0.05, d)] });
    return p;
  },
  // A gentle turn only, the arm draped back along the side.
  draped: ({ b, eq }) => {
    const p = book(eq, 0.62 + 0.03 * b, 'hooked');
    arm(p, 'R', [0.75, -0.75, -0.15], [0.35, -1, 0.1]);
    return p;
  },
  // Rainbow over the head to a part-open chest, a cushion between the knees.
  part_open: ({ d, eq }) => {
    const p = book(eq, 0.8 * d, 'pillow');
    arm(p, 'R', bow(CLOSED, [0.3, 1.4, 0.8], [0.72, 0.42, 0.55], d));
    return p;
  },
  // The lower hand holds the top knee down.
  pinned: ({ d, eq }) => {
    const p = book(eq, 1.02 * d, 'stacked');
    pinKnee(p);
    sweep(p, d, [0.95, 0.12, 0.25]);
    return p;
  },
  // Out round the crown with the eyes following the hand, home across the chest.
  horizon_circle: ({ c, eq }) => {
    const away = keyframes(c, [
      [0, 0],
      [0.08, 0],
      [0.38, 0.5],
      [0.62, 1],
    ]);
    const p = book(eq, 1.1 * away * away, 'stacked');
    if (c < 0.62) halo(p, away);
    else {
      sweep(p, away, [1, 0.12, -0.1]);
    }
    return p;
  },
  block_pails: ({ d, eq }) => {
    const p = book(eq, 1.25 * d, 'block');
    pinKnee(p);
    sweep(p, d);
    return p;
  },
  block_sweep: ({ d, eq }) => {
    const p = book(eq, 1.2 * d, 'block');
    sweep(p, d);
    return p;
  },
  block_halo: ({ d, eq }) => {
    const p = book(eq, 1.2 * ramp(d, 0.3, 1), 'block');
    halo(p, d);
    return p;
  },
  block_rest: ({ b, eq }) => {
    const p = book(eq, 1.24 + 0.03 * b, 'block');
    arm(p, 'R', [1, 0.3, 0], [0.9, 0.55, 0.02]);
    handOn(p, 'L', 'chest', [0.02, -0.16, 0.14], { elbow: [0.6, -0.6, 0.6] });
    return p;
  },
  block_band_sweep: ({ d, eq }) => {
    const p = book(eq, 1.15 * d, 'block');
    sweep(p, d);
    bandHands(p, eq);
    return p;
  },
  block_band_halo: ({ d, eq }) => {
    const p = book(eq, 1.15 * ramp(d, 0.3, 1), 'block');
    // Both hands above the crown, so the band stays clear of the face.
    hand(p, 'L', [p.ribcage.x + 0.4, MAT + 0.014, 0.27], {
      elbow: [0, 0, 1],
      flat: [0, -1, 0],
      fingers: [1, 0, 0.6],
    });
    halo(p, d, 0.85);
    bandHands(p, eq);
    return p;
  },
  // On the back, both bent knees resting to one side, arms like a cactus.
  stacked_knees_rest: ({ b, eq }) => {
    mat(eq);
    const p = lie({
      at: [0.05, 0.17, 0.12],
      hips: { lean: -Math.PI / 2, side: 0, twist: -1.25 },
      twist: -0.06,
      neck: [0.1, 0, 0.45],
    });
    const { L, R } = solveRig(p);
    const low = v(-0.32, 0.1, 0.3).sub(R.hip);
    const top = v(-0.32, 0.22 - 0.005 * b, 0.28).sub(L.hip);
    legWorld(p, 'R', [-low.x, low.y, low.z], [-0.12, -0.02, 1], [1, 0, 0.1]);
    legWorld(p, 'L', [top.x, top.y, top.z], [0.12, -0.06, 1], [-1, 0, 0.1]);
    cactus(p, 0);
    return p;
  },
};

// ---------------------------------------------------------------------------
// Hands and knees: the left arm under the chest or up to the ceiling
// ---------------------------------------------------------------------------

const SKY: [Vec3, Vec3] = [
  [1, 0.05, 0.02],
  [1, 0.05, 0.02],
];
type Reach = {
  /** Arm under the chest, 0 to 1. */
  under: number;
  /** Chest open to the left, 0 to 1. */
  open: number;
  /** Lets the shoulder and head come down to the mat while the arm is under. */
  melt?: number;
  dz?: number;
  /** Upper arm and forearm at the end of the opening. */
  up?: [Vec3, Vec3];
};
function reach({ under, open, melt = 0.6, dz = 0, up = SKY }: Reach): RigPose {
  const p = tabletop({
    dz: -0.04 + dz - 0.08 * under * melt,
    lean: 1.46 + (0.12 + 0.4 * melt) * under,
    twist: 1.05 * open - (0.55 + 0.45 * melt) * under,
    hips: { lean: 1.46, twist: 0 },
    neck: [-0.1 * (1 - under), 0, 0.45 * open - 0.3 * under],
  });
  hand(p, 'R', [-0.19, 0.034, 0.27], {
    elbow: [0.8, -0.3 * (1 - under), -0.3 + 0.8 * under],
    flat: [0, 1, 0],
    fingers: [0, 0, 1],
  });
  const plant: Vec3 = [0.05, -0.05, 1];
  arm(
    p,
    'L',
    mix(mix(plant, [-0.9, 0.2, 0.75], under), up[0], open),
    mix(mix(plant, [-1, 0.2, 0.55], under), up[1], open),
  );
  p.handL.y = Math.max(p.handL.y, 0.036);
  return p;
}
/** Under, a stop, then up and back to all fours. */
const underThenOpen = (c: number) => ({
  under: ramp(c, 0.1, 0.32) - ramp(c, 0.5, 0.68),
  open: ramp(c, 0.6, 0.82) - ramp(c, 0.9, 1),
});
/** From under (0) to open (1) in one sweep. */
const throughMiddle = (d: number, melt: number) =>
  reach({ under: Math.max(0, 1 - 2 * d), open: Math.max(0, 2 * d - 1), melt });

const REACH: Record<string, Shape> = {
  // Between child's pose and a wing: the hips travel with the arm.
  ripple: ({ c }) => {
    const { under, open } = underThenOpen(c);
    return reach({ under, open, melt: 0.8, dz: -0.1 * under + 0.05 * open });
  },
  needle_melt: ({ c }) => reach({ ...underThenOpen(c), melt: 1 }),
  // The elbow opens beside the head, as for a breath.
  breathing_side: ({ c }) => {
    const { under, open } = underThenOpen(c);
    const p = reach({ under, open: open * 0.8, melt: 0.35 });
    if (open > 0) {
      const straight = p.handL.clone();
      const t = ramp(open, 0, 0.6);
      handOn(p, 'L', 'chest', [0.12, 0.2, -0.04], { elbow: [1, 0.2 * t, 0.3 * (1 - t)] });
      p.handL.lerp(straight, 1 - t);
    }
    return p;
  },
  // A level reach across, then open with the forearm laid back.
  rear_cuff: ({ c }) =>
    reach({
      ...underThenOpen(c),
      melt: 0.15,
      up: [
        [1, 0.05, 0.05],
        [0.15, 1, 0],
      ],
    }),
  // Hips toward the heels, forearm down, hand behind the head.
  lumbar_locked: ({ d }) => {
    const p = tabletop({
      dz: -0.24,
      lean: 1.72,
      twist: 0.95 * d,
      hips: { lean: 1.5, twist: 0 },
      neck: [-0.15, 0, 0.3 * d],
    });
    hand(p, 'R', [-0.14, 0.05, 0.36], {});
    p.elbowPoleR = v(-0.3, -1, -0.4);
    handOn(p, 'L', 'chest', [0.11, 0.2, -0.04], { elbow: [1, 0.15, lerp(0.55, 0.05, d)] });
    return p;
  },
  sky_and_under: ({ d }) => throughMiddle(d, 0.3),
  sky_hold: ({ b }) => reach({ under: 0, open: 1.03 + 0.03 * b }),
  band_uncoil: ({ d, eq }) => {
    const p = throughMiddle(d, 0.2);
    const anchor = v(-0.4, 0.05, 1);
    positionBandBetween(eq.use('resistanceBand'), [anchor, p.handL.clone()]);
    return p;
  },
  // Sleeping swan with the opposite arm threaded under the chest.
  swan_thread: ({ b }) => {
    const p = swan(1.42 - 0.02 * b, {
      twist: 0.62,
      hips: { lean: 0.8, twist: 0 },
      neck: [0, 0, 0.5],
    });
    hand(p, 'R', [0.42, MAT + 0.03, p.ribcage.z + 0.05], {
      elbow: [0.3, 0, 1],
      flat: [0, -1, 0],
      fingers: [1, 0, 0.1],
    });
    palm(p, 'L', 0.2, p.ribcage.z + 0.42, [0, 0, 1], [1, 0.2, 0]);
    return p;
  },
  // Hips high over the knees, one arm long ahead, the other under the armpit.
  heart_thread: ({ b }) => {
    const p = tabletop({
      dz: -0.02,
      lean: 2.24 + 0.02 * b,
      twist: -0.6,
      hips: { lean: 1.9, twist: 0 },
      neck: [-0.1, 0, -0.5],
    });
    hand(p, 'L', [-0.42, MAT + 0.03, p.ribcage.z + 0.02], {
      elbow: [0.3, 0, 1],
      flat: [0, -1, 0],
      fingers: [-1, 0, 0.1],
    });
    palm(p, 'R', -0.2, p.ribcage.z + 0.44, [0, 0, 1], [1, 0.2, 0]);
    return p;
  },
};

// ---------------------------------------------------------------------------
// Deep lunge: left foot forward, right leg long behind
// ---------------------------------------------------------------------------

type Low = {
  /** Chest open toward the front leg, 0 to 1. */
  open: number;
  /** Front foot distance from the middle. */
  wide?: number;
  sink?: number;
};
const plantR = (p: RigPose, z: number) =>
  hand(p, 'R', [-0.13, 0.034, z], {
    elbow: [0.5, 0.2, -0.4],
    flat: [0, 1, 0],
    fingers: [0, 0, 1],
  });
function spider({ open, wide = 0.2, sink = 0 }: Low, o: Trunk = {}): RigPose {
  const p = body({
    at: [0.02, 0.36 - sink, -0.14],
    lean: 1.2 + 0.12 * (1 - open),
    twist: 1.1 * open,
    hips: { lean: 0.9, twist: 0 },
    neck: [-0.25, 0, 0.35 * open],
    ...o,
  });
  foot(p, 'L', [wide, MAT + 0.002, 0.28], [0.12, 0, 1], [0.3, 0.3, 1]);
  const { hip } = solveRig(p).R;
  // Toes stay on one spot, the heel over them.
  const back = v(-0.1, 0.13, 0).sub(hip);
  back.z = -Math.sqrt(0.826 ** 2 - back.x ** 2 - back.y ** 2);
  const line: Vec3 = [-back.x, back.y, back.z];
  legWorld(p, 'R', line, line, [0, -1, 0.12]);
  plantR(p, 0.33);
  return p;
}
/** From the forearm low beside the instep to a straight arm at the ceiling. */
const instepToSky = (p: RigPose, d: number) => {
  arm(
    p,
    'L',
    bow([0.12, -0.55, 0.85], [0.9, -0.3, 0.9], [1, 0.05, 0.02], d),
    bow([-0.45, 0.25, 0.75], [0.6, -0.4, 1], [1, 0.05, 0.02], d),
  );
  p.handL.y = Math.max(p.handL.y, 0.07);
};

const LUNGE: Record<string, Shape> = {
  instep_to_sky: ({ d }) => {
    const p = spider({ open: d });
    instepToSky(p, d);
    return p;
  },
  // No stops, the hips bobbing with each pass.
  rhythm: ({ c }) => {
    const d = 0.5 - 0.5 * Math.cos((c + 0.06) * TAU);
    const p = spider({ open: d * 0.92, sink: 0.03 * (1 - d), wide: 0.24 });
    instepToSky(p, d);
    return p;
  },
  sky_hold: ({ b }) => {
    const p = spider({ open: 1.02 + 0.03 * b });
    arm(p, 'L', [1, 0.05, 0.02]);
    return p;
  },
  band_sweep: ({ d, eq }) => {
    const p = spider({ open: d, wide: 0.26 });
    instepToSky(p, d);
    const anchor = v(0, 0.05, 1);
    positionBandBetween(eq.use('resistanceBand'), [anchor, p.handL.clone()]);
    return p;
  },
  // Rear knee down on a towel; the elbow dips to the instep first.
  towel_knee: ({ d }) => {
    const p = lunge(0.24, 0.5, {
      lean: 1.12,
      twist: 1.05 * d - 0.1,
      hips: { lean: 0.6, twist: 0 },
      neck: [-0.2, 0, 0.35 * d],
    });
    plantR(p, 0.66);
    instepToSky(p, d);
    return p;
  },
  // The lead hand presses the front thigh open.
  thigh_press: ({ b }) => {
    const p = lunge(
      0.28,
      0.52,
      { lean: 1.05, twist: 0.8 + 0.03 * b, hips: { lean: 0.55, twist: 0 }, neck: [-0.1, 0, 0.35] },
      0.15,
      0.25,
    );
    p.kneePoleL = v(0.55, 0.3, 1).normalize();
    plantR(p, 0.64);
    palmOnLeg(p, 'L', 'L', 'thigh', 0.72, { elbow: [1, 0.3, -0.4] });
    return p;
  },
  // Front foot wide, the hand on that side inside it, the other arm opening away from the leg.
  open_belly: ({ b, eq }) => {
    const p = lunge(
      0.16,
      0.5,
      {
        lean: 0.98,
        twist: -0.85 - 0.03 * b,
        hips: { lean: 0.5, twist: 0 },
        neck: [-0.1, 0, -0.35],
      },
      0.3,
      0.25,
    );
    block(eq, [0.12, MAT, 0.56]);
    hand(p, 'L', [0.12, MAT + 0.155, 0.56], {
      elbow: [0.6, 0.2, -0.4],
      flat: [0, 1, 0],
      fingers: [0, 0, 1],
    });
    arm(p, 'R', [1, 0.05, 0.02]);
    return p;
  },
  // Tall long lunge, hand to the floor, backswing turn, then up again.
  backswing: ({ c }) => {
    const down = ramp(c, 0.12, 0.38) - ramp(c, 0.82, 1);
    const open = ramp(c, 0.42, 0.58) - ramp(c, 0.7, 0.84);
    const p = body({
      at: [0.02, lerp(0.5, 0.38, down), lerp(-0.06, -0.14, down)],
      lean: 1.18 * down,
      twist: 1.08 * open,
      hips: { lean: 0.8 * down, twist: 0 },
      neck: [-0.25 * down, 0, 0.3 * open],
    });
    foot(p, 'L', [0.21, MAT + 0.002, 0.34], [0.12, 0, 1], [0.3, 0.3, 1]);
    foot(p, 'R', [-0.1, 0.12, -0.8], [-0.02, -1.5, 1], [0, -0.4, 1]);
    for (const s of sides) arm(p, s, [-0.05, -0.55, 1]);
    const low = ramp(down, 0.4, 1);
    p.handR.lerp(v(-0.12, 0.034, 0.34), low);
    // The lead arm reaches long ahead before it swings back and up.
    const ahead = mix([-0.05, -0.55, 1], [-0.05, 0.75, 0.7], down);
    arm(p, 'L', bow(ahead, [0.7, 0.7, 0.8], [1, 0.08, 0.02], open));
    return p;
  },
  // Wide court lunge with the racket arm drawn back, elbow bent.
  forehand: ({ d }) => {
    const p = spider({ open: d * 0.95, wide: 0.32 });
    arm(
      p,
      'L',
      bow([0.1, -0.3, 1], [0.9, -0.2, 0.8], [1, -0.12, 0], d),
      bow([-0.1, -0.2, 1], [0.4, 0, 1], [0.55, 0.75, 0.15], d),
    );
    p.handL.y = Math.max(p.handL.y, 0.05);
    return p;
  },
};

export const OPENERS = {
  book_shape: shapes(BOOK, false),
  reach_shape: shapes(REACH),
  deep_lunge_shape: shapes(LUNGE),
} satisfies Record<string, Motion>;
