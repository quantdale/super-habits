import { solveRig } from '@/reboot/workout/studio3d/rigSolver';
import type { RigPose } from '@/reboot/workout/studio3d/rigTypes';
import {
  ankleAt,
  arms,
  benchSit,
  body,
  foot,
  hand,
  handOn,
  legWorld,
  longSit,
  prayer,
  sides,
  v,
  wallFace,
  type BodyOptions,
  type Vec3,
} from '@/reboot/workout/studio3d/animations/builders/mobility/kit';
import {
  block,
  lerp,
  MAT,
  onLeg,
  palm,
  palmOnLeg,
  shapes,
  sign,
  tips,
  type Shape,
} from '@/reboot/workout/studio3d/animations/builders/mobility/shapes';

/** Yoga, yin and hip seats on the floor. The figure faces +Z along the mat. */

type Trunk = Partial<BodyOptions>;
const level = { lean: 0, side: 0, twist: 0 };

// ---------------------------------------------------------------------------
// Leg arrangements
// ---------------------------------------------------------------------------

/** Soles together `far` metres ahead of the hips, knees dropped out to the sides. */
function solesTogether(o: Trunk, far: number, up = 0): RigPose {
  const p = body({ at: [0, 0.13, -0.2], ...o });
  for (const s of sides) {
    const m = sign(s);
    ankleAt(p, s, v(m * 0.066, 0.085, p.pelvis.z + far), [m, 0.02 + up, 0.25], [m * 0.1, 0.12, 1]);
  }
  return p;
}
/** Both hands around the feet of `solesTogether`. */
function holdFeet(p: RigPose, elbow: Vec3 = [0.9, -0.3, -0.3]) {
  const z = (solveRig(p).L.ankle.z + solveRig(p).R.ankle.z) / 2;
  for (const s of sides) hand(p, s, [sign(s) * 0.075, 0.13, z + 0.1], { elbow });
}

/** Shins stacked across the front, right underneath. */
function stackedShins(o: Trunk): RigPose {
  const p = body({
    at: [0, 0.135, -0.26],
    ...o,
    hips: o.hips?.lean ? { ...level, lean: o.hips.lean } : level,
  });
  legWorld(p, 'R', [0.12, -0.11, 0.4], [-0.99, 0, 0], [-0.1, 0.05, 1]);
  legWorld(p, 'L', [0.12, 0.1, 0.39], [-0.99, 0, 0], [-0.1, 0.12, 1]);
  return p;
}

/** Knees stacked on the middle line, left on top, feet out beside the hips. */
function stackedKnees(o: Trunk): RigPose {
  const p = body({ at: [0, 0.14, -0.22], hips: level, ...o });
  legWorld(p, 'R', [-0.21, -0.12, 0.95], [0.86, 0.02, -0.5], [0.5, -0.1, -0.85]);
  legWorld(p, 'L', [-0.21, 0.2, 0.93], [0.84, -0.3, -0.45], [0.5, -0.1, -0.85]);
  return p;
}

/** Shins crossed in front with the knees low. */
export function crossed(o: Trunk = {}, y = 0.13): RigPose {
  const p = body({ at: [0, y, -0.12], hips: level, ...o });
  const drop = -0.03 - (y - 0.13);
  legWorld(p, 'L', [0.68, drop, 0.73], [-0.96, -0.09, 0.05], [-0.55, 0, 0.85]);
  legWorld(p, 'R', [0.74, drop, 0.55], [-0.96, -0.09, -0.12], [-0.55, 0, 0.85]);
  return p;
}

