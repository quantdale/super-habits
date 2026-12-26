import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  benchSit,
  handOn,
  loopPath,
  ramp,
  sides,
  v,
  type BodyOptions,
  type Vec3,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';
import { childsPose } from '@/reboot/workout/studio3d/animations/builders/mobility/kneel';
import { crossed } from '@/reboot/workout/studio3d/animations/builders/mobility/seats';
import {
  breaths,
  lerp,
  palmOnLeg,
  type BreathRow,
  type Shape,
} from '@/reboot/workout/studio3d/animations/builders/mobility/shapes';

/** Breathing practices sitting up. `d` is how full the lungs are. */

const tall = (d: number, o: Partial<BodyOptions> = {}): RigPose => {
  const p = crossed({ curve: -0.008 + 0.022 * d, neck: [0.06 * (1 - d), 0, 0], ...o });
  for (const s of sides) p[`shoulderLift${s}`] = 0.01 * d;
  return p;
};
const flatOn = (fingers: Vec3, elbow: Vec3) => ({ elbow, flat: [0, 0, 1] as Vec3, fingers });
const onKnee = (p: RigPose, s: 'L' | 'R', palmUp = false) =>
  palmOnLeg(p, s, s, 'thigh', 0.9, palmUp ? { flat: [0, -1, 0] } : {}, palmUp ? 0.092 : 0.08);

const SEATED: Record<string, BreathRow> = {
  // Palms wrapped around the sides of the lower ribs.
  rib_wrap: {
    counts: [4, 0, 6, 0.6],
    offset: 0.08,
    cuts: [0.08, 0.46, 0.97],
    shape: ({ d }) => {
      const p = tall(d);
      for (const s of sides)
        handOn(p, s, 'chest', [0.135 + 0.022 * d, -0.2, 0.05 + 0.012 * d], {
          elbow: [1, -0.2, -0.3],
        });
      return p;
    },
  },
  // Right hand at the nose, tipping from one nostril to the other.
  alternate_nostril: {
    counts: [4, 0, 4, 0],
    loops: 2,
    cuts: [0.25, 0.5, 0.75],
    shape: ({ d, c }) => {
      // Left nostril open for the first and last quarter.
      const side = ramp(c, 0.22, 0.28) - ramp(c, 0.72, 0.78);
      const p = tall(d, { neck: [0.04, 0.04 * (side - 0.5), 0] });
      onKnee(p, 'L', true);
      const nose = p.head.clone().addScaledVector(p.headForward!, 0.135);
      p.handR = nose.add(v(lerp(-0.022, 0.012, side), -0.035, 0));
      p.elbowPoleR = v(-0.75, -0.7, 0.1);
      return p;
    },
  },
  // One hand resting lightly at the base of the throat.
  ocean: {
    counts: [5, 0.5, 5, 0.3],
    offset: 0.05,
    cuts: [0.05, 0.48, 0.54],
    shape: ({ d }) => {
      const p = tall(d);
      onKnee(p, 'L', true);
      handOn(p, 'R', 'chest', [-0.03, 0.03, 0.115 + 0.01 * d], flatOn([1, 0.5, 0], [0.8, -0.7, 0]));
      return p;
    },
  },
  // Hands over the ears, elbows wide.
  humming: {
    counts: [4, 0, 8, 1.2],
    offset: 0.04,
    cuts: [0.04, 0.34, 0.92],
    shape: ({ d }) => {
      const p = tall(d, { neck: [lerp(0.16, 0, d), 0, 0] });
      for (const s of sides) handOn(p, s, 'chest', [0.115, 0.19, 0.02], { elbow: [1, 0.05, 0.15] });
      return p;
    },
  },
  // Chin lifts a little to sip air in, then drops as it goes out through the nose.
  straw_sip: {
    counts: [4, 0.6, 6, 0.4],
    offset: 0.05,
    cuts: [0.05, 0.39, 0.46],
    shape: ({ d }) => {
      const p = tall(d, { neck: [lerp(0.3, -0.24, d), 0, 0] });
      for (const s of sides) onKnee(p, s);
      return p;
    },
  },
  // One palm on the back ribs, one on the front ribs, sitting on a bench.
  rib_guide: {
    counts: [4, 0, 6, 0.5],
    offset: 0.12,
    cuts: [0.06, 0.12, 0.48],
    seat: 'bench',
    shape: ({ d, eq }) => {
      const p = benchSit(eq, 0.0, -0.006 + 0.02 * d, { side: -0.05 + 0.05 * d });
      handOn(p, 'L', 'chest', [0.15 + 0.014 * d, -0.2, -0.045 - 0.014 * d], {
        elbow: [1, 0, -0.6],
      });
      handOn(p, 'R', 'chest', [0.05, -0.17, 0.135 + 0.006 * d], flatOn([1, 0, 0], [0.9, -0.5, 0]));
      return p;
    },
  },
  // Box breath on a chair, hands on the thighs.
  desk_box: {
    counts: [4, 4, 4, 4],
    cuts: [0.25, 0.5, 0.75],
    seat: 'bench',
    shape: ({ d, eq }) => {
      const p = benchSit(eq, 0, -0.008 + 0.022 * d);
      for (const s of sides) {
        p[`shoulderLift${s}`] = 0.01 * d;
        palmOnLeg(p, s, s, 'thigh', 0.62);
      }
      return p;
    },
  },
};

/** Lion's breath: on the heels, rising to breathe in and leaning out over the knees to breathe out. */
const lion: BreathRow = {
  counts: [3, 0.3, 3, 1.2],
  cuts: [0.4, 0.5, 0.82],
  shape: ({ d }) => {
    const p = childsPose(0.2, {
      at: [0, 0.275, -0.25],
      lean: lerp(0.42, 0.02, d),
      hips: { lean: lerp(0.3, 0.05, d) },
      curve: lerp(0.03, 0.01, d),
      neck: [lerp(-0.55, 0, d), 0, 0],
    });
    for (const s of sides) palmOnLeg(p, s, s, 'thigh', 0.86, { elbow: [0.4, -0.4, -1] });
    return p;
  },
};

/** Weight rolling around the sit bones: front, right, back, left. */
const clock: Shape = ({ c }) => {
  const [x, , z] = loopPath(
    c,
    [
      [0, 0, 1],
      [-1, 0, 0],
      [0, 0, -1],
      [1, 0, 0],
    ],
    0.5,
  );
  const p = crossed({
    at: [0.022 * x, 0.13, -0.12 + 0.02 * z],
    lean: 0.16 * z,
    side: 0.16 * x,
    hips: { lean: 0.22 * z, side: 0.16 * x, twist: 0 },
    curve: 0.03 * z,
    neck: [-0.12 * z, -0.12 * x, 0],
  });
  for (const s of sides) onKnee(p, s, true);
  return p;
};

export const BREATH_SEATS = {
  breath_seat: breaths(SEATED),
  lion_breath: breaths({ kneeling: lion }),
  sit_bone_clock: breaths({
    circle: { counts: [1, 1, 1, 1], cuts: [0.25, 0.5, 0.75], shape: clock },
  }),
};
