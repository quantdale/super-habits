import { chain } from '@/reboot/workout/studio3d/animations/racket/court';
import {
  aim,
  chest,
  joints,
  leg,
  onShaft,
  plant,
  type Patch,
  type Phase,
} from '@/reboot/workout/studio3d/animations/racket/scriptKit';

/**
 * Tennis and pickleball strokes for a right-hander facing the net (z). `rk` gives the racket's
 * shaft and face directions: to the right, up, toward the net.
 */

export type Three = readonly [Phase, Phase, Phase];
export type Stance = 'open' | 'semi' | 'closed' | 'wide';
type Feet = Required<Pick<Patch, 'R' | 'L'>>;

const FOREHAND_FEET: Record<Stance, Feet> = {
  open: { R: plant(0.32, -0.03, 50), L: plant(-0.27, 0.07, 14, 8) },
  semi: { R: plant(0.24, -0.16, 58), L: plant(-0.14, 0.3, 24) },
  closed: { R: plant(0.14, -0.24, 76), L: plant(0.0, 0.34, 40) },
  wide: { R: plant(0.5, 0, 46), L: plant(-0.36, 0, 8, 16) },
};

export type ForehandOptions = {
  stance?: Stance;
  p?: Three;
  /** Contact height above waist level, in degrees of arm raise. */
  high?: number;
  /** Size of the shoulder turn. */
  coil?: number;
  /** Direction of the shot. */
  target?: number;
  finish?: 'wiper' | 'lasso' | 'long';
  /** Height of the leg-drive hop through contact. */
  hop?: number;
  /** Stretches the timing. */
  slow?: number;
  y?: number;
};

export function forehand(o: ForehandOptions = {}): Patch[] {
  const { stance = 'open', p = [1, 2, 3], high = 0, coil = 1, target = 0, hop = 0 } = o;
  const s = o.slow ?? 1;
  const y = o.y ?? (stance === 'wide' ? 0.58 : 0.7);
  const feet = FOREHAND_FEET[stance];
  const off = stance === 'wide' ? 0.12 : stance === 'open' ? 0.07 : 0;
  const drive = stance === 'open' || stance === 'wide' ? 0 : 0.1;
  const R = feet.R.plant!;
  const L = feet.L.plant!;
  const pushed: Feet = {
    R: plant(R.x, R.z, 24, hop ? 50 : 40, hop),
    L: plant(L.x, L.z, 6, hop ? 40 : 0, hop),
  };
  const finish: Patch =
    o.finish === 'lasso'
      ? {
          r: joints(50, 48, -40, 52),
          rk: [
            [-0.55, 0.35, -0.76],
            [-0.6, 0.5, 0.6],
          ],
        }
      : {
          r: chest(-0.12, o.finish === 'long' ? 0.17 : 0.06, 0.32),
          rk: [
            [-0.62, o.finish === 'long' ? 0.3 : 0.05, -0.75],
            [-0.6, 0.3, 0.7],
          ],
        };
  const early: Feet =
    stance === 'semi' || stance === 'closed' ? { R: feet.R, L: plant(-0.24, 0.06, 20, 24) } : feet;
  return chain(
    {
      ...early,
      p: p[0],
      d: 0.4 * s,
      x: off,
      y,
      z: -0.05,
      hip: 40,
      chest: 90 * coil,
      lean: 8,
      side: stance === 'wide' ? 2 : 7,
      look: [14, 0],
      r: joints(142, -16 + high * 0.4, 104, 38),
      l: aim(74, -6 + high * 0.3, 0.92),
      rk: [
        [0.05, 0.94, -0.25],
        [-0.3, 0, 1],
      ],
    },
    {
      ...feet,
      p: p[1],
      d: 0.17 * s,
      hip: 8 + target,
      chest: 54 * coil + target,
      r: aim(132, -46 + high * 0.5, 0.92),
      l: aim(36, -16, 0.72),
      rk: [
        [0.5, -0.4, -0.78],
        [0.2, -0.75, 0.6],
      ],
    },
    {
      ...pushed,
      p: p[1],
      d: 0.12 * s,
      x: off * 0.6,
      y: y + 0.05 + hop * 1.3,
      z: -0.02 + drive,
      hip: -8 + target,
      chest: 6 + target,
      side: 0,
      r: aim(36 + target, -24 + high, 0.94),
      l: chest(-0.2, -0.06, 0.24),
      rk: [
        [0.94, 0.08, 0.28],
        [target / 60, 0, 1],
      ],
    },
    {
      p: p[1],
      d: 0.11 * s,
      hip: -20 + target,
      chest: -22 + target,
      r: aim(-2 + target, 8 + high * 0.7, 0.9),
      rk: [
        [0.05, 0.97, 0.2],
        [-0.55, 0, 0.83],
      ],
    },
    {
      R: plant(R.x, R.z + 0.02, 20, 40),
      L: feet.L,
      p: p[2],
      d: 0.24 * s,
      y: y + 0.03,
      hip: -28 + target,
      chest: -52 + target,
      look: [0, 0],
      l: chest(-0.28, -0.2, 0.16),
      ...finish,
    },
  );
}

