import {
  aim,
  chest,
  flip,
  joints,
  leg,
  locate,
  plant,
  seq,
  type Arm,
  type Foot,
  type Patch,
  type Phase,
  type Prop,
  type Script,
  type Spot,
} from '@/reboot/workout/studio3d/animations/racket/scriptKit';

/**
 * Boxing, kickboxing and Muay Thai, one named strike or step after the other.
 *
 * Every move is written for an orthodox fighter (left foot forward) standing at the origin and
 * facing forward; `fight` puts it where the fighter is, and swaps sides after a stance switch.
 */

const LEAD_GUARD: Arm = chest(-0.12, 0.09, 0.25, [-0.35, -0.95, 0.05]);
const REAR_GUARD: Arm = chest(0.1, 0.1, 0.19, [0.4, -0.95, 0.05]);
const LEAD_FOOT = plant(-0.12, 0.24, 16);
const REAR_FOOT = plant(0.15, -0.2, 50, 22);

const GUARD: Patch = {
  d: 0.28,
  x: 0,
  y: 0.82,
  z: 0,
  hip: 38,
  chest: 34,
  lean: 7,
  side: 0,
  arch: -0.01,
  look: [0, -3],
  L: LEAD_FOOT,
  R: REAR_FOOT,
  l: LEAD_GUARD,
  r: REAR_GUARD,
};
const from = (more: Patch): Patch => ({ ...GUARD, ...more });

/** Peek-a-boo: square, crouched, both gloves on the cheeks. */
const PEEK: Patch = from({
  y: 0.77,
  hip: 18,
  chest: 12,
  lean: 14,
  l: chest(-0.09, 0.11, 0.2, [-0.3, -1, 0.1]),
  r: chest(0.09, 0.11, 0.2, [0.3, -1, 0.1]),
});
/** Philly shell: lead arm low across the belt, rear glove at the chin, shoulder up. */
const SHELL: Patch = from({
  y: 0.81,
  hip: 58,
  chest: 58,
  lean: -5,
  l: chest(0.02, -0.27, 0.23, [-1, -0.2, 0.2]),
  r: chest(0.09, 0.1, 0.19, [0.4, -0.95, 0.05]),
});

const PIVOT = plant(0.15, -0.2, 6, 46);
const crossAt = (y: number, up: number, more: Patch = {}): Patch =>
  from({
    d: 0.26,
    y,
    x: -0.03,
    z: 0.09,
    hip: -24,
    chest: -40,
    lean: 11,
    R: PIVOT,
    l: chest(-0.1, 0.1, 0.2, [-0.35, -0.95, 0.05]),
    r: aim(-9, up, 0.99, [0.7, -0.7, 0]),
    ...more,
  });
const jabAt = (y: number, up: number, more: Patch = {}): Patch =>
  from({
    d: 0.24,
    y,
    z: 0.06,
    hip: 44,
    chest: 52,
    lean: 9,
    l: aim(9, up, 0.99, [-0.7, -0.7, 0]),
    ...more,
  });

const leadHook = (y: number, body: boolean): Patch[] => [
  from({
    d: 0.2,
    y: y - 0.02,
    x: -0.05,
    hip: 10,
    chest: 0,
    side: body ? -12 : -4,
    lean: body ? 14 : 8,
    l: body ? joints(-75, -48, -10, 5) : joints(-78, -14, 0, 14),
  }),
  from({
    d: 0.22,
    y,
    x: -0.03,
    z: 0.03,
    hip: 60,
    chest: 74,
    side: body ? -14 : 0,
    lean: body ? 14 : 7,
    L: plant(-0.12, 0.24, 62, 38),
    l: body ? joints(-18, -42, 62, -4) : joints(-16, -2, 78, 4),
  }),
];
const rearHook = (y: number, body: boolean): Patch[] => [
  from({
    d: 0.2,
    y: y - 0.02,
    x: 0.05,
    hip: 44,
    chest: 52,
    side: body ? 12 : 4,
    lean: body ? 14 : 8,
    r: body ? joints(95, -48, 10, 5) : joints(98, -14, 10, 14),
  }),
  from({
    d: 0.22,
    y,
    x: 0.0,
    z: 0.05,
    hip: -42,
    chest: -60,
    side: body ? 14 : 0,
    lean: body ? 14 : 7,
    R: plant(0.15, -0.2, -14, 46),
    r: body ? joints(18, -42, -62, -4) : joints(16, -2, -78, 4),
  }),
];

// ---------------------------------------------------------------------------
// Kicks: `up` is the height of the leg at impact in degrees, 0 at hip level
// ---------------------------------------------------------------------------

const OVER_LEAD = { x: -0.13, z: 0.2 } as const;

