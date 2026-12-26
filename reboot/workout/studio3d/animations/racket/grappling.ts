import {
  aim,
  chest,
  flip,
  joints,
  kneel,
  leg,
  locate,
  place,
  plant,
  seq,
  type Key,
  type Patch,
  type Phase,
  type Script,
  type Spot,
} from '@/reboot/workout/studio3d/animations/racket/scriptKit';

/** Wrestling, judo, jiu-jitsu, capoeira and kali, each against an imagined partner in front. */

type Planted = NonNullable<Key['R']['plant']>;

/**
 * Centres the travel on the stage and walks back to the start one foot at a time, so no loop ends
 * with both feet gliding home.
 */
export function roundTrip(first: Patch, ...rest: Patch[]): Script {
  const keys = seq(first, ...rest);
  const start = keys[0];
  const last = keys[keys.length - 1];
  const gap = (side: 'R' | 'L') => {
    const [a, b] = [start[side].plant, last[side].plant];
    return a && b ? Math.hypot(a.x - b.x, a.z - b.z) : 0.5;
  };
  const far = Math.max(gap('R'), gap('L'));
  if (far > 0.12) {
    const steps = far > 0.95 ? 6 : far > 0.62 ? 4 : 2;
    const travel = { x: start.x - last.x, z: start.z - last.z };
    const h = (last.h * Math.PI) / 180;
    const across = travel.x * Math.cos(h) - travel.z * Math.sin(h);
    // Sideways, the near foot opens and the other closes, so the legs never cross.
    const shuffle = Math.abs(across) > 0.7 * Math.hypot(travel.x, travel.z);
    const nearer = across > 0 ? 'R' : 'L';
    const opens = shuffle ? nearer : gap('R') > gap('L') ? 'L' : 'R';
    const done = { R: 0, L: 0 };
    const mix = (a: number, b: number, t: number) => a + (b - a) * t;
    const footAt = (side: 'R' | 'L') => {
      const [a, b] = [last[side], start[side]];
      const t = done[side];
      if (t === 0 || t === 1 || !a.plant || !b.plant) return t === 0 ? a : b;
      const [p, q]: Planted[] = [a.plant, b.plant];
      return plant(mix(p.x, q.x, t), mix(p.z, q.z, t), mix(p.yaw, q.yaw, t), 6);
    };
    for (let n = 1; n < steps; n++) {
      const side = n % 2 === 1 ? opens : opens === 'R' ? 'L' : 'R';
      done[side] = shuffle ? Math.ceil(n / 2) / (steps / 2) : n / (steps - 1);
      const t = (done.R + done.L) / 2;
      keys.push({
        ...start,
        R: footAt('R'),
        L: footAt('L'),
        d: steps === 2 ? 0.34 : 0.26,
        p: 3,
        ball: undefined,
        x: mix(last.x, start.x, t),
        z: mix(last.z, start.z, t),
        h: mix(last.h, start.h + Math.round((last.h - start.h) / 360) * 360, t),
      });
    }
  }
  const middle = (v: number[]) => -(Math.min(...v) + Math.max(...v)) / 2;
  const shift = { x: middle(keys.map((k) => k.x)), z: middle(keys.map((k) => k.z)), h: 0 };
  return { keys: keys.map((k) => locate(k, shift) as Key) };
}

// ---------------------------------------------------------------------------
// Wrestling
// ---------------------------------------------------------------------------

const TIE = { r: chest(0.14, -0.14, 0.34), l: chest(-0.16, -0.16, 0.32) };
/** Hands locked round one or two legs. */
const LOCK = { r: chest(0.07, -0.16, 0.33), l: chest(-0.07, -0.18, 0.33) };
const HIP_LOCK = { r: chest(0.04, -0.24, 0.31), l: chest(-0.05, -0.27, 0.31) };

const READY: Patch = {
  d: 0.4,
  x: 0,
  y: 0.7,
  z: 0,
  hip: 0,
  chest: 0,
  lean: 36,
  side: 0,
  arch: 0,
  look: [0, 4],
  R: plant(0.18, 0.14, 8),
  L: plant(-0.2, -0.1, -14, 14),
  ...TIE,
};
const ready = (more: Patch): Patch => ({ ...READY, ...more });
const at = (spot: Spot, more: Patch): Patch => locate(ready(more), spot);

/** Level drop, deep step, knee touch: the parts every shot is made of. */
const drop = (p: Phase, y = 0.52): Patch => ready({ p, d: 0.3, y, z: 0.02, lean: 40 });
const deepStep = (p: Phase, x = 0.1): Patch =>
  ready({
    p,
    d: 0.24,
    x: x * 0.5,
    y: 0.5,
    z: 0.32,
    lean: 34,
    R: plant(x, 0.52, 6),
    L: plant(-0.2, -0.1, -10, 46),
    r: aim(6, -22, 0.9),
    l: aim(-6, -22, 0.9),
  });
const kneeTouch = (p: Phase, x = 0.1, hands: Patch = LOCK): Patch =>
  ready({
    p,
    d: 0.26,
    x,
    y: 0.47,
    z: 0.56,
    lean: 16,
    R: kneel(x + 0.04, 0.62, 0),
    L: plant(x - 0.36, 0.7, -14),
    ...hands,
  });
/** Both feet back under the hips after a knee touch. */
const riseUp = (p: Phase, spot: Spot, hands: Patch = LOCK, y = 0.76): Patch =>
  at(spot, { p, d: 0.36, y, lean: 24, ...hands });

