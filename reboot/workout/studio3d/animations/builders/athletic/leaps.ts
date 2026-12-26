import { easeInOut, type ExerciseEvaluator } from '@/reboot/workout/studio3d/poseHelpers';
import type { EquipmentSet } from '@/reboot/workout/studio3d/equipment';
import type { Side } from '@/reboot/workout/studio3d/rigTypes';
import {
  Steps,
  runDrill,
  type Drill,
  type StepOptions,
} from '@/reboot/workout/studio3d/animations/builders/athletic/footwork';

/**
 * Jumps written on a clock in seconds. Between take-off and landing the body follows a ballistic
 * arc; on the ground the hips load, launch at the speed the arc needs, and give on landing at the
 * speed they arrive with, so nothing changes pace abruptly.
 */

type Vec3 = readonly [x: number, y: number, z: number];
export type Keys = readonly (readonly [time: number, value: number])[];

export type LeapOptions = StepOptions & {
  /** Height of the surfaces it leaves from and lands on. */
  from?: number;
  to?: number;
  /** Lands on this foot only. */
  one?: Side;
  /** Half the distance between the feet on landing. */
  half?: number;
  /** Depth of the dip before take-off and how long before it is reached. */
  load?: number;
  prep?: number;
  /** Depth of the landing, the time it takes to get there and how long it is held. */
  give?: number;
  soak?: number;
  hold?: number;
};

type Leap = Required<
  Pick<LeapOptions, 'from' | 'to' | 'load' | 'prep' | 'give' | 'soak' | 'hold'>
> & { off: number; land: number; rise: number };

/** How much taller than flat-footed standing the hips are at take-off and touchdown. */
const REACH = 0.055;

export class Stage {
  readonly steps = new Steps({ dt: 0 });
  private readonly leaps: Leap[] = [];

  private to(t: number): Steps {
    this.steps.at = t;
    return this.steps;
  }
  /** Both feet stand hip width around (x, z) from time `t`. */
  feet(t: number, x: number, z: number, o: StepOptions & { half?: number } = {}): this {
    this.to(t).hop(x, z, { half: 0.13, swing: 0.35, rise: 0, ...o });
    return this;
  }
  /** One foot arrives at (x, z). */
  foot(t: number, side: Side, x: number, z: number, o: StepOptions = {}): this {
    this.to(t).step(side, x, z, { swing: 0.42, lift: 0.1, rise: 0, ...o });
    return this;
  }
  /** One foot arrives at a place in the air, measured from under the hips. */
  hang(t: number, side: Side, at: Vec3, swing = 0.3): this {
    this.to(t).hang(side, at, { swing });
    return this;
  }
  /** Leaves the ground at `off` and lands around (x, z) at `land`, flying `rise` high. */
  leap(off: number, land: number, rise: number, x: number, z: number, o: LeapOptions = {}): this {
    const { from = 0, to = 0, one, half = 0.13, load = 0.24, prep = 0.24 } = o;
    const { give = 0.19, soak = 0.22, hold = 0, ...rest } = o;
    const step: StepOptions = {
      swing: land - off,
      lift: Math.max(0.03, rise * 0.95),
      y: to,
      ...pickStep(rest),
      rise,
    };
    if (one) this.to(land).step(one, x, z, step);
    else this.to(land).hop(x, z, { half, ...step });
    this.leaps.push({ off, land, rise, from, to, load, prep, give, soak, hold });
    return this;
  }

  /** Hip height against standing, and the floor under the body. */
  private curves(total: number, points: Keys | undefined, floors: Keys) {
    type Knot = { t: number; h: number; v: number };
    const knots: Knot[] = [];
    const ground: [number, number][] = floors.map(([t, y]) => [t, y]);
    const n = this.leaps.length;
    this.leaps.forEach((leap, i) => {
      const { off, land, rise, from, to } = leap;
      const T = land - off;
      knots.push({ t: off, h: REACH, v: (to - from + 4 * rise) / T });
      knots.push({ t: land, h: REACH, v: (to - from - 4 * rise) / T });
      ground.push([off, from], [land, to]);
      if (points) return;
      const next = this.leaps[(i + 1) % n];
      const until = next.off + (i + 1 === n ? total : 0) - land;
      if (until < leap.soak + leap.hold + next.prep + 0.12) {
        // Straight into the next one.
        knots.push({ t: land + until * 0.48, h: -Math.max(leap.give, next.load), v: 0 });
        return;
      }
      const low = land + leap.soak;
      knots.push({ t: low, h: -leap.give, v: 0 });
      if (leap.hold) knots.push({ t: low + leap.hold, h: -leap.give, v: 0 });
      const rest = low + leap.hold + 0.45;
      const dip = land + until - next.prep;
      if (dip - rest > 0.4) {
        knots.push({ t: rest, h: 0, v: 0 }, { t: Math.max(rest, dip - 0.45), h: 0, v: 0 });
      }
      knots.push({ t: dip, h: -next.load, v: 0 });
    });
    for (const [t, h] of points ?? []) knots.push({ t, h, v: 0 });
    for (const k of knots) k.t = ((k.t % total) + total) % total;
    knots.sort((a, b) => a.t - b.t);
    ground.sort((a, b) => a[0] - b[0]);
    const flying = (t: number) => this.leaps.find((l) => t >= l.off && t < l.land);

    const around = <K>(list: readonly K[], when: (k: K) => number, t: number) => {
      let i = list.length - 1;
      while (i >= 0 && when(list[i]) > t) i--;
      const a = list[(i + list.length) % list.length];
      const b = list[(i + 1) % list.length];
      const span = when(b) - when(a) + (i < 0 || i === list.length - 1 ? total : 0);
      const u = span > 1e-6 ? (t - when(a) + (i < 0 ? total : 0)) / span : 0;
      return { a, b, span, u };
    };
    const hips = (t: number) => {
      if (flying(t)) return REACH;
      const { a, b, span, u } = around(knots, (k) => k.t, t);
      const [u2, u3] = [u * u, u * u * u];
      return (
        (2 * u3 - 3 * u2 + 1) * a.h +
        (u3 - 2 * u2 + u) * span * a.v +
        (3 * u2 - 2 * u3) * b.h +
        (u3 - u2) * span * b.v
      );
    };
    const floor = (t: number) => {
      if (ground.length === 0) return 0;
      const { a, b, u } = around(ground, (k) => k[0], t);
      return a[1] + (b[1] - a[1]) * (flying(t) ? u : easeInOut(u));
    };
    return { hips, floor };
  }

