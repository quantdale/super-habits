import {
  Drill,
  EMPTY_READY,
  ready,
  still,
  type Carry,
} from '@/reboot/workout/studio3d/animations/racket/court';
import { ballAt } from '@/reboot/workout/studio3d/animations/racket/fieldSports';
import {
  cones,
  courtLines,
  dumbbells,
  handBand,
  medicineBall,
} from '@/reboot/workout/studio3d/animations/racket/props';
import {
  aim,
  chest,
  flip,
  leg,
  plant,
  seq,
  type Patch,
  type Phase,
  type Prop,
  type Script,
} from '@/reboot/workout/studio3d/animations/racket/scriptKit';
import { oneLegStick } from '@/reboot/workout/studio3d/animations/racket/tennis';

/** Cuts, turnarounds, bounds, stops and snap-downs shared by the court and field sports. */

const BALL_READY: Carry = ballAt(0, -0.14, 0.34);
const drill = (carry: Carry = EMPTY_READY) => new Drill(carry);

// ---------------------------------------------------------------------------
// Cuts
// ---------------------------------------------------------------------------

/** Outside right foot planted wide with the trunk leaning into the exit on the left. */
const cutPlant = (p: Phase, carry: Carry, more: Patch = {}): Patch =>
  ready(carry, {
    p,
    d: 0.22,
    x: 0.06,
    z: 0.08,
    y: 0.62,
    hip: -16,
    chest: -14,
    lean: 24,
    side: -14,
    look: [-20, 0],
    R: plant(0.46, 0.2, -18),
    L: plant(-0.06, -0.02, -8, 22),
    ...more,
  });
/** Shorter second-last step that lowers the hips. */
const check = (p: Phase, carry: Carry, more: Patch = {}): Patch =>
  ready(carry, {
    p,
    d: 0.22,
    y: 0.67,
    z: -0.06,
    lean: 14,
    L: plant(-0.12, 0.14, -4),
    R: plant(0.14, -0.26, 6, 40),
    ...more,
  });

const diagonalCut = (carry: Carry, by = 1) =>
  drill(carry)
    .to({ x: 0.1, z: -0.6 })
    .ready({ p: 3, d: 0.26 })
    .run(0.1, 0, { p: 0, n: 3, d: 0.2 * by })
    .play(check(1, carry, { d: 0.2 * by }), cutPlant(2, carry, { d: 0.22 * by }))
    .play(cutPlant(2, carry, { d: 0.14 * by, y: 0.6 }))
    .run(-0.45, 0.6, { p: 3, n: 3, d: 0.19 * by, lead: 'L' });

const TUCK: Carry = { r: chest(0.2, -0.2, 0.14), l: aim(-24, -30, 0.7) };
const HIGH_CATCH: Carry = { r: aim(-4, 44, 0.9), l: aim(4, 44, 0.9) };
const STICK_R: Carry = {
  r: chest(0.2, 0.04, 0.22),
  l: chest(0.04, -0.28, 0.26),
};
const STICK_L: Carry = {
  l: chest(-0.2, 0.04, 0.22),
  r: chest(-0.04, -0.28, 0.26),
};

