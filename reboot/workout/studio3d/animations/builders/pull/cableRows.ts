import * as THREE from 'three';
import { transformPoseWorld } from '@/reboot/workout/studio3d/animations/builders/common';
import { placeBlocks } from '@/reboot/workout/studio3d/animations/builders/lower/shared';
import { paddle, turnChest } from '@/reboot/workout/studio3d/animations/builders/pull/cables';
import {
  bareTower,
  neutralBar,
  oneColumn,
  SIDES,
  sign,
  slowReturn,
  wristCuffs,
  type Side,
} from '@/reboot/workout/studio3d/animations/builders/pull/gear';
import { RIM_X, rimBar } from '@/reboot/workout/studio3d/animations/builders/pull/rows';
import {
  machineRowRecipe,
  type MachineRowLine,
} from '@/reboot/workout/studio3d/animations/builders/pullCables';
import {
  seatedCableRecipe,
  standingCableRecipe,
} from '@/reboot/workout/studio3d/animations/builders/pullCableRows';
import {
  benchSeat,
  cableBar,
  cableHandle,
  cableRope,
  cableV,
  dualCables,
  holdWeight,
  postBand,
  standing,
  trunk,
  v,
  type PullRecipe,
  type TowerPulley,
  type Vec,
} from '@/reboot/workout/studio3d/animations/builders/pullRecipe';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { aimArm, aimLeg, positionBandBetween } from '@/reboot/workout/studio3d/poseHelpers';
import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

/** Rows on machines, cables and bands, and shrugs with straight arms. */

const { lerp, smoothstep } = THREE.MathUtils;

type Move = () => PullRecipe;
type Path = NonNullable<PullRecipe['path']>;
type Poles = readonly [Vec, Vec];

const TUCK: Poles = [
  [0.35, -0.6, -0.7],
  [0.15, -0.25, -0.95],
];
const MID: Poles = [
  [0.6, -0.35, -0.7],
  [0.62, -0.15, -0.77],
];
const WIDE: Poles = [
  [0.9, 0.05, -0.4],
  [0.9, 0.08, -0.42],
];
const REACH = { protract: [0.045, -0.03], reach: 0.51 } as const satisfies Partial<PullRecipe>;

// ---------------------------------------------------------------------------
// Chest-supported machine rows
// ---------------------------------------------------------------------------

const machine =
  (machineLine: MachineRowLine, change: Partial<PullRecipe>, grip?: 'pronated'): Move =>
  () => ({
    ...machineRowRecipe({
      posture: 'machine_row',
      equip: 'none',
      machineLine,
      grip: grip ?? 'neutral',
    }),
    ...change,
  });

// ---------------------------------------------------------------------------
// Seated cable rows
// ---------------------------------------------------------------------------

const SEAT_Z = -0.16;
const THIGH = { at: [0.16, 0.615, 0.12], flat: true, pole: [0.9, -0.1, -0.4] } as const;

const footPlate = (eq: EquipmentSet) => {
  eq.flatBench.visible = true;
  eq.cableFootPlate.visible = true;
};

type OneArm = {
  side: 'left' | 'right';
  path: Path;
  pole?: Poles;
  grip?: PullRecipe['grip'];
  pulley: TowerPulley;
  /** Turn of the chest toward the reaching side, at the stretch and at the finish. */
  wrap?: readonly [number, number];
  cuff?: boolean;
};

const seatedOneArm =
  ({ side, path, pole = TUCK, grip = 'thumbs_up', pulley, wrap = [0, 0], cuff }: OneArm): Move =>
  () => {
    const hand: Side = side === 'left' ? 'L' : 'R';
    return {
      ...REACH,
      reach: wrap[0] ? undefined : REACH.reach,
      side,
      path,
      pole,
      grip,
      free: THIGH,
      body: ({ pull }) =>
        turnChest(
          benchSeat(SEAT_Z, 0.14 - 0.16 * pull, 'plate'),
          -sign(hand) * lerp(wrap[0], wrap[1], pull),
        ),
      gear: (eq, pose, { pull }) => {
        footPlate(eq);
        if (cuff) wristCuffs(eq, pose, { [hand]: bareTower(eq, pull)[pulley] });
        else cableHandle(eq, pose, pull, pulley, hand);
      },
    };
  };