const BACKHAND_FEET: Record<Stance, Feet> = {
  open: { L: plant(-0.32, -0.03, -50), R: plant(0.27, 0.07, -14, 8) },
  semi: { L: plant(-0.24, -0.16, -58), R: plant(0.12, 0.3, -24) },
  closed: { L: plant(-0.18, -0.22, -72), R: plant(-0.02, 0.34, -36) },
  wide: { L: plant(-0.5, 0, -46), R: plant(0.36, 0, -8, 16) },
};

export type BackhandOptions = Omit<ForehandOptions, 'finish' | 'coil'> & {
  coil?: number;
  /** Compact: the follow-through stops in front instead of over the shoulder. */
  short?: boolean;
};

export function twoHandBackhand(o: BackhandOptions = {}): Patch[] {
  const { stance = 'closed', p = [1, 2, 3], high = 0, coil = 1, target = 0, hop = 0 } = o;
  const s = o.slow ?? 1;
  const y = o.y ?? 0.71;
  const up = high / 130;
  const feet = BACKHAND_FEET[stance];
  const L = feet.L.plant!;
  const R = feet.R.plant!;
  const pushed: Feet = {
    L: plant(L.x, L.z, -30, hop ? 50 : 38, hop),
    R: plant(R.x, R.z, R.yaw, hop ? 40 : 0, hop),
  };
  const off = stance === 'open' ? -0.07 : -0.03;
  const drive = stance === 'open' ? 0 : 0.1;
  const early: Feet =
    stance === 'closed' ? { L: feet.L, R: plant(0.12, 0.08, -20, 26) } : { L: feet.L, R: feet.R };
  return chain(
    {
      ...early,
      p: p[0],
      d: 0.4 * s,
      x: off * 1.6,
      y,
      z: -0.08,
      hip: -42,
      chest: -92 * coil,
      lean: 8,
      side: -5,
      look: [-14, 0],
      r: chest(-0.08, -0.12 + up, 0.33),
      l: onShaft(0.1),
      rk: [
        [-0.15, 0.78, -0.6],
        [-0.3, 0, 1],
      ],
    },
    {
      ...feet,
      p: p[1],
      d: 0.2 * s,
      x: off,
      hip: -24 + target,
      chest: -68 * coil + target,
      r: chest(-0.12, -0.33 + up, 0.29),
      rk: [
        [-0.5, -0.4, -0.75],
        [-0.7, 0.3, 0.6],
      ],
    },
    {
      ...pushed,
      p: p[1],
      d: 0.13 * s,
      y: y + 0.04 + hop * 1.3,
      z: -0.02 + drive,
      hip: -10 + target,
      chest: -28 + target,
      side: 0,
      r: chest(-0.02, -0.2 + up, 0.43),
      rk: [
        [-0.95, 0.04, 0.25],
        [0, 0, 1],
      ],
    },
    {
      p: p[1],
      d: 0.12 * s,
      hip: 2 + target,
      chest: 4 + target,
      r: chest(0.03, 0.0 + up * 0.6, 0.42),
      rk: [
        [-0.2, 0.95, 0.25],
        [0.35, 0, 0.93],
      ],
    },
    {
      ...feet,
      L: plant(L.x, L.z + 0.02, -28, 40),
      p: p[2],
      d: 0.24 * s,
      y: y + 0.03,
      look: [0, 0],
      ...(o.short
        ? {
            hip: 6,
            chest: 14,
            r: chest(0.08, 0.02, 0.4),
            rk: [
              [0.25, 0.92, 0.3],
              [0.4, 0, 0.9],
            ] as const,
          }
        : {
            hip: 18 + target,
            chest: 46 + target,
            r: chest(0.1, 0.12, 0.31),
            rk: [
              [0.62, 0.28, -0.73],
              [0.6, 0.2, 0.7],
            ] as const,
          }),
    },
  );
}

