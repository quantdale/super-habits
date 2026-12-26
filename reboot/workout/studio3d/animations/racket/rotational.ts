import { still } from '@/reboot/workout/studio3d/animations/racket/court';
import { ballAt } from '@/reboot/workout/studio3d/animations/racket/fieldSports';
import {
  cable,
  medicineBall,
  postBand,
  wall,
} from '@/reboot/workout/studio3d/animations/racket/props';
import {
  chest,
  leg,
  locate,
  place,
  plant,
  seq,
  type Patch,
  type Phase,
  type Prop,
  type Script,
} from '@/reboot/workout/studio3d/animations/racket/scriptKit';

/** Medicine ball throws at a wall, chops, slams and lifts. Written for the right side. */

type Four = readonly [Phase, Phase, Phase, Phase];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------------------------------------------------------------------------
// Throws at a wall in front (open stance)
// ---------------------------------------------------------------------------

/** The thrower faces the player's left, so the camera sees the throw from the side. */
const ASIDE = { x: 0.35, z: 0, h: -90 };
const facingWall = (keys: Patch[]): Script => ({
  props: [medicineBall, wall(ASIDE.x - 1.35, 0, -90)],
  keys: seq({ x: 0, z: 0, ...keys[0] }, ...keys.slice(1)).map((k) => ({
    ...k,
    ...locate(k, ASIDE),
  })),
});

type ScoopOptions = {
  /** Size of the coil, 1 is a full one. */
  coil?: number;
  y?: number;
  /** Seconds of the load, of taking the ball back in, and of the pause there. */
  load?: number;
  absorb?: number;
  rest?: number;
  /** Seconds of flight each way. */
  fly?: number;
  /** How far in front the rebound is met, in metres from the breastbone. */
  meet?: number;
  wide?: number;
  p?: Four;
};
const loaded = (o: ScoopOptions): Patch => {
  const { coil = 1, y = 0.68, wide = 0.3 } = o;
  return {
    y,
    x: 0.09,
    z: -0.06,
    hip: 24 * coil,
    chest: 54 * coil,
    lean: 20,
    side: 4,
    look: [mix(-20, -44, coil) + 30, -2],
    R: plant(wide, -0.05, 44),
    L: plant(-wide + 0.02, 0.06, 10, 8),
    ...ballAt(mix(0.02, 0.05, coil), mix(-0.14, -0.27, coil), 0.32),
  };
};
const scoop = (o: ScoopOptions = {}): Script => {
  const { coil = 1, y = 0.68, load = 0.4, absorb = 0.4, rest = 0.2, fly = 0.22, meet = 0.48 } = o;
  const p = o.p ?? [0, 1, 2, 3];
  const wide = o.wide ?? 0.3;
  const base = loaded(o);
  const release: Patch = {
    y: mix(0.74, 0.78, coil),
    x: -0.02,
    z: 0.04,
    hip: -16 * coil,
    chest: -10 * coil,
    lean: 14,
    side: 0,
    look: [0, 4],
    R: plant(wide, -0.05, 14, 40),
    L: plant(-wide + 0.02, 0.06, 6),
    ...ballAt(0, -0.02, 0.5),
  };
  const meeting: Patch = {
    ...release,
    chest: 0,
    hip: 0,
    y: y + 0.04,
    x: 0.02,
    R: plant(wide, -0.05, 28, 16),
    ...ballAt(0, -0.08, meet),
  };
  return facingWall([
    { ...base, p: p[3], d: absorb },
    { ...base, p: p[0], d: load, y: y - 0.02 },
    // Hips open while the ball is still back
    {
      ...base,
      p: p[1],
      d: 0.15,
      x: 0.04,
      y: y + 0.03,
      hip: -6 * coil,
      chest: 28 * coil,
      R: plant(wide, -0.05, 30, 22),
      ...ballAt(0.05, -0.24, 0.36),
    },
    { ...release, p: p[1], d: 0.14 },
    { ...release, p: p[1], d: fly, ball: [0, 1.16, 1.2] },
    { ...meeting, p: p[2], d: fly },
    { ...base, p: p[3], d: absorb, y: y - 0.02 },
    ...(rest > 0.3 ? [{ ...base, p: p[3], d: rest }] : []),
  ]);
};

