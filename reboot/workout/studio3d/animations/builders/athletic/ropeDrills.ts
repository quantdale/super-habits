import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import {
  positionSegmentBetween,
  updateLinePoints,
  type ExerciseEvaluator,
} from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose, Side } from '@/reboot/workout/studio3d/rigTypes';
import {
  clampPoseArms,
  makeTallKneelingBase,
  showTurfTrack,
} from '@/reboot/workout/studio3d/animations/builders/common';
import {
  track,
  type Drill,
  type StepOptions,
  type Track,
} from '@/reboot/workout/studio3d/animations/builders/athletic/footwork';
import { every } from '@/reboot/workout/studio3d/animations/builders/athletic/ladderDrills';
import { Legs } from '@/reboot/workout/studio3d/animations/builders/athletic/legs';

const TAU = Math.PI * 2;
type Label = 0 | 1 | 2 | 3;
type Phases = readonly (readonly [number, Label])[];
const SIDES = [
  ['L', 1],
  ['R', -1],
] as const;
const open = (eq: EquipmentSet) => showTurfTrack(eq, { showLane: false, showGrid: true });

// ---------------------------------------------------------------------------
// Jump rope
// ---------------------------------------------------------------------------

type Skip = {
  /** Seconds per hop, and how long of it is spent in the air. */
  hop: number;
  air: number;
  rise: number;
  hops: number;
  /** Rope turns passed since the start, in revolutions; it is under the feet at whole numbers. */
  turns?: (hop: number) => number;
  /** 0 with the hands beside the hips, 1 with the arms crossed. */
  cross?: Track;
  /** Puts the feet down for hop `k`, landing at second `t`. */
  feet: (legs: Legs, k: number, t: number, o: StepOptions) => void;
  phases: Phases;
} & Omit<Partial<Drill>, 'phases'>;

const skip =
  ({ hop, air, rise, hops, turns = (h) => h, cross, feet, phases, ...drill }: Skip) =>
  () => {
    const legs = new Legs();
    const total = hop * hops;
    for (let k = 1; k <= hops; k++) feet(legs, k, k * hop, { swing: air, lift: 0.015, rise });
    return legs.run(total, {
      height: 0.88,
      land: 0.03,
      lean: 0.04,
      smooth: 0.6 * hop,
      drive: 0,
      ball: 0.3,
      ...drill,
      phases,
      props: ({ eq }) => open(eq),
      finish: (pose, { beat, eq, air: up }) => {
        // The rope is halfway through the flight when it passes under the shoes.
        const turn = turns((beat + air / 2) / hop) * TAU;
        const folded = track(cross, beat, total);
        const y = pose.pelvis.y - up * 0.5 + 0.09;
        const ends: Record<Side, THREE.Vector3> = { L: pose.handL, R: pose.handR };
        for (const [side, s] of SIDES) {
          // Small circles from the wrists.
          pose[`hand${side}`].set(
            s * THREE.MathUtils.lerp(0.35, -0.13, folded),
            y - 0.02 * Math.cos(turn) - 0.04 * folded,
            pose.pelvis.z + 0.17 - 0.02 * Math.sin(turn) + folded * (s > 0 ? 0.19 : 0.1),
          );
          pose[`elbowPole${side}`]
            .set(s * (0.25 + folded * 0.6), -0.35, -0.9 + folded * 0.4)
            .normalize();
          const handle = side === 'L' ? eq.jumpRopeHandleL : eq.jumpRopeHandleR;
          const out = folded > 0.5 ? -s : s;
          handle.visible = true;
          handle.position.copy(pose[`hand${side}`]);
          handle.rotation.set(0, out > 0 ? 0 : Math.PI, 0);
          ends[side] = pose[`hand${side}`].clone();
          ends[side].x += s * THREE.MathUtils.lerp(0.1, -0.1, folded);
        }
        eq.jumpRopeLine.visible = true;
        const middle = ends.L.clone().lerp(ends.R, 0.5);
        const down = middle.y - 0.018;
        const points: THREE.Vector3[] = [];
        for (let i = 0; i <= 28; i++) {
          const u = i / 28;
          const bow = Math.pow(Math.sin(u * Math.PI), 0.62);
          const spread = 1 + (0.22 + folded * 1.3) * Math.sin(u * Math.PI);
          const reach = Math.cos(turn) > 0 ? down : down * 1.06;
          points.push(
            new THREE.Vector3(
              middle.x + (THREE.MathUtils.lerp(ends.L.x, ends.R.x, u) - middle.x) * spread,
              middle.y - Math.cos(turn) * bow * reach,
              // Down in front, back under the feet and up behind.
              middle.z - 0.12 * bow - Math.sin(turn) * bow * 0.85,
            ),
          );
        }
        updateLinePoints(eq.jumpRopeLine, points);
      },
    });
  };

