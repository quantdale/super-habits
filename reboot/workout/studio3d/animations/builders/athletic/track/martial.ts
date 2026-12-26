import * as THREE from 'three';
import { positionBandBetween } from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  mountHeldEquipment,
  showTurfTrack,
} from '@/reboot/workout/studio3d/animations/builders/common';
import {
  act,
  mirrored,
  type Key,
  type V3,
} from '@/reboot/workout/studio3d/animations/builders/athletic/acts';
import {
  anchorBandPost,
  hold,
  openFloor,
  withDowel,
  type TrackDrill,
  type TrackDrills,
} from '@/reboot/workout/studio3d/animations/builders/athletic/track/scene';

/** Karate kihon, Kung Fu Ma-Bu, Taekwondo kicks, Judo uchikomi & renraku, Capoeira, Kali & Kendo. */

const fists = (pose: RigPose) => {
  pose.handPostureL = 'fist';
  pose.handPostureR = 'fist';
};

const flatBlades = (pose: RigPose) => {
  pose.handPostureL = 'flat';
  pose.handPostureR = 'flat';
};

// ---------------------------------------------------------------------------
// Horse stance (Kiba-Dachi / Ma-Bu) & Zenkutsu-Dachi punches
// ---------------------------------------------------------------------------

const horsePunch = (o: { triple?: boolean; chain?: boolean; shuto?: boolean } = {}): TrackDrill => {
  const { triple = false, chain = false, shuto = false } = o;
  const total = triple ? 2.4 : chain ? 1.4 : 2.0;
  const HIPS: V3 = [0, 0.68, 0];
  const FEET: V3 = [0.38, 0, 0.02];
  const KNEES: V3 = [0.74, 0.24, 0.62];
  const hikiteL: V3 = [0.26, 0.88, 0.06];
  const hikiteR: V3 = [-0.26, 0.88, 0.06];
  const punchL = (y: number): V3 => [0.06, y, 0.56];
  const punchR = (y: number): V3 => [-0.06, y, 0.56];

  const keys: Key[] = triple
    ? [
        {
          t: 0,
          hips: HIPS,
          lean: 0.03,
          hands: { L: hikiteL, R: hikiteR },
          elbows: [0.45, -0.45, -0.78],
          feet: FEET,
          knees: KNEES,
        },
        {
          t: 0.45,
          hips: HIPS,
          turn: -0.22,
          hands: { L: punchL(1.24), R: hikiteR },
          feet: FEET,
          knees: KNEES,
        },
        {
          t: 0.95,
          hips: HIPS,
          turn: 0.22,
          hands: { L: hikiteL, R: punchR(1.08) },
          feet: FEET,
          knees: KNEES,
        },
        {
          t: 1.48,
          hips: HIPS,
          turn: -0.24,
          hands: { L: punchL(1.08), R: hikiteR },
          feet: FEET,
          knees: KNEES,
        },
        {
          t: 2.0,
          hips: HIPS,
          turn: 0,
          hands: { L: hikiteL, R: hikiteR },
          feet: FEET,
          knees: KNEES,
        },
      ]
    : shuto
      ? [
          {
            t: 0,
            hips: HIPS,
            lean: 0.04,
            turn: 0.24,
            hands: { L: [0.14, 1.18, 0.46], R: [-0.06, 0.98, 0.24] },
            elbows: [0.65, -0.55, -0.5],
            feet: FEET,
            knees: KNEES,
          },
          {
            t: 0.5,
            hips: HIPS,
            turn: -0.1,
            hands: { L: [0.24, 1.32, 0.16], R: [-0.22, 1.24, 0.24] },
            feet: FEET,
            knees: KNEES,
          },
          {
            t: 1.0,
            hips: HIPS,
            turn: -0.24,
            hands: { L: [0.06, 0.98, 0.24], R: [-0.14, 1.18, 0.46] },
            feet: FEET,
            knees: KNEES,
          },
          {
            t: 1.5,
            hips: HIPS,
            turn: 0.1,
            hands: { L: [0.22, 1.24, 0.24], R: [-0.24, 1.32, 0.16] },
            feet: FEET,
            knees: KNEES,
          },
        ]
      : [
          {
            t: 0,
            hips: HIPS,
            lean: 0.03,
            turn: 0.22,
            hands: { L: hikiteL, R: punchR(1.1) },
            elbows: [0.45, -0.45, -0.78],
            feet: FEET,
            knees: KNEES,
          },
          {
            t: total * 0.5,
            hips: HIPS,
            turn: -0.22,
            hands: { L: punchL(1.1), R: hikiteR },
            feet: FEET,
            knees: KNEES,
          },
        ];

  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys,
        phases: [
          [0, 0],
          [total * 0.25, 1],
          [total * 0.5, 2],
          [total * 0.75, 3],
        ],
        props: ({ eq }) => openFloor(eq),
        finish: shuto ? flatBlades : fists,
      }),
  };
};