const BACKHAND = { coil: 0.72, y: 0.64, wide: 0.27 } as const;
const scoops = {
  openScoop: () => scoop(),
  tennisScoopCatch: () => scoop({ wide: 0.34, y: 0.64, meet: 0.52, absorb: 0.5, coil: 1.05 }),
  slowHipCatch: () => scoop({ load: 0.6, absorb: 1, rest: 0.6, meet: 0.54, coil: 0.95 }),
  deepScoop: () => scoop({ coil: 1.28, y: 0.58, load: 0.55, absorb: 0.55, wide: 0.36 }),
  rapidScoop: () =>
    scoop({ coil: 0.46, y: 0.7, load: 0.12, absorb: 0.2, rest: 0, fly: 0.17, meet: 0.42 }),
  /** Backhand hip: the caller mirrors the script. */
  compactRoll: () => scoop({ ...BACKHAND, load: 0.7, absorb: 0.6, rest: 0.5, fly: 0.19 }),
  coilHold: () => still([medicineBall], { ...loaded({ coil: 1.05, y: 0.62 }), p: 0 }),
};

// ---------------------------------------------------------------------------
// Throws with the side to the wall
// ---------------------------------------------------------------------------

const SIDE_WALL: Prop[] = [medicineBall, wall(-1.3, 0, -90)];
type SideOptions = {
  R?: Patch['R'];
  L?: Patch['L'];
  /** Feet once the ball leaves. */
  throwR?: Patch['R'];
  throwL?: Patch['L'];
  y?: number;
  x?: number;
  lean?: number;
  /** How much the hips join the turn. */
  hips?: number;
  coil?: number;
};
const sideOn = (o: SideOptions = {}) => {
  const { y = 0.68, x = 0.04, lean = 22, hips = 1, coil = 1 } = o;
  const R = o.R ?? plant(0.3, -0.02, 6);
  const L = o.L ?? plant(-0.3, 0, -14);
  const set: Patch = {
    y: y + 0.05,
    x: 0,
    z: -0.05,
    hip: 0,
    chest: -4,
    lean,
    side: 0,
    look: [-40, 0],
    R,
    L,
    ...ballAt(0, -0.16, 0.36),
  };
  const coiled: Patch = {
    ...set,
    y,
    x,
    hip: 22 * hips,
    chest: 52 * coil,
    side: 4,
    look: [-50, 0],
    ...ballAt(0.03, -0.28, 0.32),
  };
  const release: Patch = {
    ...set,
    y: y + 0.07,
    x: -0.05,
    lean: lean * 0.6,
    hip: -46 * hips,
    chest: -76,
    look: [-20, 4],
    R: o.throwR ?? plant(0.28, 0, -44, 42),
    L: o.throwL ?? L,
    ...ballAt(0, -0.02, 0.5),
  };
  const away: Patch = { ...release, ball: [-1.14, 1.12, 0.04] };
  const caught: Patch = {
    ...release,
    y: y + 0.03,
    hip: -28 * hips,
    chest: -62,
    ...ballAt(0, -0.1, 0.46),
  };
  return { set, coiled, release, away, caught };
};
/** Set, coil, throw, catch: the coil starts the throw and the catch ends back at the set. */
const sideThrow = (o: SideOptions = {}, beats: { coil?: number; end?: number } = {}): Script => {
  const k = sideOn(o);
  return {
    props: SIDE_WALL,
    keys: seq(
      { ...k.set, p: 3, d: beats.end ?? 0.4 },
      { ...k.set, p: 0, d: 0.36 },
      { ...k.coiled, p: 1, d: beats.coil ?? 0.44 },
      { ...k.release, p: 2, d: 0.26 },
      { ...k.away, p: 2, d: 0.22 },
      { ...k.caught, p: 3, d: 0.24 },
      { ...k.set, p: 3, d: 0.4 },
    ),
  };
};