/** Both feet land together around (x, z). */
const together =
  (x: number, z: number, half = 0.055) =>
  (legs: Legs, k: number, t: number, o: StepOptions) => {
    const s = k % 2 ? 1 : -1;
    legs.foot(t, 'L', s * x + half, s * z, o).foot(t, 'R', s * x - half, s * z, o);
  };
/** One foot lands per turn while the other hangs at `at`: outward, up and ahead. */
const oneByOne =
  (at: readonly [number, number, number]) => (legs: Legs, k: number, t: number, o: StepOptions) => {
    const side: Side = k % 2 ? 'L' : 'R';
    legs.foot(t, side, side === 'L' ? 0.08 : -0.08, 0, o);
    legs.hang(t + 0.04, side === 'L' ? 'R' : 'L', at, (o.swing ?? 0.2) + 0.04);
  };
const pass = (hop: number, air: number, labels: readonly [Label, Label, Label, Label]): Phases => [
  [0, labels[0]],
  [hop - air, labels[1]],
  [hop, labels[2]],
  [2 * hop - air, labels[3]],
];

export const JUMP_ROPE_DRILLS: Record<string, () => ExerciseEvaluator> = {
  jump_rope_boxer_step: skip({
    hop: 0.5,
    air: 0.27,
    rise: 0.13,
    hops: 2,
    // Weight on one foot; the other only touches its toes to the floor.
    feet: (legs, k, t, o) => {
      const stand: Side = k % 2 ? 'L' : 'R';
      for (const [side, s] of SIDES) {
        const taps = side !== stand;
        legs.foot(t, side, s * (taps ? 0.08 : 0.04), taps ? 0.05 : -0.02, {
          ...o,
          lift: 0.06,
          ball: taps ? 0.65 : 0.2,
        });
      }
    },
    sideLean: [
      [0.2, 0.05],
      [0.7, -0.05],
    ],
    phases: pass(0.5, 0.27, [2, 3, 0, 1]),
  }),
  jump_rope_alternate_foot_run: skip({
    hop: 0.36,
    air: 0.2,
    rise: 0.06,
    hops: 2,
    feet: oneByOne([0.08, 0.2, -0.14]),
    phases: pass(0.36, 0.2, [2, 3, 0, 1]),
  }),
  jump_rope_high_knees: skip({
    hop: 0.34,
    air: 0.2,
    rise: 0.06,
    hops: 2,
    feet: oneByOne([0.08, 0.46, 0.2]),
    lean: 0,
    phases: pass(0.34, 0.2, [0, 1, 2, 3]),
  }),
  jump_rope_double_unders: skip({
    hop: 0.8,
    air: 0.42,
    rise: 0.22,
    hops: 1,
    // Two quick turns in the air, then the rope floats over the top while the feet are down.
    turns: (h) => 2 * h + 0.5 + 0.314 * Math.sin(TAU * h),
    feet: together(0, 0),
    lean: 0,
    phases: [
      [0, 3],
      [0.2, 0],
      [0.42, 1],
      [0.6, 2],
    ],
  }),
  jump_rope_criss_cross: skip({
    hop: 0.55,
    air: 0.25,
    rise: 0.08,
    hops: 2,
    cross: [
      [0.02, 1],
      [0.16, 1],
      [0.42, 0],
      [0.62, 0],
    ],
    feet: together(0, 0),
    phases: [
      [0, 2],
      [0.16, 3],
      [0.36, 0],
      [0.66, 1],
      [0.98, 2],
    ],
  }),
  jump_rope_side_to_side_ski: skip({
    hop: 0.45,
    air: 0.25,
    rise: 0.08,
    hops: 2,
    feet: together(0.14, 0, 0.045),
    phases: pass(0.45, 0.25, [2, 3, 0, 1]),
  }),
  jump_rope_front_to_back_bell: skip({
    hop: 0.45,
    air: 0.25,
    rise: 0.08,
    hops: 2,
    feet: together(0, 0.13),
    phases: pass(0.45, 0.25, [2, 3, 0, 1]),
  }),
  jump_rope_single_leg_hop: skip({
    hop: 0.42,
    air: 0.23,
    rise: 0.07,
    hops: 8,
    // Four hops on the left foot, then four on the right.
    feet: (legs, k, t, o) => {
      const side: Side = k <= 4 ? 'L' : 'R';
      const free: Side = side === 'L' ? 'R' : 'L';
      legs.foot(t, side, side === 'L' ? 0.05 : -0.05, 0, o);
      if (k % 4 === 1) legs.hang(t + 0.06, free, [0.08, 0.26, -0.2], 0.29);
    },
    phases: [
      ...every<Label>(1.68, 3.36, [
        [0, 3],
        [0.42, 0],
        [0.62, 1],
        [0.84, 2],
        [1.05, 1],
        [1.26, 0],
        [1.46, 3],
      ]),
    ],
  }),
  jump_rope_mummy_kicks: skip({
    hop: 0.4,
    air: 0.22,
    rise: 0.07,
    hops: 2,
    feet: oneByOne([0.07, 0.16, 0.42]),
    lean: -0.02,
    height: 0.89,
    phases: pass(0.4, 0.22, [0, 1, 2, 3]),
  }),
};

