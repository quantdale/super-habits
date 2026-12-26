import * as THREE from 'three';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import type { ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  mountHeldEquipment,
  placeAgilityCones,
  placeMiniHurdles,
  showTurfTrack,
} from '@/reboot/workout/studio3d/animations/builders/common';
import {
  act,
  type Act,
  type Key,
} from '@/reboot/workout/studio3d/animations/builders/athletic/acts';
import { runningLane } from '@/reboot/workout/studio3d/animations/builders/athletic/floor';
import type { FrameInfo } from '@/reboot/workout/studio3d/animations/builders/athletic/footwork';

/** A drill and the seconds one loop of it takes. */
export type TrackDrill = { seconds: number; hold?: boolean; make: () => ExerciseEvaluator };
export type TrackDrills = Record<string, TrackDrill>;
export type Label = 0 | 1 | 2 | 3;
export type Phases = readonly (readonly [t: number, label: Label])[];

export const openFloor = (eq: EquipmentSet) =>
  showTurfTrack(eq, { showLane: false, showGrid: true });

export const withDowel = (pose: RigPose, { eq }: { eq: EquipmentSet }) => {
  mountHeldEquipment(eq, pose, 'dowel', { grip: 'pronated' });
};

export const withPlate =
  (activeSide: 'L' | 'R' = 'R') =>
  (pose: RigPose, { eq }: { eq: EquipmentSet }) => {
    mountHeldEquipment(eq, pose, 'plate', { activeSide });
  };

export const withMedBall = (pose: RigPose, { eq }: { eq: EquipmentSet }) => {
  mountHeldEquipment(eq, pose, 'medicine_ball');
};

export const withSingleDumbbell =
  (activeSide: 'L' | 'R' = 'R') =>
  (pose: RigPose, { eq }: { eq: EquipmentSet }) => {
    mountHeldEquipment(eq, pose, 'dumbbell_single', { activeSide, grip: 'neutral' });
  };

export const withBand =
  (kind: 'band_mid' | 'band_high' | 'band_hands' = 'band_mid', anchor?: THREE.Vector3) =>
  (pose: RigPose, { eq }: { eq: EquipmentSet }) => {
    mountHeldEquipment(eq, pose, kind, anchor ? { bandAnchor: anchor } : undefined);
  };

/** Equipment standing along the way, which passes by as the athlete travels. */
type Along = {
  /** Metres per loop, ahead or, `sideways`, to the figure's left. */
  travel: number;
  sideways?: boolean;
  /** Places of hurdles along the way. */
  hurdles?: readonly number[];
  /** Cones beside the lane: out to the left, along the way. */
  cones?: readonly (readonly [aside: number, along: number])[];
  /** Height and width of the hurdles against a mini-hurdle of 21 cm. */
  tall?: number;
  wide?: number;
  /** Moves the hurdles off the middle of the lane. */
  aside?: number;
};
const REACH = 1.55;
export const along =
  ({ travel, sideways = false, hurdles, cones, tall = 1, wide = 1, aside = 0 }: Along) =>
  (frame: FrameInfo) => {
    const { eq, view } = frame;
    if (travel) runningLane(travel, sideways)(frame);
    else openFloor(eq);
    /** Every copy of a spot that is in the picture, the nearest first. */
    const near = (spots: readonly (readonly [out: number, at: number])[]) => {
      const seen: { d: number; x: number; z: number }[] = [];
      for (const [out, at] of spots) {
        for (let lap = -6; lap <= 6; lap++) {
          if (lap && !travel) continue;
          const s = at + lap * travel;
          const [x, z] = sideways ? view(s, out) : view(out, s);
          const d = Math.abs(sideways ? x : z);
          if (d < REACH) seen.push({ d, x, z });
        }
      }
      return seen.sort((a, b) => a.d - b.d);
    };
    if (hurdles) {
      const turn = sideways ? Math.PI / 2 : 0;
      // The hurdles share one scale, so their places are given in the scaled frame.
      placeMiniHurdles(
        eq,
        near(hurdles.map((at) => [aside, at] as const))
          .slice(0, 3)
          .map(({ x, z }) => [x / (sideways ? 1 : wide), z / (sideways ? wide : 1), turn] as const),
      ).root.scale.set(sideways ? 1 : wide, tall, sideways ? wide : 1);
    }
    if (cones) {
      placeAgilityCones(
        eq,
        near(cones)
          .slice(0, 5)
          .map(({ x, z }) => [x, z] as const),
      );
    }
  };

export const withDumbbells = (pose: RigPose, { eq }: { eq: EquipmentSet }) => {
  pose.handL.x += 0.08;
  pose.handR.x -= 0.08;
  mountHeldEquipment(eq, pose, 'dumbbells', { grip: 'neutral' });
};

/** The same drill up (or, with a negative slope, down) a ramp. */
export const onSlope = (make: () => ExerciseEvaluator, slope: number) => (): ExerciseEvaluator => {
  const run = make();
  const tan = Math.tan(slope);
  const base = Math.abs(tan) * 1.8;
  const pitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -slope);
  return (ctx) => {
    const out = run(ctx);
    const { pose } = out;
    const lift = base + pose.pelvis.z * tan;
    for (const p of [pose.pelvis, pose.ribcage, pose.head, pose.handL, pose.handR]) p.y += lift;
    if (pose.spineMid) pose.spineMid.y += lift;
    for (const side of ['L', 'R'] as const) {
      const foot = pose[`foot${side}`];
      foot.y += base + foot.z * tan;
      pose[`footForward${side}`]?.applyQuaternion(pitch);
    }
    const { root } = ctx.eq.use('turfTrack');
    root.rotation.x = -slope;
    root.position.y = base;
    return out;
  };
};

/** A held position: only the breath moves the chest. */
export const hold = (
  key: Omit<Key, 't'>,
  o: Partial<Omit<Act, 'keys' | 'total'>> = {},
  seconds = 4.4,
): TrackDrill => ({
  seconds,
  hold: true,
  make: () =>
    act({
      total: seconds,
      phases: [0, 1, 2, 3].map((i) => [(i * seconds) / 4, i as Label] as const),
      ...o,
      keys: [
        { ...key, t: 0, shrug: 0 },
        { t: seconds * 0.45, lean: (key.lean ?? 0) - 0.014, shrug: 0.006 },
      ],
    }),
});

/** A drill written as key positions. */
export const acted = (spec: Act): TrackDrill => ({ seconds: spec.total, make: () => act(spec) });