const wrestling = {
  doubleLeg: () =>
    roundTrip(
      READY,
      drop(0),
      deepStep(1),
      kneeTouch(2),
      riseUp(3, { x: 0, z: 0.72, h: 0 }),
      riseUp(3, { x: 0, z: 0.72, h: 0 }, LOCK, 0.8),
    ),
  sweepSingle: () => {
    const corner = { x: 0.42, z: 0.62, h: -62 };
    return roundTrip(
      READY,
      drop(0),
      ready({
        p: 1,
        d: 0.26,
        x: 0.2,
        y: 0.52,
        z: 0.26,
        lean: 38,
        R: plant(0.42, 0.46, -10),
        r: aim(-12, -26, 0.88),
        l: aim(-14, -34, 0.88),
      }),
      at(corner, { p: 2, d: 0.34, y: 0.54, lean: 26, ...HIP_LOCK }),
      at(corner, { p: 3, d: 0.36, y: 0.8, lean: 12, ...HIP_LOCK, r: chest(0.04, -0.18, 0.3) }),
    );
  },
  highCrotch: () =>
    roundTrip(
      READY,
      ready({ p: 0, d: 0.2, y: 0.68 }),
      drop(1, 0.48),
      deepStep(2, 0.02),
      kneeTouch(2, 0, { r: chest(0.0, 0.0, 0.36), l: chest(-0.1, -0.24, 0.32) }),
      riseUp(3, { x: 0.12, z: 0.86, h: -52 }, HIP_LOCK, 0.7),
    ),
  highCrotchCrackdown: () =>
    roundTrip(
      READY,
      drop(0),
      deepStep(1, 0.02),
      kneeTouch(1, 0, { r: chest(0.0, 0.0, 0.36), l: chest(-0.1, -0.24, 0.32) }),
      ready({
        p: 2,
        d: 0.34,
        x: 0.08,
        y: 0.5,
        z: 0.62,
        hip: -80,
        chest: -76,
        lean: 14,
        side: -24,
        R: kneel(0.06, 0.68, -60),
        L: plant(0.36, 0.42, -86, 20),
        ...LOCK,
      }),
      riseUp(3, { x: 0.06, z: 0.74, h: -90 }, LOCK, 0.66),
      riseUp(3, { x: -0.18, z: 0.74, h: -90 }, LOCK, 0.76),
    ),
  duckUnder: () =>
    roundTrip(
      READY,
      ready({ p: 0, d: 0.3, y: 0.7, lean: 28, r: aim(-4, 42, 0.78, [1, -0.3, 0]) }),
      ready({ p: 1, d: 0.26, y: 0.46, lean: 34, r: aim(0, 52, 0.72, [1, -0.3, 0]) }),
      ready({
        p: 2,
        d: 0.28,
        x: 0.16,
        y: 0.48,
        z: 0.3,
        lean: 30,
        side: 16,
        arch: 0.03,
        R: plant(0.3, 0.48, -8),
        r: aim(20, 60, 0.7, [1, -0.3, 0]),
        l: aim(-20, -10, 0.8),
      }),
      at({ x: 0.36, z: 0.7, h: -110 }, { p: 3, d: 0.4, y: 0.74, lean: 14, ...LOCK }),
    ),
  duckUnderLift: () => {
    const behind = { x: 0.34, z: 0.66, h: -100 };
    return roundTrip(
      READY,
      ready({ p: 0, d: 0.26, y: 0.74, lean: 20, r: aim(-4, 56, 0.86, [1, -0.3, 0]) }),
      ready({ p: 1, d: 0.26, y: 0.44, lean: 14, r: aim(0, 62, 0.74, [1, -0.3, 0]) }),
      ready({
        p: 2,
        d: 0.26,
        x: 0.16,
        y: 0.46,
        z: 0.3,
        lean: 20,
        side: 14,
        R: plant(0.3, 0.46, -30),
        l: aim(-20, -10, 0.8),
        r: aim(-30, 20, 0.8),
      }),
      at(behind, { p: 2, d: 0.34, y: 0.6, lean: 14, ...LOCK }),
      at(behind, {
        p: 3,
        d: 0.34,
        y: 0.9,
        lean: -14,
        R: plant(0.15, 0.06, 6, 26),
        L: plant(-0.15, 0, -8, 26),
        ...LOCK,
      }),
    );
  },
  lowSingle: () =>
    roundTrip(
      READY,
      ready({ p: 0, d: 0.32, y: 0.4, lean: 52, r: aim(8, -60, 0.8), l: aim(-8, -60, 0.8) }),
      ready({
        p: 1,
        d: 0.3,
        x: 0.04,
        y: 0.46,
        z: 0.4,
        lean: 66,
        look: [0, 16],
        R: kneel(0.1, 0.52, 0),
        L: plant(-0.2, -0.02, -6, 62),
        r: aim(-2, -16, 0.96),
        l: aim(-8, -34, 0.96),
      }),
      ready({
        p: 2,
        d: 0.26,
        x: 0.04,
        y: 0.46,
        z: 0.48,
        lean: 60,
        look: [0, 10],
        R: kneel(0.1, 0.58, 0),
        L: plant(-0.24, 0.56, -10, 10),
        r: chest(0.06, -0.02, 0.36),
        l: chest(-0.06, -0.12, 0.36),
      }),
      riseUp(3, { x: 0.04, z: 0.76, h: 0 }, HIP_LOCK, 0.74),
    ),
  blastDouble: () => {
    const chop = (z: number, side: 'R' | 'L'): Patch =>
      ready({
        p: 2,
        d: 0.18,
        y: 0.68,
        z,
        lean: 24,
        R: side === 'R' ? plant(0.16, z + 0.2, 6) : plant(0.16, z - 0.02, 6, 30),
        L: side === 'L' ? plant(-0.16, z + 0.2, -6) : plant(-0.16, z - 0.02, -6, 30),
        ...LOCK,
      });
    return roundTrip(
      READY,
      drop(0, 0.56),
      ready({
        p: 1,
        d: 0.24,
        y: 0.62,
        z: 0.32,
        lean: 26,
        R: plant(0.12, 0.54, 4),
        L: plant(-0.2, -0.1, -8, 50),
        r: aim(10, -8, 0.92),
        l: aim(-10, -8, 0.92),
      }),
      chop(0.5, 'L'),
      chop(0.66, 'R'),
      chop(0.82, 'L'),
      ready({ p: 3, d: 0.3, z: 0.8, R: plant(0.18, 0.94, 8), L: plant(-0.16, 0.8, -6) }),
    );
  },
  firemans: () =>
    roundTrip(
      READY,
      ready({
        p: 0,
        d: 0.3,
        y: 0.72,
        chest: -14,
        l: chest(-0.2, -0.16, 0.18),
        r: aim(0, -6, 0.86),
      }),
      ready({
        p: 1,
        d: 0.34,
        x: 0,
        y: 0.46,
        z: 0.32,
        lean: 4,
        R: kneel(0.06, 0.4, 0),
        L: plant(-0.34, 0.5, -20),
        l: chest(-0.2, -0.14, 0.2),
        r: aim(8, -6, 0.94),
      }),
      ready({
        p: 2,
        d: 0.3,
        x: 0,
        y: 0.48,
        z: 0.36,
        lean: 14,
        side: 6,
        R: kneel(0.06, 0.4, 0),
        L: plant(-0.34, 0.5, -20),
        l: chest(-0.22, -0.12, 0.18),
        r: aim(60, 26, 0.86),
      }),
      ready({
        p: 3,
        d: 0.34,
        x: -0.04,
        y: 0.48,
        z: 0.36,
        lean: 10,
        side: -36,
        chest: -24,
        R: kneel(0.06, 0.4, 0),
        L: plant(-0.34, 0.5, -30),
        l: chest(-0.24, -0.24, 0.12),
        r: aim(-10, 44, 0.9),
      }),
      ready({ p: 3, d: 0.4, z: 0.3, R: plant(0.18, 0.44, 8), L: plant(-0.24, 0.3, -14) }),
    ),
  sprawlReshoot: () => {
    const floor = { r: place(0.22, 0.035, 0.42, true), l: place(-0.22, 0.035, 0.42, true) };
    return roundTrip(
      READY,
      ready({
        p: 0,
        d: 0.3,
        y: 0.44,
        z: -0.02,
        lean: 72,
        R: plant(0.28, -0.72, 6, 62),
        L: plant(-0.28, -0.72, -6, 62),
        ...floor,
      }),
      ready({
        p: 1,
        d: 0.24,
        y: 0.2,
        z: 0.02,
        lean: 62,
        arch: 0.05,
        look: [0, 20],
        R: plant(0.32, -0.76, 6, 64),
        L: plant(-0.32, -0.76, -6, 64),
        ...floor,
      }),
      ready({ p: 2, d: 0.34, y: 0.58, z: 0.04, lean: 46 }),
      deepStep(3, 0.08),
      kneeTouch(3, 0.06, HIP_LOCK),
      riseUp(3, { x: 0.06, z: 0.74, h: 0 }, HIP_LOCK, 0.72),
    );
  },
  downBlock: () =>
    roundTrip(
      READY,
      ready({ p: 0, d: 0.24, x: 0.05, y: 0.67 }),
      ready({
        p: 1,
        d: 0.26,
        x: -0.02,
        y: 0.46,
        z: -0.12,
        hip: 24,
        chest: 16,
        lean: 40,
        R: plant(0.26, -0.62, 20, 56),
        L: plant(-0.2, 0.06, -8),
        r: aim(10, -58, 0.96),
        l: aim(-10, -34, 0.76),
      }),
      ready({ p: 2, d: 0.26, y: 0.56, z: 0, R: plant(0.18, 0.02, 8, 10) }),
      deepStep(3),
      kneeTouch(3),
      riseUp(3, { x: 0, z: 0.72, h: 0 }),
    ),
  rugbyChop: () => {
    const wrap = { r: chest(0.12, -0.06, 0.36), l: chest(-0.12, -0.1, 0.36) };
    return roundTrip(
      READY,
      ready({ p: 0, d: 0.2, x: 0.02, z: 0.06, y: 0.7, L: plant(-0.18, 0.06, -10) }),
      ready({ p: 0, d: 0.2, z: 0.16, y: 0.7, L: plant(-0.18, 0.06, -10), R: plant(0.18, 0.28, 6) }),
      ready({
        p: 1,
        d: 0.26,
        z: 0.24,
        y: 0.52,
        lean: 48,
        L: plant(-0.18, 0.3, -10),
        R: plant(0.18, 0.28, 6),
      }),
      ready({
        p: 2,
        d: 0.24,
        x: 0.04,
        z: 0.52,
        y: 0.52,
        lean: 54,
        side: 8,
        chest: -8,
        look: [0, 14],
        L: plant(-0.18, 0.3, -10, 44),
        R: plant(0.12, 0.76, 4),
        r: aim(14, -14, 0.94),
        l: aim(-14, -14, 0.94),
      }),
      ready({
        p: 3,
        d: 0.22,
        z: 0.72,
        y: 0.58,
        lean: 48,
        look: [0, 12],
        L: plant(-0.14, 0.96, -6),
        R: plant(0.12, 0.76, 4, 34),
        ...wrap,
      }),
      ready({
        p: 3,
        d: 0.22,
        z: 0.9,
        y: 0.62,
        lean: 44,
        look: [0, 12],
        L: plant(-0.14, 0.96, -6, 34),
        R: plant(0.14, 1.14, 4),
        ...wrap,
      }),
    );
  },
  snapDown: () =>
    roundTrip(
      READY,
      ready({
        p: 0,
        d: 0.34,
        y: 0.76,
        lean: 24,
        r: chest(0.05, 0.14, 0.4),
        l: chest(-0.18, 0, 0.35),
      }),
      ready({
        p: 1,
        d: 0.26,
        y: 0.6,
        z: -0.12,
        lean: 46,
        R: plant(0.2, -0.06, 8),
        L: plant(-0.2, -0.28, -14, 14),
        r: chest(0.08, -0.3, 0.32),
        l: chest(-0.12, -0.32, 0.3),
      }),
      ready({
        p: 2,
        d: 0.3,
        y: 0.5,
        z: -0.06,
        lean: 60,
        R: plant(0.24, -0.16, 8, 16),
        L: plant(-0.24, -0.32, -14, 24),
        r: chest(0.12, -0.2, 0.34),
        l: chest(-0.12, -0.2, 0.34),
      }),
      at({ x: 0.36, z: 0.14, h: -46 }, { p: 3, d: 0.26, y: 0.6, lean: 36, ...LOCK }),
      at({ x: 0.5, z: 0.6, h: -120 }, { p: 3, d: 0.32, y: 0.62, lean: 30, ...LOCK }),
    ),
  anklePick: () =>
    roundTrip(
      READY,
      ready({ p: 0, d: 0.22, y: 0.56, lean: 38 }),
      ready({
        p: 0,
        d: 0.2,
        y: 0.72,
        lean: 26,
        r: chest(0.02, 0.14, 0.38),
        l: chest(-0.16, -0.1, 0.34),
      }),
      at(
        { x: 0.2, z: 0.12, h: -36 },
        {
          p: 1,
          d: 0.4,
          y: 0.68,
          lean: 28,
          r: chest(0.04, -0.06, 0.3),
          l: chest(-0.16, -0.14, 0.32),
        },
      ),
      locate(
        ready({
          p: 2,
          d: 0.3,
          x: 0,
          y: 0.46,
          z: 0.14,
          lean: 36,
          R: kneel(0.12, 0.24, 0),
          L: plant(-0.24, 0.38, -10),
          r: aim(0, -4, 0.8),
          l: aim(4, -56, 0.97),
        }),
        { x: 0.2, z: 0.12, h: -36 },
      ),
      locate(
        ready({
          p: 3,
          d: 0.36,
          x: 0,
          y: 0.62,
          z: 0.34,
          lean: 30,
          R: plant(0.16, 0.56, 6),
          L: plant(-0.22, 0.38, -10, 10),
          r: aim(0, 0, 0.96),
          l: chest(-0.1, -0.3, 0.28),
        }),
        { x: 0.2, z: 0.12, h: -36 },
      ),
    ),
  russianToSingle: () => {
    const clamp = { r: chest(-0.06, 0.02, 0.3), l: chest(-0.18, -0.12, 0.32) };
    return roundTrip(
      READY,
      ready({ p: 0, d: 0.36, y: 0.72, lean: 26, chest: -12, side: -8, ...clamp }),
      ready({
        p: 1,
        d: 0.26,
        y: 0.64,
        z: -0.06,
        lean: 36,
        chest: 10,
        r: chest(0.06, -0.3, 0.28),
        l: chest(-0.08, -0.34, 0.28),
      }),
      deepStep(2, -0.04),
      kneeTouch(2, -0.04, HIP_LOCK),
      riseUp(3, { x: 0.02, z: 0.76, h: -30 }, HIP_LOCK, 0.78),
    );
  },
  russianGoBehind: () => {
    const clamp = { r: chest(-0.06, 0.02, 0.3), l: chest(-0.18, -0.12, 0.32) };
    return roundTrip(
      READY,
      ready({ p: 0, d: 0.36, y: 0.72, lean: 26, chest: -12, ...clamp }),
      ready({
        p: 1,
        d: 0.34,
        x: -0.06,
        y: 0.66,
        z: 0.1,
        lean: 34,
        side: -16,
        chest: -26,
        ...clamp,
      }),
      ready({
        p: 2,
        d: 0.26,
        x: -0.1,
        y: 0.66,
        z: 0.08,
        lean: 28,
        chest: 46,
        hip: 20,
        L: plant(-0.34, 0.2, 30),
        r: aim(60, -10, 0.86),
        l: aim(44, -14, 0.92),
      }),
      at({ x: -0.44, z: 0.62, h: 100 }, { p: 3, d: 0.42, y: 0.68, lean: 24, ...LOCK }),
    );
  },
  kneeTap: () => {
    const hook = joints(38, -26, 4, 52);
    return roundTrip(
      READY,
      ready({ p: 0, d: 0.36, y: 0.78, lean: 14, side: -8, chest: -14, r: joints(24, 4, -6, 62) }),
      ready({
        p: 1,
        d: 0.3,
        x: -0.06,
        y: 0.72,
        lean: 20,
        chest: -48,
        hip: -18,
        r: joints(-20, 2, -50, 50),
      }),
      ready({
        p: 2,
        d: 0.3,
        x: -0.04,
        y: 0.54,
        z: 0.18,
        lean: 40,
        chest: 14,
        R: plant(0.14, 0.42, -6),
        r: hook,
        l: aim(12, -46, 0.96),
      }),
      ready({
        p: 3,
        d: 0.26,
        x: -0.14,
        y: 0.62,
        z: 0.46,
        lean: 34,
        chest: 10,
        L: plant(-0.34, 0.62, -20),
        R: plant(0.14, 0.42, -6, 34),
        r: hook,
        l: aim(6, -44, 0.92),
      }),
      ready({
        p: 3,
        d: 0.26,
        x: -0.24,
        y: 0.66,
        z: 0.66,
        lean: 30,
        L: plant(-0.34, 0.62, -20, 30),
        R: plant(-0.06, 0.86, -14),
        r: hook,
        l: aim(2, -36, 0.9),
      }),
    );
  },
  armDrag: () =>
    roundTrip(
      READY,
      ready({ p: 0, d: 0.3, chest: -24, l: chest(0.02, -0.04, 0.36), r: chest(-0.04, 0, 0.36) }),
      ready({
        p: 1,
        d: 0.26,
        x: -0.06,
        y: 0.64,
        chest: 34,
        hip: 14,
        lean: 28,
        l: chest(0.06, -0.24, 0.24),
        r: chest(0.24, -0.26, 0.12),
      }),
      ready({
        p: 2,
        d: 0.28,
        x: -0.24,
        y: 0.62,
        z: 0.24,
        hip: 40,
        chest: 44,
        lean: 26,
        L: plant(-0.44, 0.46, 34),
        l: chest(0, -0.2, 0.28),
        r: chest(0.12, -0.1, 0.36),
      }),
      at({ x: -0.44, z: 0.66, h: 110 }, { p: 3, d: 0.4, y: 0.7, lean: 20, ...LOCK }),
    ),
  toreando: () => {
    const pin = { r: aim(4, -50, 0.94), l: aim(-4, -50, 0.94) };
    const middle = (p: Phase, y: number): Patch =>
      ready({
        p,
        d: 0.34,
        y,
        lean: 46,
        z: 0,
        R: plant(0.2, 0.02, 8),
        L: plant(-0.2, 0.02, -8),
        ...pin,
      });
    const burst: Patch = {
      ...ready({}),
      p: 1,
      d: 0.3,
      x: -0.34,
      y: 0.64,
      z: 0.2,
      hip: 30,
      chest: 36,
      lean: 44,
      R: plant(-0.12, 0.1, 30, 20),
      L: plant(-0.56, 0.3, 26),
      r: chest(0.04, -0.3, 0.38),
      l: chest(-0.12, -0.34, 0.34),
    };
    const sink: Patch = { ...burst, d: 0.26, y: 0.5, lean: 56, z: 0.26, p: 2 };
    return {
      keys: seq(
        { ...middle(0, 0.66), p: 0 },
        middle(0, 0.62),
        burst,
        sink,
        middle(2, 0.66),
        { ...flip(burst), p: 3 },
        { ...flip(sink), p: 3 },
      ),
    };
  },
  kneeCut: () =>
    roundTrip(
      READY,
      ready({ p: 0, d: 0.28, y: 0.68, lean: 30 }),
      ready({ p: 1, d: 0.3, x: 0, y: 0.62, z: 0.2, lean: 32, R: plant(0.02, 0.42, 14) }),
      ready({
        p: 2,
        d: 0.34,
        x: -0.08,
        y: 0.46,
        z: 0.38,
        hip: -26,
        chest: 8,
        lean: 22,
        R: kneel(-0.12, 0.5, -36),
        L: plant(-0.42, 0.24, -30, 34),
        r: chest(0.16, 0.02, 0.32),
        l: chest(-0.2, -0.14, 0.3),
      }),
      ready({
        p: 3,
        d: 0.4,
        x: -0.1,
        y: 0.68,
        z: 0.4,
        R: plant(0.08, 0.54, 0),
        L: plant(-0.32, 0.28, -16, 12),
      }),
    ),
} satisfies Record<string, () => Script>;

