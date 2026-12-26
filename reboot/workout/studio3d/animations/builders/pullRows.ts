import { makeStraightPlankPose } from '@/reboot/workout/studio3d/animations/builders/common';
import type { PullMotionSpec } from '@/reboot/workout/studio3d/animations/builders/pullMotion';
import {
  halfKneeling,
  holdWeight,
  standing,
  trunk,
  v,
  type PullRecipe,
  type Vec,
} from '@/reboot/workout/studio3d/animations/builders/pullRecipe';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  aimArm,
  positionBandBetween,
  positionBarBetween,
  positionLandmineTo,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';

export type Hinge = { y: number; z: number; lean: number };

/** A point `along` the trunk from the pelvis and `gap` in front of its centre line. */
export function onTrunk({ y, z, lean }: Hinge, along: number, gap = 0): { y: number; z: number } {
  return {
    y: y + along * Math.cos(lean) - gap * Math.sin(lean),
    z: z + along * Math.sin(lean) + gap * Math.cos(lean),
  };
}

const SHOULDER = 0.418;

/** From a straight arm under the shoulder to the trunk. */
export function rowPath(
  hinge: Hinge,
  opts: { from: number; to: number; along: number; gap?: number; bottomY?: number; reach?: number },
): readonly [Vec, Vec] {
  const { from, to, along, gap = 0.14, bottomY, reach = 0 } = opts;
  const shoulder = onTrunk(hinge, SHOULDER);
  const long = Math.sqrt(0.518 ** 2 - (from - 0.196) ** 2 - reach ** 2);
  const end = onTrunk(hinge, along, gap);
  return [
    [from, bottomY ?? shoulder.y - long - 0.015, shoulder.z + reach + 0.02],
    [to, end.y, end.z],
  ];
}

type Flare = NonNullable<PullMotionSpec['flare']>;
/** Which way the elbows travel in a hinged row. */
export const ROW_POLES: Record<Flare, readonly [Vec, Vec]> = {
  wide: [
    [0.85, 0.35, -0.35],
    [0.88, 0.45, -0.2],
  ],
  mid: [
    [0.45, 0.6, -0.65],
    [0.5, 0.65, -0.57],
  ],
  tuck: [
    [0.2, 0.5, -0.84],
    [0.12, 0.45, -0.88],
  ],
};

const ROW_WIDTHS: Record<Flare, readonly [number, number]> = {
  wide: [0.32, 0.46],
  mid: [0.28, 0.32],
  tuck: [0.24, 0.25],
};

const gripOf = (spec: PullMotionSpec) =>
  spec.grip === 'supinated' ? 'supinated' : spec.grip === 'pronated' ? 'pronated' : 'hammer';

/** Bar rows keep the hands at one width; free weights may drift outwards with the elbows. */
const isBar = (spec: PullMotionSpec) =>
  ['barbell', 'ez_bar', 'trap_bar', 'smith', 'sandbag', 'plate'].includes(spec.equip);

const sidesOf = (spec: PullMotionSpec) =>
  spec.sideMode === 'right' ? (['R'] as const) : (['L', 'R'] as const);

export const HAND_ON_THIGH = { flat: true, pole: [0.8, 0.35, -0.45] } as const;

// ---------------------------------------------------------------------------
// Bent-over rows
// ---------------------------------------------------------------------------