const cuts = {
  soccerInside: () =>
    drill()
      .to({ z: -0.5 })
      .ready({ p: 3, d: 0.24 })
      .run(0, 0, { p: 0, n: 3, d: 0.2 })
      .play(
        ready(EMPTY_READY, {
          p: 1,
          d: 0.22,
          y: 0.67,
          x: -0.06,
          z: 0.12,
          lean: 18,
          look: [0, -26],
          L: plant(-0.14, 0.2, -10),
          R: leg([160, -58], [178, -22], 'ankle'),
          l: aim(-60, -8, 0.9),
          r: aim(140, -40, 0.9),
        }),
        ready(EMPTY_READY, {
          p: 2,
          d: 0.2,
          y: 0.67,
          x: -0.08,
          z: 0.12,
          hip: -26,
          chest: -16,
          lean: 18,
          look: [-20, -28],
          L: plant(-0.2, 0.18, -22, 8),
          R: plant(0.16, 0.42, -56, 0, 0.05),
          l: aim(-90, -10, 0.9),
          r: aim(30, -30, 0.86),
        }),
      )
      .to({ x: -0.05, z: 0.1 })
      .run(-0.7, 0.15, { p: 3, n: 3, d: 0.18, lead: 'L', width: 0.15 })
      .done([cones([0.15, 0.62])], { quickest: 0.066 }),
  soccerOutside: () =>
    drill()
      .to({ z: -0.4 })
      .ready({ p: 3, d: 0.3 })
      .play(
        ready(EMPTY_READY, {
          p: 0,
          d: 0.32,
          x: -0.12,
          z: 0.08,
          y: 0.67,
          chest: -16,
          lean: 22,
          side: -14,
          look: [-20, -14],
          L: plant(-0.34, 0.18, -10),
          R: plant(0.16, -0.06, 4, 28),
          l: aim(-60, -30, 0.8),
          r: aim(70, -10, 0.86),
        }),
        ready(EMPTY_READY, {
          p: 1,
          d: 0.18,
          x: 0.02,
          z: 0.12,
          y: 0.7,
          hip: 10,
          side: 6,
          look: [20, -20],
          L: plant(-0.34, 0.18, 6, 26),
          R: leg([30, -40], [40, -84], 'ankle'),
        }),
        ready(EMPTY_READY, {
          p: 2,
          d: 0.2,
          x: 0.18,
          z: 0.18,
          y: 0.72,
          hip: 24,
          chest: 8,
          look: [30, -20],
          L: plant(-0.34, 0.18, 14, 44),
          R: plant(0.42, 0.34, 40),
        }),
      )
      .to({ x: 0.2, z: -0.2 })
      .run(0.5, 0.45, { p: 3, n: 3, d: 0.18, lead: 'L' })
      .done([cones([-0.05, 0.3])]),
  zeroStep: () =>
    drill()
      .to({ x: -0.3, z: -0.3 })
      .ready({ p: 3, d: 0.36, y: 0.7 })
      .play(
        ready(HIGH_CATCH, {
          p: 0,
          d: 0.26,
          x: 0.22,
          z: 0.12,
          y: 1.02,
          lean: 4,
          look: [0, 26],
          R: plant(0.4, 0.12, 8, 40, 0.2),
          L: plant(0.02, 0.1, -8, 46, 0.18),
        }),
      )
      .to({ x: 0.15, z: -0.05 })
      .play(
        ready(BALL_READY, {
          p: 1,
          d: 0.24,
          y: 0.6,
          R: plant(0.38, 0, 14),
          L: plant(-0.38, 0, -14),
        }),
        ready(BALL_READY, {
          p: 1,
          d: 0.3,
          y: 0.61,
          R: plant(0.38, 0, 14),
          L: plant(-0.38, 0, -14),
        }),
        ready(BALL_READY, {
          p: 2,
          d: 0.24,
          x: -0.18,
          z: 0.06,
          y: 0.68,
          hip: -30,
          chest: -6,
          side: -8,
          R: plant(0.38, 0, -20, 36),
          L: plant(-0.44, 0.16, -34),
        }),
      )
      .to({ x: -0.1, z: 0 })
      .run(-0.2, 0.5, { p: 3, n: 3, d: 0.19, lead: 'R', more: BALL_READY })
      .done(),
  jumpCut: () =>
    drill(TUCK)
      .to({ x: -0.3, z: -0.5 })
      .ready({ p: 3, d: 0.3 })
      .run(-0.3, -0.05, { p: 0, n: 2, d: 0.22 })
      .play(
        ready(TUCK, {
          p: 0,
          d: 0.2,
          y: 0.6,
          side: 8,
          R: plant(0.2, 0.06, 6),
          L: plant(-0.26, 0.1, -6),
        }),
        ready(TUCK, {
          p: 1,
          d: 0.22,
          x: 0.36,
          y: 0.9,
          lean: 14,
          R: plant(0.6, 0.06, 4, 36, 0.13),
          L: plant(0.12, 0.08, -4, 40, 0.12),
        }),
      )
      .to({ x: 0.35, z: 0 })
      .play(
        ready(TUCK, { p: 2, d: 0.2, y: 0.6, R: plant(0.26, 0.06, 8), L: plant(-0.24, 0.02, -8) }),
        ready(TUCK, { p: 2, d: 0.14, y: 0.62, R: plant(0.26, 0.06, 8), L: plant(-0.24, 0.02, -8) }),
      )
      .run(0.35, 0.6, { p: 3, n: 3, d: 0.18 })
      .done(),
  rugbySidestep: () =>
    drill(BALL_READY)
      .to({ x: 0, z: -0.6 })
      .ready({ p: 3, d: 0.3 })
      .run(-0.35, -0.1, { p: 0, n: 3, d: 0.2 })
      .play({ ...flip(cutPlant(1, BALL_READY)), ...ballAt(-0.06, -0.14, 0.34), z: 0.02 })
      .play(
        ready(BALL_READY, {
          p: 2,
          d: 0.24,
          x: 0.32,
          z: 0.12,
          y: 0.88,
          lean: 14,
          R: leg([50, -50], [70, -76], 'ankle'),
          L: leg([-150, -62], [-160, -34], 'pointed'),
        }),
      )
      .to({ x: 0.3, z: 0 })
      .play(
        ready(BALL_READY, {
          p: 2,
          d: 0.2,
          x: 0.02,
          y: 0.68,
          side: -4,
          R: plant(0.12, 0.08, 4),
          L: leg([-170, -60], [180, -26], 'ankle'),
        }),
      )
      .run(0.35, 0.55, { p: 3, n: 3, d: 0.18, lead: 'L' })
      .done(),
  splitDodge: () =>
    drill(STICK_R)
      .to({ x: 0.15, z: -0.55 })
      .ready({ p: 3, d: 0.3 })
      .run(0.15, -0.05, { p: 0, n: 3, d: 0.2 })
      .play(cutPlant(1, STICK_R), cutPlant(1, STICK_R, { d: 0.12, y: 0.6 }))
      .play(
        ready(EMPTY_READY, {
          p: 2,
          d: 0.24,
          x: -0.3,
          z: 0.22,
          y: 0.76,
          hip: -36,
          chest: -6,
          lean: 20,
          r: chest(0.04, -0.12, 0.3),
          l: chest(-0.08, -0.08, 0.28),
          R: leg([112, -46], [122, -40], 'pointed'),
          L: plant(-0.42, 0.36, -30),
        }),
      )
      .to({ x: -0.25, z: 0.1 })
      .run(-0.5, 0.6, { p: 3, n: 3, d: 0.19, lead: 'R', more: STICK_L })
      .done(),
  diagonalCutFast: () => diagonalCut(EMPTY_READY).done([cones([0.75, 0.25], [-0.4, 0.95])]),
  diagonalCutHold: () =>
    still([], cutPlant(0, { r: aim(30, -20, 0.8), l: aim(-40, -30, 0.8) }, { y: 0.58 })),
  diagonalCutBall: () => diagonalCut(BALL_READY, 1.15).done([medicineBall]),
  hockeyStop: () =>
    drill()
      .to({ x: -0.5 })
      .ready({ p: 3, d: 0.24 })
      .run(0.25, 0, { p: 0, n: 3, d: 0.19, lead: 'R' })
      .play(hockeyBrake(0.2), hockeyBrake(0.24))
      .crossover(-0.45, 0, { p: 2, d: 0.2 })
      .shuffle(-0.75, 0, { p: 3, n: 1, d: 0.18 })
      .done([cones([0.92, 0.1], [-1.25, 0.1])]),
  proShuttle: () =>
    drill()
      .ready({ p: 3, d: 0.2 })
      .crossover(0.45, 0, { p: 0, d: 0.2 })
      .play(lowPlant(1, 0.2), lowPlant(1, 0.14))
      .crossover(-0.05, 0, { p: 2, d: 0.2 })
      .shuffle(-0.45, 0, { p: 2, n: 2, d: 0.17 })
      .play({ ...flip(lowPlant(3, 0.2)) }, { ...flip(lowPlant(3, 0.14)) })
      .done([cones([1.05, 0.25], [0, 0.45], [-1.05, 0.25])]),
};
/** Both blades turned across the line of travel, body leaning back the way it came. */
function hockeyBrake(d: number): Patch {
  return ready(EMPTY_READY, {
    p: 1,
    d,
    x: 0.02,
    y: 0.58,
    hip: 14,
    chest: -8,
    lean: 24,
    side: -16,
    look: [-20, 0],
    R: plant(0.42, 0.06, 6),
    L: plant(0.02, 0, 10),
    r: aim(40, -16, 0.8),
    l: aim(-60, -20, 0.86),
  });
}
/** Outside shin angled in, inside hand low by the line. */
function lowPlant(p: Phase, d: number): Patch {
  return ready(EMPTY_READY, {
    p,
    d,
    x: 0.08,
    y: 0.54,
    lean: 36,
    side: -10,
    look: [-20, 0],
    R: plant(0.5, 0.02, -4),
    L: plant(-0.1, 0, -14, 14),
    r: aim(24, -58, 0.92),
    l: aim(-120, -40, 0.86),
  });
}