const throws = {
  openSideThrow: () =>
    sideThrow({
      L: plant(-0.3, -0.1, -46),
      throwL: plant(-0.3, -0.1, -56),
      R: plant(0.28, 0.06, 4),
    }),
  closedSideThrow: () =>
    sideThrow({
      L: plant(-0.28, 0.2, 4),
      throwL: plant(-0.28, 0.2, -12),
      R: plant(0.28, -0.1, 14),
      throwR: plant(0.24, -0.08, -34, 46),
      hips: 0.85,
    }),
  feintThrow: () => {
    const k = sideOn();
    return {
      props: SIDE_WALL,
      keys: seq(
        { ...k.set, p: 3, d: 0.5 },
        {
          ...k.set,
          p: 0,
          d: 0.36,
          x: -0.12,
          y: 0.72,
          hip: -20,
          chest: -44,
          R: plant(0.3, -0.02, 0, 28),
          ...ballAt(0, -0.14, 0.4),
        },
        { ...k.coiled, p: 1, d: 0.28, x: 0.1, L: plant(-0.3, 0, -8, 24) },
        { ...k.release, p: 2, d: 0.22 },
        { ...k.away, p: 2, d: 0.2 },
        { ...k.caught, p: 3, d: 0.24 },
        { ...k.set, p: 3, d: 0.4 },
      ),
    };
  },
  horseThrow: () => {
    const [R, L] = [plant(0.48, 0, 30), plant(-0.48, 0, -30)];
    const k = sideOn({ R, L, throwR: R, throwL: L, hips: 0.12, y: 0.56, x: 0, lean: 12 });
    const low = { y: 0.56, x: 0 };
    return {
      props: SIDE_WALL,
      keys: seq(
        { ...k.set, ...low, p: 3, d: 0.4 },
        { ...k.set, ...low, y: 0.55, p: 0, d: 0.5 },
        { ...k.coiled, ...low, p: 1, d: 0.5 },
        { ...k.release, ...low, chest: -60, p: 2, d: 0.28 },
        { ...k.away, ...low, chest: -60, p: 2, d: 0.24 },
        { ...k.caught, ...low, chest: -54, p: 3, d: 0.26 },
        { ...k.set, ...low, p: 3, d: 0.4 },
      ),
    };
  },
  crowHopThrow: () => {
    const k = sideOn();
    const hop: Patch = {
      ...k.coiled,
      hip: 8,
      chest: 26,
      ...ballAt(0.03, -0.2, 0.34),
    };
    return {
      props: SIDE_WALL,
      keys: seq(
        { ...k.set, p: 3, d: 0.4, x: 0.42, R: plant(0.68, 0, 4), L: plant(0.2, 0, -10) },
        {
          ...hop,
          p: 0,
          d: 0.36,
          x: 0.4,
          y: 0.64,
          R: plant(0.68, 0, 2, 16),
          L: plant(0.2, 0, -10),
        },
        {
          ...hop,
          p: 0,
          d: 0.22,
          x: 0.26,
          y: 0.86,
          R: leg([80, -56], [84, -74], 'ankle'),
          L: leg([-50, -44], [-40, -84], 'ankle'),
        },
        {
          ...k.coiled,
          p: 1,
          d: 0.22,
          x: 0.16,
          y: 0.7,
          R: plant(0.26, -0.02, 6),
          L: leg([-56, -42], [-50, -86], 'ankle'),
        },
        { ...k.coiled, p: 2, d: 0.16, x: 0.04, y: 0.7, hip: -6, chest: 30 },
        { ...k.release, p: 2, d: 0.16 },
        { ...k.away, p: 2, d: 0.2 },
        { ...k.caught, p: 3, d: 0.24 },
        { ...k.set, p: 3, d: 0.3 },
        {
          ...k.set,
          p: 3,
          d: 0.28,
          x: 0.2,
          R: plant(0.68, 0, 4),
          L: plant(-0.3, 0, -10, 26),
        },
      ),
    };
  },
  kickstandThrow: () => {
    const feet = { L: plant(-0.1, 0.06, -4), R: plant(0.16, -0.22, 6, 50) };
    return sideThrow(
      {
        ...feet,
        throwL: plant(-0.1, 0.06, -14),
        throwR: plant(0.16, -0.22, -20, 58),
        x: -0.06,
        y: 0.7,
        lean: 28,
        hips: 0.7,
      },
      { coil: 0.5, end: 0.5 },
    );
  },
  golfToss: () => {
    const feet = { L: plant(-0.24, 0.16, -20), R: plant(0.22, -0.2, 4) };
    const k = sideOn({
      ...feet,
      throwL: feet.L,
      throwR: plant(0.2, -0.18, -42, 52),
      y: 0.72,
      lean: 32,
      x: 0,
    });
    return {
      props: SIDE_WALL,
      keys: seq(
        { ...k.set, p: 3, d: 0.4 },
        { ...k.set, p: 0, d: 0.5, lean: 34, ...ballAt(0, -0.24, 0.36) },
        { ...k.coiled, p: 1, d: 0.5, x: 0, ...ballAt(0.04, -0.16, 0.36) },
        { ...k.coiled, p: 2, d: 0.16, hip: -20, chest: 20, x: -0.04, ...ballAt(0.02, -0.26, 0.36) },
        { ...k.release, p: 3, d: 0.15 },
        { ...k.away, p: 3, d: 0.22 },
        { ...k.caught, p: 3, d: 0.24 },
      ),
    };
  },
  hopStickToss: () => {
    const stand = { R: plant(0.12, 0, 4), L: leg([-172, -62], [178, -14], 'ankle') };
    const k = sideOn({
      ...stand,
      throwR: plant(0.12, 0, -12),
      throwL: stand.L,
      x: 0.08,
      y: 0.68,
      hips: 0.6,
    });
    const from = { R: plant(-0.24, 0, 4), L: plant(-0.56, 0, -6) };
    const at = { x: 0.07 };
    return {
      props: SIDE_WALL,
      keys: seq(
        { ...k.set, ...from, p: 3, d: 0.4, x: -0.42, y: 0.72 },
        { ...k.set, ...from, p: 0, d: 0.3, x: -0.44, y: 0.64, R: plant(-0.24, 0, 4, 26) },
        {
          ...k.set,
          p: 0,
          d: 0.24,
          x: -0.12,
          y: 0.92,
          R: leg([60, -50], [70, -78], 'ankle'),
          L: leg([-130, -64], [-120, -48], 'pointed'),
        },
        { ...k.coiled, ...at, p: 1, d: 0.26, y: 0.64 },
        { ...k.coiled, ...at, p: 1, d: 1, y: 0.65 },
        { ...k.release, ...at, p: 2, d: 0.26 },
        { ...k.away, ...at, p: 2, d: 0.22 },
        { ...k.caught, ...at, p: 3, d: 0.24 },
        { ...k.set, ...at, p: 3, d: 0.4 },
        { ...k.set, p: 3, d: 0.3, x: -0.22, L: plant(-0.56, 0, -6), R: plant(0.12, 0, 0, 30) },
      ),
    };
  },
  oneLegCatch: () => {
    const stand = { R: plant(0.04, 0, 2), L: leg([-176, -58], [178, -10], 'ankle') };
    const k = sideOn({ ...stand, throwR: stand.R, throwL: stand.L, x: 0, y: 0.7, hips: 0.3 });
    const at = { x: 0 };
    return {
      props: SIDE_WALL,
      keys: seq(
        { ...k.set, ...at, p: 3, d: 0.5 },
        { ...k.set, ...at, p: 0, d: 0.6 },
        { ...k.release, ...at, p: 1, d: 0.3, chest: -62 },
        { ...k.away, ...at, p: 1, d: 0.26, chest: -62 },
        { ...k.caught, ...at, p: 2, d: 0.26 },
        { ...k.coiled, ...at, p: 2, d: 0.6, y: 0.64 },
        { ...k.coiled, ...at, p: 3, d: 2, y: 0.645 },
      ),
    };
  },
};