type TwistBase = 'straight' | 'folded' | 'lotus' | 'heel';
/** The left foot planted with the knee up; the right leg as named. */
function kneeUp(o: Trunk, base: TwistBase): RigPose {
  const over = base === 'folded' || base === 'heel';
  const p = body({ at: [0, 0.13, -0.26], hips: { ...level, twist: 0.05 }, ...o });
  if (base === 'straight') legWorld(p, 'R', [0.02, -0.03, 1], [0.02, -0.03, 1], [0, 1, 0.1]);
  else if (base === 'lotus')
    legWorld(p, 'R', [0.62, -0.1, 0.78], [-0.92, 0.12, -0.1], [-0.6, 0.35, 0.6]);
  else {
    const back = base === 'heel' ? -0.75 : -0.42;
    legWorld(p, 'R', [0.28, -0.11, 0.95], [-0.93, -0.02, back], [-0.6, -0.1, -0.7]);
  }
  const z = base === 'lotus' ? 0.16 : 0.1;
  foot(p, 'L', [over ? -0.27 : 0.12, MAT + 0.002, z], [over ? -0.1 : 0.04, 0, 1], [0.1, 1, 0.1]);
  return p;
}

/** Straight legs apart. `lean` folds the trunk, `apart` opens the legs. */
const straddle = (lean: number, apart: number, o: Trunk = {}) =>
  longSit(lean, apart, { at: [0, 0.13, -0.42], hips: { lean: lean * 0.5 }, ...o });

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------

const BUTTERFLY: Record<string, Shape> = {
  // Tall, heels close, hands around the ankles.
  bound_angle: ({ b }) => {
    const p = solesTogether({ lean: -0.02, curve: 0.012 + 0.008 * b, neck: [0.05, 0, 0] }, 0.3);
    holdFeet(p);
    return p;
  },
  // Feet a long way forward, forearms along the shins, halfway down.
  tarabaddha: ({ b }) => {
    const p = solesTogether(
      { lean: 0.95 - 0.03 * b, hips: { lean: 0.5 }, curve: -0.02, neck: [0.25, 0, 0] },
      0.5,
    );
    holdFeet(p, [1, -0.4, 0]);
    return p;
  },
  // Diamond legs, back round, forehead toward the feet.
  diamond: ({ b }) => {
    const p = solesTogether(
      { lean: 1.22 - 0.03 * b, hips: { lean: 0.5 }, curve: -0.07, neck: [0.55, 0, 0] },
      0.62,
    );
    for (const s of sides) palm(p, s, sign(s) * 0.17, 0.52, [0.2, 0, 1], [1, 0.3, 0]);
    return p;
  },
  // Flat back, elbows in to the ribs, feet opened like a book.
  flat_back: ({ b }) => {
    const p = solesTogether(
      { lean: 1.12 - 0.03 * b, hips: { lean: 0.95 }, curve: 0.02, neck: [-0.55, 0, 0] },
      0.33,
    );
    holdFeet(p, [0.2, -0.3, -1]);
    return p;
  },
  // Round back, crown to the feet.
  curl: ({ b }) => {
    const p = solesTogether(
      { lean: 0.98 - 0.03 * b, hips: { lean: 0.05 }, curve: -0.085, neck: [1.0, 0, 0] },
      0.34,
    );
    holdFeet(p, [1, 0, -0.2]);
    return p;
  },
  // Forearms on the inner thighs: the knees press up into them, then drop away.
  forearm_press: ({ d }) => {
    const p = solesTogether(
      { lean: 0.55, hips: { lean: 0.35 }, neck: [-0.1, 0, 0] },
      0.36,
      1.1 * (1 - d) + 0.02,
    );
    for (const s of sides) {
      hand(p, s, onLeg(p, s, 'shin', 0.5, [0, 0.06, 0.02]), { elbow: [1, -0.25, 0.1] });
    }
    return p;
  },
  // Heels wide, knees up and pressed apart by the elbows.
  bear_sit: ({ d }) => {
    const p = body({ at: [0, 0.13, -0.3], lean: 0.42, hips: { lean: 0.1 }, neck: [-0.2, 0, 0] });
    for (const s of sides) {
      const m = sign(s);
      foot(
        p,
        s,
        [m * 0.38, MAT + 0.02, 0.16],
        [m * 0.45, 0.45, 1],
        [m * lerp(-0.6, 1.1, d), 1, 0.2],
      );
      handOn(p, s, 'chest', [0.02, -0.2, 0.33], { elbow: [1, 0.1, 0] });
    }
    return p;
  },
};

type Eq = Parameters<Shape>[0]['eq'];

