import type { Side } from '@/reboot/workout/studio3d/rigTypes';
import type { Drill } from '@/reboot/workout/studio3d/animations/builders/athletic/footwork';
import { Legs, type Place } from '@/reboot/workout/studio3d/animations/builders/athletic/legs';
import {
  along,
  type Label,
  type TrackDrill,
} from '@/reboot/workout/studio3d/animations/builders/athletic/track/scene';

/**
 * Running and skipping written step by step, so that one loop can hold several styles: march into
 * skip, drill into sprint, a run-up into a take-off.
 */

/** Places a leg passes on its way: share of its time in the air, place, toes turned out. */
export type Way = readonly (readonly [part: number, at: Place, open?: number])[];
export type Step = {
  /** Seconds since the landing before. */
  dt: number;
  /** Ground covered since then. */
  len: number;
  /** Seconds this foot stays down (after the second landing of a skip). */
  contact: number;
  /** Which foot; the other one than before when left out. */
  side?: Side;
  /** The foot lands a second time after this many seconds, as in a skip. */
  skip?: number;
  /** What this leg does after leaving the ground. */
  way?: Way;
  /** Flight before this landing, and before the second one of a skip. */
  rise?: number;
  hop?: number;
  /** Out from the middle of the lane. */
  width?: number;
  /** Labels from this many seconds after landing. */
  says?: readonly (readonly [after: number, label: Label])[];
  lift?: number;
  ball?: number;
};

export type Gait = Omit<Partial<Drill>, 'steps' | 'beats' | 'phases' | 'travel' | 'props'> & {
  sideways?: boolean;
  hurdles?: readonly number[];
  cones?: readonly (readonly [number, number])[];
  tall?: number;
  wide?: number;
  aside?: number;
};

/** The first landing is `dt` into the loop, the last one closes it. */
export const gait = (list: readonly Step[], o: Gait = {}): TrackDrill => {
  const seconds = list.reduce((sum, s) => sum + s.dt, 0);
  return { seconds, make: () => build(list, seconds, o) };
};

const build = (list: readonly Step[], total: number, o: Gait) => {
  const { sideways = false, hurdles, cones, tall, wide, aside, ...drill } = o;
  const travel = list.reduce((sum, s) => sum + s.len, 0);
  const legs = new Legs();
  const wrap = (t: number) => (t > total + 1e-9 ? t - total : t);
  let t = 0;
  let z = 0;
  let last: Side = 'R';
  const marks = list.map((s) => {
    t += s.dt;
    z += s.len;
    last = s.side ?? (last === 'L' ? 'R' : 'L');
    return { ...s, t, z, side: last };
  });
  const phases: [number, Label][] = [];
  for (const m of marks) {
    for (const [after, label] of m.says ?? []) phases.push([wrap(m.t + after) % total, label]);
  }
  phases.sort((a, b) => a[0] - b[0]);
  for (const side of ['L', 'R'] as const) {
    const own = marks.filter((m) => m.side === side);
    const s = side === 'L' ? 1 : -1;
    own.forEach((m, i) => {
      const next = own[(i + 1) % own.length];
      const land = next.t + (i + 1 === own.length ? total : 0);
      const maxContact = Math.max(0.06, land - m.t - (m.skip ?? 0) - 0.16);
      const off = m.t + (m.skip ?? 0) + Math.min(m.contact, maxContact);
      const air = Math.max(0.16, land - off);
      const spot = (width = 0.08, at: number) =>
        sideways ? ([at + s * width, 0] as const) : ([s * width, at] as const);
      if (m.skip) {
        const second = m.t + m.skip;
        const on = m.z + 0.35 * m.len - (second > total + 1e-9 ? travel : 0);
        legs.foot(wrap(second), side, ...spot(m.width, on), {
          swing: Math.min(0.2, m.skip * 0.6),
          lift: 0.04,
          rise: m.hop ?? m.rise ?? 0,
          ball: m.ball,
        });
      }
      let before = 0;
      for (const [part, at, open] of m.way ?? []) {
        legs.hang(wrap(off + part * air), side, at, (part - before) * air, {
          yaw: open === undefined ? undefined : s * open,
        });
        before = part;
      }
      legs.foot(next.t, side, ...spot(next.width, next.z), {
        swing: (1 - before) * air,
        lift: next.lift ?? (before ? 0.02 : 0.08),
        rise: next.rise ?? 0,
        ball: next.ball,
      });
    });
  }
  return legs.run(total, {
    travel: sideways ? [travel, 0] : [0, travel],
    props: along({ travel, sideways, hurdles, cones, tall, wide, aside }),
    ...drill,
    phases: phases.length ? phases : [[0, 0]],
  });
};

/** `n` steps in a row. */
export const times = (n: number, step: Step | ((i: number) => Step)): Step[] =>
  Array.from({ length: n }, (_, i) => (typeof step === 'function' ? step(i) : step));
export const says = (step: Step, ...labels: NonNullable<Step['says']>): Step => ({
  ...step,
  says: labels,
});