// ---------------------------------------------------------------------------
// Chops, slams and lifts
// ---------------------------------------------------------------------------

const SPLIT = { L: plant(-0.13, 0.34, 0), R: plant(0.14, -0.36, 6, 46) };

/** High over the right shoulder. */
const highRight = (more: Patch = {}): Patch => ({
  y: 0.68,
  z: -0.02,
  hip: 6,
  chest: 34,
  lean: 2,
  side: 0,
  look: [16, 16],
  ...SPLIT,
  ...ballAt(0.06, 0.34, 0.26),
  ...more,
});
/** Across to the outside of the left hip. */
const lowLeft = (more: Patch = {}): Patch => ({
  y: 0.62,
  z: 0,
  hip: -6,
  chest: -42,
  lean: 18,
  side: 0,
  look: [-20, -20],
  ...SPLIT,
  ...ballAt(-0.03, -0.22, 0.36),
  ...more,
});
const across = (more: Patch = {}): Patch => ({
  y: 0.65,
  hip: 0,
  chest: 0,
  lean: 10,
  look: [0, 0],
  ...SPLIT,
  ...ballAt(0, 0.04, 0.42),
  ...more,
});

type Beat = { set?: number; go?: number; stop?: number; back?: number };
/** Start, through the middle, end, and the slow way back. */
const diagonal = (
  props: Prop[],
  start: Patch,
  end: Patch,
  { set = 0.3, go = 0.4, stop = 0.4, back = 1 }: Beat = {},
  middle: Patch = across(),
): Script => ({
  props,
  keys: seq(
    { ...start, p: 3, d: back * 0.5 },
    { ...start, p: 0, d: set },
    { ...middle, p: 1, d: go * 0.5 },
    { ...end, p: 1, d: go * 0.5 },
    { ...end, p: 2, d: stop },
    { ...middle, p: 3, d: back * 0.5 },
  ),
});