export function bentOverRecipe(spec: PullMotionSpec): PullRecipe {
  const { style, equip, flare = 'mid' } = spec;
  const lean = spec.torsoLean ?? 0.8;
  const deficit = style === 'deficit';
  const floor = style === 'dead_stop';
  // A flatter back needs the hips further behind the feet.
  const hinge: Hinge = {
    y: (floor ? 0.69 : 0.85 - Math.max(0, lean - 0.7) * 0.12) + (deficit ? 0.132 : 0),
    z: -0.02 - lean * 0.16,
    lean,
  };
  const [from, to] = isBar(spec)
    ? [spec.width ?? 0.3, spec.width ?? 0.3]
    : equip === 'kettlebell_dual' || equip === 'kettlebell_single'
      ? [0.24, 0.28]
      : ROW_WIDTHS[flare];
  const along = spec.pullTo ?? (flare === 'wide' ? 0.3 : flare === 'tuck' ? 0.1 : 0.2);
  const held = equip === 'sandbag' || equip === 'plate';
  const base = {
    side: spec.sideMode,
    grip: gripOf(spec),
    pole: ROW_POLES[flare],
    path: rowPath(hinge, {
      from,
      to,
      along,
      gap: held ? 0.22 : isBar(spec) && equip !== 'trap_bar' ? 0.135 : 0.03,
      bottomY: floor ? (equip === 'sandbag' ? 0.16 : 0.21) : undefined,
    }),
    gear: (eq, pose) => holdWeight(eq, pose, equip, sidesOf(spec)),
  } satisfies Partial<PullRecipe>;

  if (equip === 'landmine') return landmineOneArm(style === 'kroc');
  if (equip === 'smith') {
    // The bar only travels along the rails, so the body is placed around it.
    const end = onTrunk({ ...hinge, z: 0 }, along, 0.15);
    const at = { ...hinge, z: 0.04 - end.z };
    const [start, top] = rowPath(at, { from, to, along, gap: 0.15 });
    return {
      ...base,
      body: () => standing({ ...at, footZ: at.z + 0.1 }),
      path: [
        [from, start[1], 0.04],
        [to, top[1], 0.04],
      ],
      gear: (eq, pose) => {
        const rack = eq.use('smithRack');
        rack.bar.position.set(0, pose.handL.y, 0.04);
      },
    };
  }
  if (style === 'staggered' || style === 'split') {
    // One dumbbell or bell; the other forearm rests on the front thigh or the arm hangs free.
    const at: Hinge = { y: 0.76, z: -0.12, lean };
    return {
      ...base,
      body: () => {
        const pose = standing({ ...at, stance: 0.13, frontL: 0.24, backR: -0.46 });
        // Rear heel up, ball of the foot on the floor.
        pose.footForwardR = v(-0.1, -0.35, 0.93);
        pose.footR.y = 0.061;
        return pose;
      },
      path: rowPath(at, { from: 0.25, to: 0.27, along: 0.1, gap: 0.03 }),
      free:
        style === 'staggered'
          ? { at: [0.15, 0.57, 0.24], ...HAND_ON_THIGH }
          : { at: [0.5, 0.83, 0.1], pole: [0.5, 0.2, -0.84] },
    };
  }
  if (style === 'hand_on_box') {
    const at: Hinge = { y: 0.8, z: -0.24, lean };
    return {
      ...base,
      body: () => standing({ ...at, stance: 0.22, footZ: -0.12 }),
      path: rowPath(at, { from: 0.25, to: 0.27, along: 0.1, gap: 0.03 }),
      free: { at: [0.2, 0.535, 0.3], flat: true, pole: [0.4, 0.2, -0.9] },
      gear: (eq, pose) => {
        eq.use('plyoBox').root.position.set(0.34, 0, 0.42);
        base.gear(eq, pose);
      },
    };
  }
  return {
    ...base,
    body: () => {
      const pose = standing({
        ...hinge,
        stance: equip === 'trap_bar' ? 0.15 : 0.18,
        // A bag is thicker than a bar, so the shins stay behind it.
        footZ: floor && equip === 'sandbag' ? -0.12 : 0,
      });
      if (deficit) pose.footL.y = pose.footR.y = 0.132 + 0.008;
      return pose;
    },
    gear: (eq, pose) => {
      if (deficit) eq.calfBlock.visible = true;
      base.gear(eq, pose);
      if (style === 'banded') {
        const bar = eq.barbell.position;
        positionBandBetween(eq.use('resistanceBand'), [
          v(0.44, bar.y, bar.z),
          pose.footL.clone().add(v(0.03, 0.02, 0.05)),
          pose.footR.clone().add(v(-0.03, 0.02, 0.05)),
          v(-0.44, bar.y, bar.z),
        ]);
      }
    },
  };
}

/** Lever arc of a landmine whose floor pivot sits behind the lifter. */
export function landmineArc(pivotZ: number, along: number, up: number) {
  return (angle: number) => ({
    y: 0.08 + along * Math.sin(angle) + up * Math.cos(angle),
    z: pivotZ + along * Math.cos(angle) - up * Math.sin(angle),
  });
}

export function placeLandmine(eq: EquipmentSet, x: number, pivotZ: number, angle: number) {
  const station = eq.use('landmine');
  station.root.position.set(x, 0, pivotZ - station.basePos.z);
  positionLandmineTo(
    station,
    station.basePos.clone().add(v(0, Math.sin(angle), Math.cos(angle)).multiplyScalar(1.6)),
  );
  return station;
}