/** One-hand drive with both arms spreading like wings. */
export function oneHandBackhand(p: Three = [0, 2, 3], slow = 1): Patch[] {
  const step: Feet = { R: plant(-0.02, 0.36, -36), L: plant(-0.16, -0.22, -76) };
  return chain(
    {
      R: plant(0.1, 0.06, -30, 26),
      L: step.L,
      p: p[0],
      d: 0.44 * slow,
      x: -0.06,
      y: 0.73,
      z: -0.1,
      hip: -58,
      chest: -104,
      lean: 8,
      side: -4,
      look: [-10, 0],
      r: chest(-0.12, -0.08, 0.33),
      l: onShaft(0.29),
      rk: [
        [-0.25, 0.75, -0.6],
        [-0.3, 0, 1],
      ],
    },
    {
      ...step,
      p: p[1],
      d: 0.26 * slow,
      x: -0.04,
      y: 0.7,
      z: 0,
      hip: -54,
      chest: -92,
      r: chest(-0.17, -0.34, 0.27),
      l: chest(-0.3, -0.24, 0.16),
      rk: [
        [-0.55, -0.35, -0.75],
        [-0.8, 0.3, 0.5],
      ],
    },
    {
      p: p[1],
      d: 0.15 * slow,
      y: 0.74,
      z: 0.08,
      hip: -50,
      chest: -64,
      lean: 10,
      r: aim(-22, -16, 0.97),
      l: aim(-150, -34, 0.92),
      rk: [
        [-0.85, 0.06, 0.5],
        [0.45, 0, 0.9],
      ],
    },
    wings(p[2], slow),
  );
}
const wings = (p: Phase, slow = 1): Patch => ({
  R: plant(-0.02, 0.36, -36),
  L: plant(-0.16, -0.22, -60, 34),
  p,
  d: 0.24 * slow,
  x: -0.04,
  y: 0.77,
  z: 0.08,
  hip: -46,
  chest: -54,
  lean: 4,
  side: 0,
  look: [0, 4],
  r: aim(36, 42, 0.98),
  l: aim(-162, -4, 0.97),
  rk: [
    [0.45, 0.88, 0.1],
    [0.7, -0.3, 0.6],
  ],
});
export const wingFinish: Patch = wings(3);

export type SliceOptions = { p?: Three; deep?: number; slow?: number };
/** `deep` 0 is a balanced step, 1 a full rescue lunge. */
export function sliceBackhand({ p = [0, 1, 2], deep = 0.6, slow = 1 }: SliceOptions = {}): Patch[] {
  const lunge: Feet = {
    R: plant(-0.1, 0.4 + deep * 0.22, -30),
    L: plant(-0.16, -0.24 - deep * 0.18, -66, 10 + deep * 38),
  };
  const y = 0.72 - deep * 0.2;
  return chain(
    {
      R: plant(0.08, 0.06, -34, 24),
      L: plant(-0.16, -0.2, -74),
      p: p[0],
      d: 0.42 * slow,
      x: -0.05,
      y: 0.76,
      z: -0.08,
      hip: -60,
      chest: -100,
      lean: 6,
      look: [-8, 0],
      r: chest(-0.12, 0.1, 0.3),
      l: onShaft(0.29),
      rk: [
        [-0.25, 0.8, -0.55],
        [-0.2, 0.3, 0.9],
      ],
    },
    {
      ...lunge,
      p: p[1],
      d: 0.32 * slow,
      x: -0.08,
      y,
      z: 0.1 + deep * 0.06,
      hip: -52,
      chest: -74,
      lean: 14 + deep * 10,
      r: aim(-20, -26 - deep * 8, 0.95),
      l: aim(-152, 0, 0.92),
      rk: [
        [-0.8, 0.28, 0.52],
        [0.3, 0.45, 0.84],
      ],
    },
    {
      p: p[2],
      d: 0.24 * slow,
      z: 0.14 + deep * 0.08,
      chest: -58,
      r: aim(6, -12, 0.98),
      l: aim(-166, 10, 0.97),
      look: [0, 0],
      rk: [
        [0.1, 0.34, 0.93],
        [0.2, 0.9, -0.35],
      ],
    },
  );
}