const rearRound = (up: number): Patch[] => {
  const low = up < -20;
  const away = low ? 2 : -14 - Math.max(0, up) * 0.45;
  const base = plant(-0.18, 0.26, -30);
  return [
    from({
      d: 0.18,
      ...OVER_LEAD,
      y: 0.84,
      hip: 14,
      chest: 20,
      L: base,
      R: plant(0.15, -0.2, 40, 40),
      l: chest(-0.12, 0.06, 0.26, [-0.72, -0.62, 0.3]),
    }),
    from({
      d: 0.18,
      ...OVER_LEAD,
      y: 0.85,
      hip: -30,
      chest: -8,
      lean: away * 0.5,
      side: -4,
      L: plant(-0.18, 0.26, -70, 24),
      R: leg([34, up * 0.6 - 8], [105, up * 0.3 - 40], 'pointed'),
      r: chest(0.2, -0.02, 0.18),
    }),
    from({
      d: 0.22,
      ...OVER_LEAD,
      y: low ? 0.8 : 0.86,
      hip: -78,
      chest: -46,
      lean: away,
      side: -9,
      L: plant(-0.18, 0.26, -112, 28),
      R: leg([-8, up], [9, up], 'pointed'),
      r: aim(120, -38, 0.9),
      l: chest(-0.1, 0.12, 0.2, [-0.35, -0.95, 0.05]),
    }),
    from({
      d: 0.26,
      ...OVER_LEAD,
      y: 0.85,
      hip: -20,
      chest: 4,
      lean: away * 0.4,
      L: plant(-0.18, 0.26, -50, 10),
      R: leg([14, up * 0.4 - 12], [40, -72], 'ankle'),
    }),
  ];
};
/** Lead-leg roundhouse from a stance with the weight already on the rear leg. */
const leadRound = (up: number): Patch[] => {
  const over = { x: 0.1, z: -0.14 };
  const low = up < -20;
  const away = low ? -2 : -14 - Math.max(0, up) * 0.45;
  return [
    from({
      d: 0.24,
      ...over,
      y: 0.85,
      hip: 48,
      chest: 34,
      lean: away * 0.5,
      R: plant(0.15, -0.2, 84, 22),
      L: leg([-26, up * 0.6 - 8], [-100, up * 0.3 - 40], 'pointed'),
    }),
    from({
      d: 0.18,
      ...over,
      y: low ? 0.81 : 0.86,
      hip: 84,
      chest: 58,
      lean: away,
      side: 9,
      R: plant(0.15, -0.2, 118, 26),
      L: leg([8, up], [-9, up], 'pointed'),
      l: aim(-120, -38, 0.9),
    }),
    from({
      d: 0.24,
      ...over,
      y: 0.85,
      hip: 50,
      chest: 40,
      R: plant(0.15, -0.2, 70, 14),
      L: leg([0, up * 0.4 - 12], [-30, -72], 'ankle'),
    }),
  ];
};

type Snap = 'push' | 'snap';
const rearFront = (up: number, style: Snap): Patch[] => [
  from({
    d: 0.26,
    ...OVER_LEAD,
    y: 0.86,
    hip: 12,
    chest: 16,
    lean: -4,
    L: plant(-0.14, 0.24, -18),
    R: leg([2, 34], [0, -72], 'flexed'),
    r: chest(0.2, -0.02, 0.22, [0.65, -0.75, -0.1]),
  }),
  from({
    d: 0.2,
    x: -0.13,
    z: style === 'push' ? 0.26 : 0.21,
    y: 0.87,
    hip: -18,
    chest: -6,
    lean: style === 'push' ? -24 : -12,
    L: plant(-0.14, 0.24, -32, style === 'push' ? 20 : 6),
    R: leg([-3, up], [-3, up - 2], style === 'push' ? 'flexed' : 'ankle', [0, 80]),
    r: aim(60, -45, 0.85, [0.8, -0.5, -0.3]),
  }),
  from({
    d: 0.2,
    ...OVER_LEAD,
    y: 0.86,
    hip: 8,
    chest: 14,
    lean: -5,
    L: plant(-0.14, 0.24, -20),
    R: leg([2, 30], [0, -74], 'flexed'),
    r: chest(0.26, -0.12, 0.26, [0.65, -0.7, -0.2]),
  }),
];
const leadFront = (up: number): Patch[] => [
  from({
    d: 0.24,
    x: 0.1,
    z: -0.12,
    y: 0.86,
    hip: 24,
    chest: 26,
    lean: -6,
    R: plant(0.15, -0.2, 46),
    L: leg([-2, 34], [0, -72], 'flexed'),
  }),
  from({
    d: 0.2,
    x: 0.08,
    z: -0.05,
    y: 0.87,
    hip: 34,
    chest: 34,
    lean: -24,
    R: plant(0.15, -0.2, 52, 18),
    L: leg([3, up], [3, up - 2], 'flexed', [0, 80]),
    l: aim(-60, -45, 0.85),
  }),
  from({
    d: 0.2,
    x: 0.1,
    z: -0.12,
    y: 0.86,
    hip: 26,
    chest: 26,
    lean: -6,
    R: plant(0.15, -0.2, 46),
    L: leg([-2, 30], [0, -74], 'flexed'),
  }),
];