/** The arm starts wrapped across the breastbone and sweeps round to its own flank. */
const aroundTo = (y: readonly [number, number, number], end: number): Path => [
  [-0.15, y[0], 0.26],
  [0.22, y[1], 0.24],
  [end, y[2], -0.14],
];

const seatedDual = (change: Partial<PullRecipe>, y: number, crossed = false): Move => {
  return () => ({
    ...REACH,
    body: ({ pull }) => benchSeat(SEAT_Z, 0.14 - 0.18 * pull, 'floor'),
    grip: 'thumbs_up',
    pole: MID,
    ...change,
    gear: (eq, pose) => {
      eq.flatBench.visible = true;
      dualCables(eq, pose, y, 1, crossed);
    },
  });
};

type SeatedBar = Partial<PullRecipe> & {
  path: Path;
  wide?: number;
  pulley?: TowerPulley;
  effort?: number;
};
const seatedBar =
  ({ wide = 1, pulley = 'waist', effort = 1, ...change }: SeatedBar): Move =>
  () => ({
    ...REACH,
    body: ({ pull }) => benchSeat(SEAT_Z, 0.17 - 0.22 * pull, 'plate'),
    grip: 'pronated',
    pole: TUCK,
    ...change,
    gear: (eq, pose, { pull }) => {
      footPlate(eq);
      cableBar(eq, pose, pull * effort, pulley, { wide });
    },
  });

const still = (lean: number): PullRecipe['body'] => {
  return () => benchSeat(SEAT_Z, lean, 'plate');
};

/** Back facing a bench, feet flat, as on a kitchen chair, with a band at chest height. */
const chairRow = (side: 'right' | 'alternating'): Move => {
  return () => ({
    ...REACH,
    side,
    body: () => benchSeat(SEAT_Z, 0.02, 'floor'),
    grip: 'thumbs_up',
    pole: TUCK,
    path: [
      [0.19, 0.88, 0.34],
      [0.27, 0.74, -0.22],
    ],
    free: THIGH,
    gear: (eq, pose) => {
      eq.flatBench.visible = true;
      postBand(eq, pose, 0.95, 0.95, { side: side === 'right' ? 'R' : 'both' });
    },
  });
};

/** Hands stay on long arms until the trunk has swung back, then draw in. */
function strokeArms(pose: RigPose, pull: number, target: THREE.Vector3, x: number, end: Vec) {
  const draw = smoothstep(pull, 0.45, 1);
  for (const side of SIDES) {
    const s = sign(side);
    pose[`shoulderProtract${side}`] = lerp(0.045, -0.03, smoothstep(pull, 0.3, 1));
    const { shoulder } = solveRig(pose)[side];
    const long = v(s * x, target.y, target.z)
      .sub(shoulder)
      .setLength(0.512)
      .add(shoulder);
    long.x = s * x;
    const near = v(s * end[0], pose.ribcage.y + end[1], pose.ribcage.z + end[2]);
    pose[`hand${side}`] = long.lerp(near, draw);
    pose[`elbowPole${side}`] = v(s * 0.35, -0.45, -0.8).normalize();
  }
}

const dryRowing: Move = () => ({
  body: ({ pull }) => benchSeat(SEAT_Z, lerp(0.42, -0.3, smoothstep(pull, 0, 0.75)), 'plate'),
  grip: 'pronated',
  arms: (pose, { pull }) => strokeArms(pose, pull, v(0, 0.76, 0.98), 0.3, [0.3, -0.16, 0.17]),
  gear: (eq, pose, { pull }) => {
    footPlate(eq);
    cableBar(eq, pose, pull, 'waist', { wide: 1.15 });
  },
});