/** Both hands close together on a rope or handle. */
const grip = (x: number, y: number, z: number, gap = 0.05): Patch => ({
  r: chest(x + gap, y, z, y > 0.1 ? [0.95, 0.2, 0] : [0.8, -0.6, 0]),
  l: chest(x - gap, y, z, [-0.8, -0.6, 0]),
});
const HIGH_PULLEY: Prop[] = [cable(1.05, 0.55, -90, 2.05, 'rope')];
const HIGH_HANDLE: Prop[] = [cable(1.05, 0.55, -90, 2.05, 'd')];
const LOW_PULLEY: Prop[] = [cable(1.05, 0.5, -90, 0.2, 'rope')];
const LOW_HANDLE: Prop[] = [cable(1.05, 0.5, -90, 0.2, 'd')];
const HIGH_BAND: Prop[] = [postBand([1.35, 2.0, 0.55], 'both')];
const MID_BAND: Prop[] = [postBand([1.35, 1.1, 0.4], 'both')];
const LOW_BAND: Prop[] = [postBand([1.35, 0.16, 0.45], 'both')];

const pullHigh = (more: Patch = {}): Patch => highRight({ ...grip(0.05, 0.22, 0.38), ...more });
const pullLow = (more: Patch = {}): Patch => lowLeft({ ...grip(-0.02, -0.26, 0.4), ...more });
const pullMid = (more: Patch = {}): Patch => across({ ...grip(0, -0.02, 0.44), ...more });
/** Low outside the right knee, and high over the left shoulder. */
const liftLow = (more: Patch = {}): Patch => ({
  ...across(),
  y: 0.6,
  hip: 6,
  chest: 40,
  lean: 22,
  look: [20, -18],
  ...grip(0.03, -0.26, 0.4),
  ...more,
});
const liftHigh = (more: Patch = {}): Patch => ({
  ...across(),
  y: 0.7,
  hip: -6,
  chest: -46,
  lean: 0,
  look: [-24, 16],
  ...grip(-0.1, 0.24, 0.38),
  ...more,
});