// ---------------------------------------------------------------------------
// Turnarounds
// ---------------------------------------------------------------------------

type TurnOptions = {
  carry?: Carry;
  from?: number;
  steps?: number;
  y?: number;
  by?: number;
  stop?: number;
};
/** Side-on brake at the line: right foot across the way in, trunk leaning back out. */
const lineBrake = (p: Phase, carry: Carry, more: Patch = {}): Patch =>
  ready(carry, {
    p,
    x: 0.04,
    y: 0.56,
    side: -16,
    lean: 24,
    look: [-24, 0],
    R: plant(0.44, 0.1, -4),
    L: plant(-0.12, -0.08, -14, 12),
    ...more,
  });
/** Sprint in, lower on the left foot, turn off the right one and sprint out. */
const turnaround = (p: readonly [Phase, Phase, Phase, Phase], o: TurnOptions = {}): Drill => {
  const { carry = EMPTY_READY, from = -0.65, steps = 3, by = 1, y = 0.56, stop = 0.16 } = o;
  return drill(carry)
    .to({ z: from })
    .ready({ p: p[3], d: 0.3 })
    .run(0, 0, { p: p[0], n: steps, d: 0.19 * by })
    .play(
      check(p[1], carry, {
        d: 0.22 * by,
        y: 0.64,
        lean: 6,
        L: plant(-0.08, 0.22, -32),
        R: plant(0.18, -0.26, 0, 42),
      }),
    )
    .to({ z: 0.3, h: -90 })
    .play(
      lineBrake(p[2], carry, { d: 0.24 * by, y }),
      lineBrake(p[2], carry, { d: stop, y: y - 0.02 }),
    )
    .run(0, from, { p: p[3], n: steps, d: 0.19 * by, face: -180, lead: 'R', width: 0.14 })
    .to({ h: -90 })
    .ready({ p: p[3], d: 0.26 });
};
const LINE = courtLines({ z: 0.8 });
const turns = {
  bronco: () =>
    turnaround([0, 1, 2, 3], { by: 1.05, y: 0.55 }).done([
      cones([0.5, 0.8], [-0.5, 0.8], [0, -1.05]),
    ]),
  alleyTurn: () =>
    turnaround([0, 1, 2, 3], { stop: 0.24 }).done([LINE, cones([0.55, 0.8], [0.55, -0.75])]),
  turnBrake: () =>
    turnaround([0, 1, 2, 3], { from: -0.8, steps: 4, by: 0.95 }).done([
      cones([0.5, 0.8], [-0.5, 0.8]),
    ]),
  shortTurn: () =>
    turnaround([0, 1, 2, 3], { from: -0.35, steps: 2, by: 1.2, y: 0.8 }).done([LINE]),
  turnHold: () => still([courtLines({ x: 0.46, yaw: 90 })], lineBrake(0, EMPTY_READY, { y: 0.53 })),
  ballTurn: () =>
    turnaround([0, 1, 2, 3], { carry: BALL_READY, by: 1.18, stop: 0.26 }).done([medicineBall]),
};