/** The same keys under other phase labels. */
export const rephase = (keys: Patch[], phases: readonly Phase[]): Patch[] =>
  keys.map((k, i) => ({ ...k, p: phases[Math.min(i, phases.length - 1)] }));

export type VolleyOptions = { p?: readonly [Phase, Phase]; low?: boolean; y?: number };
export function forehandVolley({ p = [1, 2], low = false, y }: VolleyOptions = {}): Patch[] {
  const feet: Feet = low
    ? { L: plant(0.1, 0.5, 14), R: plant(0.2, -0.32, 34, 48) }
    : { L: plant(0.08, 0.32, 16), R: plant(0.22, -0.12, 40, 18) };
  const at = { x: 0.08, y: y ?? (low ? 0.5 : 0.73), z: low ? 0.08 : 0.06 };
  return chain(
    {
      L: plant(-0.12, 0.1, 6),
      R: plant(0.26, -0.06, 40),
      p: p[0],
      d: 0.26,
      x: 0.04,
      y: 0.72,
      hip: 20,
      chest: 38,
      lean: 14,
      look: [8, -4],
      r: aim(66, low ? -26 : -6, 0.74),
      l: chest(-0.12, -0.06, 0.34),
      rk: [
        [0.45, 0.88, 0.0],
        [-0.2, 0.12, 0.97],
      ],
    },
    {
      ...feet,
      ...at,
      p: p[1],
      d: 0.24,
      hip: 10,
      chest: 14,
      lean: low ? 14 : 18,
      look: [6, low ? -18 : -6],
      r: aim(32, low ? -48 : -10, 0.9),
      l: chest(-0.26, -0.1, 0.24),
      rk: [
        [0.72, low ? 0.4 : 0.64, 0.35],
        [0, low ? 0.3 : 0.12, 0.95],
      ],
    },
    { ...feet, ...at, p: p[1], d: 0.16, z: at.z + 0.02, r: aim(28, low ? -44 : -14, 0.94) },
  );
}

export function backhandVolley({ p = [1, 2], low = false, y }: VolleyOptions = {}): Patch[] {
  const feet: Feet = low
    ? { R: plant(-0.1, 0.5, -14), L: plant(-0.2, -0.32, -34, 48) }
    : { R: plant(-0.08, 0.32, -16), L: plant(-0.22, -0.12, -40, 18) };
  const at = { x: -0.08, y: y ?? (low ? 0.5 : 0.73), z: low ? 0.08 : 0.06 };
  return chain(
    {
      R: plant(0.12, 0.1, -6),
      L: plant(-0.26, -0.06, -40),
      p: p[0],
      d: 0.26,
      x: -0.04,
      y: 0.72,
      hip: -24,
      chest: -46,
      lean: 14,
      look: [-8, -4],
      r: chest(-0.06, low ? -0.16 : -0.02, 0.36),
      l: onShaft(0.29),
      rk: [
        [-0.45, 0.88, 0.0],
        [-0.2, 0.12, 0.97],
      ],
    },
    {
      ...feet,
      ...at,
      p: p[1],
      d: 0.24,
      hip: -20,
      chest: -34,
      lean: low ? 14 : 18,
      look: [-6, low ? -18 : -6],
      r: aim(-22, low ? -46 : -10, 0.93),
      l: aim(-120, -30, 0.8),
      rk: [
        [-0.75, low ? 0.38 : 0.6, 0.35],
        [0, low ? 0.3 : 0.12, 0.95],
      ],
    },
    {
      ...feet,
      ...at,
      p: p[1],
      d: 0.16,
      z: at.z + 0.02,
      r: aim(-16, low ? -42 : -14, 0.96),
      l: aim(-140, -30, 0.86),
    },
  );
}

// ---------------------------------------------------------------------------
// Overhead
// ---------------------------------------------------------------------------