function landmineOneArm(kroc: boolean): PullRecipe {
  const x = 0.27;
  const pivotZ = -1.02;
  const arc = landmineArc(pivotZ, 1.28, 0);
  const angle = (pull: number) => 0.3 + 0.32 * pull;
  return {
    side: 'right',
    body: ({ pull }) =>
      kroc
        ? standing({
            y: 0.78,
            z: -0.16,
            lean: 0.98,
            yaw: 0.16 - 0.34 * pull,
            stance: 0.14,
            frontL: 0.2,
            backR: -0.24,
          })
        : standing({ y: 0.82, z: -0.14, lean: 0.9, stance: 0.15 }),
    grip: 'hammer',
    pole: ROW_POLES.tuck,
    protract: [0.04, -0.03],
    free: { at: [0.17, 0.58, kroc ? 0.2 : 0.06], ...HAND_ON_THIGH },
    arms: (pose, { pull }) => {
      const { y, z } = arc(angle(pull));
      pose.handR.set(-x, y, z);
    },
    gear: (eq, _pose, { pull }) => {
      placeLandmine(eq, -x, pivotZ, angle(pull));
    },
  };
}

// ---------------------------------------------------------------------------
// T-bar rows (landmine between the feet, pivot behind)
// ---------------------------------------------------------------------------

export function tBarRecipe(spec: PullMotionSpec): PullRecipe {
  const high = spec.style === 'high';
  const wide = spec.flare === 'wide';
  const pivotZ = -0.78;
  const x = high ? 0.105 : wide ? 0.38 : 0.23;
  const arc = landmineArc(pivotZ, 1.22, 0.115);
  const angle = (pull: number) => 0.25 + (high ? 0.4 : 0.27) * pull;
  return {
    body: () => {
      const pose = standing({ y: 0.8, z: -0.14, lean: high ? 0.8 : 0.92, stance: 0.28 });
      for (const [side, s] of [
        ['L', 1],
        ['R', -1],
      ] as const) {
        pose[`foot${side}`].z = 0.04;
        pose[`kneePole${side}`].set(s * 0.32, 0.15, 0.94).normalize();
      }
      return pose;
    },
    grip: wide ? 'pronated' : 'hammer',
    pole: high || wide ? ROW_POLES.wide : ROW_POLES.mid,
    protract: [0.035, -0.028],
    arms: (pose, { pull }) => {
      const { y, z } = arc(angle(pull));
      pose.handL.set(x, y, z);
      pose.handR.set(-x, y, z);
    },
    gear: (eq, _pose, { pull }) => {
      const station = placeLandmine(eq, 0, pivotZ, angle(pull));
      if (high) {
        station.tBarHandle.visible = true;
        return;
      }
      const bars = eq.use('landmineRowBars');
      bars.neutral.visible = !wide;
      bars.wide.visible = wide;
      bars.root.position.set(0, 0.08, pivotZ);
      bars.root.quaternion.copy(station.bar.quaternion);
    },
  };
}

// ---------------------------------------------------------------------------
// Half-kneeling landmine row
// ---------------------------------------------------------------------------

export function halfKneelingLandmineRecipe(): PullRecipe {
  const x = 0.29;
  const pivotZ = -1.08;
  const arc = landmineArc(pivotZ, 1.28, 0);
  const angle = (pull: number) => 0.27 + 0.26 * pull;
  return {
    side: 'right',
    body: () => halfKneeling(-0.16, 0.42),
    grip: 'hammer',
    pole: ROW_POLES.tuck,
    protract: [0.04, -0.03],
    free: { at: [0.17, 0.56, 0.16], ...HAND_ON_THIGH },
    arms: (pose, { pull }) => {
      const { y, z } = arc(angle(pull));
      pose.handR.set(-x, y, z);
    },
    gear: (eq, _pose, { pull }) => {
      eq.floorMat.visible = true;
      placeLandmine(eq, -x, pivotZ, angle(pull));
    },
  };
}

// ---------------------------------------------------------------------------
// Seal rows (face down on a raised bench)
// ---------------------------------------------------------------------------

const PRONE_FEET = v(0, -0.35, -0.94);