// ---------------------------------------------------------------------------
// Getting up from the floor
// ---------------------------------------------------------------------------

/** Sitting on the right hip, right hand behind, left foot flat, right leg out in front. */
const SEATED: Patch = {
  d: 0.5,
  x: 0,
  y: 0.1,
  z: 0,
  hip: 6,
  chest: 12,
  lean: -24,
  side: 8,
  look: [0, 4],
  R: plant(0.2, 0.74, 14),
  L: plant(-0.16, 0.42, -6),
  r: place(0.3, 0.035, -0.34, true),
  l: joints(0, 6, 40, 50),
};
const HIP_LIFT: Patch = {
  ...SEATED,
  d: 0.4,
  y: 0.36,
  z: 0.02,
  lean: -14,
  side: 20,
  R: leg([14, -4], [6, -6], 'flexed'),
};
const THREADED: Patch = {
  ...HIP_LIFT,
  d: 0.4,
  y: 0.5,
  z: -0.02,
  lean: 26,
  side: 18,
  hip: 20,
  chest: 24,
  R: plant(0.24, -0.46, 30, 40),
};
/** The posted hand has just left the floor, or is about to reach it, with the elbow bent. */
const UNPOSTED: Patch = {
  ...THREADED,
  d: 0.3,
  y: 0.62,
  z: 0,
  lean: 24,
  side: 10,
  hip: 24,
  chest: 26,
  R: plant(0.2, -0.38, 36, 30),
  r: chest(0.34, -0.36, -0.02),
};
const FIGHT_STANCE: Patch = {
  d: 0.4,
  x: 0,
  y: 0.8,
  z: 0.02,
  hip: 30,
  chest: 28,
  lean: 8,
  side: 0,
  look: [0, 0],
  R: plant(0.16, -0.28, 46, 18),
  L: plant(-0.16, 0.42, -4),
  r: chest(0.1, 0.1, 0.2),
  l: chest(-0.12, 0.08, 0.26),
};