const zenkutsuPunch = (mode: 'oi' | 'gyaku' | 'one_two' | 'yori'): TrackDrill => {
  const total = mode === 'one_two' ? 2.4 : 2.2;
  const hikiteL: V3 = [0.26, 0.92, 0.02];
  const hikiteR: V3 = [-0.26, 0.92, 0.02];
  const keys: Key[] =
    mode === 'one_two'
      ? [
          {
            t: 0,
            hips: [0, 0.82, -0.18],
            lean: 0.08,
            turn: -0.35,
            hands: { L: [0.16, 1.16, 0.18], R: [-0.14, 1.12, 0.06] },
            elbows: [0.48, -0.5, -0.72],
            feet: { L: [0.18, 0, 0.06], R: [-0.18, 0, -0.34] },
          },
          {
            t: 0.62,
            hips: [0, 0.74, 0.08],
            lean: 0.12,
            turn: -0.55,
            hands: { L: [0.05, 1.2, 0.68], R: [-0.24, 0.96, 0.04] },
            feet: { L: [0.2, 0, 0.42], R: [-0.18, 0, -0.26] },
            heel: { L: 0.04, R: 0.35 },
          },
          {
            t: 1.24,
            hips: [0, 0.72, 0.14],
            lean: 0.14,
            turn: 0.42,
            hands: { L: [0.24, 0.94, 0.12], R: [-0.04, 1.16, 0.74] },
            feet: { L: [0.2, 0, 0.46], R: [-0.18, 0, -0.22] },
            heel: { L: 0.04, R: 0.55 },
          },
          {
            t: 1.9,
            hips: [0, 0.82, -0.18],
            lean: 0.08,
            turn: -0.35,
            hands: { L: [0.16, 1.16, 0.18], R: [-0.14, 1.12, 0.06] },
            feet: { L: [0.18, 0, 0.06], R: [-0.18, 0, -0.34] },
            heel: { L: 0.04, R: 0.25 },
          },
        ]
      : [
          {
            t: 0,
            hips: [0, 0.84, -0.18],
            lean: 0.06,
            turn: mode === 'oi' ? 0.24 : -0.36,
            hands:
              mode === 'oi'
                ? { L: hikiteL, R: [-0.16, 1.12, 0.18] }
                : { L: [0.16, 1.12, 0.18], R: hikiteR },
            elbows: [0.45, -0.45, -0.77],
            feet: { L: [0.2, 0, mode === 'yori' ? -0.06 : -0.02], R: [-0.18, 0, -0.38] },
          },
          {
            t: 0.95,
            hips: [0, 0.72, mode === 'yori' ? 0.22 : 0.08],
            lean: 0.1,
            turn: mode === 'oi' ? -0.24 : 0.38,
            hands:
              mode === 'oi'
                ? { L: [0.05, 1.14, 0.64], R: [-0.26, 0.92, 0.08] }
                : { L: [0.26, 0.92, 0.08], R: [-0.05, 1.14, mode === 'yori' ? 0.76 : 0.64] },
            feet: {
              L: [0.2, 0, mode === 'yori' ? 0.5 : 0.44],
              R: [-0.18, 0, mode === 'yori' ? -0.08 : -0.34],
            },
            heel: { L: 0.04, R: mode === 'yori' ? 0.35 : 0.12 },
          },
          {
            t: 1.4,
            hips: [0, 0.72, mode === 'yori' ? 0.22 : 0.08],
            lean: 0.1,
            turn: mode === 'oi' ? -0.24 : 0.38,
            hands:
              mode === 'oi'
                ? { L: [0.05, 1.14, 0.64], R: [-0.26, 0.92, 0.08] }
                : { L: [0.26, 0.92, 0.08], R: [-0.05, 1.14, mode === 'yori' ? 0.76 : 0.64] },
            feet: {
              L: [0.2, 0, mode === 'yori' ? 0.5 : 0.44],
              R: [-0.18, 0, mode === 'yori' ? -0.08 : -0.34],
            },
          },
        ];
  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys,
        phases: [
          [0, 0],
          [total * 0.25, 1],
          [total * 0.5, 2],
          [total * 0.75, 3],
        ],
        props: ({ eq }) => openFloor(eq),
        finish: fists,
      }),
  };
};

