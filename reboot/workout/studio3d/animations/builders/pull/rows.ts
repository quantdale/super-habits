import * as THREE from 'three';
import {
  axle,
  clothTails,
  SIDES,
  sign,
} from '@/reboot/workout/studio3d/animations/builders/pull/gear';
import type { PullMotionSpec } from '@/reboot/workout/studio3d/animations/builders/pullMotion';
import {
  dualCables,
  holdWeight,
  standing,
  v,
  type HandGrip,
  type PullRecipe,
  type Vec,
} from '@/reboot/workout/studio3d/animations/builders/pullRecipe';
import {
  benchRowRecipe,
  bentOverRecipe,
  HAND_ON_THIGH,
  inclineRowRecipe,
  landmineArc,
  onTrunk,
  placeLandmine,
  ROW_POLES,
  rowPath,
  sealRowRecipe,
  type Hinge,
} from '@/reboot/workout/studio3d/animations/builders/pullRows';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  aimArm,
  keyframes,
  positionKettlebellAtHand,
  positionLandmineTo,
} from '@/reboot/workout/studio3d/poseHelpers';

/** Free-weight and landmine row variations. */

const { lerp } = THREE.MathUtils;

type Row = {
  hinge: Hinge;
  /** Distance of each hand from the middle, hanging and pulled up. */
  hands: readonly [number, number];
  /** Where the hands meet the trunk: up from the hips and out from its centre line. */
  meet: readonly [up: number, out: number];
  elbows?: keyof typeof ROW_POLES;
  grip?: HandGrip;
  stance?: number;
  footZ?: number;
  /** Height of the hands at the bottom when the load stands on the floor. */
  bottomY?: number;
  gear: PullRecipe['gear'];
};

/** Both-hands row over a still hinge. */
const row = ({ hinge, hands, meet, elbows = 'mid', grip = 'pronated', ...o }: Row): PullRecipe => ({
  body: () => standing({ ...hinge, stance: o.stance ?? 0.18, footZ: o.footZ ?? 0 }),
  grip,
  pole: ROW_POLES[elbows],
  path: rowPath(hinge, {
    from: hands[0],
    to: hands[1],
    along: meet[0],
    gap: meet[1],
    bottomY: o.bottomY,
  }),
  gear: o.gear,
});

const free = (spec: Omit<PullMotionSpec, 'posture'>) =>
  bentOverRecipe({ posture: 'bent_over_row', ...spec });

const bells: PullRecipe['gear'] = (eq, pose) => holdWeight(eq, pose, 'kettlebell_dual', SIDES);
const bar: PullRecipe['gear'] = (eq, pose) => holdWeight(eq, pose, 'barbell', SIDES);

/** Mace held level across the body with its head past the right hand. */
const levelMace: PullRecipe['gear'] = (eq, pose) => {
  const { root } = eq.use('steelMace');
  const along = pose.handR.clone().sub(pose.handL).normalize();
  root.position.copy(pose.handL).addScaledVector(along, -0.08);
  root.quaternion.setFromUnitVectors(v(0, 1, 0), along);
};

/** Head up and breastbone pushed forward over a hinge. */
function proudChest(recipe: PullRecipe): PullRecipe {
  return {
    ...recipe,
    body: (drive) => {
      const pose = recipe.body(drive);
      pose.spineMid = pose.pelvis
        .clone()
        .lerp(pose.ribcage, 0.5)
        .addScaledVector(pose.torsoForward, 0.035);
      pose.torsoForward.applyAxisAngle(v(1, 0, 0), -0.16);
      pose.head.addScaledVector(pose.torsoForward, 0.03);
      pose.headForward = v(0, -0.35, 0.94);
      return pose;
    },
  };
}

/** Hands on the rims of plates that stand a little closer together than usual. */
export const RIM_X = 0.565;
const RIM_UP = 0.185;
export const rimBar: PullRecipe['gear'] = (eq, pose) => {
  eq.barbell.visible = true;
  eq.barbell.position.copy(pose.handL).lerp(pose.handR, 0.5);
  eq.barbell.position.y -= RIM_UP;
  eq.barbell.scale.x = 0.84;
};