// ---------------------------------------------------------------------------
// Battle ropes
// ---------------------------------------------------------------------------

type Point = readonly [out: number, up: number, ahead: number];
/** Where a hand is at a moment: outward from the middle, above the floor, ahead of the feet. */
type Hand = (t: number, side: Side) => Point;

/** The figure stands well back so the waves have room to run. */
const STAND = -0.42;
const POST = new THREE.Vector3(0, 0.14, 1.48);
/** Seconds a wave needs from the hands to the post. */
const RUN = 0.55;

/**
 * Ropes repeat what the hands did a moment ago, later and later toward the post, so slams,
 * circles and side-to-side whips all send their own wave.
 */
const drawRopes = (eq: EquipmentSet, pose: RigPose, hand: Hand, t: number) => {
  const ropes = eq.use('battleRopes');
  for (const [side, s] of SIDES) {
    const segments = side === 'L' ? ropes.ropeL : ropes.ropeR;
    const start = pose[`hand${side}`];
    const n = segments.length;
    let before = start.clone();
    const now = hand(t, side);
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      const then = hand(t - u * RUN, side);
      const keep = 1 - u * u;
      // Hangs from the hand down to the floor, then lies along it.
      const slack = Math.max(0, 1 - u * 1.5);
      const next = new THREE.Vector3(
        THREE.MathUtils.lerp(start.x, POST.x + s * 0.04, u) + s * (then[0] - now[0]) * keep,
        Math.max(
          0.03,
          0.05 + (start.y - 0.05) * slack * slack + (then[1] - now[1]) * keep * (1 - slack * slack),
        ),
        THREE.MathUtils.lerp(start.z, POST.z, u),
      );
      if (i === n) next.copy(POST).setX(s * 0.04);
      // Waves on the floor part stand on it instead of sinking in.
      if (u > 0.3 && i < n) next.y = Math.max(0.03, next.y + (then[1] - 0.95) * 0.35 * keep);
      positionSegmentBetween(segments[i - 1], before, next);
      before = next;
    }
  }
};

const grab = (pose: RigPose, hand: Hand, t: number, x: number, z: number) => {
  for (const [side, s] of SIDES) {
    const [out, up, ahead] = hand(t, side);
    pose[`hand${side}`].set(x + s * out, up, z + ahead);
    pose[`elbowPole${side}`].set(s * 0.45, -0.7, -0.5).normalize();
  }
  clampPoseArms(pose);
};