/** On a seat, left ankle over the right knee. */
function chairFour(eq: Eq, lean: number, low: boolean): RigPose {
  const p = benchSit(eq, lean, 0.01, { hips: { lean: lean * 0.8 }, neck: [-0.25, 0, 0] });
  foot(p, 'R', [-0.12, 0.002, 0.4], [0, 0, 1], [0, 0.4, 1]);
  const { knee, hip } = solveRig(p).R;
  ankleAt(
    p,
    'L',
    knee
      .clone()
      .lerp(hip, 0.14)
      .add(v(0.02, 0.115, 0)),
    [1, 0.05, 0.5],
    [-0.2, 0.25, 1],
  );
  if (low) {
    hand(p, 'L', onLeg(p, 'L', 'shin', 0.4, [0.06, 0.06, 0.03]), { elbow: [1, 0, -0.1] });
    hand(p, 'R', onLeg(p, 'L', 'shin', 0.85, [-0.1, 0.06, 0.03]), { elbow: [1, 0, -0.1] });
  } else {
    palmOnLeg(p, 'L', 'L', 'shin', 0.12, { fingers: [-0.4, 0, 1] });
    hand(p, 'R', onLeg(p, 'L', 'shin', 0.95, [0, 0.055, 0.02]), { elbow: [0.9, -0.4, -0.3] });
  }
  return p;
}

const FIRE_LOG: Record<string, Shape> = {
  tall: ({ b }) => {
    const p = stackedShins({ lean: 0.12, curve: 0.01 * b });
    hand(p, 'R', onLeg(p, 'L', 'shin', 0.92, [0, 0.05, 0.03]), { elbow: [0.9, -0.5, -0.2] });
    palmOnLeg(p, 'L', 'L', 'thigh', 0.92);
    return p;
  },
  // Sitting back on the fingertips.
  square: ({ b }) => {
    const p = stackedShins({ lean: -0.16 - 0.02 * b, curve: 0.012, neck: [0.1, 0, 0] });
    for (const s of sides) tips(p, s, sign(s) * 0.24, -0.46);
    return p;
  },
  drape: ({ b }) => {
    const p = stackedShins({
      lean: 1.12 - 0.03 * b,
      hips: { lean: 0.45 },
      curve: -0.05,
      neck: [0.5, 0, 0],
    });
    for (const s of sides) palm(p, s, sign(s) * 0.17, 0.56, [0, 0, 1], [1, 0.2, 0]);
    return p;
  },
  prayer_twist: ({ b }) => {
    const p = stackedShins({
      lean: 0.55,
      twist: 0.95 + 0.03 * b,
      hips: { lean: 0.25 },
      neck: [-0.1, 0, 0.35],
    });
    prayer(p, [0.03, -0.12, 0.26]);
    p.elbowPoleR = v(-0.1, -1, 0.5);
    p.elbowPoleL = v(0.5, 1, 0);
    return p;
  },
};
const CHAIR: Record<string, Shape> = {
  figure_four: ({ b, eq }) => chairFour(eq, 0.42 + 0.02 * b, false),
  figure_four_forearms: ({ b, eq }) => chairFour(eq, 0.86 + 0.02 * b, true),
};

