import * as THREE from 'three';
import {
  bareColumns,
  bareTower,
  clothCable,
  handBand,
  oneColumn,
  SIDES,
  sign,
  slowReturn,
  wristCuffs,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/pull/gear';
import { inclineBench } from '@/reboot/workout/studio3d/animations/builders/pull/rows';
import {
  benchSeat,
  cableBar,
  cableHandle,
  cableRope,
  cableV,
  dualCables,
  halfKneeling,
  postBand,
  setGrip,
  standing,
  swingArm,
  tallKneeling,
  v,
  type PullRecipe,
  type Vec,
} from '@/reboot/workout/studio3d/animations/builders/pullRecipe';
import { inclineRowRecipe } from '@/reboot/workout/studio3d/animations/builders/pullRows';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { aimArm } from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

/** Pulldowns, straight-arm sweeps, face pulls and band pull-aparts beyond the common ones. */

const { lerp, smoothstep } = THREE.MathUtils;

type Move = () => PullRecipe;

const HANGING = [0.045, -0.018] as const;
/** Elbow out to the side, or driven down in front of the ribs. */
const OUT = [
  [0.8, -0.5, -0.1],
  [0.75, -0.65, -0.1],
] as const satisfies readonly [Vec, Vec];
const FRONT = [
  [0.25, -0.65, 0.7],
  [0.25, -0.95, 0.15],
] as const satisfies readonly [Vec, Vec];
const HIGH_ELBOW = [
  [0.9, 0.05, -0.4],
  [0.85, -0.1, -0.5],
] as const satisfies readonly [Vec, Vec];
/** Thumbs from up at the top of a sweep to forward beside the hips. */
const SWEEP_THUMBS = [
  [0, 0.6, -0.8],
  [0, 0.3, 0.95],
] as const satisfies readonly [Vec, Vec];
const SEATED_HAND = { at: [0.2, 0.62, 0.12], flat: true, pole: [0.95, 0, -0.3] } as const;
const STANDING_THIGH = { at: [0.17, 0.75, 0.12], flat: true, pole: [0.9, 0.2, -0.4] } as const;

const mat = (eq: EquipmentSet) => {
  eq.floorMat.visible = true;
};
const seat = (eq: EquipmentSet) => {
  eq.flatBench.visible = true;
};
const padSeat = (eq: EquipmentSet) => {
  seat(eq);
  eq.latThighPad.visible = true;
};

/** Straight arm swept between two directions given for the left side. */
function sweep(pose: RigPose, side: Side, from: Vec, to: Vec, t: number, bend = 0.08) {
  const s = sign(side);
  const a = v(...from).normalize();
  const turn = new THREE.Quaternion().setFromUnitVectors(a, v(...to).normalize());
  const dir = a.applyQuaternion(new THREE.Quaternion().slerp(turn, t));
  aimArm(
    pose,
    side,
    v((dir.x + bend) * s, dir.y, dir.z - bend * 0.5).normalize(),
    v((dir.x - bend) * s, dir.y, dir.z + bend * 0.5).normalize(),
  );
}

// ---------------------------------------------------------------------------
// Bands held between the hands, and face pulls
// ---------------------------------------------------------------------------

const upright = (z = 0): PullRecipe['body'] => {
  return () => standing({ y: 0.87, z, lean: 0.01, stance: 0.16 });
};

const overheadPullApart: Move = () => ({
  body: upright(),
  protract: [0.01, -0.02],
  lift: [0.04, -0.02],
  grip: [
    [-1, 0, 0],
    [0, 0, 1],
  ],
  arms: (pose, { pull }) =>
    SIDES.forEach((side) => sweep(pose, side, [0.02, 1, 0.14], [0.92, -0.08, 0.36], pull)),
  gear: (eq, pose) => handBand(eq, pose),
});

const underhandPullApart: Move = () => ({
  body: upright(),
  protract: [0.03, -0.03],
  lift: [-0.01, -0.02],
  grip: [
    [1, 0, 0],
    [0, 0, -1],
  ],
  arms: (pose, { pull }) =>
    SIDES.forEach((side) => sweep(pose, side, [0, -0.06, 1], [0.94, -0.06, 0.32], pull)),
  gear: (eq, pose) => handBand(eq, pose),
});

/** One hand opens up and out while the other opens down and out, then the other way round. */
const diagonalPullApart: Move = () => ({
  side: 'alternating',
  body: upright(),
  grip: 'pronated',
  arms: (pose, { l, r }) => {
    const pull = Math.max(l, r);
    SIDES.forEach((side) => {
      const high = (side === 'L' ? l : r) > 0;
      const to: Vec = high ? [0.66, 0.72, 0.3] : [0.62, -0.72, 0.32];
      sweep(pose, side, [0, -0.05, 1], to, pull);
      pose[`shoulderLift${side}`] = (high ? 0.02 : -0.02) * pull;
      pose[`shoulderProtract${side}`] = lerp(0.03, -0.02, pull);
    });
  },
  gear: (eq, pose) => handBand(eq, pose),
});

const behindNeckPullApart: Move = () => ({
  body: ({ pull }) => {
    const pose = standing({ y: 0.87, z: 0, lean: 0.03 * pull, stance: 0.16 });
    pose.head.z += 0.02 * pull;
    return pose;
  },
  protract: [0, -0.03],
  lift: [0.045, -0.01],
  grip: 'pronated',
  path: [
    [0.3, 1.79, -0.04],
    [0.5, 1.62, -0.15],
    [0.52, 1.4, -0.165],
  ],
  pole: [
    [0.8, -0.5, 0.1],
    [0.55, -0.83, 0.05],
  ],
  gear: (eq, pose) => handBand(eq, pose),
});

const highToLowFacePull: Move = () => ({
  body: ({ pull }) =>
    standing({ y: 0.85, z: -0.22, lean: 0.05 - 0.07 * pull, frontL: -0.06, backR: -0.38 }),
  grip: [
    [0, 0.8, -0.6],
    [0.1, 0.5, -0.86],
  ],
  protract: [0.035, -0.03],
  lift: [0.03, -0.015],
  reach: 0.505,
  path: [
    [0.06, 1.6, 0.2],
    [0.17, 1.52, 0.05],
    [0.29, 1.45, -0.1],
  ],
  pole: HIGH_ELBOW,
  gear: (eq, pose, { pull }) => cableRope(eq, pose, pull, 'high'),
});

/** Elbows back to a W beside the head, then the hands climb into a Y. */
const ropeFaceToY: Move = () => ({
  body: ({ pull }) => standing({ y: 0.85, z: -0.2, lean: 0.03 - 0.05 * pull }),
  grip: [
    [0, 0.8, -0.6],
    [-0.2, 0.3, -0.93],
  ],
  protract: [0.035, -0.03],
  lift: [0.02, -0.01],
  reach: 0.505,
  path: [
    [0.06, 1.55, 0.22],
    [0.31, 1.42, -0.02],
    [0.33, 1.72, -0.03],
  ],
  pole: [
    [0.9, -0.2, -0.35],
    [0.8, -0.6, -0.1],
  ],
  gear: (eq, pose, { pull }) => cableRope(eq, pose, pull, 'high'),
});

const cableY =
  (holdAt?: number): Move =>
  () => ({
    body: upright(-0.1),
    holdAt,
    grip: 'thumbs_up',
    protract: [0.03, -0.02],
    lift: [-0.01, -0.02],
    arms: (pose, { pull }) =>
      SIDES.forEach((side) =>
        sweep(pose, side, [side === 'L' ? -0.2 : -0.12, -0.05, 1], [0.6, 0.78, 0.1], pull),
      ),
    gear: (eq, pose) => dualCables(eq, pose, 0.95, 0.85, true),
  });

const bandYPress: Move = () => ({
  body: () => standing({ y: 0.845, z: -0.04, lean: 0.02, stance: 0.13, frontL: 0.2, backR: -0.28 }),
  grip: 'pronated',
  protract: [-0.01, 0.02],
  lift: [-0.01, 0.05],
  path: [
    [0.46, 1.5, 0.02],
    [0.44, 1.7, 0.08],
  ],
  pole: [
    [0.95, -0.2, -0.2],
    [0.8, -0.5, 0.1],
  ],
  gear: (eq, pose) => postBand(eq, pose, 1.3, 1.02),
});

/** Cable from the far side crosses in front of the collarbones to a cuff on the left wrist. */
const cuffedRearDelt: Move = () => ({
  side: 'left',
  body: upright(-0.12),
  protract: [0.035, -0.02],
  free: { at: [0.23, 0.95, -0.05], pole: [0.95, 0, -0.4], flat: true },
  arms: (pose, { pull }) => sweep(pose, 'L', [-0.7, -0.04, 0.7], [0.97, -0.06, 0.06], pull, 0.05),
  gear: (eq, pose) => wristCuffs(eq, pose, { L: bareColumns(eq, pose, 1.38, 0.34).R }),
});

/** The band draws the shoulder blades apart, then they set back and the thumbs turn behind. */
const bandScapularGlide: Move = () => ({
  body: () => standing({ y: 0.86, z: -0.12, lean: 0.02 }),
  protract: [0.045, -0.035],
  lift: [0.03, -0.02],
  grip: [
    [0, 0.75, -0.66],
    [0.35, 0, -0.93],
  ],
  reach: 0.51,
  path: [
    [0.15, 1.52, 0.32],
    [0.3, 1.33, 0.1],
    [0.42, 1.5, -0.12],
  ],
  pole: [
    [0.7, -0.6, -0.3],
    [0.6, -0.8, 0],
  ],
  gear: (eq, pose) => postBand(eq, pose, 2.05, 0.8),
});

// ---------------------------------------------------------------------------
// Half-kneeling pulls
// ---------------------------------------------------------------------------

/** Paddle stroke with a straight bar: one end dips past the hip while the other pushes away. */
export const paddle = (
  base: { y: number; z: number; drop: number; back: number },
  body: PullRecipe['body'],
  pulley: 'chest' | 'high',
): PullRecipe => ({
  side: 'alternating',
  body,
  grip: 'pronated',
  arms: (pose, { l, r }) => {
    const [half, wave] = [0.25, l - r];
    const turn = Math.abs(wave);
    const s = Math.sign(wave) || 1;
    // The bar as seen on the stroke side: its near end sinks back beside the hip.
    const near = v(half + 0.09, base.y - base.drop, base.z - base.back);
    const along = v(-0.72, 0.42, 0.55).normalize();
    const start = v(half, base.y, base.z).lerp(near, turn);
    const dir = v(-1, 0, 0).lerp(along, turn).normalize();
    const end = start.clone().addScaledVector(dir, half * 2);
    const [low, far] = s > 0 ? (['L', 'R'] as const) : (['R', 'L'] as const);
    pose[`hand${low}`] = start.setX(start.x * s);
    pose[`hand${far}`] = end.setX(end.x * s);
    pose[`elbowPole${low}`] = v(s * 0.68, -0.35, -0.6)
      .lerp(v(s * 0.6, 0.1, -0.8), turn)
      .normalize();
    pose[`elbowPole${far}`] = v(-s * 0.68, -0.35, -0.6)
      .lerp(v(-s * 0.75, -0.55, -0.35), turn)
      .normalize();
    pose[`shoulderProtract${low}`] = lerp(0.02, -0.03, turn);
    pose[`shoulderProtract${far}`] = lerp(0.02, 0.04, turn);
  },
  gear: (eq, pose, { pull }) => cableBar(eq, pose, pull * 2, pulley),
});

const kneelingKayak: Move = () => {
  const recipe = paddle(
    { y: 0.93, z: 0.22, drop: 0.28, back: 0.27 },
    ({ l, r }) => {
      const pose = halfKneeling(-0.16, 0.06);
      const yaw = 0.4 * (l - r);
      pose.torsoForward.applyAxisAngle(v(0, 1, 0), yaw);
      pose.torsoRight.applyAxisAngle(v(0, 1, 0), yaw);
      return pose;
    },
    'chest',
  );
  return {
    ...recipe,
    gear: (eq, pose, drive) => {
      mat(eq);
      recipe.gear(eq, pose, drive);
    },
  };
};

const kneelingReach = {
  protract: [0.04, -0.03],
  lift: [0.01, -0.012],
  reach: 0.51,
} as const satisfies Partial<PullRecipe>;

const kneelingRope =
  (high: boolean): Move =>
  () => ({
    ...kneelingReach,
    body: () => halfKneeling(-0.14, 0.04),
    grip: 'thumbs_up',
    path: high
      ? [
          [0.05, 1.08, 0.34],
          [0.18, 1.02, 0.12],
          [0.35, 0.95, -0.06],
        ]
      : [
          [0.05, 0.9, 0.36],
          [0.13, 0.84, 0.1],
          [0.28, 0.74, -0.17],
        ],
    pole: high
      ? HIGH_ELBOW
      : [
          [0.35, -0.6, -0.7],
          [0.15, -0.25, -0.95],
        ],
    gear: (eq, pose, { pull }) => {
      mat(eq);
      cableRope(eq, pose, pull, high ? 'chest' : 'middle');
    },
  });

const kneelingUnderhand: Move = () => ({
  ...kneelingReach,
  side: 'right',
  body: () => halfKneeling(-0.16, 0.05),
  grip: 'supinated',
  path: [
    [0.19, 0.88, 0.34],
    [0.22, 0.68, -0.22],
  ],
  pole: [
    [0.25, -0.7, -0.65],
    [0.1, -0.3, -0.95],
  ],
  free: { at: [0.17, 0.57, 0.14], flat: true, pole: [0.9, 0, -0.4] },
  gear: (eq, pose, { pull }) => {
    mat(eq);
    cableHandle(eq, pose, pull, 'middle');
  },
});

/** Half kneeling with the left knee down, for a left arm that works. */
function leftKneeDown(z: number, lean: number): RigPose {
  const pose = halfKneeling(z, lean);
  const flip = (p: THREE.Vector3) => p.clone().setX(-p.x);
  const { footL, footR, kneePoleL, kneePoleR, footForwardL, footForwardR } = pose;
  pose.footL = flip(footR);
  pose.footR = flip(footL);
  pose.kneePoleL = flip(kneePoleR);
  pose.kneePoleR = flip(kneePoleL);
  pose.footForwardL = footForwardR && flip(footForwardR);
  pose.footForwardR = footForwardL && flip(footForwardL);
  return pose;
}
export const turnChest = (pose: RigPose, yaw: number) => {
  pose.torsoForward.applyAxisAngle(v(0, 1, 0), yaw);
  pose.torsoRight.applyAxisAngle(v(0, 1, 0), yaw);
  return pose;
};
const KNEE_HAND = { at: [0.17, 0.57, 0.12], flat: true, pole: [0.9, 0, -0.4] } as const;

const hipPocketRow: Move = () => ({
  side: 'left',
  body: () => leftKneeDown(-0.3, 0.1),
  grip: 'neutral',
  protract: [0.04, -0.02],
  lift: [0.035, -0.02],
  reach: 0.51,
  path: [
    [0.19, 1.2, 0.12],
    [0.21, 0.94, 0.08],
    [0.24, 0.68, -0.32],
  ],
  pole: [
    [0.25, -0.7, 0.2],
    [0.15, -0.4, -0.9],
  ],
  free: { ...KNEE_HAND, at: [0.17, 0.57, -0.02] },
  gear: (eq, pose, { pull }) => {
    mat(eq);
    cableHandle(eq, pose, pull, 'high', 'L');
  },
});

const diagonalPullAround: Move = () => ({
  side: 'left',
  body: ({ pull }) => turnChest(leftKneeDown(-0.24, 0.05), lerp(-0.45, 0.1, pull)),
  grip: [
    [-0.4, 0.5, -0.76],
    [0, 0.3, -0.95],
  ],
  protract: [0.045, -0.025],
  lift: [0.03, -0.02],
  path: [
    [-0.12, 1.16, 0.2],
    [0.22, 1.0, 0.16],
    [0.32, 0.74, -0.2],
  ],
  pole: [
    [0.6, -0.6, -0.1],
    [0.45, -0.5, -0.74],
  ],
  free: { ...KNEE_HAND, at: [0.17, 0.57, 0.04] },
  gear: (eq, pose, { pull }) => {
    mat(eq);
    cableHandle(eq, pose, pull, 'chest', 'L');
  },
});

/** Long arms the whole time: only the shoulder blades travel. */
const kneelingRopeShrug: Move = () => ({
  body: () => halfKneeling(-0.12, 0.02),
  protract: [0.045, -0.035],
  lift: [0.01, -0.02],
  grip: 'thumbs_up',
  arms: (pose) =>
    SIDES.forEach((side) => {
      const dir = v(sign(side) * -0.24, 0.02, 0.97).normalize();
      aimArm(pose, side, dir, dir);
    }),
  gear: (eq, pose, { pull }) => {
    mat(eq);
    cableRope(eq, pose, pull, 'middle');
  },
});

/** One arm waits in front, long, until the other has finished its stroke and come back. */
const catchUpSwim: Move = () => ({
  side: 'alternating',
  waves: (c) => {
    const stroke = (from: number) => {
      const t = ((c - from + 1) % 1) / 0.42;
      return t < 1 ? 0.5 - 0.5 * Math.cos(t * Math.PI * 2) : 0;
    };
    return { l: stroke(0.04), r: stroke(0.54) };
  },
  body: ({ l, r }) => turnChest(halfKneeling(-0.14, 0.12), 0.18 * (l - r)),
  grip: 'pronated',
  protract: [0.04, -0.02],
  lift: [0.04, -0.02],
  path: [
    [0.14, 1.2, 0.32],
    [0.3, 0.82, 0.16],
    [0.32, 0.6, -0.26],
  ],
  pole: [
    [0.75, 0.2, -0.1],
    [0.6, 0.6, -0.5],
  ],
  gear: (eq, pose) => {
    mat(eq);
    postBand(eq, pose, 1.35, 0.95);
  },
});

// ---------------------------------------------------------------------------
// Seated and kneeling pulldowns
// ---------------------------------------------------------------------------

const seatLean =
  (from: number, to: number): PullRecipe['body'] =>
  ({ pull }) =>
    benchSeat(0.08, lerp(from, to, pull), 'floor');

const downBase = { lift: HANGING, protract: [0, -0.02] } as const satisfies Partial<PullRecipe>;

/** Elbow travels straight out to the side and down, never in front. */
const FRONTAL: PullRecipe['path'] = [
  [0.46, 1.3, 0.1],
  [0.56, 1.1, 0.1],
  [0.4, 0.9, 0.1],
];
const FRONTAL_POLE = [
  [0.7, -0.7, -0.05],
  [0.55, -0.83, -0.05],
] as const satisfies readonly [Vec, Vec];

const crossingPath: PullRecipe['path'] = [
  [0.075, 1.36, 0.2],
  [0.24, 1.14, 0.22],
  [0.31, 0.9, 0.04],
];

const clothPulldown =
  (one: boolean): Move =>
  () => ({
    ...downBase,
    side: one ? 'right' : 'bilateral',
    body: one ? () => tallKneeling(0, 0.02) : seatLean(-0.04, -0.14),
    path: one
      ? [
          [0.17, 1.38, 0.18],
          [0.2, 0.94, 0.14],
        ]
      : [
          [0.07, 1.36, 0.24],
          [0.12, 0.96, 0.2],
        ],
    pole: [
      [0.4, -0.6, 0.6],
      [0.4, -0.9, -0.05],
    ],
    free: { at: [0.24, 0.6, 0.02], pole: [0.95, 0, -0.3] },
    gear: (eq, pose, { pull }) => {
      if (one) mat(eq);
      else padSeat(eq);
      clothCable(eq, pose, pull, one ? ['R'] : SIDES);
    },
  });

const cuffedPrayer = (o: {
  body: () => RigPose;
  side?: 'left';
  to: number;
  kneeling?: boolean;
}): PullRecipe => ({
  body: o.body,
  side: o.side,
  lift: [0.04, -0.03],
  protract: [0.02, -0.01],
  free: STANDING_THIGH,
  arms: (pose, { pull }) => {
    for (const side of o.side ? (['L'] as const) : SIDES) {
      swingArm(pose, side, lerp(50, o.to, pull), lerp(0.21, 0.3, pull), 8);
      setGrip(pose, side, SWEEP_THUMBS, pull);
    }
  },
  gear: (eq, pose, { pull }) => {
    if (o.kneeling) mat(eq);
    wristCuffs(
      eq,
      pose,
      o.side ? { L: bareTower(eq, pull).high } : bareColumns(eq, pose, 2.1, 0.7),
    );
  },
});

// ---------------------------------------------------------------------------
// Straight-arm sweeps
// ---------------------------------------------------------------------------

type ArmSweep = {
  from?: number;
  to?: number;
  x: number | readonly [number, number];
  lean?: number;
  z?: number;
  grip?: PullRecipe['grip'];
  holdAt?: number;
  waves?: PullRecipe['waves'];
  gear: PullRecipe['gear'];
};
const armSweep =
  ({
    from = 46,
    to = -84,
    x,
    lean = 0.34,
    z = -0.2,
    grip = 'pronated',
    holdAt,
    waves,
    gear,
  }: ArmSweep): Move =>
  () => ({
    body: () => standing({ y: 0.87 - lean * 0.06, z, lean, footZ: z + 0.05 }),
    lift: [0.04, -0.03],
    protract: [0.02, -0.01],
    holdAt,
    waves,
    grip,
    arms: (pose, { pull }) =>
      SIDES.forEach((side) => {
        const at = typeof x === 'number' ? x : lerp(x[0], x[1], pull);
        swingArm(pose, side, lerp(from, to, pull), at, 8);
      }),
    gear,
  });

/** Poles planted tall, the trunk drops on to them and the hands whip past the thighs. */
const doublePole: Move = () => ({
  body: ({ pull }) => {
    const drop = smoothstep(pull, 0.05, 0.75);
    return standing({
      y: lerp(0.885, 0.76, drop),
      z: lerp(-0.1, -0.34, drop),
      lean: lerp(0.08, 0.95, drop),
      footZ: -0.1,
      stance: 0.13,
    });
  },
  grip: SWEEP_THUMBS,
  lift: [0.03, -0.03],
  protract: [0.02, -0.02],
  arms: (pose, { pull }) =>
    SIDES.forEach((side) => {
      const deg = lerp(18, -148, smoothstep(pull, 0.2, 1));
      swingArm(pose, side, deg, 0.23, lerp(70, 12, pull));
    }),
  gear: (eq, pose) => postBand(eq, pose, 2.05, 0.85),
});

/** Deep hinge with the band drawing long arms overhead, then up to a tall lockout. */
const bandTractionHinge: Move = () => ({
  body: ({ pull }) =>
    standing({
      y: lerp(0.8, 0.87, pull),
      z: lerp(-0.42, -0.24, pull),
      lean: lerp(1.0, 0.06, pull),
      footZ: -0.22,
    }),
  grip: SWEEP_THUMBS,
  lift: [0.05, -0.03],
  protract: [0.02, -0.01],
  arms: (pose, { pull }) =>
    SIDES.forEach((side) => swingArm(pose, side, lerp(30, -88, pull), lerp(0.2, 0.27, pull), 4)),
  gear: (eq, pose) => postBand(eq, pose, 2.08, 0.75),
});

const inclinePullover: Move = () => ({
  ...inclineRowRecipe({ posture: 'chest_supported_incline_row', equip: 'dumbbells' }),
  path: undefined,
  grip: 'pronated',
  lift: [0.045, -0.03],
  protract: [0.03, 0],
  arms: (pose, { pull }) =>
    SIDES.forEach((side) => swingArm(pose, side, lerp(38, -108, pull), 0.25, 8)),
  gear: (eq, pose, { pull }) => {
    inclineBench(eq);
    cableBar(eq, pose, pull, 'high');
  },
});

const highElbowCatch: Move = () => ({
  side: 'left',
  body: () => standing({ y: 0.8, z: -0.4, lean: 1.1, footZ: -0.36 }),
  path: [
    [0.18, 1.12, 0.4],
    [0.32, 0.66, 0.1],
    [0.34, 0.74, -0.4],
  ],
  pole: [
    [0.7, 0.7, 0.1],
    [0.5, 0.86, 0],
  ],
  protract: [0.02, -0.01],
  lift: [0.045, -0.02],
  grip: 'pronated',
  free: { at: [0.17, 0.6, -0.1], flat: true, pole: [0.95, 0.1, -0.2] },
  gear: (eq, pose, { pull }) => cableHandle(eq, pose, pull, 'chest', 'L'),
});

export const CABLE_MOVES = {
  overhead_pull_apart: overheadPullApart,
  underhand_pull_apart: underhandPullApart,
  diagonal_pull_apart: diagonalPullApart,
  behind_neck_pull_apart: behindNeckPullApart,
  high_to_low_face_pull: highToLowFacePull,
  rope_face_to_y: ropeFaceToY,
  cable_y_raise: cableY(),
  cable_y_hold: cableY(1),
  band_y_press: bandYPress,
  cuffed_rear_delt: cuffedRearDelt,
  band_scapular_glide: bandScapularGlide,

  kneeling_kayak: kneelingKayak,
  kneeling_rope_row: kneelingRope(false),
  kneeling_high_rope_row: kneelingRope(true),
  kneeling_underhand_row: kneelingUnderhand,
  kneeling_hip_pocket_row: hipPocketRow,
  kneeling_pull_around: diagonalPullAround,
  kneeling_rope_shrug: kneelingRopeShrug,
  catch_up_swim: catchUpSwim,

  kneeling_cross_body: () => ({
    ...downBase,
    side: 'right',
    body: () => halfKneeling(-0.06, 0),
    grip: [
      [-0.3, 0.2, -0.93],
      [0, 0, -1],
    ],
    path: [
      [-0.08, 1.35, 0.16],
      [0.2, 1.14, 0.22],
      [0.29, 0.88, 0.02],
    ],
    pole: OUT,
    free: KNEE_HAND,
    gear: (eq, pose, { pull }) => {
      mat(eq);
      cableHandle(eq, pose, pull, 'high');
    },
  }),
  tall_kneeling_crossed: () => ({
    ...downBase,
    body: () => tallKneeling(0, 0),
    grip: [
      [-0.2, 0.2, -1],
      [0, 0, -1],
    ],
    path: crossingPath,
    pole: OUT,
    gear: (eq, pose) => {
      mat(eq);
      dualCables(eq, pose, 2.12, 0.72, true);
    },
  }),
  kneeling_straight_arm_bar: () => ({
    body: () => halfKneeling(-0.2, 0.08),
    lift: [0.04, -0.03],
    protract: [0.02, -0.01],
    grip: 'pronated',
    arms: (pose, { pull }) =>
      SIDES.forEach((side) => swingArm(pose, side, lerp(58, -36, pull), 0.24, 8)),
    gear: (eq, pose, { pull }) => {
      mat(eq);
      cableBar(eq, pose, pull, 'high');
    },
  }),
  kneeling_wide_arc: () => ({
    ...downBase,
    body: () => tallKneeling(0, 0),
    grip: 'pronated',
    path: FRONTAL,
    pole: FRONTAL_POLE,
    gear: (eq, pose) => {
      mat(eq);
      dualCables(eq, pose, 2.12, 0.3);
    },
  }),
  kneeling_cuffed_prayer: () =>
    cuffedPrayer({ body: () => tallKneeling(-0.2, 0.26), to: -98, kneeling: true }),
  kneeling_cloth_pulldown: clothPulldown(true),
  kneeling_band_traction: () => ({
    body: () => tallKneeling(0, 0),
    holdAt: 0,
    lift: [0.04, 0],
    protract: [0, 0],
    grip: 'neutral',
    path: [
      [0.2, 1.42, 0.1],
      [0.2, 1.42, 0.1],
    ],
    pole: OUT,
    gear: (eq, pose) => {
      mat(eq);
      postBand(eq, pose, 2.12, 0.5);
    },
  }),

  thoracic_one_arm_pulldown: () => ({
    ...downBase,
    side: 'left',
    body: ({ pull }) => turnChest(benchSeat(0.08, -0.06 * pull, 'floor'), -0.3),
    grip: 'pronated',
    path: [
      [0.4, 1.33, 0.2],
      [0.5, 1.1, 0.24],
      [0.34, 0.86, 0.13],
    ],
    pole: OUT,
    free: SEATED_HAND,
    gear: (eq, pose) => {
      seat(eq);
      oneColumn(eq, pose, 'L', 2.1, 0.5);
    },
  }),
  braced_iliac_pulldown: () => ({
    ...downBase,
    side: 'left',
    body: seatLean(0.06, 0.02),
    grip: 'neutral',
    path: [
      [0.19, 1.34, 0.3],
      [0.21, 1.1, 0.36],
      [0.22, 0.84, 0.2],
    ],
    pole: FRONT,
    free: { at: [0.17, 0.74, 0.3], flat: true, pole: [0.95, -0.2, -0.2] },
    gear: (eq, pose, { pull }) => {
      padSeat(eq);
      cableHandle(eq, pose, pull, 'high', 'L');
    },
  }),
  dual_sagittal_pulldown: () => ({
    ...downBase,
    body: seatLean(0.03, -0.04),
    grip: 'neutral',
    path: [
      [0.2, 1.34, 0.3],
      [0.22, 1.1, 0.36],
      [0.22, 0.86, 0.22],
    ],
    pole: FRONT,
    gear: (eq, pose) => {
      padSeat(eq);
      dualCables(eq, pose, 2.12, 0.85);
    },
  }),
  wide_frontal_pulldown: () => ({
    ...downBase,
    body: seatLean(0, -0.03),
    grip: 'pronated',
    path: FRONTAL,
    pole: FRONTAL_POLE,
    gear: (eq, pose) => {
      seat(eq);
      dualCables(eq, pose, 2.12, 0.26);
    },
  }),
  side_on_pulldown: () => ({
    ...downBase,
    side: 'left',
    body: seatLean(0, 0),
    grip: 'pronated',
    path: [
      [0.52, 1.24, 0.09],
      [0.55, 1.06, 0.09],
      [0.36, 0.88, 0.09],
    ],
    pole: FRONTAL_POLE,
    free: SEATED_HAND,
    gear: (eq, pose) => {
      seat(eq);
      oneColumn(eq, pose, 'L', 2.1, 0.2);
    },
  }),
  overhead_pull_around: () => ({
    ...downBase,
    side: 'left',
    body: ({ pull }) => turnChest(benchSeat(0.08, 0, 'floor'), lerp(-0.25, 0.05, pull)),
    grip: 'pronated',
    path: [
      [0.0, 1.38, 0.24],
      [0.44, 1.22, 0.24],
      [0.36, 0.88, 0.1],
    ],
    pole: OUT,
    free: SEATED_HAND,
    gear: (eq, pose) => {
      seat(eq);
      oneColumn(eq, pose, 'L', 2.1, 0.6, true);
    },
  }),
  frontal_adduction_hold: () => ({
    ...downBase,
    holdAt: 0.86,
    body: seatLean(0, -0.02),
    grip: 'pronated',
    path: FRONTAL,
    pole: FRONTAL_POLE,
    gear: (eq, pose) => {
      seat(eq);
      dualCables(eq, pose, 2.12, 0.26);
    },
  }),
  top_half_pulldown: () => ({
    ...downBase,
    body: seatLean(-0.04, -0.08),
    grip: 'pronated',
    path: [
      [0.42, 1.41, 0.17],
      [0.42, 1.17, 0.21],
    ],
    pole: [
      [0.8, -0.5, -0.25],
      [0.8, -0.55, -0.2],
    ],
    gear: (eq, pose, { pull }) => {
      padSeat(eq);
      cableBar(eq, pose, pull * 0.5, 'high', { overhead: true, wide: 1.25 });
    },
  }),
  cloth_pulldown: clothPulldown(false),

  braced_standing_pulldown: () => ({
    ...downBase,
    side: 'right',
    body: () => standing({ y: 0.86, z: 0.46, lean: 0.08, stance: 0.15, footZ: 0.42 }),
    grip: 'neutral',
    path: [
      [0.19, 1.76, 0.64],
      [0.21, 1.42, 0.76],
      [0.23, 1.06, 0.56],
    ],
    pole: FRONT,
    free: { at: [0.33, 1.32, 1.0], pole: [0.6, -0.8, -0.1] },
    gear: (eq, pose, { pull }) => cableHandle(eq, pose, pull, 'high'),
  }),
  incline_pullover: inclinePullover,
  wide_straight_arm: armSweep({
    x: 0.44,
    gear: (eq, pose, { pull }) => cableBar(eq, pose, pull, 'high', { wide: 1.35 }),
  }),
  v_bar_straight_arm: armSweep({
    x: 0.1,
    to: -50,
    gear: (eq, pose, { pull }) => cableV(eq, pose, pull, 'high'),
  }),
  band_lower_trap_sweep: armSweep({
    x: [0.22, 0.3],
    from: 24,
    to: -92,
    lean: 0.04,
    z: -0.14,
    waves: slowReturn,
    grip: SWEEP_THUMBS,
    gear: (eq, pose) => postBand(eq, pose, 1.85, 0.9),
  }),
  band_sweep_hold: armSweep({
    x: 0.25,
    to: -80,
    lean: 0.1,
    z: -0.16,
    holdAt: 1,
    gear: (eq, pose) => postBand(eq, pose, 2.05, 0.75),
  }),
  cuffed_dual_prayer: () =>
    cuffedPrayer({ body: () => standing({ y: 0.83, z: -0.3, lean: 0.6, footZ: -0.24 }), to: -104 }),
  cuffed_left_prayer: () =>
    cuffedPrayer({
      body: () => standing({ y: 0.85, z: -0.22, lean: 0.34, footZ: -0.17 }),
      side: 'left',
      to: -98,
    }),
  high_elbow_catch: highElbowCatch,
  double_pole_drive: doublePole,
  band_traction_hinge: bandTractionHinge,
} satisfies Record<string, Move>;