const ALL_FOURS: Patch = {
  d: 0.5,
  x: 0,
  y: 0.48,
  z: 0,
  hip: 0,
  chest: 0,
  lean: 78,
  side: 0,
  look: [0, 24],
  R: kneel(0.13, -0.06, 0),
  L: kneel(-0.13, -0.06, 0),
  r: place(0.2, 0.035, 0.44, true),
  l: place(-0.2, 0.035, 0.44, true),
};

const standups = {
  technicalStandup: () => ({
    keys: seq(
      { ...SEATED, p: 3, d: 0.7 },
      { ...SEATED, p: 0, d: 0.3 },
      { ...HIP_LIFT, p: 1 },
      { ...THREADED, p: 2 },
      { ...UNPOSTED, p: 2 },
      { ...FIGHT_STANCE, p: 3, d: 0.3 },
      { ...FIGHT_STANCE, p: 3, d: 0.3 },
      { ...UNPOSTED, p: 3, d: 0.34 },
      { ...THREADED, p: 3, d: 0.3 },
      { ...HIP_LIFT, p: 3, d: 0.5 },
    ),
  }),
  tripodStandup: () => ({
    keys: seq(
      { ...SEATED, p: 3, d: 0.6, lean: -16, L: plant(-0.24, 0.4, -14), R: plant(0.22, 0.4, 14) },
      {
        ...SEATED,
        p: 1,
        d: 0.4,
        y: 0.44,
        z: 0.04,
        lean: 10,
        side: 26,
        L: plant(-0.24, 0.4, -14),
        R: plant(0.22, 0.4, 14),
        r: place(0.36, 0.035, -0.12, true),
      },
      {
        ...THREADED,
        p: 2,
        y: 0.56,
        L: plant(-0.24, 0.4, -10),
        R: plant(0.26, -0.4, 30, 40),
        r: place(0.36, 0.035, -0.12, true),
      },
      { ...UNPOSTED, p: 2, L: plant(-0.24, 0.4, -10), R: plant(0.2, -0.36, 34, 30) },
      { ...FIGHT_STANCE, p: 3, L: plant(-0.24, 0.4, -10), R: plant(0.16, -0.28, 40, 18) },
      { ...FIGHT_STANCE, p: 3, d: 0.3, L: plant(-0.24, 0.4, -10), R: plant(0.16, -0.28, 40, 18) },
      { ...UNPOSTED, p: 3, d: 0.34, L: plant(-0.24, 0.4, -10), R: plant(0.2, -0.36, 34, 30) },
      { ...THREADED, p: 3, d: 0.3, L: plant(-0.24, 0.4, -10), r: place(0.36, 0.035, -0.12, true) },
      {
        ...SEATED,
        p: 3,
        d: 0.34,
        y: 0.44,
        z: 0.04,
        lean: 10,
        side: 26,
        L: plant(-0.24, 0.4, -14),
        R: plant(0.24, 0.4, 14),
        r: place(0.36, 0.035, -0.12, true),
      },
    ),
  }),
  refereeStandup: () => ({
    keys: seq(
      { ...ALL_FOURS, p: 3, d: 0.6, lean: 72 },
      { ...ALL_FOURS, p: 0, d: 0.3, lean: 72 },
      {
        ...ALL_FOURS,
        p: 1,
        y: 0.5,
        z: 0,
        lean: 24,
        d: 0.34,
        L: plant(-0.18, 0.36, -8),
        r: chest(0.1, -0.24, 0.24),
        l: chest(-0.12, -0.24, 0.24),
      },
      {
        ...ALL_FOURS,
        p: 2,
        y: 0.8,
        z: 0.2,
        lean: 2,
        d: 0.36,
        L: plant(-0.16, 0.36, -8),
        R: plant(0.16, 0.22, 8),
        r: chest(0.08, -0.3, 0.2),
        l: chest(-0.12, -0.3, 0.2),
      },
      {
        ...FIGHT_STANCE,
        p: 3,
        d: 0.24,
        z: 0.26,
        hip: -76,
        chest: -76,
        look: [-90, 0],
        lean: 0,
        R: plant(0.1, 0.5, -76),
        L: plant(-0.1, 0.12, -76, 10),
      },
      {
        ...FIGHT_STANCE,
        p: 3,
        d: 0.3,
        z: 0.24,
        hip: -150,
        chest: -150,
        look: [-150, 0],
        lean: -8,
        R: plant(-0.16, 0.38, -140, 12),
        L: plant(0.18, 0.12, -166),
      },
      {
        ...FIGHT_STANCE,
        p: 3,
        d: 0.34,
        z: 0.26,
        hip: -70,
        chest: -60,
        look: [-50, -10],
        y: 0.76,
        lean: 14,
        R: plant(0.12, 0.44, -60),
        L: plant(-0.1, 0.16, -70, 10),
      },
      {
        ...ALL_FOURS,
        p: 3,
        d: 0.36,
        y: 0.56,
        z: 0,
        lean: 44,
        L: plant(-0.18, 0.2, -8),
        R: plant(0.16, -0.14, 8, 44),
        r: chest(0.16, -0.16, 0.34),
        l: chest(-0.16, -0.16, 0.34),
      },
    ),
  }),
  quadPod: () => ({
    keys: seq(
      { ...ALL_FOURS, p: 3, d: 0.6 },
      {
        ...ALL_FOURS,
        p: 0,
        d: 0.34,
        y: 0.66,
        z: -0.02,
        lean: 100,
        look: [0, -50],
        R: plant(0.22, -0.1, 8, 8),
        L: plant(-0.22, -0.1, -8, 8),
        r: place(0.2, 0.035, 0.42, true),
        l: place(-0.2, 0.035, 0.42, true),
      },
      {
        ...ALL_FOURS,
        p: 1,
        d: 0.32,
        y: 0.68,
        z: 0,
        lean: 84,
        R: plant(0.22, -0.1, 8, 8),
        L: plant(-0.22, -0.1, -8, 8),
        l: place(-0.2, 0.035, 0.42, true),
        r: chest(0.24, -0.42, -0.06),
      },
      {
        ...ALL_FOURS,
        p: 2,
        d: 0.36,
        y: 0.84,
        z: 0,
        lean: 0,
        R: plant(0.18, -0.06, 8),
        L: plant(-0.18, 0.0, -8),
        r: chest(0.22, -0.44, -0.08),
        l: chest(-0.1, -0.2, 0.2),
      },
      {
        ...locate(FIGHT_STANCE, { x: 0, z: 0, h: -90 }),
        p: 3,
        d: 0.36,
      },
      {
        ...ALL_FOURS,
        p: 3,
        d: 0.34,
        y: 0.74,
        lean: 34,
        R: plant(0.2, -0.1, 8, 20),
        L: plant(-0.2, -0.1, -8, 20),
        r: chest(0.26, -0.2, 0.3),
        l: chest(-0.26, -0.2, 0.3),
      },
      {
        ...ALL_FOURS,
        p: 3,
        d: 0.34,
        y: 0.64,
        lean: 60,
        R: plant(0.2, -0.1, 8, 20),
        L: plant(-0.2, -0.1, -8, 20),
      },
    ),
  }),
  rockToStandup: () => {
    const back: Patch = {
      ...SEATED,
      p: 0,
      d: 0.45,
      y: 0.24,
      z: -0.26,
      hip: 0,
      chest: 0,
      lean: -98,
      side: 0,
      arch: -0.06,
      look: [0, 60],
      R: leg([16, 62], [12, 22], 'ankle'),
      L: leg([-16, 62], [-12, 22], 'ankle'),
      r: chest(0.42, -0.26, 0.06),
      l: chest(-0.42, -0.26, 0.06),
    };
    return {
      keys: seq(
        { ...FIGHT_STANCE, p: 3, d: 0.6 },
        {
          ...FIGHT_STANCE,
          p: 0,
          d: 0.36,
          y: 0.3,
          z: -0.02,
          hip: 0,
          chest: 0,
          lean: 30,
          R: plant(0.18, 0.34, 8, 6),
          L: plant(-0.18, 0.42, -4, 6),
          r: chest(0.14, -0.06, 0.28),
          l: chest(-0.14, -0.06, 0.28),
        },
        back,
        { ...SEATED, p: 1, d: 0.42 },
        { ...HIP_LIFT, p: 2, d: 0.34 },
        { ...THREADED, p: 2, d: 0.34 },
        { ...UNPOSTED, p: 2 },
        { ...FIGHT_STANCE, p: 3 },
      ),
    };
  },
  sideBreakfall: () => ({
    keys: seq(
      {
        ...FIGHT_STANCE,
        p: 3,
        d: 0.8,
        hip: 0,
        chest: 0,
        R: plant(0.15, 0.06, 8),
        L: plant(-0.15, 0.06, -8),
        r: aim(20, 0, 0.8),
        l: aim(-20, 0, 0.8),
      },
      {
        p: 0,
        d: 0.5,
        x: 0,
        y: 0.32,
        z: -0.06,
        lean: 22,
        side: 0,
        R: leg([-10, -14], [-14, -22], 'flexed'),
        L: plant(-0.12, 0.1, -8, 14),
        r: aim(4, 4, 0.94),
        l: aim(-10, 0, 0.8),
      },
      {
        p: 1,
        d: 0.34,
        x: 0.12,
        y: 0.17,
        z: -0.16,
        hip: 34,
        chest: 30,
        lean: -50,
        side: 34,
        look: [-10, 24],
        R: leg([-6, 34], [-6, 10], 'ankle'),
        L: leg([-20, 44], [-14, -10], 'ankle'),
        r: aim(70, 34, 0.95),
        l: chest(-0.02, -0.12, 0.28),
      },
      {
        p: 2,
        d: 0.18,
        x: 0.12,
        y: 0.17,
        z: -0.18,
        hip: 30,
        chest: 24,
        lean: -54,
        side: 36,
        look: [-10, 30],
        R: leg([-6, 40], [-6, 20], 'ankle'),
        L: leg([-20, 54], [-14, 6], 'ankle'),
        r: place(0.7, 0.05, -0.12, true),
        l: chest(-0.02, -0.12, 0.28),
      },
      {
        p: 3,
        d: 0.5,
        x: 0.04,
        y: 0.1,
        z: -0.12,
        hip: 0,
        chest: 0,
        lean: -26,
        side: 0,
        look: [0, 4],
        R: leg([14, 38], [8, -30], 'flexed'),
        L: plant(-0.16, 0.38, -6),
        r: joints(10, -10, -20, 40),
        l: joints(-10, -10, 20, 40),
      },
      {
        p: 3,
        d: 0.5,
        x: 0,
        y: 0.4,
        z: 0.02,
        lean: 34,
        R: plant(0.15, 0.06, 8, 20),
        L: plant(-0.15, 0.06, -8, 20),
      },
    ),
  }),
  sitOut: () => ({
    keys: seq(
      { ...ALL_FOURS, p: 3, d: 0.5 },
      { ...ALL_FOURS, p: 0, d: 0.2 },
      {
        ...ALL_FOURS,
        p: 0,
        d: 0.3,
        y: 0.5,
        z: -0.06,
        lean: 60,
        R: plant(0.22, -0.12, 8, 40),
        L: plant(-0.22, -0.12, -8, 40),
      },
      {
        ...ALL_FOURS,
        p: 1,
        d: 0.36,
        y: 0.36,
        z: -0.02,
        lean: 8,
        look: [0, 6],
        R: plant(0.28, 0.34, 14, 14),
        L: plant(-0.28, 0.34, -14, 14),
        r: chest(0.24, -0.14, 0.28),
        l: place(-0.36, 0.035, -0.2, true),
      },
      // Hips shoot through under the chest to a seat, one hand posted behind.
      {
        p: 1,
        d: 0.28,
        x: 0.06,
        y: 0.12,
        z: 0.24,
        hip: 6,
        chest: 0,
        lean: -20,
        look: [0, 6],
        R: plant(0.24, 0.72, 12),
        L: plant(-0.22, 0.46, -12),
        r: chest(0.22, 0.1, 0.24),
        l: place(-0.3, 0.035, 0.0, true),
      },
      // Hips lift and turn over the posted hand before the legs switch into base.
      {
        p: 2,
        d: 0.28,
        x: 0.02,
        y: 0.48,
        z: 0.16,
        hip: -76,
        chest: -68,
        lean: 12,
        side: -32,
        look: [-90, 0],
        R: plant(0.02, 0.7, -70, 24),
        L: plant(-0.08, 0.44, -56, 20),
        r: chest(0.22, -0.04, 0.3),
        l: place(-0.3, 0.035, 0.0, true),
      },
      {
        p: 2,
        d: 0.28,
        x: -0.04,
        y: 0.5,
        z: 0.24,
        hip: -148,
        chest: -146,
        lean: 46,
        side: -16,
        look: [-160, 12],
        R: plant(-0.22, 0.52, -155, 24),
        L: plant(0.14, 0.44, -145, 24),
        r: chest(0.24, -0.24, 0.32),
        l: chest(-0.26, -0.24, 0.32),
      },
      { ...locate(ALL_FOURS, { x: -0.06, z: 0.3, h: -180 }), p: 3, d: 0.36, look: [0, 24] },
      { ...locate(ALL_FOURS, { x: -0.06, z: 0.3, h: -180 }), p: 3, d: 0.3, look: [0, 24] },
      {
        ...locate(ALL_FOURS, { x: -0.02, z: 0.14, h: -270 }),
        p: 3,
        d: 0.4,
        y: 0.54,
        lean: 40,
        look: [0, 10],
        R: plant(0.12, 0.02, -270, 30),
        L: plant(0.12, 0.3, -270, 30),
        r: chest(0.18, -0.3, 0.2),
        l: chest(-0.18, -0.3, 0.2),
      },
      { ...locate(ALL_FOURS, { x: 0, z: 0, h: -360 }), p: 3, d: 0.4, look: [0, 24] },
    ),
  }),
} satisfies Record<string, () => Script>;