// ---------------------------------------------------------------------------
// Kicks: Yoko-Geri (side), Ushiro-Geri (back), Kakato/Crescent (axe), Hook/Wheel
// ---------------------------------------------------------------------------

const sideKick = (o: { left?: boolean; crossStep?: boolean; hook?: boolean } = {}): TrackDrill => {
  const { left = false, crossStep = false, hook = false } = o;
  const total = crossStep ? 2.5 : 2.2;
  const raw: Key[] = [
    {
      t: 0,
      hips: [0, 0.85, 0],
      lean: 0.05,
      yaw: 0.25,
      hands: { L: [0.22, 1.24, 0.24], R: [-0.22, 1.24, 0.24] },
      elbows: [0.65, -0.5, -0.56],
      feet: { L: [0.14, 0, 0.06], R: [-0.22, 0, crossStep ? -0.24 : -0.14] },
    },
    {
      t: total * 0.26,
      hips: [0.08, 0.86, 0],
      yaw: 0.85,
      side: 0.22,
      hands: { L: [0.26, 1.24, 0.2], R: [-0.18, 1.24, 0.2] },
      feet: { L: [0.1, 0, 0], R: [-0.14, 0.56, 0.14] },
      knees: { L: [0.55, 0.25, 0.78], R: [-0.22, 0.82, 0.52] },
    },
    {
      t: total * 0.5,
      hips: [0.1, 0.85, 0],
      yaw: 1.05,
      side: 0.42,
      hands: { L: [0.28, 1.22, 0.18], R: [-0.16, 1.22, 0.18] },
      feet: { L: [0.1, 0, 0], R: hook ? [-0.56, 0.9, 0.42] : [-0.62, 0.9, 0.22] },
      knees: { L: [0.55, 0.25, 0.78], R: [-0.25, 0.8, 0.52] },
    },
    ...(hook
      ? [
          {
            t: total * 0.66,
            hips: [0.1, 0.85, 0] as V3,
            yaw: 0.95,
            side: 0.36,
            feet: { L: [0.1, 0, 0] as V3, R: [-0.46, 0.92, -0.14] as V3 },
            knees: { L: [0.55, 0.25, 0.78] as V3, R: [-0.35, 0.78, 0.5] as V3 },
          },
        ]
      : []),
    {
      t: total * 0.78,
      hips: [0.06, 0.86, 0],
      yaw: 0.8,
      side: 0.2,
      feet: { L: [0.1, 0, 0], R: [-0.14, 0.54, 0.12] },
      knees: { L: [0.55, 0.25, 0.78], R: [-0.22, 0.82, 0.52] },
    },
  ];
  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys: left ? mirrored(raw) : raw,
        phases: [
          [0, 0],
          [total * 0.25, 1],
          [total * 0.5, 2],
          [total * 0.76, 3],
        ],
        props: ({ eq }) => openFloor(eq),
        finish: fists,
      }),
  };
};

