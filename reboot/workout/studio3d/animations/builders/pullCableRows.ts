import * as THREE from 'three';
import type { PullMotionSpec } from '@/reboot/workout/studio3d/animations/builders/pullMotion';
import {
  benchSeat,
  cableBar,
  cableHandle,
  cableRope,
  cableV,
  dualCables,
  floorBand,
  halfKneeling,
  holdWeight,
  postBand,
  setGrip,
  standing,
  swingArm,
  trunk,
  v,
  type PullRecipe,
  type Vec,
} from '@/reboot/workout/studio3d/animations/builders/pullRecipe';
import { halfKneelingLandmineRecipe } from '@/reboot/workout/studio3d/animations/builders/pullRows';
import {
  aimArm,
  aimLeg,
  positionBandBetween,
  positionKettlebellAtHand,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

const { lerp, smoothstep } = THREE.MathUtils;

/** Elbow directions for arms that reach forward and row back. */
const POLES = {
  mid: [
    [0.6, -0.35, -0.7],
    [0.62, -0.15, -0.77],
  ],
  tuck: [
    [0.35, -0.6, -0.7],
    [0.15, -0.25, -0.95],
  ],
  wide: [
    [0.9, 0.1, -0.4],
    [0.9, 0.12, -0.42],
  ],
} as const satisfies Record<string, readonly [Vec, Vec]>;

// ---------------------------------------------------------------------------
// Seated cable rows
// ---------------------------------------------------------------------------

export function seatedCableRecipe(spec: PullMotionSpec): PullRecipe {
  const { equip, flare = 'tuck', style, sideMode } = spec;
  const z = -0.16;
  const base = {
    body: ({ pull }) => benchSeat(z, 0.17 - 0.22 * pull, 'plate'),
    side: sideMode,
    protract: [0.04, -0.03],
    reach: 0.51,
    pole: POLES[flare],
  } satisfies Partial<PullRecipe>;

  if (equip === 'band_mid') {
    // Sitting on the mat with the band looped round the soles.
    return {
      ...base,
      body: ({ pull }) => {
        const pose = trunk({ y: 0.125, z: -0.42, lean: 0.12 - 0.14 * pull });
        aimLeg(pose, 'L', v(0.06, 0, 1), v(0.02, -0.03, 1), v(0, 1, 0.15));
        aimLeg(pose, 'R', v(-0.06, 0, 1), v(-0.02, -0.03, 1), v(0, 1, 0.15));
        return pose;
      },
      grip: 'thumbs_up',
      path: [
        [0.17, 0.4, 0.11],
        [0.26, 0.38, -0.43],
      ],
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
    };
  }
  if (equip === 'crossover') {
    const high = style === 'high';
    return {
      ...base,
      body: ({ pull }) => benchSeat(z, (high ? 0.2 : 0.14) - 0.2 * pull, 'floor'),
      grip: 'thumbs_up',
      path: high
        ? [
            [0.2, 1.1, 0.33],
            [0.29, 0.67, -0.16],
          ]
        : [
            [0.2, 0.86, 0.4],
            [0.33, 0.76, -0.16],
          ],
      gear: (eq, pose) => {
        eq.flatBench.visible = true;
        dualCables(eq, pose, high ? 1.65 : 0.82, 1);
      },
    };
  }
  if (equip === 'cable_rope') {
    const face = style === 'high';
    return {
      ...base,
      body: ({ pull }) => benchSeat(z, (face ? 0.1 : 0.17) - (face ? 0.14 : 0.22) * pull, 'plate'),
      grip: 'thumbs_up',
      path: face
        ? [
            [0.06, 1.08, 0.36],
            [0.2, 1.12, 0.12],
            [0.34, 1.1, -0.02],
          ]
        : [
            [0.05, 0.78, 0.42],
            [0.13, 0.76, 0.16],
            [0.28, 0.74, -0.14],
          ],
      pole: face ? POLES.wide : POLES.tuck,
      gear: (eq, pose, { pull }) => {
        eq.flatBench.visible = true;
        eq.cableFootPlate.visible = true;
        cableRope(eq, pose, pull, face ? 'chest' : 'waist');
      },
    };
  }
  if (equip === 'cable_d') {
    return {
      ...base,
      grip: 'thumbs_up',
      path: [
        [0.12, 0.78, 0.41],
        [0.25, 0.7, -0.2],
      ],
      free: { at: [0.16, 0.615, 0.12], flat: true, pole: [0.9, -0.1, -0.4] },
      gear: (eq, pose, { pull }) => {
        eq.flatBench.visible = true;
        eq.cableFootPlate.visible = true;
        cableHandle(eq, pose, pull, 'waist');
      },
    };
  }
  if (equip === 'cable_v') {
    return {
      ...base,
      holdAt: spec.isHold ? 0.92 : undefined,
      path: [
        [0.095, 0.74, 0.44],
        [0.095, 0.74, 0.02],
      ],
      gear: (eq, pose, { pull }) => {
        eq.flatBench.visible = true;
        eq.cableFootPlate.visible = true;
        cableV(eq, pose, pull, 'waist');
      },
    };
  }
  // Straight bar: overhand to the breastbone, underhand to the waist, or wide to the upper chest.
  const ends: Record<typeof flare, readonly [Vec, Vec]> = {
    mid: [
      [0.28, 0.84, 0.4],
      [0.28, 0.82, -0.03],
    ],
    tuck: [
      [0.21, 0.78, 0.41],
      [0.21, 0.7, -0.03],
    ],
    wide: [
      [0.42, 0.95, 0.34],
      [0.42, 0.97, 0],
    ],
  };
  return {
    ...base,
    grip: spec.grip === 'supinated' ? 'supinated' : 'pronated',
    path: ends[flare],
    gear: (eq, pose, { pull }) => {
      eq.flatBench.visible = true;
      eq.cableFootPlate.visible = true;
      cableBar(eq, pose, pull, 'waist', { wide: flare === 'wide' ? 1.2 : 1 });
    },
  };
}

// ---------------------------------------------------------------------------
// Standing and half-kneeling cable rows
// ---------------------------------------------------------------------------

export function standingCableRecipe(spec: PullMotionSpec): PullRecipe {
  const { equip, sideMode, style } = spec;
  const split = sideMode === 'right';
  const base = {
    side: sideMode,
    protract: [0.04, -0.03],
    reach: 0.51,
    pole: POLES.tuck,
    grip: 'thumbs_up',
    body: () =>
      split
        ? standing({ y: 0.82, z: -0.06, lean: 0.12, stance: 0.13, frontL: 0.24, backR: -0.3 })
        : standing({ y: 0.82, z: -0.08, lean: 0.14, footZ: 0 }),
    path: [
      [0.19, 1.04, 0.44],
      [0.29, 0.96, -0.1],
    ],
    free: { at: [0.23, 0.88, -0.02], pole: [0.95, 0, -0.3] },
  } satisfies Partial<PullRecipe>;

  if (style === 'rotational') {
    return {
      ...base,
      body: ({ l, r }) =>
        standing({ y: 0.82, z: -0.08, lean: 0.12, yaw: 0.55 * (l - r), stance: 0.2 }),
      path: [
        [0.16, 1.08, 0.42],
        [0.3, 1.0, -0.12],
      ],
      gear: (eq, pose) => dualCables(eq, pose, 1.05, 0.9),
    };
  }
  if (style === 'low_to_high') {
    return {
      ...base,
      grip: 'pronated',
      path: [
        [0.24, 0.84, 0.33],
        [0.42, 1.2, 0.0],
      ],
      pole: [
        [0.8, 0.25, -0.5],
        [0.88, 0.25, -0.4],
      ],
      gear: (eq, pose) => dualCables(eq, pose, 0.3, 0.9),
    };
  }
  if (equip === 'crossover') {
    return { ...base, gear: (eq, pose) => dualCables(eq, pose, 1.0, 0.9) };
  }
  if (equip === 'cable_v') {
    return {
      ...base,
      path: [
        [0.095, 0.98, 0.42],
        [0.095, 0.93, 0.1],
      ],
      gear: (eq, pose, { pull }) => cableV(eq, pose, pull, 'waist'),
    };
  }
  if (equip === 'cable_rope') {
    return {
      ...base,
      body: () =>
        standing({ y: 0.83, z: -0.06, lean: 0.1, stance: 0.14, frontL: 0.12, backR: -0.12 }),
      path: [
        [0.05, 1.2, 0.42],
        [0.14, 1.14, 0.18],
        [0.29, 1.06, -0.04],
      ],
      pole: POLES.mid,
      gear: (eq, pose, { pull }) => cableRope(eq, pose, pull, 'chest'),
    };
  }
  if (equip === 'band_mid') {
    return {
      ...base,
      gear: (eq, pose) => postBand(eq, pose, 1.2, 1.05, { side: split ? 'R' : 'both' }),
    };
  }
  return { ...base, gear: (eq, pose, { pull }) => cableHandle(eq, pose, pull, 'middle') };
}

export function halfKneelingRecipe(spec: PullMotionSpec): PullRecipe {
  if (spec.equip === 'landmine') return halfKneelingLandmineRecipe();
  const oneArm = spec.sideMode === 'right';
  return {
    side: spec.sideMode,
    body: () => (oneArm ? halfKneeling(-0.34, 0.08) : halfKneeling(-0.12, 0.05)),
    grip: 'thumbs_up',
    protract: [0.04, -0.03],
    reach: 0.51,
    lift: oneArm ? [0.03, -0.02] : [0, -0.012],
    pole: POLES.tuck,
    path: oneArm
      ? [
          [0.19, 1.13, 0.1],
          [0.25, 0.68, -0.4],
        ]
      : [
          [0.19, 0.88, 0.38],
          [0.3, 0.76, -0.16],
        ],
    free: { at: [0.17, 0.57, -0.04], flat: true, pole: [0.9, 0, -0.4] },
    gear: (eq, pose, { pull }) => {
      eq.floorMat.visible = true;
      if (oneArm) cableHandle(eq, pose, pull, 'high');
      else dualCables(eq, pose, 0.95, 0.85);
    },
  };
}

// ---------------------------------------------------------------------------
// Rear-delt pulls and face pulls
// ---------------------------------------------------------------------------

/** Straight arm swept between two directions given for the left side. */
function sweep(pose: RigPose, side: 'L' | 'R', from: Vec, to: Vec, t: number) {
  const s = side === 'L' ? 1 : -1;
  const turn = new THREE.Quaternion().setFromUnitVectors(
    v(...from).normalize(),
    v(...to).normalize(),
  );
  const dir = v(...from)
    .normalize()
    .applyQuaternion(new THREE.Quaternion().slerp(turn, t));
  const upper = dir
    .clone()
    .add(v(0.09, 0.02, -0.06))
    .normalize();
  aimArm(
    pose,
    side,
    v(upper.x * s, upper.y, upper.z),
    v((dir.x - 0.09) * s, dir.y - 0.02, dir.z + 0.06),
  );
}

export function facePullRecipe(spec: PullMotionSpec): PullRecipe {
  const { style, sideMode } = spec;
  if (style === 'cross_body') {
    // Twin high pulleys with the cables crossed: the arms open wide and down, nearly straight.
    return {
      body: () => standing({ y: 0.85, z: -0.08, lean: 0.06, stance: 0.18 }),
      grip: 'thumbs_up',
      protract: [0.03, -0.015],
      lift: [0.02, -0.02],
      arms: (pose, { pull }) => {
        sweep(pose, 'L', [-0.24, 0.4, 0.88], [0.9, -0.42, 0.02], pull);
        sweep(pose, 'R', [-0.24, 0.3, 0.92], [0.9, -0.42, 0.02], pull);
      },
      gear: (eq, pose) => dualCables(eq, pose, 2.05, 0.62, true),
    };
  }
  if (sideMode === 'right') {
    // The band comes from the other side, so the working arm starts across the body.
    return {
      side: 'right',
      body: () => standing({ y: 0.86, z: -0.04, lean: 0.03, stance: 0.18 }),
      grip: 'thumbs_up',
      protract: [0.03, -0.02],
      free: { at: [0.24, 0.93, 0.02], pole: [0.95, 0, -0.3] },
      arms: (pose, { pull }) => sweep(pose, 'R', [-0.62, -0.04, 0.78], [0.86, -0.1, -0.3], pull),
      gear: (eq, pose) => postBand(eq, pose, 1.24, 0.5, { side: 'R', x: 0.95 }),
    };
  }
  // Face pull that finishes with the forearms upright beside the head.
  return {
    body: ({ pull }) => standing({ y: 0.85, z: -0.12, lean: 0.03 - 0.05 * pull }),
    grip: [
      [0, 0.75, -0.66],
      [0, 0.2, -0.98],
    ],
    protract: [0.035, -0.03],
    reach: 0.505,
    path: [
      [0.14, 1.36, 0.36],
      [0.34, 1.33, 0.12],
      [0.46, 1.5, -0.1],
    ],
    pole: [
      [0.9, 0, -0.43],
      [0.7, -0.7, -0.1],
    ],
    gear: (eq, pose) => postBand(eq, pose, 1.6, 0.95),
  };
}

// ---------------------------------------------------------------------------
// Upright rows and high pulls
// ---------------------------------------------------------------------------

const UPRIGHT_POLE = [
  [0.82, 0.5, -0.2],
  [0.8, 0.6, -0.05],
] as const satisfies readonly [Vec, Vec];

export function uprightRowRecipe(spec: PullMotionSpec): PullRecipe {
  const { equip, sideMode, style } = spec;
  const w = spec.width ?? 0.22;
  const oneArm = sideMode === 'right';
  const kettlebells = equip === 'kettlebell_dual' || equip === 'kettlebell_single';

  if (style === 'high_pull') {
    // The hips extend first, then the elbows carry the load up close to the body.
    const [x0, x1] = kettlebells ? [0.17, 0.3] : [w, w];
    return {
      side: sideMode,
      body: ({ pull }) => {
        const drive = smoothstep(pull, 0, 0.55);
        const pose = standing({
          y: lerp(0.76, 0.885, drive),
          z: lerp(-0.16, 0.0, drive),
          lean: lerp(0.66, -0.05, drive),
          stance: 0.2,
        });
        return pose;
      },
      grip: 'pronated',
      pole: [[0.7, 0.4, -0.6], kettlebells ? [0.72, 0.6, -0.4] : [0.8, 0.6, -0.1]],
      protract: [0.02, -0.02],
      lift: [-0.015, 0.04],
      arms: (pose, { pull }) => {
        const [hang, top] = kettlebells ? [0.66, 1.2] : [0.7, 1.17];
        const climb = smoothstep(pull, 0.25, 1);
        if (oneArm) swingArm(pose, 'L', -90 + 30 * (1 - pull), 0.3, 14);
        for (const side of oneArm ? (['R'] as const) : (['L', 'R'] as const)) {
          const s = side === 'L' ? 1 : -1;
          const y = lerp(hang, top, climb) + 0.1 * smoothstep(pull, 0, 0.5) * (1 - climb);
          pose[`hand${side}`].set(
            s * lerp(x0, x1, climb),
            y,
            lerp(kettlebells ? 0.21 : 0.17, 0.2, climb),
          );
        }
      },
      gear: (eq, pose) => holdWeight(eq, pose, equip, oneArm ? ['R'] : ['L', 'R']),
    };
  }

  const smith = equip === 'smith';
  const z = smith ? -0.11 : 0;
  const base = {
    side: sideMode,
    body: () => standing({ y: 0.87, z, lean: 0.03, footZ: z + 0.02 }),
    grip: 'pronated',
    pole: UPRIGHT_POLE,
    protract: [0.01, -0.01],
    lift: [-0.02, 0.03],
    free: { at: [0.27, 0.82, 0.02], pole: [0.9, 0, -0.4] },
  } satisfies Partial<PullRecipe>;
  const bar = (top: number, atZ = 0.15): PullRecipe['path'] => [
    [w, 0.77, atZ],
    [w, top, atZ],
  ];

  switch (equip) {
    case 'smith':
      return {
        ...base,
        path: bar(1.2, 0.04),
        gear: (eq, pose) => {
          eq.use('smithRack').bar.position.set(0, pose.handL.y, 0.04);
        },
      };
    case 'cable_bar':
      return {
        ...base,
        path: bar(1.2, 0.17),
        gear: (eq, pose, { pull }) => cableBar(eq, pose, pull, 'floor'),
      };
    case 'cable_rope':
      return {
        ...base,
        grip: [
          [-0.3, 0.2, -0.9],
          [-0.2, 0.75, -0.6],
        ],
        path: [
          [0.06, 0.8, 0.2],
          [0.12, 1.0, 0.2],
          [0.3, 1.18, 0.17],
        ],
        gear: (eq, pose, { pull }) => cableRope(eq, pose, pull, 'floor'),
      };
    case 'cable_d':
      return {
        ...base,
        path: [
          [0.07, 0.78, 0.19],
          [0.29, 1.19, 0.16],
        ],
        gear: (eq, pose, { pull }) => cableHandle(eq, pose, pull, 'floor'),
      };
    case 'band_floor':
      return {
        ...base,
        path: [
          [0.2, 0.77, 0.15],
          [0.27, 1.19, 0.15],
        ],
        gear: floorBand,
      };
    case 'kettlebell_goblet':
      return {
        ...base,
        path: [
          [0.045, 0.79, 0.18],
          [0.045, 1.12, 0.18],
        ],
        gear: (eq, pose) => {
          eq.kettlebell.visible = true;
          const grip = pose.handL.clone().lerp(pose.handR, 0.5);
          positionKettlebellAtHand(eq.kettlebell, grip, v(0, 1, 0), v(0, 0, 1));
          setGrip(pose, 'L', 'pronated');
          setGrip(pose, 'R', 'pronated');
        },
      };
    default:
      return {
        ...base,
        path: bar(w < 0.18 ? 1.1 : 1.2),
        gear: (eq, pose) => holdWeight(eq, pose, equip, ['L', 'R']),
      };
  }
}