const TROPHY: Patch = {
  hip: 64,
  chest: 90,
  lean: -12,
  look: [4, 54],
  l: aim(8, 74, 0.98),
  r: joints(162, -8, 100, 68),
  rk: [
    [-0.25, 0.85, 0.45],
    [-0.4, 0, 0.9],
  ],
};
const RACKET_DROP: Patch = {
  hip: 30,
  chest: 52,
  lean: -4,
  look: [0, 50],
  l: aim(10, 34, 0.8),
  r: joints(124, 32, 200, -30),
  rk: [
    [0.3, -0.92, -0.25],
    [0.9, 0.3, 0],
  ],
};
const REACH_UP: Patch = {
  hip: 6,
  chest: 8,
  lean: 12,
  side: -14,
  look: [0, 40],
  l: chest(-0.16, -0.12, 0.2),
  r: aim(8, 80, 0.99),
  rk: [
    [0, 0.97, 0.24],
    [0, -0.2, 0.97],
  ],
};
const SNAP_DOWN: Patch = {
  hip: -8,
  chest: -18,
  lean: 26,
  side: -10,
  look: [0, 6],
  l: chest(-0.24, -0.16, 0.12),
  r: aim(14, 26, 0.97),
  rk: [
    [0.3, -0.05, 0.95],
    [-0.9, 0, 0.35],
  ],
};
const ACROSS: Patch = {
  hip: -20,
  chest: -44,
  lean: 34,
  side: 0,
  look: [0, -4],
  l: chest(-0.3, -0.22, -0.02),
  r: chest(-0.12, -0.36, 0.3),
  rk: [
    [-0.72, -0.4, -0.55],
    [-0.5, 0.3, 0.8],
  ],
};

export type ServeOptions = {
  p?: readonly [Phase, Phase, Phase, Phase];
  /** Feet stay apart, or the back foot slides up to the front one. */
  feet?: 'pinpoint' | 'platform';
  hop?: number;
  /** Rear leg stretched behind on landing. */
  arabesque?: boolean;
  /** Brush up and across for a second serve. */
  kick?: boolean;
  slow?: number;
  /** Extra landing time. */
  stick?: number;
};

export const trophyPose = (feet: 'pinpoint' | 'platform' = 'pinpoint', y = 0.69): Patch => ({
  d: 0.5,
  p: 1,
  x: 0,
  z: 0.06,
  y,
  side: 0,
  arch: 0.03,
  L: plant(-0.06, 0.14, 44),
  R: feet === 'pinpoint' ? plant(0.06, -0.06, 80, 24) : plant(0.1, -0.26, 86),
  ...TROPHY,
});

export function serve(o: ServeOptions = {}): Patch[] {
  const { p = [0, 1, 2, 3], feet = 'pinpoint', hop = 0.14, kick, slow = 1 } = o;
  const trophy = trophyPose(feet);
  const back = plant(0.1, -0.26, 86);
  const land: Patch = {
    ...ACROSS,
    L: plant(-0.06, 0.5, 8),
    y: 0.76,
    z: 0.44,
    ...(o.arabesque
      ? { lean: 46, R: leg([176, -14], [178, 14], 'pointed', [0, -80]) }
      : { R: plant(0.16, 0.2, 14, 50) }),
  };
  const swing: Patch = kick
    ? {
        ...REACH_UP,
        chest: 28,
        hip: 20,
        lean: 2,
        side: -16,
        rk: [
          [-0.35, 0.9, 0.1],
          [0.5, 0.4, 0.8],
        ],
      }
    : REACH_UP;
  return chain(
    {
      p: p[0],
      d: 0.5 * slow,
      y: 0.86,
      z: -0.04,
      hip: 62,
      chest: 74,
      lean: 4,
      look: [0, 0],
      L: plant(-0.06, 0.14, 44),
      R: back,
      r: chest(-0.12, -0.12, 0.34),
      l: onShaft(0.2),
      rk: [
        [-0.1, 0.35, 0.93],
        [-1, 0, 0],
      ],
    },
    {
      p: p[0],
      d: 0.4 * slow,
      y: 0.8,
      l: aim(16, -46, 0.94),
      r: aim(150, -48, 0.92),
      rk: [
        [0.2, -0.55, -0.8],
        [-0.9, 0, -0.2],
      ],
    },
    { ...trophy, p: p[1], d: 0.52 * slow },
    { ...trophy, p: p[1], d: 0.14 * slow, y: 0.67 },
    {
      ...RACKET_DROP,
      p: p[2],
      d: 0.2 * slow,
      y: 0.93,
      z: 0.18,
      L: plant(-0.06, 0.16, 30, 50),
      R: feet === 'pinpoint' ? plant(0.06, -0.04, 60, 56) : plant(0.1, -0.24, 60, 56),
    },
    {
      ...swing,
      p: p[2],
      d: 0.13 * slow,
      y: 0.97 + hop,
      z: 0.3,
      L: plant(-0.06, 0.32, 14, 54, Math.max(0.02, hop)),
      R: leg([174, -74], [178, -40], 'pointed'),
    },
    {
      ...SNAP_DOWN,
      p: p[2],
      d: 0.1 * slow,
      y: 0.93 + hop * 0.5,
      z: 0.38,
      L: plant(-0.06, 0.44, 10, 36, hop * 0.5),
      R: leg([174, -60], [178, -14], 'pointed'),
    },
    { ...land, p: p[3], d: 0.24 * slow },
    { ...land, p: p[3], d: 0.2 + (o.stick ?? 0.1), y: 0.74 },
  );
}