// ---------------------------------------------------------------------------
// Bounds that stick on one leg
// ---------------------------------------------------------------------------

const SWING: Carry = { l: chest(0.02, -0.2, 0.36), r: aim(150, -42, 0.9) };
/** Standing on the right leg at `x`, trunk tipped back inward, left foot tucked behind. */
const catchOn = (x: number, p: Phase, d: number, more: Patch = {}): Patch => ({
  p,
  d,
  x: x - 0.07,
  y: 0.64,
  z: -0.1,
  hip: 0,
  chest: 0,
  lean: 28,
  side: -9,
  look: [0, -4],
  R: plant(x, 0.02, 6),
  L: leg([-172, -60], [176, -22], 'ankle'),
  ...SWING,
  ...more,
});
const other = (k: Patch): Patch => flip(k);
/** In the air on the way to the right. */
const fly = (x: number, p: Phase, d: number, high: number, more: Patch = {}): Patch => ({
  p,
  d,
  x,
  y: high,
  z: -0.06,
  hip: 0,
  chest: 0,
  lean: 14,
  side: 0,
  look: [0, 0],
  R: leg([64, -48], [76, -78], 'ankle'),
  L: leg([-128, -62], [-120, -50], 'pointed'),
  r: aim(70, -10, 0.86),
  l: aim(-70, -10, 0.86),
  ...more,
});