// ---------------------------------------------------------------------------
// Judo
// ---------------------------------------------------------------------------

/** Right-handed grip: right hand on the lapel, left hand on the sleeve. */
const GRIP: Patch = {
  d: 0.45,
  x: 0,
  y: 0.83,
  z: 0,
  hip: 0,
  chest: 0,
  lean: 6,
  side: 0,
  look: [0, 0],
  R: plant(0.15, 0.08, 10),
  L: plant(-0.15, 0, -10),
  r: chest(0.08, 0.06, 0.38, [0.8, -0.8, 0]),
  l: chest(-0.2, -0.04, 0.36, [-0.8, -0.8, 0]),
};
/** Pull that tips the partner onto the toes, right foot stepping across. */
const kuzushi = (p: Phase): Patch => ({
  ...GRIP,
  p,
  d: 0.34,
  y: 0.82,
  z: 0.06,
  hip: -34,
  chest: -30,
  lean: 0,
  R: plant(-0.04, 0.3, -56),
  r: chest(0.1, 0.18, 0.32, [0.9, -0.4, 0]),
  l: chest(-0.26, 0.14, 0.24, [-1, 0.1, 0]),
});
/** Half turn to the left: back to the partner, knees bent, hips below theirs. */
const turned = (p: Phase, more: Patch): Patch => ({
  ...GRIP,
  p,
  d: 0.34,
  x: 0.01,
  y: 0.6,
  z: 0.24,
  hip: -180,
  chest: -190,
  lean: -26,
  look: [-190, -16],
  R: plant(-0.14, 0.32, -176),
  L: plant(0.16, 0.3, -184),
  ...more,
});
const throwIn = (step: Phase, ...inside: Patch[]): Script => ({
  keys: seq({ ...GRIP, p: 3 }, kuzushi(0), ...inside, { ...kuzushi(3), d: 0.4, y: 0.8 }),
});
/** Back to the partner on the left leg, right leg free to sweep. */
const onOneLeg = (p: Phase, more: Patch): Patch =>
  turned(p, {
    x: 0.05,
    y: 0.8,
    R: plant(-0.12, 0.34, -178, 34),
    L: plant(0.06, 0.24, -182, 6),
    r: chest(0.12, 0.06, 0.32, [0.9, -0.5, 0]),
    l: chest(-0.12, -0.12, 0.34, [-0.9, -0.3, 0]),
    ...more,
  });