const kneeUp = (rear: boolean): Patch => {
  const right: Patch = from({
    d: 0.24,
    x: -0.12,
    z: 0.26,
    y: 0.9,
    hip: -20,
    chest: -12,
    lean: -16,
    L: plant(-0.14, 0.24, -20, 40),
    R: leg([-4, 26], [-4, -86], 'pointed'),
    r: chest(0.08, -0.06, 0.3),
    l: chest(-0.08, -0.06, 0.3),
  });
  return rear
    ? right
    : from({
        d: 0.24,
        x: 0.11,
        z: 0,
        y: 0.89,
        hip: 34,
        chest: 24,
        lean: -14,
        R: plant(0.15, -0.14, 44, 34),
        L: leg([4, 26], [4, -86], 'pointed'),
        r: chest(0.08, -0.06, 0.3),
        l: chest(-0.08, -0.06, 0.3),
      });
};

/** Shin check: thigh up and turned out a little, shin hanging, foot pulled up. */
const checkLead = (yaw = -32): Patch =>
  from({
    d: 0.26,
    x: 0.11,
    z: -0.12,
    y: 0.86,
    hip: 26,
    chest: 20,
    lean: 0,
    R: plant(0.15, -0.2, 44, 8),
    L: leg([yaw, 24], [yaw * 0.7, -80], 'flexed'),
    l: chest(-0.15, -0.02, 0.24, [-0.4, -0.9, 0.1]),
  });

export type Shift = { dx?: number; dz?: number; turn?: number; swap?: boolean };
type Move = { keys: Patch[]; after?: Shift };
const move = (keys: Patch | Patch[], after?: Shift): Move => ({
  keys: Array.isArray(keys) ? keys : [keys],
  after,
});

/** Both feet land one after the other, `first` leading; returns the travel keys. */
function stepBy(dx: number, dz: number, first: 'L' | 'R', d = 0.2): Patch[] {
  const shifted = ({ plant: p }: Foot): Foot => ({ plant: { ...p!, x: p!.x + dx, z: p!.z + dz } });
  const open: Patch = { [first]: shifted(first === 'L' ? LEAD_FOOT : REAR_FOOT) };
  return [from({ d, x: dx * 0.55, z: dz * 0.55, y: 0.8, ...open })];
}