/** Side-on under the ball, pointing at it. */
export const smashCoil = (more: Patch = {}): Patch => ({
  d: 0.36,
  p: 1,
  x: 0.02,
  y: 0.74,
  z: -0.12,
  side: 0,
  arch: 0.02,
  R: plant(0.08, -0.24, 88),
  L: plant(-0.06, 0.18, 56, 10),
  ...TROPHY,
  lean: -8,
  ...more,
});

/** Off the back foot, legs switch in the air, down on the other foot. */
export const scissorSmash = (p: readonly [Phase, Phase]): Patch[] =>
  chain(
    { ...smashCoil(), p: p[0], d: 0.2, y: 0.7 },
    {
      ...RACKET_DROP,
      p: p[0],
      d: 0.18,
      y: 0.94,
      z: -0.12,
      R: plant(0.08, -0.24, 80, 54),
      L: leg([10, -34], [0, -86], 'ankle'),
    },
    {
      ...REACH_UP,
      p: p[0],
      d: 0.15,
      y: 1.12,
      z: -0.08,
      R: leg([20, -56], [170, -72], 'pointed'),
      L: leg([-10, -70], [178, -62], 'pointed'),
    },
    {
      ...SNAP_DOWN,
      p: p[0],
      d: 0.12,
      y: 1.04,
      z: -0.04,
      R: leg([8, -34], [4, -68], 'ankle'),
      L: plant(-0.1, -0.24, 10, 40, 0.16),
    },
    {
      ...ACROSS,
      lean: 22,
      p: p[1],
      d: 0.22,
      y: 0.76,
      z: 0,
      L: plant(-0.1, -0.2, 0, 12),
      R: plant(0.14, 0.26, 8),
    },
  );

// ---------------------------------------------------------------------------
// Pickleball touch shots
// ---------------------------------------------------------------------------

const FREE_HAND = chest(-0.26, -0.14, 0.26);
export type DinkOptions = {
  p?: Three;
  /** 0 at the feet, 1 a full side lunge. */
  wide?: number;
  slice?: boolean;
  slow?: number;
};
/** Soft lift from the shoulder; the wrist stays quiet. */
export function dink({ p = [1, 2, 3], wide = 0, slice, slow = 1 }: DinkOptions = {}): Patch[] {
  const base: Patch = {
    R: plant(0.3 + wide * 0.42, 0.02, 20 + wide * 14),
    L: plant(-0.28, 0, -8),
    x: 0.03 + wide * 0.32,
    y: 0.65 - wide * 0.17,
    z: -0.08 - wide * 0.04,
    lean: 26,
    side: wide * 6,
    look: [10, -18],
    l: FREE_HAND,
  };
  const face = slice ? ([0, 0.75, 0.66] as const) : ([0, 0.4, 0.92] as const);
  return chain(
    {
      ...base,
      p: p[0],
      d: 0.38 * slow,
      hip: 6,
      chest: 16,
      r: aim(48, -54, 0.9),
      rk: [[0.82, -0.35, 0.2], face],
    },
    {
      p: p[1],
      d: 0.3 * slow,
      chest: 6,
      r: aim(26, -44, 0.95),
      rk: [[0.84, -0.22, 0.45], face],
    },
    {
      p: p[1],
      d: 0.3 * slow,
      chest: -2,
      look: [0, -6],
      r: aim(10, -22, 0.94),
      rk: [
        [0.6, 0.2, 0.76],
        [-0.3, 0.6, 0.75],
      ],
    },
  );
}