const judo = {
  ipponSeoi: () => {
    const arms = { r: joints(-196, 14, -200, 84), l: chest(0.04, -0.14, 0.28, [-0.9, -0.4, 0]) };
    return throwIn(
      1,
      turned(2, { d: 0.32, y: 0.72, lean: -12, ...arms }),
      turned(3, { y: 0.54, lean: -34, ...arms }),
      turned(3, { y: 0.7, lean: -52, ...arms }),
    );
  },
  moroteSeoi: () => {
    const arms = {
      r: chest(0.1, 0.02, 0.22, [0.5, 0.2, 1]),
      l: chest(-0.04, -0.12, 0.32, [-0.9, -0.4, 0]),
    };
    return throwIn(
      0,
      turned(1, { y: 0.66, lean: -14, ...arms }),
      turned(2, {
        y: 0.42,
        lean: -30,
        ...arms,
        R: plant(-0.18, 0.34, -172),
        L: plant(0.2, 0.32, -188),
      }),
      turned(3, {
        y: 0.78,
        lean: -36,
        ...arms,
        R: plant(-0.18, 0.34, -172, 14),
        L: plant(0.2, 0.32, -188, 14),
      }),
    );
  },
  uchiMata: () =>
    throwIn(
      0,
      onOneLeg(1, { d: 0.32, y: 0.76, lean: -16 }),
      onOneLeg(2, { d: 0.3, y: 0.85, lean: -58, R: leg([8, 18], [4, 34], 'pointed', [176, -60]) }),
      onOneLeg(2, { d: 0.14, y: 0.85, lean: -62, R: leg([8, 22], [4, 38], 'pointed', [176, -60]) }),
      onOneLeg(3, { d: 0.32, y: 0.8, lean: -14 }),
    ),
  haraiGoshi: () =>
    throwIn(
      0,
      onOneLeg(1, { d: 0.32, y: 0.74, hip: -196, chest: -206, lean: -10 }),
      onOneLeg(1, {
        d: 0.22,
        y: 0.78,
        hip: -200,
        chest: -210,
        lean: -14,
        R: leg([-172, -32], [-176, -44], 'pointed', [-176, 40]),
      }),
      onOneLeg(2, {
        d: 0.24,
        y: 0.84,
        hip: -196,
        chest: -236,
        lean: -36,
        side: 14,
        R: leg([-26, -14], [-22, -6], 'pointed', [-150, -40]),
      }),
      onOneLeg(3, { d: 0.32, y: 0.8, lean: -12 }),
    ),
  taiOtoshi: () => {
    const wide = {
      x: 0.02,
      z: 0.2,
      L: plant(0.26, 0.16, -196, 4),
      R: plant(-0.44, 0.42, -170, 30),
    };
    return throwIn(
      0,
      turned(1, {
        y: 0.76,
        lean: -8,
        L: plant(0.26, 0.16, -196, 4),
        R: plant(-0.08, 0.3, -160, 14),
      }),
      turned(2, {
        ...wide,
        y: 0.62,
        lean: -16,
        r: chest(0.14, 0.12, 0.34),
        l: chest(-0.14, 0.02, 0.34),
      }),
      turned(2, {
        ...wide,
        d: 0.28,
        y: 0.66,
        hip: -196,
        chest: -238,
        lean: -26,
        r: chest(0.02, -0.02, 0.38),
        l: chest(-0.2, -0.32, 0.18),
      }),
    );
  },
  osotoGari: () => {
    const pull = { r: chest(0.1, 0.12, 0.3), l: chest(-0.2, -0.16, 0.2) };
    return roundTrip(
      { ...GRIP, p: 3 },
      { ...GRIP, p: 0, d: 0.32, z: 0.02, chest: -10, ...pull },
      {
        ...GRIP,
        ...pull,
        p: 1,
        d: 0.34,
        x: -0.12,
        y: 0.8,
        z: 0.26,
        lean: 14,
        L: plant(-0.24, 0.4, -4),
        R: plant(0.15, 0.08, 8, 40),
      },
      {
        ...GRIP,
        ...pull,
        p: 2,
        d: 0.3,
        x: -0.2,
        y: 0.84,
        z: 0.38,
        lean: -4,
        L: plant(-0.24, 0.4, -4, 6),
        R: leg([4, 16], [4, -12], 'pointed', [0, 80]),
      },
      // Straight down past the standing leg, on the way back.
      {
        ...GRIP,
        ...pull,
        p: 3,
        d: 0.22,
        x: -0.2,
        y: 0.83,
        z: 0.41,
        lean: 20,
        L: plant(-0.24, 0.4, -4, 5),
        R: leg([4, -62], [176, -80], 'pointed', [0, 0]),
      },
      {
        ...GRIP,
        ...pull,
        p: 3,
        d: 0.26,
        x: -0.2,
        y: 0.82,
        z: 0.44,
        lean: 44,
        L: plant(-0.24, 0.4, -4, 4),
        R: leg([176, -28], [178, -14], 'pointed', [0, -60]),
        l: chest(-0.2, -0.26, 0.14),
      },
      {
        ...GRIP,
        p: 3,
        d: 0.34,
        x: -0.08,
        z: 0.3,
        L: plant(-0.24, 0.4, -8),
        R: plant(0.1, 0.24, 8),
      },
    );
  },
  ouchiGari: () => {
    const push = { r: chest(0.06, 0.06, 0.34), l: chest(-0.18, -0.12, 0.32) };
    return roundTrip(
      { ...GRIP, p: 3 },
      {
        ...GRIP,
        ...push,
        p: 0,
        d: 0.34,
        y: 0.76,
        z: 0.18,
        hip: -20,
        lean: 10,
        L: plant(-0.02, 0.22, -34),
      },
      {
        ...GRIP,
        ...push,
        p: 1,
        d: 0.26,
        x: -0.02,
        y: 0.72,
        z: 0.26,
        hip: -26,
        lean: 12,
        L: plant(-0.02, 0.22, -34),
        R: plant(-0.02, 0.6, -40, 14, 0.03),
      },
      {
        ...GRIP,
        ...push,
        p: 2,
        d: 0.3,
        x: 0,
        y: 0.7,
        z: 0.28,
        hip: 6,
        lean: 18,
        L: plant(-0.02, 0.22, -30, 8),
        R: plant(0.42, 0.42, 30, 20, 0.02),
      },
      {
        ...GRIP,
        ...push,
        p: 3,
        d: 0.28,
        x: 0.06,
        y: 0.72,
        z: 0.4,
        lean: 34,
        L: plant(-0.02, 0.22, -20, 36),
        R: plant(0.3, 0.04, 30, 24, 0.03),
      },
      { ...GRIP, p: 3, d: 0.3, z: 0.26, L: plant(-0.12, 0.44, -8), R: plant(0.18, 0.2, 10) },
    );
  },
  /** Foot sweep while gliding to the right; `wide` gathers both ankles at once. */
  deAshiBarai: () => ankleSweep(0.1),
  okuriAshiBarai: () => ankleSweep(0.24),
} satisfies Record<string, () => Script>;