const PANCAKE: Record<string, Shape> = {
  // Active fold: heels press down, then the chest is pulled lower.
  active: ({ d }) => {
    const p = straddle(lerp(0.2, 1.24, d), 0.85, {
      neck: [-0.25, 0, 0],
      hips: { lean: lerp(0.1, 0.7, d) },
    });
    for (const s of sides) palm(p, s, sign(s) * 0.2, 0.3);
    return p;
  },
  // Arms long on the floor, walking away with each round.
  walk_out: ({ d }) => {
    const p = straddle(lerp(0.5, 1.3, d), 0.72, { hips: { lean: lerp(0.3, 0.7, d) } });
    for (const s of sides) palm(p, s, sign(s) * 0.09, lerp(0.22, 0.53, d), [0, 0, 1], [1, 0.4, 0]);
    return p;
  },
  // Round and loose, on the forearms, knees soft.
  melt: ({ b }) => {
    const p = straddle(1.12 - 0.03 * b, 0.68, { curve: -0.06, neck: [0.6, 0, 0] });
    const [x, z] = [Math.sin(0.68), Math.cos(0.68)];
    for (const s of sides) {
      const m = sign(s);
      legWorld(p, s, [x, 0.06, z], [x, -0.13, z], [0.8, 0.75, 0.5]);
      hand(p, s, [m * 0.05, 0.05, 0.36], {
        flat: [0, 1, 0],
        fingers: [-m, 0, 0.3],
        elbow: [1, 0, 0.2],
      });
    }
    return p;
  },
  // Knees bent over the arms, which reach out sideways under them.
  tortoise: ({ b }) => {
    const p = body({
      at: [0, 0.13, -0.34],
      lean: 1.32 - 0.02 * b,
      hips: { lean: 0.8 },
      curve: -0.02,
      neck: [-0.1, 0, 0],
    });
    for (const s of sides) {
      const m = sign(s);
      foot(p, s, [m * 0.37, MAT + 0.02, 0.42], [m * 0.35, 0.5, 1], [m * 0.35, 1, 0.1]);
      palm(p, s, m * 0.72, 0, [1, 0, -0.1], [1, 0, -0.3]);
    }
    return p;
  },
  // Hands on the outer edges of both feet, chin reaching forward.
  hold_feet: ({ b }) => {
    const p = straddle(1.22 + 0.02 * b, 0.78, {
      at: [0, 0.13, -0.3],
      neck: [-0.55, 0, 0],
      curve: 0.02,
      hips: { lean: 0.9 },
    });
    for (const s of sides)
      hand(p, s, onLeg(p, s, 'shin', 0.93, [sign(s) * 0.03, 0.09, 0.03]), {
        elbow: [0.8, 0.5, -0.2],
      });
    return p;
  },
  wall: ({ b, eq }) => {
    wallFace(eq, 'behind', -0.545);
    const p = straddle(-0.02, 0.8, { curve: 0.008 * b });
    for (const s of sides) palmOnLeg(p, s, s, 'thigh', 0.62);
    return p;
  },
  // Hinge down between the legs and come up tall, hands sliding along the legs.
  hinge: ({ d }) => {
    const p = straddle(lerp(0.02, 1.02, d), 0.92, {
      hips: { lean: lerp(0, 0.75, d) },
      neck: [-0.35 * d, 0, 0],
      curve: 0.012,
    });
    for (const s of sides) {
      const { hip, ankle } = solveRig(p)[s];
      const line = ankle.clone().sub(hip).normalize();
      hand(
        p,
        s,
        hip
          .clone()
          .lerp(ankle, lerp(0.3, 0.72, d))
          .add(v(0, 0.08, 0)),
        {
          elbow: [0.8, 0.2, -0.4],
          flat: [0, 1, 0],
          fingers: [line.x, line.y, line.z],
        },
      );
    }
    return p;
  },
  // Arms off the floor: the hip flexors pull the chest down.
  compression: ({ d }) => {
    const p = straddle(lerp(0.05, 1.05, d), 1.02, {
      hips: { lean: lerp(0, 0.75, d) },
      neck: [-0.4 * d, 0, 0],
      curve: 0.012,
    });
    arms(p, [0.35, lerp(-0.1, 0.85, d), 1], [0.1, lerp(-0.1, 0.85, d), 1]);
    return p;
  },
};

/** Right forearm wrapped around the raised left knee. */
function hugKnee(p: RigPose) {
  hand(p, 'R', onLeg(p, 'L', 'shin', 0.1, [0.075, 0, 0.01]), { elbow: [0.6, -0.7, 0.5] });
}
/** The front arm passes around the shin while the other hand reaches behind the waist. */
function bind(p: RigPose) {
  hand(p, 'R', onLeg(p, 'L', 'shin', 0.42, [0.09, 0, -0.03]), { elbow: [0.5, -0.8, 0.4] });
  handOn(p, 'L', 'hips', [-0.06, 0.13, -0.15], { elbow: [1, 0, -0.6] });
}
const behind = (p: RigPose, x = 0.2, z = -0.54) => palm(p, 'L', x, z, [0.4, 0, -1], [0.3, 0, -1]);