const MOVES = {
  guard: () => move(GUARD),
  wait: () => move({ ...GUARD, d: 0.18 }),
  bounce: () =>
    move([
      from({
        d: 0.16,
        y: 0.86,
        L: plant(-0.12, 0.24, 16, 20, 0.03),
        R: plant(0.15, -0.2, 50, 34, 0.03),
      }),
      from({ d: 0.16, y: 0.8 }),
    ]),
  jab: () => move(jabAt(0.82, 3)),
  stepJab: () =>
    move(
      [
        jabAt(0.81, 3, { z: 0.14, L: plant(-0.12, 0.42, 16) }),
        locate(from({ d: 0.2 }), { x: 0, z: 0.18, h: 0 }),
      ],
      { dz: 0.18 },
    ),
  bodyJab: () => move(jabAt(0.66, -4, { lean: 17 })),
  cross: () => move(crossAt(0.83, 1)),
  bodyCross: () => move(crossAt(0.65, -3, { lean: 20, chest: -46 })),
  hook: () => move(leadHook(0.82, false)),
  bodyHook: () => move(leadHook(0.72, true)),
  rearHook: () => move(rearHook(0.82, false)),
  rearBodyHook: () => move(rearHook(0.72, true)),
  uppercut: () =>
    move([
      from({
        d: 0.22,
        y: 0.73,
        hip: 44,
        chest: 50,
        lean: 13,
        side: 8,
        r: chest(0.2, -0.2, 0.17, [0.6, -0.6, -0.5]),
      }),
      from({
        d: 0.22,
        y: 0.86,
        z: 0.05,
        hip: -14,
        chest: -26,
        lean: 3,
        R: plant(0.15, -0.2, 12, 46),
        r: joints(-4, -20, -10, 66),
      }),
    ]),
  leadUppercut: () =>
    move([
      from({
        d: 0.22,
        y: 0.73,
        hip: 14,
        chest: 6,
        lean: 13,
        side: -8,
        l: chest(-0.2, -0.2, 0.17, [-0.6, -0.6, -0.5]),
      }),
      from({
        d: 0.22,
        y: 0.86,
        z: 0.04,
        hip: 50,
        chest: 58,
        lean: 3,
        L: plant(-0.12, 0.24, 44, 32),
        l: joints(6, -20, 12, 66),
      }),
    ]),
  overhand: () =>
    move([
      from({ d: 0.22, y: 0.77, hip: 42, chest: 46, side: -8, r: joints(112, 14, 60, 62) }),
      from({
        d: 0.16,
        y: 0.8,
        x: -0.06,
        hip: 6,
        chest: -4,
        side: -14,
        r: joints(62, 34, -4, 26),
        R: plant(0.15, -0.2, 28, 36),
      }),
      crossAt(0.76, 0, { d: 0.14, x: -0.1, side: -18, lean: 17, r: joints(16, 10, -26, -30) }),
    ]),
  slipRight: () =>
    move(from({ d: 0.24, x: 0.06, y: 0.75, hip: 44, chest: 50, side: 21, lean: 14 })),
  slipLeft: () =>
    move(from({ d: 0.24, x: -0.06, y: 0.75, hip: 22, chest: 6, side: -21, lean: 14 })),
  /** Ducks under a hook from the lead hip across to the rear one. */
  rollRight: () =>
    move([
      from({ d: 0.18, x: -0.06, y: 0.74, chest: 8, side: -18, lean: 18 }),
      from({ d: 0.18, x: 0, y: 0.62, chest: 18, side: 0, lean: 27 }),
      from({ d: 0.18, x: 0.06, y: 0.73, chest: 30, side: 18, lean: 17 }),
    ]),
  levelFeint: () =>
    move([
      from({ d: 0.22, y: 0.63, lean: 20, z: 0.05 }),
      from({ d: 0.12, y: 0.64, lean: 20, z: 0.05 }),
    ]),
  parry: () =>
    move(from({ d: 0.18, chest: 28, lean: 3, r: chest(-0.04, 0.12, 0.35, [0.5, -0.9, 0]) })),
  scoop: () =>
    move(from({ d: 0.26, chest: 58, hip: 46, l: chest(0.08, -0.22, 0.36, [-0.8, -0.5, 0]) })),
  shell: () => move({ ...SHELL, d: 0.32 }),
  shoulderRoll: () =>
    move({ ...SHELL, d: 0.24, y: 0.78, x: 0.04, hip: 74, chest: 88, lean: -12, side: 9 }),
  peek: () => move({ ...PEEK, d: 0.3 }),
  peekSlipRight: () => move({ ...PEEK, d: 0.22, x: 0.07, y: 0.71, chest: 26, side: 20 }),
  peekSlipLeft: () => move({ ...PEEK, d: 0.24, x: -0.07, y: 0.71, chest: -6, side: -20 }),
  crouch: () => move({ ...PEEK, d: 0.32, y: 0.62, lean: 24 }),
  stepIn: () =>
    move([...stepBy(0, 0.24, 'L'), locate(from({ d: 0.18 }), { x: 0, z: 0.24, h: 0 })], {
      dz: 0.24,
    }),
  stepOut: () =>
    move([...stepBy(0, -0.24, 'R'), locate(from({ d: 0.18 }), { x: 0, z: -0.24, h: 0 })], {
      dz: -0.24,
    }),
  /** Rear foot back, weight drops on it, ready to spring. */
  stepBack: () => move(from({ d: 0.3, y: 0.78, z: -0.16, lean: 0, R: plant(0.16, -0.4, 52, 14) })),
  stepRight: () =>
    move([...stepBy(0.3, 0, 'R'), locate(from({ d: 0.18 }), { x: 0.3, z: 0, h: 0 })], { dx: 0.3 }),
  stepLeft: () =>
    move([...stepBy(-0.3, 0, 'L'), locate(from({ d: 0.18 }), { x: -0.3, z: 0, h: 0 })], {
      dx: -0.3,
    }),
  kneeRear: () => move([kneeUp(true), from({ d: 0.24 })]),
  kneeLead: () => move([kneeUp(false), from({ d: 0.24 })]),
  teepRear: () => move([...rearFront(8, 'push'), from({ d: 0.22 })]),
  teepLead: () => move([...leadFront(8), from({ d: 0.22 })]),
  snapKick: () => move([...rearFront(14, 'snap'), from({ d: 0.22 })]),
  teepFeint: () => move([{ ...leadFront(8)[0], d: 0.26 }, from({ d: 0.22 })]),
  lowKick: () => move([...rearRound(-34), from({ d: 0.24 })]),
  calfKick: () => move([...rearRound(-52), from({ d: 0.24 })]),
  bodyKick: () => move([...rearRound(14), from({ d: 0.24 })]),
  headKick: () => move([...rearRound(52), from({ d: 0.26 })]),
  insideKick: () => move([...leadRound(-40), from({ d: 0.24 })]),
  /** Hop that swaps the feet, then the new rear leg kicks. */
  switchFeet: () =>
    move(
      [
        from({
          d: 0.12,
          y: 0.85,
          hip: 0,
          chest: 4,
          L: plant(-0.14, 0.02, 0, 26, 0.03),
          R: plant(0.14, 0.02, 0, 26, 0.03),
        }),
        flip(from({ d: 0.12 })),
      ],
      { swap: true },
    ),
  check: () => move([checkLead(), { ...checkLead(), d: 0.1 }]),
  crossCheck: () => move([checkLead(34), { ...checkLead(34), d: 0.1 }]),
  touch: () => move(from({ d: 0.18 })),
  frame: () =>
    move(
      from({
        d: 0.34,
        chest: 26,
        l: joints(-6, -12, 52, 14),
        r: joints(24, -20, -38, 30),
      }),
    ),
  elbow: () =>
    move([
      from({ d: 0.22, hip: 44, chest: 50, r: joints(100, -6, 20, 40) }),
      from({ d: 0.2, z: 0.07, hip: -34, chest: -58, R: PIVOT, r: joints(4, 4, -128, 6) }),
    ]),
  leadElbow: () =>
    move([
      from({ d: 0.22, hip: 14, chest: 0, l: joints(-82, -6, -10, 40) }),
      from({
        d: 0.2,
        z: 0.06,
        hip: 58,
        chest: 78,
        L: plant(-0.12, 0.24, 60, 36),
        l: joints(-4, 4, 128, 6),
      }),
    ]),
  risingElbow: () =>
    move([
      from({ d: 0.26, y: 0.75, z: 0.06, hip: 40, chest: 42, lean: 10, r: joints(40, -50, 20, 70) }),
      from({
        d: 0.22,
        y: 0.88,
        z: 0.08,
        hip: -20,
        chest: -30,
        lean: 0,
        R: PIVOT,
        r: joints(-2, 48, 165, 2),
      }),
    ]),
  dropElbow: () =>
    move([
      from({
        d: 0.3,
        y: 0.89,
        z: 0.04,
        hip: 10,
        chest: 8,
        lean: -4,
        L: plant(-0.12, 0.24, 10, 24),
        R: plant(0.15, -0.2, 30, 40),
        r: joints(6, 62, 176, 50),
      }),
      from({
        d: 0.2,
        y: 0.76,
        z: 0.07,
        hip: -6,
        chest: -14,
        lean: 15,
        R: plant(0.15, -0.2, 24, 34),
        r: joints(-2, -14, -8, 80),
      }),
    ]),
  /** Gazelle leap: both feet leave the floor and land a stride ahead. */
  leap: () =>
    move(
      [
        from({
          d: 0.24,
          y: 0.93,
          z: 0.22,
          hip: 14,
          chest: 2,
          lean: 12,
          L: plant(-0.12, 0.5, 10, 20, 0.12),
          R: plant(0.15, 0.02, 40, 50, 0.1),
          l: joints(-78, -14, 0, 14),
        }),
      ],
      { dz: 0.34 },
    ),
  /** Rear foot walks through to become the lead foot. */
  stepThrough: () =>
    move(
      [
        from({ d: 0.22, y: 0.84, z: 0.24, hip: 0, chest: 0, L: plant(-0.12, 0.24, -10, 4) }),
        locate(flip(from({ d: 0.22 })), { x: 0, z: 0.44, h: 0 }),
      ],
      { dz: 0.44, swap: true },
    ),
  sideShift: () =>
    move(
      [
        {
          ...PEEK,
          d: 0.2,
          x: -0.2,
          y: 0.78,
          side: -10,
          L: plant(-0.42, 0.24, 30, 24, 0.05),
          R: plant(-0.08, -0.16, 50, 30, 0.05),
        },
        { ...locate(PEEK, { x: -0.36, z: 0.04, h: 24 }), d: 0.2, y: 0.68 },
      ],
      { dx: -0.36, dz: 0.04, turn: 24 },
    ),
  plantLead: () =>
    move(
      from({
        d: 0.22,
        x: -0.06,
        z: 0.1,
        y: 0.79,
        L: plant(-0.12, 0.24, 28, 14),
        R: plant(0.15, -0.2, 50, 40),
      }),
    ),
  checkRear: () =>
    move([
      from({
        d: 0.28,
        x: -0.12,
        z: 0.18,
        y: 0.86,
        hip: 14,
        chest: 22,
        lean: 0,
        L: plant(-0.12, 0.24, -4, 8),
        R: leg([34, 24], [24, -80], 'flexed'),
        r: chest(0.15, -0.02, 0.24, [0.4, -0.9, 0.1]),
      }),
    ]),
  /** The checking foot taps the floor beside the standing one. */
  touchBack: () =>
    move(from({ d: 0.18, y: 0.8, x: 0.06, z: -0.12, L: plant(-0.12, -0.04, 20, 30) })),
  leadBodyKick: () => move([...leadRound(8), from({ d: 0.24 })]),
  openStep: () => move(from({ d: 0.24, x: -0.1, z: 0.12, y: 0.81, L: plant(-0.18, 0.26, -30) })),
  /** Sole skims the floor from right to left through the other fighter's standing leg. */
  sweep: () =>
    move([
      from({
        d: 0.26,
        x: -0.1,
        z: 0.16,
        y: 0.82,
        hip: 20,
        chest: 30,
        L: plant(-0.12, 0.24, -20),
        R: plant(0.34, 0.3, 0, 0, 0.05),
        l: chest(0.02, 0.02, 0.36),
      }),
      from({
        d: 0.22,
        x: -0.1,
        z: 0.16,
        y: 0.83,
        hip: -40,
        chest: 44,
        lean: -4,
        L: plant(-0.12, 0.24, -50, 10),
        R: plant(-0.16, 0.62, -60, 0, 0.06),
        l: chest(0.04, 0.1, 0.34),
        r: chest(0.3, 0.02, 0.24),
      }),
      from({ d: 0.3 }),
    ]),
  spinElbow: () =>
    move(
      [
        from({
          d: 0.3,
          x: 0.12,
          z: 0.04,
          y: 0.79,
          hip: 100,
          chest: 118,
          L: plant(0.12, 0.24, 100, 10),
          R: plant(0.15, -0.2, 90, 34),
        }),
        from({
          d: 0.2,
          x: 0.02,
          z: 0.14,
          y: 0.8,
          hip: 178,
          chest: 196,
          L: plant(0.12, 0.24, 170, 30),
          R: plant(-0.14, 0, 170, 30),
          r: joints(300, -14, 140, 14),
          l: chest(-0.1, 0.09, 0.2),
        }),
        from({
          d: 0.2,
          x: 0.02,
          z: 0.32,
          y: 0.82,
          hip: 226,
          chest: 254,
          lean: -4,
          L: plant(0.12, 0.24, 220, 34),
          R: plant(-0.1, 0.44, 230, 20),
          r: joints(-4, 2, 152, 4),
          l: chest(-0.1, 0.09, 0.2),
        }),
        locate(flip(from({ d: 0.4 })), { x: 0.27, z: 0.36, h: 360 }),
      ],
      { dx: 0.27, dz: 0.36, turn: 360, swap: true },
    ),
  spinBackKick: () =>
    move(
      [
        from({
          d: 0.34,
          x: -0.09,
          z: 0.12,
          y: 0.82,
          hip: 116,
          chest: 134,
          lean: 0,
          L: plant(-0.12, 0.24, 104, 24),
          R: plant(0.12, -0.14, 110, 40),
        }),
        from({
          d: 0.28,
          x: -0.1,
          z: 0.18,
          y: 0.85,
          hip: 172,
          chest: 180,
          lean: -22,
          L: plant(-0.12, 0.24, 172, 14),
          R: leg([176, -24], [2, -26], 'flexed'),
        }),
        from({
          d: 0.3,
          x: -0.1,
          z: 0.16,
          y: 0.86,
          hip: 186,
          chest: 196,
          lean: -44,
          L: plant(-0.12, 0.24, 180, 8),
          R: leg([0, 14], [0, 14], 'flexed', [180, -76]),
        }),
        from({
          d: 0.26,
          x: -0.06,
          z: 0.2,
          y: 0.85,
          hip: 250,
          chest: 262,
          lean: -8,
          L: plant(-0.12, 0.24, 236, 20),
          R: leg([320, -26], [340, -70]),
        }),
        locate(flip(from({ d: 0.3 })), { x: 0, z: 0.36, h: 360 }),
      ],
      { dz: 0.36, turn: 360, swap: true },
    ),
  spinHook: () =>
    move(
      [
        from({
          d: 0.3,
          x: -0.09,
          z: 0.14,
          y: 0.83,
          hip: 122,
          chest: 146,
          lean: 0,
          L: plant(-0.12, 0.24, 110, 24),
          R: plant(0.12, -0.14, 116, 44),
        }),
        from({
          d: 0.2,
          x: -0.1,
          z: 0.18,
          y: 0.86,
          hip: 178,
          chest: 200,
          lean: -34,
          L: plant(-0.12, 0.24, 176, 26),
          R: leg([-52, 10], [-50, 8], 'ankle', [-140, 0]),
        }),
        from({
          d: 0.16,
          x: -0.1,
          z: 0.18,
          y: 0.87,
          hip: 226,
          chest: 240,
          lean: -40,
          L: plant(-0.12, 0.24, 222, 28),
          R: leg([0, 22], [4, 20], 'pointed', [-90, 0]),
        }),
        from({
          d: 0.2,
          x: -0.08,
          z: 0.18,
          y: 0.86,
          hip: 274,
          chest: 284,
          lean: -18,
          L: plant(-0.12, 0.24, 270, 20),
          R: leg([26, 6], [92, -14], 'pointed', [-50, 0]),
        }),
        locate(flip(from({ d: 0.34 })), { x: 0, z: 0.36, h: 360 }),
      ],
      { dz: 0.36, turn: 360, swap: true },
    ),
  sideKick: () => {
    const stand = { x: 0.12, z: -0.12, y: 0.86 };
    const chamber = from({
      d: 0.44,
      ...stand,
      hip: 78,
      chest: 74,
      lean: -10,
      R: plant(0.15, -0.2, 96, 8),
      L: leg([44, 22], [-16, -30], 'flexed'),
    });
    return move([
      chamber,
      from({
        d: 0.4,
        ...stand,
        hip: 96,
        chest: 86,
        lean: -34,
        R: plant(0.15, -0.2, 124, 12),
        L: leg([0, 14], [0, 14], 'flexed', [94, 14]),
        l: chest(-0.2, -0.16, 0.2),
      }),
      { ...chamber, d: 0.22 },
      from({ d: 0.2 }),
    ]);
  },
  /** Rear foot glides up behind the lead foot. */
  skipIn: () =>
    move(
      from({ d: 0.24, x: 0.04, z: 0.14, y: 0.84, hip: 66, chest: 62, R: plant(0.15, 0.1, 82, 20) }),
      {
        dz: 0.3,
      },
    ),
  axeKick: () =>
    move([
      from({
        d: 0.3,
        ...OVER_LEAD,
        y: 0.86,
        hip: 8,
        chest: 16,
        lean: 0,
        L: plant(-0.14, 0.24, -16),
        R: leg([34, 24], [30, 18], 'ankle', [20, 60]),
      }),
      from({
        d: 0.22,
        ...OVER_LEAD,
        y: 0.87,
        hip: -12,
        chest: -4,
        lean: -10,
        L: plant(-0.14, 0.24, -24, 18),
        r: chest(0.24, -0.04, 0.12),
        R: leg([4, 64], [4, 56], 'ankle', [180, 30]),
      }),
      from({
        d: 0.18,
        ...OVER_LEAD,
        y: 0.86,
        hip: -16,
        chest: -4,
        lean: -12,
        L: plant(-0.14, 0.24, -24, 4),
        R: leg([0, 12], [0, 6], 'pointed', [0, 80]),
      }),
      from({ d: 0.3 }),
    ]),
  questionKick: () =>
    move([
      from({
        d: 0.3,
        ...OVER_LEAD,
        y: 0.86,
        hip: 8,
        chest: 14,
        lean: -4,
        L: plant(-0.16, 0.24, -20),
        R: leg([4, 30], [0, -62], 'ankle'),
      }),
      from({
        d: 0.2,
        ...OVER_LEAD,
        y: 0.87,
        hip: -62,
        chest: -28,
        lean: -20,
        side: -8,
        L: plant(-0.16, 0.24, -90, 28),
        R: leg([10, 30], [84, 4], 'pointed'),
        r: aim(110, -30, 0.85),
      }),
      from({
        d: 0.18,
        ...OVER_LEAD,
        y: 0.87,
        hip: -84,
        chest: -48,
        lean: -32,
        side: -10,
        L: plant(-0.16, 0.24, -116, 28),
        R: leg([-8, 38], [4, 40], 'pointed', [-90, 0]),
        r: aim(120, -38, 0.9),
      }),
      from({ d: 0.36 }),
    ]),
  brazilianKick: () =>
    move([
      from({
        d: 0.3,
        ...OVER_LEAD,
        y: 0.87,
        hip: 6,
        chest: 12,
        lean: -8,
        L: plant(-0.16, 0.24, -20, 10),
        R: leg([2, 48], [0, -52], 'ankle'),
      }),
      from({
        d: 0.22,
        ...OVER_LEAD,
        y: 0.87,
        hip: -78,
        chest: -40,
        lean: -30,
        side: -10,
        L: plant(-0.16, 0.24, -108, 28),
        R: leg([0, 46], [46, 40], 'pointed'),
        r: aim(110, -30, 0.85),
      }),
      from({
        d: 0.17,
        ...OVER_LEAD,
        y: 0.87,
        hip: -92,
        chest: -52,
        lean: -34,
        side: -10,
        L: plant(-0.16, 0.24, -122, 28),
        R: leg([-10, 44], [-16, -4], 'pointed', [-60, 60]),
        r: aim(120, -38, 0.9),
      }),
      from({ d: 0.36 }),
    ]),
  /** Half-moon: a straight leg swings from outside to inside across the front. */
  halfMoon: () =>
    move([
      from({
        d: 0.34,
        ...OVER_LEAD,
        y: 0.86,
        hip: 24,
        chest: 14,
        lean: -4,
        L: plant(-0.14, 0.24, -10),
        R: leg([58, 2], [58, -2], 'ankle', [30, 70]),
      }),
      from({
        d: 0.2,
        ...OVER_LEAD,
        y: 0.87,
        hip: -4,
        chest: 0,
        lean: -12,
        L: plant(-0.14, 0.24, -20, 12),
        R: leg([14, 36], [12, 34], 'ankle', [-10, 60]),
      }),
      from({
        d: 0.2,
        ...OVER_LEAD,
        y: 0.86,
        hip: -30,
        chest: -8,
        lean: -8,
        L: plant(-0.14, 0.24, -34, 8),
        R: leg([-30, 8], [-32, 4], 'ankle', [-40, 70]),
      }),
      from({ d: 0.36 }),
    ]),
  skipKnees: () => {
    const pull: Patch = {
      z: 0,
      look: [0, -6],
      r: chest(0.06, -0.05, 0.31, [0.7, -0.7, 0]),
      l: chest(-0.06, -0.05, 0.31, [-0.7, -0.7, 0]),
    };
    const leftUp: Patch = {
      ...pull,
      d: 0.24,
      x: 0.09,
      y: 0.89,
      hip: 10,
      chest: 4,
      lean: -8,
      side: 0,
      R: plant(0.12, 0, 14, 34, 0.02),
      L: leg([4, 24], [2, -84], 'pointed'),
    };
    const square: Patch = {
      ...pull,
      d: 0.18,
      x: 0,
      y: 0.83,
      hip: 0,
      chest: 0,
      lean: 6,
      side: 0,
      R: plant(0.13, 0, 12, 22),
      L: plant(-0.13, 0, -12, 22),
      r: chest(0.06, 0.12, 0.38, [0.7, -0.7, 0]),
      l: chest(-0.06, 0.12, 0.38, [-0.7, -0.7, 0]),
    };
    return move([square, leftUp, square, flip(leftUp)]);
  },
  flyingKnee: () =>
    move(
      [
        from({
          d: 0.3,
          x: 0.05,
          z: 0.02,
          y: 0.94,
          hip: 24,
          chest: 20,
          lean: 2,
          R: plant(0.15, -0.2, 30, 48),
          L: leg([-2, 14], [0, -84], 'ankle'),
        }),
        from({
          d: 0.18,
          x: 0,
          z: 0.2,
          y: 1.12,
          hip: 4,
          chest: 4,
          lean: 2,
          R: leg([8, -48], [176, -46], 'pointed'),
          L: leg([-4, -20], [180, -84], 'ankle'),
        }),
        from({
          d: 0.18,
          x: -0.02,
          z: 0.36,
          y: 1.14,
          hip: -20,
          chest: -10,
          lean: -12,
          R: leg([-3, 24], [-3, -84], 'pointed'),
          L: leg([176, -76], [180, -66], 'pointed'),
          r: chest(0.08, -0.06, 0.3),
          l: chest(-0.08, -0.06, 0.3),
        }),
        locate(from({ d: 0.26, y: 0.76, lean: 12 }), { x: 0, z: 0.4, h: 0 }),
      ],
      { dz: 0.4 },
    ),
} satisfies Record<string, () => Move>;
export type FightMove = keyof typeof MOVES;