const backKick = (
  o: { left?: boolean; spin?: boolean; jump?: boolean; wheel?: boolean } = {},
): TrackDrill => {
  const { left = false, spin = false, jump = false, wheel = false } = o;
  const total = spin || wheel ? 2.5 : 2.2;
  const raw: Key[] = [
    {
      t: 0,
      hips: [0, 0.85, 0],
      lean: 0.08,
      yaw: 0,
      hands: { L: [0.24, 1.24, 0.28], R: [-0.24, 1.24, 0.28] },
      elbows: { L: [0.68, -0.45, -0.58], R: [-0.68, -0.45, -0.58] },
      feet: { L: [0.14, 0, 0.08], R: [-0.18, 0, -0.2] },
    },
    {
      t: total * 0.26,
      hips: [0.04, jump ? 0.96 : 0.85, 0.02],
      lean: 0.24,
      yaw: 1.45,
      hands: { L: [0.36, 1.22, -0.18], R: [0.32, 1.22, 0.24] },
      elbows: { L: [-0.1, -0.55, -0.82], R: [-0.1, -0.55, 0.82] },
      feet: { L: [0.12, jump ? 0.1 : 0, 0.04], R: [-0.16, 0.44, 0.06] },
    },
    {
      t: total * 0.52,
      hips: [0.04, 0.84, 0.02],
      lean: 0.46,
      yaw: 2.75,
      hands: { L: [-0.28, 1.12, -0.46], R: [0.28, 1.12, -0.46] },
      elbows: { L: [-0.68, -0.45, 0.58], R: [0.68, -0.45, 0.58] },
      feet: { L: [0.12, 0, 0.04], R: wheel ? [-0.32, 0.9, 0.58] : [-0.14, 0.84, 0.66] },
      knees: { L: [0.15, 0.25, -0.94], R: [-0.2, -0.7, -0.68] },
    },
    {
      t: total * 0.78,
      hips: [0.02, 0.85, 0],
      lean: 0.22,
      yaw: 1.4,
      hands: { L: [0.36, 1.22, -0.18], R: [0.32, 1.22, 0.24] },
      elbows: { L: [-0.1, -0.55, -0.82], R: [-0.1, -0.55, 0.82] },
      feet: { L: [0.12, 0, 0.04], R: [-0.18, 0.36, -0.06] },
    },
  ];
  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys: left ? mirrored(raw) : raw,
        phases: [
          [0, 0],
          [total * 0.24, 1],
          [total * 0.48, 2],
          [total * 0.74, 3],
        ],
        props: ({ eq }) => openFloor(eq),
        finish: (pose) => {
          fists(pose);
          pose.headForward = new THREE.Vector3(0, -0.04, 1);
        },
      }),
  };
};

const axeCrescentKick = (
  o: { left?: boolean; outside?: boolean; ginga?: boolean } = {},
): TrackDrill => {
  const { left = false, outside = false, ginga = false } = o;
  const total = ginga ? 2.6 : 2.2;
  const raw: Key[] = [
    {
      t: 0,
      hips: [0, 0.84, ginga ? -0.14 : 0],
      lean: ginga ? 0.14 : 0.05,
      hands: { L: [0.34, 1.24, 0.14], R: [-0.34, 1.24, 0.14] },
      elbows: [0.78, -0.45, -0.44],
      feet: { L: [0.14, 0, 0.06], R: [-0.18, 0, ginga ? -0.42 : -0.2] },
    },
    {
      t: total * 0.32,
      hips: [0.02, 0.86, 0],
      lean: -0.08,
      yaw: outside ? -0.18 : 0.18,
      hands: { L: [0.36, 1.24, 0.1], R: [-0.36, 1.24, 0.1] },
      feet: { L: [0.14, 0, 0], R: [outside ? -0.02 : -0.34, 0.72, 0.52] },
      knees: { L: [0.1, 0.15, 0.98], R: [-0.14, 0.75, 0.65] },
    },
    {
      t: total * 0.54,
      hips: [0.02, 0.86, 0],
      lean: -0.15,
      yaw: outside ? 0.22 : -0.14,
      hands: { L: [0.36, 1.24, 0.1], R: [-0.36, 1.24, 0.1] },
      feet: { L: [0.14, 0, 0], R: [outside ? -0.32 : -0.06, 1.18, 0.66] },
      knees: { L: [0.1, 0.15, 0.98], R: [-0.14, 0.8, 0.58] },
    },
    {
      t: total * 0.78,
      hips: [0, 0.85, 0],
      lean: 0.08,
      yaw: 0,
      hands: { L: [0.34, 1.24, 0.14], R: [-0.34, 1.24, 0.14] },
      feet: { L: [0.14, 0, 0.04], R: [-0.16, 0.22, 0.28] },
    },
  ];
  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys: left ? mirrored(raw) : raw,
        phases: [
          [0, 0],
          [total * 0.28, 1],
          [total * 0.52, 2],
          [total * 0.76, 3],
        ],
        props: ({ eq }) => openFloor(eq),
        finish: fists,
      }),
  };
};

// ---------------------------------------------------------------------------
// Judo uchikomi & renraku chains
// ---------------------------------------------------------------------------