/** Sitting on the mat with the band round the soles, swinging from the hips like in a boat. */
const bandRowing: Move = () => ({
  body: ({ pull }) => {
    const lean = lerp(0.5, -0.28, smoothstep(pull, 0, 0.75));
    const pose = trunk({ y: 0.125, z: -0.42, lean });
    aimLeg(pose, 'L', v(0.06, 0.08, 1), v(0.02, -0.12, 1), v(0, 1, 0.15));
    aimLeg(pose, 'R', v(-0.06, 0.08, 1), v(-0.02, -0.12, 1), v(0, 1, 0.15));
    return pose;
  },
  grip: 'pronated',
  arms: (pose, { pull }) => strokeArms(pose, pull, v(0, 0.36, 0.7), 0.13, [0.13, -0.14, 0.17]),
  gear: (eq, pose) => {
    eq.floorMat.visible = true;
    const sole = (foot: THREE.Vector3) => foot.clone().add(v(0, 0.07, 0.015));
    positionBandBetween(eq.use('resistanceBand'), [
      pose.handL,
      sole(pose.footL),
      sole(pose.footR),
      pose.handR,
    ]);
  },
});

/** Legs push, hips open, arms finish; back in the opposite order. */
const standingRowing: Move = () => ({
  body: ({ pull }) => {
    const legs = smoothstep(pull, 0, 0.55);
    const hips = smoothstep(pull, 0.25, 0.75);
    return standing({
      y: lerp(0.6, 0.875, legs),
      z: lerp(-0.34, -0.1, (legs + hips) / 2),
      lean: lerp(0.72, -0.1, hips),
      stance: 0.16,
      footZ: -0.04,
    });
  },
  grip: 'thumbs_up',
  arms: (pose, { pull }) => strokeArms(pose, pull, v(0, 0.75, 1.0), 0.19, [0.29, -0.2, -0.1]),
  gear: (eq, pose) => postBand(eq, pose, 0.75, 1.1),
});

// ---------------------------------------------------------------------------
// Standing cable and band rows
// ---------------------------------------------------------------------------

/** Split stance with the foot opposite the working arm in front. */
const splitFor = (side: 'left' | 'right', lean = 0.12): RigPose => {
  const pose = standing({ y: 0.82, z: -0.08, lean, stance: 0.13, frontL: 0.22, backR: -0.32 });
  if (side === 'right') return pose;
  const { footL, footR, footForwardR } = pose;
  pose.footL = v(0.13, 0, footR.z);
  pose.footR = v(-0.13, 0, footL.z);
  pose.footForwardL = footForwardR?.clone().setX(-footForwardR.x);
  pose.footForwardR = undefined;
  return pose;
};
const FREE = { at: [0.24, 0.88, 0], pole: [0.95, 0, -0.3] } as const;

type StandingOneArm = {
  side: 'left' | 'right';
  path: Path;
  pole: Poles;
  pulley: TowerPulley;
  lean?: number;
  reach?: number;
  wrap?: readonly [number, number];
  lift?: PullRecipe['lift'];
};
const standingOneArm =
  ({ side, path, pole, pulley, lean, reach, wrap = [0, 0], lift }: StandingOneArm): Move =>
  () => ({
    side,
    protract: REACH.protract,
    reach,
    lift: lift ?? [0.02, -0.015],
    grip: 'thumbs_up',
    path,
    pole,
    free: FREE,
    body: ({ pull }) =>
      turnChest(splitFor(side, lean), (side === 'left' ? -1 : 1) * lerp(wrap[0], wrap[1], pull)),
    gear: (eq, pose, { pull }) => cableHandle(eq, pose, pull, pulley, side === 'left' ? 'L' : 'R'),
  });

/** Blade first, then the elbow; the return undoes them one after the other. */
const twoStageRow: Move = () => ({
  side: 'right',
  body: () => splitFor('right', 0.04),
  grip: 'thumbs_up',
  free: FREE,
  arms: (pose, { pull }) => {
    const set = smoothstep(pull, 0.02, 0.38);
    const row = smoothstep(pull, 0.45, 1);
    pose.shoulderProtractR = lerp(0.045, -0.035, set);
    pose.shoulderLiftR = lerp(0.015, -0.02, set);
    const { shoulder } = solveRig(pose).R;
    const long = shoulder.clone().add(v(0, -0.12, 0.5).setLength(0.512));
    pose.handR = long.lerp(v(-0.26, 0.98, -0.1), row);
    pose.elbowPoleR = v(-0.3, -0.45, -0.85).normalize();
  },
  gear: (eq, pose) => postBand(eq, pose, 1.15, 1.0, { side: 'R' }),
});

