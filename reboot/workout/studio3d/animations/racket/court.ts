import { roundTrip } from '@/reboot/workout/studio3d/animations/racket/grappling';
import {
  chest,
  locate,
  onShaft,
  plant,
  type Foot,
  type Patch,
  type Phase,
  type Prop,
  type Script,
  type Spot,
} from '@/reboot/workout/studio3d/animations/racket/scriptKit';

/** Moving around a court: a drill is a list of stances and strokes joined by steps. */

const RAD = Math.PI / 180;

/** Keys written at the origin; each one keeps whatever it does not change. */
export function chain(first: Patch, ...rest: Patch[]): Patch[] {
  const out: Patch[] = [
    { d: 0.3, x: 0, z: 0, hip: 0, chest: 0, side: 0, arch: 0, look: [0, 0], ...first },
  ];
  for (const k of rest) out.push({ ...out[out.length - 1], ball: undefined, d: 0.3, ...k });
  return out;
}

export type Carry = Pick<Patch, 'r' | 'l' | 'rk'>;
/** Racket in front, the other hand on its throat. */
export const RACKET_READY: Carry = {
  r: chest(0.1, -0.22, 0.32),
  l: onShaft(0.29),
  rk: [
    [-0.4, 0.58, 0.7],
    [0.9, 0, 0.45],
  ],
};
/** Paddle up in front of the breastbone, free hand beside it. */
export const PADDLE_READY: Carry = {
  r: chest(0.06, -0.12, 0.36),
  l: chest(-0.16, -0.16, 0.32),
  rk: [
    [-0.45, 0.7, 0.55],
    [0.35, 0, 0.94],
  ],
};
export const EMPTY_READY: Carry = {
  r: chest(0.18, -0.16, 0.3),
  l: chest(-0.18, -0.16, 0.3),
};

/** Balanced athletic stance facing the net. */
export const ready = (carry: Carry, more: Patch = {}): Patch => ({
  d: 0.3,
  p: 3,
  x: 0,
  y: 0.74,
  z: -0.06,
  hip: 0,
  chest: 0,
  lean: 20,
  side: 0,
  arch: 0,
  look: [0, 2],
  R: plant(0.25, 0, 12),
  L: plant(-0.25, 0, -12),
  ...carry,
  ...more,
});

type MoveOptions = {
  /** Sideways distance of each foot from the line of travel. */
  width?: number;
  p: Phase;
  /** Number of steps, or of step-and-close pairs. */
  n?: number;
  /** Seconds per step. */
  d?: number;
  lead?: 'R' | 'L';
  /** Way the body faces, when not the way it travels. */
  face?: number;
  y?: number;
  more?: Patch;
};

export class Drill {
  private readonly keys: Patch[] = [];
  private spot: Spot;

  constructor(
    private readonly carry: Carry,
    spot: Partial<Spot> = {},
  ) {
    this.spot = { x: 0, z: 0, h: 0, ...spot };
  }

  /** Plays keys written at the origin where the player now stands. */
  play(...keys: Patch[]): this {
    for (const k of keys) this.keys.push(locate({ x: 0, z: 0, ...k }, this.spot));
    return this;
  }

  ready(more: Patch = {}): this {
    return this.play(ready(this.carry, more));
  }

  /** Changes place or heading without a step; the next stance or stroke moves the feet there. */
  to(spot: Partial<Spot>): this {
    this.spot = { ...this.spot, ...spot };
    return this;
  }

  /** Little hop that lands wide on the balls of the feet. */
  split(p: Phase, more: Patch = {}, high = 0.07): this {
    return this.play(
      ready(this.carry, {
        p,
        d: 0.22,
        y: 0.8 + high,
        lean: 12,
        R: plant(0.18, 0, 8, 34, high),
        L: plant(-0.18, 0, -8, 34, high),
      }),
      ready(this.carry, {
        p,
        d: 0.2,
        y: 0.67,
        R: plant(0.31, 0, 14, 10),
        L: plant(-0.31, 0, -14, 10),
        ...more,
      }),
    );
  }

  private feet(): { R: Foot; L: Foot } {
    const last = this.keys[this.keys.length - 1];
    return { R: last.R!, L: last.L! };
  }

  /** Running or back-pedalling steps to a place. */
  run(x: number, z: number, o: MoveOptions): this {
    const from = this.spot;
    const n = o.n ?? 2;
    const way = Math.atan2(x - from.x, z - from.z);
    const h = o.face ?? way / RAD;
    const [cos, sin] = [Math.cos(h * RAD), Math.sin(h * RAD)];
    const { R, L } = this.feet();
    const feet = { R, L };
    // The foot left furthest behind steps first.
    const behind = (foot: Foot) =>
      foot.plant ? Math.hypot(foot.plant.x - x, foot.plant.z - z) : Infinity;
    let side = o.lead ?? (behind(L) > behind(R) ? 'L' : 'R');
    for (let i = 1; i <= n; i++) {
      const px = from.x + ((x - from.x) * i) / n;
      const pz = from.z + ((z - from.z) * i) / n;
      const out = (o.width ?? 0.11) * (side === 'R' ? 1 : -1);
      const back = side === 'R' ? 'L' : 'R';
      const rear = feet[back].plant;
      if (rear) feet[back] = plant(rear.x, rear.z, rear.yaw, 34);
      feet[side] = plant(
        px + Math.sin(way) * 0.15 + cos * out,
        pz + Math.cos(way) * 0.15 - sin * out,
        h,
      );
      this.keys.push({
        d: o.d ?? 0.24,
        p: o.p,
        h,
        x: px,
        y: o.y ?? 0.79,
        z: pz,
        hip: 0,
        chest: 0,
        lean: o.face === undefined ? 18 : 10,
        side: 0,
        arch: 0,
        look: [Math.max(-60, Math.min(60, -h)), 0],
        ...this.carry,
        ...o.more,
        R: feet.R,
        L: feet.L,
      });
      side = back;
    }
    this.spot = { x, z, h: from.h };
    return this;
  }