type PunchKind = 'bh' | 'fh' | 'jam' | 'low';
/** Compact counters in front of the body. The paddle never goes behind the chest. */
export function punch(kind: PunchKind, p: Phase, d = 0.18, more: Patch = {}): Patch[] {
  const base: Patch = {
    d,
    p,
    x: 0,
    y: 0.66,
    z: -0.07,
    hip: 0,
    chest: 0,
    lean: 24,
    side: 0,
    arch: 0,
    look: [0, 0],
    R: plant(0.32, 0, 14),
    L: plant(-0.32, 0, -14),
    l: chest(-0.2, -0.16, 0.28),
  };
  const hit: Record<PunchKind, Patch> = {
    bh: {
      chest: -10,
      r: chest(-0.04, -0.03, 0.46),
      rk: [
        [-0.7, 0.66, 0.25],
        [0.1, 0, 1],
      ],
    },
    fh: {
      chest: 10,
      r: aim(22, 2, 0.88),
      rk: [
        [0.5, 0.82, 0.25],
        [0, 0, 1],
      ],
    },
    jam: {
      x: -0.1,
      hip: 14,
      chest: 10,
      side: -8,
      r: chest(0.12, -0.2, 0.38),
      rk: [
        [-0.95, 0.1, 0.25],
        [0, 0, 1],
      ],
    },
    low: {
      r: aim(10, -46, 0.84),
      rk: [
        [0.5, -0.55, 0.65],
        [0, 0.5, 0.86],
      ],
    },
  };
  return [{ ...base, ...hit[kind], ...more }];
}

export const SCORPION_COCK: Patch = {
  x: 0,
  y: 0.42,
  z: -0.12,
  hip: 0,
  chest: 12,
  lean: 20,
  side: 0,
  arch: 0,
  look: [0, 10],
  R: plant(0.3, 0, 26, 8),
  L: plant(-0.3, 0, -26, 8),
  r: joints(74, 26, 40, 76),
  l: chest(-0.2, -0.06, 0.3),
  rk: [
    [-0.45, 0.8, -0.35],
    [0.2, 0.3, 0.9],
  ],
};
export const scorpion = (p: readonly [Phase, Phase]): Patch[] =>
  chain(
    { ...SCORPION_COCK, p: p[0], d: 0.3 },
    { p: p[0], d: 0.14, y: 0.4 },
    {
      p: p[1],
      d: 0.16,
      chest: -4,
      r: aim(10, 24, 0.92),
      rk: [
        [0.15, 0.55, 0.82],
        [0, -0.6, 0.8],
      ],
    },
    {
      p: p[1],
      d: 0.14,
      chest: -10,
      r: aim(-2, -4, 0.92),
      rk: [
        [0.1, -0.1, 0.99],
        [-0.2, -0.95, 0.1],
      ],
    },
  );

/** Low flat sweep beside the net post. */
export const lowSweep = (p: Phase): Patch[] =>
  chain(
    {
      R: plant(0.44, 0.04, 40),
      L: plant(-0.3, -0.14, 20, 40),
      p,
      d: 0.26,
      x: 0.18,
      y: 0.48,
      z: -0.02,
      hip: 26,
      chest: 50,
      lean: 26,
      side: 8,
      look: [20, -20],
      r: aim(92, -56, 0.95),
      l: chest(-0.2, -0.1, 0.3),
      rk: [
        [0.9, -0.25, -0.35],
        [0.3, 0.1, 0.95],
      ],
    },
    {
      p,
      d: 0.17,
      hip: 6,
      chest: 14,
      r: aim(34, -48, 0.96),
      l: FREE_HAND,
      rk: [
        [0.92, -0.2, 0.35],
        [0, 0.1, 1],
      ],
    },
    {
      p,
      d: 0.2,
      chest: -22,
      look: [0, -4],
      r: aim(-18, -24, 0.92),
      rk: [
        [0.1, 0.3, 0.95],
        [-0.9, 0.3, 0.2],
      ],
    },
  );
