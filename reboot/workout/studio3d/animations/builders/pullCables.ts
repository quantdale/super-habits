import type * as THREE from 'three';
import type { PullMotionSpec } from '@/reboot/workout/studio3d/animations/builders/pullMotion';
import {
  benchSeat,
  cableBar,
  cableHandle,
  cableRope,
  cableV,
  cableWideNeutral,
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
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import { PULLDOWN_PIVOT } from '@/reboot/workout/studio3d/equipmentPullProps';
import {
  aimArm,
  positionSeatedMachineArms,
  positionSegmentBetween,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

/** Height of a hand overhead with a long arm, `x` from the middle and `dz` ahead of the shoulder. */
const overhead = (shoulderY: number, x: number, dz: number) =>
  shoulderY + 0.04 + Math.sqrt(0.516 ** 2 - (x - 0.196) ** 2 - dz ** 2);

const HANGING_LIFT = [0.045, -0.018] as const;

/** Thumbs-up at the top of a rope sweep, thumbs forward beside the hips. */
const ROPE_SWEEP = [
  [0, 0.6, -0.8],
  [0, 0.3, 0.95],
] as const;

// ---------------------------------------------------------------------------
// Seated pulldowns
// ---------------------------------------------------------------------------

const PULLDOWN_POLES: Record<'wide' | 'close', readonly [Vec, Vec]> = {
  wide: [
    [0.8, -0.5, -0.25],
    [0.8, -0.55, -0.2],
  ],
  close: [
    [0.35, -0.5, 0.75],
    [0.5, -0.8, 0.15],
  ],
};

export function pulldownRecipe(spec: PullMotionSpec): PullRecipe {
  const { equip, width: w = 0.34, style } = spec;
  const seat = (eq: EquipmentSet) => {
    eq.flatBench.visible = true;
    eq.latThighPad.visible = equip !== 'crossover';
  };
  const base = {
    body: ({ pull }) => benchSeat(0.08, -0.04 - 0.16 * pull, 'floor'),
    grip: spec.grip === 'supinated' ? 'supinated' : 'pronated',
    side: spec.sideMode,
    lift: HANGING_LIFT,
    protract: [0, -0.02],
  } satisfies Partial<PullRecipe>;

  if (style === 'lever_machine') {
    // Handles ride on levers, so the hands follow the lever arc.
    const { y: py, z: pz, radius } = PULLDOWN_PIVOT;
    const angle = (pull: number) => 0.21 - pull * 0.68;
    const wide = w > 0.3;
    return {
      ...base,
      body: () => benchSeat(0.08, -0.06, 'floor'),
      arms: (pose, { pull }) => {
        const a = angle(pull);
        for (const side of ['L', 'R'] as const) {
          const s = side === 'L' ? 1 : -1;
          pose[`hand${side}`].set(s * w, py + radius * Math.sin(a), pz + radius * Math.cos(a));
          pose[`elbowPole${side}`].set(s * (wide ? 0.8 : 0.3), -0.55, wide ? -0.2 : 0.5);
          pose[`elbowPole${side}`].normalize();
        }
      },
      gear: (eq, _pose, { pull }) => {
        const station = eq.use('pulldownMachine');
        station.armL.rotation.x = -angle(pull);
        station.armR.rotation.x = -angle(pull);
      },
    };
  }

  const barGear: PullRecipe['gear'] = (eq, pose, { pull }) => {
    seat(eq);
    cableBar(eq, pose, pull, 'high', { overhead: true, wide: Math.max(1, w / 0.35) });
  };

  switch (style) {
    case 'behind_neck':
      return {
        ...base,
        body: () => benchSeat(0.08, 0.12, 'floor'),
        path: [
          [w, 1.38, 0.05],
          [w, 1.13, -0.01],
        ],
        pole: [
          [0.8, -0.55, 0.1],
          [0.7, -0.7, 0.1],
        ],
        gear: barGear,
      };
    case 'lean_back':
      return {
        ...base,
        body: () => benchSeat(0.08, -0.42, 'floor'),
        path: [
          [w, 1.32, 0.1],
          [w, 0.86, 0.07],
        ],
        pole: [
          [0.8, -0.5, -0.25],
          [0.8, -0.4, -0.45],
        ],
        protract: [0.02, -0.03],
        gear: barGear,
      };
    case 'cross_body':
      return {
        ...base,
        body: ({ pull }) => benchSeat(0.08, 0.04 - 0.1 * pull, 'floor'),
        grip: [
          [-0.2, 0.2, -1],
          [0, 0, -1],
        ],
        path: [
          [0.075, 1.36, 0.27],
          [0.24, 1.14, 0.29],
          [0.31, 0.9, 0.1],
        ],
        pole: [
          [0.8, -0.5, 0.2],
          [0.75, -0.65, -0.2],
        ],
        gear: (eq, pose) => {
          seat(eq);
          dualCables(eq, pose, 2.12, 0.72, true);
        },
      };
  }

  if (equip === 'cable_rope') {
    return {
      ...base,
      grip: 'thumbs_up',
      path: [
        [0.06, 1.42, 0.2],
        [0.13, 1.15, 0.27],
        [0.29, 0.9, 0.13],
      ],
      pole: PULLDOWN_POLES.close,
      gear: (eq, pose, { pull }) => {
        seat(eq);
        cableRope(eq, pose, pull, 'high', true);
      },
    };
  }
  if (equip === 'cable_d') {
    return {
      ...base,
      body: ({ pull }) => benchSeat(0.08, -0.02 - 0.08 * pull, 'floor'),
      grip: 'neutral',
      path: [
        [0.18, 1.42, 0.24],
        [0.26, 0.92, 0.13],
      ],
      pole: [
        [0.45, -0.6, 0.4],
        [0.5, -0.8, -0.2],
      ],
      free: { at: [0.25, 0.6, 0.09], pole: [0.95, 0, -0.3] },
      gear: (eq, pose, { pull }) => {
        seat(eq);
        cableHandle(eq, pose, pull, 'high');
      },
    };
  }
  const close = w < 0.24;
  const neutral = spec.grip === 'neutral';
  const x = neutral ? 0.36 : w;
  return {
    ...base,
    grip: neutral ? 'neutral' : base.grip,
    path: [
      [x, overhead(0.92, x, 0.1), 0.17],
      close ? [x, 0.95, 0.2] : [x, x > 0.4 ? 0.99 : 0.95, 0.14],
    ],
    pole: close ? PULLDOWN_POLES.close : PULLDOWN_POLES.wide,
    gear: neutral
      ? (eq, pose, { pull }) => {
          seat(eq);
          cableWideNeutral(eq, pose, pull);
        }
      : barGear,
  };
}

// ---------------------------------------------------------------------------
// Kneeling pulldowns
// ---------------------------------------------------------------------------

export function kneelingPulldownRecipe(spec: PullMotionSpec): PullRecipe {
  const { equip, style, sideMode, width: w = 0.3 } = spec;
  const mat = (eq: EquipmentSet) => {
    eq.floorMat.visible = true;
  };
  const oneArm = sideMode === 'right';
  const base = {
    side: sideMode,
    lift: HANGING_LIFT,
    protract: [0, -0.02],
    grip: 'neutral',
    pole: [
      [0.45, -0.6, 0.4],
      [0.5, -0.8, -0.2],
    ],
    free: { at: [0.23, 0.57, 0.02], pole: [0.95, 0, -0.3] },
  } satisfies Partial<PullRecipe>;

  if (style === 'straight_arm') {
    return {
      body: () => tallKneeling(-0.2, 0.22),
      lift: [0.04, -0.03],
      protract: [0.02, -0.01],
      arms: (pose, { pull }) => {
        for (const side of ['L', 'R'] as const) {
          swingArm(pose, side, 52 - 142 * pull, 0.07 + 0.19 * pull ** 2, 12);
          setGrip(pose, side, ROPE_SWEEP, pull);
        }
      },
      gear: (eq, pose, { pull }) => {
        mat(eq);
        cableRope(eq, pose, pull, 'high');
      },
    };
  }
  if (style === 'half_kneeling' || style === 'iliac') {
    const iliac = style === 'iliac';
    return {
      ...base,
      body: () => (iliac ? halfKneeling(-0.3, 0.16) : halfKneeling(-0.04, 0)),
      path: iliac
        ? [
            [0.19, 1.27, 0.14],
            [0.2, 1.02, 0.12],
            [0.21, 0.83, -0.08],
          ]
        : [
            [0.18, 1.4, 0.14],
            [0.25, 0.93, 0.05],
          ],
      free: { at: iliac ? [0.17, 0.57, 0.02] : [0.17, 0.57, 0.26], flat: true },
      gear: (eq, pose, { pull }) => {
        mat(eq);
        cableHandle(eq, pose, pull, 'high');
      },
    };
  }
  if (equip === 'cable_v') {
    return {
      ...base,
      body: ({ pull }) => tallKneeling(0.02, -0.02 - 0.08 * pull),
      path: [
        [0.095, 1.4, 0.22],
        [0.095, 0.93, 0.22],
      ],
      pole: [
        [0.4, -0.6, 0.65],
        [0.75, -0.65, -0.1],
      ],
      gear: (eq, pose, { pull }) => {
        mat(eq);
        cableV(eq, pose, pull, 'high');
      },
    };
  }
  if (equip === 'band_high') {
    return {
      ...base,
      body: () => tallKneeling(0, 0),
      grip: spec.grip === 'pronated' ? 'pronated' : 'neutral',
      path: oneArm
        ? [
            [0.18, 1.4, 0.16],
            [0.26, 0.92, 0.07],
          ]
        : [
            [w - 0.04, overhead(0.918, w, 0.16), 0.14],
            [w, 0.95, 0.1],
          ],
      gear: (eq, pose) => {
        mat(eq);
        postBand(eq, pose, 2.12, 0.62, { side: oneArm ? 'R' : 'both' });
      },
    };
  }
  if (equip === 'crossover') {
    return {
      ...base,
      body: () => tallKneeling(0, 0),
      path: [
        [0.24, 1.39, 0.17],
        [0.32, 0.98, 0.08],
      ],
      gear: (eq, pose) => {
        mat(eq);
        dualCables(eq, pose, 2.12, 0.85);
      },
    };
  }
  return {
    ...base,
    body: () => tallKneeling(0, 0),
    path: [
      [0.18, 1.4, 0.16],
      [0.25, 0.93, 0.07],
    ],
    gear: (eq, pose, { pull }) => {
      mat(eq);
      cableHandle(eq, pose, pull, 'high');
    },
  };
}

// ---------------------------------------------------------------------------
// Straight-arm pulldowns and swim pulls
// ---------------------------------------------------------------------------

export function straightArmRecipe(spec: PullMotionSpec): PullRecipe {
  const { equip, style, sideMode } = spec;
  if (style === 'swim') {
    // Reach long, bend the elbow high for the catch, then press past the hip.
    return {
      body: () => standing({ y: 0.8, z: -0.4, lean: 1.2, stance: 0.17, footZ: -0.36 }),
      side: sideMode,
      path: [
        [0.18, 1.03, 0.47],
        [0.3, 0.6, 0.12],
        [0.33, 0.72, -0.39],
      ],
      pole: [
        [0.7, 0.7, 0.1],
        [0.5, 0.86, 0],
      ],
      protract: [0.02, -0.01],
      lift: [0.045, -0.02],
      grip: 'pronated',
      gear: (eq, pose) => {
        if (equip === 'crossover') dualCables(eq, pose, 1.02, 0.85);
        else postBand(eq, pose, 1.2, 0.95);
      },
    };
  }
  const deep = style === 'deep_hinge';
  const supinated = spec.grip === 'supinated';
  const bar = equip === 'cable_bar';
  const oneArm = sideMode === 'right';
  const from = deep ? 24 : 46;
  const to = deep ? -98 : bar ? -84 : -100;
  return {
    body: () =>
      deep
        ? standing({ y: 0.8, z: -0.42, lean: 1.08, footZ: -0.36 })
        : standing({ y: 0.85, z: -0.2, lean: 0.34, footZ: -0.15 }),
    side: sideMode,
    lift: [0.04, -0.03],
    protract: [0.02, -0.01],
    free: { at: [0.25, 0.9, -0.12], pole: [0.95, 0, -0.3] },
    arms: (pose, { pull }) => {
      for (const side of oneArm ? (['R'] as const) : (['L', 'R'] as const)) {
        const rope = equip === 'cable_rope';
        const x = rope ? 0.07 + 0.2 * pull ** 2 : bar ? 0.25 : 0.21 + 0.08 * pull;
        swingArm(pose, side, from + (to - from) * pull, x, 10);
        if (bar || equip === 'band_high') setGrip(pose, side, supinated ? 'supinated' : 'pronated');
        else setGrip(pose, side, ROPE_SWEEP, pull);
      }
    },
    gear: (eq, pose, { pull }) => {
      if (bar) cableBar(eq, pose, pull, deep ? 'chest' : 'high');
      else if (equip === 'cable_rope') cableRope(eq, pose, pull, 'high');
      else if (equip === 'band_high') postBand(eq, pose, 2.08, 0.72);
      else cableHandle(eq, pose, pull, 'high');
    },
  };
}

// ---------------------------------------------------------------------------
// Chest-supported machine rows
// ---------------------------------------------------------------------------

/** Row machine with levers from the boom; `upright` turns the handles for a neutral grip. */
function rowMachine(
  eq: EquipmentSet,
  handL: THREE.Vector3,
  handR: THREE.Vector3,
  upright: boolean,
) {
  const mach = eq.use('seatedMachine');
  mach.backPad.visible = false;
  mach.chestPad.visible = true;
  positionSeatedMachineArms(mach, handL, handR, 'row');
  if (!upright) return;
  for (const s of [1, -1]) {
    const hand = s > 0 ? handL : handR;
    (s > 0 ? mach.armL : mach.armR).rotation.z = (s * Math.PI) / 2;
    positionSegmentBetween(
      s > 0 ? mach.strutL : mach.strutR,
      v(s * 0.44, 1.7, 0.5),
      v(hand.x, hand.y + 0.138, hand.z),
    );
  }
}

type RowLine = Required<Pick<PullRecipe, 'path' | 'pole'>>;

const MACHINE_LINES = {
  high: {
    path: [
      [0.3, 1.33, 0.47],
      [0.37, 1.0, 0.2],
    ],
    pole: [
      [0.75, -0.5, -0.3],
      [0.75, -0.45, -0.5],
    ],
  },
  high_neutral: {
    path: [
      [0.24, 1.33, 0.47],
      [0.27, 0.87, 0.17],
    ],
    pole: [
      [0.35, -0.6, -0.4],
      [0.3, -0.6, -0.75],
    ],
  },
  mid: {
    path: [
      [0.24, 0.93, 0.62],
      [0.27, 0.9, 0.17],
    ],
    pole: [
      [0.4, -0.4, -0.8],
      [0.3, -0.3, -0.9],
    ],
  },
  wide: {
    path: [
      [0.36, 0.94, 0.58],
      [0.42, 0.94, 0.22],
    ],
    pole: [
      [0.85, -0.2, -0.4],
      [0.8, -0.2, -0.55],
    ],
  },
  rear_delt: {
    path: [
      [0.38, 1.02, 0.58],
      [0.5, 1.04, 0.24],
    ],
    pole: [
      [0.95, 0.15, -0.2],
      [0.85, 0.2, -0.5],
    ],
  },
  underhand: {
    path: [
      [0.24, 0.86, 0.59],
      [0.27, 0.78, 0.2],
    ],
    pole: [
      [0.3, -0.6, -0.7],
      [0.2, -0.4, -0.9],
    ],
  },
  low: {
    path: [
      [0.31, 0.68, 0.5],
      [0.31, 0.71, 0.08],
    ],
    pole: [
      [0.3, -0.3, -0.9],
      [0.25, 0, -1],
    ],
  },
} as const satisfies Record<string, RowLine>;

export type MachineRowLine = keyof typeof MACHINE_LINES;

export function machineRowRecipe(spec: PullMotionSpec): PullRecipe {
  const line: RowLine = MACHINE_LINES[spec.machineLine ?? 'mid'];
  const neutral = (spec.grip ?? 'neutral') === 'neutral';
  const oneArm = spec.sideMode === 'right';
  const rest = v(...line.path[0]);
  return {
    body: () => {
      const pose = benchSeat(0.06, 0.12, 'floor');
      for (const part of [pose.pelvis, pose.ribcage, pose.head]) part.y += 0.06;
      pose.footL.set(0.22, 0, 0.44);
      pose.footR.set(-0.22, 0, 0.44);
      return pose;
    },
    side: spec.sideMode,
    grip: neutral ? 'thumbs_up' : spec.grip === 'supinated' ? 'supinated' : 'pronated',
    lift: spec.machineLine?.startsWith('high') ? [0.035, -0.02] : [0, -0.012],
    ...(spec.style === 'scapular'
      ? {
          protract: [0.045, -0.035] as const,
          arms: (pose: RigPose) => {
            aimArm(pose, 'L', v(0.06, -0.06, 1), v(0.06, -0.06, 1));
            aimArm(pose, 'R', v(-0.06, -0.06, 1), v(-0.06, -0.06, 1));
          },
        }
      : { ...line, protract: [0.035, -0.028] as const }),
    free: { at: [0.17, 0.98, 0.25], pole: [0.8, -0.5, -0.2] },
    gear: (eq, pose) => {
      if (oneArm) setGrip(pose, 'L', 'thumbs_up');
      rowMachine(eq, oneArm ? rest : pose.handL, pose.handR, neutral);
    },
  };
}