type BoundOptions = {
  span?: number;
  high?: number;
  hold?: number;
  back?: number;
  carry?: Carry;
  deep?: number;
  p?: readonly [Phase, Phase, Phase, Phase];
};
/** Load on the left, fly right, stick on the right, then a softer bound home. */
const boundRight = (props: Prop[], o: BoundOptions = {}): Script => {
  const { span = 0.8, high = 0.96, hold = 1.6, back = 0.4, carry, deep = 0.62 } = o;
  const p = o.p ?? [0, 1, 2, 3];
  const w = span / 2;
  const held = carry ?? {};
  return {
    props,
    keys: seq(
      { ...other(catchOn(w, p[3], 0.3)), ...held },
      { ...other(catchOn(w, p[0], 0.4)), y: deep - 0.03, lean: 32, ...held },
      { ...fly(0, p[1], 0.26, high), ...held },
      { ...catchOn(w, p[2], 0.24, { y: deep }), ...held },
      { ...catchOn(w, p[2], hold / 2, { y: deep - 0.01 }), ...held },
      { ...catchOn(w, p[2], hold / 2, { y: deep }), ...held },
      { ...other(fly(0, p[3], 0.3, high - 0.06)), p: p[3], ...held },
      { ...other(catchOn(w, p[3], 0.28)), ...held },
      { ...other(catchOn(w, p[3], back)), ...held },
    ),
  };
};
const GATE = (w: number): Prop => cones([w, 0.36], [-w, 0.36]);
const BAND_HANDS: Carry = { r: chest(0.24, -0.12, 0.38), l: chest(-0.24, -0.12, 0.38) };