const judoUchikomi = (
  o: {
    reap?: boolean;
    osoto?: boolean;
    band?: boolean;
    chain?: boolean;
    taiOtoshi?: boolean;
  } = {},
): TrackDrill => {
  const { reap = false, osoto = false, band = false, chain = false, taiOtoshi = false } = o;
  const total = chain ? 2.6 : 2.2;
  const entryYaw = osoto ? 0.35 : 2.68;
  const entryY = reap ? 0.78 : taiOtoshi ? 0.64 : 0.68;
  const entryPitch = reap ? 0.56 : osoto ? 0.46 : 0.32;
  const midKey = (t: number): Key => ({
    t,
    hips: [0, 0.8, 0],
    lean: 0.22,
    yaw: osoto ? 0.18 : 1.35,
    hands: osoto
      ? { L: [0.28, 1.18, 0.42], R: [-0.22, 1.28, 0.42] }
      : { L: [0.38, 1.18, -0.22], R: [0.34, 1.28, 0.26] },
    elbows: osoto
      ? { L: [0.7, -0.4, -0.4], R: [-0.7, -0.2, -0.4] }
      : { L: [-0.15, -0.5, -0.82], R: [-0.15, -0.5, 0.82] },
    feet: { L: [0.18, 0, 0.02], R: [-0.16, 0.08, 0.04] },
  });
  const entryHands: Key['hands'] = osoto
    ? { L: [0.28, 1.06, 0.46], R: [-0.22, 1.24, 0.46] }
    : { L: [-0.28, 1.08, -0.44], R: [0.26, 1.16, -0.44] };
  const entryElbows: Key['elbows'] = osoto
    ? { L: [0.7, -0.4, -0.4], R: [-0.7, -0.2, -0.4] }
    : { L: [-0.72, -0.42, 0.56], R: [0.72, -0.42, 0.56] };
  const keys: Key[] = [
    {
      t: 0,
      hips: [0, 0.86, -0.14],
      lean: 0.08,
      yaw: 0,
      hands: { L: [0.26, 1.22, 0.34], R: [-0.24, 1.3, 0.34] },
      elbows: { L: [0.72, -0.42, -0.54], R: [-0.72, -0.42, -0.54] },
      feet: { L: [0.18, 0, -0.06], R: [-0.18, 0, 0.06] },
    },
    midKey(total * 0.24),
    {
      t: total * 0.48,
      hips: [0, entryY, 0.08],
      lean: entryPitch,
      yaw: entryYaw,
      hands: entryHands,
      elbows: entryElbows,
      feet: reap
        ? { L: [0.14, 0, 0.04], R: [-0.16, 0.56, 0.54] }
        : osoto
          ? { L: [0.18, 0, 0.26], R: [-0.16, 0.48, -0.36] }
          : taiOtoshi
            ? { L: [0.22, 0, 0.06], R: [-0.46, 0, -0.12] }
            : { L: [0.18, 0, 0.04], R: [-0.18, 0, 0.04] },
      knees: reap
        ? { L: [0.15, 0.2, -0.95], R: [-0.2, -0.3, 0.92] }
        : { L: [0.2, 0.2, -0.95], R: [-0.2, 0.2, -0.95] },
    },
    {
      t: total * 0.64,
      hips: [0, entryY, 0.08],
      lean: entryPitch,
      yaw: entryYaw,
      hands: entryHands,
      elbows: entryElbows,
      feet: reap
        ? { L: [0.14, 0, 0.04], R: [-0.16, 0.56, 0.54] }
        : osoto
          ? { L: [0.18, 0, 0.26], R: [-0.16, 0.48, -0.36] }
          : taiOtoshi
            ? { L: [0.22, 0, 0.06], R: [-0.46, 0, -0.12] }
            : { L: [0.18, 0, 0.04], R: [-0.18, 0, 0.04] },
    },
    midKey(total * 0.82),
  ];
  return {
    seconds: total,
    make: () =>
      act({
        total,
        keys,
        phases: [
          [0, 0],
          [total * 0.24, 1],
          [total * 0.48, 2],
          [total * 0.76, 3],
        ],
        props: ({ eq }) => openFloor(eq),
        finish: (pose, { eq }) => {
          pose.handPostureL = 'grip';
          pose.handPostureR = 'grip';
          if (band) {
            const ring = anchorBandPost(eq, -0.35, 0.62, 1.15);
            const toPost = ring.clone().sub(pose.pelvis).setY(0).normalize();
            const across = new THREE.Vector3(toPost.z, 0, -toPost.x);
            const guide = (h: THREE.Vector3) => {
              const s = h.clone().sub(pose.pelvis).dot(across) >= 0 ? 1 : -1;
              return pose.pelvis
                .clone()
                .addScaledVector(across, s * 0.72)
                .addScaledVector(toPost, -0.16)
                .setY(0.46);
            };
            positionBandBetween(eq.use('resistanceBand'), [
              pose.handL,
              guide(pose.handL),
              ring,
              guide(pose.handR),
              pose.handR,
            ]);
          }
        },
      }),
  };
};