type Ropes = Omit<Partial<Drill>, 'phases'> & {
  total: number;
  hand: Hand;
  legs?: (legs: Legs) => void;
  phases: Phases;
};
const ropes =
  ({ total, hand, legs: feet, ...drill }: Ropes) =>
  () => {
    const legs = new Legs();
    if (feet) feet(legs);
    else legs.foot(0.01, 'L', 0.24, 0).foot(0.01, 'R', -0.24, 0);
    return legs.run(total, {
      center: [0, -STAND],
      height: 0.74,
      lean: 0.3,
      drive: 0,
      kneesOut: 0.3,
      hipShift: -0.1,
      props: ({ eq }) => open(eq),
      ...drill,
      finish: (pose, { beat, eq }) => {
        grab(pose, hand, beat, pose.pelvis.x, STAND);
        drawRopes(eq, pose, hand, beat);
      },
    });
  };

/** Alternating up-and-down waves, `size` high to each side of `level`. */
const waves =
  (period: number, size: number, level = 0.92, ahead = 0.34): Hand =>
  (t, side) => [
    0.23,
    level + size * Math.sin((t / period) * TAU + (side === 'L' ? 0 : Math.PI)),
    ahead,
  ];
/** Hands go round: up on the outside and down in the middle, or the other way about. */
const circles =
  (period: number, inward: boolean): Hand =>
  (t) => {
    const a = (t / period) * TAU * (inward ? 1 : -1);
    return [0.27 + 0.17 * Math.cos(a), 0.95 + 0.2 * Math.sin(a), 0.36];
  };
/** Both hands follow the same height and reach. */
const both =
  (total: number, up: Track, ahead: Track, out: Track = 0.2): Hand =>
  (t) => [track(out, t, total), track(up, t, total), track(ahead, t, total)];