const LAYUP_R: Carry = { r: aim(0, 70, 0.96), l: aim(-30, 10, 0.7) };
const SWEEP: Carry = ballAt(0.06, 0.36, 0.24);
const bounds = {
  euroStep: () =>
    drill(BALL_READY)
      .to({ z: -0.6 })
      .ready({ p: 3, d: 0.3 })
      .run(0, -0.15, { p: 0, n: 2, d: 0.24 })
      .play(
        ready(ballAt(-0.12, -0.12, 0.32), {
          p: 1,
          d: 0.26,
          x: -0.22,
          z: 0.12,
          y: 0.66,
          side: -8,
          L: plant(-0.36, 0.2, -16),
          R: plant(0.12, -0.12, 0, 44),
        }),
        ready(SWEEP, {
          p: 2,
          d: 0.24,
          x: 0.06,
          z: 0.26,
          y: 0.9,
          lean: 8,
          R: leg([50, -40], [40, -80], 'ankle'),
          L: leg([-160, -66], [-166, -44], 'pointed'),
        }),
        ready(ballAt(0.12, -0.02, 0.32), {
          p: 2,
          d: 0.22,
          x: 0.3,
          z: 0.36,
          y: 0.68,
          side: 0,
          R: plant(0.36, 0.42, 0),
          L: leg([-176, -58], [178, -30], 'ankle'),
        }),
        ready(LAYUP_R, {
          p: 3,
          d: 0.26,
          x: 0.28,
          z: 0.44,
          y: 1.02,
          lean: 0,
          look: [0, 40],
          R: plant(0.36, 0.44, 0, 58, 0.14),
          L: leg([-6, -8], [180, -84], 'ankle'),
        }),
        ready(EMPTY_READY, {
          p: 3,
          d: 0.26,
          x: 0.28,
          z: 0.44,
          y: 0.72,
          R: plant(0.44, 0.46, 8),
          L: plant(0.12, 0.46, -8),
        }),
      )
      .to({ x: 0.28, z: 0.45 })
      .done(),
  euroBound: () => ({
    keys: seq(
      { ...other(catchOn(0.42, 3, 0.4)), ...ballAt(0, -0.14, 0.34) },
      {
        ...other(catchOn(0.42, 0, 0.36, { side: 12, y: 0.62, chest: 14 })),
        ...ballAt(-0.12, -0.16, 0.32),
      },
      { ...fly(0, 1, 0.28, 1.0), ...SWEEP },
      { ...catchOn(0.42, 2, 0.26, { y: 0.62 }), ...ballAt(0.12, -0.08, 0.32) },
      { ...catchOn(0.42, 2, 0.7, { y: 0.61 }), ...ballAt(0.12, -0.08, 0.32) },
      { ...other(fly(0, 3, 0.28, 0.94)), p: 3, ...ballAt(0, -0.02, 0.34) },
      { ...other(catchOn(0.42, 3, 0.26)), ...ballAt(0, -0.14, 0.34) },
    ),
  }),
  veerStep: () =>
    drill(BALL_READY)
      .to({ x: 0.25, z: -0.5 })
      .ready({ p: 3, d: 0.3 })
      .run(0.25, -0.05, { p: 0, n: 2, d: 0.22 })
      .play(
        ready(ballAt(0.12, -0.12, 0.3), {
          p: 0,
          d: 0.2,
          y: 0.64,
          R: plant(0.18, 0.16, -10),
          L: plant(-0.12, -0.1, -6, 36),
        }),
        ready(ballAt(0.12, -0.08, 0.3), {
          p: 1,
          d: 0.24,
          x: -0.28,
          z: 0.18,
          y: 0.87,
          side: -10,
          lean: 10,
          L: leg([-50, -44], [-60, -80], 'ankle'),
          R: leg([140, -62], [150, -44], 'pointed'),
        }),
        ready(ballAt(0.14, -0.1, 0.3), {
          p: 2,
          d: 0.22,
          x: -0.46,
          z: 0.24,
          y: 0.65,
          side: 2,
          L: plant(-0.52, 0.32, -4),
          R: leg([172, -58], [-178, -28], 'ankle'),
        }),
        ready(ballAt(0.14, -0.1, 0.3), {
          p: 2,
          d: 0.36,
          x: -0.46,
          z: 0.24,
          y: 0.64,
          side: 2,
          L: plant(-0.52, 0.32, -4),
          R: leg([172, -58], [-178, -28], 'ankle'),
        }),
        ready(EMPTY_READY, {
          p: 3,
          d: 0.28,
          x: -0.46,
          z: 0.28,
          y: 0.93,
          lean: 0,
          chest: -26,
          look: [20, 36],
          L: plant(-0.52, 0.32, -4, 44),
          R: leg([10, -8], [180, -84], 'ankle'),
          r: aim(20, 68, 0.96),
          l: aim(-60, 4, 0.66),
        }),
        ready(EMPTY_READY, {
          p: 3,
          d: 0.3,
          x: -0.4,
          z: 0.26,
          L: plant(-0.52, 0.32, -8),
          R: plant(-0.16, 0.32, 8),
        }),
      )
      .to({ x: -0.35, z: 0.3 })
      .done(),
  sidewallBounds: () => {
    const side = (p: readonly [Phase, Phase, Phase]): Patch[] => [
      fly(0, p[0], 0.28, 0.98),
      catchOn(0.45, p[1], 0.24, { y: 0.61 }),
      catchOn(0.45, p[1], 0.44, { y: 0.6 }),
      catchOn(0.45, p[2], 0.2, { y: 0.57, lean: 34 }),
    ];
    const right = side([1, 2, 3]);
    return {
      props: [courtLines({ x: 0.72, yaw: 90 }, { x: -0.72, yaw: 90 })],
      keys: seq(
        { ...other(catchOn(0.45, 0, 0.3, { y: 0.57, lean: 34 })), p: 0 },
        ...right,
        ...right.map((k) => ({ ...other(k), p: k.p })),
      ),
    };
  },
  keeperBound: () => {
    const cup = (x: number, y: number, z: number): Carry => ({
      r: chest(x + 0.05, y, z),
      l: chest(x - 0.05, y, z),
    });
    return {
      keys: seq(
        { ...ready(EMPTY_READY, { p: 3, x: -0.4, d: 0.36, y: 0.6, lean: 34 }), ...split(-0.4) },
        {
          ...ready(EMPTY_READY, { p: 0, x: -0.4, d: 0.22, y: 0.8, lean: 18 }),
          ...split(-0.4, 32, 0.05),
        },
        { ...ready(EMPTY_READY, { p: 0, x: -0.4, d: 0.2, y: 0.6, lean: 32 }), ...split(-0.4, 10) },
        {
          ...ready(EMPTY_READY, { p: 1, x: -0.28, d: 0.2, y: 0.64, side: 12, lean: 26 }),
          L: plant(-0.66, 0, 4, 20),
          R: leg([60, -36], [70, -80], 'ankle'),
        },
        { ...fly(0.08, 2, 0.26, 0.96), ...cup(0.24, -0.16, 0.36), side: 14 },
        { ...catchOn(0.46, 3, 0.26, { y: 0.6, side: 4 }), ...cup(0.16, -0.22, 0.34) },
        { ...catchOn(0.46, 3, 0.8, { y: 0.61, side: -4 }), ...cup(0.06, -0.2, 0.3) },
        { ...other(fly(-0.02, 3, 0.28, 0.88)), p: 3, ...cup(0, -0.18, 0.3) },
        { ...ready(EMPTY_READY, { p: 3, x: -0.4, d: 0.3, y: 0.62, lean: 30 }), ...split(-0.4) },
      ),
    };
  },
  coneBound: () => ({
    ...boundRight([GATE(0.62)], { span: 0.62, high: 0.94, hold: 2 }),
    swing: 0.022,
  }),
  boundStick: () => ({ ...boundRight([], { hold: 3 }), swing: 0.022 }),
  wideBound: () =>
    boundRight([GATE(0.86)], { span: 1.06, high: 1.02, hold: 0.7, deep: 0.57, back: 0.24 }),
  landingHold: () => still([], catchOn(0, 0, 1, { x: -0.07, y: 0.6, side: -14 })),
  ballBound: () =>
    boundRight([medicineBall], { span: 0.7, high: 0.92, hold: 3, carry: BALL_READY }),
  bandBound: () => boundRight([handBand], { span: 0.76, high: 0.94, hold: 3, carry: BAND_HANDS }),
  netballStop: () =>
    drill()
      .to({ z: -0.7 })
      .ready({ p: 3, d: 0.3 })
      .run(0, -0.1, { p: 0, n: 3, d: 0.19 })
      .play(
        ready(HIGH_CATCH, {
          p: 1,
          d: 0.22,
          z: 0.14,
          y: 0.9,
          lean: 0,
          R: plant(0.22, 0.24, 6, 20, 0.09),
          L: plant(-0.22, 0.24, -6, 20, 0.09),
        }),
      )
      .to({ z: 0.15 })
      .play(
        ready(BALL_READY, {
          p: 2,
          d: 0.2,
          z: -0.1,
          y: 0.6,
          lean: 16,
          R: plant(0.3, 0.08, 10),
          L: plant(-0.3, 0.08, -10),
        }),
        ready(BALL_READY, {
          p: 2,
          d: 0.8,
          z: -0.1,
          y: 0.62,
          lean: 16,
          R: plant(0.3, 0.08, 10),
          L: plant(-0.3, 0.08, -10),
        }),
        ready(BALL_READY, {
          p: 3,
          d: 0.4,
          x: 0.14,
          y: 0.72,
          hip: 30,
          chest: 10,
          R: plant(0.3, 0.08, 42, 16),
          L: plant(-0.04, 0.38, 28),
        }),
      )
      .done([cones([0.65, 0.35], [-0.65, 0.35])]),
};
function split(x: number, heel = 0, up = 0): Patch {
  return { R: plant(x + 0.27, 0, 10, heel, up), L: plant(x - 0.27, 0, -10, heel, up) };
}