// ---------------------------------------------------------------------------
// Kendo & Kali stick/dowel drills
// ---------------------------------------------------------------------------

const kendoCut = (fullArc: boolean): TrackDrill => ({
  seconds: fullArc ? 2.2 : 2.4,
  make: () =>
    act({
      total: fullArc ? 2.2 : 2.4,
      keys: [
        {
          t: 0,
          hips: [0, 0.85, -0.14],
          lean: 0.04,
          hands: { L: [0.12, 1.04, 0.4], R: [-0.12, 1.12, 0.44] },
          elbows: [0.55, -0.7, -0.42],
          feet: { L: [0.12, 0, -0.3], R: [-0.12, 0, 0.06] },
          heel: { L: 0.25, R: 0.02 },
        },
        {
          t: 0.62,
          hips: [0, 0.87, 0.02],
          lean: -0.04,
          hands: { L: [0.16, 1.68, 0.32], R: [-0.16, 1.68, 0.32] },
          elbows: [0.55, -0.7, 0.45],
          feet: { L: [0.12, 0, -0.14], R: [-0.12, 0.08, 0.26] },
        },
        {
          t: 1.15,
          hips: [0, 0.8, 0.2],
          lean: 0.08,
          hands: fullArc
            ? { L: [0.12, 0.88, 0.56], R: [-0.12, 0.8, 0.62] }
            : { L: [0.12, 1.06, 0.54], R: [-0.12, 1.12, 0.62] },
          elbows: [0.55, -0.65, -0.45],
          feet: { L: [0.12, 0, -0.02], R: [-0.12, 0, 0.44] },
          heel: { L: 0.28, R: 0.02 },
        },
        {
          t: 1.65,
          hips: [0, 0.84, 0.16],
          lean: 0.04,
          hands: { L: [0.12, 1.04, 0.46], R: [-0.12, 1.12, 0.52] },
          feet: { L: [0.12, 0, -0.04], R: [-0.12, 0, 0.36] },
        },
      ],
      phases: [
        [0, 0],
        [0.5, 1],
        [1.05, 2],
        [1.6, 3],
      ],
      props: ({ eq }) => showTurfTrack(eq, { showLane: true, showGrid: false }),
      finish: withDowel,
    }),
});

const kaliSlash = (fiveAngles: boolean): TrackDrill => ({
  seconds: 2.6,
  make: () =>
    act({
      total: 2.6,
      keys: [
        {
          t: 0,
          hips: [0, 0.82, 0.1],
          lean: 0.1,
          turn: -0.35,
          hands: { L: [0.3, 1.18, 0.32], R: [-0.34, 1.38, 0.3] },
          elbows: [0.75, -0.45, -0.4],
          feet: { L: [0.18, 0, 0.16], R: [-0.18, 0, -0.14] },
        },
        {
          t: 0.65,
          hips: [0.18, 0.78, -0.12],
          lean: 0.14,
          turn: 0.38,
          hands: { L: [0.42, 1.14, 0.24], R: [-0.02, 0.96, 0.46] },
          feet: { L: [0.34, 0, -0.22], R: [-0.08, 0, 0.1] },
        },
        {
          t: 1.3,
          hips: [0, 0.82, 0.1],
          lean: 0.1,
          turn: 0.28,
          hands: fiveAngles
            ? { L: [0.34, 1.14, 0.28], R: [-0.12, 1.34, 0.46] }
            : { L: [0.32, 1.24, 0.28], R: [-0.34, 1.18, 0.38] },
          feet: { L: [0.18, 0, 0.16], R: [-0.18, 0, -0.14] },
        },
        {
          t: 1.95,
          hips: [-0.18, 0.78, -0.12],
          lean: 0.14,
          turn: -0.38,
          hands: fiveAngles
            ? { L: [0.24, 1.12, 0.28], R: [-0.22, 1.14, 0.56] }
            : { L: [0.24, 1.12, 0.28], R: [-0.38, 0.98, 0.44] },
          feet: { L: [0.08, 0, 0.1], R: [-0.34, 0, -0.22] },
        },
      ],
      phases: [
        [0, 0],
        [0.65, 1],
        [1.3, 2],
        [1.95, 3],
      ],
      props: ({ eq }) => openFloor(eq),
      finish: (pose, { eq }) =>
        mountHeldEquipment(eq, pose, 'dowel', { activeSide: 'R', grip: 'neutral' }),
    }),
});