/** Turns the whole stance by `deg` round the ball of one planted foot, optionally while hooking. */
function pivot(deg: number, on: 'lead' | 'rear', hooking: boolean): Move {
  const foot = (on === 'lead' ? LEAD_FOOT : REAR_FOOT).plant!;
  const turned = (h: number): Spot => {
    const back = locate({ x: -foot.x, z: -foot.z }, { x: foot.x, z: foot.z, h });
    return { x: back.x!, z: back.z!, h };
  };
  const spin = (h: number) => plant(foot.x, foot.z, foot.yaw + h, 20);
  const end = turned(deg);
  const [load, hit] = leadHook(0.82, false);
  const mid = locate(hooking ? hit : GUARD, turned(deg / 2));
  mid[on === 'lead' ? 'L' : 'R'] = spin(deg / 2);
  const keys = [
    { ...mid, d: 0.24 },
    { ...locate(GUARD, end), d: 0.24 },
  ];
  return {
    keys: hooking ? [load, ...keys] : keys,
    after: { dx: end.x, dz: end.z, turn: deg },
  };
}

/** One phase label for the whole move, or one for each of its keys in turn. */
export type Beat = readonly [
  phase: Phase | readonly Phase[],
  move: FightMove | { pivot: number; on?: 'rear'; hook?: true },
];
export type FightStart = 'guard' | 'shell' | 'peek';