const bowDraw: Move = () => ({
  side: 'right',
  body: ({ pull }) =>
    turnChest(
      standing({ y: 0.83, z: -0.1, lean: 0.02, stance: 0.12, frontL: 0.2, backR: -0.32 }),
      lerp(0.1, -0.85, pull),
    ),
  protract: [0.045, -0.035],
  lift: [0, 0.01],
  grip: 'thumbs_up',
  path: [
    [0.09, 1.36, 0.36],
    [0.2, 1.42, 0.12],
    [0.15, 1.44, 0.03],
  ],
  pole: [
    [0.8, 0.2, -0.5],
    [0.55, 0.12, -0.83],
  ],
  free: { at: [0.13, 1.36, 0.34], pole: [0.8, -0.5, -0.2] },
  gear: (eq, pose, { pull }) => cableHandle(eq, pose, pull, 'chest'),
});

const wideDual = (o: { holdAt?: number; stagger?: boolean }): Move => {
  return () => ({
    ...REACH,
    holdAt: o.holdAt,
    body: () =>
      o.stagger
        ? standing({ y: 0.84, z: -0.08, lean: 0.06, stance: 0.15, frontL: 0.14, backR: -0.22 })
        : standing({ y: 0.86, z: -0.08, lean: 0.03 }),
    grip: 'pronated',
    path: [
      [0.24, 1.2, 0.4],
      [0.46, 1.19, -0.02],
    ],
    pole: WIDE,
    gear: (eq, pose) => dualCables(eq, pose, 1.28, 0.9),
  });
};

const kayak: Move = () =>
  paddle(
    { y: 1.26, z: 0.24, drop: 0.42, back: 0.3 },
    ({ l, r }) =>
      turnChest(standing({ y: 0.85, z: -0.14, lean: 0.14, stance: 0.2 }), 0.45 * (l - r)),
    'high',
  );

// ---------------------------------------------------------------------------
// Shrugs
// ---------------------------------------------------------------------------

/** Straight arms hung at `angle` from vertical; the hands ride exactly with the shoulders. */
function hangArms(pose: RigPose, sides: readonly Side[], out: number, ahead: number) {
  for (const side of sides) {
    const dir = v(sign(side) * out, -1, ahead).normalize();
    aimArm(pose, side, dir, dir);
  }
}

type Shrug = {
  side?: 'left';
  out: number;
  ahead: number;
  body?: PullRecipe['body'];
  lift?: PullRecipe['lift'];
  grip?: PullRecipe['grip'];
  holdAt?: number;
  gear: PullRecipe['gear'];
};
const shrug =
  ({
    side,
    out,
    ahead,
    body,
    lift = [-0.034, 0.055],
    grip = 'hammer',
    holdAt,
    gear,
  }: Shrug): Move =>
  () => ({
    side,
    holdAt,
    body: body ?? (() => standing({ y: 0.885, z: 0, lean: 0.02 })),
    protract: [0.015, -0.03],
    lift,
    grip,
    free: { at: [0.27, 0.84, 0], pole: [0.95, 0, -0.3] },
    arms: (pose) => hangArms(pose, side ? ['L'] : SIDES, out, ahead),
    gear,
  });

/** Small dip at the hips, a snap to tall, then the shoulders fly up. */
const snapBody =
  (y: number, lean: number): PullRecipe['body'] =>
  ({ pull }) => {
    const drive = smoothstep(pull, 0, 0.6);
    return standing({
      y: lerp(y, 0.885, drive),
      z: lerp(-0.1, 0, drive),
      lean: lerp(lean, -0.02, drive),
      footZ: 0.02,
      stance: 0.16,
    });
  };

const barOverBlocks: PullRecipe['gear'] = (eq, pose) => {
  const block = { z: 0.13, top: 0.56, width: 0.24, depth: 0.42 };
  holdWeight(eq, pose, 'barbell', SIDES);
  placeBlocks(eq, [
    { x: 0.66, ...block },
    { x: -0.66, ...block },
  ]);
};