export const MARTIAL_DRILLS: TrackDrills = {
  // Horse stance & Kung Fu Ma-Bu (5)
  karate_kiba_dachi_chudan_tsuki_single: horsePunch(),
  karate_kiba_dachi_sanbon_tsuki_triple: horsePunch({ triple: true }),
  kungfu_mabu_horse_stance_hold_iso: hold(
    {
      hips: [0, 0.64, 0],
      lean: 0.02,
      hands: [0.26, 0.86, 0.06],
      elbows: [0.45, -0.45, -0.78],
      feet: [0.4, 0, 0.02],
      knees: [0.76, 0.24, 0.6],
    },
    { finish: fists },
  ),
  kungfu_mabu_chong_quan_chain_punch: horsePunch({ chain: true }),
  karate_kiba_dachi_shuto_uke_knifehand: horsePunch({ shuto: true }),

  // Zenkutsu-Dachi & Fudo-Dachi (5)
  karate_zenkutsu_oi_zuki_chudan_step: zenkutsuPunch('oi'),
  karate_zenkutsu_gyaku_zuki_reverse: zenkutsuPunch('gyaku'),
  karate_zenkutsu_kizami_gyaku_one_two: zenkutsuPunch('one_two'),
  karate_fudo_dachi_rooted_gyaku_hold: hold(
    {
      hips: [0, 0.72, 0.06],
      lean: 0.08,
      turn: 0.34,
      hands: { L: [0.26, 0.92, 0.06], R: [-0.04, 1.14, 0.62] },
      elbows: [0.45, -0.45, -0.77],
      feet: { L: [0.22, 0, 0.42], R: [-0.2, 0, -0.34] },
      knees: { L: [0.18, 0.3, 0.94], R: [-0.28, 0.3, 0.91] },
    },
    { finish: fists },
  ),
  karate_yori_ashi_slide_in_gyaku_zuki: zenkutsuPunch('yori'),

  // Side kicks & hook kick (7)
  karate_yoko_geri_keage_right_snap: sideKick(),
  karate_yoko_geri_kekomi_left_thrust: sideKick({ left: true }),
  karate_kosa_dachi_crossover_yoko_kekomi: sideKick({ crossStep: true }),
  karate_yoko_geri_chamber_lockout_hold_r: hold(
    {
      hips: [0.1, 0.85, 0],
      yaw: 1.02,
      side: 0.44,
      hands: { L: [0.28, 1.22, 0.18], R: [-0.16, 1.22, 0.18] },
      elbows: [0.65, -0.5, -0.56],
      feet: { L: [0.1, 0, 0], R: [-0.72, 0.94, 0.24] },
      knees: { L: [0.55, 0.25, 0.78], R: [-0.25, 0.8, 0.52] },
    },
    { finish: fists },
  ),
  tkd_cut_step_defensive_yeop_chagi: sideKick({ left: true }),
  tkd_huryeo_chagi_lead_whip_hook_r: sideKick({ hook: true }),
  martial_prebout_yoko_geri_side_kick_chamber_open: sideKick(),

  // Back kicks & 360 wheel kick (6)
  karate_ushiro_geri_linear_right_thrust: backKick(),
  karate_ushiro_geri_linear_left_thrust: backKick({ left: true }),
  tkd_step_across_spinning_dwit_chagi: backKick({ spin: true }),
  karate_ushiro_geri_lockout_iso_hold: hold(
    {
      hips: [0.04, 0.84, 0.02],
      lean: 0.46,
      yaw: 2.75,
      hands: { L: [-0.28, 1.12, -0.46], R: [0.28, 1.12, -0.46] },
      elbows: { L: [-0.68, -0.45, 0.58], R: [0.68, -0.45, 0.58] },
      feet: { L: [0.12, 0, 0.04], R: [-0.14, 0.84, 0.66] },
      knees: { L: [0.15, 0.25, -0.94], R: [-0.2, -0.7, -0.68] },
    },
    {
      finish: (pose) => {
        fists(pose);
        pose.headForward = new THREE.Vector3(0, -0.04, 1);
      },
    },
  ),
  tkd_jumping_turn_dwit_chagi_pop: backKick({ jump: true }),
  tkd_twit_huryeo_360_wheel_kick_flow: backKick({ wheel: true }),

  // Axe & crescent kicks (5)
  karate_kakato_otoshi_right_axe_drop: axeCrescentKick(),
  tkd_skip_step_lead_axe_kick: axeCrescentKick({ left: true }),
  karate_soto_mikazuki_outer_sweep_right: axeCrescentKick({ outside: true }),
  karate_kakato_apex_flexibility_hold: hold(
    {
      hips: [0.02, 0.86, 0],
      lean: -0.14,
      hands: { L: [0.36, 1.24, 0.1], R: [-0.36, 1.24, 0.1] },
      elbows: [0.78, -0.45, -0.44],
      feet: { L: [0.14, 0, 0], R: [-0.08, 1.16, 0.66] },
      knees: { L: [0.1, 0.15, 0.98], R: [-0.14, 0.8, 0.58] },
    },
    { finish: fists },
  ),
  martial_prebout_progressive_axe_crescent_leg_swing: axeCrescentKick({ outside: true }),

  // Judo uchikomi, chains & banded (11)
  judo_uchikomi_o_goshi_major_hip_right: judoUchikomi(),
  judo_uchikomi_morote_seoi_standing_sprint: judoUchikomi(),
  judo_uchikomi_uchi_mata_ken_ken_chase: judoUchikomi({ reap: true }),
  judo_uchikomi_uchi_mata_high_reap_hold: hold(
    {
      hips: [0, 0.78, 0.08],
      lean: 0.56,
      yaw: 2.68,
      hands: { L: [-0.28, 1.08, -0.44], R: [0.26, 1.16, -0.44] },
      elbows: { L: [-0.72, -0.42, 0.56], R: [0.72, -0.42, 0.56] },
      feet: { L: [0.14, 0, 0.04], R: [-0.16, 0.56, 0.54] },
      knees: { L: [0.15, 0.2, -0.95], R: [-0.2, -0.3, 0.92] },
    },
    {
      finish: (pose) => {
        pose.handPostureL = 'grip';
        pose.handPostureR = 'grip';
      },
    },
  ),
  judo_uchikomi_harai_goshi_three_step_turn: judoUchikomi({ reap: true }),
  judo_uchikomi_osoto_gari_cross_step_power: judoUchikomi({ osoto: true }),
  judo_chain_kouchi_to_ippon_seoi_nage: judoUchikomi({ chain: true }),
  judo_chain_ouchi_gari_to_uchi_mata: judoUchikomi({ chain: true, reap: true }),
  judo_banded_morote_seoi_speed_uchikomi: judoUchikomi({ band: true }),
  judo_banded_uchi_mata_reap_uchikomi: judoUchikomi({ band: true, reap: true }),
  judo_banded_tai_otoshi_snap_uchikomi: judoUchikomi({ band: true, taiOtoshi: true }),

  // Capoeira (2)
  capoeira_seq_ginga_to_meia_lua_de_frente: axeCrescentKick({ ginga: true }),
  capoeira_seq_ginga_spin_armada_chain: backKick({ wheel: true }),

  // Kali & Kendo (5)
  kali_eskrima_female_triangle_heaven_six_dowel: kaliSlash(false),
  kali_eskrima_cinco_teros_five_angles_dowel: kaliSlash(true),
  kendo_okuri_ashi_fumikomi_men_uchi_strike: kendoCut(false),
  kendo_jogeburi_deep_full_arc_shinai_conditioning: kendoCut(true),
  kendo_ayumi_ashi_suri_ashi_sliding_advance: zenkutsuPunch('yori'),
};