// ---------------------------------------------------------------------------
// Meadows rows: side on to a landmine that runs away to the right
// ---------------------------------------------------------------------------

type Meadows = {
  /** Slope of the bar at the bottom and at the top, in radians. */
  angles: readonly [number, number];
  hinge?: Hinge;
  /** Height of the block under the feet. */
  block?: number;
  elbow?: readonly [Vec, Vec];
  hold?: boolean;
};

/** Grip on the end of the sleeve, measured from the pivot. */
const SLEEVE = 1.55;

function meadows({ angles, block = 0, hold, elbow, ...o }: Meadows): PullRecipe {
  const at: Hinge = o.hinge ?? { y: 0.78 + block, z: -0.16, lean: 1.02 };
  const z = onTrunk(at, 0.418).z - 0.02;
  const pivotX = -0.25 - SLEEVE * Math.cos(angles[0]);
  return {
    side: 'right',
    holdAt: hold ? 1 : undefined,
    body: () => {
      const pose = standing({ ...at, stance: 0.15, frontL: 0.24, backR: -0.3 });
      pose.footL.y = pose.footR.y = block;
      return pose;
    },
    grip: 'pronated',
    pole: elbow ?? [
      [-0.1, 0.55, -0.83],
      [0.35, 0.6, -0.72],
    ],
    protract: [0.045, -0.032],
    free: { at: [0.16, 0.58 + block, 0.24], ...HAND_ON_THIGH },
    arms: (pose, { pull }) => {
      const a = lerp(angles[0], angles[1], pull);
      pose.handR.set(pivotX + SLEEVE * Math.cos(a), 0.08 + SLEEVE * Math.sin(a), z);
    },
    gear: (eq, _pose, { pull }) => {
      const station = eq.use('landmine');
      const a = lerp(angles[0], angles[1], pull);
      station.root.rotation.y = Math.PI / 2;
      station.root.position.set(pivotX - station.basePos.z, 0, z);
      positionLandmineTo(
        station,
        station.basePos.clone().add(v(0, Math.sin(a), Math.cos(a)).multiplyScalar(1.6)),
      );
      if (block) {
        const { blocks } = eq.use('woodBlocks');
        blocks[1].visible = false;
        blocks[0].visible = true;
        blocks[0].scale.set(0.5, block, 0.86);
        blocks[0].position.set(0.02, block / 2, -0.02);
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Rows and shrugs on a bench
// ---------------------------------------------------------------------------

/** Standing hinge with the breastbone on the top edge of the bench. */
const helms = () =>
  inclineRowRecipe({ posture: 'chest_supported_incline_row', style: 'helms', equip: 'dumbbells' });
const HELMS_HINGE: Hinge = { y: 0.84, z: -0.2, lean: 1 };

const incline = () =>
  inclineRowRecipe({ posture: 'chest_supported_incline_row', equip: 'dumbbells' });
export function inclineBench(eq: EquipmentSet) {
  eq.inclineBench.visible = true;
  eq.inclineBench.rotation.y = Math.PI;
}

/** Face down on the incline bench with straight arms; only the shoulder blades travel. */
function kelso(out: number, grip: HandGrip, gear: PullRecipe['gear']): PullRecipe {
  return {
    ...incline(),
    path: undefined,
    protract: [0.045, -0.035],
    grip,
    arms: (pose) => {
      aimArm(pose, 'L', v(out, -1, 0.02), v(out, -1, 0.02));
      aimArm(pose, 'R', v(-out, -1, 0.02), v(-out, -1, 0.02));
    },
    gear: (eq, pose, drive) => {
      inclineBench(eq);
      gear(eq, pose, drive);
    },
  };
}

const seal = (spec: Omit<PullMotionSpec, 'posture'>) =>
  sealRowRecipe({ posture: 'seal_row', ...spec });

/** Trunk close to level and low enough for the hands to reach a bar on the floor. */
const DEADSTOP: Hinge = { y: 0.64, z: -0.26, lean: 1.36 };
const BEHIND_BAR = -0.16;

export const ROW_MOVES = {
  kb_dead_stop_row: () =>
    row({
      hinge: { y: 0.63, z: -0.24, lean: 1.2 },
      stance: 0.31,
      hands: [0.115, 0.135],
      meet: [0.14, 0.05],
      elbows: 'tuck',
      grip: 'hammer',
      bottomY: 0.21,
      gear: bells,
    }),
  /** One bell stays locked at the ribs while the other arm does its rep. */
  kb_iso_hold_row: () => ({
    ...row({
      hinge: { y: 0.83, z: -0.14, lean: 0.8 },
      hands: [0.24, 0.27],
      meet: [0.13, 0.03],
      elbows: 'tuck',
      grip: 'hammer',
      gear: bells,
    }),
    side: 'alternating',
    waves: (t) => {
      const dip = (from: number) =>
        keyframes((t + 1 - from) % 1, [
          [0, 1],
          [0.17, 0],
          [0.21, 0],
          [0.36, 1],
          [0.98, 1],
        ]);
      return { l: dip(0.03), r: dip(0.53) };
    },
  }),
  kb_wide_elbow_row: () =>
    row({
      hinge: { y: 0.82, z: -0.17, lean: 0.92 },
      hands: [0.26, 0.4],
      meet: [0.32, 0.05],
      elbows: 'wide',
      gear: bells,
    }),
  /** Reaches ahead at the bottom, then sweeps back to the hip pocket. */
  kb_lat_arc_row: () => ({
    ...free({
      style: 'staggered',
      equip: 'kettlebell_single',
      sideMode: 'right',
      torsoLean: 0.92,
    }),
    path: [
      [0.24, 0.56, 0.36],
      [0.26, 0.57, 0.1],
      [0.27, 0.8, -0.16],
    ],
  }),
  kb_kroc_row: () => ({
    ...benchRowRecipe({ posture: 'single_arm_bench_row', style: 'kroc', equip: 'dumbbells' }),
    gear: (eq, pose) => {
      eq.flatBench.visible = true;
      eq.flatBench.position.z = 0.72;
      holdWeight(eq, pose, 'kettlebell_single', ['R']);
    },
  }),
  /** Two fists on the ends of a towel threaded through one handle. */
  kb_towel_row: () =>
    row({
      hinge: { y: 0.83, z: -0.14, lean: 0.88 },
      hands: [0.09, 0.15],
      meet: [0.14, 0.13],
      elbows: 'tuck',
      grip: 'thumbs_up',
      gear: (eq, pose) => {
        const grip = pose.handL.clone().lerp(pose.handR, 0.5);
        grip.y -= 0.2;
        eq.kettlebell.visible = true;
        positionKettlebellAtHand(eq.kettlebell, grip, v(0, 1, 0), v(0, 0, 1));
        clothTails(eq, pose, { L: grip, R: grip }, 0.09);
      },
    }),
  /** The bag runs along the trunk and both forearms wrap under it. */
  sandbag_hug_row: () => {
    const hinge: Hinge = { y: 0.8, z: -0.2, lean: 0.98 };
    const place = (pull: number) => {
      const spot = onTrunk(hinge, lerp(0.17, 0.2, pull), lerp(0.34, 0.235, pull));
      return v(0, spot.y, spot.z);
    };
    return {
      body: () => standing({ ...hinge, stance: 0.2 }),
      protract: [0.045, -0.02],
      pole: [
        [0.95, 0.05, -0.3],
        [0.9, 0.3, -0.3],
      ],
      arms: (pose, { pull }) => {
        const front = pose.torsoForward;
        for (const side of SIDES) {
          const under = place(pull).addScaledVector(front, 0.13);
          under.addScaledVector(v(0, 0.55, 0.83), side === 'L' ? 0.05 : -0.05);
          under.x = sign(side) * 0.05;
          pose[`hand${side}`].copy(under);
          pose[`handPosture${side}`] = 'flat';
          pose[`handPalmNormal${side}`] = front.clone();
          pose[`handForward${side}`] = v(-sign(side), 0, 0);
        }
      },
      gear: (eq, _pose, { pull }) => {
        const { root } = eq.use('sandbag');
        root.position.copy(place(pull));
        root.quaternion.setFromUnitVectors(
          v(1, 0, 0),
          v(0, Math.cos(hinge.lean), Math.sin(hinge.lean)),
        );
      },
    };
  },
  mace_row: () =>
    row({
      hinge: { y: 0.83, z: -0.15, lean: 0.88 },
      hands: [0.24, 0.24],
      meet: [0.12, 0.14],
      gear: levelMace,
    }),
  mace_high_row: () =>
    row({
      hinge: { y: 0.81, z: -0.18, lean: 1 },
      hands: [0.34, 0.34],
      meet: [0.34, 0.14],
      elbows: 'wide',
      gear: levelMace,
    }),
  trap_bar_dead_stop_row: () =>
    row({
      hinge: { y: 0.66, z: -0.2, lean: 1.18 },
      stance: 0.15,
      hands: [0.34, 0.34],
      meet: [0.2, 0.05],
      grip: 'hammer',
      bottomY: 0.295,
      gear: (eq, pose) => holdWeight(eq, pose, 'trap_bar', SIDES),
    }),
  underhand_pendlay_row: () =>
    row({
      hinge: { ...DEADSTOP, y: 0.64 },
      footZ: BEHIND_BAR,
      hands: [0.26, 0.26],
      meet: [0.22, 0.135],
      elbows: 'tuck',
      grip: 'supinated',
      bottomY: 0.21,
      gear: bar,
    }),
  wide_pendlay_row: () =>
    row({
      hinge: { ...DEADSTOP, lean: 1.4 },
      footZ: BEHIND_BAR,
      hands: [0.37, 0.37],
      meet: [0.33, 0.135],
      elbows: 'wide',
      bottomY: 0.21,
      gear: bar,
    }),
  axle_dead_stop_row: () =>
    row({
      hinge: DEADSTOP,
      footZ: BEHIND_BAR,
      hands: [0.31, 0.31],
      meet: [0.24, 0.15],
      bottomY: 0.21,
      gear: axle,
    }),
  axle_row: () =>
    row({
      hinge: { y: 0.81, z: -0.19, lean: 1.05 },
      hands: [0.33, 0.33],
      meet: [0.16, 0.15],
      gear: axle,
    }),
  /** Hips drive through while straight arms hold the plates by their rims. */
  reeves_pull: () => ({
    body: ({ pull }) =>
      standing({
        y: lerp(0.78, 0.885, pull),
        z: lerp(-0.2, 0, pull),
        lean: lerp(0.95, 0, pull),
        stance: 0.16,
      }),
    grip: 'pronated',
    protract: [0.02, -0.035],
    lift: [-0.02, 0.02],
    pole: [
      [0.3, 0.2, -0.93],
      [0.3, 0, -0.95],
    ],
    arms: (pose) => {
      const drop = Math.sqrt(0.516 ** 2 - (RIM_X - 0.196) ** 2);
      for (const side of SIDES) {
        const { y, z } = pose.ribcage;
        pose[`hand${side}`].set(sign(side) * RIM_X, y - 0.022 - drop, z + 0.05);
      }
    },
    gear: rimBar,
  }),
  reeves_row: () =>
    row({
      hinge: { y: 0.82, z: -0.17, lean: 0.96 },
      hands: [RIM_X, RIM_X],
      meet: [0.34, 0.02],
      elbows: 'wide',
      gear: rimBar,
    }),
  arch_braced_row: () =>
    proudChest(
      row({
        hinge: { y: 0.81, z: -0.2, lean: 1.1 },
        hands: [0.36, 0.36],
        meet: [0.24, 0.165],
        gear: bar,
      }),
    ),
  /** Thigh-braced dumbbell row with the elbow out and the palm half turned back. */
  kroc_flared_row: () => ({
    ...free({ style: 'staggered', equip: 'dumbbell_single', sideMode: 'right', torsoLean: 1.02 }),
    grip: [
      [-0.7, 0, 0.7],
      [-0.8, 0, 0.6],
    ],
    pole: ROW_POLES.wide,
    path: rowPath(
      { y: 0.76, z: -0.12, lean: 1.02 },
      { from: 0.27, to: 0.42, along: 0.3, gap: 0.03 },
    ),
  }),
  meadows_wide_row: () =>
    meadows({
      angles: [0.24, 0.5],
      elbow: [
        [0.5, 0.6, -0.6],
        [0.75, 0.6, -0.2],
      ],
    }),
  meadows_top_hold: () => meadows({ angles: [0.24, 0.47], hold: true }),
  meadows_deficit_row: () =>
    meadows({ angles: [0.12, 0.5], block: 0.14, hinge: { y: 0.83, z: -0.18, lean: 1.22 } }),
  meadows_dead_stop_row: () =>
    meadows({ angles: [0.066, 0.36], hinge: { y: 0.58, z: -0.24, lean: 1.28 } }),

  helms_pronated_row: () => ({
    ...helms(),
    grip: 'pronated',
    path: rowPath(HELMS_HINGE, { from: 0.3, to: 0.45, along: 0.28, gap: 0.03 }),
    pole: ROW_POLES.wide,
  }),
  helms_supinated_row: () => ({
    ...helms(),
    grip: 'supinated',
    path: rowPath(HELMS_HINGE, { from: 0.26, to: 0.27, along: 0.07, gap: 0.05 }),
  }),
  helms_one_arm_row: () => ({
    ...helms(),
    side: 'left',
    // The other hand steadies the edge of the pad.
    free: { at: [0.19, 0.8, 0.36], pole: [0.9, 0.1, -0.4] },
    gear: (eq, pose) => {
      eq.inclineBench.visible = true;
      eq.inclineBench.position.z = 0.76;
      holdWeight(eq, pose, 'dumbbells', ['L']);
    },
  }),
  incline_cable_row: () => ({
    ...incline(),
    grip: 'thumbs_up',
    path: [
      [0.25, 0.55, 0.53],
      [0.28, 0.62, 0.22],
      [0.29, 0.68, -0.05],
    ],
    protract: [0.045, -0.03],
    gear: (eq, pose) => {
      inclineBench(eq);
      dualCables(eq, pose, 0.3, 0.75);
    },
  }),
  kelso_wide_dumbbell: () =>
    kelso(0.42, 'pronated', (eq, pose) => holdWeight(eq, pose, 'dumbbells', SIDES)),
  kelso_barbell: () => kelso(0.3, 'pronated', bar),
  kelso_kettlebells: () => kelso(0.14, 'hammer', bells),

  /** The free arm hugs the bench from below. */
  one_arm_seal_row: () => ({
    ...seal({ equip: 'dumbbells', flare: 'tuck', grip: 'neutral' }),
    side: 'left',
    gear: (eq, pose) => {
      eq.flatBench.visible = true;
      eq.setFlatBenchElevated(true);
      holdWeight(eq, pose, 'dumbbells', ['L']);
    },
    free: { at: [0.13, 0.53, 0.3], pole: [0.9, -0.3, -0.3] },
  }),
  axle_seal_row: () => ({
    ...seal({ equip: 'barbell', width: 0.34, grip: 'pronated' }),
    gear: (eq, pose) => {
      eq.flatBench.visible = true;
      eq.setFlatBenchElevated(true);
      axle(eq, pose);
    },
  }),
  /** Dumbbells sweep from under the shoulders back beside the hips. */
  hip_sweep_seal_row: () => ({
    ...seal({ equip: 'dumbbells', flare: 'tuck', grip: 'neutral' }),
    path: [
      [0.28, 0.19, 0.24],
      [0.28, 0.32, -0.02],
      [0.29, 0.66, -0.16],
    ],
  }),
  /** Handles of a landmine that comes in from behind, under the bench. */
  landmine_seal_row: () => {
    const pivotZ = -1.08;
    const arc = landmineArc(pivotZ, 1.21, 0.115);
    const angle = (pull: number) => 0.16 + 0.18 * pull;
    return {
      ...incline(),
      path: undefined,
      arms: (pose, { pull }) => {
        const { y, z } = arc(angle(pull));
        for (const side of SIDES) pose[`hand${side}`].set(sign(side) * 0.23, y, z);
      },
      gear: (eq, _pose, { pull }) => {
        inclineBench(eq);
        const station = placeLandmine(eq, 0, pivotZ, angle(pull));
        const bars = eq.use('landmineRowBars');
        bars.neutral.visible = true;
        bars.wide.visible = false;
        bars.root.position.set(0, 0.08, pivotZ);
        bars.root.quaternion.copy(station.bar.quaternion);
      },
    };
  },
} satisfies Record<string, () => PullRecipe>;