export function sealRowRecipe(spec: PullMotionSpec): PullRecipe {
  const { equip, flare = 'mid', style } = spec;
  const bar = isBar(spec);
  const x = spec.width ?? 0.3;
  const beside = style === 'cambered';
  const top = equip === 'sandbag' ? 0.49 : beside || !bar ? 0.68 : 0.565;
  const [from, to] = bar ? [x, x] : equip === 'kettlebell_dual' ? [0.3, 0.32] : [0.3, 0.42];
  const long = Math.sqrt(0.518 ** 2 - (from - 0.196) ** 2);
  const endZ = flare === 'wide' ? 0.1 : flare === 'tuck' ? -0.06 : 0.02;
  const scapular = style === 'scapular';
  return {
    body: () => {
      const pose = trunk({ y: 0.725, z: -0.2, lean: 1.535 });
      pose.headForward = v(0, -0.82, 0.57).normalize();
      for (const [side, s] of [
        ['L', 1],
        ['R', -1],
      ] as const) {
        pose[`foot${side}`].set(s * 0.14, 0.585, -0.97);
        pose[`footForward${side}`] = PRONE_FEET.clone().normalize();
        pose[`kneePole${side}`].set(0, -1, 0);
      }
      return pose;
    },
    side: spec.sideMode,
    grip: gripOf(spec),
    pole: ROW_POLES[flare],
    protract: [scapular ? 0.045 : 0.03, scapular ? -0.035 : -0.03],
    ...(scapular
      ? {
          arms: (pose: RigPose) => {
            aimArm(pose, 'L', v(0.17, -1, 0.02), v(0.17, -1, 0.02));
            aimArm(pose, 'R', v(-0.17, -1, 0.02), v(-0.17, -1, 0.02));
          },
        }
      : {
          path: [
            [from, 0.71 - long, 0.2],
            [to, top, endZ],
          ] as const,
        }),
    gear: (eq, pose) => {
      eq.flatBench.visible = true;
      eq.setFlatBenchElevated(true);
      if (beside) {
        positionBarBetween(eq.use('camberedBar').root, pose.handR, pose.handL);
      } else holdWeight(eq, pose, equip, sidesOf(spec));
    },
  };
}

// ---------------------------------------------------------------------------
// One-arm dumbbell rows with a bench
// ---------------------------------------------------------------------------

export function benchRowRecipe(spec: PullMotionSpec): PullRecipe {
  const { style } = spec;
  const onBench = style === 'lat_sweep';
  const kroc = style === 'kroc';
  if (onBench) {
    return {
      side: 'right',
      body: () => {
        const pose = trunk({ y: 0.78, z: -0.2, lean: 1.34 });
        pose.footL.set(0.06, 0.46, -0.58);
        pose.footR.set(-0.34, 0, -0.24);
        pose.kneePoleL.set(0, -0.95, 0.32);
        pose.kneePoleR.set(-0.2, 0.2, 1);
        pose.handL.set(0.07, 0.45, 0.36);
        return pose;
      },
      grip: 'hammer',
      free: { at: [0.07, 0.45, 0.36], flat: true, pole: [0.2, 0.3, -0.9] },
      path: [
        [0.24, 0.42, 0.44],
        [0.25, 0.44, 0.08],
        [0.26, 0.76, -0.18],
      ],
      pole: ROW_POLES.tuck,
      protract: [0.04, -0.03],
      gear: (eq, pose) => {
        eq.flatBench.visible = true;
        holdWeight(eq, pose, 'dumbbells', ['R']);
      },
    };
  }
  const square = style === 'tripod';
  const at: Hinge = { y: square ? 0.78 : 0.8, z: -0.32, lean: kroc ? 1.05 : 1.2 };
  return {
    side: 'right',
    body: ({ pull }) =>
      standing({
        ...at,
        yaw: kroc ? 0.2 - 0.42 * pull : 0,
        stance: square ? 0.27 : 0.17,
        ...(square ? { footZ: -0.22 } : { frontL: 0.0, backR: -0.52 }),
      }),
    grip: 'hammer',
    free: { at: [0.1, 0.45, 0.2], flat: true, pole: [0.3, 0.2, -0.93] },
    path: rowPath(at, { from: 0.26, to: 0.28, along: kroc ? 0.06 : 0.12, gap: 0.03 }),
    pole: ROW_POLES.tuck,
    protract: kroc ? [0.045, -0.035] : [0.03, -0.028],
    gear: (eq, pose) => {
      eq.flatBench.visible = true;
      eq.flatBench.position.z = 0.72;
      holdWeight(eq, pose, 'dumbbells', ['R']);
    },
  };
}