// ---------------------------------------------------------------------------
// Snap-downs
// ---------------------------------------------------------------------------

const OVERHEAD: Carry = { r: aim(10, 82, 0.98), l: aim(-10, 82, 0.98) };
const THROWN_BACK: Carry = { r: aim(152, -44, 0.94), l: aim(-152, -44, 0.94) };
const BALL_HIGH: Carry = ballAt(0, 0.5, 0.16);
const HANGING: Carry = { r: aim(74, -74, 0.98), l: aim(-74, -74, 0.98) };

const tall = (p: Phase, d: number, arms: Carry, heel = 46): Patch => ({
  p,
  d,
  x: 0,
  y: 0.87 + heel * 0.0022,
  z: 0.02,
  hip: 0,
  chest: 0,
  lean: 0,
  side: 0,
  look: [0, 6],
  R: plant(0.14, 0.02, 6, heel),
  L: plant(-0.14, 0.02, -6, heel),
  ...arms,
});
const stuck = (p: Phase, d: number, arms: Carry, more: Patch = {}): Patch => ({
  p,
  d,
  x: 0,
  y: 0.62,
  z: -0.12,
  lean: 34,
  look: [0, -6],
  R: plant(0.22, 0.02, 12),
  L: plant(-0.22, 0.02, -12),
  ...arms,
  ...more,
});
const snapDown = (
  props: Prop[],
  up: Carry,
  down: Carry,
  {
    heel = 46,
    hold = 1.4,
    drop = 0.2,
    more = {},
  }: { heel?: number; hold?: number; drop?: number; more?: Patch } = {},
): Script => ({
  props,
  keys: seq(
    tall(0, 0.6, up, heel),
    tall(0, 0.36, up, heel + 4),
    { ...stuck(1, drop, down, more) },
    { ...stuck(2, hold, down, more), y: (more.y ?? 0.62) + 0.01 },
    { ...tall(3, 0.7, up, 0), y: 0.87 },
  ),
});
/** Up on both feet, down on to the left one. */
const snapToOne = (
  props: Prop[],
  up: Carry,
  o: { hold?: number; drop?: number; arms?: Carry; more?: Patch } = {},
): Script => {
  const land = (p: Phase, d: number): Patch => oneLegStick({ p, d, ...o.arms, ...o.more });
  return {
    props,
    keys: seq(
      tall(0, 0.6, up),
      tall(0, 0.36, up, 50),
      land(1, o.drop ?? 0.24),
      { ...land(2, o.hold ?? 2) },
      { ...land(3, 0.2), y: 0.72 },
      { ...tall(3, 0.6, up, 0), y: 0.87 },
    ),
  };
};
const BALL_BRACE: Carry = ballAt(0, -0.1, 0.36);
const snapDowns = {
  serveLanding: (): Script => {
    const land = (p: Phase, d: number, more: Patch = {}): Patch =>
      oneLegStick({
        p,
        d,
        y: 0.64,
        z: 0.1,
        hip: -10,
        chest: -18,
        L: plant(-0.08, 0.28, 0),
        R: leg([176, -40], [178, 4], 'pointed'),
        r: chest(-0.12, -0.3, 0.26),
        l: aim(-120, -30, 0.8),
        ...more,
      });
    return {
      props: [courtLines({ z: 0.14 })],
      keys: seq(
        tall(0, 0.6, OVERHEAD),
        tall(0, 0.36, OVERHEAD, 52),
        land(1, 0.26),
        land(2, 0.16, { y: 0.62 }),
        land(3, 2),
        { ...tall(3, 0.7, OVERHEAD, 0), y: 0.87 },
      ),
    };
  },
  snapDownStick: () => snapDown([], OVERHEAD, THROWN_BACK),
  snapDownHold: () => still([], stuck(0, 1, THROWN_BACK)),
  maxSnapDown: () =>
    snapDown([], OVERHEAD, THROWN_BACK, {
      heel: 58,
      hold: 0.7,
      drop: 0.17,
      more: { y: 0.5, lean: 40, z: -0.16 },
    }),
  ballSnapDown: () => snapDown([medicineBall], BALL_HIGH, BALL_BRACE, { more: { lean: 26 } }),
  ballSnapHold: () =>
    still([medicineBall], stuck(0, 1, ballAt(0, -0.06, 0.42), { lean: 24, y: 0.6 })),
  dumbbellSnapDown: () =>
    snapDown(
      [dumbbells('both', 'in')],
      HANGING,
      { r: aim(100, -62, 0.98), l: aim(-100, -62, 0.98) },
      { drop: 0.24 },
    ),
  oneLegSnapDown: () => snapToOne([], OVERHEAD, { hold: 1.8 }),
  oneLegSnapHold: () => still([], oneLegStick()),
  ballOneLegSnapDown: () =>
    snapToOne([medicineBall], BALL_HIGH, {
      hold: 1.8,
      drop: 0.28,
      arms: BALL_BRACE,
      more: { lean: 24 },
    }),
};

export const ATHLETIC = {
  ...cuts,
  ...turns,
  ...bounds,
  ...snapDowns,
} satisfies Record<string, () => Script>;