/** Mid-thigh pull from blocks with a very wide grip, finished with a shrug. */
const snatchRackPull: Move = () => ({
  ...shrug({
    out: 0.93,
    ahead: 0.24,
    grip: 'pronated',
    body: ({ pull }) => {
      const drive = smoothstep(pull, 0, 0.65);
      return standing({
        y: lerp(0.8, 0.885, drive),
        z: lerp(-0.12, 0, drive),
        lean: lerp(0.42, -0.03, drive),
        footZ: 0.02,
        stance: 0.16,
      });
    },
    gear: barOverBlocks,
  })(),
  lift: [-0.03, 0.05],
});
const bearHugShrug: Move = () => {
  const bagAt = (pose: RigPose) => v(0, pose.ribcage.y - 0.08 + pose.shoulderLiftL! * 0.9, 0.24);
  return {
    body: () => standing({ y: 0.875, z: -0.02, lean: -0.06, stance: 0.19 }),
    protract: [0.04, 0.02],
    lift: [-0.034, 0.055],
    pole: [
      [0.9, -0.4, 0.1],
      [0.9, -0.4, 0.1],
    ],
    arms: (pose) => {
      for (const side of SIDES) {
        const s = sign(side);
        pose[`hand${side}`] = bagAt(pose).add(v(s * 0.05, side === 'L' ? 0.05 : -0.05, 0.135));
        pose[`handPosture${side}`] = 'flat';
        pose[`handPalmNormal${side}`] = v(0, 0, 1);
        pose[`handForward${side}`] = v(-s, 0, 0);
      }
    },
    gear: (eq, pose) => {
      const { root } = eq.use('sandbag');
      root.position.copy(bagAt(pose));
      root.quaternion.setFromUnitVectors(v(1, 0, 0), v(0, 1, 0));
    },
  };
};

/** Turned round so that the low cable comes up behind the thighs. */
const behindBackCable: Move = () => ({
  body: () => standing({ y: 0.885, z: 0, lean: 0.03 }),
  protract: [0, -0.04],
  lift: [-0.03, 0.05],
  grip: 'pronated',
  path: [
    [0.24, 0.79, -0.17],
    [0.24, 0.98, -0.2],
  ],
  pole: [
    [0.6, 0.1, -0.8],
    [0.75, 0.35, -0.6],
  ],
  gear: (eq, pose, { pull }) => {
    Object.assign(pose, transformPoseWorld(pose, 0, 0, 0.02, Math.PI));
    cableBar(eq, pose, pull * 0.5, 'floor');
  },
});