function ankleSweep(depth: number): Script {
  const glide = (p: Phase, x: number, together: boolean): Patch => ({
    ...GRIP,
    p,
    d: 0.26,
    x,
    y: 0.82,
    R: plant(x + 0.17, 0.04, 6),
    L: plant(together ? x - 0.05 : x - 0.17, 0.04, -6),
  });
  const wheel = { r: chest(0.14, 0.18, 0.32), l: chest(-0.22, -0.26, 0.24) };
  return roundTrip(
    { ...glide(3, 0, false), d: 0.4 },
    { ...glide(0, 0.18, false), L: plant(-0.17, 0.04, -6, 20) },
    glide(0, 0.28, true),
    {
      ...glide(1, 0.36, true),
      d: 0.24,
      x: 0.4,
      y: 0.83,
      R: plant(0.45, 0.02, 4, 4),
      L: plant(0.12, 0.2, 10, 0, 0.05),
    },
    {
      ...glide(2, 0.4, true),
      ...wheel,
      d: 0.24,
      y: 0.85,
      hip: 26,
      chest: 40,
      lean: -6,
      R: plant(0.45, 0.02, 24, 8),
      L: plant(0.5 + depth, 0.42, 64, 0, 0.05 + depth * 0.3),
    },
    { ...glide(3, 0.32, false), d: 0.36 },
  );
}

// ---------------------------------------------------------------------------
// Capoeira
// ---------------------------------------------------------------------------

/** Low parallel squat, one forearm in front of the face. */
const CADEIRA: Patch = {
  d: 0.4,
  x: 0,
  y: 0.6,
  z: 0.06,
  hip: 0,
  chest: 0,
  lean: 26,
  side: 0,
  look: [0, 4],
  R: plant(0.28, 0.1, 14),
  L: plant(-0.28, 0.1, -14),
  r: joints(16, -14, -66, 26),
  l: chest(-0.3, -0.18, 0.2),
};
/** Left leg long behind, left forearm guarding the face. */
const backLeft: Patch = {
  ...CADEIRA,
  x: 0.1,
  y: 0.62,
  z: -0.08,
  chest: -14,
  lean: 28,
  R: plant(0.28, 0.1, 10),
  L: plant(0.0, -0.56, -10, 46),
  l: joints(-14, -8, 62, 30),
  r: chest(0.36, -0.2, -0.02),
};
const esquiva = (hold: number): Patch => ({
  ...CADEIRA,
  d: hold,
  x: 0.18,
  y: 0.42,
  z: 0,
  chest: -10,
  lean: 40,
  side: 38,
  look: [-20, 16],
  R: plant(0.36, 0.1, 26),
  L: plant(-0.42, 0.1, -10),
  r: place(0.6, 0.05, 0.36, true),
  l: joints(-6, 30, 66, 44),
});
/** Queixada: the right leg, crossed in front, unwinds from inside to outside. */
const queixada = (p: readonly [Phase, Phase]): Patch[] => [
  {
    ...CADEIRA,
    p: p[0],
    d: 0.42,
    x: -0.06,
    y: 0.76,
    z: 0.06,
    hip: -52,
    chest: -76,
    lean: 6,
    L: plant(-0.1, 0.02, -60, 6),
    R: plant(-0.22, 0.36, -70, 10),
    r: chest(0.02, -0.02, 0.32),
    l: chest(-0.28, 0.02, 0.18),
  },
  {
    ...CADEIRA,
    p: p[1],
    d: 0.24,
    x: -0.08,
    y: 0.86,
    z: 0.04,
    hip: -20,
    chest: -30,
    lean: -8,
    L: plant(-0.1, 0.02, -30, 10),
    R: leg([-24, 22], [-24, 18], 'ankle', [-30, 70]),
    r: aim(60, -20, 0.9),
    l: chest(-0.12, 0.06, 0.24),
  },
  {
    ...CADEIRA,
    p: p[1],
    d: 0.18,
    x: -0.08,
    y: 0.87,
    z: 0.04,
    hip: 8,
    chest: -4,
    lean: -14,
    L: plant(-0.1, 0.02, -14, 14),
    R: leg([26, 34], [28, 32], 'ankle', [20, 60]),
    r: aim(90, -30, 0.9),
    l: chest(-0.12, 0.06, 0.24),
  },
  {
    ...CADEIRA,
    p: p[1],
    d: 0.18,
    x: -0.08,
    y: 0.85,
    z: 0.04,
    hip: 30,
    chest: 16,
    lean: -6,
    L: plant(-0.1, 0.02, 0, 6),
    R: leg([72, 0], [70, -12], 'ankle', [60, 70]),
    r: aim(110, -40, 0.9),
    l: chest(-0.12, 0.06, 0.24),
  },
];