const TWIST: Record<string, Shape> = {
  half_lord: ({ b }) => {
    const p = kneeUp({ twist: 0.92 + 0.03 * b, neck: [0, 0, 0.35] }, 'folded');
    const { knee, hip } = solveRig(p).L;
    // Elbow outside the knee, forearm up.
    hand(
      p,
      'R',
      knee
        .clone()
        .lerp(hip, 0.2)
        .add(v(0.13, 0.2, 0.02)),
      {},
    );
    p.elbowPoleR = v(0.5, -1, 0.2);
    behind(p);
    return p;
  },
  marichi: ({ b }) => {
    const p = kneeUp({ twist: 0.8 + 0.03 * b, neck: [0, 0, 0.4] }, 'straight');
    hugKnee(p);
    behind(p);
    return p;
  },
  marichi_bind: ({ b }) => {
    const p = kneeUp({ twist: 1.02 + 0.02 * b, lean: 0.12, neck: [0, 0, 0.5] }, 'straight');
    bind(p);
    return p;
  },
  marichi_lotus: ({ b }) => {
    const p = kneeUp({ twist: 1.0 + 0.02 * b, lean: 0.12, neck: [0, 0, 0.5] }, 'lotus');
    bind(p);
    return p;
  },
  heel_seat: ({ b }) => {
    const p = kneeUp({ twist: 1.02 + 0.02 * b, lean: 0.1, neck: [0, 0, 0.45] }, 'heel');
    bind(p);
    return p;
  },
  shoelace: ({ b }) => {
    const p = stackedKnees({ twist: 0.62 + 0.03 * b, neck: [0, 0, 0.2] });
    palmOnLeg(p, 'R', 'L', 'thigh', 0.9, { fingers: [0.8, 0, 0.6] });
    behind(p, 0.2, -0.5);
    return p;
  },
  // Right shin folded back beside the hip, left foot high on the right thigh.
  bharadvaja: ({ b }) => {
    const p = body({
      at: [0, 0.14, -0.2],
      hips: level,
      twist: 0.85 + 0.03 * b,
      neck: [0, 0, 0.35],
    });
    legWorld(p, 'R', [0.12, -0.12, 0.98], [0.3, -0.02, -0.95], [0.1, -0.1, -1]);
    legWorld(p, 'L', [0.7, -0.14, 0.7], [-0.97, 0.22, -0.1], [-0.6, 0.3, 0.6]);
    hand(p, 'R', onLeg(p, 'L', 'thigh', 0.72, [0, 0.075, 0.02]), { elbow: [0.4, -0.8, 0.3] });
    handOn(p, 'L', 'hips', [-0.08, 0.1, -0.15], { elbow: [1, 0, -0.6] });
    return p;
  },
  // On a block, chest opening away, one hand inside its own knee.
  open_belly: ({ b, eq }) => {
    block(eq, [0, MAT, -0.15]);
    const p = crossed({ twist: 0.6 + 0.03 * b, neck: [0, 0, 0.2] }, 0.255);
    for (const s of sides) {
      const m = sign(s);
      const at = v(m * -0.14, 0.09, s === 'L' ? 0.3 : 0.2);
      ankleAt(p, s, at, [m, 0.15, 0.6], [m * -0.55, 0, 0.85]);
    }
    hand(p, 'R', onLeg(p, 'R', 'thigh', 0.9, [0.05, 0.05, 0]), { elbow: [0.6, -0.6, -0.2] });
    tips(p, 'L', 0.3, -0.36);
    return p;
  },
  // Cross-legged, opposite hand on the knee.
  easy: ({ b }) => {
    const p = crossed({ twist: 0.75 + 0.04 * b, neck: [0, 0, 0.3] });
    palmOnLeg(p, 'R', 'L', 'thigh', 0.74, { fingers: [1, 0, 0.3] });
    tips(p, 'L', 0.2, -0.42);
    return p;
  },
};

export const SEATS = {
  butterfly_seat: shapes(BUTTERFLY),
  fire_log: shapes(FIRE_LOG),
  chair_figure_four: shapes(CHAIR, false),
  pancake: shapes(PANCAKE),
  seated_twist: shapes(TWIST),
};