export const CABLE_ROW_MOVES = {
  machine_diverging_row: machine(
    'wide',
    {
      path: [
        [0.27, 1.0, 0.61],
        [0.5, 0.99, 0.18],
      ],
    },
    'pronated',
  ),
  machine_retraction_partial: machine(
    'wide',
    {
      protract: [0.01, -0.034],
      path: [
        [0.39, 1.02, 0.4],
        [0.43, 1.02, 0.19],
      ],
    },
    'pronated',
  ),
  machine_clavicle_row: machine(
    'wide',
    {
      lift: [0.02, -0.01],
      path: [
        [0.36, 1.08, 0.57],
        [0.42, 1.08, 0.2],
      ],
      pole: [
        [0.88, 0.05, -0.35],
        [0.88, 0.05, -0.45],
      ],
    },
    'pronated',
  ),
  machine_35_degree_row: machine('mid', {
    path: [
      [0.27, 0.95, 0.61],
      [0.37, 0.88, 0.16],
    ],
    pole: MID,
  }),

  seated_iliac_one_arm: seatedOneArm({
    side: 'right',
    pulley: 'middle',
    path: [
      [0.18, 0.88, 0.36],
      [0.22, 0.65, -0.22],
    ],
  }),
  seated_thoracic_one_arm: seatedOneArm({
    side: 'right',
    pulley: 'chest',
    grip: 'pronated',
    pole: [
      [0.7, -0.3, -0.6],
      [0.7, -0.25, -0.65],
    ],
    path: [
      [0.24, 1.0, 0.34],
      [0.42, 0.86, -0.08],
    ],
  }),
  seated_x_pull: seatedDual(
    {
      reach: undefined,
      path: [
        [-0.07, 0.94, 0.31],
        [0.22, 0.9, 0.18],
        [0.38, 0.86, -0.12],
      ],
    },
    0.95,
    true,
  ),
  seated_supinated_wide: seatedBar({
    grip: 'supinated',
    wide: 1.2,
    path: [
      [0.37, 0.8, 0.38],
      [0.37, 0.73, -0.02],
    ],
    pole: MID,
  }),
  seated_wide_neutral: () => ({
    ...REACH,
    body: ({ pull }) => benchSeat(SEAT_Z, 0.17 - 0.2 * pull, 'plate'),
    grip: 'thumbs_up',
    pole: MID,
    path: [
      [0.36, 0.88, 0.36],
      [0.36, 0.84, -0.02],
    ],
    gear: (eq, pose, { pull }) => {
      footPlate(eq);
      neutralBar(eq, pose, pull, 'waist');
    },
  }),
  seated_supinated_narrow: seatedBar({
    grip: 'supinated',
    path: [
      [0.12, 0.76, 0.42],
      [0.12, 0.67, -0.02],
    ],
  }),
  chair_one_arm_band_row: chairRow('right'),
  chair_alternating_band_row: chairRow('alternating'),
  seated_iliac_pull_around: seatedOneArm({
    side: 'right',
    pulley: 'middle',
    wrap: [0.42, 0],
    path: aroundTo([0.88, 0.76, 0.65], 0.25),
  }),
  seated_thoracic_pull_around: seatedOneArm({
    side: 'left',
    pulley: 'chest',
    wrap: [0.5, 0],
    path: aroundTo([1.0, 0.95, 0.84], 0.36),
    pole: MID,
  }),
  seated_converging_dual_row: seatedDual(
    {
      path: [
        [0.09, 0.88, 0.38],
        [0.42, 0.8, -0.12],
      ],
    },
    0.95,
  ),
  seated_alternating_dual_row: seatedDual(
    {
      side: 'alternating',
      body: () => benchSeat(SEAT_Z, 0.03, 'floor'),
      path: [
        [0.2, 0.88, 0.36],
        [0.34, 0.78, -0.16],
      ],
    },
    0.95,
  ),
  seated_cuffed_iliac: seatedOneArm({
    side: 'right',
    pulley: 'middle',
    cuff: true,
    path: [
      [0.18, 0.88, 0.36],
      [0.22, 0.66, -0.2],
    ],
  }),
  seated_cuffed_pull_around: seatedOneArm({
    side: 'left',
    pulley: 'chest',
    cuff: true,
    wrap: [0.45, 0],
    path: aroundTo([0.96, 0.86, 0.72], 0.3),
  }),
  seated_cable_shrug: () => ({
    body: still(0.03),
    protract: [0.045, -0.035],
    lift: [0, -0.012],
    arms: (pose) =>
      SIDES.forEach((side) => {
        const dir = v(sign(side) * -0.2, -0.22, 0.95).normalize();
        aimArm(pose, side, dir, dir);
        pose[`hand${side}`].x = sign(side) * 0.095;
      }),
    gear: (eq, pose, { pull }) => {
      footPlate(eq);
      cableV(eq, pose, pull * 0.3, 'waist');
    },
  }),
  seated_wide_partial: seatedBar({
    reach: undefined,
    body: still(0),
    wide: 1.25,
    effort: 0.6,
    protract: [0, -0.034],
    path: [
      [0.42, 0.97, 0.2],
      [0.42, 0.97, 0.0],
    ],
    pole: WIDE,
  }),
  seated_stretch_partial: () => ({
    ...seatedCableRecipe({ posture: 'seated_cable_row', equip: 'cable_v' }),
    body: still(0.08),
    protract: [0.045, -0.01],
    path: [
      [0.095, 0.74, 0.44],
      [0.095, 0.73, 0.21],
    ],
  }),
  oar_catch_row: dryRowing,
  mat_band_rowing: bandRowing,
  standing_band_rowing: standingRowing,

  standing_kayak: kayak,
  standing_cross_body_pulldown: standingOneArm({
    side: 'right',
    pulley: 'high',
    lean: 0.08,
    wrap: [0.3, -0.05],
    lift: [0.045, -0.02],
    path: [
      [-0.05, 1.68, 0.18],
      [0.24, 1.38, 0.24],
      [0.29, 1.0, -0.04],
    ],
    pole: [
      [0.7, -0.6, 0.2],
      [0.5, -0.8, -0.35],
    ],
  }),
  low_to_high_rope: () => ({
    ...REACH,
    body: () => standing({ y: 0.84, z: -0.14, lean: 0.12, frontL: 0.02, backR: -0.26 }),
    grip: 'thumbs_up',
    path: [
      [0.05, 0.92, 0.28],
      [0.15, 1.12, 0.16],
      [0.31, 1.25, -0.02],
    ],
    pole: [
      [0.75, -0.1, -0.6],
      [0.88, 0.15, -0.45],
    ],
    gear: (eq, pose, { pull }) => cableRope(eq, pose, pull, 'floor'),
  }),
  high_to_low_one_arm: standingOneArm({
    side: 'right',
    pulley: 'high',
    reach: 0.51,
    lift: [0.035, -0.02],
    path: [
      [0.19, 1.55, 0.36],
      [0.24, 0.94, -0.12],
    ],
    pole: [
      [0.3, -0.75, 0.1],
      [0.2, -0.4, -0.9],
    ],
  }),
  band_wide_pt_row: () => ({
    ...REACH,
    waves: slowReturn,
    body: () => standing({ y: 0.87, z: -0.1, lean: 0.02 }),
    grip: 'pronated',
    path: [
      [0.24, 1.2, 0.38],
      [0.44, 1.2, -0.04],
    ],
    pole: [
      [0.85, -0.3, -0.4],
      [0.82, -0.25, -0.5],
    ],
    gear: (eq, pose) => postBand(eq, pose, 1.25, 1.02),
  }),
  band_two_stage_row: twoStageRow,
  band_row_hold: () => ({
    ...standingCableRecipe({ posture: 'standing_cable_row', equip: 'band_mid' }),
    holdAt: 1,
    body: () => standing({ y: 0.87, z: -0.08, lean: 0.02 }),
  }),
  cable_wide_hold: wideDual({ holdAt: 1 }),
  cable_horizontal_wide: wideDual({ stagger: true }),
  low_sweep_one_arm: standingOneArm({
    side: 'left',
    pulley: 'waist',
    lean: 0.42,
    reach: 0.51,
    path: [
      [0.19, 0.98, 0.5],
      [0.21, 0.78, 0.26],
      [0.25, 0.86, -0.06],
    ],
    pole: TUCK,
  }),
  cable_bow_draw: bowDraw,

  kettlebell_snap_shrug: shrug({
    out: 0.16,
    ahead: 0.06,
    lift: [-0.034, 0.055],
    body: snapBody(0.81, 0.32),
    gear: (eq, pose) => holdWeight(eq, pose, 'kettlebell_dual', SIDES),
  }),
  sandbag_hug_shrug: bearHugShrug,
  crossover_x_shrug: shrug({
    out: 0.42,
    ahead: 0.22,
    gear: (eq, pose) => dualCables(eq, pose, 0.3, 0.55, true),
  }),
  one_arm_cable_shrug: shrug({
    side: 'left',
    out: 0.44,
    ahead: 0.14,
    gear: (eq, pose) => oneColumn(eq, pose, 'L', 0.3, 0.42),
  }),
  snatch_grip_block_pull: snatchRackPull,
  snatch_grip_hold: shrug({
    out: 0.93,
    ahead: 0.14,
    grip: 'pronated',
    holdAt: 1,
    lift: [0.02, 0.02],
    gear: barOverBlocks,
  }),
  plate_rim_shrug: () => ({
    body: () => standing({ y: 0.885, z: 0, lean: 0.02 }),
    protract: [0.015, -0.03],
    lift: [-0.034, 0.055],
    grip: 'pronated',
    pole: [
      [0.3, 0, -0.95],
      [0.3, 0, -0.95],
    ],
    arms: (pose) => {
      for (const side of SIDES) {
        const { shoulder } = solveRig(pose)[side];
        const drop = Math.sqrt(0.516 ** 2 - (RIM_X - Math.abs(shoulder.x)) ** 2 - 0.08 ** 2);
        pose[`hand${side}`].set(sign(side) * RIM_X, shoulder.y - drop, shoulder.z + 0.08);
      }
    },
    gear: rimBar,
  }),
  behind_back_cable_row: behindBackCable,
} satisfies Record<string, Move>;