  /** Arms swing back while loading, drive up through take-off and come down on landing. */
  private armKeys(total: number, peak: number, back: number, rest: number): Keys {
    const keys: [number, number][] = [];
    this.leaps.forEach(({ off, land, prep }, i) => {
      const next = this.leaps[(i + 1) % this.leaps.length];
      const until = next.off + (i + 1 === this.leaps.length ? total : 0) - land;
      keys.push([off - prep * 0.8, back], [off + 0.02, peak * 0.62]);
      keys.push([(off + land) / 2 + 0.04, peak], [land + 0.02, peak * 0.45]);
      if (until > next.prep + 0.7) keys.push([land + 0.3, rest], [land + until - prep - 0.4, rest]);
    });
    return wrapKeys(keys, total);
  }
  private leanKeys(total: number): Keys {
    const keys: [number, number][] = [];
    this.leaps.forEach(({ off, land, prep, load, give, soak, hold }) => {
      keys.push([off - prep, 0.12 + load * 1.35], [off + 0.03, 0.06]);
      keys.push([land - 0.03, 0.1], [land + soak, 0.12 + give * 1.35]);
      if (hold) keys.push([land + soak + hold, 0.12 + give * 1.35]);
    });
    return wrapKeys(keys, total);
  }

  build(
    total: number,
    {
      floor,
      points,
      floors = [],
      peak = 2.75,
      back = -0.85,
      rest = 0.12,
      ...drill
    }: Partial<Drill> & {
      phases: Drill['phases'];
      /** Puts the equipment in place. */
      floor?: (eq: EquipmentSet) => void;
      /** Hip height against standing, replacing the automatic dips. */
      points?: Keys;
      /** Extra keys for the height of the ground under the body, for steps up and down. */
      floors?: Keys;
      /** Arm swing: highest, furthest back and at rest. */
      peak?: number;
      back?: number;
      rest?: number;
    },
  ): ExerciseEvaluator {
    this.steps.at = total;
    const { hips, floor: ground } = this.curves(total, points, floors);
    return runDrill({
      height: 0.87,
      smooth: 0.4,
      drive: 0.3,
      arms: 'swing',
      elbow: 0.55,
      props: ({ eq }) => floor?.(eq),
      ...(this.leaps.length > 0
        ? { swing: this.armKeys(total, peak, back, rest), lean: this.leanKeys(total) }
        : {}),
      ...drill,
      steps: this.steps,
      beats: total,
      dip: (t) => -hips(t),
      ground,
    });
  }
}

function pickStep(o: StepOptions): StepOptions {
  const out: Record<string, unknown> = {};
  for (const key of ['yaw', 'swing', 'lift', 'ball', 'spin', 'y'] as const) {
    if (o[key] !== undefined) out[key] = o[key];
  }
  return out;
}

/** Keys brought into one loop, in order, keeping the first of any that nearly coincide. */
function wrapKeys(keys: readonly (readonly [number, number])[], total: number): Keys {
  const sorted = keys
    .map(([t, v]) => [((t % total) + total) % total, v] as const)
    .sort((a, b) => a[0] - b[0]);
  return sorted.filter(([t], i) => i === 0 || t - sorted[i - 1][0] > 0.03);
}

/** A track made of eased keys that may end a loop full turns away from where it began. */
export const turning = (keys: Keys) => (t: number) => {
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1][0] <= t) i++;
  const [t0, v0] = keys[i];
  if (t <= t0 || i + 1 === keys.length) return v0;
  const [t1, v1] = keys[i + 1];
  return v0 + (v1 - v0) * easeInOut((t - t0) / (t1 - t0));
};