const capoeira = {
  ginga: () => ({
    keys: seq(
      { ...CADEIRA, p: 0, d: 0.5 },
      { ...backLeft, p: 1, d: 0.5 },
      { ...CADEIRA, p: 2, d: 0.5, r: joints(8, -10, -60, 26), l: joints(-8, -10, 60, 26) },
      { ...flip(backLeft), p: 3, d: 0.5 },
    ),
  }),
  esquiva: () => ({
    keys: seq(
      { ...CADEIRA, p: 3, d: 0.5 },
      { ...backLeft, p: 0, d: 0.45 },
      { ...CADEIRA, p: 0, d: 0.4 },
      { ...esquiva(0.46), p: 1 },
      { ...esquiva(0.4), p: 2 },
    ),
  }),
  esquivaMartelo: () => ({
    keys: seq(
      { ...CADEIRA, p: 0, d: 0.5 },
      { ...esquiva(0.46), p: 1 },
      { ...esquiva(0.16), p: 1 },
      {
        ...CADEIRA,
        p: 2,
        d: 0.32,
        x: 0.24,
        y: 0.84,
        z: 0.06,
        lean: 2,
        hip: 24,
        chest: 10,
        R: plant(0.3, 0.1, 50, 10),
        L: leg([-24, 20], [-60, -60], 'pointed'),
        r: chest(0.2, 0, 0.24),
        l: chest(-0.12, 0.06, 0.24),
      },
      {
        ...CADEIRA,
        p: 3,
        d: 0.18,
        x: 0.24,
        y: 0.86,
        z: 0.06,
        lean: -22,
        side: 14,
        hip: 82,
        chest: 50,
        R: plant(0.3, 0.1, 112, 24),
        L: leg([6, 30], [-6, 32], 'pointed'),
        r: chest(0.14, 0.04, 0.24),
        l: aim(-110, -36, 0.9),
      },
      {
        ...CADEIRA,
        p: 3,
        d: 0.26,
        x: 0.22,
        y: 0.84,
        z: 0.06,
        lean: 0,
        hip: 24,
        chest: 14,
        R: plant(0.3, 0.1, 40, 8),
        L: leg([-10, 10], [-20, -74], 'ankle'),
      },
    ),
  }),
  queixada: () => ({
    keys: seq(
      { ...CADEIRA, p: 3, d: 0.4 },
      ...queixada([0, 2]).map((k, i): Patch => (i === 1 ? { ...k, p: 1 } : k)),
      { ...flip(backLeft), p: 3, d: 0.4 },
    ),
  }),
  queixadaAlternating: () => ({
    keys: seq(
      { ...CADEIRA, p: 3, d: 0.3, y: 0.72 },
      ...queixada([0, 1]),
      { ...CADEIRA, p: 2, d: 0.3, y: 0.72 },
      ...queixada([2, 3]).map((k) => ({ ...flip(k), p: k.p })),
    ),
  }),
  bencao: () => {
    const lifted: Patch = {
      ...CADEIRA,
      d: 0.3,
      x: -0.1,
      y: 0.85,
      z: 0.1,
      lean: -6,
      hip: 0,
      chest: 0,
      L: plant(-0.14, 0.1, -14),
      R: leg([2, 36], [0, -56], 'flexed'),
      r: chest(0.24, -0.06, 0.24),
      l: chest(-0.24, -0.02, 0.24),
    };
    return {
      keys: seq(
        { ...flip(backLeft), p: 3, d: 0.45 },
        { ...flip(backLeft), p: 0, d: 0.16 },
        { ...lifted, p: 1 },
        {
          ...lifted,
          p: 2,
          d: 0.2,
          z: 0.18,
          y: 0.86,
          lean: -22,
          L: plant(-0.14, 0.1, -24, 14),
          R: leg([0, 8], [0, 8], 'flexed', [0, 82]),
          r: aim(60, -34, 0.9),
          l: aim(-60, -34, 0.9),
        },
        { ...lifted, p: 3, d: 0.22 },
      ),
    };
  },
  /** Low sit over one heel, then hips travel round over both hands and up. */
  negativaRole: () => {
    const negativa: Patch = {
      ...CADEIRA,
      d: 0.5,
      x: 0,
      y: 0.2,
      z: 0,
      hip: 0,
      chest: 24,
      lean: 8,
      side: 30,
      look: [0, 6],
      R: plant(0.08, 0.22, 44, 40),
      L: plant(-0.12, 0.78, -10),
      r: place(0.42, 0.035, 0.02, true),
      l: joints(0, 20, 66, 40),
    };
    return {
      keys: seq(
        { ...negativa, p: 3, d: 0.6 },
        { ...negativa, p: 0, d: 0.3 },
        {
          ...negativa,
          p: 1,
          d: 0.4,
          x: 0.08,
          y: 0.34,
          z: 0.14,
          hip: 50,
          chest: 70,
          lean: 30,
          side: 50,
          look: [80, -30],
          R: plant(0.08, 0.22, 70, 36),
          L: plant(-0.26, 0.7, 10, 20),
          r: place(0.52, 0.035, 0.02, true),
          l: chest(-0.26, 0.04, 0.24),
        },
        {
          ...negativa,
          p: 2,
          d: 0.44,
          x: 0.18,
          y: 0.66,
          z: 0.36,
          hip: 150,
          chest: 168,
          lean: -72,
          side: 30,
          look: [180, -70],
          R: plant(-0.08, 0.3, 140, 10),
          L: plant(0.32, 0.54, 160, 20),
          r: place(0.3, 0.035, -0.1, true),
          l: place(0.56, 0.035, 0.1, true),
        },
        {
          ...negativa,
          p: 2,
          d: 0.3,
          x: 0.14,
          y: 0.66,
          z: 0.42,
          hip: 250,
          chest: 262,
          lean: -14,
          side: 20,
          look: [270, -10],
          R: plant(0.12, 0.68, 250, 10),
          L: plant(0.16, 0.2, 256, 14),
          r: chest(0.2, -0.1, 0.24),
          l: chest(-0.16, 0, 0.26),
        },
        {
          ...locate(CADEIRA, { x: 0.12, z: 0.4, h: 360 }),
          p: 3,
          d: 0.6,
          R: plant(0.4, 0.5, 374),
          L: plant(-0.16, 0.5, 346),
        },
        {
          ...locate(CADEIRA, { x: 0.04, z: 0.14, h: 360 }),
          p: 3,
          d: 0.4,
          y: 0.42,
          lean: 4,
          R: plant(0.08, 0.22, 404, 40),
          L: plant(-0.16, 0.5, 346),
        },
      ),
    };
  },
} satisfies Record<string, () => Script>;

// ---------------------------------------------------------------------------
// Kali
// ---------------------------------------------------------------------------

const kali = {
  /** Forward triangle to the left, through the middle, back triangle, and the other diagonal. */
  hourglass: () => {
    const mid: Patch = {
      d: 0.3,
      x: 0,
      y: 0.78,
      z: 0,
      lean: 8,
      look: [0, 0],
      R: plant(0.1, 0, 10, 8),
      L: plant(-0.1, 0, -10, 8),
      r: chest(0.08, 0.02, 0.28),
      l: chest(-0.1, -0.02, 0.24),
    };
    const parryR = { r: joints(0, -10, -30, 58), l: chest(-0.04, 0, 0.22) };
    const parryL = { l: joints(0, -10, 30, 58), r: chest(0.04, 0, 0.22) };
    return {
      keys: seq(
        { ...mid, p: 3 },
        {
          ...mid,
          p: 0,
          d: 0.34,
          x: -0.24,
          y: 0.74,
          z: 0.22,
          chest: 24,
          L: plant(-0.42, 0.38, 14),
          R: plant(0.06, 0.02, 20, 24),
          ...parryR,
        },
        { ...mid, p: 1, chest: 0 },
        {
          ...mid,
          p: 2,
          d: 0.34,
          x: 0.2,
          y: 0.74,
          z: -0.22,
          chest: -24,
          R: plant(0.4, -0.4, 14, 14),
          L: plant(-0.06, -0.02, -10),
          ...parryL,
        },
        { ...mid, p: 3, chest: 0 },
        {
          ...mid,
          p: 3,
          d: 0.34,
          x: 0.24,
          y: 0.74,
          z: 0.22,
          chest: -24,
          R: plant(0.42, 0.38, -14),
          L: plant(-0.06, 0.02, -20, 24),
          ...parryL,
        },
      ),
    };
  },
  hubud: () => {
    const stand: Patch = {
      x: 0,
      y: 0.81,
      z: 0,
      lean: 6,
      R: plant(0.16, 0.14, 8),
      L: plant(-0.16, -0.06, -12, 10),
    };
    const block: Patch = {
      ...stand,
      d: 0.3,
      chest: -10,
      r: joints(4, 6, -14, 72),
      l: chest(-0.02, -0.04, 0.2),
    };
    const pass: Patch = {
      ...stand,
      d: 0.26,
      chest: 12,
      r: chest(0.06, 0.04, 0.3),
      l: chest(0.08, -0.16, 0.36),
    };
    const check: Patch = {
      ...stand,
      d: 0.26,
      chest: 6,
      r: chest(-0.12, -0.12, 0.38),
      l: chest(-0.04, 0.02, 0.2),
    };
    const feed: Patch = {
      ...stand,
      d: 0.28,
      chest: 26,
      r: chest(-0.02, -0.12, 0.26),
      l: joints(4, 0, 2, 34),
    };
    const otherSide = (k: Patch): Patch => ({ ...flip(k), R: stand.R, L: stand.L });
    return {
      keys: seq(
        { ...block, p: 0 },
        { ...pass, p: 1 },
        { ...check, p: 2 },
        { ...feed, p: 3 },
        { ...otherSide(block), p: 0 },
        { ...otherSide(pass), p: 1 },
        { ...otherSide(check), p: 2 },
        { ...otherSide(feed), p: 3 },
      ),
    };
  },
} satisfies Record<string, () => Script>;

export const GRAPPLING = { ...wrestling, ...standups, ...judo, ...capoeira, ...kali };