/** Plays the moves in order from wherever the previous one left the fighter, then walks back. */
export function fight(
  beats: readonly Beat[],
  { start = 'guard', mirror, props }: { start?: FightStart; mirror?: boolean; props?: Prop[] } = {},
): Script {
  const first = { guard: GUARD, shell: SHELL, peek: PEEK }[start];
  let spot: Spot = { x: 0, z: 0, h: 0 };
  let swapped = false;
  const keys: Patch[] = [{ ...locate(first, spot), p: 3, d: 0.36 }];
  for (const [p, name] of beats) {
    const { keys: made, after } =
      typeof name === 'object' ? pivot(name.pivot, name.on ?? 'lead', !!name.hook) : MOVES[name]();
    made.forEach((key, i) => {
      const phase = typeof p === 'number' ? p : p[Math.min(i, p.length - 1)];
      keys.push({ ...locate(swapped ? flip(key) : key, spot), p: phase });
    });
    if (!after) continue;
    const s = swapped ? -1 : 1;
    const next = locate({ x: s * (after.dx ?? 0), z: after.dz ?? 0 }, spot);
    spot = { x: next.x!, z: next.z!, h: spot.h + s * (after.turn ?? 0) };
    if (after.swap) swapped = !swapped;
  }
  // Travel is centred on the stage, and a last guard sends the fighter home.
  if (swapped) keys.push({ ...locate({ ...MOVES.switchFeet().keys[0] }, spot), p: 3, d: 0.2 });
  else if (Math.hypot(spot.x, spot.z, spot.h % 360) > 0.01) {
    keys.push({ ...locate(GUARD, spot), p: 3, d: 0.24 });
    keys[0].d = 0.5;
  } else if (start !== 'guard') keys.push({ ...GUARD, p: 3, d: 0.24 });
  const shift = { x: -spot.x / 2, z: -spot.z / 2, h: 0 };
  return {
    keys: seq(...(keys.map((k) => locate(k, shift)) as [Patch, ...Patch[]])),
    mirror,
    props,
  };
}