const slam = 1;
const squat = 1.6;
const jack = 1;
export const BATTLE_ROPE_DRILLS: Record<string, () => ExerciseEvaluator> = {
  battle_rope_rapid_alternating_waves: ropes({
    total: 0.4,
    hand: waves(0.4, 0.17),
    phases: [
      [0, 0],
      [0.1, 1],
      [0.2, 2],
      [0.3, 3],
    ],
  }),
  // The right arm whips; the left keeps its rope still beside the hip.
  battle_rope_one_arm_waves: ropes({
    total: 0.4,
    hand: (t, side) => (side === 'L' ? [0.3, 0.76, 0.06] : waves(0.4, 0.18)(t, 'L')),
    phases: [
      [0, 1],
      [0.1, 2],
      [0.3, 1],
    ],
  }),
  battle_rope_double_arm_slams: ropes({
    total: slam,
    hand: both(
      slam,
      [
        [0, 0.58],
        [0.5, 1.5],
        [0.6, 1.5],
        [0.88, 0.58],
      ],
      [
        [0, 0.3],
        [0.5, 0.42],
        [0.88, 0.3],
      ],
    ),
    height: [
      [0.02, 0.72],
      [0.5, 0.83],
      [0.6, 0.83],
      [0.9, 0.72],
    ],
    lean: [
      [0.02, 0.42],
      [0.5, 0.1],
      [0.6, 0.1],
      [0.9, 0.42],
    ],
    phases: [
      [0, 3],
      [0.12, 0],
      [0.44, 1],
      [0.64, 2],
      [0.9, 3],
    ],
  }),
  battle_rope_power_slams_squat: ropes({
    total: squat,
    hand: both(
      squat,
      [
        [0, 0.42],
        [0.12, 0.42],
        [0.75, 1.92],
        [0.9, 1.92],
        [1.3, 0.42],
      ],
      [
        [0.12, 0.36],
        [0.75, 0.2],
        [0.9, 0.2],
        [1.3, 0.36],
      ],
    ),
    // Right up onto the toes, then down into a full squat with the slam.
    height: [
      [0.12, 0.5],
      [0.75, 0.97],
      [0.9, 0.97],
      [1.32, 0.5],
    ],
    lean: [
      [0.12, 0.5],
      [0.75, 0],
      [0.9, 0],
      [1.32, 0.5],
    ],
    hipShift: [
      [0.12, -0.2],
      [0.75, 0.03],
      [0.9, 0.03],
      [1.32, -0.2],
    ],
    phases: [
      [0, 3],
      [0.22, 0],
      [0.68, 1],
      [0.95, 2],
      [1.36, 3],
    ],
  }),
  battle_rope_jumping_jacks: ropes({
    total: jack,
    legs: (legs) => {
      const hop = { swing: 0.28, lift: 0.03, rise: 0.05 };
      legs.foot(jack / 2, 'L', 0.36, 0, hop).foot(jack / 2, 'R', -0.36, 0, hop);
      legs.foot(jack, 'L', 0.09, 0, hop).foot(jack, 'R', -0.09, 0, hop);
    },
    hand: both(
      jack,
      [
        [0.02, 0.78],
        [0.27, 1.36],
        [0.5, 1.86],
        [0.58, 1.86],
        [0.8, 1.36],
      ],
      [
        [0.02, 0.16],
        [0.52, 0.14],
      ],
      [
        [0.02, 0.32],
        [0.28, 0.66],
        [0.5, 0.12],
        [0.58, 0.12],
        [0.8, 0.66],
      ],
    ),
    height: 0.85,
    lean: 0.06,
    land: 0.04,
    hipShift: 0,
    phases: [
      [0, 3],
      [0.12, 0],
      [0.44, 1],
      [0.62, 2],
      [0.92, 3],
    ],
  }),
  battle_rope_inward_circles: ropes({
    total: 0.8,
    hand: circles(0.8, true),
    phases: [
      [0, 0],
      [0.15, 1],
      [0.35, 2],
      [0.55, 3],
      [0.72, 0],
    ],
  }),
  battle_rope_outward_circles: ropes({
    total: 0.8,
    hand: circles(0.8, false),
    phases: [
      [0, 2],
      [0.12, 3],
      [0.32, 0],
      [0.52, 1],
      [0.72, 2],
    ],
  }),
  battle_rope_floor_snakes: ropes({
    total: 0.7,
    // Level hands: in front of the navel, then outside the hips.
    hand: (t) => [0.27 - 0.17 * Math.cos((t / 0.7) * TAU), 0.72, 0.36],
    height: 0.66,
    lean: 0.42,
    phases: [
      [0, 0],
      [0.1, 1],
      [0.25, 2],
      [0.45, 3],
      [0.62, 0],
    ],
  }),
  battle_rope_lateral_shuffle_waves: ropes({
    total: 2.4,
    hand: waves(0.48, 0.15, 0.9),
    legs: (legs) => {
      const slide = { swing: 0.3, lift: 0.04, rise: 0 };
      // Two slides to the left, two back; the feet never touch.
      for (const [half, s] of [
        [0, 1],
        [1.2, -1],
      ] as const) {
        const [lead, trail] = s > 0 ? (['L', 'R'] as const) : (['R', 'L'] as const);
        legs
          .foot(half + 0.3, lead, s * 0.2, 0, slide)
          .foot(half + 0.58, trail, -s * 0.18, 0, slide);
        legs
          .foot(half + 0.84, lead, s * 0.52, 0, slide)
          .foot(half + 1.1, trail, s * 0.12, 0, slide);
      }
    },
    smooth: 0.5,
    height: 0.72,
    phases: [
      [0, 0],
      [0.95, 1],
      [1.2, 2],
      [2.15, 3],
    ],
  }),
  battle_rope_kneeling_waves: () => {
    const hand = waves(0.5, 0.17, 0.74, 0.36);
    return ({ cycle01, eq }) => {
      const t = cycle01 * 0.5;
      eq.floorMat.visible = true;
      const pose = makeTallKneelingBase(0.1);
      for (const p of [pose.pelvis, pose.ribcage, pose.head, pose.footL, pose.footR]) p.z += STAND;
      pose.headForward = new THREE.Vector3(0, -0.1, 1).normalize();
      grab(pose, hand, t, 0, STAND);
      drawRopes(eq, pose, hand, t);
      return {
        pose,
        phaseIndex: cycle01 < 0.12 ? 0 : cycle01 < 0.45 ? 1 : cycle01 < 0.85 ? 2 : 3,
        contraction01: 0.85,
        cycle01,
      };
    };
  },
};