  /** Side steps that never cross, chest square to the net. */
  shuffle(x: number, z: number, o: MoveOptions): this {
    const from = this.spot;
    const n = o.n ?? 2;
    const [dx, dz] = [x - from.x, z - from.z];
    const far = Math.hypot(dx, dz);
    const [ux, uz] = [dx / far, dz / far];
    const h = from.h * RAD;
    const lead = ux * Math.cos(h) - uz * Math.sin(h) > 0 ? 'R' : 'L';
    const trail = lead === 'R' ? 'L' : 'R';
    const yaw = (side: 'R' | 'L') => from.h + (side === 'R' ? 10 : -10);
    const foot = (side: 'R' | 'L', t: number, out: number, heel = 0) =>
      plant(from.x + dx * t + ux * out, from.z + dz * t + uz * out, yaw(side), heel);
    for (let i = 0; i < n; i++) {
      const [a, b] = [i / n, (i + 1) / n];
      const stay = this.feet()[trail].plant!;
      const body = (t: number, d: number): Patch => ({
        ...ready(this.carry, { y: o.y ?? 0.69, ...o.more }),
        d: d * ((o.d ?? 0.22) / 0.22),
        p: o.p,
        h: from.h,
        x: from.x + dx * t,
        z: from.z + dz * t - 0.05,
      });
      this.keys.push({
        ...body((a + b) / 2, 0.22),
        [lead]: foot(lead, b, 0.24),
        [trail]: plant(stay.x, stay.z, stay.yaw, 22),
      });
      this.keys.push({
        ...body(b, 0.2),
        [lead]: foot(lead, b, 0.24),
        [trail]: foot(trail, b, i === n - 1 ? -0.24 : -0.13),
      });
    }
    this.spot = { ...from, x, z };
    return this;
  }

  /** Far foot crosses in front of the near one, then the body squares up again. */
  crossover(x: number, z: number, o: MoveOptions): this {
    const from = this.spot;
    const [dx, dz] = [x - from.x, z - from.z];
    const s = dx > 0 ? 1 : -1;
    const [near, far] = s > 0 ? (['R', 'L'] as const) : (['L', 'R'] as const);
    const d = o.d ?? 0.26;
    const base = ready(this.carry, { p: o.p, d, h: from.h, y: o.y ?? 0.75, lean: 14, ...o.more });
    const spot = (t: number, ahead: number, yaw: number, heel = 0) =>
      plant(from.x + dx * t, from.z + dz * t + ahead, yaw, heel);
    this.keys.push(
      {
        ...base,
        x: from.x + dx * 0.3,
        z: from.z + dz * 0.3,
        hip: 44 * s,
        chest: 24 * s,
        look: [0, 0],
        [near]: plant(from.x + s * 0.26, from.z - 0.02, 62 * s),
        [far]: plant(from.x - s * 0.22, from.z, 26 * s, 34),
      },
      {
        ...base,
        x: from.x + dx * 0.66,
        z: from.z + dz * 0.66,
        hip: 66 * s,
        chest: 34 * s,
        [near]: plant(from.x + s * 0.26, from.z - 0.02, 62 * s, 36),
        [far]: spot(0.84, 0.22, 58 * s),
      },
      {
        ...base,
        x,
        z: z - 0.05,
        y: 0.7,
        hip: 6 * s,
        chest: 0,
        [near]: plant(x + s * 0.27, z, 14 * s),
        [far]: spot(0.84, 0.1, 30 * s, 26),
      },
    );
    this.spot = { ...from, x, z };
    return this;
  }

  /** Centres the travel on the stage, props included, and walks home. */
  done(props: Prop[] = [], more: Partial<Script> = {}): Script {
    const [first, ...rest] = this.keys;
    const script = roundTrip(first, ...rest);
    const [sx, sz] = [script.keys[0].x - first.x!, script.keys[0].z - first.z!];
    const moved = props.map(
      (prop): Prop =>
        (stage) =>
          prop({ ...stage, at: (x, y, z) => stage.at(x + sx, y, z + sz) }),
    );
    return { ...script, props: moved, ...more };
  }
}

export const still = (props: Prop[], key: Patch): Script => ({
  hold: true,
  props,
  keys: roundTrip(key).keys,
});