/** Ball thrown at the floor from high over one shoulder, then picked up again. */
const slam = (reach: Patch, spot: readonly [number, number], feet: Patch): Script => {
  const [x, z] = spot;
  const s = Math.sign(x);
  // A palm on each side of the ball, seen from the thrower
  const far = Math.hypot(x, z);
  const beside = (out: number) =>
    place(x + (z / far) * out, 0.33, z - (x / far) * out, false, [Math.sign(out), 0.2, 0]);
  const down: Patch = {
    ...feet,
    y: 0.6,
    hip: 8 * s,
    chest: 38 * s,
    lean: 32,
    look: [24 * s, -40],
    ...ballAt(0.02 * s, -0.24, 0.4),
  };
  const pick: Patch = {
    ...down,
    y: 0.5,
    lean: 52,
    chest: 44 * s,
    r: beside(0.165),
    l: beside(-0.165),
  };
  return {
    props: [medicineBall],
    keys: seq(
      { ...reach, y: 0.68, p: 3, d: 0.5 },
      { ...reach, p: 1, d: 0.4 },
      { ...down, p: 2, d: 0.24 },
      { ...down, p: 2, d: 0.12, ball: [x, 0.14, z] },
      { ...pick, p: 2, d: 0.3, ball: [x, 0.3, z] },
      { ...pick, p: 3, d: 0.16 },
      { ...down, chest: 26 * s, y: 0.62, p: 3, d: 0.3, ...ballAt(0.02 * s, -0.08, 0.44) },
      { ...across(feet), p: 0, d: 0.5 },
      { ...across(feet), p: 0, d: 0.3 },
    ),
  };
};