// ---------------------------------------------------------------------------
// Chest-supported incline rows and shrugs
// ---------------------------------------------------------------------------

export function inclineRowRecipe(spec: PullMotionSpec): PullRecipe {
  const { style, equip, flare = 'tuck' } = spec;
  if (style === 'helms') {
    // Standing hinge with the breastbone on the top edge of the bench.
    const at: Hinge = { y: 0.84, z: -0.2, lean: 1 };
    return {
      body: () => standing({ ...at, footZ: -0.14, stance: 0.2 }),
      grip: 'hammer',
      path: rowPath(at, { from: 0.28, to: 0.28, along: 0.1, gap: 0.03 }),
      pole: ROW_POLES.tuck,
      gear: (eq, pose) => {
        eq.inclineBench.visible = true;
        eq.inclineBench.position.z = 0.76;
        holdWeight(eq, pose, equip, ['L', 'R']);
      },
    };
  }
  const scapular = style === 'scapular' || style === 'scapular_lift';
  const kettlebells = equip === 'kettlebell_dual';
  const ends: Record<Flare, readonly [Vec, Vec]> = {
    wide: [
      [0.32, 0.4, 0.22],
      [0.48, 0.7, 0.22],
    ],
    mid: [
      [0.3, 0.38, 0.22],
      [0.4, 0.68, 0.14],
    ],
    tuck: [
      [0.28, 0.37, 0.22],
      [0.28, 0.67, 0.0],
    ],
  };
  return {
    body: () => {
      const pose = trunk({ y: 0.62, z: -0.16, lean: 0.865 });
      for (const [side, s] of [
        ['L', 1],
        ['R', -1],
      ] as const) {
        // Standing on the balls of the feet behind the bench.
        pose[`foot${side}`].set(s * 0.2, 0.129, -0.84);
        pose[`footForward${side}`] = v(0, -0.75, 0.66);
        pose[`kneePole${side}`].set(s * 0.1, -0.75, 0.65).normalize();
      }
      return pose;
    },
    side: spec.sideMode,
    grip: gripOf(spec),
    pole: ROW_POLES[flare],
    protract: scapular ? [0.045, -0.035] : [0.03, -0.028],
    lift: style === 'scapular_lift' ? [-0.03, 0.045] : [0, -0.012],
    free: { at: [0.18, 0.74, 0.34], pole: [0.8, -0.2, -0.55] },
    ...(scapular
      ? {
          arms: (pose: RigPose) => {
            aimArm(pose, 'L', v(0.12, -1, 0), v(0.12, -1, 0));
            aimArm(pose, 'R', v(-0.12, -1, 0), v(-0.12, -1, 0));
          },
        }
      : { path: ends[flare] }),
    gear: (eq, pose) => {
      eq.inclineBench.visible = true;
      eq.inclineBench.rotation.y = Math.PI;
      holdWeight(eq, pose, kettlebells ? 'kettlebell_dual' : 'dumbbells', sidesOf(spec));
    },
  };
}

// ---------------------------------------------------------------------------
// Kettlebell renegade row
// ---------------------------------------------------------------------------

/** Hand height of a kettlebell standing on the floor. */
const BELL_HANDLE_Y = 0.245;

export function renegadeRecipe(): PullRecipe {
  return {
    side: 'alternating',
    body: () =>
      makeStraightPlankPose({
        ang: 0.5,
        surfaceY: 0.024,
        footZ: -0.84,
        stanceHalf: 0.26,
        handL: v(0.2, BELL_HANDLE_Y, 0.28),
        handR: v(-0.2, BELL_HANDLE_Y, 0.28),
        handPosture: 'grip',
      }),
    grip: 'hammer',
    path: [
      [0.2, BELL_HANDLE_Y + 0.024, 0.27],
      [0.27, 0.6, 0.02],
    ],
    pole: ROW_POLES.tuck,
    protract: [0.01, -0.028],
    gear: (eq, pose) => {
      eq.floorMat.visible = true;
      holdWeight(eq, pose, 'kettlebell_dual', ['L', 'R']);
    },
  };
}