const chops = {
  ballChop: () => {
    const feet = { R: plant(0.26, 0, 12), L: plant(-0.26, 0, -12) };
    const high = highRight({
      ...feet,
      y: 0.88,
      chest: 30,
      hip: 12,
      L: plant(-0.26, 0, -4, 22),
      ...ballAt(0.05, 0.42, 0.2),
    });
    const low = lowLeft({
      ...feet,
      y: 0.62,
      hip: -20,
      chest: -48,
      lean: 26,
      R: plant(0.26, 0, -20, 34),
      ...ballAt(-0.03, -0.28, 0.35),
    });
    return diagonal(
      [medicineBall],
      high,
      low,
      { set: 0.5, go: 0.36, stop: 0.6, back: 0.9 },
      across({ ...feet, y: 0.76, ...ballAt(0, 0.06, 0.44) }),
    );
  },
  leadHipSlam: () => slam(highRight(), [-0.44, 0.34], SPLIT),
  trailHipSlam: () =>
    slam(
      {
        ...highRight(),
        hip: -6,
        chest: -30,
        look: [-16, 16],
        ...SPLIT,
        ...ballAt(-0.06, 0.34, 0.26),
      },
      [0.46, 0.24],
      SPLIT,
    ),
  fakeChopStop: () => {
    const hover = { L: plant(-0.13, 0.36, 0), R: plant(0.13, -0.38, 4, 56) };
    return {
      props: [medicineBall],
      keys: seq(
        { ...across({ ...hover, y: 0.5 }), p: 0, d: 0.5 },
        { ...highRight({ ...hover, y: 0.51 }), p: 1, d: 0.5 },
        { ...across({ ...hover, y: 0.5 }), p: 2, d: 0.16 },
        { ...lowLeft({ ...hover, y: 0.5, lean: 14, ...ballAt(-0.02, -0.12, 0.4) }), p: 2, d: 0.16 },
        { ...lowLeft({ ...hover, y: 0.5, lean: 14, ...ballAt(-0.02, -0.12, 0.4) }), p: 3, d: 2 },
      ),
    };
  },
  splitChopBrake: () =>
    diagonal([medicineBall], highRight(), lowLeft(), { set: 0.5, go: 0.34, stop: 1.2, back: 0.8 }),
  splitScoopLift: () =>
    diagonal(
      [medicineBall],
      liftLow({ ...ballAt(0.03, -0.24, 0.36) }),
      liftHigh({ ...ballAt(-0.05, 0.3, 0.3) }),
      { set: 0.5, go: 0.36, stop: 1.2, back: 1 },
    ),
  cableChop: () =>
    diagonal(HIGH_PULLEY, pullHigh(), pullLow(), { go: 0.9, stop: 0.6, back: 1.4 }, pullMid()),
  smashChop: () =>
    diagonal(
      HIGH_PULLEY,
      pullHigh({ y: 0.72, chest: 42, ...grip(0.05, 0.28, 0.36) }),
      pullLow({ y: 0.58, lean: 26 }),
      { set: 0.8, go: 0.4, stop: 1.2, back: 1.4 },
      pullMid({ y: 0.64 }),
    ),
  handleChop: () =>
    diagonal(
      HIGH_HANDLE,
      pullHigh({ ...grip(0.05, 0.22, 0.38, 0.03) }),
      pullLow({ ...grip(-0.02, -0.26, 0.4, 0.03) }),
      {
        set: 0.4,
        go: 0.8,
        stop: 0.7,
        back: 3,
      },
      pullMid({ ...grip(0, -0.02, 0.44, 0.03) }),
    ),
  cableLift: () =>
    diagonal(LOW_PULLEY, liftLow(), liftHigh(), { go: 0.9, stop: 0.6, back: 1.4 }, pullMid()),
  topspinCableLift: () =>
    diagonal(
      LOW_PULLEY,
      liftLow({ y: 0.55, chest: 46 }),
      liftHigh({ y: 0.73 }),
      { set: 0.8, go: 0.4, stop: 1.2, back: 1.4 },
      pullMid(),
    ),
  handleLift: () =>
    diagonal(
      LOW_HANDLE,
      liftLow({ ...grip(0.03, -0.26, 0.4, 0.03) }),
      liftHigh({ ...grip(-0.1, 0.24, 0.38, 0.03) }),
      {
        set: 0.4,
        go: 0.6,
        stop: 0.7,
        back: 3,
      },
      pullMid({ ...grip(0, -0.02, 0.44, 0.03) }),
    ),
  /**
   * Right-hander's two-hand backhand: loads on the left (caller passes `left: true`).
   * Rotated by +115 deg so the mirrored cable tower sits on the far -X/-Z side outside the
   * mannequin's silhouette in three_quarter (+X, +Z) view.
   */
  backhandCableLift: () => {
    const base = diagonal(
      [cable(0.01, -1.16, 25, 0.2, 'd')],
      liftLow({ y: 0.56, chest: 50, hip: 14, ...grip(0.03, -0.22, 0.38, 0.05) }),
      liftHigh({ y: 0.74, chest: -44, hip: -14, ...grip(-0.05, 0.14, 0.42, 0.05) }),
      { set: 0.9, go: 0.4, stop: 0.5, back: 1.6 },
      pullMid({ ...grip(0, -0.06, 0.45, 0.05) }),
    );
    return {
      ...base,
      keys: base.keys.map((k) => ({ ...k, ...locate(k, { x: 0, z: 0, h: 115 }) })),
    };
  },
  hockeyBandChop: () => {
    const feet = { R: plant(0.28, -0.08, 16), L: plant(-0.28, 0.08, -16) };
    return diagonal(
      HIGH_BAND,
      pullHigh({ ...feet, y: 0.74, chest: 40 }),
      pullLow({ ...feet, y: 0.6, hip: -22, chest: -50, lean: 24, R: plant(0.28, -0.08, -16, 34) }),
      { set: 0.4, go: 0.36, stop: 0.4, back: 1 },
      pullMid({ ...feet, y: 0.68 }),
    );
  },
  serveBandChop: () =>
    diagonal(
      HIGH_BAND,
      pullHigh({ ...grip(0.04, 0.3, 0.34) }),
      pullLow(),
      { set: 0.6, go: 0.34, stop: 0.6, back: 1.1 },
      pullMid(),
    ),
  bandChopHold: () =>
    still(HIGH_BAND, pullLow({ p: 0, chest: -30, lean: 10, ...grip(-0.02, -0.16, 0.46) })),
  bandWhip: () =>
    diagonal(
      MID_BAND,
      across({ ...grip(0.04, -0.08, 0.36), y: 0.62, hip: 8, chest: 42, look: [0, 0] }),
      across({ ...grip(0, -0.02, 0.48), y: 0.64, hip: -8, chest: -40, look: [0, 0] }),
      { set: 0.6, go: 0.34, stop: 0.6, back: 1.4 },
      across({ ...grip(0.02, -0.06, 0.44), y: 0.63 }),
    ),
  bandLift: () =>
    diagonal(
      LOW_BAND,
      liftLow(),
      liftHigh(),
      { set: 0.6, go: 0.34, stop: 0.6, back: 1.1 },
      pullMid(),
    ),
  bandLiftHold: () => still(LOW_BAND, liftHigh({ p: 0, chest: -40 })),
};

export const ROTATIONAL = {
  ...scoops,
  ...throws,
  ...chops,
} satisfies Record<string, () => Script>;
